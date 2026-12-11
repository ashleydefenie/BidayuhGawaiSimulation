import test from "node:test";
import assert from "node:assert/strict";
import { createPapauJourney, PAPAU_OUTCOMES, PAPAU_STAGES } from "./papau-journey.js";

test("the Papau journey contains all ten supplied ceremony stages and preparation items", () => {
  assert.equal(PAPAU_STAGES.length, 10);
  assert.deepEqual(PAPAU_STAGES[0].items, [
    "One live pig",
    "Purut",
    "Pogang",
    "Sukoi",
    "Old black banana skins",
    "Egg shells",
    "Pekasam ikan",
    "Pekasam babi hutan",
    "One or two bottles of tuak"
  ]);
  assert.equal(PAPAU_STAGES.at(-1).requiresOutcome, true);
});

test("advancing is location-gated and repeated stages at one place remain accessible", () => {
  const journey = createPapauJourney();
  assert.equal(journey.advance(), false);
  journey.visit("botang-romin");
  assert.equal(journey.advance(), true);
  assert.equal(journey.getSnapshot().stage.title, "Slaughter the pig");
  assert.equal(journey.getSnapshot().ready, true);
  assert.equal(journey.advance(), true);
  assert.equal(journey.getSnapshot().stage.title, "Prepare the procession");
});

test("the sina atuk stage clearly describes its symbolic non-graphic presentation", () => {
  const description = PAPAU_STAGES[1].description;
  assert.match(description, /sina atuk/i);
  assert.match(description, /animal remains off-screen/i);
  assert.match(description, /no contact, wound or blood/i);
});

test("the final stage accepts either supplied omen outcome and reset starts a new journey", () => {
  const journey = createPapauJourney();
  for (const stage of PAPAU_STAGES.slice(0, -1)) {
    journey.visit(stage.locationId);
    assert.equal(journey.advance(), true);
  }
  journey.visit("papau-validation");
  assert.equal(journey.advance(), false);
  assert.equal(journey.chooseOutcome("unknown"), false);
  assert.equal(journey.chooseOutcome("bad-omen"), true);
  assert.equal(journey.getSnapshot().complete, true);
  assert.equal(journey.getSnapshot().outcome, PAPAU_OUTCOMES["bad-omen"]);
  assert.equal(journey.reset().stage.title, "Prepare the Gawia hut");
  assert.equal(journey.getSnapshot().complete, false);

  for (const stage of PAPAU_STAGES.slice(0, -1)) {
    journey.visit(stage.locationId);
    assert.equal(journey.advance(), true);
  }
  journey.visit("papau-validation");
  assert.equal(journey.chooseOutcome("no-bad-omen"), true);
  assert.equal(journey.getSnapshot().outcome, PAPAU_OUTCOMES["no-bad-omen"]);
});
