// Reine Rechenlogik für Packungsmengen, Grundpreise und Bio-Vorschläge — bewusst ohne
// Datenbank- oder Worker-Abhängigkeit, damit sie sich mit `node --test` prüfen lässt.
// Grundsatz: lieber keine Menge als eine geratene. Ein falscher Grundpreis wäre schlimmer
// als ein fehlender.

export const PACK_UNITS = ["g", "kg", "ml", "l", "Stück"];

export function normalizeUnit(u) {
  const x = String(u || "").trim().toLowerCase();
  if (["g", "gr", "gramm"].includes(x)) return "g";
  if (["kg", "kilo"].includes(x)) return "kg";
  if (x === "ml") return "ml";
  if (["l", "ltr", "liter"].includes(x)) return "l";
  if (["st", "stk", "stück", "stueck", "stk."].includes(x)) return "Stück";
  return null;
}

function toNumber(s) {
  return parseFloat(String(s).replace(",", "."));
}

// Erkennt eine Packungsmenge im Artikeltext, z. B. "Käse 500G", "Milch 1,5L", "Eier 6 ST",
// "Cola 6x0,33l" (= 1,98 l). Bei mehreren verschiedenen Mengenangaben im Text → null
// (mehrdeutig). Zahlen ohne Einheit ("Coca-Cola 0,5") werden nie als Menge gelesen.
export function parsePackFromName(name) {
  const text = String(name || "");
  const mult = text.match(/(\d{1,3})\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|stk|st)\b/i);
  if (mult) {
    const unit = normalizeUnit(mult[3]);
    const qty = parseInt(mult[1], 10) * toNumber(mult[2]);
    if (unit && qty > 0) return { qty: Math.round(qty * 1000) / 1000, unit };
    return null;
  }
  const re = /(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|stück|stk|st)\b/gi;
  const found = [];
  let m;
  while ((m = re.exec(text))) {
    const unit = normalizeUnit(m[2]);
    const qty = toNumber(m[1]);
    if (unit && qty > 0) found.push({ qty, unit });
  }
  if (!found.length) return null;
  const first = found[0];
  if (found.some((f) => f.qty !== first.qty || f.unit !== first.unit)) return null;
  return first;
}

// Lose Ware: Die Waage liefert i. d. R. drei Nachkommastellen (0,842 kg). Weniger Stellen
// (z. B. 0,5) können auch eine Packung sein → nur als Vorschlag, nicht als bestätigt.
export function weighedPack(quantity) {
  if (quantity == null || !(quantity > 0) || Number.isInteger(quantity)) return null;
  const decimals = (String(quantity).split(".")[1] || "").length;
  return { qty: quantity, unit: "kg", status: decimals >= 3 ? "bestaetigt" : "vorgeschlagen" };
}

// Menge + Einheit → Standardeinheit (kg, l, Stück).
export function toBase(qty, unit) {
  const u = normalizeUnit(unit);
  if (!u || !(qty > 0)) return null;
  if (u === "g") return { amount: qty / 1000, unit: "kg" };
  if (u === "ml") return { amount: qty / 1000, unit: "l" };
  return { amount: qty, unit: u };
}

// Grundpreis in Euro je kg / l / Stück. priceCents ist der Preis EINER Packung.
export function basePrice(priceCents, qty, unit) {
  if (priceCents == null || !(priceCents >= 0)) return null;
  const base = toBase(qty, unit);
  if (!base) return null;
  return { value: Math.round(priceCents / base.amount) / 100, unit: base.unit };
}

export function formatPack(qty, unit) {
  if (qty == null || !unit) return "";
  const n = Math.round(qty * 1000) / 1000;
  return `${String(n).replace(".", ",")} ${unit}`;
}

// Bio ist nur ein VORSCHLAG aus dem Namen (Nutzer bestätigt). "Bio Greno", "Biogreno", "BIOE",
// "Bio …" und "Alnatura" führen zu "ja"; kein Treffer heißt "unbekannt", nicht "nein".
export function bioSuggestion(name, brand) {
  const t = `${name || ""} ${brand || ""}`.toLowerCase();
  if (/(^|[^a-zäöüß])bio/.test(t) || /(^|[^a-zäöüß])greno([^a-zäöüß]|$)/.test(t) || /alnatura/.test(t)) return "ja";
  return null;
}

export function isStale(observedAt, now = new Date(), days = 60) {
  if (!observedAt) return true;
  const t = Date.parse(String(observedAt).slice(0, 10) + "T00:00:00Z");
  if (Number.isNaN(t)) return true;
  return (now.getTime() - t) / 86400000 > days;
}

export function median(arr) {
  if (!arr.length) return null;
  const a = [...arr].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
