# Release v0.5.121 — Next.js 16.4.6 security patch

## Why

`v0.5.120-andyvandaric-patch` is the currently published fork-patch. Its tarball
(`9router-latest.tgz`, consumed by the README one-liner installers) bundles
**next 16.4.3** at `package/app/node_modules/next` — the advisory-affected
version. `master` already carries the fix at commit `334d5763`, but that never
reached a release asset. This release ships the patched build to every one-liner
installer.

Proven by extracting `package.json` from the published asset:
`next bundled in released tarball: 16.4.3`.

## Scope

Four files, no source code:

| File | Change |
|---|---|
| `package.json` | `version` `0.5.120` → `0.5.121` |
| `cli/package.json` | `version` `0.5.120` → `0.5.121` |
| `CHANGELOG.md` | new top section `# v0.5.121-andyvandaric-patch (2026-11-20, fork)` |
| `README.md` | additive "catatan terbaru" block only |

Both package versions must match the tag or `release-assets.yml` hard-fails at
the validate step.

## Hard constraints

- **README must not be overwritten.** Only insertion of one new block. Every
  existing line — the ACS installer TIP box, the AndyVandaric patch list, the
  mission NOTE, the i18n links — stays byte-identical.
- Do not touch `src/mitm/manager.js` / `src/mitm/server.js` (pre-existing,
  unrelated).
- Do not touch any file under `tests/`, `open-sse/`, `src/`.
- No shell file writes. Native Read/Edit/Write only.
- Do not commit, tag, or push. Leave the tree dirty; the orchestrator handles
  release mechanics.

## CHANGELOG content

The `release-assets.yml` workflow extracts this section verbatim for the GitHub
release notes, so it is the authoritative description. It must state:

1. The dependency bump (next `^16.4.2`→`^16.4.6`, `eslint-config-next`
   `16.4.2`→`16.4.6`, `@next/third-parties` `^16.2.9`→`^16.4.6`) and that this
   is a patch bump with no codemods.
2. The real exposure this closes: the previous tarball shipped 16.4.3.
3. Verification evidence: build exit 0 with 0 `SecurityFatalError`, advisory API
   reports `unaffected` for 16.4.6, antigravity unit tests 33/33.
4. A note that `agentUpgrade: "security"` was considered and rejected as a no-op
   because `config-shared.js` already defaults to it — so the patch stays
   dependency-only and `next.config.mjs` is unchanged.

## README content

One new block, placed immediately after the existing "AndyVandaric Custom
Patches" IMPORTANT box (before its closing `---` separator for the Mission NOTE),
or at the top of that list as item 0. Whichever reads cleanest — but the existing
numbered list must keep its numbers and wording.

The block must tell Indonesian-speaking users, in the same voice as the rest of
the fork section:

- Versi terbaru: `v0.5.121-andyvandaric-patch`.
- What changed: Next.js 16.4.3 → 16.4.6, closes a security advisory.
- That re-running the one-liner installer picks it up automatically, and the
  data in `~/.9router` is untouched.
- Keep it short — this is a security note, not a feature announcement.

## Verification

1. `git diff --stat` shows exactly four files.
2. `git diff README.md` is additive only — zero deletions. Prove with
   `git diff --numstat README.md` (second column must be `0`).
3. `node -e` prints both versions as `0.5.121`.
4. The CHANGELOG heading exactly matches `# v0.5.121-andyvandaric-patch` with a
   date suffix, so the workflow's `startsWith` match succeeds.
