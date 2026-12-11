// Tests for solid scene colliders and for choosing which object the player is near.
import test from "node:test";
import assert from "node:assert/strict";
import { chooseNearbyTarget, resolvePlayerPosition } from "./oran-scene.js";

test("the player is pushed out of a solid table footprint", () => {
  const table = {
    type: "box",
    minX: 3.2,
    maxX: 12.8,
    minZ: -0.3,
    maxZ: 4.5
  };
  let z = 6;
  for (let step = 0; step < 10; step += 1) {
    z = resolvePlayerPosition(8.1, z - 0.2, [table]).z;
  }

  assert.ok(z >= 4.5 + 0.34);
});

test("the player cannot pass through a round tree trunk", () => {
  const position = resolvePlayerPosition(0.2, 0, [{
    type: "circle",
    x: 0.5,
    z: 0,
    radius: 0.4
  }], 0.3);

  assert.ok(position.x <= -0.19);
  assert.equal(position.z, 0);
});

test("the nearest target within reach is reported", () => {
  const id = chooseNearbyTarget([
    { id: "far", distance: 2.2 },
    { id: "near", distance: 1.4 }
  ]);

  assert.equal(id, "near");
});

test("close-range inspection uses a smaller entry radius and a stable exit radius", () => {
  assert.equal(chooseNearbyTarget([{ id: "bowl", distance: 1.7 }]), "");
  assert.equal(chooseNearbyTarget([{ id: "bowl", distance: 1.6 }]), "bowl");
  assert.equal(chooseNearbyTarget([{ id: "bowl", distance: 2 }], "bowl"), "bowl");
  assert.equal(chooseNearbyTarget([{ id: "bowl", distance: 2.2 }], "bowl"), "");
});

test("a parent is not reported while an eligible child is in reach", () => {
  const id = chooseNearbyTarget([
    { id: "table", distance: 1 },
    { id: "bowl", distance: 1.4, ancestorIds: ["table"] }
  ]);

  assert.equal(id, "bowl");
});


test("the centered first-person target wins over a larger nearby bounding box", () => {
  const id = chooseNearbyTarget([
    { id: "parent", distance: 0.7, aim: 0.4 },
    { id: "centered-child", distance: 1.5, aim: 0 },
    { id: "other-child", distance: 1.3, aim: 1.1 }
  ]);
  assert.equal(id, "centered-child");
});
