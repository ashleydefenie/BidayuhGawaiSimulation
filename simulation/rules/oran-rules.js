import ritualModel from "../knowledge/gawai-oran.json" with { type: "json" };

export const RITUAL_KNOWLEDGE = ritualModel;
export const RITUAL_ITEMS = ritualModel.items;
export const REQUIRED_GAME_ITEMS = ritualModel.requiredItemIds;
export const FOOD_PREPARATIONS = ritualModel.foodPreparations;

const details = new Map([
  ...ritualModel.items.map((item) => [item.id, item]),
  ...ritualModel.interactables.map((item) => [item.id, item]),
  ...ritualModel.foodPreparations.map((item) => [item.id, item])
]);

export function getDetailsById(id) {
  return details.get(id);
}

export function getItemById(id) {
  return ritualModel.items.find((item) => item.id === id);
}

export function getInteractableById(id) {
  return ritualModel.interactables.find((item) => item.id === id);
}

export function validateOfferingSet(selectedIds) {
  const selected = new Set(selectedIds);
  const unknownItems = [...selected].filter((id) => !details.has(id));
  const incorrectItems = [...selected].filter(
    (id) => details.has(id) && !REQUIRED_GAME_ITEMS.includes(id)
  );
  const missingItems = REQUIRED_GAME_ITEMS.filter((id) => !selected.has(id));

  if (unknownItems.length) {
    return { valid: false, code: "unknown-items", missingItems, incorrectItems, unknownItems };
  }
  if (incorrectItems.length) {
    return { valid: false, code: "incorrect-items", missingItems, incorrectItems, unknownItems };
  }
  if (missingItems.length) {
    return { valid: false, code: "missing-items", missingItems, incorrectItems, unknownItems };
  }
  return {
    valid: true,
    code: "accepted",
    missingItems,
    incorrectItems,
    unknownItems,
    message: "All six required ritual items have been collected."
  };
}

export function checkCulturalConstraint(stage, action, completedStages = []) {
  if (stage === "SACRIFICIAL_OFFERING" && action === "graphic-animation") {
    return { allowed: false, code: "non-graphic-event", message: "The sacrificial offering is non-graphic." };
  }
  if (stage === "RITUAL_DANCE" && action === "finish-dance") {
    return {
      allowed: completedStages.includes("four-rounds"),
      code: "four-rounds-required",
      message: "All four complete dance rounds are required."
    };
  }
  if (stage === "PORIS_DECLARATION" && action === "leave-kupuo") {
    return {
      allowed: false,
      code: "poris-restriction",
      durationDays: 4,
      message: "Within the four-day Poris period, no one is allowed to leave the Kupuo."
    };
  }
  return { allowed: false, code: "unknown-action", message: "No rule is defined for that action." };
}
