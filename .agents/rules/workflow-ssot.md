---
name: workflow-ssot
trigger: always_on
description: "Authoritative Single Source of Truth (SSOT) for the Unified Workflow Contract (hook-gate-contract/v2), governing execution tiers, 4-anchor dispatch, PRD architecture, verdict format, and dual-adapter runtime enforcement across Claude and Hermes."
---

# Unified Workflow Contract & Multi-Agent Execution SSOT (`hook-gate-contract/v2`)

This document serves as the authoritative, stack-agnostic, single source of truth (SSOT) for the **Unified Workflow Contract** (`hook-gate-contract/v2`). It defines the universal contract governing task evaluation, agent dispatch, multi-phase architectural planning, quality gate verdicts, Kanban synchronization, and runtime policy enforcement across all supported agent runtimes (Claude Code and Hermes Agent CLI).

---

## 1. Contract Identification, Versioning & Schema SSOT

The unified workflow contract is machine-evaluated, version-controlled, and embedded directly into the native ACS Go binary.

### 1.1 Schema Identity & Source of Truth

- **Contract Version Identifier**: `hook-gate-contract/v2`
- **Canonical Schema Definition**: `src/internal/hookengine/gatecontract/contract.json`
- **Native Go Struct Definitions**: `src/internal/hookengine/gatecontract/contract.go`
- **Doctrine & Rendering Layer**: `src/internal/hookengine/gatecontract/doctrine.go`, `render.go`

```json
{
  "version": "hook-gate-contract/v2",
  "anchors": [
    {
      "id": "workspace_path",
      "index": 1,
      "label": "Workspace Path",
      "aliases": ["Target Repositori", "Target Path", "Working Directory"]
    },
    {
      "id": "ground_truth",
      "index": 2,
      "label": "Ground-Truth Logs / Baseline Evidence",
      "aliases": ["Baseline Evidence", "Audit Reference"]
    },
    {
      "id": "file_boundaries",
      "index": 3,
      "label": "Target File Boundaries",
      "aliases": ["Target Modul / File", "Target File(s)", "Target Files", "Batas File"]
    },
    {
      "id": "template_contracts",
      "index": 4,
      "label": "Template Contracts",
      "aliases": ["SSOT Template", "Template Contract"]
    }
  ],
  "tiers": [
    {
      "id": "direct",
      "max_files": 1,
      "requires_prd": false
    },
    {
      "id": "tasklist",
      "max_files": 7,
      "requires_prd": false
    },
    {
      "id": "prd",
      "max_files": -1,
      "requires_prd": true,
      "required_sections": [
        "metadata_header",
        "exec_summary",
        "waves",
        "breakdown",
        "kpi",
        "e2e",
        "artifact_matrix"
      ]
    }
  ],
  "verdict": {
    "format": "VERDICT: PASS(100%) | REJECT",
    "min_confidence": 97
  },
  "schema_rules": [
    {
      "id": "schema_statement",
      "pattern": "(?i)\\b(create|alter|drop)\\s+(table|index|schema|database|view|sequence)\\b",
      "refusal_prefix": "SCHEMA-REFUSAL",
      "message": "schema statement detected"
    },
    {
      "id": "schema_path",
      "pattern": "(?i)(^|[/\\\\])(migrations?)([/\\\\]|$)",
      "refusal_prefix": "SCHEMA-REFUSAL",
      "message": "migration path detected"
    },
    {
      "id": "schema_artifact",
      "pattern": "(?i)\\.(sql|ddl)\\b",
      "refusal_prefix": "SCHEMA-REFUSAL",
      "message": "schema artifact (.sql/.ddl) detected"
    }
  ]
}
```

### 1.2 Versioning & Backward Compatibility Guarantee

1. **Additive Schema Evolution**: Version `hook-gate-contract/v2` introduces execution `tiers` and the `verdict` rule while preserving the existing 4 context anchors and 3 schema interception rules from `v1`.
2. **Backward Compatibility**: Engines and adapters parsing legacy `hook-gate-contract/v1` payloads MUST continue to validate successfully without regression. Unset fields in legacy payloads fall back to safe defaults (`requires_prd: true`).

---

## 2. Three-Tier Execution Architecture (Direct Execution / Tasklist-Only / Mandatory PRD)

Task execution tier assignment is deterministic, machine-evaluable, and evaluated strictly by structured payload and extracted evidence. **Prose verbs NEVER decide an execution tier.**

### 2.1 Evidence-First Trigger Hierarchy

1. **Structured Fields Decide First**: The hook engine evaluates explicit structured fields in dispatch payloads (`tool_input`) before running heuristic analysis:
   - `task_kind == "operational"` (case-insensitive, trimmed) admits **Tier 3 (Tasklist-Only)**.
   - `direct_execution: true` (or prompt token `[direct-execution]`) admits **Tier 1 (Direct Execution)**, subject to strict boundary validation.
   - `blueprint_path` (approved, fresh, certified >=97%) admits **Tier 2 (Mandatory PRD)**.
