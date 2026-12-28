import * as THREE from "three";
import story from "../knowledge/gawai-papau.json" with { type: "json" };
import { STOPS, WAYPOINTS } from "./papau-route.js";

export const LANDMARKS = {
  family: [-3, 1.7, -5.5], elder: [-4, 0, 0], structure: [3, 0, 1], roof: [9, 0, 1], interior: [6, 0, 2.8],
  objects: [6, 0, 1], basket: [6, 0, 1], formation: [6, 0, 5], stand: [6, 0, 1], lunch: [3.6, 0, 2.9],
  keeper: [8.5, 0, 2.9], exit: [6, 0, 6.2], barrier: [6, 0, 8.5], farmer: [2, 0, 4], pinyigar: [8, 0, 6],
  "open-path": [6, 0, 13], "live-pig": [-11, 0, 0], purut: [-7, 0, -1], pogang: [-4, 0, -1],
  sukoi: [-1, 0, -1], "old-black-banana-skins": [-10, 0, 4], "fresh-skins": [-7, 0, 4],
  "egg-shells": [-4, 0, 4], "whole-egg": [-1, 0, 4], "pekasam-ikan": [-13, 0, 4], "pekasam-babi-hutan": [-14, 0, 0]
};
for (const { id, point } of STOPS) {
  const [x, z] = WAYPOINTS[point];
  LANDMARKS[id] = [x, 0, z];
}

