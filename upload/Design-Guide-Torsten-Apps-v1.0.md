# Design Guide 1.0 für Torsten Apps

## 1. Ziel und Design-DNA

Die Apps sind helle, hochwertige und aufgeräumte digitale Werkzeuge. Sie machen komplexe Informationen verständlich und führen Nutzer sicher zur nächsten sinnvollen Handlung.

### Grundwirkung

- ruhig und hochwertig
- hell und großzügig
- modern, aber nicht modisch
- freundlich, aber nicht verspielt
- persönlich, aber nicht aufdringlich
- verständlich statt technisch

### Gestalterisches Prinzip

> Ausdrucksstark in den Details, ruhig in der Gesamtfläche.

Die normalen Arbeitsbereiche bleiben klar und konzentriert. Mehr Persönlichkeit darf insbesondere in Illustrationen, leeren Zuständen, Erfolgsanzeigen, Onboarding und besonderen Auswertungen sichtbar werden.

---

# 2. Oberfläche und Farben

## 2.1 Grundflächen

Die Oberfläche verwendet überwiegend helle, leicht warme Farbtöne.

| Element | Empfehlung |
|---|---|
| Hauptfläche | warmes Weiß, etwa `#FAFAF8` |
| Kartenfläche | reines oder fast reines Weiß, etwa `#FFFFFF` |
| alternative Fläche | sehr helles Grau, etwa `#F3F4F2` |
| Trennlinie | helles Grau, etwa `#E4E6E3` |
| Haupttext | fast Schwarz, etwa `#1C1D1F` |
| Sekundärtext | mittleres Grau, etwa `#65686D` |
| deaktivierter Text | helleres Grau, etwa `#999DA3` |

Die endgültigen Farben werden später mit den Originalfarben des Signature-Logos abgestimmt.

## 2.2 Akzentfarben

Jede App erhält eine eigene Hauptfarbe. Sie wird gezielt verwendet für:

- wichtigste Aktion
- aktive Navigation
- ausgewählte Elemente
- zentrale Diagrammlinie
- Fokuszustände
- wichtige Links

Die Akzentfarbe darf nicht großflächig auf jedem Bildschirm erscheinen.

## 2.3 Statusfarben

Statusfarben bleiben in allen Apps identisch.

| Status | Verwendung |
|---|---|
| Grün | Erfolg, normaler Zustand, positive Entwicklung |
| Bernstein | Aufmerksamkeit, Abweichung, Prüfung erforderlich |
| Rot | Fehler, kritischer Zustand, destruktive Aktion |
| Blau | neutrale Information oder laufender Prozess |

Ein Status wird nie ausschließlich durch Farbe dargestellt. Zusätzlich werden Text und gegebenenfalls ein Symbol verwendet.

---

# 3. Typografie

## 3.1 Schriftfamilie

Für PWAs und Browser-Apps wird eine Systemschrift verwendet:

```css
font-family:
  -apple-system,
  BlinkMacSystemFont,
  "Segoe UI",
  Roboto,
  Helvetica,
  Arial,
  sans-serif;
```

Dadurch wirken die Apps auf Apple-Geräten vertraut und bleiben auf Windows und Android gut lesbar.

## 3.2 Typografische Rollen

| Rolle | Mobile Größe | Gewicht |
|---|---:|---:|
| große Seitenüberschrift | 28–32 px | 700 |
| Abschnittsüberschrift | 20–22 px | 650–700 |
| Kartenüberschrift | 16–18 px | 600 |
| Standardtext | 16 px | 400 |
| Sekundärtext | 14 px | 400 |
| Beschriftung | 12–13 px | 500 |
| zentrale Kennzahl | 32–44 px | 650–700 |

Es werden möglichst wenige unterschiedliche Schriftgrößen verwendet. Hierarchie entsteht durch Größe, Gewicht und Abstand – nicht durch viele Farben.

## 3.3 Textregeln