2. **Extracted Evidence Decides When Structured Claims Are Absent**:
   - The engine extracts code-file targets (`targetFileExtractRegex` matching code extensions: `.go`, `.ts`, `.tsx`, `.js`, `.jsx`, `.py`, `.rs`, `.c`, `.cpp`, `.h`, `.java`, `.rb`, `.php`, `.cs`, `.swift`, `.kt`, `.sql`, `.sh`, `.ps1`).
   - If zero code-file tokens are detected (`len(files) == 0`), the dispatch defaults to **Tier 3 (Tasklist-Only)** UNLESS cross-domain bulk code scope is detected (`bulkScopeIsCrossDomain`), which halts with `BULK-SCOPE-WITHOUT-BLUEPRINT`.
3. **Advisory-Only Action Verbs**: Human-facing prose verbs ('create', 'add', 'fix', 'upgrade', 'design', 'refactor', 'build') are advisory signals only. They cannot force a PRD onto operational tasks, nor can they bypass PRD requirements for code tasks.
4. **Adversarial Prose Invariant**: Natural language in prompt prose claiming `task_kind: operational` is ignored by the gate. Only the structured `tool_input.task_kind` field or zero-code-file evidence unlocks Tier 3.

### 2.2 Three-Tier Decision Matrix

```text
                          [INCOMING DISPATCH]
      read STRUCTURED PAYLOAD ONLY (prose never decides tier)
                                 │
   ┌────────────────────────────┼────────────────────────────┐
   ▼                            ▼                            ▼
TIER 1 — DIRECT EXECUTION   TIER 3 — TASKLIST-ONLY       TIER 2 — MANDATORY PRD
(all conditions met):         (any admission path):          (any condition met):
 A. 1+ code-file target       P1. structured task_kind=     R. >=3 code-file targets OR
 B. <=2 code-file targets            "operational"                >=2 code domains
 C. <=1 domain                        → allowed FIRST,          S. full-stack (frontend+backend)
 D. zero DDL/daemon signal            after DDL/daemon check    T. DDL / DB migration / daemon /
 E. <100 LOC total diff              (never licenses schema)     lifecycle / path-resolution
   → Worker + TDD RGR + commit     P2. extractTargetSourceFiles  U. 2-strike failure escalation
                                   == zero (no code-file        → Architect index.md + Planner
                                     token at all) AND          phase-*.md, Hard Gates 1→2→3
                                     NO cross-domain bulk
                                   signal (>=2 domains)
                                     → kanban card in_progress +
                                       step-by-step plan_content +
                                       per-step verifier evidence

  GENERATOR-LINE: changing a generator/converter script (.go/.ts/.css/.sql/.sh/.ps1)
  produces >=1 code-file token → it is TIER 1 or TIER 2, never TIER 3.
  Running a proven pipeline to produce artifacts (.srt/.html/.md outputs) produces
  zero code-file tokens → TIER 3.
```

### 2.3 Tier Specifications

| Attribute | Tier 1: Direct Execution | Tier 3: Tasklist-Only | Tier 2: Mandatory PRD |
|---|---|---|---|
| **Contract ID** | `direct` | `tasklist` | `prd` |
| **Target Scope** | 1-2 code files (1 core + 1 unit test, or 2 tightly-coupled files in same package) | Multi-step operational, content, translation, or data-artifact work via proven pipeline | Full-stack, cross-module, database/DDL, daemon lifecycle, or large code changes |
| **Max Files** | `max_files: 1` (tolerance: 2 files within 1 package boundary) | `max_files: 7` | `max_files: -1` (unbounded) |
| **Requires PRD** | `false` | `false` | `true` |
| **Domain Boundary** | Exactly 1 homogeneous domain | Non-code content/pipeline output | Multi-domain permitted (partitioned into air-gapped waves) |
| **LOC Ceiling** | < 100 LOC total diff | Arbitrary operational data | Unbounded (chunked <=100 LOC diff per turn) |
| **DDL / Daemon** | STRICTLY FORBIDDEN (zero schema/daemon mutation) | STRICTLY FORBIDDEN (zero schema/daemon mutation) | Permitted (under Wave 1 Contract Freeze) |
| **Dispatch Flag** | `"direct_execution": true` (or `[direct-execution]`) | `"task_kind": "operational"` | `blueprint_path: ".claude/plans/<suite>/index.md"` |
| **Workflow** | Worker TDD RGR ➔ atomic commit ➔ verifier audit | Active Kanban card (`in_progress`) ➔ step checklist ➔ per-step proof | Master PRD (`index.md`) + modular phases (`phase-XX`) ➔ Gates 1➔2➔3 |

