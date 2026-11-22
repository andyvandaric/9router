# Phase 02: CLAUDE.md Pointer

**Parent Plan:** [`index.md`](./index.md)  
**Target Modul / File:** `CLAUDE.md` [AMEND]  
**Parallel Wave:** Wave 2 (Pointer Layer)  
**Author:** Andy Vandaric & Lead Orchestrator  
**Status:** ✅ Done  
**Created:** 2026-11-22 06:57 (UTC+7)  
**Completed Date:** 2026-11-22 (UTC+7)  
**Duration:** one wave

---

## 🎯 1. Objective & Scope

Give `CLAUDE.md` an ACS section that **routes** instead of explains: it points at `AGENTS.md` for the contract and `.agents/rules/` for the canon, restating no rule body. Every existing architecture line survives byte-identical.

- **In-Scope**: append one `## ACS Workflow Contract` section (≤ 30 lines) at the end of the file.
- **Out-of-Scope**: `AGENTS.md` (phase-01), `.agents/rules/**`, ignore files (phase-03), architecture prose, tables, thresholds, rule bodies.

---

## 🏛️ 2. Architectural Design & Implementation Detail

Current file: 92 lines / 8,114 chars / 4 level-2 headings (`What this is`, `Commands`, `Architecture`, `Conventions & gotchas`). The ACS section goes at the end so existing anchors stay put. Required shape (≤ 30 lines, all pointers):

```markdown
## ACS Workflow Contract

Governance lives in `AGENTS.md` (entry point) and `.agents/rules/` (canon, on-demand).

- **Entry point**: `AGENTS.md` §2 4-anchor dispatch, §3 PRD tiers, §4 kanban, §5 git.
- **Rules index**: `AGENTS.md` §8 lists all 21 rules by name + purpose.
- **Dispatch**: every subagent call carries Workspace / Ground-Truth / File Boundaries /
  Template Contract, else `prd-workflow-gate` exits 2 with `ANCHOR-REFUSAL`.
- **Tier check**: ≤2 code files + 1 domain + <100 LOC -> `direct_execution: true`;
  ≥3 code files -> blueprint in `.claude/plans/<suite>/` first.
- **Kanban**: card in `project=9router` before code; `acs kanban sync` at close.
- **Commits**: Conventional Commits, one atomic commit per phase, `(phase-XX)` suffix.
- **Rules are lazy**: read one rule file only when its trigger applies — never all 21.
- **Never**: copy rule bodies here, add `trigger: always_on`, or vendor the 13 global
  ACS persona definitions into `.claude/agents/`.
```

Ground-Truth Baseline Evidence (live-probed 2026-11-22): `CLAUDE.md` = 8,114 chars ≈ 2.0k tokens with zero ACS wiring; `.agents/rules/` = 21 files / 325,276 chars, 7 `always_on` ≈ 35.5k tokens — the pointer must steer agents to read one rule, not all. Budget: `+≤30` lines (≈ +0.4k tokens); with phase-01 the added total stays ≤ 120 lines / ≤ 2.5k tokens.

---

## 🎨 3. Visual & Wireframe Rule (KATEGORI A — CLI/Backend)

```text
+--------------------------------------------------------------------------+
|  9ROUTER · CLAUDE.md                    ARCHITECTURE + ACS POINTER ONLY   |
+--------------------------------------------------------------------------+
$ git diff --numstat CLAUDE.md          $ grep -c "^## " CLAUDE.md
+26     0   CLAUDE.md                              5
```

---

## 📋 4. Technical Contracts

```text
A — additive only:    git diff --numstat CLAUDE.md -> "+N 0"  (M == 0), N <= 30
B — no body copies:   grep -cE "The 4 Mandatory Context Anchors|Three-Tier Environment|R0-R11" CLAUDE.md == 0
C — originals intact: grep -c "^## " CLAUDE.md == 5  (4 original + 1 new)
D — pointers resolve: grep -qF "AGENTS.md" CLAUDE.md && grep -qF ".agents/rules/" CLAUDE.md
```

---

## 📦 5-6. Micro-Chunk Units & Definition of Done

**Chunk 1** — `CLAUDE.md` [AMEND], domain `repo-governance`, 1 file, 1 appended section, no existing line edited.

- [x] `git diff --numstat CLAUDE.md` = `+10 0`, N ≤ 30; `wc -l` = 102 and `wc -c` = 9,072 (both under ceiling).
- [x] Contract B: zero rule-body prose; Contract C: all 5 `## ` headings present; Contract D: both pointers resolve (`.agents/rules` ×1, `AGENTS.md` ×3, `§8` ×1).
- [x] This phase's edit touched `CLAUDE.md` only; `AGENTS.md` (new file, `+85 −0`) also landed in the same governance commit, not in any phase-01 commit.
- [x] Landed inside the squashed governance commit (parent `9cc0c604`) — no standalone `docs(claude):` commit exists.
- [x] `index.md` phase-02 set to `✅ Done`; commit: the governance commit on this branch, parent `9cc0c604`.
