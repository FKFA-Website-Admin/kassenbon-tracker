# Bon-Reader — Dokumentation

Kassenbons fotografieren, automatisch auslesen, auswerten. Dieses Dokument beschreibt
die App aus vier verschiedenen Blickwinkeln — such dir den Teil, der zu deinem
Informationsbedarf passt.

**Stand:** 23.12.2026 · Datenbank bis Migration 0010 · Code bis Commit „Packungsmenge beim Erfassen aus früheren Bons
und ähnlichen Namen vorbelegen".
Für die Nutzung der Daten in anderen Anwendungen (z. B. Finanz-Überblick) siehe
[Daten für andere Anwendungen nutzen](#daten-für-andere-anwendungen-nutzen) in Teil 3.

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

## Navigation im Überblick

Unten stehen fünf Bereiche:

| Bereich | Wofür |
|---|---|
| **Übersicht** | Startseite: nächster Einkauf mit Empfehlung, Sparpotenzial, offene Mengen und Geschmackstests, zuletzt erfasste Bons |
| **Erfassen** | Bon fotografieren, prüfen, speichern |
| **Einkaufen** | Nächster Einkauf (Empfehlung für das, was du gerade brauchst), Auswahl, feste Marktlisten, Zettel (Einkaufszettel → Einkaufsplan) |
| **Produkte** | Produktliste, Mengen vervollständigen, Marktpreise erfassen, Vergleichsgruppen |
| **Mehr** | Bons & Historie, Auswertungen, Märkte verwalten, Export (Marktpreise als CSV), Einstellungen der Einkaufsoptimierung |

Die Auswertungen wurden dabei nicht entfernt, sondern liegen unter **Mehr → Auswertungen**.
Unterseiten von „Mehr" haben oben einen Zurück-Link („‹ Mehr").

### Übersicht

Die Startseite zeigt vier Karten: **Nächster Einkauf** (Anzahl offener Artikel und die
Empfehlung, ob sich ein zusätzlicher Markt lohnt), **Sparpotenzial** (Ersparnis der festen
Marktlisten, mit Hinweis auf Datenlücken), **Offen** (Fortschritt der Mengen, offene
Geschmackstests) und **Zuletzt erfasst** (die drei neuesten Bons, antippbar).

## Bon erfassen

![Ablauf: Foto bis Speichern](docs/diagrams/scan-flow.svg)

![Tab Erfassen nach der Aufnahme](docs/diagrams/mockup-erfassen.svg)

1. **Foto**: Tippe auf „Bon fotografieren" im Tab „Erfassen". Achte auf gute
   Beleuchtung und dass der ganze Bon sichtbar ist.
2. **Auslesen**: Direkt nach der Aufnahme startet das Auslesen automatisch (das
   dauert ein paar Sekunden) – ein zweiter Tipp ist nicht nötig. Das Foto bleibt
   dabei sichtbar, mit zwei Schaltflächen **auf dem Foto**: dem Pfeil-Symbol
   (anderes Foto aufnehmen) und „Bon auslesen". Letzterer ist nur noch zum
   erneuten Versuch da, falls das Auslesen scheitert (z. B. kein Empfang).