---

## 3. The 4-Anchor Dispatch Mandate & Refusal Protocol (`prd-workflow-gate`)

Every agent dispatch across all execution tiers MUST carry all 4 mandatory context anchors. The native hook engine evaluates incoming dispatches and enforces a **Fail-Closed Protocol**.

### 3.1 The 4 Mandatory Context Anchors

1. **Anchor 1: Workspace Path (`workspace_path`)**
   - **Label**: Workspace Path
   - **Accepted Aliases**: `Target Repositori`, `Target Path`, `Working Directory`
   - **Specification**: Explicit absolute working directory or target suite path (e.g., `<workspace-root>` or `.claude/plans/<suite-name>/`).
2. **Anchor 2: Ground-Truth Logs / Baseline Evidence (`ground_truth`)**
   - **Label**: Ground-Truth Logs / Baseline Evidence
   - **Accepted Aliases**: `Baseline Evidence`, `Audit Reference`
   - **Specification**: Concrete audit report ID (e.g., `AUDIT-2026-11-03-governance-drift-0729`), AST citation, test error snippet, or verified `file:line` reference.
3. **Anchor 3: Target File Boundaries (`file_boundaries`)**
   - **Label**: Target File Boundaries
   - **Accepted Aliases**: `Target Modul / File`, `Target File(s)`, `Target Files`, `Batas File`
   - **Specification**: Air-gapped list of target files explicitly designated with `[NEW]` or `[AMEND]`. Unbounded or wildcard file edits without explicit boundaries are forbidden.
4. **Anchor 4: Template Contracts (`template_contracts`)**
   - **Label**: Template Contracts
   - **Accepted Aliases**: `SSOT Template`, `Template Contract`
   - **Specification**: Citation of the authoritative template contract (e.g., `.agents/templates/prd/index.template.md`, `.agents/templates/prd/phase.template.md`, or rule SSOT section).

### 3.2 Interception & Exit Code 2 Refusal Format

If ANY of the 4 mandatory anchors are missing, vague, or empty, or if a schema violation is detected, the hook engine halts execution with **Exit Code 2**:

- **Anchor Refusal**:
  ```text
  ANCHOR-REFUSAL: missing anchor <id> (<label>)
  ```
  *Example*: `ANCHOR-REFUSAL: missing anchor file_boundaries (Target File Boundaries)`
- **Schema Refusal**:
  ```text
  SCHEMA-REFUSAL: <rule_id> (<message>)
  ```
  *Example*: `SCHEMA-REFUSAL: schema_statement (schema statement detected)`
- **Fail-Closed Protocol**: Agents receiving an `ANCHOR-REFUSAL` or `SCHEMA-REFUSAL` are strictly forbidden from guessing or executing unanchored modifications. The agent must halt immediately and request the missing anchor context.

---

## 4. Canonical PRD Architecture & Schema Standards

For Tier 2 tasks, planning documents MUST strictly adhere to the two-tier planning architecture. Monolithic plans exceeding 500 lines are strictly prohibited.

```text
.claude/plans/<suite-name>/
├── index.md                         ← Master PRD Blueprint (Control Map, Waves & DAG)
├── phase-01-<topic-slug>.md         ← Self-contained Technical Spec Phase 1 (Air-gapped)
├── phase-02-<topic-slug>.md         ← Self-contained Technical Spec Phase 2 (Air-gapped)
└── phase-NN-<topic-slug>.md         ← Self-contained Technical Spec Phase N (Air-gapped)
```

### 4.1 Master PRD Standard Format (`index.md`)

The `index.md` file serves as the **Orchestrator Control Map** and MUST contain exactly 8 standardized sections:

1. **Structured Metadata Header**:
   - `Target Repository`, `Technology Stack`, `Author`, `Current Version`, `Target Release Version` (Bump Type: Patch|Minor|Major), `Status`, `Target Delivery`, `Created`, `Completed Date`, `Duration`, `Last Updated`, `Verification Verdict`, `Next Milestone`, `Primary Keywords`.
2. **🎯 1. Executive Summary & Strategic Vision**:
   - Context, core pain points, architectural vision, and measurable outcomes.
3. **🎨 2. Visual & Interface Design: Before vs After**:
   - **Kategori A (CLI / Backend / Daemon / Engine)**: ASCII Art Header & Brand Badge, terminal interface evolution before vs after. Web UI mockups are strictly prohibited.
   - **Kategori B (Web GUI / Mobile)**: Comprehensive responsive ASCII wireframes (Desktop & Mobile <450px) covering all 8 interaction states (`idle`, `hover`, `focus-visible`, `active`, `disabled`, `loading`, `empty`, `error`), W3C tokens, 60-30-10 palette ratio, and 8pt grid.
