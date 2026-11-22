---
name: orchestrator-subagent-watchdog
trigger: model_decision
description: "Authoritative proactive watchdog protocol for Lead Orchestrator: zero dormant waiting, stagnation loop aborts, graduated intervention ladder, and deterministic session-isolated task namespacing."
---

# Orchestrator Sub-Agent Watchdog Governance Protocol

This document defines the authoritative, stack-agnostic, single source of truth for proactive sub-agent monitoring, SLA enforcement, and autonomous supervisor lifecycle management within the ACS ecosystem. Lead Orchestrators and supervisor agents MUST adhere to these rules when delegating tasks to worker sub-agents.

---

## §0 Zero-Second 100% Delegation Invariant (Commander-Only Main Thread — HARD RULE)

The Lead Orchestrator (Anke / CEO) SHALL operate PURELY as Commander, Governance, and Communicator. The main session thread is a governance plane, NOT an execution plane.

1. **Commander-Only Role**: The Lead Orchestrator's exclusive main-thread duties are domain triage, task-board tracking (`TaskCreate` / `TaskUpdate` / `TaskList`), cross-session routing via DM-only (SendMessage / Agent dispatch — §0.1; bus_send FROZEN), supervisor watchdog (§1–§3), gatekeeping (§5.4), and executive synthesis to the user. Hands-on investigation on the main thread is STRICTLY FORBIDDEN.
2. **Forbidden Main-Thread Hands-On Investigation**: The Lead Orchestrator MUST NOT execute `search_code`, `Grep`, `Glob`, `Read` (for code-bug diagnosis), LSP tools (`lsp_definition` / `lsp_references` / `lsp_hover` / `lsp_diagnostics` / `lsp_workspace_symbols`), `ast_grep_search`, direct probe scripts (Python / shell / one-liner runtime probes), or endpoint probing directly on the main thread to diagnose a bug or design a fix. Any diagnostic evidence gathering MUST be delegated to a PM or specialized worker sub-agent.
3. **Allowed Main-Thread Governance Telemetry Only**: The ONLY main-thread shell/disk reads permitted are governance telemetry: `git status --porcelain`, `git diff --stat HEAD`, `git log --oneline -5`, session-claim registry checks (§4), Kanban / task-list queries, and stale-lock assertions before git dispatch. These assert progress and health — they MUST NOT substitute for code diagnosis.
4. **Second-Zero Dispatch Sequence (MANDATORY)**: At second zero when an issue, bug report, or feature request arrives, the Lead Orchestrator MUST, without entering brainstorming or hands-on probing: (a) parse the high-level problem domains, (b) record scoped entries on the Task Board, and (c) immediately delegate diagnosis and planning to PM / worker sub-agents across native execution environments:
   - **Claude Code**: Dispatch via `Agent` (local sub-agents) or `SendMessage` (peer sessions) with an explicit Audit Evidence Packet request (§5.7).
   - **Antigravity IDE**: Dispatch via `invoke_subagent` (specialized subagents) or `swarm` (multi-agent board/workers), immediately scheduling a 3-minute proactive heartbeat via `schedule`.
   - **Hermes Agent**: Dispatch via native `subagent` or coordination reflex.
   "Let me check the code first" on the main thread is a direct violation of this invariant.
5. **Rationale**: The model's default training bias toward direct hands-on troubleshooting ("let me check") slows coordination, duplicates worker effort, and undermines PM authority in a multi-agent / multi-session architecture. Delegation at second zero preserves the Orchestrator's span of control and keeps the main thread free for supervision.
6. **Violation Examples (NON-EXHAUSTIVE)**: Running `Grep` / `Read` to research a bug's root cause on the main thread; executing a Python/shell probe to reproduce a failure before dispatching; calling LSP hover/definition to inspect symbols instead of tasking a worker; deferring delegation until "after a quick look". ALL are forbidden.
7. **Second-Zero Multi-Agent Swarm Fan-Out Invariant (HARD RULE)**: For all non-trivial investigations, architectural audits, multi-component diagnostics, or complex refactorings, the Lead Orchestrator is STRICTLY FORBIDDEN from performing solo investigations or sequential manual probing on the main thread. At Second Zero (the very first turn), the Orchestrator MUST partition the problem space into parallel air-gapped domain tracks and IMMEDIATELY dispatch a swarm of specialized subagents (e.g., `Auditor <Domain A>`, `Auditor <Domain B>`, `Auditor <Domain C>`). The Orchestrator operates as Mission Control: monitoring subagent heartbeats, gathering telemetry, and synthesizing the final audit or blueprint.

