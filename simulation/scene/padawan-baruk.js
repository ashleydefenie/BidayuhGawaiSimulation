export const BARUK_FLOOR_Y = 2.7;
export const BARUK_BASE_FLOOR_Y = 0.34;
export const BARUK_ENTRANCE_X = 0.42;
export const BARUK_CENTER_X = 0;
export const BARUK_CENTER_Z = -13.5;
export const BARUK_MODEL_SIZE = 14.5;
export const BARUK_SANGGAR_POSITION = Object.freeze([BARUK_CENTER_X, BARUK_FLOOR_Y, BARUK_CENTER_Z]);
export const BARUK_ALTAR_POSITION = Object.freeze([0.42, BARUK_FLOOR_Y, -15.45]);

const INTERIOR = Object.freeze({ minX: -3.3, maxX: 3.3, minZ: -16.8, maxZ: -10.2 });
const ENTRANCE = Object.freeze({ minX: -0.75, maxX: 1.6, minZ: -10.2, maxZ: -6.2 });

const BARUK_COLLIDERS = Object.freeze([
  Object.freeze({ minX: -3.65, maxX: -0.75, minZ: -10.55, maxZ: -10.2 }),
  Object.freeze({ minX: 1.6, maxX: 3.65, minZ: -10.55, maxZ: -10.2 }),
  Object.freeze({ minX: -3.65, maxX: 3.65, minZ: -17.15, maxZ: -16.8 }),
  Object.freeze({ minX: -3.65, maxX: -3.3, minZ: -16.8, maxZ: -10.2 }),
  Object.freeze({ minX: 3.3, maxX: 3.65, minZ: -16.8, maxZ: -10.2 }),
  Object.freeze({ minX: -0.48, maxX: 1.32, minZ: -16.05, maxZ: -14.85 }),
  Object.freeze({ minX: -2.2, maxX: 2.2, minZ: -13.82, maxZ: -13.18 })
]);

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function isInsideBaruk(x, z) {
  return x > INTERIOR.minX && x < INTERIOR.maxX && z > INTERIOR.minZ && z < INTERIOR.maxZ;
}

export function barukFloorAt(x, z) {
  if (isInsideBaruk(x, z)) return BARUK_FLOOR_Y;
  if (x >= ENTRANCE.minX && x <= ENTRANCE.maxX && z >= ENTRANCE.minZ && z <= ENTRANCE.maxZ) {
    const progress = clamp((-z - 6.2) / 4, 0, 1);
    return BARUK_BASE_FLOOR_Y + (BARUK_FLOOR_Y - BARUK_BASE_FLOOR_Y) * progress;
  }
  return BARUK_BASE_FLOOR_Y;
}

export function resolveBarukPosition(previous, next, radius = 0.3) {
  let resolved = { x: next.x, z: next.z };
  for (let pass = 0; pass < 3; pass += 1) {
    let collided = false;
    for (const collider of BARUK_COLLIDERS) {
      const minX = collider.minX - radius;
      const maxX = collider.maxX + radius;
      const minZ = collider.minZ - radius;
      const maxZ = collider.maxZ + radius;
      if (resolved.x <= minX || resolved.x >= maxX || resolved.z <= minZ || resolved.z >= maxZ) continue;

      const exits = [];
      if (previous.x <= minX) exits.push({ axis: "x", value: minX, correction: Math.abs(resolved.x - minX) });
      if (previous.x >= maxX) exits.push({ axis: "x", value: maxX, correction: Math.abs(maxX - resolved.x) });
      if (previous.z <= minZ) exits.push({ axis: "z", value: minZ, correction: Math.abs(resolved.z - minZ) });
      if (previous.z >= maxZ) exits.push({ axis: "z", value: maxZ, correction: Math.abs(maxZ - resolved.z) });
      if (exits.length === 0) {
        exits.push(
          { axis: "x", value: minX, correction: Math.abs(resolved.x - minX) },
          { axis: "x", value: maxX, correction: Math.abs(maxX - resolved.x) },
          { axis: "z", value: minZ, correction: Math.abs(resolved.z - minZ) },
          { axis: "z", value: maxZ, correction: Math.abs(maxZ - resolved.z) }
        );
      }
      exits.sort((a, b) => a.correction - b.correction);
      resolved[exits[0].axis] = exits[0].value;
      collided = true;
    }
    if (!collided) break;
  }
  return resolved;
}
