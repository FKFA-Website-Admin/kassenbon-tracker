# Fachkonzept: Supermarkt- und Einkaufs-Dashboards

## 1. Zielsetzung

Die Anwendung wertet fotografierte und automatisch erkannte Kassenbons aus. Der Schwerpunkt dieses Dashboard-Bereichs liegt auf Einkäufen in Supermärkten.

Die Dashboards sollen dem Nutzer insbesondere folgende Fragen beantworten:

1. Wie viel gebe ich für Einkäufe aus?
2. Wie entwickeln sich meine Ausgaben im Zeitverlauf?
3. In welchen Supermärkten kaufe ich wie häufig ein?
4. Welche Produktkategorien verursachen die höchsten Ausgaben?
5. Welche Produkte kaufe ich regelmäßig?
6. Wie entwickeln sich die Preise einzelner Produkte?
7. Welcher Supermarkt ist für meinen persönlichen Warenkorb günstiger?
8. Wo bestehen mögliche Daten- oder Erkennungsfehler?
9. Wie belastbar sind Preisvergleiche und daraus abgeleitete Aussagen?

Die Anwendung ist kein allgemeiner Marktpreisvergleich, sondern analysiert ausschließlich die vom Nutzer tatsächlich erfassten Einkäufe.

---

# 2. Vorhandenes Datenmodell

## 2.1 Tabelle `stores`

Enthält Märkte, Restaurants, Baumärkte und weitere Einkaufsorte.

Relevante Felder:

| Feld | Bedeutung |
|---|---|
| `id` | Eindeutige Markt-ID |
| `name` | Erkannter oder eingegebener Marktname |
| `address` | Adresse des Marktes |
| `normalized_name` | Normalisierter Marktname |
| `normalized_address` | Normalisierte Adresse |
| `category` | Marktart, beispielsweise Supermarkt |
| `created_at` | Erstellungszeitpunkt |

Für die Supermarkt-Dashboards sollen grundsätzlich nur Märkte berücksichtigt werden, bei denen:

```text
stores.category = 'Supermarkt'
```

Die Filterung sollte unabhängig von Groß- und Kleinschreibung funktionieren.

---

## 2.2 Tabelle `receipts`

Jeder Datensatz entspricht einem Kassenbon.

Relevante Felder:

| Feld | Bedeutung |
|---|---|
| `id` | Bon-ID |
| `store_id` | Verknüpfung zum Markt |
| `purchase_date` | Einkaufsdatum |
| `currency` | Währung |
| `total_amount_cents` | Gesamtbetrag des Bons |
| `r2_key` | Referenz auf das Bonfoto |
| `raw_extraction` | Rohdaten der automatischen Erkennung |
| `created_at` | Zeitpunkt der Erstellung |
| `updated_at` | Zeitpunkt der letzten Änderung |

Bons ohne erkanntes Einkaufsdatum müssen sichtbar als Datenproblem gekennzeichnet werden. Sie dürfen nicht ungeprüft in zeitbezogene Auswertungen einfließen.

---

## 2.3 Tabelle `items`

Jeder Datensatz entspricht einer Bonposition.

Relevante Felder:

| Feld | Bedeutung |
|---|---|
| `id` | Positions-ID |
| `receipt_id` | Verknüpfung zum Bon |
| `name` | Originalbezeichnung auf dem Bon |
| `normalized_name` | Normalisierte Produktbezeichnung |
| `quantity` | Menge |
| `unit_price_cents` | Einzelpreis |
| `total_price_cents` | Gesamtpreis der Position |
| `category` | Lebensmittel- oder Warenkategorie |
| `created_at` | Erstellungszeitpunkt |

Für marktübergreifende Vergleiche soll `normalized_name` verwendet werden. Die Anwendung muss jedoch deutlich machen, dass gleiche normalisierte Namen nicht zwingend identische Produkte, Marken oder Packungsgrößen bedeuten.

---

# 3. Gestaltungs- und Bedienprinzipien

## 3.1 Grundsätzlicher Aufbau

Die Benutzeroberfläche soll hell, ruhig, aufgeräumt und leicht verständlich gestaltet werden.

Empfohlene Grundstruktur:

- obere Navigationsleiste oder kompakte Seitennavigation
- Seitenüberschrift mit kurzer Erläuterung
- globaler Filterbereich
- zentrale Kennzahlenkarten
- darunter Diagramme
- am Seitenende Detailtabellen
- Detailinformationen über Klick oder Drill-down

Jede Seite soll sowohl auf Desktop als auch auf Smartphones funktionieren.

---

## 3.2 Darstellung von Geldbeträgen

Geldbeträge werden intern in Cent gespeichert und in der Benutzeroberfläche in Euro ausgegeben.

Beispiel:

```text
total_amount_cents = 1245
Anzeige = 12,45 €
```

Darstellungsregeln:

- deutsches Zahlenformat
- Tausendertrennzeichen als Punkt
- Dezimaltrennzeichen als Komma
- Währungssymbol hinter dem Betrag
- grundsätzlich zwei Nachkommastellen

Beispiel:

```text
1.284,50 €
```

---

## 3.3 Umgang mit unsicheren Aussagen

Preisvergleiche dürfen nicht als objektive allgemeine Marktpreise dargestellt werden.

Statt:

```text
Aldi ist 8 % günstiger als Edeka.
```

soll die Anwendung formulieren:

```text
Bei den von dir erfassten vergleichbaren Produkten lag Aldi durchschnittlich 8 % unter deinem persönlichen Vergleichspreis.
```

Bei Preisvergleichen sind immer anzuzeigen:

- Anzahl vergleichbarer Produkte
- Anzahl berücksichtigter Käufe
- betrachteter Zeitraum
- Aktualität der Preise
- Vergleichsabdeckung
- gegebenenfalls ein Qualitätshinweis

---

# 4. Globale Navigation

Empfohlene Hauptbereiche:

1. Übersicht
2. Supermärkte
3. Kategorien
4. Produkte und Preise
5. Persönlicher Warenkorb
6. Einkaufsverhalten
7. Bons
8. Datenqualität

„Bons“ kann auch ein bereits bestehender allgemeiner Bereich der Anwendung sein.

---

# 5. Globale Filter

Die meisten Dashboard-Seiten sollen einen einheitlichen Filterbereich verwenden.

## 5.1 Zeitraum

Vordefinierte Auswahlmöglichkeiten:

- aktueller Monat
- letzter Monat
- letzte 3 Monate
- letzte 6 Monate
- aktuelles Jahr
- letztes Jahr
- gesamter Zeitraum
- benutzerdefinierter Zeitraum

Bei benutzerdefiniertem Zeitraum:

