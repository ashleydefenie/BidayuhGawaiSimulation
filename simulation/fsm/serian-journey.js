import {
  AGREEMENT_STATUS,
  AGREEMENT_VOTE,
  JULANG_ITEMS,
  SERIAN_HOUSEHOLDS,
  SERIAN_SAJEN,
  adjustSajen,
  agreementStatusFor,
  createAgreement,
  createJulang,
  recordAgreementVote,
  setJulangPresence,
  validateOfferings
} from "../rules/serian-rules.js";

export const SERIAN_STAGES = Object.freeze([
  { id: 1, key: "ARRIVAL", title: "Arrival at the longhouse" },
  { id: 2, key: "AGREEMENT", title: "Community agreement" },
  { id: 3, key: "REPRESENTATIVES", title: "Household representatives" },
  { id: 4, key: "PREPARATION", title: "Family offering preparation" },
  { id: 5, key: "VERIFICATION", title: "Offering verification" },
  { id: 6, key: "SANGGAR", title: "Sanggar and Tanju Gawai" },
  { id: 7, key: "PROCESSION", title: "Bamboo music and procession" },
  { id: 8, key: "CHICKEN_OFFERING", title: "Chicken offering and Birehe" },
  { id: 9, key: "MAIN_RITUAL", title: "Main ritual" },
  { id: 10, key: "COMPLETION", title: "Completion" }
]);

export const STAGE = Object.freeze(Object.fromEntries(SERIAN_STAGES.map((stage) => [stage.key, stage.id])));

export const SERIAN_OUTCOME = Object.freeze({
  IN_PROGRESS: "in-progress",
  COMPLETE: "complete"
});

const FINAL_STAGE = SERIAN_STAGES.at(-1).id;
const HOUSEHOLD_IDS = SERIAN_HOUSEHOLDS.map((household) => household.id);
const STAGE_IDS = SERIAN_STAGES.map((stage) => stage.id);
const SAJEN_IDS = SERIAN_SAJEN.map((item) => item.id);
const VOTE_VALUES = Object.values(AGREEMENT_VOTE);
const SAVE_VERSION = 1;
const PREPARATION_ONLY = "Julang items can only be arranged during family offering preparation.";

const PROCEED_MESSAGES = Object.freeze({
  [STAGE.AGREEMENT]: "Continue to household preparation."
});

function stageTitle(stageId) {
  return SERIAN_STAGES.find((stage) => stage.id === stageId).title;
}

function result(state, message, changed = true) {
  return { state, changed, message };
}

function markComplete(completedStages, stageId) {
  return completedStages.includes(stageId) ? completedStages : [...completedStages, stageId];
}

export function createSerianJourney() {
  return {
    version: SAVE_VERSION,
    stage: STAGE.ARRIVAL,
    outcome: SERIAN_OUTCOME.IN_PROGRESS,
    completedStages: [],
    agreement: createAgreement(),
    julangs: Object.fromEntries(HOUSEHOLD_IDS.map((id) => [id, createJulang()])),
    sanggarInspected: false
  };
}

function advance(state) {
  if (state.stage === STAGE.AGREEMENT && state.agreement.status === AGREEMENT_STATUS.CONSULTING) {
    return result(state, "Every household must answer before the ceremony can continue.", false);
  }
  if (state.stage === STAGE.AGREEMENT && state.agreement.status === AGREEMENT_STATUS.OBJECTED) {
    return result(state, "An objection means the ceremony cannot take place.", false);
  }
  if (state.stage === STAGE.VERIFICATION) {
    return result(state, "Verify the offerings before the ceremony can continue.", false);
  }
  if (state.stage === STAGE.SANGGAR && !state.sanggarInspected) {
    return result(state, "Inspect the Sanggar before the ceremony can continue.", false);
  }

  const completedStages = markComplete(state.completedStages, state.stage);
  if (state.stage === FINAL_STAGE) {
    return {
      state: { ...state, outcome: SERIAN_OUTCOME.COMPLETE, completedStages },
      changed: true,
      message: "Ceremony complete."
    };
  }

  const next = state.stage + 1;
  return {
    state: { ...state, stage: next, completedStages },
    changed: true,
    message: PROCEED_MESSAGES[state.stage] ?? stageTitle(next)
  };
}

function vote(state, { householdId, vote: answer }) {
  if (state.stage !== STAGE.AGREEMENT) {
    return result(state, "Households answer only during community agreement.", false);
  }
  const agreement = recordAgreementVote(state.agreement, householdId, answer);
  if (agreement === state.agreement) {
    return result(state, "That answer cannot be recorded.", false);
  }
  if (answer === AGREEMENT_VOTE.OBJECT) {
    const label = SERIAN_HOUSEHOLDS.find((household) => household.id === householdId).label;
    return { state: { ...state, agreement }, changed: true, message: `${label} objected. The ceremony cannot take place.` };
  }
  const message = agreement.status === AGREEMENT_STATUS.AGREED ? "All households agree." : "Answer recorded.";
  return { state: { ...state, agreement }, changed: true, message };
}

function updateJulang(state, householdId, update) {
  const julang = state.julangs[householdId];
  if (!julang) return result(state, "Unknown household.", false);
  const next = update(julang);
  if (next === julang) return result(state, "Nothing changed.", false);
  return {
    state: { ...state, julangs: { ...state.julangs, [householdId]: next } },
    changed: true,
    message: "Julang updated."
  };
}

