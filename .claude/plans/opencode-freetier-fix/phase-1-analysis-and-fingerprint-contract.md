# Phase 1: Analysis & Fingerprint Contract

**Sub-Phase ID**: `PHASE-1-FINGERPRINT-CONTRACT`  
**Parent Blueprint**: `.claude/plans/opencode-freetier-fix/index.md`  
**Status**: COMPLETED  
**Domain**: OpenCode Protocol Utilities & Header Contract (`open-sse/utils/opencodeFingerprint.js`)

---

## 1. Problem Statement & Objectives

Upstream OpenCode anti-abuse updates strictly inspect client metadata before serving free tier models like `oc/muse-spark-1.3-contributor-free`. In particular:
1. `x-opencode-client` MUST be `"cli"` (legacy `"desktop"` triggers `403 FreeTierError: invalid client identity`).
2. Dual session headers: upstream checks both `x-opencode-session` and `x-opencode-session-id`. Omitting either causes request rejection.
3. User-Agent must be a valid, recognized version (`opencode/1.19.0`).
4. Tools sent to OpenCode must not exceed 128 items and must adhere to identifier rules (`^[a-zA-Z0-9_-]+$`).

**Phase 1 Goal**: Author regression guard tests and harden `open-sse/utils/opencodeFingerprint.js` to provide central validation and sanitization utilities for all OpenCode executors.

---

## 2. Target File Modifications

- `open-sse/utils/opencodeFingerprint.js`
- `tests/unit/opencode-fingerprint.test.js` (or adjacent unit test suite)

---

## 3. Detailed Technical Specifications

### 3.1 Header Constants & Dual-Session Helper
Define standard header constants to be used by all OpenCode executors:
```javascript
export const OPENCODE_HEADERS = {
  CLIENT: "x-opencode-client",
  SESSION: "x-opencode-session",
  SESSION_ID: "x-opencode-session-id",
  REQUEST: "x-opencode-request",
  PROJECT: "x-opencode-project",
};
export const DEFAULT_OPENCODE_CLIENT = "cli";
export const DEFAULT_OPENCODE_UA = "opencode/1.19.0";
```

### 3.2 Dual-Session Injection Protocol
Provide a pure helper:
```javascript
export function applyOpenCodeSessionHeaders(headers, sessionId) {
  if (!headers || typeof headers !== "object") return headers;
  headers[OPENCODE_HEADERS.SESSION] = sessionId;
  headers[OPENCODE_HEADERS.SESSION_ID] = sessionId;
  return headers;
}
```

### 3.3 Tool Sanitization & Capping (Max 128 Tools)
Update `concealFingerprintToolNames` or add `sanitizeToolDefinitions(tools)`:
- Enforce max 128 tools (reserve 4 slots for quartet if missing, capping user tools at 124).
- Sanitize function names: `name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64)`.
- Ensure parameter schemas are valid objects (`type: "object", properties: {...}`).

---

## 4. TDD Red-Green-Refactor Plan

1. **RED**:
   - Write unit tests in `tests/unit/opencode-fingerprint.test.js`:
     - Test that dual session helper populates both `x-opencode-session` and `x-opencode-session-id`.
     - Test tool array truncation when length > 128.
     - Test tool name regex sanitization for non-compliant names (e.g. `tool:calc` -> `tool_calc`).
     - Test quartet preservation and restoration.
2. **GREEN**:
   - Implement functions in `open-sse/utils/opencodeFingerprint.js`.
   - Export constants and helpers cleanly without breaking existing imports in `chatCore.js` or `opencode.js`.
3. **REFACTOR**:
   - Verify code complexity: <= 50 lines per function, max 3 nesting levels.
   - Run linter: `npx eslint open-sse/utils/opencodeFingerprint.js`.

---

## 5. Verification Checklist & Gate Criteria

- [x] New unit tests pass (`npx vitest run unit/opencode-fingerprint.test.js`).
- [x] No circular dependencies introduced.
- [x] Backward compatibility retained for `applyFingerprintTools`, `restoreToolNames`, `takeRenamedToolNames`.
- [x] Confidence Score >= 97%.
