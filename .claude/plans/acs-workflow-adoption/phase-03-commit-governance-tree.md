# Phase 03: Commit Governance Tree

**Parent Plan:** [`index.md`](./index.md)  
**Target Modul / File:** `.git/info/exclude` [AMEND], `.gitignore` [AMEND]  
**Parallel Wave:** Wave 3 (Reconciliation)  
**Author:** Andy Vandaric & Lead Orchestrator  
**Status:** ✅ Done  
**Created:** 2026-11-22 06:57 (UTC+7)  
**Completed Date:** 2026-11-22 (UTC+7)  
**Duration:** one wave

---

## 🎯 1. Objective & Scope

Make the governance tree committable and prove it: un-exclude `.agents/`, reconcile `.gitignore` with what is already tracked, prove rule sync is idempotent with the **full canon** source, then land one Conventional Commit.

- **In-Scope**: remove `.agents/` from `.git/info/exclude:22`; rewrite `.gitignore:82`; stage `.agents/rules/**`, this blueprint, and the amended docs; one commit.
- **Out-of-Scope**: source files, `package.json`, `CHANGELOG.md`, hook config, agent defs, or a bare `acs rules sync` (§4 — it would downgrade the canon).

---

## 🏛️ 2. Architectural Design & Implementation Detail

`.gitignore:82` is `.claude/`, yet 24 `.claude/plans/**` files are tracked. Replace it with an allow-list so new blueprints commit without `git add -f`:

```diff
-.claude/
+.claude/*
+!.claude/plans/
```

`.claude/agents/` (15 local defs) stays ignored — deliberate, §5.4. `.git/info/exclude:22` is `.agents/`, yet 16 `.agents/**` files are tracked; delete line 22, keep the comment header and the `.omc/` / `.acs/` entries.

Ground-Truth Baseline Evidence (brief + live probe 2026-11-22 07:30): `git check-ignore` exits 0 today for both `.agents/rules/workflow-ssot.md` and `.claude/plans/acs-workflow-adoption/index.md`; 7 rules are untracked (`anti-leak-compliance`, `audit-report-standard`, `git-semantic-commit-standard`, `hermes-memory-integration`, `multi-session-coordination-reflex`, `orchestrator-subagent-watchdog`, `workflow-ssot`) and 13 carry uncommitted sync edits; disk holds **21** rules while the canon source `~/.acs/agentic-stack/antigravity/rules` holds **20** — `anti-leak-compliance.md` is local-only (mtime 2026-11-22 06:22) and sync never touches it.

---

## 🎨 3. Visual & Wireframe (KATEGORI A — CLI/Backend)

```text
+---------------------------------------------------------------------+
|  9ROUTER · GOVERNANCE TREE          21 RULES · 1 COMMIT · 0 DRIFT    |
+---------------------------------------------------------------------+
$ acs rules sync --source ~/.acs/agentic-stack/antigravity/rules
synced 20 rule(s) (0 written, 20 already in sync)
```

---

## 📋 4. Technical Contracts & Data Schemas

```text
A — un-ignored:  git check-ignore -q .agents/rules/workflow-ssot.md          -> exit 1
                 git check-ignore -q .claude/plans/acs-workflow-adoption/index.md -> exit 1
                 git check-ignore -q .claude/agents/executor.md              -> exit 0 (still ignored)
B — canon idempotent (--source ALWAYS), run twice -> "0 written, 20 already in sync" both times;
    git status --porcelain .agents/rules | wc -l == 0
C — NEVER run bare `acs rules sync`: its embedded set is 21 slim mirrors (model_decision
    triggers, "INTERNAL RUNTIME MIRROR" headers) and would rewrite 15 full-canon files.
D — kanban: acs kanban sync --project 9router -> Created=0. Updated=1 is PRE-EXISTING
    (card task-1792765642569627800 re-healed every run); record, do not treat as new drift.
E — commit gate: acs kanban gate-commit-msg <msg-file> exits 0 for the final message.
```

---

## 🛑 5. Security & OPSEC Gate (MANDATORY before `git add`)

Committing `.agents/rules/**` publishes 21 files. Clear each:
1. Secret scan — `git diff --cached | grep -inE "(api[_-]?key|secret|token|password|bearer)\s*[:=]"`; redact rather than commit.
2. Absolute-path scan — `grep -rnE "[A-Za-z]:\\\\Users\\\\|/home/[a-z]" .agents/`; replace with `<workspace-root>`.
3. Staged set must be exactly `.agents/`, `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `.claude/plans/acs-workflow-adoption/**`.
4. `.claude/agents/` stays ignored: the 13 ACS persona defs exist globally only; local copies fork their SSOT.

---

## 📦 6. Micro-Chunk Dispatch Units (P9 ceilings)

**Chunk 1** — ignore reconciliation: `.git/info/exclude` [AMEND], `.gitignore` [AMEND]. Domain `repo-governance`. 2 files, no test file. **Chunk 2** — assert and commit: no edits; runs Contracts A-E.

## ✅ 7. Definition of Done (DoD) Checklist

- [x] Contract A: `.agents/` and `.claude/plans/` un-ignored; `.claude/agents/` still ignored.
- [x] Contract B: two consecutive `--source` syncs both `0 written`; `git status --porcelain .agents/rules` empty.
- [x] Contract C: no bare `acs rules sync` in this phase's history.
- [x] Contract D: `Created=0`; `Updated=1` documented as pre-existing.
- [x] §5 gate cleared; staged list matches §5.3.
- [x] `git commit -m "chore(governance): track .agents rules canon and ACS blueprint tree (phase-03)"`; `acs kanban gate-commit-msg` exits 0.
- [x] `git status --porcelain` empty; `index.md` phase-03 set to `✅ Done`. 