- Startdatum
- Enddatum

Standardwert auf der Übersichtsseite:

```text
Aktueller Monat
```

Standardwert bei Preisanalysen:

```text
Letzte 12 Monate
```

---

## 5.2 Supermarkt

Auswahlmöglichkeiten:

- alle Supermärkte
- bestimmte Supermarktkette
- bestimmte Filiale

Solange keine separate Supermarktkette gepflegt wird, kann zunächst nur nach dem jeweiligen `store` gefiltert werden.

---

## 5.3 Kategorie

Auswahlmöglichkeiten:

- alle Kategorien
- einzelne Kategorie
- mehrere Kategorien

Unkategorisierte Artikel müssen als eigene Auswahl erscheinen:

```text
Ohne Kategorie
```

---

## 5.4 Produkt

Suchfeld mit Autovervollständigung über:

- `items.name`
- `items.normalized_name`

Die Suche sollte auch Teilbegriffe finden.

---

## 5.5 Vergleichszeitraum

Bei Zeitvergleichen:

- vorheriger Zeitraum gleicher Länge
- Vormonat
- Vorjahreszeitraum
- kein Vergleich

Beispiel:

Wird der Zeitraum 1. bis 30. Juni gewählt, kann der vorherige Vergleichszeitraum automatisch 2. Mai bis 31. Mai umfassen.

---

## 5.6 Filterverhalten

Filter sollen möglichst seitenübergreifend erhalten bleiben.

Beispiel:

Wählt der Nutzer auf der Übersichtsseite „letzte 6 Monate“, soll diese Auswahl beim Wechsel zur Kategorienseite weiterhin gelten.

Aktive Filter müssen gut sichtbar dargestellt und einzeln entfernt werden können.

Zusätzlich ist eine Schaltfläche vorzusehen:

```text
Filter zurücksetzen
```

---

# 6. Dashboard 1: Einkaufsübersicht

## 6.1 Zweck

Die Übersichtsseite gibt einen schnellen Gesamtüberblick über die Supermarkteinkäufe im gewählten Zeitraum.

Sie soll insbesondere beantworten:

- Wie viel wurde ausgegeben?
- Wie viele Einkäufe wurden durchgeführt?
- Wie entwickeln sich die Ausgaben?
- In welchen Märkten wurde hauptsächlich eingekauft?
- Welche Kategorien verursachen die höchsten Ausgaben?
- Welche aktuellen Auffälligkeiten gibt es?

---

## 6.2 Kennzahlenkarten

### Karte 1: Gesamtausgaben

Berechnung:

```text
SUM(receipts.total_amount_cents)
```

Filter:

```text
stores.category = 'Supermarkt'
purchase_date innerhalb des gewählten Zeitraums
```

Darstellung:

```text
428,75 €
```

Zusätzlich:

- Veränderung gegenüber Vergleichszeitraum in Euro
- Veränderung gegenüber Vergleichszeitraum in Prozent

Beispiel:

```text
+32,40 € · +8,2 % gegenüber Vormonat
```

---

### Karte 2: Anzahl Einkäufe

Berechnung:

```text
COUNT(DISTINCT receipts.id)
```

Zusätzlich:

- Veränderung gegenüber Vergleichszeitraum
- durchschnittliche Einkäufe pro Woche

---

### Karte 3: Durchschnittlicher Bon

Berechnung:

```text
SUM(total_amount_cents) / COUNT(receipts.id)
```

Zusätzlich sollte der Median im Tooltip oder als kleine Zusatzangabe erscheinen.

Beispiel:

```text
Ø 38,60 €
Median 31,45 €
```

Der Median ist wichtig, weil einzelne Großeinkäufe den Durchschnitt stark beeinflussen können.

---

### Karte 4: Artikelpositionen

Berechnung:

```text
COUNT(items.id)
```

Zusätzlich:

```text
durchschnittliche Positionen je Bon
```

Eine Position ist nicht zwingend ein einzelnes Produktstück. Eine Bonposition kann beispielsweise eine Menge von drei Stück enthalten.

---

### Optionale Karte 5: Häufigster Markt

Anzeige:

- Marktname
- Anzahl Einkäufe
- Anteil an allen Einkäufen

---

### Optionale Karte 6: Größte Ausgabenkategorie

Anzeige:

- Kategoriename
- Ausgaben
- Anteil an den Gesamtausgaben

---

## 6.3 Diagramm: Ausgabenverlauf

Diagrammtyp:

- Linie bei Tages-, Wochen- oder Monatsverlauf
- Säulen bei Vergleich einzelner Monate

Automatische Gruppierung:

| Zeitraum | Gruppierung |
|---|---|
| bis 31 Tage | pro Tag |
| 32 bis 120 Tage | pro Woche |
| mehr als 120 Tage | pro Monat |

Dargestellte Kennzahl:

```text
Summe der Bonbeträge
```

Optionale zweite Linie:

```text
Vergleichszeitraum
```

Interaktion:

- Hover zeigt Zeitraum, Betrag und Zahl der Einkäufe
- Klick auf einen Datenpunkt filtert die darunterliegenden Bons

Leere Zeiträume sollen als Nullwerte dargestellt werden und nicht vollständig aus der Zeitachse verschwinden.

---

## 6.4 Diagramm: Ausgaben nach Supermarkt

Diagrammtyp:

- horizontales Balkendiagramm

Sortierung:

```text
höchste Ausgaben zuerst
```

Anzeigen:

- Marktname
- Ausgaben
- Anteil an Gesamtausgaben
- Anzahl Besuche im Tooltip

Bei mehr als zehn Märkten:

- Top 9 einzeln
- übrige Märkte zusammengefasst als „Weitere“

Klick auf einen Balken öffnet die Markt-Detailseite.

---

## 6.5 Diagramm: Ausgaben nach Kategorie

Diagrammtyp:

- Donutdiagramm bei maximal sechs Kategorien
- horizontales Balkendiagramm bei mehr Kategorien

Anzeigen:

- Kategorie
- Betrag
- prozentualer Anteil
- Zahl der Artikelpositionen

Unkategorisierte Positionen werden als „Ohne Kategorie“ dargestellt.

---

## 6.6 Bereich: Aktuelle Auffälligkeiten

Dieser Bereich soll automatisch Hinweise anzeigen.

Beispiele:

- „Deine Ausgaben liegen aktuell 18 % über dem Vormonat.“
- „Getränke verursachen diesen Monat 27 % deiner Ausgaben.“
- „Du hast in den letzten sieben Tagen fünfmal eingekauft.“
- „Bei drei Bons stimmt die Summe der Positionen nicht mit dem Bonbetrag überein.“
- „Für zwölf Artikel fehlt eine Kategorie.“
- „Der Preis von Produkt X liegt 15 % über deinem bisherigen Durchschnitt.“

