<img src="public/icon.svg" width="96" alt="">

# Peak & Pedal

Outdoor-App für Android und iPhone: wandern, laufen, Rad fahren. Karte, Planung, Navigation, Notfallseite und ein Rückblick, in dem deine Fotos dort liegen, wo du sie gemacht hast. Ohne Konto, ohne Werbung. Alle Daten bleiben auf dem Handy.

[Installieren](#installieren) · [Funktionen](#funktionen) · [Was wo gespeichert wird](#was-wo-gespeichert-wird) · [Entwickeln](#entwickeln) · [In die Stores](store/ANLEITUNG.md)

## Wo sie funktioniert

Österreich, Deutschland, Schweiz, Italien, Frankreich, Slowenien, Kroatien, Tschechien, Polen, Spanien, Portugal, Norwegen, Schweden, Finnland, Dänemark, Großbritannien, Irland, USA, Kanada und Neuseeland. Karte, Wege, Hütten, Routenplanung, Suche und Wetter kommen aus weltweiten Quellen und gehen auch darüber hinaus. Notrufnummern sind zusätzlich für Liechtenstein, die Slowakei, Ungarn und einige andere Nachbarn hinterlegt.

<p>
<img src="docs/bilder/karte.jpg" width="180" alt="Karte mit Hütten und Wegen">
<img src="docs/bilder/planen.jpg" width="180" alt="Route mit Höhenprofil">
<img src="docs/bilder/rueckblick.jpg" width="180" alt="Rückblick mit Fotos auf der Karte">
<img src="docs/bilder/flug.jpg" width="180" alt="3D-Flug mit Foto">
</p>

Tour, Puls und Fotos in den Bildern sind Beispiele.

## Installieren

**Android.** [**peak-and-pedal.apk laden**](https://github.com/FeierabendGespraeche/peakandpedal/releases/latest/download/peak-and-pedal.apk), auf dem Handy öffnen und die Installation erlauben. Android 8 oder neuer, keine Anmeldung nötig. Neue Versionen einfach darüber installieren, deine Touren bleiben.

Geht der Link noch nicht, fehlt der eigene Schlüssel: [einmalig in drei Minuten](docs/BETRIEB.md#1-eigener-schlüssel-für-android). Bis dahin gibt es die [Test-App](https://github.com/FeierabendGespraeche/peakandpedal/releases/tag/test-app). Sie kann dasselbe, heißt „Peak & Pedal Test“ und hat einen eigenen Speicher. Dieselbe App kann später auch in den [Play Store](docs/BETRIEB.md#später-in-den-play-store).

**iPhone.** Die App kommt aus dem App Store, auf Wunsch „nicht gelistet“ und nur über einen Link zu finden: [Schritt für Schritt](store/APP-STORE-CONNECT.md). iOS 16 oder neuer.

## Funktionen

| | |
|---|---|
| **Karte** | Wege, Höhenlinien, Relief, Hütten, Notunterkünfte, Wasser, Essen, Haltestellen, Gipfel und Pässe, dazu WC, Camping, Radwerkstätten, Wasserfälle, Klettersteige, Wegweiser und Rettungstreffpunkte. Vier Kartenstile und 3D-Gelände. Umschalten zwischen zu Fuß und Rad. |
| **Planen** | Auf die Karte tippen oder eine Hütte wählen. Höhenprofil, Gehzeit, Schwierigkeit, Untergrund, Lücken ohne Wasser oder Einkehr, Wetter für die Zeit unterwegs. Im Winter die amtliche Lawinengefahr (Schweiz, Liechtenstein, Tirol, Vorarlberg, Kärnten, Südtirol, Trentino, Norwegen), sonst ein Link zum Lawinenwarndienst. In den USA und Kanada amtliche Wetterwarnungen im Originaltext. Der Untergrund steht als Linienart auf der Karte: durchgezogen Asphalt, gestrichelt Schotter, gepunktet Pfad. Das Höhenprofil ist nach Steigung gefärbt. Markierte Wege in der Nähe mit Sportart, Länge, Höhenmetern und Dauer. |
| **Unterwegs** | Aufzeichnung auch bei gesperrtem Handy, Ansagen beim Abbiegen, Alarm neben dem Weg, automatische Pausen. Nach einem Absturz geht die Tour weiter. |
| **Notfall** | Die richtigen Notrufnummern für das Land, in dem du gerade bist, auch ohne Empfang erkannt. Koordinaten zum Vorlesen, Standort per SMS, alpines Notsignal, nächste Unterkünfte. |
| **Rückblick** | Karte mit Fotos und Rasten, dann Statistik, dann Bilder. „Karte aufrichten“ stellt die Karte als 3D-Gelände auf, beim Scrollen fliegst du die Tour nach. |
| **Import und Teilen** | GPX, FIT, TCX, KML und KMZ aus jeder App. Teilen als GPX oder Bild, Start und Ziel auf Wunsch verborgen. |
| **Geräte** | Apple Health und Health Connect liefern Puls und Trainings von Garmin, WHOOP, Fitbit, Polar, Suunto, COROS, Oura und anderen, soweit deren App dort einträgt. Strava mit eigenem API-Zugang. |
| **Offline** | Gebiet oder ganze Route laden: Karte, Gelände, Hütten, Wasser. |
| **Einstellungen** | Metrisch oder imperial, °C oder °F, Tempo, Koordinaten, hell oder dunkel, Schriftgröße. 19 Sprachen: Deutsch, Englisch, Französisch, Italienisch, Spanisch, Portugiesisch, Niederländisch, Polnisch, Tschechisch, Slowakisch, Slowenisch, Kroatisch, Ungarisch, Türkisch, Dänisch, Schwedisch, Norwegisch, Finnisch, Māori. |

## Was wo gespeichert wird

Jedes Handy hat seinen eigenen Speicher. Es gibt keinen Server, auf dem Touren zusammenlaufen. **Mehr, Meine Daten, Alles exportieren** erstellt eine mit deinem Passwort verschlüsselte Datei (AES-256) mit Touren, Fotos und Einstellungen. Ohne das Passwort lässt sie sich nicht mehr öffnen. Auf einem anderen Gerät eingelesen, ist alles wieder da. Zweimal einlesen erzeugt nichts doppelt.

**Aktuell bleiben die Inhalte von selbst.** Hütten, Wasser und Einkehr kommen aus OpenStreetMap und werden nach sieben Tagen neu geladen, gespeicherte Karten nach dreißig Tagen, das Wetter stündlich. Freie Betten und Öffnungszeiten stehen dort nicht verlässlich. Deshalb zeigt die App die Telefonnummer.

## Grenzen

- Garmin und Wahoo geben ihre direkte Schnittstelle nur geprüften Firmen. Bis dahin läuft der Austausch über Health Connect, Apple Health und Dateien.
- Overpass, BRouter und Open-Meteo sind freie Dienste für kleine Nutzerzahlen. Was vor einer großen Veröffentlichung zu tun ist, steht in [docs/BETRIEB.md](docs/BETRIEB.md#4-viele-nutzer).
- Scharfe Luftbilder gibt es für Österreich, die Schweiz, Frankreich, Spanien, Tschechien, Slowenien, die USA und sechs deutsche Bundesländer (Bayern, Baden-Württemberg, Hessen, Sachsen, Rheinland-Pfalz, Niedersachsen). Anderswo zeigt die App ein Satellitenbild, das weniger Details hat.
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

Karte © [OpenStreetMap](https://www.openstreetmap.org/copyright)-Mitwirkende (ODbL), [OpenFreeMap](https://openfreemap.org), [OpenMapTiles](https://www.openmaptiles.org/). Gelände [Mapterhorn](https://mapterhorn.com/attribution). Lawinenlage [SLF](https://www.slf.ch), [lawinen.report](https://lawinen.report) und [lawinen-warnung.eu](https://lawinen-warnung.eu) (CC BY 4.0), [varsom.no](https://www.varsom.no) (NLOD), [Météo-France](https://meteofrance.com/meteo-montagne) (Licence Ouverte 2.0). Wetterwarnungen [GeoSphere Austria](https://data.hub.geosphere.at) und [MET Norway](https://www.met.no) (CC BY 4.0, Auszüge), [Deutscher Wetterdienst](https://www.dwd.de) (GeoNutzV), [EUMETNET – MeteoAlarm](https://meteoalarm.org), [National Weather Service](https://www.weather.gov) und [Environment and Climate Change Canada](https://weather.gc.ca). Hütten in Neuseeland [Department of Conservation](https://www.doc.govt.nz) (CC BY 3.0 NZ). Luftbild USA [USGS The National Map](https://www.usgs.gov/programs/national-geospatial-program/national-map). Hütten in Alpen und Pyrenäen [refuges.info](https://www.refuges.info) (CC BY-SA 2.0). Geprüfte Wege in Irland [Get Ireland Active - Sport Ireland 2023](https://data.gov.ie/dataset/getirelandactive_trailroutes) (CC BY 4.0), in Schweden [Naturvårdsverket](https://www.naturvardsverket.se) (CC0), in Schottland [Spatial Hub Scotland](https://data.spatialhub.scot/dataset/core_paths-is) (Open Government Licence), Touren im [Parc national des Écrins](https://www.ecrins-parcnational.fr) (Licence Ouverte 2.0). Weitere Luftbilder: [Provinz Bozen – Südtirol](https://geoportal.buergernetz.bz.it) (CC BY 4.0), [Bayerische Vermessungsverwaltung](https://www.geodaten.bayern.de), [LGL](https://www.lgl-bw.de), [HVBG](https://hvbg.hessen.de), [GeoSN](https://www.geosn.sachsen.de), [LVermGeoRP](https://lvermgeo.rlp.de), [LGLN](https://www.lgln.niedersachsen.de), [ČÚZK](https://www.cuzk.gov.cz), [GURS](https://www.e-prostor.gov.si). Luftbild [basemap.at](https://basemap.at) (CC BY 4.0), © [swisstopo](https://www.swisstopo.admin.ch), © [IGN France](https://www.ign.fr), PNOA CC BY 4.0 [scne.es](https://www.scne.es), [EOxCloudless](https://cloudless.eox.at) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2020, CC BY-NC-SA 4.0). Amtliche Karten: [BEV](https://www.bev.gv.at) (CC BY 4.0), © [swisstopo](https://www.swisstopo.admin.ch), © [BKG](https://www.bkg.bund.de) (dl-de/by-2-0, [Datenquellen](https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_topplusopen.html)), [Bayerische Vermessungsverwaltung](https://www.geodaten.bayern.de) (CC BY 4.0), © [IGN France](https://www.ign.fr) (Licence Ouverte 2.0), MTN CC BY 4.0 [ign.es](https://www.ign.es), © [Kartverket](https://www.kartverket.no) (CC BY 4.0), © [ČÚZK](https://www.cuzk.gov.cz) (CC BY 4.0), [Maanmittauslaitos](https://www.maanmittauslaitos.fi/en) (CC BY 4.0, auch Luftbild), DTK25 und GeoDanmark Ortofoto: Indeholder data fra [Klimadatastyrelsen](https://www.klimadatastyrelsen.dk), [USGS](https://www.usgs.gov/programs/national-geospatial-program/national-map), [Natural Resources Canada](https://natural-resources.canada.ca) (OGL Canada). Ländergrenzen [Natural Earth](https://www.naturalearthdata.com), Warnregionen auch [AEMET](https://www.aemet.es), [Statistics Finland](https://stat.fi) (CC BY 4.0), ČÚZK und OpenStreetMap. Routen [BRouter](https://brouter.de). Wetter [Open-Meteo](https://open-meteo.com) (CC BY 4.0). Suche [Photon](https://photon.komoot.io). Die Lizenzen aller verwendeten Bibliotheken stehen in [docs/licences.txt](docs/licences.txt).
