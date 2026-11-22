# Phase 02: install.sh — hard version gate + honest port ownership

**Status:** ✅ Done — defects proven empirically in fresh podman containers (2026-11-20); implemented and verified 2026-11-22.

## Proven evidence (node:22-bookworm-slim, podman 5.7.1, five throwaway containers)

Green (no change needed):
- `curl -fsSL .../install.sh | bash` on a clean box: exit 0, `/api/health` 200, served
  `/api/version` = 0.5.121, `app/.next-cli-build/server` present.
- Pin one-liner `| bash -s -- --version 0.5.121 --port <p>`: exit 0, 0.5.121 served.
- `--no-start`: nothing listens, prints the exact manual command.
- Data dir preserved across install (`jwt-secret` sha256 identical).

Broken — the founder's actual complaint, reproduced on Linux:
1. **Upgrade over a live install keeps the OLD server serving.** TC7b: installed 0.5.121,
   `GET /api/version` still returned 0.5.104, health 200, exit 0.
   - `cli.js` (launcher) is killed; its detached `next-server` child survives with a **deleted
     cwd** (`cwd=/root/.9router/cli/lib/node_modules/.9router-XXXX/app (deleted)`).
   - `pgrep -f 'node_modules/9router'` never matches it: the child's cmdline is
     `next-server (v16.2.9)`.
   - `lsof` cannot see it either: `lsof -p <pid>` → `process ID not located`, because its
     `comm` is `next-server (v1` — the **unclosed paren** breaks lsof's `/proc` name parsing.
     So `lsof -ti tcp:$PORT` returns nothing while `/proc/net/tcp` shows the port LISTEN with
     an inode that some `/proc/<pid>/fd/*` symlink owns.
   - `~/.9router/launcher.pid` cannot help: the launcher removes it on SIGKILL.
   - Result: the stop sweep reports "processes kept reappearing - continuing anyway", nothing
     was killed, `wait_health` sees the stale server answer 200, prints `OK Server is healthy`,
     exits 0.
2. **The port sweep kills whatever owns the port.** TC8: a foreign `node -e` HTTP server bound
   the port; the installer `kill -9`'d it and installed over it. Unscoped host-wide side effect.
3. **`latest` has no version assertion at all.** Only `--version` pins are checked, and only
   against the installed `package.json` — never against what the server actually serves.
   README's "memverifikasi /api/health hijau" is satisfied by a stale server.
4. Wording: "restart the server" / "service" overstates what happens; the fallback start is a
   bare `nohup node cli.js`.

## Changes required in install.sh

1. **Hard live-version gate (the decisive fix).** After the server reports healthy, read
   `GET /api/version` and compare `currentVersion` with the installed `package.json` version
   (and with the pinned version when `--version` was given). Poll up to ~20 s. On persistent
   mismatch: kill what this run started, print the served vs installed pair, `exit 1`.
   Never print success or exit 0 on a stale server. Mirror the `install.ps1` gate.
2. **Find the real listener without lsof.** Resolve the port's listening PIDs by matching the
   socket inode from `/proc/net/tcp` (and `/proc/net/tcp6`) against each `/proc/<pid>/fd/*`
   symlink target — the `comm`-name parse that lsof loses is not involved. Use that list for the
   stop sweep and for the "is the port actually free" check. Keep `lsof`/`fuser`/`ss` as
   opportunistic fallbacks, not as the sole mechanism.
3. **Ownership-aware port kill.** Before killing a process that owns the port, decide whether it
   belongs to 9Router: its `cwd` or `cmdline` references a 9router install path, or it is a
   descendant of a `cli.js`, or its cwd is a deleted `.9router-*` dir. A process that is clearly
   foreign → **do not kill**; fail with a clear message naming the PID and cmdline so the user
   decides. Killing arbitrary host processes is not acceptable installer behaviour.
4. **Assert the port was actually released** before starting: after the sweep, the port must have
   no listener. If it still does, fail loudly instead of racing.
5. **Payload assertion** (parity with install.ps1): installed
   `node_modules/9router/app/.next-cli-build/server` must exist, else `exit 1` naming the path.
6. Wording: say "installed and started" only after the version gate passes; describe the fallback
   as a plain background start, not a managed service.

## Verification gates

- L1 Fresh container, one-liner → health 200 AND `/api/version` == installed version.
- L2 Fresh container, install 0.5.104 then upgrade to 0.5.121 in the same container →
  `/api/version` must report 0.5.121. (This is the case that fails today.)
- L3 Foreign process owns the port → installer refuses and names the PID, and the foreign
  process is still alive afterwards.
- L4 Tarball with `app/.next-cli-build` removed → installer fails naming the path.
- L5 `--no-start` and `--version` pin still behave.

## Non-goals
- No change to the Node runtime, `cli.js` launcher internals, or the release workflow.
- Fixing the launcher's SIGKILL cleanup is out of scope; the installer must be correct even
  when the launcher leaves an orphan behind.
