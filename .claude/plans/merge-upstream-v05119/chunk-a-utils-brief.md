# Chunk A — open-sse/utils conflict resolution

Repo root: `C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router`

An in-progress merge of `upstream/master` (v0.5.119) into branch
`feat/antigravity-upstream-sync-v0.5.119` left conflict markers.

## Files you own (edit these and nothing else)

- `open-sse/utils/proxyFetch.js` — 4 conflict hunks
- `open-sse/utils/opencodeFingerprint.js` — 2 conflict hunks

## Hard rules

- Edit ONLY those two files.
- Run NO git commands (no add / commit / checkout / restore). The orchestrator owns the index.
- Remove every `<<<<<<<`, `=======`, `>>>>>>>` marker.
- Plain ESM JavaScript. No TypeScript. Functions under 50 lines, no deep nesting.
- Do not reformat code outside a conflict hunk.

## Intent that must both survive

### proxyFetch.js

Our side hardened two things: dead keep-alive sockets being silently reused, and
proxy-pool egress rotation that must preserve the caller's User-Agent. Upstream
commit `963787f7` ships the same keep-alive intent, so upstream's structure is
usually the better base. For each hunk decide:

- If upstream already implements our intent correctly, take upstream.
- If our side carries extra behaviour upstream lacks (strict-proxy fail-closed,
  pool failover, UA preservation), keep our code and graft it onto upstream's shape.
- Never lose either capability.

### opencodeFingerprint.js

Upstream is authoritative for the device-fingerprint shape. Our side added
session rotation and extra session-id headers on top. Keep upstream's fingerprint,
preserve our rotation and header additions layered over it.

## Verification (must pass before you report)

```bash
cd C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router
grep -n "^<<<<<<<\|^=======\|^>>>>>>>" open-sse/utils/proxyFetch.js open-sse/utils/opencodeFingerprint.js
node --input-type=module -e "await import('file:///C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router/open-sse/utils/proxyFetch.js'); console.log('proxyFetch ok')"
node --input-type=module -e "await import('file:///C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router/open-sse/utils/opencodeFingerprint.js'); console.log('fingerprint ok')"
```

The grep must print nothing. Both imports must succeed.

## Report format

Per file: which side won each hunk and why, every fork-only behaviour preserved,
and the verbatim verification output.