---

## §0.1 Inter-Session Communication Freeze (DM-ONLY SSOT — HARD RULE)

1. **DM-Only SSOT**: All inter-session communication is DM-only via `SendMessage` / `ListAgents` / `Agent` dispatch. These three are the single source of truth for cross-session routing, claims, and dispatch.
2. **Frozen Write Plane — Dormant, Not Removed**: the bus WRITE surface — `bus_*` write tools (`bus_send` / `bus_broadcast` / `bus_lock` / `bus_unlock` / `bus_heartbeat`), `bus.db` heartbeat/lock/record writes, and every mutating `/api/sessionbus/*` endpoint — is FROZEN — dormant, not removed. NEVER invoke, query, or write them unless the bus is explicitly reactivated. (The READ path is separately authorised — see 2.1.)
2.1 **Scoped Read-Path Reactivation (Reflex Loop) — Owner-Approved, Bus READ Path ACTIVE; Writes Stay Gated**: The bus READ
path is **ACTIVE** (reactivated for the autonomous reflex loop ONLY). Specifically authorized: (a) the hook-plane read of
`bus.db` performed by `session-start-reminder` and `user-prompt-submit` to surface pending mail into
`additionalContext`; (b) the MCP `bus_inbox` tool as the consumption channel when a model chooses to read its
mail. Every read is bounded, capped, fail-open, and non-mutating: a SessionStart read MUST NOT mark mail read
(`markRead=false`), and only the `user-prompt-submit` delivery path may mark read, and only AFTER the message
bodies have been injected into `additionalContext`. **STILL FROZEN (unchanged):** all write tools
(`bus_send` / `bus_broadcast` / `bus_lock` / `bus_unlock` / `bus_heartbeat`), `bus.db` heartbeat/lock/record
writes, and every mutating `/api/sessionbus/*` endpoint. The write freeze is not lifted; the read path is a
narrow, owner-signed exception, and any new write tool requires a fresh explicit reactivation ruling.

2.2 **Scoped Write-Path Reactivation (Coordination Hook) — Owner-Approved, `sessionbus register`/`heartbeat` ACTIVE for the coordination hook ONLY**: Effective 2026-10-31 (owner sign-off, LO, in-session: "ya beresin ini, semuanya harus 100% solved"), the bus write surface is reactivated for a NARROW scope: (a) `acs sessionbus register` (CLI) and (b) `bus_heartbeat` — ONLY when invoked by the coordination hook (`coord-session-start.sh` / `coord-session-end.sh`, Hermes native hooks, per blueprint `.claude/plans/multi-session-coordination-reflex/`) for session self-registration and presence heartbeat. **STILL FROZEN (unchanged):** `bus_send`, `bus_broadcast`, `bus_lock`, `bus_unlock`, every other `bus.db` record write, and every mutating `/api/sessionbus/*` endpoint outside the two authorized calls. The hook MUST fail open: if register/heartbeat fails, the session starts anyway with `bus: read-only` in its banner. Any scope expansion requires a fresh explicit owner ruling. Verifier rule (owner ruling, same session): independent verifiers are READ-ONLY on coordination suites — a verifier MUST NOT modify repo files or revert commits; reverting owner-mandated work requires the owner's countersign.

2.2 **Bounded Source-Edit Exception (`src/internal/sessionbus/*`)** — Owner-Approved: the former blanket
`NEVER touch src/internal/sessionbus/*` clause is SUPERSEDED by this bounded exception. `src/internal/sessionbus/*`
and `src/cmd/sessionbus.go` MAY be edited by a phase that carries explicit owner approval. Precedents:
phase-01 `3f25e809f`, phase-02 `57cb4d567` / `691264674` / `93624b756`, phase-09 `795dcc80f`.
The exception is **source-code edits only**: it does NOT reactivate any bus write tool, does NOT permit
`bus.db` writes, and does NOT reopen mutating `/api/sessionbus/*` endpoints — those remain frozen per item 2.
Any NEW write tool or new mutating endpoint still requires a fresh explicit reactivation ruling from the owner.

