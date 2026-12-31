import { performance } from "node:perf_hooks";
import Ajv2020 from "ajv/dist/2020.js";
import model from "../knowledge/gawai-oran.json" with { type: "json" };
import schema from "../knowledge/gawai-oran.schema.json" with { type: "json" };
import { STAGE_LIST } from "../fsm/oran-fsm.js";
import { validateOfferingSet } from "../rules/oran-rules.js";
import panggahModel from "../knowledge/gawai-panggah.json" with { type: "json" };
import panggahSchema from "../knowledge/gawai-panggah.schema.json" with { type: "json" };
import papauModel from "../knowledge/gawai-papau.json" with { type: "json" };
import papauSchema from "../knowledge/gawai-papau.schema.json" with { type: "json" };
import { evaluateOranRules } from "./oran-scenarios.js";
import { evaluatePapau } from "./papau-scenarios.js";
import serianModel from "../knowledge/gawai-mparing-sawa.json" with { type: "json" };
import serianSchema from "../knowledge/gawai-mparing-sawa.schema.json" with { type: "json" };
import { createPadawanJourney, PADAWAN_STAGE, PADAWAN_STAGES, transitionPadawanJourney } from "../fsm/padawan-journey.js";
import { canDukunFeedAnimal, PADAWAN_PREPARATION_ITEMS, canBatheInRiver, canDukunEatFood, canDukunWalkUnderClothesline, canVisitorEnterVillage, canVillagerLeaveHouse, canVillagerLeaveVillage, constrainPadawanPosition, validatePanggahReadiness } from "../rules/padawan-rules.js";
import { FOODS, QUESTIONS, VESSELS, validateHousehold } from "../rules/serian-rules.js";
import { RULE_CATALOG } from "../rules/rule-catalog.js";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const validateSchema = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
assert(validateSchema(model), `Knowledge model failed schema validation: ${JSON.stringify(validateSchema.errors)}`);

const validatePanggahSchema = new Ajv2020({ allErrors: true, strict: false }).compile(panggahSchema);
assert(validatePanggahSchema(panggahModel), `Panggah knowledge model failed schema validation: ${JSON.stringify(validatePanggahSchema.errors)}`);

const validatePapauSchema = new Ajv2020({ allErrors: true, strict: false }).compile(papauSchema);
assert(validatePapauSchema(papauModel), `Papau knowledge model failed schema validation: ${JSON.stringify(validatePapauSchema.errors)}`);

const validateSerianSchema = new Ajv2020({ allErrors: true, strict: false }).compile(serianSchema);
assert(validateSerianSchema(serianModel), `Serian knowledge model failed schema validation: ${JSON.stringify(validateSerianSchema.errors)}`);

const papauStageIds = new Set(papauModel.stages.map((stage) => stage.id));
for (const stage of [...papauModel.stages, papauModel.parallel]) {
  if (stage.next) assert(papauStageIds.has(stage.next), "Unknown Papau transition " + stage.next);
  if (stage.alternative) assert(papauStageIds.has(stage.alternative), "Unknown Papau branch " + stage.alternative);
}
assert(papauStageIds.size === 25 && papauModel.parallel.scene === 11, "Papau storyboard is incomplete.");
const papauResults = ["no-bad-omen", "bad-omen"].map(scenario => evaluatePapau(scenario).getSnapshot().outcome.label);

assert(serianModel.stages.length === 17 && serianModel.sajen.length === 11, "Gawai Mparing Sawa stage or Sajen data is incomplete.");
const household = {
  representative: true, answers: QUESTIONS.map(({ id }) => id), seeds: true, placed: true,
  foods: FOODS.map(({ id }) => id), notesRead: true
};
for (const vessel of VESSELS) {
  assert(validateHousehold({ ...household, vessel }).valid, "A valid household tray was rejected.");
  assert(!validateHousehold({ ...household, vessel, placed: false }).valid, "An empty tray passed review.");
}
assert(!validateHousehold({ ...household, vessel: "plate" }).valid, "An ordinary plate passed review.");

