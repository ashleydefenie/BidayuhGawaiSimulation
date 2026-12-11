import ritualModel from "../knowledge/gawai-oran.json" with { type: "json" };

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
    version: 2,
    stage: STAGES.START,
    interactions: {},
    inventory: [],
    foodSteps: {},
    eventCompleted: {},
    paadSadisStep: 0,
    danceRounds: 0,
    ajangRecipients: [],
    completedStages: []
  };
}

export function getStageProgress(state, stageId = state.stage) {
  const stage = STAGE_DETAILS[stageId];
  if (!stage) return { current: 0, total: 1, complete: false, label: "Unknown stage" };

  if (stageId === STAGES.START) return { current: 0, total: 1, complete: false, label: "Start required" };
  if (stageId === STAGES.INTRODUCTION || stageId === STAGES.PORIS_DECLARATION || stageId === STAGES.COMPLETED) {
    return { current: 1, total: 1, complete: true, label: "Ready" };
  }
  if (stageId === STAGES.ITEM_COLLECTION) {
    const current = ritualModel.requiredItemIds.filter((id) => state.inventory.includes(id)).length;
    return {
      current,
      total: ritualModel.requiredItemIds.length,
      complete: current === ritualModel.requiredItemIds.length,
      label: `${current} of ${ritualModel.requiredItemIds.length} items`
    };
  }
  if (stageId === STAGES.FOOD_PREPARATION) {
    const current = ritualModel.foodPreparations.reduce(
      (total, food) => total + Math.min(state.foodSteps[food.id] ?? 0, food.steps.length),
      0
    );
    const total = ritualModel.foodPreparations.reduce((sum, food) => sum + food.steps.length, 0);
    return { current, total, complete: current === total, label: `${current} of ${total} steps` };
  }
  if (stageId === STAGES.PAAD_SADIS) {
    const total = stage.steps.length;
    const current = Math.min(state.paadSadisStep, total);
    return { current, total, complete: current === total, label: `${current} of ${total} actions` };
  }
  if (stageId === STAGES.RITUAL_DANCE) {
    const current = Math.min(state.danceRounds, 4);
    return { current, total: 4, complete: current === 4, label: `${current} of 4 rounds` };
  }
  if (stageId === STAGES.AJANG_EXCHANGE) {
    const current = stage.requiredTargets.filter((id) => state.ajangRecipients.includes(id)).length;
    return {
      current,
      total: stage.requiredTargets.length,
      complete: current === stage.requiredTargets.length,
      label: `${current} of ${stage.requiredTargets.length} exchanges`
    };
  }
  if (stage.event) {
    const complete = Boolean(state.eventCompleted[stageId]);
    return { current: Number(complete), total: 1, complete, label: complete ? "Event complete" : "Event waiting" };
  }

  const observed = state.interactions[stageId] ?? [];
  const current = stage.requiredTargets.filter((id) => observed.includes(id)).length;
  const total = stage.requiredTargets.length;
  return {
    current,
    total: Math.max(total, 1),
    complete: total === 0 || current === total,
    label: total ? `${current} of ${total} inspected` : "Ready"
  };
}

export function isStageComplete(state, stageId = state.stage) {
  return getStageProgress(state, stageId).complete;
}

function withInteraction(state, stageId, id) {
  const interactions = state.interactions[stageId] ?? [];
  if (interactions.includes(id)) return state;
  return {
    ...state,
    interactions: {
      ...state.interactions,
      [stageId]: [...interactions, id]
    }
  };
}

export function recordInteraction(state, id) {
  const stage = STAGE_DETAILS[state.stage];
  if (!stage || !id) return state;

  if (state.stage === STAGES.ITEM_COLLECTION && ritualModel.requiredItemIds.includes(id)) {
    const inventory = state.inventory.includes(id) ? state.inventory : [...state.inventory, id];
    return withInteraction({ ...state, inventory }, state.stage, id);
  }
  if (state.stage === STAGES.AJANG_EXCHANGE && stage.requiredTargets.includes(id)) {
    if (state.ajangRecipients.includes(id)) return state;
    return {
      ...state,
      ajangRecipients: [...state.ajangRecipients, id]
    };
  }
  if (!stage.requiredTargets.includes(id)) return state;
  return withInteraction(state, state.stage, id);
}

export function advanceFoodPreparation(state, foodId) {
  if (state.stage !== STAGES.FOOD_PREPARATION) return state;
  const food = ritualModel.foodPreparations.find((entry) => entry.id === foodId);
  if (!food) return state;
  const current = state.foodSteps[foodId] ?? 0;
  if (current >= food.steps.length) return state;
  return {
    ...state,
    foodSteps: { ...state.foodSteps, [foodId]: current + 1 }
  };
}

export function advancePaadSadis(state) {
  if (state.stage !== STAGES.PAAD_SADIS) return state;
  const total = STAGE_DETAILS[STAGES.PAAD_SADIS].steps.length;
  return { ...state, paadSadisStep: Math.min(state.paadSadisStep + 1, total) };
}

export function markEventComplete(state, stageId = state.stage) {
  if (state.stage !== stageId || !STAGE_DETAILS[stageId]?.event) return state;
  return {
    ...state,
    eventCompleted: { ...state.eventCompleted, [stageId]: true }
  };
}

export function setDanceProgress(state, rounds) {
  if (state.stage !== STAGES.RITUAL_DANCE) return state;
  return {
    ...state,
    danceRounds: Math.max(state.danceRounds, Math.min(4, Math.floor(rounds)))
  };
}

export function transitionRitual(state, action) {
  if (action.type === "START" && state.stage === STAGES.START) {
    return {
      state: { ...state, stage: STAGES.INTRODUCTION },
      changed: true,
      message: "Begin with the first Gawia of the farming year."
    };
  }

  if (action.type !== "ADVANCE") {
    return { state, changed: false, message: "That action is not available in the current ritual stage." };
  }

  const stage = STAGE_DETAILS[state.stage];
  if (!stage?.next) {
    return { state, changed: false, message: "The simulation has reached its final stage." };
  }
  if (!isStageComplete(state)) {
    return {
      state,
      changed: false,
      message: "Complete the current objective before continuing. Ritual stages cannot be skipped."
    };
  }

  const completedStages = state.completedStages.includes(state.stage)
    ? state.completedStages
    : [...state.completedStages, state.stage];
  return {
    state: { ...state, stage: stage.next, completedStages },
    changed: true,
    message: `${STAGE_DETAILS[stage.next].title} — ${STAGE_DETAILS[stage.next].objective}`
  };
}

export function isValidSavedState(value) {
  if (!value || value.version !== 2 || !STAGE_DETAILS[value.stage]) return false;
  if (!Array.isArray(value.inventory) || !Array.isArray(value.completedStages)) return false;
  if (!value.interactions || !value.foodSteps || !value.eventCompleted) return false;
  if (!Array.isArray(value.ajangRecipients)) return false;
  return Number.isInteger(value.paadSadisStep)
    && Number.isInteger(value.danceRounds)
    && value.paadSadisStep >= 0
    && value.paadSadisStep <= 4
    && value.danceRounds >= 0
    && value.danceRounds <= 4;
}