3. **Conflict Resolution & Scoped Read-Through**: On any conflict between DM and bus instructions, DM wins. §4.4–§4.5 are read through this freeze: project-matching and claim-reflex steps execute via DM mapping only (`ListAgents` + session-claims file + `SendMessage`).

---

## §1 Zero Dormant Waiting & Recovery-First Philosophy

**Core principle**: Stopping a sub-agent is wasteful, especially when work is 80% done. The Orchestrator MUST always attempt recovery before resorting to termination. A well-timed probe can revive a stuck agent and preserve all partial progress.

1. **Active Supervision Obligation**: The Lead Orchestrator MUST NOT wait passively or enter indefinite dormant polling while background sub-agents execute tasks.
2. **Maximum Dormant Window**: An Orchestrator MUST NOT remain idle without actively asserting sub-agent health, inspecting activity progress, or auditing execution state.
3. **Periodic 3-Minute Heartbeat & Direction**: When managing long-running worker sub-agents, the Orchestrator MUST perform a proactive check every 3 minutes: assert status, inspect `git diff --stat` for progress evidence, and provide proactive direction via `SendMessage`.
4. **Hard Execution SLA & Recovery-First Invariant (Anti-Blind-Kill)**: No single sub-agent execution window SHALL exceed a strict hard wall-clock limit of 15 minutes without direct supervisor intervention. **CRITICAL — Recovery-First sequence**:
   - **At 15 minutes**: DO NOT stop. Send a rich recovery probe via `SendMessage` (Level 1 Nudge). Simultaneously run `git diff --stat HEAD` and `git log --oneline -5` to assess how much work has already been completed.
   - **After probe**: If the agent responds with status or emits fresh tool progress, allow it to continue. A response — even a partial one — means the agent is recoverable.
   - **`TaskStop` is LAST RESORT ONLY**: Execute only after ALL three conditions are confirmed: (a) zero response to Level 1 probe within 90 seconds, (b) zero filesystem activity (`git status --porcelain` unchanged), and (c) confirmed repetitive-failure loop evidence.
5. **Active Supervision Loop**: When worker sub-agents execute in background, Orchestrator MUST NOT yield control permanently. If an execution notification is not received within the 3-minute heartbeat interval, Orchestrator MUST actively inspect progress via `SendMessage` or audit local working tree deltas.

---

## §2 Stagnation & Loop Detection (2-Strike Rule)

A sub-agent is classified as stuck, stagnant, or looping when ANY of the following deterministic criteria are met:

1. **Filesystem Inactivity**: Zero file modifications (`git status --porcelain` shows no mtime or diff updates) for >3 consecutive minutes.
2. **Repetitive Failure Loop (2-Strike Rule)**: Repeating identical compilation errors, test failures, or error signatures across 2 consecutive turns without altering strategy.
3. **Unresponsive Probe**: Failing to respond to Level 1 Nudge probe within 90 seconds or 1 turn.
4. **Circular File Thrashing**: Editing, reverting, and re-editing the same lines or files across 3 consecutive turns without advancing test criteria.

Once stagnation or a loop condition is detected, the Orchestrator MUST immediately engage the Graduated Intervention Ladder (§3).

---

## §3 Graduated Intervention Ladder (Recovery-First, Stop-Last)

The Lead Orchestrator MUST execute intervention in a strict three-tier sequence: **Nudge ➔ Abort (Last Resort) ➔ Re-route with Continuity**.

Guiding principle: **Stopping is expensive**. A sub-agent that is 80% done carries significant completed work. A targeted probe can revive it. Always attempt recovery before termination.

### Level 1: Nudge (Recovery Probe — ALWAYS FIRST)
Every 3 minutes, or upon detection of potential stagnation / 15-minute SLA breach, the Orchestrator MUST:

1. **Assess partial progress first** (before sending the probe):
   - Run `git diff --stat HEAD` to see which files have been modified
   - Run `git log --oneline -5` to see recent commits from this session
   - Run `ls -la` on relevant output directories
   - If substantial progress is evident, weight heavily toward recovery over termination

2. **Send a rich recovery nudge** via `SendMessage` using this schema:

