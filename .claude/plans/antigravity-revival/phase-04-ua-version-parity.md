# Phase 04 — User-Agent and version parity

**Suite**: `antigravity-revival`
**Status**: COMPLETED
**Wave**: 4
**Depends on**: nothing (independent of 01/02/03)
**Blocks**: nothing

---

## 1. Why

Two layers disagree about the client identity.

| Layer | Constant | Value today |
|---|---|---|
| Executor (native path) | `open-sse/providers/shared.js:98-101` | `ANTIGRAVITY_IDE_VERSION = "2.24.0"`, UA `antigravity/hub/2.24.0 darwin/arm64` |
| MITM rewrite | `src/mitm/antigravityIdeVersion.js:7` | `"2.24.0"`, rewrite produces `antigravity/2.24.0` |

The MITM rewrite (`antigravityIdeVersion.js:17-20`) replaces
`antigravity/<anything>` with `antigravity/2.24.0`, which **drops the `hub/`
segment and the platform suffix**.

Consequences, both verified externally:

1. The `hub/` segment is load-bearing for quota visibility. Without it the
   `gemini-argon-wtu-weekly` bucket is absent from `retrieveUserQuotaSummary`
   even though the call returns 200 (robinebers/openusage #1676, A/B tested on
   the same token, project, endpoint and body).
