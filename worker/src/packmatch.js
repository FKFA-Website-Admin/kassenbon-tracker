// Packungsmenge von ähnlich geschriebenen Artikeln übernehmen (reine Funktion, mit Tests).
// Auf Bons steht derselbe Artikel je nach Markt/Kasse anders abgekürzt ("Oatly Hafer Baris",
// "OATLY BARISTA HAFERDRI", "Herz.Quarkcr.Kir." / "Edeka Herzfrische Quarkcreme Kirsch").
// Jede Schreibweise wird als eigenes Produkt geführt; hier wird eine bereits bestätigte Packung
// eines ähnlichen Namens als VORSCHLAG gefunden – nie als bestätigte Menge.
import { tokens } from "./shopping.js";

const MIN_PREFIX = 3;

// "baris" passt zu "barista", "hafer" zu "haferdri": eine Abkürzung ist der Anfang des längeren Worts.
function tokenMatch(a, b) {
  const [s, l] = a.length <= b.length ? [a, b] : [b, a];
  return s.length >= MIN_PREFIX && l.startsWith(s);
}

// candidates: [{ name, qty, unit, n }] — bestätigte Packungen anderer Produkte (n = Anzahl der Käufe)
// Ergebnis: { qty, unit, from } oder null. Bewusst vorsichtig:
//  - mindestens 2 aussagekräftige Wörter (ein einzelnes "Apfel" passt auf alles),
//  - jedes Wort des kürzeren Namens muss im längeren vorkommen, höchstens 1 Wort Längenunterschied,
//  - widersprechen sich die Packungen der Treffer (z. B. 200 g und 500 g), gibt es keinen Vorschlag.
export function fuzzyPackMatch(name, candidates) {
  const t = [...new Set(tokens(name))];
  if (t.length < 2) return null;
  const hits = [];
  for (const c of candidates) {
    const u = [...new Set(tokens(c.name))];
    if (u.length < 2 || Math.abs(u.length - t.length) > 1) continue;
    const [small, big] = t.length <= u.length ? [t, u] : [u, t];
    if (small.every((x) => big.some((y) => tokenMatch(x, y)))) hits.push(c);
  }
  if (!hits.length) return null;
  const packs = new Set(hits.map((h) => `${h.qty}|${h.unit}`));
  if (packs.size > 1) return null;
  const best = hits.reduce((b, h) => ((h.n || 1) > (b.n || 1) ? h : b), hits[0]);
  return { qty: best.qty, unit: best.unit, from: best.name };
}