- Überschriften kurz und eindeutig formulieren.
- Keine komplett in Großbuchstaben gesetzten Überschriften.
- Fachbegriffe möglichst vermeiden oder erklären.
- Zahlen immer mit Einheit anzeigen.
- Lange Texte in kurze Abschnitte teilen.
- Text nicht zentrieren, außer bei kurzen leeren Zuständen oder Erfolgsanzeigen.

---

# 4. Abstände und Layout

## 4.1 Grundraster

Alle Abstände basieren auf einem 4-Pixel-Raster.

Bevorzugte Werte:

- 4 px
- 8 px
- 12 px
- 16 px
- 24 px
- 32 px
- 48 px

## 4.2 Seitenlayout

| Element | Richtwert |
|---|---:|
| mobiler Seitenrand | 16 px |
| größerer mobiler Seitenrand | 20–24 px |
| Abstand zwischen Abschnitten | 24–32 px |
| Abstand Überschrift zu Inhalt | 12–16 px |
| Karteninnenabstand | 16–20 px |
| maximale Textbreite am Desktop | 680–760 px |

Desktop-Ansichten werden nicht einfach über die gesamte Bildschirmbreite gestreckt. Inhalte erhalten eine sinnvolle maximale Breite.

---

# 5. Formen und Flächen

## 5.1 Rundungen

| Element | Radius |
|---|---:|
| Eingabefeld | 10–12 px |
| Standardbutton | 10–12 px |
| Karte | 14–18 px |
| Dialog | 18–24 px |
| kleine Statusmarke | vollständig abgerundet |

Pillenförmige Elemente werden nur für kleine Filter, Kategorien oder Statusmarken verwendet.

## 5.2 Karten

Karten werden nur eingesetzt, wenn sie zusammengehörige Inhalte gruppieren.

Geeignete Verwendungen:

- aktuelle Kennzahl mit Einordnung
- Vertragsinformationen
- zusammengehörige Formulardaten
- Warnung oder Empfehlung
- kompaktes Diagramm
- zusammengehörige Aktionen

Nicht jeder Text und jede Kennzahl benötigt eine eigene Karte.

Karten haben normalerweise:

- weiße Fläche
- keinen oder nur sehr dezenten Schatten
- alternativ eine feine Rahmenlinie
- großzügigen Innenabstand
- eine klare Überschrift
- höchstens eine primäre Aktion

---

# 6. Buttons

## 6.1 Primärbutton

Der Primärbutton kennzeichnet die wichtigste Aktion des Bildschirms.

Beispiele:

- Zählerstand erfassen
- Änderungen speichern
- Foto aufnehmen
- Berechnung starten

Gestaltung:

- Akzentfarbe als Fläche
- gut lesbare helle oder dunkle Schrift
- Mindesthöhe 48 px
- deutlich sichtbarer Fokuszustand
- maximal ein Primärbutton pro Bildschirmbereich

## 6.2 Sekundärbutton

Für wichtige, aber nicht primäre Aktionen:

- weiße oder sehr helle Fläche
- dezente Rahmenlinie
- Text in Haupt- oder Akzentfarbe

Beispiele:

- Manuell eingeben
- Vorschau öffnen
- Später erinnern

## 6.3 Textbutton

Für ergänzende Aktionen:

- keine Fläche
- keine permanente Umrandung
- eindeutig als interaktiv erkennbar

Beispiele:

- Details anzeigen
- Abbrechen
- Bearbeiten

## 6.4 Destruktive Aktionen

Löschen oder Zurücksetzen wird nie als normaler Primärbutton dargestellt.

- rote Beschriftung oder rote dezente Fläche
- ausreichender Abstand zu normalen Aktionen
- Bestätigung bei nicht rückgängig zu machenden Folgen

---

# 7. Eingabefelder

## 7.1 Aufbau eines Eingabefeldes

Ein vollständiges Eingabefeld besteht aus:

