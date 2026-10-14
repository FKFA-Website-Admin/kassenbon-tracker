// Einkaufsoptimierung (V2, Lieferung 3) als reine Funktion — ohne Datenbank, mit Tests.
// Ziel: nicht das billigste Einzelprodukt jagen, sondern prüfen, ob sich ein zusätzlicher
// Marktbesuch für den GANZEN zugewiesenen Warenkorb lohnt. Basis ist ein Basismarkt; ein
// weiterer Markt kommt nur dann auf die Liste, wenn die zusätzliche Ersparnis je Einkauf die
// Mindestersparnis erreicht (Modus "few_visits") bzw. überhaupt positiv ist ("max_saving").
//
// items: [{ key, perCycle, prices: { [storeId]: Euro für die typische Einkaufsmenge } }]
//   perCycle = erwartete Käufe dieses Artikels je Einkaufszyklus (aus den letzten 12 Monaten)
// Fehlende Preise werden nie ergänzt: Ohne gültigen Basispreis gibt es keine Ersparnis, der
// Artikel bleibt im Basismarkt.

export function optimize({ items, baseStoreId, minSaving = 5, maxStores = 3, mode = "few_visits" }) {
  const candidates = new Set();
  for (const it of items) for (const s of Object.keys(it.prices)) candidates.add(Number(s));
  candidates.delete(baseStoreId);

  const place = (it, chosen) => {
    const base = it.prices[baseStoreId];
    let best = { store: baseStoreId, saving: 0 };
    if (base == null) return best;
    for (const s of chosen) {
      if (s === baseStoreId) continue;
      const p = it.prices[s];
      if (p == null) continue;
      const saving = (base - p) * it.perCycle;
      if (saving > best.saving + 1e-9) best = { store: s, saving };
    }
    return best;
  };
  const total = (chosen) => items.reduce((sum, it) => sum + place(it, chosen).saving, 0);

  const threshold = mode === "few_visits" ? minSaving : 0.01;
  let chosen = [baseStoreId];
  let current = 0;
  while (chosen.length < maxStores) {
    let best = null;
    for (const c of candidates) {
      if (chosen.includes(c)) continue;
      const t = total([...chosen, c]);
      const marginal = t - current;
      if (!best || marginal > best.marginal) best = { c, marginal, t };
    }
    if (!best || best.marginal < threshold) break;
    chosen.push(best.c);
    current = best.t;
  }
  // Aufräumen: Ein früher gewählter Markt, dessen Artikel inzwischen ein anderer günstiger
  // abdeckt, muss die Schwelle weiterhin allein rechtfertigen.
  let pruned = true;
  while (pruned) {
    pruned = false;
    for (const s of chosen) {
      if (s === baseStoreId) continue;
      const without = chosen.filter((x) => x !== s);
      if (current - total(without) < threshold) {
        chosen = without;
        current = total(chosen);
        pruned = true;
        break;
      }
    }
  }

  const assignment = {};
  const perStore = {};
  for (const s of chosen) perStore[s] = { saving: 0, keys: [] };
  for (const it of items) {
    const p = place(it, chosen);
    assignment[it.key] = p;
    perStore[p.store].saving += p.saving;
    perStore[p.store].keys.push(it.key);
  }
  return { chosen, assignment, perStore, totalSaving: current };
}
