ALTER TABLE stores ADD COLUMN chain_name TEXT;

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  normalized_name TEXT NOT NULL UNIQUE,
  canonical_name TEXT NOT NULL,
  brand TEXT,
  category TEXT,
  package_size REAL,
  package_unit TEXT,
  base_unit TEXT,
  ean TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

ALTER TABLE items ADD COLUMN product_id INTEGER REFERENCES products(id);
ALTER TABLE items ADD COLUMN item_type TEXT;