Es sollten maximal drei bis fünf Hinweise gleichzeitig dargestellt werden.

Hinweise müssen anklickbar sein und zur passenden Detailansicht führen.

---

## 6.7 Tabelle: Letzte Einkäufe

Spalten:

| Spalte | Inhalt |
|---|---|
| Datum | Einkaufsdatum |
| Markt | Marktname |
| Adresse | falls vorhanden |
| Betrag | Bonbetrag |
| Positionen | Anzahl Bonpositionen |
| Kategorien | Anzahl unterschiedlicher Kategorien |
| Status | Datenqualität |
| Aktion | Bon öffnen |

Sortierung:

```text
neuester Einkauf zuerst
```

Statuswerte:

- vollständig
- Datum fehlt
- Abweichung beim Bonbetrag
- unkategorisierte Positionen
- Prüfung erforderlich

---

# 7. Dashboard 2: Supermarktvergleich

## 7.1 Zweck

Diese Seite vergleicht die vom Nutzer besuchten Supermärkte und Filialen.

Sie darf nicht allein auf Basis des durchschnittlichen Bonbetrags bewerten, welcher Markt günstig oder teuer ist.

---

## 7.2 Kennzahlenkarten

- Anzahl besuchter Supermärkte
- Markt mit den meisten Besuchen
- Markt mit den höchsten Gesamtausgaben
- Anzahl marktübergreifend vergleichbarer Produkte
- Markt mit dem niedrigsten persönlichen Preisindex

Die letzte Kennzahl darf nur angezeigt werden, wenn eine definierte Mindestdatenbasis erfüllt ist.

Empfehlung:

```text
mindestens 5 vergleichbare Produkte
und mindestens 3 Bons im gewählten Zeitraum
```

---

## 7.3 Haupttabelle: Marktvergleich

Spalten:

| Spalte | Beschreibung |
|---|---|
| Markt | Marktname |
| Adresse | Filialadresse |
| Einkäufe | Anzahl Bons |
| Gesamtausgaben | Summe der Bonbeträge |
| Anteil | Anteil an allen Supermarktausgaben |
| Ø Bon | Durchschnittlicher Bonbetrag |
| Median-Bon | Median der Bonbeträge |
| Positionen je Bon | Durchschnittliche Anzahl Positionen |
| Verschiedene Produkte | Anzahl unterschiedlicher `normalized_name` |
| Vergleichbare Produkte | Produkte, die auch in anderen Märkten vorkommen |
| Preisindex | Persönlicher Preisindex |
| Datenqualität | Qualität oder Belastbarkeit |
| Letzter Einkauf | jüngstes Einkaufsdatum |

Sortierbar nach jeder numerischen Spalte.

Standard-Sortierung:

```text
Gesamtausgaben absteigend
```

---

## 7.4 Diagramm: Besuche und Ausgaben

Diagrammtyp:

- kombiniertes Diagramm oder Umschalter zwischen zwei Ansichten

Ansicht A:

```text
Ausgaben je Markt
```

Ansicht B:

```text
Anzahl Einkäufe je Markt
```

Ein kombiniertes Diagramm mit unterschiedlichen Skalen sollte nur verwendet werden, wenn die Darstellung verständlich bleibt.

---

## 7.5 Diagramm: Marktprofil nach Kategorien

Darstellung:

- 100-%-gestapeltes Balkendiagramm
- je Markt ein Balken
- Aufteilung nach Produktkategorien

Damit wird sichtbar, für welche Arten von Einkäufen ein Markt genutzt wird.

Beispiel:

- Markt A überwiegend für Getränke
- Markt B überwiegend für Lebensmittel des täglichen Bedarfs
- Markt C überwiegend für Haushaltswaren

Bei vielen Kategorien sollen nur die wichtigsten Kategorien einzeln erscheinen. Kleine Kategorien können als „Weitere“ zusammengefasst werden.

---

## 7.6 Marktklassifizierung

Optional kann ein Markt anhand des Einkaufsverhaltens beschrieben werden.

Mögliche Klassifizierungen:

- Hauptmarkt
- Großeinkaufsmarkt
- Ergänzungseinkaufsmarkt
- Spezialmarkt
- selten besucht

Beispielregeln:

### Hauptmarkt

```text
höchster Anteil an Gesamtausgaben
oder
höchste Anzahl Einkäufe
```

### Großeinkaufsmarkt

```text
überdurchschnittlicher Median-Bon
und
überdurchschnittlich viele Positionen je Bon
```

### Ergänzungseinkaufsmarkt

```text
unterdurchschnittlicher Bonbetrag
und
wenige Positionen je Bon
```

Diese Einordnung muss als beschreibende Analyse und nicht als harte Wahrheit dargestellt werden.

---

# 8. Dashboard 3: Markt-Detailseite

## 8.1 Zweck

Die Markt-Detailseite zeigt sämtliche Auswertungen für einen einzelnen Supermarkt beziehungsweise eine einzelne Filiale.

---

## 8.2 Kopfbereich

Anzeige:

- Marktname
- Adresse
- Marktkategorie
- erster erfasster Einkauf
- letzter erfasster Einkauf
- Anzahl erfasster Bons

Aktionen:

- Markt bearbeiten
- Dublette zusammenführen
- Bons dieses Marktes anzeigen

---

## 8.3 Kennzahlenkarten

- Gesamtausgaben
- Anzahl Einkäufe
- Durchschnittsbon
- Median-Bon
- durchschnittliche Positionen je Einkauf
- verschiedene gekaufte Produkte
- persönlicher Preisindex
- Tage seit letztem Einkauf

---

## 8.4 Diagramm: Ausgabenentwicklung

Liniendiagramm über Zeit.

Auswahlmöglichkeiten:

- Ausgaben
- Zahl der Einkäufe
- durchschnittlicher Bonbetrag
- Positionen je Einkauf

---

## 8.5 Diagramm: Kategorieprofil

Darstellung:

- Balkendiagramm
- Ausgaben je Kategorie
- absteigend sortiert

Zusätzlich:

- Anteil der Kategorie an allen Einkäufen dieses Marktes
- Vergleich mit dem persönlichen Gesamtdurchschnitt

Beispiel:

```text
Getränke machen in diesem Markt 34 % der Ausgaben aus.
Insgesamt machen Getränke nur 19 % der Supermarktausgaben aus.
```

---

## 8.6 Tabelle: Häufigste Produkte dieses Marktes

Spalten:

