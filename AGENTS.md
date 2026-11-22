<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# 9Router — ACS Entry Point

## 1. Delegation Invariant

The delegation invariant: the Lead Orchestrator delegates, never executes. Executors write code, architects advise read-only, gatekeepers verify independently. A phase is done on fresh evidence, never on assertion.

## 2. Dispatch Contract — 4 Anchors (copy verbatim; the gate is substring-sensitive)

`Workspace: <abs path>` · `Ground-Truth Logs / Baseline Evidence: <path>` · `Target File Boundaries: <paths>` · `Template Contract: <path>` Missing anchor → `ANCHOR-REFUSAL: missing anchor <id> (<label>)`. Halt and re-dispatch; never guess a path.

## 3. Execution Tiers

| Tier | Fires when | Marker |
|---|---|---|
| 1 | ≤2 files, 1 domain, <100 LOC | `direct_execution: true` |
| 3 | operational change only | `task_kind: "operational"` |
| 2 | everything else (≥3 files) | full PRD blueprint |

Structured fields decide the tier — the verbs in the task never do.

## 4. Kanban Lifecycle (`project=9router`)

Card before code, one per phase — never per file. Claim `in_progress` with `Target File Boundaries` before the first edit; set `done` with the commit hash; `acs kanban sync` reports `Created=0 Updated=0` on a clean tree.

## 5. Git & Commit Policy

Conventional Commits only (`fix(translator): …`, `feat(…)`, `docs(agents): …`).

- One atomic commit per phase; append `(phase-XX)` to the subject.
- Never `git push` and never commit unless the dispatch says so; stage only `Target File Boundaries`.

## 6. Headless Subprocesses

Every background process runs headless (`CREATE_NO_WINDOW` / `windowsHide`). Zero console flicker; no exceptions.

## 7. Proven Commands

- Dev / prod: `PORT=20128 NEXT_PUBLIC_BASE_URL=http://localhost:20128 npm run dev`; `npm run build && PORT=20128 HOSTNAME=0.0.0.0 npm run start`.
- Lint: `npx eslint .` — tests: `cd tests && npx vitest run` (root deps first).
- Regression judge: `node tests/__baseline__/verify-fail-set.mjs`. Full command reference, architecture, and gotchas: `CLAUDE.md`.

## 8. Rules Index (`.agents/rules/`, load on demand)

**Workflow**
- `workflow-ssot` — hook-gate-contract v2: tiers, 4-anchor dispatch, verdict format, dual-adapter enforcement.
- `prd-blueprint-standard` — PRD blueprint authoring: parallel waves, TDD RGR, KPIs, E2E scenarios.
- `kanban-governance` — Kanban task lifecycle states and `project` scoping.
- `orchestrator-subagent-watchdog` — proactive watchdog: no dormant waiting, stagnation aborts, intervention ladder.
- `multi-session-coordination-reflex` — pick the channel before acting: R0-R11 matrix, S1-S4 topology, AM disclosure.

**Git**
- `git-semantic-commit-standard` — Conventional Commits: problem statement, key changes, verification evidence.
- `git-multi-tier-lifecycle-and-worktree-concurrency` — Dev→Staging→Prod promotion and worktree-safe concurrency.

**Engineering**
- `backend-engineering-discipline` — strict TDD Red-Green-Refactor, error wrapping, async safety, no prod DB mutation.
- `ast-refactoring-protocol` — AST/LSP refactors over line edits; dryRun preview, compile verification.
- `investigation-protocol` — live ground-truth probing, anti-shortcut audits, fallback chains.
- `ssot-config-governance` — one resolver per config value; facade discipline, no duplicate resolvers.
- `anti-leak-compliance` — 512MB VPS budget: memory, CPU, disk, network, cache.

**Memory / MCP**
- `hermes-memory-integration` — ACS–Hermes bridge: acs-memory MCP, recall hook, slim MEMORY.md.
- `second-brain-governance` — single memory DB, contentless code index, hippocampus recall, safe purge.
- `mcp-governance` — MCP tool selection matrix, 4-tier browser synergy, anti-bot tiers.

**Copy**
- `copywriting-en` — ACS-DNC developer-native English copy governance.
- `copywriting-id` — ACS-DNC developer-native Indonesian copy governance.
- `copywriting-headline-en` — ACS-SCF English headline gates.
- `copywriting-headline-id` — ACS-SCF Indonesian headline gates.

**Frontend / Audit**
- `ui-visual-engineering` — W3C tokens, 60-30-10 palette, 8pt grid, light/dark parity, 8 states.
- `audit-report-standard` — RFC 2119 audit format, timestamped filename, immutable history.