1. sichtbarer Beschriftung
2. Eingabefläche
3. optionaler Einheit oder Zusatzinformation
4. optionalem Hilfetext
5. Fehlertext bei ungültiger Eingabe

Beispiel:

**Aktueller Zählerstand**  
`01842,7`  m³  
Der Wert steht unterhalb des Barcodes.

## 7.2 Gestaltung

- Mindesthöhe 48 px
- gut sichtbare Beschriftung oberhalb des Feldes
- heller Hintergrund
- dezente Rahmenlinie
- ausreichender Innenabstand
- Textgröße mindestens 16 px
- klarer Fokuszustand in der App-Akzentfarbe

Der Platzhalter ersetzt niemals die Beschriftung. Sobald der Nutzer tippt, darf nicht unklar werden, was das Feld bedeutet.

## 7.3 Einheiten

Einheiten wie `m³`, `kWh`, `€` oder `Monate` stehen sichtbar:

- innerhalb des Feldes rechts oder
- direkt neben dem Feld

Die Einheit darf nicht vom Nutzer selbst eingegeben werden müssen.

## 7.4 Zahlenfelder

Für Zahlenfelder wird auf Mobilgeräten die passende numerische Tastatur geöffnet.

Zusätzlich:

- Tausender- und Dezimaltrennzeichen korrekt behandeln
- ungewöhnliche Werte plausibilisieren
- gültige Wertebereiche erklären
- keine unnötigen Nachkommastellen verlangen

## 7.5 Pflichtfelder

Pflichtfelder werden nicht mit vielen roten Sternchen markiert.

Bevorzugt:

- Am Beginn des Formulars steht: „Alle Felder sind erforderlich, sofern sie nicht als optional gekennzeichnet sind.“
- Optionale Felder erhalten den Zusatz „optional“.

---

# 8. Formulare

## 8.1 Grundregel

Ein Formular wird nicht nach der Datenbankstruktur aufgebaut, sondern nach dem Gedankengang des Nutzers.

## 8.2 Reihenfolge

Formulare folgen möglichst dieser Logik:

1. einfache und vertraute Angaben
2. inhaltlich zusammengehörige Daten
3. schwierigere Angaben
4. optionale Ergänzungen
5. Kontrolle
6. Abschluss

## 8.3 Kurze Formulare

Kurze Formulare bleiben auf einer Seite, wenn:

- höchstens fünf bis sieben einfache Angaben erforderlich sind
- die Angaben logisch zusammengehören
- keine längeren Erklärungen notwendig sind

## 8.4 Mehrstufige Formulare

Längere Abläufe werden in Schritte aufgeteilt.

Beispiel für eine Vertragserfassung:

1. Anbieter
2. Verbrauchspreise
3. Grundpreis
4. Vertragslaufzeit
5. Prüfen und speichern

Oben wird der Fortschritt verständlich angezeigt:

**Schritt 2 von 5 · Verbrauchspreise**

## 8.5 Aktionsbereich

Am Ende eines Formulars steht:

- rechts oder unten der Primärbutton
- daneben oder darüber eine zurückhaltende Abbrechen-Aktion
- auf mobilen Geräten gegebenenfalls ein am unteren Rand fixierter Aktionsbereich

## 8.6 Automatisches Speichern

Automatisches Speichern wird nur eingesetzt, wenn der Nutzer klar erkennt:

- dass gespeichert wurde
- wann zuletzt gespeichert wurde
- wie Änderungen rückgängig gemacht werden können

Anzeige:

`Gespeichert vor wenigen Sekunden`

---

# 9. Validierung und Fehlermeldungen

## 9.1 Zeitpunkt

Fehler werden nicht aggressiv während jedes Tastendrucks angezeigt.

Validierung erfolgt:

- nach Verlassen eines Feldes
- beim Fortfahren
- sofort nur bei eindeutig unmöglichen Eingaben

## 9.2 Formulierung

Fehlermeldungen erklären:

