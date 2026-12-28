import {
  PADAWAN_KNOWLEDGE as story, PADAWAN_DECOYS, PADAWAN_TIMING,
  validatePanggahReadiness, hasAllPanggahMaterials, isPerihActive
} from "../rules/padawan-rules.js";

export const PADAWAN_STAGES = story.stages;
export const PADAWAN_STAGE = Object.freeze(Object.fromEntries(
  story.stages.map(({ id }) => [id.replaceAll("-", "_").toUpperCase(), id])
));
const S = PADAWAN_STAGE;
const stages = new Map(story.stages.map(stage => [stage.id, stage]));
const add = (list, id) => list.includes(id) ? list : [...list, id];

export const PERIH_DAYS = [
  { action: "leave-house", question: "You reach the doorway. Will you step outside?", allow: "Leave the house", refuse: "Stay inside" },
  { action: "visitor-enter-village", question: "A visitor is waiting. What should the family say?", allow: "Welcome them in", refuse: "Ask them to wait until Biya" },
  { action: "bathe-in-river", question: "You hear the river. May you go there to bathe?", allow: "Yes", refuse: "No" },
  { action: "leave-village", question: "A villager wants to visit another village. When can they go?", allow: "Today", refuse: "After Biya" }
];

export function createPadawanJourney() {
  return {
    stage: S.START, stageVisits: [], visited: [], answers: [], readiness: null,
    inspectedItems: [], collectedItems: [], taboos: [], gunaOffering: false,
    processionComplete: false, ceremonyObserved: false, perihActive: false,
    perihDay: 0, daysCompleted: 0, beganSandekObserved: false, biyaComplete: false,
    pakBiyaComplete: false, reflectionRead: false, complete: false
  };
}

export function pendingTargets(state) {
  const targets = stages.get(state.stage).requiredTargets;
  if (state.stage === S.ITEM_COLLECTION) return targets.filter(id => !state.collectedItems.includes(id));
  return targets.slice(state.stageVisits.length);
}

