# Betrieb

Geheime Werte trägst du nur in GitHub ein: Repo öffnen, **Settings**, **Secrets and variables**, **Actions**, **New repository secret**. Nie in eine Datei im Repo.

## 1. Eigener Schlüssel für Android

Android nimmt Updates nur an, wenn sie mit demselben Schlüssel unterschrieben sind. Ein Mal auf einem Rechner mit Java:

```sh
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 upload.jks > upload.txt      # auf dem Mac: base64 -i upload.jks -o upload.txt
```

| Secret | Inhalt |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Inhalt von `upload.txt` |
| `ANDROID_KEYSTORE_PASSWORD` | Passwort der Datei |
| `ANDROID_KEY_ALIAS` | `upload` |
| `ANDROID_KEY_PASSWORD` | Passwort des Schlüssels |

Ab dem nächsten Lauf entstehen `peak-and-pedal.apk` (Handy) und `peak-and-pedal.aab` (Play Store). **Bewahre `upload.jks` und die Passwörter gut auf.** Ohne sie kann niemand mehr ein Update installieren. Vor dem Wechsel von der Test-App: Daten exportieren, Test-App löschen, neue App installieren, Daten einlesen.

## 2. iPhone über TestFlight

Braucht das Apple Developer Program. In App Store Connect unter **Users and Access**, **Integrations** einen API-Schlüssel mit der Rolle **Admin** anlegen.

| Secret | Inhalt |
|---|---|
| `APPLE_TEAM_ID` | Team-ID aus dem Developer-Konto |
| `APPLE_KEY_ID` | ID des Schlüssels |
| `APPLE_ISSUER_ID` | Issuer ID |
| `APPLE_KEY_P8` | Inhalt der `.p8`-Datei |

Dann **Actions**, **iPhone**, **Run workflow**, Haken bei TestFlight. Ohne Konto auf einem Mac mit Xcode 27: `npm ci && npm run sync && npx cap open ios`, eigenes Team wählen, HealthKit unter Signing & Capabilities entfernen, starten. Läuft 7 Tage.

macOS-Läufe zählen in privaten Repos zehnfach auf das Freikontingent. Der iPhone-Lauf startet deshalb nur bei Änderungen in `ios/` oder an den Paketen.

## 3. Hütten und Wasser aus einer eigenen Quelle

Ohne weiteres Zutun fragt jedes Handy die öffentlichen Overpass-Server. Das reicht für dich und einen Freundeskreis. Besser für mehr Leute ist ein gemeinsamer Datenstand, den GitHub jede Woche selbst baut:

1. Repo öffentlich machen oder GitHub Pro nutzen. GitHub Pages ist sonst nicht verfügbar.
2. **Settings**, **Pages**, Source: **GitHub Actions**.
3. Unter **Variables**: `FEED` = `an` und `FEED_URL` = `https://feierabendgespraeche.github.io/peakandpedal`
4. **Actions**, **Hütten und Wasser aktualisieren**, **Run workflow**. Danach die App neu bauen.

Welche Länder dabei sind, steht in `feed/gebiete.json`. Alle zusammen sind 392 Abfragen, das dauert mehrere Stunden. Für den Anfang reicht auch nur `AT`. Außerhalb davon fragt die App weiter Overpass. Fällt die eigene Quelle aus, ebenso.

## 4. Viele Nutzer

Die App hängt an freien Diensten. Bevor sie in einem Store für alle liegt:

| Dienst | Grenze | Lösung |
|---|---|---|
| Overpass | Limits gelten für die App als Ganzes | Abschnitt 3 |
| BRouter | freiwillig betriebener Server | vorher anfragen oder selbst betreiben (Docker) |
| Open-Meteo | frei nur ohne kommerzielle Nutzung | bei Werbung oder Verkauf: bezahlter Zugang |
| EOxCloudless (Satellitenbild) | frei nur ohne kommerzielle Nutzung | bei Werbung oder Verkauf: Lizenz von EOX |
| OpenFreeMap | höchstens 3.000 Kacheln und 50 MB je Offline-Gebiet, das hält die App ein | Spende oder eigener Server |
| Photon | Bitte um maßvolle Nutzung | selbst betreiben |

## 5. Strava, Garmin, Wahoo

**Strava** geht mit eigenem Zugang: auf strava.com/settings/api eine App anlegen (Strava verlangt dafür ein Abo), „Authorization Callback Domain“ auf `localhost` setzen, Client ID und Secret in der App unter Mehr, Geräte und Apps eintragen. Beides bleibt auf dem Handy. Für alle Nutzer mit einem gemeinsamen Zugang braucht es eine Freigabe durch Strava und einen kleinen Server.

**Garmin** verlangt die Aufnahme ins Garmin Connect Developer Program, **Wahoo** eine Freigabe der Cloud API. Beides vergeben die Firmen, meist nur an Unternehmen. Bis dahin: Routen als GPX teilen, Touren über Health Connect, Apple Health oder als FIT-Datei holen.

## 6. Neue Version

`version` in `package.json` und `MARKETING_VERSION` im Xcode-Projekt erhöhen, dann ein Tag setzen: `git tag v1.0.1 && git push --tags`. GitHub baut die App und legt sie unter **Releases** ab.
