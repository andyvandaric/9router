# Phase 03: the tarball-version read was returning null

**Status:** ✅ Done — fixed and verified (2026-11-20).

## What was wrong

`install.ps1` reads `package/package.json` out of the downloaded tarball to learn
which version will actually land, so "did the prefix upgrade work" and "does the
pin match" are checkable against the tarball rather than against npm's exit code.

The read was:

```powershell
& tar --force-local -xzf $tgz -C $metaDir $tarEntry 2>$null | Out-Null
$metaPath = Join-Path $metaDir ($tarEntry -replace '/', '\')
if (Test-Path $metaPath) { $tarballVersion = (Get-Content $metaPath -Raw | ConvertFrom-Json).version }
```

Two independent faults, both silent:

1. **`-C <Windows path>` fails under GNU tar.** Git for Windows ships GNU tar,
   which reads the backslashes in `C:\Users\...\pkgmeta` as escape sequences and
   answers `/usr/bin/tar: C\:\Users\...: Cannot open: No such file or directory`.
   Under cmdlet-style extraction the failure is recoverable; the `2>$null`
   swallowed it.
2. **`--force-local` is rejected by Windows' own bsdtar** (`Option --force-local
   is not supported`, exit 1). A machine without Git for Windows therefore has
   no working form of the command at all.

Net effect: `$tarballVersion` was always `$null`. `Write-Okay "Tarball carries
vX"` never printed, and a version pin was only ever caught by the *last-resort*
post-install check. That check compares against `$Version`, so it still failed
correctly — which is exactly why the defect survived an earlier verification
pass: the gate looked green while the mechanism it was testing never ran.

## Why it matters

The pin check is the last line of defence, not the first. Without the tarball
version:

- an upgrade that silently landed the wrong build passes the prefix check
  (`$targetVersion` falls back to the requested version),
- an operator reading the log cannot tell which build is on disk,
- and the "Tarball carries vX" line — the only evidence the pin was honoured —
  is missing, so no test can distinguish "pin enforced" from "pin never read".

## Fix

Read the entry to stdout instead of extracting it, and try both tar dialects:

```powershell
$tarEntry = $null
foreach ($forceLocal in @($true, $false)) {
  $tarArgs = if ($forceLocal) { @('--force-local', '-tzf', $tgz) } else { @('-tzf', $tgz) }
  $listing = & tar @tarArgs 2>$null
  if ($LASTEXITCODE -ne 0) { continue }
  $tarEntry = $listing | Where-Object { $_ -match '^package/package\.json$' } | Select-Object -First 1
  if (-not $tarEntry) { continue }
  $readArgs = if ($forceLocal) { @('--force-local', '-xzOf', $tgz, $tarEntry) } else { @('-xzOf', $tgz, $tarEntry) }
  $metaJson = & tar @readArgs 2>$null | Out-String
  if ($metaJson) { $tarballVersion = ($metaJson | ConvertFrom-Json).version }
  break
}
```

`-O` writes the member to stdout, so there is no second filesystem argument for
either dialect to mangle. If the read still yields nothing, the installer now
says so:

```
!! Could not read the tarball version - the post-install pin check will compare against the requested version only
```

A silent null is what hid the bug; a warning is the cheapest possible guard.

## Verification

| Tar implementation | Before | After |
|---|---|---|
| `C:\Program Files\Git\usr\bin\tar.exe` (GNU 1.35) | `null` | `0.5.121` |
| `C:\Windows\System32\tar.exe` (bsdtar 3.8.1) | `null` (`--force-local` unsupported) | `0.5.121` |

End-to-end, isolated (`-Root`, no host mutation):

- **W2** pin `NINEROUTER_VERSION=9.9.9` against a tarball carrying 0.5.121:
  prints `OK Tarball carries v0.5.121` (the real version, not the pin), then
  `Install failed: Installed version 0.5.121 does not match requested 9.9.9`.
  Caller shell survives; `AFTER-INSTALL-STATEMENT-RAN` and `PROMPT-ALIVE-OK` both print.
- **W5** full success path: `9Router v0.5.121 installed`, `Prebuilt server
  payload present`, `Live server reports v0.5.121`, isolated port 20189 free
  afterwards, six-probe `HOST-DRIFT=NONE` (prefix, shims, user PATH len+sha,
  both scheduled tasks, live version 0.5.119, host user-dir 0.5.111).
- **W6** stripped tarball (no `app/.next-cli-build`): refused, naming the exact
  path; version line still read correctly.

## Lesson for the gate design

A gate that asserts a *failure message* can pass while the mechanism it is meant
to exercise is dead. W2's original criterion ("fails with a pin mismatch") was
satisfied by the last-resort check alone. The criterion now requires the
`Tarball carries v0.5.121` line — evidence the read happened — *and* the failure.
Assert the mechanism, not just the outcome.