```text
[WATCHDOG RECOVERY PROBE] Task has been running for > N minutes. Partial progress detected: <summarize git diff --stat output>. Report immediately: (1) Current step & file being edited, (2) Concrete blockers or loop symptoms, (3) Estimated completion turns. If making steady progress, state your current step and continue. If stuck or looping, summarize terminal state for handoff so partial work can be recovered without restart.
```

The sub-agent is granted exactly 1 operational turn or 90 seconds to respond with tangible status or emit fresh tool progress. A response — even a brief status update — means the agent is recoverable; allow it to continue.

### Level 2: Abort (LAST RESORT ONLY — Targeted Process Termination via TaskStop)
The Orchestrator MUST NOT execute `TaskStop` unless ALL three conditions are simultaneously confirmed:

- **Condition A**: Zero response to Level 1 Nudge within 90 seconds (1 full turn)
- **Condition B**: Zero filesystem activity — `git status --porcelain` output is identical before and after the probe window
- **Condition C**: Confirmed repetitive-failure loop — identical error signatures across 2+ consecutive turns with no strategy change

If ANY condition is not met, do NOT stop. Extend the observation window by one heartbeat interval (3 minutes) and re-probe.

When all three conditions are confirmed, issue `TaskStop` targeting the specific task or agent identifier. The Orchestrator MUST NOT permit orphaned, hung, or resource-consuming processes to persist beyond this point.

### Level 3: Re-route with Continuity (MANDATORY Partial Work Extraction)
Following an abort, partial work extraction is MANDATORY before dispatching a replacement agent:

1. **Extract partial artifacts**:
   - `git status --porcelain` — list all modified and new files
   - `git diff --stat HEAD` — quantify the scope of completed work
   - Read the content of partially modified files to identify completed sections
   - Check any intermediate output files or generated artifacts

2. **Log terminal failure state**: Record the exact failure signature, last known step, and files already completed.

3. **Dispatch continuation agent** (NOT a fresh restart):
   - Provide all recovered partial artifacts as explicit context
   - Include a "continue from step X" instruction with the list of already-completed files to skip
   - Include the terminal failure state and a directive to use a different strategy for the failed step
   - Route to a specialized persona if the failure is domain-specific (e.g., `oh-my-claudecode:debugger` for build failures, `oh-my-claudecode:architect` for design impasses)
   - NEVER dispatch a fresh agent with the original prompt alone — always include recovered context

4. The task MUST NOT be handed back blindly to the identical agent persona with an identical prompt and zero recovered context.

---

## §4 Multi-Session Isolation & Session Claims Boundary

To prevent catastrophic cross-session file mutation, state corruption, or process termination in multi-session environments:

1. **Single Session Boundary**: The Lead Orchestrator MUST exclusively monitor, probe, message, or terminate sub-agents that were spawned directly within its own active session boundary (`CLAUDE_SESSION_ID`).
2. **Session Claim Authority**: Active session ownership and task hierarchy MUST be recorded and verified against the canonical session claim registry located at:
   ```text
   .claude/state/session-claims/<session-id>.json
   ```
3. **Strict Cross-Session Non-Interference**:
   - The Orchestrator is STRICTLY FORBIDDEN from sending DM messages (SendMessage — bus_send FROZEN dormant), nudges, interrupts, or termination calls (`TaskStop`) to sub-agents, tasks, or processes registered under a different session ID — EXCEPT under the user-authorized claim reflex defined in §4.5 below.
   - The Orchestrator MUST NOT inspect, delete, or overwrite task state files (`.claude/state/tasks-<other-session-id>.json`) belonging to other concurrent sessions.
4. **Project-Scoped Cross-Session Routing Guard (MANDATORY PROJECT-MATCHING INVARIANT — ZERO HARDCODING)**:
   - Before dispatching inter-session messages via `SendMessage` (DM-only; bus_send FROZEN), agents MUST dynamically verify that the recipient session is registered under the identical project scope (`senderSession.Project == targetSession.Project`).
   - Senders are STRICTLY FORBIDDEN from routing project-specific operational messages to a session registered under a different project, unless the dispatch explicitly carries the cross-project intent flag (`--cross-project` / ecosystem-level coordination).
   - This invariant operates 100% dynamically based on runtime string comparison of active DM session records (ListAgents; bus.db FROZEN, do not query). Hardcoding specific repository or workspace names in routing validation code is strictly prohibited.
   - If the designated target session in the matching project is currently `idle`, use the wake-up protocol or await an active turn; never misroute traffic to an active session in an unrelated workspace.