- Produktbezeichnung
- normalisierte Produktbezeichnung
- Kategorie
- Anzahl Käufe
- Gesamtmenge
- Gesamtausgaben
- letzter Preis
- Durchschnittspreis
- niedrigster Preis
- höchster Preis
- letzter Kauf

Klick auf ein Produkt öffnet die Produktdetailseite.

---

## 8.7 Tabelle: Letzte Bons

Spalten:

- Datum
- Betrag
- Positionen
- Abweichung zwischen Bonbetrag und Positionssumme
- Status
- Bon öffnen

---

# 9. Dashboard 4: Kategorien

## 9.1 Zweck

Die Kategorienseite zeigt, wofür das Einkaufsbudget ausgegeben wird.

---

## 9.2 Kennzahlenkarten

- Anzahl verwendeter Kategorien
- größte Ausgabenkategorie
- Kategorie mit stärkstem Zuwachs
- Anteil unkategorisierter Ausgaben
- durchschnittliche Kategorien je Bon

---

## 9.3 Diagramm: Kategorieausgaben im Zeitverlauf

Diagrammtyp:

- gestapeltes Säulendiagramm je Monat

Darstellung:

- Monat auf der horizontalen Achse
- Ausgaben auf der vertikalen Achse
- Aufteilung nach Kategorien

Alternativ soll eine einzelne Kategorie als Linienverlauf ausgewählt werden können.

---

## 9.4 Diagramm: Kategorievergleich

Horizontales Balkendiagramm:

- Gesamtausgaben je Kategorie
- absteigend sortiert

Optional umschaltbar auf:

- Anzahl Käufe
- durchschnittlicher Positionspreis
- Anteil an allen Ausgaben

---

## 9.5 Diagramm: Kategorien nach Markt

Darstellung:

- Matrix oder Heatmap

Zeilen:

```text
Kategorien
```

Spalten:

```text
Supermärkte
```

Zellenwert wählbar:

- Ausgaben
- Anzahl Positionen
- Anteil innerhalb des Marktes

Eine farbige Heatmap sollte nur verwendet werden, wenn Barrierefreiheit und ausreichende Kontraste gewährleistet sind. Die Werte müssen zusätzlich als Zahl zugänglich sein.

---

## 9.6 Tabelle: Kategoriedetails

Spalten:

| Spalte | Inhalt |
|---|---|
| Kategorie | Bezeichnung |
| Ausgaben | Gesamtbetrag |
| Anteil | Anteil an allen Ausgaben |
| Positionen | Anzahl Positionen |
| Verschiedene Produkte | Anzahl normalisierter Produkte |
| Ø Positionsbetrag | Durchschnitt |
| Häufigster Markt | Markt mit den meisten Kategorieausgaben |
| Veränderung | gegenüber Vergleichszeitraum |

Klick auf die Kategorie öffnet eine Detailansicht oder setzt einen globalen Filter.

---

## 9.7 Kategorie-Detailansicht

Für eine einzelne Kategorie:

- Ausgabenentwicklung
- häufigste Produkte
- Produkte mit höchsten Gesamtausgaben
- Preissteigerungen
- Verteilung auf Supermärkte
- letzte Käufe
- unkategorisierte ähnliche Produkte als Vorschlag

---

# 10. Dashboard 5: Produkte und Preise

## 10.1 Zweck

Diese Seite analysiert einzelne Produkte und deren beobachtete Preise.

Im ersten Ausbauschritt werden Produkte über `normalized_name` zusammengeführt.

---

## 10.2 Such- und Filterbereich

Filter:

- Produktname
- Kategorie
- Supermarkt
- Zeitraum
- nur mehrfach gekaufte Produkte
- nur marktübergreifend gekaufte Produkte
- nur Produkte mit Preisänderung
- nur Produkte mit möglichen Erkennungsproblemen

---

## 10.3 Kennzahlenkarten

- verschiedene Produkte
- mehrfach gekaufte Produkte
- marktübergreifend vergleichbare Produkte
- Produkte mit Preissteigerung
- Produkte mit Preissenkung
- Produkte ohne Kategorie

---

## 10.4 Haupttabelle: Produktübersicht

Spalten:

| Spalte | Beschreibung |
|---|---|
| Produkt | bevorzugte Anzeige-Bezeichnung |
| Normalisierter Name | interne Vergleichsbezeichnung |
| Kategorie | Produktkategorie |
| Käufe | Anzahl Positionen oder Kaufvorgänge |
| Märkte | Anzahl unterschiedlicher Märkte |
| Gesamtmenge | Summe `quantity` |
| Gesamtausgaben | Summe `total_price_cents` |
| Letzter Preis | zuletzt gezahlter Preis |
| Durchschnittspreis | durchschnittlicher beobachteter Preis |
| Medianpreis | Median |
| Tiefstpreis | niedrigster beobachteter Preis |
| Höchstpreis | höchster beobachteter Preis |
| Preisänderung | gegenüber erstem oder Vergleichszeitraum |
| Letzter Kauf | Datum |
| Qualität | Vergleichbarkeit |

Die Tabelle muss sortierbar und durchsuchbar sein.

---

## 10.5 Preisberechnung

Wenn `quantity > 0` und `unit_price_cents` plausibel gefüllt ist, soll bevorzugt der Einzelpreis verwendet werden.

Falls kein Einzelpreis vorhanden ist:

```text
berechneter Einzelpreis =
total_price_cents / quantity
```

Bei fehlender oder ungültiger Menge darf kein künstlicher Einzelpreis berechnet werden.

---

## 10.6 Produktdetailseite

### Kopfbereich

- Originalbezeichnungen, unter denen das Produkt erkannt wurde
- normalisierter Produktname
- Kategorie
- Anzahl Käufe
- Anzahl Märkte
- erstes und letztes Kaufdatum

### Kennzahlen

- letzter Preis
- Durchschnittspreis
- Medianpreis
- Tiefstpreis
- Höchstpreis
- Preisveränderung
- typische Kaufhäufigkeit
- Gesamtausgaben

### Diagramm: Preisverlauf

Liniendiagramm mit:

- Einkaufsdatum auf der horizontalen Achse
- Einzelpreis auf der vertikalen Achse
- eigene Linie oder Punktdarstellung je Markt

Bei nur einem Datenpunkt darf kein irreführender Trend angezeigt werden.

Hover-Informationen:

- Datum
- Markt
- Originalproduktname
- Menge
- Einzelpreis
- Gesamtpreis
- Bon-Link

### Tabelle: Marktvergleich für das Produkt

Spalten:

- Markt
- Anzahl Käufe
- letzter Preis
- Durchschnittspreis
- Medianpreis
- Tiefstpreis
- Höchstpreis
- letztes Kaufdatum
- Aktualität
- Preisabweichung zum persönlichen Durchschnitt

