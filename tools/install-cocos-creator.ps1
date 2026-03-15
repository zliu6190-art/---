param(
  [string]$Version = "3.8.6",
  [string]$InstallRoot = "${env:USERPROFILE}\.Cocos\Creator",
  [string]$ZipPath = ""
)

$ErrorActionPreference = "Stop"

function Resolve-CocosDownloadUrl {
  param(
    [Parameter(Mandatory = $true)]
    [string]$ResolvedVersion
  )

  $shortUrl = "/2d_$ResolvedVersion"
  $apiUrl = "https://creator-api.cocos.com/api/cocoshub/get_download_url"
  $uri = "$apiUrl?lang=zh&ver=2.2.1&short_url=$([System.Uri]::EscapeDataString($shortUrl))&platform=Win"
  $response = Invoke-RestMethod -Uri $uri -Method Get

  if ($response.status -ne 0 -or -not $response.data.url) {
    throw "Failed to resolve download URL for Cocos Creator $ResolvedVersion."
  }

  return $response.data.url
}

function Install-CocosZip {
  param(
    [Parameter(Mandatory = $true)]
    [string]$ArchivePath,
    [Parameter(Mandatory = $true)]
    [string]$DestinationRoot,
    [Parameter(Mandatory = $true)]
    [string]$ResolvedVersion
  )

  $targetDir = Join-Path $DestinationRoot $ResolvedVersion
  New-Item -ItemType Directory -Force -Path $targetDir | Out-Null
  Expand-Archive -Path $ArchivePath -DestinationPath $targetDir -Force

  $exe = Get-ChildItem $targetDir -Recurse -Filter "CocosCreator.exe" | Select-Object -First 1
  if (-not $exe) {
    throw "CocosCreator.exe was not found after extracting $ArchivePath."
  }

  return $exe.FullName
}

if ($ZipPath) {
  if (-not (Test-Path $ZipPath)) {
    throw "ZipPath does not exist: $ZipPath"
  }

  $installedExe = Install-CocosZip -ArchivePath $ZipPath -DestinationRoot $InstallRoot -ResolvedVersion $Version
  Write-Output $installedExe
  exit 0
}

$downloadUrl = Resolve-CocosDownloadUrl -ResolvedVersion $Version
$tempZip = Join-Path $env:TEMP ("CocosCreator-{0}.zip" -f $Version)

try {
  Invoke-WebRequest -Uri $downloadUrl -OutFile $tempZip
} catch {
  $statusCode = $null
  if ($_.Exception.Response) {
    $statusCode = [int]$_.Exception.Response.StatusCode
  }

  $message = @(
    "Resolved official download URL for Cocos Creator ${Version}:",
    $downloadUrl,
    "",
    "Automatic download failed from this machine."
  )

  if ($statusCode) {
    $message += "HTTP status: $statusCode"
  }

  $message += ""
  $message += "Workarounds:"
  $message += "1. Retry later when download.cocos.com is reachable."
  $message += "2. Download the official zip in a browser and rerun this script with -ZipPath."

  throw ($message -join [Environment]::NewLine)
}

$installedExe = Install-CocosZip -ArchivePath $tempZip -DestinationRoot $InstallRoot -ResolvedVersion $Version
Write-Output $installedExe
