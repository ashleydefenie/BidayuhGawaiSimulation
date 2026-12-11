import test from "node:test";
import assert from "node:assert/strict";
import { createPadawanJourney, PADAWAN_STAGE, PADAWAN_STAGES, transitionPadawanJourney } from "./padawan-journey.js";
import { PADAWAN_PREPARATION_ITEMS } from "../rules/padawan-rules.js";

const readiness = { month: 7, padiPresent: false, yearsSinceLast: 5, qualifiedDukunAvailable: true };

function apply(holder, action, expected = true) {
  const result = transitionPadawanJourney(holder.state, action);
  assert.equal(result.changed, expected, `${action.type}: ${result.message}`);
  holder.state = result.state;
  return result;
}

test("FSM blocks invalid readiness, repeated begin, unknown visits and early stage skips", () => {
  const holder = { state: createPadawanJourney() };
  apply(holder, { type: "BEGIN", readiness: { ...readiness, padiPresent: true } }, false);
  assert.equal(holder.state.started, false);
  apply(holder, { type: "BEGIN", readiness });
  apply(holder, { type: "BEGIN", readiness }, false);
  apply(holder, { type: "VISIT", id: "invented-location" }, false);
  apply(holder, { type: "VISIT", id: "guna" }, false);
  apply(holder, { type: "ADVANCE" }, false);
  assert.equal(holder.state.stage, PADAWAN_STAGE.ARRIVAL);
});

test("Perih gates Began Sandek, Dukun Pantang and all four days; Biya lifts movement restriction", () => {
  const holder = { state: createPadawanJourney() };
  apply(holder, { type: "BEGIN", readiness });
  apply(holder, { type: "VISIT", id: "panggah" });
  apply(holder, { type: "ADVANCE" });
  for (const item of PADAWAN_PREPARATION_ITEMS) apply(holder, { type: "INSPECT_ITEM", id: item.id });
  apply(holder, { type: "ADVANCE" });
  apply(holder, { type: "VISIT", id: "guna" });
  apply(holder, { type: "ADVANCE" });
  apply(holder, { type: "PROCESSION_COMPLETE" });
  apply(holder, { type: "ADVANCE" });
  apply(holder, { type: "OBSERVE_CEREMONY" });
  apply(holder, { type: "ADVANCE" });
  assert.equal(holder.state.stage, PADAWAN_STAGE.PERIH);
  apply(holder, { type: "OBSERVE_BEGAN_SANDEK" }, false);
  apply(holder, { type: "ADVANCE" }, false);
  apply(holder, { type: "PERIH_DAY" });
  apply(holder, { type: "OBSERVE_BEGAN_SANDEK" });
  apply(holder, { type: "READ_DUKUN_PANTANG" });
  for (let day = 1; day < 4; day += 1) apply(holder, { type: "PERIH_DAY" });
  apply(holder, { type: "PERIH_DAY" }, false);
  apply(holder, { type: "ADVANCE" });
  assert.equal(holder.state.stage, PADAWAN_STAGE.BIYA);
});

test("complete FSM follows all knowledge stages in order and only Nyaruok ends it", () => {
  const holder = { state: createPadawanJourney() };
  apply(holder, { type: "BEGIN", readiness });
  apply(holder, { type: "VISIT", id: "panggah" });
  apply(holder, { type: "ADVANCE" });
  for (const item of PADAWAN_PREPARATION_ITEMS) apply(holder, { type: "INSPECT_ITEM", id: item.id });
  apply(holder, { type: "ADVANCE" });
  apply(holder, { type: "VISIT", id: "guna" });
  apply(holder, { type: "ADVANCE" });
  apply(holder, { type: "PROCESSION_COMPLETE" });
  apply(holder, { type: "ADVANCE" });
  apply(holder, { type: "OBSERVE_CEREMONY" });
  apply(holder, { type: "ADVANCE" });
  apply(holder, { type: "PERIH_DAY" });
  apply(holder, { type: "OBSERVE_BEGAN_SANDEK" });
  apply(holder, { type: "READ_DUKUN_PANTANG" });
  for (let day = 1; day < 4; day += 1) apply(holder, { type: "PERIH_DAY" });
  apply(holder, { type: "ADVANCE" });
  apply(holder, { type: "BIYA_COMPLETE" });
  apply(holder, { type: "ADVANCE" });
  apply(holder, { type: "PAK_BIYA_COMPLETE" });
  apply(holder, { type: "ADVANCE" });
  apply(holder, { type: "VISIT", id: "nyaruok" });
  apply(holder, { type: "ADVANCE" });
  assert.equal(holder.state.stage, PADAWAN_STAGE.COMPLETE);
  assert.equal(holder.state.complete, true);
  assert.deepEqual(PADAWAN_STAGES.map(({ id }) => id), ["arrival", "preparation", "guna", "procession", "panggah", "perih", "biya", "pak-biya", "nyaruok", "complete"]);
  apply(holder, { type: "ADVANCE" }, false);
  apply(holder, { type: "RESET" });
  assert.equal(holder.state.started, false);
  assert.equal(holder.state.stage, PADAWAN_STAGE.ARRIVAL);
});
