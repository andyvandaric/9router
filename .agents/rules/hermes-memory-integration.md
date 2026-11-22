---
name: hermes-memory-integration
trigger: model_decision
description: "Authoritative governance for the ACS–Hermes memory bridge: acs-memory MCP wiring, hippocampus recall hook, and the slim always-on MEMORY.md rule."
---

# Hermes Memory Integration

Authoritative governance for the bridge between Hermes (any profile, any
agentic CLI) and the ACS Sovereign Second Brain (`acs-memory`). Shipped in
the acs-hermes-memory-synergy blueprint. All agents writing to, reading
from, or wiring this bridge MUST comply. Violations are audit findings.

---

## Invariant 1: MCP Entry Mandatory

- Every Hermes profile (fresh install or migrated) carries `acs-memory` in
  `mcp_servers`, primary HTTP `htt{{PROJECT_ROOT}}/localhost:20130/mcp/memory`.
- The stdio fallback (`command: acs`, `args: [mcp, serve]`) is documented
  for offline/air-gapped runs; it is the same server, not a second one.
- A profile missing the entry is a doctor finding. The setup automation
  merges it idempotently (text-level insertion; buyer configs are never
  re-marshaled).

## Invariant 2: Recall-Before-Acting

- Agents MUST attempt memory recall — the hippocampus context file or
  `search_memory` — before acting on decisions, conventions, or prior
  work. Ad-hoc prefetch re-implementation is banned (extends
  second-brain-governance Invariant 3).

## Invariant 3: Hippocampus Hook Is Read-Only and Non-Blocking

- The hook (`assets/hermes/hooks/hippocampus/`) fires on `agent:start`,
  queries FTS5 READ-ONLY, writes a capped (≤2KB) markdown recall file
  next to the memory DB, and exits. Every failure path logs at debug and
  returns; no exception may escape `handle()`.
- Hard deadline (200ms worst case) and a 50ms busy timeout guard the
  prompt pipeline. Any future injection mechanism MUST preserve these.
- stdlib only in buyer assets — zero pip dependencies.

## Invariant 4: Hermes MEMORY.md Stays Slim and Always-On

- Hermes `MEMORY.md` holds identity + hard rules only (target ≤1.000
  char). Knowledge lives in acs-memory.
- Full migration of MEMORY.md into acs-memory is PROHIBITED: MEMORY.md
  is injected verbatim every turn; acs-memory recall is relevance-ranked.
  A hard rule that is not recalled at the right moment is a violation
  waiting to happen.

## Invariant 5: Single DB Resolver + Env Var Correction

- The hook resolves the DB exactly as `cliconfig.MemoryDBPath()`:
  `ACS_MEMORY_DB_PATH` env override, else `~/.acs/memory/acs-memory.db`.
- **Correction to second-brain-governance.md Invariant 1 (same edit)**: the
  env var is `ACS_MEMORY_DB_PATH` (code truth, `cliconfig/paths_facade.go`),
  not `ACS_MEMORY_DB`. No second resolver may be authored anywhere.

## Invariant 6: Buyer Assets Are Public

- Everything under `src/internal/automation/assets/` ships inside the
  binary to buyer machines. Anti-leak scan before every asset commit: no
  credentials, private paths, internal architecture, or internal skill
  content. Asset manifest SHA256 entries ship in the same commit as the
  file (a template edit without its manifest refresh fails
  `TestAssetManifest`).

## Appendix: Upstream Proposal (documentation-only)

True prompt injection requires Hermes upstream to consume
`hooks.emit_collect("agent:start", …)` results into the prompt
(`gateway/run_turn.py` currently discards them). The recall-file bridge is
the shipping approximation until that lands. No Hermes runtime file is
modified by ACS.
<!-- ACS workflow v1.45.0+af9c267 -->
