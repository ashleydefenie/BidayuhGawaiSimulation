import ritualModel from "../knowledge/gawai-oran.json" with { type: "json" };
import { oranTargetId, validateOfferingSet, FORMATION, SKUUD, STRUCTURES, matchesArrangement } from "../rules/oran-rules.js";

export const DANCE_ROUNDS = 4;
export const STAGES = Object.freeze(Object.fromEntries(
  ritualModel.stages.map((stage) => [stage.key, stage.id])
));

export const STAGE_LIST = ritualModel.stages;
export const STAGE_DETAILS = Object.freeze(Object.fromEntries(
  ritualModel.stages.map((stage) => [stage.id, stage])
));
export const STAGE_TARGETS = Object.freeze(Object.fromEntries(
  ritualModel.stages.map((stage) => [stage.id, stage.requiredTargets])
));

export function createRitualState() {
  return {
    version: 3, stage: STAGES.START, completedStages: [], interactions: {}, eventCompleted: {},
    questions: [], ready: false, scenario: "", reported: false, reassessments: [],
    foodSteps: {}, skuud: false, inventory: [], quantities: {}, authorised: false,
    structures: false, offering: false, platform: false, paadSadisStep: 0,
    formation: false, danceRounds: 0, call: false,
    ajangReady: false, ajangRecipients: [], cleaned: 0, porisDays: 0
  };
}

export function observed(state, stage = state.stage) {
  return state.interactions[stage] ?? [];
}

export function foodReady(state) {
  return ritualModel.foodPreparations.every(food => state.foodSteps[food.id] === food.steps.length);
}

export function omen(state) {
  const location = { snake: "forest-floor", griak: "tree-sounds" }[state.scenario];
  return observed(state, STAGES.NGAWAH).includes(location) ? state.scenario : "";
}

export function eventReady(state) {
  const { stage } = state;
  if (!STAGE_DETAILS[stage].event || state.eventCompleted[stage]) return false;
  switch (stage) {
    case STAGES.STRUCTURE_CONSTRUCTION: return state.authorised;
    case STAGES.GONDANG_OGUONG: return state.formation;
    case STAGES.RITUAL_DANCE: return state.danceRounds < DANCE_ROUNDS;
    case STAGES.FINAL_OFFERING: return state.call && state.danceRounds === DANCE_ROUNDS;
    case STAGES.CLEARING_BORI_ORAN: return state.cleaned === ritualModel.cleanup.length;
    default: return true;
  }
}

export function getStageProgress(state, id = state.stage) {
  const stage = STAGE_DETAILS[id];
  const count = (current, total, name, valid = true) => ({
    current, total, complete: current === total && Boolean(valid), label: current + " of " + total + " " + name
  });
  if (!stage || id === STAGES.START) return count(0, 1, "journeys");
  const seen = stage.requiredTargets.filter(target => observed(state, id).includes(target)).length;
  const event = Number(Boolean(state.eventCompleted[id]));
  switch (id) {
    case STAGES.INTRODUCTION: return count(seen + Number(state.ready), 2, "tasks");
    case STAGES.NGAWAH: return count(seen, 3, "observations", state.scenario === "clear");
    case STAGES.FOOD_PREPARATION:
      return count(ritualModel.foodPreparations.filter(f => state.foodSteps[f.id] === f.steps.length).length, 4, "food stations");
    case STAGES.ITEM_COLLECTION: return count(state.inventory.length, 6, "categories", validateOfferingSet(state.inventory, state.quantities).valid);
    case STAGES.STRUCTURE_CONSTRUCTION: return count(seen + Number(state.structures), stage.requiredTargets.length + 1, "checks", event);
    case STAGES.SACRIFICIAL_OFFERING: return count(event + Number(state.offering), 2, "tasks");
    case STAGES.PAAD_SADIS: return count(state.paadSadisStep, stage.steps.length, "actions");
    case STAGES.GONDANG_OGUONG: return count(Number(state.formation) + event, 2, "tasks");
    case STAGES.RITUAL_DANCE: return count(state.danceRounds, DANCE_ROUNDS, "rounds", event);
    case STAGES.FINAL_OFFERING: return count(Number(state.call) + event, 2, "actions");
    case STAGES.FEASTING: return count(event, 1, "feast");
    case STAGES.AJANG_EXCHANGE: return count(state.ajangRecipients.length, stage.requiredTargets.length, "exchanges");
    case STAGES.CLEARING_BORI_ORAN: return count(state.cleaned + event, ritualModel.cleanup.length + 1, "tasks");
    case STAGES.PORIS_DECLARATION: return count(state.porisDays, 4, "days observed");
    case STAGES.COMPLETED: return count(15, 15, "scenes");
    default: return count(seen, stage.requiredTargets.length, "inspected", !stage.event || event);
  }
}

