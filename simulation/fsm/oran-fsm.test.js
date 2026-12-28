import test from "node:test";
import assert from "node:assert/strict";
import { createRitualState, eventReady, getStageProgress, isValidSavedState, restoreRitualState, transitionRitual,
  STAGES, STAGE_LIST, STAGE_DETAILS } from "./oran-fsm.js";
import { FOOD_PREPARATIONS, REQUIRED_GAME_ITEMS, RITUAL_KNOWLEDGE } from "../rules/oran-rules.js";
import { evaluateOran, evaluateOranRules } from "../evaluation/oran-scenarios.js";

test("all twenty required FSM states occur in the supplied order", () => {
  assert.deepEqual(STAGE_LIST.map((stage) => stage.id), [
    "START", "INTRODUCTION", "NGAWAH", "BORI_ORAN_EXPLORATION", "FOOD_PREPARATION",
    "ITEM_COLLECTION", "ELDER_ARRIVAL", "STRUCTURE_CONSTRUCTION", "SACRIFICIAL_OFFERING",
    "SADIS_PREPARATION", "PAAD_SADIS", "NGOPAK_BAWAR", "GONDANG_OGUONG", "RITUAL_DANCE",
    "FINAL_OFFERING", "FEASTING", "AJANG_EXCHANGE", "CLEARING_BORI_ORAN",
    "PORIS_DECLARATION", "COMPLETED"
  ]);
  assert.equal(new Set(STAGE_LIST.map((stage) => stage.scene)).size, 16, "scenes 0 through 15 are represented");
  assert.equal(Math.max(...STAGE_LIST.map((stage) => stage.scene)), 15);
});

test("all 62 validation scenarios and all three Ngawah routes reach the expected result", () => {
  assert.equal(evaluateOranRules(), 62);
});

test("each sign is reported before a fresh educational reassessment", () => {
  for (const sign of ["snake", "griak"]) {
    const { state } = evaluateOran(sign);
    assert.deepEqual(state.reassessments, [sign]);
    assert.equal(state.scenario, "clear");
    assert.equal(state.danceRounds, 4);
    assert.equal(state.porisDays, 4);
    assert.equal(state.stage, STAGES.COMPLETED);
  }
});

test("invalid actions, missing observations and malformed inventories cannot skip preparation", () => {
  const state = { ...createRitualState(), stage: STAGES.NGAWAH };
  assert.equal(transitionRitual(state, { type: "SKIP_RITUAL" }).changed, false);
  assert.equal(transitionRitual(state, { type: "INSPECT", id: "bawar" }).changed, false);
  assert.equal(getStageProgress(state).complete, false);
  const inventory = [...REQUIRED_GAME_ITEMS, "unrelated-item"];
  assert.equal(transitionRitual({ ...state, stage: STAGES.ITEM_COLLECTION, inventory }, { type: "ADVANCE" }).changed, false);
  assert.equal(isValidSavedState({ ...createRitualState(), inventory }), false);
});

test("the introduction places Saya and the agricultural blessing in a major year-end Gawia year", () => {
  assert.match(STAGE_DETAILS.INTRODUCTION.narrative, /major Gawia at the end of the farming season/i);
  assert.match(RITUAL_KNOWLEDGE.questions[1].answer, /Saya revealed Gawia Poris Oran/);
  assert.match(RITUAL_KNOWLEDGE.questions[2].answer, /abundant harvest/);
});

test("food choices match the instructions and extra steps cannot be counted", () => {
  assert.deepEqual(FOOD_PREPARATIONS.map(food => food.steps.length), [1, 3, 4, 8]);
  for (const food of FOOD_PREPARATIONS) {
    assert.equal(food.steps.length, food.answers.length);
    assert.equal(food.steps.length, food.choices.length);
    food.answers.forEach((answers, i) => {
      assert.ok(answers.length && answers.every(value => food.choices[i].includes(value)));
    });
    const state = { ...createRitualState(), stage: STAGES.FOOD_PREPARATION, foodSteps: { [food.id]: food.steps.length } };
    assert.equal(transitionRitual(state, { type: "FOOD", id: food.id, step: food.steps.length }).changed, false);
  }
});

