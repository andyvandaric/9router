# Phase 2: Executor & Transport Hardening

**Sub-Phase ID**: `PHASE-2-EXECUTOR-TRANSPORT-HARDENING`  
**Parent Blueprint**: `.claude/plans/opencode-freetier-fix/index.md`  
**Status**: COMPLETED  
**Domain**: OpenCode Executors (`open-sse/executors/opencode.js`, `opencode-zen.js`, `opencode-go.js`)

---

## 1. Problem Statement & Objectives

Executors currently dispatch requests with:
- Single session header (`x-opencode-session`), missing `x-opencode-session-id`.
- Legacy `x-opencode-client: "desktop"`, directly tripping the upstream 403 anti-abuse filter for free tier accounts.
- `opencode-zen.js` manages Responses API conversion for `muse-spark-1.3-contributor-free`, but needs strict assurance on:
  1. Mandatory `stream: true` (even when caller requested non-streaming, converted via SSE stream accumulator).
  2. Structure of `input` array: User messages must be structured with `{ type: "message", role: "user", content: [{ type: "input_text", text: ... }] }`.
  3. Strict capping of tools to <= 128 items and tool names sanitization.
  4. Reasoning block / effort normalization without leaking invalid keys.

**Phase 2 Goal**: Update `opencode.js`, `opencode-zen.js`, and `opencode-go.js` to strictly fulfill the verified fingerprint and transport requirements.

---

## 2. Target File Modifications

- `open-sse/executors/opencode.js`
- `open-sse/executors/opencode-zen.js`
- `open-sse/executors/opencode-go.js`

---

## 3. Detailed Technical Specifications

### 3.1 Header Hardening (`buildHeaders`)
Across all three executors (`opencode`, `opencode-zen`, `opencode-go`):
1. **User-Agent**:
   - Check downstream UA: `hasValidOpencodeVersion(downstreamUa) ? downstreamUa : OPENCODE_UA` (where `OPENCODE_UA = "opencode/1.19.0"`).
2. **Client Header**:
   - `headers["x-opencode-client"] = "cli";` (override any default `"desktop"` unless explicitly specified by an actual CLI client).
3. **Dual Session Pairing**:
   - Ensure both headers are set with the identical session value:
     ```javascript
     headers["x-opencode-session"] = session;
     headers["x-opencode-session-id"] = session;
     ```

### 3.2 Responses API Coercion (`opencode-zen.js` & `opencode.js`)
When model is `isResponsesModel(model)` (e.g., `oc/muse-spark-1.3-contributor-free`):
1. Enforce URL: `https://opencode.ai/zen/v1/responses`.
2. Enforce `out.stream = true` and `out.store = false`.
3. Normalize `input`:
   - If `out.input` is missing or empty, construct default user message.
   - Strip prior-turn `reasoning` and encrypted reasoning tokens to avoid Cross-Account Decryption 400 errors.
   - Enforce tool call and output pairing (`function_call` paired with synthetic `function_call_output` if missing).
4. Tool normalization:
   - Cap tools at 128 items maximum.
   - Ensure names match `^[a-zA-Z0-9_-]+$`.
   - Ensure `parameters: { type: "object", properties: {} }` is never omitted.

---

## 4. TDD Red-Green-Refactor Plan

1. **RED**:
   - Add/update tests in `tests/unit/opencode-executor.test.js` and `tests/unit/opencode-zen.test.js`:
     - Assert `buildHeaders` outputs both `x-opencode-session` and `x-opencode-session-id`.
     - Assert `buildHeaders` sets `"x-opencode-client": "cli"`.
     - Assert `transformRequest` for `muse-spark-1.3-contributor-free` outputs `stream: true` and capped tools <= 128.
2. **GREEN**:
   - Update `open-sse/executors/opencode.js`, `opencode-zen.js`, and `opencode-go.js`.
   - Maintain max 50 lines per function rule; extract small pure helpers if needed.
3. **REFACTOR**:
   - Eliminate duplicated header construction logic where possible by sharing helpers from `open-sse/utils/opencodeFingerprint.js`.
   - Verify all existing unit tests in `tests/unit/` remain green.

---

## 5. Verification Checklist & Gate Criteria

- [x] All three executors output dual session headers.
- [x] `x-opencode-client` defaults to `"cli"`.
- [x] `transformRequest` enforces `stream: true` on free tier models.
- [x] No regression on paid/standard tiers (`opencode-go`, direct chat completions).
- [x] Vitest unit tests pass.
- [x] Confidence Score >= 98%.
