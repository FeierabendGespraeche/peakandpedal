# Offiziell im Store, aber nicht gelistet

Stand 27. Dezember 2026. Ich bin keine Anwältin und kein Anwalt: Die Rechtstexte sind sorgfältig auf diese App zugeschnitten, ersetzen aber keine Rechtsberatung. Lass sie prüfen, bevor viele Leute die App nutzen.

| | Apple | Google |
|---|---|---|
| Gibt es „nicht gelistet“? | Ja, als eigene Vertriebsart. Kein Eintrag in Suche, Kategorien oder Charts, nur per Link | Nein. Am nächsten kommt der **geschlossene Test** |
| Wer kann laden? | alle mit dem Link | Personen, die du per E-Mail oder Google-Gruppe einträgst |
| Prüfung durch den Store | ja, wie bei jeder App | ja |
| Extra-Schritt | Antrag bei Apple | keiner |
| Quelle | [developer.apple.com](https://developer.apple.com/support/unlisted-app-distribution/) | [Google-Play-Community](https://support.google.com/googleplay/android-developer/thread/296380214/unlisted-app-release?hl=en) |

## 1. Herausgeber eintragen

`rechtliches.json` auf GitHub öffnen, Stift, Name, Straße, Ort und E-Mail ausfüllen, speichern. Die Angaben erscheinen öffentlich in App und Website. Nimm am besten eine eigene E-Mail-Adresse für die App. Solange etwas fehlt, baut GitHub nur die Test-App und keine Store-Version.

## 2. Website online stellen

Beide Stores brauchen Links, die ohne Anmeldung aufgehen. Die Website ist fertig und entsteht bei jedem Lauf.

**Mit GitHub Pages:** geht bei privaten Repos nur mit einem bezahlten Plan, sonst muss das Repo öffentlich sein. **Settings**, **Pages**, Source **GitHub Actions**. Dann **Settings**, **Secrets and variables**, **Actions**, **Variables**: `WEBSITE` = `an`. Zuletzt **Actions**, **Website und Daten**, **Run workflow**.

**Ohne Pages:** im letzten Lauf „Prüfen und Android“ die Datei **website** laden und den Inhalt auf einen beliebigen Webspace legen.

| Feld im Store | Seite |
|---|---|
| Datenschutzerklärung | `…/datenschutz.html`, Englisch `…/privacy.html` |
| Support-URL (Apple) | `…/hilfe.html`, Englisch `…/support.html` |
| Lizenzvertrag (Apple, freiwillig) | Text aus `docs/recht/terms.md` |
| Website | `…/index.html` |

Die Seiten sagen Suchmaschinen, dass sie nicht aufgenommen werden wollen. Das passt zu einer nicht gelisteten App.

## 3. Apple

Kein TestFlight, kein Ablaufdatum. Die App geht durch die normale Prüfung und bleibt danach im Store.

**Solange dein Developer-Konto auf „Pending“ steht**, geht bei Apple noch nichts. Erledige inzwischen Schritt 1 und 2 und tausch die Beispielfotos ([Bilder](ANLEITUNG.md#bilder)).

**Sobald das Konto aktiv ist:**

1. Auf developer.apple.com/account und in App Store Connect unter **Business** offene Verträge annehmen. Für kostenlose Apps reicht der Vertrag für kostenlose Apps.
2. Händlerstatus nach dem Digital Services Act angeben. Eine kostenlose Hobby-App ohne Einnahmen ist in der Regel kein Händlerangebot. Als Händler würde Apple Anschrift, Telefon und E-Mail im Store zeigen. Die Entscheidung triffst du.
3. API-Schlüssel anlegen und mit `WEBSITE_URL` auf GitHub eintragen: [docs/BETRIEB.md](../docs/BETRIEB.md#2-iphone-über-den-app-store).
4. **Actions**, **iPhone**, **Run workflow**, Haken setzen. Der erste Lauf legt die App-ID an und hält dann mit einer Meldung an.
5. App Store Connect, **Apps**, Plus, **New App**: Plattform iOS, Name `Peak & Pedal`, Sprache **German**, Bundle ID **Peak and Pedal**, SKU `peakandpedal`, **Full Access**. Ist der Name vergeben, brauchst du einen Zusatz, zum Beispiel „Peak & Pedal Touren“, auch in `store/app-store/*/name.txt`.
6. Den Lauf noch einmal starten. App, Texte, Links, Bilder, Kategorie, Preis „kostenlos“ und Prüfnotiz landen in App Store Connect. Vertrieb auf **öffentlich** lassen, nicht auf privat.
7. In App Store Connect ergänzen: Build auswählen, Kontaktperson für die Prüfung, Altersfreigabe, App-Datenschutz und Länder. Die Antworten stehen in [ANGABEN.md](ANGABEN.md#apple).
8. **Submit for Review.** Die Freigabe steht schon auf „von Hand“.
9. Gleich danach den Antrag stellen: [developer.apple.com/contact/request/unlisted-app](https://developer.apple.com/contact/request/unlisted-app/). Vorher lehnt Apple ihn ab. Text zum Einfügen:
   > Peak & Pedal is a free outdoor app for hiking, running and cycling. It has no account, no ads and no purchases, and all data stays on the device. We want to share it by direct link with a limited group of friends, family and club members and do not want it to appear in search or charts. The app is final, not a beta, and has been submitted to App Review.
10. Warte auf die Zusage. Unter **Pricing and Availability** steht dann „Unlisted App“. **Erst jetzt freigeben**, sonst ist die App vorher öffentlich zu finden.

Danach verschickst du den gewöhnlichen App-Store-Link. Wer ihn hat, kann laden, auch wenn er weitergegeben wurde. Updates kommen automatisch und bleiben nicht gelistet.

## 4. Google

1. Konto, Schlüssel und Texte wie in [ANLEITUNG.md](ANLEITUNG.md#google-play).
2. Händlerstatus angeben: **Manage account**, **Account details**, **About you**. Google schreibt selbst, dass ein privates Hobby wahrscheinlich nicht als Händler zählt.
3. **Test and release**, **Testing**, **Closed testing**, Track anlegen. Unter **Testers** eine E-Mail-Liste oder eine Google-Gruppe wählen. Mit einer Gruppe fügst du später neue Leute hinzu, ohne die Play Console zu öffnen.
4. `.aab` hochladen, [ANGABEN.md](ANGABEN.md) für die Fragebögen nehmen, einreichen.
5. Den Teilnahme-Link verschicken: `https://play.google.com/apps/testing/at.feierabendgespraeche.peakandpedal`. Wer zusagt, lädt die App ganz normal aus Google Play und bekommt Updates.

Dabei kannst du bleiben. Die Regel „12 Personen, 14 Tage“ gilt erst, wenn du die App später für alle freigeben willst. Dann erscheint sie auch in der Suche.

## Vor dem Absenden

- [ ] `rechtliches.json` ausgefüllt, `npm run recht` meldet „vollständig“
- [ ] Links für Datenschutz und Hilfe in einem privaten Browserfenster geöffnet
- [ ] Eigene Fotos statt der Beispielbilder ([Bilder](ANLEITUNG.md#bilder))
- [ ] Liste [Vor dem Absenden selbst ausprobieren](ANLEITUNG.md#vor-dem-absenden-selbst-ausprobieren) durchgegangen