export function isStageComplete(state, id = state.stage) {
  return getStageProgress(state, id).complete;
}

export function transitionRitual(state, action) {
  const { stage } = state;
  const detail = STAGE_DETAILS[stage];
  const { type, value } = action;
  const id = oranTargetId(action.id);
  const seen = observed(state);
  const target = detail.requiredTargets.includes(id);
  const accept = (patch, message = "") => ({ state: { ...state, ...patch }, changed: true, message });
  const reject = (message = "Complete the current task first.") => ({ state, changed: false, message });
  if ((type === "START" && stage === STAGES.START) || (type === "ADVANCE" && detail.next && isStageComplete(state))) {
    return accept({ stage: detail.next, completedStages: [...state.completedStages, stage] });
  }
  if (type === "INSPECT" && target && !seen.includes(id)) {
    if (detail.event && !state.eventCompleted[stage]) return reject("Watch the elders first.");
    if (stage === STAGES.NGAWAH && (!state.scenario || state.reported)) return reject();
    if (stage === STAGES.PORIS_DECLARATION && ["pakuob", null, "side-path"][state.porisDays] !== id) return reject();
    return accept({ interactions: { ...state.interactions, [stage]: [...seen, id] } });
  }
  if (type === "EVENT" && id === stage && eventReady(state)) {
    const events = { ...state.eventCompleted, [stage]: true };
    if (stage === STAGES.SADIS_PREPARATION && !action.juah) return reject("The elder carries the Juah whenever he moves.");
    if (stage === STAGES.RITUAL_DANCE) {
      if (action.fraction !== 1) return reject("Wait for a full circuit.");
      const danceRounds = state.danceRounds + 1;
      return accept({ danceRounds, eventCompleted: danceRounds === DANCE_ROUNDS ? events : state.eventCompleted });
    }
    if (stage === STAGES.FINAL_OFFERING && oranTargetId(value) !== "bawar") return reject("The final offering belongs on the Bawar.");
    return accept({ eventCompleted: events });
  }
  switch (stage) {
    case STAGES.INTRODUCTION:
      if (!seen.length) break;
      if (type === "ASK" && ritualModel.questions[id] && !state.questions.includes(id)) return accept({ questions: [...state.questions, id] });
      if (type === "YEAR") return value === "major" ? accept({ ready: true }) :
        reject("Poris Oran is held in a farming year when a major year-end Gawia is planned.");
      break;
    case STAGES.NGAWAH:
      if (type === "SCENARIO" && !state.scenario && ["clear", "snake", "griak"].includes(value)) return accept({ scenario: value });
      if (type === "CLEAR_LAND") return reject("Leave the land untouched during Ngawah.");
      if (type === "REPORT" && omen(state) && !state.reported) return accept({ reported: true });
      if (type === "REASSESS" && state.reported) return accept({
        scenario: "clear", interactions: { ...state.interactions, NGAWAH: [] },
        reassessments: [...state.reassessments, state.scenario], reported: false
      });
      break;
    case STAGES.FOOD_PREPARATION: {
      const food = ritualModel.foodPreparations.find(entry => entry.id === id);
      if (type === "FOOD" && food) {
        const index = state.foodSteps[id] ?? 0;
        if (action.step !== index || !food.answers[index]?.includes(value)) return reject(food.description);
        return accept({ foodSteps: { ...state.foodSteps, [id]: index + 1 } });
      }
      if (type === "SKUUD" && foodReady(state) && !state.skuud) return matchesArrangement(SKUUD, value)
        ? accept({ skuud: true }) : reject("Tie unpeeled Pogang to peeled Purut in the middle with Manah leaves.");
      break;
    }
    case STAGES.ITEM_COLLECTION:
      if (type === "COLLECT" && target && seen.includes(id) && !state.inventory.includes(id)) {
        const quantities = { ...state.quantities, [id]: value };
        if (["pogang", "sukoi", "boar", "live-chicken"].includes(id) && (!Number.isInteger(value) || value < 1 || (id === "boar" && value !== 1))) return reject("Check the required quantity.");
        return accept({ inventory: [...state.inventory, id], quantities });
      }
      break;
    case STAGES.STRUCTURE_CONSTRUCTION:
      if (type === "BUILDER") return value === "elders" ? accept({ authorised: true }) : reject("Only the authorised Gawia Elders construct the structures.");
      if (type === "STRUCTURES" && detail.requiredTargets.every(target => seen.includes(target))) return matchesArrangement(STRUCTURES, value)
        ? accept({ structures: true }) : reject("Check the shape, tiers and other name of the Bawar, then count the Tajur poles.");
      break;
    case STAGES.SACRIFICIAL_OFFERING:
      if (type === "PURPOSE" && state.eventCompleted[stage]) return value === "harvest" ? accept({ offering: true }) : reject("The families seek blessings for their paddy harvest.");
      break;
    case STAGES.PAAD_SADIS:
      if (type === "PLATFORM") return oranTargetId(value) === "bawar" ? accept({ platform: true }) : reject("Look for the three-tier offering platform.");
      if (type === "BLESS" && state.platform && action.step === state.paadSadisStep && detail.steps[action.step]) return accept({ paadSadisStep: action.step + 1 });
      break;
    case STAGES.GONDANG_OGUONG:
      if (type === "FORMATION") return matchesArrangement(FORMATION, value) ? accept({ formation: true }) : reject(detail.narrative);
      break;
    case STAGES.FINAL_OFFERING:
      if (type === "CALL" && state.danceRounds === DANCE_ROUNDS && !state.call) return accept({ call: true });
      break;
    case STAGES.AJANG_EXCHANGE:
      if (type === "GIFTS" && state.eventCompleted.FEASTING && state.eventCompleted.FINAL_OFFERING) return accept({ ajangReady: true });
      if (type === "EXCHANGE" && target && state.ajangReady && !state.ajangRecipients.includes(id)) return accept({ ajangRecipients: [...state.ajangRecipients, id] }, "One Ajang given and one received.");
      break;
    case STAGES.CLEARING_BORI_ORAN:
      if (type === "CLEAN" && action.step === state.cleaned && ritualModel.cleanup[action.step]) return accept({ cleaned: state.cleaned + 1 });
      break;
    case STAGES.PORIS_DECLARATION:
      if (type === "DAY" && action.day === state.porisDays + 1 && action.day <= 4) {
        if (action.day === 1 && !seen.includes("pakuob")) return reject("Visit the Pakuob on Gawia day.");
        if (action.day === 2 && value !== "no") return reject("Everyone remains within the Kupuo today.");
        if (action.day === 3 && !seen.includes("side-path")) return reject("Check the alternative route.");
        return accept({ porisDays: action.day });
      }
      break;
  }
  return reject();
}

