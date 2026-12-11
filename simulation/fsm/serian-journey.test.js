import test from "node:test";
import assert from "node:assert/strict";
import { AGREEMENT_STATUS, AGREEMENT_VOTE, SERIAN_HOUSEHOLDS, SERIAN_SAJEN } from "../rules/serian-rules.js";
import {
  SERIAN_OUTCOME,
  SERIAN_STAGES,
  STAGE,
  createSerianJourney,
  isValidSerianSave,
  parseSerianSave,
  transitionSerianJourney
} from "./serian-journey.js";

const HOUSEHOLD_IDS = SERIAN_HOUSEHOLDS.map((household) => household.id);
const STAGE_IDS = SERIAN_STAGES.map((stage) => stage.id);
const ADVANCE = { type: "ADVANCE" };

function act(state, action) {
  return transitionSerianJourney(state, action).state;
}

function run(state, actions) {
  return actions.reduce((next, action) => act(next, action), state);
}

function agreeAll(state) {
  return HOUSEHOLD_IDS.reduce((next, householdId) => (
    act(next, { type: "VOTE", householdId, vote: AGREEMENT_VOTE.AGREE })
  ), state);
}

function prepareOneRepresentative(state) {
  let next = state;
  const householdId = HOUSEHOLD_IDS[0];
  for (const item of ["julang", "padi"]) {
    next = act(next, { type: "SET_PRESENCE", householdId, item, present: true });
  }
  for (const sajen of SERIAN_SAJEN) {
    next = act(next, { type: "ADJUST_SAJEN", householdId, sajenId: sajen.id, delta: sajen.quantity });
  }
  return next;
}

function completeCurrentStage(state) {
  switch (state.stage) {
    case STAGE.AGREEMENT: return act(agreeAll(state), ADVANCE);
    case STAGE.PREPARATION: return act(prepareOneRepresentative(state), ADVANCE);
    case STAGE.VERIFICATION: return act(state, { type: "VERIFY" });
    case STAGE.SANGGAR: return act(act(state, { type: "INSPECT_SANGGAR" }), ADVANCE);
    default: return act(state, ADVANCE);
  }
}

function playTo(stage) {
  let state = createSerianJourney();
  for (let step = 0; step < 20 && state.stage !== stage; step += 1) state = completeCurrentStage(state);
  return state;
}

test("community agreement waits until every household has answered, and one objection blocks the ceremony", () => {
  const atAgreement = act(createSerianJourney(), ADVANCE);
  assert.equal(atAgreement.stage, STAGE.AGREEMENT);
  assert.equal(transitionSerianJourney(atAgreement, ADVANCE).changed, false);

  const [objector, ...others] = HOUSEHOLD_IDS;
  const objected = transitionSerianJourney(atAgreement, { type: "VOTE", householdId: objector, vote: AGREEMENT_VOTE.OBJECT });
  assert.equal(objected.message, "Household 1 objected. The ceremony cannot take place.");
  assert.equal(objected.state.outcome, SERIAN_OUTCOME.IN_PROGRESS);
  const flipped = transitionSerianJourney(objected.state, { type: "VOTE", householdId: objector, vote: AGREEMENT_VOTE.AGREE });
  assert.equal(flipped.changed, false);
  assert.equal(flipped.state.agreement.votes[objector], AGREEMENT_VOTE.OBJECT);

  let state = objected.state;
  for (const householdId of others.slice(0, -1)) state = act(state, { type: "VOTE", householdId, vote: AGREEMENT_VOTE.AGREE });
  assert.equal(transitionSerianJourney(state, ADVANCE).changed, false);

  state = act(state, { type: "VOTE", householdId: others.at(-1), vote: AGREEMENT_VOTE.AGREE });
  const blocked = transitionSerianJourney(state, ADVANCE);
  assert.equal(blocked.changed, false);
  assert.equal(blocked.message, "An objection means the ceremony cannot take place.");
  assert.equal(blocked.state.stage, STAGE.AGREEMENT);
  assert.equal(blocked.state.agreement.votes[objector], AGREEMENT_VOTE.OBJECT);
});

