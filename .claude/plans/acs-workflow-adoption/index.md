# ACS Workflow Adoption — Master PRD

**Target Repository:** `<workspace-root>`  
**Technology Stack:** Plain JavaScript ESM, Next.js 16 App Router, `open-sse/` engine, SQLite (`src/lib/db/`), vitest (`tests/`), Markdown governance docs  
**Author:** Andy Vandaric & Lead Orchestrator  
**Current Version:** `v0.5.121`  
**Target Release Version:** no version bump (docs/governance only — `package.json` untouched)  
**Status:** ✅ COMPLETED
**Target Delivery:** 3 sequential phases, one wave each  
**Confidence Score:** 92%  
**Baseline Audit Reference:** `.claude/tmp/prd-brief.md` (live-probed 2026-11-22)  
**Created:** 2026-11-22 06:57 (UTC+7)  
**Completed Date:** –  
**Duration:** –  
**Last Updated:** 2026-11-22 06:57 (UTC+7)  
**Verification Verdict:** Baseline live-probed — 21 rule files / 325,276 chars / 7 `always_on`; `AGENTS.md` 679 B untracked at the time of the audit; `CLAUDE.md` 8,114 chars, zero ACS wiring; 16 `.agents/**` and 24 `.claude/plans/**` files are tracked while `.agents/` sits in `.git/info/exclude:22` and `.claude/` in `.gitignore:82`.  
**Next Milestone:** — (suite complete; governance tree committed)  
**Primary Keywords:** `agents-md`, `progressive-disclosure`, `4-anchor-dispatch`, `prd-tiers`, `kanban-lifecycle`, `token-budget`, `governance-tree`

---

## 🎯 1. Executive Summary & Root Cause Analysis

### Pain Points
1. **`CLAUDE.md` has zero ACS wiring**: 8,114 chars ≈ 2.0k tokens of 9Router architecture, no mention of the dispatch contract, 4-anchor rule, execution tiers, or Kanban lifecycle.
2. **The rules canon is invisible**: `.agents/rules/` holds 21 files (325,276 chars ≈ 81k tokens if fully loaded), 7 `trigger: always_on` (≈ 35.5k tokens/session), yet nothing indexes them. `prd-blueprint-standard.md` (60,606 B) and `kanban-governance.md` (30,780 B) are discoverable only by wide scan.
3. **Eight armed hooks, no documented contract**: `prd-workflow-gate`, `kanban-lifecycle-start`, `kanban-create-gate`, `kanban-blueprint-sync`, `prd-format-gate`, `git-blueprint-phase-guard`, `ast-verify-gate`, `subagent-stagnation-gate` inject 5,059 B ≈ 1.26k tokens/turn and fail closed on missing anchors — undocumented contract means trial-and-error refusals.
4. **Half-tracked, self-contradicting tree**: `.git/info/exclude:22` lists `.agents/` yet 16 `.agents/**` files are tracked; `.gitignore:82` lists `.claude/` yet 24 `.claude/plans/**` files are tracked. Seven rules cannot be committed without touching the exclude file.

### Desired End State
1. `AGENTS.md` ≤ 90 lines: delegation invariant, 4-anchor dispatch form, three PRD tiers, Kanban lifecycle, git/commit policy, headless-subprocess mandate, and a grouped index of all 21 rules (name + one-line purpose — never a rule body).
2. `CLAUDE.md` gains a ≤ 30-line ACS section that points at `AGENTS.md` and `.agents/rules/`; all 92 existing lines untouched.
3. Committable, idempotent governance tree: `.agents/` un-excluded, `.gitignore` reconciled with tracked reality, second `acs rules sync` writes 0, `acs kanban sync` clean, one Conventional Commit.

**Non-Goals:** No hook/`settings.json` edits; no new `always_on` rule; no rule body duplicated into either doc; no project-local copies of the 13 global ACS persona defs; zero source-code, schema, or dependency changes.

---

## 🗺️ 2. Lead Orchestrator Command Map

```text
[1 ARCHITECT]──────┐
[2 DISPATCHER]─────┼──► [5 COMMIT MASTER] ──► [6 RECONCILER]
[3 WATCHDOG]───────┤
[4 GATEKEEPER]─────┘
```

1. **Architect**: air-gapped partition — phase-01 `AGENTS.md`, phase-02 `CLAUDE.md`, phase-03 ignore files.
2. **Dispatcher**: one executor per phase, all 4 anchors on every dispatch.
3. **Watchdog**: 2-Strike Rule, 15-minute SLA, no dormant waiting.
4. **Gatekeeper**: independent verifier per phase; next phase unlocks only on 100% PASS.
5. **Commit Master**: one Conventional Commit per phase, right after assertions pass.
6. **Reconciler**: index metadata and Kanban card only. No `CHANGELOG.md` or `package.json` change — this suite ships docs, and the release note belongs to the next real release commit.

---

## 🎨 3. Visual & Interface Design: Before vs After

