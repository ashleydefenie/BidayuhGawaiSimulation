import { createMovementKeys } from "./movement-keys.js";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GameAssetManager } from "../assets/game-asset-manager.js";
import { createPBRMaterialLibrary } from "./pbr-materials.js";
import { animateBidayuhCharacter, applyPadawanCharacterStyle } from "./character-style.js";
import { createRitualSanggar } from "../objects/sanggar-model.js";
import {
  BARUK_ALTAR_POSITION,
  BARUK_CENTER_X,
  BARUK_CENTER_Z,
  BARUK_ENTRANCE_X,
  BARUK_FLOOR_Y,
  BARUK_MODEL_SIZE,
  BARUK_SANGGAR_POSITION,
  barukFloorAt,
  isInsideBaruk,
  resolveBarukPosition
} from "./padawan-baruk.js";
import {
  canDukunEatFood,
  canDukunWalkUnderClothesline,
  constrainPadawanPosition,
  isPerihActive,
  PADAWAN_KNOWLEDGE, PADAWAN_DECOYS, canDukunFeedAnimal
} from "../rules/padawan-rules.js";

const PLAYER_HEIGHT = 1.68;
const HOUSE_FLOOR = 0.34;
function createLabel(text, scale = [1.9, 0.38, 1]) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const context = canvas.getContext("2d");
  context.fillStyle = "rgba(17,19,16,.88)";
  context.beginPath();
  context.roundRect(4, 4, 504, 104, 14);
  context.fill();
  context.strokeStyle = "#d6bc85";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#fff5dc";
  context.font = "600 29px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 256, 57, 470);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
  sprite.scale.set(...scale);
  sprite.renderOrder = 10;
  return sprite;
}

function material(color, roughness = 0.86, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, ...extra });
}

function addMesh(group, geometry, mat, position, scale = [1, 1, 1], rotation = [0, 0, 0]) {
  if (mat.aoMap && geometry.attributes.uv && !geometry.attributes.uv1) geometry.setAttribute("uv1", geometry.attributes.uv);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function createLeaf(group, mat, position, rotation = 0, size = [0.36, 0.8]) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(size[0] * 0.42, size[1] * 0.44, 0, size[1]);
  shape.quadraticCurveTo(-size[0] * 0.42, size[1] * 0.44, 0, 0);
  const leaf = addMesh(group, new THREE.ShapeGeometry(shape, 5), mat, position, [1, 1, 1], [0, 0, rotation]);
  return leaf;
}

