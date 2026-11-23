# Chunk E — repair the undici mock in the direct-replay test

Repo root: `C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router`

## File you own (edit only this one)

`tests/unit/opencode-freetier-direct-replay.test.js`

## Why

A merge of upstream v0.5.119 changed `open-sse/utils/proxyFetch.js`. The direct
path now calls `(await import("undici")).fetch` via `rawFetch` (lines 43-45)
instead of `globalThis.fetch`.

The test mocks undici with only three class exports:

```js
vi.mock("undici", () => ({
  Agent: class {},
  ProxyAgent: class {},
  Socks5ProxyAgent: class {},
}));
```

So the direct path throws `No "fetch" export is defined on the "undici" mock`
and 12 tests fail. Production is fine — real undici exports `fetch`.

## Fix

Add a `fetch` export to that mock, delegating to the test's own `fetchMock` so
every existing assertion about proxied-vs-direct still works unchanged.

The mock must not capture `fetchMock` by closure at module-mock-hoist time — use
a thunk so it reads the current mock when called:

```js
vi.mock("undici", () => ({
  Agent: class {},
  ProxyAgent: class {},
  Socks5ProxyAgent: class {},
  fetch: (...args) => fetchMock(...args),
}));
```

Keep the existing explanatory comment above the mock, and extend it with one
line saying why `fetch` is in the mock (the direct path resolves fetch from
undici so proxy and Agent come from the same copy).

## Do NOT

- Do not change `open-sse/utils/proxyFetch.js`.
- Do not weaken or delete any assertion.
- Do not run git commands.

## Verify

```bash
cd C:/Users/andyvand/Dev/personal/agnostic/04-reference-repos/9router/tests
npx vitest run unit/opencode-freetier-direct-replay.test.js --maxWorkers=2
```

Report the exact pass/fail counts. All 12 must pass. If any still fail, paste
the verbatim error.

## Report

One short paragraph: what you changed, and the verbatim test counts.
