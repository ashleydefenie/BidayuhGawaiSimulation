import test from "node:test";
import assert from "node:assert/strict";
import { createPadawanJourney, transitionPadawanJourney, pendingTargets } from "./padawan-journey.js";
import { PADAWAN_KNOWLEDGE as story } from "../rules/padawan-rules.js";

const readiness = { month: 7, padiPresent: false, lastCelebrationYear: 1990, qualifiedDukunAvailable: true };

test("Gawai Panggah follows the 19 scenes in order and blocks premature transitions", () => {
  let state = createPadawanJourney();
  const path = [state.stage];
  function act(type, data = {}) {
    const result = transitionPadawanJourney(state, { type, ...data });
    assert.ok(result.changed, state.stage + " " + type + " " + result.message);
    if (result.state.stage !== state.stage) path.push(result.state.stage);
    state = result.state;
  }
  function reject(type, data = {}) {
    const before = structuredClone(state);
    const result = transitionPadawanJourney(state, { type, ...data });
    assert.equal(result.changed, false, state.stage + " accepted " + type);
    assert.deepEqual(result.state, before);
    assert.ok(result.message);
  }
  const visit = id => act("VISIT", { id });
  const advance = () => act("ADVANCE");

  reject("CHECK_READINESS", { input: readiness });
  act("BEGIN");
  reject("VISIT", { id: "panggah" });
  visit("elder");
  for (const { id } of story.elderQuestions) {
    reject("ADVANCE");
    act("ASK", { id });
    act("ASK", { id });
  }
  advance();
  reject("ADVANCE");
  reject("CHECK_READINESS", { input: { ...readiness, padiPresent: true } });
  reject("CHECK_READINESS", { input: { ...readiness, lastCelebrationYear: 5 } });
  act("CHECK_READINESS", { input: readiness });
  visit("mat");
  advance();
  for (const id of ["green-bamboo", "plain-pogang", "white-pulut"]) {
    act("INSPECT_ITEM", { id });
    reject("COLLECT_ITEM", { id });
  }
  assert.equal(state.collectedItems.length, 0);
  for (const { id } of story.materials.toReversed()) {
    reject("COLLECT_ITEM", { id });
    act("INSPECT_ITEM", { id });
    reject("ADVANCE");
    act("COLLECT_ITEM", { id });
    reject("COLLECT_ITEM", { id });
  }
  assert.equal(state.collectedItems.length, 12);
  assert.deepEqual(pendingTargets(state), []);
  advance();
  visit("dukun-briefing");
  for (const id of ["walk-under-clothesline", "feed-pig", "feed-chicken", "feed-duck", "eat-rebung", "eat-paku"]) {
    reject("ADVANCE");
    reject("TABOO_CHOICE", { id, allow: true });
    act("TABOO_CHOICE", { id, allow: false });
  }
  advance();
  reject("ADVANCE");
  visit("mat");
  advance();
  reject("VISIT", { id: "guna" });
  visit("forest-path");
  visit("guna");
  advance();
  reject("ADVANCE");
  reject("PROCESSION_COMPLETE", { entered: true });
  act("OBSERVE_GUNA");
  advance();
  reject("PROCESSION_COMPLETE", { entered: true });
  visit("procession");
  reject("ADVANCE");
  reject("PROCESSION_COMPLETE", { entered: false });
  act("PROCESSION_COMPLETE", { entered: true });
  visit("panggah");
  advance();
  reject("ADVANCE");
  act("OBSERVE_CEREMONY");
  advance();
  assert.equal(state.perihActive, true);
  assert.equal(state.perihDay, 1);
  reject("OBSERVE_BEGAN_SANDEK");
  advance();
  reject("PERIH_CHOICE", { id: "leave-house", allow: false });
  visit("home");
  for (const id of ["leave-house", "visitor-enter-village", "bathe-in-river", "leave-village"]) {
    assert.equal(state.perihDay, state.daysCompleted + 1);
    assert.equal(state.perihActive, true);
    reject("ADVANCE");
    reject("OBSERVE_BEGAN_SANDEK");
    reject("PERIH_CHOICE", { id, allow: true });
    act("PERIH_CHOICE", { id, allow: false });
    reject("PERIH_CHOICE", { id, allow: false });
  }
  assert.equal(state.daysCompleted, 4);
  advance();
  assert.equal(state.stage, "began-sandek");
  assert.equal(state.perihActive, true);
  reject("ADVANCE");
  reject("VISIT", { id: "pak-biya" });
  act("OBSERVE_BEGAN_SANDEK");
  assert.equal(state.stage, "biya");
  assert.equal(state.perihActive, false);
  reject("OBSERVE_BEGAN_SANDEK");
  reject("PAK_BIYA_ANSWER", { id: "sebbang-sarang" });
  visit("biya");
  advance();
  reject("VISIT", { id: "nyaruok" });
  visit("pak-biya");
  reject("PAK_BIYA_ANSWER", { id: "sebbang-berkit" });
  act("PAK_BIYA_ANSWER", { id: "sebbang-sarang" });
  reject("VISIT", { id: "neighbours" });
  visit("nyaruok");
  visit("trail");
  reject("ADVANCE");
  visit("neighbours");
  advance();
  assert.equal(state.complete, false);
  reject("ADVANCE");
  act("REFLECT");
  advance();
  assert.equal(state.complete, true);
  assert.deepEqual(path, [
    "start", "introduction", "elder-introduction", "ritual-readiness", "village-exploration",
    "item-collection", "dukun-taboo-training", "preparation-validation", "journey-to-guna",
    "guna-offering", "sebbang-sarang-procession", "panggah-entry", "symbolic-ceremony",
    "perih-start", "perih-restrictions", "began-sandek", "biya", "pak-biya", "nyaruok",
    "historical-reflection", "completed"
  ]);
  reject("ADVANCE");
});
