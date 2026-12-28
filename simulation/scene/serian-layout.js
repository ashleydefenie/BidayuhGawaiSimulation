// Pure Serian layout: no three.js, so the spatial rules run under node --test.

export const SERIAN_WORLD_LIMIT = 28;
export const PLAYER_RADIUS = 0.4;
export const NEAR_ENTER_DISTANCE = 1.6;
export const NEAR_EXIT_DISTANCE = 2.1;
export const PLAYER_START = Object.freeze({ x: 0, z: 9, yaw: 0 });

// The whole longhouse: the communal corridor at the front, with six family rooms behind it.
export const LONGHOUSE_INTERIOR = Object.freeze({ minX: -15, maxX: 15, minZ: -27, maxZ: -8.5 });
// The Tanju Gawai runs the full width of the front, and the Sanggar sits in its middle.
export const COMMUNAL_CORRIDOR = Object.freeze({ minX: -15, maxX: 15, minZ: -20, maxZ: -8.5 });
export const ENTRANCE_OPENING = Object.freeze({ minX: -1.5, maxX: 1.5 });
export const WALL_THICKNESS = 0.5;

const ROOM_FRONT_Z = -20.5;
const ROOM_BAY_WIDTH = 5;
const ROOM_DOORWAY_HALF_WIDTH = 0.8;
export const FAMILY_ROOMS = Object.freeze(Array.from({ length: 6 }, (_, index) => {
  const minX = LONGHOUSE_INTERIOR.minX + index * ROOM_BAY_WIDTH;
  return Object.freeze({
    minX,
    maxX: minX + ROOM_BAY_WIDTH,
    minZ: LONGHOUSE_INTERIOR.minZ,
    maxZ: ROOM_FRONT_Z,
    doorwayX: minX + ROOM_BAY_WIDTH / 2
  });
}));
export const SANGGAR_CENTRE = Object.freeze({ x: 0, z: -14.25 });
export const SANGGAR_RADIUS = 1.05;
export const SANGGAR_FOOTPRINT = Object.freeze({
  minX: SANGGAR_CENTRE.x - SANGGAR_RADIUS,
  maxX: SANGGAR_CENTRE.x + SANGGAR_RADIUS,
  minZ: SANGGAR_CENTRE.z - SANGGAR_RADIUS,
  maxZ: SANGGAR_CENTRE.z + SANGGAR_RADIUS
});
// The procession ends just outside the Sanggar's footprint.
export const SANGGAR_ANCHOR = Object.freeze({ x: SANGGAR_CENTRE.x, z: SANGGAR_CENTRE.z + 3.2 });
export const RING_RADIUS = 4.6;
export const JULANG_TRAY_Z = -9.5;

// The procession comes from outside, enters through the doorway and walks up the Tanju Gawai to the Sanggar.
export const PROCESSION_PATH = Object.freeze([
  Object.freeze({ x: -12, z: 17 }),
  Object.freeze({ x: -6, z: 10 }),
  Object.freeze({ x: -2.5, z: 0 }),
  Object.freeze({ x: 0, z: -5 }),
  Object.freeze({ x: 0, z: COMMUNAL_CORRIDOR.maxZ }),
  Object.freeze({ x: 0, z: -9.5 }),
  SANGGAR_ANCHOR
]);
const PROCESSION_SEGMENT_LENGTHS = Object.freeze(PROCESSION_PATH.slice(1).map((point, index) =>
  Math.hypot(point.x - PROCESSION_PATH[index].x, point.z - PROCESSION_PATH[index].z)
));
export const PROCESSION_LENGTH = PROCESSION_SEGMENT_LENGTHS.reduce((total, length) => total + length, 0);
const PROCESSION_ENTRY_INDEX = PROCESSION_PATH.findIndex((point) => point.x === 0 && point.z === COMMUNAL_CORRIDOR.maxZ);
export const PROCESSION_WAIT_DISTANCE = PROCESSION_SEGMENT_LENGTHS.slice(0, PROCESSION_ENTRY_INDEX)
  .reduce((total, length) => total + length, 0);

// Households stand on a ring round the Sanggar, one every 60 degrees. No spot sits on the entrance-to-Sanggar line.
export const HOUSEHOLD_SPOTS = Object.freeze(Array.from({ length: 6 }, (_, index) => {
  const angle = (index * Math.PI) / 3;
  return Object.freeze({
    x: SANGGAR_CENTRE.x + RING_RADIUS * Math.cos(angle),
    z: SANGGAR_CENTRE.z + RING_RADIUS * Math.sin(angle)
  });
}));

// Three trays on each side of the doorway keep the path to the Sanggar clear.
export const JULANG_SPOTS = Object.freeze([-12, -8, -4, 4, 8, 12]
  .map((x) => Object.freeze({ x, z: JULANG_TRAY_Z })));

