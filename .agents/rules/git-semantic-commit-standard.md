---
name: git-semantic-commit-standard
trigger: always_on
description: "Authoritative Industry-Standard Conventional Commit and Semantic Release specification: enforces structured subject lines, mandatory problem statement motivation, key changes bullets, verification evidence, and PRD reconciliation commits."
---

# Industry-Standard Conventional Commit & Semantic Release Specification

Authoritative governance for all AI agents (Lead Orchestrator, Git Master, and Worker Subagents) and human contributors authoring Git commit messages in this repository.

---

## 🎯 SECTION 1: Rationale & Architectural Purpose

Git commit history is executable architectural documentation. Every commit log entry serves multiple consumers:
1. **Interactive Git Commit Inspector (`GitCommitDetailModal`)**: ACS parses commit bodies as rich Markdown. Bare one-line commits display as empty, uninformative stubs that degrade developer observability.
2. **Automated Semantic Release & Changelog Generators**: Commit headers drive semantic versioning bumps (`feat!:` major, `feat:` minor, `fix:` patch) and automated release notes.
3. **Bisecting, Auditing & Incident Forensics**: High-context commit bodies explain *WHY* an architectural decision or fix was applied, drastically reducing time to recovery during regressions.

**HARD INVARIANT**: A bare one-line commit message without a structured body is STRICTLY FORBIDDEN for any non-trivial change (all `feat`, `fix`, `refactor`, `perf`, architectural updates, or diffs touching 2+ files).

---

## 📐 SECTION 2: Standard Semantic Commit Anatomy

Every commit message MUST adhere to the following schema:

```text
<type>(<scope>): <concise imperative summary> [phase-NN]

<1-2 sentence paragraph explaining Problem Statement & Motivation (WHY)>

### Key Changes
- <component/file path>: <architectural modification or responsibility>
- <contract/route/schema>: <new endpoint, payload contract, or DB migration>
- <ui/ux component>: <visual refinement, layout update, or interaction state handling>

### Verification & Evidence
- <test command>: <pass/fail status and test count>
- <build/lint command>: <compilation status, 0 errors, 0 warnings>

Phase: phase-NN
Wave: wave-N
Refs: <task-id | blueprint-path>
Co-Authored-By: Claude Code <{{AUTHOR_EMAIL}}>
```

**Phase tag & trailer rule**: The `[phase-NN]` subject token and the `Phase:` / `Wave:` trailers apply to commits authored inside a multi-phase PRD blueprint execution. For standalone (non-PRD) commits, omit `[phase-NN]` and the `Phase:` / `Wave:` trailers entirely.

---

## 🏷️ SECTION 3: Commit Header Specification

### 1. Structure & Constraints
- **Pattern**: `<type>(<scope>): <concise imperative summary>` for standalone commits.
- **PRD Phase Pattern**: `<type>(<scope>): <concise imperative summary> [phase-NN]` for commits authored inside a multi-phase PRD blueprint execution (e.g. `feat(kanban): extend phase locator with wave support [phase-02]`).
- **Length**: Maximum 72 characters (including the `[phase-NN]` token).
- **Casing**: Lowercase `<type>` and `<scope>`. Imperative mood in summary (e.g. `add`, `fix`, `refactor`, not `added`, `fixing`, `refactors`).
- **Punctuation**: NO trailing period (`.`) in the header line.

### 1a. Mandatory Phase Tag for PRD Subagent Commits
- Every commit produced by a subagent working inside a PRD blueprint suite (`.claude/plans/<suite>/phase-NN-*.md`) MUST carry the zero-padded `[phase-NN]` token at the end of the subject line.
- This token is the authoritative machine-readable signal consumed by the Kanban commit-to-phase router (`kanban_artifacts` `commit_ids` pipe tokens `<sha>|<phase>`); omitting it degrades card attribution to the fallback plan-locator path.
- Standalone (non-PRD) commits MUST NOT carry a `[phase-NN]` token.

### 2. Permitted Commit Types

| Type | Semantic Intent | Release Bump |
|---|---|---|
| `feat` | New feature or capability for the system or user | Minor (`v0.X.0`) |
| `fix` | Bug fix or defect resolution | Patch (`v0.0.X`) |
| `docs` | Documentation only (including PRD plans & memory) | None / Patch |
| `style` | Formatting, whitespace, or cosmetic code adjustments (no logic change) | None |
| `refactor` | Code refactoring without bug fix or new feature behavior | None / Patch |
| `perf` | Performance improvement or algorithmic optimization | Patch |
| `test` | Adding, updating, or correcting automated tests | None |
| `build` | Changes to build tooling, compilation flags, or external dependencies | Patch |
| `ci` | CI/CD pipelines, workflows, or release gate scripts | None |
| `chore` | Routine maintenance, sync operations, or internal housekeeping | None |
| `revert` | Reversion of a previously applied commit SHA | Patch |

