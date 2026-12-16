import { test } from "node:test";
import assert from "node:assert/strict";
import { fuzzyPackMatch } from "../src/packmatch.js";

const C = (name, qty, unit, n = 1) => ({ name, qty, unit, n });

test("Abkürzungen desselben Artikels werden erkannt", () => {
  const cands = [C("Oatly Hafer Baris", 1, "l", 5), C("Herz Quarkcr Kir", 200, "g", 2), C("E Regio Apfel", 1, "kg", 4)];
  assert.deepEqual(fuzzyPackMatch("OATLY BARISTA HAFERDRI", cands), { qty: 1, unit: "l", from: "Oatly Hafer Baris" });
  const q = fuzzyPackMatch("Edeka Herzfrische Quarkcreme Kirsch", cands);
  assert.equal(q.qty, 200);
  assert.equal(q.unit, "g");
});

test("andere Sorte oder anderes Produkt passt nicht", () => {
  const cands = [C("Herz Quarkcr Kir", 200, "g"), C("Herz Quarkcr Pfir", 200, "g")];
  assert.equal(fuzzyPackMatch("Herz Quarkcr Mang", cands), null);
  assert.equal(fuzzyPackMatch("Bio Gurke", cands), null);
});

test("einzelnes Wort ist zu unscharf", () => {
  const cands = [C("E Regio Apfel", 1, "kg", 4)];
  assert.equal(fuzzyPackMatch("G&G Apfel", cands), null);
  assert.equal(fuzzyPackMatch("Apfel", cands), null);
});

test("widersprüchliche Packungen ergeben keinen Vorschlag", () => {
  const cands = [C("Oatly Hafer Baris", 1, "l"), C("Oatly Hafer Barista", 0.5, "l")];
  assert.equal(fuzzyPackMatch("Oatly Hafer Baris.", cands), null);
});

test("gleiche Packung bei mehreren Schreibweisen reicht", () => {
  const cands = [C("Oatly Hafer Baris", 1, "l", 5), C("Oatly Barista Haferdrink", 1, "l", 2)];
  assert.equal(fuzzyPackMatch("OATLY HAFERD BARISTA", cands).qty, 1);
});
