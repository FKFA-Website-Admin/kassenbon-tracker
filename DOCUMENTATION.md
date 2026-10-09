# Bon-Reader — Dokumentation

Kassenbons fotografieren, automatisch auslesen, auswerten. Dieses Dokument beschreibt
die App aus vier verschiedenen Blickwinkeln — such dir den Teil, der zu deinem
Informationsbedarf passt.

## Inhaltsverzeichnis

- [Teil 1 — Für Anwender](#teil-1--für-anwender)
- [Teil 2 — Management-Ebene](#teil-2--management-ebene)
- [Teil 3 — Technische Beschreibung](#teil-3--technische-beschreibung)
- [Teil 4 — Tools, Prozesse, Konfiguration](#teil-4--tools-prozesse-konfiguration)

---

# Teil 1 — Für Anwender

Dieser Teil setzt keine IT-Kenntnisse voraus.

## Was die App macht

Bon-Reader ist eine kleine private App für dein Handy: Du fotografierst einen
Kassenbon, die App liest automatisch aus, wo du eingekauft hast, was du gekauft hast
und was es gekostet hat. Daraus entstehen Auswertungen: Wie viel gibst du im Monat
aus? Bei welchem Markt am meisten? Wofür genau?

Es ist keine Banking-App und kein Cloud-Dienst eines großen Anbieters — die App
gehört dir, läuft auf deinem eigenen Cloudflare-Konto, und niemand sonst hat Zugriff
auf deine Daten.

## App installieren

Bon-Reader ist eine **PWA** (Progressive Web App) — sie lässt sich wie eine normale
App installieren, ganz ohne App Store:

1. Öffne die App-Adresse in Safari (iPhone) oder Chrome (Android)
2. Tippe auf das Teilen-Symbol (iPhone) bzw. die drei Punkte (Android)
3. Wähle **„Zum Home-Bildschirm hinzufügen"**
4. Ab jetzt startet die App über ein eigenes Icon, wie jede andere App auch

## Design und Bedienung

Die App ist bewusst reduziert gestaltet: helle, ruhige Flächen, große Tipp-Flächen,
wenig Text. Sie passt sich automatisch an die Systemeinstellung deines Handys an —
im Dunkelmodus wechseln Hintergrund und Farben entsprechend, ohne dass du etwas
einstellen musst.

**Updates**: Du musst nichts tun, damit neue Funktionen ankommen. Es reicht, die App
einmal zu schließen (aus der App-Übersicht wegwischen) und neu zu öffnen.

**Offline**: Ein Banner oben zeigt an, wenn keine Internetverbindung besteht. Neue
Bons lassen sich dann nicht erfassen (das Auslesen braucht eine Verbindung), bereits
gespeicherte Daten bleiben aber einsehbar, sobald du wieder online bist.

## Bon erfassen

![Ablauf: Foto bis Speichern](docs/diagrams/scan-flow.svg)

1. **Foto**: Tippe auf „Bon fotografieren" im Tab „Erfassen". Achte auf gute
   Beleuchtung und dass der ganze Bon sichtbar ist.
2. **Auslesen**: Tippe auf „Bon auslesen" — die App schickt das Foto zur
   automatischen Erkennung (das dauert ein paar Sekunden).
3. **Prüfen**: Markt, Datum, Artikel und Preise erscheinen in einem Formular. Die
   Erkennung ist gut, aber nicht perfekt — schau kurz drüber und korrigiere, was
   nicht stimmt.
4. **Speichern**: Ein Tipp auf „Bon speichern" schließt den Vorgang ab.

**Wichtig zu wissen**: Das Foto selbst wird **nirgends dauerhaft gespeichert** — es
dient nur der Erkennung und ist danach weg, auch nicht auf dem Server. Das spart
Speicherplatz und schützt deine Privatsphäre; der Nachteil ist, dass du ein
gespeichertes Foto später nicht mehr ansehen kannst, um z. B. den Originalbon zu
prüfen.

Falls du am selben Tag schon einen Bon vom selben Markt gespeichert hast, fragt die
App vor dem Speichern noch einmal nach — nützlich, falls du versehentlich denselben
Bon doppelt fotografiert hast, aber kein Hindernis, falls du tatsächlich zweimal
einkaufen warst.

## Bons ansehen, bearbeiten, löschen

Im Tab „Bons" siehst du alle erfassten Kassenbons, neueste zuerst. Ein Tipp auf einen
Bon öffnet die Detailansicht mit allen Positionen; von dort aus lässt sich der Bon
bearbeiten oder löschen.

## Die Auswertungen im Detail

Drei Tabs liefern Auswertungen: **Auswertung**, **Märkte** und **Produkte**. Für
jeden Baustein: wofür er da ist, wie er aufgebaut ist, welche Informationen er zeigt
— und welche Aussage du daraus ziehen kannst.

![Übersicht Tab Auswertung](docs/diagrams/mockup-auswertung.svg)

### ① Filterleiste

**Ziel**: Alle Auswertungen auf der Seite auf denselben Ausschnitt deiner Daten
einschränken, statt für jede Kennzahl einzeln filtern zu müssen.

**Aufbau**: Vier Auswahlfelder — Zeitraum, Vergleichszeitraum, Markt, Marktkategorie.

- **Zeitraum**: *Monat* (ein bestimmter Kalendermonat), *Jahr*, *Zeitraum* (frei
  wählbares Von–Bis), *Gesamter Zeitraum* (alles, was je erfasst wurde).
- **Vergleichszeitraum**: bestimmt, wogegen die Kennzahlenkarten oben vergleichen —
  *Vormonat*, *Vorjahreszeitraum*, *vorheriger Zeitraum gleicher Länge*, oder *kein
  Vergleich*. Bei „Gesamter Zeitraum" ist kein Vergleich möglich (es gibt keinen
  sinnvollen „Vorzeitraum" für „alles").
- **Markt** und **Marktkategorie**: Mehrfachauswahl — du kannst z. B. „EDEKA + famila"
  oder „Restaurant + Café" gleichzeitig auswählen.

**Aussage**: Damit lassen sich gezielte Fragen beantworten wie „Wie viel habe ich
letztes Jahr im Juni nur bei EDEKA für Lebensmittel ausgegeben?"

### ② Kennzahlenkarten

**Ziel**: Der schnelle Überblick — die vier wichtigsten Zahlen für den gewählten
Zeitraum.

**Informationen**:
- **Gesamtausgaben** — Summe aller Bonbeträge, plus Veränderung zum
  Vergleichszeitraum in Euro und Prozent.
- **Anzahl Einkäufe** — wie viele Bons im Zeitraum, ebenfalls mit Vergleich.
- **Ø Bon** — Durchschnittsbetrag pro Bon, mit dem **Median** als Zusatzangabe.
- **Positionen je Bon** — durchschnittliche Anzahl Artikel pro Einkauf.

**Warum Median neben Durchschnitt?** Ein einzelner sehr großer Einkauf kann den
Durchschnitt stark nach oben ziehen. Der Median (der mittlere Wert, wenn man alle
Bonbeträge der Größe nach sortiert) zeigt, was für dich „typisch" ist, unabhängig von
Ausreißern.

**Aussage**: „Gebe ich gerade mehr aus als sonst, und ist das ein einzelner
Großeinkauf oder ein genereller Trend?"

### ③ Ausgabenverlauf

**Ziel**: Zeigen, wie sich deine Ausgaben über die Zeit entwickeln.

**Aufbau**: Balkendiagramm, ein Balken pro Monat. Bei „Jahr" werden alle 12 Monate
gezeigt (auch die ohne Ausgaben, als leerer Balken); bei „Zeitraum"/„Gesamt" nur
Monate, in denen tatsächlich etwas erfasst wurde — sonst würde der Verlauf über
mehrere Jahre unübersichtlich lang und größtenteils leer.

Bei Zeitraum „Monat" wird das Diagramm ausgeblendet — ein einzelner Balken zeigt
keinen Verlauf.

**Aussage**: „Gibt es Monate, die auffallend teurer waren, und woran lag das?"

### ④ Ausgaben pro Markt / nach Marktkategorie

**Ziel**: Zeigen, wo dein Geld hingeht — nach einzelnem Markt und nach Art des
Geschäfts (Supermarkt, Restaurant, Café, Baumarkt, Drogerie, …).

**Aufbau**: Zwei Tabellen, jeweils Name, Anzahl Bons, Summe. „Ausgaben pro Markt"
blendet sich aus, sobald du in der Filterleiste bereits genau einen Markt ausgewählt
hast — die Tabelle wäre dann nur eine einzelne, redundante Zeile.

**Aussage**: „Bin ich hauptsächlich bei einem Markt, oder verteilt sich das? Gebe ich
mehr für Restaurantbesuche oder für den wöchentlichen Einkauf aus?"

### ⑤ Lebensmittel-Kategorien

**Ziel**: Innerhalb der Supermarkt-/Bäckerei-Einkäufe zeigen, wofür genau das Geld
ausgegeben wird (Obst & Gemüse, Fleisch/Wurst/Fisch, Milchprodukte, Getränke, …).

**Wichtig**: Diese Auswertung bezieht sich **nur auf Supermarkt- und
Bäckerei-Einkäufe** — bei einem Restaurantbesuch ergibt eine Lebensmittel-Kategorie
keinen Sinn. Pfand, Rabatte und ähnliche Positionen fließen ebenfalls nicht mit ein,
damit sie die Kategorien nicht verzerren.

**Aussage**: „Gebe ich anteilig viel für Süßes & Snacks aus? Wie hoch ist der Anteil
für Getränke?"

### ⑥ Letzte Einkäufe (mit Status)

**Ziel**: Ein schneller Blick auf die letzten Bons im gewählten Zeitraum — inklusive
Hinweisen auf mögliche Datenprobleme.

**Aufbau**: Tabelle mit Datum, Markt, Betrag und einem Status-Kennzeichen:

- **vollständig** — alles plausibel
- **Datum fehlt** — die Erkennung konnte kein Kaufdatum lesen
- **Abweichung X €** — die Summe der einzelnen Artikel weicht vom aufgedruckten
  Gesamtbetrag um mehr als 2 Cent ab (z. B. weil ein Rabatt oder Pfand nicht richtig
  erkannt wurde)

Ein Tipp auf eine Zeile öffnet den betreffenden Bon zur Kontrolle.

**Aussage**: „Gibt es Bons, die ich noch mal prüfen sollte?"

### ⑦ Preisvergleich

**Ziel**: Den Preisverlauf und Marktvergleich für ein bestimmtes Produkt ansehen.

**Aufbau**: Suchfeld — Eingabe eines Produktnamens (z. B. „Milch") zeigt alle Käufe
dieses Produkts über alle Märkte und Zeiträume hinweg, mit Marke, Preis, Markt und
Datum. Wenn die Packungsgröße erkannt wurde, erscheint zusätzlich der **Grundpreis**
(Preis pro Kilogramm/Liter) — nützlich, um wirklich vergleichbare Preise zu sehen,
auch wenn Packungsgrößen unterschiedlich sind.

**Grenzen, die du kennen solltest**: Die Datenbasis für echte Marktvergleiche ist
noch dünn — die meisten Produkte wurden bisher nur bei einem einzigen Markt gekauft.
Ein direkter „Markt A ist günstiger als Markt B"-Vergleich ist deshalb aktuell nur
für wenige Produkte wirklich aussagekräftig.

![Märkte-Tab](docs/diagrams/mockup-maerkte.svg)

### Märkte-Tab: Ketten im Vergleich / Märkte im Detail

**Ziel**: Vergleichen, wie viel du bei welcher Handelskette (EDEKA, REWE, ALDI, …)
bzw. welcher einzelnen Filiale ausgibst.

**Aufbau**: Zwei sortierbare Tabellen (auf eine Spaltenüberschrift tippen sortiert
danach):
- **Ketten im Vergleich** — alle Filialen einer Kette zusammengefasst: Anzahl
  Filialen, Bons, Ausgaben, Ø Bon.
- **Märkte im Detail** — jede einzelne Filiale: zusätzlich Median-Bon, Positionen je
  Einkauf, Anzahl verschiedener gekaufter Produkte, letzter Einkauf.

„Ohne Kette" sammelt eigenständige Betriebe ohne erkannte Filialkette (z. B. ein
einzelnes Restaurant).

**Aussage**: „Bei welcher Kette kaufe ich am meisten ein? Ist ein bestimmter Markt
eher ein Ergänzungs- oder ein Haupteinkauf für mich?"

![Produkte-Tab](docs/diagrams/mockup-produkte.svg)

### Produkte-Tab: Produktverwaltung

**Ziel**: Alle jemals erfassten Artikel an einem Ort einsehen — und falsche
Erkennungen korrigieren.

**Aufbau**: Suchfeld, zwei Kennzahlenkarten (Anzahl Produkte, davon ohne Kategorie),
darunter eine nach Ausgaben sortierte Liste. Ein Tipp auf ein Produkt öffnet ein
Bearbeitungsformular für Anzeigename, Marke, Kategorie und Packungsgröße.

**Wann solltest du hier korrigieren?** Die automatische Erkennung von Markennamen
und Kategorien ist eine Schätzung, keine Garantie — wenn dir ein offensichtlich
falscher Name oder eine falsche Marke auffällt (z. B. bei sehr abgekürzten
Bon-Texten), lohnt sich eine kurze Korrektur hier, weil sie sich sofort auf alle
Auswertungen auswirkt, die dieses Produkt einbeziehen.

## Häufige Fragen

**Warum sehe ich kein Foto mehr zu einem alten Bon?**
Fotos werden absichtlich nicht dauerhaft gespeichert (siehe „Bon erfassen" oben) —
das gilt für jeden Bon, nicht nur alte.

**Warum ist die Kategorie eines Artikels manchmal falsch?**
Die Kategorisierung läuft automatisch über eine KI-Texterkennung und ist nicht
perfekt, besonders bei stark abgekürzten Kassenbon-Texten. Korrigierbar im
Produkte-Tab.

**Ich sehe zwei Einträge für denselben Markt — was tun?**
Im Auswertung-Tab gibt es das Werkzeug „Märkte zusammenführen": den doppelt
erfassten Markt auswählen und mit dem richtigen zusammenführen. Zukünftige Bons mit
derselben (falschen) Schreibweise werden danach automatisch dem richtigen Markt
zugeordnet.

**Ich habe die App aktualisiert, sehe aber noch den alten Stand.**
App komplett schließen (aus der App-Übersicht wegwischen, nicht nur den Tab
wechseln) und neu öffnen.

**Was mache ich, wenn ein Bonbetrag nicht stimmt?**
Im Tab „Bons" den Bon öffnen und „Bearbeiten" wählen — alle Felder und Positionen
lassen sich anpassen.

## Was tun, wenn etwas nicht funktioniert

**„Du bist offline"-Banner erscheint.** Neue Bons lassen sich erst wieder erfassen,
sobald die Verbindung zurück ist — das Auslesen braucht eine Verbindung zum
Server. Bereits gespeicherte Bons und Auswertungen bleiben in der Zwischenzeit
einsehbar.

**„Der Bon konnte gerade nicht ausgelesen werden."** Erscheint, wenn die
Erkennung fehlschlägt (meist eine kurze Verbindungsstörung). Das Foto ist nicht
verloren — Verbindung prüfen und „Bon auslesen" erneut antippen.

**„Der Bon konnte gerade nicht gespeichert werden."** Erscheint beim Speichern.
Wie beim Auslesen bleiben alle eingegebenen Daten im Formular erhalten — nichts
geht verloren, ein erneuter Versuch nach kurzer Wartezeit reicht in der Regel.

**Die App reagiert gar nicht mehr oder zeigt eine leere Seite.** App komplett
schließen (aus der App-Übersicht wegwischen) und neu öffnen — das behebt die
meisten Aussetzer, da dabei ein frischer Serverabruf erzwungen wird (siehe
„Design und Bedienung" oben).

**Nichts davon hilft.** Dann liegt es voraussichtlich am Cloudflare-Dienst selbst
(sehr selten) — kurz warten und erneut versuchen ist in diesem Fall die einzig
sinnvolle Option, da die App keine eigene Serverinfrastruktur hat, die manuell
neu gestartet werden könnte.

---

# Teil 2 — Management-Ebene

## Zweck und Nutzen

Bon-Reader digitalisiert Kassenbons und macht das eigene Einkaufsverhalten
auswertbar — ohne manuelle Dateneingabe. Der Nutzen liegt in Transparenz über
Ausgaben (wie viel, wo, wofür) und in der Grundlage für spätere, gezieltere
Auswertungen (Preisentwicklung, Marktvergleich), sobald genug Daten vorliegen.

## Funktionsumfang im Überblick

- Kassenbon fotografieren und automatisch auslesen (Markt, Datum, Artikel, Preise)
- Automatische Einordnung: Marktkategorie, Handelskette, Artikelkategorie,
  Positionstyp (Ware/Pfand/Rabatt), kanonischer Produktname und Marke
- Manuelle Prüfung und Korrektur vor dem Speichern
- Erkennung möglicher Dubletten (gleicher Markt + gleiches Datum) und von
  Markt-Schreibvarianten (manuelles Zusammenführen mit dauerhaftem Merkeffekt)
- Auswertungs-Dashboard mit Zeitraum-/Markt-/Kategorie-Filtern, Kennzahlen,
  Zeitverlauf, Markt- und Kategorievergleich, Datenqualitäts-Hinweisen,
  Produkt-Preisvergleich
- Ketten- und Marktvergleich, Produktverwaltung mit Korrekturmöglichkeit
- Installierbar als App (PWA) auf dem Smartphone

## Stand der Umsetzung

**Fertig und produktiv im Einsatz**: der komplette Erfassungs-Workflow, die
Datenkategorisierung, das Auswertungs-Dashboard, Markt- und Produktverwaltung.

**Bewusst zurückgestellt** (Datenbasis noch zu gering oder geringere Priorität):

| Zurückgestellt | Grund |
|---|---|
| Persönlicher Preisindex (Markt A vs. B) | Nur 16 von 574 Produkten bisher bei ≥2 Märkten gekauft — Aussage wäre nicht belastbar |
| Persönlicher Warenkorb-Vergleich | Baut auf demselben dünnen Datengrund auf |
| Einkaufsverhalten-Dashboard (Wochentag, Rhythmus, Groß-/Ergänzungseinkauf) | Noch nicht umgesetzt, geringere Priorität |
| Kategorie-Zeitverlauf, Markt-Kategorie-Heatmap | Noch nicht umgesetzt |
| Export (CSV/PDF) | Noch nicht umgesetzt |
| Automatische Auffälligkeits-Hinweise („Getränke verursachen 27 % …") | Noch nicht umgesetzt |

Diese Liste stammt aus einem ausführlichen extern erstellten Fachkonzept
(`upload/Dashboard.md`), das als Richtschnur diente, aber bewusst nicht vollständig
umgesetzt wurde, um nicht auf eine noch zu dünne Datenbasis aufzusetzen.

## Kosten und Abhängigkeiten

Die App läuft vollständig auf **Cloudflare** (Pages, Workers, D1, R2, Workers AI) —
alles im Rahmen des kostenlosen Nutzungskontingents für den bisherigen, privaten
Umfang. Es gibt keine weiteren externen Abhängigkeiten (kein separates
KI-Anbieter-Konto, kein Drittanbieter-Hosting).

## Datenschutz auf einen Blick

- Fotos werden **nicht dauerhaft gespeichert** — sie dienen nur der Erkennung und
  werden danach verworfen (bewusste Entscheidung zugunsten von Speicherplatz und
  Privatsphäre).
- Alle Daten liegen ausschließlich im eigenen Cloudflare-Konto.
- **Kein Mehrbenutzer-Zugriffsschutz**: Die App hat keine Anmeldung — wer die
  App-Adresse kennt, hat vollen Zugriff. Das ist für den aktuellen, rein privaten
  Einsatz bewusst in Kauf genommen, nicht für einen Einsatz mit mehreren Personen
  oder sensibleren Daten geeignet.

## Bekannte Grenzen

- Die automatische Erkennung (Markt, Kategorie, Produktname) ist eine
  KI-gestützte Schätzung, keine hundertprozentige Garantie — Korrekturmöglichkeiten
  bestehen an mehreren Stellen in der App.
- Marktübergreifende Preisvergleiche sind aktuell nur eingeschränkt aussagekräftig,
  da die meisten Einkäufe bei einem einzigen Hauptmarkt stattfinden.

## Mögliche nächste Ausbaustufen

In der Reihenfolge wachsender Datenbasis-Anforderung: Export-Funktion → Einkaufsverhalten-Auswertung →
Kategorie-Zeitverlauf → (sobald mehr marktübergreifende Käufe vorliegen)
Preisindex und Warenkorb-Vergleich.

---

# Teil 3 — Technische Beschreibung

## Architektur-Überblick

![Architektur](docs/diagrams/architecture.svg)

Die App besteht aus zwei eigenständigen Cloudflare-Diensten:

- **Frontend** (`frontend/index.html`) — eine einzelne HTML-Datei ohne Framework
  und ohne Build-Step, deployt über **Cloudflare Pages**. Spricht die API per
  `fetch()` an.
- **Worker** (`worker/src/index.js`) — eine einzelne JavaScript-Datei, deployt als
  **Cloudflare Worker**, die sämtliche Routen, Geschäftslogik und
  Auswertungs-Abfragen enthält (`export default { async fetch(request, env) {...} }`
  mit einer einfachen `if (method === 'X' && path === 'Y')`-Kette, kein
  Router-Framework).

Der Worker bindet drei weitere Cloudflare-Dienste ein:
- **D1** (SQLite) — alle strukturierten Daten.
- **R2** (Objektspeicher) — technisch vorhanden (`kassenbon-tracker-photos`), aber
  aktuell ungenutzt (siehe Foto-Politik unten).
- **Workers AI** — das KI-Modell `@cf/mistralai/mistral-small-3.1-24b-instruct`,
  sowohl für die Bild-Erkennung (Vision) als auch für reine Text-Klassifizierung.

## Datenmodell

![Datenmodell](docs/diagrams/data-model.svg)

Vier Tabellen:

**`stores`** — ein Markt/Geschäft. `normalized_name`/`normalized_address` dienen der
Dublettenerkennung (Groß-/Kleinschreibung, Satzzeichen, ß/ss ignoriert).
`merged_into_id` verweist auf eine andere Store-Zeile, wenn dieser Eintrag manuell
als Dublette zusammengeführt wurde — die Zeile bleibt als Weiterleitung bestehen,
damit ein künftiger Scan mit derselben (falschen) Schreibweise automatisch beim
richtigen Markt landet, statt die Dublette erneut anzulegen.

**`receipts`** — ein Kassenbon. `total_amount_cents` ist der aufgedruckte
Gesamtbetrag (nicht die Summe der Positionen — diese Unterscheidung ist bewusst,
siehe unten). `r2_key` existiert als Spalte, ist aber seit der Foto-Politik immer
`NULL`.

**`items`** — eine Bonposition. `item_type` unterscheidet echte Artikel von Pfand,
Rabatt, Gebühr etc. `category` ist die Lebensmittel-Kategorie (nur bei
Supermarkt/Bäckerei gesetzt). `product_id` verweist auf die kanonische
Produkt-Zeile.

**`products`** — eine kanonische Produktidentität, eine Zeile je unterschiedlichem
normalisiertem Artikeltext. Enthält bereinigten Anzeigenamen, Marke, Kategorie sowie
optional Packungsgröße/-einheit (per Regex aus dem Artikeltext erkannt, niemals
geraten).

**Geldbeträge** werden durchgehend als Integer in Cent gespeichert
(`total_amount_cents`, `unit_price_cents`, …) und erst zur Anzeige in Euro
umgerechnet — vermeidet Float-Rundungsfehler bei Summen.

## Kernprozesse

### Scan-Ablauf

![Scan-Ablauf](docs/diagrams/scan-flow.svg)

1. **Foto** wird clientseitig auf max. 1600px Kantenlänge komprimiert (JPEG, Qualität
   0.8), bevor es zur API geht — spart Mobilfunk-Datenvolumen.
2. **`POST /api/receipts/parse`** schickt das Bild an das Vision-Modell. Der Prompt
   verlangt explizit sauber getrennte Felder (Markt-Name vs. Adresse) und einen
   `item_type` je Position, da das Modell sonst gelegentlich Kopfzeilentext in
   `store_name` mischt oder Pfand/Rabatt nicht von echten Artikeln unterscheidet.
   Fehlt das Kaufdatum, wird das heutige Datum als Startwert gesetzt (Bons werden
   fast immer sofort fotografiert).
3. Ein zweiter, **text-only** Aufruf (`classifyCategories()`) übernimmt: Marktkategorie,
   Handelskette, sowie je Artikel Lebensmittel-Kategorie, bereinigter Name und Marke.
   Getrennt vom Bild-Aufruf, damit dieselbe Funktion auch für die rückwirkende
   Kategorisierung alter Bons (ohne Foto) wiederverwendet werden kann.
4. Der Nutzer prüft/korrigiert im Frontend, bevor **`POST /api/receipts`** die
   endgültigen Daten speichert.

### Foto-Lebenszyklus

Bewusste Entscheidung: Fotos werden **niemals nach R2 hochgeladen**. Sie existieren
nur clientseitig zwischen Aufnahme und Speichern. Eine frühere Version lud Fotos
hoch und behielt sie dauerhaft; das wurde aus Kostengründen (R2-Speicherplatz)
zurückgebaut. Ein Upload-dann-sofort-Löschen wäre technisch gleichwertig gewesen,
aber unnötig aufwändiger (ein R2-Schreibvorgang, der sofort wieder gelöscht wird).

### Markt-Dublettenerkennung

Automatische Normalisierung (`normalize()`: Kleinschreibung, ß→ss, Satzzeichen
entfernt) fängt Schreibvarianten ab, aber nicht Tippfehler in der Adresse oder
unterschiedlich vollständige Firmennamen. Dafür existiert das manuelle
Zusammenführen-Werkzeug (`POST /api/stores/merge`): Bons werden auf den Zielmarkt
umgehängt, der Quellmarkt bleibt als Weiterleitung bestehen (`merged_into_id`).

### Produkt-Kanonisierung

`products.normalized_name` spiegelt bewusst dieselbe Normalisierung wie
`items.normalized_name` — es wird keine eigene Fuzzy-Matching-Logik für Produkte
eingeführt, sondern auf der bereits bestehenden Gruppierung aufgesetzt. Marke und
Kategorie werden einmal gesetzt und danach nicht automatisch überschrieben
(`COALESCE`-Logik) — eine manuelle Korrektur im Produkte-Tab bleibt so dauerhaft
bestehen, auch wenn ein künftiger Scan erneut eine (evtl. schlechtere) Vermutung
liefert.

## Frontend-Architektur

Eine einzelne HTML-Datei (`frontend/index.html`), fünf Tabs (`<section
class="tab">`), Umschaltung per JavaScript-Klasse, kein Client-seitiges Routing —
alles in einer Datei, ohne Framework und ohne Build-Step (siehe „PWA-Architektur"
unten für die Begründung).

## Design-System

Die Oberfläche folgt einem festen Satz an Design-Tokens, direkt als CSS-Variablen
im `<head>` von `frontend/index.html` definiert: Farben (`--bg`, `--card`, `--text`,
`--text-secondary`, `--accent`, `--success`, `--warning`, `--danger`, `--info`),
Radien (`--radius-input`, `--radius-button`, `--radius-card`). Verbindliche Vorgabe
dafür ist der **Design-Guide-Torsten-Apps-v1.0**
(`upload/Design-Guide-Torsten-Apps-v1.0.md`) — derselbe Guide, nach dem auch die
anderen privaten Apps gestaltet sind, damit alle als zusammengehörige Familie
wirken. Systemschrift statt Web-Font (`-apple-system, BlinkMacSystemFont, "Segoe
UI", Roboto, Helvetica, Arial, sans-serif`), Abstände auf einem 4px-Raster.

Wiederkehrende Bausteine, alle als CSS-Klassen im selben `<style>`-Block definiert:
Karten (`.card`), drei Button-Stufen (Primär/Sekundär/Text), Status-Hinweise
(`.notice-info` / `.notice-warning` / `.notice-success`), Mehrfachauswahl-Filter
(togglebare Chips für Markt/Marktkategorie).

**Hell-/Dunkelmodus**: eine einzige `@media (prefers-color-scheme: dark)`-Regel
überschreibt dieselben Variablennamen mit dunklen Werten (zusätzlich
`color-scheme: light dark` gesetzt, damit auch native Formularelemente mitziehen).
Komponenten enthalten selbst keine feste Farbe, ausschließlich `var(--…)` — der
komplette Farbsatz schaltet dadurch an einer einzigen Stelle um.

**Barrierefreiheit**: sichtbare Fokuszustände in der Akzentfarbe, Kontraste an den
Guide-Werten ausgerichtet (z.B. Sekundärtext `#65686D` auf `#FAFAF8` erfüllt WCAG AA
für normalen Text), Bedienflächen bei Buttons/Eingabefeldern mindestens 44px hoch.

## PWA-Architektur

**`manifest.json`**: Name „Bon-Reader", `start_url`/`scope` „/", `display:
standalone`, `theme_color` in der App-Akzentfarbe, drei Icon-Größen inklusive eines
`purpose: maskable`-Icons (nötig, damit Android das Icon nicht in ein Quadrat
beschneidet, sondern adaptiv an Form/Hintergrund des Homescreens anpasst).

**Service-Worker-Strategie** (`sw.js`, Cache-Name `bon-reader-shell-v2`): Die
App-Seite selbst (`index.html`) wird bewusst **network-first** geladen — bei jedem
Öffnen wird zuerst ein frischer Serverabruf versucht, der Cache dient nur als
Offline-Fallback. Icons und Manifest bleiben **cache-first**, da sie sich praktisch
nie ändern.

Grund für diese Aufteilung — die Cache-Falle, die wir gefunden und behoben haben:
Die ursprüngliche Version cachte auch die App-Seite nach dem
Stale-while-revalidate-Prinzip (sofort die gecachte Version zeigen, im Hintergrund
aktualisieren). Für eine App, die noch häufig weiterentwickelt wird, bedeutete das:
ein neues Deployment wurde erst beim **übernächsten** App-Start sichtbar — beim
ersten Öffnen nach einem Deploy sah man noch die alte Version, der
Hintergrund-Refresh kam zu spät, um das aktuelle Laden noch zu beeinflussen. Nach
der Umstellung auf network-first für genau dieses eine Dokument reicht
Schließen-und-neu-Öffnen, um die neue Version zu sehen.

**Safe-Area-Handling**: `viewport-fit=cover` im `<meta name="viewport">` plus
`env(safe-area-inset-top, 0px)` / `env(safe-area-inset-bottom, 0px)` als CSS-
Variablen (`--safe-top`, `--safe-bottom`), eingerechnet in Kopfbereich-Padding und
die untere Tab-Leiste — verhindert, dass Inhalte hinter der Notch oder dem
Home-Indikator moderner iPhones verschwinden.

**Warum kein Framework/Build-Step**: Eine einzelne HTML-Datei ohne React, Vue oder
Bundler hält die App wartbar, ohne Tooling-Overhead — kein `npm install` vor jeder
Änderung, kein Build-Schritt vor jedem Deploy, kein Versionskonflikt bei
Abhängigkeiten. Bei diesem Umfang (fünf Tabs, kein komplexes
Cross-Komponenten-State) überwiegt der Einfachheitsgewinn den Verzicht auf
Komponenten-Wiederverwendung, den ein Framework böte.

## KI-Einsatz

**Modell**: `@cf/mistralai/mistral-small-3.1-24b-instruct` über Cloudflare Workers
AI — kein separates KI-Konto, keine externen API-Kosten, abgerechnet über das
bestehende Cloudflare-Konto.

**Warum nicht Llama 3.2 Vision?** Metas Lizenz für dieses Modell schließt
EU-ansässige Nutzer/Firmen aus. Zusätzlich halluzinierte es bei einem Testbild
plausibel klingende, aber komplett erfundene Werte.

**Warum kein `response_format`/JSON-Modus?** Für dieses Modell war
schema-gebundenes JSON ca. 7× langsamer und brach bei echten Mehrpositions-Bons
öfter ab (`finish_reason: length`). Stattdessen: JSON-Format wird per
Prompt-Anweisung verlangt und die Antwort defensiv geparst (Markdown-Zäune
entfernen, ersten `{` bis letzten `}` extrahieren).

**Bekannte Schwäche**: Bei der ersten Version der Produkt-Kanonisierung übersetzte
das Modell gelegentlich deutsche Wörter ins Englische („Sahne" → „Cream"). Nach
Anpassung des Prompts (explizites Verbot der Übersetzung) und einem erneuten Durchlauf
über alle Produkte behoben.

## Datenschutz/Sicherheit auf Code-Ebene

- Keine Secrets im Repository — `wrangler.toml` enthält nur Ressourcen-Bezeichner
  (D1-Datenbank-ID, R2-Bucket-Name), keine Zugangsdaten.
- CORS ist offen (`Access-Control-Allow-Origin: *`), passend zu einer App ohne
  Authentifizierung — kein zusätzlicher Schutzmechanismus vorhanden.
- Keine Anmeldung/kein Nutzerkonto — bewusste Entscheidung für den privaten
  Charakter der App (siehe Teil 2, „Bekannte Grenzen").

---

# Teil 4 — Tools, Prozesse, Konfiguration

## Repository-Struktur

```
Kassenbon-Tracker/
├── wrangler.toml           Cloudflare-Konfiguration (D1/R2/AI-Bindings)
├── package.json            npm-Skripte (siehe unten)
├── migrations/             D1-Schema-Migrationen, fortlaufend nummeriert
│   ├── 0001_init.sql
│   ├── 0002_categories.sql
│   ├── 0003_store_merge.sql
│   └── 0004_product_chain_extensions.sql
├── worker/src/index.js     Die gesamte API (Routing + Logik)
├── frontend/
│   ├── index.html           Die gesamte App-Oberfläche
│   ├── manifest.json         PWA-Manifest
│   ├── sw.js                 Service Worker
│   └── icons/                 App-Icons (inkl. maskable)
├── upload/                  Referenzdokumente (Design-Guide, Fachkonzept)
└── docs/                    Diese Dokumentation und ihre Diagramme
```

## Lokale Einrichtung

```
npm install -g wrangler   # falls noch nicht vorhanden
cd Kassenbon-Tracker
wrangler login            # einmalig, verbindet mit dem Cloudflare-Konto
```

Es gibt keine lokalen `npm`-Abhängigkeiten im Projekt selbst (kein Build-Step,
keine Frontend-Bibliotheken) — `wrangler` ist das einzige benötigte Werkzeug.

## Deployment-Ablauf

Frontend und Worker werden **getrennt** deployt — es gibt keinen kombinierten
Deploy-Befehl:

```
# Worker (API) deployen
npx wrangler deploy

# Frontend deployen — --branch=main ist Pflicht, siehe Hinweis unten
npx wrangler pages deploy frontend --project-name=kassenbon-tracker --branch=main
```

Nach einem Worker-Deploy kann es einige Sekunden dauern, bis alle
Cloudflare-Standorte den neuen Stand ausliefern (kurzzeitig sind noch alte
Antworten möglich) — bei einem Testaufruf direkt nach dem Deploy ggf. einmal
wiederholen.

**Wichtig — `--branch=main` nicht vergessen**: Das Cloudflare-Pages-Projekt hat
`main` als Produktions-Branch hinterlegt, unser lokales Git-Repo heißt aber
`master`. `wrangler pages deploy` verwendet ohne `--branch`-Angabe automatisch
den aktuellen lokalen Git-Branch-Namen — das landet dann als **Vorschau**-Deployment
(eigene `<hash>.kassenbon-tracker.pages.dev`-Adresse), nicht als Produktion, und
die eigentliche App-Adresse (`kassenbon-tracker.pages.dev`) bleibt auf dem alten
Stand hängen, ohne dass eine Fehlermeldung erscheint. Das ist tatsächlich einmal
passiert und hat mehrere echte Deployments unbemerkt zu bloßen Vorschauen gemacht.

## Datenbank-Migrationen

Neue Migration anlegen: eine neue Datei `migrations/000N_beschreibung.sql` mit
fortlaufender Nummer, dann:

```
npx wrangler d1 migrations apply kassenbon-tracker-db --remote
```

Ohne `--remote` wirkt der Befehl nur auf eine lokale Test-Datenbank, nicht auf die
echten Daten.

## Befehls-Spickzettel

| Zweck | Befehl |
|---|---|
| Worker deployen | `npx wrangler deploy` |
| Frontend deployen | `npx wrangler pages deploy frontend --project-name=kassenbon-tracker --branch=main` |
| Migration anwenden | `npx wrangler d1 migrations apply kassenbon-tracker-db --remote` |
| SQL-Abfrage direkt ausführen | `npx wrangler d1 execute kassenbon-tracker-db --remote --command "SELECT …"` |
| SQL-Datei ausführen | `npx wrangler d1 execute kassenbon-tracker-db --remote --file datei.sql` |
| R2-Objekt löschen | `npx wrangler r2 object delete kassenbon-tracker-photos/<key> --remote` |
| Bucket-Info (Objektanzahl/Größe) | `npx wrangler r2 bucket info kassenbon-tracker-photos` |

## Konfigurationsdateien im Detail

**`wrangler.toml`** — bindet `DB` (D1), `RECEIPTS` (R2-Bucket) und `AI`
(Workers AI) an den Worker. Enthält die D1-Datenbank-ID (kein Geheimnis, aber
projektspezifisch).

**`frontend/manifest.json`** — App-Name, Start-URL, Theme-Farbe, drei Icon-Größen
inklusive eines `maskable`-Icons (für adaptive App-Icons auf Android).

**`frontend/sw.js`** — Cache-Name als Versionsnummer (`bon-reader-shell-v2`); bei
strukturellen Änderungen am Cache-Verhalten sollte diese Versionsnummer erhöht
werden, damit installierte Apps sauber auf den neuen Cache umsteigen.

## Bekannte Betriebseigenheiten

- **Kurze Verzögerung nach Deploy**: Ein Testaufruf direkt nach `wrangler deploy`
  kann vereinzelt noch „Not found" liefern, bis alle Edge-Standorte aktualisiert
  sind — meist innerhalb weniger Sekunden behoben.
- **PWA-Update-Verhalten**: Seit der Umstellung auf network-first für die
  App-Seite reicht Schließen-und-neu-Öffnen; ein manuelles Löschen von
  Service-Worker/Cache ist nicht mehr nötig.
- **Datumsarithmetik im Frontend**: Berechnungen für Vergleichszeiträume
  (`addDays`, `shiftYears`) laufen bewusst in UTC, nicht in lokaler Zeit — eine
  Mischung beider hatte in der deutschen Sommerzeit zu einer Verschiebung um einen
  Tag geführt.
- **Frontend-Deploy ohne `--branch=main`**: landet als Vorschau-Deployment statt
  Produktion, ohne Fehlermeldung — siehe „Deployment-Ablauf" oben. Im Zweifel nach
  einem Deploy mit `curl` direkt gegen `kassenbon-tracker.pages.dev` prüfen, ob die
  Änderung tatsächlich angekommen ist.

## Git-Workflow

Das Projekt ist ein eigenständiges Git-Repository (unabhängig von anderen
Projekten im selben übergeordneten Ordner). Es existiert bislang **kein
Remote-Repository** (z. B. GitHub) — Deployment läuft direkt über `wrangler`, nicht
über einen Git-Push-Workflow. Commits dienen aktuell ausschließlich der lokalen
Versionshistorie.
