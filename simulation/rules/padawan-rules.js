import model from "../knowledge/gawai-panggah.json" with { type: "json" };

export const PADAWAN_KNOWLEDGE = model;
export const PADAWAN_TIMING = Object.freeze({ ...model.timing });
export const PADAWAN_PREPARATION_ITEMS = Object.freeze(model.materials.map((item) => Object.freeze({
  id: item.id,
  name: item.name,
  note: item.description
})));
export const PADAWAN_MUSIC_CUES = Object.freeze(model.musicCues.map((cue) => Object.freeze({
  id: cue.id,
  name: cue.name,
  context: cue.context,
  supplied: cue.supplied
})));
export const PADAWAN_GLOSSARY = Object.freeze(model.glossary.map(({ term, definition }) => Object.freeze([term, definition])));
export const PADAWAN_DUKUN_PANTANG = Object.freeze(model.pantang.map((rule) => Object.freeze({ ...rule })));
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
      label: `Month is ${readinessRules.allowedMonths.map((monthNumber) => monthNames[monthNumber - 1]).join(" or ")}`,
      passed: readinessRules.allowedMonths.includes(month)
    },
    { id: "padi", label: "Padi is no longer present", passed: readinessRules.padiMayBePresent || input.padiPresent === false },
    {
      id: "interval",
      label: `${readinessRules.minimumIntervalYears}-year interval is satisfied`,
      passed: Number.isFinite(yearsSinceLast) && yearsSinceLast >= readinessRules.minimumIntervalYears
    },
    {
      id: "dukun",
      label: "Qualified dukun are available",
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
  if (stage === "procession" && isRestrictedProcessionPosition(x, z)) {
    return { x: Math.sign(x || 1) * (Math.max(Math.abs(processionBounds.minX), processionBounds.maxX) + 0.1), z, restricted: true };
  }
  if (stage === "perih") {
    const constrainedX = Math.min(residentialBounds.maxX, Math.max(residentialBounds.minX, x));
    const constrainedZ = Math.min(residentialBounds.maxZ, Math.max(residentialBounds.minZ, z));
    return { x: constrainedX, z: constrainedZ, restricted: constrainedX !== x || constrainedZ !== z };
  }
  return { x, z, restricted: false };
}

export function canDukunWalkUnderClothesline() {
  return PADAWAN_DUKUN_PANTANG.find((rule) => rule.action === "walk-under-clothesline")?.allowed ?? false;
}

export function canDukunFeedAnimal() {
  return PADAWAN_DUKUN_PANTANG.find((rule) => rule.action === "feed-pigs-chickens-ducks")?.allowed ?? false;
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
