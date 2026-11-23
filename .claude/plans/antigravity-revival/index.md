# Master PRD — Antigravity Revival

**Suite**: `antigravity-revival`
**Branch**: `fix/antigravity-payload-parity-and-false-429` (from `master` @ `22a1b04c`)
**Authored**: 2026-11-18
**Status:** ✅ COMPLETED

---

## 1. Problem Statement

The `antigravity` provider fails with `429` while the account still has usable
quota. Two independent defects compound each other:

1. **Misclassification.** Google returns a bare `RESOURCE_EXHAUSTED` when it
   refuses a *request body* (fingerprinted third-party system-prompt text). The
   gateway cannot tell that apart from real quota exhaustion, so it cools down
   and then locks a healthy account.
2. **Blind classifier.** The transport used for every Antigravity call returns a
   plain object with no `clone()`. `antigravity.js:466` calls
   `response.clone().text()`, which throws, so the error body is never read. A
   second read later (`open-sse/utils/error.js:61`) hits an already-drained
   stream. The classifier is therefore blind on the exact path it always takes.

Secondary parity gaps make the outbound request distinguishable from a real
Antigravity client, which is what causes the prompt refusals in the first place.

### Evidence chain (verified on disk)

```
fingerprinted prompt
  → upstream 429 RESOURCE_EXHAUSTED, no details[]
  → computeRetryDelay calls response.clone() on the bypass object
  → clone() THROWS before any read → bodyText "" → hook is blind
  → hook treats the 429 as transient (antigravity.js:452) → 3 retries at 1s/2s/4s
  → registry retry config fires 3 more attempts (registry:27-30)
  → no quotaResetTimeStamp → handleAntigravityQuotaError sees quota > 0
  → strike +1 (antigravityQuota.js:277)
  → 3 strikes / 60s → CACHE_BLOCK 15 min, synthesized as 0%
  → account excluded (chat.js:375-386)
  → next account burns down identically
  → all accounts locked → client sees 503/429 while quota is untouched
```

Two corrections to the naive reading, both verified:

- `parseUpstreamError` (`open-sse/utils/error.js:62`) is **not** broken. It
  performs the first successful read because the earlier `clone()` threw. The
  blind component is the retry hook.
- The 3-retry cost is paid **twice**: once by `computeRetryDelay`'s transient
  path, once by the registry's static `attempts: 3`. Phase 02 removes the second
  and replaces the first.

### External corroboration

- CLIProxyAPI #7553 (2026-11-14): clean identity sentence → 200 in 7.1 s;
  `"You are Claude Code, Anthropic's official CLI for Claude."` → 429 in 0.85 s.
  Maintainer closure: "upstream prompt/content filtering … rather than actual
  account quota exhaustion".
- Antigravity-Manager #3915 (2026-11-11): same sentence plus
  `., a coding agent harness.` → 429.
- Both report a bare body: no `details[]`, no `Retry-After`.

---

## 2. Non-Goals

- No new provider, no dashboard feature work.
- No change to the fork's opencode free-tier state machine.
- No `cloakTools` work in this suite — it is dead code (`antigravity.js:493-586`,
  no live caller). Whether to wire it or delete it is a separate decision;
  recorded in Phase 05 as a tracked follow-up only.
- No `requestId` rework — `buildIdeRequestId` (`antigravity.js:100-111`) already
  emits the 5-segment shape `agent/<hash>/<ms>/<traj>/<step>`.

---

## 3. Phases and Waves

| Phase | Scope | Files | Wave |
|---|---|---|---|
| 01 | Read the error body exactly once on the bypass transport | `open-sse/executors/antigravity.js`, `open-sse/utils/error.js` | 1 |
| 02 | Classify prompt rejection, downgrade to request-scoped 400, retry once with system text moved | `open-sse/executors/antigravity.js`, `open-sse/utils/error.js` | 2 |
| 03 | Extend `ANTIGRAVITY_PROMPT_REWRITES` for the known fingerprinted clients | `open-sse/config/appConstants.js` | 3 |
| 04 | UA/version parity: keep the `hub/` segment, single source of truth for the version | `src/mitm/antigravityIdeVersion.js`, `open-sse/providers/shared.js` | 4 |
| 05 | Isolated verification environment + close-out | `.git/hooks/pre-commit`, runbook | 5 |