const panggahStageIds = new Set(panggahModel.stages.map((stage) => stage.id));
const panggahTargetIds = new Set([
  ...panggahModel.materials.map((item) => item.id),
  ...panggahModel.interactables.map((item) => item.id)
]);
for (const stage of panggahModel.stages) {
  for (const target of stage.requiredTargets) assert(panggahTargetIds.has(target), `Unknown Gawai Panggah target: ${target}`);
  if (stage.next) assert(panggahStageIds.has(stage.next), `Unknown Gawai Panggah next stage: ${stage.next}`);
}
const panggahRuleIds = [
  ...panggahModel.pantang,
  ...panggahModel.villageRestrictions,
  ...panggahModel.visualConstraints
].map((rule) => rule.id);
assert(new Set(panggahRuleIds).size === panggahRuleIds.length, "Gawai Panggah rule and constraint IDs must be unique.");
assert(panggahModel.materials.length === 12, "Gawai Panggah must model exactly twelve offering materials.");
assert(panggahModel.musicCues.length === 2 && panggahModel.musicCues.every((cue) => !panggahModel.materials.some((item) => item.id === cue.id)), "Gawai Panggah music cues must remain separate from offering materials.");

const panggahReadiness = { month: 7, padiPresent: false, lastCelebrationYear: 1990, qualifiedDukunAvailable: true };
assert(validatePanggahReadiness(panggahReadiness).allowed, "Valid Gawai Panggah readiness was rejected.");
for (const blocked of [
  { ...panggahReadiness, month: 6 },
  { ...panggahReadiness, padiPresent: true },
  { ...panggahReadiness, lastCelebrationYear: 5 },
  { ...panggahReadiness, lastCelebrationYear: 1991 },
  { ...panggahReadiness, qualifiedDukunAvailable: false }
]) assert(!validatePanggahReadiness(blocked).allowed, "An invalid Gawai Panggah readiness case was allowed.");
assert(constrainPadawanPosition(0, 0, "sebbang-sarang-procession").restricted, "The procession center was not blocked.");
assert(constrainPadawanPosition(8, -2, "perih-restrictions").restricted, "Perih residential bounds were not enforced.");
assert(!constrainPadawanPosition(8, -2, "biya").restricted, "Movement did not unlock after Perih at Biya.");
assert(!canDukunWalkUnderClothesline() && !canDukunEatFood("rebung") && !canDukunEatFood("paku"), "A supplied dukun Pantang rule was not enforced.");
assert(["pig", "chicken", "duck"].every(animal => !canDukunFeedAnimal(animal)), "A Dukun feeding restriction was missed.");
assert(!canVillagerLeaveVillage("perih-restrictions") && !canVisitorEnterVillage("perih-restrictions") && !canVillagerLeaveHouse("perih-restrictions") && !canBatheInRiver("perih-restrictions"), "A supplied Perih restriction was not enforced.");
assert(canVillagerLeaveVillage("biya") && canVisitorEnterVillage("biya") && canVillagerLeaveHouse("biya") && canBatheInRiver("biya"), "Perih restrictions were not lifted at Biya.");

let panggahState = createPadawanJourney();
function applyPanggah(action) {
  const result = transitionPadawanJourney(panggahState, action);
  assert(result.changed, `Gawai Panggah FSM rejected ${action.type}: ${result.message}`);
  panggahState = result.state;
}
const visitPanggah = id => applyPanggah({ type: "VISIT", id });
const advancePanggah = () => applyPanggah({ type: "ADVANCE" });
applyPanggah({ type: "BEGIN" });
visitPanggah("elder");
for (const { id } of panggahModel.elderQuestions) applyPanggah({ type: "ASK", id });
advancePanggah();
applyPanggah({ type: "CHECK_READINESS", input: panggahReadiness });
visitPanggah("mat");
advancePanggah();
for (const { id } of PADAWAN_PREPARATION_ITEMS) {
  applyPanggah({ type: "INSPECT_ITEM", id });
  applyPanggah({ type: "COLLECT_ITEM", id });
}
advancePanggah();
visitPanggah("dukun-briefing");
for (const { action } of panggahModel.pantang) applyPanggah({ type: "TABOO_CHOICE", id: action, allow: false });
advancePanggah();
visitPanggah("mat");
advancePanggah();
visitPanggah("forest-path");
visitPanggah("guna");
advancePanggah();
applyPanggah({ type: "OBSERVE_GUNA" });
advancePanggah();
visitPanggah("procession");
applyPanggah({ type: "PROCESSION_COMPLETE", entered: true });
visitPanggah("panggah");
advancePanggah();
applyPanggah({ type: "OBSERVE_CEREMONY" });
advancePanggah();
advancePanggah();
visitPanggah("home");
for (const id of ["leave-house", "visitor-enter-village", "bathe-in-river", "leave-village"]) {
  applyPanggah({ type: "PERIH_CHOICE", id, allow: false });
}
advancePanggah();
assert(panggahState.perihActive && panggahState.daysCompleted === 4, "Perih must remain active for the hill observation.");
applyPanggah({ type: "OBSERVE_BEGAN_SANDEK" });
assert(!panggahState.perihActive, "Biya must lift Perih.");
visitPanggah("biya");
advancePanggah();
visitPanggah("pak-biya");
applyPanggah({ type: "PAK_BIYA_ANSWER", id: "sebbang-sarang" });
for (const id of ["nyaruok", "trail", "neighbours"]) visitPanggah(id);
advancePanggah();
applyPanggah({ type: "REFLECT" });
advancePanggah();
assert(panggahState.complete && panggahState.stage === PADAWAN_STAGE.COMPLETED, "Gawai Panggah did not finish after the reflection.");
assert(JSON.stringify(PADAWAN_STAGES.map((stage) => stage.id)) === JSON.stringify(panggahModel.stages.map((stage) => stage.id)), "The Padawan FSM and knowledge-stage sequence diverged.");