3. **Prüfen**: Markt, Kategorie, Datum, Artikel und Preise erscheinen in einem
   Formular. Die Erkennung ist gut, aber nicht perfekt — schau kurz drüber und
   korrigiere, was nicht stimmt. Marktkategorie und Artikelkategorien sind bereits
   vorbelegt und lassen sich ändern. Unter jedem Artikel steht eine Zeile **Packung**
   (Menge + Einheit, z. B. 500 g): Sie wird nur ausgefüllt, wenn sie eindeutig im
   Bontext steht (z. B. „Käse 500G") oder die Packung der Variante bereits bekannt ist.
   „Vorschlag – bitte prüfen" heißt: nicht sicher. Fehlt sie, kannst du sie ergänzen
   oder später nachtragen.
4. **Speichern**: Ein Tipp auf „Bon speichern" schließt den Vorgang ab. Fehlen noch
   Packungsmengen, erscheint ein dezenter Hinweis („3 Mengen fehlen") mit den
   Schaltflächen „Jetzt ergänzen" und „Später".

**Wichtig zu wissen**: Das Foto selbst wird **nirgends dauerhaft gespeichert** — es
dient nur der Erkennung und ist danach weg, auch nicht auf dem Server. Das spart
Speicherplatz und schützt deine Privatsphäre; der Nachteil ist, dass du ein
gespeichertes Foto später nicht mehr ansehen kannst, um z. B. den Originalbon zu
prüfen.

Falls du am selben Tag schon einen Bon vom selben Markt gespeichert hast, fragt die
App vor dem Speichern noch einmal nach — nützlich, falls du versehentlich denselben
Bon doppelt fotografiert hast, aber kein Hindernis, falls du tatsächlich zweimal
einkaufen warst.

**Preis-Hinweis nach dem Speichern**: Hast du ein Produkt in derselben Menge schon
einmal bei einem *anderen* Markt gekauft und der Preis weicht spürbar ab (mehr als
5 Cent und mehr als 3 %), erscheint direkt nach dem Speichern eine Karte „Preis-
Hinweis", z. B. „ESN Designer Bar war hier 3,49 € — bei budni zuletzt 2,49 € (40 %
weniger)". Es werden höchstens fünf Hinweise gezeigt, die größten Unterschiede
zuerst. Der Vergleich nutzt ausschließlich deine eigenen, bereits erfassten Bons —
es ist kein allgemeiner Marktpreisvergleich. Mit „Ausblenden" schließt du die Karte;
sie verschwindet auch, sobald du das nächste Foto aufnimmst.

## Digitaler Bon (QR-Code-Link, PDF, Screenshot)

Manche Läden bieten den Bon per QR-Code an. Im Tab „Erfassen" gibt es dafür die Karte **Digitaler Bon**:

- **QR-Code scannen:** „QR-Code scannen" öffnet die Kamera; sobald der Code erkannt ist, wird der Link
  automatisch ausgelesen. Klappt die Kamera nicht (Zugriff verweigert), nimmst du mit „Foto vom QR-Code
  aufnehmen" ein Foto auf. Beim ersten Scan wird eine kleine QR-Bibliothek nachgeladen (Empfang nötig).
- **Link einfügen:** Den Link aus dem QR-Code (z. B. `https://live-backend.vectron.cloud/consumer-api/v2/digital-invoice/…`)
  in das Feld einfügen und „Link auslesen" tippen. Die App holt den Bon selbst ab und füllt das normale
  Prüfformular (Markt, Datum, Positionen, Summe, Kategorien) – danach wie gewohnt prüfen und speichern.
- **PDF oder Screenshot:** Mit „PDF oder Screenshot wählen" eine Datei aus Fotos/Dateien hochladen. PDFs mit
  Textebene (so wie digitale Bons sie liefern) werden direkt als Text gelesen; Screenshots laufen wie ein Foto
  durch die Bilderkennung.
- **Unterstützt:** Links von Vectron-Kassensystemen (`live-backend.vectron.cloud`) und von Samuelson-Kassensystemen
  (`digitalerbon.net`, z. B. Bäckerei Braaker Mühle) sowie EDEKA-e-Bons (`edeka.e-receipts.io`). Bei anderen Anbietern
  weist die App darauf hin; dann den Bon als PDF oder Screenshot hochladen. Weitere Anbieter lassen sich ergänzen.
- **Datenschutz:** Weder der Link noch das PDF werden gespeichert – nur das, was du im Formular bestätigst.
  Ein gescanntes PDF ohne Textebene kann nicht gelesen werden; dafür den Screenshot-Weg nutzen.

## Bons ansehen, bearbeiten, löschen

Unter **Mehr → Bons & Historie** („Meine Bons") siehst du alle erfassten Kassenbons, jeweils mit Kaufdatum und
der Uhrzeit, zu der du den Bon erfasst hast (Berliner Zeit; ebenso in „Zuletzt erfasst" auf der Übersicht und in der
Bon-Ansicht). Über „Sortieren nach" legst du die
Reihenfolge fest:

- **Neueste zuerst (Erfassung)** — Standard: der zuletzt eingescannte Bon steht oben,
  unabhängig vom Datum auf dem Bon
- **Kaufdatum**, neu → alt oder alt → neu
- **Betrag**, teuerster oder günstigster zuerst
- **Positionen**, meiste oder wenigste zuerst (der „umfangreichste" Bon)

Jede Karte zeigt Markt, Betrag, Kaufdatum, Marktkategorie und die Anzahl der
Positionen. Ein Tipp auf einen Bon öffnet die Detailansicht mit allen Positionen (mit
Kategorie, bei Pfand/Rabatt mit dem Positionstyp); von dort aus lässt sich der Bon
bearbeiten oder löschen.

## Die Auswertungen im Detail

Auswertungen und Planungshilfen verteilen sich auf **Mehr → Auswertungen**, **Mehr → Märkte
verwalten**, **Produkte** und **Einkaufen**. Für jeden Baustein: wofür er da ist, wie er aufgebaut
ist, welche Informationen er zeigt — und welche Aussage du daraus ziehen kannst.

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
  oder „Restaurant + Café" gleichzeitig auswählen. Verfügbare Marktkategorien:
  Supermarkt, Bäckerei, Restaurant, Café, Baumarkt, Drogerie, Tankstelle, Sonstiges.

**Wofür gilt der Filter?** Für die Kennzahlenkarten **und** alle Auswertungen
darunter (Verlauf, Markt-/Kategorietabellen, Lebensmittel-Kategorien, Letzte
Einkäufe). Zwei bewusste Ausnahmen: „Ausgaben pro Markt" zeigt immer nur
Supermärkte (siehe ④), und der **Preisvergleich** ganz unten durchsucht immer alle
Bons. Der Hinweistext direkt über dem Filter sagt das ebenfalls.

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

**Ziel**: Zeigen, wo dein Geld hingeht — nach einzelnem Supermarkt und nach Art des
Geschäfts (Supermarkt, Restaurant, Café, Baumarkt, Drogerie, Tankstelle, …).

**Aufbau**: Zwei Tabellen, jeweils Name, Anzahl Bons, Summe.

- **Ausgaben pro Markt** zeigt **nur Supermärkte** — unabhängig vom
  Kategorie-Filter oben. Restaurants, Cafés oder Tankstellen tauchen hier bewusst
  nicht auf; sie erscheinen in der zweiten Tabelle. So beantwortet die Tabelle die
  Frage „Wo kaufe ich hauptsächlich ein?", ohne dass einzelne Restaurantbesuche das
  Ranking verwässern.
- **Auf einen Markt tippen** schlüsselt ihn auf: Die Seite stellt den Markt-Filter
  auf genau diesen Markt und springt zu „Lebensmittel-Kategorien" — dort siehst du,
  wofür du bei *diesem* Markt Geld ausgibst.
- Sobald in der Filterleiste genau ein Markt ausgewählt ist, blendet sich „Ausgaben
  pro Markt" aus — die Tabelle wäre dann nur eine einzelne, redundante Zeile.
- **Ausgaben nach Marktkategorie** vergleicht die Geschäftsarten untereinander.

**Aussage**: „Bin ich hauptsächlich bei einem Markt, oder verteilt sich das? Gebe ich
mehr für Restaurantbesuche oder für den wöchentlichen Einkauf aus? Und was kaufe ich
bei meinem Hauptmarkt eigentlich vor allem?"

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

**Aufbau**: Eingabefeld und petrolfarbener Button „Vergleichen". Die Eingabe eines
Produktnamens (z. B. „Milch") zeigt alle Käufe dieses Produkts über alle Märkte und
Zeiträume hinweg, mit Marke, Preis, Markt und Datum. Der Preisvergleich ignoriert die
Filterleiste und durchsucht immer alle Bons. Wenn die Packungsgröße erkannt wurde,
erscheint zusätzlich der **Grundpreis** (Preis pro Kilogramm/Liter) — nützlich, um
wirklich vergleichbare Preise zu sehen, auch wenn Packungsgrößen unterschiedlich sind.

**Günstigster und teuerster Eintrag**: In der Ergebnisliste sind der günstigste
(grün) und der teuerste Kauf (orange) als Markierung am Marktnamen hervorgehoben —
verglichen wird dabei **nur innerhalb derselben Menge**. Eine einzelne Packung wird
also nie mit einem Sechserpack verglichen. Haben alle denselben Preis oder gibt es nur
einen Eintrag je Menge, gibt es nichts hervorzuheben.

**Grenzen, die du kennen solltest**: Die Datenbasis für echte Marktvergleiche ist
noch dünn — die meisten Produkte wurden bisher nur bei einem einzigen Markt gekauft.
Ein direkter „Markt A ist günstiger als Markt B"-Vergleich ist deshalb aktuell nur
für wenige Produkte wirklich aussagekräftig.

### ⑧ Märkte zusammenführen (ganz unten)

**Ziel**: Einen Markt, der versehentlich unter zwei Schreibweisen erfasst wurde (z. B.
Tippfehler in der Postleitzahl), zu einem einzigen Eintrag zusammenfassen.

**Aufbau**: Zwei Auswahlfelder — „Diesen Markt …" und „… zusammenführen in diesen
Markt" — plus Button „Zusammenführen" mit Sicherheitsabfrage. Alle Bons des ersten
Markts werden dem zweiten zugeordnet. Künftige Scans mit derselben (falschen)
Schreibweise landen danach automatisch beim richtigen Markt. Das Werkzeug steht
bewusst am Ende der Seite: Es ist Pflege, kein tägliches Werkzeug.

![Märkte-Tab](docs/diagrams/mockup-maerkte.svg)

### Märkte (Mehr → Märkte verwalten): Ketten im Vergleich / Märkte im Detail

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

**Aufbau**: Suchfeld mit zwei Sichten:

- **Preise & Märkte** (Standard): Wo gibt es welche Variante zu welchem Preis? Die Suche findet alle Produkte, die
  alle Suchwörter enthalten (Reihenfolge egal; „Bio Honig" findet auch „Honig Bio"; „bio" passt auch auf Produkte,
  die als Bio markiert sind). Je Markt und Variante steht der letzte bekannte Preis (Bon oder im Markt erfasst) mit
  Packung, Datum und **Grundpreis** (€/kg, €/l, €/Stück), nach Einheit gruppiert und nach Grundpreis sortiert; der
  günstigste aktuelle Preis ist markiert. Angebote (auch abgelaufene) und Preise, die älter sind als die
  eingestellten Tage, sind gekennzeichnet und werden nicht als „günstigster" geführt. Ist die Packungsmenge nicht
  bestätigt, steht der Eintrag unter „Ohne Grundpreis" (Menge unter „Mengen" ergänzen). Ein Tipp öffnet das Produkt
  zum Bearbeiten.
- **Verwalten**: zwei Kennzahlenkarten (Anzahl Produkte, davon ohne Kategorie), darunter eine nach Ausgaben
  sortierte Liste. Ein Tipp auf ein Produkt öffnet ein Bearbeitungsformular für Anzeigename, Marke, Kategorie und
  Packungsgröße.

**Wann solltest du hier korrigieren?** Die automatische Erkennung von Markennamen
und Kategorien ist eine Schätzung, keine Garantie — wenn dir ein offensichtlich
falscher Name oder eine falsche Marke auffällt (z. B. bei sehr abgekürzten
Bon-Texten), lohnt sich eine kurze Korrektur hier, weil sie sich sofort auf alle
Auswertungen auswirkt, die dieses Produkt einbeziehen.

![Planung-Tab](docs/diagrams/mockup-planung.svg)

### Produkte-Tab: Mengen vervollständigen

**Ziel**: Jedem Artikel seine Packungsgröße geben, damit Preise pro kg, Liter oder Stück
vergleichbar werden (400 g und 500 g Paprika lassen sich nur so fair vergleichen).

**Aufbau**: Im Tab „Produkte" oben auf **Mengen** tippen. Ein Balken zeigt den Fortschritt
(„X von Y aktiven Stammprodukten vergleichbar"). Darunter stehen die Artikel, deren Menge
noch nicht bestätigt ist — aktive Stammprodukte zuerst, nach Kaufhäufigkeit der letzten
12 Monate und Ausgaben sortiert. Pro Artikel siehst du den letzten Bontext, Markt und Preis,
dazu Menge und Einheit (ggf. mit Vorschlag) und die Option „für diese Variante merken".

**Regeln**: Mengen werden **nie geraten**, nur aus dem Bontext erkannt oder vorgeschlagen;
bestätigen musst du. Mit „für diese Variante merken" gilt die Menge als Standardpackung und
wird auf ältere Bons desselben Artikels übertragen — außer bei loser Ware und bei
Positionen, deren Preis stark abweicht (vermutlich eine andere Packungsgröße; die bleiben
offen). Alle Änderungen werden protokolliert.

**Menge schon beim Erfassen vorbelegt (seit 16.12.2026):** Beim Auslesen eines Bons sucht die App die Menge in dieser
Reihenfolge: (1) Angabe im Bontext, (2) Gewicht bei loser Ware, (3) Standardpackung der Produktvariante, (4) **früher
bestätigte Packung desselben Produkts** (gilt als bestätigt, wenn sich die letzten bestätigten Käufe nicht
widersprechen), (5) **Packung eines ähnlich geschriebenen Produkts** (z. B. „OATLY BARISTA HAFERDRI" ↔ „Oatly Hafer
Baris"; nur als **Vorschlag**, den du bestätigst). Eine neue Sorte („Quarkcreme Mango" statt „Kirsch") oder ein
einzelnes Wort („Apfel") wird bewusst nicht zugeordnet. Zahlungszeilen wie „Bar", „Rückgeld" oder „Posten" zählen nicht
mehr als Artikel.

**Bio**: Im Produkt-Bearbeiten-Formular gibt es das Feld **Bio** (ungeklärt / ja / nein).
„Bio …", „Bio Greno", „BIOE" und „Alnatura" im Namen führen nur zu einem **Vorschlag**
(„Als Bio übernehmen"); „ungeklärt" ist nicht dasselbe wie „nein".

### Produkte-Tab: Marktpreise erfassen

**Ziel**: Preise direkt im Markt (z. B. ALDI Ahrensburg oder famila) eintragen — auch ohne Bon.

**Aufbau**: Im Tab „Produkte" auf **Marktpreise** tippen, Markt wählen. Die Liste zeigt die
aktiven Stammprodukte nach Kategorien mit dem letzten bekannten Preis dieses Marktes (aus
Bons oder manuell erfasst), dem Grundpreis und einem Hinweis „veraltet" nach 60 Tagen.
Für einen Markt, der noch nicht in der Liste steht (z. B. Rossmann oder dm vor Ort),
legst du ihn mit „+ Neuen Markt anlegen" an (Name, optional Adresse, Kategorie) — ein Bon ist
dafür nicht nötig. „Preis erfassen" öffnet pro Artikel: Menge, Einheit, Preis, Bio (ja/nein/ungeklärt),
Angebot (mit optionalem Ende), Bemerkung und optional eine **andere Marke/Eigenmarke**
(z. B. famila „Jeden Tag") — sie wird als eigene Variante angelegt und dem Stammprodukt
als Alternative zugeordnet. Neue Preise werden als Verlauf **angehängt**, alte nie
überschrieben. „Alle Marktpreise als CSV laden" exportiert Bon- und Marktpreise mit
Grundpreis, Bio, Quelle und Datum für Excel.

### Preise und Mengen im Markt ohne Empfang

Im Markt gibt es oft kein Netz. Mengen und Marktpreise lassen sich deshalb **ohne Verbindung**
eingeben:

- **Eingaben gehen nicht verloren:** Alles, was du tippst, wird sofort als Entwurf auf dem Gerät
  gesichert – auch wenn du die App schließt oder neu öffnest. Beim Speichern einer Zeile bleiben
  alle anderen Zeilen und Eingaben unverändert stehen.
- **Speichern ohne Empfang:** Ist keine Verbindung da, landet der Eintrag in einer Warteschlange
  auf dem Gerät („⏳ auf dem Gerät gespeichert, wird gesendet, sobald Empfang da ist"). Oben erscheint
  ein Hinweis mit der Anzahl wartender Einträge und dem Knopf „Jetzt senden".
- **Automatisch senden:** Sobald wieder Empfang da ist (oder du die App öffnest), werden die Einträge
  nacheinander gesendet. Ein Eintrag wird nie doppelt gespeichert. Lehnt der Server einen Eintrag ab,
  erscheint ein Hinweis mit Grund.
- **Listen offline:** Die zuletzt geladene Mengen- und Preisliste ist auch ohne Verbindung da
  („Offline-Stand von …"). **Tipp:** Öffne die Liste des Marktes einmal mit Empfang, bevor du losgehst.
- Nicht offline möglich: Bons fotografieren und auslesen (braucht den Server) sowie Auswertungen.

### Produkte-Tab: Vergleich (Vergleichsgruppen)

**Ziel**: Preise verschiedener Varianten fair vergleichen — nach Grundpreis (€/kg, €/l,
€/Stück), nicht nach Packungspreis — und dabei nur Alternativen werten, die du akzeptierst.

**Aufbau**: Im Tab „Produkte" auf **Vergleich** tippen. Eine **Vergleichsgruppe** fasst
Varianten zusammen, die für denselben Zweck taugen könnten, z. B. „Bio-Paprika rot" oder
„Haferdrink (Oatly Barista)". Je Gruppe legst du die Einheit für den Grundpreis fest und ob
**Bio bevorzugt** ist. Jedes Produkt in der Gruppe hat eine **Freigabe**:

| Freigabe | Bedeutung |
|---|---|
| identisch | dasselbe Produkt (z. B. andere Schreibweise auf dem Bon) |
| gleichwertig (freigegeben) | du akzeptierst es als Ersatz |
| Geschmackstest offen | günstiger Kandidat, noch nicht probiert – wird **nicht** als Ersparnis gerechnet |
| abgelehnt / unklar | wird nicht gewertet |

Jeder Preis in der Gruppe trägt einen ausdrücklichen **Status**: *vergleichbar*,
*Geschmackstest offen*, *Bio-Abweichung* (bei „Bio bevorzugt": nicht Bio oder Bio ungeklärt),
*Menge fehlt*, *Preis veraltet* (älter als 60 Tage oder Angebot abgelaufen) oder *nicht
vergleichbar* (falsche Einheit, abgelehnt, Freigabe unklar). Als **bester Preis** zählt nur
der niedrigste Grundpreis mit Status *vergleichbar*; Angebote werden getrennt ausgewiesen.
**Bio bevorzugt, Nicht-Bio nur als Hinweis**: Ist „Bio bevorzugt" gesetzt, zählen nur Bio-Preise
als Ersparnis. Ein Nicht-Bio-Preis, der sonst alle Kriterien erfüllt (Menge, Freigabe, frisch),
wird dennoch **als Hinweis** angezeigt, wenn er deutlich günstiger ist (Standard: mindestens 25 %
unter dem besten Bio-Preis, einstellbar unter Einkaufen → Marktlisten → Einstellungen) oder wenn
es gar keinen Bio-Preis gibt. Er wird nie in die Ersparnis eingerechnet — die Entscheidung bleibt
bei dir. Der Hinweis erscheint in der Gruppe, in den Marktlisten und im „Nächsten Einkauf".
Neue Produkte starten immer als „unklar"; mit „Alle noch unklaren als gleichwertig freigeben"
gibst du eine ganze Gruppe auf einmal frei (einzelne lassen sich danach wieder ändern). „Bio Greno"/„Biogreno" gelten auch ohne gesetztes
Bio-Feld als Bio; „Bio" im Namen ist dagegen nur ein Vorschlag.

**Vorbelegte Gruppen**: Haferdrink (Oatly Barista; My Vay als Geschmackstest offen, keine
Sojadrinks), Bio-Paprika rot, Chips Paprika/Ungarisch, Bio-Olivenöl extra nativ, Äpfel (süß,
knackig), Stremellachs und Bier alkoholfrei (Störtebeker). Nur Schreibvarianten desselben
Artikels sind als „identisch" eingetragen – alles andere wartet auf deine Entscheidung.

**Preis-Hinweis nach dem Speichern**: Er nutzt jetzt dieselbe Logik. Verglichen wird nur mit
bestätigter Menge (Grundpreis), derselben Variante oder freigegebenen Gruppenmitgliedern, bei
Bio-Vorgabe nur mit Bio und nur mit frischen Preisen. Bei unbekannter Menge, Bio-Abweichung
oder ungetesteten Alternativen erscheint kein Hinweis.

### Einkaufen: Marktlisten (fest, optimiert)

**Ziel**: Mit möglichst wenigen Marktbesuchen möglichst viel sparen — nicht einzelnen
Schnäppchen hinterherfahren. Die App prüft, ob sich ein zusätzlicher Markt für den **ganzen
Warenkorb** lohnt.

**So wird gerechnet**: Grundlage sind deine aktiven Stammprodukte, ihre Kaufhäufigkeit in den
letzten 12 Monaten und ihre typische Einkaufsmenge. Der **Basismarkt** (Standard: der Markt mit
den meisten Bons, einstellbar) ist die Referenz. Für jeden anderen Markt wird der Preis für
dieselbe Menge verglichen — mit dem Produkt selbst oder einer **freigegebenen** Alternative aus
einer Vergleichsgruppe, nur mit bestätigter Menge, passendem Bio-Status und frischem Preis
(Standard: nicht älter als 60 Tage; Angebote zählen für feste Listen nicht). Ein zusätzlicher
Markt kommt nur dann auf die Liste, wenn die Ersparnis je Einkauf die **Mindestersparnis**
(Standard 5 €) erreicht; die Ersparnis bezieht sich auf einen Einkaufsrhythmus von 14 Tagen.
Fehlt ein Preis, wird **nichts geschätzt**: Der Artikel bleibt im Basismarkt, mit Hinweis
(„Menge fehlt", „Preis im Basismarkt unbekannt oder veraltet").

**Ansichten**: *Wenige Marktbesuche* (Standard: zusätzlicher Markt erst ab Mindestersparnis)
und *Maximale Ersparnis* (jeder Markt mit positivem Vorteil bis zur maximalen Marktzahl). Oben
steht die Zusammenfassung („X € Ersparnis je Einkauf, rund Y € im Jahr") und für nicht
gewählte Märkte, wie viel sie bringen würden und dass sie unter der Schwelle liegen.

**Listen**: Pro gewähltem Markt eine nach Kategorien sortierte Liste mit Menge, Preis,
Packung und Grundpreis; Haken zum Abhaken im Markt (bleiben auf dem Gerät gespeichert), „Liste
kopieren" und „Als CSV laden". Unter **Einstellungen** änderst du Basismarkt, Mindestersparnis,
maximale Marktzahl, Einkaufsrhythmus und die Gültigkeitsdauer von Preisen.

**Wichtig**: Die Empfehlung ist nur so gut wie die Datenlage. Solange viele Produkte keine
bestätigte Menge haben und Vergleichsmärkte (z. B. ALDI Ahrensburg) keine aktuellen Preise,
lautet das ehrliche Ergebnis „Basismarkt reicht". Mengen (Tab Produkte → Mengen) und
Marktpreise (Tab Produkte → Preise) verbessern das.

### Einkaufen: Nächster Einkauf (dynamische Empfehlung)

**Ziel**: Für das, was du **jetzt** brauchst, die beste Aufteilung auf Märkte finden — und nur
dann einen zusätzlichen Markt empfehlen, wenn sich der Besuch für genau diesen Einkauf lohnt.

**So funktioniert es**: Grundlage ist deine **Auswahl** (siehe nächster Abschnitt) mit den
gewählten Mengen; bereits gekaufte (abgehakte) Artikel zählen nicht mehr. Die Rechenregeln
sind dieselben wie bei den festen Marktlisten (frische Preise, bestätigte Mengen, Bio-Vorrang,
nur freigegebene Alternativen, Mindestersparnis je Zusatzmarkt). Pro Markt siehst du die
Einkaufsliste mit Menge, Preis und Grundpreis, die **Summe** der bekannten Preise (plus Anzahl
der Artikel ohne Preis), die **Ersparnis gegenüber dem Basismarkt**, den **Preisstand** (ältester
verwendeter Preis) und Hinweise wie „Menge fehlt", „Preis nicht mehr aktuell" oder „Test offen"
(eine günstigere Alternative, die du noch nicht freigegeben hast — sie ist **nicht** eingerechnet).

**Abhaken**: Mit dem Haken im Markt markierst du einen Artikel als gekauft. Das wird
gespeichert; beim Neuberechnen wird er nicht mehr geplant. Speicherst du einen Bon, auf dem ein
geplanter Artikel steht, gilt er automatisch als gekauft (keine doppelte Planung).

**Ansichten**: wie bei den Marktlisten „Wenige Marktbesuche" (Standard) und „Maximale
Ersparnis"; „Neu berechnen" aktualisiert die Empfehlung. Es gibt keine automatische Bestellung
und keine Aussage über Live-Verfügbarkeit.

### Einkaufen: Zettel (Einkaufszettel → Einkaufsplan)

Unter **Einkaufen → Zettel** wird euer Zettel zum Plan:

1. **Zettel eingeben**: per Foto („Zettel fotografieren" oder „Foto wählen", Handschrift wird gelesen) oder
   einfach tippen – eine Zeile pro Artikel. Gelesene Zeilen landen im Textfeld und lassen sich korrigieren
   (Handschrift kann falsch gelesen werden). Durchgestrichenes, Überschriften und Kritzeleien werden ignoriert.
   Der Text bleibt auf dem Gerät gespeichert, bis du „Zettel leeren" drückst. Das Foto selbst wird nicht gespeichert.
2. **Schreibweise**: „2x Milch", „2 Milch" oder „Milch 2x" für die Menge; „Bio" vor dem Namen bevorzugt Bio
   (Nicht-Bio zählt dann nicht, wird aber als Hinweis gezeigt, wenn deutlich günstiger).
3. **Plan berechnen**: Jede Zeile wird zuerst deterministisch zugeordnet – ein **konkretes Produkt**
   („Exquisa Quark Genuss") oder eine **Warengruppe** („Quark", „Milch"). Was so nicht erkannt wird, ordnet das
   KI-Modell einer Warengruppe zu (Kennzeichnung „automatisch zugeordnet"); bleibt es unklar, steht die Zeile als
   „nicht erkannt" da – lieber keine Zuordnung als eine falsche.
4. **Ergebnis**:
   - **Empfehlung**: der Markt mit der geringsten Gesamtsumme (mindestens 80 % der Positionen mit Preis) und – nur
     wenn sie die Mindestersparnis je Zusatzbesuch erreicht – ein zusätzlicher Markt (gleiche Regeln wie bei den Marktlisten).
   - **Hinweise zu einzelnen Artikeln**: *freigegebene Alternative günstiger als das genannte Produkt* (z. B. Hausmarke
     statt Marken-Quark), *deutlich günstiger in einem anderen Markt* (ab 20 % und 0,50 €, auch unterhalb der
     Besuchsschwelle), und *günstigere Alternativen, die noch nicht freigegeben sind* – diese zählen **nicht**, du
     kannst sie unter Produkte → Vergleich freigeben.
   - **Märkte im Vergleich**: je Markt Summe der Positionen mit Preis und eine *Vergleichssumme*, in der fehlende
     Positionen zum besten bekannten Preis anderswo ergänzt sind, damit Märkte mit unterschiedlicher Abdeckung fair
     vergleichbar sind.
   - **Je Position**: Zuordnung, Menge (die übliche Packungsmenge aus euren bestätigten Bons × Anzahl) und der beste
     Preis je Markt mit Produktvariante, Packung, Preisstand und Angebot; bei konkreten Produkten das gewünschte
     Produkt neben der Alternative. Fehlt die Menge, werden nur Grundpreise (€/kg, €/l) gezeigt; fehlt ein
     vergleichbarer Preis, steht der Grund da (z. B. „Menge fehlt", „Freigabe unklar").

Es werden keine Preise erfunden: Positionen ohne bestätigte Menge, Freigabe oder aktuellen Preis fließen nicht in
Summen ein. Je mehr Mengen bestätigt und Gruppen freigegeben sind, desto vollständiger wird der Plan.

### Einkaufen: Auswahl und Einkaufsliste

Im Tab „Einkaufen" wechselst du oben zwischen **Nächster Einkauf**, **Auswahl** (Einkaufsliste
und Stammartikel, siehe unten), **Marktlisten** (feste Listen, siehe oben) und **Zettel** (siehe oben).

**Auswahl auf dem Server**: Deine Auswahl und die Mengen werden im Konto gespeichert und gelten
auf allen Geräten. Beim ersten Öffnen nach dem Update wird die bisherige lokale Auswahl des
Geräts übernommen. Über „Weiteres Produkt hinzufügen" kannst du auch Artikel aufnehmen, die
keine Stammartikel sind; sie lassen sich mit „Aus der Auswahl entfernen" wieder abwählen.

**Ziel**: Aus deinen bisherigen Bons eine Einkaufsliste ableiten — mit den Artikeln,
die du regelmäßig kaufst und die jetzt wahrscheinlich wieder fällig sind — und
anschließend prüfen können, wo sie am günstigsten zu bekommen sind (auch online).

**Aufbau**: Zwei Karten.

- **Einkaufsliste** (oben): Deine aktuelle Auswahl. Pro Artikel steht die Menge (zum
  Ändern antippen), der bisherige Preis und der Markt, bei dem du ihn meist kaufst,
  sowie vier **Suchlinks** (aufklappbar unter „Online suchen") — Idealo, Google Shopping, REWE Online und Amazon. Ein
  Tipp öffnet dort die Suche nach genau diesem Artikel (Marke und Packungsgröße
  sind im Suchbegriff enthalten). Darunter „Liste kopieren" (als Text, z. B. für eine
  Nachricht) und „Als CSV laden" (für Excel; mit Artikel, Marke, Menge, Packung,
  bisherigem Preis, üblichem Markt und Suchbegriff).
- **Stammartikel** (unten): Alle Artikel, die du an mindestens **drei verschiedenen
  Tagen** gekauft hast, mit Häkchen zum Auswählen.

**Informationen je Stammartikel**: der typische Kaufabstand („alle ~13 Tage"), wann
du ihn zuletzt gekauft hast, der übliche Preis, die **Kaufhäufigkeit** („12× gekauft ·
ca. 1× pro Monat (letzte 12 Monate)") und ein Status:

| Status | Bedeutung |
|---|---|
| **überfällig** | Der letzte Kauf liegt deutlich länger zurück als sonst üblich (mehr als das 1,2-Fache des Kaufabstands). |
| **bald fällig** | Du bist kurz davor, ihn wieder zu brauchen (ab dem 0,7-Fachen des Kaufabstands). |
| (kein Hinweis) | Noch nicht fällig. |
| **länger nicht gekauft** | Mehr als das 2,5-Fache des üblichen Abstands her — vermutlich hast du die Marke gewechselt oder kaufst ihn nicht mehr. Diese Artikel sind standardmäßig ausgeblendet („Auch länger nicht gekaufte anzeigen"). |

Der Kaufabstand ist der **Median** der Abstände zwischen den Kauftagen — ein einzelner
langer Urlaub verzerrt ihn dadurch nicht. Fälliges ist beim ersten Öffnen
vorausgewählt; deine Änderungen werden im Konto gespeichert. „Auswahl auf Fälliges
zurücksetzen" stellt den Ausgangszustand wieder her.

**Obst und Gemüse nach Gewicht**: Artikel, deren Preis stark schwankt (typisch für
lose Ware wie Äpfel oder Möhren), haben keine Stückzahl („nach Gewicht"). Ein Preisvergleich
ist trotzdem sinnvoll – über den Preis je kg –, deshalb gibt es auch hier die Suchlinks.

**Wichtig**: Der Tab liefert die *Liste* und die Suchwege. Die eigentlichen
Online-Preise ruft die App nicht ab — dafür gibt es keine zuverlässige Schnittstelle,
und Preise vieler Märkte hängen vom einzelnen Standort ab. Die Prüfung machst du
über die Suchlinks oder lässt sie außerhalb der App recherchieren.

**Aussage**: „Was brauche ich vermutlich als Nächstes — und wo bekomme ich es
günstiger?"

## Häufige Fragen

**Warum fehlt bei vielen Artikeln die Packungsmenge?**
Sie steht auf älteren Bons meist nicht im Text. Im Tab „Produkte → Mengen" kannst du sie für
deine Stammprodukte einmal eintragen und dabei „für diese Variante merken" aktiv lassen.

**Warum sehe ich kein Foto mehr zu einem alten Bon?**
Fotos werden absichtlich nicht dauerhaft gespeichert (siehe „Bon erfassen" oben) —
das gilt für jeden Bon, nicht nur alte.

**Warum ist die Kategorie eines Artikels manchmal falsch?**
Die Kategorisierung läuft automatisch über eine KI-Texterkennung und ist nicht
perfekt, besonders bei stark abgekürzten Kassenbon-Texten. Korrigierbar im
Produkte-Tab.

**Ich sehe zwei Einträge für denselben Markt — was tun?**
Unter **Mehr → Auswertungen** gibt es ganz unten das Werkzeug „Märkte zusammenführen": den doppelt
erfassten Markt auswählen und mit dem richtigen zusammenführen. Zukünftige Bons mit
derselben (falschen) Schreibweise werden danach automatisch dem richtigen Markt
zugeordnet.

**Warum fehlen in „Ausgaben pro Markt" meine Restaurants und Cafés?**
Diese Tabelle zeigt bewusst nur Supermärkte. Alle Geschäftsarten im Vergleich findest
du direkt darunter bei „Ausgaben nach Marktkategorie".

**Wie nehme ich die Einkaufsliste mit?**
Unter „Einkaufen → Auswahl" bei der Einkaufsliste „Liste kopieren" (Text) oder „Als CSV laden"
(Excel) wählen. Die Auswahl selbst bleibt auf dem Gerät gespeichert.

**Warum steht ein Artikel nicht in der Einkaufsplanung?**
Stammartikel sind nur Artikel, die an mindestens drei verschiedenen Tagen gekauft
wurden. Hast du ihn länger nicht gekauft, ist er unter „Auch länger nicht gekaufte
anzeigen" zu finden. Summen-, Pfand- und Rabattzeilen zählen nie als Artikel.

**Ich habe die App aktualisiert, sehe aber noch den alten Stand.**
App komplett schließen (aus der App-Übersicht wegwischen, nicht nur den Tab
wechseln) und neu öffnen.

**Was mache ich, wenn ein Bonbetrag nicht stimmt?**
Unter **Mehr → Bons & Historie** den Bon öffnen und „Bearbeiten" wählen — alle Felder und Positionen
lassen sich anpassen.

## Was tun, wenn etwas nicht funktioniert

**Ein Fenster „Zugangsschlüssel" erscheint.** Die App ist geschützt. Gib den Zugangsschlüssel (`APP_KEY`) einmal je Gerät
ein; er steht in der Datei `export/ACCESS_KEYS.txt` auf dem Rechner, auf dem die App verwaltet wird. Erscheint das Fenster
erneut mit „nicht akzeptiert", ist der Schlüssel falsch oder wurde ersetzt. Eingaben aus dem Markt ohne Empfang bleiben auf
dem Gerät und werden nach der Eingabe gesendet.

**„Du bist offline"-Banner erscheint.** Neue Bons lassen sich erst wieder erfassen,
sobald die Verbindung zurück ist — das Auslesen braucht eine Verbindung zum
Server. Bereits gespeicherte Bons und Auswertungen bleiben in der Zwischenzeit
einsehbar.

**„Der Bon konnte gerade nicht ausgelesen werden."** Erscheint, wenn die
Erkennung fehlschlägt (meist eine kurze Verbindungsstörung). Das Foto ist nicht
verloren — Verbindung prüfen und „Bon auslesen" erneut antippen (das Auslesen startet sonst automatisch nach der Aufnahme).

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
Aus den regelmäßig gekauften Artikeln entsteht außerdem eine Einkaufsplanung, mit
der sich gezielt nach günstigeren Bezugsquellen suchen lässt.

## Funktionsumfang im Überblick

- Kassenbon fotografieren und automatisch auslesen (Markt, Datum, Artikel, Preise)
- Automatische Einordnung: Marktkategorie, Handelskette, Artikelkategorie,
  Positionstyp (Ware/Pfand/Rabatt), kanonischer Produktname und Marke
- Manuelle Prüfung und Korrektur vor dem Speichern
- Preis-Hinweis direkt nach dem Speichern, wenn dasselbe Produkt bei einem anderen
  bereits erfassten Markt spürbar günstiger oder teurer war
- Erkennung möglicher Dubletten (gleicher Markt + gleiches Datum) und von
  Markt-Schreibvarianten (manuelles Zusammenführen mit dauerhaftem Merkeffekt)
- Bon-Liste mit wählbarer Sortierung (Erfassung, Datum, Betrag, Positionen)
- Auswertungs-Dashboard mit Zeitraum-/Markt-/Kategorie-Filtern und wählbarem
  Vergleichszeitraum, Kennzahlen, Zeitverlauf, Supermarkt-Ranking mit Aufschlüsselung
  nach Lebensmittel-Kategorien, Kategorievergleich, Datenqualitäts-Hinweisen,
  Produkt-Preisvergleich mit Hervorhebung von günstigstem/teuerstem Kauf
- Ketten- und Marktvergleich, Produktverwaltung mit Korrekturmöglichkeit
- Einkaufsplanung: Stammartikel mit Kaufrhythmus und Fälligkeit, Einkaufsliste mit
  Export (Text/CSV) und Suchlinks zu Preisvergleichsdiensten
- Packungsmengen je Bonposition (aus dem Bontext, nie geraten), Nachpflege „Mengen
  vervollständigen", Bio-Status je Produktvariante (mit Namensvorschlag)
- Vergleichsgruppen mit Freigabe je Variante, „Bio bevorzugt" und Grundpreisvergleich (€/kg, €/l,
  €/Stück); Preis-Hinweis nutzt dieselbe Logik
- Dynamische Einkaufsempfehlung für die aktuelle Auswahl (serverseitig gespeichert, geräteübergreifend,
  mit Abhaken und automatischem „gekauft" beim Bon-Speichern) und neue Navigation mit Übersicht
- Optimierte Marktlisten: Warenkorbvergleich über mehrere Märkte mit Mindestersparnis je
  Zusatzbesuch, Ansichten „Wenige Marktbesuche" / „Maximale Ersparnis", Listen zum Abhaken
- Manuell erfasste Marktpreise ohne Bon (mit Verlauf, Angebot, Eigenmarken-Alternativen)
  und CSV-Export aller Preise mit Grundpreis
- Digitale Bons per QR-Code, Link, PDF oder Screenshot (Vectron, Samuelson/digitalerbon.net); Auslesen startet
  nach der Aufnahme automatisch
- Einkaufszettel → Einkaufsplan: Zettel fotografieren (Handschrift) oder tippen, Produkte und Gruppen finden,
  Märkte vergleichen, Alternativen (z. B. Hausmarke) und Marktempfehlung
- Preissuche unter Produkte: wo gibt es welche Variante zu welchem Preis (mit Grundpreis)
- Offline-Betrieb für Mengen und Marktpreise (Entwürfe, Warteschlange, Listen-Cache)
- Installierbar als App (PWA) auf dem Smartphone

## Stand der Umsetzung

**Fertig und produktiv im Einsatz**: der komplette Erfassungs-Workflow, die
Datenkategorisierung, das Auswertungs-Dashboard, Markt- und Produktverwaltung, der
Preis-Hinweis beim Speichern, die Einkaufsplanung sowie (V2, Lieferung 1) Packungsmengen,
Mengen-Nachpflege und manuelle Marktpreise, (Lieferung 2) Vergleichsgruppen mit Bio- und
Freigaberegeln, (Lieferung 3) optimierte Marktlisten, (Lieferung 4) dynamische Einkaufsempfehlung
und neue Navigation. Der Plan steht in `docs/V2-Umsetzungskonzept.md`. Danach kamen Direktimporte von
Marktpreisen (ALDI, famila, REWE), digitale Bons (Vectron, Samuelson, EDEKA), Offline-Betrieb, der Einkaufszettel-Plan,
die Preissuche, die Erfassungs-Uhrzeit in der Bon-Liste, der Zugriffsschutz per Zugangsschlüssel (`APP_KEY`/`READ_KEY`),
EDEKA-e-Bons und die Vorbelegung der Packungsmenge beim Erfassen. **Offen** aus V2: Zusammenführen doppelter
Produktvarianten per Weiterleitung (`products.merged_into_id`).

**Bewusst zurückgestellt** (Datenbasis noch zu gering oder geringere Priorität):

| Zurückgestellt | Grund |
|---|---|
| Persönlicher Preisindex (Markt A vs. B) | Die meisten Produkte wurden bisher nur bei einem Markt gekauft — Aussage wäre nicht belastbar. Wird mit den manuellen Marktpreisen und den Vergleichsgruppen (V2) angegangen. |
| Persönlicher Warenkorb-Vergleich | Baut auf demselben dünnen Datengrund auf |
| Einkaufsverhalten-Dashboard (Wochentag, Groß-/Ergänzungseinkauf) | Noch nicht umgesetzt, geringere Priorität. Der „Wiederkaufrhythmus" aus dem Konzept ist als Einkaufsplanung umgesetzt. |
| Kategorie-Zeitverlauf, Markt-Kategorie-Heatmap | Noch nicht umgesetzt |
| Export (CSV/PDF) allgemein | Als CSV exportierbar sind die Einkaufsliste und alle Marktpreise (`/api/prices/export.csv`). Bons mit Positionen und Auswertungen gibt es nur über die API-Abfragen, nicht als Datei (siehe „Daten für andere Anwendungen nutzen"). |
| Automatischer Online-Preisabruf | Bewusst nicht in der App: keine zuverlässige Preis-Schnittstelle, Preise hängen vom Standort ab. Stattdessen Suchlinks. |
| Automatische Auffälligkeits-Hinweise („Getränke verursachen 27 % …") | Noch nicht umgesetzt |

Diese Liste stammt aus einem ausführlichen extern erstellten Fachkonzept
(`upload/Dashboard.md`), das als Richtschnur diente, aber bewusst nicht vollständig
umgesetzt wurde, um nicht auf eine noch zu dünne Datenbasis aufzusetzen.

## Kosten und Abhängigkeiten

Die App läuft vollständig auf **Cloudflare** (Pages, Workers, D1, R2, Workers AI) —
alles im Rahmen des kostenlosen Nutzungskontingents für den bisherigen, privaten
Umfang (Workers-Free-Tarif; Observability bleibt kostenlos, es sind keine Workers-Logs aktiviert). Die engste Grenze ist
das D1-Tageslimit von 5 Mio. gelesenen Zeilen (siehe „Bekannte Betriebseigenheiten"). Es gibt keine weiteren externen Abhängigkeiten (kein separates
KI-Anbieter-Konto, kein Drittanbieter-Hosting).

## Datenschutz auf einen Blick

- Fotos werden **nicht dauerhaft gespeichert** — sie dienen nur der Erkennung und
  werden danach verworfen (bewusste Entscheidung zugunsten von Speicherplatz und
  Privatsphäre).
- Alle Daten liegen ausschließlich im eigenen Cloudflare-Konto.
- Der **Quellcode** liegt in einem öffentlichen GitHub-Repository
  (`FKFA-Website-Admin/kassenbon-tracker`), damit andere die App nachbauen können.
  Die API-Adresse steht im Frontend-Code (`const API` in `frontend/index.html`) und damit im öffentlichen Repository.
  Das Repository enthält keine Bon-Daten, Fotos oder Zugangsdaten — nur Code,
  Migrationen und Dokumentation. Exporte mit persönlichen Einkaufsdaten (Ordner
  `export/`) sind per `.gitignore` ausgeschlossen.
- **Zugriffsschutz per Zugangsschlüssel** (seit 06.11.2026): Die API antwortet nur, wenn ein geheimer Schlüssel im
  Header mitgeschickt wird (`X-Access-Key` oder `Authorization: Bearer`). Die App fragt ihn einmal je Gerät ab und
  merkt ihn sich im Browser. Es gibt zwei Schlüssel: `APP_KEY` (voller Zugriff, nur für die App) und `READ_KEY`
  (nur Lesen, für andere Anwendungen). Es gibt weiterhin keine Benutzerkonten – wer den Schlüssel hat, hat den
  jeweiligen Zugriff. Das ist für den privaten Einsatz gedacht, nicht für mehrere Personen mit unterschiedlichen Rechten.

## Bekannte Grenzen

- Die automatische Erkennung (Markt, Kategorie, Produktname) ist eine
  KI-gestützte Schätzung, keine hundertprozentige Garantie — Korrekturmöglichkeiten
  bestehen an mehreren Stellen in der App.
- Marktübergreifende Preisvergleiche sind aktuell nur eingeschränkt aussagekräftig,
  da die meisten Einkäufe bei einem einzigen Hauptmarkt stattfinden.
- Je Bon wird nur das **Kaufdatum** gespeichert, keine Uhrzeit des Einkaufs, keine Zahlungsart und keine
  MwSt.-Beträge (die Erfassungszeit `created_at` gibt es, sie ist aber nicht die Kaufzeit).
- Doppelte Produktvarianten (andere Schreibweise auf dem Bon) sind getrennte Produkte mit getrenntem Preisverlauf.

## Mögliche nächste Ausbaustufen

In der Reihenfolge wachsender Datenbasis-Anforderung: allgemeine Export-Funktion →
Einkaufsverhalten-Auswertung → Kategorie-Zeitverlauf → (sobald mehr marktübergreifende
Käufe vorliegen) Preisindex und Warenkorb-Vergleich. Die Einkaufsplanung zeigt bereits
Kaufhäufigkeiten (Käufe gesamt, Käufe pro Monat) je Stammartikel.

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

Tabellen (Stand Migration 0010): `stores`, `receipts`, `items`, `products`, `price_observations`, `audit_log`,
`product_groups`, `product_group_members`, `settings`, `plan_items` (dazu die Cloudflare-eigene `d1_migrations`).
Die Kern-Tabellen im Detail (die Grafik zeigt nur den Stand der ersten vier):

**`stores`** — ein Markt/Geschäft. `normalized_name`/`normalized_address` dienen der
Dublettenerkennung (Groß-/Kleinschreibung, Satzzeichen, ß/ss ignoriert).
`merged_into_id` verweist auf eine andere Store-Zeile, wenn dieser Eintrag manuell
als Dublette zusammengeführt wurde — die Zeile bleibt als Weiterleitung bestehen,
damit ein künftiger Scan mit derselben (falschen) Schreibweise automatisch beim
richtigen Markt landet, statt die Dublette erneut anzulegen.

**`receipts`** — ein Kassenbon. Spalten: `id`, `store_id`, `purchase_date` (Text `YYYY-MM-DD`, kann `NULL` sein),
`currency` (Standard `EUR`), `total_amount_cents` (kann `NULL` sein), `created_at`/`updated_at` (UTC,
`YYYY-MM-DD HH:MM:SS`; `created_at` = Zeitpunkt der Erfassung, nicht des Einkaufs), `raw_extraction` (die rohe
Antwort der Bilderkennung als JSON-Text) und `r2_key`. `total_amount_cents` ist der aufgedruckte
Gesamtbetrag (nicht die Summe der Positionen — diese Unterscheidung ist bewusst,
siehe unten). `r2_key` existiert als Spalte, ist aber seit der Foto-Politik immer
`NULL`.

**`items`** — eine Bonposition. `item_type` unterscheidet echte Artikel (`product`)
von `deposit`/`deposit_return` (Pfand/Leergut), `discount`, `subtotal`, `fee` etc.
`category` ist die Lebensmittel-Kategorie (nur bei Supermarkt/Bäckerei gesetzt).
`product_id` verweist auf die kanonische Produkt-Zeile. Nur Positionen vom Typ
`product` fließen in Lebensmittel-Kategorien, Preisvergleich und Einkaufsplanung ein.

**Ergänzungen V2 (Migration 0005, nur additiv):** `items.pack_qty`/`pack_unit` (Menge einer
Packung; `items.quantity` bleibt die Anzahl bzw. das Gewicht bei loser Ware), `pack_source`
(`bontext`, `produktstamm`, `manuell`, `verifiziert`) und `pack_status` (`offen`,
`vorgeschlagen`, `bestaetigt`). `products.bio_status` (`ja`/`nein`/`ungeklaert`, leer =
ungeklärt) mit `bio_source` sowie `package_source` (Herkunft der Standardpackung).
`price_observations` hält manuell erfasste Marktpreise (Markt, Produkt, Menge, Einheit,
Preis in Cent, Bio, Datum, Quelle, Angebot, optional `alt_for_product_id`); Bon-Preise werden
nicht kopiert, sondern aus `items` gelesen (kein Doppelzählen). `audit_log` protokolliert
Korrekturen (alter/neuer Wert, Herkunft). Rechenlogik (Mengenerkennung, Grundpreis,
Bio-Vorschlag) liegt als reine Funktionen in `worker/src/pack.js` (Tests: `npm test`).

**Vergleichsgruppen (Migration 0006):** `product_groups` (Name, Kategorie, `base_unit` kg/l/Stück,
`require_bio`, aktiv) und `product_group_members` (Produktvariante, Gruppe, `approval`:
`identisch`, `gleichwertig_freigegeben`, `test_offen`, `abgelehnt`, `unklar`). Ein Produkt kann in
mehreren Gruppen sein; die Freigabe gilt je Gruppe. Die Bewertung eines Preispunkts
(`worker/src/compare.js`, reine Funktionen mit Tests) prüft in dieser Reihenfolge: Menge bestätigt →
Einheit passt → Bio-Vorrang → Freigabe → Frische. Nur Status „vergleichbar" zählt für den besten
Preis. Das Zusammenführen doppelter Produktvarianten per Weiterleitung ist noch nicht umgesetzt;
Gruppen fangen Dubletten vorerst auf.

**Einstellungen (Migration 0007):** `settings` (Schlüssel/Wert): `base_store_id`,
`min_saving_per_visit`, `max_markets`, `cycle_days`, `stale_days`, `nonbio_hint_percent`; fehlende Schlüssel nehmen
Standardwerte. Die Optimierung (`worker/src/optimize.js`, reine Funktion mit Tests) wählt Märkte
greedy nach dem größten Zusatznutzen für den gesamten Warenkorb, ergänzt nur oberhalb der
Mindestersparnis und räumt Märkte wieder ab, deren Artikel ein anderer günstiger abdeckt.
Preise werden nie ergänzt oder geschätzt.

**Planungsauswahl (Migration 0008):** `plan_items` (`product_id`, `qty`, `checked`, `updated_at`);
der Schalter „Auswahl bereits vom Server übernommen" liegt in `settings` (`plan_initialized`).
`PUT /api/plan` ersetzt die Auswahl komplett. Beim Speichern eines Bons (`POST /api/receipts`)
werden geplante Artikel, die auf dem Bon stehen, automatisch auf `checked = 1` gesetzt.
`GET /api/optimize?scope=plan` rechnet nur die noch nicht gekauften Artikel der Auswahl, mit
Faktor = gewählte Menge ÷ typische Einkaufsmenge, und weist Summe, Preisstand und offene
Geschmackstests je Markt aus; `scope=stamm` (Standard) liefert die festen Marktlisten.

**Marktkategorien** (`stores.category`, im Code `STORE_CATEGORIES`): Supermarkt,
Bäckerei, Restaurant, Café, Baumarkt, Drogerie, Tankstelle, Sonstiges. Die Liste
steht dreifach im Code (Worker-Konstante, Formular-Auswahlen und Filterliste im
Frontend) und muss bei Erweiterungen überall gepflegt werden.

**`products`** — eine kanonische Produktidentität, eine Zeile je unterschiedlichem
normalisiertem Artikeltext. Enthält bereinigten Anzeigenamen, Marke, Kategorie sowie
optional Packungsgröße/-einheit (per Regex aus dem Artikeltext erkannt, niemals
geraten).

**Indizes** (Migrationen 0001, 0005, 0009, 0010): `receipts(store_id)`, `receipts(purchase_date)`, `items(receipt_id)`,
`items(normalized_name)`, `items(product_id)`, `price_observations(store_id, product_id, observed_at)`,
`price_observations(product_id)`, `product_group_members(group_id)`, eindeutig `price_observations(import_id)`.

**Geldbeträge** werden durchgehend als Integer in Cent gespeichert
(`total_amount_cents`, `unit_price_cents`, …) und erst zur Anzeige in Euro
umgerechnet — vermeidet Float-Rundungsfehler bei Summen. Die API liefert Euro als Dezimalzahl (`total_amount: 12.47`).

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
   Kategorisierung alter Bons (ohne Foto) wiederverwendet werden kann. Danach schlägt
   `suggestPack()` je Artikel die Packungsmenge vor: (1) Bontext, (2) Waagenmenge bei loser
   Ware, (3) Standardpackung der Produktvariante, (4) bestätigte Packung desselben Produkts aus
   den letzten fünf Käufen (bestätigt nur, wenn sie sich nicht widersprechen), (5) Packung eines
   ähnlich geschriebenen Produkts (`fuzzyPackMatch()` in `worker/src/packmatch.js`, immer nur
   Vorschlag; Kandidaten mit einer Abfrage je Bon aus `loadPackCandidates()`).
4. Der Nutzer prüft/korrigiert im Frontend, bevor **`POST /api/receipts`** die
   endgültigen Daten speichert. Das Frontend schickt dabei auch den erkannten
   `canonical_name` und die Marke je Position mit — aber nur, solange der Artikeltext
   im Formular nicht verändert wurde (bei geändertem Text passt die ursprüngliche
   Klassifizierung nicht mehr sicher).
5. Beim Speichern wird jeder Positionstyp noch einmal deterministisch geprüft
   (`correctItemType()`): Das Modell stuft „SUMME", „Pfand…", „Leergut…" oder
   negative „Rabatt"-Zeilen gelegentlich als normale Produkte ein. Eindeutige Namen
   werden deshalb serverseitig zu `subtotal`, `deposit`, `deposit_return` bzw.
   `discount` korrigiert. Steuer- und Zahlungszeilen („MwSt…", „Bar", „Rückgeld", „Posten",
   „EC", „girocard" u. ä., nur als ganze Zeile) werden zu `subtotal`.
6. Direkt danach läuft der **Preis-Hinweis** (siehe unten); sein Ergebnis kommt als
   `price_alerts` in der Antwort von `POST /api/receipts` zurück.

### Preis-Hinweis (`findPriceAlerts()`)

Für jede gerade gespeicherte Position vom Typ `product` wird nach demselben
**`product_id`** und derselben **Menge** bei einem *anderen* Markt gesucht. Je anderem
Markt zählt der zuletzt gezahlte Stückpreis; verglichen wird mit dem Markt, dessen
Preis am stärksten abweicht. Ein Hinweis entsteht nur bei mehr als 5 Cent **und**
mehr als 3 % Abweichung (darunter ist es normales Preis- und Rundungsrauschen), es
werden höchstens fünf Hinweise ausgegeben, größte Abweichung zuerst. Exakter
Produkt- und Mengenabgleich statt Textähnlichkeit ist Absicht: lieber ein Hinweis
weniger als ein falscher Vergleich.

### Einkaufsplanung (`GET /api/planning`)

Der Endpunkt liest alle Positionen vom Typ `product` mit Kaufdatum und gruppiert sie
nach `product_id`. Je Produkt:

- **Kauftage**: Anzahl *verschiedener* Kaufdaten (zweimal am selben Tag zählt einmal);
  Stammartikel sind Produkte mit mindestens `min` (Standard 3) Kauftagen
- **Kaufabstand**: Median der Abstände zwischen aufeinanderfolgenden Kauftagen
  (robust gegen Ausreißer wie einen Urlaub), mindestens 1 Tag
- **Status** über `Tage seit letztem Kauf / Kaufabstand`: ≥ 0,7 bald fällig, ≥ 1,2
  überfällig, > 2,5 inaktiv, sonst ok
- **Üblicher Preis** = Median der Stückpreise (Fallback Gesamtpreis/Menge), **übliche
  Menge** = häufigste Menge, **üblicher Markt** = häufigster Markt
- **`price_variable`**: Variationskoeffizient der Preise über 0,35 → Ware wird nach
  Gewicht verkauft, Preisvergleich nicht aussagekräftig
- `purchase_count`, `purchases_12m` (Kauftage der letzten 365 Tage), `first_purchase`,
  `last_purchase` für Häufigkeitsauswertungen

Sortierung: erst nach Status, innerhalb des Status nach Kaufhäufigkeit. Die
Auswahl und die Mengen der Einkaufsliste liegen seit V2 in der Tabelle `plan_items`
(`product_id`, `qty`, `checked`); `localStorage` (`bonreader.plan.v1`) dient nur noch als
Offline-Zwischenspeicher und zur einmaligen Übernahme der bisherigen Auswahl.

### Digitale Bons (Link/PDF)

**QR-Scanner im Frontend:** Der eingebaute `BarcodeDetector` (Chrome/Android) wird bevorzugt; sonst lädt die App beim
ersten Scan `jsQR` 1.4.0 von jsDelivr (mit Subresource-Integrity-Prüfung) und liest die Kamerabilder damit. Der QR-Inhalt
muss ein https-Link sein; er läuft dann denselben Weg wie ein eingefügter Link.

**Digitale Bons** (Link/PDF) umgehen die Bilderkennung: `worker/src/pdftext.js` liest den Text direkt aus dem
PDF (Textoperatoren, WinAnsi-Zeichen wie €, ä, ü; ggf. Flate-komprimiert), das Textmodell ordnet ihn denselben
Feldern zu wie beim Foto (`extractReceiptFromText`), danach laufen Klassifizierung und Packungsvorschlag gemeinsam
(`enrichExtraction`). Links werden nur für Anbieter aus einer festen Liste abgerufen (`INVOICE_PROVIDERS`; Schutz
davor, dass der Worker beliebige Adressen aufruft), ohne Weiterleitungen. Bei Samuelson (`digitalerbon.net`) ist
der Link nur eine Seite mit „Download"-Knopf; der Worker sendet das Formular (`POST download=TRUE`) an dieselbe
Adresse und erhält das PDF (`download: "form-post"` in der Anbieterliste). Dessen Schrift nutzt Identity-H mit
ToUnicode-Tabelle und setzt jede Zeile einzeln per Koordinate: `pdftext.js` übersetzt die Hex-Glyphcodes über die
CMap und setzt die Zeilen nach Position wieder zusammen (Spalten über die Zeichenbreite der Festbreitenschrift).
Streams werden auch dann gelesen, wenn vor `endstream` ein Zeilenende ohne Datenbezug steht. Der EDEKA-e-Bon
(`edeka.e-receipts.io/api/v1/transaction/getPosLogPdf/<Hex-Kennung>`) liefert das PDF direkt per GET; es stammt aus iText
und setzt jedes Textstück einzeln per `Tm`. `sameLineText()` verbindet unmittelbar aufeinanderfolgende Stücke mit gleicher
y-Koordinate zu einer Zeile (Artikel – Preis – Steuerkennzeichen), die Zeilenreihenfolge bleibt die des Streams. Der Link
enthält eine lange, nicht erratbare Kennung und gilt wie ein Passwort für diesen Bon: nicht öffentlich teilen; die App
speichert ihn nicht.

### Einkaufszettel → Plan (`computeShoppingPlan()`)

`parseLine` (Menge, Bio-Wunsch) und `matchLine` (`worker/src/shopping.js`) ordnen jede Zeile zu: (1) alle Wörter
gehören zum Namen einer aktiven Vergleichsgruppe → Gruppe; (2) alle Wörter stehen im Namen eines Produkts der
letzten 12 Monate → Produkt (engster Treffer, dann häufigster Kauf); (3) teilweiser Gruppentreffer. Normalisiert
wird mit Umlaut-/Plural-Stämmen. Der Rest geht an das Modell (`llmMatchGroups`, nur Auswahl aus den Gruppennamen).
Die Referenzmenge je Zeile (`loadRefAmounts`) ist der Median der bestätigten Packungen des genannten bzw. am
häufigsten gekauften Produkts. Preise kommen aus `loadPricePoints`, jede Variante wird mit `evaluatePoint`
(Menge, Bio, Freigabe, Aktualität) bewertet; nur „vergleichbar" zählt in Summen. Märkte werden nach Abdeckung
(≥ 80 %) und Vergleichssumme gereiht, der zusätzliche Markt kommt über `optimize()` (Mindestersparnis,
Marktanzahl aus den Einstellungen). Die Route ist rein lesend. Handschrift liest das Vision-Modell
(`readShoppingList`, Prompt ignoriert Durchgestrichenes und Überschriften).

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
liefert. Der `canonical_name` wird nur durch einen *sinnvollen* Vorschlag ersetzt
(nicht leer und nicht bloß der rohe, kleingeschriebene Normalisierungstext): Ein
Aufrufer ohne Vorschlag (z. B. eine manuell hinzugefügte Position) darf einen bereits
guten Namen nicht auf „esn designer bar" zurückstufen.

## API-Überblick

| Methode | Pfad | Zweck |
|---|---|---|
| POST | `/api/receipts/parse` | Foto auslesen und klassifizieren (speichert nichts) |
| POST | `/api/receipts/parse-link` | Digitaler Bon per Link (nur bekannte Anbieter, https, kein Redirect); liest den Text des PDFs und ordnet ihn dem Formular zu (speichert nichts) |
| POST | `/api/receipts/parse-pdf` | Digitaler Bon als PDF mit Textebene (max. ca. 3 MB) |
| POST | `/api/receipts` | Bon speichern; Antwort enthält `price_alerts`; 409 bei möglichem Duplikat |
| GET | `/api/receipts` | Bon-Liste; `sort` = `created_desc` (Standard), `date_desc`, `date_asc`, `amount_desc`, `amount_asc`, `items_desc`, `items_asc`; zusätzlich `from`, `to`, `store_id`, `limit`, `offset` |
| GET / PUT / DELETE | `/api/receipts/:id` | Bon lesen, ändern, löschen |
| GET | `/api/stores` | Märkte (ohne zusammengeführte) |
| POST | `/api/stores/merge` | Markt zusammenführen |
| GET | `/api/analytics/summary` · `monthly` · `stores` · `chains` · `store-categories` · `item-categories` · `products` | Auswertungen; Filter `from`, `to`, `store_id`, `store_category` (kommagetrennt = Mehrfachauswahl) |
| GET | `/api/products` · PUT `/api/products/:id` | Produktverwaltung |
| GET | `/api/products/prices?search=` | Preissuche: Treffer (alle Suchwörter) mit letztem Preis je Markt und Grundpreis |
| GET | `/api/planning` | Stammartikel mit Kaufrhythmus und Status (Einkaufsplanung) |
| GET | `/api/quantities/open` | Produkte ohne bestätigte Menge (`scope` = `active`, `recent`, `all`) mit Fortschritt |
| POST | `/api/quantities/confirm` | Menge bestätigen; `remember` merkt sie als Standardpackung und überträgt sie |
| POST | `/api/quantities/backfill` | Einmalige Nachrüstung der Altdaten (`dry_run` = Standard) |
| GET | `/api/prices/market-list?store_id=` | Erfassungsliste eines Marktes mit letztem Preis (Bon oder manuell) |
| POST | `/api/prices` | Marktpreis erfassen (hängt an, überschreibt nie) |
| GET | `/api/optimize?mode=few_visits\|max_saving&scope=stamm\|plan` | Optimierte Marktlisten (fest oder für die aktuelle Auswahl) mit Ersparnis, Begründung und Unsicherheiten |
| GET / PUT | `/api/plan` | Planungsauswahl lesen / komplett ersetzen (Menge, gekauft) |
| POST | `/api/shopping/parse-list` | Foto eines Einkaufszettels (`image_base64`) → Zeilen (Vision-Modell); nichts wird gespeichert |
| POST | `/api/shopping/plan` | `{ lines: [...] }` → Zuordnung, Preise je Markt, Marktvergleich, Empfehlung, Hinweise (rein lesend) |
| GET / PUT | `/api/settings` | Einstellungen der Optimierung (Basismarkt, Mindestersparnis, Märkte, Rhythmus, Preisalter) |
| POST | `/api/stores` | Neuen Markt ohne Bon anlegen (Name, Adresse, Kategorie) |
| GET / POST | `/api/groups` | Vergleichsgruppen auflisten (mit bestem gültigem Grundpreis) / anlegen |
| PUT | `/api/groups/:id` | Gruppe ändern (Name, Einheit, Bio bevorzugt, ausblenden) |
| GET | `/api/groups/:id/compare` | Varianten mit Preispunkten, Grundpreis und Status |
| PUT / DELETE | `/api/groups/:id/members/:productId` | Variante aufnehmen / Freigabe ändern / entfernen |
| GET | `/api/prices/export.csv` | Alle Preispunkte mit Grundpreis, Bio, Quelle, Datum |

## Daten für andere Anwendungen nutzen

Dieser Abschnitt beantwortet, ob und wie die erfassten Bons in einer anderen Anwendung (z. B. einem
Finanz-Überblick) verwendet werden können.

### Welche Angaben gibt es?

| Für eine Finanz-Übersicht gebraucht | Vorhanden? | Feld in der API |
|---|---|---|
| Belegdatum | ja (1 von 247 Bons ohne Datum) | `purchase_date`, `YYYY-MM-DD` |
| Uhrzeit des Einkaufs | **nein** | nur Erfassungszeit `created_at` (UTC) |
| Gesamtbetrag | ja | `total_amount` in Euro (aufgedruckter Betrag nach Rabatt/Pfand), `currency` = `EUR` |
| Händler | ja | `store.name`, `store.address`, `store.chain_name` (nur im Detail) |
| Ausgabenart | ja, grob | `store.category`: Supermarkt, Bäckerei, Restaurant, Café, Baumarkt, Drogerie, Tankstelle, Sonstiges |
| Warenkategorie je Position | nur Supermarkt/Bäckerei | `items[].category` (Lebensmittel-Kategorien) |
| Einzelpositionen | ja | `items[]`: `name`, `quantity`, `unit_price`, `total_price`, `item_type` (`product`, `discount`, `coupon`, `deposit`, `deposit_return`, `subtotal`, `fee`, `unknown`) |
| Zahlungsart / Konto / Karte | **nein** | wird weder gelesen noch gespeichert |
| MwSt.-Beträge | **nein** | – |
| Beleg-Kennung | ja, lokal | `id` (fortlaufend, nur in dieser Datenbank eindeutig) |
| Foto/PDF des Belegs | **nein** | wird bewusst nicht gespeichert |

### Wie kommt man an die Daten?

- **Zugang:** JSON über HTTPS von der Worker-Adresse der App. Jeder Abruf braucht einen **Zugangsschlüssel** im Header
  `X-Access-Key: <Schlüssel>` oder `Authorization: Bearer <Schlüssel>`. Für andere Anwendungen den **`READ_KEY`**
  verwenden: er erlaubt nur `GET` (jede andere Methode antwortet mit 403), die Anwendung kann also nichts ändern oder
  löschen. Ohne oder mit falschem Schlüssel kommt `401`. Der Schlüssel gehört in den Server-Teil der Anwendung (nicht in
  Code, der im Browser läuft und öffentlich einsehbar ist). CORS bleibt offen (`Access-Control-Allow-Origin: *`),
  der Schutz liegt allein im Schlüssel. Abruf-Beispiel: `curl -H "X-Access-Key: $READ_KEY" "<Worker-Adresse>/api/receipts?limit=200"`.
- **Liste:** `GET /api/receipts?limit=200&offset=0&sort=date_asc` (optional `from`, `to` als `YYYY-MM-DD`, `store_id`).
  Antwort `{ receipts: [...], total }`; je Eintrag `id`, `purchase_date`, `created_at`, `currency`, `total_amount`,
  `store_name`, `store_category`, `item_count`, `has_date`, `amount_mismatch` (Abweichung Betrag ↔ Positionssumme in Euro oder `null`).
  Höchstens 200 je Abruf, danach über `offset` blättern. Die Liste enthält **keine** `store_id` und keine Positionen.
- **Detail:** `GET /api/receipts/:id` → `{ receipt: { id, store{…}, purchase_date, currency, total_amount, created_at, updated_at, items[…] } }`.
- **Stammdaten:** `GET /api/stores` (Märkte ohne zusammengeführte Dubletten: `id`, `name`, Anzeigename `label`, `address`, `category`, `receipt_count`, `total_amount`; der Kettenname fehlt dort).
- **Fertige Summen:** `GET /api/analytics/summary|monthly|stores|chains|store-categories|item-categories|top-products|products`
  mit den Filtern `from`, `to`, `store_id`, `store_category`.
- **Datei-Export:** nur `GET /api/prices/export.csv` (Marktpreise), kein CSV der Bons.

### Einschränkungen und Hinweise für die Anbindung

- **Kein Sammelabruf der Bons mit Positionen:** Ein vollständiger Abgleich braucht 1 Listenabruf je 200 Bons plus 1 Detailabruf
  je Bon (aktuell 247 Bons ≈ 250 Abrufe). Für die Finanz-App genügt meist die Liste (Datum, Betrag, Markt, Kategorie).
- **Änderungen und Löschungen sind nicht erkennbar:** Bons lassen sich nachträglich ändern (`PUT`) oder löschen (`DELETE`);
  die Liste liefert kein `updated_at`. Die Finanz-App sollte daher regelmäßig komplett neu abgleichen (`total` und `id`s
  vergleichen) statt nur „neue seit …" zu holen.
- **Plausibilität der Daten:** Datum und Betrag stammen aus einer KI-gestützten Erkennung und werden vor dem Speichern
  von Hand geprüft; trotzdem gibt es Ausreißer (aktuell zwei Bons mit Jahr 2020 und einen ohne Datum). Beträge mit
  `amount_mismatch ≠ null` sind besonders prüfenswert. Ein Bon ist ein Beleg, keine Kontobuchung: Zahlungen ohne Bon
  (Überweisungen, Bargeld ohne Beleg) fehlen, ebenso die Zuordnung zu einem Konto.
- **Geldbeträge:** in der API Euro (Dezimalzahl), in der Datenbank Cent (Integer). Ein Bon kann `total_amount = null`
  haben, wenn der Betrag nicht erkannt wurde.
- **Kontingent:** Der Free-Tarif erlaubt 5 Mio. gelesene D1-Zeilen pro Tag. Ein vollständiger Abgleich liegt weit darunter;
  nicht im Minutentakt abrufen.
- **Sicherheit:** Die Adresse der API steht im Frontend-Code des öffentlichen Repositories, die Daten sind aber durch die
  Zugangsschlüssel geschützt (siehe oben). Die Schlüssel stehen weder im Code noch im Repository: im Worker als Secrets
  (`APP_KEY`, `READ_KEY`), in der App nur im Browser des jeweiligen Geräts, lokal in `export/ACCESS_KEYS.txt`
  (per `.gitignore` ausgeschlossen). Wer einen Schlüssel verliert oder weitergegeben hat, ersetzt ihn (Teil 4, „Zugangsschlüssel").
- **Fehlende Funktionen (denkbar, nicht umgesetzt):** ein Sammel-Export `GET /api/export/receipts` (Bons + Positionen,
  JSON/CSV, mit `updated_at`, `store_id` und Kettenname), Zahlungsart und Kaufuhrzeit als zusätzliche Felder beim
  Erfassen.

## Frontend-Architektur

Eine einzelne HTML-Datei (`frontend/index.html`), fünf Bereiche in der unteren
Leiste (Übersicht, Erfassen, Einkaufen, Produkte, Mehr) und drei Unterseiten von „Mehr" (Bons, Märkte,
Auswertung; je ein `<section class="tab">`), Umschaltung per JavaScript (`activateTab()`), kein
Client-seitiges Routing —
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
(`.notice-info` / `.notice-warning` / `.notice-success`), Status-Badges (`.badge-ok`,
`.badge-warning`, `.badge-accent`, `.badge-muted`), Mehrfachauswahl-Filter
(Checkbox-Panel mit Suche für Markt/Marktkategorie — ein natives `<select
multiple>` ist auf dem iPhone ein schlechtes Bedienelement), Foto-Overlay-Buttons
(`.photo-actions-overlay`) für „anderes Foto"/„Bon auslesen" und die Zeilen der
Einkaufsplanung (`.plan-row`, `.shop-item`).

Eine CSS-Falle, die hier einmal Zeit gekostet hat: Eine Größenregel, die nur an einer
Klasse hängt (`label.primary svg`), greift nicht mehr, sobald die Klasse per
JavaScript gewechselt wird — das SVG rendert dann in intrinsischer Größe (190 statt
20 px). Gleiches gilt für `width:100%` in Button-Klassen, das `flex: 0 0 auto`
aushebelt: Größenregeln deshalb immer für *alle* Zustände des Elements definieren.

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
Abhängigkeiten. Bei diesem Umfang (acht Seiten, kein komplexes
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

**Einsatzstellen** (alle mit demselben Modell, alle ohne Speicherung der Eingabe): Bild-Erkennung des Bons
(`extractReceipt`), Texterkennung digitaler Bons aus dem PDF-Text (`extractReceiptFromText`), Klassifizierung und
Produktnamen (`enrichExtraction`), Handschrift des Einkaufszettels (`readShoppingList`) und – nur als Rückfall, wenn
die deterministische Zuordnung nichts findet – die Zuordnung einer Zettelzeile zu einer Vergleichsgruppe
(`llmMatchGroups`).

**Bekannte Schwäche**: Bei der ersten Version der Produkt-Kanonisierung übersetzte
das Modell gelegentlich deutsche Wörter ins Englische („Sahne" → „Cream"). Nach
Anpassung des Prompts (explizites Verbot der Übersetzung) und einem erneuten Durchlauf
über alle Produkte behoben.

## Datenschutz/Sicherheit auf Code-Ebene

- Keine Secrets im Repository — `wrangler.toml` enthält nur Ressourcen-Bezeichner
  (D1-Datenbank-ID, R2-Bucket-Name), keine Zugangsdaten.
- **Zugangsschlüssel statt Benutzerkonten:** `authorize()` in `worker/src/index.js` prüft bei jedem Aufruf (außer der
  CORS-Vorabfrage `OPTIONS`) den Header `X-Access-Key` bzw. `Authorization: Bearer` gegen die Worker-Secrets `APP_KEY`
  (voller Zugriff) und `READ_KEY` (nur `GET`). Verglichen wird über SHA-256 mit `crypto.subtle.timingSafeEqual`
  (zeitkonstant). Fehlt `APP_KEY`, lehnt der Worker alles mit 401 ab (fail closed); falscher Methodentyp mit
  `READ_KEY` → 403. Die App (`apiFetch` in `frontend/index.html`) hängt den im `localStorage`
  (`bonreader.accesskey.v1`) gespeicherten Schlüssel an jeden Aufruf, fragt bei 401 über ein Eingabefenster nach und
  wiederholt den Aufruf; Einträge der Offline-Warteschlange bleiben bei fehlendem Schlüssel erhalten.
- CORS ist offen (`Access-Control-Allow-Origin: *`; erlaubte Header `Content-Type, X-Access-Key, Authorization`). Das ist
  unkritisch, solange der Schlüssel geheim bleibt; der Schutz liegt im Schlüssel, nicht in der Herkunft.
- Keine Benutzerkonten – bewusste Entscheidung für den privaten Charakter der App (siehe Teil 2, „Bekannte Grenzen").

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
│   ├── 0004_product_chain_extensions.sql
│   ├── 0005_quantities_prices.sql
│   ├── 0006_product_groups.sql
│   ├── 0007_settings.sql
│   ├── 0008_plan_items.sql
│   ├── 0009_import_id.sql
│   └── 0010_items_product_index.sql
├── worker/src/index.js     Die gesamte API (Routing + Logik)
├── worker/src/*.js         Reine Funktionen ohne Datenbank, mit Tests unter worker/test/:
│                           pack.js (Packungen/Grundpreis), compare.js (Vergleichsstatus), optimize.js
│                           (Marktwahl), pdftext.js (PDF-Text), shopping.js (Einkaufszettel-Zuordnung),
│                           packmatch.js (Packungsmenge ähnlicher Artikelnamen)
├── frontend/
│   ├── index.html           Die gesamte App-Oberfläche
│   ├── manifest.json         PWA-Manifest
│   ├── sw.js                 Service Worker
│   └── icons/                 App-Icons (inkl. maskable)
├── upload/                  Referenzdokumente (Design-Guide, Fachkonzept, Logos)
├── docs/                    Diagramme und V2-Konzept; dazu lokal ein Word-Export (nicht mitgepflegt, maßgeblich
│                            ist DOCUMENTATION.md). Word-Export (`docs/*.docx`) und `Kassenbon-App-Doku.zip`
│                            enthalten Beispiel-Ausgaben und sind per .gitignore vom Repository ausgeschlossen
├── DOCUMENTATION.md         Diese Dokumentation (Quelle)
└── export/                  Persönliche Exporte (CSV) — per .gitignore ausgeschlossen
```

## Lokale Einrichtung

```
npm install -g wrangler   # falls noch nicht vorhanden
cd Kassenbon-Tracker
wrangler login            # einmalig, verbindet mit dem Cloudflare-Konto
```

Es gibt keine lokalen `npm`-Abhängigkeiten im Projekt selbst (kein Build-Step,
keine Frontend-Bibliotheken) — `wrangler` ist das einzige benötigte Werkzeug.

### Zugangsschlüssel für die App und für andere Anwendungen

Die API ist durch zwei geheime Schlüssel geschützt (Worker-Secrets, nicht im Repository):

| Secret | Zweck | Rechte |
|---|---|---|
| `APP_KEY` | Bon-Reader-App auf den eigenen Geräten | alle Methoden |
| `READ_KEY` | andere Anwendungen (z. B. Finanz-Überblick) | nur `GET` |

Schlüssel erzeugen und setzen (Wert wird beim Eingeben nicht angezeigt oder gespeichert; zufällig, mindestens 32 Zeichen):

```
python -c "import secrets; print(secrets.token_urlsafe(24))"
npx wrangler secret put APP_KEY
npx wrangler secret put READ_KEY
npx wrangler secret list
```

Ein Secret zu ersetzen sperrt sofort alle Geräte mit dem alten Schlüssel; sie fragen beim nächsten Aufruf neu. Lokale
Entwicklung (`wrangler dev`): die Schlüssel in eine Datei `.dev.vars` schreiben (`APP_KEY=…`, `READ_KEY=…`, per
`.gitignore` ausgeschlossen). Die aktuellen Schlüssel liegen in `export/ACCESS_KEYS.txt` (nur lokal, nicht im Repository,
nicht weitergeben). Prüfung: ohne Schlüssel → 401, `READ_KEY` mit `POST`/`PUT`/`DELETE` → 403, `READ_KEY` mit `GET` → 200.

### Zugangsdaten: Token oder Anmeldung

`wrangler` kann sich auf zwei Arten beim Cloudflare-Konto ausweisen:

- **API-Token** in der Umgebungsvariable `CLOUDFLARE_API_TOKEN`
- **OAuth-Anmeldung** über `wrangler login` (Browser, in `~/.wrangler/config/`)

Ist die Umgebungsvariable gesetzt, **hat sie Vorrang** und die OAuth-Anmeldung wird
ignoriert. Daraus ergeben sich typische Stolperstellen:

- **`Authentication error [code: 10000]` bei Pages-Befehlen**: Das Token hat nicht
  alle nötigen Rechte. Das hier eingesetzte Token deckt Worker und D1 ab, aber
  weder **Cloudflare Pages: Edit** noch **R2** — Frontend-Deploys scheitern damit.
  Lösung: dem Token unter dash.cloudflare.com/profile/api-tokens „Cloudflare Pages:
  Edit" (und optional „Workers R2 Storage: Edit") ergänzen, oder für den Aufruf
  ohne Token arbeiten.
- **OAuth-Anmeldung abgelaufen**: `Not logged in. Your auth token has expired…`
  — neu anmelden mit `wrangler login`.
- **`You are logged in with an API Token. Unset the CLOUDFLARE_API_TOKEN…`** beim
  Anmelden: Die Variable muss für den Login leer sein. In PowerShell:
  `$env:CLOUDFLARE_API_TOKEN = ''; npx wrangler login` (gilt nur für dieses Fenster).
  In Git Bash für einen einzelnen Befehl: `env -u CLOUDFLARE_API_TOKEN npx wrangler …`.
- Der Login-Vorgang benötigt ein **offenes Terminal** während der Browser-Freigabe:
  Wird es zu früh geschlossen, endet der Klick auf „Authorize" mit „localhost hat die
  Verbindung verweigert".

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
| Migration anwenden | `npx wrangler d1 migrations apply kassenbon-tracker-db --remote` (Migration 0010 wurde per `execute --file` angewendet und danach in `d1_migrations` nachgetragen) |
| Langsame/teure Abfragen finden | `npx wrangler d1 insights kassenbon-tracker-db --sort-by reads --limit 10` |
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

**`frontend/sw.js`** — Cache-Name als Versionsnummer (derzeit `bon-reader-shell-v3`); bei
strukturellen Änderungen am Cache-Verhalten sollte diese Versionsnummer erhöht
werden, damit installierte Apps sauber auf den neuen Cache umsteigen.

## Datensicherung und Wiederherstellung

Vor Migrationen und größeren Änderungen: `npx wrangler d1 export kassenbon-tracker-db --remote
--output export/backup-JJJJ-MM-TT.sql` (Ordner `export/` ist per `.gitignore` ausgeschlossen).
Wiederherstellungstest ohne Eingriff in die echte Datenbank: die SQL-Datei in eine lokale
SQLite-Datei laden (z. B. mit `sqlite3` oder Python `executescript`) und Zeilenzahlen sowie
Summen vergleichen; das gleiche Verfahren eignet sich, um neue Migrationen vorab zu testen.
`npm test` führt die Tests der Rechenlogik aus (`worker/test/`: `pack`, `compare`, `optimize`, `pdftext`, `shopping`,
`packmatch`).

## Einmaliger Direktimport von Marktpreisen (15.10.2026)

Vorhandene, in Excel erfasste Marktpreise wurden kontrolliert in die Datenbank übernommen — ohne
neue App-Funktion und ohne `receipts` oder `items` anzufassen. Regeln und Ergebnis:

- **Vorgehen:** Backup, Staging und Abgleich in einer lokalen Kopie des Backups, Prüfbericht mit
  Zahlen, erst danach der Import (SQL-Datei, idempotent über `price_observations.import_id`,
  Migration 0009). Vorher/Nachher: Bons, Positionen und Summen unverändert.
- **Bons haben Vorrang:** Ein Excel-Preis überschreibt nie einen Bonpreis; die EDEKA-Referenz
  (historische Richtpreise, 63 von 94 Preisen stehen bereits in der Bon-Historie) wurde nicht importiert.
- **Importiert:** 17 ALDI-Tangstedt-Varianten (eigener Markt, Duplikate derselben Variante
  zusammengefasst) und 34 famila-Preise mit vom Nutzer bestätigter Menge; Beobachtungsdatum
  09.10.2026, Quelle `excel_import`. Offene Fälle (Menge nachzureichen) und Online-Händler
  (dm, Rossmann, KoRo) wurden nicht importiert.
- **Varianten und Gruppen:** Der Preis gehört zur tatsächlich bei ALDI/famila gefundenen Variante,
  nicht zum Excel-Namen. 39 neue Varianten wurden angelegt, bestehende Produkt-IDs nicht geändert.
  Alle Produkte einer Warenart liegen in einer Vergleichsgruppe (38 Gruppen, z. B. „Stremellachs"
  unabhängig von der Marke); alle Zuordnungen starten als „unklar", die Freigabe entscheidet der Nutzer.
- **Bio:** Konventionelle ALDI-Varianten wurden als „nicht Bio" geführt; Bio ist bevorzugt, Nicht-Bio
  erscheint nur als Hinweis.
- **Weitere Erfassungslisten (21.10.2026, REWE Ahrensburg):** Eine vom Nutzer im Markt ausgefüllte CSV
  (Produkt, Menge, Preis, Bio) wurde nach demselben Verfahren importiert (47 Preise, Markt „Thieß Passon oHG",
  Vogteiweg 60-62; Anzeige „REWE Thieß Passon oHG"). Regeln: leere Bio-Spalte = „nein"; Zeilen, die ein am
  selben Tag gescannter Bon schon belegt (gleicher Preis, gleiche Menge), werden nicht doppelt als Beobachtung
  angelegt; neue Gruppen entstehen nach Warenart (u. a. Tee, Gewürze, Joghurt, Auberginen, Toilettenpapier,
  Müllbeutel, Bulgursalat) und starten auf „unklar".

## Bekannte Betriebseigenheiten

- **D1-Tageslimit (Free-Tarif): 5 Mio. gelesene Zeilen pro Tag** (Zähler setzt um 00:00 UTC zurück; Cloudflare warnt
  per E-Mail bei 95 %). Darüber antwortet die API mit Fehlern. Am 27.10.2026 kam die Warnung, weil die Preissuche je
  Treffer alle Bonpositionen zählte (`SELECT COUNT(*) FROM items WHERE product_id = …` ohne Index) und bei kurzen
  Suchbegriffen bis zu 1,7 Mio. Zeilen je Abfrage las. Behoben durch den Index `idx_items_product_id` (Migration 0010),
  eine Zählung ohne korrelierte Unterabfrage, mindestens 2 Zeichen und 500 ms Wartezeit bei der Suche. Regeln für neue
  Abfragen: Spalten, nach denen gefiltert oder verknüpft wird, brauchen einen Index; keine korrelierten Unterabfragen
  über `items` je Produkt; Aggregate einmal vorab bilden. Diagnose: `npx wrangler d1 insights kassenbon-tracker-db
  --sort-by reads --limit 10` zeigt die Abfragen mit den meisten gelesenen Zeilen (`numberOfTimesRun`, `avgRowsRead`).
- **Offline-Verhalten der App:** Der Service Worker liefert die App-Seite bei schlechtem Netz nach 4 Sekunden
  aus dem Zwischenspeicher. Mengen und Preise nutzen eine Warteschlange und Entwürfe im `localStorage`
  (Schlüssel `bonreader.queue.v1`, `bonreader.draft.q.v1`, `bonreader.draft.p.v1`) sowie einen Listen-Cache
  (`bonreader.getcache.v1:*`). `POST /api/prices` ist über `client_id` idempotent (`import_id` = `app-…`);
  `POST /api/quantities/confirm` ist von Natur aus wiederholbar.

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

- **`--project-name` bei neueren wrangler-Versionen**: Ab etwa Version 4.14x bricht
  `wrangler pages deploy` ohne `--project-name=kassenbon-tracker` mit „Missing Pages
  project name" ab (die `wrangler.toml` gilt für Pages nicht, siehe Warnhinweis beim
  Deploy).
- **Mehrzeilige `--command`-Strings unter Windows**: `wrangler d1 execute --command`
  verträgt keine Zeilenumbrüche im SQL und verstümmelt Umlaute in Befehlszeilen —
  längeres SQL besser in eine Datei schreiben und mit `--file` ausführen.
- **DOMRect/JSON beim Testen im Browser**: `getBoundingClientRect()` lässt sich nicht
  direkt als JSON ausgeben (leeres Objekt) — Felder wie `width`/`top` einzeln lesen.

## Git-Workflow und GitHub

Das Projekt ist ein eigenständiges Git-Repository (unabhängig von anderen
Projekten im selben übergeordneten Ordner), lokaler Branch `master`. Als Sicherung
und zum Teilen existiert ein **öffentliches** GitHub-Repository:
`https://github.com/FKFA-Website-Admin/kassenbon-tracker` (Remote `origin`).

- Deployment läuft weiterhin direkt über `wrangler`, **nicht** über einen
  Git-Push-Workflow — ein Push veröffentlicht die App nicht.
- Gepusht wird nur auf ausdrücklichen Wunsch, nicht automatisch nach jedem Commit.
- Weil das Repository öffentlich ist: keine Exporte mit persönlichen Einkaufsdaten,
  keine Tokens und keine `.env`-Dateien committen (`export/`, `receipts/`, `.env`, `.dev.vars`, `.wrangler/`
  sowie die Doku-Exporte `docs/*.docx` und `Kassenbon-App-Doku.zip` stehen in der `.gitignore`). `wrangler.toml` enthält nur Ressourcen-Bezeichner.

## Nachbau durch andere (eigene Instanz aufsetzen)

Wer die App für sich nachbauen will, braucht ein eigenes (kostenloses)
Cloudflare-Konto und geht so vor:

1. Repository klonen, `wrangler login`.
2. Eigene Ressourcen anlegen: `wrangler d1 create <name>-db` und
   `wrangler r2 bucket create <name>-photos`.
3. In `wrangler.toml` `database_id`, Datenbank- und Bucket-Namen auf die neuen Werte
   setzen (die vorhandene ID gehört zur Datenbank des Originals).
4. Alle Migrationen anwenden: `wrangler d1 migrations apply <name>-db --remote`.
5. Worker deployen: `wrangler deploy` — liefert die neue Worker-URL. Danach eigene Zugangsschlüssel setzen
   (`wrangler secret put APP_KEY`, optional `READ_KEY`); ohne `APP_KEY` lehnt der Worker jede Anfrage ab.
6. **Kritisch**: In `frontend/index.html` die Konstante `const API = '…'` auf die
   **eigene** Worker-URL ändern. Sie zeigt sonst auf den Worker des Originals — die
   Kopie würde dann mit fremden Daten arbeiten, statt mit der eigenen Datenbank.
7. Frontend deployen: `wrangler pages deploy frontend --project-name=<name> --branch=main`.
8. Optional: Icons (`frontend/icons/`) und Logo austauschen — sie gehören zur
   persönlichen Marke des Originals.