Phase 01 must precede Phase 02: the classifier cannot fire until the body is
readable. Phases 03–05 are independent of 01/02 and of each other.

---

## 4. Execution Rules

- TDD, Red-Green-Refactor. Each phase writes its failing test first.
- One chunk per dispatch: max 2 files (1 source + 1 test), one domain.
- Never weaken or delete an existing test.
- Fail-open discipline from `open-sse/AGENTS.md` applies: no translator or
  pre-translate hook may throw.

---

## 5. Isolated Verification Environment

The live dashboard/gateway on port `20128` runs the npm-installed copy in
`~/.9router`, not this repo. Verification therefore uses a separate port and a
separate data directory so the developer session is never disturbed:

```bash
DATA_DIR=./.testdata-20177 \
NEXT_PUBLIC_BASE_URL=http://localhost:20177 \
npx next dev --port 20177
```

**`PORT` does not work with `npm run dev`.** The script is
`next dev --port 20127` (verified in `package.json`), so the flag wins and the
env var is ignored. `process.env.PORT` is read only by two in-app test routes
(`src/app/api/models/test/ping.js:58`,
`src/app/api/providers/[id]/test-models/route.js:27`), not by the server. Pass the
port as a CLI flag, or set it in the env *and* pass the flag.

`.testdata-20177/` must be gitignored.

Scope of the isolation, stated precisely:

- **Isolated**: the SQLite DB and all usage/request history — everything derived
  from `DB_DIR`.
- **NOT isolated**: two paths write to the Windows user profile regardless of
  `DATA_DIR` — `src/lib/mitmAliasCache.js:10-19` and `src/lib/appUpdater.js:16`
  use `%APPDATA%/9router` directly. Confirm they are harmless before trusting a
  "clean room" claim.

What this isolates and what it does **not**:

- **Isolates everything that persists.** `DATA_DIR` feeds
  `DB_DIR = path.join(DATA_DIR, "db")`. `src/lib/usageDb.js` is a 7-line shim
  that re-exports from `@/lib/db/index.js`, so usage rows and request history are
  SQLite rows under that same `DB_DIR`. `appendRequestLog` is a no-op
  (`src/lib/db/repos/usageRepo.js:783`) — logs are derived from `usageHistory` on
  read. **No `usage.json` or `log.txt` is written any more**; the legacy filenames
  survive only as constants read by `src/lib/db/migrate.js`.
- **Windows default dir caveat**: when `DATA_DIR` is unset, `src/lib/dataDir.js`
  resolves to `%APPDATA%/9router` on win32 — **not** `~/.9router`. That is where
  the developer's live data actually lives today, so with `DATA_DIR` unset the
  isolated run would share it. Always set `DATA_DIR` explicitly.
- **Windows Unix-path caveat**: `src/lib/dataDir.js` silently ignores a
  `DATA_DIR` starting with `/` on win32 and falls back to the `%APPDATA%` default.
  Use a relative path (as above) or `C:/…`, then confirm on first boot that the
  DB actually appeared under `.testdata-20177/` — do not assume it took effect.
- **Does not provide upstream access.** The E2E scenarios that need a live
  Antigravity account are listed as manual in §6; the harness only guarantees
  they cannot disturb the developer's running instance.

---

## 6. KPIs

Split by what can actually be proven without credentials. Automated assertions run
in CI; manual checks need a live Antigravity account and are not claimed as
automated anywhere.

### Automated (no credentials needed)

| ID | KPI | Target | Measured by |
|---|---|---|---|
| K1 | A bare `RESOURCE_EXHAUSTED` body is classified as prompt rejection, not quota | 100% of the captured variants | unit test, phase-02 |
| K2 | A prompt rejection never creates a strike or a `CACHE_BLOCK` | 0 strikes over 5 consecutive rejections | unit test asserting `handleAntigravityQuotaError` is never reached |
| K3 | A prompt rejection surfaces as HTTP 400 to the client, request-scoped | status 400, `requestScoped: true` | integration test through `chat.js` |
| K4 | The retry hook reads the error body on the bypass transport (today it throws on `clone()`), and the response object is left unmutated | non-empty body in `computeRetryDelay`; `combo.js`-shaped clone still fresh | unit test, phase-01 |
| K5 | A bare rejection on a request with no `systemInstruction` is **not** downgraded | account fallback runs unchanged | unit test, phase-02 |
| K6 | Every existing antigravity test stays green | no new failures vs `tests/__baseline__/` | full run, phase-05 |

