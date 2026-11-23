# Phase 01 — Read the error body exactly once

**Suite**: `antigravity-revival`
**Status**: COMPLETED
**Wave**: 1
**Depends on**: nothing
**Blocks**: Phase 02

---

## 1. Why

`open-sse/executors/antigravity.js:466` reads the upstream error body with
`await response.clone().text()`.

Every Antigravity generation call goes through `proxyAwareFetch`, and the host
`daily-cloudcode-pa.googleapis.com` is listed in `MITM_BYPASS_HOSTS`
(`open-sse/utils/proxyFetch.js:156-163`). That path returns the plain object
built by `createBypassRequest` (`proxyFetch.js:449-461`), which has **no
`clone()` method**.

**The exact failure, verified on disk — not what an earlier draft claimed:**

`response.clone()` **throws immediately**, before any bytes are read. So the
stream is *not* drained at that point; `bodyText` simply stays `""` because the
throw skips the read entirely.

Consequently:

- `computeRetryDelay` (`antigravity.js:460-485`) is blind: no `Retry-After`, no
  body-derived reset, no error message. It falls back to status-only. **This is
  the real defect.**
- `parseUpstreamError` (`open-sse/utils/error.js:62`) then calls
  `response.text()` — and that is the **first actual read**, which *succeeds*.
  So the generic error path already works today. There is no second-read bug.