### Warnhinweise

Mögliche Hinweise:

- unterschiedliche Schreibweisen erkannt
- möglicherweise unterschiedliche Packungsgrößen
- ungewöhnlich große Preisabweichung
- Einzelpreis fehlt
- Menge unklar
- nur ein Kauf vorhanden
- Preise älter als definierter Aktualitätszeitraum

---

# 11. Persönlicher Supermarkt-Preisindex

## 11.1 Ziel

Der persönliche Preisindex soll zeigen, wie die vom Nutzer beobachteten Preise eines Marktes im Verhältnis zu seinen marktübergreifenden Vergleichspreisen liegen.

Der Index ist kein allgemeiner Supermarktpreisindex.

---

## 11.2 Vergleichsprodukt

Ein Produkt darf zunächst nur dann einbezogen werden, wenn:

- `normalized_name` vorhanden ist
- das Produkt in mindestens zwei unterschiedlichen Märkten gekauft wurde
- ein plausibler Einzelpreis vorliegt
- die Preise innerhalb eines definierten Zeitfensters liegen

Empfohlenes Zeitfenster:

```text
letzte 180 Tage
```

Optional einstellbar:

- 30 Tage
- 90 Tage
- 180 Tage
- 365 Tage

---

## 11.3 Referenzpreis

Für jedes Produkt wird ein persönlicher Referenzpreis ermittelt.

Empfehlung:

```text
Median aller beobachteten Einzelpreise des Produkts
im gewählten Zeitraum
```

Der Median ist weniger anfällig für Ausreißer als der Mittelwert.

---

## 11.4 Produktbezogener Index

Berechnung:

```text
Marktpreis des Produkts / Referenzpreis des Produkts × 100
```

Beispiel:

```text
Marktpreis: 0,95 €
Referenzpreis: 1,00 €
Produktindex: 95
```

---

## 11.5 Marktindex

Der Marktindex ergibt sich aus dem Median oder gewichteten Mittel der Produktindizes.

Für die erste Version wird der Median empfohlen:

```text
Median aller Produktindizes eines Marktes
```

Interpretation:

| Index | Bedeutung |
|---:|---|
| 95 | etwa 5 % unter persönlichem Vergleichspreis |
| 100 | entspricht persönlichem Vergleichspreis |
| 108 | etwa 8 % darüber |

---

## 11.6 Mindestdatenbasis

Der Index soll nur als belastbar angezeigt werden, wenn mindestens folgende Bedingungen erfüllt sind:

- fünf vergleichbare Produkte
- drei Bons
- zwei unterschiedliche Einkaufstage
- keine überwiegend veralteten Preisbeobachtungen

Bei geringerer Datenbasis:

```text
Vorläufiger Preisindikator
```

statt:

```text
Preisindex
```

---

## 11.7 Qualitätsstufen

### Hoch

- mindestens 20 vergleichbare Produkte
- mindestens 10 Bons
- überwiegend aktuelle Daten

### Mittel

- mindestens 10 vergleichbare Produkte
- mindestens 5 Bons

### Niedrig

- mindestens 5 vergleichbare Produkte
- mindestens 3 Bons

### Nicht ausreichend

- weniger als 5 vergleichbare Produkte

Die Qualitätsstufe soll neben dem Index sichtbar sein.

---

# 12. Dashboard 6: Persönlicher Warenkorb

## 12.1 Zweck

Der persönliche Warenkorb vergleicht häufig gekaufte Produkte zwischen verschiedenen Supermärkten.

---

## 12.2 Warenkorbarten

### Automatischer Warenkorb

Automatisch ausgewählte Produkte:

- häufig gekauft
- in mehreren Märkten vorhanden
- aktuelle Preise vorhanden
- möglichst regelmäßig gekauft

### Manueller Warenkorb

Der Nutzer stellt selbst Produkte zusammen.

### Kategorien-Warenkorb

Beispielsweise:

- Frühstück
- Getränke
- Grundnahrungsmittel
- Haushalt
- Grillen

---

## 12.3 Warenkorbverwaltung

Funktionen:

- Produkt hinzufügen
- Produkt entfernen
- gewünschte Menge festlegen
- Produkt ersetzen
- Warenkorb benennen
- Warenkorb duplizieren
- Warenkorb löschen

---

## 12.4 Marktvergleich

Tabelle:

| Spalte | Inhalt |
|---|---|
| Markt | Marktname |
| Warenkorbpreis | Summe verfügbarer Produktpreise |
| Abdeckung | vorhandene Produkte von Gesamtprodukten |
| Preisstand | jüngstes und ältestes berücksichtigtes Datum |
| Abweichung | gegenüber günstigstem Markt |
| Datenqualität | hoch, mittel, niedrig |
| Fehlende Produkte | Anzahl oder Liste |

Ein Markt darf nur dann als günstigster Warenkorb dargestellt werden, wenn eine ausreichende Abdeckung vorhanden ist.

Empfohlene Mindestabdeckung:

```text
mindestens 80 %
```

Bei geringerer Abdeckung:

```text
Teilpreis, nicht vollständig vergleichbar
```

---

## 12.5 Diagramm: Warenkorbpreis nach Markt

Horizontales Balkendiagramm.

Darstellung:

- Markt
- vollständiger oder hochgerechneter Warenkorbpreis
- Abdeckungsgrad
- Kennzeichnung fehlender Produkte

Eine Hochrechnung sollte standardmäßig vermieden werden. Falls sie angeboten wird, muss sie deutlich als Schätzung gekennzeichnet sein.

---

## 12.6 Produktmatrix

Zeilen:

```text
Produkte im Warenkorb
```

Spalten:

```text
Märkte
```

Zellen:

- letzter beobachteter Preis
- Datum des Preises
- Abweichung zum günstigsten beobachteten Preis

Fehlende Werte:

```text
Kein aktueller Preis vorhanden
```

---

## 12.7 Beobachtetes Sparpotenzial

Berechnung für einen konkreten Einkauf oder Warenkorb:

```text
bezahlter Preis
minus
niedrigster aktueller beobachteter Vergleichspreis
```

Die Anzeige muss lauten:

```text
Beobachtetes Sparpotenzial
```

Hinweis:

```text
Die Vergleichspreise stammen aus deinen früher erfassten Einkäufen. Verfügbarkeit und Preis am konkreten Einkaufstag sind nicht bekannt.
```

---

# 13. Dashboard 7: Einkaufsverhalten

## 13.1 Zweck

Diese Seite zeigt Gewohnheiten, Einkaufsfrequenz und Veränderungen im Einkaufsverhalten.

---

