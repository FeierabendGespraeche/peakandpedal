# Angaben für die Fragebögen

Stand 27. Dezember 2026, passend zum Code in diesem Repo. Ändert sich der Code, müssen die Angaben mitgehen.

## Google Play

| Frage | Antwort |
|---|---|
| Kategorie | Karten & Navigation |
| Werbung, In-App-Käufe | nein |
| Zugang zur App | alles ohne Anmeldung nutzbar |
| Zielgruppe | ab 16. Nicht für Kinder gestaltet |
| Händlerstatus | deine Entscheidung. Kostenlos, ohne Werbung, privates Hobby spricht für „kein Händler“ |
| Inhaltsfreigabe | keine Gewalt, kein Glücksspiel, keine Chats, kein öffentliches Teilen von Inhalten. Standort wird nicht mit anderen geteilt, außer du verschickst ihn selbst |
| Datenlöschung | in der App: Mehr, Meine Daten, Alle Daten löschen |

**Datensicherheit.** „Erfasst“ heißt bei Google: vom Gerät übertragen. An den Herausgeber geht nichts. Kartenausschnitt, Routenpunkte und Suchtext gehen aber an fremde Server, damit Karte, Route und Wetter funktionieren. Vorsichtig und richtig ist deshalb:

- Genauer Standort: erfasst **ja**, weitergegeben **nein** (nur Dienstleister und vom Nutzer ausgelöst), Verarbeitung **sitzungsspezifisch**, erforderlich **nein**, Zweck App-Funktionen
- Verlauf der App-Suche: gleich
- Fotos, Gesundheit und Fitness, Namen, Gerätekennungen: **nicht erfasst**
- Übertragung verschlüsselt: **ja**

**Standort.** Die App fragt `ACCESS_BACKGROUND_LOCATION` nicht an. Für den genauen Standort: „Navigation und Aufzeichnung von Wander- und Radtouren. Abbiegehinweise, die Warnung abseits des Weges und die Koordinaten für die Bergrettung brauchen metergenaue Positionen.“

**Dienst im Vordergrund, Typ Standort.** „Die Person startet eine Tour mit der Taste Start. Der Dienst zeichnet den Weg auf und warnt, auch wenn das Handy gesperrt in der Tasche steckt. Eine Benachrichtigung ist die ganze Zeit sichtbar. Beenden stoppt den Dienst.“ Google will dazu ein kurzes Video: Los, Start, sperren, entsperren, Beenden.

**Health Connect.** Gelesen werden Herzfrequenz, Trainings und Strecke. Nichts wird geschrieben. „Die App zeigt die Herzfrequenz, die eine Uhr während der Tour gemessen hat, im Rückblick dieser Tour und übernimmt Trainings, die mit der Uhr aufgezeichnet wurden. Die Daten bleiben auf dem Gerät.“ Kategorie: Fitness, keine medizinische App.

## Apple

| Frage | Antwort |
|---|---|
| Kategorie | Navigation, zweite: Gesundheit und Fitness |
| Altersfreigabe | „Health or Wellness Topics“ ja, alles andere nein. Einzeln in [APP-STORE-CONNECT.md](APP-STORE-CONNECT.md#8-was-du-noch-ausfüllst) |
| App-Datenschutz | Keine Daten erfasst. Apple nimmt Anfragen aus, die nur in Echtzeit bedient und nicht gespeichert werden. Der Herausgeber speichert nichts |
| Verschlüsselung | HTTPS und die Verschlüsselung der Sicherung (AES-256), beides nur mit den Bordmitteln von iOS, daher ausgenommen (steht schon in der Info.plist) |
| Inhalte Dritter | ja, Kartendaten mit Quellenangabe in der App |

**Hinweis für die Prüfung (Englisch, zum Einfügen)**

> No account is needed. To test recording: Go, Start, lock the device, walk a few metres, Finish. Location in the background is used only while a tour is running, for recording, spoken turns and the off-route alarm. HealthKit: More, Devices and apps, Connect. The app reads heart rate and workouts and shows them in the review of a tour; it never writes to HealthKit and never sends health data anywhere. Emergency numbers open the phone app and are never dialled automatically.
