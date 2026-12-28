import * as THREE from "three";
import { createBirehe, createSerianOffering } from "../objects/serian-offerings.js";
import { FOODS } from "../rules/serian-rules.js";
import { CIRCLE_SPOT } from "./serian-layout.js";
import { FLOOR_HEIGHT } from "./serian-longhouse.js";

export const TARGET_NAMES = {
  elder: "Family elder", mat: "Family mat", julang: "Julang", tampi: "Tampi", plate: "Household plate",
  padi: "Biji Padi", rice: "Beras", sanggar: "Sanggar", bamboo: "Bamboo musicians", gong: "Gong",
  birehe: "Birehe", circle: "Your place", ...Object.fromEntries(FOODS.map(({ id, name }) => [id, name]))
};

function part(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function wovenMat(materials) {
  const mat = new THREE.Group();
  const border = new THREE.MeshStandardMaterial({ color: 0x892f23 });
  part(mat, new THREE.BoxGeometry(2.7, 0.03, 2.1), materials.bamboo);
  for (const side of [-1, 1]) {
    for (const [offset, width] of [[0.06, 0.075], [0.16, 0.02]]) {
      part(mat, new THREE.BoxGeometry(2.7, 0.008, width), border, 0, 0.017, side * (1.05 - offset));
      part(mat, new THREE.BoxGeometry(width, 0.008, 2.1), border, side * (1.35 - offset), 0.018);
    }
  }
  return mat;
}

function tray(material, radius, depth) {
  const group = new THREE.Group();
  part(group, new THREE.CylinderGeometry(radius, radius * 0.93, depth, 64), material, 0, depth / 2);
  part(group, new THREE.TorusGeometry(radius, 0.018, 8, 64), material, 0, depth).rotation.x = Math.PI / 2;
  return group;
}

export function createSerianStations(scene, register, materials, colliders) {
  const floor = FLOOR_HEIGHT + 0.045;
  const mat = register("mat", wovenMat(materials), [-11.3, floor, -14.6]);
  const roomMat = wovenMat(materials);
  roomMat.position.set(-12.5, floor, -24.3);
  scene.add(roomMat);

  function table(x, z, width, depth) {
    part(scene, new THREE.BoxGeometry(width, 0.12, depth), materials.wood, x, 1, z);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      part(scene, new THREE.BoxGeometry(0.11, 0.62, 0.11), materials.wood, x + dx * (width / 2 - 0.12), 0.64, z + dz * (depth / 2 - 0.12));
    }
    colliders.push({ type: "box", minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2 });
  }
  table(-14.15, -14.8, 1.25, 7);
  const julang = register("julang", tray(materials.brass, 0.48, 0.055), [-14.1, 1.06, -12.1]);
  const tampi = register("tampi", tray(materials.bamboo, 0.52, 0.085), [-14.1, 1.06, -13.45]);
  // Narrow cross-strips distinguish the weave from the brass tray.
  for (let i = -8; i <= 8; i++) {
    const d = i * 0.055;
    const length = 2 * Math.sqrt(0.25 - d * d);
    part(tampi, new THREE.BoxGeometry(0.009, 0.004, length), materials.wood, d, 0.086);
    part(tampi, new THREE.BoxGeometry(length, 0.004, 0.009), materials.wood, 0, 0.087, d);
  }
  register("plate", tray(materials.egg, 0.26, 0.025), [-14.1, 1.06, -14.8]);
  register("rice", createSerianOffering("beras", materials), [-14.1, 1.06, -16.15]).scale.setScalar(1.6);
  const basket = register("padi", tray(materials.bamboo, 0.32, 0.29), [-14.1, 1.06, -17.5]);
  const seeds = createSerianOffering("padi", materials);
  seeds.position.y = 0.3;
  seeds.scale.setScalar(1.6);
  basket.add(seeds);
  const prepared = { julang: julang.clone(), tampi: tampi.clone(), seeds: seeds.clone() };
  for (const [key, model] of Object.entries(prepared)) {
    model.position.set(0, key === "seeds" ? 0.11 : 0.02, 0);
    model.visible = false;
    mat.add(model);
  }

  table(-8, -18.95, 7.85, 1.2);
  FOODS.forEach(({ id }, index) => {
    const model = register(id, createSerianOffering(id, materials), [-11.35 + index * 0.96, 1.11, -18.94]);
    model.scale.setScalar(1.8);
  });
  const bamboo = register("bamboo", new THREE.Group(), [2.2, floor, -9.65]);
  for (let i = 0; i < 6; i++) {
    const h = 1.32 - i * 0.11;
    part(bamboo, new THREE.CylinderGeometry(0.064, 0.064, h, 16), materials.bamboo, (i - 2.5) * 0.15, h / 2);
  }
  part(bamboo, new THREE.BoxGeometry(1.1, 0.06, 0.1), materials.wood, 0, 0.6);
  const gong = register("gong", new THREE.Group(), [-2.55, floor, -9.45]);
  for (const x of [-0.57, 0.57]) part(gong, new THREE.BoxGeometry(0.08, 1.65, 0.08), materials.wood, x, 0.825);
  part(gong, new THREE.BoxGeometry(1.3, 0.08, 0.1), materials.wood, 0, 1.65);
  part(gong, new THREE.CylinderGeometry(0.45, 0.44, 0.12, 48), materials.brass, 0, 1).rotation.x = Math.PI / 2;
  part(gong, new THREE.SphereGeometry(0.12), materials.brass, 0, 1, -0.06);
  for (const x of [-0.16, 0.16]) part(gong, new THREE.CylinderGeometry(0.01, 0.01, 0.32), materials.wood, x, 1.53);

  table(8, -16.9, 2.6, 1.1);
  const pot = new THREE.Group();
  pot.position.set(8.52, 1.06, -16.9);
  scene.add(pot);
  part(pot, new THREE.CylinderGeometry(0.37, 0.29, 0.4, 48), materials.clay, 0, 0.2);
  part(pot, new THREE.CylinderGeometry(0.34, 0.34, 0.02, 48), materials.rice, 0, 0.4);
  const steam = Array.from({ length: 6 }, () => part(pot, new THREE.SphereGeometry(0.07, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff9e6, transparent: true, depthWrite: false })));
  const birehe = register("birehe", createBirehe(materials), [7.5, 1.06, -16.9]);
  birehe.scale.setScalar(1.9);
  const circle = register("circle", new THREE.Group(), [CIRCLE_SPOT.x, floor, CIRCLE_SPOT.z]);
  part(circle, new THREE.RingGeometry(0.48, 0.56, 64), new THREE.MeshBasicMaterial({ color: 0xffdb76, side: THREE.DoubleSide })).rotation.x = -Math.PI / 2;

  return {
    prepared, pot, circle, birehe,
    updateSteam(time) {
      if (!pot.visible) return;
      steam.forEach((puff, index) => {
        const t = (time * 0.52 + index / steam.length) % 1;
        puff.position.set(0.11 * Math.sin(index * 3 + t), 0.46 + t * 0.65, 0.08 * Math.cos(index * 2));
        puff.material.opacity = Math.sin(t * Math.PI) * 0.15;
        puff.scale.setScalar(0.55 + t);
      });
    }
  };
}
