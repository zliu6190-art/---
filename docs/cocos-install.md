# Cocos Creator Install Notes

## Current state on this machine
- `Cocos Dashboard 2.2.1` is installed.
- The official Creator API is reachable and resolves the expected `3.8.6` Windows package URL.
- Direct downloads from `download.cocos.com` currently fail from this machine with `HTTP 400`.
- Dashboard's own Electron network layer is also unstable here, so it cannot complete the install flow reliably.

## Verified official API
- Version list:
  - `https://creator-api.cocos.com/api/cocoshub/productVersionList?identifier=creator`
- Download URL resolution:
  - `https://creator-api.cocos.com/api/cocoshub/get_download_url?lang=zh&ver=2.2.1&short_url=%2F2d_3.8.6&platform=Win`

That resolution currently returns:

```text
https://download.cocos.com/CocosCreator/v3.8.6/CocosCreator-v3.8.6-win-032501.zip
```

## Installation helper
Use the provided script once the download host is reachable, or after downloading the
official zip manually:

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\install-cocos-creator.ps1
```

If you already have the official zip:

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\install-cocos-creator.ps1 -ZipPath "C:\path\to\CocosCreator-v3.8.6-win-032501.zip"
```

The script will extract Creator under:

```text
%USERPROFILE%\.Cocos\Creator\<version>
```
