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

export function oranTargetId(id) {
  if (id === "sanggar") return "bawar";
  if (id === "sanggar-site") return "bawar-site";
  return id;
}

export function getDetailsById(id) {
  return details.get(oranTargetId(id));
}

export function getItemById(id) {
  return ritualModel.items.find((item) => item.id === oranTargetId(id));
}

export function getInteractableById(id) {
  return ritualModel.interactables.find((item) => item.id === id);
}

export function validateOfferingSet(selectedIds, quantities) {
  const selected = new Set(selectedIds);
  const unknownItems = [...selected].filter((id) => !getDetailsById(id));
  const incorrectItems = [...selected].filter(
    (id) => getDetailsById(id) && !REQUIRED_GAME_ITEMS.includes(id)
  );
  const missingItems = REQUIRED_GAME_ITEMS.filter((id) => !selected.has(id));

  if (unknownItems.length) {
    return { valid: false, code: "unknown-items", missingItems, incorrectItems, unknownItems, message: "Remove unknown items; only listed ritual items can be used." };
  }
  if (incorrectItems.length) {
    return { valid: false, code: "incorrect-items", missingItems, incorrectItems, unknownItems, message: "Remove unrelated items; only the required set can be used." };
  }
  if (missingItems.length) {
    return { valid: false, code: "missing-items", missingItems, incorrectItems, unknownItems, message: "Collect every required ritual item before continuing." };
  }
  if (quantities) {
    const insufficient = ["pogang", "sukoi", "live-chicken", "boar"].filter(id =>
      !Number.isInteger(quantities[id]) || quantities[id] < 1 || (id === "boar" && quantities[id] !== 1));
    if (insufficient.length) return { valid: false, code: "quantity", missingItems: insufficient, message: "Check the quantities with the villagers." };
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

export const SKUUD = [
  ["Pogang", ["Peeled", "Unpeeled"], "Unpeeled"],
  ["Purut", ["Peeled", "Unpeeled"], "Peeled"],
  ["Binding", ["Buan leaves", "Manah leaves"], "Manah leaves"],
  ["Tie the pair", ["At the ends", "In the middle"], "In the middle"]
];

export const STRUCTURES = [
  ["Bawar shape", ["Square", "Round"], "Square"],
  ["Split-bamboo tiers", ["Two", "Three"], "Three"],
  ["Another name for the Bawar", ["Sanar", "Sanggar"], "Sanggar"],
  ["Tajur poles", ["One", "Two"], "Two"]
];

export const FORMATION = [
  ["Who leads?", ["Pinyimong", "Pinyigar"], "Pinyigar"],
  ["Who follows with the Sanang?", ["Pinyimong", "Dayung Boris"], "Pinyimong"],
  ["Where do the Dayung Boris stand?", ["In front", "Behind the Pinyimong"], "Behind the Pinyimong"],
  ["Sadis", ["Right hand", "Left hand at the left hip"], "Left hand at the left hip"],
  ["Birarang bells", ["Right hand", "Left hand"], "Right hand"]
];

export function matchesArrangement(spec, choices) {
  return spec.every(([, , answer], index) => choices?.[index] === answer);
}

export function constrainKupuo(state, x, z) {
  if (state?.stage !== "PORIS_DECLARATION" || state.porisDays >= 4) return { x, z };
  return { x: Math.max(-9, Math.min(x, 9)), z: Math.max(-10, Math.min(z, 9)) };
}
