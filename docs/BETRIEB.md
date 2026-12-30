# Betrieb

Geheime Werte trägst du nur in GitHub ein: Repo öffnen, **Settings**, **Secrets and variables**, **Actions**, **New repository secret**. Nie in eine Datei im Repo.

## 1. Eigener Schlüssel für Android

Jede Android-App ist unterschrieben, und Android nimmt ein Update nur mit derselben Unterschrift an. Mit deinem eigenen Schlüssel entsteht die fertige App „Peak & Pedal“ statt „Peak & Pedal Test“. Dieselbe App kann später in den Play Store. Das machst du **ein einziges Mal**, es dauert etwa drei Minuten.

**Auf Windows, ohne etwas zu installieren.** **PowerShell** öffnen, diese Zeile einfügen, Enter:

```powershell
irm https://raw.githubusercontent.com/FeierabendGespraeche/peakandpedal/main/android/schluessel-anlegen.ps1 | iex
```

Das [Skript](../android/schluessel-anlegen.ps1) erzeugt den Schlüssel auf deinem PC, öffnet zweimal die richtige Seite auf GitHub und legt jeweils den Wert in die Zwischenablage. Du gibst den Namen ein, drückst Strg+V und **Add secret**:

| Name | Inhalt |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | die Schlüsseldatei als Text |
| `ANDROID_KEYSTORE_PASSWORD` | das Passwort dazu |

Danach **Actions**, **Prüfen und Android**, **Run workflow**. Nach etwa 20 Minuten liegt die App hier, und dieser Link bleibt immer gleich:

**https://github.com/FeierabendGespraeche/peakandpedal/releases/latest/download/peak-and-pedal.apk**

> **Sichere den Ordner `Documents\Peak and Pedal Schluessel`**, zum Beispiel auf einen USB-Stick. Geht er verloren, kann niemand mehr ein Update für diese App bauen. Er gehört nie ins Repo und nie in eine Nachricht.

**Auf Mac oder Linux mit Java:** `keytool -genkeypair -keystore peak-and-pedal.p12 -storetype PKCS12 -alias peakandpedal -keyalg RSA -keysize 4096 -validity 14600`, dann `base64 -i peak-and-pedal.p12` als `ANDROID_KEYSTORE_BASE64` und das Passwort als `ANDROID_KEYSTORE_PASSWORD` eintragen.

**Von der Test-App umsteigen:** in der Test-App Mehr, Meine Daten, Alles exportieren. In der neuen App dieselbe Datei mit „Sicherung einlesen“ öffnen und das gewählte Passwort eingeben. Ältere ZIP-Sicherungen ohne Passwort liest die App weiterhin. Danach kannst du die Test-App löschen.

### Ab 2027: bei Google anmelden, damit die APK installierbar bleibt

