# In die Stores

**Die App soll offiziell in beiden Stores liegen, aber nicht auffindbar sein? Dann geh nach [NICHT-GELISTET.md](NICHT-GELISTET.md) vor.** Diese Seite hier beschreibt Texte, Bilder und Grundlagen für beide Wege.

Alles hier ist fertig zum Einfügen. Konten, Gebühren, Unterschriften und das Absenden kannst nur du übernehmen.

## Vorher einmal entscheiden

1. **App-ID.** Sie steht auf `at.feierabendgespraeche.peakandpedal` und lässt sich nach dem ersten Hochladen nie mehr ändern. Willst du eine andere, dann vorher in `capacitor.config.ts`, `android/app/build.gradle`, `strings.xml`, dem Java-Ordner und im Xcode-Projekt ersetzen.
2. **Name.** Ob „Peak & Pedal“ frei ist, habe ich nicht geprüft. Such vor dem Hochladen in beiden Stores und im Markenregister (EUIPO, Patentamt).
3. **Herausgeber.** Name, Anschrift und E-Mail in `rechtliches.json` eintragen. Sie erscheinen in Datenschutzerklärung, Bedingungen und Impressum.
4. **Website.** Beide Stores verlangen öffentliche Links für Datenschutz und Hilfe. So geht es: [NICHT-GELISTET.md](NICHT-GELISTET.md#2-website-online-stellen).

## Google Play

1. Konto anlegen (einmalig 25 USD, Ausweisprüfung). Neue private Konten müssen die App zuerst 14 Tage lang mit mindestens 12 Personen testen.
2. Eigenen Schlüssel hinterlegen: [docs/BETRIEB.md](../docs/BETRIEB.md#1-eigener-schlüssel-für-android). Danach liegt im Lauf „Prüfen und Android“ eine Datei `peak-and-pedal.aab`.
3. App anlegen, Texte aus `store/google-play` einfügen, Bilder aus dem Zweig `store-bilder` (`play-de`, `play-en`), Symbol und Titelbild aus `store/grafik`.
4. Fragebögen mit [ANGABEN.md](ANGABEN.md) ausfüllen.
5. `.aab` in den geschlossenen Test laden, Personen einladen, nach 14 Tagen die Veröffentlichung beantragen.

## App Store

1. Apple Developer Program (99 USD im Jahr).
2. In App Store Connect die App mit der App-ID anlegen und unter Identifiers **HealthKit** einschalten.
3. Schlüssel hinterlegen und „iPhone“ mit dem Haken bei TestFlight starten: [docs/BETRIEB.md](../docs/BETRIEB.md#2-iphone-über-testflight).
4. Texte aus `store/app-store`, Bilder `iphone-de`, `iphone-en` und `ipad-de`.
5. App-Datenschutz: „Es werden keine Daten erfasst“. Begründung in [ANGABEN.md](ANGABEN.md).

## Bilder

Der Lauf „Store-Bilder“ öffnet die App mit echten Karten und legt die Bilder im Zweig `store-bilder` ab. Tour, Puls und die sechs Fotos darin sind Beispiele, die Fotos sind am Computer entstanden. Tausch sie vor der Veröffentlichung gegen eigene in `e2e/fotos` und starte den Lauf neu.

## Vor dem Absenden selbst ausprobieren

- [ ] Eine echte Tour von mindestens zwei Stunden mit gesperrtem Handy, danach Strecke und Akku prüfen
- [ ] App während der Tour schließen und weitermachen
- [ ] Foto unterwegs, Foto aus der Galerie nachträglich
- [ ] Flugmodus mit geladenem Gebiet
- [ ] Notfallseite öffnen (die Nummern nicht zum Test anrufen)
- [ ] GPX aus Mail, Dateimanager und Komoot öffnen, GPX an Garmin Connect oder Wahoo teilen
- [ ] Health Connect oder Apple Health verbinden, Puls zu einer Tour holen
- [ ] Sicherung exportieren und auf einem zweiten Gerät einlesen