function setPresence(state, { householdId, item, present }) {
  if (state.stage !== STAGE.PREPARATION) return result(state, PREPARATION_ONLY, false);
  return updateJulang(state, householdId, (julang) => setJulangPresence(julang, item, present));
}

function adjustOffering(state, { householdId, sajenId, delta }) {
  if (state.stage !== STAGE.PREPARATION) return result(state, PREPARATION_ONLY, false);
  if (!Number.isInteger(delta)) return result(state, "Offering quantities change by whole numbers.", false);
  return updateJulang(state, householdId, (julang) => adjustSajen(julang, sajenId, delta));
}

function verify(state) {
  if (state.stage !== STAGE.VERIFICATION) {
    return result(state, "Offerings are verified at the verification stage.", false);
  }
  if (!validateOfferings(state.julangs).valid) {
    return {
      state: {
        ...state,
        stage: STAGE.PREPARATION,
        completedStages: state.completedStages.filter((id) => id !== STAGE.PREPARATION)
      },
      changed: true,
      message: "Ceremony cannot begin yet."
    };
  }
  return {
    state: {
      ...state,
      stage: STAGE.SANGGAR,
      completedStages: markComplete(state.completedStages, STAGE.VERIFICATION)
    },
    changed: true,
    message: "Ceremony preparation is ready."
  };
}

function inspectSanggar(state) {
  if (state.stage !== STAGE.SANGGAR) return result(state, "The Sanggar is inspected at its stage.", false);
  if (state.sanggarInspected) return result(state, "The Sanggar has already been inspected.", false);
  return { state: { ...state, sanggarInspected: true }, changed: true, message: "The Sanggar has been inspected." };
}

export function transitionSerianJourney(state, action) {
  if (action.type === "RESTART") {
    if (state.outcome === SERIAN_OUTCOME.IN_PROGRESS) {
      return result(state, "The ceremony is already in progress.", false);
    }
    return { state: createSerianJourney(), changed: true, message: stageTitle(STAGE.ARRIVAL) };
  }
  if (state.outcome !== SERIAN_OUTCOME.IN_PROGRESS) {
    return result(state, "The ceremony has ended. Restart to play again.", false);
  }

  switch (action.type) {
    case "ADVANCE": return advance(state);
    case "VOTE": return vote(state, action);
    case "SET_PRESENCE": return setPresence(state, action);
    case "ADJUST_SAJEN": return adjustOffering(state, action);
    case "VERIFY": return verify(state);
    case "INSPECT_SANGGAR": return inspectSanggar(state);
    default: return result(state, "That action is not available in the current ceremony stage.", false);
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(value, keys) {
  const actual = isPlainObject(value) ? Object.keys(value) : [];
  return actual.length === keys.length && keys.every((key) => actual.includes(key));
}

function isValidJulang(julang) {
  return isPlainObject(julang)
    && hasExactKeys(julang.presence, JULANG_ITEMS)
    && hasExactKeys(julang.sajen, SAJEN_IDS)
    && JULANG_ITEMS.every((item) => typeof julang.presence[item] === "boolean")
    && SAJEN_IDS.every((id) => Number.isInteger(julang.sajen[id]) && julang.sajen[id] >= 0);
}

function isUnpacked(julang) {
  return JULANG_ITEMS.every((item) => julang.presence[item] === false)
    && SAJEN_IDS.every((id) => julang.sajen[id] === 0);
}

function isValidJulangs(julangs, stage) {
  if (!hasExactKeys(julangs, HOUSEHOLD_IDS) || !HOUSEHOLD_IDS.every((id) => isValidJulang(julangs[id]))) return false;
  return stage >= STAGE.PREPARATION || HOUSEHOLD_IDS.every((id) => isUnpacked(julangs[id]));
}

function isValidAgreement(agreement, stage) {
  if (!isPlainObject(agreement) || !isPlainObject(agreement.votes)) return false;
  const { votes } = agreement;
  const voteIds = Object.keys(votes);
  if (!voteIds.every((id) => HOUSEHOLD_IDS.includes(id) && VOTE_VALUES.includes(votes[id]))) return false;
  if (agreement.status !== agreementStatusFor(votes)) return false;
  if (stage === STAGE.ARRIVAL) return voteIds.length === 0;
  return stage === STAGE.AGREEMENT || voteIds.length === HOUSEHOLD_IDS.length;
}

export function isValidSerianSave(save) {
  if (!isPlainObject(save) || save.version !== SAVE_VERSION) return false;
  const { stage, outcome, completedStages, agreement, julangs, sanggarInspected } = save;
  // Finished runs are never saved, so a restored save always resumes play.
  if (!STAGE_IDS.includes(stage) || outcome !== SERIAN_OUTCOME.IN_PROGRESS) return false;
  if (!Array.isArray(completedStages) || completedStages.length !== stage - 1) return false;
  if (!completedStages.every((id, index) => id === index + 1)) return false;
  if (typeof sanggarInspected !== "boolean") return false;
  if (!isValidAgreement(agreement, stage) || !isValidJulangs(julangs, stage)) return false;
  if (sanggarInspected && stage < STAGE.SANGGAR) return false;
  if (stage > STAGE.SANGGAR && !sanggarInspected) return false;
  return stage < STAGE.SANGGAR || validateOfferings(julangs).valid;
}

export function parseSerianSave(raw) {
  if (typeof raw !== "string") return null;
  try {
    const save = JSON.parse(raw);
    return isValidSerianSave(save) ? save : null;
  } catch {
    return null;
  }
}