### Manual (requires a live account — documented, not automated)

| ID | Check | Prerequisite |
|---|---|---|
| M1 | A prompt-rejection burst does not lock an account; a clean follow-up request on the same account succeeds | one Antigravity OAuth connection with quota |
| M2 | Real quota exhaustion still locks and falls over | a model whose quota API reports 0 remaining |
| M3 | Quota visibility for the Argon weekly bucket: present with `hub/` UA, absent without | `retrieveUserQuotaSummary` reachable |

### Live-run results (2026-11-19, isolated port 20177)

| ID | Result | Evidence |
|---|---|---|
| M1 | **PASS** | Fingerprinted prompt → 429 → move → 200 "PONG". Five consecutive runs all 200. Zero `CACHE_BLOCK` in the log. Account state clean (no `modelLock_*`, no backoff) afterwards. |
| M2 | **NOT EXERCISED** | Deliberately skipped: forcing a real quota exhaustion would burn the operator's live allowance. Covered by unit tests only. |
| M3 | **NOT REPRODUCED** | A/B on one account across `antigravity/hub/2.32.2`, `antigravity/2.32.2` and `antigravity/hub/2.24.0`: all three return the identical bucket set (`gemini-weekly`, `gemini-5h`, `3p-weekly`, `3p-5h`, all HTTP 200). No `gemini-argon-wtu-weekly` bucket appears under any UA, so the `hub/` gate this phase was premised on is not observable on the current upstream. The version bump and shape-preserving rewrite are still correct on their own terms; this KPI is unproven, not failed. |

Two corrections found by the live run that the unit suite missed:

1. **A successful retry stranded its own body.** `execute()` read every retried
   response to classify it, but the DNS-bypass transport has no `clone()` — so
   the read drained a *200* before `nonStreamingHandler` could parse it
   ("Unexpected end of JSON input", account locked 30 s, client saw 503). Fixed
   by gating the read on the retryable status set; committed as
   `f06e17a9`. This is the case E2E-1 exists to catch: the fix turned a 429 into
   a 200 *and then* lost it.
2. **E2E-2 as written was unmotivated.** `gemini-4-carbon-high` returns 404
   (`NOT_FOUND`, paid-only model), not quota. Real quota exhaustion needs a
   genuinely exhausted bucket; the gateway's behaviour there is unchanged by
   this suite.

## 7. End-to-End Scenarios

**E2E-1 — prompt rejection does not lock the account** *(manual, see M1).*
Send a request whose system prompt is the verbatim CLIProxyAPI #7553 string
against the isolated instance. Expect: HTTP 400, body names the prompt refusal,
no account cooldown recorded, a follow-up clean request on the same account
succeeds.

**E2E-2 — real quota exhaustion still locks** *(manual, see M2).*
With a model whose quota API reports 0 remaining, send any request. Expect: the
existing cooldown path is unchanged — account excluded, `modelLock_*` written,
next account tried.

**E2E-3 — retry with system text moved** *(manual).*
Send a prompt that survives the rewrite list but is still refused. Expect:
exactly one extra upstream round trip with `systemInstruction` moved into the
first user turn; if that also fails, a 400 with the explanatory message, and no
strike.

**E2E-4 — version parity** *(automated).*
Confirm the executor's User-Agent carries `antigravity/hub/<version> <platform>`
and that the MITM rewrite preserves both the `hub/` segment and the platform
suffix.

---

## 8. Security Notes

- `src/mitm/antigravityIdeVersion.js` rewrites request metadata and
  User-Agent. Any change there affects traffic from a *real* IDE through the
  MITM proxy. Changes must not weaken the `shouldRewriteMetadata` guard, which
  is what keeps non-Antigravity catalog/passthrough traffic untouched.
- The prompt-rewrite list operates on system text only. It must never touch user
  turns, tool results, or identifiers — `ANTIGRAVITY_PROMPT_REWRITES` entries
  are applied to `systemInstruction` alone.
- No credential, token, or project id is logged by any phase of this suite.

---

## 9. Approval Gate

Execution requires explicit founder approval (Gate 2). On approval, phases run
in wave order with an independent verifier gating each wave.
