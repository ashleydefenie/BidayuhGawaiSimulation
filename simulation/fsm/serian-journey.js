import knowledge from "../knowledge/gawai-mparing-sawa.json" with { type: "json" };
import {
  FOODS, MIPIS, QUESTIONS, VESSELS, canFinishDance, hasAll, paddyHint, validateHousehold
} from "../rules/serian-rules.js";

export const SERIAN_STAGES = knowledge.stages;
export const STAGE = Object.freeze(Object.fromEntries(SERIAN_STAGES.map(({ key, id }) => [key, id])));
export const SERIAN_OUTCOME = Object.freeze({ IN_PROGRESS: "in-progress", COMPLETE: "complete" });
const SAVE_VERSION = 2;

export function createSerianJourney() {
  return {
    version: SAVE_VERSION, stage: STAGE.START, outcome: SERIAN_OUTCOME.IN_PROGRESS,
    completedStages: [], answers: [], representative: false, vessel: null, seeds: false,
    placed: false, foods: [], notesRead: false, reviewed: false, sanggarInspected: false,
    called: false, invited: false, bireheInspected: false, presented: false,
    inCircle: false, danced: false, witnessed: []
  };
}

export function transitionSerianJourney(state, action) {
  const { stage } = state;
  const { type, id } = action;
  const reject = (message) => ({ state, message, changed: false });
  const update = (fields, message = "") => ({ state: { ...state, ...fields }, message, changed: true });
  const advance = (fields = {}, message = "") => {
    const next = stage + 1;
    const complete = next === STAGE.COMPLETED;
    return update({
      ...fields, stage: next,
      completedStages: [...state.completedStages, stage, ...(complete ? [next] : [])],
      outcome: complete ? SERIAN_OUTCOME.COMPLETE : SERIAN_OUTCOME.IN_PROGRESS
    }, message);
  };

  if (type === "RESTART") return update(createSerianJourney());
  if (stage === STAGE.COMPLETED) return reject("Replay to represent your family again.");
  if (type === "PRESENT_BIREHE" && !state.invited) return reject("Wait for the Tua Gawai to invite the unseen guests during Tabur.");
  switch (stage) {
    case STAGE.START:
      if (type === "START") return advance();
      break;
    case STAGE.INTRODUCTION:
      if (type === "SPEAK_TO_ELDER") return advance();
      break;
    case STAGE.HOUSEHOLD_REPRESENTATIVE:
      if (type === "ASK" && QUESTIONS.some((item) => item.id === id) && !state.answers.includes(id)) {
        return update({ answers: [...state.answers, id] });
      }
      if (type === "ACCEPT_ROLE" && hasAll(QUESTIONS, state.answers)) return advance({ representative: true });
      return reject("Ask all three questions and agree to represent your household.");
    case STAGE.LONGHOUSE_EXPLORATION:
      if (type === "FIND_MAT" && state.representative) return advance();
      break;
    case STAGE.PADDY_PREPARATION:
      if (id === "beras") return reject("Beras is uncooked rice. Find Biji Padi, the golden paddy seeds, for your tray.");
      if (type === "SELECT_VESSEL") {
        if (!VESSELS.includes(id)) return reject("An ordinary plate won’t hold our offering. Choose a Julang or Tampi.");
        if (state.vessel !== id && !state.placed) return update({ vessel: id }, paddyHint({ ...state, vessel: id }));
      }
      if (type === "COLLECT_SEEDS" && id === "padi" && state.vessel && !state.seeds) return update({ seeds: true });
      if (type === "PLACE_SEEDS" && VESSELS.includes(state.vessel) && state.seeds) return advance({ placed: true });
      return reject(paddyHint(state));
    case STAGE.SAJEN_EXPLORATION:
      if (type === "IDENTIFY" && FOODS.some((entry) => entry.id === id) && !state.foods.includes(id)) {
        return update({ foods: [...state.foods, id] });
      }
      if (type === "READ_NOTES" && !state.notesRead) return update({ notesRead: true });
      if (type === "FINISH_GALLERY" && validateHousehold(state).valid) return advance();
      return reject(validateHousehold(state).message);
    case STAGE.HOUSEHOLD_VALIDATION: {
      const review = validateHousehold(state);
      if (!review.valid) return reject(review.message);
      if (type === "REVIEW") return advance({ reviewed: true }, review.message);
      return reject("Review your tray with your elder before joining the gathering.");
    }
    case STAGE.SANGGAR_DISCOVERY:
      if (type === "INSPECT_SANGGAR" && state.reviewed) return advance({ sanggarInspected: true });
      return reject("Inspect the Sanggar on the Tanju Gawai first.");
    case STAGE.BAMBOO_WELCOME:
      if (type === "GUESTS_ARRIVED" && state.sanggarInspected) return advance();
      break;
    case STAGE.TRADITIONAL_PROCESSION:
      if (type === "WELCOME_CALL" && !state.called) return update({ called: true }, "TRA TRAAA!!");
      if (type === "PROCESSION_COMPLETE" && state.called) return advance();
      return reject(state.called ? "Follow the performers to the ceremonial area." : "Join the welcoming call at the entrance.");
    case STAGE.CEREMONIAL_SACRIFICE:
      if (type === "SACRIFICE_OBSERVED") return advance();
      break;
    case STAGE.TABUR_CEREMONY:
      if (type === "TABUR_OBSERVED") return advance({ invited: true });
      break;
    case STAGE.BIREHE_CEREMONY:
      if (type === "INSPECT_BIREHE" && !state.bireheInspected) return update({ bireheInspected: true });
      if (type === "PRESENT_BIREHE" && state.bireheInspected && !state.presented) return update({ presented: true });
      if (type === "ANSWER_BIREHE" && state.presented && state.invited) {
        return id === "unseen" ? advance({}, "Correct! Birehe is served to the unseen guests invited during Tabur.")
          : reject("Think back to Tabur. Who did the Tua Gawai invite?");
      }
      return reject("Inspect the porridge and watch its presentation first.");
    case STAGE.CIRCLE_FORMATION:
      if (type === "JOIN_CIRCLE") return advance({ inCircle: true });
      break;
    case STAGE.COMMUNITY_DANCE:
      if (type === "FORMATION" && typeof action.inside === "boolean" && state.inCircle !== action.inside) {
        return update({ inCircle: action.inside }, action.inside ? "You are moving with the community again." : "Return to the circle around the Sanggar.");
      }
      if (!state.inCircle) return reject("Return to the circle around the Sanggar.");
      if (type === "WITNESS_MIPIS" && MIPIS.includes(id) && !state.witnessed.includes(id)) {
        return update({ danced: true, witnessed: [...state.witnessed, id] });
      }
      if (type === "DANCE_COMPLETE" && canFinishDance(state)) return advance();
      return reject("Stay with the villagers to witness both Mipis ceremonies.");
    case STAGE.CLOSING_REFLECTION:
      if (type === "FINISH_REFLECTION" && canFinishDance(state)) return advance();
      break;
  }
  return reject(SERIAN_STAGES[stage - 1].objective);
}