1. was nicht stimmt
2. warum es relevant ist
3. wie es korrigiert werden kann

Nicht:

`Ungültiger Wert`

Besser:

`Der aktuelle Zählerstand muss höher sein als der Stand vom 12. Juni.`

## 9.3 Darstellung

- fehlerhaftes Feld erhält rote Rahmen- oder Fokusmarkierung
- Fehlersymbol optional
- Fehlertext direkt unter dem betroffenen Feld
- eingegebene Daten bleiben erhalten
- nach dem Absenden springt die Ansicht zum ersten Fehler

## 9.4 Fehler auf Systemebene

Bei technischen Problemen:

> Der Zählerstand konnte gerade nicht gespeichert werden. Deine Eingabe bleibt erhalten. Prüfe die Verbindung und versuche es erneut.

Keine technischen Codes oder internen Fehlermeldungen anzeigen.

---

# 10. Dropdowns und Auswahllisten

## 10.1 Dropdown verwenden, wenn

- eine begrenzte Liste vorgegebener Werte existiert
- nur eine Auswahl möglich ist
- die Liste mehr als etwa fünf Einträge enthält

Beispiele:

- Anbieter
- Zählertyp
- Abrechnungsmonat
- Kategorie

## 10.2 Kein Dropdown verwenden, wenn

- nur zwei oder drei Optionen bestehen
- Optionen häufig miteinander verglichen werden
- die Auswahl besonders wichtig ist

Dann sind Optionsfelder oder sichtbare Auswahlkarten besser.

## 10.3 Gestaltung

Ein Dropdown zeigt:

- sichtbare Beschriftung
- aktuell gewählten Wert
- eindeutiges Pfeilsymbol
- ausreichend große Bedienfläche
- Suchfunktion bei langen Listen

Auf Smartphones darf sich eine gut bedienbare Auswahlansicht oder ein Bottom Sheet öffnen.

## 10.4 Leerer Zustand

Nicht:

`Bitte auswählen`

Besser:

`Gasanbieter auswählen`

Der erwartete Inhalt soll bereits im Feld erkennbar sein.

---

# 11. Optionsfelder, Checkboxen und Schalter

## 11.1 Optionsfelder

Optionsfelder werden verwendet, wenn genau eine Möglichkeit aus wenigen sichtbaren Optionen gewählt wird.

Beispiel:

**Ableseart**

- Foto aufnehmen
- Manuell eingeben
- Wert aus Rechnung übernehmen

## 11.2 Checkboxen

Checkboxen stehen für:

- mehrere unabhängige Auswahlmöglichkeiten
- bestätigende Angaben
- optionale Zusatzfunktionen

Beschriftungen werden so formuliert, dass sie auch ohne Kontext verständlich sind.

## 11.3 Schalter

Ein Schalter verändert einen Zustand unmittelbar.

Geeignet:

- Erinnerungen aktivieren
- Dark Mode verwenden
- Verbrauchswarnungen einschalten

Nicht geeignet:

- Zustimmung zu Vertragsbedingungen
- Aktionen, die erst gespeichert werden müssen
- Entscheidungen mit weitreichenden Folgen

Ein Schalter erhält immer eine sichtbare Beschriftung. Der aktuelle Zustand muss eindeutig sein.

---

# 12. Datums- und Zeitauswahl

- bekannte Darstellung im lokalen Format verwenden
- Kalenderauswahl für konkrete Daten
- direkte Auswahlmöglichkeiten für typische Zeiträume anbieten
- keine manuelle Eingabe komplizierter Datumsformate verlangen

Beispiele:

- Heute
- Gestern
- Monatsende
- Datum auswählen

Bei Vertragslaufzeiten kann eine Kombination aus Datumsauswahl und verständlicher Zusammenfassung genutzt werden:

`Vertrag läuft bis 31. Dezember 2027`

---

# 13. Navigation

## 13.1 Hauptnavigation

