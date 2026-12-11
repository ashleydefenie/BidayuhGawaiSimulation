import test from "node:test";
import assert from "node:assert/strict";
import {
  BARUK_BASE_FLOOR_Y,
  BARUK_FLOOR_Y,
  barukFloorAt,
  isInsideBaruk,
  resolveBarukPosition
} from "./padawan-baruk.js";

test("the front entrance is walkable and rises to the Baruk floor", () => {
  let previous = { x: 0.42, z: -5.8 };
  let floor = barukFloorAt(previous.x, previous.z);
  assert.equal(floor, BARUK_BASE_FLOOR_Y);
  for (let step = 0; step < 40; step += 1) {
    const next = resolveBarukPosition(previous, { x: previous.x, z: previous.z - 0.15 });
    assert.ok(next.z < previous.z, `entrance blocked at ${previous.z}`);
    previous = next;
    floor = barukFloorAt(next.x, next.z);
  }
  assert.ok(isInsideBaruk(previous.x, previous.z));
  assert.equal(floor, BARUK_FLOOR_Y);
});

test("solid front, side and rear walls keep the player outside", () => {
  const front = resolveBarukPosition({ x: -1.4, z: -9.6 }, { x: -1.4, z: -10.4 });
  assert.ok(front.z >= -9.9, `crossed the front wall: ${JSON.stringify(front)}`);
  const side = resolveBarukPosition({ x: 4.2, z: -13.5 }, { x: 3.5, z: -13.5 });
  assert.ok(side.x >= 3.94, `crossed the side wall: ${JSON.stringify(side)}`);
  const rear = resolveBarukPosition({ x: 0, z: -18 }, { x: 0, z: -16.8 });
  assert.ok(rear.z <= -17.45, `crossed the rear wall: ${JSON.stringify(rear)}`);
});

test("the central Sanggar and rear altar stay solid without blocking the entrance", () => {
  const sanggar = resolveBarukPosition({ x: 0.42, z: -12.7 }, { x: 0.42, z: -13.4 });
  assert.ok(sanggar.z >= -12.88, `crossed the Sanggar: ${JSON.stringify(sanggar)}`);
  const altar = resolveBarukPosition({ x: 0.42, z: -14.4 }, { x: 0.42, z: -15.1 });
  assert.ok(altar.z >= -14.55, `crossed the altar: ${JSON.stringify(altar)}`);
});