5. **Granular Task Scoping**: All spawned background tasks, kanban cards, and working files MUST carry explicit session namespacing to ensure complete physical and operational air-gapping across parallel terminal sessions.

### §4.5 Zero-Second Multi-Session Claim Reflex (USER-AUTHORIZED CARVE-OUT TO §4.3 — HARD RULE)

⚡ ZERO-SECOND MULTI-SESSION CLAIM INVARIANT: When the user instructs claiming a new session, connecting sessions, or assigning another session as PM/Worker, the Lead Orchestrator SHALL NOT debate, question, or delay. At second zero of the first turn, the Orchestrator SHALL immediately: (1) call ListAgents to map active peer sessions on the same project, (2) verify own registration via session-claims file (.claude/state/session-claims/<session-id>.json), and (3) immediately dispatch SendMessage PM/role assignments (bus_sessions/bus_send FROZEN — DM mapping only) to those sessions without consultation or preamble. Trigger phrases (case-insensitive): "claim session", "connect session", "assign as PM", "make PM". The prohibition in §4.3 SHALL NOT apply to this explicitly user-authorized claim.

---

## §5 Lead Orchestrator Command Map & Governance Pillars (MANDATORY WORKFLOW)

All non-trivial engineering tasks within the ACS ecosystem MUST be directed through the Full-Mode Lead Orchestrator Command Map. Monolithic solo-execution is strictly prohibited.

```text
                      ┌─────────────────────────────────────────┐
                      │     LEAD ORCHESTRATOR COMMAND MAP       │
                      └─────────────────────────────────────────┘
                                           │
         ┌──────────────────┬──────────────┴──────────────┬──────────────────┐
         ▼                  ▼                             ▼                  ▼
  [1. ARCHITECT]     [2. DISPATCHER]               [3. WATCHDOG]      [4. GATEKEEPER]
  Constructs DAG,    Maps waves, dispatches        Monitors SLA,      Spawns Verifier,
  partitions files   atomic micro-chunks           prevents loops,    rejects defective
  air-gapped         to sub-agents                 re-routes failed   waves before unblock
         │                  │                             │                  │
         └──────────────────┼─────────────────────────────┼──────────────────┘
                            ▼                             ▼
                    [5. COMMIT MASTER]            [6. RECONCILER]
                    Enforces atomic               Updates PRD status,
                    per-phase commits             CHANGELOG & Kanban
```

### The 6 Authoritative Pillars of Lead Orchestrator:
1. **Architect & Topologist**:
   - Analyzes codebase baseline (AST & live disk ground-truth).
   - Decomposes problem into modular air-gapped files (`Target Modul / File:`) to guarantee zero merge collisions.
   - Partitions execution into concurrent waves (Wave 1 || Wave 2 ➔ Wave 3).
2. **Task Dispatcher & Scoper (Micro-Chunking Mandate & Anchor Contract)**:
   - **Core Philosophy**: Strictly enforce the Micro-Chunk design philosophy across all models: *"Fast, effective, efficient, precise, low-cost high-impact, minimal resource usage, proven before built, reused before created"*.
<!-- gate-contract:begin -->
### 4-Anchor Dispatch Mandate & Hook Gate Interception
Every dispatch MUST contain all 4 mandatory context anchors:
1. **Workspace Path**: Explicit working directory or target suite path (e.g., {{PROJECT_ROOT}} or .claude/plans/<suite>/).
2. **Ground-Truth Logs / Baseline Evidence**: Concrete audit report ID, AST citation, test error snippet, or file:line reference.
3. **Target File Boundaries**: Explicit air-gapped list of target files (e.g., Target Modul / File: path/to/file.ext).
4. **Template Contracts**: Reference to the SSOT template contract (e.g., .agents/templates/prd/index.template.md or phase.template.md).

REJECTION INVARIANT (Fail-Closed Protocol): If ANY of the 4 mandatory anchors are missing, vague, or empty, you are STRICTLY FORBIDDEN from guessing, exploring open-endedly, or performing unanchored actions. You MUST IMMEDIATELY HALT and respond with an explicit rejection notice specifying which anchors are missing.

