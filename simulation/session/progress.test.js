import test from "node:test";
import assert from "node:assert/strict";
import { createPapauJourney } from "../fsm/papau-journey.js";
import { createProgressStore, replayDecisions } from "./progress.js";

function memoryStorage() {
  const entries = new Map();
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key)
  };
}

test("reopening, switching players and clearing one journey preserve other progress", () => {
  const storage = memoryStorage();
  const run = createProgressStore("papau", { storage });
  run.select("Alice");
  run.write({ fields: 2 });
  const other = createProgressStore("padawan", { storage });
  other.select("Alice");
  assert.equal(other.read(), null);
  other.write({ items: 6 });
  const reopened = createProgressStore("papau", { storage });
  reopened.select("Bob");
  assert.equal(reopened.read(), null);
  reopened.write({ fields: 3 });
  run.write({ fields: 4 });
  assert.deepEqual(reopened.read(), { fields: 3 });
  reopened.select("");
  reopened.write(null);
  assert.equal(reopened.read(), null);
  reopened.select("Alice");
  assert.deepEqual(reopened.read(), { fields: 4 });
  reopened.write(null);
  assert.equal(run.read(), null);
  reopened.select("Bob");
  assert.deepEqual(reopened.read(), { fields: 3 });
  assert.deepEqual(other.read(), { items: 6 });
});

test("a legacy checkpoint moves once and survives a failed migration", () => {
  const storage = memoryStorage();
  storage.setItem("previous", '{"stage":5}');
  const options = { storage, legacyKey: "previous" };
  const set = storage.setItem;
  storage.setItem = () => { throw new Error("quota"); };
  const run = createProgressStore("serian", options);
  run.select("Alice");
  assert.ok(storage.getItem("previous"));
  storage.setItem = set;
  run.select("Alice");
  assert.deepEqual(run.read(), { stage: 5 });
  assert.equal(storage.getItem("previous"), null);
  run.select("Bob");
  assert.equal(run.read(), null);
});

test("corrupt or blocked storage does not block a new journey", () => {
  const storage = memoryStorage();
  let warnings = 0;
  const run = createProgressStore("oran", { storage, onError: () => warnings++ });
  run.select("Alice");
  storage.getItem = () => "{";
  assert.equal(run.read(), null);
  storage.getItem = storage.setItem = storage.removeItem = () => { throw new Error("blocked"); };
  assert.equal(run.read(), null);
  run.write({ stage: "INTRODUCTION" });
  run.select("Bob");
  assert.equal(run.read(), null);
  run.select("Alice");
  assert.deepEqual(run.read(), { stage: "INTRODUCTION" });
  run.write(null);
  assert.equal(run.read(), null);
  assert.equal(warnings, 1);
});

test("Papau restores the chosen outcome and stage only from valid actions", () => {
  const journey = createPapauJourney();
  const apply = ({ type, ...data }) => journey.dispatch(type, data);
  const actions = [{ type: "BEGIN", id: "bad-omen" }, { type: "VISIT", id: "family" }, { type: "ADVANCE" }];
  for (const invalid of [null, {}, [], [null], actions.slice(1), [actions[0], actions[2]]]) {
    journey.reset();
    assert.equal(replayDecisions(invalid, apply), false);
  }
  journey.reset();
  assert.equal(replayDecisions(actions, apply), true);
  assert.equal(journey.getSnapshot().scenario, "bad-omen");
  assert.equal(journey.getSnapshot().id, "gawia-introduction");
});