const wall = (x0, x1, z0, z1) => Object.freeze({ type: "box", minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
const { minX, maxX, minZ, maxZ } = LONGHOUSE_INTERIOR;

// The wall between the corridor and the rooms, with one doorway into each room.
const roomFrontWalls = [];
let solidFrom = minX;
for (const room of FAMILY_ROOMS) {
  roomFrontWalls.push(wall(solidFrom, room.doorwayX - ROOM_DOORWAY_HALF_WIDTH, ROOM_FRONT_Z, COMMUNAL_CORRIDOR.minZ));
  solidFrom = room.doorwayX + ROOM_DOORWAY_HALF_WIDTH;
}
roomFrontWalls.push(wall(solidFrom, maxX, ROOM_FRONT_Z, COMMUNAL_CORRIDOR.minZ));

const partitions = FAMILY_ROOMS.slice(1).map((room) =>
  wall(room.minX - WALL_THICKNESS / 2, room.minX + WALL_THICKNESS / 2, minZ, ROOM_FRONT_Z)
);

// Solid walls except the entrance, so the player and the procession must come in through the doorway.
export const LONGHOUSE_WALLS = Object.freeze([
  wall(minX - WALL_THICKNESS, ENTRANCE_OPENING.minX, maxZ, maxZ + WALL_THICKNESS),
  wall(ENTRANCE_OPENING.maxX, maxX + WALL_THICKNESS, maxZ, maxZ + WALL_THICKNESS),
  wall(minX - WALL_THICKNESS, maxX + WALL_THICKNESS, minZ - WALL_THICKNESS, minZ),
  wall(minX - WALL_THICKNESS, minX, minZ, maxZ),
  wall(maxX, maxX + WALL_THICKNESS, minZ, maxZ),
  ...roomFrontWalls,
  ...partitions
]);

export const SERIAN_COLLIDERS = Object.freeze([
  Object.freeze({ type: "circle", x: SANGGAR_CENTRE.x, z: SANGGAR_CENTRE.z, radius: SANGGAR_RADIUS }),
  ...LONGHOUSE_WALLS
]);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function clampToWorld(x, z, limit = SERIAN_WORLD_LIMIT) {
  return { x: clamp(x, -limit, limit), z: clamp(z, -limit, limit) };
}

// Heading is atan2(dx, dz), so rotation.y = heading turns a model that faces +z to face the way it walks.
// At a corner the new segment is used straight away.
export function processionPoseAt(distance) {
  let remaining = clamp(distance, 0, PROCESSION_LENGTH);
  let index = 0;
  while (index < PROCESSION_SEGMENT_LENGTHS.length - 1 && remaining >= PROCESSION_SEGMENT_LENGTHS[index]) {
    remaining -= PROCESSION_SEGMENT_LENGTHS[index];
    index += 1;
  }
  const from = PROCESSION_PATH[index];
  const to = PROCESSION_PATH[index + 1];
  const t = remaining / PROCESSION_SEGMENT_LENGTHS[index];
  return {
    x: from.x + (to.x - from.x) * t,
    z: from.z + (to.z - from.z) * t,
    heading: Math.atan2(to.x - from.x, to.z - from.z)
  };
}

export function resolvePlayerPosition(x, z, colliders, radius = PLAYER_RADIUS) {
  let nextX = x;
  let nextZ = z;
  for (let pass = 0; pass < 3; pass += 1) {
    let collided = false;
    for (const collider of colliders) {
      if (collider.type === "circle") {
        const dx = nextX - collider.x;
        const dz = nextZ - collider.z;
        const minimumDistance = radius + collider.radius;
        const distance = Math.hypot(dx, dz);
        if (distance >= minimumDistance) continue;
        const pushX = distance === 0 ? 1 : dx / distance;
        const pushZ = distance === 0 ? 0 : dz / distance;
        nextX = collider.x + pushX * minimumDistance;
        nextZ = collider.z + pushZ * minimumDistance;
        collided = true;
        continue;
      }
      const closestX = clamp(nextX, collider.minX, collider.maxX);
      const closestZ = clamp(nextZ, collider.minZ, collider.maxZ);
      const dx = nextX - closestX;
      const dz = nextZ - closestZ;
      const distance = Math.hypot(dx, dz);
      if (distance >= radius) continue;
      if (distance === 0) {
        // The player is inside the box, so leave through the nearest face.
        const exits = [
          { distance: Math.abs(nextX - collider.minX), x: collider.minX - radius, z: nextZ },
          { distance: Math.abs(collider.maxX - nextX), x: collider.maxX + radius, z: nextZ },
          { distance: Math.abs(nextZ - collider.minZ), x: nextX, z: collider.minZ - radius },
          { distance: Math.abs(collider.maxZ - nextZ), x: nextX, z: collider.maxZ + radius }
        ];
        exits.sort((a, b) => a.distance - b.distance);
        nextX = exits[0].x;
        nextZ = exits[0].z;
      } else {
        const pushDistance = radius - distance;
        nextX += (dx / distance) * pushDistance;
        nextZ += (dz / distance) * pushDistance;
      }
      collided = true;
    }
    if (!collided) break;
  }
  return { x: nextX, z: nextZ };
}

// The current target stays selected until it leaves the wider exit distance, which stops flicker at the edge.
export function chooseNearbyTarget(candidates, currentId = "", { enter = NEAR_ENTER_DISTANCE, exit = NEAR_EXIT_DISTANCE } = {}) {
  let best = null;
  for (const candidate of candidates) {
    if (!Number.isFinite(candidate.distance)) continue;
    const inRange = candidate.distance <= enter || (candidate.id === currentId && candidate.distance <= exit);
    if (!inRange) continue;
    if (!best || candidate.distance < best.distance || (candidate.distance === best.distance && candidate.id === currentId)) {
      best = candidate;
    }
  }
  return best?.id ?? "";
}


export function isInsideLonghouse(x, z) {
  return x >= LONGHOUSE_INTERIOR.minX && x <= LONGHOUSE_INTERIOR.maxX
    && z >= LONGHOUSE_INTERIOR.minZ && z <= LONGHOUSE_INTERIOR.maxZ + WALL_THICKNESS;
}

// Illustrative movement for the simulation. Progress depends on time in the
// gathering, never on the number of turns, steps or a direction of travel.
export const DANCE_RADIUS = 3.8;
export const CIRCLE_SPOT = Object.freeze({ x: DANCE_RADIUS, z: SANGGAR_CENTRE.z });
export function inDanceFormation(x, z) {
  return Math.abs(Math.hypot(x - SANGGAR_CENTRE.x, z - SANGGAR_CENTRE.z) - DANCE_RADIUS) <= 0.8;
}
