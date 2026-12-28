import test from "node:test";
import assert from "node:assert/strict";
import { PAPAU_KNOWLEDGE as story, createPapauJourney, validatePapauPreparation } from "./papau-journey.js";
import { evaluatePapau } from "../evaluation/papau-scenarios.js";

test("Papau has 25 main states and a parallel Sadis scene covering all 22 scenes", () => {
  assert.equal(story.stages.length, 25);
  assert.equal(story.parallel.scene, 11);
  assert.equal(story.objects.length, 8);
  assert.equal(story.familyCount, 6);
  assert.equal(story.fields.length, 4);
  const numbers = new Set([...story.stages, story.parallel].map(stage => stage.scene));
  for (let i = 1; i <= 22; i++) assert.ok(numbers.has(i));
  assert.match(story.stages.find(stage => stage.scene === 6).description, /out of view/);
});

test("Papau journal requires nine distinct entries with one observation and one cultural reference", () => {
  const ids = story.materials.map(item => item.id);
  assert.equal(story.materials.filter(item => item.mode === "observe").length, 1);
  assert.equal(story.materials.filter(item => item.mode === "journal").length, 1);
  assert.ok(validatePapauPreparation(ids).valid);
  for (const bad of [ids.slice(1), [...ids, ids[0]], [...ids, "unknown"]]) assert.ok(!validatePapauPreparation(bad).valid);
});

for (const scenario of Object.keys(story.outcomes)) {
  test("Papau applies preparation, formation, family and Poris checks · " + scenario, () => {
    const journey = evaluatePapau(scenario);
    assert.equal(journey.getSnapshot().outcome.label, story.outcomes[scenario].label);
    assert.ok(journey.dispatch("OTHER_OUTCOME"));
    const state = journey.getSnapshot();
    assert.equal(state.id, "poris-declaration");
    assert.notEqual(state.scenario, scenario);
    assert.equal(state.days, 0);
    assert.equal(state.basket, "attic");
    assert.equal(state.report, "");
    assert.equal(state.barrierRemoved, false);
    assert.deepEqual(journey.reset(), createPapauJourney().getSnapshot());
  });
}
