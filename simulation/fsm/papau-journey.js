import papauKnowledge from "../knowledge/gawai-papau.json" with { type: "json" };

const materialsById = new Map(papauKnowledge.materials.map((item) => [item.id, item]));

export const PAPAU_KNOWLEDGE = papauKnowledge;
export const PAPAU_MATERIALS = Object.freeze(papauKnowledge.materials);
export const PAPAU_STAGES = Object.freeze(papauKnowledge.stages.map((stage) => {
  const copy = { ...stage };
  if (stage.materialIds) {
    copy.items = stage.materialIds.map((id) => {
      const material = materialsById.get(id);
      return material.simulationLabel ?? material.name;
    });
  }
  return Object.freeze(copy);
}));
export const PAPAU_OUTCOMES = Object.freeze(papauKnowledge.outcomes);

export function createPapauJourney(onChange = () => {}) {
  let stageIndex = 0;
  let activeLocation = "";
  let selectedOutcomeId = "";

  function getSnapshot() {
    const stage = PAPAU_STAGES[stageIndex] ?? null;
    return {
      stageIndex,
      stage,
      activeLocation,
      ready: Boolean(stage && activeLocation === stage.locationId),
      complete: Boolean(selectedOutcomeId),
      outcome: PAPAU_OUTCOMES[selectedOutcomeId] ?? null
    };
  }

  function publish() {
    const snapshot = getSnapshot();
    onChange(snapshot);
    return snapshot;
  }

  return {
    getSnapshot,
    visit(locationId) {
      activeLocation = locationId;
      return publish();
    },
    advance() {
      const current = getSnapshot();
      if (!current.ready || current.stage.requiresOutcome) return false;
      stageIndex += 1;
      publish();
      return true;
    },
    chooseOutcome(outcomeId) {
      const current = getSnapshot();
      if (!current.ready || !current.stage.requiresOutcome || !PAPAU_OUTCOMES[outcomeId]) return false;
      selectedOutcomeId = outcomeId;
      publish();
      return true;
    },
    reset() {
      stageIndex = 0;
      activeLocation = "";
      selectedOutcomeId = "";
      return publish();
    }
  };
}
