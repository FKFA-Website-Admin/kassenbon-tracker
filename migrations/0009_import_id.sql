-- Direktimport von Marktpreisen (15.10.2026): wiederholbarer Import ohne Dubletten. Nur additiv.
-- import_id ist ein stabiler Schlüssel je importierter Zeile (z. B. "ALDI Tangstedt:79");
-- ein zweiter Importlauf mit denselben Zeilen fügt nichts mehr hinzu.
ALTER TABLE price_observations ADD COLUMN import_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_price_obs_import_id ON price_observations(import_id) WHERE import_id IS NOT NULL;
