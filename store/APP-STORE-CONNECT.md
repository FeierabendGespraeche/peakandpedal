# iPhone-App in den App Store bringen

Schritt für Schritt, Stand 27. Dezember 2026. Du brauchst keinen Mac: GitHub baut, unterschreibt und lädt hoch. Einträge, Verträge und das Absenden kannst nur du übernehmen.

**Zeitbedarf:** etwa eine Stunde für dich, dazu die Prüfung durch Apple.

## Checkliste

- [ ] 1. Entwicklerkonto ist aktiv
- [ ] 2. `rechtliches.json` ausgefüllt
- [ ] 3. Website online
- [ ] 4. API-Schlüssel erstellt, vier Secrets auf GitHub
- [ ] 5. Erster Lauf (legt die App-ID an)
- [ ] 6. App in App Store Connect angelegt
- [ ] 7. Zweiter Lauf (lädt alles hoch)
- [ ] 8. Fragebögen ausgefüllt
- [ ] 9. Submit for Review
- [ ] 10. Nur für „nicht gelistet“: Antrag gestellt
- [ ] 11. Freigegeben

Schritt 2 und 3 gehen sofort, auch solange das Konto auf **Pending** steht.

## 1. Entwicklerkonto

Warte auf die E-Mail von Apple, dass die Mitgliedschaft aktiv ist. Danach in [App Store Connect](https://appstoreconnect.apple.com) unter **Business** den neuesten Vertrag annehmen. Ohne ihn lässt sich keine App anlegen. Für eine kostenlose App brauchst du weder Bankdaten noch Steuerformulare.

Beantworte dort auch die Frage nach dem **Händlerstatus** (Digital Services Act). Kostenlos, ohne Werbung und privat spricht für „kein Händler“. Als Händler zeigt Apple deine Anschrift, Telefonnummer und E-Mail im Store. Die Entscheidung liegt bei dir.

## 2. Herausgeber eintragen

[`rechtliches.json`](../rechtliches.json) auf GitHub öffnen, Stift, Name, Ort und E-Mail ausfüllen (die Straße kann leer bleiben, solange die App privat und nicht kommerziell ist), **Commit changes**. Die Angaben stehen danach öffentlich in App, Website und Store. Nimm am besten eine eigene E-Mail-Adresse für die App.

## 3. Website online stellen

[Settings, Pages](https://github.com/FeierabendGespraeche/peakandpedal/settings/pages) öffnen, unter **Source** **GitHub Actions** wählen. Dann **Actions**, **Website und Daten**, **Run workflow**. Adresse: https://feierabendgespraeche.github.io/peakandpedal/

## 4. Zugang für GitHub

In App Store Connect: **Users and Access**, Reiter **Integrations**, links **App Store Connect API**.

1. Beim ersten Mal **Request Access** anklicken und zustimmen. Das kann nur der Account Holder, also du.
2. **Team Keys**, **Generate API Key**. Name `GitHub`, Zugriff **Admin**.
3. **Download API Key**. Die Datei `AuthKey_….p8` gibt es **nur ein einziges Mal**. Gut aufbewahren.
4. Auf GitHub vier Secrets anlegen: [neues Secret](https://github.com/FeierabendGespraeche/peakandpedal/settings/secrets/actions/new)

| Name auf GitHub | Wo du den Wert findest |
|---|---|
| `APPLE_ISSUER_ID` | über der Liste der Schlüssel, **Issuer ID** |
| `APPLE_KEY_ID` | in der Zeile des Schlüssels, **Key ID** |
| `APPLE_KEY_P8` | `.p8`-Datei mit Notepad öffnen, **alles** kopieren, auch die Zeilen mit BEGIN und END |
| `APPLE_TEAM_ID` | [developer.apple.com/account](https://developer.apple.com/account), **Membership details**, **Team ID** |

Diese Werte gehören nur in die Secrets, nie in eine Datei oder einen Chat.

## 5. Erster Lauf

**Actions**, **iPhone**, **Run workflow**, Haken bei „Signieren und zu App Store Connect laden“, **Run workflow**.

Der Lauf legt bei Apple die App-ID mit HealthKit an und **hält dann mit einer roten Meldung an**: „Die App-ID ist jetzt bei Apple angelegt.“ Das ist richtig so.

Bleibt ein Lauf länger als zehn Minuten auf **Queued**, hat GitHub gerade keinen freien Mac dieser Sorte. Brich ihn ab und wähl beim Neustart unter „Rechner“ `macos-26`.

## 6. App anlegen

App Store Connect, **Apps**, **+**, **New App**:

| Feld | Eintrag |
|---|---|
| Platforms | iOS |
| Name | `Peak & Pedal` |
| Primary Language | German |
| Bundle ID | Peak and Pedal – at.feierabendgespraeche.peakandpedal |
| SKU | `peakandpedal` |
| User Access | Full Access |

Ist der Name vergeben, nimm einen Zusatz wie „Peak & Pedal Touren“ und trag ihn auch in `store/app-store/de-DE/name.txt` und `store/app-store/en-GB/name.txt` ein.

## 7. Zweiter Lauf

Denselben Lauf wie in Schritt 5 noch einmal starten, wieder mit Haken. Danach ist in App Store Connect schon ausgefüllt: App, Texte auf Deutsch und Englisch, Bilder für iPhone und iPad, Links, Kategorie, Copyright, Preis „kostenlos“ und die Notiz für die Prüfer. Apple verarbeitet die App noch 10 bis 60 Minuten.

## 8. Was du noch ausfüllst

**Links unter „iOS App“, Version 1.0**

| Bereich | Eintrag |
|---|---|
| Build | **+**, den hochgeladenen Build auswählen |
| App Review Information, Sign-in required | ausschalten, es gibt kein Konto |
| Contact Information | dein Name, Telefon, E-Mail. Sehen nur die Prüfer |
| App Store Version Release | steht auf **Manually release this version**. So lassen |

**Links unter „App Information“, Age Ratings.** Apple fragt nach In-App Controls, Capabilities, Medical or Wellness Topics, Violence und mehr. Die passenden Antworten:

| Frage | Antwort | Warum |
|---|---|---|
| Parental Controls, Age Assurance | No | gibt es nicht |
| Unrestricted Web Access | No | Links öffnen im Browser des iPhones |
| User-Generated Content, Messaging and Chat, Social Media | No | nichts wird in der App veröffentlicht |
| Advertising | No | keine Werbung |
| Medical or Treatment Information | None | keine Diagnose, keine Behandlung |
| Health or Wellness Topics | Yes | die App zeigt Puls und Trainings |
| Violence, Sexual Content, Alcohol or Drugs, Gambling, Horror | None oder No | kommt nicht vor |

Die Bezeichnungen können leicht abweichen. Entscheide im Zweifel nach dem Text neben der Frage.

**Links unter „App Privacy“**

1. **Privacy Policy URL**: ist schon eingetragen.
2. **Get Started**, „Do you or your third-party partners collect data from this app?“: **No, we do not collect data from this app**, dann **Publish**. Begründung: Du als Herausgeber bekommst nichts. Anfragen für Karte, Route und Wetter dienen nur der sofortigen Antwort. Die Verantwortung für diese Angabe liegt bei dir.

**Links unter „Pricing and Availability“**: Preis steht auf 0. Wähle die Länder. App Distribution auf **Public** lassen, auch wenn du „nicht gelistet“ willst.

**Falls eine Frage zur Verschlüsselung kommt:** nur die Verschlüsselung, die iOS selbst mitbringt (HTTPS und die Sicherung mit Passwort), ausgenommen. Normalerweise fragt Apple nicht, weil es in der App hinterlegt ist.

## 9. Absenden

Oben rechts **Add for Review**, neue Einreichung wählen, dann **Submit for Review**. Der Status wechselt auf „Waiting for Review“.

Lehnt Apple ab, steht der Grund unter **App Review**. Häufig geht es um den Standort im Hintergrund. Antwort: „Location in the background is used only while the user records a tour they started with the Start button. An indicator is visible the whole time.“

## 10. Nur mit Link auffindbar („unlisted“)

Direkt nach Schritt 9, nicht vorher: [Antrag bei Apple](https://developer.apple.com/contact/request/unlisted-app/). Text zum Einfügen:

> Peak & Pedal is a free outdoor app for hiking, running and cycling. It has no account, no ads and no purchases, and all data stays on the device. We want to share it by direct link with a limited group of friends, family and club members and do not want it to appear in search or charts. The app is final, not a beta, and has been submitted to App Review.

Warte auf die Zusage. Unter **Pricing and Availability** steht dann **Unlisted App**. **Gib die App erst danach frei**, sonst ist sie vorher öffentlich zu finden.

Soll die App ganz normal in der Suche erscheinen, überspring diesen Schritt. Lösch dann vor Schritt 7 in `fastlane/Fastfile` den ersten Satz unter `NOTES`.

## 11. Freigeben

Steht der Status auf „Pending Developer Release“: **Release This Version**. Den Link findest du unter **App Information**, **View on App Store**. Wer ihn hat, kann die App laden, und Updates kommen automatisch.

## Neue Version

1. `version` in `package.json` erhöhen, Neuerungen in `store/app-store/*/release_notes.txt` schreiben.
2. Lauf „iPhone“ mit Haken starten.
3. In App Store Connect den Build auswählen, **Add for Review**, **Submit for Review**, nach der Prüfung freigeben.

Die Mitgliedschaft kostet jährlich. Läuft sie aus, verschwindet die App aus dem Store.

## Quellen

[App anlegen](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/) · [API-Schlüssel](https://developer.apple.com/documentation/appstoreconnectapi/creating-api-keys-for-app-store-connect-api) · [Altersfreigabe](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/) · [Absenden](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app) · [Unlisted](https://developer.apple.com/support/unlisted-app-distribution/)
