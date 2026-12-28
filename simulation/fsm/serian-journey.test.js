import test from "node:test";
import assert from "node:assert/strict";
import { FOODS, MIPIS, QUESTIONS } from "../rules/serian-rules.js";
import {
  SERIAN_STAGES, STAGE, createSerianJourney, isValidSerianSave,
  parseSerianSave, transitionSerianJourney
} from "./serian-journey.js";

const actions = [
  ["START"], ["SPEAK_TO_ELDER"], ...QUESTIONS.map(({ id }) => ["ASK", id]), ["ACCEPT_ROLE"],
  ["FIND_MAT"], ["SELECT_VESSEL", "julang"], ["COLLECT_SEEDS", "padi"], ["PLACE_SEEDS"],
  ...FOODS.map(({ id }) => ["IDENTIFY", id]), ["READ_NOTES"], ["FINISH_GALLERY"], ["REVIEW"],
  ["INSPECT_SANGGAR"], ["GUESTS_ARRIVED"], ["WELCOME_CALL"], ["PROCESSION_COMPLETE"],
  ["SACRIFICE_OBSERVED"], ["TABUR_OBSERVED"], ["INSPECT_BIREHE"], ["PRESENT_BIREHE"],
  ["ANSWER_BIREHE", "unseen"], ["JOIN_CIRCLE"], ...MIPIS.map((name) => ["WITNESS_MIPIS", name]),
  ["DANCE_COMPLETE"], ["FINISH_REFLECTION"]
];

function act(state, type, id) {
  const result = transitionSerianJourney(state, { type, id });
  assert.equal(result.changed, true, type + " · " + result.message);
  return result.state;
}

function before(action) {
  const index = actions.findIndex(([type]) => type === action);
  assert.ok(index >= 0);
  return actions.slice(0, index).reduce((state, args) => act(state, ...args), createSerianJourney());
}

function reject(state, type, id) {
  const result = transitionSerianJourney(state, { type, id });
  assert.equal(result.changed, false, type);
  assert.equal(result.state, state);
  assert.ok(result.message);
  return result.message;
}

test("all sixteen scenes follow the three phases, with both Mipis activities inside the dance", () => {
  assert.deepEqual(Object.keys(STAGE), [
    "START", "INTRODUCTION", "HOUSEHOLD_REPRESENTATIVE", "LONGHOUSE_EXPLORATION", "PADDY_PREPARATION",
    "SAJEN_EXPLORATION", "HOUSEHOLD_VALIDATION", "SANGGAR_DISCOVERY", "BAMBOO_WELCOME",
    "TRADITIONAL_PROCESSION", "CEREMONIAL_SACRIFICE", "TABUR_CEREMONY", "BIREHE_CEREMONY",
    "CIRCLE_FORMATION", "COMMUNITY_DANCE", "CLOSING_REFLECTION", "COMPLETED"
  ]);
  assert.deepEqual(SERIAN_STAGES.flatMap((stage) => stage.scenes), Array.from({ length: 16 }, (_, i) => i + 1));
  assert.deepEqual(SERIAN_STAGES[STAGE.COMMUNITY_DANCE - 1].scenes, [14, 15]);
  assert.deepEqual([...new Set(SERIAN_STAGES.map((stage) => stage.phase))], ["Preparation", "Offering", "Execution"]);
});

for (const vessel of ["julang", "tampi"]) {
  test("the complete " + vessel + " journey resumes at every checkpoint and can be replayed", () => {
    let state = createSerianJourney();
    const stages = new Set([state.stage]);
    for (const [type, id] of actions) {
      reject(state, "ADVANCE");
      state = act(state, type, type === "SELECT_VESSEL" ? vessel : id);
      stages.add(state.stage);
      if (state.stage !== STAGE.COMPLETED) assert.deepEqual(parseSerianSave(JSON.stringify(state)), state, type);
    }
    assert.deepEqual([...stages], SERIAN_STAGES.map((stage) => stage.id));
    assert.deepEqual(state.completedStages, [...stages]);
    assert.equal(state.outcome, "complete");
    assert.equal(state.vessel, vessel);
    assert.equal(isValidSerianSave(state), false);
    assert.deepEqual(act(state, "RESTART"), createSerianJourney());
  });
}

test("the representative must hear all three answers and accept the role", () => {
  let state = before("ASK");
  reject(state, "FIND_MAT");
  state = act(state, "ASK", QUESTIONS[0].id);
  reject(state, "ASK", QUESTIONS[0].id);
  reject(state, "ASK", "unknown");
  reject(state, "ACCEPT_ROLE");
  reject(before("ACCEPT_ROLE"), "FIND_MAT");
});

