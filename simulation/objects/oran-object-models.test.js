import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createCharacter, createRitualObject } from "./oran-object-models.js";
import { REQUIRED_GAME_ITEMS } from "../rules/oran-rules.js";

function meshCount(object) {
  let count = 0;
  object.traverse((part) => { if (part.isMesh) count += 1; });
  return count;
}

test("Bawar has three-dimensional tiers, white cloth, foliage, Taya, vessel and Sadis", () => {
  const bawar = createRitualObject("bawar");
  const bounds = new THREE.Box3().setFromObject(bawar);
  assert.equal(bawar.userData.interactableId, "bawar");
  assert.ok(bounds.max.y > 3.4);
  assert.ok(meshCount(bawar) > 70);
  assert.ok(bawar.getObjectByName("taya"));
  assert.ok(bawar.getObjectByName("descent-vessel"));
  assert.ok(bawar.getObjectByName("bawar-sadis"));
});

test("Sanggar is a long platform with separately staged offering baskets", () => {
  const sanggar = createRitualObject("sanggar");
  const bounds = new THREE.Box3().setFromObject(sanggar);
  assert.ok(bounds.max.x - bounds.min.x > 4.5);
  assert.ok(bounds.max.y >= 1.4);
  assert.ok(sanggar.getObjectByName("sanggar-offerings"));
  assert.equal(sanggar.getObjectByName("sanggar-offerings").visible, false);
});

test("every required collection item has a real inspectable 3D model", () => {
  for (const id of REQUIRED_GAME_ITEMS) {
    const object = createRitualObject(id);
    assert.equal(object.userData.interactableId, id);
    assert.ok(meshCount(object) >= 4, `${id} should have multiple modeled components`);
    const bounds = new THREE.Box3().setFromObject(object);
    assert.equal(bounds.isEmpty(), false);
  }
});

test("all important ritual structures and instruments are modeled", () => {
  for (const id of ["bori-oran", "depan-bori-oran", "tajur", "wood-fire", "juah", "boris-swing", "gondang-oguong", "ajang", "pakuob", "sina-atuk"]) {
    const object = createRitualObject(id);
    assert.ok(meshCount(object) >= (id === "sina-atuk" ? 2 : 4), `${id} should not be a placeholder cube`);
  }
});

test("food stations have distinct geometry and interaction hooks", () => {
  for (const id of ["purut-station", "pogang-station", "sukoi-station", "skuud-station"]) {
    const station = createRitualObject(id);
    assert.equal(station.userData.interactableId, id);
    assert.ok(meshCount(station) > 12);
  }
});

test("ritual characters expose joints and role-specific objects for animation", () => {
  const leader = createCharacter("pinyigar");
  const parts = leader.userData.parts;
  assert.ok(parts.leftArm && parts.rightArm && parts.leftLeg && parts.rightLeg);
  assert.ok(parts.juah);
  assert.ok(parts.bells);
  assert.equal(parts.headCloth.visible, false);
  const gongPlayer = createCharacter("pinyimong");
  assert.ok(gongPlayer.userData.parts.gong);
  assert.equal(createCharacter("dayung-boris").userData.interactableId, "dayung-boris");
});
