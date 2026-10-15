import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluatePoint, bestValid, effectiveBio, nonBioHint, STATUS } from "../src/compare.js";

const NOW = new Date("2026-10-14T12:00:00Z");
const bioGroup = { base_unit: "kg", require_bio: 1 };
const plainGroup = { base_unit: "kg", require_bio: 0 };
const approved = { approval: "gleichwertig_freigegeben" };
const pt = (o) => ({ price_cents: 229, pack_qty: 500, pack_unit: "g", pack_ok: true, observed_at: "2026-10-10", name: "Paprika", ...o });

test("Bio Greno gilt ohne gesetztes Bio-Feld als Bio, 'Bio' im Namen nur als Vorschlag", () => {
  assert.equal(effectiveBio(null, "Bio Greno Haferdrink"), "ja");
  assert.equal(effectiveBio(null, "Biogreno Paprika"), "ja");
  assert.equal(effectiveBio(null, "Bio Paprika"), null);
  assert.equal(effectiveBio("nein", "Bio Greno Paprika"), "nein");
  const r = evaluatePoint(pt({ name: "Biogreno Paprika rot" }), approved, bioGroup, NOW);
  assert.equal(r.status, STATUS.OK);
});

test("konventionelle Paprika ist keine Bio-Sparalternative", () => {
  const r = evaluatePoint(pt({ bio_status: "nein" }), approved, bioGroup, NOW);
  assert.equal(r.status, STATUS.BIO);
  assert.equal(r.counts, false);
  const unklar = evaluatePoint(pt({}), approved, bioGroup, NOW);
  assert.equal(unklar.status, STATUS.BIO);
  assert.equal(unklar.detail, "Bio ungeklärt");
});

test("Testalternative (Berief/My Vay) wird nicht als Ersatz gerechnet", () => {
  const r = evaluatePoint(pt({ bio_status: "ja", name: "My Vay Bio Haferdrink", price_cents: 99, pack_qty: 1, pack_unit: "l" }), { approval: "test_offen" }, { base_unit: "l", require_bio: 1 }, NOW);
  assert.equal(r.status, STATUS.TEST);
  assert.equal(r.counts, false);
  assert.equal(r.base_price, 0.99);
});

test("400 g und 500 g werden über €/kg verglichen", () => {
  const a = evaluatePoint(pt({ price_cents: 199, pack_qty: 400, bio_status: "ja" }), approved, bioGroup, NOW);
  const b = evaluatePoint(pt({ price_cents: 229, pack_qty: 500, bio_status: "ja" }), approved, bioGroup, NOW);
  assert.equal(a.base_price, 4.98);
  assert.equal(b.base_price, 4.58);
  const best = bestValid([{ ...a, store: "A" }, { ...b, store: "B" }]);
  assert.equal(best.normal.store, "B");
});

test("unbekannte Menge, falsche Einheit, abgelehnt, veraltet", () => {
  assert.equal(evaluatePoint(pt({ pack_ok: false }), approved, plainGroup, NOW).status, STATUS.QTY);
  assert.equal(evaluatePoint(pt({ pack_qty: 6, pack_unit: "Stück" }), approved, plainGroup, NOW).status, STATUS.NO);
  assert.equal(evaluatePoint(pt({}), { approval: "abgelehnt" }, plainGroup, NOW).status, STATUS.NO);
  assert.equal(evaluatePoint(pt({}), { approval: "unklar" }, plainGroup, NOW).status, STATUS.NO);
  assert.equal(evaluatePoint(pt({ observed_at: "2026-06-01" }), approved, plainGroup, NOW).status, STATUS.STALE);
});

test("Angebote: abgelaufene zählen nicht, gültige getrennt vom Normalpreis", () => {
  const expired = evaluatePoint(pt({ is_offer: true, offer_until: "2026-10-01" }), approved, plainGroup, NOW);
  assert.equal(expired.status, STATUS.STALE);
  const live = evaluatePoint(pt({ is_offer: true, offer_until: "2026-10-30", price_cents: 150 }), approved, plainGroup, NOW);
  assert.equal(live.status, STATUS.OK);
  const normal = evaluatePoint(pt({}), approved, plainGroup, NOW);
  const best = bestValid([{ ...live, is_offer: true }, { ...normal, is_offer: false }]);
  assert.ok(best.offer.base_price < best.normal.base_price);
});

test("Bio bevorzugt: Nicht-Bio zählt nicht als Ersparnis, wird aber bei deutlichem Preisvorteil als Hinweis gezeigt", () => {
  const member = { approval: "gleichwertig_freigegeben" };
  const conv = pt({ price_cents: 159, pack_qty: 500, bio_status: "nein" }); // 3,18 €/kg
  const ev = evaluatePoint(conv, member, bioGroup, NOW);
  assert.equal(ev.status, STATUS.BIO);
  assert.equal(ev.counts, false);
  assert.equal(ev.bio_blocked, true);
  // bester Bio-Preis 4,98 €/kg => 36 % günstiger
  const hint = nonBioHint({ point: conv, ev }, null, member, bioGroup, NOW, 60, 25, 4.98);
  assert.equal(hint.percent_cheaper, 36);
  // nur 10 % günstiger => kein Hinweis
  assert.equal(nonBioHint({ point: conv, ev }, null, member, bioGroup, NOW, 60, 25, 3.5), null);
  // kein Bio-Preis bekannt => Hinweis ohne Prozent
  assert.equal(nonBioHint({ point: conv, ev }, null, member, bioGroup, NOW, 60, 25, null).percent_cheaper, null);
  // fehlende Menge ist kein reines Bio-Problem => kein Hinweis
  const noQty = pt({ pack_ok: false, bio_status: "nein" });
  assert.equal(nonBioHint({ point: noQty, ev: evaluatePoint(noQty, member, bioGroup, NOW) }, null, member, bioGroup, NOW, 60, 25, 4.98), null);
});
