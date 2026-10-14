# Bon-Reader V2 — Ist-Abgleich und Umsetzungskonzept

Stand: 14.10.2026 · Grundlage: `upload/2026-10-14_Bon-Reader_WebDeveloper_Anweisung_V2.md`
(Schritte 1 und 2 der Anweisung). **Es wurde noch nichts umgesetzt** — dieses Dokument ist
zum Gegenlesen und für die Freigabe der offenen Entscheidungen in Abschnitt 6.

## 1. Ist-Zustand gegen Dokumentation V1.1

Geprüft wurden Repository, die produktive D1-Datenbank (Schema und Daten, nur lesend),
die API-Routen im Worker und die Live-API.

| Punkt | Dokumentation | Befund |
|---|---|---|
| Schema | 4 Tabellen (`stores`, `receipts`, `items`, `products`) | Stimmt. Die Migrationen 0001–0004 sind angewendet, Repo und Datenbank sind deckungsgleich. |
| API-Routen | wie dokumentiert | Stimmt (inkl. `GET /api/planning`). |
| Datenmenge | „16 von 574 Produkten bei ≥ 2 Märkten" | Veraltet: aktuell **221 Bons, 1.606 Positionen (1.528 Artikel), 918 Produkte**. |
| Backup | nicht beschrieben | Ein Export ist erstellt: `export/backup-2026-10-14.sql` (17,8 MB, per `.gitignore` ausgeschlossen). Ein Wiederherstellungstest steht noch aus. |

### Abweichungen und Risiken, die die V2-Anweisung direkt betreffen

1. **Packungsmengen fehlen fast überall.** Nur 64 von 918 Produkten (7 %) haben
   `package_size`. Bei den **60 aktiven Stammprodukten sind es nur 2.** Die Mengennachpflege
   (P1) ist damit der kritische Pfad: ohne sie ist kein Grundpreisvergleich möglich.
2. **Ein Markt steht in mehreren Datensätzen.** EDEKA Colak (Siek) liegt unter 8 Märkten
   (u. a. Nr. 16 mit 113 Bons, Nr. 212 mit 14 Bons, 168, 213, 163, 169, 207, 240), famila
   Ahrensburg unter 2 (Nr. 90 und 165). ALDI Tangstedt (Nr. 241) hat erst **1 Bon**, ein
   weiterer ALDI-Datensatz (Nr. 1) hat als Namen einen langen Fehltext der Erkennung.
   Marktpreise und Marktlisten brauchen eindeutige Märkte (siehe Entscheidung E1).
3. **Gleiche Produkte stehen mehrfach.** Beispiel: „Oatly Hafer Barista" liegt in drei
   Produktdatensätzen. Produkte sind nach Artikeltext normalisiert, nicht nach Variante.
   Vergleichsgruppen müssen das auffangen, ein Zusammenführen von Varianten wird nötig.
4. **Gewichtsware ist bereits sauber abbildbar.** Lose Ware steht als `quantity` = kg und
   `unit_price_cents` = €/kg (z. B. Knoblauch 0,078 kg × 9,90 €/kg). Der Grundpreis ist
   dort direkt vorhanden. Die Heuristik „hohe Preisschwankung = Gewichtsware"
   (`price_variable`) betrifft 8 der 60 aktiven Stammprodukte und wird als Ausschlusskriterium
   entfernt. **Grenzfall:** Dezimale Mengen können auch Packungen sein (z. B. „Mung Dal" mit
   0,5), das darf nicht blind als Gewicht gelten.
5. **Preis-Hinweis vergleicht heute `items.quantity`** (Stückzahl bzw. kg) bei gleicher
   `product_id`. Packungsgröße, Bio und Freigabe kennt er nicht, bei Gewichtsware trifft die
   Gleichheit praktisch nie zu. Er wird in Lieferung 2 auf die neue Vergleichslogik umgestellt.
6. **Bio ist nirgends als Feld vorhanden.** 197 von 918 Produktnamen enthalten „bio";
   22 der 60 aktiven Stammprodukte. Der Status wird aus dem Namen nur vorgeschlagen,
   nie stillschweigend gesetzt.