*Breaking Changes*: Append `!` before the colon (`feat(api)!: migrate auth token payload`) and document `BREAKING CHANGE:` in the footer to trigger a Major release bump.

### 3. Permitted Scopes
Scopes MUST represent the architectural subsystem or domain touched:
- Core Services: `server`, `daemon`, `gateway`, `router`, `license`, `db`, `config`
- Frontend & UI: `ui`, `dashboard`, `inspector`, `kanban`, `tide`, `modal`
- Agent Ecosystem: `agents`, `rules`, `hooks`, `skills`, `plans`, `pipeline`
- Cross-cutting: `e2e`, `security`, `installer`, `deps`

---

## 📝 SECTION 4: Mandatory Commit Body Architecture

The commit body MUST be separated from the header by an empty blank line.

### 1. Problem Statement & Motivation (WHY)
The first section of the body MUST be a concise 1-2 sentence paragraph explaining:
- What problem, bug, limitation, or requirement triggered this change.
- The architectural reason why the solution was implemented in this manner.

### 2. Bulleted Section: `### Key Changes` (WHAT)
Detail component-level modifications with file references and architectural responsibilities:
- **Files & Components**: Name modified packages, files, and their newly introduced responsibilities.
- **Contracts & Interfaces**: Explicitly state new or modified HTTP REST endpoints, WebSocket message types, or Go interface definitions.
- **Data & State**: Highlight database schema adjustments, table migrations, or cache lifecycle changes.
- **UI States**: Enumerate interaction states handled (`idle`, `hover`, `active`, `disabled`, `loading`, `error`).

### 3. Bulleted Section: `### Verification & Evidence` (HOW VERIFIED)
Provide empirical evidence that the change works and causes no regressions:
- Automated test suites executed with pass/fail counts:
  `go test ./internal/server/... -v` -> 12 passed, 0 failed.
- Static analysis & typecheck results:
  `just go-build` -> clean compile, 0 errors.
  `biome check src/frontend/` -> 0 errors, 0 warnings.
- Runtime smoke tests or live endpoint probes if applicable:
  `curl -s htt{{PROJECT_ROOT}}/127.0.0.1:${ACS_PORT}/api/health` -> HTTP 200 OK.

---

## 📋 SECTION 5: Mandatory PRD Blueprint Reconciliation Commit Rule

Whenever an agent finishes authoring, updating, or reconciling a PRD blueprint suite in `.claude/plans/<suite-name>/`:

1. **Zero Untracked/Modified Plans Invariant**:
   Leaving `.claude/plans/` files untracked (`??`) or modified (`M`) in the git working tree upon task completion is STRICTLY FORBIDDEN.
2. **Dedicated Reconciliation Commit**:
   All `.claude/plans/<suite-name>/*.md` files MUST be staged and committed immediately with a dedicated semantic commit:
   ```bash
   git add .claude/plans/<suite-name>/*.md
   git commit -m "docs(plans): reconcile <suite-name> PRD blueprint to completed" -m "..."
   ```
3. **Commit Body Requirement**:
   The reconciliation commit MUST state the suite name, list all sub-phase files reconciled, and link the final status.

---

## 🔍 SECTION 6: Concrete Good vs. Bad Examples

### ✅ GOOD EXAMPLE 1: Feature Commit (Kanban / Git Commit Inspector)

```text
feat(inspector): interactive git commit detail modal component

When users click commit references in the Kanban modal, commit details
previously had no dedicated viewer. This modal provides a full inspection
interface with Markdown rendering, file diffs, and verification badges.

### Key Changes
- src/frontend/src/components/GitCommitDetailModal.tsx: new SolidJS modal
  rendering commit metadata, parsed author info, rich Markdown body, and
  file stat badges across all 8 W3C interaction states.
- src/frontend/src/components/TaskDetailModal.tsx: wired commit hash badges
  in Overview and Git Commits tabs to open the detail modal upon click.
- src/frontend/src/api/git.ts: integrated getCommitDetails API client hook.

### Verification & Evidence
- pnpm --filter frontend test -> 18 passed, 0 failed.
- biome check src/frontend/src/components/GitCommitDetailModal.tsx -> clean.
- Manual browser verification: opened modal from Kanban task, verified
  Markdown formatting, close on Escape key, and backdrop dismissal.

Refs: .claude/plans/kanban-modal-overview-and-git-commit-inspector/index.md
Co-Authored-By: Claude Code <{{AUTHOR_EMAIL}}>
```

