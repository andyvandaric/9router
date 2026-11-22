---
name: multi-session-coordination-reflex
trigger: model_decision
description: "Frozen multi-session coordination reflex for ACS work: channel decision matrix R0-R11, kanban topology S1-S4, and anti-misleading disclosure rules AM-1..AM-7 — pick the channel BEFORE acting."
---

# Multi-Session Coordination Reflex (frozen contract, `reflex-matrix:v2`)

Stack-agnostic rule. Formalized from master PRD `.claude/plans/multi-session-coordination-reflex/index.md` and extended in `.claude/plans/spec-kit-sdd-alignment-and-traceability-suite/`. This rule tells an agent **when to use which coordination surface** on a box where multiple sessions, gateways, and sub-agents work the same repository. It is mirrored byte-identical to `agentic-stack/shared/rules/` (upstream SSOT) and `src/embedded/shared/rules/` (Go embed); `.agents/rules/` carries the runtime-mirror sentinel.

---

## 1. Decision Matrix — The Reflex

This matrix is the frozen contract. Every row is evidence-backed (situations, not verbs). Read top-to-bottom; the first matching row wins. R0 and R6 precede every file mutation.

| # | Situation (evidence, not verbs) | Channel | Tool / surface | Why not the others |
|---|---|---|---|---|
| R0 | A blueprint/PRD file is created or substantially revised | **Kanban card, same turn** | `kanban_create` with `blueprint_path` + `workspace_root`; update on revision | A blueprint with no card is invisible work — the 2026-10-31 bug. The board is the record; disk alone is not |
| R1 | Durable work touching ≥1 file, same machine, any horizon | **Kanban assign + claim_files** | `kanban_create`/`kanban_update` + `kanban_claim_files` | Only mechanism with a file-claim primitive; survives session death; docs' own recommendation |
| R2 | Dialog-style multi-turn with another live gateway/agent | **A2A** | `a2a_call(agent, message, context_id)` | Only multi-turn channel; contextId keeps thread; reaches gateway sessions |
| R3 | One-shot message to another gateway's Bot Chat | **peer dm** | `hermes peer dm` (REST `:8642`) | Cheapest one-shot; no task state needed |
| R4 | Fan-out notice to all registered divisions | **ACS bus broadcast** | `bus_broadcast` (write-gated, G1) | Only true fan-out; requires registration (auto via hook) |
| R5 | Task-board state, PRD blueprint lifecycle, review dispatch | **ACS kanban** | `kanban_*` MCP (acs-search + acs-kanban endpoints) | Board is the durable record; bus/A2A are transient |
| R6 | Target file is claimed by a live session | **STOP → coordinate** | claim owner via kanban/bus, then proceed | Prevents the 2026-10-31 revert-war class |
| R7 | Build/deploy command about to run | **Tier check first** | `-tags prod` for prod dashboard; assert ports after start | Prevents dev-tier takeover of `:20130` |
| R8 | Subagent dispatched | **PM doctrine** | 4-anchor dispatch + watchdog + artifact verification | Prevents stub-done and silent stalls |
| R9 | Pre-blueprint scoping when active_sessions > 1 | **Swarm consortium** | `SendMessage` / Named Pipe IPC to CEO & lead peers | Guarantees 100% pre-blueprint consensus before authoring begins |
| R10 | Service-mutating deploy command about to run (`just prod`, `--install`) | **Deploy lock barrier** | Check `pipeline-deploy.lock` & role (`ceo` / `release-lead`) | Prevents mid-turn service restart collision across concurrent sessions |
| R11 | Wave completed (HG-3 PASS) or session enters IDLE | **Idle beacon** | `[IDLE BEACON]` over Session Bus to CEO session | Drives autonomous continuous dispatch without manual Founder pull |

**Hard rules:** R0 and R6 are non-negotiable and precede every file mutation (including config SSOT read-then-write). R7 & R10: any `go build` destined for `~/.acs/bin/` carries `-tags prod`; every mutating deploy requires `ceo` or `release-lead` role under multi-session swarm mode. R9: 100% pre-blueprint consortium consensus required before PRD authoring. R11: autonomous completion reporting & idle beacon to CEO session on wave completion or idle. Inbound real-time messaging is fully operational via local Named Pipe IPC (`ud{{PROJECT_ROOT}}\.\pipe\LOCAL\cc-msg-...` / `SendMessage`).