4. **🌊 3. Parallel Multi-Agent Execution Waves (DAG Matrix)**:
   - Wave partitioning eliminating file collisions (*zero merge conflicts*).
   - Multi-Domain: **Contract-First Parallel Waves** (Wave 1: Freeze Contracts & DDL [Blocking] ➔ Wave 2A/2B: Parallel Backend & Frontend ➔ Wave 3: Wiring & E2E).
   - Single-Domain: **Air-Gapped Waves** (isolated directory boundaries).
5. **📋 4. Sub-Phase Breakdown Table (Air-Gapped Boundaries)**:
   - Columns: `Phase`, `Title`, `File Plan`, `Target File Boundaries (Air-Gapped)`, `Parallel Wave`, `Status`.
6. **🎯 5. Measurable KPIs & Success Criteria (MANDATORY SECTION 6)**:
   - Quantitative table across: Performance/Latency, Code Budget/Footprint, Error Rate/Reliability, Accessibility/Design.
7. **🧪 6. Concrete End-to-End Test Scenarios (MANDATORY SECTION 7)**:
   - Given-When-Then scenarios covering happy paths and error recovery edge cases.
8. **📦 7. Artifact Contract & Verification Matrix (Input ➔ Action ➔ Evidence)**:
   - Table binding Wave/Phase, Input Artifact, Agent Execution Action, and Verifiable Evidence.

### 4.2 Sub-Phase Standard Format (`phase-XX-*.md`)

Each sub-phase document is an air-gapped, self-contained specification with 6 mandatory sections:

1. **Header Metadata**:
   - `**Parent Plan:** [index.md](./index.md)`
   - `**Target Modul / File:** <air-gapped file list>`
   - `**Parallel Wave:** <wave name or number>`
   - `**Author:** <author name & persona>`
   - `**Status:** 🟡 Ready / 🔄 In Progress / ✅ Done (<completion datetime, commit hash>)`
   - `**Completed Date:** YYYY-MM-DD HH:MM ±HHMM`
   - `**Created:** YYYY-MM-DD HH:MM (UTC+X)`
   - `**Duration:** <completed - created duration>`
2. **🎯 1. Objective & Scope**:
   - Clear objective, `- **In-Scope**:` checklist items, and `- **Out-of-Scope**:` non-goals.
3. **🏛️ 2. Architectural Design & Implementation Detail**:
   - Algorithms, data flow, function signatures, baseline audit citations (`pre_verification_content`).
4. **🎨 3. Visual & Wireframe Rule**:
   - Kategori A (CLI/Backend ASCII stream) or Kategori B (GUI 8-state wireframe).
5. **📋 4. Technical Contracts & Data Schemas**:
   - Frozen Go structs, TypeScript interfaces, DDL schemas, or JSON payloads.
6. **🧪 5. Test Strategy & Assertion Matrix (TDD Red-Green-Refactor)**:
   - Step 1 (RED failing test) ➔ Step 2 (GREEN minimal implementation) ➔ Step 3 (REFACTOR while green).
   - Regression guard assertions; anti-test-tampering invariant.
7. **📦 5b. Micro-Chunk Dispatch Units**:
   - Explicit chunks meeting P9 ceilings (1 core + 1 test file per chunk, <=2 min).
8. **✅ 6. Definition of Done (DoD) Checklist**:
   - Checkbox items verified before phase completion.

---

## 5. Universal Quality Gate & Verdict Standard

All multi-agent execution adheres to a 4-gate validation lifecycle enforcing objective, empirical evidence before advancing waves or marking tasks done.

### 5.1 The 4 Universal Quality Gates

```text
[User Intent] ➔ [Auditor Baseline] ➔ [PRD Draft]
                                          │
                                          ▼
                               ┌──────────────────────┐
                               │ HARD GATE 1: RE-AUDIT│ (Confidence >= 97%)
                               └──────────┬───────────┘
                                          │ PASS
                                          ▼
                               ┌──────────────────────┐
                               │ HARD GATE 2: APPROVAL│ (Division PM / CEO Anke)
                               └──────────┬───────────┘
                                          │ APPROVED
                                          ▼
                               ┌──────────────────────┐
                        ┌─────►│  WAVE N: EXECUTION   │
                        │      └──────────┬───────────┘
                        │                 │
                        │                 ▼
                 REJECT │      ┌──────────────────────┐
                 (Loop) └──────┤ HARD GATE 3: VERIFIER│ (Verifier Role, Model: Opus)
                               └──────────┬───────────┘
                                          │ PASS (100%)
                                          ▼
                               ┌──────────────────────┐
                               │     FINAL GATE       │ (Smoke tests, E2E, Reconcile)
                               └──────────────────────┘
```