```text
+--------------------------------------------------------------------------+
|  9ROUTER · ACS WORKFLOW ADOPTION        governance · no-runtime-change    |
+--------------------------------------------------------------------------+
```

#### ❌ BEFORE

```text
$ grep -c "4-Anchor" CLAUDE.md
0
$ git check-ignore -v .agents/rules/workflow-ssot.md
.git/info/exclude:22:.agents/   .agents/rules/workflow-ssot.md
$ git status --short
?? AGENTS.md
 M .agents/rules/kanban-governance.md      (+13 more modified, 7 untrackable)
```

#### ✅ AFTER

```text
$ wc -l AGENTS.md CLAUDE.md
  88 AGENTS.md
 121 CLAUDE.md
$ git check-ignore -v .agents/rules/workflow-ssot.md ; echo "exit=$?"
exit=1
$ acs rules sync --source ~/.acs/agentic-stack/antigravity/rules
[A1] rules-sync  scanned=21  written=21  skipped=0
$ acs rules sync --source ~/.acs/agentic-stack/antigravity/rules
[A1] rules-sync  scanned=21  written=0   skipped=21     <- idempotent
$ git status --porcelain .agents/rules | wc -l
0
$ acs kanban sync
[A2] kanban-sync  Scanned=7  Created=0  Updated=0  project=9router
```

---

## 🌊 4. Execution Waves (DAG Matrix)

Sequential by design: each phase mutates the artifact the next validates.
```mermaid
graph TD
    classDef ready fill:#1a365d,stroke:#3182ce,stroke-width:2px,color:#fff;

    subgraph W1 ["Wave 1: Entry Point"]
        P1["Phase 01: AGENTS.md Core Rules<br/><code>AGENTS.md</code>"]:::ready
    end
    subgraph W2 ["Wave 2: Pointer Layer"]
        P2["Phase 02: CLAUDE.md ACS Section<br/><code>CLAUDE.md</code>"]:::ready
    end
    subgraph W3 ["Wave 3: Tree Reconciliation"]
        P3["Phase 03: Exclude + Gitignore + Sync Proof<br/><code>.git/info/exclude</code><br/><code>.gitignore</code>"]:::ready
    end

    P1 --> P2 --> P3
```

---

## 📋 5. Sub-Phase Breakdown Table (Air-Gapped)

| Phase | Title | File Plan | Target File Boundaries | Wave | Status |
|---|---|---|---|---|---|
| **Phase 01** | AGENTS.md Core Rules | `phase-01-agents-md-core-rules.md` | `AGENTS.md` [AMEND] | **W1** | ✅ Done |
| **Phase 02** | CLAUDE.md Pointer | `phase-02-claude-md-pointer.md` | `CLAUDE.md` [AMEND] | **W2** | ✅ Done |
| **Phase 03** | Commit Governance Tree | `phase-03-commit-governance-tree.md` | `.git/info/exclude` [AMEND], `.gitignore` [AMEND] | **W3** | ✅ Done |

---

## 🗂️ 6. Directory & Codebase Impact Tree (Blast Radius)

