# Fix: one-liner installers (Windows) + README one-line guarantee

## Founder report (2026-11-20)
1. "masih error ternyata! belum bisa dipasang" — the published installer still cannot install.
2. The Windows "one-liner" in the README is two commands (`irm -OutFile` + `powershell -File`). Must be ONE line.

## Empirically established so far
- Linux `curl -fsSL .../install.sh | bash` in a fresh `node:22-bookworm-slim` podman container:
  install succeeds, `/api/health` returns 200. **Linux path is fine.**
- Windows tarball itself is fine: isolated `npm i -g --prefix` of `9router-latest.tgz` yields
  v0.5.121 with bundled next 16.4.6.
- Windows `install.ps1` has host-wide side effects that ignore `USERPROFILE`:
  - `acs service stop 9router --force` (stops the founder's live service)
  - deletes `9router*` shims from `npm config get prefix` (`C:\nvm4w\nodejs`)
  - writes the user PATH registry value
  Running it "isolated" therefore still damaged the live box (global shims deleted; restored via
  `npm rebuild -g 9router`). It must become sandbox-clean and honour an isolation switch.
- `install.ps1` never verifies the app payload (`app/.next-cli-build`) it just installed.

## Scope
Two files only, one domain (installer scripts + their README block):
- `install.ps1` — true one-line support, isolation switch, no host-wide side effects when isolated,
  payload verification.
- `README.md` — Windows block becomes a single command; keep all existing lines (additive edits only
  apart from the one install-command block the founder explicitly asked to change).

`install.sh` was already one line, but it shared the defects the Windows path exposed: no version
gate on the server that answers, no payload assertion, and listener discovery that could kill or
leave behind the wrong process. It is in scope now — see `phase-02-install-sh-version-gate.md`.

## Requirements
R1. Windows one-liner: `irm <raw>/install.ps1 | iex` style single command that works in Windows
    PowerShell 5.1 AND 7. Must accept a version pin without needing a second line.
R2. New `-Isolated` (or `-TestRoot <dir>`) switch that redirects EVERY writable location
    (USERPROFILE, TEMP, npm prefix, PATH target, service stop/start) into that root, so the
    installer can be exercised without touching the host.
R3. When not isolated, behaviour must remain: stop service, upgrade npm-prefix copy, install to
    `~/.9router/cli`, PATH, start, health-verify.
R4. Post-install payload assertion: `app/.next-cli-build/server` must exist and `/api/health`
    must return 200, else fail loudly with the npm log path.
R5. No `#requires`/`$args` construct that breaks `| iex`; parameters must be readable from
    environment variables when piped (`NINEROUTER_VERSION`, `NINEROUTER_PORT`, ...).

## Verification (must be empirical, no claims without output)
V1. Podman fresh `node:22-bookworm-slim`: `install.sh` one-liner → health 200.
V2. Podman fresh `mcr.microsoft.com/powershell:7.4-debian-12` with pwsh: `irm | iex` one-liner →
    install completes, and `pwsh -c 'irm ... | iex'` accepts a pinned version via env var.
V3. Windows PowerShell 5.1: `-Isolated` run leaves host untouched (assert global shims, PATH,
    service state unchanged before/after) and the isolated install answers `/api/health`.
V4. Assert installed payload contains `app/.next-cli-build/server` and package version matches.

## Phases
- `phase-01-patch-spec.md` — root-cause spec for the Windows installer defects.
- `phase-02-install-sh-version-gate.md` — shell installer: version gate, payload assertion, listener ownership.
- `phase-03-tarball-version-read.md` — read the version from the tarball, not from the URL alone.
- `phase-04-installer-failure-modes.md` — wrong-platform shell run damage (fail-fast guard) and 404-on-download
  reported as a transport error (explicit not-published message in both installers).
- `phase-05-isolation-data-dir.md` — `-Root` isolation leaks the app data dir: `cli/cli.js` ignores
  `DATA_DIR` and `install.ps1` never redirects `APPDATA`/`LOCALAPPDATA`/`DATA_DIR`, so an
  "isolated" run overwrites the host's `launcher.pid`.

## Non-goals
- No change to `open-sse/`, `src/`, tests, or the release workflow.
- Do not commit `src/mitm/*` working-tree edits.
