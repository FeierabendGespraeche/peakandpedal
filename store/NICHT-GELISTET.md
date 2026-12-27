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

`rechtliches.json` auf GitHub öffnen, Stift, Name, Ort und E-Mail ausfüllen (die Straße kann leer bleiben, solange die App privat und nicht kommerziell ist), speichern. Die Angaben erscheinen öffentlich in App und Website. Nimm am besten eine eigene E-Mail-Adresse für die App. Solange etwas fehlt, baut GitHub keine Dateien für die Stores. Die App zum direkten Laden entsteht trotzdem.

## 2. Website online stellen

Beide Stores brauchen Links, die ohne Anmeldung aufgehen. Die Website ist fertig und entsteht bei jedem Lauf.

**Mit GitHub Pages:** [Settings, Pages](https://github.com/FeierabendGespraeche/peakandpedal/settings/pages) öffnen, unter **Source** **GitHub Actions** wählen. Dann **Actions**, **Website und Daten**, **Run workflow**. Danach erneuert sie sich bei jeder Textänderung selbst. Adresse: https://feierabendgespraeche.github.io/peakandpedal/

**Ohne Pages:** im letzten Lauf „Prüfen und Android“ die Datei **website** laden und den Inhalt auf einen beliebigen Webspace legen.

| Feld im Store | Seite |
|---|---|
| Datenschutzerklärung | `…/datenschutz.html`, Englisch `…/privacy.html` |
| Support-URL (Apple) | `…/hilfe.html`, Englisch `…/support.html` |
| Lizenzvertrag (Apple, freiwillig) | Text aus `docs/recht/terms.md` |
| Website | `…/index.html` |

Die Seiten sagen Suchmaschinen, dass sie nicht aufgenommen werden wollen. Das passt zu einer nicht gelisteten App.

## 3. Apple

Kein TestFlight, kein Ablaufdatum. Die App geht durch die normale Prüfung und bleibt danach im Store. Alle Schritte vom Konto bis zur Freigabe, mit allen Antworten für App Store Connect: **[APP-STORE-CONNECT.md](APP-STORE-CONNECT.md)**. „Nicht gelistet“ ist dort Schritt 10.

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
