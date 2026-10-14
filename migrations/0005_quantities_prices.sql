-- Lieferung 1 (V2): Packungsmengen je Bonposition, Bio-Status je Produktvariante,
-- manuell erfasste Marktpreise und Änderungsprotokoll. Nur additiv: keine bestehende Spalte
-- wird geändert oder entfernt, bestehende Zeilen behalten alle Werte (neue Spalten sind NULL).

-- Packungsmenge je Bonposition. items.quantity bleibt die Anzahl gekaufter Packungen bzw. das
-- Gewicht bei loser Ware; pack_qty/pack_unit beschreiben EINE Packung (bzw. das Gewicht).
-- pack_source: bontext | produktstamm | manuell | verifiziert
-- pack_status: offen | vorgeschlagen | bestaetigt   (NULL = offen)
ALTER TABLE items ADD COLUMN pack_qty REAL;
ALTER TABLE items ADD COLUMN pack_unit TEXT;
ALTER TABLE items ADD COLUMN pack_source TEXT;
ALTER TABLE items ADD COLUMN pack_status TEXT;

-- Bio-Status je Produktvariante: ja | nein | ungeklaert (NULL = ungeklärt, NICHT "nein").
-- bio_source: name | nutzer | ki.  package_source: Herkunft der Standardpackung.
ALTER TABLE products ADD COLUMN bio_status TEXT;
ALTER TABLE products ADD COLUMN bio_source TEXT;
ALTER TABLE products ADD COLUMN package_source TEXT;

-- Bereits vorhandene Standardpackungen stammen aus dem Artikeltext.
UPDATE products SET package_source = 'bontext' WHERE package_size IS NOT NULL AND package_source IS NULL;

-- Marktpreise unabhängig von Bons. Bon-Preise werden NICHT hierher kopiert, sondern in
-- Abfragen aus items gelesen (kein Doppelzählen). Neue Preise werden angehängt, nie überschrieben.
-- source: manuell_im_markt | online_recherche
CREATE TABLE IF NOT EXISTS price_observations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id INTEGER NOT NULL REFERENCES stores(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  alt_for_product_id INTEGER REFERENCES products(id),
  pack_qty REAL NOT NULL,
  pack_unit TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  bio_status TEXT,
  observed_at TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manuell_im_markt',
  is_offer INTEGER NOT NULL DEFAULT 0,
  offer_until TEXT,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_price_obs_store_product ON price_observations(store_id, product_id, observed_at);
CREATE INDEX IF NOT EXISTS idx_price_obs_product ON price_observations(product_id);

-- Protokoll für Korrekturen (Herkunft, alter und neuer Wert) — Grundlage für "Rückgängig".
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,
  entity_id INTEGER NOT NULL,
  field TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(entity, entity_id);
