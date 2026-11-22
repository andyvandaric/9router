---
name: anti-leak-compliance
trigger: model_decision
description: "Authoritative Anti-Leak validation rules for VPS 512MB RAM constraints (Memory, CPU, Disk, Network, Cache)"
---

# Anti-Leak Engineering Discipline

This rule sets the mandatory Anti-Leak engineering governance for all ACS monorepo codebases and services, enforcing strict constraints for resource-constrained environments (such as VPS servers with 512MB RAM ceilings).

## 1. Memory & CPU Leak Prevention (Go)
1. **Context threading**: every background operation, worker loop, and HTTP call MUST carry a bounded `context.Context` with timeout/cancel.
2. **Resource closure**: every `http.Response.Body`, `sql.Rows`, `sql.Stmt`, `os.File`, and `io.ReadCloser` MUST be closed immediately (`defer resp.Body.Close()`).
3. **Linter enforcement**: code modifications MUST pass `golangci-lint run` (specifically `bodyclose`, `sqlclosecheck`, and `contextcheck`). Do NOT use `//nolint` to bypass context threading without architectural justification.
4. **Concurrency bounds**: background goroutines MUST be bounded via worker pools, channels, or errgroups. Never spawn unbounded goroutines inside request/webhook handlers.

## 2. Frontend DOM Leak Prevention (SolidJS / Vite)
1. **Cleanup registration**: every event listener, interval, timeout, or websocket subscription created in SolidJS components MUST be cleaned up via `onCleanup()`.
2. **Memory leak testing**: frontend modifications MUST pass `bun run test:leak` (`fuite` DOM leak test) with zero retained detached DOM nodes.
3. **Signal scoping**: do NOT create global signals that capture component-scoped state or closures across route navigations.

## 3. Network, Disk & Logging Discipline
1. **Log rotation**: log files MUST use `lumberjack.Logger` with `MaxSize: 2` (max 2MB per file), `MaxBackups: 3`, and `Compress: true` to prevent disk bloat.
2. **Fiber HTTP timeouts**: Fiber server configurations MUST define strict `ReadTimeout`, `WriteTimeout`, and `IdleTimeout` (e.g. 10s-30s) to prevent slowloris and stalled connection socket leaks.
3. **Subprocess isolation**: all spawned subprocesses in Windows/Linux MUST set headless execution flags (`CREATE_NO_WINDOW: 0x08000000`) and enforce process termination timeouts to prevent orphaned zombie processes.

## 4. Cache & Memory Store Invariants
1. **Bounded caches**: all in-memory caches, session stores, and rate limiters MUST enforce explicit TTL (Time-To-Live) and max-entry LRU caps.
2. **Second Brain WAL**: SQLite second brain access MUST use WAL mode (`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;`) with busy timeouts to avoid memory buffering during lock contention.
3. **Verification Gate**: before moving any task to `done` in Kanban, verify that no memory growth or file descriptor leaks occur during benchmark or test suite execution.
<!-- ACS workflow v1.45.0+e8a9e54 -->