## 13.2 Kennzahlenkarten

- Einkäufe pro Woche
- durchschnittliche Tage zwischen Einkäufen
- häufigster Einkaufstag
- durchschnittlicher Wochenbetrag
- Anteil Großeinkäufe
- Anteil Ergänzungseinkäufe

---

## 13.3 Diagramm: Einkäufe nach Wochentag

Balkendiagramm:

- Montag bis Sonntag
- Anzahl Einkäufe
- optional umschaltbar auf Ausgaben

Die Wochentage müssen chronologisch und nicht alphabetisch sortiert werden.

---

## 13.4 Diagramm: Einkaufsfrequenz

Liniendiagramm oder Säulendiagramm:

- Einkäufe pro Kalenderwoche
- Ausgaben pro Kalenderwoche

---

## 13.5 Großeinkauf und Ergänzungseinkauf

Die Anwendung kann Bons anhand der persönlichen Verteilung klassifizieren.

Empfohlene dynamische Regel:

### Großeinkauf

```text
Bonbetrag über dem 75. Perzentil
oder
Positionszahl über dem 75. Perzentil
```

### Ergänzungseinkauf

```text
Bonbetrag unter dem Median
und
Positionszahl unter dem Median
```

### Normaler Einkauf

Alle übrigen Bons.

Die Schwellenwerte sollen aus den persönlichen Daten abgeleitet werden und nicht pauschal als feste Eurobeträge definiert sein.

---

## 13.6 Diagramm: Einkaufstypen

Darstellung:

- Donutdiagramm für den aktuellen Zeitraum
- oder gestapelte Monatsbalken für die Entwicklung

Kategorien:

- Großeinkauf
- normaler Einkauf
- Ergänzungseinkauf

---

## 13.7 Wiederkaufrhythmus

Tabelle regelmäßig gekaufter Produkte:

| Spalte | Inhalt |
|---|---|
| Produkt | Produktname |
| Käufe | Anzahl |
| Ø Abstand | durchschnittliche Tage zwischen Käufen |
| Letzter Kauf | Datum |
| Erwarteter nächster Kauf | statistische Schätzung |
| Status | bald fällig, überfällig, unregelmäßig |

Die Anzeige „erwarteter nächster Kauf“ muss als Schätzung gekennzeichnet werden.

Eine Berechnung sollte erst ab mindestens drei Käufen erfolgen.

---

## 13.8 Marktwechsel und Einkaufskombinationen

Optionale Analyse:

- welche Märkte häufig innerhalb von drei Tagen besucht werden
- ob auf einen Großeinkauf häufig ein Ergänzungseinkauf folgt
- welche Märkte typischerweise kombiniert werden

Beispiel:

```text
Nach einem Einkauf bei Aldi folgt innerhalb von drei Tagen häufig ein Einkauf bei Edeka.
```

Diese Funktion ist erst bei ausreichender Datenbasis sinnvoll.

---

# 14. Dashboard 8: Bonübersicht

## 14.1 Zweck

Die Bonübersicht ermöglicht die Prüfung und Bearbeitung aller erfassten Supermarktbelege.

---

## 14.2 Filter

- Zeitraum
- Markt
- Betrag von/bis
- Status
- mit Abweichung
- ohne Datum
- ohne Positionen
- mit unkategorisierten Positionen
- mit Foto
- ohne Foto
- Suchbegriff in Produkten

---

## 14.3 Tabelle

Spalten:

- Datum
- Markt
- Adresse
- Bonbetrag
- Summe der Positionen
- Differenz
- Positionen
- unkategorisierte Positionen
- Foto vorhanden
- Status
- erstellt am
- zuletzt geändert
- Aktionen

Aktionen:

- Bon öffnen
- Bon bearbeiten
- Markt ändern
- Datum ergänzen
- Positionen bearbeiten
- Bon löschen

---

## 14.4 Bon-Detailansicht

Kopfbereich:

- Markt
- Adresse
- Einkaufsdatum
- Bonbetrag
- Bonfoto, falls vorhanden
- Datenqualitätsstatus

Positionstabelle:

- Originalname
- normalisierter Name
- Menge
- Einzelpreis
- Gesamtpreis
- Kategorie
- Status
- Bearbeiten

Zusätzlich:

```text
Summe der Positionen
Bonbetrag
Differenz
```

---

# 15. Dashboard 9: Datenqualität

## 15.1 Zweck

Die Datenqualitätsseite zeigt unvollständige, widersprüchliche oder möglicherweise falsch erkannte Daten.

Diese Seite ist wichtig, weil Preisvergleiche nur mit ausreichend zuverlässigen Daten sinnvoll sind.

---

## 15.2 Kennzahlenkarten

- Bons ohne Datum
- Bons ohne Positionen
- Bons mit Betragsabweichung
- Positionen ohne Kategorie
- Positionen ohne normalisierten Namen
- mögliche Produktdubletten
- mögliche Marktdubletten
- auffällige Preise
- Bons ohne Foto

---

## 15.3 Prüfung: Bonbetrag gegen Positionssumme

Berechnung:

```text
Positionssumme =
SUM(items.total_price_cents je receipt_id)

Differenz =
receipts.total_amount_cents - Positionssumme
```

Toleranz:

```text
0 bis 2 Cent
```

kann als Rundungsdifferenz akzeptiert werden.

Größere Abweichungen werden markiert.

Mögliche Ursachen:

- Rabatt nicht als Position erkannt
- Coupon fehlt
- Pfand oder Pfandrückgabe fehlt
- Position nicht erkannt
- Mengenfehler
- Bonbetrag falsch erkannt

---

## 15.4 Tabelle: Bons mit Abweichungen

Spalten:

- Datum
- Markt
- Bonbetrag
- Positionssumme
- Differenz
- mögliche Ursache
- Foto vorhanden
- Aktion „Prüfen“

Sortierung:

```text
größte absolute Differenz zuerst
```

---

## 15.5 Tabelle: Unkategorisierte Produkte

Spalten:

- Originalname
- normalisierter Name
- Anzahl Vorkommen
- Gesamtausgaben
- zuletzt gekauft
- bisherige Märkte
- vorgeschlagene Kategorie
- Aktion

Funktionen:

- Kategorie zuweisen
- Kategorie für alle identischen normalisierten Namen übernehmen
- Produkt ignorieren
- Produkt zusammenführen

---

## 15.6 Auffällige Preise

Ein Preis kann als auffällig markiert werden, wenn er deutlich vom Median desselben Produkts abweicht.

Beispielregel:

```text
Preisabweichung größer als 50 % vom Produktmedian
```

Die Anwendung darf den Wert nicht automatisch als Fehler korrigieren.

