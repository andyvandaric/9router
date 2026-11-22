# Phase 04 — Installer failure modes: wrong-platform shell run + 404 on the tarball

**Status:** ✅ Done

Parent: `index.md`. Follows the isolated-env acceptance run of 2026-11-22.

## Defects (both reproduced live, before any edit)

### D1 — `install.sh` executed on Windows damages the host
`bash install.sh --no-start --port 20179` under Git Bash/MSYS on Windows 11:

1. `OK stopped via acs (--force)` — stopped the real host service on 20128.
2. `!! Global removal failed; user-dir shim may be shadowed`
3. `OK Shim cleanup done` — host global CLI shims gone afterwards.
4. `Install finished but .../.9router/cli/bin/9router was not created` → exit 1.

Root cause: the leftover sweep is blind on Windows (`pgrep` absent, `/proc/net/tcp` absent), so the
port scan returns nothing and the script proceeds to stop the host service anyway; shim cleanup then
`rm -f`s `$NPM_PREFIX/9router{,.cmd,.ps1}`, and Windows npm writes those at the prefix ROOT — exactly
the live host CLI. The script's own header already claims Linux/macOS only; it never enforced it.
Host repair required `npm rebuild --global 9router` (plain reinstall fails EBUSY).

### D2 — a missing tag reports as a network error
`NINEROUTER_VERSION=0.5.122` (never published):

| probe | result |
|---|---|
| `curl -L -o /dev/null -w '%{http_code}'` on the 0.5.122 tarball | `404`, 9-byte body |
| same on 0.5.121 | `200` |
| `install.ps1` run | `The request was aborted: The connection was closed unexpectedly.` |
| a second identical run | `The remote server returned an error: (404) Not Found.` |

Same condition, two different messages; the dominant one points at the network, not the version.
`Invoke-WebRequest` sometimes aborts the TLS connection on a 404 and surfaces an exception with
`Exception.Response == $null`, so branching on the exception type alone is not enough.

## Changes

### `install.sh` — platform fail-fast (insertion only, after the arg loop)
`case "$(uname -s || true):${OS:-}"` matching `MINGW*|MSYS*|CYGWIN*|*:Windows_NT` → four `warn` lines
and `exit 1`, before preflight/download/stop. Comment records the `pgrep`/`/proc/net/tcp` blindness
and the prefix-root shim deletion. Never fires on Linux/Darwin.

### `install.sh` — explicit 404 classification
`-f` is dropped from the download so the status is readable; `--retry 3` is kept for transport.
`HTTP_CODE` is captured with `-w '%{http_code}'`; `404` prints the not-published message naming the
version and resolved URL then exits 1; any other non-`200` still exits 1 under the read-timeout
ceiling; the empty-file assertion is retained.

### `install.ps1` — 404 classification with a deterministic probe
The `file://` branch is untouched. The HTTP branch now inspects `Exception.Response.StatusCode`; when
no response is attached (`$status -eq 0`) it probes the URL with `curl.exe -sS -o NUL -I -L` for an
exact 3-digit status before classifying. Only `404` gets the new message; every other failure is
re-thrown unchanged, so the line-191 trap still runs `Restore-PreviousState`.

## Verification (empirical)

| # | Case | Result |
|---|---|---|
| 1 | Guard matrix, 6 inputs (`MINGW64_NT-10.0-26200`, `MSYS_NT-10.0-26200`, `CYGWIN_NT-10.0`, `Windows_NT`, `Linux`, `Darwin`) | 6/6 correct (first four trip, last two do not) |
| 2 | Real MSYS run with the guard in place | `exit 1`, host `health=200`, shim `PRESENT`, no mutation |
| 3 | `bash -n install.sh` | syntax OK |
| 4 | PS 5.1 parser on `install.ps1` | syntax OK |
| 5 | Isolated `install.ps1 -Root … -Version 0.5.122` | `Install failed: HTTP 404 - this version is not published. Requested: …`, exit 1 |
| 6 | `curl.exe` probe determinism, 3× on the 404 URL | `404 404 404`; 200 on the good URL |
| 7 | `install.sh` download block, good pin | 16,758,835 bytes, `rc=0` |
| 8 | `install.sh` download block, `http://127.0.0.1:1/` | `000`, read-timeout ceiling, no `-f` regression (the original form took 30s on the same input) |

`git diff --numstat`: `install.ps1` +12/−1, `install.sh` +27/−1. Deletions are the single replaced
download line per file; no other line removed.

## Notes
- The `curl.exe` probe is a fallback only — it runs after a failed `Invoke-WebRequest`, so the happy
  path gains no extra request.
- Do not weaken `--retry 3`: a bare `-s` on a dead endpoint kept retrying past the harness timeout,
  which is why the transport case is judged by the read-timeout ceiling, not wall clock.