1. **Hard Gate 1: Baseline Verification & Topological Re-Audit (Confidence Score ≥ 97%)**:
   - Before submitting a PRD for approval, an independent sub-agent (`architect` or `critic`) audits the blueprint against live disk AST ground truth.
   - The Confidence Success Score MUST reach ≥ 97% with measurable KPIs, air-gapped waves, and explicit blocker mappings.
2. **Hard Gate 1B: Mandatory Post-Review Re-Audit Loop**:
   - Any revision following review or altered directives MUST trigger an independent re-audit loop. Asking for approval on un-audited revisions is strictly prohibited.
3. **Hard Gate 2: Stop & Request Approval (Zero Execution Before Confirmation)**:
   - Orchestrator MUST STOP and present the architecture summary, wave map, and certified confidence score to the Division PM (routine) or CEO Anke (cross-cutting).
   - Implementation code MUST NOT be written prior to formal approval. Founder (Andy Vandaric) is excluded from routine operational approval paths.
   - **Sole CEO Approval Authority**: When the Owner has recorded an explicit mandate delegating full autonomy to a CEO-role session, that session holds sole and final authority to sign Hard Gate 2. Under an active Owner Mandate, no per-wave or per-revision manual Owner reconfirmation is required. The mandate MUST be recorded once (Session Bus envelope + blueprint metadata header) and cited in the approval verdict. Absent a recorded mandate, the default Division PM / CEO Anke path applies.
4. **Hard Gate 3: Per-Wave Validation Gatekeeper & Rejection Feedback Loop**:
   - Upon wave completion, the Orchestrator MUST NOT advance to the next wave.
   - An independent Verifier (`model: opus`, `verifier` role) executes full project test suites, linters, and typechecks.
   - **Clean Working Tree Audit**: Verifier verifies via `git status --porcelain` that all modified files have been committed atomically (`feat(...): ... (phase-XX)`). Dirty working trees mandate immediate rejection.
   - **Rejection Loop**: Defects are routed back to the responsible worker sub-agent with concrete file:line failure evidence for TDD remediation.
   - **Append-Only Convergence Delta**: Every rejection MUST be recorded by appending a `## Wave N Convergence Delta` section to the target sub-phase markdown (`.claude/plans/<suite>/phase-NN-*.md`), listing defects as a checklist of `[ ] CONV-NN` items with `file:line` evidence and the expected contract. This ledger is strictly additive — rewriting, reordering, or deleting prior `CONV-*` items or the original phase body is forbidden. The wave stays LOCKED until every item is verified and flipped to `[x] CONV-NN` by the re-testing Gatekeeper.
5. **Final Gate: Blueprint Parity & Live E2E Gate**:
   - On the final wave, Verifier validates live runtime health (smoke tests, service probes, zero orphaned files) before reconciling PRD status to `✅ COMPLETED / DONE`.

### 5.2 Universal Verdict String Standard

All quality gate reports and verifier assessments MUST output a standardized verdict string conforming to the `hook-gate-contract/v2` specification:

- **Format**: `VERDICT: PASS(100%) | REJECT`
- **Minimum Confidence Threshold**: `97%`
- **Rejection Notice**: When rejecting, the verifier MUST state:
  ```text
  VERDICT: REJECT (Confidence: <score>%)
  REASON: <concrete root cause>
  EVIDENCE: <file:line, test failure output, or AST discrepancy>
  REMEDIATION: <actionable fix instructions>
  ```

---

## 6. Kanban Lifecycle & Anti-Duplication Protocol

Every non-trivial task (direct execution or PRD blueprint) MUST be synchronized with the sovereign SQLite WAL Kanban database (`~/.acs/memory/acs-memory.db` / local daemon `:20130`).

### 6.1 State Machine Lifecycle

Valid Kanban statuses are strictly limited to 4 MCP enum values:

```text
[ backlog ] ────────► [ in_progress ] ────────► [ review ] ────────► [ done ]
```

1. `backlog`: Card registered, awaiting assignment or wave unblocking.
2. `in_progress`: Assigned agent actively executing implementation.
3. `review`: Work completed, undergoing Hard Gate 3 Verifier audit.
4. `done`: Verifier certified PASS (100%); working tree clean; commits pushed.

### 6.2 PRD Blueprint Auto-Sync Invariant

- Blueprints in `.claude/plans/<suite-name>/index.md` are automatically synchronized to Kanban cards via the `blueprint-sync` daemon.
- **Strict Prohibition**: Agents MUST NOT call `kanban_create` for PRD blueprints. Creating duplicate blueprint cards is strictly forbidden.
- **Card Resolution**: Agents resolve existing cards via `blueprint_path` lookup (`kanban_card_by_ref` or querying tasks where `blueprint_path` matches `.claude/plans/<suite-name>/index.md`), then update status via `kanban_update`.