function createOfferingModel(id, materials, ritualMaterials = {}) {
  const group = new THREE.Group();
  const leaf = ritualMaterials.leaf ?? material(0x4c6b37, 0.72, { side: THREE.DoubleSide });
  const lightLeaf = ritualMaterials.lightLeaf ?? material(0x6b8540, 0.68, { side: THREE.DoubleSide });
  const bamboo = id === "green-bamboo" ? material(0x548333) : material(0xe0b237);
  const bambooNode = material(0x7c703e, 0.84);
  const clay = new THREE.MeshPhysicalMaterial({ color: 0x744b37, roughness: 0.54, clearcoat: 0.18, clearcoatRoughness: 0.45 });
  const ceramic = new THREE.MeshPhysicalMaterial({ color: 0x8a7660, roughness: 0.48, clearcoat: 0.22, clearcoatRoughness: 0.4 });
  const riceMat = new THREE.MeshPhysicalMaterial({
    color: id === "pulut" || id === "pogang" ? 0xd9a82b : 0xefe7cf,
    roughness: 0.56,
    clearcoat: 0.08
  });
  const ivory = new THREE.MeshPhysicalMaterial({ color: 0xf1e6cf, roughness: 0.44, clearcoat: 0.14, clearcoatRoughness: 0.45 });
  const areca = material(0x8e4c2e, 0.68);
  const lime = material(0xeae4d0, 0.94);

  const addBowl = (bowlMat = clay) => {
    addMesh(group, new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(0.12, 0.01), new THREE.Vector2(0.22, 0.08),
      new THREE.Vector2(0.27, 0.19), new THREE.Vector2(0.25, 0.22)
    ], 64), bowlMat, [0, 0.02, 0]);
    addMesh(group, new THREE.TorusGeometry(0.255, 0.016, 16, 64), bowlMat, [0, 0.22, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
  };

  if (id.endsWith("-bamboo")) {
    for (let stalk = 0; stalk < 4; stalk += 1) {
      const height = 0.62 + (stalk % 2) * 0.14;
      const x = (stalk - 1.5) * 0.15;
      addMesh(group, new THREE.CylinderGeometry(0.055, 0.065, height, 32, 4), bamboo, [x, height / 2, 0.02]);
      for (let node = 0; node < 4; node += 1) {
        addMesh(group, new THREE.TorusGeometry(0.06, 0.011, 12, 32), bambooNode, [x, 0.06 + (node * height) / 3, 0.02], [1, 1, 1], [Math.PI / 2, 0, 0]);
      }
    }
    for (let leafIndex = 0; leafIndex < 6; leafIndex += 1) {
      createLeaf(group, leafIndex % 2 ? lightLeaf : leaf, [-0.12 + leafIndex * 0.05, 0.5 + (leafIndex % 2) * 0.08, 0.03], (leafIndex - 2.5) * 0.48, [0.16, 0.58]);
    }
  } else if (id === "daun-kik" || id === "sirih") {
    addMesh(group, new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(0.26, 0.015), new THREE.Vector2(0.29, 0.04)
    ], 64), bamboo, [0, 0.01, 0]);
    const count = id === "sirih" ? 7 : 6;
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const leafMesh = createLeaf(group, index % 2 ? lightLeaf : leaf, [Math.cos(angle) * 0.06, 0.07 + (index % 2) * 0.02, Math.sin(angle) * 0.06], angle, id === "sirih" ? [0.24, 0.44] : [0.34, 0.58]);
      leafMesh.rotation.x = 1.15;
    }
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.22, 0.09, 0),
      new THREE.Vector3(0, 0.11, 0.02),
      new THREE.Vector3(0.22, 0.09, 0)
    ]);
    addMesh(group, new THREE.TubeGeometry(stemCurve, 24, 0.012, 12), bambooNode, [0, 0, 0]);
  } else if (["pogang", "plain-pogang", "pulut", "white-pulut", "pekasam-babi", "pekasam-ikan", "beras-pulut", "beras-biasa", "kapur"].includes(id)) {
    addBowl(id === "pekasam-babi" || id === "pekasam-ikan" ? clay : ceramic);
    if (id === "pekasam-babi") {
      for (const [offset, rot] of [[-0.07, 0.18], [0.06, -0.22]]) {
        addMesh(group, new RoundedBoxGeometry(0.14, 0.065, 0.2, 4, 0.024), material(0x7d4534, 0.78), [offset, 0.21, 0], [1, 1, 1], [0, rot, 0]);
        addMesh(group, new RoundedBoxGeometry(0.12, 0.018, 0.17, 3, 0.008), material(0xd7ba9e, 0.72), [offset, 0.242, 0], [1, 1, 1], [0, rot, 0]);
      }
    } else if (id === "pekasam-ikan") {
      for (const side of [-1, 1]) {
        const fillet = new THREE.Group();
        addMesh(fillet, new RoundedBoxGeometry(0.11, 0.032, 0.23, 4, 0.014), material(0x8b5b38, 0.72), [0, 0, 0], [1, 1, 1], [0, side * 0.2, side * 0.1]);
        for (let score = 0; score < 5; score += 1) {
          const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.045, 0.018, -0.08 + score * 0.04),
            new THREE.Vector3(0, 0.022, -0.075 + score * 0.04),
            new THREE.Vector3(0.045, 0.018, -0.08 + score * 0.04)
          ]);
          addMesh(fillet, new THREE.TubeGeometry(curve, 16, 0.0025, 6), material(0xc48b48, 0.68), [0, 0, 0]);
        }
        fillet.position.set(side * 0.07, 0.21, 0);
        group.add(fillet);
      }
    } else if (id === "kapur") {
      addMesh(group, new THREE.SphereGeometry(0.17, 36, 20), lime, [0, 0.2, 0], [1, 0.34, 1]);
      const grains = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 8, 6), lime, 48);
      const dummy = new THREE.Object3D();
      for (let index = 0; index < 48; index += 1) {
        const angle = index * 2.399;
        const radius = Math.sqrt(index / 48) * 0.16;
        dummy.position.set(Math.cos(angle) * radius, 0.23 + (1 - radius / 0.17) * 0.03, Math.sin(angle) * radius);
        dummy.updateMatrix();
        grains.setMatrixAt(index, dummy.matrix);
      }
      group.add(grains);
    } else {
      const grainGeo = new THREE.SphereGeometry(id.startsWith("beras") ? 0.013 : 0.02, 12, 8);
      const grains = new THREE.InstancedMesh(grainGeo, riceMat, 160);
      const dummy = new THREE.Object3D();
      for (let index = 0; index < 160; index += 1) {
        const angle = index * 2.39996;
        const radius = Math.sqrt((index + 0.5) / 160) * 0.2;
        dummy.position.set(Math.cos(angle) * radius, 0.21 + (1 - radius / 0.21) * 0.045, Math.sin(angle) * radius);
        dummy.rotation.set((index % 5) * 0.4, angle, (index % 3) * 0.5);
        dummy.scale.set(1.5, 0.65, 0.72);
        dummy.updateMatrix();
        grains.setMatrixAt(index, dummy.matrix);
      }
      grains.castShadow = true;
      grains.receiveShadow = true;
      group.add(grains);
    }
  } else if (id === "telur") {
    addMesh(group, new THREE.TorusGeometry(0.11, 0.018, 16, 48), bamboo, [0, 0.02, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    const profile = Array.from({ length: 32 }, (_, index) => {
      const t = index / 31;
      return new THREE.Vector2(Math.sin(t * Math.PI) * (0.14 - t * 0.035), t * 0.36);
    });
    addMesh(group, new THREE.LatheGeometry(profile, 64), ivory, [0, 0.02, 0], [1, 1, 1], [0.1, 0, 0.12]);
  } else if (id === "buah-pinang") {
    addMesh(group, new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(0.24, 0.015), new THREE.Vector2(0.27, 0.04)
    ], 64), materials.wood ?? bamboo, [0, 0.01, 0]);
    for (let index = 0; index < 5; index += 1) {
      const angle = index * 2.4;
      const nut = addMesh(group, new THREE.SphereGeometry(0.095, 24, 16), areca,
        [Math.cos(angle) * 0.11, 0.11 + (index % 2) * 0.04, Math.sin(angle) * 0.11], [0.75, 1.2, 0.75]);
      nut.rotation.set(0.2 * index, angle, 0.15);
      addMesh(group, new THREE.ConeGeometry(0.048, 0.04, 16), leaf, [Math.cos(angle) * 0.11, 0.2 + (index % 2) * 0.04, Math.sin(angle) * 0.11]);
    }
  }
  group.traverse((object) => {
    if (object.isMesh || object.isInstancedMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return group;
}

function createLonghouse(materials, thatchMaterial, bambooMat) {
  const group = new THREE.Group();
  const wood = materials.wood;
  const darkWood = wood.clone();
  darkWood.color.set(0x947656);
  const bamboo = bambooMat ?? material(0xa99262, 0.86);
  const beam = (size, position, mat = wood) => addMesh(group, new RoundedBoxGeometry(...size, 3, 0.018), mat, position);

  beam([14.5, 0.34, 17], [0, HOUSE_FLOOR, 1.5]);
  for (let x = -6.2; x <= 6.21; x += 1.55) {
    for (const z of [-5.5, 2.5, 8]) beam([0.18, 3.1, 0.18], [x, -1.2, z], darkWood);
    if (Math.abs(x) < 0.6) continue;
    beam([0.16, 4.5, 0.16], [x, 1.95, -5.5], darkWood);
    beam([0.16, 4.5, 0.16], [x, 1.95, 8], darkWood);
  }
  beam([0.22, 3.4, 17], [-6.85, 2.05, 1.5], wood);
  beam([0.22, 3.4, 17], [6.85, 2.05, 1.5], wood);
  beam([14.5, 0.24, 0.24], [0, 3.65, -5.5], darkWood);
  beam([14.5, 0.24, 0.24], [0, 3.65, 8], darkWood);
  beam([0.16, 0.16, 17], [0, 6.35, 1.5], darkWood);

  // Timber planks, raised bamboo walkways and open longhouse sides.
  for (let z = -6.6; z < 9; z += 0.44) beam([14.35, 0.035, 0.035], [0, 0.53, z], bamboo);
  for (const x of [-6.8, 6.8]) {
    for (let z = -5.5; z <= 8; z += 1.65) beam([0.13, 1.1, 0.13], [x, 1.25, z], darkWood);
    beam([0.1, 0.1, 13.5], [x, 1.9, 1.2], bamboo);
  }
  // Roof panels use the project's thatch maps; the open gable keeps the interior legible.
  const pitch = Math.atan2(1.9, 6.8);
  const slopeLength = Math.hypot(6.8, 1.9);
  const leftRoof = addMesh(group, new THREE.BoxGeometry(slopeLength, 0.18, 18.2), thatchMaterial, [-3.4, 5.35, 1.25], [1, 1, 1], [0, 0, pitch]);
  const rightRoof = addMesh(group, new THREE.BoxGeometry(slopeLength, 0.18, 18.2), thatchMaterial, [3.4, 5.35, 1.25], [1, 1, 1], [0, 0, -pitch]);
  leftRoof.material = thatchMaterial;
  rightRoof.material = thatchMaterial;
  for (let x = -5.8; x <= 5.81; x += 0.85) {
    beam([0.12, 0.13, 17.6], [x, x < 0 ? 4.68 + Math.abs(x) * 0.28 : 4.68 + x * 0.28, 1.25], darkWood);
  }

  // Home partitions give the Perih phase a clear residential space without blocking normal exploration.
  for (const z of [-2, 1, 4, 7]) {
    beam([0.12, 2.4, 3.4], [-4.85, 1.73, z], wood);
    beam([0.12, 2.4, 3.4], [4.85, 1.73, z], wood);
  }
  const clothesline = new THREE.Group();
  addMesh(clothesline, new THREE.CylinderGeometry(0.025, 0.025, 4.1, 6), bamboo, [0, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
  for (let index = 0; index < 4; index += 1) {
    const fabric = material([0x9a3f3d, 0xd1b879, 0x334c47, 0x554156][index], 0.95, { side: THREE.DoubleSide });
    addMesh(clothesline, new THREE.PlaneGeometry(0.62, 0.74), fabric, [-1.35 + index * 0.9, -0.46, 0]);
  }
  clothesline.position.set(5.8, 3.55, -0.5);
  group.add(clothesline);
  return group;
}

function fitModelToSize(model, width, x, z, floorY = 0) {
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const scale = width / Math.max(size.x, size.z, 0.01);
  model.scale.setScalar(scale);
  model.position.set(x - center.x * scale, floorY - bounds.min.y * scale, z - center.z * scale);
  return model;
}

export function createPadawanScene({ container, onReady, onAssetError, onNearbyChange, onRestriction, onAreaChange, onGongDistance }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9aab99);
  scene.fog = new THREE.FogExp2(0x9aab99, 0.0095);
  const camera = new THREE.PerspectiveCamera(66, 1, 0.07, 180);
  camera.rotation.order = "YXZ";
  camera.position.set(0, HOUSE_FLOOR + PLAYER_HEIGHT, 5.2);
  camera.lookAt(0, 1.8, -6);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute("aria-label", "First-person Gawai Panggah village and forest scene");
  container.appendChild(renderer.domElement);

  const hemisphere = new THREE.HemisphereLight(0xe2ebdf, 0x443827, 1.05);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xffe2b2, 3.0);
  sun.position.set(-18, 25, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 90 });
  sun.shadow.bias = -0.00022;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);

  const assetManager = new GameAssetManager(renderer);
  const pbrLibrary = createPBRMaterialLibrary(renderer, scene);
  const keys = createMovementKeys(() => paused);
  const touchDirections = new Set();
  const targets = [];
  const characters = [];
  const labels = [];
  const clock = new THREE.Clock();
  const stats = { characters: 0, materials: 0, trees: 0, ferns: 0, grass: 0, rocks: 0, logs: 0 };
  let ready = false;
  let paused = true;
  let disposed = false;
  let animationId = 0;
  let activeTarget = null;
  let dragPointer = null;
  let dragX = 0;
  let dragY = 0;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let activeStage = "start";
  let procession = null;
  let nextTarget = "";
  const tables = new Map();
  const gathered = new THREE.Group();
  const doorway = new THREE.Group();
  const lamplight = new THREE.PointLight(0xffbb76, 21, 11);
  const gong = new THREE.Group();
  const stationary = new Set(["start", "elder-introduction", "ritual-readiness", "guna-offering",
    "symbolic-ceremony", "began-sandek", "historical-reflection", "completed"]);
  let perihActive = false;

  let lastRestriction = "";
  let pbrMaterials = null;
  let barukExterior = null;
  let barukInterior = null;
  let barukInteriorActive = false;

  function addTarget(id, title, description, object, position, { interactionRadius = 1.6, visible = true } = {}) {
    const target = { id, title, description, object, position: new THREE.Vector3(...position), interactionRadius, visible };
    object.userData.interactableId = id;
    object.position.set(...position);
    scene.add(object);
    const label = createLabel(title, [id === "panggah" ? 2.35 : 1.8, 0.36, 1]);
    const labelHeight = ["elder", "dukun-briefing"].includes(id) ? 2.1 : id === "mat" ? 0.8 : 1.7;
    label.position.set(position[0], position[1] + labelHeight, position[2]);
    label.visible = false;
    scene.add(label);
    labels.push({ target, label, width: label.scale.x });
    targets.push(target);
    return target;
  }

  function addCharacter(assetId, position, role, scale = 0.82) {
    return assetManager.instantiate(assetId, { useLOD: false }).then((model) => {
      const female = assetId === "characters/female";
      applyPadawanCharacterStyle(model, { female });
      model.scale.setScalar(scale);
      model.position.set(...position);
      model.userData.role = role;
      model.userData.currentAnimation = "Idle";
      model.userData.animationTime = Math.random() * 5;
      if (role === "dukun") {
        model.userData.pantang = Object.freeze({
          canWalkUnderClothesline: canDukunWalkUnderClothesline(),
          canFeedAnimal: canDukunFeedAnimal,
          canEatFood: canDukunEatFood
        });
      }
      scene.add(model);
      characters.push(model);
      stats.characters += 1;
      return model;
    });
  }

  async function instantiateGroundCover(id, placements, targetSize, { vertical = true, shadows = false } = {}) {
    const template = await assetManager.instantiate(id, { useLOD: false });
    template.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(template);
    const size = bounds.getSize(new THREE.Vector3());
    const sourceSize = vertical ? size.y : Math.max(size.x, size.y, size.z);
    const sources = [];
    template.traverse((object) => {
      if (object.isMesh) sources.push({ geometry: object.geometry, material: object.material, matrix: object.matrixWorld.clone() });
    });
    const root = new THREE.Object3D();
    const finalMatrix = new THREE.Matrix4();
    for (const source of sources) {
      const instances = new THREE.InstancedMesh(source.geometry, source.material, placements.length);
      instances.castShadow = shadows;
      instances.receiveShadow = true;
      placements.forEach(([x, z], index) => {
        const scale = targetSize(index) / Math.max(0.001, sourceSize);
        root.position.set(x, -bounds.min.y * scale, z);
        root.rotation.set(0, index * 2.39996, 0);
        root.scale.setScalar(scale);
        root.updateMatrix();
        finalMatrix.multiplyMatrices(root.matrix, source.matrix);
        instances.setMatrixAt(index, finalMatrix);
      });
      instances.instanceMatrix.needsUpdate = true;
      instances.computeBoundingSphere();
      scene.add(instances);
    }
  }

  async function loadRitualPbrMaterials() {
    const loader = new THREE.TextureLoader();
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const load = (url, color = false, repeat = 2) => loader.loadAsync(url).then((tex) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeat, repeat);
      tex.anisotropy = anisotropy;
      if (color) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    });
    const [bDiff, bNor, bArm, lDiff, lRough] = await Promise.all([
      load("/game-assets/textures/bamboo_veneer/bamboo_veneer_diff_1k.jpg", true),
      load("/game-assets/textures/bamboo_veneer/bamboo_veneer_nor_gl_1k.jpg"),
      load("/game-assets/textures/bamboo_veneer/bamboo_veneer_arm_1k.jpg").catch(() => load("/game-assets/textures/bamboo_veneer/bamboo_veneer_rough_1k.jpg")),
      load("/game-assets/textures/ritual_leaf_diffuse.jpg", true, 1),
      load("/game-assets/textures/ritual_leaf_roughness.jpg", false, 1)
    ]);
    return {
      bamboo: new THREE.MeshStandardMaterial({ map: bDiff, normalMap: bNor, roughnessMap: bArm, roughness: 0.78 }),
      leaf: new THREE.MeshPhysicalMaterial({ map: lDiff, roughnessMap: lRough, roughness: 0.64, side: THREE.DoubleSide }),
      lightLeaf: new THREE.MeshPhysicalMaterial({ map: lDiff, roughnessMap: lRough, color: 0xbcd188, roughness: 0.62, side: THREE.DoubleSide })
    };
  }

  function createGroundAndHouse(bambooMat) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180, 128, 128), pbrMaterials.ground);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.1;
    ground.receiveShadow = true;
    scene.add(ground);
    const longhouse = createLonghouse(pbrMaterials, thatchMaterial, bambooMat);
    scene.add(longhouse);

    // Shared bamboo courtyard from the longhouse frontage to the Baruk's courtyard-facing entrance.
    const courtyardLength = 11.8;
    const courtyardCenterZ = -12.6;
    const poleGeometry = new THREE.CylinderGeometry(0.065, 0.075, courtyardLength, 8);
    poleGeometry.rotateX(Math.PI / 2);
    const poleMaterials = [0xb39a68, 0x9c8051, 0xc0a875].map((tint) => {
      const mat = bambooMat.clone();
      mat.color.setHex(tint);
      return mat;
    });
    const plankXs = [];
    for (let x = -10.4; x <= 10.4; x += 0.16) plankXs.push(x);
    poleMaterials.forEach((mat, materialIndex) => {
      const positions = plankXs.filter((_, index) => index % poleMaterials.length === materialIndex);
      const poles = new THREE.InstancedMesh(poleGeometry, mat, positions.length);
      const pose = new THREE.Object3D();
      positions.forEach((x, index) => {
        pose.position.set(x, 0.19, courtyardCenterZ);
        pose.rotation.set(0, 0, 0);
        pose.updateMatrix();
        poles.setMatrixAt(index, pose.matrix);
      });
      poles.instanceMatrix.needsUpdate = true;
      poles.castShadow = true;
      poles.receiveShadow = true;
      scene.add(poles);
    });
    for (let z = -7.2; z >= -18; z -= 1.8) {
      const support = new THREE.Mesh(new RoundedBoxGeometry(21.1, 0.12, 0.16, 3, 0.02), pbrMaterials.wood);
      support.position.set(0, 0.08, z);
      support.castShadow = support.receiveShadow = true;
      scene.add(support);
    }
    return { longhouse };
  }

  function createBarukInterior(sanggarModel) {
    const interior = new THREE.Group();
    addMesh(interior, new RoundedBoxGeometry(6.6, 0.1, 6.6, 3, 0.02), pbrMaterials.wood,
      [BARUK_CENTER_X, BARUK_FLOOR_Y - 0.05, BARUK_CENTER_Z]);

    const wallMaterial = material(0x67543b, 0.94, { side: THREE.DoubleSide });
    const wallRadius = 3.3;
    const doorwayCenter = Math.asin(BARUK_ENTRANCE_X / wallRadius);
    const doorwayHalfAngle = Math.asin(1.175 / wallRadius);
    const wall = new THREE.Mesh(
      new THREE.CylinderGeometry(wallRadius, wallRadius, 2.8, 48, 1, true, doorwayCenter + doorwayHalfAngle, Math.PI * 2 - doorwayHalfAngle * 2),
      wallMaterial
    );
    wall.position.set(BARUK_CENTER_X, BARUK_FLOOR_Y + 1.4, BARUK_CENTER_Z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    interior.add(wall);

    const postMaterial = material(0x493b2b, 0.9);
    for (let index = 0; index < 12; index += 1) {
      const angle = (index / 12) * Math.PI * 2;
      const offsetFromDoor = Math.atan2(Math.sin(angle - doorwayCenter), Math.cos(angle - doorwayCenter));
      if (Math.abs(offsetFromDoor) < doorwayHalfAngle + 0.1) continue;
      const radius = 3.15;
      addMesh(interior, new THREE.CylinderGeometry(0.075, 0.09, 2.95, 12), postMaterial,
        [BARUK_CENTER_X + Math.sin(angle) * radius, BARUK_FLOOR_Y + 1.475, BARUK_CENTER_Z + Math.cos(angle) * radius]);
    }

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(3.6, 3.8, 48, 1, true),
      material(0x51402d, 1, { side: THREE.BackSide })
    );
    roof.position.set(BARUK_CENTER_X, BARUK_FLOOR_Y + 4.4, BARUK_CENTER_Z);
    roof.receiveShadow = true;
    interior.add(roof);

    sanggarModel.position.set(...BARUK_SANGGAR_POSITION);
    sanggarModel.userData.interactableId = "sanggar";
    interior.add(sanggarModel);
    sanggarModel.updateMatrixWorld(true);
    const sanggarBounds = new THREE.Box3().setFromObject(sanggarModel);
    const sanggarLabel = createLabel("Sanggar", [1.8, 0.36, 1]);
    sanggarLabel.position.set(BARUK_SANGGAR_POSITION[0], sanggarBounds.max.y + 0.42, BARUK_SANGGAR_POSITION[2]);
    interior.add(sanggarLabel);

    const altar = new THREE.Group();
    altar.position.set(...BARUK_ALTAR_POSITION);
    addMesh(altar, new RoundedBoxGeometry(1.8, 0.16, 1.2, 3, 0.025), pbrMaterials.wood, [0, 0.68, 0]);
    for (const x of [-0.7, 0.7]) for (const z of [-0.42, 0.42]) {
      addMesh(altar, new THREE.CylinderGeometry(0.055, 0.07, 0.64, 12), pbrMaterials.wood, [x, 0.32, z]);
    }
    ["pogang", "telur", "sirih"].forEach((id, index) => {
      const offering = createOfferingModel(id, pbrMaterials);
      offering.scale.setScalar(0.82);
      offering.position.set((index - 1) * 0.53, 0.77, 0);
      altar.add(offering);
    });
    interior.add(altar);
    scene.add(interior);
    interior.visible = false;

    const interiorLight = new THREE.PointLight(0xffc982, 18, 12, 2);
    interiorLight.position.set(BARUK_CENTER_X, BARUK_FLOOR_Y + 3.0, BARUK_CENTER_Z);
    interiorLight.visible = false;
    scene.add(interiorLight);

    const target = addTarget(
      "panggah",
      "Panggah · Baruk interior",
      "The community presents offerings to the spirit associated with Tengkorak Panggah, the skull kept here. It is believed to protect and bless the village.",
      new THREE.Group(),
      [BARUK_ENTRANCE_X, BARUK_FLOOR_Y, -12.6],
      { interactionRadius: 1.45 }
    );
    return { group: interior, light: interiorLight, target };
  }

  function syncBarukView() {
    const inside = isInsideBaruk(camera.position.x, camera.position.z);
    if (barukExterior) barukExterior.visible = !inside;
    if (barukInterior) {
      barukInterior.group.visible = inside;
      barukInterior.light.visible = inside;
      barukInterior.target.visible = inside;
      barukInterior.target.object.visible = inside;
    }
    if (inside !== barukInteriorActive) {
      barukInteriorActive = inside;
      if (barukInteriorActive) onAreaChange?.("inside-baruk");
    }
  }

  function createForestTrail() {
    const points = [[-5, -6], [-9, -10], [-11, -16], [-11, -21], [-11, -26]];
    const trailMaterial = pbrMaterials.ground.clone();
    trailMaterial.color.set(0x8e8064);
    trailMaterial.displacementScale = 0.018;
    for (let index = 0; index < points.length - 1; index += 1) {
      const [x1, z1] = points[index];
      const [x2, z2] = points[index + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.035, Math.hypot(dx, dz)), trailMaterial);
      plank.position.set((x1 + x2) / 2, 0.025, (z1 + z2) / 2);
      plank.rotation.y = Math.atan2(dx, dz);
      plank.receiveShadow = true;
      scene.add(plank);
    }
  }

  async function loadThatchMaterial() {
    const loader = new THREE.TextureLoader();
    const [map, normalMap, roughnessMap] = await Promise.all([
      loader.loadAsync("/game-assets/textures/thatch_roof_angled/thatch_roof_angled_diff_1k.jpg"),
      loader.loadAsync("/game-assets/textures/thatch_roof_angled/thatch_roof_angled_nor_gl_1k.jpg"),
      loader.loadAsync("/game-assets/textures/thatch_roof_angled/thatch_roof_angled_rough_1k.jpg")
    ]);
    for (const texture of [map, normalMap, roughnessMap]) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(6, 5);
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    }
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 0.98, metalness: 0 });
  }

  async function buildForest() {
    const treeSpots = [
      [-15, -27, 9], [-7, -26, 8], [-14, -19, 9], [-6, -20, 8], [-16, -13, 8],
      [-6, 18, 8], [6, 21, 9], [-5, 24, 7], [-21, -30, 7], [-29, -20, 8], [-28, -5, 7], [-24, 11, 6], [-18, 25, 8],
      [-12, -38, 8], [-3, -36, 9], [9, -35, 8], [20, -31, 7], [29, -18, 8],
      [28, 0, 7], [24, 18, 8], [16, 30, 7], [4, 34, 8], [-12, 34, 8], [-31, 16, 7]
    ];
    await Promise.all(treeSpots.map(async ([x, z, height], index) => {
      const id = index % 3 === 0 ? "environment/island-tree-secondary" : "environment/island-tree";
      const tree = await assetManager.instantiate(id, { useLOD: false });
      fitModelToSize(tree, height, x, z);
      tree.rotation.y = index * 0.93;
      scene.add(tree);
    }));
    stats.trees = treeSpots.length;
    const fernSpots = [
      [-10, -22], [-13, -18], [-15, -14], [-19, -11], [-16, 2], [-13, 13], [-10, 21], [-6, 26],
      [8, -23], [12, -19], [15, -13], [18, -7], [13, 8], [10, 19], [6, 25], [20, 23],
      [-24, -26], [-26, 7], [25, -26], [26, 12]
    ];
    await Promise.all(fernSpots.map(async ([x, z], index) => {
      const fern = await assetManager.instantiate("environment/fern", { useLOD: false });
      fitModelToSize(fern, 0.8 + index % 4 * 0.12, x, z);
      fern.rotation.y = index * 1.77;
      scene.add(fern);
    }));
    stats.ferns = fernSpots.length;

    let seed = 4291;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const scatterOutsideVillage = (count, minR, maxR) => Array.from({ length: count }, () => {
      const angle = random() * Math.PI * 2;
      const radius = minR + random() * (maxR - minR);
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    }).filter(([x, z]) => !(Math.abs(x) < 9.5 && z > -16 && z < 11));

    const grassPlacements = scatterOutsideVillage(150, 8, 30);
    const rockPlacements = scatterOutsideVillage(18, 12, 30);
    const logPlacements = scatterOutsideVillage(8, 15, 32);
    await Promise.all([
      instantiateGroundCover("environment/grass", grassPlacements, (index) => 0.32 + (index % 5) * 0.055),
      instantiateGroundCover("environment/rocks", rockPlacements, (index) => 0.72 + (index % 4) * 0.25, { vertical: false, shadows: true }),
      instantiateGroundCover("environment/dead-trunk", logPlacements, (index) => 1.8 + (index % 4) * 0.45, { vertical: false, shadows: true })
    ]);
    stats.grass = grassPlacements.length;
    stats.rocks = rockPlacements.length;
    stats.logs = logPlacements.length;
  }

  async function buildMaterialTables(ritualMaterials) {
    const positions = {
      "yellow-bamboo": [-12, -5], "green-bamboo": [-9, -5], "daun-kik": [-12, -11],
      pogang: [-3.5, -4], "plain-pogang": [-3.5, -1.4], pulut: [3.5, -4], "white-pulut": [3.5, -1.4],
      "pekasam-babi": [3.5, 1.4], "pekasam-ikan": [3.5, 4.2],
      "beras-pulut": [-3.5, 4.2], "beras-biasa": [-3.5, 7.2], telur: [3.5, 7.2],
      sirih: [-9, 5], "buah-pinang": [-3.5, 1.4], kapur: [-5.8, 1.4]
    };
    for (const item of [...PADAWAN_KNOWLEDGE.materials, ...PADAWAN_DECOYS]) {
      const [x, z] = positions[item.id];
      const table = new THREE.Group();
      addMesh(table, new RoundedBoxGeometry(1.28, 0.12, 1.05, 4, 0.025), pbrMaterials.wood, [0, 0.94, 0]);
      for (const dx of [-0.49, 0.49]) for (const dz of [-0.37, 0.37]) {
        addMesh(table, new THREE.CylinderGeometry(0.045, 0.055, 0.93, 16), pbrMaterials.wood, [dx, 0.47, dz]);
      }
      const model = new THREE.Group();
      if (item.id === "pogang" || item.id === "plain-pogang") {
        const pogang = await assetManager.instantiate("ritual/pogang", { useLOD: false });
        fitModelToSize(pogang, 0.6, 0, 0);
        pogang.traverse(mesh => {
          if (mesh.material?.name === "Cooked rice") {
            mesh.material = mesh.material.clone();
            mesh.material.color.set(item.id === "pogang" ? 0xf6b521 : 0xf4eddb);
          }
        });
        model.add(pogang);
      } else {
        model.add(createOfferingModel(item.id, pbrMaterials, ritualMaterials));
      }
      model.position.y = 1.03;
      table.add(model);
      addTarget(item.id, item.name, item.description, table, [x, x < -7 ? 0 : 0.55, z], { interactionRadius: 1.65 });
      tables.set(item.id, table);
      if (item.location) {
        const copy = model.clone();
        const i = gathered.children.length;
        copy.position.set((i % 4 - 1.5) * 0.57, 0.06, (Math.floor(i / 4) - 1) * 0.54);
        copy.scale.setScalar(0.8);
        gathered.add(copy);
        stats.materials++;
      }
    }
  }

  function buildLandmarks() {
    const points = {
      elder: [-2, 0.55, 4.5], mat: [-3.5, 0.55, 1.4], "dukun-briefing": [4, 0.55, 1],
      "forest-path": [-11, 0, -16], guna: [-11, 0, -26], procession: [3.4, 0.55, 0],
      home: [0, 0.55, 2.2], biya: [0, 0.55, 0.3], "pak-biya": [0, 0.55, -2.5],
      nyaruok: [0, 0, 12], trail: [0, 0, 20], neighbours: [0, 0, 29]
    };
    for (const [id, position] of Object.entries(points)) {
      const item = PADAWAN_KNOWLEDGE.interactables.find(entry => entry.id === id);
      addTarget(id, item.name, item.description, new THREE.Group(), position, { interactionRadius: 1.9 });
    }
    const mat = new THREE.Group();
    addMesh(mat, new THREE.BoxGeometry(2.7, 0.04, 2.1), material(0xad7e49), [0, 0, 0]);
    for (let i = -9; i <= 9; i++) {
      addMesh(mat, new THREE.BoxGeometry(2.68, 0.012, 0.04), material(Math.abs(i) > 6 ? 0x823c29 : 0xc59860), [0, 0.023, i * 0.1]);
    }
    mat.position.set(...points.mat);
    mat.add(gathered);
    scene.add(mat);
    const sleepingMat = mat.clone(false);
    sleepingMat.add(...mat.children.filter(child => child.isMesh).map(child => child.clone()));
    sleepingMat.position.set(0, 0.56, 6.7);
    scene.add(sleepingMat);

    // The bamboo grove frames the two sample colours at its edge.
    const stalk = new THREE.CylinderGeometry(0.055, 0.095, 5, 8);
    for (let i = 0; i < 18; i++) {
      const x = -15 + (i % 9) * 0.84;
      const z = -7.6 + Math.sin(i * 7) * 0.75;
      addMesh(scene, stalk, material(i % 4 ? 0x5a7739 : 0xbca13f), [x, 2.35, z], [1, 1, 1], [0, 0, Math.sin(i) * 0.12]);
    }
    // Illustrative surroundings only. The stone does not claim to reproduce Guna.
    addMesh(scene, new THREE.DodecahedronGeometry(0.86, 1), material(0x626a52), [-11, 0.44, -26], [1.25, 1, 1.1]);
    addMesh(scene, new THREE.SphereGeometry(1, 32, 18), material(0x586645), [17, -0.7, 16], [7, 5, 8]);
    addMesh(scene, new THREE.BoxGeometry(3.5, 0.04, 72), material(0x407878, 0.25), [-19, 0, 0]);
    for (let i = 0; i < 8; i++) {
      addMesh(scene, new THREE.BoxGeometry(1.8, 0.08, 9), material(i % 2 ? 0x9a804d : 0xab945b), [-13 + i * 1.9, 0, 18]);
    }
    addMesh(scene, new THREE.BoxGeometry(2.8, 0.05, 23), material(0x99805c), [0, 0.06, 21]);
    for (const x of [-5.6, 5.6]) {
      addMesh(scene, new THREE.BoxGeometry(7, 2.5, 5), pbrMaterials.wood, [x, 1.45, 33]);
      addMesh(scene, new THREE.ConeGeometry(5.7, 2.6, 4), thatchMaterial, [x, 3.9, 33], [1, 1, 0.8], [0, Math.PI / 4, 0]);
      addMesh(scene, new THREE.BoxGeometry(1.3, 2.1, 0.1), material(0x33261c), [x, 1.2, 30.5]);
    }
    for (const dx of [-2.6, 2.6]) {
      addMesh(doorway, new THREE.BoxGeometry(3.2, 3.4, 0.14), pbrMaterials.wood, [dx, 2, 2.05]);
    }
    addMesh(doorway, new THREE.BoxGeometry(2.1, 0.6, 0.18), pbrMaterials.wood, [0, 3.45, 2.05]);
    for (const x of [-0.78, 0.78]) addMesh(gong, new THREE.BoxGeometry(0.08, 1.92, 0.1), pbrMaterials.wood, [x, 0.96, 0]);
    addMesh(gong, new THREE.BoxGeometry(1.85, 0.08, 0.12), pbrMaterials.wood, [0, 1.94, 0]);
    addMesh(gong, new THREE.CylinderGeometry(0.68, 0.68, 0.18, 48), material(0x8d6230, 0.4), [0, 1.19, 0], [1, 1, 1], [Math.PI / 2, 0, 0]);
    addMesh(gong, new THREE.SphereGeometry(0.2, 24, 12), material(0xd59133, 0.28), [0, 1.19, 0.09]);
    gong.position.set(...points["pak-biya"]);
    lamplight.position.set(-1, 2.9, -0.6);
    scene.add(doorway, gong, lamplight);
  }

  async function build() {
    try {
      const assets = [
        "architecture/baruk", "ritual/pogang", "environment/island-tree", "environment/island-tree-secondary",
        "environment/fern", "environment/grass", "environment/rocks", "environment/dead-trunk",
        "characters/male", "characters/female"
      ];
      let ritualMaterials = null;
      await Promise.all([assetManager.loadAll(assets, 3), pbrLibrary.ready, loadRitualPbrMaterials(), loadThatchMaterial()])
        .then(([, pbr, ritual, thatch]) => {
          pbrMaterials = pbr;
          ritualMaterials = ritual;
          thatchMaterial = thatch;
        });
      createGroundAndHouse(ritualMaterials.bamboo);
      createForestTrail();

      barukExterior = await assetManager.instantiate("architecture/baruk", { useLOD: false });
      fitModelToSize(barukExterior, BARUK_MODEL_SIZE, BARUK_CENTER_X, BARUK_CENTER_Z);
      barukExterior.userData.interactableId = "panggah";
      scene.add(barukExterior);
      const sanggarModel = createRitualSanggar(ritualMaterials);
      barukInterior = createBarukInterior(sanggarModel);
      syncBarukView();

      await buildMaterialTables(ritualMaterials);
      buildLandmarks();
      await buildForest();

      await Promise.all([
        addCharacter("characters/male", [-3.5, HOUSE_FLOOR, 4.6], "villager"),
        addCharacter("characters/female", [3.2, HOUSE_FLOOR, 4.2], "villager"),
        addCharacter("characters/female", [-4.5, HOUSE_FLOOR, 1.2], "villager"),
        addCharacter("characters/male", [5.6, HOUSE_FLOOR, 0.2], "villager"),
        addCharacter("characters/male", [0, 0, -28], "dukun"),
        addCharacter("characters/male", [-0.9, 0, -29], "dukun"),
        addCharacter("characters/male", [0.9, 0, -30], "dukun"),
        addCharacter("characters/female", [10, 0, 4], "visitor")
      ]);
      const mainDukun = characters.filter((character) => character.userData.role === "dukun");
      procession = { actors: mainDukun, progress: 0, active: false, resolve: null };
      setStage("start");
      ready = true;
      onReady?.();
    } catch (error) {
      console.error("Padawan Gawai Panggah assets could not be loaded.", error);
      onAssetError?.(error);
    }
  }

  function targetAllowed(target) {
    if (activeStage === "item-collection") return tables.has(target.id) && target.object.visible;
    return target.id === nextTarget && !procession?.active;
  }

  function setView(x, y, z, tx, ty, tz) {
    camera.position.set(x, y, z);
    camera.lookAt(tx, ty, tz);
    syncBarukView();
  }

  function setStage(stage) {
    activeStage = stage;
    perihActive = isPerihActive(stage);
    nextTarget = "";
    blur();
    if (procession.active) {
      procession.active = false;
      procession.resolve?.(false);
      procession.resolve = null;
    }
    const views = {
      start: [17, 9, 21, 0, 2, -6],
      introduction: [0, 2, 7.6, -2, 1.45, 4.5],
      "elder-introduction": [-2, 2, 6.2, -2, 1.8, 4.5],
      "ritual-readiness": [-5, 3.1, 10, -7, 0.5, 18],
      "village-exploration": [0, 2, 6.9, -3.5, 1, 1.4],
      "item-collection": [-1, 2, 4, -3, 1.5, 0],
      "dukun-taboo-training": [2, 2, 4.2, 4, 1.5, 1],
      "preparation-validation": [-1, 2, 4, -3.5, 0.6, 1.4],
      "journey-to-guna": [-9, 2, -10, -11, 1.2, -17],
      "guna-offering": [-10, 2, -22, -11, 0.95, -26],
      "sebbang-sarang-procession": [2.5, 2, 4, 3.4, 1.2, 0],
      "panggah-entry": [0.4, 4.38, -10.55, 0, 3.8, -13.5],
      "symbolic-ceremony": [1, 4.38, -11.7, 0, 3.8, -14],
      "perih-start": [0, 2, 6.8, 0, 1.5, 2],
      "perih-restrictions": [0, 2, 5.5, 0, 1.5, 2],
      "began-sandek": [19, 6, 18, 11, 3, 8],
      biya: [0, 2, 4.4, 0, 1.5, 0],
      "pak-biya": [0, 2, 6.7, 0, 1.5, -2.5],
      nyaruok: [0, 2, 8.5, 0, 1.5, 16],
      "historical-reflection": [0, 2, 25, 0, 1.5, 30],
      completed: [14, 6, 17, 0, 2, -5]
    };
    resize();
    setView(...views[stage]);
    gathered.visible = stage === "preparation-validation";
    doorway.visible = perihActive || stage === "biya";
    lamplight.visible = stage === "pak-biya";
    gong.visible = lamplight.visible || stage === "panggah-entry" || stage === "symbolic-ceremony";
    if (lamplight.visible) gong.position.set(0, 0.55, -2.5);
    else gong.position.set(2.2, BARUK_FLOOR_Y, -14.7);
    scene.fog.density = ["journey-to-guna", "guna-offering", "began-sandek"].includes(stage) ? 0.042 : 0.012;
    for (const table of tables.values()) table.visible = stage === "item-collection";
    const residents = characters.filter(actor => actor.userData.role === "villager");
    residents.forEach((actor, i) => {
      actor.visible = !perihActive && stage !== "item-collection";
      const positions = [[-2, 4.5], [4.8, 3.2], [-5, -2], [4.8, -2]];
      if (stage === "pak-biya") positions.splice(0, 4, [-2, -2], [2, -2], [-2, 0], [2, 0]);
      if (stage === "nyaruok" || stage === "historical-reflection") positions.splice(0, 4, [-1.6, 29], [1.6, 29], [-1.5, 12], [1.5, 12]);
      const [x, z] = positions[i];
      actor.position.set(x, z > 10 ? 0.08 : 0.55, z);
      actor.rotation.y = z > 10 ? Math.PI : 0;
    });
    const visitor = characters.find(actor => actor.userData.role === "visitor");
    visitor.visible = stage === "biya";
    visitor.position.set(stage === "biya" ? 1.8 : 0, 0.55, stage === "biya" ? -1.8 : -6);
    procession.actors.forEach((actor, i) => {
      const placements = {
        "dukun-taboo-training": [4 - i * 1.7, 0.55, 1 - i],
        "preparation-validation": [-4 + i * 1.7, 0.55, -1],
        "journey-to-guna": [-10.5 - i * 0.5, 0, -13 - i],
        "guna-offering": [-12.6 + i * 1.6, 0, i === 1 ? -27.5 : -25.5],
        "sebbang-sarang-procession": [0.4, 0.55, 6 + i * 1.3],
        "panggah-entry": [-1.6 + i * 1.6, BARUK_FLOOR_Y, -14.4],
        "symbolic-ceremony": [-1.6 + i * 1.6, BARUK_FLOOR_Y, -14.4],
        "began-sandek": [14.9 + i * 1.25, 4.08, 15 - i * 0.65]
      };
      actor.visible = Boolean(placements[stage]);
      if (actor.visible) actor.position.set(...placements[stage]);
      actor.rotation.y = ["journey-to-guna", "sebbang-sarang-procession", "began-sandek"].includes(stage) ? Math.PI : 0;
      actor.userData.currentAnimation = "Idle";
    });
    updateTarget();
  }

  function updateTarget() {
    let closest = null;
    let closestDistance = Infinity;
    for (const target of targets) {
      if (!targetAllowed(target) || !target.visible) continue;
      const distance = Math.hypot(target.position.x - camera.position.x, target.position.z - camera.position.z);
      if (distance > target.interactionRadius) continue;
      if (distance < closestDistance) {
        closest = target;
        closestDistance = distance;
      }
    }
    if (closest?.id !== activeTarget?.id) {
      activeTarget = closest;
      onNearbyChange?.(closest ? { id: closest.id, title: closest.title, description: closest.description } : null);
    }
    labels.forEach(({ target, label, width }) => {
      const distance = camera.position.distanceTo(label.position);
      label.visible = targetAllowed(target) && target.visible && distance < (tables.has(target.id) ? 5 : 20);
      if (label.visible) {
        // Cap labels at close range while keeping distant landmarks readable.
        const size = Math.min(width, distance * Math.min(0.48, 285 / container.clientHeight));
        label.scale.set(size, size * 0.2, 1);
      }
    });
  }

  function resolveMovement(x, z) {
    let nextX = THREE.MathUtils.clamp(x, -33, 33);
    let nextZ = THREE.MathUtils.clamp(z, -39, 39);
    if (activeStage === "sebbang-sarang-procession") {
      nextZ = THREE.MathUtils.clamp(nextZ, -5, 7.5);
      nextX = THREE.MathUtils.clamp(nextX, 0, 6.3);
    }
    if (activeStage === "panggah-entry") {
      nextX = THREE.MathUtils.clamp(nextX, -3, 3);
      nextZ = THREE.MathUtils.clamp(nextZ, -16.4, -10.48);
    } else if (nextZ < -6.2 && Math.abs(nextX) < 4 && nextZ > -18) {
      return [camera.position.x, camera.position.z];
    }
    const constrained = constrainPadawanPosition(nextX, nextZ, activeStage);
    if (constrained.restricted) {
      nextX = constrained.x;
      nextZ = constrained.z;
      const restrictionId = activeStage;
      const message = perihActive ? "Perih is active. Stay inside your home until Biya."
        : activeStage === "dukun-taboo-training" ? "The Dukun must go around the clothesline."
        : "Keep the centre clear. Remain beside the procession until the Dukun enter the Panggah.";
      if (lastRestriction !== restrictionId) onRestriction?.(message);
      lastRestriction = restrictionId;
    } else {
      lastRestriction = "";
    }
    const resolved = resolveBarukPosition(
      { x: camera.position.x, z: camera.position.z },
      { x: nextX, z: nextZ }
    );
    return [resolved.x, resolved.z];
  }

  function animate(timestamp) {
    if (disposed) return;
    animationId = requestAnimationFrame(animate);
    const elapsed = clock.getDelta();
    const delta = Math.min(elapsed, 0.05);
    if (ready && activeStage === "start" && !reduceMotion) {
      const sweep = Math.sin(timestamp * 0.00017);
      camera.position.set(17 + sweep * 4, 9 + sweep, 21 - sweep * 3);
      camera.lookAt(0, 2, -6);
    }
    if (!paused) {
      for (const character of characters) {
        if (!character.visible) continue;
        character.userData.animationTime += delta;
        animateBidayuhCharacter(character, character.userData.currentAnimation ?? "Idle", character.userData.animationTime);
      }
      if (procession?.active) {
        procession.progress = Math.min(1, procession.progress + Math.min(elapsed, 0.25) / 8.5);
        const p = procession.progress;
        procession.actors.forEach((actor, index) => {
          const z = THREE.MathUtils.lerp(6 + index * 1.3, -12.7 + index * 0.9, p);
          actor.position.set(0.4, z > -6.2 ? 0.55 : barukFloorAt(0.4, z), z);
          actor.userData.currentAnimation = p < 1 ? "Walk" : "Idle";
        });
        const middle = procession.actors[1].position;
        camera.lookAt(middle.x, middle.y + 1.15, middle.z);
        onGongDistance?.(camera.position.distanceTo(middle));
        if (p >= 1) {
          procession.active = false;
          procession.resolve?.(procession.actors.every(actor => isInsideBaruk(actor.position.x, actor.position.z)));
          procession.resolve = null;
        }
      }
      if (activeStage === "journey-to-guna") {
        procession.actors.forEach((actor, index) => {
          const targetZ = Math.max(-26 - index * 0.6, camera.position.z - 3 - index);
          const step = Math.min(3 * delta, Math.max(0, actor.position.z - targetZ));
          actor.position.z -= step;
          actor.userData.currentAnimation = step > 0 ? "Walk" : "Idle";
        });
      }
      if (activeStage === "pak-biya") onGongDistance?.(camera.position.distanceTo(gong.position));
      const forwardInput = Number(keys.has("up") || touchDirections.has("up")) - Number(keys.has("down") || touchDirections.has("down"));
      const sideInput = Number(keys.has("right") || touchDirections.has("right")) - Number(keys.has("left") || touchDirections.has("left"));
      if (!stationary.has(activeStage) && !procession.active && (forwardInput || sideInput)) {
        const direction = new THREE.Vector3(sideInput, 0, forwardInput).normalize().multiplyScalar(4.2 * delta);
        const forward = new THREE.Vector3(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y));
        const right = new THREE.Vector3(Math.cos(camera.rotation.y), 0, -Math.sin(camera.rotation.y));
        const desired = camera.position.clone().addScaledVector(forward, direction.z).addScaledVector(right, direction.x);
        [camera.position.x, camera.position.z] = resolveMovement(desired.x, desired.z);
      }
      if (!stationary.has(activeStage)) {
        const playerHeight = barukFloorAt(camera.position.x, camera.position.z) + PLAYER_HEIGHT;
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, playerHeight, Math.min(1, delta * 12));
      }
      syncBarukView();
      updateTarget();
    }
    renderer.render(scene, camera);
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    // Keep the subject in the unobstructed part of the view beside the story.
    const framing = activeStage !== "start" && activeStage !== "completed";
    const dx = framing && width > 690 ? -Math.min(204, width * 0.215) : 0;
    const dy = framing && width <= 690 ? height * 0.205 : 0;
    camera.setViewOffset(width, height, dx, dy, width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  function pointerDown(event) {
    if (paused || event.button !== 0) return;
    dragPointer = event.pointerId;
    dragX = event.clientX;
    dragY = event.clientY;
    renderer.domElement.setPointerCapture(event.pointerId);
    renderer.domElement.classList.add("is-looking");
  }
  function pointerMove(event) {
    if (paused || event.pointerId !== dragPointer) return;
    camera.rotation.y -= (event.clientX - dragX) * 0.0022;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - (event.clientY - dragY) * 0.0022, -1.42, 1.42);
    dragX = event.clientX;
    dragY = event.clientY;
  }
  function pointerUp(event) {
    if (event.pointerId === dragPointer) {
      dragPointer = null;
      renderer.domElement.classList.remove("is-looking");
    }
  }
  function blur() { keys.clear(); touchDirections.clear(); dragPointer = null; }

  let thatchMaterial = material(0x92794e, 0.96);
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  window.addEventListener("keydown", keys.keyDown);
  window.addEventListener("keyup", keys.keyUp);
  window.addEventListener("blur", blur);
  renderer.domElement.addEventListener("pointerdown", pointerDown);
  renderer.domElement.addEventListener("pointermove", pointerMove);
  renderer.domElement.addEventListener("pointerup", pointerUp);
  renderer.domElement.addEventListener("pointercancel", pointerUp);
  resize();
  build();
  animate();

  return {
    setStage,
    setObjective(id, collected, day) {
      const previousTarget = nextTarget;
      nextTarget = id;
      if (activeStage === "item-collection") {
        for (const [key, table] of tables) table.visible = !collected.includes(key);
      }
      if (activeStage === "dukun-taboo-training" && !id && previousTarget === "dukun-briefing") {
        setView(4.6, 2, 2.7, 5.3, 2.5, -0.5);
      }
      if (activeStage === "perih-restrictions") {
        characters.find(actor => actor.userData.role === "visitor").visible = day === 2;
        if (day > 1) setView(0, 2, 4.4, 0, 1.52, -6);
      }
      updateTarget();
    },
    showLonghouse() { setView(16, 7, 19, 0, 2, -4); },
    returnIndoors() {
      if (activeStage === "perih-restrictions") setView(0, 2, 5.5, 0, 1.5, 2);
    },
    setPaused(value) {
      paused = Boolean(value);
      blur();
      if (paused) {
        activeTarget = null;
        onNearbyChange?.(null);
      }
    },
    setDirection(direction, pressed) {
      if (pressed) touchDirections.add(direction);
      else touchDirections.delete(direction);
    },
    startProcession() {
      if (activeStage !== "sebbang-sarang-procession" || !ready || !procession || procession.active) return Promise.resolve(false);
      setView(3.4, 2, 0, 0, 1.6, 6);
      procession.progress = 0;
      procession.active = true;
      characters.filter((character) => character.userData.role === "dukun").forEach((actor) => { actor.userData.currentAnimation = "Walk"; });
      return new Promise((resolve) => { procession.resolve = resolve; });
    },
    setTimeOfDay(hour) {
      const night = hour < 6 || hour > 18;
      if (night) {
        scene.background = new THREE.Color(0x142441);
      } else if (pbrMaterials?.environment?.background) {
        scene.background = pbrMaterials.environment.background;
      } else {
        scene.background = new THREE.Color(0x9aab99);
      }
      scene.fog?.color.set(night ? 0x273137 : 0x9aab99);
      const muted = perihActive || activeStage === "sebbang-sarang-procession";
      sun.position.set(-18 + (hour - 10) * 4, 25 - Math.abs(hour - 12), 14);
      sun.color.set(hour >= 16 ? 0xffae73 : 0xffe2b2);
      sun.intensity = night ? 0.28 : muted ? 1.75 : 3;
      hemisphere.intensity = night ? 0.56 : 1.12;
    },
    setQuality(level) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, level === "low" ? 0.85 : level === "balanced" ? 1.35 : 1.8));
      renderer.shadowMap.enabled = level !== "low";
      sun.castShadow = level !== "low";
      resize();
    },
    focusTarget(id) {
      const target = targets.find((entry) => entry.id === id);
      if (!target || !targetAllowed(target) || paused) return false;
      const { x, y, z } = target.position;
      const reverse = activeStage === "nyaruok";
      const offset = tables.has(id) ? 1.08 : reverse ? -1.4 : id === "pak-biya" ? 1.86 : 1.38;
      const eye = barukFloorAt(x, z + offset) + PLAYER_HEIGHT;
      const height = id === "mat" ? 0.24 : tables.has(id) ? 1.18 : 1.12;
      setView(x, eye, z + offset, x, y + height, z);
      updateTarget();
      return true;
    },
    getSnapshot() {
      return { ready, paused, stage: activeStage, perihActive, activeTarget: activeTarget?.id ?? "", camera: camera.position.toArray(), insideBaruk: isInsideBaruk(camera.position.x, camera.position.z), floorY: barukFloorAt(camera.position.x, camera.position.z), ...stats, manifest: assetManager.getReport() };
    },
    dispose() {
      disposed = true;
      procession?.resolve?.(false);
      cancelAnimationFrame(animationId);
      observer.disconnect();
      window.removeEventListener("keydown", keys.keyDown);
      window.removeEventListener("keyup", keys.keyUp);
      window.removeEventListener("blur", blur);
      renderer.domElement.removeEventListener("pointerdown", pointerDown);
      renderer.domElement.removeEventListener("pointermove", pointerMove);
      renderer.domElement.removeEventListener("pointerup", pointerUp);
      renderer.domElement.removeEventListener("pointercancel", pointerUp);
      characters.forEach((character) => character.userData.mixer?.stopAllAction());
      renderer.dispose();
    }
  };
}
