import test from "node:test";
import assert from "node:assert/strict";
import { RULE_CATALOG, getRitualRules } from "./rule-catalog.js";
import oran from "../knowledge/gawai-oran.json" with { type: "json" };
import papau from "../knowledge/gawai-papau.json" with { type: "json" };
import serian from "../knowledge/gawai-mparing-sawa.json" with { type: "json" };
import panggah from "../knowledge/gawai-panggah.json" with { type: "json" };

const models = new Map([[oran.ritualId, oran], [papau.ritualId, papau], [serian.ritualId, serian], [panggah.ritualId, panggah]]);

test("rule records have unique IDs and every required validation field", () => {
  const ids = RULE_CATALOG.map((rule) => rule.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const rule of RULE_CATALOG) {
    assert.ok(models.has(rule.ritualId), `unknown ritual ${rule.ritualId}`);
    const model = models.get(rule.ritualId);
    const stageNames = model.stages.map((stage) => stage.key ?? stage.id);
    if (model.parallel) stageNames.push(model.parallel.id);
    assert.ok(rule.fsmState === "every-stage" || stageNames.includes(rule.fsmState), `${rule.id}: unknown FSM state ${rule.fsmState}`);
    assert.ok(rule.condition);
    assert.ok(rule.expectedResult);
    assert.ok(rule.feedback);
    assert.ok(["unit-tested", "not-tested", "requires-expert-validation"].includes(rule.validationStatus));
    assert.ok(rule.implementation);
  }
});

test("every ritual has rule coverage and unresolved checks are visibly marked", () => {
  assert.deepEqual([...models.keys()].map((ritualId) => getRitualRules(ritualId).length), [62, 39, 14, 35]);
  assert.deepEqual(getRitualRules(oran.ritualId).map(rule => rule.id),
    Array.from({ length: 62 }, (_, i) => "PO-R" + String(i + 1).padStart(2, "0")));
  assert.deepEqual(getRitualRules(papau.ritualId).map(rule => rule.id),
    Array.from({ length: 39 }, (_, i) => "PP-R" + String(i + 1).padStart(2, "0")));
  assert.equal(RULE_CATALOG.filter((rule) => rule.validationStatus === "requires-expert-validation").length, 1);
  assert.deepEqual(getRitualRules(panggah.ritualId).filter(rule => rule.id.startsWith("GP-R")).map(rule => rule.id),
    Array.from({ length: 33 }, (_, index) => "GP-R" + String(index + 1).padStart(2, "0")));
  assert.equal(getRitualRules(panggah.ritualId).find(rule => rule.id === "PANGGAH-008").validationStatus, "requires-expert-validation");
  assert.deepEqual(getRitualRules(serian.ritualId).map(({ id }) => id),
    Array.from({ length: 14 }, (_, index) => "MS-R" + String(index + 1).padStart(2, "0")));
  assert.match(serian.simulationRepresentation.timingNote, /needs confirmation/);
});
