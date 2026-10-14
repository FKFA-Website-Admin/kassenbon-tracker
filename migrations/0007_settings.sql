-- Lieferung 3 (V2): Einstellungen für die Einkaufsoptimierung (Schlüssel/Wert). Nur additiv.
-- Schlüssel: base_store_id, min_saving_per_visit (Euro), max_markets, cycle_days, stale_days.
-- Fehlt ein Schlüssel, gelten die Standardwerte aus dem Worker.
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
