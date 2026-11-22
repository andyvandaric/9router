# Phase 01: AGENTS.md Core Rules

**Parent Plan:** [`index.md`](./index.md)  
**Target Modul / File:** `AGENTS.md` [AMEND]  
**Parallel Wave:** Wave 1 (Entry Point)  
**Author:** Andy Vandaric & Lead Orchestrator  
**Status:** ✅ Done  
**Created:** 2026-11-22 06:57 (UTC+7)  
**Completed Date:** 2026-11-22 (UTC+7)  
**Duration:** one wave

---

## 🎯 1. Objective & Scope

Turn the 679 B untracked `AGENTS.md` — today only the Next.js managed block — into the repo's compact ACS entry point plus a progressive-disclosure index, so no agent widens a scan to find a rule.

- **In-Scope**: add §1-§8 below the preserved Next.js block; index all 21 `.agents/rules/*` files by name + one-line purpose.
- **Out-of-Scope**: `CLAUDE.md`, ignore files, rule files, hooks, source files, and any rule body or table copied into `AGENTS.md`.

---

## 🏛️ 2. Architectural Design & Implementation Detail

| § | Content | Lines |
|---|---|---|
| 0 | Next.js managed block (existing, verbatim) | 9 |
| 1 | Delegation invariant (orchestrator delegates, never executes) | 4 |
| 2 | 4-anchor dispatch form + refusal string | 9 |
| 3 | PRD tiers (Tier 1 / 3 / 2) | 8 |
| 4 | Kanban lifecycle (`project=9router`) | 7 |
| 5 | Git & commit policy | 7 |
| 6 | Headless subprocess mandate | 3 |
| 7 | Proven commands (pointer to `CLAUDE.md`) | 6 |
| 8 | Rules index, 21 rows, grouped | 27 |

Ground-Truth Baseline Evidence (`.claude/tmp/prd-brief.md`, live-probed 2026-11-22): `AGENTS.md` = 679 B / 9 lines / untracked with only the Next.js block, and `generate-agent-files.js` upserts rather than clobbers so extra content survives `next dev`; `CLAUDE.md` = 8,114 chars with zero ACS wiring.

Content sources (cited, never copied) — §2 ← `workflow-ssot.md` §3.1 (4 anchors; `ANCHOR-REFUSAL: missing anchor <id> (<label>)`); §3 ← `prd-blueprint-standard.md` §1 (Tier 1 ≤2 files/1 domain/<100 LOC/`direct_execution: true`, Tier 3 `task_kind: "operational"`, Tier 2 ≥3 files; structured fields decide, verbs never do); §4 ← `kanban-governance.md` (card before code, `in_progress`, `done`, `acs kanban sync`); §5 ← `git-semantic-commit-standard.md` (Conventional Commits, one atomic commit per phase with `(phase-XX)`, no push without instruction); §6 ← zero-flicker (`CREATE_NO_WINDOW` / `windowsHide`); §7 ← commands already in `CLAUDE.md` (port 20128, `npx eslint .`, `npx vitest run` from `tests/`, `node tests/__baseline__/verify-fail-set.mjs`).

**§8 index** (21 rows, grouped): *Workflow* — `workflow-ssot`, `prd-blueprint-standard`, `kanban-governance`, `orchestrator-subagent-watchdog`, `multi-session-coordination-reflex`. *Git* — `git-semantic-commit-standard`, `git-multi-tier-lifecycle-and-worktree-concurrency`. *Engineering* — `backend-engineering-discipline`, `ast-refactoring-protocol`, `investigation-protocol`, `ssot-config-governance`, `anti-leak-compliance`. *Memory/MCP* — `hermes-memory-integration`, `second-brain-governance`, `mcp-governance`. *Copy* — `copywriting-en`, `copywriting-id`, `copywriting-headline-en`, `copywriting-headline-id`. *Frontend/Audit* — `ui-visual-engineering`, `audit-report-standard`. Each row carries a purpose clause (e.g. `workflow-ssot — hook-gate-contract v2: tiers, 4-anchor, verdict format`).

---

## 🎨 3. Visual & Wireframe Rule

### [KATEGORI A: Khusus Fitur CLI / Backend / Daemon]

```text
+--------------------------------------------------------------------------+
|  9ROUTER · AGENTS.md                 ACS ENTRY POINT · 21 RULES INDEXED   |
+--------------------------------------------------------------------------+
$ wc -l AGENTS.md        $ grep -c "^## " AGENTS.md       $ grep -c "nextjs-agent-rules" AGENTS.md
      88                        9                                  2
```

---

## 📋 4. Technical Contracts

```text
A — managed block untouchable:  git diff -U0 -- AGENTS.md | grep -c nextjs-agent-rules == 0
B — index completeness (no output = pass):
      for r in .agents/rules/*.md; do n=$(basename "$r" .md);
        grep -qF "$n" AGENTS.md || echo "MISSING $n"; done
    each name exactly once:  grep -oF "<name>" AGENTS.md | wc -l == 1
C — no rule-body duplication: zero always_on headings appear, e.g.
    "The 4 Mandatory Context Anchors", "Three-Tier Environment Promotion Pipeline"
```

---

## 📦 5. Micro-Chunk Dispatch Units (P9 ceilings)

- **Chunk 1 — §1-§7**: `AGENTS.md` [AMEND]. Domain `repo-governance`. 1 file, no test file (assertions are shell, run in DoD).
- **Chunk 2 — §8 index**: `AGENTS.md` [AMEND]. Domain `repo-governance`. 1 file, 21 rows, no prose expansion.

---

## ✅ 6. Definition of Done (DoD) Checklist

- [x] `wc -l AGENTS.md` ≤ 90 (target 88).
- [x] Contract A: `git diff` shows 0 lines touching `nextjs-agent-rules`.
- [x] Contract B: 21/21 rule names present, each exactly once.
- [x] Contract C: zero rule-body prose copied from `.agents/rules/`.
- [x] 7 concepts present via `grep -F`: delegation, 4-anchor, tiers, kanban, git, headless, rules index.
- [x] `git status --porcelain` lists only `AGENTS.md` + this blueprint.
- [x] `git commit -m "docs(agents): establish compact ACS entry point with 21-rule index (phase-01)"`.
- [x] `index.md` phase-01 set to `✅ Done` with date and hash.
