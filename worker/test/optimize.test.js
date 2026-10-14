import { test } from "node:test";
import assert from "node:assert/strict";
import { optimize } from "../src/optimize.js";

const BASE = 1;
const ALDI = 2;
const FAMILA = 3;
const item = (key, perCycle, prices) => ({ key, perCycle, prices });

test("zusätzlicher Markt nur ab Mindestersparnis je Besuch", () => {
  // 3 Artikel, jeder 1,50 € günstiger bei ALDI, je 1x pro Zyklus => 4,50 € < 5 €
  const items = [item("a", 1, { 1: 4, 2: 2.5 }), item("b", 1, { 1: 3, 2: 1.5 }), item("c", 1, { 1: 5, 2: 3.5 })];
  const r = optimize({ items, baseStoreId: BASE, minSaving: 5, maxStores: 3 });
  assert.deepEqual(r.chosen, [BASE]);
  assert.equal(r.totalSaving, 0);
  const more = optimize({ items: [...items, item("d", 1, { 1: 4, 2: 3.5 })], baseStoreId: BASE, minSaving: 5, maxStores: 3 });
  assert.deepEqual(more.chosen, [BASE, ALDI]);
  assert.equal(more.perStore[ALDI].keys.length, 4);
  assert.ok(Math.abs(more.totalSaving - 5) < 1e-9);
});

test("Modus Maximale Ersparnis nimmt auch kleine Vorteile mit", () => {
  const items = [item("a", 1, { 1: 4, 2: 3 })];
  assert.deepEqual(optimize({ items, baseStoreId: BASE, minSaving: 5, mode: "few_visits" }).chosen, [BASE]);
  assert.deepEqual(optimize({ items, baseStoreId: BASE, minSaving: 5, mode: "max_saving" }).chosen, [BASE, ALDI]);
});

test("keine erfundenen Preise: ohne Basispreis bleibt der Artikel im Basismarkt", () => {
  const items = [item("a", 10, { 2: 0.5 }), item("b", 1, { 1: 4, 2: 1 })];
  const r = optimize({ items, baseStoreId: BASE, minSaving: 1, mode: "few_visits" });
  assert.equal(r.assignment.a.store, BASE);
  assert.equal(r.assignment.a.saving, 0);
  assert.equal(r.assignment.b.store, ALDI);
});

test("maximale Anzahl Märkte und Bündelung statt Einzelpreisjagd", () => {
  // famila ist bei "x" minimal günstiger als ALDI, ALDI deckt aber mehr ab => nur ALDI nötig
  const items = [
    item("x", 1, { 1: 5, 2: 3, 3: 2.9 }),
    item("y", 1, { 1: 5, 2: 3 }),
    item("z", 1, { 1: 5, 2: 3 }),
  ];
  const r = optimize({ items, baseStoreId: BASE, minSaving: 5, maxStores: 3 });
  assert.deepEqual(r.chosen, [BASE, ALDI]);
  assert.equal(r.assignment.x.store, ALDI);
  const capped = optimize({ items, baseStoreId: BASE, minSaving: 0.01, maxStores: 1, mode: "max_saving" });
  assert.deepEqual(capped.chosen, [BASE]);
});

test("Erwartete Käufe je Zyklus gewichten die Ersparnis", () => {
  const rare = [item("a", 0.1, { 1: 10, 2: 1 })];
  assert.deepEqual(optimize({ items: rare, baseStoreId: BASE, minSaving: 5 }).chosen, [BASE]);
  const often = [item("a", 2, { 1: 10, 2: 1 })];
  assert.deepEqual(optimize({ items: often, baseStoreId: BASE, minSaving: 5 }).chosen, [BASE, ALDI]);
});
