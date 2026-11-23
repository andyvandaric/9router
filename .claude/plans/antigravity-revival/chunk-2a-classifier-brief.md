# Chunk 2A — Prompt-rejection classifier & mover

Repo root: C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router

Follow the phase-02 brief, but ONLY these two functions and their tests:

Files you own:
- `tests/unit/antigravity-prompt-rejection.test.js` — new
- `open-sse/executors/antigravity.js` — add `isAntigravityPromptRejection` and `moveSystemInstructionToContents` ONLY (exported, no other edits)

What to implement:
1. `isAntigravityPromptRejection(status, bodyText)` — true IFF:
   - status is 429 OR 409
   - body parses to error.status === "RESOURCE_EXHAUSTED"
   - error.message matches ^Resource has been exhausted \(e\.g\. check quota\)\.?$
   - error.details is absent or empty array

2. `moveSystemInstructionToContents(body)` — if body.request.systemInstruction has text parts, prepend them to the first user turn and remove systemInstruction; return null if nothing to move.

Tests (write these FIRST, run to RED, then implement):
- 429 with bare message, no details → true
- 429 with details array → false
- 429 different message → false
- 403 same message → false
- 409 bare → true (chat.js treats 409 like 429)
- moveSystemInstructionToContents: with system text → parts moved to first user turn, systemInstruction removed, original untouched
- same, no system text → null
- bare rejection on request with NO systemInstruction → classifier must be false (handled by execute override later)

Run: `cd tests && npx vitest run unit/antigravity-prompt-rejection.test.js --maxWorkers=2`

No other files. No execute override, no registry change, no parseError change in this chunk.