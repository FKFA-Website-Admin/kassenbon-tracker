-- Lieferung 4 (V2): Planungsauswahl serverseitig (bisher nur localStorage). Nur additiv.
-- checked = 1: Artikel ist bereits gekauft/abgehakt und wird bei der Optimierung nicht mehr
-- geplant. Der Flag "plan_initialized" liegt in der Tabelle settings.
CREATE TABLE IF NOT EXISTS plan_items (
  product_id INTEGER PRIMARY KEY REFERENCES products(id),
  qty REAL,
  checked INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
