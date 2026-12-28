import test from "node:test";
import assert from "node:assert/strict";
import { PAPAU_PROCESSION_FORMATION } from "./papau-formation.js";

test("Papau carriers use the documented procession order and role spacing", () => {
  assert.deepEqual(PAPAU_PROCESSION_FORMATION.map(({ role }) => role), [
    "Pig-head carrier",
    "Jumuo simongi carrier",
    "Sanang carrier"
  ]);
  assert.deepEqual(PAPAU_PROCESSION_FORMATION.map(({ pathOffsetMetres }) => pathOffsetMetres), [2.4, 1.2, 0]);
});

import { constrainPapauFields } from "./papau-formation.js";
import { createPapauRoute, STOPS } from "./papau-route.js";

test("PP-R17–22 · the procession waits for companions and reaches each distinct clearing before returning", () => {
  const route = createPapauRoute();
  const participants = { leader: true, sanang: true, basket: true };
  for (const stop of STOPS) {
    route.setStop(stop.id);
    const before = route.progress;
    assert.match(route.tick(0.1, 1, 0, { ...participants, sanang: false }), /Sanang/);
    assert.match(route.tick(0.5, 1, 1, participants), /path/);
    assert.equal(route.progress, before);
    route.toggleGuide();
    for (let i = 0; !route.arrived && i < 200; i++) route.tick(0.1, 0, 0, participants);
    assert.ok(route.arrived);
    assert.ok(route.progress > before);
    assert.equal(route.guided, false);
  }
  assert.equal(route.progress, 1);
});

test("resuming Papau returns the carriers to the last visited field and resets guidance", () => {
  const route = createPapauRoute();
  route.toggleGuide();
  route.reset(2);
  assert.equal(route.guided, false);
  route.setStop(STOPS[1].id);
  assert.equal(route.arrived, true);
  route.setStop(STOPS[2].id);
  assert.equal(route.arrived, false);
  route.tick(60, 1, 0, { leader: true, sanang: true, basket: true });
  assert.equal(route.arrived, true);
  route.reset();
  assert.equal(route.progress, 0);
});

test("PP-R33 and PP-R39 · the main path and alternative approaches share the Poris restriction", () => {
  for (const x of [-28, -12, 0, 6, 20, 28]) {
    assert.equal(constrainPapauFields(x, 13, true).blocked, true);
    assert.equal(constrainPapauFields(x, 13, false).z, 13);
    assert.equal(constrainPapauFields(x, 5, true).blocked, false);
  }
});
