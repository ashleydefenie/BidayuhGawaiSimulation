import test from "node:test";
import assert from "node:assert/strict";
import { FOODS, GALLERY_NOTES, QUESTIONS, SERIAN_SAJEN, SERIAN_GLOSSARY, validateHousehold } from "./serian-rules.js";

test("the eleven recorded Sajen retain their names and units, with three gallery notes", () => {
  assert.deepEqual(SERIAN_SAJEN.map((item) => [item.name, item.quantity, item.unit]), [
    ["Telur Ayam Masak", 1, "biji"], ["Dahang", 2, "ketul"], ["Kuih Sekepeng", 5, "keping kecil"],
    ["Tembakau", 1, "gulung"], ["Rokok dan Apung", 1, "gulung"], ["Pangkang", 1, "kerat"],
    ["Tuak", 1, "cawan"], ["Sagon", 1, "sudu kecil"], ["Beras", 1, "mangkuk"],
    ["Sungkoi Tungkus", 1, "bungkus"], ["Asaam", 1, "bungkus"]
  ]);
  assert.equal(FOODS.length, 8);
  assert.deepEqual(GALLERY_NOTES.map((item) => item.id), ["tembakau", "rokok-dan-apung", "tuak"]);
  assert.equal(new Set(SERIAN_SAJEN.map((item) => item.id)).size, 11);
});

test("a household needs a representative, either tray with seeds, and completed cultural learning", () => {
  const ready = {
    representative: true, vessel: "julang", seeds: true, placed: true, notesRead: true,
    foods: FOODS.map((item) => item.id), answers: QUESTIONS.map((item) => item.id)
  };
  assert.equal(validateHousehold(ready).valid, true);
  assert.equal(validateHousehold({ ...ready, vessel: "tampi" }).valid, true);
  for (const patch of [{ representative: false }, { vessel: "plate" }, { seeds: false }, { placed: false },
    { notesRead: false }, { foods: ready.foods.slice(1) }, { answers: ready.answers.slice(1) }]) {
    assert.equal(validateHousehold({ ...ready, ...patch }).valid, false);
  }
});

test("glossary includes both trays, seeds, ceremony and procession terms", () => {
  const terms = SERIAN_GLOSSARY.map(({ term }) => term);
  for (const term of ["Mparing Sawa", "Julang", "Tampi", "Biji Padi", "Beras", "Sajen", "Tua Gawai",
    "Sanggar", "Tanju Gawai", "Sebbang", "Birehe", "Tabur", "Mipis Ratus", "Mipis Ihang Padi"]) assert.ok(terms.includes(term));
});
