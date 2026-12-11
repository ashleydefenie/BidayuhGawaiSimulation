import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { animateBidayuhCharacter, applyBidayuhCharacterStyle } from "./character-style.js";

test("low-poly humans replace hidden source meshes and stay upright at the character root", () => {
  const model = new THREE.Group();
  const source = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  const spine = new THREE.Bone();
  spine.name = "spine01";
  spine.position.y = 1;
  model.add(source, spine);

  applyBidayuhCharacterStyle(model);

  const human = model.userData.lowPolyHuman;
  assert.equal(human.name, "bidayuh-low-poly-human");
  assert.equal(source.visible, false);
  assert.equal(human.parent, model);
  assert.equal(human.userData.parts.headCloth.visible, false);
  const before = human.getWorldQuaternion(new THREE.Quaternion());
  spine.rotation.z = 0.3;
  model.updateMatrixWorld(true);
  const after = human.getWorldQuaternion(new THREE.Quaternion());
  assert.ok(before.angleTo(after) < 1e-8);
});

test("male and female variants retain articulated bodies and faceted Bidayuh attire", () => {
  const original = new THREE.MeshStandardMaterial();
  for (const female of [false, true]) {
    const model = new THREE.Group();
    const source = new THREE.Mesh(new THREE.BoxGeometry(), original);
    model.add(source);
    applyBidayuhCharacterStyle(model, { female });
    const human = model.userData.lowPolyHuman;
    const { leftArm, rightArm, leftLeg, rightLeg } = human.userData.parts;
    assert.ok(leftArm && rightArm && leftLeg && rightLeg);
    assert.ok(human.children.filter((child) => child.isMesh && child.visible).length > 0);
    human.traverse((object) => {
      if (object.isMesh) assert.equal(object.material.flatShading, true);
    });
    assert.equal(source.visible, false);
    assert.equal(original.flatShading, false);
  }
});

test("walking, dancing, carrying and offering animate the human limbs", () => {
  const model = new THREE.Group();
  applyBidayuhCharacterStyle(model);
  const human = model.userData.lowPolyHuman;
  const { leftArm, rightArm, leftLeg } = human.userData.parts;
  const initial = leftArm.quaternion.clone();

  for (const clip of ["Walk", "Dance", "Carry", "Offering", "Sit", "PlayInstrument", "Observe"]) {
    animateBidayuhCharacter(model, clip, 0.2);
    assert.ok(initial.angleTo(leftArm.quaternion) > 0.01, `${clip} should move the left arm`);
    if (clip === "Dance") {
      assert.ok(human.quaternion.angleTo(new THREE.Quaternion()) < 1e-8, "dance should keep the body upright");
    }
    if (clip === "Sit") {
      assert.ok(leftLeg.rotation.x < -1, "sitting should bend the legs forward");
    }
  }
  animateBidayuhCharacter(model, "Walk", 0.2);
  assert.ok(rightArm.rotation.x < 0);
  assert.ok(leftLeg.rotation.x < 0);
});
