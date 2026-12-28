import test from "node:test";
import assert from "node:assert/strict";
import Ajv2020 from "ajv/dist/2020.js";
import model from "./gawai-panggah.json" with { type: "json" };
import schema from "./gawai-panggah.schema.json" with { type: "json" };
import { PADAWAN_STAGE, PADAWAN_STAGES } from "../fsm/padawan-journey.js";

test("Padawan knowledge model validates against its JSON Schema", () => {
  const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
  assert.equal(validate(model), true, JSON.stringify(validate.errors));
});

test("stage chain, stage targets, knowledge IDs and FSM stages are consistent", () => {
  const stageIds = model.stages.map((stage) => stage.id);
  const targetIds = new Set([
    ...model.materials.map((material) => material.id),
    ...model.interactables.map((interactable) => interactable.id)
  ]);
  const byId = new Map(model.stages.map((stage) => [stage.id, stage]));
  const chain = [];
  let stage = model.stages[0];
  while (stage) {
    chain.push(stage.id);
    stage = stage.next ? byId.get(stage.next) : null;
  }
  assert.equal(new Set(stageIds).size, stageIds.length);
  assert.deepEqual(chain, stageIds);
  assert.deepEqual(PADAWAN_STAGES.map(({ id }) => id), stageIds);
  assert.deepEqual(Object.values(PADAWAN_STAGE), stageIds);
  for (const current of model.stages) {
    for (const target of current.requiredTargets) assert.ok(targetIds.has(target), `${current.id}: ${target}`);
    if (current.next) assert.ok(byId.has(current.next), `${current.id}: ${current.next}`);
  }
});

test("model separates the twelve preparation materials from the two music cues", () => {
  const materialIds = model.materials.map(({ id }) => id);
  const musicIds = model.musicCues.map(({ id }) => id);
  assert.equal(materialIds.length, 12);
  assert.equal(new Set(materialIds).size, 12);
  assert.deepEqual(musicIds, ["sebbang-sarang", "sebbang-berkit"]);
  assert.ok(musicIds.every((id) => !materialIds.includes(id)));
  assert.ok(model.materials.every((item) => !/quantity|amount|count/i.test(JSON.stringify(item))));
  assert.ok(model.musicCues.every(({ supplied }) => supplied === false));
});

test("model preserves supplied terms and cultural boundaries", () => {
  const text = JSON.stringify(model);
  for (const term of ["Guna", "Panggah", "Kemang", "Geyu", "Sebbang Sarang", "Duang", "Perih", "Began Sandek", "Biya", "Pak Biya", "Sebbang Berkit", "Nyaruok", "Tra Tra Tra"]) {
    assert.ok(text.includes(term), `missing supplied term: ${term}`);
  }
  assert.match(model.sacredExpressions[0].restriction, /must not be spoken casually/i);
  assert.match(model.sacredExpressions[0].simulationUse, /never a player command/i);
  const perih = model.stages.find(({ id }) => id === "began-sandek");
  assert.deepEqual(model.stages.filter(stage => stage.scene).map(stage => stage.scene), Array.from({ length: 19 }, (_, i) => i + 1));
  assert.equal(model.stages.filter(stage => stage.phase === "Offering").length, 3);
  assert.equal(JSON.stringify(model.stages).includes(model.sacredExpressions[0].term), false);
  assert.match(perih.narrative, /viewpoint on the hill/i);
  assert.match(perih.narrative, /villager remains at home/i);
  assert.equal(model.visualConstraints.find(({ id }) => id === "guna-appearance").allowed, false);
  assert.equal(model.visualConstraints.find(({ id }) => id === "spirits").allowed, false);
  assert.equal(model.visualConstraints.find(({ id }) => id === "nyaruok-destination").allowed, false);
});
