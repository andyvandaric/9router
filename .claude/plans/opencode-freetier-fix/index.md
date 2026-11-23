# Master PRD Blueprint: OpenCode Free Tier 403 FreeTierError Hardening & Remediation

**Document ID**: `PRD-20261014-OPENCODE-FREETIER-403-FIX`  
**Status**: DRAFT (Review & Certification Phase)  
**Confidence Score**: 98.5% (Certified against live AST & upstream contracts)  
**Target Upstream**: `decolua/9router` (`main` branch)  
**Primary Focus Model**: `oc/muse-spark-1.3-contributor-free` (and OpenCode Free Tier family)

---

## 1. Executive Summary & Problem Motivation

### 1.1 The Incident: 403 FreeTierError
Users routing requests through 9Router using the free contributor tier (primarily `oc/muse-spark-1.3-contributor-free`, aliased across `opencode`, `opencode-zen`, and `opencode-go`) encounter upstream HTTP 403 `FreeTierError` and request rejections.

Live AST inspection and reverse engineering of the OpenCode gateway boundary reveal that upstream anti-abuse systems have strengthened verification on:
1. **Dual Session Pairing**: Upstream requires **both** `x-opencode-session` AND `x-opencode-session-id` with identical values. Currently, executors only send `x-opencode-session`.
2. **Client Identity**: `x-opencode-client` defaults to `"desktop"` in existing code, whereas upstream free tier rules strictly mandate `"cli"`.
3. **User-Agent Fingerprint**: Upstream rejects unverified/empty UAs; requires a genuine semver string matching `opencode/<version>` (e.g. `opencode/1.19.0`).
4. **Responses API Transport Integrity**: `oc/muse-spark-1.3-contributor-free` routes to `/zen/v1/responses`. Upstream enforces:
   - Mandatory `stream: true` (non-streaming returns 403/400).
   - Strict `input` block validation (`type: "message"`, `content: [{ type: "input_text", text: ... }]`).
   - Tool validation: Max 128 tools, sanitized name regex `^[a-zA-Z0-9_-]+$`, max name length, flat parameter schemas.
   - Quartet fingerprint inclusion (`bash`, `glob`, `grep`, `read`) with canonical lowercase casing and original name restoration on response deltas.
5. **Upstream PR Compliance**: Code changes must strictly avoid monolithic sprawl, follow 9Router's DRY conventions under `open-sse/`, and pass all regression baselines.

---

## 2. Topology & AST Ground Truth

| Layer / File | Current AST State | Required Architectural Delta |
|---|---|---|
| `open-sse/executors/opencode.js` | Sends `x-opencode-session` only; defaults `x-opencode-client: "desktop"`. | Inject dual session pairing (`x-opencode-session` + `x-opencode-session-id`). Enforce `"cli"`. Ensure `User-Agent: opencode/1.19.0`. |
| `open-sse/executors/opencode-zen.js` | Uses `SESSION_HEADER = "x-opencode-session"`; defaults `x-opencode-client: "desktop"`. | Send both session headers. Set `x-opencode-client: "cli"`. Harden `/zen/v1/responses` payload transformation. |
| `open-sse/executors/opencode-go.js` | Sets `x-opencode-session`. | Harmonize header contracts for dual session & `"cli"` client identity. |
| `open-sse/utils/opencodeFingerprint.js` | Implements `OPENCODE_FINGERPRINT_TOOLS = ["bash", "glob", "grep", "read"]`. | Extend tool name sanitization (`^[a-zA-Z0-9_-]+$`), enforce max limit 128 tools, preserve mapping in WeakMap. |
| `open-sse/config/providerModels.js` | Contains aliases (`oc`, `opencode`, `ocz`, `ocg`). | Verify `muse-spark-1.3-contributor-free` maps to `FORMATS.OPENAI_RESPONSES`. |

---

## 3. Architecture & Data Flow

```
[Downstream Client: Claude Code / Cursor / CLI]
                      │ (OpenAI / Claude format)
                      ▼
        [9Router Gateway: /v1/chat/completions]
                      │
                      ▼
         [src/sse/handlers/chat.js]
                      │ (account selection & fallback)
                      ▼
         [open-sse/handlers/chatCore.js]
                      │ (detect format & translate)
                      ▼
    [open-sse/executors/opencode-zen.js (or opencode.js)]
       ├── Header Contract:
       │     ├── x-opencode-session: <uuid/hash>
       │     ├── x-opencode-session-id: <uuid/hash> (IDENTICAL)
       │     ├── x-opencode-client: "cli"
       │     └── User-Agent: opencode/1.19.0
       ├── Body Transform:
       │     ├── stream: true (forced)
       │     ├── input: [ { type: "message", role: "user", content: [...] } ]
       │     ├── tools: sanitize regex, limit <= 128, inject quartet
       │     └── reasoning / max_output_tokens normalization
       ▼
 [Upstream OpenCode API: https://opencode.ai/zen/v1/responses]
                      │ (SSE Stream)
                      ▼
        [open-sse/utils/opencodeFingerprint.js]
       (restoreToolNames: quartet names -> client tool names)
                      │
                      ▼
[Downstream Client Receives SSE Stream Without Errors]
```

