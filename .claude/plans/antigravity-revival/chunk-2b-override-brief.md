# Chunk 2B — execute override, parseError 400 downgrade, registry retry

Repo root: C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router

Chunk 2A already landed and is verified: `isAntigravityPromptRejection` and
`moveSystemInstructionToContents` are exported from
`open-sse/executors/antigravity.js`. Build on them; do not rewrite them.

## Files you own

1. `open-sse/executors/antigravity.js` — add `async execute(args)` override and the
   `parseError` 400 downgrade
2. `open-sse/providers/registry/antigravity.js` — `retry["429"].attempts` 3 → 0
3. `tests/unit/executor-const-guard.test.js` — its `:44-46` describe label and
   assertion pin attempts=3; make them 429=0, 503=3
4. `tests/unit/antigravity-execute-override.test.js` — new

## The execute override

Add to `AntigravityExecutor`. It must call `super.execute(args)` and handle three
429 shapes IN THIS ORDER (prompt rejection wins over transient):

```
result = await super.execute(args)
if (status is 429 or 409) and isAntigravityPromptRejection(status, body):
    moved = moveSystemInstructionToContents(args.body)
    if (moved) result = await super.execute({...args, body: moved})   // exactly once
if (still rejected) -> parseError maps to 400
```

Read the body with the existing `readBodyText(response)` — do NOT call clone() directly.
Skip the retry for image models (use the existing `isImageModel` helper).

## The transient row (this is what attempts:0 removed)

With `attempts: 0`, `base.js:114` returns before any retry. The override must
restore the absorbing capacity for TRANSIENT 429s only: overload/capacity shapes
matched by the existing `ANTIGRAVITY_TRANSIENT_ERROR_PATTERNS`, or a `Retry-After`
at or under `MAX_RETRY_AFTER_MS`. Budget: 2 attempts with backoff.
Genuine quota 429s (details[] with reset info) get NO retry — return as-is.

## The parseError downgrade

In the existing `async parseError`, if `isAntigravityPromptRejection` is true,
return `{ status: 400, message: ANTIGRAVITY_PROMPT_REJECTED_MESSAGE }`.
Message must state plainly: not your quota, Antigravity refuses certain
third-party agent text in the system prompt, the known strings are rewritten.

## Tests (write FIRST, run to RED)

1. prompt rejection → exactly one extra upstream call, body had system text moved
2. retry also rejected → total upstream calls == 2, returns the 400 path
3. transient 429 (`high traffic` message, no details) → retried with backoff
4. genuine quota 429 (details[] with retryDelay) → NOT retried
5. bare rejection with no systemInstruction to move → not downgraded
6. image model 429 → no system-text retry
7. parseError on a prompt rejection → status 400
8. registry declares attempts 0 for 429 and 3 for 503

## Verify

```
cd tests && npx vitest run unit/antigravity-execute-override.test.js --maxWorkers=2
cd tests && npx vitest run unit/executor-const-guard.test.js unit/antigravity-retry-hook.test.js unit/antigravity-quota-routing.test.js --maxWorkers=2
npx eslint open-sse/executors/antigravity.js open-sse/providers/registry/antigravity.js
```

No commits. Do not modify `computeRetryDelay`.