7. **Keine Anmeldung** und offene CORS-Regel. V2 speichert deutlich mehr persönliche
   Einkaufsdaten (Preise, Präferenzen), siehe Entscheidung E4.
8. **Planungsauswahl nur im `localStorage`** (`bonreader.plan.v1`): pro Gerät und Browser,
   ohne Serverstand. Das wird in Lieferung 4 serverseitig.

## 2. Datenmodell (nur additive Migrationen)

Keine bestehende Spalte wird geändert oder entfernt, keine Zeile in `items`, `receipts`,
`products` oder `stores` wird überschrieben. Alle neuen Spalten sind nullable.

**Migration 0005 (Lieferung 1): Mengen und Marktpreise**

- `items` +`pack_qty REAL`, `pack_unit TEXT` (g, kg, ml, l, Stück), `pack_source TEXT`
  (`bontext`, `produktstamm`, `manuell`, `verifiziert`), `pack_status TEXT`
  (`offen`, `vorgeschlagen`, `bestaetigt`). Die Menge je Bonposition hängt an der Position, damit eine
  Korrektur nie auf andere Packungsvarianten durchschlägt. `items.quantity` bleibt die Anzahl
  gekaufter Packungen bzw. das Gewicht bei loser Ware.
- `products` +`bio_status TEXT` (`ja`/`nein`/`ungeklaert`, leer = ungeklärt),
  `bio_source TEXT` (`name`, `nutzer`, `ki`), `package_source TEXT`. `package_size/unit`
  bleiben die **Standardpackung der Variante** und dienen nur als Vorschlag.
- `price_observations` (Marktpreise unabhängig von Bons): `id`, `store_id`, `product_id`,
  `pack_qty`, `pack_unit`, `price_cents`, `bio_status`, `observed_at`, `source`
  (`manuell_im_markt`, `online_recherche`; Bon-Preise werden **nicht kopiert**, sondern in
  Abfragen aus `items` gelesen, damit nichts doppelt zählt), `is_offer`, `offer_until`,
  `note`, `created_at`. Preise werden angehängt, nie überschrieben; der jüngste gültige
  Eintrag gilt, ältere bilden den Verlauf.
- `audit_log` (`entity`, `entity_id`, `field`, `old_value`, `new_value`, `source`,
  `created_at`) für Korrekturen und Rückgängig-Funktion.

**Migration 0006 (Lieferung 2): Vergleichsgruppen**

- `product_groups` (`name`, `category`, `base_unit` kg/l/Stück, `require_bio`, `note`, `active`).
- `product_group_members` (`product_id`, `group_id`, `approval`: `identisch`,
  `gleichwertig_freigegeben`, `test_offen`, `abgelehnt`, `unklar`, `approved_at`, `note`).
  Die Freigabe gilt je Variante **und** Gruppe (= Vergleichskontext). Neue Mitglieder
  starten immer als `unklar` oder `test_offen`, nie als freigegeben.
- `products.merged_into_id` (wie bei Märkten): Doppelte Varianten werden per Weiterleitung
  zusammengeführt, ohne `items.product_id` umzuschreiben.

**Migration 0007 (Lieferung 3/4): Einstellungen und Planung**

- `settings` (Schlüssel/Wert): Basismarkt, Mindestersparnis je Zusatzbesuch (Start 5 €),
  maximale Anzahl Märkte, Veraltungsgrenze für Preise (Start 60 Tage).
- `plan_items` (`product_id` oder `group_id`, `qty`, `checked`, `updated_at`) für die
  serverseitige Planung; der bestehende `localStorage`-Stand wird beim ersten Start übernommen.

**Berechnung:** Grundpreise, Bio-/Freigabe-Prüfung und die Optimierung laufen
**deterministisch im Worker**. Die KI darf Mengen und Bio-Status nur vorschlagen
(`pack_status = vorgeschlagen`); bestätigt wird immer manuell.

## 3. API-Erweiterungen (Namen vorläufig)