```text
9router/
├── AGENTS.md                             # [AMEND] +~80 lines; Next.js block byte-identical
├── CLAUDE.md                             # [AMEND] +<=30 lines; 92 existing lines untouched
├── .git/info/exclude                     # [AMEND] remove `.agents/` (line 22)
├── .gitignore                            # [AMEND] `.claude/` -> `.claude/*` + `!.claude/plans/`
├── .agents/rules/*.md                    # [STAGED] +7 excluded, 13 sync-modified
├── .claude/plans/acs-workflow-adoption/  # [NEW] this blueprint (4 files)
└── src/**, open-sse/**, tests/, cli/     # [UNTOUCHED] zero source, dep, or version change
```

**Security note (phase-03, mandatory):** committing `.agents/rules/**` publishes it. Scan for secrets and machine-specific absolute paths before staging; redact rather than commit.

---

## 🎯 7. Measurable KPIs & Success Criteria

| Dimensi | Parameter Target | Baseline | Target | Verifikasi |
|---|---|---|---|---|
| **Context Cost** | Added always-loaded tokens | 2.17k tok | ≤ 3.9k tok (added ≤ +1.7k) | `wc -c`, chars/4 |
| **Doc Budget** | Line ceilings | `AGENTS.md` 9 lines, no index | `AGENTS.md` ≤ 90; ACS section ≤ 30; added total ≤ 120 | `git diff --numstat` |
| **Contract Coverage** | Governance concepts documented | 0/7 | 7/7 present in `AGENTS.md` | `grep -F` assertion block |
| **Tree Consistency** | Ignore rules vs tracked reality | 2 contradictions | 0; second sync writes 0 | `git check-ignore` exit 1 |

---

## 🧪 8. End-to-End Test Scenarios

### Skenario 1: Fresh session reads the contract (Happy Path)
1. **Given**: clean checkout at `v0.5.122` with both docs committed.
2. **When**: an agent is dispatched to add a translator with only repo context loaded.
3. **Then**: cites Tier 2 (3+ code files) without scanning `.agents/rules/`; dispatches with all 4 anchors and is not refused; registers a Kanban card (`project=9router`) before editing.

### Skenario 2: Missing anchor is caught, not guessed (Error Boundary)
1. **Given**: `AGENTS.md` §2 documents the 4-anchor form.
2. **When**: a dispatch omits Target File Boundaries.
3. **Then**: the hook returns `ANCHOR-REFUSAL: missing anchor file_boundaries (Target File Boundaries)`; the orchestrator halts and re-dispatches instead of guessing paths.

---

## 📦 9. Artifact Contract & Verification Matrix

| Wave & Phase | Input Artefak | Tindakan Agen | Output & Bukti |
|---|---|---|---|
| **Phase 01** | Brief, 21 rule frontmatters, canonical Next.js block | Author `AGENTS.md` §0-8 | `wc -l` ≤ 90; 21/21 rule names once; Next.js block 0 changed bytes |
| **Phase 02** | `AGENTS.md`, current `CLAUDE.md` (92 lines) | Append ≤ 30-line ACS pointer | `git diff --numstat` = `+N -0`, N ≤ 30; 0 rule bodies; 9 headings intact |
| **Phase 03** | Exclude, gitignore, `acs` CLI | Un-exclude, reconcile, prove idempotence, commit | `git check-ignore` exit 1; sync writes 0; Created=0; one commit |

---

## 🛡️ 10. Failure Modes & Autonomous Recovery Playbook

1. **`acs rules sync` rewrites on every run (not idempotent)** — *Penyebab*: source canon drift (version footer, e.g. `<!-- ACS workflow v1.33.0+... -->`). *Aksi*: commit the synced state, re-run, confirm `written=0`. If it still writes, diff one file, report the flapping field, halt — never commit a non-idempotent tree.
2. **`AGENTS.md` exceeds 90 lines or duplicates rule bodies** — *Penyebab*: executor pastes prose instead of a one-line purpose. *Aksi*: collapse to `name — purpose` rows grouped by domain; drop group headers to one line if needed. Never raise the ceiling.
3. **next-dev rewrites the managed block and dirties the tree** — *Penyebab*: block reflowed or moved by hand. *Aksi*: restore verbatim from `node_modules/next/dist/server/lib/generate-agent-files.js` output, commit with the work, confirm clean after one `next dev` boot.

---

## 🛑 11. Hard Governance Rules & OPSEC

1. **Zero Secret Leak**: `.agents/rules/**` becomes public. No credential, token, private key, or machine-specific absolute path may enter the commit.
2. **Zero Console Flashing**: every subprocess headless (`CREATE_NO_WINDOW` / `windowsHide`), including `acs` CLI calls.
3. **Air-Gapped Phases**: phase-01 owns `AGENTS.md`, phase-02 `CLAUDE.md`, phase-03 the ignore files. Crossing boundaries = rejected phase.
4. **No Rule Duplication**: both docs cite rule names and paths, never bodies. Tokens are paid per session, forever.

---

## 💰 12. Token Budget & Per-Session Context Cost (MANDATORY)

Measured 2026-11-22; estimate = chars / 4.

| Item | Today | After (projected) | Delta |
|---|---|---|---|
| `CLAUDE.md` (always loaded) | 8,114 B ≈ **2.0k tok** | ≈ 9.6 KB ≈ **2.4k tok** | **+0.4k** |
| `AGENTS.md` (always loaded) | 679 B ≈ **0.17k tok** | ≤ 90 lines ≈ 5.5 KB ≈ **1.4k tok** | **+1.2k** |
| Per-turn hook injection (8 hooks) | 5,059 B = **1.26k tok** | unchanged (no hook edits) | **0** |
| Agent listing | 28 global defs | 28 global + **0 local** | **0** |
| `.agents/rules` `always_on` set (7) | ≈ **35.5k tok** | ≈ 35.5k tok (**0 added**) | **0** |
| `.agents/rules` full corpus (on-demand) | 325,276 B ≈ **81k tok** | unchanged, never auto-loaded | **0** |
| **Combined added budget** | — | **≤ 120 lines / ≤ 2.5k tok** | **≤ +1.7k** |

**Projection:** net **≤ +1.7k tokens per session (≈ 0.85% of a 200k window)**. The 35.5k-token `always_on` set is the dominant cost and is deliberately **not** reduced here — remediating it is a separate follow-up gated on proving each rule can move to `model_decision` without losing gate coverage.

**Enforced rules (verified in phase DoD):**
1. No rule body in both docs; each cites name + path only.
2. No project-local copy of the 13 global ACS agent defs; `.claude/agents/` stays untracked.
3. `.agents/rules/*` stays on-demand: no new `always_on`, the existing 7 unchanged.
4. Blueprint ceilings: index ≤ 220, phase-01 ≤ 90, phase-02 ≤ 80, phase-03 ≤ 90 lines.
5. `CLAUDE.md` shapes no new architecture prose — its ACS section routes, it does not explain.