An earlier draft of this phase asserted the opposite ("the stream is drained, the
second read returns empty"). That was wrong, and the distinction matters: it
means the fix is about giving the **retry hook** a body, not about rescuing
`parseUpstreamError`.

## 2. Behaviour to establish (write the test first)

Given a clone-less bypass-shaped response whose body contains
`{"error":{"status":"RESOURCE_EXHAUSTED","message":"Resource has been exhausted (e.g. check quota)."}}`:

1. `computeRetryDelay` sees the parsed message (today it sees `""`), so a
   classifier can act on it.
2. Whatever the retry hook reads, `parseUpstreamError` on the same response still
   yields the real message, and the underlying stream is consumed exactly
   **once** in total.

And given a real `Response` (which does have `clone()`), behaviour is unchanged:
the hook reads a clone, the original stays usable.

## 3. Design

Add a single-read helper next to the executor. **It returns the body text and
must not mutate the response object.**

```js
// The DNS-bypass transport returns a plain object with no clone(), and its
// text() drains the stream, so the retry hook and the prompt-rejection check
// must share one read. Returns the body text; never mutates the response.
async function readBodyText(response) { ... }
```

Rules:

- If `typeof response.clone === "function"`, read `response.clone().text()` —
  the original stream stays untouched, exactly as `combo.js` and
  `imageGenerationCore.js` require.
- Otherwise call `response.text()` **once** and memoise the promise in a
  module-level `WeakMap` keyed by the response object. A second
  `readBodyText(sameResponse)` returns the same promise; nothing is written
  onto the response itself.
- Never throw: on read failure resolve to `""`.

### Why not rebind `response.text` / `response.json`

An earlier draft of this phase proposed rebinding those methods so later readers
would see the cached body. That is **rejected**. Three live callers clone and
re-read the same response object:

- `open-sse/services/combo.js:506` — `result.clone().json()` for the zero-content
  peek
- `open-sse/services/combo.js:561` — `result.clone().json()` for the error body
- `open-sse/services/combo.js:868` — `res.clone().json()` in the stream path
- `open-sse/handlers/imageGenerationCore.js:162` — `providerResponse.clone().text()`

Rebinding would make their second read return a cached body instead of a fresh
stream, corrupting combo fallback and image-generation fallback. The `WeakMap`
approach leaves every one of those call sites working unchanged.

`open-sse/utils/error.js` needs a change. Verified on disk:

```js
// error.js:59-70
export async function parseUpstreamError(response, executor = null) {
  let bodyText = "";
  try {
    bodyText = await response.text();   // :62 — reads FIRST
  } catch { bodyText = ""; }

  if (executor && typeof executor.parseError === "function") {
    const parsed = executor.parseError(response, bodyText);   // :70 — receives ITS OWN read
```

`parseUpstreamError` reads the body itself, **before** consulting the executor, and
passes its own result. On the bypass path that stream is already drained by the
executor's memoised read, so `bodyText` arrives at `parseError` as `""` and the
phase-02 classifier never fires in production.

Therefore phase 01 must also change `AntigravityExecutor.parseError` to call
`readBodyText(response)` itself and prefer that value over the incoming
`bodyText`:

```js
async parseError(response, bodyText) {
  const body = await readBodyText(response) || bodyText;   // memoised; one real read
  ...
}
```

### 3a. `parseError` becoming async is a two-file change

`parseError` is synchronous today on every executor. Verified at
`open-sse/utils/error.js:70`:

```js
const parsed = executor.parseError(response, bodyText);   // NOT awaited
if (parsed && typeof parsed === "object") { ... }
```

If `parseError` returns a Promise, that guard **passes** — a Promise is an
object — and `parsed.message` / `parsed.status` are `undefined`, so the function
silently falls back to the generic status message. The 400 downgrade would never
be applied, and nothing would throw. That is exactly the class of bug this suite
exists to remove, so it must be closed here rather than discovered later.

Phase 01 therefore has **two** edits, not one:

1. `open-sse/executors/antigravity.js` — `parseError` becomes `async` and reads
   via `readBodyText`.
2. `open-sse/utils/error.js:70` — `await executor.parseError(...)`.

`parseUpstreamError` is already `async`, so the `await` is free. It is safe for
the other executors: their `parseError` returns a plain object, and
`await` on a non-Promise returns it unchanged.

Test case 9 pins this: an async `parseError` must still produce a usable
`message` through `parseUpstreamError`, not the status fallback.

### 3b. Double-read on the real-Response path

`readBodyText` clones when `clone()` exists, so calling it from both the retry
hook and `parseError` costs two clones but leaves the original stream usable —
which is what `combo.js` and `imageGenerationCore.js` depend on. On the bypass
path the WeakMap means exactly one underlying read regardless of how many
callers ask. Test case 3 and test case 5 together pin both halves.

Also note: `createBypassRequest`'s `json()` (`proxyFetch.js:459-460`) delegates to
`text()`, so a second `json()` on the bypass object is equally dead. The memo
covers `text()` reads; nothing in this suite reads `.json()` off a bypass object,
but a future caller must go through `readBodyText`.

Then use the helper at `antigravity.js:466` instead of the inline
`clone().text()`, and export it so phase 02 reuses the same memo.

## 4. Files

- `open-sse/executors/antigravity.js` — add helper, make `parseError` async, replace the inline read.
- `open-sse/utils/error.js` — `await executor.parseError(...)` at `:70`.
- `tests/unit/antigravity-read-body-once.test.js` — new.

## 5. Test cases

| # | Case | Expectation |
|---|---|---|
| 1 | clone-less object with a JSON body | returns the body text; parsed `error.message` visible to the caller |
| 2 | clone-less object, two consecutive `readBodyText` calls | same promise, one underlying read, both non-empty |
| 3 | real `Response` | body readable, original stream still consumable afterwards |
| 4 | `text()` rejects | resolves to `""`, no throw |
| 5 | **response object is not mutated** | after the call, `response.text` and `response.json` are the same functions they were before |
| 6 | a caller clones the response *after* `readBodyText` ran (combo shape) | clone yields a fresh, fully readable body |
| 7 | **`computeRetryDelay` on a clone-less 429** | parses the body message and returns a delay derived from it — **RED on unfixed code**, which is the point of this phase |
| 8 | `computeRetryDelay` then `parseUpstreamError` on the same response | both see a non-empty body; the stream is consumed exactly once in total |
| 9 | **async `parseError` through `parseUpstreamError`** | `message` is the real text, not `DEFAULT_ERROR_MESSAGES[status]` — pins the `await` at §3a |

> Note on test 7: the *generic* `parseUpstreamError` path already works today
> (`error.js:62` performs the first, successful read). It is the **retry hook**
> that is blind. Test 7 must therefore drive `computeRetryDelay`, not
> `parseUpstreamError` — an assertion on the latter alone would pass on unfixed
> code and prove nothing.

## 6. Verification

```bash
cd tests && npx vitest run unit/antigravity-read-body-once.test.js --maxWorkers=2
cd tests && npx vitest run unit/antigravity-retry-hook.test.js --maxWorkers=2
npx eslint open-sse/executors/antigravity.js
```

All green, and `antigravity-retry-hook.test.js` must not regress.

## 7. Done criteria

- Helper exported, used at `antigravity.js:466`, ≤ 40 lines, no nesting > 3.
- 9 new tests pass.
- No existing antigravity test regresses.