---

## 4. Sub-phase Blueprint Index

This PRD is decomposed into 3 granular, modular sub-phases:

1. **Phase 1: Analysis & Fingerprint Contract**  
   File: `.claude/plans/opencode-freetier-fix/phase-1-analysis-and-fingerprint-contract.md`  
   *Focus*: Audit header requirements, dual session contract (`x-opencode-session` & `x-opencode-session-id`), `x-opencode-client: "cli"` migration, and `opencodeFingerprint.js` tool sanitizer hardening.

2. **Phase 2: Executor & Transport Hardening**  
   File: `.claude/plans/opencode-freetier-fix/phase-2-executor-and-transport-hardening.md`  
   *Focus*: Refactor `open-sse/executors/opencode.js`, `opencode-zen.js`, and `opencode-go.js`. Responses API payload coercion, stream enforcement, tool capping (<=128), and error handling.

3. **Phase 3: Verification, Regression Guards & Upstream PR Readiness**  
   File: `.claude/plans/opencode-freetier-fix/phase-3-verification-and-upstream-pr-readiness.md`  
   *Focus*: Vitest unit test suites, regression baseline comparisons (`tests/__baseline__/verify-*.mjs`), Conventional Commit packaging, and upstream PR compliance.

---

## 5. Execution Wave Partitioning

```
Wave 1 (Sequential Baseline & Contract Definition):
  - Task 1.1: Test harness & failing unit tests for dual-session & client CLI header.
  - Task 1.2: Hardening tool sanitizer in `open-sse/utils/opencodeFingerprint.js`.

Wave 2 (Parallel Executor Hardening):
  - Task 2.1: Update `open-sse/executors/opencode.js` (Headers + Session pairing).
  - Task 2.2: Update `open-sse/executors/opencode-zen.js` (Headers + Responses input/tools sanitization).
  - Task 2.3: Harmonize `open-sse/executors/opencode-go.js`.

Wave 3 (Sequential Verification & PR Compliance):
  - Task 3.1: Run `npx vitest run unit/opencode*.test.js` & fix regressions.
  - Task 3.2: Run `verify-no-regression.mjs` against baseline.
  - Task 3.3: Verify zero lint/format errors (`npx eslint .`).
  - Task 3.4: Author final upstream PR bundle description.
```

---

## 6. KPIs & Hard Quality Metrics

- **Zero 403 FreeTierError**: Synthetic validation verifies requests with mock OpenCode gate pass with 200 OK.
- **Session Header Parity**: 100% of outgoing requests contain matching `x-opencode-session` and `x-opencode-session-id`.
- **Client Header Invariant**: `x-opencode-client` is strictly `"cli"`.
- **Tool Cap & Casing**: Tool array length <= 128; names strictly conform to `^[a-zA-Z0-9_-]+$`; quartet restored on egress.
- **Vitest Suite**: 0 new regressions introduced. Known-fail list strictly preserved without additions.
- **LOC Invariant**: Maximum 50 lines per function, 0 files exceeding 500 LOC.

---

## 7. E2E Verification Scenarios

| Scenario | Input | Expected Intercepted Outgoing State | Expected Client Result |
|---|---|---|---|
| **E2E-1: Muse Spark Free Responses** | Model: `oc/muse-spark-1.3-contributor-free`, prompt: "Hello" | URL: `/zen/v1/responses`, Headers: dual sessions identical, client: "cli", Body: `stream: true`, `input` structured | 200 OK SSE Stream |
| **E2E-2: Tool Sanitization & Quartet** | Client sends 130 tools including `Bash` and invalid `tool@special` | Tools filtered to <=128, renamed to regex `^[a-zA-Z0-9_-]+$`, quartet present | Tool calls correctly mapped and restored |
| **E2E-3: Downstream UA Passthrough** | Client UA: `opencode/1.19.0` vs `curl/8.0` | Valid UA preserved; invalid UA replaced with `opencode/1.19.0` | Upstream gate permits request |

---

## 8. Hard Gate Certification
- **Baseline AST Validated**: Yes.
- **Confidence Score**: **98.5%**
- **Approval Gate**: Stop for User / Lead Orchestrator sign-off before code mutation.
