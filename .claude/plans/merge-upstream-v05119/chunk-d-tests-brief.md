# Chunk D — test-file conflict resolution

Repo root: `C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router`

An in-progress merge of `upstream/master` (v0.5.119) into branch
`feat/antigravity-upstream-sync-v0.5.119` left conflict markers.

## Files you own (edit these and nothing else)

- `tests/unit/opencode-fingerprint.test.js` — 1 hunk
- `tests/unit/executor-const-guard.test.js` — 1 hunk
- `tests/unit/cline-free-tier-models.test.js` — 1 hunk
- `tests/translator/__snapshots__/golden-url-header.test.js.snap` — 22 hunks (add/add)

## Hard rules

- Edit ONLY those four files.
- Run NO git commands (no add / commit / checkout / restore). The orchestrator owns the index.
- Remove every `<<<<<<<`, `=======`, `>>>>>>>` marker.
- Do not weaken assertions. Never delete or skip a test just to make it pass.

## Resolution policy

### The three unit tests

Both sides added cases. Take the union: keep every test case from both sides.
Where the same case exists on both sides with different expectations, the merged
source is authoritative — read the merged implementation under `open-sse/` and
keep the assertion that matches it.

### golden-url-header.test.js.snap

This is an add/add conflict (both sides created the snapshot). It is a generated
snapshot, so do not hand-merge 22 hunks by eye and do not invent entries.

Instead:

1. Take the upstream side as the base (upstream owns the canonical golden set).
2. Run the test with `-u` style regeneration ONLY if the harness allows it:

```bash
cd C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router/tests
npx vitest run translator/golden-url-header.test.js
```

3. If it fails because the snapshot is stale, regenerate it:

```bash
cd C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router/tests
npx vitest run translator/golden-url-header.test.js -u
```

4. Report the diff summary of the regenerated snapshot against the upstream
   version — if the regeneration changed more than the conflict hunks, say how much.

If vitest is not installed in `tests/`, run `bun install` inside `tests/` first
(npm install crashes here with an arborist error), then retry.

## Verification (must pass before you report)

```bash
cd C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router
grep -rn "^<<<<<<<\|^=======\|^>>>>>>>" tests/unit/opencode-fingerprint.test.js tests/unit/executor-const-guard.test.js tests/unit/cline-free-tier-models.test.js tests/translator/__snapshots__/golden-url-header.test.js.snap
```

Must print nothing. Then run those three unit tests plus the golden test and
report pass/fail counts verbatim.

Note: this suite is NOT expected to be all-green on a plain checkout. Judge only
whether YOUR four files parse and whether their tests fail for reasons unrelated
to conflict markers.