Google führt gerade eine Entwicklerprüfung für Apps ein, die **nicht** aus dem Play Store kommen. Laut [Google](https://support.google.com/android-developer-console/answer/16561738?hl=en) gilt sie 2027 weltweit. Ohne Anmeldung lässt sich die APK dann nur noch über einen umständlichen Sonderweg mit Wartezeit installieren. Ein Datum für Österreich hat Google noch nicht genannt. Zwei Wege:

| | Für wen | Kosten |
|---|---|---|
| Konto „limited distribution“ in der Android Developer Console | bis zu 50 Geräte, ohne Ausweis | kostenlos |
| Volles Konto | beliebig viele Geräte, mit Ausweisprüfung | 25 USD |

Anmelden musst du dort die App-ID `at.feierabendgespraeche.peakandpedal` mit dem Fingerabdruck deines Schlüssels. Den zeigt das Skript an, auch bei einem zweiten Aufruf.

### Später in den Play Store

Der Lauf legt neben der APK auch `peak-and-pedal.aab` ab, sobald `rechtliches.json` ausgefüllt ist. Sie liegt im Lauf unter **Artifacts**, Datei **android**. Hinterlege beim ersten Hochladen **deinen eigenen Schlüssel** als App-Signaturschlüssel: Play Console, **Protected with Play**, **Play Store distribution**, **Go to Play app signing**, **Change the app signing key**, dann die Anleitung für eine Kopie des eigenen Schlüssels. Lässt du Google einen neuen erzeugen, haben Play-Version und GitHub-Version verschiedene Unterschriften. Dann kann niemand von der einen auf die andere wechseln, ohne die App zu löschen.

## 2. iPhone über den App Store

Die App geht direkt in den App Store, ohne TestFlight. Nach der Prüfung läuft sie dauerhaft wie jede andere App. Einen Mac brauchst du nicht, GitHub baut und lädt hoch. **Jeder Klick der Reihe nach: [store/APP-STORE-CONNECT.md](../store/APP-STORE-CONNECT.md).**

**Zugang für GitHub.** In App Store Connect unter **Users and Access**, **Integrations**, **App Store Connect API** einen Schlüssel mit der Rolle **Admin** anlegen. Die Datei lässt sich nur einmal laden.

| Secret | Inhalt |
|---|---|
| `APPLE_TEAM_ID` | Team ID, auf developer.apple.com/account unter **Membership details** |
| `APPLE_KEY_ID` | Key ID des Schlüssels |
| `APPLE_ISSUER_ID` | Issuer ID, steht über der Liste der Schlüssel |
| `APPLE_KEY_P8` | ganzer Inhalt der `.p8`-Datei, mit den Zeilen BEGIN und END |

Liegt die Website nicht auf GitHub Pages, dazu unter **Variables** `WEBSITE_URL` mit ihrer Adresse, ohne Schrägstrich am Ende.

**Hochladen.** **Actions**, **iPhone**, **Run workflow**, Haken bei „Signieren und zu App Store Connect laden“. Der Lauf legt bei Apple die App-ID mit HealthKit an, signiert die App und lädt sie samt Texten, Links und Bildern hoch. Beim ersten Mal hält er nach der App-ID an, weil du die App in App Store Connect selbst anlegen musst. Das Zertifikat entsteht für jeden Lauf neu und wird danach gelöscht. Die App im Store läuft davon unabhängig weiter.

Eingereicht wird nichts von allein. **Submit for Review** klickst du selbst.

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

`version` in `package.json` erhöhen und die Neuerungen in `release_notes.txt` und `changelogs/default.txt` eintragen. Fürs iPhone den Lauf „iPhone“ mit Haken starten und in App Store Connect einreichen. Für Android ist nichts weiter zu tun: Jede Änderung im Zweig `main` legt die neue App unter **Releases** ab, sobald alle Prüfungen bestanden sind.

## Format der Sicherung

Die Datei `peak-and-pedal-DATUM.ppbackup` ist mit AES-256-GCM verschlüsselt. Der Schlüssel entsteht aus dem Passwort (als UTF-8, NFKC) mit PBKDF2-SHA-256.

| Bytes | Inhalt |
|---|---|
| 0–7 | `PPBACKUP` |
| 8 | Version, zurzeit 1 |
| 9–12 | Runden für PBKDF2, big endian, zurzeit 600 000 |
| 13–28 | Salt |
| 29–40 | Nonce |
| ab 41 | verschlüsselte ZIP-Datei, die letzten 16 Bytes sind der Prüfwert |

Die ersten 41 Bytes sind als Zusatzdaten mitgeprüft. In der ZIP-Datei liegen `data.json`, `touren/*.gpx`, `routen/*.gpx` und `fotos/*.jpg`. Ohne Passwort gibt es keinen Weg hinein. Der Code dazu steht in `src/lib/seal.ts`.

## Welche Orte die App zeigt

Die Regeln stehen in `src/data/places.ts`. Wer sie ändert, erhöht dort `RULES`. Dann holt jedes Handy die gespeicherten Orte einmal neu.

Zu Hütten, Notunterkünften, Wasser, Essen, Gipfeln, Aussicht, Haltestellen und Hilfe kommen seit Dezember 2026: WC und Duschen, Camping-, Picknick- und Feuerplätze, Radwerkstätten, Luftpumpen und E-Bike-Ladestationen, Wasserfälle, Höhlen, Badeplätze und Klettersteige, Wegweiser und Infostellen, Pässe, Bäckereien und Rettungstreffpunkte. Damit die Karte lesbar bleibt, erscheinen WCs erst ab Zoom 13, Wegweiser und Rettungstreffpunkte ab 14,5.

- **Notunterkunft:** Biwaks und unbewirtschaftete Hütten, offene Unterstände, Wetterschutz, Felsdächer und Winterräume, auch wenn nur der Name darauf hinweist (Bivacco, Refuge non gardé, Refugio libre, Útulňa, Autiotupa, Raststuga …). Bewirtschaftete Hütten mit Winterraum bleiben sichtbar, wenn nur „Notunterkunft“ eingeschaltet ist. Privates, Gesperrtes und Ruinen fehlen absichtlich.
- **Wasser:** Trinkwasserstellen, Trinkbrunnen, Quellen, Wasserhähne, Tränken, Pumpen und Toiletten mit Trinkwasser. Nur ausdrücklich als Trinkwasser Eingetragenes heißt auch so, sonst steht „vor dem Trinken filtern“ dabei.
- **Prüfen:** Actions, **Orte prüfen**, Run workflow. Der Lauf zeigt je Land, was OpenStreetMap kennt, was die App zeigt und was fehlt.

Jeder Ort hat ein Bild. Sofort erscheint eine Zeichnung (`src/ui/art.ts`), gekennzeichnet als Symbolbild. Dann sucht die App ein echtes Foto. Gibt es keines, bekommen Gipfel und Aussichtspunkte eine 3D-Ansicht aus Gelände und Luftbild (`src/map/scene.ts`). Fotos lädt die App erst, wenn jemand einen Ort antippt (`src/data/photo.ts`), in dieser Reihenfolge: Wikimedia Commons, das Vorschaubild der eigenen Website des Ortes, ein Straßenfoto von Panoramax, zuletzt eines von Mapillary. `scripts/pruefe-bilder.mjs` misst, wie viele Orte wirklich eines bekommen. Stand Dezember 2026: Hütten rund 60 %, Gipfel 50 %, Essen und Läden 30 %, Hilfe 23 %, Wasser 11 %.

**Mapillary** gehört zu Meta. Die App fragt deshalb nie selbst dort an, sondern über einen Vermittler bei Cloudflare (`server/bilder`). Meta bekommt nur die Koordinaten des Ortes und die Adresse von Cloudflare. Der Vermittler speichert und protokolliert nichts.

| Secret | Inhalt |
|---|---|
| `MAPILLARY_TOKEN` | Client Token von mapillary.com/dashboard/developers (App mit READ anlegen, Website und Redirect URL: Adresse der App-Website) |
| `CLOUDFLARE_API_TOKEN` | Cloudflare-Token, der nur Workers bearbeiten darf |

Der Lauf **Bilder-Vermittler** richtet ihn ein, auch nach jeder Änderung an `server/`. Kostenlos sind 100.000 Anfragen am Tag, danach fehlen bis Mitternacht (UTC) nur diese Bilder.

## Neue Länder

Kommt ein Land dazu, gehören immer alle Teile zusammen: Umriss (`src/data/laender.json`, für Küstenländer mit `scripts/laender-kueste.py`), geprüfte Notrufnummern (`src/data/land.ts`), Luftbild, falls frei, und **die Landessprache in der Sprachauswahl**, wenn sie noch fehlt: `src/i18n/<Sprache>.ts`, Rechtstexte unter `docs/recht/<Sprache>/`, iPhone-Texte unter `ios/App/App/<Sprache>.lproj`.

## Lawinenlage

`src/data/avalanche.ts` zeigt einen Auszug aus amtlichen Berichten, aber nur aus Quellen mit gelesener offener Lizenz: SLF, lawinen.report (Tirol, Kärnten, Südtirol, Trentino), lawinen-warnung.eu (Vorarlberg), varsom.no (Norwegen, NLOD). Norwegen bittet darum, nichts nach eigenem Ermessen wegzulassen, deshalb stehen dort Hauptaussage, alle Probleme und alle Ratschläge im Wortlaut. Abgelaufene Berichte erscheinen nie. Anderswo steht im Winter nur ein Link. Die Regionsgrenzen erzeugt `scripts/lawinenregionen.mjs`.

## Luftbilder

Die Quellen stehen in `src/map/aerial.ts`, je Land und je deutschem Bundesland. Liegt eine Kachel an einer Grenze, füllt die App leere Stellen aus dem Nachbarland, zuletzt mit dem Satellitenbild. Die Quellenangabe auf der Karte nennt nur, was gerade zu sehen ist. Nordrhein-Westfalen und Sachsen-Anhalt fehlen, weil ihre Server aus dem Prüflauf nicht antworten.

## Dienste mit Schlüssel

Der Vermittler (`server/bilder`) hält die Schlüssel, die App kennt keinen davon. Sie liegen als Secrets im Repo und kommen beim Lauf „Bilder-Vermittler“ zu Cloudflare.

| Secret | Wofür | Läuft ab |
|---|---|---|
| `METEOFRANCE_KEY` | Lawinenlage Frankreich, `/lawine/fr/<Massiv>` | nach der gewählten Dauer, höchstens drei Jahre |
| `MML_KEY` | Karte und Luftbild Finnland, `/karte/fi`, `/luft/fi` | nein |
| `DATAFORDELER_KEY` | Karte und Luftbild Dänemark, `/karte/dk`, `/luft/dk` | nach zwei Jahren |
| `SPATIALHUB_KEY` | Core Paths Schottland, nur im Wochenlauf „Website und Daten“ | nein, Konto nach 15 Monaten ohne Nutzung |
| `AEMET_KEY` | Bergwetter Spanien | nein |

Nach einem Wechsel den Lauf „Bilder-Vermittler“ von Hand starten. Fällt ein Dienst aus, zeigt die App ihre eigene Karte, das Satellitenbild oder den Link zum amtlichen Lawinenbericht. Das französische Bulletin erscheint in den Worten von Météo-France; das Handy sucht sein Massiv selbst (`src/data/lawine-fr.json`) und schickt nur dessen Nummer.

## Hindernisse auf der Route

BRouter nennt zu jedem Stück der Route die Angaben aus OpenStreetMap. `parseBrouter` liest daraus Umlaufsperren, Zauntritte, enge Tore, Gatter, Stufen, Schiebestrecken und Furten. Für Räder zeigt die Planung alle, zu Fuß nur Furten. Dafür fragt die App keinen weiteren Dienst. Bei importierten Strecken und fertigen Wegen fehlen die Angaben.

## Amtliche Karten

`src/map/official.ts` zeigt als eigenen Kartenstil „Amtlich“ die topografischen Karten der Vermessungsämter: Österreich (ÖK50, BEV), Schweiz und Liechtenstein (Landeskarte), Deutschland (TopPlusOpen, in Bayern aus der Nähe die DTK25), Frankreich (Plan IGN), Spanien (MTN), Norwegen, Finnland, Dänemark (DTK25), Tschechien (ZTM), USA (USGS Topo) und Kanada (Toporama). Das Bild liegt über der eigenen Karte. Wo ein Land keine freie Karte hat oder gerade kein Netz da ist, bleibt deshalb die eigene Karte sichtbar.

- Der Stil steht auf der Karte nur zur Wahl, wo es eine amtliche Karte gibt.
- Bayern, Norwegen, Dänemark und Tschechien lassen das Ausland weiß. `beyond` findet solche Flächen am Rand, dort kommt die Karte des Nachbarn oder die eigene hin.
- Österreich und die USA zeichnen nur bis Zoom 16. Näher heran vergrößert die App das letzte Bild.
- Offline-Gebiete enthalten nur die eigene Karte. Norwegische Bilder speichert die App gar nicht, weil Kartverket für Kopien eine eigene Erlaubnis verlangt. Von den übrigen bleiben höchstens 700 Bilder auf dem Gerät.

## Wetterwarnungen und Hüttendaten

`src/data/warnings.ts` zeigt amtliche Warnungen für die USA (National Weather Service) und Kanada (Environment and Climate Change Canada) im Originaltext, denn Kanada erlaubt keine Änderung am Inhalt. Österreich kommt direkt von GeoSphere Austria; deren Warnungen gelten nur für den Dauersiedlungsraum, das steht deshalb immer dabei. Norwegen (MET Norway) möchte, dass Apps über einen eigenen Server fragen: Der Vermittler (`server/bilder`, Adresse `/warn/no`) holt die Liste für das ganze Land höchstens alle zehn Minuten, das Handy sucht seinen Ort selbst heraus. Deutschland kommt direkt vom Deutschen Wetterdienst (GeoServer, je Gemeinde, nur auf Deutsch, Lizenz GeoNutzV mit Quellenangabe). Das übrige Europa kommt über denselben Vermittler (`/warn/<land>`) von MeteoAlarm. Deren Bedingungen (gelesen am 29.12.2026, https://www.meteoalarm.org/en/live/page/terms-and-conditions): Name des Wetterdienstes, Ausgabezeit, Link auf meteoalarm.org und der Hinweis auf Verzögerungen müssen dabeistehen, und keine Warnung darf mehr als zehn Minuten hinterherhinken, deshalb die kurzen Speicherzeiten. Der Vermittler lässt grüne, abgelaufene und durch neuere ersetzte Meldungen weg. Manche Länder schicken Umrisse mit (CH, SI, GB, SE, AD), die anderen nur Codes von Regionen. Deren Umrisse liegen je Land in `src/data/warn/` und werden erst bei Bedarf geladen. MeteoAlarms eigene Umrisse dürfen nicht weitergegeben werden (Abschnitt 4 der Bedingungen), deshalb baut `scripts/warnregionen.py` sie aus freien Quellen nach: Natural Earth, ČÚZK, Statistikamt Finnland, AEMET und OpenStreetMap (`sk.json` und `pl.json` stehen darum unter der ODbL). Wo die freien Bezirke gröber sind (Serbien, Bosnien, Dänemark), zeigt die App lieber die Warnungen beider Regionen. Es fehlen: Niederlande (die Liste hat 40 MB, zu viel für den Vermittler), Monaco und San Marino. Nicht eingebaut sind die automatischen Gewitterwarnungen von GeoSphere (`getGewitterAuto`): Was die Stufen bedeuten, ist nirgends beschrieben. Ein Land dazunehmen heißt: Lizenz lesen, `parse…` schreiben, `FROM` ergänzen, Datenschutztexte nachziehen. `src/data/refuges.ts` holt für Hütten und Unterstände in Frankreich, Italien, der Schweiz, Spanien und Andorra Ofen, Decken, Wasser und Zustand von refuges.info (CC BY-SA 2.0). `src/data/doc.ts` holt für Hütten und Campingplätze in Neuseeland die Ausstattung vom Department of Conservation.

## Markierte Wege

Markierte Wege kommen aus OpenStreetMap (`src/data/trails.ts`). Viele haben dort keinen Namen, in der Schweiz rund zwei Drittel. `nameOf` baut dann einen aus Nummer, Start und Ziel, etwa „712, Bettlerstein – Hütte“. Wege ganz ohne Angaben fehlen in der Liste.

In den USA, Kanada und Neuseeland sind die meisten Wanderwege in OpenStreetMap keine Routen, nur Pfade mit Namen. `src/data/named.ts` fasst dort gleichnamige Pfade, die sich berühren, zu einem Weg zusammen. Kletterzustiege, gesperrte Wege, Skispuren und sehr schwere alpine Pfade bleiben weg. Reicht ein Weg weit über den Kartenausschnitt hinaus, steht in der Liste keine Länge; beim Öffnen folgt die App dem Namen bis zum Ende.

In Irland kommt das National Trails Register dazu (`src/data/ireland.ts`, Sport Ireland, CC BY 4.0). `join` vergleicht Name, Länge und Sportart: Kennen beide einen Weg, erscheint er einmal, mit dem Verlauf aus OpenStreetMap und den Hinweisen aus dem Register. Antwortet der Dienst nicht, bleibt die Liste aus OpenStreetMap.

Für Schweden (Naturvårdsverket, CC0), Schottland (Core Paths, Open Government Licence) und den Nationalpark Écrins (Licence Ouverte 2.0) baut `scripts/build-wege.mjs` einmal pro Woche kleine Dateien, eine je Gradfeld. Der Lauf „Website und Daten“ legt sie unter `/wege` auf die Website, die App lädt nur die Felder im Kartenausschnitt. Schwedische Wege, die zu mehr als drei Vierteln auf einer Route aus OpenStreetMap liegen, fallen dabei heraus. Scheitert der Bau, bleibt der alte Stand online. Neue Quellen kommen dort als weiterer Block dazu und in `MAKERS` in `src/data/official.ts`.

Geprüft und nicht eingebaut: die norwegische Turrutebasen (steht zum größten Teil schon in OpenStreetMap, der Dienst ist für das Handy zu langsam). Die Wegedaten von USGS und US Forest Service enthalten viele Bruchstücke ohne Namen und dieselben Wege in anderer Schreibweise. Der Dienst von Parks Canada ist nur vorläufig und wird ersetzt. Der Open Data Hub Südtirol gibt unter CC0 nur Skipisten und Lifte mit Verlauf heraus, keine Wanderungen.

Māori: Kein Handy hat eine Māori-Stimme. Ansagen kommen dann auf Englisch (`spoken`, `voice` in `src/lib/i18n.ts`).
