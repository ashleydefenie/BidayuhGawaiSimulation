import test from "node:test";
import assert from "node:assert/strict";
import {
  COMMUNAL_CORRIDOR, CIRCLE_SPOT, DANCE_RADIUS, inDanceFormation,
  FAMILY_ROOMS,
  HOUSEHOLD_SPOTS,
  JULANG_SPOTS,
  LONGHOUSE_INTERIOR,
  NEAR_ENTER_DISTANCE,
  PLAYER_RADIUS,
  PLAYER_START,
  PROCESSION_LENGTH,
  PROCESSION_PATH,
  PROCESSION_WAIT_DISTANCE,
  SANGGAR_ANCHOR,
  SANGGAR_CENTRE,
  SANGGAR_FOOTPRINT,
  SERIAN_COLLIDERS,
  SERIAN_WORLD_LIMIT,
  chooseNearbyTarget,
  isInsideLonghouse,
  processionPoseAt,
  resolvePlayerPosition
} from "./serian-layout.js";

const EPSILON = 1e-9;

function isInside(point, area) {
  return point.x >= area.minX && point.x <= area.maxX && point.z >= area.minZ && point.z <= area.maxZ;
}

function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

// The step cap stops a blocked walker from looping forever.
function walkTo(start, targets, stepLength = 0.1) {
  let position = { x: start.x, z: start.z };
  for (const target of targets) {
    for (let step = 0; step < 2000 && distanceBetween(position, target) > stepLength; step += 1) {
      const scale = stepLength / distanceBetween(position, target);
      position = resolvePlayerPosition(
        position.x + (target.x - position.x) * scale,
        position.z + (target.z - position.z) * scale,
        SERIAN_COLLIDERS
      );
    }
  }
  return position;
}

function distanceToBox(point, box) {
  const closestX = Math.min(box.maxX, Math.max(box.minX, point.x));
  const closestZ = Math.min(box.maxZ, Math.max(box.minZ, point.z));
  return Math.hypot(point.x - closestX, point.z - closestZ);
}

function clearanceFromColliders(point) {
  return Math.min(...SERIAN_COLLIDERS.map((collider) => collider.type === "circle"
    ? Math.hypot(point.x - collider.x, point.z - collider.z) - collider.radius
    : distanceToBox(point, collider)));
}

test("spawn, household, Julang and procession points are inside the world and clear of colliders", () => {
  const points = [PLAYER_START, ...HOUSEHOLD_SPOTS, ...JULANG_SPOTS, ...PROCESSION_PATH];
  for (const point of points) {
    assert.ok(Math.abs(point.x) <= SERIAN_WORLD_LIMIT && Math.abs(point.z) <= SERIAN_WORLD_LIMIT, `outside world: ${JSON.stringify(point)}`);
    assert.ok(clearanceFromColliders(point) >= PLAYER_RADIUS - EPSILON, `too close to a collider: ${JSON.stringify(point)}`);
  }
});

test("the Sanggar and every ritual spot stay in the communal corridor, not the family rooms", () => {
  const sanggarCorners = [
    { x: SANGGAR_FOOTPRINT.minX, z: SANGGAR_FOOTPRINT.minZ },
    { x: SANGGAR_FOOTPRINT.maxX, z: SANGGAR_FOOTPRINT.minZ },
    { x: SANGGAR_FOOTPRINT.minX, z: SANGGAR_FOOTPRINT.maxZ },
    { x: SANGGAR_FOOTPRINT.maxX, z: SANGGAR_FOOTPRINT.maxZ }
  ];
  for (const point of [...sanggarCorners, SANGGAR_CENTRE, SANGGAR_ANCHOR, ...HOUSEHOLD_SPOTS, ...JULANG_SPOTS]) {
    assert.ok(isInside(point, COMMUNAL_CORRIDOR), `outside the communal corridor: ${JSON.stringify(point)}`);
  }
});

