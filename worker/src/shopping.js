// Einkaufszettel -> Plan: Zeilen lesen (Menge, Bio-Wunsch) und einem Produkt oder einer Vergleichsgruppe zuordnen.
// Reine Funktionen ohne Datenbank (mit Tests). Zuordnung bewusst vorsichtig: lieber "nicht erkannt" als falsch.

const STOP = new Set(["bio", "und", "mit", "ohne", "von", "vom", "der", "die", "das", "ein", "eine", "ca", "stuck", "stk", "stck", "st", "x", "kg", "g", "gr", "l", "ml", "packung", "pack", "pkg", "dose", "flasche", "beutel", "frisch", "frische", "frischer"]);

export function fold(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// grobe Normalform (Mehrzahl/Endungen), genug für "Äpfel"/"Apfel", "Möhren"/"Möhre", "Eier"/"Ei"
export function stem(w) {
  let t = w;
  if (t.length > 5 && t.endsWith("en")) t = t.slice(0, -2);
  else if (t.length > 4 && (t.endsWith("er") || t.endsWith("es"))) t = t.slice(0, -2);
  else if (t.length > 3 && /[nes]$/.test(t)) t = t.slice(0, -1);
  return t;
}

export function tokens(s) {
  return fold(s)
    .split(" ")
    .filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w))
    .map(stem);
}

// "2x Milch", "Milch 2x", "3 Joghurt", "Butter (2)" -> { text, qty, bio }
export function parseLine(raw) {
  let text = String(raw || "").replace(/^[\s\-–•*·✓✔☐□\[\]()]+/, "").trim();
  let qty = 1;
  let m = text.match(/^(\d+(?:[.,]\d+)?)\s*(?:x|×|mal|stk\.?|stück|st\.?)?\s+(?=\D)/i);
  if (m) {
    qty = parseFloat(m[1].replace(",", "."));
    text = text.slice(m[0].length).trim();
  } else if ((m = text.match(/\s*[(\[]?\s*(?:x|×)?\s*(\d+)\s*(?:x|×|mal|stk\.?|stück)?\s*[)\]]?\s*$/i)) && m.index > 0 && /\D\s*[(\[]?\s*(?:x|×)\s*\d+|\(\d+\)\s*$|\s\d+\s*(?:x|×)\s*$/i.test(text)) {
    qty = parseInt(m[1], 10);
    text = text.slice(0, m.index).trim();
  }
  if (!(qty > 0) || qty > 99) qty = 1;
  return { text, qty, bio: /\bbio\b/i.test(raw) };
}

// catalog: { groups: [{ id, name, tokenSet:Set, members:[productId] }], products: [{ id, name, tokenSet:Set, weight, groupIds:[] }] }
export function buildCatalog(groups, products) {
  const g = groups.map((x) => ({ ...x, tokenSet: new Set(tokens(x.name)) }));
  const p = products.map((x) => ({ ...x, tokenSet: new Set(tokens(x.name)) }));
  return { groups: g, products: p };
}

export function matchLine(text, catalog) {
  const t = [...new Set(tokens(text))];
  if (!t.length) return { type: "none" };
  const subset = (set) => t.every((w) => set.has(w));
  // 1. Allgemeine Angabe: alle Wörter gehören zum Namen einer Gruppe (Quark, Milch, Äpfel, Möhren …)
  const gmatch = catalog.groups
    .filter((g) => subset(g.tokenSet))
    .sort((a, b) => a.tokenSet.size - b.tokenSet.size);
  if (gmatch.length) return { type: "group", id: gmatch[0].id, name: gmatch[0].name };
  // 2. Konkretes Produkt: alle Wörter kommen im Produktnamen vor (Exquisa Quark Genuss, Kerrygold Butter …)
  const pmatch = catalog.products
    .filter((p) => subset(p.tokenSet))
    .sort((a, b) => a.tokenSet.size - b.tokenSet.size || b.weight - a.weight);
  if (pmatch.length) {
    const best = pmatch[0];
    return { type: "product", id: best.id, name: best.name, groupIds: best.groupIds, alternatives: pmatch.slice(1, 4).map((x) => x.name) };
  }
  // 3. Ein Wort einer Gruppe + weitere Wörter (z. B. "Bio Haferdrink ohne Zucker"): Gruppe mit den meisten Treffern
  let bestG = null;
  for (const g of catalog.groups) {
    const hit = t.filter((w) => g.tokenSet.has(w)).length;
    if (hit && (!bestG || hit > bestG.hit)) bestG = { g, hit };
  }
  if (bestG && bestG.hit >= Math.ceil(t.length / 2)) return { type: "group", id: bestG.g.id, name: bestG.g.name, partial: true };
  return { type: "none" };
}
