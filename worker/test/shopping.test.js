import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLine, tokens, buildCatalog, matchLine } from "../src/shopping.js";

const catalog = buildCatalog(
  [
    { id: 1, name: "Quark", members: [10, 11] },
    { id: 2, name: "Milch (Weide-/Vollmilch)", members: [20] },
    { id: 3, name: "Äpfel (süß, knackig)", members: [30] },
    { id: 4, name: "Möhren", members: [40] },
    { id: 5, name: "Haferdrink", members: [50, 51] },
    { id: 6, name: "Butter", members: [60, 61] },
    { id: 7, name: "Paprika rot", members: [70] },
  ],
  [
    { id: 10, name: "Exquisa Quark Genuss", weight: 9, groupIds: [1] },
    { id: 11, name: "jeden Tag Quarkiger Genuss", weight: 3, groupIds: [1] },
    { id: 50, name: "Oatly Hafer Barista", weight: 8, groupIds: [5] },
    { id: 51, name: "Oatly Barista Edition Hafer", weight: 2, groupIds: [5] },
    { id: 60, name: "Kerrygold Butter XXL", weight: 5, groupIds: [6] },
    { id: 99, name: "Fol Epi Classic", weight: 1, groupIds: [] },
  ]
);

test("Mengen und Bio-Wunsch aus der Zeile", () => {
  assert.deepEqual(parseLine("2x Milch"), { text: "Milch", qty: 2, bio: false });
  assert.deepEqual(parseLine("- Bio Möhren"), { text: "Bio Möhren", qty: 1, bio: true });
  assert.equal(parseLine("3 Joghurt").qty, 3);
  assert.equal(parseLine("Butter 2x").qty, 2);
  assert.equal(parseLine("Butter 2x").text, "Butter");
  assert.equal(parseLine("Äpfel").qty, 1);
});

test("Mehrzahl und Umlaute", () => {
  assert.deepEqual(tokens("Äpfel"), tokens("Apfel"));
  assert.deepEqual(tokens("Möhren"), tokens("Möhre"));
});

test("allgemeine Angabe -> Gruppe", () => {
  assert.equal(matchLine("Quark", catalog).type, "group");
  assert.equal(matchLine("Quark", catalog).id, 1);
  assert.equal(matchLine("Milch", catalog).id, 2);
  assert.equal(matchLine("Äpfel", catalog).id, 3);
  assert.equal(matchLine("Bio Möhren", catalog).id, 4);
  assert.equal(matchLine("Paprika", catalog).id, 7);
});

test("konkretes Produkt -> Produkt mit Gruppe", () => {
  const m = matchLine("Exquisa Quark Genuss", catalog);
  assert.equal(m.type, "product");
  assert.equal(m.id, 10);
  assert.deepEqual(m.groupIds, [1]);
  assert.equal(matchLine("Oatly Barista", catalog).id, 50); // häufiger gekauftes, kürzestes
  assert.equal(matchLine("Kerrygold Butter", catalog).id, 60);
  assert.equal(matchLine("Fol Epi", catalog).type, "product");
});

test("teilweise Übereinstimmung und nicht erkannt", () => {
  assert.equal(matchLine("Haferdrink ohne Zucker", catalog).id, 5);
  assert.equal(matchLine("Raumspray", catalog).type, "none");
  assert.equal(matchLine("", catalog).type, "none");
});