test("a unanimous agreement lets the ceremony continue to household preparation", () => {
  const advanced = transitionSerianJourney(agreeAll(playTo(STAGE.AGREEMENT)), ADVANCE);
  assert.equal(advanced.message, "Continue to household preparation.");
  assert.equal(advanced.state.stage, STAGE.REPRESENTATIVES);
});

test("an objection keeps the ceremony at the agreement stage however often it is advanced", () => {
  const [objector, ...others] = HOUSEHOLD_IDS;
  let state = playTo(STAGE.AGREEMENT);
  state = act(state, { type: "VOTE", householdId: objector, vote: AGREEMENT_VOTE.OBJECT });
  for (const householdId of others) state = act(state, { type: "VOTE", householdId, vote: AGREEMENT_VOTE.AGREE });
  for (let step = 0; step < 50; step += 1) state = completeCurrentStage(state);
  assert.equal(state.stage, STAGE.AGREEMENT);
  assert.equal(state.outcome, SERIAN_OUTCOME.IN_PROGRESS);
  assert.equal(state.agreement.status, AGREEMENT_STATUS.OBJECTED);
});

test("offering verification sends an incomplete preparation back and accepts one complete representative", () => {
  const atVerification = run(agreeAll(playTo(STAGE.AGREEMENT)), [ADVANCE, ADVANCE, ADVANCE]);
  assert.equal(atVerification.stage, STAGE.VERIFICATION);

  const incomplete = transitionSerianJourney(atVerification, { type: "VERIFY" });
  assert.equal(incomplete.message, "Ceremony cannot begin yet.");
  assert.equal(incomplete.state.stage, STAGE.PREPARATION);

  const ready = transitionSerianJourney(run(prepareOneRepresentative(incomplete.state), [ADVANCE]), { type: "VERIFY" });
  assert.equal(ready.message, "Ceremony preparation is ready.");
  assert.equal(ready.state.stage, STAGE.SANGGAR);
});

test("the mandatory Sanggar must be inspected before its stage can end", () => {
  const atSanggar = playTo(STAGE.SANGGAR);
  const blocked = transitionSerianJourney(atSanggar, ADVANCE);
  assert.equal(blocked.changed, false);
  assert.equal(blocked.state.stage, STAGE.SANGGAR);

  assert.equal(act(act(atSanggar, { type: "INSPECT_SANGGAR" }), ADVANCE).stage, STAGE.PROCESSION);
});

test("Julang changes are accepted only during family offering preparation", () => {
  const adjust = { type: "ADJUST_SAJEN", householdId: HOUSEHOLD_IDS[0], sajenId: "tuak", delta: 1 };
  assert.equal(transitionSerianJourney(createSerianJourney(), adjust).changed, false);
  assert.equal(transitionSerianJourney(playTo(STAGE.PREPARATION), adjust).changed, true);
});

test("the complete journey visits all ten stages in order and reaches completion", () => {
  let state = createSerianJourney();
  const visited = [];
  for (let step = 0; step < 50 && state.outcome !== SERIAN_OUTCOME.COMPLETE; step += 1) {
    visited.push(state.stage);
    state = completeCurrentStage(state);
  }
  assert.equal(state.outcome, SERIAN_OUTCOME.COMPLETE);
  assert.deepEqual(visited, STAGE_IDS);
  assert.deepEqual(state.completedStages, STAGE_IDS);

  assert.equal(transitionSerianJourney(state, ADVANCE).changed, false);
  const restarted = act(state, { type: "RESTART" });
  assert.equal(restarted.stage, STAGE.ARRIVAL);
  assert.equal(restarted.outcome, SERIAN_OUTCOME.IN_PROGRESS);
});

test("in-progress saves survive a JSON round trip and validate at every stage", () => {
  let state = createSerianJourney();
  for (let step = 0; step < 50 && state.outcome === SERIAN_OUTCOME.IN_PROGRESS; step += 1) {
    const restored = JSON.parse(JSON.stringify(state));
    assert.deepEqual(restored, state);
    assert.equal(isValidSerianSave(restored), true, `stage ${state.stage}`);
    state = completeCurrentStage(state);
  }
  assert.equal(state.outcome, SERIAN_OUTCOME.COMPLETE);
});

