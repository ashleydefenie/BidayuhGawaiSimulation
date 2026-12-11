import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  createBirehe,
  createSerianOffering,
  createSerianSanggar
} from "./serian-offerings.js";
import { SERIAN_SAJEN } from "../rules/serian-rules.js";

const names = ["brass", "bamboo", "wood", "leaf", "egg", "dahang", "kuih", "tobacco", "paper", "rice", "padi", "coconut", "clay", "tuak", "chicken"];
const materials = Object.fromEntries(names.map((name) => [name, new THREE.MeshPhysicalMaterial({ name })]));

test("every supplied Sajen has a detailed smooth Three.js production model", () => {
  for (const item of SERIAN_SAJEN) {
    const model = createSerianOffering(item.id, materials);
    assert.equal(model.userData.interactableId, item.id);
    assert.ok(!new THREE.Box3().setFromObject(model).isEmpty(), item.id);
    model.traverse((object) => {
      if (!object.isMesh) return;
      assert.ok(object.geometry.attributes.normal, `${item.id} needs smooth normals`);
      assert.ok(object.material.isMeshStandardMaterial, `${item.id} needs a PBR material`);
      assert.notEqual(object.material.flatShading, true, `${item.id} cannot be flat shaded`);
    });
  }
});

test("Dahang and Kuih Sekepeng models preserve their exact piece counts", () => {
  assert.equal(createSerianOffering("dahang", materials).children.length, 2);
  assert.equal(createSerianOffering("kuih-sekepeng", materials).children.length, 5);
});

test("the Serian Sanggar has a tall bamboo canopy and woven offerings at its base", () => {
  const sanggar = createSerianSanggar(materials);
  const bounds = new THREE.Box3().setFromObject(sanggar);
  assert.ok(bounds.max.x - bounds.min.x >= 3.5);
  assert.ok(bounds.max.y >= 3.8);
  assert.ok(sanggar.getObjectByName("sanggar-central-bamboo"));
  assert.ok(sanggar.getObjectByName("sanggar-hanging-greenery"));
  assert.ok(sanggar.getObjectByName("sanggar-hanging-offering"));
  assert.ok(sanggar.getObjectByName("sanggar-woven-offering-basket"));
  let widePlatform = false;
  sanggar.traverse((object) => {
    if (object.geometry?.type === "CylinderGeometry" && object.geometry.parameters.radiusTop > 1) widePlatform = true;
  });
  assert.equal(widePlatform, false);
  assert.ok(!new THREE.Box3().setFromObject(createBirehe(materials)).isEmpty());
});