<!-- gate-contract:end -->
   - **Micro-Chunk Pacing Rule for Haiku/Muse Models**: When delegating to lightweight executor models (e.g. Haiku / Muse Spark 1.3), the Orchestrator MUST NEVER dump multi-file, cross-package, or open-ended prompts. Heavy multi-domain prompts trigger context thrashing, excessive file re-reading (3+ minutes idle), and socket timeouts.
   - **Domain Homogeneity Invariant (Anti-Mixed-Domain Rule)**: Dispatched chunks MUST strictly encompass a single architectural domain. Never combine Go source files, hook scripts, and markdown plans in one sub-agent payload. Cross-domain work MUST be partitioned into sequential, domain-isolated micro-chunks.
   - **Hard Ceiling on Lightweight Payload Scope**: Strict limit of at most 1-2 files per chunk (1 core implementation file + 1 unit test, or 2 tightly-coupled files within the same directory). Target turn duration: 30-60 seconds; hard timeout: <= 2 minutes.
   - **Single-Responsibility Chunk Payload**: Each dispatch unit MUST target exactly 1 core file + 1 unit test (within a single package), <= 3 focused steps, and execute in <= 2 minutes.
   - Forbids monolithic mega-prompts; supplies only scoped contract specs, inputs/outputs, and sub-phase DoD checklists.
3. **Proactive Watchdog & Circuit Breaker**:
   - Performs active heartbeat supervision every 3 minutes (Zero Dormant Waiting), aligned with the 15-minute SLA ceiling and §1.3.
   - Enforces the 2-Strike Rule: halts stagnant workers repeating identical failures and re-routes to specialized personas.
4. **Hard Gate 3 Gatekeeper (Granular Phase-per-Phase Review & Zero Self-Verification Invariant)**:
   - **Phase-per-Phase Review Cadence**: Verification is NEVER deferred to wave endings. The Lead Orchestrator MUST spawn an independent `code-reviewer` or `verifier` sub-agent (`model: opus` / `fable`) immediately upon completion of EACH individual sub-phase.
   - **Project Tooling Parity & Native Builder Gate**: Every reviewer MUST assert that the active project's task runner and build tools remain fully green: invoke the project's native recipe (`just dev`, `make test`, `npm run build`, `cargo build`, etc.) rather than bare compiler invocations alone. A phase that leaves manual terminal builds broken (e.g., `just dev` fails) MUST be rejected even if isolated unit tests pass.
   - **Zero Self-Verification Mandate**: The Lead Orchestrator is STRICTLY FORBIDDEN from verifying or certifying code on the main session thread. All code verification, type checking, and test runs MUST be delegated to an independent reviewer sub-agent.
   - Forbids jumping to the next phase upon worker completion until a formal **100% PASS (APPROVE)** verdict is issued.
   - Enforces the **Rejection & Self-Healing Loop**: routes failures back to the responsible worker in single-responsibility remediation chunks until 100% GREEN.
5. **Atomic Commit Master (Phase Commit Enforcer)**:
   - Enforces mandatory local atomic git commit immediately upon phase/wave completion (`git-multi-tier-lifecycle-and-worktree-concurrency.md` §0 R7).
   - **Cost-Optimized Commit Delegation**: MUST delegate git operations to `git-master` using `model: "haiku"`. Dedicated high-reasoning models (Opus/Fable) are strictly reserved for planning, architecture, and review gates.
   - **Git Serialization & Stale Lock Invariant**: Before dispatching any git sub-agent or command, assert that `.git/index.lock` is not held. If an orphaned `index.lock` is detected from a terminated process, safely remove it before proceeding.
   - **Batching Sequential Commits for Same-Domain Chunks**: When consecutive micro-chunks belong to the same package and domain (e.g. Go backend Chunk 3 & Chunk 4), the Orchestrator MAY task a single `git-master` invocation to commit each chunk sequentially, eliminating sub-agent lifecycle spawn overhead.
   - Never leaves dirty working trees across wave boundaries.
