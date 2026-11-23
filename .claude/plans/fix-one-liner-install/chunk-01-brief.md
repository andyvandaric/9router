# Chunk 01 — Isolated env data dir fix (R1-R4)

## Files
- `cli/cli.js` — `getAppDataDir()` honours `DATA_DIR` first (Windows Unix-path guard)
- `install.ps1` — isolation block redirects `APPDATA`, `LOCALAPPDATA`, `DATA_DIR` under `-Root`; trap message guards `portOwnedByRun`

## Edits

### cli/cli.js:220-225 → replace with
```javascript
function getAppDataDir() {
  const configured = process.env.DATA_DIR;
  if (configured) {
    // On Windows, ignore Unix-style absolute paths (e.g. /var/lib/...) that come
    // from a Linux-targeted .env or Docker config — they are not valid here.
    if (process.platform === "win32" && /^\//.test(configured)) {
      console.warn(`[DATA_DIR] '${configured}' is a Unix path on Windows → fallback to default`);
      return process.platform === "win32"
        ? path.join(process.env.APPDATA || os.homedir(), "9router")
        : path.join(os.homedir(), ".9router");
    }
    try {
      fs.mkdirSync(configured, { recursive: true });
      return configured;
    } catch (e) {
      if (e?.code === "EACCES" || e?.code === "EPERM") {
        console.warn(`[DATA_DIR] '${configured}' not writable → fallback default`);
        return process.platform === "win32"
          ? path.join(process.env.APPDATA || os.homedir(), "9router")
          : path.join(os.homedir(), ".9router");
      }
      throw e;
    }
  }
  return process.platform === "win32"
    ? path.join(process.env.APPDATA || os.homedir(), "9router")
    : path.join(os.homedir(), ".9router");
}
```

### install.ps1:73-83 → extend the isolation block
Add after `$env:TMP = $env:TEMP`:
```powershell
$env:APPDATA = Join-Path $Root "appdata"
$env:LOCALAPPDATA = Join-Path $Root "localappdata"
$env:DATA_DIR = Join-Path $Root "data"
foreach ($dir in @($env:APPDATA, $env:LOCALAPPDATA, $env:DATA_DIR)) {
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
}
```

### install.ps1:141-146 (trap `Restore-PreviousState`) → guard the message
Change:
```powershell
if ($script:isolated) {
  Stop-IsolatedServer
  Write-Okay "Isolated run: stopped the server this install started"
  return
}
```
To:
```powershell
if ($script:isolated) {
  Stop-IsolatedServer
  if ($script:portOwnedByRun) {
    Write-Okay "Isolated run: stopped the server this install started"
  } else {
    Write-Okay "Isolated run: no server was started by this run"
  }
  return
}
```