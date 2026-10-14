import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePackFromName, weighedPack, basePrice, bioSuggestion, isStale, normalizeUnit } from "../src/pack.js";

test("Menge aus Artikeltext", () => {
  assert.deepEqual(parsePackFromName("Käse 500G"), { qty: 500, unit: "g" });
  assert.deepEqual(parsePackFromName("Milch 1,5L"), { qty: 1.5, unit: "l" });
  assert.deepEqual(parsePackFromName("Eier 6 ST"), { qty: 6, unit: "Stück" });
  assert.deepEqual(parsePackFromName("Cola 6x0,33l"), { qty: 1.98, unit: "l" });
  assert.deepEqual(parsePackFromName("Paprika rot 400 g"), { qty: 400, unit: "g" });
});

test("keine geratene Menge", () => {
  assert.equal(parsePackFromName("Coca-Cola 0,5"), null);
  assert.equal(parsePackFromName("Chips"), null);
  assert.equal(parsePackFromName("Joghurt 500g oder 250g"), null);
  assert.equal(parsePackFromName("TOILETTENPAPIER 3-LAGI x10"), null);
  assert.equal(parsePackFromName("Pfand 0,25"), null);
});

test("g/kg und ml/l werden umgerechnet, Stück bleibt getrennt", () => {
  assert.deepEqual(basePrice(199, 400, "g"), { value: 4.98, unit: "kg" });
  assert.deepEqual(basePrice(229, 500, "g"), { value: 4.58, unit: "kg" });
  assert.deepEqual(basePrice(139, 500, "ml"), { value: 2.78, unit: "l" });
  assert.deepEqual(basePrice(300, 6, "Stück"), { value: 0.5, unit: "Stück" });
  assert.equal(basePrice(300, 0, "g"), null);
  assert.equal(basePrice(300, 5, "xyz"), null);
  assert.equal(basePrice(null, 5, "g"), null);
});

test("400 g und 500 g Paprika sind über €/kg vergleichbar", () => {
  const a = basePrice(199, 400, "g");
  const b = basePrice(229, 500, "g");
  assert.equal(a.unit, b.unit);
  assert.ok(b.value < a.value);
});

test("lose Ware: drei Nachkommastellen = bestätigt, sonst Vorschlag", () => {
  assert.equal(weighedPack(0.842).status, "bestaetigt");
  assert.equal(weighedPack(0.5).status, "vorgeschlagen");
  assert.equal(weighedPack(2), null);
  assert.equal(weighedPack(null), null);
});

test("Bio-Vorschlag", () => {
  assert.equal(bioSuggestion("Bio Greno Haferdrink"), "ja");
  assert.equal(bioSuggestion("Biogreno Paprika"), "ja");
  assert.equal(bioSuggestion("BIOE Zwiebeln"), "ja");
  assert.equal(bioSuggestion("Alnatura Haferflocken"), "ja");
  assert.equal(bioSuggestion("Paprika rot", null), null);
  assert.equal(bioSuggestion("Biskuit"), null);
});

test("veraltete Preise", () => {
  const now = new Date("2026-10-14T12:00:00Z");
  assert.equal(isStale("2026-10-01", now), false);
  assert.equal(isStale("2026-07-01", now), true);
  assert.equal(isStale(null, now), true);
});

test("Einheiten", () => {
  assert.equal(normalizeUnit("ST"), "Stück");
  assert.equal(normalizeUnit("Ltr"), "l");
  assert.equal(normalizeUnit("foo"), null);
});
