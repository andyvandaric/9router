---
name: audit-report-standard
trigger: model_decision
description: "Authoritative RFC 2119 audit report standard: mandatory timestamped filename YYYY-MM-DD-<slug>-hhmm.md, AUDIT Document ID header schema, 6-section report body, auditor-only write authority, and historical audit immutability."
---

# Audit Report Standard & Output Contract

Authoritative governance rule for every audit artifact produced under `.claude/audit/`. RFC 2119 keywords (**MUST**, **MUST NOT**, **SHOULD**, **MAY**) apply as defined in RFC 2119.

---

## 1. Scope
This rule governs ALL audit reports authored in this repository: baseline architectural audits, AST ground-truth assessments, gap audits, KPI verifications, and stack evaluations. It binds the Auditor persona (`.claude/agents/auditor.md`, mirrored at `agentic-stack/claude/agents/bundled/auditor.md`), the Lead Orchestrator consuming reports, and any persona transcribing audit findings.

## 2. Mandatory Filename Convention
Every audit report **MUST** be created at:

```
.claude/audit/YYYY-MM-DD-<slug>-hhmm.md
```

- `YYYY-MM-DD` — ISO 8601 calendar date of the audit.
- `<slug>` — lowercase kebab-case descriptive name (e.g. `mas-sdlc-and-ssot-ruleset-gap-audit`).
- `hhmm` — mandatory 24-hour timestamp (`HHMM`, e.g. `1830`) of audit creation, local session time. It **MUST** appear before the `.md` extension to eliminate same-day filename collisions and record temporal audit sequence.
- Reports whose filename omits the `hhmm` component are **NON-CONFORMANT** and **MUST NOT** be cited as authoritative evidence.
- The slug portion of the filename **MUST** map 1:1 to the `<UPPERCASE-SLUG>` component of the Document ID (Section 3).

## 3. Mandatory Header Metadata Schema
Every audit report **MUST** begin with exactly this metadata block (no field may be omitted):

```markdown
# <Audit Title>
**Document ID:** `AUDIT-YYYY-MM-DD-<UPPERCASE-SLUG>-HHMM`
**Date:** YYYY-MM-DD
**Author:** Sovereign System & Architecture Auditor (`oh-my-claudecode:auditor` via Lead Orchestrator)
**Status:** DRAFT / COMPLETE / ACTIONABLE / SUPERSEDED
**Scope:** <Comma-separated directories, packages, or systems audited>
**Classification:** Internal Architectural Governance

---
```

- **Document ID:** `AUDIT-YYYY-MM-DD-<UPPERCASE-SLUG>-HHMM` — the uppercase transformation of the filename minus extension, prefixed with `AUDIT-`. It **MUST** be unique and derivable from the filename in both directions.
- **Status:** exactly one of `DRAFT`, `COMPLETE`, `ACTIONABLE`, `SUPERSEDED` (lifecycle in Section 7).
- **Author:** audits executed by the dedicated persona **MUST** use the string above; historical audits transcribed by other read-only personas remain valid under their recorded author line.

## 4. Required 6-Section Report Body
Every audit report **MUST** contain, in order, all six sections with these exact headings:

1. `## 1. Executive Summary` — high-level context, core conclusions, and explicit confidence level.
2. `## 2. Findings & Current State (Live Disk Ground Truth)` — concrete evidence from live files, AST probes, and manifests.
3. `## 3. Gaps & Blind Spots` — tabular analysis of architectural deficits, missing safeguards, or semantic drift.
4. `## 4. Architectural Invariants & Best Practices` — core principles required to maintain system stability.
5. `## 5. Actionable Recommendations` — prioritized remediation tasks feeding directly into PRD phases under `.claude/plans/`.
6. `## 6. Verification Evidence` — live command outputs, directory listings, and test logs.

Inventing, renaming, merging, or omitting sections is **STRICTLY FORBIDDEN**.

## 5. Evidence & Citation Requirements
- Every gap, defect, or architectural observation **MUST** cite exact `file:line` ground-truth references or verbatim live command outputs.
- Live disk/AST probes **MUST** precede any claim; historical audits (`.claude/audit/*.md`) and research notes (`.claude/research/`) are records, **MUST NOT** be treated as source of truth without re-verification.
- Findings **MUST** carry an explicit confidence assessment (percentage or qualified level) in the Executive Summary.

## 6. Authoring Authority & Permission Boundary
- The Auditor persona is granted `Write` **EXCLUSIVELY** for emitting new `.md` reports under `.claude/audit/`. Any other `Write` target is **FORBIDDEN**.
- `Edit` on any file — including existing audit reports — is **FORBIDDEN** for the Auditor (masked via `disallowedTools: [Agent, Task, EnterPlanMode, Edit]`).
- Modifying application source code or governance files (`src/`, `tools/`, `configs/`, `scripts/`, `agentic-stack/`, `.agents/rules/`, `.claude/agents/`, `.claude/plans/`, `CLAUDE.md`) during an audit is **STRICTLY FORBIDDEN**.
- Spawning sub-agents (`Agent`, `Task`) or entering built-in plan mode during an audit is **FORBIDDEN**; the Auditor is a leaf worker.

## 7. Status Lifecycle
| Status | Meaning |
|---|---|
| `DRAFT` | Report written but not yet validated against this standard. |
| `COMPLETE` | Audit finished; evidence gathered; no open verification blockers. |
| `ACTIONABLE` | COMPLETE plus prioritized recommendations ready for PRD intake. |
| `SUPERSEDED` | Replaced by a newer audit covering the same scope; retained as immutable history. |

- Status transitions **MUST NOT** be performed by editing an existing report. A newer report **MUST** be authored and the old one referenced as superseded.

## 8. Historical Immutability
- Existing files in `.claude/audit/` **MUST NOT** be modified or deleted. They are immutable historical records.
- Legacy filenames lacking the `hhmm` timestamp **MAY** remain on disk for history, but all new audits **MUST** conform to Section 2.

## 9. PRD Binding (Output Contract)
- Section 5 recommendations **MUST** be traceable to target files and map onto PRD phase units under `.claude/plans/<suite-name>/`.
- When a PRD blueprint consumes an audit, it **MUST** cite the audit Document ID (`AUDIT-YYYY-MM-DD-<UPPERCASE-SLUG>-HHMM`) as its ground-truth baseline source.

## 10. Conformance Checklist (pre-handoff)
- [ ] Filename matches `YYYY-MM-DD-<slug>-hhmm.md` under `.claude/audit/`.
- [ ] Header block complete; Document ID derivable from filename; Status from Section 7 enum.
- [ ] All 6 mandated sections present, in order.
- [ ] Every finding cites `file:line` or verbatim command output.
- [ ] Confidence level stated in Executive Summary.
- [ ] Report was `Write`-created (never `Edit`-modified) and re-read from disk after writing.
<!-- ACS workflow v1.45.0+999220d -->