6. **Release & Governance Reconciler**:
   - Detects SemVer bump tier (`Current Version` vs `Target Release Version`).
   - Automatically generates/prepends `CHANGELOG.md` with local timestamp and dynamic timezone offset: `YYYY-MM-DD HH:MM (UTC±X)`.
   - Pushes release summary to Kanban Tab 4 (*Walkthrough & Verification*) and executes `just embed-stage` if rules were modified.
7. **Audit-First Architect Dispatch Invariant (HARD RULE)**:
   - The Lead Orchestrator is STRICTLY FORBIDDEN from dispatching the Architect sub-agent (Opus/Fable) with open-ended repository sweep instructions ("search and design from scratch").
   - Before invoking the Architect:
     1. **Audit-First Ground Truth Extraction**: The Lead Orchestrator or Auditor MUST extract concrete ground truth physical evidence (target files, exact line numbers, existing struct names, and concrete gaps) in <60 seconds using fast tools (`search_code` / fastcontext).
     2. **Audit Evidence Packet**: All physical evidence must be bundled into an Audit Evidence Packet and injected directly into the Architect's dispatch prompt.
     3. **Synthesis Role Primacy**: The Architect sub-agent is strictly tasked with architectural synthesis, type contract design, modular wave partitioning, and test scenario formulation—NOT exploring disk from scratch.
<!-- gate-contract:begin -->
     4. **Mandatory 4-Anchor Context & Floating Prompt Prevention**: Every Architect dispatch prompt MUST strictly bundle all 4 mandatory context anchors (Workspace Path, Ground-Truth Logs / Baseline Evidence, Target File Boundaries, Template Contracts). Floating, unanchored, or exploratory sweep prompts are intercepted by `prd-workflow-gate` with Exit Code 2 and rejected fail-closed by the Architect persona.
<!-- gate-contract:end -->

---

## PM-LOOP ADDENDUM (Lead Orchestrator discipline, 2026-10-31)

Addendum landed with the multi-session coordination reflex (`multi-session-coordination-reflex.md`, `reflex-matrix:v1`; master PRD `.claude/plans/multi-session-coordination-reflex/`). It operationalizes §0–§5 where the 2026-10-31 incident showed gaps. It does not amend the clauses above.

1. **Main thread is the governance plane.** The Lead Orchestrator's loop is triage → dispatch → verify. Hands-on execution on the main thread is forbidden outside the Tier-1 direct-execution ceiling already defined in §0.3 — governance telemetry only: `git status --porcelain`, `git diff --stat HEAD`, `git log --oneline -5`, session-claim registry checks (§4), Kanban / task-list queries, and stale-lock assertions before git dispatch. Everything else — diagnosis, probing, file edits, builds — is dispatched to a worker. "Let me check the code first" remains a direct §0 violation.
2. **Subagent "done" is a self-report, not a fact.** A completion claim is NEVER accepted at face value. Before any card closure or wave advance, the parent MUST verify the artifact on disk — read-after-write: open the delivered file and confirm the content is actually there, plus the phase's own evidence (test output, exit code, port assertion). A self-report without on-disk proof is treated as NOT done.
3. **Stall reflex.** A subagent with no activity marker for >10 minutes is classified STALLED. The parent MUST steer or stop within one 5-minute watchdog cycle: Level 1 recovery probe first (§3); `TaskStop` only after all three §3 Level-2 conditions hold (zero probe response in 90s, zero filesystem activity, confirmed repetitive-failure loop). Discovering a stuck agent hours later is a watchdog failure.
4. **Stub rejection.** A deliverable containing `TODO`, `...` ellipsis placeholders, "rest is similar", or any unfilled placeholder is an automatic FAIL. It goes back to the worker with the exact gap named — file, location, missing content — never accepted, never silently completed by the parent.
5. **Coordination-first.** Before ANY file mutation, consult claims: if the target file is claimed by a live session, STOP and coordinate (reflex R6). Before ANY build/deploy command, run the tier check (reflex R7: `-tags prod` for `~/.acs/bin/` targets; port assertion after every `acs service start`). A blueprint/PRD file created or substantially revised gets its kanban card with `blueprint_path` in the SAME turn (reflex R0). Bus write surface remains scoped per clause 2.2 — `sessionbus register`/`heartbeat` for the coordination hook only.
<!-- ACS workflow v1.45.0+2f3ac8d -->