| Lieferung | Endpunkte |
|---|---|
| 1 | `GET /api/quantities/open` (Mengen vervollständigen, Stammprodukte zuerst), `PUT /api/items/:id/pack`, `PUT /api/products/:id/pack-default`, `GET/POST /api/prices`, `GET /api/prices/export.csv` |
| 2 | `GET/POST /api/groups`, `PUT /api/groups/:id/members/:productId` (Freigabe), `GET /api/compare/:groupId`, `POST /api/products/:id/merge`; `findPriceAlerts()` nutzt die neue Logik |
| 3 | `GET /api/optimize?mode=few_visits\|max_saving` (liefert je Markt die Liste und die Begründung), `GET/PUT /api/settings` |
| 4 | `GET/PUT /api/plan`, Erweiterung von `GET /api/planning` um Gruppen und Marktzuordnung |

Bestehende Endpunkte bleiben unverändert; Felder werden höchstens ergänzt.

## 4. Lieferplan mit Abnahme

**Lieferung 0 (Vorbereitung, vor jeder Migration):** Backup (erledigt), Wiederherstellungstest
in einer lokalen Test-Datenbank, Marktstammdaten bereinigen (E1), Vorher-Kennzahlen
festhalten (Bons, Positionen, Summen je Markt/Monat), damit nach jeder Lieferung verglichen
werden kann.

