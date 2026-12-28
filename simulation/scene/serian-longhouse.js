import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { SERIAN_HOUSEHOLDS } from "../rules/serian-rules.js";
import {
  ENTRANCE_OPENING,
  JULANG_SPOTS,
  LONGHOUSE_INTERIOR,
  LONGHOUSE_WALLS,
  WALL_THICKNESS
} from "./serian-layout.js";

export const FLOOR_HEIGHT = 0.32;

const WALL_HEIGHT = 3;
const RIDGE_HEIGHT = 8.8;
// pbr-materials.js already repeats the wood maps twice, so 8 m of UVs gives one 4 m image.
const WOOD_METRES_PER_REPEAT = 8;
const THATCH_METRES_PER_REPEAT = 3;
// The Julang is a brass tray, as the spec's glossary says.
const TRAY_PROFILE = [
  new THREE.Vector2(0.001, 0),
  new THREE.Vector2(0.3, 0.012),
  new THREE.Vector2(0.42, 0.05),
  new THREE.Vector2(0.47, 0.1),
  new THREE.Vector2(0.49, 0.12)
];

const { minX, maxX, minZ, maxZ } = LONGHOUSE_INTERIOR;
// The roof and gables sit on the outer faces of the walls, so the roof covers every wall top.
const outerLeftX = minX - WALL_THICKNESS;
const outerRightX = maxX + WALL_THICKNESS;
const frontEaveZ = maxZ + WALL_THICKNESS;
const backEaveZ = minZ - WALL_THICKNESS;
const ridgeZ = (frontEaveZ + backEaveZ) / 2;

// UVs are in metres on each face, so the texture scale stays the same whatever the size of the face.
function applyWorldUVs(geometry, metresPerRepeat) {
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const ax = Math.abs(normal.getX(i));
    const ay = Math.abs(normal.getY(i));
    const az = Math.abs(normal.getZ(i));
    let u;
    let v;
    if (ax >= ay && ax >= az) {
      u = z;
      v = y;
    } else if (ay >= az) {
      u = x;
      v = z;
    } else {
      u = x;
      v = y;
    }
    uv.setXY(i, u / metresPerRepeat, v / metresPerRepeat);
  }
  uv.needsUpdate = true;
}