test("an ordinary plate, Beras, an empty vessel and unplaced seeds cannot pass preparation", () => {
  const initial = before("SELECT_VESSEL");
  assert.match(reject(initial, "SELECT_VESSEL", "plate"), /Julang or Tampi/);
  reject(initial, "COLLECT_SEEDS", "padi");
  const tray = before("COLLECT_SEEDS");
  assert.match(reject(tray, "COLLECT_SEEDS", "beras"), /Biji Padi/);
  reject(tray, "PLACE_SEEDS");
  reject(before("PLACE_SEEDS"), "FINISH_GALLERY");
});

test("food identification and the information-only entries are both needed before the review", () => {
  const state = before("IDENTIFY");
  reject(state, "IDENTIFY", "unknown");
  reject(state, "IDENTIFY", "tembakau");
  reject(act(state, "READ_NOTES"), "FINISH_GALLERY");
  const foods = before("READ_NOTES");
  reject(foods, "IDENTIFY", foods.foods[0]);
  reject(foods, "FINISH_GALLERY");
  reject(before("REVIEW"), "INSPECT_SANGGAR");
  reject({ ...before("REVIEW"), placed: false }, "REVIEW");
});

test("Sanggar, the welcome and the procession cannot be skipped", () => {
  reject(before("INSPECT_SANGGAR"), "GUESTS_ARRIVED");
  reject(before("GUESTS_ARRIVED"), "WELCOME_CALL");
  reject(before("WELCOME_CALL"), "PROCESSION_COMPLETE");
  reject(before("PROCESSION_COMPLETE"), "SACRIFICE_OBSERVED");
  reject(before("SACRIFICE_OBSERVED"), "TABUR_OBSERVED");
});

test("Tabur precedes the presentation, and a wrong Birehe answer can be retried", () => {
  assert.match(reject(before("TABUR_OBSERVED"), "PRESENT_BIREHE"), /Tabur/);
  reject(before("INSPECT_BIREHE"), "PRESENT_BIREHE");
  reject(before("PRESENT_BIREHE"), "ANSWER_BIREHE", "unseen");
  const quiz = before("ANSWER_BIREHE");
  for (const id of ["musicians", "families", "performers"]) assert.match(reject(quiz, "ANSWER_BIREHE", id), /Tabur/);
  assert.equal(act(quiz, "ANSWER_BIREHE", "unseen").stage, STAGE.CIRCLE_FORMATION);
});

test("leaving the circle pauses both Mipis observations and blocks the reflection", () => {
  reject(before("JOIN_CIRCLE"), "WITNESS_MIPIS", MIPIS[0]);
  const one = act(before("WITNESS_MIPIS"), "WITNESS_MIPIS", MIPIS[0]);
  reject(one, "DANCE_COMPLETE");
  reject(one, "WITNESS_MIPIS", MIPIS[0]);
  const outside = transitionSerianJourney(one, { type: "FORMATION", inside: false }).state;
  assert.equal(isValidSerianSave(outside), true);
  reject(outside, "WITNESS_MIPIS", MIPIS[1]);
  reject(outside, "DANCE_COMPLETE");
  const back = transitionSerianJourney(outside, { type: "FORMATION", inside: true }).state;
  const both = act(back, "WITNESS_MIPIS", MIPIS[1]);
  assert.equal(act(both, "DANCE_COMPLETE").stage, STAGE.CLOSING_REFLECTION);
});

test("incompatible or inconsistent saves cannot skip learning or ceremony checks", () => {
  const ready = before("FINISH_REFLECTION");
  for (const patch of [
    { version: 1 }, { completedStages: [] }, { stage: 99 }, { foods: [] }, { answers: null }, { answers: ["bad"] },
    { seeds: false }, { placed: false }, { representative: false }, { reviewed: false }, { vessel: "plate" },
    { notesRead: false }, { called: false }, { sanggarInspected: false }, { invited: false }, { presented: false },
    { inCircle: false }, { witnessed: [MIPIS[0]] }, { danced: false }
  ]) assert.equal(isValidSerianSave({ ...ready, ...patch }), false, JSON.stringify(patch));
  assert.equal(isValidSerianSave({ ...before("ASK"), vessel: "julang" }), false);
  assert.equal(parseSerianSave("bad JSON"), null);
  assert.equal(parseSerianSave(null), null);
});