// Validate partial discoveries as well as each completed milestone. An older
// six-household run has no equivalent progress in the representative's story.
export function isValidSerianSave(save) {
  if (!save || save.version !== SAVE_VERSION || save.outcome !== SERIAN_OUTCOME.IN_PROGRESS) return false;
  const { stage, completedStages, vessel, seeds, foods, notesRead, presented, bireheInspected, witnessed } = save;
  if (!Number.isInteger(stage) || stage <= STAGE.START || stage >= STAGE.COMPLETED) return false;
  if (!Array.isArray(completedStages) || completedStages.length !== stage - 1 || !completedStages.every((id, i) => id === i + 1)) return false;
  const validList = (ids, allowed, from) => Array.isArray(ids) && new Set(ids).size === ids.length
    && ids.every((id) => allowed.includes(id)) && (stage >= from || !ids.length);
  if (!validList(save.answers, QUESTIONS.map((q) => q.id), STAGE.HOUSEHOLD_REPRESENTATIVE)
    || !validList(foods, FOODS.map((food) => food.id), STAGE.SAJEN_EXPLORATION)
    || !validList(witnessed, MIPIS, STAGE.COMMUNITY_DANCE)) return false;
  const flags = ["representative", "seeds", "placed", "notesRead", "reviewed", "sanggarInspected", "called",
    "invited", "bireheInspected", "presented", "inCircle", "danced"];
  if (!flags.every((flag) => typeof save[flag] === "boolean")) return false;
  if (save.representative !== (stage > STAGE.HOUSEHOLD_REPRESENTATIVE) || save.representative && !hasAll(QUESTIONS, save.answers)) return false;
  if (vessel !== null && (!VESSELS.includes(vessel) || stage < STAGE.PADDY_PREPARATION)) return false;
  if (seeds && !vessel || save.placed !== (stage > STAGE.PADDY_PREPARATION) || save.placed && !seeds) return false;
  if (notesRead && stage < STAGE.SAJEN_EXPLORATION || stage > STAGE.SAJEN_EXPLORATION && !validateHousehold(save).valid) return false;
  if (save.reviewed !== (stage > STAGE.HOUSEHOLD_VALIDATION) || save.sanggarInspected !== (stage > STAGE.SANGGAR_DISCOVERY)) return false;
  if (stage !== STAGE.TRADITIONAL_PROCESSION && save.called !== (stage > STAGE.TRADITIONAL_PROCESSION)) return false;
  if (save.invited !== (stage > STAGE.TABUR_CEREMONY) || presented && !bireheInspected) return false;
  if (stage < STAGE.BIREHE_CEREMONY && bireheInspected || stage > STAGE.BIREHE_CEREMONY && !presented) return false;
  if (save.danced !== Boolean(witnessed.length) || stage < STAGE.COMMUNITY_DANCE && save.inCircle) return false;
  return stage <= STAGE.COMMUNITY_DANCE || canFinishDance(save);
}

export function parseSerianSave(raw) {
  try {
    const save = JSON.parse(raw);
    return isValidSerianSave(save) ? save : null;
  } catch {
    return null;
  }
}
