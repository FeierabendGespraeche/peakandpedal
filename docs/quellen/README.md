# Datenquellen

Recherche vom 28. Dezember 2026: 108 Quellen für die bestehenden Länder und 25 Länder für später. `tabelle.json` ist der bereinigte Stand mit Urteil und Testergebnis, die anderen Dateien sind die Rohfunde. „Erst klären“ heißt: Lizenz noch nicht beim Anbieter gelesen oder Dienst noch nicht erreicht. So eine Quelle kommt nicht in die App, bevor das erledigt ist.

`node scripts/pruefe-quellen.mjs` fragt die Dienste einmal ab. `AUFTRAG.md` ist die Vorlage für die nächste Etappe.

Zweite Etappe, ebenfalls Dezember 2026: `nord.json` (Nordeuropa) und `west-suedost.json` (Großbritannien, Irland, Südosteuropa) mit Notrufnummern in den Dateien `…-notruf.json`, dazu `lizenzen.json` mit 28 nachgelesenen Lizenzen. Ein Teil der Notrufnummern ist noch nicht auf einer amtlichen Seite bestätigt. Vor dem Einbau eines Landes wird das nachgeholt.