export function transitionPadawanJourney(state, action) {
  const { stage } = state;
  const { type, id } = action;
  const current = stages.get(stage);
  const reject = (message = current.objective) => ({ state, changed: false, message });
  const update = (patch, message = "") => ({ state: { ...state, ...patch }, changed: true, message });
  const next = (patch = {}) => update({
    ...patch, stage: current.next, stageVisits: [], complete: current.next === S.COMPLETED,
    perihActive: isPerihActive(current.next),
    perihDay: current.next === S.PERIH_START ? 1 : state.perihDay
  });

  if (stage === S.START && type === "BEGIN") return next();
  if (stage === S.COMPLETED || stage === S.START) return reject();

  if (stage === S.ITEM_COLLECTION) {
    if (type === "ADVANCE") return hasAllPanggahMaterials(state.collectedItems)
      ? next() : reject("Find all twelve materials before you meet the Dukun.");
    const item = story.materials.find(item => item.id === id);
    const decoy = PADAWAN_DECOYS.find(item => item.id === id);
    if (!item && !decoy) return reject();
    if (state.collectedItems.includes(id)) return reject("You have already collected this material.");
    if (type === "INSPECT_ITEM") {
      return update({ inspectedItems: add(state.inspectedItems, id) }, (item ?? decoy).description);
    }
    if (type !== "COLLECT_ITEM" || !state.inspectedItems.includes(id)) return reject("Inspect this material first.");
    if (decoy) return reject(decoy.description);
    return update({ collectedItems: add(state.collectedItems, id) }, item.name + " added to the preparation mat.");
  }

  const pending = pendingTargets(state);
  if (pending.length) {
    if (type !== "VISIT" || id !== pending[0]) return reject();
    const visits = { stageVisits: add(state.stageVisits, id), visited: add(state.visited, id) };
    if (stage === S.INTRODUCTION) return next({ visited: visits.visited });
    return update(visits, story.interactables.find(target => target.id === id).description);
  }

  switch (stage) {
    case S.ELDER_INTRODUCTION: {
      const question = story.elderQuestions.find(q => q.id === id);
      if (type === "ASK" && question) return update({ answers: add(state.answers, id) }, question.description);
      if (type === "ADVANCE" && state.answers.length === story.elderQuestions.length) return next();
      break;
    }
    case S.RITUAL_READINESS: {
      if (type !== "CHECK_READINESS") break;
      const result = validatePanggahReadiness(action.input);
      if (!result.allowed) return reject(result.reasons.join(". ") + ".");
      return next({ readiness: { ...action.input } });
    }
    case S.DUKUN_TABOO_TRAINING: {
      const rule = story.pantang[state.taboos.length];
      if (!rule && type === "ADVANCE") return next();
      if (type !== "TABOO_CHOICE" || id !== rule?.action || !rule) break;
      if (action.allow !== rule.allowed) return reject(rule.description);
      return update({ taboos: add(state.taboos, id) }, rule.description);
    }
    case S.PREPARATION_VALIDATION:
      if (type === "ADVANCE" && state.readiness && validatePanggahReadiness(state.readiness).allowed
        && hasAllPanggahMaterials(state.collectedItems) && state.taboos.length === story.pantang.length) return next();
      break;
    case S.GUNA_OFFERING:
      if (type === "OBSERVE_GUNA") return update({ gunaOffering: true });
      if (type === "ADVANCE" && state.gunaOffering) return next();
      break;
    case S.SEBBANG_SARANG_PROCESSION:
      if (type === "PROCESSION_COMPLETE" && state.gunaOffering && action.entered === true) {
        return next({ processionComplete: true });
      }
      break;
    case S.PANGGAH_ENTRY:
      if (type === "ADVANCE" && state.gunaOffering && state.processionComplete) return next();
      break;
    case S.SYMBOLIC_CEREMONY:
      if (type === "OBSERVE_CEREMONY" && state.processionComplete) return update({ ceremonyObserved: true });
      if (type === "ADVANCE" && state.ceremonyObserved) return next();
      break;
    case S.PERIH_RESTRICTIONS: {
      const day = PERIH_DAYS[state.daysCompleted];
      if (!day && type === "ADVANCE" && state.perihActive) return next();
      if (!day || type !== "PERIH_CHOICE" || id !== day.action || !state.perihActive) break;
      const rule = story.villageRestrictions.find(entry => entry.action === id);
      if (action.allow !== rule.allowed) return reject(rule.description);
      const daysCompleted = state.daysCompleted + 1;
      return update({ daysCompleted, perihDay: Math.min(daysCompleted + 1, PADAWAN_TIMING.perihDurationDays) }, rule.description);
    }
    case S.BEGAN_SANDEK:
      if (type === "OBSERVE_BEGAN_SANDEK" && state.perihActive && state.daysCompleted === PADAWAN_TIMING.perihDurationDays) {
        return next({ beganSandekObserved: true });
      }
      break;
    case S.BIYA:
      if (type === "ADVANCE" && state.beganSandekObserved && !state.perihActive) return next({ biyaComplete: true });
      break;
    case S.PAK_BIYA:
      if (type !== "PAK_BIYA_ANSWER" || !state.biyaComplete) break;
      if (id !== "sebbang-sarang") return reject("Sebbang Berkit is for entertainment at Pak Biya. Think back to the return from Guna.");
      return next({ pakBiyaComplete: true });
    case S.NYARUOK:
      if (type === "ADVANCE" && state.pakBiyaComplete) return next();
      break;
    case S.HISTORICAL_REFLECTION:
      if (type === "REFLECT") return update({ reflectionRead: true });
      if (type === "ADVANCE" && state.reflectionRead) return next();
      break;
    case S.VILLAGE_EXPLORATION:
    case S.JOURNEY_TO_GUNA:
    case S.PERIH_START:
      if (type === "ADVANCE") return next();
  }
  return reject();
}
