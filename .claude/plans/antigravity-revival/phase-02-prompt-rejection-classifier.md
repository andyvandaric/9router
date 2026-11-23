# Phase 02 — Classify prompt rejection and downgrade it to a request-scoped 400

**Suite**: `antigravity-revival`
**Status**: COMPLETED
**Wave**: 2
**Depends on**: Phase 01 (needs a readable error body)
**Blocks**: nothing

---

## 1. Why

Google refuses some request bodies with a bare `RESOURCE_EXHAUSTED`. That is a
**request-scoped** refusal, but the gateway treats it as account quota:

- `antigravity.js:452` — every 429 is transient, so it retries 3× for nothing.
- `src/sse/handlers/chat.js:365-371` — every 409/429 refreshes quota and runs
  the strike breaker.
- `src/sse/services/antigravityQuota.js:277-300` — quota still positive ⇒
  strike +1; 3 strikes in 60 s ⇒ 15-minute cache block synthesised as 0%.

The correct lever is classification, not cooldown tuning. `accountFallback.js`
already returns `{ shouldFallback: false, requestScoped: true }` for 4xx
statuses other than 401/402/403/429. So a prompt rejection surfaced as **400**
skips the account lock entirely, by design that already exists.

## 2. Behaviour to establish (write the test first)

A response is a **prompt rejection** when all hold:

- status is `429` **or `409`**
- body parses to `error.status === "RESOURCE_EXHAUSTED"`
- `error.message` matches exactly `Resource has been exhausted (e.g. check quota).`
  (trailing period optional)
- `error.details` is absent or empty

For such a response:

1. The executor retries **once** with `systemInstruction` moved into the first
   user turn (Antigravity fingerprints `systemInstruction` only), then gives up.
2. If still refused, `parseError` returns status **400** with the explanatory
   message, so `chat.js` never enters the quota path.
3. No strike is recorded and no `CACHE_BLOCK` is written.

A 429 carrying real quota detail (a `details[]` array, `quotaResetTimeStamp`, or
`Retry-After`) must be untouched — that is genuine exhaustion and phase-02 must
not change its handling.

## 3. Design

Three pieces, all in `open-sse/executors/antigravity.js` plus a `parseError`
hook; `open-sse/utils/error.js` stays generic.

```js
const ANTIGRAVITY_BARE_EXHAUSTED_MESSAGE = /^Resource has been exhausted \(e\.g\. check quota\)\.?$/;

export function isAntigravityPromptRejection(status, bodyText) { ... }

// Antigravity fingerprints systemInstruction only: the same text in a user turn
// passes. Returns a copy with the system parts moved to the front of the first
// user turn, or null when there is no system text to move.
export function moveSystemInstructionToContents(body) { ... }
```

### 3a. There is no `execute()` override today

`open-sse/executors/antigravity.js` has **no** `async execute`. It inherits
`BaseExecutor.execute` (`open-sse/executors/base.js:100`). Phase 02 therefore
**adds** the override; it does not extend an existing one. The override calls
`super.execute(args)` and only intervenes on a 429 that
`isAntigravityPromptRejection` recognises.

### 3b. The static retry config must be neutralised first

`open-sse/providers/registry/antigravity.js:27-30` declares

```js
retry: { "429": { attempts: 3 }, "500": { attempts: 3 }, "503": { attempts: 3 } }
```

`BaseExecutor.tryRetry` consumes that config. Verified at `base.js:114`:

```js
const { attempts, delayMs } = resolveRetryEntry(retryConfig[statusKey]);
if (attempts <= 0 || retryAttemptsByUrl[urlIndex] >= attempts) return false;
```

With `attempts: 3`, a bare rejection costs 3 extra upstream calls **before** any
executor logic runs. Phase 02 sets the 429 entry to `attempts: 0` and moves 429
policy into the executor, where classification exists. 500/503 stay at 3 — they
have no classification problem.

**Consequence that must be stated plainly:** with `attempts: 0`, `tryRetry`
returns `false` *before* it calls `computeRetryDelay` (`base.js:117`), so a 429
veto in `computeRetryDelay` would be unreachable in production — dead code a unit
test could still exercise. Phase 02 therefore does not touch `computeRetryDelay`
at all.

