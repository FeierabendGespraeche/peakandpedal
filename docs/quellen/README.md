# Datenquellen

Recherche vom 28. Dezember 2026: 108 Quellen für die bestehenden Länder und 25 Länder für später. `tabelle.json` ist der bereinigte Stand mit Urteil und Testergebnis, die anderen Dateien sind die Rohfunde. „Erst klären“ heißt: Lizenz noch nicht beim Anbieter gelesen oder Dienst noch nicht erreicht. So eine Quelle kommt nicht in die App, bevor das erledigt ist.

`node scripts/pruefe-quellen.mjs` fragt die Dienste einmal ab. `AUFTRAG.md` ist die Vorlage für die nächste Etappe.

Zweite Etappe, ebenfalls Dezember 2026: `nord.json` (Nordeuropa) und `west-suedost.json` (Großbritannien, Irland, Südosteuropa) mit Notrufnummern in den Dateien `…-notruf.json`, dazu `lizenzen.json` mit 28 nachgelesenen Lizenzen. Ein Teil der Notrufnummern ist noch nicht auf einer amtlichen Seite bestätigt. Vor dem Einbau eines Landes wird das nachgeholt.

Dritte Etappe, 29. Dezember 2026: `amerika.json` (USA und Kanada, für Lateinamerika nur Notrufnummern) und `asien-ozeanien-afrika.json` (vor allem Neuseeland, Australien, Korea, Taiwan). Notrufnummern mit `"checked": false` stehen auf keiner amtlichen Seite, die wir lesen konnten, und dürfen so nicht in die App.
