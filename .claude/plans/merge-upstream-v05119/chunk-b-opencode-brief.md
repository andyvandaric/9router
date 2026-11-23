# Chunk B — opencode provider/capability conflict resolution

Repo root: `C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router`

An in-progress merge of `upstream/master` (v0.5.119) into branch
`feat/antigravity-upstream-sync-v0.5.119` left conflict markers.

## Files you own (edit these and nothing else)

- `open-sse/providers/capabilities.js` — 3 conflict hunks
- `open-sse/executors/opencode.js` — 2 conflict hunks

## Hard rules

- Edit ONLY those two files.
- Run NO git commands (no add / commit / checkout / restore). The orchestrator owns the index.
- Remove every `<<<<<<<`, `=======`, `>>>>>>>` marker.
- Plain ESM JavaScript, no TypeScript. Keep the exported contract exactly as
  existing callers in `open-sse/` and `src/` import it.
- Do not reformat code outside a conflict hunk.

## Intent that must both survive

Our fork carries the opencode free-tier work: egress rotation, free-tier
403 `FreeTierError` classification, session rotation, tool aliasing, dual
session-id headers, curated deepseek lanes. That work is the fork's reason for
existing and must not be silently dropped by upstream's version of the file.

Upstream also landed real fixes in these same files (current inference endpoint,
retrying free-lane overload 429, dropping rejected sessions, proxy passthrough).

Resolution:

1. Our free-tier hardening survives intact.
2. Upstream's newer fixes survive too.
3. Where both do the same thing, take upstream's structure and re-apply our delta on top.
4. `capabilities.js`: union the tables — a capability declared by either side must not disappear.

## Verification (must pass before you report)

```bash
cd C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router
grep -n "^<<<<<<<\|^=======\|^>>>>>>>" open-sse/providers/capabilities.js open-sse/executors/opencode.js
node --input-type=module -e "await import('file:///C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router/open-sse/providers/capabilities.js'); console.log('capabilities ok')"
node --input-type=module -e "await import('file:///C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router/open-sse/executors/opencode.js'); console.log('opencode ok')"
```

The grep must print nothing. Both imports must succeed.

## Report format

Per file: resolution per hunk, an explicit list of every fork-only free-tier
behaviour preserved, and the verbatim verification output.