// Older saves recorded the two names as separate inspections.
export function restoreRitualState(value) {
  if (!value?.interactions || typeof value.interactions !== "object" || Array.isArray(value.interactions)) return null;
  const interactions = {};
  for (const [stage, ids] of Object.entries(value.interactions)) {
    if (!Object.hasOwn(STAGE_TARGETS, stage) || !Array.isArray(ids)) return null;
    interactions[stage] = [...new Set(ids.map(oranTargetId))];
  }
  const restored = { ...value, interactions };
  delete restored.answers; // Older versions paused for a quiz between rounds.
  return isValidSavedState(restored) ? restored : null;
}

export function isValidSavedState(value) {
  if (value?.version !== 3 || !Object.hasOwn(STAGE_DETAILS, value.stage)) return false;
  for (const [key, initial] of Object.entries(createRitualState())) {
    const actual = value[key];
    if (actual == null || typeof actual !== typeof initial || Array.isArray(actual) !== Array.isArray(initial)) return false;
  }
  const prior = STAGE_LIST.slice(0, STAGE_LIST.findIndex(s => s.id === value.stage));
  if (value.completedStages.length !== prior.length || prior.some((s, i) => value.completedStages[i] !== s.id)) return false;
  if (Object.entries(value.interactions).some(([stage, ids]) => !Array.isArray(ids) || ids.some(id => !STAGE_TARGETS[stage]?.includes(id)))) return false;
  if (![value.inventory, value.ajangRecipients].every(ids => new Set(ids).size === ids.length)) return false;
  if (value.inventory.some(id => !ritualModel.requiredItemIds.includes(id)) || value.ajangRecipients.some(id => !STAGE_TARGETS.AJANG_EXCHANGE.includes(id))) return false;
  if (!["", "snake", "griak", "clear"].includes(value.scenario)) return false;
  if (value.questions.some(id => !Number.isInteger(id) || !ritualModel.questions[id])) return false;
  const inRange = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  if (ritualModel.foodPreparations.some(f => !inRange(value.foodSteps[f.id] ?? 0, f.steps.length))) return false;
  if (!inRange(value.danceRounds, DANCE_ROUNDS) ||
    Boolean(value.eventCompleted.RITUAL_DANCE) !== (value.danceRounds === DANCE_ROUNDS)) return false;
  if (![value.porisDays, value.paadSadisStep].every(n => inRange(n, 4)) ||
    !inRange(value.cleaned, ritualModel.cleanup.length)) return false;
  return prior.every(s => s.id === STAGES.START || isStageComplete(value, s.id));
}
