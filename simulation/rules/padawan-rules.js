import model from "../knowledge/gawai-panggah.json" with { type: "json" };

export const PADAWAN_KNOWLEDGE = model;
export const PADAWAN_TIMING = Object.freeze({ ...model.timing });
export const PADAWAN_PREPARATION_ITEMS = Object.freeze(model.materials.map((item) => Object.freeze({
  id: item.id,
  name: item.name,
  note: item.description,
  location: item.location,
  hint: item.hint
})));
export const PADAWAN_MUSIC_CUES = Object.freeze(model.musicCues.map((cue) => Object.freeze({
  id: cue.id,
  name: cue.name,
  context: cue.context,
  supplied: cue.supplied
})));
export const PADAWAN_GLOSSARY = Object.freeze(model.glossary.map(({ term, definition }) => Object.freeze([term, definition])));
export const PADAWAN_DUKUN_PANTANG = Object.freeze(model.pantang.map((rule) => Object.freeze({ ...rule })));
export const PADAWAN_DECOYS = Object.freeze(model.interactables.filter(({id}) =>
  ["green-bamboo", "plain-pogang", "white-pulut"].includes(id)
));

export function canDukunFeedAnimal(animal) {
  return !model.pantang.some(rule => rule.action === `feed-${animal}` && !rule.allowed);
}

export function hasAllPanggahMaterials(ids) {
  return PADAWAN_PREPARATION_ITEMS.every(item => ids.includes(item.id));
}

export const PADAWAN_VILLAGE_RESTRICTIONS = Object.freeze(model.villageRestrictions.map((rule) => Object.freeze({ ...rule })));

const readinessRules = model.readiness;
const processionBounds = model.movementRules.processionSideBoundary;
const residentialBounds = model.movementRules.perihResidentialBoundary;

export function validatePanggahReadiness(input = {}) {
  const month = Number(input.month);
  const yearsSinceLast = Number(input.yearsSinceLast);
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const checks = [
    {
      id: "calendar",
      label: `The month must be ${readinessRules.allowedMonths.map((monthNumber) => monthNames[monthNumber - 1]).join(" or ")}`,
      passed: readinessRules.allowedMonths.includes(month)
    },
    { id: "padi", label: "Wait until all the paddy is gone", passed: readinessRules.padiMayBePresent || input.padiPresent === false },
    {
      id: "interval",
      label: `Allow ${readinessRules.requiredIntervalYears} years between celebrations`,
      passed: Number.isFinite(yearsSinceLast) && yearsSinceLast === readinessRules.requiredIntervalYears
    },
    {
      id: "dukun",
      label: "Qualified Dukun must be available",
      passed: !readinessRules.requiresQualifiedDukun || input.qualifiedDukunAvailable === true
    }
  ];
  return {
    allowed: checks.every((check) => check.passed),
    checks,
    reasons: checks.filter((check) => !check.passed).map((check) => check.label)
  };
}

export function isRestrictedProcessionPosition(x, z) {
  return x > processionBounds.minX && x < processionBounds.maxX
    && z > processionBounds.minZ && z < processionBounds.maxZ;
}

export function constrainPadawanPosition(x, z, stage) {
  if (stage === "sebbang-sarang-procession" && isRestrictedProcessionPosition(x, z)) {
    return { x: Math.sign(x || 1) * (Math.max(Math.abs(processionBounds.minX), processionBounds.maxX) + 0.1), z, restricted: true };
  }
  if (isPerihActive(stage)) {
    const constrainedX = Math.min(residentialBounds.maxX, Math.max(residentialBounds.minX, x));
    const constrainedZ = Math.min(residentialBounds.maxZ, Math.max(residentialBounds.minZ, z));
    return { x: constrainedX, z: constrainedZ, restricted: constrainedX !== x || constrainedZ !== z };
  }
  if (stage === "dukun-taboo-training" && !canDukunWalkUnderClothesline()
    && x >= 3.7 && x <= 7.9 && Math.abs(z + 0.5) < 0.25) {
    return { x, z: z >= -0.5 ? -0.25 : -0.75, restricted: true };
  }
  return { x, z, restricted: false };
}

export function canDukunWalkUnderClothesline() {
  return PADAWAN_DUKUN_PANTANG.find((rule) => rule.action === "walk-under-clothesline")?.allowed ?? false;
}

export function canDukunEatFood(foodId) {
  const prohibited = new Set(PADAWAN_DUKUN_PANTANG.filter((rule) => rule.action.startsWith("eat-") && !rule.allowed)
    .map((rule) => rule.action.slice("eat-".length)));
  return !prohibited.has(foodId);
}

function isVillageRuleAllowed(action, stage) {
  const rule = PADAWAN_VILLAGE_RESTRICTIONS.find((entry) => entry.action === action);
  return !rule || !rule.during.includes(stage) || rule.allowed;
}

export function canVillagerLeaveVillage(stage) {
  return isVillageRuleAllowed("leave-village", stage);
}

export function canVisitorEnterVillage(stage) {
  return isVillageRuleAllowed("visitor-enter-village", stage);
}

export function canVillagerLeaveHouse(stage) {
  return isVillageRuleAllowed("leave-house", stage);
}

export function canBatheInRiver(stage) {
  return isVillageRuleAllowed("bathe-in-river", stage);
}

export function isPerihActive(stage) {
  return !canVillagerLeaveHouse(stage);
}