### 1.1 Standardized 4-Line Status Snippet (Swarm Mode)
Every executing session MUST use this concise 4-line snippet when transmitting progress reports to the CEO-role session over the Session Bus:
```text
[STATUS] Role: <role> (Sesi: <ID>) — Wave <N> Chunk <N.N> (<IN_PROGRESS|COMPLETED|BLOCKED>)
Files: [<target_file_1>, <target_file_2>]
Commit: <git_commit_sha> [phase-NN-chunk-N.N]
Service Impact: <None | Port :20130 / :20128>
```

---

## 2. Reflex Banner (`banner:v1` — agent-facing, injected by hook)

The coordination hook (`coord-session-start.sh`, per blueprint Phase 05) injects this banner at session start so the reflex is visible before the first action. The banner MUST carry the §4 disclosures inline: its scope line, the session's actual loaded toolset epoch (AM-5), in-flight cards sourced from the ACS record with the Hermes mirror row count labeled as not-the-record (AM-2), and the persona source labeled (AM-3). The hook is fail-open: if bus registration fails, the session starts anyway with `bus: read-only`; hook failure never blocks session start.

```text
╔══════════════════════════════════════════════════════════════════╗
║ COORDINATION REFLEX v1 — pick channel BEFORE acting              ║
║ scope: gateway-profile sessions (CLI sessions NOT inbound-reachable)║
║ toolset epoch: <session-start snapshot — what is actually loaded> ║
╠══════════════════════════════════════════════════════════════════╣
║ blueprint/PRD file created ............. kanban card SAME turn    ║
║ same machine + durable file work ....... kanban assign + claim    ║
║ cross session dialog / multi-turn ...... A2A (a2a_call, ctxId)    ║
║ one-shot to another gateway ............ peer dm (REST :8642)     ║
║ fan-out to all registered divisions .... bus_broadcast (gated)    ║
║ task board state / PRD lifecycle ....... ACS kanban (mcp tools)   ║
║ file already claimed by live session ... STOP → coordinate first  ║
║ build/deploy command ................... tier-check (-tags prod)  ║
║ subagent dispatched .................... PM doctrine + watchdog   ║
╠══════════════════════════════════════════════════════════════════╣
║ in-flight (ACS record): <cards> · bus: <registered|read-only>     ║
║ hermes board mirror: <row count + phase — NOT the record>         ║
╚══════════════════════════════════════════════════════════════════╝
```

### 2.1 Banner versions (frozen-line discipline)

- `banner:v1` (2026-10-31): the block above. Frozen — never mutated in place.
- `banner:v2` (2026-10-31): banner:v1 + one claimed-files line sourced from `acs sessionbus claims list` (`claimed files: N — session:path, …`, per-entry truncated; total banner held under ~2.2KB, and the frozen v1 lines are never cut to make room). Emitted by `coord-session-start.sh`, whose header and title carry banner:v2.

---

## 3. Kanban Topology — Two Boards, One Record (synergy contract)

The box runs TWO kanban surfaces. They are not duplicates; they are layers. The split is architected by the `acs-kanban-synergy` suite (card `task-1793409507866271600-16`); this rule consumes that contract and does not re-litigate it.

| Layer | Board | Role | Schema / surface | Authority |
|---|---|---|---|---|
| **Planning + visibility** | **ACS kanban** | Board of record: cards, blueprint lifecycle, claim_files, review dispatch, dashboard | `acs_tasks` in `~/.acs/data/data.sqlite` (452 tasks live) + `kanban_*` MCP + dashboard | **Authoritative.** Every card, claim, and done-state lives here first |
| **Execution** | **Hermes kanban** | Native worker-dispatch plane: dispatcher claims, spawns profile workers, heartbeats, circuit breaker | `~/.hermes/kanban.db` (rich execution schema; `tasks` = 0 rows today) + `hermes kanban` CLI | **Mirror, never a second record.** Fed by the ACS→Hermes mirror (kanban-synergy phase-01); execution events flow back (phase-02) |

**Synergy rules (reflex-level):**

- S1. One record: a task's truth is the ACS card. The Hermes board is a projection for dispatch; if the two disagree, ACS wins and the mirror is repaired, never hand-merged.
- S2. Join key: `blueprint_path` (+ workspace root). Every card that owns a blueprint carries it; every blueprint has a card (R0).
- S3. Never write the Hermes board directly for ACS work — go through `kanban_*` MCP (ACS side) or the documented bridge CLI; direct DB writes on either board are forbidden.
- S4. Hermes kanban CLI (`hermes kanban …`) remains the public surface for dispatcher/worker flows; the coordination reflex does not bypass it.