Mögliche Ursachen:

- andere Packungsgröße
- Mengenfehler
- Sonderangebot
- falsche Produkterkennung
- Gesamtpreis als Einzelpreis erkannt

---

## 15.7 Produktdubletten

Mögliche Dubletten sollen anhand ähnlicher Namen erkannt werden.

Beispiele:

- „Coca Cola Zero“
- „Coca-Cola Zero“
- „CocaCola Zero 1,5L“

Darstellung:

- Produkt A
- Produkt B
- Ähnlichkeitswert
- Anzahl Käufe
- Preisbereiche
- Aktion „Zusammenführen“
- Aktion „Getrennt lassen“

Eine Zusammenführung sollte rückgängig gemacht werden können.

---

# 16. Berechnungsregeln

## 16.1 Gesamtausgaben

Für finanzielle Gesamtauswertungen soll grundsätzlich der Bonbetrag verwendet werden:

```text
SUM(receipts.total_amount_cents)
```

Nicht die Summe der Positionen, da Rabatte, Pfand oder Erkennungsfehler zu Abweichungen führen können.

---

## 16.2 Kategorie- und Produktausgaben

Für Kategorie- und Produktauswertungen muss die Positionssumme verwendet werden:

```text
SUM(items.total_price_cents)
```

Dadurch können Kategorieausgaben von den gesamten Bonausgaben abweichen.

Diese Abweichung sollte transparent gemacht werden.

---

## 16.3 Durchschnittlicher Bon

```text
SUM(receipts.total_amount_cents)
/
COUNT(receipts.id)
```

---

## 16.4 Median-Bon

Median der Bonbeträge im gefilterten Zeitraum.

Falls die verwendete Datenbank keine direkte Medianfunktion unterstützt, kann der Median:

- per Window Function
- in einer vorberechneten Aggregation
- oder im Backend

ermittelt werden.

---

## 16.5 Positionen je Bon

```text
COUNT(items.id)
/
COUNT(DISTINCT receipts.id)
```

---

## 16.6 Verschiedene Produkte

```text
COUNT(DISTINCT items.normalized_name)
```

Leere normalisierte Namen dürfen nicht als Produkt gezählt werden.

---

## 16.7 Durchschnittlicher Produktpreis

Ein einfacher Mittelwert aller Käufe kann durch Mehrfachkäufe verzerrt werden.

Für die erste Version:

```text
AVG(unit_price_cents)
```

Zusätzlich sollte immer der Medianpreis berechnet werden.

Bei später verfügbaren Packungsgrößen sollte stattdessen ein Grundpreisvergleich erfolgen.

---

## 16.8 Veränderungen in Prozent

```text
(aktueller Wert - Vergleichswert)
/
Vergleichswert
× 100
```

Bei Vergleichswert null darf keine prozentuale Veränderung berechnet werden.

Anzeige:

```text
Kein Vergleich möglich
```

---

# 17. Drill-down und Interaktionen

## 17.1 Klickpfade

Empfohlene Interaktionen:

- Klick auf Markt → Markt-Detailseite
- Klick auf Kategorie → Kategorie-Detailseite
- Klick auf Produkt → Produktdetailseite
- Klick auf Diagrammwert → gefilterte Bon- oder Produktliste
- Klick auf Datenqualitätswarnung → konkrete Fehlerliste
- Klick auf Bon → Bon-Detailansicht

---

## 17.2 Tooltips

Tooltips sollen mindestens enthalten:

- vollständige Bezeichnung
- Wert
- Zeitraum
- Anzahl zugrunde liegender Datensätze
- gegebenenfalls Vergleichswert

Bei Preisindizes zusätzlich:

- Anzahl Vergleichsprodukte
- Qualitätsstufe
- Zeitraum

---

## 17.3 Leere Zustände

Für fehlende Daten müssen verständliche Zustände vorgesehen werden.

Beispiele:

```text
Für diesen Zeitraum wurden keine Supermarktbons gefunden.
```

```text
Für einen Marktvergleich liegen noch nicht genügend vergleichbare Produkte vor.
```

```text
Dieses Produkt wurde bisher nur einmal gekauft. Ein Preisverlauf ist noch nicht möglich.
```

Keine leeren Diagrammrahmen anzeigen.

---

# 18. Exportfunktionen

Empfohlene Exporte:

- Tabelle als CSV
- gefilterte Daten als CSV
- Dashboard-Zusammenfassung als PDF
- einzelne Diagramme als Bild
- Bonpositionen als CSV

Jeder Export muss die aktiven Filter berücksichtigen.

Im Export sollen enthalten sein:

- Exportdatum
- gewählter Zeitraum
- aktive Filter
- Datenbasis
- gegebenenfalls Qualitätshinweise

---

# 19. Mobile Darstellung

## 19.1 Kennzahlen

Auf kleinen Bildschirmen:

- ein oder zwei Kennzahlenkarten pro Zeile
- horizontales Scrollen vermeiden
- wichtigste Kennzahl zuerst

---

## 19.2 Diagramme

- Diagramme über volle Breite
- reduzierte Achsenbeschriftung
- Details über Berührung
- lange Marktnamen umbrechen oder sinnvoll kürzen
- vollständiger Name im Tooltip

---

## 19.3 Tabellen

Auf Smartphones sollen große Tabellen nicht vollständig als breite Raster dargestellt werden.

Alternativen:

- Kartenansicht je Datensatz
- wichtigste drei bis fünf Felder direkt anzeigen
- weitere Details aufklappbar
- Sortierung und Filter über separates Menü

---

# 20. Empfohlene Datenmodellerweiterungen

Für belastbare Preisvergleiche sollten langfristig zusätzliche Felder oder Tabellen ergänzt werden.

## 20.1 Supermarktkette

Zusätzlich zu einer einzelnen Filiale:

```text
chain_name
```

Beispiele:

- Edeka
- Rewe
- Aldi Nord
- Lidl

Damit können Filial- und Kettenauswertungen getrennt erfolgen.

---

## 20.2 Kanonisches Produkt

Empfohlen wird eine eigene Produkttabelle:

```text
products
```

Mögliche Felder:

| Feld | Bedeutung |
|---|---|
| `id` | Produkt-ID |
| `canonical_name` | einheitlicher Produktname |
| `brand` | Marke |
| `category` | Kategorie |
| `package_size` | Packungsgröße |
| `package_unit` | g, kg, ml, l, Stück |
| `ean` | Barcode |
| `base_unit` | Vergleichseinheit |
| `created_at` | Erstellungsdatum |

Die Bonposition verweist dann auf:

```text
product_id
```

---

## 20.3 Packungsgröße und Grundpreis

