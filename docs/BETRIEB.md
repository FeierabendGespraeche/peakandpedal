# Betrieb

Geheime Werte trägst du nur in GitHub ein: Repo öffnen, **Settings**, **Secrets and variables**, **Actions**, **New repository secret**. Nie in eine Datei im Repo.

## 1. Eigener Schlüssel für Android

Für die Test-App ist nichts zu tun, sie hat einen eigenen Schlüssel im Repo. Diesen Abschnitt brauchst du für den **Play Store**. Android nimmt Updates nur an, wenn sie mit demselben Schlüssel unterschrieben sind. Ein Mal auf einem Rechner mit Java:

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

Ab dem nächsten Lauf entstehen `peak-and-pedal.apk` (Handy) und `peak-and-pedal.aab` (Play Store). **Bewahre `upload.jks` und die Passwörter gut auf.** Ohne sie kann niemand mehr ein Update installieren. Willst du Touren aus der Test-App mitnehmen: dort exportieren und in der neuen App einlesen.

## 2. iPhone über den App Store

Die App geht direkt in den App Store, ohne TestFlight. Nach der Prüfung läuft sie dauerhaft wie jede andere App. Einen Mac brauchst du nicht, GitHub baut und lädt hoch. Die ganze Reihenfolge samt Antrag für „nicht gelistet“ steht in [store/NICHT-GELISTET.md](../store/NICHT-GELISTET.md#3-apple).

**Zugang für GitHub.** In App Store Connect unter **Users and Access**, **Integrations**, **App Store Connect API** einen Schlüssel mit der Rolle **Admin** anlegen. Die Datei lässt sich nur einmal laden.

| Secret | Inhalt |
|---|---|
| `APPLE_TEAM_ID` | Team ID, auf developer.apple.com/account unter **Membership details** |
| `APPLE_KEY_ID` | Key ID des Schlüssels |
| `APPLE_ISSUER_ID` | Issuer ID, steht über der Liste der Schlüssel |
| `APPLE_KEY_P8` | ganzer Inhalt der `.p8`-Datei, mit den Zeilen BEGIN und END |

Dazu unter **Variables**: `WEBSITE_URL`, die Adresse deiner Website ohne Schrägstrich am Ende.

**Hochladen.** **Actions**, **iPhone**, **Run workflow**, Haken bei „Signieren und zu App Store Connect laden“. Der Lauf legt bei Apple die App-ID mit HealthKit an, signiert die App und lädt sie samt Texten, Links und Bildern hoch. Beim ersten Mal hält er nach der App-ID an, weil du die App in App Store Connect selbst anlegen musst. Das Zertifikat entsteht für jeden Lauf neu und wird danach gelöscht. Die App im Store läuft davon unabhängig weiter.

Eingereicht wird nichts von allein. **Submit for Review** klickst du selbst.

macOS-Läufe zählen in privaten Repos zehnfach auf das Freikontingent. Der iPhone-Lauf startet deshalb nur bei Änderungen am iPhone-Teil oder von Hand.

## 3. Hütten und Wasser aus einer eigenen Quelle

Ohne weiteres Zutun fragt jedes Handy die öffentlichen Overpass-Server. Das reicht für dich und einen Freundeskreis. Besser für mehr Leute ist ein gemeinsamer Datenstand, den GitHub jede Woche selbst baut:

1. Website einschalten: [store/NICHT-GELISTET.md](../store/NICHT-GELISTET.md#2-website-online-stellen).
2. Unter **Variables**: `FEED` = `an` und `FEED_URL` = `https://feierabendgespraeche.github.io/peakandpedal`
3. **Actions**, **Website und Daten**, **Run workflow**. Danach die App neu bauen.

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

`version` in `package.json` erhöhen und die Neuerungen in `release_notes.txt` und `changelogs/default.txt` eintragen. Fürs iPhone den Lauf „iPhone“ mit Haken starten und in App Store Connect einreichen. Für Android ein Tag setzen: `git tag v1.0.1 && git push --tags`. GitHub baut die App und legt sie unter **Releases** ab.
