export const SERIAN_HOUSEHOLDS = Object.freeze(
  Array.from({ length: 6 }, (_, index) => Object.freeze({
    id: `household-${index + 1}`,
    label: `Household ${index + 1}`
  }))
);

export const SERIAN_SAJEN = Object.freeze([
  {
    id: "telur-ayam",
    name: "Telur ayam",
    quantity: 1,
    unit: "biji",
    description: "Cooked chicken egg"
  },
  {
    id: "dahang",
    name: "Dahang",
    quantity: 2,
    unit: "ketul",
    description: "Pekasam ikan"
  },
  {
    id: "kuih-sekepeng",
    name: "Kuih Sekepeng",
    quantity: 5,
    unit: "keping kecil",
    description: "Wheat flour, water and sugar, cooked using minyak engkabang or margarine"
  },
  {
    id: "tembakau",
    name: "Tembakau",
    quantity: 1,
    unit: "gulung",
    description: "Tobacco"
  },
  {
    // The spec does not yet confirm what Rokok dan Apung contains.
    id: "rokok-dan-apung",
    name: "Rokok dan Apung",
    quantity: 1,
    unit: "gulung",
    description: "Cigarettes and Apong"
  },
  {
    id: "pangkang",
    name: "Pangkang",
    quantity: 1,
    unit: "kerat",
    description: "Glutinous rice"
  },
  {
    id: "tuak",
    name: "Tuak",
    quantity: 1,
    unit: "cawan",
    description: "Fermented rice drink"
  },
  {
    id: "sagon",
    name: "Sagon",
    quantity: 1,
    unit: "sudu kecil",
    description: "Santan atau kelapa kering"
  },
  {
    id: "beras",
    name: "Beras",
    quantity: 1,
    unit: "mangkuk",
    description: "Rice"
  },
  {
    id: "sungkoi-bungkus",
    name: "Sungkoi bungkus",
    quantity: 1,
    unit: "bungkus",
    description: "Wrapped rice"
  },
  {
    id: "asaam",
    name: "Asaam",
    quantity: 1,
    unit: "bungkus",
    description: "Rice cooked together with chicken inside bamboo"
  }
]);

export const SERIAN_GLOSSARY = Object.freeze([
  { term: "Julang", meaning: "Brass tray" },
  { term: "Sajen", meaning: "Materials or elements used as offerings" },
  { term: "Tua Gawai", meaning: "Gawai leader" },
  { term: "Dahang", meaning: "Pekasam ikan" },
  { term: "Sekepeng", meaning: "Snack made from wheat flour, water and sugar, cooked using minyak engkabang or margarine" },
  { term: "Daun Apung", meaning: "Apong leaf" },
  { term: "Tuak", meaning: "Fermented rice drink" },
  { term: "Sagon", meaning: "Coconut milk or dried coconut" },
  { term: "Sungkoi bungkus", meaning: "Wrapped rice" },
  { term: "Asaam", meaning: "Rice cooked together with chicken inside bamboo" }
]);

// The spec gives no quantity for padi or the Julang, so both are presence checks.
export const JULANG_ITEMS = Object.freeze(["julang", "padi"]);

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
