<img src="public/icon.svg" width="96" alt="">

# Peak & Pedal

Outdoor-App für Android und iPhone: wandern, laufen, Rad fahren. Karte, Planung, Navigation, Notfallseite und ein Rückblick, in dem deine Fotos dort liegen, wo du sie gemacht hast. Ohne Konto, ohne Werbung. Alle Daten bleiben auf dem Handy.

[Installieren](#installieren) · [Funktionen](#funktionen) · [Was wo gespeichert wird](#was-wo-gespeichert-wird) · [Entwickeln](#entwickeln) · [In die Stores](store/NICHT-GELISTET.md)

## Wo sie funktioniert

Österreich, Deutschland, Schweiz, Italien, Frankreich, Slowenien, Kroatien, Tschechien, Polen, Spanien und Portugal. Karte, Wege, Hütten, Routenplanung, Suche und Wetter kommen aus weltweiten Quellen und gehen auch darüber hinaus. Notrufnummern sind zusätzlich für Liechtenstein, die Slowakei, Ungarn und einige andere Nachbarn hinterlegt.

<p>
<img src="docs/bilder/karte.jpg" width="180" alt="Karte mit Hütten und Wegen">
<img src="docs/bilder/planen.jpg" width="180" alt="Route mit Höhenprofil">
<img src="docs/bilder/rueckblick.jpg" width="180" alt="Rückblick mit Fotos auf der Karte">
<img src="docs/bilder/flug.jpg" width="180" alt="3D-Flug mit Foto">
</p>

Tour, Puls und Fotos in den Bildern sind Beispiele.

## Installieren

**Android.** Oben auf **Actions**, den neuesten grünen Lauf von „Prüfen und Android“ öffnen und unten **android** laden. In der ZIP liegt `peak-and-pedal-test.apk`. Aufs Handy schicken, öffnen und die Installation erlauben. Android 8 oder neuer.

> Diese Test-App bekommt bei jedem Lauf einen neuen Schlüssel. Ein Update darüber zu installieren geht erst, wenn du einmal einen eigenen Schlüssel hinterlegt hast: [docs/BETRIEB.md](docs/BETRIEB.md#1-eigener-schlüssel-für-android). Bis dahin vor jedem Update unter Mehr, Meine Daten alles exportieren.

**iPhone.** Apple erlaubt keine Installation direkt aus GitHub. Der Weg führt über TestFlight und braucht das Apple Developer Program: [docs/BETRIEB.md](docs/BETRIEB.md#2-iphone-über-testflight). Auf einem Mac geht es auch ohne, dann läuft die App jeweils 7 Tage. iOS 16 oder neuer.

**Andere Leute.** Solange dieses Repo privat ist, sehen nur eingeladene Personen die Downloads. Die APK-Datei selbst kannst du jedem schicken.

## Funktionen

| | |
|---|---|
| **Karte** | Wege, Höhenlinien, Relief, Hütten, Notunterkünfte, Wasser, Essen, Haltestellen, Gipfel. Vier Kartenstile und 3D-Gelände. Umschalten zwischen zu Fuß und Rad. |
| **Planen** | Auf die Karte tippen oder eine Hütte wählen. Höhenprofil, Gehzeit, Schwierigkeit, Untergrund, Lücken ohne Wasser oder Einkehr, Wetter für die Zeit unterwegs. Markierte Wege in der Nähe. |
| **Unterwegs** | Aufzeichnung auch bei gesperrtem Handy, Ansagen beim Abbiegen, Alarm neben dem Weg, automatische Pausen. Nach einem Absturz geht die Tour weiter. |
| **Notfall** | Die richtigen Notrufnummern für das Land, in dem du gerade bist, auch ohne Empfang erkannt. Koordinaten zum Vorlesen, Standort per SMS, alpines Notsignal, nächste Unterkünfte. |
| **Rückblick** | Karte mit Fotos und Rasten, dann Statistik, dann Bilder. „Karte aufrichten“ stellt die Karte als 3D-Gelände auf, beim Scrollen fliegst du die Tour nach. |
| **Import und Teilen** | GPX, FIT, TCX, KML und KMZ aus jeder App. Teilen als GPX oder Bild, Start und Ziel auf Wunsch verborgen. |
| **Geräte** | Apple Health und Health Connect liefern Puls und Trainings von Garmin, WHOOP, Fitbit, Polar, Suunto, COROS, Oura und anderen, soweit deren App dort einträgt. Strava mit eigenem API-Zugang. |
| **Offline** | Gebiet oder ganze Route laden: Karte, Gelände, Hütten, Wasser. |
| **Einstellungen** | Metrisch oder imperial, °C oder °F, Tempo, Koordinaten, hell oder dunkel, Schriftgröße, Deutsch oder Englisch. |

## Was wo gespeichert wird

Jedes Handy hat seinen eigenen Speicher. Es gibt keinen Server, auf dem Touren zusammenlaufen. **Mehr, Meine Daten, Alles exportieren** erstellt eine ZIP-Datei mit lesbaren GPX-Dateien, Fotos und Einstellungen. Auf einem anderen Gerät eingelesen, ist alles wieder da. Zweimal einlesen erzeugt nichts doppelt.

**Aktuell bleiben die Inhalte von selbst.** Hütten, Wasser und Einkehr kommen aus OpenStreetMap und werden nach sieben Tagen neu geladen, gespeicherte Karten nach dreißig Tagen, das Wetter stündlich. Freie Betten und Öffnungszeiten stehen dort nicht verlässlich. Deshalb zeigt die App die Telefonnummer.

## Grenzen

- Garmin und Wahoo geben ihre direkte Schnittstelle nur geprüften Firmen. Bis dahin läuft der Austausch über Health Connect, Apple Health und Dateien.
- Overpass, BRouter und Open-Meteo sind freie Dienste für kleine Nutzerzahlen. Was vor einer großen Veröffentlichung zu tun ist, steht in [docs/BETRIEB.md](docs/BETRIEB.md#4-viele-nutzer).
- Scharfe Luftbilder gibt es für Österreich, die Schweiz, Frankreich und Spanien. Anderswo zeigt die App ein Satellitenbild, das weniger Details hat.
- Die App ersetzt am Berg weder Karte noch Erfahrung.

## Entwickeln

Node 24 oder neuer.

```sh
npm ci
npm run dev          # im Browser
npm run check        # Typen, Unit-Tests, Build
npm run e2e -- --project app   # Browser-Tests
npm run sync         # in die Android- und iPhone-Projekte übernehmen
```

| Ordner | Inhalt |
|---|---|
| `src/screens` | Bildschirme |
| `src/rec` | Aufzeichnung, Navigation, Fotos, 3D-Flug |
| `src/data` | Hütten, Routen, Wetter, Suche, Health, Strava |
| `src/map` | Karte, Kartenstile, Offline-Speicher |
| `src/lib` | Geometrie, Dateiformate, Datenbank, Sicherung, Einheiten |
| `android`, `ios` | Native Projekte (Capacitor) |
| `docs/recht` | Datenschutz, Nutzungsbedingungen, Impressum, Hilfe. Daraus entstehen die Seiten in der App und die Website |
| `store` | Texte, Bilder und Angaben für Google Play und den App Store |

## Quellen

Karte © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende (ODbL), [OpenFreeMap](https://openfreemap.org), [OpenMapTiles](https://www.openmaptiles.org/). Gelände [Mapterhorn](https://mapterhorn.com/attribution). Luftbild [basemap.at](https://basemap.at) (CC BY 4.0), © [swisstopo](https://www.swisstopo.admin.ch), © [IGN France](https://www.ign.fr), PNOA CC BY 4.0 [scne.es](https://www.scne.es), [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2020, CC BY-NC-SA 4.0). Ländergrenzen [Natural Earth](https://www.naturalearthdata.com). Routen [BRouter](https://brouter.de). Wetter [Open-Meteo](https://open-meteo.com) (CC BY 4.0). Suche [Photon](https://photon.komoot.io). Die Lizenzen aller verwendeten Bibliotheken stehen in [docs/licences.txt](docs/licences.txt).
