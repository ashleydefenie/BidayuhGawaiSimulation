import serianKnowledge from "../knowledge/gawai-mparing-sawa.json" with { type: "json" };

export const SERIAN_HOUSEHOLDS = Object.freeze(serianKnowledge.households.map((household) => Object.freeze(household)));
export const SERIAN_SAJEN = Object.freeze(serianKnowledge.sajen.map((item) => Object.freeze(item)));
export const SERIAN_GLOSSARY = Object.freeze(serianKnowledge.glossary.map((entry) => Object.freeze({
  term: entry.term,
  meaning: entry.meaning
})));

// The knowledge file records that no exact quantity is supplied for either item.
export const JULANG_ITEMS = Object.freeze(serianKnowledge.requiredPresenceItems.map((item) => item.id));

export const AGREEMENT_STATUS = Object.freeze({
  CONSULTING: "consulting",
  AGREED: "agreed",
  OBJECTED: "objected"
});

export const AGREEMENT_VOTE = Object.freeze({
  AGREE: "agree",
  OBJECT: "object"
});

const HOUSEHOLD_IDS = SERIAN_HOUSEHOLDS.map((household) => household.id);
const SAJEN_IDS = new Set(SERIAN_SAJEN.map((item) => item.id));
const VOTE_VALUES = Object.values(AGREEMENT_VOTE);

export function createAgreement() {
  return { status: AGREEMENT_STATUS.CONSULTING, votes: {} };
}

// Status changes only when every household has answered. One objection makes it OBJECTED, which keeps the ceremony from progressing.
export function agreementStatusFor(votes) {
  if (!HOUSEHOLD_IDS.every((id) => votes[id] !== undefined)) return AGREEMENT_STATUS.CONSULTING;
  return HOUSEHOLD_IDS.every((id) => votes[id] === AGREEMENT_VOTE.AGREE)
    ? AGREEMENT_STATUS.AGREED
    : AGREEMENT_STATUS.OBJECTED;
}

export function recordAgreementVote(agreement, householdId, vote) {
  if (!HOUSEHOLD_IDS.includes(householdId) || !VOTE_VALUES.includes(vote)) return agreement;
  if (agreement.votes[householdId] !== undefined) return agreement;

  const votes = { ...agreement.votes, [householdId]: vote };
  return { status: agreementStatusFor(votes), votes };
}

export function createJulang() {
  return {
    presence: { julang: false, padi: false },
    sajen: Object.fromEntries(SERIAN_SAJEN.map((item) => [item.id, 0]))
  };
}

export function adjustSajen(julang, sajenId, delta) {
  if (!SAJEN_IDS.has(sajenId)) return julang;
  const current = julang.sajen[sajenId] ?? 0;
  const next = Math.max(0, current + delta);
  if (next === current) return julang;
  return { ...julang, sajen: { ...julang.sajen, [sajenId]: next } };
}

export function setJulangPresence(julang, item, present) {
  if (!JULANG_ITEMS.includes(item)) return julang;
  return { ...julang, presence: { ...julang.presence, [item]: Boolean(present) } };
}

export function validateJulang(julang) {
  const shortfalls = [];
  const excesses = [];
  for (const { id, quantity } of SERIAN_SAJEN) {
    const actual = julang.sajen[id] ?? 0;
    if (actual < quantity) shortfalls.push({ id, required: quantity, actual });
    if (actual > quantity) excesses.push({ id, required: quantity, actual });
  }
  const missingJulang = !julang.presence.julang;
  const missingPadi = !julang.presence.padi;
  return {
    valid: shortfalls.length === 0 && excesses.length === 0 && !missingJulang && !missingPadi,
    shortfalls,
    excesses,
    missingJulang,
    missingPadi
  };
}

export function validateOfferings(julangsByHousehold = {}) {
  const completeHouseholds = HOUSEHOLD_IDS.filter((id) => {
    const julang = julangsByHousehold[id];
    return julang && validateJulang(julang).valid;
  });
  const incompleteHouseholds = HOUSEHOLD_IDS.filter((id) => !completeHouseholds.includes(id));
  return {
    valid: completeHouseholds.length > 0,
    representativeHousehold: completeHouseholds[0] ?? null,
    completeHouseholds,
    incompleteHouseholds
  };
}
