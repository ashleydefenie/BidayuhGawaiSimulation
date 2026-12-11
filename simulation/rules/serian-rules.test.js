import test from "node:test";
import assert from "node:assert/strict";
import {
  AGREEMENT_STATUS,
  AGREEMENT_VOTE,
  SERIAN_HOUSEHOLDS,
  SERIAN_SAJEN,
  adjustSajen,
  createAgreement,
  createJulang,
  recordAgreementVote,
  setJulangPresence,
  validateJulang,
  validateOfferings
} from "./serian-rules.js";

const HOUSEHOLD_IDS = SERIAN_HOUSEHOLDS.map((household) => household.id);

function consultAll(agreement, householdIds, vote) {
  return householdIds.reduce((state, id) => recordAgreementVote(state, id, vote), agreement);
}

function fillJulang(julang) {
  return {
    ...julang,
    presence: { julang: true, padi: true },
    sajen: Object.fromEntries(SERIAN_SAJEN.map((item) => [item.id, item.quantity]))
  };
}

test("an objection is recorded without ending the agreement, and the status reports it once every household has answered", () => {
  const [objector, ...others] = HOUSEHOLD_IDS;
  let agreement = consultAll(createAgreement(), others.slice(0, 2), AGREEMENT_VOTE.AGREE);
  agreement = recordAgreementVote(agreement, objector, AGREEMENT_VOTE.OBJECT);
  assert.equal(agreement.votes[objector], AGREEMENT_VOTE.OBJECT);
  assert.equal(agreement.status, AGREEMENT_STATUS.CONSULTING);

  agreement = consultAll(agreement, others.slice(2), AGREEMENT_VOTE.AGREE);
  assert.equal(agreement.status, AGREEMENT_STATUS.OBJECTED);
  assert.equal(recordAgreementVote(agreement, objector, AGREEMENT_VOTE.AGREE), agreement);
});

test("an answer is final, so a repeated tap or a changed vote cannot alter the recorded agreement", () => {
  const [first, second] = HOUSEHOLD_IDS;
  const agreed = recordAgreementVote(createAgreement(), first, AGREEMENT_VOTE.AGREE);
  assert.equal(recordAgreementVote(agreed, first, AGREEMENT_VOTE.AGREE), agreed);
  assert.equal(recordAgreementVote(agreed, first, AGREEMENT_VOTE.OBJECT), agreed);
  assert.equal(recordAgreementVote(agreed, second, AGREEMENT_VOTE.AGREE).votes[second], AGREEMENT_VOTE.AGREE);
});

test("a unanimous round agrees only after the last household, and unknown or invalid answers are ignored", () => {
  const almost = consultAll(createAgreement(), HOUSEHOLD_IDS.slice(0, -1), AGREEMENT_VOTE.AGREE);
  assert.equal(almost.status, AGREEMENT_STATUS.CONSULTING);
  assert.equal(consultAll(almost, HOUSEHOLD_IDS.slice(-1), AGREEMENT_VOTE.AGREE).status, AGREEMENT_STATUS.AGREED);

  assert.equal(recordAgreementVote(almost, "household-9", AGREEMENT_VOTE.AGREE), almost);
  assert.equal(recordAgreementVote(almost, HOUSEHOLD_IDS.at(-1), "maybe"), almost);
});

test("a Julang is accepted only when every Sajen matches its exact quantity, so shortfalls and excess both block", () => {
  const complete = fillJulang(createJulang());
  assert.equal(validateJulang(complete).valid, true);

  const short = validateJulang(adjustSajen(complete, "tuak", -1));
  assert.equal(short.valid, false);
  assert.deepEqual(short.shortfalls, [{ id: "tuak", required: 1, actual: 0 }]);

  const excess = validateJulang(adjustSajen(complete, "dahang", 1));
  assert.equal(excess.valid, false);
  assert.deepEqual(excess.excesses, [{ id: "dahang", required: 2, actual: 3 }]);
});

test("padi grains and the Julang tray are required even when every Sajen is complete", () => {
  const complete = fillJulang(createJulang());
  assert.equal(validateJulang(setJulangPresence(complete, "padi", false)).missingPadi, true);
  assert.equal(validateJulang(setJulangPresence(complete, "julang", false)).missingJulang, true);
  assert.equal(validateJulang(createJulang()).valid, false);
});

test("one household's complete Sajen set represents all six households", () => {
  const julangs = Object.fromEntries(HOUSEHOLD_IDS.map((id) => [id, createJulang()]));
  julangs["household-4"] = fillJulang(julangs["household-4"]);

  const result = validateOfferings(julangs);
  assert.equal(result.valid, true);
  assert.equal(result.representativeHousehold, "household-4");
  assert.deepEqual(result.completeHouseholds, ["household-4"]);
  assert.deepEqual(result.incompleteHouseholds, HOUSEHOLD_IDS.filter((id) => id !== "household-4"));

  const shortOfRice = { ...julangs, "household-4": adjustSajen(julangs["household-4"], "beras", -1) };
  assert.equal(validateOfferings(shortOfRice).valid, false);
  assert.equal(validateOfferings({}).incompleteHouseholds.length, 6);
});