### 3b-2. What `attempts: 0` silently removes, and what replaces it

Today `attempts: 3` is what absorbs **transient** 429s — a genuine overload or a
short-lived upstream hiccup, with a ~7 s window (1 s / 2 s / 4 s). Setting it to 0
deletes that behaviour unless the override replaces it.

**Decision: keep `attempts: 0`, restore the transient budget inside the override.**
Rejected alternative: keep `attempts: 3` and put the classifier in
`computeRetryDelay`. That path cannot see a body on the bypass transport until
phase 01 lands, and even afterwards it cannot *change the request* — only decline
a retry. The prompt-rejection retry needs to send a different body, which only
`execute` can do. One owner, in `execute`.

The override therefore handles three distinct 429 shapes, checked in this order:

| Order | Shape | Detection | Action |
|---|---|---|---|
| 1 | Prompt rejection | `isAntigravityPromptRejection` | one retry with system text moved, then 400 |
| 2 | Transient (overload / capacity) | existing `ANTIGRAVITY_TRANSIENT_ERROR_PATTERNS`, or `Retry-After` ≤ `MAX_RETRY_AFTER_MS` | retry with backoff, up to **2** attempts — reproducing what `attempts: 3` did |
| 3 | Genuine quota | `details[]` with `quotaResetTimeStamp` / `retryDelay`, or the §3d negative guard | **no retry** — return as-is so account fallback runs |

Order matters: a prompt rejection can also match a transient pattern, and it must
win. The transient budget is 2, not 3, because the prompt-rejection probe already
costs one call in the worst case; the per-request ceiling stays at three upstream
calls.

Without row 2 this phase is a **net regression** — every 429 would become
terminal and go straight to the strike breaker. Test 16 pins it.

### 3c. Ordering inside the override

```
result = await super.execute(args)      // no 429 retries now (attempts: 0)
if (status is 429/409 && isPromptRejection(body) && !isImageModel(model)):
    moved = moveSystemInstructionToContents(args.body)
    if (moved):
        result = await super.execute({ ...args, body: moved })   // exactly once
if still refused && isPromptRejection(body):
    -> parseError maps it to 400
```

At most two upstream calls per request. No loop.

### 3d. Negative guard: no systemInstruction means genuine quota

If the body carries no `systemInstruction` text to move, there is nothing Google
could have fingerprinted. A bare `RESOURCE_EXHAUSTED` on such a request is
therefore genuine quota and must **not** be downgraded. `moveSystemInstructionToContents`
returns `null` in that case, and the override leaves the 429 untouched.

### 3e. 409 is in scope

`chat.js:365` treats `409` exactly like `429` for the quota path, and
`parseError` already inspects both (`antigravity.js:120`). The matcher must
accept **429 and 409**, so a bare `RESOURCE_EXHAUSTED` delivered as 409 is
classified the same way. Test case 12 covers it.


## 3b. The discriminator, and the risk it carries

The downgrade is safe only because the matcher is narrow. A genuine quota
exhaustion is expected to carry `error.details[]` with `quotaResetTimeStamp` or
`retryDelay` — `parseError` already reads exactly those fields
(`antigravity.js:120-145`). Any 429 that carries them is **not** matched and
keeps its existing behaviour.

The residual risk is explicit: **a genuine quota 429 that carries no
`details[]` would match the bare pattern and be downgraded to 400.** Then the
account is not locked and the client retries into a genuinely exhausted account.

Decision, accepted deliberately:

1. The retry-with-moved-system-text happens **first**. If it succeeds, the
   request completes and no error is produced at all — that is the common case.
2. Only when the retry **also** fails with the same bare rejection is the 400
   returned. Two consecutive bare refusals after changing the one field
   Antigravity fingerprints is strong evidence of a body problem, not quota.
3. The failure modes are asymmetric and the asymmetry favours the downgrade:
   being wrong here costs a few rejected requests with a clear message; being
   wrong in the current code costs 15 minutes of a healthy account and poisons
   the pool. Accepted.
