import test from "node:test";
import assert from "node:assert/strict";
import {
  checkCulturalConstraint,
  getDetailsById,
  validateOfferingSet,
  REQUIRED_GAME_ITEMS
} from "./oran-rules.js";

test("the collection quest requires all six supplied ritual items", () => {
  assert.deepEqual(REQUIRED_GAME_ITEMS, ["cooked-rice", "purut", "pogang", "sukoi", "live-chicken", "boar"]);
  assert.equal(validateOfferingSet(REQUIRED_GAME_ITEMS).valid, true);
  const missing = validateOfferingSet(REQUIRED_GAME_ITEMS.slice(1));
  assert.equal(missing.valid, false);
  assert.equal(missing.code, "missing-items");
  assert.deepEqual(missing.missingItems, ["cooked-rice"]);
});

test("collection validation detects unknown and unrelated objects", () => {
  assert.equal(validateOfferingSet([...REQUIRED_GAME_ITEMS, "not-in-model"]).code, "unknown-items");
  assert.equal(validateOfferingSet([...REQUIRED_GAME_ITEMS, "sanggar"]).code, "incorrect-items");
});

test("all collection items have readable cultural descriptions", () => {
  for (const id of REQUIRED_GAME_ITEMS) {
    const item = getDetailsById(id);
    assert.ok(item.name);
    assert.ok(item.description.length > 25);
  }
  assert.match(getDetailsById("cooked-rice").description, /Buan or Manah leaves/i);
  assert.match(getDetailsById("live-chicken").description, /One or more live chickens/);
  assert.match(getDetailsById("boar").description, /one boar for the morning ceremony/);
});

test("the sacrificial offering cannot enable graphic animation", () => {
  const result = checkCulturalConstraint("SACRIFICIAL_OFFERING", "graphic-animation");
  assert.equal(result.allowed, false);
  assert.equal(result.code, "non-graphic-event");
});

test("the dance cannot finish before four complete rounds", () => {
  assert.equal(checkCulturalConstraint("RITUAL_DANCE", "finish-dance").allowed, false);
  assert.equal(checkCulturalConstraint("RITUAL_DANCE", "finish-dance", ["four-rounds"]).allowed, true);
});

test("Poris prevents leaving the Kupuo for four days", () => {
  const result = checkCulturalConstraint("PORIS_DECLARATION", "leave-kupuo");
  assert.equal(result.allowed, false);
  assert.equal(result.durationDays, 4);
  assert.match(result.message, /no one is allowed to leave the Kupuo/);
});

test("unknown cultural actions fail closed", () => {
  assert.equal(checkCulturalConstraint("NGAWAH", "invented-action").allowed, false);
});
