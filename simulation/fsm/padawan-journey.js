import { PADAWAN_KNOWLEDGE, PADAWAN_PREPARATION_ITEMS, PADAWAN_TIMING, validatePanggahReadiness } from "../rules/padawan-rules.js";

export const PADAWAN_STAGE = Object.freeze(Object.fromEntries(
  PADAWAN_KNOWLEDGE.stages.map(({ id }) => [id.replaceAll("-", "_").toUpperCase(), id])
));

export const PADAWAN_STAGES = Object.freeze(PADAWAN_KNOWLEDGE.stages.map((stage) => Object.freeze({
  id: stage.id,
  title: stage.title,
  target: stage.target,
  objective: stage.objective,
  narrative: stage.narrative,
  requiredTargets: Object.freeze([...stage.requiredTargets]),
  event: stage.event ?? null,
  next: stage.next
})));

export function createPadawanJourney() {
  return {
    started: false,
    stage: PADAWAN_STAGE.ARRIVAL,
    visited: [],
    inspectedItems: [],
    processionComplete: false,
    ceremonyObserved: false,
    perihDay: 0,
    beganSandekObserved: false,
    dukunPantangRead: false,
    biyaComplete: false,
    pakBiyaComplete: false,
    complete: false,
    readiness: null
  };
}

function reject(state, message) {
  return { state, changed: false, message };
}

function currentStage(state) {
  return PADAWAN_STAGES.find((stage) => stage.id === state.stage);
}

function hasRequiredTargets(state, stage) {
  return stage.requiredTargets.every((id) => state.visited.includes(id));
}

function canAdvance(state, stage) {
  if (!stage || state.stage === PADAWAN_STAGE.COMPLETE) return false;
  switch (stage.event) {
    case "procession-complete": return state.processionComplete;
    case "ceremony-observed": return state.ceremonyObserved;
    case "perih-restrictions-complete": return state.perihDay >= PADAWAN_TIMING.perihDurationDays && state.beganSandekObserved && state.dukunPantangRead;
    case "biya-complete": return state.biyaComplete;
    case "pak-biya-complete": return state.pakBiyaComplete;
    default:
      if (state.stage === PADAWAN_STAGE.PREPARATION) {
        return stage.requiredTargets.length === PADAWAN_PREPARATION_ITEMS.length
          && PADAWAN_PREPARATION_ITEMS.every((item) => state.inspectedItems.includes(item.id));
      }
      return hasRequiredTargets(state, stage);
  }
}

function advance(state, stage) {
  const next = PADAWAN_STAGES.find((candidate) => candidate.id === stage.next);
  if (!next) return state;
  return { ...state, stage: next.id, complete: next.id === PADAWAN_STAGE.COMPLETE };
}

export function transitionPadawanJourney(state, action) {
  if (action.type === "RESET") return { state: createPadawanJourney(), changed: true, message: "Journey reset." };

  if (action.type === "BEGIN") {
    if (state.started) return reject(state, "The journey has already started. Reset before beginning again.");
    const readiness = validatePanggahReadiness(action.readiness);
    if (!readiness.allowed) {
      return { state: { ...state, readiness }, changed: false, message: readiness.reasons.join(" · ") };
    }
    return {
      state: { ...createPadawanJourney(), started: true, readiness },
      changed: true,
      message: "Gawai Panggah readiness requirements are satisfied."
    };
  }

  if (!state.started || state.complete) return reject(state, "The journey is not active.");
  const stage = currentStage(state);

  if (action.type === "VISIT") {
    if (!stage?.requiredTargets.includes(action.id) || stage.id === PADAWAN_STAGE.PREPARATION) {
      return reject(state, "That location is not a learning target for the current stage.");
    }
    if (state.visited.includes(action.id)) return reject(state, "This learning location is already recorded.");
    return {
      state: { ...state, visited: [...state.visited, action.id] },
      changed: true,
      message: `Learned about ${action.label ?? action.id}.`
    };
  }

  if (action.type === "INSPECT_ITEM") {
    if (state.stage !== PADAWAN_STAGE.PREPARATION || !stage.requiredTargets.includes(action.id)) {
      return reject(state, "That material is not part of the current preparation stage.");
    }
    if (state.inspectedItems.includes(action.id)) return reject(state, "This material is already on the checklist.");
    return {
      state: { ...state, inspectedItems: [...state.inspectedItems, action.id] },
      changed: true,
      message: `${action.label ?? action.id} added to the checklist.`
    };
  }

  if (action.type === "PROCESSION_COMPLETE" && stage.event === "procession-complete") {
    if (state.processionComplete) return reject(state, "The return procession is already complete.");
    return { state: { ...state, processionComplete: true }, changed: true, message: "The dukun have reached Panggah." };
  }
  if (action.type === "OBSERVE_CEREMONY" && stage.event === "ceremony-observed") {
    if (state.ceremonyObserved) return reject(state, "The ceremony transition is already complete.");
    return { state: { ...state, ceremonyObserved: true }, changed: true, message: "The respectful off-screen transition is complete." };
  }
  if (action.type === "PERIH_DAY" && stage.event === "perih-restrictions-complete") {
    if (state.perihDay >= PADAWAN_TIMING.perihDurationDays) return reject(state, `All ${PADAWAN_TIMING.perihDurationDays} days of Perih have been observed.`);
    const perihDay = state.perihDay + 1;
    return { state: { ...state, perihDay }, changed: true, message: `Perih day ${perihDay} of ${PADAWAN_TIMING.perihDurationDays}.` };
  }
  if (action.type === "OBSERVE_BEGAN_SANDEK" && stage.event === "perih-restrictions-complete") {
    if (state.perihDay < 1) return reject(state, "Began Sandek is observed during Perih, after the first Perih day begins.");
    if (state.beganSandekObserved) return reject(state, "Began Sandek has already been observed.");
    return { state: { ...state, beganSandekObserved: true }, changed: true, message: "Began Sandek was observed from inside the permitted residential area." };
  }
  if (action.type === "READ_DUKUN_PANTANG" && stage.event === "perih-restrictions-complete") {
    if (state.dukunPantangRead) return reject(state, "Dukun Pantang information has already been reviewed.");
    return { state: { ...state, dukunPantangRead: true }, changed: true, message: "Dukun Pantang information reviewed." };
  }
  if (action.type === "BIYA_COMPLETE" && stage.event === "biya-complete") {
    if (state.biyaComplete) return reject(state, "Biya is already complete.");
    return { state: { ...state, biyaComplete: true }, changed: true, message: "Biya marks the end of the taboo period." };
  }
  if (action.type === "PAK_BIYA_COMPLETE" && stage.event === "pak-biya-complete") {
    if (state.pakBiyaComplete) return reject(state, "Pak Biya observation is already complete.");
    return { state: { ...state, pakBiyaComplete: true }, changed: true, message: "Pak Biya observation complete." };
  }
  if (action.type === "ADVANCE") {
    if (!canAdvance(state, stage)) return reject(state, "Complete this stage's learning objective before continuing.");
    return { state: advance(state, stage), changed: true, message: "Journey stage advanced." };
  }
  return reject(state, "That action is not available at this stage.");
}
