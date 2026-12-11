import test from "node:test";
import assert from "node:assert/strict";
import { PADAWAN_KNOWLEDGE, PADAWAN_DUKUN_PANTANG, PADAWAN_VILLAGE_RESTRICTIONS, canBatheInRiver, canDukunEatFood, canDukunFeedAnimal, canDukunWalkUnderClothesline, canVisitorEnterVillage, canVillagerLeaveHouse, canVillagerLeaveVillage, constrainPadawanPosition, isPerihActive, isRestrictedProcessionPosition, validatePanggahReadiness } from "./padawan-rules.js";

const ready = { month: 7, padiPresent: false, yearsSinceLast: 5, qualifiedDukunAvailable: true };

test("readiness rule allows only July/August, no padi, five years, and qualified dukun", () => {
  assert.equal(validatePanggahReadiness(ready).allowed, true);
  for (const invalid of [
    { ...ready, month: 6 },
    { ...ready, month: 9 },
    { ...ready, padiPresent: true },
    { ...ready, yearsSinceLast: 4 },
    { ...ready, qualifiedDukunAvailable: false }
  ]) {
    const result = validatePanggahReadiness(invalid);
    assert.equal(result.allowed, false);
    assert.ok(result.reasons.length > 0);
  }
  assert.equal(validatePanggahReadiness({ ...ready, month: 8 }).allowed, true);
  assert.equal(PADAWAN_KNOWLEDGE.readiness.lastRecordedCelebrationYear, 1990);
});

test("movement rules block the procession center and keep the player in the Perih area", () => {
  assert.equal(isRestrictedProcessionPosition(0, 0), true);
  assert.equal(isRestrictedProcessionPosition(3, 0), false);
  assert.deepEqual(constrainPadawanPosition(0.2, 0, "procession"), { x: 2.35, z: 0, restricted: true });
  assert.deepEqual(constrainPadawanPosition(8, -2, "perih"), { x: 3.1, z: 2.1, restricted: true });
  assert.deepEqual(constrainPadawanPosition(8, -2, "biya"), { x: 8, z: -2, restricted: false });
  assert.equal(isPerihActive("perih"), true);
  assert.equal(isPerihActive("biya"), false);
});

test("dukun pantang rules prevent the four supplied prohibited actions", () => {
  assert.equal(PADAWAN_DUKUN_PANTANG.length, 4);
  assert.equal(canDukunWalkUnderClothesline(), false);
  assert.equal(canDukunFeedAnimal(), false);
  assert.equal(canDukunEatFood("rebung"), false);
  assert.equal(canDukunEatFood("paku"), false);
  assert.equal(canDukunEatFood("rice"), true);
});

test("Perih blocks leaving the village or house, visitor entry, and river bathing until Biya", () => {
  assert.equal(PADAWAN_VILLAGE_RESTRICTIONS.length, 4);
  for (const stage of ["perih"]) {
    assert.equal(canVillagerLeaveVillage(stage), false);
    assert.equal(canVillagerLeaveHouse(stage), false);
    assert.equal(canVisitorEnterVillage(stage), false);
    assert.equal(canBatheInRiver(stage), false);
  }
  for (const stage of ["biya", "pak-biya", "nyaruok"]) {
    assert.equal(canVillagerLeaveVillage(stage), true);
    assert.equal(canVillagerLeaveHouse(stage), true);
    assert.equal(canVisitorEnterVillage(stage), true);
    assert.equal(canBatheInRiver(stage), true);
  }
});
