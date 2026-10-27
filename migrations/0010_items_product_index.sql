-- Index fuer Abfragen nach Produkt (Preissuche, Preispunkte, Vergleich). Ohne ihn liest jede Abfrage
-- alle Bonpositionen; das summierte sich zu Millionen gelesener Zeilen (D1-Tageslimit des Free-Tarifs).
CREATE INDEX IF NOT EXISTS idx_items_product_id ON items(product_id);