Auf Smartphones höchstens vier oder fünf Hauptbereiche.

Beispiel für die Wasser- und Gas-App:

- Übersicht
- Erfassen
- Verlauf
- Vertrag
- Mehr

Die Bezeichnungen sollen konkret und verständlich sein.

## 13.2 Aktiver Bereich

Der aktive Navigationspunkt wird durch mindestens zwei Merkmale gekennzeichnet:

- Farbe
- Symbolzustand
- Beschriftung
- dezente Hintergrundfläche

## 13.3 Zurück-Navigation

- Browser- und System-Zurück funktionieren erwartbar
- keine überraschenden Datenverluste
- bei ungespeicherten Änderungen gegebenenfalls warnen
- keine eigenen ungewöhnlichen Gesten voraussetzen

---

# 14. Dashboards und Kennzahlen

## 14.1 Reihenfolge

Ein Dashboard beantwortet:

1. Wie ist die aktuelle Lage?
2. Gibt es eine relevante Veränderung?
3. Muss ich etwas tun?
4. Wie hat sich die Situation entwickelt?

## 14.2 Kennzahlendarstellung

Eine Kennzahl besteht aus:

- verständlicher Überschrift
- großem Wert
- Einheit
- Vergleich oder Einordnung
- optionaler Handlung

Beispiel:

**Gasverbrauch im Juli**

`624 kWh`

`12 % weniger als im Juli 2025`

## 14.3 Priorisierung

Auf einem mobilen Bildschirm erscheinen höchstens:

- eine zentrale Hauptkennzahl
- zwei bis drei ergänzende Kennzahlen
- ein primäres Diagramm
- eine konkrete Handlungsempfehlung

---

# 15. Diagramme

Jedes Diagramm beantwortet eine konkrete Frage.

Nicht:

`Verbrauchsentwicklung`

Besser:

`Der Gasverbrauch liegt seit April unter dem Vorjahreswert`

Regeln:

- keine 3D-Diagramme
- wenige Datenreihen
- klare Einheit
- gut lesbare Achsen
- Vergleichswerte gezielt hervorheben
- Spitzen und Abweichungen erläutern
- Diagramme auch ohne reine Farbcodierung verständlich machen
- Berührungspunkte und Details auf Mobilgeräten ausreichend groß gestalten

---

# 16. Hinweise, Warnungen und Empfehlungen

## 16.1 Informationshinweis

Für neutrale Zusatzinformationen.

> Die Kostenprognose basiert auf deinen bisherigen Zählerständen und den hinterlegten Vertragspreisen.

## 16.2 Warnung

Für prüfungsbedürftige oder ungewöhnliche Situationen.

> Der erfasste Wert weicht deutlich vom bisherigen Verlauf ab. Bitte prüfe die letzte Ziffer.

## 16.3 Erfolg

Nach abgeschlossenen Aktionen.

> Zählerstand gespeichert. Dein Verbrauchsverlauf wurde aktualisiert.

## 16.4 Empfehlung

Empfehlungen müssen nachvollziehbar sein.

> Dein Vertrag endet in fünf Monaten. Ab Oktober ist ein Tarifvergleich sinnvoll.

---

# 17. Dialoge und Bestätigungen

Dialoge werden sparsam eingesetzt.

Geeignet:

- Löschen bestätigen
- Datenverlust verhindern
- wichtige Berechtigungen erklären
- irreversible Aktion bestätigen

Nicht geeignet:

- normale Hinweise
- lange Erklärungen
- Werbung
- jedes erfolgreiche Speichern

Ein Dialog enthält:

- klare Überschrift
- kurze Erklärung
- eindeutige Hauptaktion
- sichere Abbruchmöglichkeit

---

# 18. Leere Zustände

Ein leerer Zustand erklärt:

1. warum noch nichts angezeigt wird
2. welchen Nutzen der Bereich später hat
3. was der Nutzer jetzt tun kann

