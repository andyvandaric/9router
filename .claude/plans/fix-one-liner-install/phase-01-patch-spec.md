# Patch spec: install.ps1 true one-liner + isolation + real upgrade

**Status:** ✅ Done — root cause confirmed by read-only diagnosis (2026-11-20); implemented and verified 2026-11-22.

## Root cause: "install reports OK, served version never moves"

Live evidence:
- Live server on :20128 (PID 27728) = **0.5.119**, resolved from
  `C:\Users\andyvand\AppData\Local\nvm\v22.22.2\node_modules\9router` (= the npm prefix,
  `C:\nvm4w\nodejs` is a junction to it).
- PID 27728 is a child of the **ACS Daemon Supervisor** scheduled task
  (`wscript //B ~/.acs/bin/run-hidden.vbs acs.exe --hidden-window daemon-supervise`).
- `acs.exe` has the prefix path `C:\nvm4w\nodejs\node_modules\9router` compiled in as the
  binary it supervises.
- `~/.9router/cli` copy is stale at 0.5.111; repo is 0.5.121; release has 0.5.121.

Chain:
1. Supervisor holds file handles inside `C:\nvm4w\nodejs\node_modules\9router`.
2. `npm install -g` (Section 5, ~lines 198-217) runs under `Invoke-Tolerant`, which swallows
   stderr and only inspects `$LASTEXITCODE` → EBUSY rename failure reported as success.
3. The retry calls `Stop-All9Router`, which kills `node` processes matching `9router` but not
   the supervisor itself → the lock survives.
4. `acs service start 9router --force` (Section 9, ~331) launches the **supervised prefix copy**,
   which is the stale 0.5.119 → health check 200s on the wrong version.
5. The live-version gate (~342-354) detects the mismatch but only prints a warning, spawns the
   user-dir copy manually, then exits 0. The supervisor overwrites it within its watchdog cycle.

## Empirically proven mechanics (keep these constraints)

- `exit N` inside `irm | iex` **kills the caller's PowerShell session** (probe: `before-exit`
  printed, host exited 3, `after-exit` never ran). `install.ps1` has 7 `exit` paths.
- `param()` defaults survive `| iex`, but **arguments cannot be passed through a pipe**; config
  for the piped form must come from environment variables.
- `#requires -Version 5.1` on line 1 is incompatible with being piped into `iex`; remove it.
- Published tarball payload is complete (`app/.next-cli-build/server` + both required API routes,
  bundled next 16.4.6). Linux one-liner is green in `node:22-bookworm-slim`.

## Changes required in install.ps1

1. **Remove `#requires -Version 5.1`** (line 1). Keep `param()` for `-File` invocation, but after
   it, overlay env vars so the piped form is configurable:
   `NINEROUTER_VERSION`, `NINEROUTER_PORT`, `NINEROUTER_URL`, `NINEROUTER_NO_START`,
   `NINEROUTER_ROOT`. Env wins when set; otherwise the param default applies. Never use `$args`.
2. **Replace every `exit N` with `throw`** (7 sites: trap, preflight node/npm checks, version
   mismatch, payload failure, final success path is `return`, not `exit`). A piped run must never
   close the user's terminal. Keep failure visible: `throw "9Router install failed: <reason>"`.
3. **`-Root <dir>` (env `NINEROUTER_ROOT`) isolation switch.** When set:
   - set `$env:USERPROFILE`, `$env:HOME`, `$env:TEMP`, `$env:npm_config_prefix`,
     `$env:npm_config_cache` under `<dir>` and create them;
   - skip `acs service stop/start`, skip `Stop-All9Router`, skip npm-prefix shim deletion,
     skip any user-scope PATH registry write;
   - install the CLI under `<dir>\home\.9router\cli`, start on the requested port, health-check,
     then **stop** the started server before returning so the host is left idle.
   Purpose: exercise the whole script on a real Windows box without touching host state.
4. **Stop the lock holder before the prefix upgrade** (only when NOT `-Root`, and only when acs is
   present): `Get-Command acs` then, best effort, `acs service stop 9router --force` (already
   present) **plus** pause the `ACS Daemon Supervisor` scheduled task
   (`Get-ScheduledTask`/`Disable-ScheduledTask`), and re-enable it in the trap/`finally`.
   Do not hardcode `acs` paths — detect. If acs is absent, do nothing extra (upstream users).
5. **Verify the prefix upgrade instead of trusting it.** After `npm install -g <tgz>`, read
   `node_modules\9router\package.json` under the npm prefix and compare with the target version.
   Mismatch or EBUSY/EPERM in captured stderr → `throw` with the npm log path. Today it warns.
6. **Payload assertion after install:** `<install root>\node_modules\9router\app\.next-cli-build\server`
   must exist. Missing → `throw` naming the path.
7. **Version gate becomes a hard gate.** After start, poll `/api/version` up to the existing
   timeout. If it never equals the installed version → `throw`. Do not exit 0 on a stale server.
8. **Shim cleanup moves after verification** and only runs when the new install is confirmed
   (version match + health 200 + payload present) and `-Root` is not set.
9. Preserve `Restore-PreviousState` in the trap; it must also re-enable the supervisor task.

## README change (one line, additive elsewhere)

Windows block becomes exactly one line:
```powershell
irm https://raw.githubusercontent.com/andyvandaric/9router/master/install.ps1 | iex
```
Pinned form stays one line:
```powershell
$env:NINEROUTER_VERSION='0.5.121'; irm https://raw.githubusercontent.com/andyvandaric/9router/master/install.ps1 | iex
```
Change only the install-command block (both the top block and the one near line 160). Leave every
other README line intact — the fork README must not be overwritten.

## Verification gates

- V1 Linux container: one-liner → health 200 (already green; re-run after shared changes).
- V2 pwsh 7 container: `irm | iex` completes; a forced failure does NOT kill the shell.
- V3 Windows PowerShell 5.1, `-Root <temp>`: host unchanged (global shims, user PATH registry
  value, acs service state identical before/after) and the isolated install answers
  `/api/version` with the target version.
- V4 Payload assertion fires when `app/.next-cli-build` is removed from a copy of the tarball.
- V5 Non-isolated live upgrade (only with founder go-ahead): prefix + user-dir + `/api/version`
  all report the target version.
