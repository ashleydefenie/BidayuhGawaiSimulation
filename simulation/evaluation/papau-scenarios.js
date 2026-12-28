import assert from "node:assert/strict";
import { createPapauJourney, PAPAU_KNOWLEDGE as story } from "../fsm/papau-journey.js";

// Exercise both reports from the beginning with the same preparations and route.
export function evaluatePapau(scenario) {
  const journey = createPapauJourney();
  const state = () => journey.getSnapshot();
  const accept = (type, data) => assert.ok(journey.dispatch(type, data), state().id + " · " + type + " · " + state().message);
  const deny = (type, data) => {
    const before = state();
    assert.equal(journey.dispatch(type, data), false, before.id + " allowed " + type);
    assert.deepEqual(state(), { ...before, error: true, message: state().message });
  };
  const visit = (id, group) => accept("VISIT", { id, group });
  const next = () => accept("ADVANCE");
  accept("BEGIN", { id: scenario });
  visit("family");
  next();
  visit("elder");
  for (const { id } of story.questions) accept("ASK", { id });
  next();
  for (const id of ["structure", "roof", "interior"]) {
    deny("ADVANCE");
    visit(id);
  }
  next();
  for (const id of ["fresh-skins", "whole-egg", "unlisted"]) deny("COLLECT", { id });
  for (const item of story.materials) {
    deny("ADVANCE");
    const { id } = item;
    accept(item.mode === "journal" ? "READ" : "INSPECT", { id });
    if (item.mode === "collect") accept("COLLECT", { id });
    deny("COLLECT", { id });
  }
  next();
  visit("objects");
  deny("QUIZ", { id: "jumuo-simongi" });
  for (const { id } of story.objects) accept("EXAMINE", { id });
  deny("QUIZ", { id: "sadis" });
  accept("QUIZ", { id: "jumuo-simongi" });
  accept("WITNESS");
  deny("VISIT", { id: "basket" });
  deny("IDENTIFY", { contents: "food", whiteCloth: false });
  deny("IDENTIFY", { contents: "tubi-sabud", whiteCloth: false });
  deny("IDENTIFY", { contents: "mixed", whiteCloth: true });
  accept("IDENTIFY", { contents: "tubi-sabud", whiteCloth: true });
  visit("basket");
  deny("ORDER", { roles: ["basket", "head", "sanang"] });
  deny("ORDER", { roles: ["head", "basket"] });
  accept("ORDER", { roles: ["head", "basket", "sanang"] });
  deny("ADVANCE");
  visit("formation");
  next();
  next();
  const group = { leader: true, basket: true, sanang: true, ahead: 2, behind: 2, lateral: 0 };
  const families = Array.from({ length: story.familyCount }, (_, i) => i + 1);
  const pair = familyId => ({ familyId, basketId: story.familyCount + 1 - familyId });
  for (const { id } of story.fields) {
    deny("ADVANCE");
    deny("VISIT", { id: "return", group });
    for (const error of [{ leader: false }, { basket: false }, { sanang: false }, { ahead: 6 }, { lateral: 3 }]) {
      deny("VISIT", { id, group: { ...group, ...error } });
    }
    visit(id, group);
    deny("VISIT", { id, group });
    if (state().fields.length === 2) {
      assert.equal(state().parallel, true);
      for (const i of families) {
        deny("RESUME");
        if (i > 1) deny("ASSIGN", { familyId: i, basketId: story.familyCount });
        accept("ASSIGN", pair(i));
        deny("ASSIGN", pair(i));
        deny("SHARE", { familyId: i, portions: 1 });
      }
      accept("RESUME");
    }
  }
  next();
  deny("PLACE", { id: "stand" });
  visit("return", group);
  visit("stand");
  deny("PLACE", { id: "family" });
  accept("PLACE", { id: "stand" });
  for (const familyId of families) {
    deny("BLESS");
    deny("SET_OUT");
    deny("SHARE", { familyId, portions: 2 });
    accept("SHARE", { familyId, portions: 1 });
    deny("SHARE", { familyId, portions: 1 });
  }
  accept("SET_OUT");
  deny("LUNCH");
  accept("BLESS");
  visit("lunch");
  deny("DISTRIBUTE", pair(1));
  next();
  deny("DISTRIBUTE", { familyId: 1, basketId: 1 });
  for (const i of families) {
    deny("ADVANCE");
    accept("DISTRIBUTE", pair(i));
    deny("DISTRIBUTE", pair(i));
  }
  next();
  visit("stand");
  visit("keeper");
  deny("HAND_OVER", { id: "chief" });
  accept("HAND_OVER", { id: "keeper" });
  deny("RETRIEVE");
  next();
  assert.equal(state().porisActive, true);
  next();
  deny("ESTABLISH");
  visit("exit");
  accept("ESTABLISH");
  visit("barrier");
  next();
  for (const [i, id] of ["barrier", "farmer", "farmer", "barrier"].entries()) {
    assert.equal(state().days, i);
    assert.ok(state().barrierVisible && state().porisActive);
    deny("PINYIGAR_LIFTS");
    deny("REMOVE_BARRIER");
    deny("VISIT", { id: "open-path" });
    visit(id);
    deny("RECORD", { day: i + 2 });
    if (i === 2 && scenario === "bad-omen") deny("RECORD", { day: 3, id: "ignore" });
    accept("RECORD", { day: i + 1, id: "pinyigar" });
  }
  assert.equal(state().days, 4);
  if (scenario === "bad-omen") {
    deny("PINYIGAR_LIFTS");
    deny("RESPOND", { id: "resume" });
    deny("RESPOND", { id: "remove" });
    accept("RESPOND", { id: "pinyigar" });
  } else {
    deny("REMOVE_BARRIER");
    accept("PINYIGAR_LIFTS");
    visit("open-path");
  }
  next();
  assert.equal(state().id, "closing-reflection");
  next();
  assert.equal(state().complete, true);
  assert.equal(state().barrierVisible, scenario === "bad-omen");
  assert.equal(state().porisActive, scenario === "bad-omen");
  return journey;
}