function add(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function box(parent, mat, x, y, z, w, h, d) {
  return add(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
}
const paint = color => new THREE.MeshStandardMaterial({ color, roughness: 0.82, side: THREE.DoubleSide });
function group(parent, ...position) {
  const g = new THREE.Group();
  parent.add(g);
  if (position.length) g.position.set(...position);
  return g;
}

export async function createPapauLandmarks(scene, mats, ground, load, route) {
  const { ironwood: wood, toring: bamboo, sago: thatch, rattan, cloth } = mats;
  const frame = group(scene, 6, 0, 1);
  const roof = group(scene, 6, 0, 1);
  const inside = group(scene, 6, 0, 1);
  for (const x of [-3, 3]) {
    for (const z of [-2.5, 2.5]) box(frame, wood, x, 1.52, z, 0.18, 3.04, 0.18);
    box(frame, wood, x, 3, 0, 0.18, 0.18, 5.6);
    box(roof, thatch, x * 0.59, 3.72, 0, 4, 0.17, 6.7).rotation.z = -Math.sign(x) * 0.45;
  }
  for (const z of [-2.5, 2.5]) box(frame, bamboo, 0, 3, z, 6.6, 0.13, 0.14);
  box(inside, rattan, 0, 0.05, 0, 5.85, 0.08, 5);
  box(inside, wood, 0, 0.88, 0, 3.75, 0.12, 1.36);
  for (const x of [-1.65, 1.65]) for (const z of [-0.5, 0.5]) box(inside, wood, x, 0.45, z, 0.09, 0.9, 0.09);
  const attic = group(scene, 0, 4.5, -8);
  box(attic, bamboo, 0, 0, 0, 8, 0.12, 6);
  box(attic, bamboo, 0, 1.2, -2.2, 8, 2.4, 0.14);
  for (const x of [-1, 1]) box(attic, thatch, x * 1.9, 2.35, 0, 4.9, 0.12, 6).rotation.z = -x * 0.55;
  const lamp = new THREE.PointLight(0xffd297, 7, 6);
  lamp.position.set(0.75, 1.5, 1);
  attic.add(lamp);
  const markers = group(scene);
  for (const z of [3.8, 5, 6.2]) {
    const ring = add(markers, new THREE.RingGeometry(0.36, 0.44, 32), paint(z === 5 ? 0xf4bd50 : 0xe3dabf), 6, 0.1, z);
    ring.rotation.x = -Math.PI / 2;
  }
  for (const field of story.fields) {
    const [x, , z] = LANDMARKS[field.id];
    const clearing = add(scene, new THREE.CircleGeometry(3.9, 40), ground.clearing, x, 0.03, z);
    clearing.rotation.x = -Math.PI / 2;
    for (const dx of [-2.7, 2.65]) add(scene, new THREE.CylinderGeometry(0.26, 0.37, 0.6, 9), mats.bark, x + dx, 0.28, z + 1.5);
  }
  const trail = paint(0x95693e);
  for (let t = 3; t < route.length - 1; t += 0.95) {
    const a = route.at(t);
    const b = route.at(t + 0.95);
    box(scene, trail, (a.x + b.x) / 2, 0.04, (a.z + b.z) / 2, 2.65, 0.024, 1.31).rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  }
  for (const z of [12.2, 13.2]) {
    add(scene, new THREE.CylinderGeometry(0.35, 0.44, 4.8, 12), mats.bark, 0.6, 0.38, z).rotation.z = Math.PI / 2;
  }
  const green = paint(0x667a34);
  for (const sign of [-1, 1]) for (let i = 0; i < 20; i++) {
    const stalk = add(scene, new THREE.CylinderGeometry(0.055, 0.09, 5.8, 7), green,
      -9 + sign * (1.6 + (i % 4) * 0.35) + Math.sin(i), 2.8, 17 + sign * 1.65 - Math.sin(i));
    stalk.rotation.z = Math.cos(i) * 0.12;
  }

  const display = group(scene, 6, 1.51, 1);
  const objects = new Map();
  for (const item of story.objects) {
    const obj = group(display);
    objects.set(item.id, obj);
    if (item.id === "wooden-pole") {
      add(obj, new THREE.CylinderGeometry(0.04, 0.04, 1.05, 12), wood, 0, 0, 0).rotation.z = 0.65;
    } else if (item.id === "bori-poti") {
      box(obj, wood, 0, -0.16, 0, 0.12, 0.62, 0.12);
      box(obj, bamboo, 0, 0.17, 0, 0.8, 0.09, 0.68);
    } else {
      const asset = item.id === "tubi-sabud" ? "cooked-rice" : item.id;
      const mesh = await load(asset, 0.92);
      obj.add(mesh);
      if (item.id === "jumuo-simongi") box(obj, cloth, 0, 0.26, 0, 0.68, 0.08, 0.64);
    }
  }

  const tables = new Map();
  for (const item of [...story.materials, ...story.decoys]) {
    if (item.mode === "journal") continue;
    const g = group(scene, ...LANDMARKS[item.id]);
    tables.set(item.id, g);
    if (item.mode === "observe") {
      for (const x of [-1.2, 1.2]) for (const z of [-1, 1]) box(g, wood, x, 0.5, z, 0.12, 1, 0.12);
      for (const z of [-1, 1]) for (const y of [0.32, 0.76]) box(g, wood, 0, y, z, 2.4, 0.1, 0.1);
      const pig = await load("boar", 1.25);
      pig.position.y = 0.5;
      g.add(pig);
      continue;
    }
    box(g, rattan, 0, 0.82, 0, 1.42, 0.14, 1.15);
    for (const x of [-0.56, 0.56]) for (const z of [-0.45, 0.45]) box(g, wood, x, 0.41, z, 0.08, 0.82, 0.08);
    if (["purut", "pogang", "sukoi"].includes(item.id)) {
      const food = await load(item.id, 0.7);
      food.position.y = 1.06;
      g.add(food);
    } else if (item.id.includes("skins")) {
      const skin = paint(item.id === "fresh-skins" ? 0xe4b62c : 0x291f17);
      for (let i = 0; i < 3; i++) {
        const arc = add(g, new THREE.TorusGeometry(0.29, 0.048, 9, 20, 2.3), skin, 0, 1, 0);
        arc.rotation.set(Math.PI / 2, 0, i * 2);
      }
    } else if (item.id.includes("egg")) {
      const shell = paint(0xf1e1c9);
      const whole = item.id === "whole-egg";
      for (const x of whole ? [0] : [-0.17, 0.17]) {
        const egg = add(g, new THREE.SphereGeometry(0.14, 24, 14, 0, Math.PI * 2, whole ? 0 : Math.PI / 2, Math.PI), shell, x, 1.07, 0);
        egg.scale.y = 1.3;
      }
    } else {
      const pot = paint(item.id === "pekasam-ikan" ? 0x56665e : 0x8e4931);
      add(g, new THREE.CylinderGeometry(0.19, 0.25, 0.42, 20), pot, 0, 1.1, 0);
      add(g, new THREE.CylinderGeometry(0.21, 0.21, 0.065, 24), wood, 0, 1.33, 0);
    }
  }

  const baskets = [];
  const sadis = await load("sadis", 0.44);
  for (let i = 0; i < story.familyCount; i++) {
    const basket = group(inside, (i % 3 - 1) * 0.6 - 0.65, 1.12, (Math.floor(i / 3) - 0.5) * 0.57);
    basket.add(sadis.clone());
    const cover = add(basket, new THREE.SphereGeometry(0.15, 12, 8), cloth, 0, 0.16, 0);
    cover.scale.y = 0.55;
    baskets.push({ basket, cover });
  }
  function inspect(id) {
    for (const [key, model] of objects) model.visible = key === id;
    display.rotation.y = 0;
  }
  function sync(s) {
    const construction = s.id === "start" ? 3 : s.build;
    frame.visible = construction >= 1;
    roof.visible = construction >= 2;
    inside.visible = construction >= 3;
    attic.visible = s.basket === "attic" && ["jumuo-safekeeping", "closing-reflection"].includes(s.id);
    markers.visible = s.id === "procession-formation";
    for (const [key, table] of tables) table.visible = s.id === "material-discovery" && !s.entries.includes(key);
    display.visible = s.id === "ceremonial-objects" && s.visited === "objects";
    baskets.forEach(({ basket, cover }, i) => {
      const family = Number(Object.keys(s.assignments).find(key => s.assignments[key] === i + 1));
      basket.visible = Boolean(family) && !s.delivered.includes(family);
      cover.visible = s.shares.includes(family);
    });
  }
  return { sync, inspect, display, attic };
}