### 6.3 Direct Execution Step 0 Pre-Creation Search Probe

For direct execution tasks (Tier 1 / Tier 3 without PRD):
1. **Step 0 Search Probe (Mandatory)**: Agent MUST run `kanban_list` or search query (`GET /api/kanban/tasks?project=<proj>&q=<keywords>`) before creating a card.
2. **Claim Existing**: If a matching active card exists, claim it via `kanban_update` instead of creating a duplicate.
3. **3-Tier Anti-Duplication Engine**: Creation requests are evaluated by the hybrid anti-duplication engine:
   - Tier 1: FTS5 exact and metadata match.
   - Tier 2: Stemmed Jaccard + Trigram similarity (threshold >= 0.70).
   - Tier 3: BGE-M3 vector semantic embedding (threshold >= 0.75).
   - Offline Fallback: If 9router (`:20128`) is unreachable, the engine falls back to Tier 1 + Tier 2 zero-token offline filtering.

### 6.4 Artifact Synchronization

Agents synchronize four distinct artifact layers via `kanban_artifacts`:
- `pre_verification_content`: Baseline audit report, AST citations, and ground-truth evidence.
- `plan_content`: Step-by-step `- [ ]` checklist (Tab 2 Kanban view).
- `commit_ids`: Semantic git commit hashes associated with the task (Tab 3 Kanban view).
- `walkthrough_content`: Empirical verification logs, test outputs, and terminal proof (Tab 4 Kanban view).

---

## 7. P9 Micro-Chunk Ceilings & Execution Invariants

All worker task dispatches MUST adhere to the Micro-Chunk philosophy:  
*"Fast, effective, efficient, precise, low-cost high-impact, minimal resource usage, proven before built, reused before created"*.

### 7.1 P9 Ceilings Matrix

| Metric | Ceiling | Enforcement |
|---|---|---|
| **Max Chunks per Phase** | 4 chunks | Hard ceiling in sub-phase design |
| **Files per Chunk** | 1-2 files | 1 core source file + 1 unit test, or 2 tightly-coupled files in same package |
| **Domain Scope** | Exactly 1 domain | Strict domain homogeneity; zero cross-stack mixing |
| **Steps per Chunk** | <= 3 steps | Focused execution scope |
| **Tool Calls per Chunk** | <= 5 calls | Low reasoning overhead |
| **Turn Duration Target** | 30-60 seconds | Maximum ceiling: <= 2 minutes |
| **Diff Size Ceiling** | < 100 LOC diff | Granular, reviewable changes |
| **Watchdog Heartbeat** | <= 3 minutes | Zero dormant waiting; active supervision |
| **Task SLA Ceiling** | 15 minutes | Hard timeout triggering intervention |

### 7.2 Core Execution Invariants

1. **Domain Homogeneity Invariant (Anti-Mixed-Domain Rule)**:
   - Each micro-chunk MUST strictly target a single architectural domain.
   - Mixing Go backend code, TypeScript/React UI, and Markdown documentation in a single chunk is strictly forbidden.
2. **Single-Chunk Dispatch Invariant**:
   - The Lead Orchestrator is STRICTLY FORBIDDEN from batching multiple chunks into a single agent prompt.
   - Exactly ONE chunk per sub-agent dispatch turn. Each chunk must be executed, verified, and committed before the next is dispatched.
3. **Cascading Test Target Mandate**:
   - If a micro-chunk modifies a global catalog, registry, or fixed slice (e.g. `AllTools()`), any test file asserting slice lengths (e.g. `tools_test.go`) MUST be explicitly included in the chunk's `Target Files`.
4. **Per-Chunk Atomic Commit Invariant**:
   - Every micro-chunk MUST be committed independently and atomically immediately upon passing verification. Batching cross-domain changes into a single commit is forbidden.
5. **Post-Worker Verification Invariant**:
   - The Lead Orchestrator MUST NOT report task completion to the user immediately after a worker finishes. An independent Verifier (`model: opus`) MUST empirically audit the output and provide a STAMP OF APPROVAL (PASS).
6. **Watchdog 2-Strike Escalation Invariant**:
   - If a fix or test fails 2 consecutive times, the agent MUST STOP immediately. Step back, diagnose root cause, or author a PRD. Blind 3rd attempts are strictly forbidden.
7. **Pre-Blueprint Swarm Consortium Invariant (Stage 0 Gate)**:
   - Before any PRD blueprint (`index.md` or `phase-*.md`) is authored, the initiator MUST convene a cross-session Swarm Consortium over the Session Bus (`SendMessage`) covering at minimum the CEO-role session, Backend, Platform, and Quality tracks.
   - PRD authoring is STRICTLY FORBIDDEN until the consortium reaches 100% consensus on scope, contract boundaries, wave partitioning risk, and definition of done. The consensus record is cited from the blueprint metadata header.