test("walls stop a player who walks in away from the doorway, but not at the doorway", () => {
  const blocked = walkTo({ x: -8, z: -5 }, [{ x: -8, z: -12 }]);
  assert.ok(!isInside(blocked, LONGHOUSE_INTERIOR), `walked through the front wall: ${JSON.stringify(blocked)}`);
  assert.ok(clearanceFromColliders(blocked) >= PLAYER_RADIUS - EPSILON, `stopped inside the wall: ${JSON.stringify(blocked)}`);

  const throughDoorway = walkTo({ x: 0, z: -5 }, [{ x: 0, z: -12 }]);
  assert.ok(isInside(throughDoorway, LONGHOUSE_INTERIOR), `could not enter through the doorway: ${JSON.stringify(throughDoorway)}`);
});

test("the Sanggar blocks a direct walk through its center", () => {
  for (const x of [SANGGAR_CENTRE.x]) {
    const blocked = walkTo({ x, z: -9 }, [{ x, z: -19 }]);
    assert.ok(blocked.z > SANGGAR_FOOTPRINT.maxZ, `walked behind the Sanggar at x ${x}: ${JSON.stringify(blocked)}`);
  }
});

test("the spawn and the procession route both reach the Sanggar through the doorway", () => {
  const playerEnd = walkTo(PLAYER_START, [SANGGAR_ANCHOR, SANGGAR_CENTRE]);
  assert.ok(isInside(playerEnd, LONGHOUSE_INTERIOR), `player did not enter: ${JSON.stringify(playerEnd)}`);
  assert.ok(distanceBetween(playerEnd, SANGGAR_CENTRE) <= NEAR_ENTER_DISTANCE, `player out of reach: ${JSON.stringify(playerEnd)}`);

  const processionEnd = walkTo(PROCESSION_PATH[0], PROCESSION_PATH.slice(1));
  assert.ok(isInside(processionEnd, LONGHOUSE_INTERIOR), `procession did not enter: ${JSON.stringify(processionEnd)}`);
  assert.ok(distanceBetween(processionEnd, SANGGAR_ANCHOR) < 0.1, "procession did not reach its anchor");
});

test("every household spot and Julang tray can be reached from the spawn point", () => {
  for (const spot of [...HOUSEHOLD_SPOTS, ...JULANG_SPOTS]) {
    const reached = walkTo(PLAYER_START, [{ x: 0, z: -9.5 }, spot]);
    assert.ok(distanceBetween(reached, spot) <= NEAR_ENTER_DISTANCE, `could not reach ${JSON.stringify(spot)}: ${JSON.stringify(reached)}`);
  }
});

test("family rooms open only through their own doorways", () => {
  const [room] = FAMILY_ROOMS;
  const entered = walkTo({ x: room.doorwayX, z: -14 }, [{ x: room.doorwayX, z: -24 }]);
  assert.ok(isInside(entered, room), `could not enter through the doorway: ${JSON.stringify(entered)}`);

  const blocked = walkTo({ x: room.minX + 1, z: -14 }, [{ x: room.minX + 1, z: -24 }]);
  assert.ok(!isInside(blocked, room), `walked through the room wall: ${JSON.stringify(blocked)}`);
  assert.ok(clearanceFromColliders(blocked) >= PLAYER_RADIUS - EPSILON, `stopped inside the wall: ${JSON.stringify(blocked)}`);
});

test("a partition keeps a player in their own family room", () => {
  const [first, second] = FAMILY_ROOMS;
  const inFirst = walkTo({ x: first.doorwayX, z: -14 }, [{ x: first.doorwayX, z: -24 }]);
  const atPartition = walkTo(inFirst, [{ x: second.doorwayX, z: -24 }]);
  assert.ok(isInside(atPartition, first), `left the first room: ${JSON.stringify(atPartition)}`);
  assert.ok(atPartition.x < first.maxX, `walked through the partition: ${JSON.stringify(atPartition)}`);
});