**Lieferung 1:** Migration 0005; Mengenerkennung beim Scan (`500G`, `1L`, `6 ST`) ohne zu
raten; Hinweis „N Mengen fehlen" nach dem Speichern; Bereich „Mengen vervollständigen"
(Stammprodukte zuerst, mit Fortschritt „X von Y vergleichbar"); Marktpreise manuell erfassen
und als CSV exportieren. *Abnahme wie in der Anweisung (Abschnitt 11).*

**Lieferung 2:** Migration 0006; Vergleichsgruppen mit Bio-Pflicht und Freigabestatus;
Grundpreisvergleich über €/kg, €/l, €/Stück; Ergebnisstatus (`vergleichbar`,
`Geschmackstest offen`, `Bio-Abweichung`, `Menge fehlt`, `Preis veraltet`,
`nicht vergleichbar`); Preis-Hinweis auf neue Logik. Vorbelegt: Bio-Greno-Regel,
Haferdrink-Gruppe (Oatly getrennt von Berief/My Vay als Testalternativen), keine
Sojadrinks, Chips nur Paprika/Ungarisch, Störtebeker nur alkoholfrei, Proteinriegel inaktiv.

**Lieferung 3:** Migration 0007; feste Marktlisten je Markt, Optimierung auf Warenkorb- und
Besuchsebene mit Mindestersparnis, Ansichten „Wenige Marktbesuche" (Standard) und
„Maximale Ersparnis", Begründung je Markt.

**Lieferung 4:** Dynamische Empfehlung auf Basis der Fälligkeit und serverseitige
Planungsauswahl; neue Navigation (Übersicht, Erfassen, Einkaufen, Produkte & Preise, Mehr);
Auswertungen unter „Mehr → Auswertungen"; Suchlinks nur unter „Online suchen".

Nach jeder Lieferung: Regressionstest der Bestandsfunktionen (Scan, Speichern, Bearbeiten,
Auswertungen, Planung), Vorher-/Nachher-Abgleich der Kennzahlen, Doku-Update.

## 5. Tests (Auswahl)

Einheiten (g/kg, ml/l, Stück), 2× Packung vs. Gewichtsware, „Bio Greno" ohne Bio-Häkchen,
Bio-Abweichung, Testalternative nicht als Ersparnis, veralteter Angebotspreis, unbekannte
Menge, Pfand/Rabatt, Bon-Dubletten, 400 g vs. 500 g Paprika über €/kg. Die Rechenlogik
wird als reine Funktionen gebaut, die sich ohne Datenbank testen lassen.

## 6. Entscheidungen (14.10.2026)

- **E1 – Märkte bereinigen: ja, umgesetzt.** Die Bons wurden dem Hauptmarkt zugeordnet, die
  Dubletten bleiben als Weiterleitung bestehen (`merged_into_id`): EDEKA Colak
  (212, 168, 213, 163, 169, 207, 240 → Nr. 16, jetzt 138 Bons), famila Ahrensburg
  (165 → Nr. 90, jetzt 21 Bons), ALDI Großhansdorf (202 → Nr. 8, jetzt 3 Bons). Vorher/Nachher
  geprüft: 221 Bons, 1.606 Positionen und Gesamtsumme 4.834,74 € unverändert.
- **E2 – ALDI-Vergleichsmarkt: ALDI Ahrensburg**, Carl-Backhaus-Str. 44 (Markt-Nr. 180).
  ALDI Tangstedt ist nicht Referenz. famila Ahrensburg (Nr. 90) ist der zweite Vergleichsmarkt.
- **E3 – Bio-Namensregel: ja.** „Bio Greno", „Biogreno", „BIOE", „Bio" und „Alnatura" im
  Namen führen zu einem **Vorschlag** `bio = ja` (Quelle `name`), nie zu einem stillen Setzen.
- **E4 – Zugriffsschutz: zurückgestellt.** Das Risiko „URL = Zugriff" bleibt bewusst bestehen
  und ist in der Doku (Teil 2, Datenschutz) vermerkt.
- **E5 – Navigation: Variante A.** Die bisherige Navigation bleibt bis Lieferung 4.
  Mengenpflege und Marktpreise kommen als Unterbereiche in den Tab „Produkte", die
  Marktlisten in den Tab „Planung". Der Umbau auf Übersicht / Bon erfassen / Einkaufen /
  Produkte & Preise / Mehr erfolgt einmalig in Lieferung 4.
- **E6 – Veraltete Preise: ja**, Startwert 60 Tage, Angebote separat und nach Enddatum ungültig.

## 7. Umsetzungsstand

- **Lieferung 0 und 1: umgesetzt** (14.10.2026): Backup und Wiederherstellungstest, Märkte
  bereinigt, Migration 0005, Mengenerkennung und -nachpflege, manuelle Marktpreise, CSV-Export.
- **Lieferung 2: umgesetzt** (14.10.2026): Migration 0006, Vergleichsgruppen mit Freigabe und
  Bio-Pflicht, Grundpreisvergleich mit ausdrücklichem Status, Preis-Hinweis auf neuer Logik,
  sieben vorbelegte Gruppen. **Abweichung vom Konzept:** `products.merged_into_id` (Varianten per
  Weiterleitung zusammenführen) ist zurückgestellt, weil es Planung, Mengenpflege und Produktliste
  berührt; die Gruppen fangen Dubletten auf. Nachholen, wenn es im Alltag stört.
- **Lieferung 3: umgesetzt** (14.10.2026): Migration 0007 (Einstellungen), Optimierung auf Warenkorb-
  und Besuchsebene mit Mindestersparnis, Ansichten „Wenige Marktbesuche" (Standard) und
  „Maximale Ersparnis", Marktlisten je Markt (Planung → Marktlisten). Erste Ergebnisse zeigen
  bewusst „Basismarkt reicht", weil erst 3 von 60 aktiven Stammprodukten eine bestätigte Menge
  haben und für ALDI/famila noch keine Marktpreise vorliegen.
- **Lieferung 4: umgesetzt** (14.10.2026): Migration 0008 (`plan_items`), serverseitige Planungsauswahl
  mit Übernahme der lokalen Auswahl, dynamische Empfehlung (`/api/optimize?scope=plan`) mit Summe je
  Markt, Ersparnis gegenüber dem Basismarkt, Preisstand und offenen Geschmackstests, Abhaken und
  automatisches „gekauft" beim Bon-Speichern, manuelles Hinzufügen/Abwählen, neue Navigation
  (Übersicht, Erfassen, Einkaufen, Produkte, Mehr) mit den Auswertungen unter „Mehr". Die vier
  Suchlinks pro Artikel stehen weiterhin in der Einkaufsliste der Auswahl (Zurückstellen unter
  „Online suchen" bleibt eine mögliche Feinjustierung).
- **Offen:** Zusammenführen doppelter Produktvarianten per Weiterleitung (siehe Lieferung 2).
