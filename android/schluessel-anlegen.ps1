# Legt den eigenen Schluessel fuer Peak & Pedal an. Laeuft auf jedem Windows 10 und 11, ohne Java.
# In PowerShell einfuegen:
#   irm https://raw.githubusercontent.com/FeierabendGespraeche/peakandpedal/main/android/schluessel-anlegen.ps1 | iex
# Der Schluessel entsteht nur auf diesem PC. Es wird nichts verschickt.
$ErrorActionPreference = 'Stop'
$test = $env:PEAK_TEST_ORDNER
$ordner = if ($test) { $test } else { Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Peak and Pedal Schluessel' }
$datei = Join-Path $ordner 'peak-and-pedal.p12'
$zettel = Join-Path $ordner 'Passwort.txt'
if (Test-Path $datei) { Write-Host "Es gibt schon einen Schluessel: $datei" -ForegroundColor Yellow; Write-Host 'Er wird weiter verwendet. Ein neuer wuerde alle Updates verhindern.' }
else {
  New-Item -ItemType Directory -Force -Path $ordner | Out-Null
  $zufall = New-Object byte[] 24; $rng = [Security.Cryptography.RandomNumberGenerator]::Create(); $rng.GetBytes($zufall); $rng.Dispose()
  $neu = -join ($zufall | ForEach-Object { $_.ToString('x2') })
  $rsa = [Security.Cryptography.RSA]::Create(); $rsa.KeySize = 4096
  $antrag = New-Object Security.Cryptography.X509Certificates.CertificateRequest('CN=Peak and Pedal', $rsa, [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $cert = $antrag.CreateSelfSigned([DateTimeOffset]::UtcNow.AddDays(-1), [DateTimeOffset]::UtcNow.AddYears(40))
  [IO.File]::WriteAllBytes($datei, $cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $neu))
  [IO.File]::WriteAllText($zettel, $neu)
  Write-Host "Fertig: $datei" -ForegroundColor Green
}
$passwort = [IO.File]::ReadAllText($zettel).Trim()
$inhalt = [Convert]::ToBase64String([IO.File]::ReadAllBytes($datei))
$probe = New-Object Security.Cryptography.X509Certificates.X509Certificate2($datei, $passwort)
$sha = [Security.Cryptography.SHA256]::Create(); $finger = ($sha.ComputeHash($probe.RawData) | ForEach-Object { $_.ToString('X2') }) -join ':'
if (-not $probe.HasPrivateKey) { throw 'Der Schluessel laesst sich nicht lesen.' }
Write-Host "Fingerabdruck (SHA-256): $finger"
if ($test) { [IO.File]::WriteAllText((Join-Path $ordner 'base64.txt'), $inhalt); return }

$seite = 'https://github.com/FeierabendGespraeche/peakandpedal/settings/secrets/actions/new'
Write-Host ''
Write-Host 'SCHRITT 1 von 2' -ForegroundColor Cyan
Set-Clipboard -Value $inhalt; Start-Process $seite
Write-Host '  Name:    ANDROID_KEYSTORE_BASE64'
Write-Host '  Secret:  liegt in der Zwischenablage, mit Strg+V einfuegen, dann Add secret'
Read-Host 'Gespeichert? Enter druecken' | Out-Null
Write-Host ''
Write-Host 'SCHRITT 2 von 2' -ForegroundColor Cyan
Set-Clipboard -Value $passwort; Start-Process $seite
Write-Host '  Name:    ANDROID_KEYSTORE_PASSWORD'
Write-Host '  Secret:  liegt in der Zwischenablage, mit Strg+V einfuegen, dann Add secret'
Read-Host 'Gespeichert? Enter druecken' | Out-Null
Set-Clipboard -Value ' '
Write-Host ''
Write-Host 'Das war es. GitHub baut ab jetzt die echte App.' -ForegroundColor Green
Write-Host "WICHTIG: Den Ordner '$ordner' jetzt sichern, zum Beispiel auf einen USB-Stick." -ForegroundColor Yellow
Write-Host 'Ohne diese beiden Dateien kann niemand mehr ein Update bauen. Nie ins Repo legen und nie verschicken.'
Start-Process $ordner