8. **Autonomous Completion Reporting & Idle Beacon Reflex Invariant (Rule R11)**:
   - At second zero of a wave being certified complete (Hard Gate 3 `PASS`) or of a session entering IDLE, the working session MUST emit a `[IDLE BEACON]` over the Session Bus to the CEO-role session, carrying session identity, track, last completed unit, Kanban card reference, commit hashes, and blocker state.
   - The CEO-role session MUST autonomously evaluate the backlog and dispatch the next eligible unblocked task without waiting for a Founder pull. Silent idling while an eligible task exists is a protocol violation.
   - Beacons are idempotent per completion transition/idle entry; if the bus write surface is unavailable, the beacon is recorded in the Kanban `walkthrough_content` artifact for later reconciliation.
9. **Standardized 4-Line Status Snippet Invariant (Swarm Mode)**:
   - When communicating wave/chunk status to the CEO-role session over the Session Bus, sessions MUST format progress reports using the standardized 4-line snippet:
     ```text
     [STATUS] Role: <role> (Sesi: <ID>) — Wave <N> Chunk <N.N> (<IN_PROGRESS|COMPLETED|BLOCKED>)
     Files: [<target_file_1>, <target_file_2>]
     Commit: <git_commit_sha> [phase-NN-chunk-N.N]
     Service Impact: <None | Port :20130 / :20128>
     ```

---

## 8. Dual-Adapter Runtime Enforcement (Claude & Hermes Parity)

The Unified Workflow Contract is enforced across both Claude Code and Hermes Agent CLI via thin runtime adapters delegating to the native Go hook engine.

```text
┌─────────────────────────────────┐       ┌─────────────────────────────────┐
│     Claude Code Environment     │       │     Hermes CLI Environment      │
│  agentic-stack/claude/hooks/    │       │  agentic-stack/hermes/plugins/  │
│          manifest.json          │       │            acs-gates/           │
└────────────────┬────────────────┘       └────────────────┬────────────────┘
                 │                                         │
                 │ hook event (PreToolUse)                 │ pre_tool_call hook
                 ▼                                         ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                       Native ACS Go Hook Engine                           │
│                     `acs __hook exec <gate-name>`                         │
│                                                                           │
│  - prd-workflow-gate (4-anchor & tier evaluation)                         │
│  - prd-format-gate (8-section index.md & 6-section phase.md validation)   │
│  - ast-verify-gate (syntax & compilation integrity)                       │
│  - scope-guard (air-gapped file boundary enforcement)                     │
│  - kanban-create-gate (anti-duplication & blueprint protection)           │
│  - subagent-stagnation-gate (watchdog heartbeat enforcement)              │
│  - git-guard (working tree clean & branch isolation)                      │
└─────────────────────────────────────┬─────────────────────────────────────┘
                                      │
                                      ▼
                        [ Exit 0: OK / Proceed ]
                        [ Exit 2: REFUSAL / Block ]
```

### 8.1 Claude Adapter Architecture

- **Configuration Manifest**: `agentic-stack/claude/hooks/manifest.json`
- **Wiring**: 29 hook scripts registered across lifecycle events (`PreToolUse`, `PostToolUse`, `UserPromptSubmit`, `SessionStart`, `SessionEnd`, `Stop`, `PreCompact`).
- **Enforcement Gates**:
  - `prd-workflow-gate.mjs` (`PreToolUse: Agent`): Intercepts agent dispatches, verifies the 4 context anchors, validates execution tier criteria, and checks schema rules.
  - `prd-format-gate.mjs` (`PostToolUse: Write|Edit`): Validates PRD document structure against canonical sections.
  - `ast-verify-gate.mjs` (`PreToolUse/PostToolUse: Write|Edit`): Verifies language syntax and compilation before and after edits.
  - `scope-guard.mjs` (`PostToolUse: Write|Edit|Bash`): Blocks modifications outside declared target file boundaries.
  - `kanban-create-gate.mjs` (`PreToolUse: kanban_create`): Prevents duplicate card creation for blueprints and runs Step 0 search probes.
  - `subagent-stagnation-gate.mjs` (`PreToolUse: Agent`): Enforces watchdog timeouts and prevents orphaned sub-agents.
  - `git-guard.mjs` (`PreToolUse: Bash`): Enforces atomic conventional commits and prevents branch drift.

### 8.2 Hermes Adapter Architecture

