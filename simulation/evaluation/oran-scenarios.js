import assert from "node:assert/strict";
import {
  createRitualState, getStageProgress, isValidSavedState, transitionRitual, omen, STAGE_LIST
} from "../fsm/oran-fsm.js";
import { constrainKupuo } from "../rules/oran-rules.js";

// Exercise the same transitions as the player, substituting completion callbacks for the 3D animations.
export function evaluateOran(scenario = "clear") {
  let state = createRitualState();
  const tested = new Set();
  function attempt(expected, rule, type, data = {}) {
    const result = transitionRitual(state, { type, ...data });
    const context = [rule, state.stage, type, JSON.stringify(data)].join(" ");
    assert.equal(result.changed, expected, context);
    if (!expected) assert.equal(result.state, state, context);
    assert.ok(isValidSavedState(result.state), "Invalid checkpoint at " + context);
    state = result.state;
    if (rule) tested.add(rule);
  }
  const accept = (rule, type, data) => attempt(true, rule, type, data);
  const reject = (rule, type, data) => attempt(false, rule, type, data);
  const inspect = id => accept(null, "INSPECT", { id });
  const event = (rule, data) => accept(rule, "EVENT", { id: state.stage, ...data });
  function advance(next, rule) {
    assert.equal(getStageProgress(state).complete, true, state.stage);
    accept(rule, "ADVANCE");
    assert.equal(state.stage, next);
  }
  accept(null, "START");
  inspect("family-elder");
  for (let id = 0; id < 5; id++) accept(null, "ASK", { id });
  reject(2, "YEAR", { value: "annual" });
  accept(1, "YEAR", { value: "major" });
  advance("NGAWAH");
  reject(3, "CLEAR_LAND");
  accept(null, "SCENARIO", { value: scenario });
  if (scenario !== "clear") {
    inspect(scenario === "snake" ? "forest-floor" : "tree-sounds");
    assert.equal(omen(state), scenario);
    reject(null, "REASSESS");
    accept(scenario === "snake" ? 4 : 5, "REPORT");
    reject(null, "ADVANCE");
    accept(null, "REASSESS");
  }
  inspect("forest-floor");
  inspect("tree-sounds");
  reject(6, "ADVANCE");
  inspect("land-observation");
  advance("BORI_ORAN_EXPLORATION", 7);
  for (const id of ["bori-oran", "depan-bori-oran", "carving", "sanar", "bawar-site"]) inspect(id);
  advance("FOOD_PREPARATION");
  const food = (id, step, value) => ({ id: id + "-station", step, value });
  reject(10, "FOOD", food("cooked-rice", 0, "Other leaf"));
  if (scenario === "clear") accept(8, "FOOD", food("cooked-rice", 0, "Buan"));
  else accept(9, "FOOD", food("cooked-rice", 0, "Manah"));
  reject(11, "FOOD", food("purut", 0, "Ordinary rice"));
  accept(12, "FOOD", food("purut", 0, "Glutinous rice"));
  reject(13, "FOOD", food("purut", 1, "Abu bamboo"));
  accept(null, "FOOD", food("purut", 1, "Small, soft bamboo"));
  accept(null, "FOOD", food("purut", 2, "Purut"));
  accept(null, "FOOD", food("pogang", 0, "Ordinary rice"));
  accept(14, "FOOD", food("pogang", 1, "Abu bamboo"));
  reject(15, "FOOD", food("pogang", 2, "More water"));
  accept(null, "FOOD", food("pogang", 2, "Very little"));
  accept(null, "FOOD", food("pogang", 3, "Pogang"));
  reject(19, "FOOD", food("sukoi", 2, "Manah"));
  accept(null, "FOOD", food("sukoi", 0, "Ordinary rice"));
  reject(16, "FOOD", food("sukoi", 1, "Wrap immediately"));
  accept(17, "FOOD", food("sukoi", 1, scenario === "clear" ? "Soak for one hour" : "Soak for two hours"));
  reject(18, "FOOD", food("sukoi", 2, "Buan"));
  ["Manah", "Spread soaked rice", "Long, thin packets", "Abu bamboo", "More water", "Over a wood fire"]
    .forEach((value, i) => accept(null, "FOOD", food("sukoi", i + 2, value)));
  const withoutSkuud = transitionRitual(state, { type: "ADVANCE" });
  assert.equal(withoutSkuud.state.stage, "ITEM_COLLECTION", "Skuud is an optional lesson");
  assert.equal(isValidSavedState(withoutSkuud.state), true);
  const pair = ["Unpeeled", "Peeled", "Manah leaves", "In the middle"];
  for (const [index, error] of ["Peeled", "Unpeeled", "Buan leaves"].entries()) reject(21 + index, "SKUUD", { value: pair.with(index, error) });
  accept(24, "SKUUD", { value: pair });
  advance("ITEM_COLLECTION", 20);
  for (const [id, value] of [["cooked-rice", "wrapped"], ["purut", "several"], ["pogang", 1], ["sukoi", 1], ["live-chicken", 1], ["boar", 1]]) {
    reject(25, "ADVANCE");
    reject(null, "COLLECT", { id, value });
    inspect(id);
    const rule = { pogang: 27, sukoi: 28, "live-chicken": 29 }[id];
    if (rule) reject(rule, "COLLECT", { id, value: 0 });
    accept(null, "COLLECT", { id, value });
    reject(26, "COLLECT", { id, value });
  }
  advance("ELDER_ARRIVAL", 30);
  event();
  ["pinyigar", "pinotog", "nyoma", "pinyimong", "dayung-boris"].forEach(inspect);
  advance("STRUCTURE_CONSTRUCTION");
  reject(31, "BUILDER", { value: "player" });
  reject(null, "EVENT", { id: state.stage });
  accept(32, "BUILDER", { value: "elders" });
  event();
  ["bawar", "tajur"].forEach(inspect);
  const built = ["Square", "Three", "Sanggar", "Two"];
  ["Round", "Two", "Sanar", "One"].forEach((error, i) =>
    reject([34, 33, 35, 36][i], "STRUCTURES", { value: built.with(i, error) }));
  accept(null, "STRUCTURES", { value: built });
  advance("SACRIFICIAL_OFFERING", 37);
  reject(null, "PURPOSE", { value: "harvest" });
  event();
  accept(null, "PURPOSE", { value: "harvest" });
  advance("SADIS_PREPARATION");
  reject(39, "EVENT", { id: state.stage, juah: false });
  event(null, { juah: true });
  inspect("headgear");
  inspect("juah");
  reject(38, "ADVANCE");
  inspect("boris-swing");
  advance("PAAD_SADIS");
  reject(40, "PLATFORM", { value: "swing" });
  accept(null, "PLATFORM", { value: "sanggar" });
  reject(41, "BLESS", { step: 2 });
  reject(42, "BLESS", { step: 3 });
  for (let step = 0; step < 4; step++) accept(null, "BLESS", { step });
  advance("NGOPAK_BAWAR", 43);
  inspect("bawar");
  reject(44, "ADVANCE");
  inspect("taya");
  reject(45, "ADVANCE");
  inspect("bawar-sadis");
  advance("GONDANG_OGUONG");
  const formation = ["Pinyigar", "Pinyimong", "Behind the Pinyimong", "Left hand at the left hip", "Right hand"];
  ["Pinyimong", "Dayung Boris", "In front", "Right hand", "Left hand"].forEach((error, i) =>
    reject(46 + i, "FORMATION", { value: formation.with(i, error) }));
  accept(null, "FORMATION", { value: formation });
  event();
  advance("RITUAL_DANCE");
  for (let round = 1; round <= 4; round++) {
    reject(51, "EVENT", { id: state.stage, fraction: 0.99 });
    reject(52, "ADVANCE");
    event(null, { fraction: 1 });
    assert.equal(state.danceRounds, round);
  }
  advance("FINAL_OFFERING", 53);
  reject(54, "EVENT", { id: state.stage, value: "bawar" });
  accept(null, "CALL");
  reject(null, "EVENT", { id: state.stage, value: "tajur" });
  event(55, { value: "bawar" });
  advance("FEASTING");
  reject(56, "EXCHANGE", { id: "pinyigar" });
  event();
  advance("AJANG_EXCHANGE");
  accept(null, "GIFTS");
  for (const id of ["pinyigar", "pinyimong", "dayung-boris"]) {
    accept(null, "EXCHANGE", { id });
    reject(57, "EXCHANGE", { id });
  }
  advance("CLEARING_BORI_ORAN");
  for (let step = 0; step < 5; step++) {
    reject(58, "ADVANCE");
    reject(59, "EVENT", { id: state.stage });
    accept(null, "CLEAN", { step });
  }
  event();
  advance("PORIS_DECLARATION");
  reject(61, "DAY", { day: 2, value: "no" });
  for (let day = 1; day <= 4; day++) {
    assert.deepEqual(constrainKupuo(state, 15, 15), { x: 9, z: 9 });
    assert.deepEqual(constrainKupuo(state, -15, -15), { x: -9, z: -10 });
    tested.add(60);
    reject(null, "ADVANCE");
    if (day === 1) inspect("pakuob");
    if (day === 2) reject(null, "DAY", { day, value: "yes" });
    if (day === 3) inspect("side-path");
    accept(null, "DAY", { day, value: "no" });
  }
  assert.deepEqual(constrainKupuo(state, 14, 14), { x: 14, z: 14 });
  advance("COMPLETED", 62);
  reject(null, "ADVANCE");
  assert.deepEqual([...state.completedStages, state.stage], STAGE_LIST.map(s => s.id));
  return { state, tested };
}

export function evaluateOranRules() {
  const covered = new Set();
  for (const scenario of ["clear", "snake", "griak"]) {
    for (const number of evaluateOran(scenario).tested) covered.add(number);
  }
  assert.deepEqual([...covered].sort((a, b) => a - b), Array.from({ length: 62 }, (_, i) => i + 1));
  return covered.size;
}
