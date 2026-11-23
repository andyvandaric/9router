# Phase 03 — Extend the prompt-rewrite list

**Suite**: `antigravity-revival`
**Status**: COMPLETED
**Wave**: 3
**Depends on**: nothing (independent of Phases 01/02)
**Blocks**: nothing

---

## 1. Why

`ANTIGRAVITY_PROMPT_REWRITES` (`open-sse/config/appConstants.js:187-195`) holds
four entries. Antigravity refuses additional fingerprinted strings, and the list
keeps growing. Each unrewritten string causes a bare `RESOURCE_EXHAUSTED` on
every request from that client.

Known-missing families, each with an open upstream PR:

| Family | Trigger | PR |
|---|---|---|
| Claude Code stock sentences | `You are Claude Code, Anthropic's official CLI for Claude, running within the Claude Agent SDK.` and the bare `You are Claude Code` form | #5733 |
| OpenClaw identity | `You are OpenClaw ...` header line | #5697, #5738 |
| Hermes (extended) | `Be direct: match the length of your reply to the weight of the ask.` and the `# Hermes runtime environment` block markers | #5703 |

Phase 02 catches what the list misses; this phase removes the trigger so the
extra round trip is not needed in the common case.

## 2. Behaviour to establish (write the test first)

For each new entry:

1. The stock sentence in a system prompt is rewritten to the Antigravity
   identity line (rewritten, **not** stripped — the forwarded prompt keeps an
   identity line).
2. Ordering is longest-form-first, bare-phrase-last, so a short pattern cannot
   eat the tail of a longer sentence before it matches.
3. A system prompt that contains none of the patterns is byte-identical after
   the rewrite pass.
4. Rewrites never touch user turns, tool results, or identifiers such as
   `skill_view(name='hermes-agent')`.

## 3. Design

Append entries to `ANTIGRAVITY_PROMPT_REWRITES`. Constraints:

- The array is applied to `systemInstruction` text only (see
  `antigravity.js:306-313`) — do not move that call site.
- Rewrites must preserve meaning. Only the fingerprinted wording changes.
- Use `RegExp` with the `g` flag where a phrase can repeat, and anchor with
  `^`/`m` where the string is a header line.
- The existing `opencode` rule must stay last among the identity rules — it is a
  catch-all that would otherwise rewrite text an earlier rule needed to see.

### 3a. Fix the existing catch-all first

`appConstants.js:194` reads:

```js
{ from: /opencode/gi, to: (m) => (m === "OpenCode" ? "Antigravity" : ...) }
```

No word boundaries. It rewrites any substring: a tool identifier, a skill name,
or a path containing `opencode` is corrupted. This is a live bug, not a
hypothetical — no test currently guards it.

Phase 03 fixes it to word-bounded matching before adding anything new:

```js
{ from: /\bopencode\b/gi, to: (m) => (m === "OpenCode" ? "Antigravity" : m === "OPENCODE" ? "ANTIGRAVITY" : "antigravity") }
```

Genuine identifiers such as `skill_view(name='opencode-agent')` keep their word
boundary around `opencode` too, so a bare `\b` is not sufficient on its own.
The rule must skip a match that sits inside an identifier-ish context. Implement
it as a replacer that inspects the surrounding characters and returns the match
unchanged when either neighbour is `[-_./'"]` or alphanumeric.

Test case 9 pins this.

### 3b. Ordering

Longest form first, bare phrase last. A short pattern that runs early can eat the
tail of a longer sentence before the longer pattern gets a chance to match.
Document the ordering with a comment so a future addition does not break it.

## 4. Files

- `open-sse/config/appConstants.js` — the rewrite list only.
- `tests/unit/antigravity-prompt-rewrites.test.js` — new.

## 5. Test cases

| # | Case | Expectation |
|---|---|---|
| 1 | full Claude Code SDK identity sentence | rewritten to the Antigravity identity line |
| 2 | bare `You are Claude Code` | rewritten |
| 3 | OpenClaw identity header | rewritten |
| 4 | Hermes directness sentence | rewritten |
| 5 | `# Hermes runtime environment` block markers | rewritten |
| 6 | clean system prompt | unchanged, byte-identical |
| 7 | user turn containing a fingerprinted string | untouched |
| 8 | identifiers such as `skill_view(name='hermes-agent')` | untouched |
| 9 | **`opencode` as a substring inside an identifier** (`skill_view(name='opencode-agent')`, `my-opencode-tool`) | untouched — regression guard for §3a |
| 10 | standalone word `OpenCode` in prose | still rewritten to `Antigravity` |

## 6. Verification

```bash
cd tests && npx vitest run unit/antigravity-prompt-rewrites.test.js --maxWorkers=2
cd tests && npx vitest run unit/antigravity-billing-header-rewrite.test.js --maxWorkers=2
npx eslint open-sse/config/appConstants.js
```

## 7. Done criteria

- 10 tests pass; the existing billing-header rewrite test still passes.
- No entry rewrites anything outside the fingerprinted phrase.
- List order documented with a comment explaining longest-first.