2. `2.24.0` (2026-10-15) is about a month stale. Google's floor for the
   `-high` Flash models is `>= 2.9.0`; a legacy UA gets **404**, not 429
   (CLIProxyAPI #6185). 2.24.0 clears the floor, but barely.

The live version is discoverable without auth:
`https://antigravity-hub-auto-updater-974169037036.us-central1.run.app/manifest/latest-arm64-mac.yml`
returns `version: 2.32.2` (checked 2026-11-18).

## 2. Behaviour to establish (write the test first)

1. The MITM rewrite preserves the `antigravity/hub/<version> <platform>`
   shape — it replaces only the version token, not the whole UA.
2. A UA that does not match the Antigravity Hub shape is left untouched.
3. Both layers read the version from **one** source.
4. Changing the version constant changes both the executor UA and the MITM
   rewrite target, proven by a single test.

## 3. Design

### 3a. Which file owns the constant

`ANTIGRAVITY_IDE_VERSION` is declared **twice**, independently:

| File | Module kind | Line |
|---|---|---|
| `src/mitm/antigravityIdeVersion.js` | **CJS** (`"use strict"`, `module.exports`) | `:7` |
| `open-sse/providers/shared.js` | **ESM** | `:98` |

The MITM file imports nothing today — it is a standalone CJS module. So the
problem is not a broken import (an earlier draft of this phase, and a reviewer,
both assumed one existed); it is duplicated state that will drift.

Dependency direction must be **ESM → CJS**, which Node supports natively and
without warnings. The reverse (CJS `require()` of an ESM module) only works
through the typeless-package interop path and emits
`MODULE_TYPELESS_PACKAGE_JSON` on every load.

Therefore:

- `src/mitm/antigravityIdeVersion.js` (CJS) becomes the owner: it keeps the
  version and exports a builder `buildAntigravityUserAgent(version)` plus the
  constant itself via `module.exports`.
- `open-sse/providers/shared.js` (ESM) imports the constant from that CJS module
  and derives `ANTIGRAVITY_IDE_USER_AGENT` from the same builder. No second
  literal.
- The comment at `shared.js:95-97` documenting the deliberate impersonation of
  the Hub client moves with the constant.

### 3b. Shape-preserving rewrite

`rewriteAntigravityUserAgent` (`antigravityIdeVersion.js:17-20`) currently
replaces `antigravity/<anything>` with `antigravity/<version>`, dropping the
`hub/` segment and the platform suffix.

The rewrite must match **both** shapes and preserve whatever follows, branching on
whether the input carried `hub/`:

```js
if (/^antigravity\/hub\//.test(ua))  -> `antigravity/hub/${version}` + suffix after the version token
else if (/^antigravity\//.test(ua))  -> `antigravity/${version}`  + suffix after the version token
else                                 -> ua unchanged
```

Both branches preserve the trailing platform suffix (` darwin/arm64`) verbatim;
the two branches differ only in whether `hub/` is re-emitted. A single
non-capturing template cannot emit both shapes, so the branch is required — say
so in the code comment rather than reaching for one clever regex.

Rationale for accepting the bare form: the only IDE-shape fixture in the tree is
`antigravity/2.22.0` (`tests/unit/antigravity-ide-version.test.js:17`), and no
live capture of a current IDE UA exists yet (see §8). A rewrite that only
recognised `antigravity/hub/…` would be a silent no-op for every client that
sends the bare form — which is precisely the shape this phase exists to fix.

Do **not** change the platform string. The `shared.js` comment documents
deliberately impersonating the macOS-arm64 Hub client regardless of host OS;
that decision stands until a live capture says otherwise.

### 3c. Version bump and the full pin list

Version 2.24.0 → 2.32.2 (live manifest, checked 2026-11-18). Every site that
pins the old value:

| File | Line | Note |
|---|---|---|
| `src/mitm/antigravityIdeVersion.js` | `:7` | owner of the constant |
| `open-sse/providers/shared.js` | `:99` | becomes an import |
| `src/app/api/providers/[id]/test/testUtils.js` | `:242` | hardcoded fallback UA — replace the literal with the builder. Unreachable today because the registry always sets `loadCodeAssistUserAgent` (`registry/antigravity.js:97`), but it is a second source of truth |
| `tests/unit/antigravity-retry-hook.test.js` | `:78` | UA assertion |
| `tests/unit/antigravity-retry-hook.test.js` | `:83` | **`expect(h).not.toHaveProperty("Accept")`** — inverts under §4b. See below |
| `tests/unit/antigravity-usage-headers.test.js` | `:29` | UA assertion |
| `tests/unit/antigravity-weekly-quota.test.js` | `:306` | UA assertion |
| `tests/unit/antigravity-ide-version.test.js` | `:10,12,17,35,36,63` | has its own `CURRENT_VERSION = "2.22.0"` |
| `tests/__baseline__/providers-baseline.json` | `:32` | regenerate via the snapshot script |

**Do not touch `tests/unit/antigravity-mitm.test.js`** — it contains no UA and no
version literal. An earlier draft listed it; that was a phantom entry.

**`CURRENT_VERSION` in `antigravity-ide-version.test.js` is a client fixture, not
a product pin.** It simulates what a client sends so the rewrite can be observed
replacing it. Do **not** replace it with the product constant — that would make
the `:35` rewrite assertion vacuous (input and expected output identical). Leave
it as a deliberately different value; that difference is what makes the test
meaningful. Only update the line references if the surrounding code shifts.

### 3d. The Accept-header test inversion

§4b adds `Accept: text/event-stream` on streaming calls.
`tests/unit/antigravity-retry-hook.test.js:83` currently asserts the opposite:

```js
expect(h).not.toHaveProperty("Accept");
```

with `buildHeaders(credentials, true)`. That test encodes today's behaviour, which
§4b deliberately changes. It must be **inverted**, not deleted:

```js
expect(h["Accept"]).toBe("text/event-stream");
```

and a companion assertion added: `buildHeaders(credentials, false)` has no
`Accept`. Deleting the assertion instead of inverting it would leave the streaming
path untested.

If the team would rather not change streaming behaviour in this suite, then §4b
must be dropped entirely rather than left half-applied — a header added without
its test updated is K6 noise. The decision is: add it and invert the test.

## 4. Files

- `open-sse/providers/shared.js` — version constant + UA builder.
- `src/mitm/antigravityIdeVersion.js` — shape-preserving rewrite.
- `open-sse/executors/antigravity.js` — add the streaming `Accept` header.
- `tests/unit/antigravity-ua-parity.test.js` — new.
- The four pinned test files listed above — value updates only.

## 4b. Streaming Accept header

`AntigravityExecutor.buildHeaders` (`antigravity.js:164-170`) overrides
`BaseExecutor.buildHeaders` and returns early, so it never reaches the base's

```js
if (stream) {
  headers["Accept"] = "text/event-stream";
}
```

(`base.js:71-73`). Every streaming Antigravity call therefore goes out without
`Accept: text/event-stream`, unlike the base path and unlike the real client.

Fix: add the same conditional to the executor's `buildHeaders`, using the
`stream` argument it already receives. Behaviour change is limited to streaming
calls; non-streaming requests stay header-identical.

Test: `buildHeaders(credentials, true)` contains the header;
`buildHeaders(credentials, false)` does not.

## 5. Test cases

| # | Case | Expectation |
|---|---|---|
| 1 | rewrite on `antigravity/hub/2.24.0 darwin/arm64` | version replaced, `hub/` and `darwin/arm64` intact |
| 2 | rewrite on bare `antigravity/2.22.0` | version replaced, bare shape kept (§3b) |
| 3 | rewrite on bare `antigravity/2.22.0 darwin/arm64` | version replaced, **platform suffix preserved**, still bare shape |
| 4 | rewrite on a non-Antigravity UA | left untouched |
| 5 | builder output | `antigravity/hub/<version> darwin/arm64` |
| 6 | executor UA equals builder output | single source proven |
| 7 | `buildHeaders(credentials, true)` | contains `Accept: text/event-stream` (§3d) |
| 8 | `buildHeaders(credentials, false)` | has no `Accept` |

## 6. Verification

```bash
cd tests && npx vitest run unit/antigravity-ua-parity.test.js --maxWorkers=2
cd tests && npx vitest run unit/antigravity-ide-version.test.js unit/antigravity-retry-hook.test.js unit/antigravity-usage-headers.test.js unit/antigravity-mitm.test.js unit/antigravity-weekly-quota.test.js --maxWorkers=2
node tests/__baseline__/snapshot-providers.mjs
node tests/__baseline__/verify-providers.mjs
npx eslint open-sse/providers/shared.js src/mitm/antigravityIdeVersion.js src/app/api/providers/[id]/test/testUtils.js
```

## 7. Done criteria

- MITM rewrite is shape-preserving; one test proves the non-hub UA is untouched.
- Version lives in exactly one place (the CJS module), ESM imports it.
- The CJS module stays **import-free**: it is copied into the standalone/CLI MITM
  bundle (`.next/standalone/src/mitm/server.js:14`), so it must not acquire a
  dependency on `open-sse` or anything bundled only for the Next server.
- 8 new tests pass (`antigravity-ua-parity.test.js`); `retry-hook.test.js`
  inverted per §3d; the other pinned suites updated per §3c.
- The `shouldRewriteMetadata` guard is byte-identical to today — diff it and
  confirm. It is what keeps non-Antigravity catalog/passthrough traffic
  untouched, and it must not be broadened.
- Every site in §3c's table updated; provider baseline regenerated and committed.

## 9. Live outcome (2026-11-19)

The `hub/` quota-visibility premise in §1 **did not reproduce**. A/B against one
account on `retrieveUserQuotaSummary` returned the same four buckets
(`gemini-weekly`, `gemini-5h`, `3p-weekly`, `3p-5h`) with status 200 for all
three UAs: `antigravity/hub/2.32.2 darwin/arm64`, `antigravity/2.32.2
darwin/arm64`, and the stale `antigravity/hub/2.24.0 darwin/arm64`. The
`gemini-argon-wtu-weekly` bucket named in the external report does not appear on
the current upstream under any shape.

What this does and does not invalidate:

- Still correct: 2.24.0 was a month stale, the shape-preserving rewrite is right
  regardless, and having one source for the version removes real drift.
- Not proven: that the `hub/` segment controls quota visibility. Treat §1's
  claim as an unverified third-party observation, not a result obtained here.
- The 404-on-legacy-UA finding (§1 item 2) was not re-tested; it needs an
  account old enough to still be below Google's model floor.

## 10. Open question (does not block)

Whether Google validates the body's `metadata.ideVersion` independently of the
User-Agent is UNVERIFIED — every published probe held the payload constant and
varied only the UA. This phase therefore changes the UA path only and leaves
`shouldRewriteMetadata` (which rewrites body metadata when present) exactly as
it is.
