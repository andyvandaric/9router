# Phase 05 — `-Root` isolation is incomplete: the real data dir is still the host's

**Status**: COMPLETED — fixed in `41642c55`, published, and re-verified against the
raw-GitHub one-liner on 2026-11-23 (host `launcher.pid` absent, host `runtime/`
mtime unmoved at 2026-06-26T14:41:18Z, live v0.5.119 untouched).

## Founder report (2026-11-22)
"coba test oneline installer dari private repo ... test install di isolated env" → "ya perbaiki sekarang sampai bener2 jalan lancar"

## Empirical evidence (this session, on the live Windows box)

Installer run:
```
NINEROUTER_ROOT=%TEMP%\9router-isolated-test\root
NINEROUTER_PORT=21428
NINEROUTER_NO_START=0
irm https://raw.githubusercontent.com/andyvandaric/9router/master/install.ps1 | iex
```
Exit 0, install v0.5.121, health 200, dashboard 200, `/v1/models` 661, teardown OK.
But the isolation is a lie:

```
%APPDATA%\9router\launcher.pid  mtime 15:27:28  (inside the sandbox run window)
  {"cliPid":28328,"serverPid":25484,"port":21428,"exe":"node.exe"}
```
PID 28328 and port 21428 are the sandbox run's own processes. The host launcher
record for the live v0.5.119 service on 20128 was overwritten by the isolated run.

Consequence set:
- `launcher.pid` (host) clobbered → the next real host launch reads a stale record.
- `%APPDATA%\9router\db\data.sqlite` + `-wal` mtimes moved to 15:47 (likely host
  server activity, not the sandbox — but the sandbox was pointed at the same path).
- Everything the installer *thought* it sandboxed (`home`, `temp`, `npm-cache`,
  `npm-prefix`) was correct; only the app data dir leaked.

## Root cause

Two independent misses, both needed for a clean sandbox:

1. `cli/cli.js:220-225` — `getAppDataDir()` reads only `process.env.APPDATA` /
   `os.homedir()` and **ignores `DATA_DIR`**. Every sibling module already honours it:
   - `cli/hooks/sqliteRuntime.js:19`  → `if (process.env.DATA_DIR) return process.env.DATA_DIR;`
   - `cli/src/cli/api/client.js:21`   → same
   - `cli/src/cli/commands/connect.js:98` → same
   - `src/lib/dataDir.js:15` (server) → same
   `cli.js` is the sole outlier, so `launcher.pid`, `mitm/.mitm.pid`, `tunnel/*.pid`
   all resolve to the host dir no matter what the sandbox env says.

2. `install.ps1:73-83` — the isolation block sets `USERPROFILE`, `HOME`, `TEMP`,
   `TMP`, `npm_config_prefix`, `npm_config_cache`. It does **not** set `APPDATA`,
   `LOCALAPPDATA`, or `DATA_DIR`. On Windows `os.homedir()`/`APPDATA` are the app
   data root, so the server child still lands in `C:\Users\<user>\AppData\Roaming\9router`.

## Requirements

R1. `cli/cli.js` `getAppDataDir()` honours `DATA_DIR` first, with the same Windows
    Unix-path guard the server uses (`src/lib/dataDir.js:20-23`), falling back to the
    current behaviour otherwise. No signature change; `getAppDataDir()` is module-local.
R2. `install.ps1` isolation block redirects `APPDATA`, `LOCALAPPDATA`, and `DATA_DIR`
    under `-Root`, and creates those directories alongside the existing four.
R3. `install.ps1` trap no longer prints "stopped the server this install started" when
    the run never started one (failure before the start phase). Message must reflect
    what actually happened.
R4. Non-isolated behaviour byte-for-byte unchanged: same stop/start, same npm-prefix
    upgrade, same PATH write, same shim cleanup.

## Verification (must be empirical)

V1. Snapshot `%APPDATA%\9router\launcher.pid` (mtime + content) and the live
    `/api/version` on 20128 before the run.
V2. Fresh `-Root` run with a free port. Assert after: host `launcher.pid` mtime and
    content unchanged; host `%APPDATA%\9router\db\data.sqlite*` mtimes unchanged;
    host still serves its original version on 20128.
V3. Assert the sandbox now owns its data dir: `-Root\appdata\9router\launcher.pid`
    exists with the sandbox port, and `-Root\data\...` is created by the server.
V4. Failure path (`NINEROUTER_VERSION=9.9.9`) still exits 1 with the 404 message and
    no longer prints the false "stopped the server" line.
V5. Port freed and sandbox process tree gone after teardown.

## Non-goals
- No change to `open-sse/`, `src/lib/`, translator, or the release workflow.
- No change to `install.sh` (already correct on POSIX; DATA_DIR is honoured there).
- Do not touch the live 20128 service or its data.

## Files in scope
- `cli/cli.js`
- `install.ps1`
