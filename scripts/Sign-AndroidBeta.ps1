param(
    [Parameter(Mandatory)][string]$InputApk,
    [Parameter(Mandatory)][string]$OutputApk,
    [Parameter(Mandatory)][string]$Sdk,
    [Parameter(Mandatory)][string]$Java,
    [switch]$RequireExisting
)
$ErrorActionPreference = 'Stop'
$directory = Join-Path (Split-Path $PSScriptRoot -Parent) '.local/signing'
$key = Join-Path $directory 'drivesentry-beta.p12'
$secret = Join-Path $directory 'drivesentry-beta-password.xml'
$signer = Get-ChildItem -LiteralPath (Join-Path $Sdk 'build-tools') -Directory |
    Sort-Object Name -Descending | ForEach-Object { Join-Path $_.FullName 'apksigner.bat' } |
    Where-Object { Test-Path -LiteralPath $_ -PathType Leaf } | Select-Object -First 1
if (!$signer) { throw 'Android apksigner is required.' }
if (Test-Path -LiteralPath $OutputApk) { throw 'The beta APK already exists.' }
if ($RequireExisting -and (!(Test-Path -LiteralPath $key) -or !(Test-Path -LiteralPath $secret))) { throw 'The existing beta signing identity is required.' }
if ((Test-Path -LiteralPath $secret) -ne (Test-Path -LiteralPath $key)) { throw 'The beta signing identity is incomplete.' }
New-Item -ItemType Directory -Path $directory -Force | Out-Null
try {
    if (!(Test-Path -LiteralPath $key)) {
        $env:DRIVESENTRY_BETA_SIGN_PASSWORD = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
        ConvertTo-SecureString $env:DRIVESENTRY_BETA_SIGN_PASSWORD -AsPlainText -Force | Export-Clixml -LiteralPath $secret
        & (Join-Path $Java 'bin/keytool.exe') -genkeypair -keystore $key -storetype PKCS12 -storepass:env DRIVESENTRY_BETA_SIGN_PASSWORD -alias drivesentry-beta -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=DriveSentry Beta'
        if ($LASTEXITCODE) { throw 'Beta signing-key generation failed.' }
    } else {
        $env:DRIVESENTRY_BETA_SIGN_PASSWORD = [System.Net.NetworkCredential]::new('', (Import-Clixml -LiteralPath $secret)).Password
    }
    & $signer sign --ks $key --ks-key-alias drivesentry-beta --ks-pass env:DRIVESENTRY_BETA_SIGN_PASSWORD --v4-signing-enabled false --out $OutputApk $InputApk
    if ($LASTEXITCODE) { throw 'Beta APK signing failed.' }
    & $signer verify --verbose --print-certs $OutputApk
    if ($LASTEXITCODE) { throw 'Beta APK signature verification failed.' }
    $digest = (Get-FileHash -LiteralPath $OutputApk -Algorithm SHA256).Hash.ToLowerInvariant()
    Set-Content -LiteralPath (Join-Path (Split-Path $OutputApk -Parent) 'SHA256SUMS.txt') -Encoding ascii -Value "$digest  $(Split-Path $OutputApk -Leaf)"
} finally {
    Remove-Item Env:DRIVESENTRY_BETA_SIGN_PASSWORD -ErrorAction SilentlyContinue
}