- **Plugin Package**: `agentic-stack/hermes/plugins/acs-gates/`
- **Plugin Metadata**: `plugin.yaml` declaring lifecycle hook `pre_tool_call`.
- **Implementation**: `__init__.py` implements `pre_tool_call(tool_name, args, **kwargs)`:
  - **Thin Shim Invariant**: ZERO business logic in Python. The plugin maps the incoming Hermes tool call to a standard hook payload, invokes `acs __hook exec <gate>`, and maps the process exit code into a Hermes directive.
  - **Directive Translation**:
    - Exit Code 0 ➔ `None` (proceed).
    - Exit Code 2 / Non-zero ➔ `{"action": "block", "message": "<gate error output>"}` (tool blocked, error returned to model).
  - **Fail-Closed Security**: If the `acs` binary is unreachable or encounters a runtime error, the plugin returns a block directive (`_FAIL_CLOSED_MESSAGE`), preventing un-gated execution.
  - **Prompt Injection Layer**: Paired with `AGENTS.md` instructions injecting the 4-anchor dispatch contract and P9 ceilings into Hermes system context.

### 8.3 Zero-Drift Parity Guarantee

1. **Single Source of Logic**: All gate rules, regex patterns, anchor aliases, and refusal messages reside exclusively within `src/internal/hookengine/`.
2. **Identical Decision Output**: Both Claude and Hermes pass identical JSON payloads to `acs __hook exec <gate>` and receive identical exit codes and rejection messages.
3. **Binary Distribution**: Gate logic updates are compiled directly into the release binary (`assets/acs/acs-*`), ensuring instant, zero-drift governance across all developer machines and buyer installations.

---

## 9. Autonomous Workflow Adoption Protocol (ACS Adopt CLI & GUI 1:1 Parity)

This section governs how AI agents (Lead Orchestrator, Worker subagents, Claude Code, Hermes, Antigravity, and IDE assistants) MUST handle workflow adoption requests in any target project repository.

### 9.1 User Intent Mapping & Trigger Directives
Whenever a user issues a prompt requesting ACS workflow adoption—such as:
- *"Adopt workflow ACS ke project ini"*
- *"Adopt ACS workflow"* / *"Adopt workflow"*
- *"Pasang workflow ACS ke repo ini"*
- *"Initialize ACS governance and rules"*

The agent MUST recognize this intent immediately as the authoritative **Direct Adoption Directive**. The agent MUST NOT ask clarifying multiple-choice questions or manually copy rule files by hand.

### 9.2 Mandatory Canonical CLI Execution
The agent MUST execute the adoption engine via the native CLI:

```bash
acs adopt [target-path] --auto
```

*(When operating in the active working directory, use `acs adopt . --auto`)*.

### 9.3 Guaranteed 1:1 Parity with Workflow Studio GUI
The underlying Go adoption engine (`workflow.GenerateWorkflowArtifactsExtended`, `workflow.InstallGitHooks`, and `workflow.ProvisionProjectMCP`) guarantees deterministic 1:1 byte-for-byte parity between the **Workflow Studio Web UI** (`htt{{PROJECT_ROOT}}/localhost:20130/workflow` via Scan Radar & 1-Click Adopt) and the **CLI command** (`acs adopt [path] --auto`):

1. **Governance Rules Parity**: Installs all 22 authoritative rules in `.agents/rules/` with 100% SHA256 integrity.
2. **Agent Personas Parity**: Installs all 15 specialized agent personas in `.claude/agents/`.
3. **PRD Lifecycle Parity**: Provisions `.claude/plans/` directory with canonical blueprint templates.
4. **Tailored AI Contract**: Generates `CLAUDE.md` calibrated to the detected project stack (Go, Node/TS, Python, Rust, etc.) and enforces TDD Red-Green-Refactor discipline.
5. **Technical English Localization**: By default, translates mixed-language guidelines into concise, token-efficient RFC 2119 English (`localizeRules: true`).
6. **Project MCP Provisioning**: Automatically writes project-level `.mcp.json` configuring core MCP servers (`acs-browser` pointing to local daemon `:20130`).
7. **Programmatic Git Hooks**: Initializes git if absent and installs 4 pre-commit/pre-push hooks (`pre-commit`, `pre-commit.ps1`, `pre-push`, `pre-push.ps1`).

### 9.4 Zero-Stall Invariant for Subprocess Execution (HARD RULE)
- AI agents executing via headless terminal or tool subprocess MUST ALWAYS append the `--auto` (or `-y`) flag.
- Invoking `acs adopt` without `--auto` risks waiting for interactive stdin input (e.g. prompt `[Y/n]`), which causes agent process hanging or watchdog stagnation aborts.
- With `--auto`, the adoption command executes deterministically in <1.5s with zero prompts, zero window flicker, and zero token waste.
<!-- ACS workflow v1.45.0+73d9498 -->