4. Observability: log one line on downgrade naming the model and connection, so
   a future real-quota-without-details case is diagnosable rather than silent.

Test for the guard: a 429 carrying `details: [{ retryDelay: "37s" }]` must
**not** match the matcher, must retry normally, and must still lock the account
through the existing path.

## 4. Files

- `open-sse/executors/antigravity.js` — classifier, mover, new `execute` override, async `parseError`.
- `open-sse/providers/registry/antigravity.js` — `429.attempts: 3` → `0`.
- `tests/unit/executor-const-guard.test.js:44-46` — **must be updated**: it asserts
  `antigravity.transport.retry["429"].attempts === 3` and the describe label reads
  `"antigravity retry (429=3, 503=3)"`. Both become 429=0, 503=3.
- `tests/unit/antigravity-prompt-rejection.test.js` — new.
- `tests/unit/antigravity-request-scoped-400.test.js` — new (test 15).

## 5. Test cases

| # | Case | Expectation |
|---|---|---|
| 1 | bare `RESOURCE_EXHAUSTED`, no details, 429 | `isAntigravityPromptRejection` → true |
| 2 | 429 with `details[]` (`retryDelay`) | false — existing quota path unchanged: no downgrade, no in-place 429 retry |
| 3 | 429 with a different message | false |
| 4 | 403 with the same message | false |
| 5 | `moveSystemInstructionToContents` on a body with system text | system parts prepended to first user turn, `systemInstruction` removed, original body untouched |
| 6 | same, no system text | returns `null` (negative guard, §3d) |
| 7 | `computeRetryDelay` on a prompt rejection | unchanged — no 429 policy here (§3b); this asserts the hook is NOT relied upon |
| 8 | `computeRetryDelay` on a 429 with details | unchanged |
| 9 | `parseError` on a prompt rejection | `{ status: 400 }`, message names prompt refusal and says it is not quota |
| 10 | `execute` on a prompt rejection | exactly **one** extra upstream call, with moved system text |
| 11 | `execute` when the retry also rejects | 400 path, no further retries, total upstream calls == 2 |
| 12 | bare `RESOURCE_EXHAUSTED` delivered as **409** | classified as prompt rejection (§3e) |
| 13 | bare rejection on a request with **no** systemInstruction | **not** downgraded; account fallback runs as before (§3d) |
| 14 | registry 429 attempts | `antigravity` registry declares `attempts: 0` |
| 15 | a 400 from the executor reaches `chat.js` | `requestScoped: true`, `handleAntigravityQuotaError` never called, no strike recorded |
| 16 | **transient 429** (`high traffic` pattern, no quota detail) | one in-executor retry with backoff, then returned as-is — replaces what `attempts: 3` used to do (§3b-2) |

## 6. Verification

```bash
cd tests && npx vitest run unit/antigravity-prompt-rejection.test.js --maxWorkers=2
cd tests && npx vitest run unit/antigravity-retry-hook.test.js unit/antigravity-quota-routing.test.js --maxWorkers=2
npx eslint open-sse/executors/antigravity.js
```

Test 15 needs a harness that actually drives `chat.js`. `antigravity-quota-routing.test.js`
does **not** import `chat.js`; use the mock pattern already established in
`tests/unit/key-access-handlers.test.js:9-45` (stubbed credentials and handler
imports), and place test 15 in a new file
`tests/unit/antigravity-request-scoped-400.test.js` rather than retrofitting the
quota-routing suite.

## 7. Done criteria

- Classification, mover, retry-once and `parseError` implemented and exported.
- 16 new tests pass; quota-routing and retry-hook unchanged.
- `executor-const-guard.test.js` updated to 429=0, 503=3.
- `computeRetryDelay` is not modified by this phase — but phase 01 changes what it
  *sees* (a readable body). That is phase-01's edit, not this one's.
- Test 2 is a **behaviour change**, not a preserved behaviour: a 429 with
  `details[]` no longer gets the old in-place transient retry, it goes straight to
  account fallback. State that in the commit message.
- A genuine quota 429 still locks exactly as before (KPI E2E-2).
- `computeRetryDelay` is not modified by this phase.
- Functions ≤ 50 lines, nesting ≤ 3.