### ✅ GOOD EXAMPLE 2: Bug Fix Commit (Server / Concurrency)

```text
fix(server): prevent concurrent write panic on websocket client

Concurrent goroutines broadcasting task updates and heartbeat pings
simultaneously wrote to the raw gorilla/websocket connection, causing
intermittent runtime panics and connection resets.

### Key Changes
- src/internal/server/ws_client.go: wrapped conn.WriteMessage calls with
  writeMu sync.Mutex to guarantee thread-safe frame delivery.
- src/internal/server/ws_hub.go: added connection health drain timeout
  to prevent deadlocks when a subscriber stalls.

### Verification & Evidence
- go test -race ./internal/server/... -run TestWebSocketConcurrency -> PASS (0 race alerts).
- just go-build -> clean compilation.

Refs: #482
Co-Authored-By: Claude Code <{{AUTHOR_EMAIL}}>
```

### ✅ GOOD EXAMPLE 3: PRD Blueprint Reconciliation Commit

```text
docs(plans): reconcile kanban modal overview PRD blueprint to completed

All 5 execution phases of the Kanban Modal Overview & Git Commit
Inspector have been implemented, verified, and merged. Updating the
blueprint index and sub-phase documents to terminal completed state.

### Key Changes
- .claude/plans/kanban-modal-overview-and-git-commit-inspector/index.md:
  updated master status to COMPLETED and marked all phase checklists done.
- .claude/plans/kanban-modal-overview-and-git-commit-inspector/phase-05-e2e.md:
  recorded browser test verification evidence and visual snapshots.

### Verification & Evidence
- git status --short .claude/plans/ -> 0 untracked files remaining.

Refs: .claude/plans/kanban-modal-overview-and-git-commit-inspector/index.md
Co-Authored-By: Claude Code <{{AUTHOR_EMAIL}}>
```

### ❌ BAD EXAMPLES (STRICTLY PROHIBITED)

```text
# BAD: Bare 1-liner with zero context or verification
feat(kanban): implement git commit inspection API and governance
Co-Authored-By: Claude Code <{{AUTHOR_EMAIL}}>

# BAD: Vague subject line, no scope, missing key changes breakdown
fix: fixed bug in websocket
Fixed the bug where it was crashing.
Co-Authored-By: Claude Code <{{AUTHOR_EMAIL}}>

# BAD: Monolithic multi-concern commit touching unrelated features
feat(core): update server, fix ui, change docs, bump deps
Various fixes across the app.
Co-Authored-By: Claude Code <{{AUTHOR_EMAIL}}>
```

---

## ⚙️ SECTION 7: Automation & Tooling Integration

1. **Git Master Persona**: `git-master` MUST inspect diffs, compose rich structured bodies following this specification, and verify logs before reporting completion.
2. **Pre-Commit Verification**: Staged files MUST be verified via `git diff --cached --name-only` before authoring the commit.
3. **Multi-Line Commit Authoring**: When committing via bash, agents MUST use multiple `-m` flags or EOF heredocs to ensure proper formatting and blank line separation:
   ```bash
   git commit -m "feat(scope): concise summary" \
              -m "Problem statement and motivation explaining WHY." \
              -m "### Key Changes
   - file1.go: added handler
   - file2.ts: updated component" \
              -m "### Verification & Evidence
   - just go-build: 0 errors
   - just test: 100% pass" \
              -m "Refs: .claude/plans/<suite>/index.md
   Co-Authored-By: Claude Code <{{AUTHOR_EMAIL}}>"
   ```
4. **Domain-Homogeneous Atomic Commits (Anti-Cross-Domain Batching)**:
   - Commits MUST strictly reflect a single architectural domain. Never bundle Go backend changes, Node.js/JavaScript hooks, and Markdown PRDs/docs into a single commit.
   - Each completed micro-chunk MUST receive its own laser-focused semantic commit immediately upon passing its verification gate (e.g. `feat(backend): ...`, `fix(hooks): ...`, `docs(plans): ...`).
   - Monolithic multi-domain batching obscures diff attribution, breaks git bisectability, and violates the micro-chunk design principle: *Fast, effective, efficient, precise, low-cost high-impact, minimal resource usage, proven before built, reused before created*.
5. **Git Serialization & Stale Lock Invariant**: Before dispatching any git commit, verify that `.git/index.lock` is not held. If an orphaned lock file persists from a terminated process with zero running git processes, safely remove it before proceeding.
6. **Sequential Commit Batching for Same-Domain Chunks**: When consecutive micro-chunks belong to the same package and domain, a single `git-master` invocation MAY commit each chunk sequentially, eliminating sub-agent lifecycle spawn overhead.
<!-- ACS workflow v1.45.0+6fe6ce9 -->