test("resolvePlayerPosition moves an overlapping player to a clear spot", () => {
  const overlapping = [SANGGAR_CENTRE, { x: -3, z: -8.2 }, { x: -15.2, z: -12 }, { x: -10, z: -24 }];
  for (const start of overlapping) {
    const resolved = resolvePlayerPosition(start.x, start.z, SERIAN_COLLIDERS);
    assert.ok(clearanceFromColliders(resolved) >= PLAYER_RADIUS - EPSILON, `still overlapping from ${JSON.stringify(start)}: ${JSON.stringify(resolved)}`);
  }
});

test("chooseNearbyTarget requires close approach and keeps the current target until the exit distance", () => {
  assert.equal(chooseNearbyTarget([{ id: "sanggar", distance: 1.7 }]), "");
  assert.equal(chooseNearbyTarget([{ id: "sanggar", distance: 1.6 }]), "sanggar");
  assert.equal(chooseNearbyTarget([{ id: "sanggar", distance: 2.0 }], "sanggar"), "sanggar");
  assert.equal(chooseNearbyTarget([{ id: "sanggar", distance: 2.2 }], "sanggar"), "");
  assert.equal(chooseNearbyTarget([{ id: "a", distance: 1.5 }, { id: "b", distance: 1.2 }]), "b");
});

function angleGap(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

test("the procession starts on its first point and stops on the Sanggar anchor", () => {
  assert.ok(distanceBetween(processionPoseAt(0), PROCESSION_PATH[0]) < EPSILON);
  assert.ok(distanceBetween(processionPoseAt(PROCESSION_LENGTH), SANGGAR_ANCHOR) < EPSILON);
  assert.ok(distanceBetween(processionPoseAt(PROCESSION_LENGTH + 10), SANGGAR_ANCHOR) < EPSILON, "walks past the anchor");
});

test("the procession crosses the entrance and ends at the gathering", () => {
  const entrance = processionPoseAt(PROCESSION_WAIT_DISTANCE);
  assert.ok(distanceBetween(entrance, { x: 0, z: COMMUNAL_CORRIDOR.maxZ }) < EPSILON);
  assert.equal(PROCESSION_PATH.at(-1), SANGGAR_ANCHOR);
  assert.ok(PROCESSION_PATH.filter((point) => point === SANGGAR_ANCHOR).length === 1);
});

test("the guided circle stays clear of walls and leaving it interrupts participation", () => {
  assert.equal(inDanceFormation(CIRCLE_SPOT.x, CIRCLE_SPOT.z), true);
  for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
    const x = Math.cos(angle) * DANCE_RADIUS;
    const z = SANGGAR_CENTRE.z + Math.sin(angle) * DANCE_RADIUS;
    assert.ok(inDanceFormation(x, z));
    assert.ok(clearanceFromColliders({ x, z }) > PLAYER_RADIUS);
  }
  assert.equal(inDanceFormation(0, SANGGAR_CENTRE.z), false);
  assert.equal(inDanceFormation(DANCE_RADIUS + 1, SANGGAR_CENTRE.z), false);
});

test("the procession faces the way it walks, including after each corner", () => {
  for (let distance = 0; distance <= PROCESSION_LENGTH - 0.25; distance += 0.25) {
    const here = processionPoseAt(distance);
    const ahead = processionPoseAt(distance + 0.01);
    const travelled = Math.atan2(ahead.x - here.x, ahead.z - here.z);
    assert.ok(Math.abs(angleGap(here.heading, travelled)) < 1e-6, `facing away from the route at ${distance} m`);
  }
});

test("the raised longhouse floor covers the house and its threshold, not the ground beside it", () => {
  assert.ok(isInsideLonghouse(0, -15), "inside the house");
  assert.ok(isInsideLonghouse(0, -8.2), "on the threshold");
  assert.ok(!isInsideLonghouse(0, -7.5), "in front of the house");
  assert.ok(!isInsideLonghouse(20, -15), "beside the house");
});
