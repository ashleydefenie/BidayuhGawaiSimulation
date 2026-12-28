import test from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import Ajv2020 from "ajv/dist/2020.js";
import model from "../knowledge/gawai-oran.json" with { type: "json" };
import schema from "../knowledge/gawai-oran.schema.json" with { type: "json" };
import papauModel from "../knowledge/gawai-papau.json" with { type: "json" };
import papauSchema from "../knowledge/gawai-papau.schema.json" with { type: "json" };
import serianModel from "../knowledge/gawai-mparing-sawa.json" with { type: "json" };
import serianSchema from "../knowledge/gawai-mparing-sawa.schema.json" with { type: "json" };
import { createRitualState, isValidSavedState, transitionRitual } from "../fsm/oran-fsm.js";
import { checkCulturalConstraint, validateOfferingSet } from "../rules/oran-rules.js";

test("the rebuilt knowledge model conforms to its JSON Schema", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);
  assert.equal(validate(model), true, ajv.errorsText(validate.errors));
});

test("Papau and Mparing Sawa knowledge records conform to strict JSON Schemas", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validatePapau = ajv.compile(papauSchema);
  const validateSerian = ajv.compile(serianSchema);
  assert.equal(validatePapau(papauModel), true, ajv.errorsText(validatePapau.errors));
  assert.equal(validateSerian(serianModel), true, ajv.errorsText(validateSerian.errors));
});

test("every required item, food station, target and next-stage reference is valid", () => {
  const itemIds = new Set(model.items.map((item) => item.id));
  const foodIds = new Set(model.foodPreparations.map((food) => food.id));
  const interactableIds = new Set(model.interactables.map((item) => item.id));
  const targetIds = new Set([...itemIds, ...foodIds, ...interactableIds]);
  const stageIds = new Set(model.stages.map((stage) => stage.id));
  assert.equal(itemIds.size, model.items.length);
  assert.equal(stageIds.size, model.stages.length);
  for (const id of model.requiredItemIds) {
    assert.ok(itemIds.has(id));
    assert.equal(model.items.find((item) => item.id === id).collectible, true);
  }
  for (const stage of model.stages) {
    assert.equal(stage.id, stage.key);
    for (const target of stage.requiredTargets) assert.ok(targetIds.has(target), `${stage.id}: ${target}`);
    if (stage.next) assert.ok(stageIds.has(stage.next), `${stage.id}: ${stage.next}`);
  }
});

test("the FSM chain includes all states and all fifteen storyboard scenes", () => {
  assert.equal(model.stages.length, 20);
  const byId = new Map(model.stages.map((stage) => [stage.id, stage]));
  const visited = [];
  let current = model.stages[0];
  while (current) {
    visited.push(current.id);
    current = current.next ? byId.get(current.next) : null;
  }
  assert.deepEqual(visited, model.stages.map((stage) => stage.id));
  for (let scene = 1; scene <= 15; scene += 1) {
    assert.ok(model.stages.some((stage) => stage.scene === scene), `missing scene ${scene}`);
  }
  assert.equal(model.stages.at(-1).id, "COMPLETED");
});

test("the model preserves required cultural terms and final four-day Poris information", () => {
  const text = JSON.stringify(model);
  for (const term of [
    "Gawia Poris Oran", "Ngawah", "Bori Oran", "Sanggar", "Bawar", "Depan Bori Oran",
    "Purut", "Pogang", "Sukoi", "Skuud", "Pinyigar", "Pinotog", "Nyoma Tukang Nai Sirangan",
    "Sadis", "Dayung Boris", "Juah", "Paad Sadis", "Ngopak Bawar", "Taya", "Ngoma", "Gonuot",
    "Gondang Oguong", "Pinyimong", "Sanang gong", "Birarang", "Nyigar", "Ngirindang", "Ajang",
    "Pakuob", "Poris", "Ieng Sumuk Ieng Babai", "Saya", "podi", "Kupuo", "Griak"
  ]) assert.ok(text.includes(term), `missing cultural term: ${term}`);
  const poris = model.stages.find((stage) => stage.id === "PORIS_DECLARATION");
  assert.match(poris.narrative, /four days counting from the Gawia day/);
  assert.match(poris.narrative, /no one is allowed to leave the Kupuo/);
  assert.doesNotMatch(text, /two-day|two days|Bikarom|Pakuop|Dayung Borih|Kitua Gawai/i);
});

test("the supplied sacrificial sequence remains complete and explicitly non-graphic", () => {
  const stage = model.stages.find((entry) => entry.id === "SACRIFICIAL_OFFERING");
  assert.match(stage.narrative, /Sina Atuk/);
  assert.match(stage.narrative, /long steel knife/);
  assert.match(stage.narrative, /off screen/);
  assert.match(stage.narrative, /wood fire/);
  assert.match(model.offeringNote, /partially cooked/);
  assert.match(model.offeringNote, /distributed to participating families/);
  assert.match(model.offeringNote, /good paddy harvest/);
  assert.match(model.offeringNote, /four days after Gawia Poris Oran ends/);
  assert.match(model.offeringNote, /awaits confirmation/);
  assert.match(stage.kicker, /non-graphic/i);
  assert.equal(checkCulturalConstraint(stage.id, "graphic-animation").allowed, false);
});

test("save validation accepts current progress and rejects incompatible or malformed saves", () => {
  assert.equal(isValidSavedState(createRitualState()), true);
  assert.equal(isValidSavedState(null), false);
  assert.equal(isValidSavedState({ ...createRitualState(), version: 1 }), false);
  assert.equal(isValidSavedState({ ...createRitualState(), stage: "PROLOGUE" }), false);
  assert.equal(isValidSavedState({ ...createRitualState(), danceRounds: 5 }), false);
  const started = transitionRitual(createRitualState(), { type: "START" });
  assert.equal(started.state.stage, "INTRODUCTION");
});

test("collection validation responds within the lightweight rules budget", () => {
  const iterations = 1000;
  const start = performance.now();
  for (let iteration = 0; iteration < iterations; iteration += 1) validateOfferingSet(model.requiredItemIds);
  const average = (performance.now() - start) / iterations;
  assert.ok(average < 5, `average response was ${average.toFixed(3)} ms`);
});