Beispiel:

**Noch keine Zählerstände**

Sobald du deinen ersten Zählerstand erfasst hast, siehst du hier Verbrauch und Kostenentwicklung.

`Ersten Zählerstand erfassen`

Hier dürfen individuelle Illustrationen und etwas mehr Persönlichkeit eingesetzt werden.

---

# 19. Ladezustände

- kurze Vorgänge über dezente Aktivitätsanzeige darstellen
- bei längeren Vorgängen erklären, was passiert
- Layout möglichst nicht springen lassen
- Inhaltsplatzhalter nur einsetzen, wenn sie einen echten Vorteil bieten
- Nutzeraktionen nicht unnötig blockieren

Beispiel:

`Foto wird ausgewertet …`

Bei OCR oder KI-Auswertung wird anschließend die Erkennungssicherheit transparent gezeigt.

---

# 20. Icons und Illustrationen

## 20.1 Icons

- einheitlicher Linien- oder Flächenstil
- gleiche Strichstärke
- leicht verständliche Motive
- Beschriftungen bei wichtigen Funktionen
- keine Mischung mehrerer Icon-Sammlungen

## 20.2 Illustrationen

Illustrationen dürfen ausdrucksstärker sein als die übrige Oberfläche.

Geeignete Bereiche:

- Onboarding
- leere Zustände
- Erfolge
- Jahresrückblicke
- besondere Lern- oder Quizbereiche
- individuelle Identität einer App

Sie bleiben:

- hell
- klar
- freundlich
- nicht zu detailreich
- mit der jeweiligen App-Farbwelt abgestimmt

---

# 21. Animationen und Übergänge

Animationen erklären Veränderungen oder bestätigen Aktionen.

Geeignet:

- sanftes Einblenden neuer Inhalte
- Übergang zwischen Formularschritten
- leichte Reaktion eines Buttons
- Aktualisierung einer Kennzahl
- kleine Erfolgsanimation
- Öffnen und Schließen eines Dialogs

Richtwerte:

- kleine Reaktion: 100–180 ms
- normaler Übergang: 180–280 ms
- größere Ansicht: höchstens etwa 350 ms

Nicht verwenden:

- lange Introanimationen
- ständig bewegte Hintergründe
- dekorative Animationen in Arbeitsansichten
- Bewegung ohne funktionalen Zweck

Die Systemeinstellung zur Reduzierung von Bewegung wird respektiert.

---

# 22. Signature-Logo

Das Logo verbindet alle Apps als gemeinsame Absendermarke.

## Einsatz

- App-Icon
- PWA-Icon
- Start- oder Ladeansicht
- Info-Seite
- Einstellungen
- dezenter Footer
- Entwicklerhinweis

## Nicht einsetzen

- dauerhaft groß im Kopfbereich
- auf jedem Bildschirm
- als Ersatz für die App-Navigation
- mehrfach auf einer Seite
- als Wasserzeichen hinter Inhalten

## Grundregel

> Das Logo ist eine Signatur, keine Werbefläche.

Das Logo wird nicht gestreckt, gedreht, neu eingefärbt, mit Schatten versehen oder mit anderen Symbolen kombiniert.

---

# 23. Barrierefreiheit

Verbindliche Mindestanforderungen:

- Textgröße normalerweise mindestens 16 px
- Bedienflächen mindestens etwa 44 × 44 px
- ausreichende Kontraste
- sichtbarer Tastaturfokus
- vollständige Tastaturbedienung
- Screenreader-Beschriftungen
- keine Information ausschließlich über Farbe
- verständliche Fehlermeldungen
- skalierbare Schrift
- reduzierte Bewegung berücksichtigen
- Bilder und Diagramme mit alternativen Erläuterungen versehen

---

# 24. Responsive Design und PWA

Die mobile Ansicht wird zuerst entwickelt.

## Mobile