test("save validation rejects incomplete journeys and incorrect timing", () => {
  const { state } = evaluateOran();
  assert.equal(isValidSavedState(state), true);
  for (const patch of [{ completedStages: [] }, { interactions: {} }, { quantities: {} }, { danceRounds: 3 },
    { porisDays: 3 }, { porisDays: 5 }, { eventCompleted: {} }, { foodSteps: {} }, { call: false }]) {
    assert.equal(isValidSavedState({ ...state, ...patch }), false, JSON.stringify(patch));
  }
});

test("Bawar and Sanggar identify one site and count once during construction", () => {
  const { state } = evaluateOran();
  const sites = state.interactions.BORI_ORAN_EXPLORATION;
  assert.equal(sites.length, 5);
  assert.deepEqual(state.interactions.STRUCTURE_CONSTRUCTION, ["bawar", "tajur"]);
  const legacy = structuredClone(state);
  legacy.interactions.BORI_ORAN_EXPLORATION.push("sanggar-site");
  legacy.interactions.STRUCTURE_CONSTRUCTION.push("sanggar");
  assert.deepEqual(restoreRitualState(legacy), state);
  legacy.interactions.STRUCTURE_CONSTRUCTION = ["sanggar", "tajur"];
  assert.deepEqual(restoreRitualState(legacy), state);
  legacy.interactions.STRUCTURE_CONSTRUCTION = ["bawar", "sanggar"];
  assert.equal(restoreRitualState(legacy), null);
});

test("both names work for Paad Sadis and the final offering", () => {
  for (const value of ["bawar", "sanggar"]) {
    const paad = { ...createRitualState(), stage: STAGES.PAAD_SADIS };
    assert.ok(transitionRitual(paad, { type: "PLATFORM", value }).state.platform);
    const final = { ...createRitualState(), stage: STAGES.FINAL_OFFERING, call: true, danceRounds: 4 };
    assert.ok(transitionRitual(final, { type: "EVENT", id: final.stage, value }).changed);
  }
});

test("the four dance rounds run without quizzes, including from an old mid-dance save", () => {
  const stage = STAGES.RITUAL_DANCE;
  let { state } = evaluateOran();
  state.stage = stage;
  state.danceRounds = 0;
  state.completedStages = state.completedStages.slice(0, state.completedStages.indexOf(stage));
  for (const id of Object.keys(state.eventCompleted)) {
    if (!state.completedStages.includes(id)) delete state.eventCompleted[id];
  }
  const circuit = { type: "EVENT", id: stage, fraction: 1 };
  for (let i = 0; i < 4; i++) {
    if (i === 2) {
      state = restoreRitualState({ ...state, answers: 1 });
      assert.equal(state.danceRounds, 2);
      assert.ok(!("answers" in state));
    }
    assert.equal(eventReady(state), true);
    assert.equal(transitionRitual(state, { type: "ADVANCE" }).changed, false);
    state = transitionRitual(state, circuit).state;
    assert.equal(state.danceRounds, i + 1);
    assert.equal(transitionRitual(state, { type: "ANSWER", value: "Pinyigar" }).changed, false);
  }
  assert.equal(eventReady(state), false);
  assert.equal(transitionRitual(state, circuit).changed, false);
  assert.equal(transitionRitual(state, { type: "ADVANCE" }).state.stage, STAGES.FINAL_OFFERING);
});

test("completion is terminal", () => {
  const state = { ...createRitualState(), stage: STAGES.COMPLETED };
  const result = transitionRitual(state, { type: "ADVANCE" });
  assert.equal(result.changed, false);
  assert.equal(result.state.stage, STAGES.COMPLETED);
});