Zusätzliche Felder:

- Packungsgröße
- Packungseinheit
- Anzahl Einheiten
- Grundpreis
- Grundpreiseinheit

Beispiele:

```text
2,49 € pro 500 g
4,98 € pro kg
```

Erst damit sind unterschiedliche Packungsgrößen wirklich fair vergleichbar.

---

## 20.4 Positionstyp

Empfohlenes Feld:

```text
item_type
```

Mögliche Werte:

- product
- discount
- coupon
- deposit
- deposit_return
- subtotal
- fee
- unknown

Damit können Rabatte und Pfand korrekt getrennt analysiert werden.

---

## 20.5 Angebotskennzeichnung

Zusätzliche Felder:

- regulärer Preis
- bezahlter Preis
- Rabattbetrag
- Angebotskennzeichnung
- Couponkennzeichnung

Damit könnten später folgende Auswertungen entstehen:

- durch Angebote gesparter Betrag
- Anteil rabattierter Einkäufe
- Produkte, die überwiegend im Angebot gekauft werden

---

# 21. Performance und technische Umsetzung

## 21.1 Aggregationen

Bei wachsender Datenmenge sollten häufig benötigte Aggregationen nicht bei jedem Seitenaufruf vollständig neu berechnet werden.

Mögliche vorberechnete Ebenen:

- Tagesausgaben
- Monatsausgaben
- Ausgaben je Markt und Monat
- Ausgaben je Kategorie und Monat
- Produktpreise je Markt und Monat
- Datenqualitätsstatus je Bon

---

## 21.2 Filterabfragen

Alle Abfragen müssen grundsätzlich folgende Verknüpfung berücksichtigen:

```text
stores
JOIN receipts ON receipts.store_id = stores.id
JOIN items ON items.receipt_id = receipts.id
```

Bei reinen Bonkennzahlen darf nicht unkontrolliert mit `items` verknüpft und anschließend der Bonbetrag summiert werden. Sonst wird der Bonbetrag für jede Position vervielfacht.

Falsches Prinzip:

```text
SUM(receipts.total_amount_cents)
nach Join mit items
```

Richtig:

- Bons zunächst eindeutig aggregieren
- oder `receipts` separat auswerten
- Positionskennzahlen separat berechnen

---

## 21.3 Zeiträume

`purchase_date` sollte als echtes Datum ausgewertet werden.

Bons ohne Datum:

- nicht in zeitbezogene Diagramme aufnehmen
- in Gesamtauswertungen nur optional einbeziehen
- in Datenqualität anzeigen

Empfohlene globale Option:

```text
Bons ohne Datum in Gesamtsummen berücksichtigen
```

Standard:

```text
Nein
```

---

# 22. Datenschutz und Transparenz

Da Einkaufsdaten Rückschlüsse auf Gewohnheiten zulassen, sollte die Anwendung folgende Prinzipien berücksichtigen:

- keine unnötige Weitergabe von Daten
- keine öffentlichen Ranglisten
- keine automatische Veröffentlichung
- klare Information, wie Auswertungen berechnet werden
- Möglichkeit, Bons und Positionen zu korrigieren
- Möglichkeit, Daten zu exportieren und zu löschen

Preis- und Verhaltenserkenntnisse sollten als private persönliche Analyse behandelt werden.

---

# 23. Empfohlene Entwicklungsphasen

## Phase 1: Basis-Dashboard

Umfang:

- Einkaufsübersicht
- Zeitraumfilter
- Gesamtausgaben
- Anzahl Einkäufe
- Durchschnittsbon
- Ausgabenverlauf
- Ausgaben nach Markt
- Ausgaben nach Kategorie
- letzte Bons
- einfache Datenqualitätsprüfung

---

## Phase 2: Markt- und Produktanalyse

Umfang:

- Supermarktvergleich
- Markt-Detailseite
- Produktübersicht
- Produktdetailseite
- Preisverlauf
- marktübergreifender Produktvergleich
- Kategorienseite

---

## Phase 3: Persönlicher Preisvergleich

Umfang:

- persönlicher Preisindex
- Qualitätsstufen
- persönlicher Warenkorb
- beobachtetes Sparpotenzial
- Preisauffälligkeiten
- Vergleichsabdeckung

---

## Phase 4: Datenbereinigung und intelligente Funktionen

Umfang:

- Dublettenerkennung
- Produktzusammenführung
- Kategorie-Vorschläge
- Erkennung unterschiedlicher Packungsgrößen
- Wiederkaufrhythmus
- automatische Hinweise
- Angebotserkennung

---

# 24. Abnahmekriterien für die erste Version

Die erste Version gilt als fachlich funktionsfähig, wenn:

1. ausschließlich Supermarktbons ausgewertet werden können,
2. alle Dashboardwerte auf einen Zeitraum filterbar sind,
3. Bonbeträge nicht durch Positions-Joins vervielfacht werden,
4. Ausgaben nach Monat, Markt und Kategorie dargestellt werden,
5. Markt- und Produktdetails geöffnet werden können,
6. Bons ohne Datum sichtbar gekennzeichnet werden,
7. Abweichungen zwischen Bonbetrag und Positionssumme erkannt werden,
8. leere und unvollständige Daten verständlich behandelt werden,
9. alle Geldbeträge korrekt aus Cent in Euro dargestellt werden,
10. Filter auf Desktop und Smartphone nutzbar sind,
11. Preisvergleiche ihre Datenbasis und Aktualität anzeigen,
12. keine Aussage einen allgemeinen Marktpreis suggeriert,
13. Tabellen sortiert, gefiltert und durchsucht werden können,
14. Diagramme durch Klick zu den zugrunde liegenden Daten führen,
15. alle Kennzahlen nachvollziehbar definiert sind.

---

# 25. Priorisierte Startansicht

Für die erste produktive Startseite wird folgende Reihenfolge empfohlen:

## Zeile 1: Hauptkennzahlen

- Ausgaben im gewählten Zeitraum
- Anzahl Einkäufe
- Durchschnittlicher Bon
- Positionen je Einkauf

## Zeile 2: Zeitverlauf

- Ausgabenentwicklung über die Zeit

## Zeile 3: Verteilung

- Ausgaben nach Supermarkt
- Ausgaben nach Kategorie

## Zeile 4: Hinweise

- Veränderungen zum Vergleichszeitraum
- Datenqualitätsprobleme
- auffällige Preisentwicklungen

## Zeile 5: Letzte Einkäufe

- Tabelle der letzten Bons

Damit erhält der Nutzer zunächst einen schnellen Überblick und kann anschließend gezielt in Märkte, Kategorien, Produkte oder einzelne Bons wechseln.