- eine Hauptspalte
- wichtigste Aktion gut mit dem Daumen erreichbar
- keine horizontalen Tabellen
- Formulare in sinnvoller Reihenfolge
- fixierte Aktionsleiste nur bei echtem Nutzen

## Tablet und Desktop

- mehr Platz für Vergleich und Zusatzinformationen nutzen
- Inhalte nicht unnötig breit ziehen
- Seitenbereiche oder Zwei-Spalten-Layouts nur einsetzen, wenn die Übersicht verbessert wird
- Navigation darf sich an die größere Fläche anpassen

## PWA

- installierbares App-Icon
- korrekter Startbildschirm
- Offline-Zustand gestalten
- Browser- und App-Darstellung konsistent halten
- sichere Zwischenspeicherung bei Verbindungsabbruch
- keine wichtigen Funktionen ausschließlich über Hover erreichbar machen

---

# 25. UX-Schreibstil

Die Texte sind:

- direkt
- freundlich
- präzise
- ruhig
- nicht werblich
- nicht technisch

Beispiele:

Nicht:

`Datensatz erfolgreich persistiert`

Besser:

`Zählerstand gespeichert`

Nicht:

`Möchten Sie den Vorgang wirklich abbrechen?`

Besser:

`Eingabe verwerfen? Deine bisherigen Änderungen gehen verloren.`

Nicht:

`Es ist ein unbekannter Fehler aufgetreten`

Besser:

`Die Daten konnten gerade nicht geladen werden. Versuche es erneut.`

---

# 26. Verbindliche Komponentenbibliothek

Folgende Komponenten werden einmal gestaltet und danach in allen Apps wiederverwendet:

- Primärbutton
- Sekundärbutton
- Textbutton
- destruktiver Button
- Texteingabe
- Zahleneingabe
- Texteingabebereich
- Dropdown
- Optionsfeld
- Checkbox
- Schalter
- Datumsauswahl
- Suche
- Filter
- Karte
- Kennzahlenblock
- Statushinweis
- Dialog
- Bottom Sheet
- Hauptnavigation
- Seitennavigation
- Fortschrittsanzeige
- Ladezustand
- leerer Zustand
- Erfolgsanzeige
- Fehlermeldung
- Diagrammrahmen
- Logo- und App-Information

Für jede Komponente werden später konkrete Zustände gestaltet:

- normal
- Hover
- Fokus
- aktiv
- ausgewählt
- deaktiviert
- lädt
- erfolgreich
- fehlerhaft

---

# 27. Qualitätsprüfung vor Veröffentlichung

Vor der Veröffentlichung eines Bildschirms wird geprüft:

### Klarheit

- Ist die Hauptaufgabe sofort erkennbar?
- Gibt es höchstens eine dominante Hauptaktion?
- Sind Überschrift und Text verständlich?

### Gestaltung

- Wird genügend Weißraum verwendet?
- Sind Karten wirklich notwendig?
- Ist der Farbeinsatz zurückhaltend?
- Stimmen Abstände und Rundungen?

### Formulare

- Sind Beschriftungen dauerhaft sichtbar?
- Werden passende Tastaturen geöffnet?
- Sind Fehlermeldungen konkret?
- Bleiben Eingaben nach Fehlern erhalten?

### Bedienbarkeit

- Funktioniert alles mit Tastatur?
- Sind Bedienflächen ausreichend groß?
- Funktioniert die Zurück-Navigation?
- Sind Lade-, Fehler- und Offlinezustände gestaltet?

### Vertrauen

- Sind Berechnungen und Schätzungen erkennbar?
- Weiß der Nutzer, welche Daten verwendet werden?
- Können automatisch erkannte Werte korrigiert werden?
- Gibt es keine künstliche Dringlichkeit?

### Persönlichkeit

- Hat die App eine erkennbare eigene Identität?
- Bleibt die Arbeitsoberfläche trotzdem ruhig?
- Ist das Signature-Logo dezent und korrekt eingesetzt?
