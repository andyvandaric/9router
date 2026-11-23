# Chunk A — Next.js security patch bump (isolated worktree)

## Objective

Clear the advisory that aborts the production build. Installed version is 16.4.3;
the advisory resolver reports a ready security target of **16.4.6**. Same major, so
this is a patch bump with no codemods.

## Where to work

- Worktree root: `C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router/.claude/worktrees/next-security-16-4-6`
- Branch: `chore/nextjs-security-16.4.6`, based on master @ `4fc48afb`.
- Use absolute forward-slash paths in every Bash call.

The main checkout one level up is a freshly published release. Do not read from it,
write to it, or run package commands in it.

## Editing rules

- Native Read/Edit/Write tools only. No shell heredocs, no sed, no python file writes.
- Do not commit, push, tag, or publish. Leave the tree dirty for the orchestrator.
- Leave `README.md`, `CHANGELOG.md`, every file under `tests/`, and `src/mitm/manager.js`
  / `src/mitm/server.js` untouched.

## Edit 1 — dependency pins

File: `package.json` at the worktree root.

Three dependency strings move to the patched line:

| dependency | from | to |
|---|---|---|
| `next` | `^16.4.2` | `^16.4.6` |
| `eslint-config-next` | `16.4.2` | `16.4.6` |
| `@next/third-parties` | `^16.2.9` | `^16.4.6` |

Change only those three values. Do not reorder keys, do not reformat, do not touch
the version field — the release version is already final.

## Edit 2 — pin the advisory policy

File: `next.config.mjs` at the worktree root.

The `experimental` block currently holds `proxyClientMaxBodySize`,
`serverComponentsHmrCache`, and `optimizePackageImports`. Insert a new first entry:

```js
// Pin the advisory policy so the build-time nudge is deterministic instead of
// inheriting whatever default the installed Next release ships.
agentUpgrade: "security",
```

Preserve every existing key and comment in that block and in the rest of the file.

## Verification (run all four, report each result honestly)

1. `npm install --no-audit --no-fund` in the worktree. Slow — background it.
   Afterwards print `node -e "console.log(require('<worktree>/node_modules/next/package.json').version)"`.
   Must be `>= 16.4.6`.

2. Build gate. From the worktree:
   ```
   NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=3072 npx next build --webpack
   ```
   Background it; expect several minutes. Success = exit code 0 and no
   `SecurityFatalError` anywhere in the log. If it dies on memory, retry with a
   higher heap. If it fails for a reason unrelated to the advisory, quote the exact
   error lines and stop — do not attempt unrelated fixes.

3. `npx eslint .` from the worktree root. Report pass/fail plus the first errors.

4. Regression spot-check of the Antigravity work. From the worktree's `tests/`
   directory, ensure `node_modules` exists (prefer `bun install`; npm's arborist
   crashes in that directory), then:
   ```
   npx vitest run unit/antigravity-ua-parity.test.js unit/antigravity-prompt-rejection.test.js unit/antigravity-execute-override.test.js
   ```
   Report pass/fail counts. If the runner cannot start for environment reasons, say
   so plainly instead of inferring a result.

## Report back

Sections, in this order:

1. **Files changed** — exact list, plus `git -C <worktree> status --porcelain`.
2. **Next version installed**
3. **Build result** — exit code, whether `SecurityFatalError` appeared, and the last
   20 lines of the build log.
4. **Lint result**
5. **Antigravity tests result** — counts.
6. **Blockers** — exact error text for anything that failed.

Never claim a step succeeded unless you actually ran it and saw it pass.