---

## 4. Anti-Misleading Disclosure Rules (mandatory, `disclosure-rules:v1`)

These ship inside this rule and the banner contract. Violating one is a reflex defect, reportable in Phase 06.

- **AM-1 (scope):** any claim about session coordination states its reach: "gateway-profile sessions" — never "all sessions". CLI sessions are out of inbound reach by platform design.
- **AM-2 (mirror status):** any claim that ACS↔Hermes kanban are synergistic cites live evidence: Hermes board row count + the owning mirror phase. Until `acs-kanban-synergy` phase-01 executes, the correct statement is "ACS board is the record; Hermes board is not yet fed".
- **AM-3 (persona):** persona claims name the source: Hermes `DEFAULT_SOUL_MD` (profile create default) vs ACS doctrine (persona suite). A fresh ACS-created gateway profile is the former until the persona pipeline is wired.
- **AM-4 (enforcement):** governance claims cite their mechanism honestly: clause 2.2 is a rule + LO countersign, not a technical block.
- **AM-5 (toolset epoch):** toolset/config changes are reported as "needs /reset". The session-start banner prints the loaded toolset epoch so the agent can see what is actually available this turn.
- **AM-6 (status vocabulary):** READY = dispatchable at ≥97% confidence. DONE = Phase-06-verified with evidence. No phase, card, or report blurs the two; the master `Status` field and §5 table are the only places status is asserted.
- **AM-7 (executor identity):** card metadata claims name the actual executing session (profile + delegation id). The dashboard `worker` field is an MCP consumer-identity default at creation — it is NOT evidence of who executed; any "who did this" claim cites assignee + plan/executor line, never the worker field alone.

---

## 5. Inbound-Reality Disclaimer (read before promising reach)

All inbound coordination mechanisms — bus, A2A, peer dm, kanban claims — reach **agent/gateway level only**. They never promise delivery to a specific CLI conversation: local CLI sessions (`source=local`) cannot be messaged, never receive the banner, and never see claims. File overlap with a live CLI session is preventable ONLY through the claim primitive (R1/R6), never through a message. Any claim of "all sessions coordinated" is false by platform design and violates AM-1.

---

## 6. Justification — Lessons from the 2026-10-31 Incident (evidence, not narration)

Each rule above exists because a specific failure was observed and live-verified on 2026-10-31. The lessons, and the reflex that closes each:

- **Silent revert war (→ R1/R6 + commit-per-phase).** A parallel session reverted committed work (`fdb17e100` reverting `ab34f329f`) and restored working-tree files to stale content mid-session; `gateway_defaults.go` required re-application **3×**. Root cause: zero shared awareness; no claim primitive consulted. Lesson: claims are consulted before mutation, and no phase carries uncommitted work across a turn boundary.
- **Deploy-tier accident (→ R7).** A scratch `go build` without `-tags prod` produced a dev-tier binary that took port `:20130` against `~/.acs/data-dev/`; recovery needed `service stop --force` + binary swap. Lesson: build/deploy is gated on a live tier check and a port assertion after every start.
- **Blueprint-without-card (→ R0).** The coordination-reflex PRD itself was authored and committed (`a486ebe7b`) before its kanban card existed; the board showed nothing until the owner asked. Lesson: a blueprint file and its card land in the SAME turn — the board is the record, disk alone is not.
- **Stub-done and silent stalls (→ R8 + PM-loop addendum).** Subagent "done" claims were trusted at face value and stuck agents were discovered hours later. Lesson: the parent verifies the artifact on disk before closing a card, and the watchdog steers or stops a stalled worker within one 5-minute cycle. Operationalized in the PM-LOOP ADDENDUM of `orchestrator-subagent-watchdog.md`.

**Synergy claim (precise):** every *gateway-profile* session on this box starts coordinated (banner + bus registration + claim awareness), picks channels by the frozen matrix, and works under the PM doctrine — with the residual gaps named in the master PRD §9.1 (CLI sessions inbound-invisible; Hermes board unfed until the mirror lands; persona doctrine not yet propagated; enforcement rule-based not technical; toolset epoch frozen at session start; READY ≠ DONE) as the disclosure-guarded boundary of that claim.
<!-- ACS workflow v1.45.0+8997c25 -->