test("partly answered votes, partly packed Julangs, a sent-back verification and an objected agreement are valid saves", () => {
  const partialVote = act(playTo(STAGE.AGREEMENT), {
    type: "VOTE",
    householdId: HOUSEHOLD_IDS[0],
    vote: AGREEMENT_VOTE.AGREE
  });
  const partialJulang = act(playTo(STAGE.PREPARATION), {
    type: "ADJUST_SAJEN",
    householdId: HOUSEHOLD_IDS[0],
    sajenId: "tuak",
    delta: 1
  });
  const sentBack = transitionSerianJourney(
    run(agreeAll(playTo(STAGE.AGREEMENT)), [ADVANCE, ADVANCE, ADVANCE]),
    { type: "VERIFY" }
  ).state;
  assert.equal(sentBack.stage, STAGE.PREPARATION);
  const objectedAgreement = HOUSEHOLD_IDS.reduce((state, householdId, index) => act(state, {
    type: "VOTE",
    householdId,
    vote: index === 0 ? AGREEMENT_VOTE.OBJECT : AGREEMENT_VOTE.AGREE
  }), playTo(STAGE.AGREEMENT));
  for (const state of [partialVote, partialJulang, sentBack, objectedAgreement, act(objectedAgreement, ADVANCE)]) {
    assert.equal(isValidSerianSave(JSON.parse(JSON.stringify(state))), true);
  }
});

test("saves that break the rules are rejected", () => {
  const save = JSON.parse(JSON.stringify(playTo(STAGE.PREPARATION)));
  const [first] = HOUSEHOLD_IDS;
  const corrupted = [
    null,
    { ...save, stage: 11 },
    { ...save, outcome: SERIAN_OUTCOME.COMPLETE },
    { ...save, julangs: { ...save.julangs, [first]: { ...save.julangs[first], sajen: { ...save.julangs[first].sajen, tuak: -1 } } } },
    { ...save, julangs: Object.fromEntries(Object.entries(save.julangs).slice(1)) },
    { ...save, agreement: { ...save.agreement, votes: { "household-9": AGREEMENT_VOTE.AGREE } } },
    { ...save, agreement: { ...save.agreement, status: AGREEMENT_STATUS.OBJECTED } },
    { ...save, stage: STAGE.REPRESENTATIVES, completedStages: STAGE_IDS.slice(0, 2), agreement: { status: AGREEMENT_STATUS.CONSULTING, votes: { [first]: AGREEMENT_VOTE.OBJECT } } },
    { ...save, stage: STAGE.REPRESENTATIVES, completedStages: STAGE_IDS.slice(0, 2), agreement: { status: AGREEMENT_STATUS.CONSULTING, votes: {} } },
    { ...save, stage: STAGE.SANGGAR, completedStages: STAGE_IDS.slice(0, 5) },
    { ...save, stage: 1, completedStages: [], agreement: { status: AGREEMENT_STATUS.CONSULTING, votes: { [first]: AGREEMENT_VOTE.AGREE } } },
    { ...save, stage: STAGE.REPRESENTATIVES, completedStages: STAGE_IDS.slice(0, 2), julangs: { ...save.julangs, [first]: { ...save.julangs[first], sajen: { ...save.julangs[first].sajen, tuak: 1 } } } }
  ];
  for (const candidate of corrupted) assert.equal(isValidSerianSave(candidate), false);
});

test("parseSerianSave restores a valid save and returns null for anything else", () => {
  const save = playTo(STAGE.AGREEMENT);
  assert.deepEqual(parseSerianSave(JSON.stringify(save)), save);
  assert.equal(parseSerianSave("{not json"), null);
  assert.equal(parseSerianSave(JSON.stringify({ ...save, stage: 11 })), null);
  assert.equal(parseSerianSave(null), null);
  assert.equal(parseSerianSave(undefined), null);
});