function box({ minX: x0, maxX: x1, minY, maxY, minZ: z0, maxZ: z1 }, material) {
  const geometry = new RoundedBoxGeometry(x1 - x0, maxY - minY, z1 - z0, 3, Math.min(0.045, (maxY - minY) * 0.12, WALL_THICKNESS * 0.08));
  applyWorldUVs(geometry, WOOD_METRES_PER_REPEAT);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set((x0 + x1) / 2, (minY + maxY) / 2, (z0 + z1) / 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function surface(vertices, indices, metresPerRepeat) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((vertices.length / 3) * 2), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  applyWorldUVs(geometry, metresPerRepeat);
  return geometry;
}

function roofSlope(eaveZ) {
  return surface([
    outerLeftX, WALL_HEIGHT, eaveZ,
    outerRightX, WALL_HEIGHT, eaveZ,
    outerRightX, RIDGE_HEIGHT, ridgeZ,
    outerLeftX, RIDGE_HEIGHT, ridgeZ
  ], [0, 1, 2, 0, 2, 3], THATCH_METRES_PER_REPEAT);
}

function gable(x) {
  return surface([
    x, WALL_HEIGHT, frontEaveZ,
    x, WALL_HEIGHT, backEaveZ,
    x, RIDGE_HEIGHT, ridgeZ
  ], [0, 1, 2], WOOD_METRES_PER_REPEAT);
}

// Seeded so the thatch looks the same on every load.
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createThatchTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  const random = seededRandom(7);
  const shades = ["#9c7c46", "#4f3a1d", "#b89a62", "#7a5c31", "#3e2c15"];
  context.fillStyle = "#6d5329";
  context.fillRect(0, 0, size, size);
  for (let i = 0; i < 2400; i += 1) {
    const x = random() * size;
    const y = random() * size;
    const length = 14 + random() * 16;
    const angle = 1.2 + (random() - 0.5) * 0.3;
    context.strokeStyle = shades[Math.floor(random() * shades.length)];
    context.globalAlpha = 0.45 + random() * 0.45;
    context.lineWidth = 0.8 + random() * 1.4;
    // Strokes that cross an edge are also drawn on the far side, so the texture tiles without seams.
    for (const offsetX of [-size, 0, size]) {
      for (const offsetY of [-size, 0, size]) {
        context.beginPath();
        context.moveTo(x + offsetX, y + offsetY);
        context.lineTo(x + offsetX + Math.cos(angle) * length, y + offsetY + Math.sin(angle) * length);
        context.stroke();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function addArchitecturalDetail(group, wood, thatchMaterial) {
  const dummy = new THREE.Object3D();
  const boardGeometry = new RoundedBoxGeometry(0.18, 0.035, maxZ - minZ, 2, 0.006);
  const boards = new THREE.InstancedMesh(boardGeometry, wood, 160);
  for (let index = 0; index < 160; index += 1) {
    dummy.position.set(minX + (index + 0.5) * (maxX - minX) / 160, FLOOR_HEIGHT + 0.008, (minZ + maxZ) / 2);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    boards.setMatrixAt(index, dummy.matrix);
  }
  boards.receiveShadow = true;
  group.add(boards);

  const postGeometry = new THREE.CylinderGeometry(0.11, 0.15, WALL_HEIGHT, 32, 8);
  const posts = new THREE.InstancedMesh(postGeometry, wood, 14);
  for (let index = 0; index < 14; index += 1) {
    const side = index % 2 ? maxZ - 0.25 : minZ + 0.25;
    const x = minX + Math.floor(index / 2) * 5;
    // Keep the centre of the entrance clear for the guests and performers.
    dummy.position.set(x === 0 && index % 2 ? ENTRANCE_OPENING.maxX + 0.12 : x, WALL_HEIGHT / 2, side);
    dummy.updateMatrix();
    posts.setMatrixAt(index, dummy.matrix);
  }
  posts.castShadow = posts.receiveShadow = true;
  group.add(posts);

  const fibreGeometry = new THREE.CylinderGeometry(0.006, 0.01, 1, 8, 3);
  const fibreCount = 2400;
  const fibres = new THREE.InstancedMesh(fibreGeometry, thatchMaterial, fibreCount);
  const random = seededRandom(418);
  const up = new THREE.Vector3(0, 1, 0);
  for (let index = 0; index < fibreCount; index += 1) {
    const front = index % 2 === 0;
    const eave = front ? frontEaveZ : backEaveZ;
    const start = new THREE.Vector3(minX + random() * (maxX - minX), RIDGE_HEIGHT, ridgeZ);
    const end = new THREE.Vector3(start.x + (random() - 0.5) * 0.08, WALL_HEIGHT + random() * 0.07, eave);
    const direction = end.clone().sub(start);
    const length = direction.length();
    dummy.position.copy(start).lerp(end, 0.5 + (random() - 0.5) * 0.15);
    dummy.quaternion.setFromUnitVectors(up, direction.normalize());
    dummy.scale.set(1, length * (0.3 + random() * 0.4), 1);
    dummy.updateMatrix();
    fibres.setMatrixAt(index, dummy.matrix);
  }
  fibres.castShadow = true;
  group.add(fibres);
}

export function createSerianLonghouse({ wood }) {
  const group = new THREE.Group();
  group.name = "serian-longhouse";

  const floor = box({ minX, maxX, minY: 0, maxY: FLOOR_HEIGHT, minZ, maxZ }, wood);
  const threshold = box({
    minX: ENTRANCE_OPENING.minX,
    maxX: ENTRANCE_OPENING.maxX,
    minY: 0,
    maxY: FLOOR_HEIGHT,
    minZ: maxZ,
    maxZ: maxZ + WALL_THICKNESS
  }, wood);
  const walls = LONGHOUSE_WALLS.map((wall) => box({ ...wall, minY: 0, maxY: WALL_HEIGHT }, wood));
  group.add(floor, threshold, ...walls);

  const thatch = createThatchTexture();
  const roofMaterial = new THREE.MeshStandardMaterial({
    map: thatch,
    roughness: 0.95,
    metalness: 0,
    side: THREE.DoubleSide
  });
  const gableMaterial = wood.clone();
  gableMaterial.side = THREE.DoubleSide;
  const roof = [roofSlope(frontEaveZ), roofSlope(backEaveZ)].map((geometry) => {
    const mesh = new THREE.Mesh(geometry, roofMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  });
  const gables = [gable(outerLeftX), gable(outerRightX)].map((geometry) => {
    const mesh = new THREE.Mesh(geometry, gableMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  });
  group.add(...roof, ...gables);
  addArchitecturalDetail(group, wood, roofMaterial);

  const loader = new THREE.TextureLoader();
  const brassMap = loader.load("/game-assets/textures/aged_brass_diffuse.jpg");
  brassMap.colorSpace = THREE.SRGBColorSpace;
  const brassNormal = loader.load("/game-assets/textures/aged_brass_normal.png");
  const brassRoughness = loader.load("/game-assets/textures/aged_brass_roughness.jpg");
  [brassMap, brassNormal, brassRoughness].forEach((map) => { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; });
  const brass = new THREE.MeshPhysicalMaterial({
    map: brassMap,
    normalMap: brassNormal,
    roughnessMap: brassRoughness,
    color: 0xffffff,
    metalness: 0.88,
    roughness: 0.32,
    clearcoat: 0.08,
    side: THREE.DoubleSide
  });
  const padiMaterial = new THREE.MeshStandardMaterial({ color: 0xd8b25c, roughness: 0.82, metalness: 0 });
  const trayGeometry = new THREE.LatheGeometry(TRAY_PROFILE, 160);
  const padiGeometry = new THREE.SphereGeometry(0.006, 12, 8);
  const trays = new Map();
  SERIAN_HOUSEHOLDS.forEach((household, index) => {
    const spot = JULANG_SPOTS[index];
    const trayGroup = new THREE.Group();
    trayGroup.position.set(spot.x, FLOOR_HEIGHT, spot.z);
    const tray = new THREE.Mesh(trayGeometry, brass);
    tray.castShadow = true;
    tray.receiveShadow = true;
    tray.visible = false;
    const padi = new THREE.InstancedMesh(padiGeometry, padiMaterial, 180);
    const grain = new THREE.Object3D();
    const random = seededRandom(500 + index);
    for (let grainIndex = 0; grainIndex < 180; grainIndex += 1) {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random()) * 0.34;
      grain.position.set(Math.cos(angle) * radius, 0.04 + random() * 0.02, Math.sin(angle) * radius);
      grain.rotation.set(random(), random(), random() * Math.PI);
      grain.scale.set(1.8, 0.7, 0.75);
      grain.updateMatrix();
      padi.setMatrixAt(grainIndex, grain.matrix);
    }
    padi.visible = false;
    padi.castShadow = true;
    trayGroup.add(tray, padi);
    group.add(trayGroup);
    trays.set(household.id, { tray, padi });
  });

  return {
    group,
    setJulangPresence(householdId, { julang, padi }) {
      const entry = trays.get(householdId);
      if (!entry) return;
      entry.tray.visible = Boolean(julang);
      entry.padi.visible = Boolean(padi);
    },
    dispose() {
      const geometries = new Set();
      group.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
      });
      geometries.forEach((geometry) => geometry.dispose());
      [roofMaterial, gableMaterial, brass, padiMaterial].forEach((material) => material.dispose());
      thatch.dispose();
      [brassMap, brassNormal, brassRoughness].forEach((map) => map.dispose());
    }
  };
}