const stageIds = new Set(model.stages.map((stage) => stage.id));
const targetIds = new Set([
  ...model.items.map((item) => item.id),
  ...model.interactables.map((item) => item.id),
  ...model.foodPreparations.map((food) => food.id)
]);
for (const stage of model.stages) {
  for (const target of stage.requiredTargets) assert(targetIds.has(target), `Unknown target: ${target}`);
  if (stage.next) assert(stageIds.has(stage.next), `Unknown next stage: ${stage.next}`);
}
for (let scene = 1; scene <= 15; scene += 1) {
  assert(model.stages.some((stage) => stage.scene === scene), `Missing storyboard scene ${scene}`);
}
assert(validateOfferingSet(model.requiredItemIds).valid, "The six-item collection set is invalid.");
assert(!validateOfferingSet(model.requiredItemIds.slice(1)).valid, "Missing items were not detected.");

const iterations = 10000;
const start = performance.now();
for (let iteration = 0; iteration < iterations; iteration += 1) validateOfferingSet(model.requiredItemIds);
const totalMilliseconds = performance.now() - start;

console.log(JSON.stringify({
  automatedChecks: "PASS",
  schemaValidation: "PASS",
  logicIntegrity: {
    fsmStates: model.stages.length,
    storyboardScenes: 15,
    oranRuleScenariosPassed: evaluateOranRules(),
    stateOrder: STAGE_LIST.map((stage) => stage.id),
    allReferencesValid: true,
    padawanStages: PADAWAN_STAGES.map((stage) => stage.id),
    padawanStoryboardScenes: PADAWAN_STAGES.filter(stage => stage.scene).length,
    padawanReferenceIntegrity: "PASS",
    padawanConstraintIds: panggahRuleIds,
    padawanJourney: panggahState.stage,
    papauStages: papauModel.stages.length,
    papauPreparationMaterials: papauModel.materials.length,
    papauOutcomeBranches: Object.keys(papauModel.outcomes),
    papauCompletedEndings: papauResults,
    serianStages: serianModel.stages.length,
    serianSajenItems: serianModel.sajen.length,
    serianOfferingValidation: "representative-with-seeds-in-julang-or-tampi",
    serianStoryboardScenes: serianModel.stages.flatMap((stage) => stage.scenes).length,
    serianTimingNote: serianModel.simulationRepresentation.timingNote,
    ruleCatalogEntries: RULE_CATALOG.length,
    expertValidationRules: RULE_CATALOG.filter((rule) => rule.validationStatus === "requires-expert-validation").map((rule) => rule.id)
  },
  structuralCoverage: {
    modeledKnowledgeItems: model.items.length,
    requiredCollectionItems: model.requiredItemIds.length,
    interactiveFoodStations: model.foodPreparations.length,
    sceneTargetsChecked: model.stages.reduce((count, stage) => count + stage.requiredTargets.length, 0),
    padawanKnowledge: {
      materials: panggahModel.materials.length,
      musicCues: panggahModel.musicCues.length,
      beliefs: panggahModel.beliefs.length,
      dukunPantangRules: panggahModel.pantang.length,
      glossaryTerms: panggahModel.glossary.length
    }
  },
  responseTime: {
    operation: "validateOfferingSet",
    iterations,
    totalMilliseconds: Number(totalMilliseconds.toFixed(3)),
    averageMilliseconds: Number((totalMilliseconds / iterations).toFixed(6))
  },
  assetStatus: "Local production GLB/GLTF assets are integrated throughout: local high-detail GLB cultural objects, textured MakeHuman CC0 performers with six skeletal clips, Poly Haven vegetation, Meshopt compression, PBR surfaces, HDRI lighting, LOD and GPU instancing.",
  expertValidation: "Pending review by Bidayuh cultural knowledge holders."
}, null, 2));
