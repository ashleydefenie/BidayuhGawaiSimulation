import test from "node:test";
import assert from "node:assert/strict";
import {
  createRitualState,
  getStageProgress,
  recordInteraction,
  advanceFoodPreparation,
  advancePaadSadis,
  markEventComplete,
  setDanceProgress,
  transitionRitual,
  STAGES,
  STAGE_LIST,
  STAGE_DETAILS
} from "./oran-fsm.js";
import { FOOD_PREPARATIONS, REQUIRED_GAME_ITEMS } from "../rules/oran-rules.js";

function completeCurrentStage(state) {
  const stage = STAGE_DETAILS[state.stage];
  if (state.stage === STAGES.INTRODUCTION || state.stage === STAGES.PORIS_DECLARATION) return state;
  if (state.stage === STAGES.FOOD_PREPARATION) {
    let next = state;
    for (const food of FOOD_PREPARATIONS) {
      for (let step = 0; step < food.steps.length; step += 1) next = advanceFoodPreparation(next, food.id);
    }
    return next;
  }
  if (state.stage === STAGES.ITEM_COLLECTION) {
    return REQUIRED_GAME_ITEMS.reduce((next, id) => recordInteraction(next, id), state);
  }
  if (state.stage === STAGES.PAAD_SADIS) {
    let next = state;
    for (let step = 0; step < stage.steps.length; step += 1) next = advancePaadSadis(next);
    return next;
  }
  if (state.stage === STAGES.RITUAL_DANCE) return setDanceProgress(state, 4);
  if (state.stage === STAGES.AJANG_EXCHANGE) {
    return stage.requiredTargets.reduce((next, id) => recordInteraction(next, id), state);
  }
  if (stage.event) return markEventComplete(state);
  return stage.requiredTargets.reduce((next, id) => recordInteraction(next, id), state);
}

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

test("the complete playable journey reaches COMPLETED without skipping a stage", () => {
  let state = transitionRitual(createRitualState(), { type: "START" }).state;
  assert.equal(state.stage, STAGES.INTRODUCTION);
  const visited = [state.stage];
  while (state.stage !== STAGES.COMPLETED) {
    state = completeCurrentStage(state);
    assert.equal(getStageProgress(state).complete, true, state.stage);
    const result = transitionRitual(state, { type: "ADVANCE" });
    assert.equal(result.changed, true, `advance from ${state.stage}`);
    state = result.state;
    visited.push(state.stage);
  }
  assert.equal(visited.length, 19);
  assert.deepEqual(visited, STAGE_LIST.slice(1).map((stage) => stage.id));
  assert.equal(state.completedStages.length, 18);
});

test("an incomplete stage rejects ADVANCE and an unknown action cannot move the story", () => {
  const initial = createRitualState();
  assert.equal(transitionRitual(initial, { type: "ADVANCE" }).changed, false);
  const begun = transitionRitual(initial, { type: "START" }).state;
  const ngawah = transitionRitual(begun, { type: "ADVANCE" }).state;
  const skipped = transitionRitual(ngawah, { type: "ADVANCE" });
  assert.equal(skipped.changed, false);
  assert.equal(skipped.state.stage, STAGES.NGAWAH);
  assert.equal(transitionRitual(ngawah, { type: "SKIP_RITUAL" }).state.stage, STAGES.NGAWAH);
});

test("Ngawah and Bori Oran require every inspection target", () => {
  let state = { ...createRitualState(), stage: STAGES.NGAWAH };
  state = recordInteraction(state, "dead-snake");
  assert.equal(getStageProgress(state).complete, false);
  state = recordInteraction(state, "griak-bird");
  state = recordInteraction(state, "land-observation");
  assert.equal(getStageProgress(state).complete, true);

  state = { ...createRitualState(), stage: STAGES.BORI_ORAN_EXPLORATION };
  for (const id of ["bori-oran", "sanggar", "bawar"]) state = recordInteraction(state, id);
  assert.equal(getStageProgress(state).complete, false);
  state = recordInteraction(state, "depan-bori-oran");
  assert.equal(getStageProgress(state).complete, true);
});

test("food preparation performs every supplied step and never exceeds its step count", () => {
  let state = { ...createRitualState(), stage: STAGES.FOOD_PREPARATION };
  const food = FOOD_PREPARATIONS[0];
  for (let step = 0; step < food.steps.length + 3; step += 1) state = advanceFoodPreparation(state, food.id);
  assert.equal(state.foodSteps[food.id], food.steps.length);
  assert.equal(getStageProgress(state).complete, false);
});

test("Paad Sadis, Ajang exchanges and dance rounds are sequential and bounded", () => {
  let paad = { ...createRitualState(), stage: STAGES.PAAD_SADIS };
  for (let step = 0; step < 7; step += 1) paad = advancePaadSadis(paad);
  assert.equal(paad.paadSadisStep, 4);
  assert.equal(getStageProgress(paad).complete, true);

  let dance = { ...createRitualState(), stage: STAGES.RITUAL_DANCE };
  dance = setDanceProgress(dance, 3);
  assert.equal(getStageProgress(dance).complete, false);
  dance = setDanceProgress(dance, 2);
  assert.equal(dance.danceRounds, 3, "round progress cannot move backward");
  dance = setDanceProgress(dance, 9);
  assert.equal(dance.danceRounds, 4);

  let ajang = { ...createRitualState(), stage: STAGES.AJANG_EXCHANGE };
  for (const id of STAGE_DETAILS.AJANG_EXCHANGE.requiredTargets) {
    ajang = recordInteraction(ajang, id);
    ajang = recordInteraction(ajang, id);
  }
  assert.deepEqual(ajang.ajangRecipients, STAGE_DETAILS.AJANG_EXCHANGE.requiredTargets);
  assert.equal(getStageProgress(ajang).complete, true);
});

test("completion is terminal", () => {
  const state = { ...createRitualState(), stage: STAGES.COMPLETED };
  const result = transitionRitual(state, { type: "ADVANCE" });
  assert.equal(result.changed, false);
  assert.equal(result.state.stage, STAGES.COMPLETED);
});
