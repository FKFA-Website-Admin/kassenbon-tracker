-- Lieferung 2 (V2): Vergleichsgruppen und Freigabestatus. Nur additiv.
-- Eine Vergleichsgruppe fasst konkrete Produktvarianten zusammen, die für einen Zweck
-- austauschbar sein KÖNNTEN (z. B. "Bio-Paprika rot"). Ob eine Variante wirklich als Ersatz
-- zählt, entscheidet die Freigabe je Variante und Gruppe — nie automatisch.

CREATE TABLE IF NOT EXISTS product_groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT,
  base_unit TEXT NOT NULL DEFAULT 'kg',      -- kg | l | Stück (Einheit für den Grundpreis)
  require_bio INTEGER NOT NULL DEFAULT 0,    -- 1 = konventionelle Artikel sind keine Alternative
  note TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- approval: identisch | gleichwertig_freigegeben | test_offen | abgelehnt | unklar
CREATE TABLE IF NOT EXISTS product_group_members (
  product_id INTEGER NOT NULL REFERENCES products(id),
  group_id INTEGER NOT NULL REFERENCES product_groups(id) ON DELETE CASCADE,
  approval TEXT NOT NULL DEFAULT 'unklar',
  approved_at TEXT,
  note TEXT,
  PRIMARY KEY (product_id, group_id)
);
CREATE INDEX IF NOT EXISTS idx_group_members_group ON product_group_members(group_id);
