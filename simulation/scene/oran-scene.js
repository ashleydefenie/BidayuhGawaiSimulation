import { createMovementKeys } from "./movement-keys.js";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RITUAL_ITEMS, getDetailsById, constrainKupuo } from "../rules/oran-rules.js";
import { DANCE_ROUNDS, STAGES, STAGE_DETAILS, STAGE_TARGETS, foodReady, observed } from "../fsm/oran-fsm.js";
import { GameAssetManager } from "../assets/game-asset-manager.js";
import { animateBidayuhCharacter, applyBidayuhCharacterStyle } from "./character-style.js";
import { createPBRMaterialLibrary, applyWoodMaterials } from "./pbr-materials.js";
import {
  createCharacter,
  createRitualObject,
  createVillageHouse,
  ritualMaterial
} from "../objects/oran-object-models.js";

const WORLD_LIMIT = 29;
const PLAYER_HEIGHT = 1.68;
const NEAR_ENTER_DISTANCE = 1.6;
const NEAR_EXIT_DISTANCE = 2.1;
const PLAYER_RADIUS = 0.34;
const DANCE_ROUND_SECONDS = 8;

const STAGE_VIEWS = {
  INTRODUCTION: { position: [8, PLAYER_HEIGHT, 16.8], target: [8, 1.45, 13] },
  NGAWAH: { position: [-9, PLAYER_HEIGHT, 17], target: [-15, 0.6, 13] },
  BORI_ORAN_EXPLORATION: { position: [0, PLAYER_HEIGHT, 11], target: [0, 1.5, 0] },
  FOOD_PREPARATION: { position: [15.5, PLAYER_HEIGHT, 16], target: [16, 1, 10] },
  ITEM_COLLECTION: { position: [10, PLAYER_HEIGHT, 13], target: [15, 1, 8] },
  ELDER_ARRIVAL: { position: [5, PLAYER_HEIGHT, 7], target: [4, 1.2, -5] },
  STRUCTURE_CONSTRUCTION: { position: [2.55, PLAYER_HEIGHT, 4.7], target: [0, 1.45, 0] },
  SACRIFICIAL_OFFERING: { position: [-1.5, PLAYER_HEIGHT, 3.5], target: [-5, 0.8, -3] },
  SADIS_PREPARATION: { position: [5, PLAYER_HEIGHT, 3], target: [6, 1.1, -5] },
  PAAD_SADIS: { position: [0, PLAYER_HEIGHT, 3.2], target: [0, 1.1, 0] },
  NGOPAK_BAWAR: { position: [0, PLAYER_HEIGHT, 4.2], target: [0, 1.35, 0] },
  GONDANG_OGUONG: { position: [0, PLAYER_HEIGHT, 7], target: [-2, 1.2, 0] },
  RITUAL_DANCE: { position: [0, PLAYER_HEIGHT, 7.5], target: [0, 1.2, 0] },
  FINAL_OFFERING: { position: [0, PLAYER_HEIGHT, 6], target: [0, 1.3, 0] },
  FEASTING: { position: [11, PLAYER_HEIGHT, 10], target: [7, 1, 6] },
  AJANG_EXCHANGE: { position: [10, PLAYER_HEIGHT, 10], target: [6, 1.2, 4] },
  CLEARING_BORI_ORAN: { position: [0, PLAYER_HEIGHT, 12], target: [0, 1.2, 0] },
  PORIS_DECLARATION: { position: [0, PLAYER_HEIGHT, 6.6], target: [0, 1, 10] },
  COMPLETED: { position: [0, PLAYER_HEIGHT, 13], target: [0, 1, 10] }
};

const OBJECT_PLACEMENTS = {
  "bori-oran": [0, 0, -7],
  bawar: [0, 0, 0],
  "depan-bori-oran": [0, 0, 5.5],
  tajur: [-3.5, 0, -1],
  "wood-fire": [-5, 0, -3],
  "boris-swing": [7.5, 0, -6],
  "gondang-oguong": [-5.5, 0, 1],
  pakuob: [0, 0, 10],
  ajang: [7, 0, 6],
  "purut-station": [12.5, 0, 11],
  "pogang-station": [15.5, 0, 11],
  "sukoi-station": [18.5, 0, 11],
  "skuud-station": [16, 0, 14],
  "land-observation": [-17, 0.02, 14],
  "dead-snake": [-12.5, 0.02, 11.5],
  "griak-bird": [-15, 4.3, 16],
  juah: [2.4, 0, -3],
  "sina-atuk": [-4.1, 0.75, -2.2]
};

const CHARACTER_HOME = {
  pinyigar: [5.5, 0, -8],
  pinotog: [7, 0, -8.5],
  nyoma: [8.5, 0, -8],
  pinyimong: [10, 0, -8.5],
  "dayung-boris": [12, 0, -8]
};

function makeGroundTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  context.fillStyle = "#556144";
  context.fillRect(0, 0, 256, 256);
  let seed = 7183;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < 5500; index += 1) {
    const light = random() > 0.5;
    context.fillStyle = light ? "rgba(193,181,118,.07)" : "rgba(21,39,25,.09)";
    const size = 0.4 + random() * 1.6;
    context.fillRect(random() * 256, random() * 256, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(18, 18);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeSky() {
  const geometry = new THREE.SphereGeometry(85, 32, 16);
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      topColor: { value: new THREE.Color(0x708f91) },
      horizonColor: { value: new THREE.Color(0xe8c88f) },
      bottomColor: { value: new THREE.Color(0xc5b07b) }
    },
    vertexShader: "varying vec3 vWorld; void main(){ vec4 world = modelMatrix * vec4(position,1.0); vWorld = world.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying vec3 vWorld; uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; void main(){ float h=normalize(vWorld).y; vec3 c=mix(horizonColor,topColor,smoothstep(0.0,.65,h)); c=mix(bottomColor,c,smoothstep(-.2,.05,h)); gl_FragColor=vec4(c,1.0); }"
  });
  return new THREE.Mesh(geometry, material);
}

function createLabel(id) {
  const details = getDetailsById(id);
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const context = canvas.getContext("2d");
  context.fillStyle = "rgba(20,25,19,.88)";
  context.beginPath();
  context.roundRect(5, 5, 502, 102, 16);
  context.fill();
  context.strokeStyle = "rgba(222,188,116,.85)";
  context.lineWidth = 3;
  context.stroke();
  context.font = "600 31px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#fff4d8";
  context.fillText(details?.name ?? id, 256, 56, 470);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(2.6, 0.57, 1);
  sprite.renderOrder = 10;
  sprite.userData.labelFor = id;
  return sprite;
}

function pathSegment(scene, start, end, width = 2.2) {
  const from = new THREE.Vector3(start[0], 0.018, start[1]);
  const to = new THREE.Vector3(end[0], 0.018, end[1]);
  const midpoint = from.clone().add(to).multiplyScalar(0.5);
  const length = from.distanceTo(to);
  const geometry = new THREE.PlaneGeometry(width, length, 8, 24);
  geometry.rotateX(-Math.PI / 2);
  const path = new THREE.Mesh(geometry, ritualMaterial(0x8c7954));
  path.position.copy(midpoint);
  path.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
  path.receiveShadow = true;
  path.userData.groundPath = true;
  scene.add(path);
  return path;
}

function createTree(x, z, scale = 1) {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.38 * scale, 4.8 * scale, 9),
    ritualMaterial(0x514230)
  );
  trunk.position.y = 2.4 * scale;
  trunk.castShadow = true;
  group.add(trunk);
  for (let lobe = 0; lobe < 5; lobe += 1) {
    const angle = (lobe / 5) * Math.PI * 2;
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry((1.25 + (lobe % 2) * 0.2) * scale, 1),
      ritualMaterial(lobe % 2 ? 0x405b39 : 0x4c6640)
    );
    crown.position.set(Math.cos(angle) * 0.9 * scale, (4.7 + (lobe % 3) * 0.35) * scale, Math.sin(angle) * 0.9 * scale);
    crown.scale.y = 0.8;
    crown.castShadow = true;
    group.add(crown);
  }
  group.position.set(x, 0, z);
  return group;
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
      const closestX = THREE.MathUtils.clamp(nextX, collider.minX, collider.maxX);
      const closestZ = THREE.MathUtils.clamp(nextZ, collider.minZ, collider.maxZ);
      const dx = nextX - closestX;
      const dz = nextZ - closestZ;
      const distance = Math.hypot(dx, dz);
      if (distance >= radius) continue;
      if (distance === 0) {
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

export function chooseNearbyTarget(candidates, currentId = "", { enter = NEAR_ENTER_DISTANCE, exit = NEAR_EXIT_DISTANCE } = {}) {
  const eligible = candidates.filter((candidate) => Number.isFinite(candidate.distance)
    && (candidate.distance <= enter || (candidate.id === currentId && candidate.distance <= exit)));
  const useAim = eligible.some((candidate) => Number.isFinite(candidate.aim));
  const shadowed = new Set(useAim ? [] : eligible.flatMap((candidate) => candidate.ancestorIds ?? []));
  let best = null;
  let bestScore = Infinity;
  for (const candidate of eligible) {
    if (shadowed.has(candidate.id)) continue;
    const score = useAim ? candidate.distance * 0.3 + (candidate.aim ?? 0) * 6 : candidate.distance;
    if (!best || score < bestScore || (score === bestScore && candidate.id === currentId)) {
      best = candidate;
      bestScore = score;
    }
  }
  return best?.id ?? "";
}

export function createOranScene({
  container,
  onInteract,
  onNearbyChange,
  onBoundary,
  onReady,
  onAssetError,
  onEventComplete,
  onDanceProgress,
  onPaadStepComplete
}) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x9da283, 0.009);

  const camera = new THREE.PerspectiveCamera(66, 1, 0.08, 160);
  camera.rotation.order = "YXZ";
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  container.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("aria-label", "First-person realistic 3D farming and ritual environment");
  renderer.domElement.tabIndex = 0;

  const renderTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.addPass(new RenderPass(scene, camera));
  const ambientOcclusion = new GTAOPass(scene, camera, 1, 1);
  ambientOcclusion.blendIntensity = 0.72;
  composer.addPass(ambientOcclusion);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.1, 0.26, 1.05);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let usePostprocessing = true;
  const assetManager = new GameAssetManager(renderer);
  const pbrLibrary = createPBRMaterialLibrary(renderer, scene);
  const realisticTrees = [];
  const realisticFerns = [];
  const productionStats = { grass: 0, rocks: 0, logs: 0, culturalObjects: 0, riggedCharacters: 0 };

  const hemisphere = new THREE.HemisphereLight(0xe5ede0, 0x4b402d, 0.95);
  scene.add(hemisphere);
  const sunlight = new THREE.DirectionalLight(0xffdfaa, 3.05);
  sunlight.position.set(-18, 28, 15);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -30;
  sunlight.shadow.camera.right = 30;
  sunlight.shadow.camera.top = 30;
  sunlight.shadow.camera.bottom = -30;
  sunlight.shadow.camera.near = 1;
  sunlight.shadow.camera.far = 75;
  sunlight.shadow.bias = -0.00025;
  sunlight.shadow.normalBias = 0.025;
  scene.add(sunlight);
  const skyFill = new THREE.DirectionalLight(0xb8d1ca, 0.32);
  skyFill.position.set(18, 12, -16);
  scene.add(skyFill);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ map: makeGroundTexture(), roughness: 1, color: 0xb9bea1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const clearing = new THREE.Mesh(new THREE.CircleGeometry(12, 64), ritualMaterial(0x8c815b));
  clearing.rotation.x = -Math.PI / 2;
  clearing.position.y = 0.012;
  clearing.receiveShadow = true;
  scene.add(clearing);
  pathSegment(scene, [0, 11], [0, 24], 2.6);
  pathSegment(scene, [0, 12], [15, 15], 2.2);
  pathSegment(scene, [-2, 12], [-15, 15], 1.8);
  pathSegment(scene, [8, 3], [15, 9], 1.8);
  pathSegment(scene, [7, 6], [16, 6], 1.8);

  const colliders = [];
  const houseModels = [];
  const houses = [
    { x: 20, z: -13, width: 7, depth: 4.5, rotation: -0.25 },
    { x: -18, z: -14, width: 5, depth: 4, rotation: 0.35 },
    { x: 22, z: 19, width: 5.5, depth: 4, rotation: -0.5 }
  ];
  for (const details of houses) {
    const house = createVillageHouse(details.width, details.depth);
    house.position.set(details.x, 0, details.z);
    house.rotation.y = details.rotation;
    scene.add(house);
    houseModels.push(house);
    colliders.push({
      type: "box",
      minX: details.x - details.width * 0.58,
      maxX: details.x + details.width * 0.58,
      minZ: details.z - details.depth * 0.75,
      maxZ: details.z + details.depth * 0.75
    });
  }

  const shelter = new THREE.Group();
  for (const [x, z] of [[10.5, 8.5], [20.5, 8.5], [10.5, 15.8], [20.5, 15.8]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.2, 8), ritualMaterial(0x5f4932));
    post.position.set(x, 1.6, z);
    post.castShadow = true;
    shelter.add(post);
  }
  const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.18, 8.6), ritualMaterial(0x71633f));
  shelterRoof.position.set(15.5, 3.2, 12.1);
  shelterRoof.rotation.z = -0.05;
  shelterRoof.castShadow = true;
  shelter.add(shelterRoof);
  scene.add(shelter);

  const collectionTable = new THREE.Group();
  const collectionTop = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 1.5), ritualMaterial(0x795b3c));
  collectionTop.position.set(15.7, 0.97, 7.8);
  collectionTop.castShadow = true;
  collectionTop.receiveShadow = true;
  collectionTable.add(collectionTop);
  for (const x of [12.6, 18.8]) {
    for (const z of [7.25, 8.35]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.94, 0.14), ritualMaterial(0x59432e));
      leg.position.set(x, 0.47, z);
      leg.castShadow = true;
      collectionTable.add(leg);
    }
  }
  scene.add(collectionTable);

  const swayingTrees = [];
  const treePositions = [
    [-26, -22], [-20, -24], [-12, -25], [-3, -26], [7, -25], [16, -24], [26, -20],
    [-27, -10], [-26, 1], [-27, 12], [-25, 23], [-16, 25], [-7, 26], [4, 26], [14, 26], [27, 24],
    [27, 11], [28, 0], [26, -9], [-20, 18], [-22, 8], [23, 6], [-10, -18], [11, -19]
  ];
  for (let index = 0; index < 48; index += 1) {
    const angle = index / 48 * Math.PI * 2;
    const radius = 32 + (index % 4) * 3.2;
    treePositions.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  treePositions.forEach(([x, z], index) => {
    const tree = createTree(x, z, 0.85 + (index % 4) * 0.09);
    scene.add(tree);
    swayingTrees.push(tree);
    colliders.push({ type: "circle", x, z, radius: 0.42 });
  });

  const grassGeometry = new THREE.ConeGeometry(0.055, 0.48, 3);
  const grass = new THREE.InstancedMesh(grassGeometry, ritualMaterial(0x6f7c47), 900);
  const grassMatrix = new THREE.Object3D();
  let grassSeed = 91827;
  const grassRandom = () => {
    grassSeed = (grassSeed * 1664525 + 1013904223) >>> 0;
    return grassSeed / 4294967296;
  };
  for (let index = 0; index < 900; index += 1) {
    const x = grassRandom() * 56 - 28;
    const z = grassRandom() * 56 - 28;
    grassMatrix.position.set(x, 0.22, z);
    grassMatrix.rotation.y = grassRandom() * Math.PI;
    const scale = 0.55 + grassRandom() * 0.8;
    grassMatrix.scale.set(scale, scale, scale);
    grassMatrix.updateMatrix();
    grass.setMatrixAt(index, grassMatrix.matrix);
  }
  grass.instanceMatrix.needsUpdate = true;
  scene.add(grass);

  const objects = new Map();
  const labels = [];
  const register = (id, object, position = [0, 0, 0]) => {
    object.position.set(...position);
    scene.add(object);
    if (!objects.has(id)) objects.set(id, object);
    object.traverse((child) => {
      if (child.userData.interactableId && !objects.has(child.userData.interactableId)) {
        objects.set(child.userData.interactableId, child);
      }
    });
    if (getDetailsById(id)) {
      const label = createLabel(id);
      const bounds = new THREE.Box3().setFromObject(object);
      const center = bounds.getCenter(new THREE.Vector3());
      label.position.set(center.x, Number.isFinite(bounds.max.y) ? bounds.max.y + 0.55 : position[1] + 2, center.z);
      // Keep the name below the toolbar even with the tall bamboo foliage.
      if (id === "bawar") label.position.y = 2.8;
      label.visible = false;
      scene.add(label);
      labels.push(label);
    }
    return object;
  };

  for (const [id, position] of Object.entries(OBJECT_PLACEMENTS)) register(id, createRitualObject(id), position);
  for (const item of RITUAL_ITEMS.filter((entry) => entry.collectible)) register(item.id, createRitualObject(item.id), item.position);

  colliders.push(
    { type: "box", minX: -2.5, maxX: 2.5, minZ: -9, maxZ: -5.3 },
    { type: "circle", x: 0, z: 0, radius: 0.48 },
    { type: "box", minX: 11.3, maxX: 19.7, minZ: 10.3, maxZ: 11.8 },
    { type: "box", minX: 14.8, maxX: 17.2, minZ: 13.3, maxZ: 14.7 }
  );

  const characters = {};
  for (const role of ["pinyigar", "pinotog", "nyoma", "pinyimong", "dayung-boris"]) {
    const character = createCharacter(role);
    applyBidayuhCharacterStyle(character, { female: role === "dayung-boris" });
    character.userData.parts.headCloth = character.userData.mascotHeadCloth;
    register(role, character, CHARACTER_HOME[role]);
    characters[role] = character;
    colliders.push({ type: "circle", x: CHARACTER_HOME[role][0], z: CHARACTER_HOME[role][2], radius: 0.25 });
  }
  const extraDayung = [createCharacter("dayung-boris", 1), createCharacter("dayung-boris", 2)];
  extraDayung.forEach((character, index) => {
    applyBidayuhCharacterStyle(character, { female: true });
    character.userData.parts.headCloth = character.userData.mascotHeadCloth;
    character.userData.interactableId = "";
    character.position.set(13.2 + index * 1.2, 0, -8);
    scene.add(character);
  });
  const troupe = [characters.pinyigar, characters.pinyimong, characters["dayung-boris"], ...extraDayung];

  const highlight = new THREE.Box3Helper(new THREE.Box3(), 0xf0c66f);
  highlight.material.depthTest = false;
  highlight.material.transparent = true;
  highlight.material.opacity = 0.85;
  highlight.renderOrder = 8;
  highlight.visible = false;
  scene.add(highlight);

  const nearbyBounds = new THREE.Box3();
  const meshBounds = new THREE.Box3();
  const keys = createMovementKeys(() => paused);
  const touchDirections = new Set();
  const clock = new THREE.Clock();
  let paused = true;
  let disposed = false;
  let ready = false;
  let currentStage = STAGES.START;
  let activeTargets = [];
  let nearbyId = "";
  let lookSensitivity = 1;
  let dragPointer = null;
  let dragMoved = false;
  let dragX = 0;
  let dragY = 0;
  let animationId = 0;
  let lastPausedFrame = 0;
  let ceremony = null;
  let bobTime = 0;
  let latestState = null;

  let ritualFireLight = null;

  function findRigBone(model, name) {
    const sanitized = name.replaceAll(".", "");
    let result = null;
    model.traverse((object) => {
      if (!result && object.isBone && (object.name === name || object.name === sanitized)) result = object;
    });
    return result;
  }

  function setupPerformance(model, role) {
    const mixer = new THREE.AnimationMixer(model);
    const actions = {};
    for (const clip of model.userData.animations ?? []) actions[clip.name] = mixer.clipAction(clip);
    model.userData.mixer = mixer;
    model.userData.actions = actions;
    model.userData.interactableId = role;
    model.userData.parts = {
      leftArm: findRigBone(model, "upperarm01.L") ?? new THREE.Object3D(),
      rightArm: findRigBone(model, "upperarm01.R") ?? new THREE.Object3D(),
      leftLeg: findRigBone(model, "upperleg01.L") ?? new THREE.Object3D(),
      rightLeg: findRigBone(model, "upperleg01.R") ?? new THREE.Object3D(),
      headCloth: model.userData.mascotHeadCloth,
      juah: null,
      bells: null,
      gong: null
    };
    model.userData.parts.headCloth.visible = false;
    playPerformance(model, "Idle", 0);
  }

  function attachAtModelPoint(model, boneName, prop, position) {
    const bone = findRigBone(model, boneName);
    if (!bone) return;
    model.userData.mixer?.update(0);
    model.updateMatrixWorld(true);
    bone.add(prop);
    const worldPosition = model.localToWorld(new THREE.Vector3(...position));
    prop.position.copy(bone.worldToLocal(worldPosition));
    const boneRotation = bone.getWorldQuaternion(new THREE.Quaternion()).invert();
    const modelRotation = model.getWorldQuaternion(new THREE.Quaternion());
    prop.quaternion.copy(boneRotation.multiply(modelRotation));
  }

  async function attachPerformanceProps(model, role) {
    if (["pinyigar", "pinotog", "nyoma"].includes(role)) {
      const basket = await assetManager.instantiate("ritual/juah", { useLOD: false });
      basket.scale.setScalar(0.58);
      attachAtModelPoint(model, "wrist.L", basket, [-0.68, 0.9, 0.2]);
      model.userData.parts.juah = basket;
    }
    if (role === "pinyigar") {
      const sadis = await assetManager.instantiate("ritual/sadis", { useLOD: false });
      sadis.scale.setScalar(0.5);
      attachAtModelPoint(model, "wrist.L", sadis, [-0.42, 0.9, 0.15]);
      model.userData.sadis = sadis;
      const bells = await assetManager.instantiate("ritual/biraranh", { useLOD: false });
      bells.scale.setScalar(1.1);
      attachAtModelPoint(model, "wrist.R", bells, [0.68, 0.95, 0.2]);
      model.userData.parts.bells = bells;
    }
    if (role === "pinyimong") {
      const gong = await assetManager.instantiate("ritual/gondang-oguong", { useLOD: false, nodeName: "sanang-gong" });
      gong.scale.setScalar(0.68);
      attachAtModelPoint(model, "wrist.L", gong, [-0.68, 1, 0.2]);
      model.userData.parts.gong = gong;
    }
  }

  function playPerformance(character, clipName, fade = 0.22) {
    const actions = character.userData.actions;
    if (!actions?.[clipName] || character.userData.currentClip === clipName) return;
    const next = actions[clipName];
    const previous = actions[character.userData.currentClip];
    next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(fade).play();
    previous?.fadeOut(fade);
    character.userData.currentClip = clipName;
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

  async function upgradeEnvironment() {
    try {
      const ritualAssetIds = [...new Set([
        ...Object.keys(OBJECT_PLACEMENTS),
        ...RITUAL_ITEMS.filter((item) => item.collectible).map((item) => item.id)
      ])].filter((id) => id !== "pogang").map((id) => `ritual/${id}`);
      const assetIds = [
        "environment/island-tree", "environment/island-tree-secondary", "environment/fern",
        "environment/grass", "environment/rocks", "environment/dead-trunk",
        "architecture/baruk", "ritual/pogang", "ritual/sadis", "ritual/biraranh",
        "characters/male", "characters/female",
        ...ritualAssetIds
      ];
      const [materials] = await Promise.all([pbrLibrary.ready, assetManager.loadAll(assetIds, 3)]);
      ground.material = materials.ground;
      clearing.material = materials.clearing;
      scene.traverse((object) => {
        if (object.userData.groundPath) object.material = materials.clearing;
      });

      for (let index = 0; index < houseModels.length; index += 1) {
        const original = houseModels[index];
        const model = await assetManager.instantiate("architecture/baruk");
        const bounds = new THREE.Box3().setFromObject(model);
        const scale = (5.95 + index * 0.35) / Math.max(0.01, bounds.max.y - bounds.min.y);
        model.scale.setScalar(scale);
        model.position.set(original.position.x, -bounds.min.y * scale, original.position.z);
        model.rotation.y = original.rotation.y;
        original.removeFromParent();
        houseModels[index] = model;
        scene.add(model);
      }

      const shelterModel = await assetManager.instantiate("ritual/bori-oran", { useLOD: false });
      const shelterBounds = new THREE.Box3().setFromObject(shelterModel);
      const shelterScale = 4.4 / Math.max(0.01, shelterBounds.max.y - shelterBounds.min.y);
      shelterModel.scale.set(shelterScale * 2.15, shelterScale, shelterScale * 1.75);
      shelterModel.position.set(15.5, -shelterBounds.min.y * shelterScale, 12.1);
      shelter.removeFromParent();
      scene.add(shelterModel);
      const preparationTable = await assetManager.instantiate("ritual/ajang", { useLOD: false });
      preparationTable.scale.set(2.7, 1, 1.05);
      preparationTable.position.set(15.7, 0, 7.8);
      collectionTable.removeFromParent();
      scene.add(preparationTable);

      const culturalRoots = [...objects.entries()].filter(([id, object]) => object.parent === scene && id !== "pogang" && !characters[id]);
      for (const [id, original] of culturalRoots) {
        const model = await assetManager.instantiate(`ritual/${id}`, { useLOD: false });
        model.position.copy(original.position);
        model.rotation.copy(original.rotation);
        model.scale.copy(original.scale);
        model.userData.interactableId = id;
        model.traverse((child) => {
          if (getDetailsById(child.name)) {
            child.userData.interactableId = child.name;
            objects.set(child.name, child);
          }
        });
        original.removeFromParent();
        objects.set(id, model);
        scene.add(model);
        productionStats.culturalObjects += 1;
      }
      // The Paad Sadis basket is already part of the Bawar model. The
      // Pinyigar adds his own offering to the middle tier after the dance.
      const finalOffering = await assetManager.instantiate("ritual/sadis", { useLOD: false });
      finalOffering.position.set(0.1, 0.60, 0.12);
      finalOffering.scale.setScalar(0.3);
      finalOffering.visible = false;
      objects.get("bawar").add(finalOffering);
      objects.set("final-offering", finalOffering);
      const pogang = await assetManager.instantiate("ritual/pogang");
      const originalPogang = objects.get("pogang");
      const pogangBounds = new THREE.Box3().setFromObject(pogang);
      const pogangScale = 1.05 / Math.max(0.01, pogangBounds.max.y - pogangBounds.min.y);
      pogang.scale.setScalar(pogangScale);
      pogang.position.copy(originalPogang.position);
      pogang.position.y -= pogangBounds.min.y * pogangScale;
      pogang.userData.interactableId = "pogang";
      originalPogang.removeFromParent();
      objects.set("pogang", pogang);
      scene.add(pogang);

      for (const [role, original] of Object.entries(characters)) {
        const model = await assetManager.instantiate(role === "dayung-boris" ? "characters/female" : "characters/male", { useLOD: false });
        applyBidayuhCharacterStyle(model, { female: role === "dayung-boris" });
        setupPerformance(model, role);
        await attachPerformanceProps(model, role);
        model.position.copy(original.position);
        model.rotation.copy(original.rotation);
        original.removeFromParent();
        characters[role] = model;
        objects.set(role, model);
        scene.add(model);
        productionStats.riggedCharacters += 1;
      }
      for (let index = 0; index < extraDayung.length; index += 1) {
        const original = extraDayung[index];
        const model = await assetManager.instantiate("characters/female", { useLOD: false });
        applyBidayuhCharacterStyle(model, { female: true });
        setupPerformance(model, "dayung-boris");
        model.position.copy(original.position);
        model.rotation.copy(original.rotation);
        original.removeFromParent();
        extraDayung[index] = model;
        scene.add(model);
        productionStats.riggedCharacters += 1;
      }
      troupe.splice(0, troupe.length, characters.pinyigar, characters.pinyimong, characters["dayung-boris"], ...extraDayung);

      await Promise.all(treePositions.map(async ([x, z], index) => {
        const model = await assetManager.instantiate("environment/island-tree");
        const bounds = new THREE.Box3().setFromObject(model);
        const scale = (7.2 + (index % 4) * 0.85) / Math.max(0.01, bounds.max.y - bounds.min.y);
        model.scale.setScalar(scale);
        model.position.set(x, -bounds.min.y * scale, z);
        model.rotation.y = index * 1.73;
        scene.add(model);
        realisticTrees.push(model);
        swayingTrees[index].removeFromParent();
      }));
      for (const [index, [x, z]] of [[-34, -18], [34, -14], [-32, 22], [32, 28]].entries()) {
        const model = await assetManager.instantiate("environment/island-tree-secondary");
        const bounds = new THREE.Box3().setFromObject(model);
        const scale = (11 + index * 0.8) / Math.max(0.01, bounds.max.y - bounds.min.y);
        model.scale.setScalar(scale);
        model.position.set(x, -bounds.min.y * scale, z);
        model.rotation.y = index * 1.91;
        scene.add(model);
        realisticTrees.push(model);
      }

      const fernPlacements = Array.from({ length: 48 }, (_, index) => {
        const angle = index * 2.39996;
        const radius = 11.5 + (index % 8) * 2.1;
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      }).filter(([x, z]) => !(x > 7 && x < 22 && z > 4.5 && z < 17));
      await Promise.all(fernPlacements.map(async ([x, z], index) => {
        const model = await assetManager.instantiate("environment/fern");
        const bounds = new THREE.Box3().setFromObject(model);
        const scale = (0.55 + (index % 4) * 0.16) / Math.max(0.01, bounds.max.y - bounds.min.y);
        model.scale.setScalar(scale);
        model.position.set(x, -bounds.min.y * scale, z);
        model.rotation.y = index * 2.13;
        scene.add(model);
        realisticFerns.push(model);
      }));

      let seed = 91827;
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const scatter = (count, minimumRadius) => Array.from({ length: count }, () => {
        const angle = random() * Math.PI * 2;
        const radius = minimumRadius + random() * (28 - minimumRadius);
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      }).filter(([x, z]) => !(x > 9 && x < 22 && z > 6 && z < 18));
      const grassPlacements = scatter(180, 7.5);
      const rockPlacements = scatter(24, 12);
      const logPlacements = scatter(10, 15);
      await Promise.all([
        instantiateGroundCover("environment/grass", grassPlacements, (index) => 0.32 + (index % 5) * 0.055),
        instantiateGroundCover("environment/rocks", rockPlacements, (index) => 0.7 + (index % 4) * 0.28, { vertical: false, shadows: true }),
        instantiateGroundCover("environment/dead-trunk", logPlacements, (index) => 1.8 + (index % 4) * 0.45, { vertical: false, shadows: true })
      ]);
      grass.removeFromParent();
      productionStats.grass = grassPlacements.length;
      productionStats.rocks = rockPlacements.length;
      productionStats.logs = logPlacements.length;
      ritualFireLight = new THREE.PointLight(0xff6b28, 9, 7, 2);
      ritualFireLight.position.set(-5, 0.65, -3);
      scene.add(ritualFireLight);
      const elder = await assetManager.instantiate("characters/male", { useLOD: false });
      applyBidayuhCharacterStyle(elder, { female: false });
      register("family-elder", elder, [8, 0, 13]);
      const timber = new THREE.MeshStandardMaterial({ color: 0x87583a });
      const dark = new THREE.MeshStandardMaterial({ color: 0x311f17 });
      function beam(group, x, y, z, width, height, depth, material = timber) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        group.add(mesh);
        return mesh;
      }
      const table = new THREE.Group();
      beam(table, 0, 0.82, 0, 1.65, 0.1, 1.1);
      for (const x of [-0.68, 0.68]) for (const z of [-0.4, 0.4]) beam(table, x, 0.42, z, 0.1, 0.84, 0.1);
      const rice = await assetManager.instantiate("ritual/cooked-rice", { useLOD: false });
      rice.position.set(0, 0.88, 0);
      table.add(rice);
      register("cooked-rice-station", table, [9.5, 0, 11]);
      const carving = new THREE.Group();
      beam(carving, 0, 0.8, 0, 0.38, 1.6, 0.35);
      for (const x of [-0.09, 0.09]) beam(carving, x, 1.39, 0.18, 0.07, 0.04, 0.02, dark);
      beam(carving, 0, 1.29, 0.19, 0.05, 0.12, 0.07);
      beam(carving, 0, 1.17, 0.18, 0.18, 0.03, 0.02, dark);
      register("carving", carving, [-1.9, 0, 5.5]);
      const supports = new THREE.Group();
      for (const x of [-0.32, 0.32]) beam(supports, x, 0.65, 0, 0.15, 1.5, 0.15).rotation.x = -0.46;
      beam(supports, 0, 0.78, -0.05, 0.9, 0.12, 0.25);
      register("sanar", supports, [1.9, 0, 5.5]);
      const marker = new THREE.MeshBasicMaterial({ color: 0xe1bc69, side: THREE.DoubleSide });
      const sites = { "forest-floor": [-12.5, 11.5], "tree-sounds": [-15, 16], "bawar-site": [0, 0],
        "side-path": [10, 6] };
      for (const [id, [x, z]] of Object.entries(sites)) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.68, 36), marker);
        ring.rotation.x = -Math.PI / 2;
        register(id, ring, [x, 0.055, z]);
      }
      objects.set("headgear", characters.pinyigar.userData.parts.headCloth);
      objects.get("juah").removeFromParent();
      objects.set("juah", characters.pinyigar.userData.parts.juah);
      if (currentStage === STAGES.START) setMenuView();
      else setStage(currentStage, latestState);
      ready = true;
      onReady?.();
    } catch (error) {
      console.error("The production 3D assets could not be loaded.", error);
      onAssetError?.(error);
    }
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    const framed = currentStage !== STAGES.START && currentStage !== STAGES.COMPLETED;
    const portrait = width <= 700;
    camera.setViewOffset(width, height, framed && !portrait ? -Math.min(205, width * 0.22) : 0,
      framed && portrait ? height * 0.2 : 0, width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
  }

  // Box3.setFromObject would also count hidden descendants, such as a stage prop hidden inside bawar.
  function expandVisibleBounds(node, box) {
    if (!node.visible) return;
    node.updateWorldMatrix(false, false);
    if (node.geometry) {
      if (node.geometry.boundingBox === null) node.geometry.computeBoundingBox();
      meshBounds.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld);
      box.union(meshBounds);
    }
    for (const child of node.children) expandVisibleBounds(child, box);
  }

  function isShownInScene(object) {
    for (let node = object; node && node !== scene; node = node.parent) {
      if (!node.visible) return false;
    }
    return true;
  }

  function findNearbyTarget() {
    if (paused) return "";
    const { x, z } = camera.position;
    const viewDirection = camera.getWorldDirection(new THREE.Vector3());
    const candidates = [];
    for (const id of activeTargets) {
      const object = objects.get(id);
      if (!object || !isShownInScene(object)) continue;
      nearbyBounds.makeEmpty();
      expandVisibleBounds(object, nearbyBounds);
      if (nearbyBounds.isEmpty()) continue;
      const dx = Math.max(nearbyBounds.min.x - x, 0, x - nearbyBounds.max.x);
      const dz = Math.max(nearbyBounds.min.z - z, 0, z - nearbyBounds.max.z);
      const ancestorIds = [];
      for (let node = object.parent; node && node !== scene; node = node.parent) {
        if (node.userData.interactableId) ancestorIds.push(node.userData.interactableId);
      }
      const targetDirection = nearbyBounds.getCenter(new THREE.Vector3()).sub(camera.position).normalize();
      const aim = Math.acos(THREE.MathUtils.clamp(viewDirection.dot(targetDirection), -1, 1));
      candidates.push({ id, distance: Math.hypot(dx, dz), aim, ancestorIds });
    }
    return chooseNearbyTarget(candidates, nearbyId);
  }

  function updateNearby() {
    const next = findNearbyTarget();
    if (next === nearbyId) return;
    nearbyId = next;
    highlight.visible = Boolean(next);
    if (next) {
      nearbyBounds.makeEmpty();
      expandVisibleBounds(objects.get(next), nearbyBounds);
      highlight.box.copy(nearbyBounds).expandByScalar(0.035);
    }
    onNearbyChange?.(next);
  }

  function setObjectScale(id, scale) {
    const object = objects.get(id);
    if (object) object.scale.setScalar(scale);
  }

  function resetCharacters() {
    for (const [role, character] of Object.entries(characters)) {
      character.position.set(...CHARACTER_HOME[role]);
      character.rotation.set(0, 0, 0);
      character.visible = true;
      const parts = character.userData.parts;
      parts.leftArm.rotation.set(0, 0, -0.12);
      parts.rightArm.rotation.set(0, 0, 0.12);
      parts.leftLeg.rotation.set(0, 0, 0);
      parts.rightLeg.rotation.set(0, 0, 0);
      parts.headCloth.visible = false;
      if (parts.juah) parts.juah.visible = true;
      playPerformance(character, role === "pinyigar" ? "Carry" : "Idle", 0);
    }
    extraDayung.forEach((character, index) => {
      character.position.set(13.2 + index * 1.2, 0, -8);
      character.rotation.set(0, 0, 0);
      character.visible = true;
      playPerformance(character, "Idle", 0);
    });
  }

  function applyCompletedEvent(stageId) {
    [...Object.values(characters), ...extraDayung].forEach((character) => playPerformance(character, "Idle"));
    if (![STAGES.FINAL_OFFERING, STAGES.CLEARING_BORI_ORAN].includes(stageId)) playPerformance(characters.pinyigar, "Carry");
    if (stageId === STAGES.ELDER_ARRIVAL || stageId === STAGES.STRUCTURE_CONSTRUCTION) {
      characters.pinyigar.position.set(1.8, 0, 1.8);
      characters.pinotog.position.set(1.5, 0, -1.2);
      characters.nyoma.position.set(-2, 0, 1.5);
      setObjectScale("bawar", 1);
      setObjectScale("tajur", 1);
    } else if (stageId === STAGES.SADIS_PREPARATION) {
      characters.pinyigar.position.set(3.2, 0, -2.5);
      characters.pinyigar.userData.parts.headCloth.visible = true;
      characters["dayung-boris"].position.set(7, 0.85, -6);
      extraDayung[0].position.set(8, 0.85, -6);
      extraDayung[1].position.set(6.4, 0, -4.5);
    } else if (stageId === STAGES.GONDANG_OGUONG || stageId === STAGES.RITUAL_DANCE) {
      troupe.forEach((character, index) => {
        const angle = Math.PI / 2 - index * 0.32;
        character.position.set(Math.cos(angle) * 3.35, 0, Math.sin(angle) * 3.35);
        character.rotation.y = -angle;
      });
    } else if (stageId === STAGES.FINAL_OFFERING) {
      characters.pinyigar.position.set(0, 0, 1.5);
      characters.pinyigar.userData.sadis.visible = false;
      objects.get("final-offering").visible = true;
    } else if (stageId === STAGES.FEASTING || stageId === STAGES.AJANG_EXCHANGE) {
      const seats = [[5, 0, 5], [8.8, 0, 5], [6, 0, 8], [9, 0, 8], [5, 0, 7]];
      troupe.forEach((character, index) => character.position.set(...seats[index]));
    } else if (stageId === STAGES.CLEARING_BORI_ORAN) {
      for (const id of ["bori-oran", "bawar", "tajur", "gondang-oguong", "depan-bori-oran"]) objects.get(id).visible = false;
      setObjectScale("pakuob", 1);
      objects.get("pakuob").visible = true;
      characters.pinyigar.position.set(1.5, 0, 9);
    }
  }

  function setStage(stageId, state = null) {
    latestState = state;
    ceremony = null;
    keys.clear();
    touchDirections.clear();
    currentStage = stageId;
    sunlight.position.x = -18;
    sunlight.color.set(0xffdfaa);
    activeTargets = STAGE_TARGETS[stageId] ?? [];
    if (nearbyId) {
      nearbyId = "";
      highlight.visible = false;
      onNearbyChange?.("");
    }
    resetCharacters();

    for (const [id, object] of objects) {
      if (!object.userData.interactableId || object.parent === scene) object.visible = true;
    }
    for (const item of RITUAL_ITEMS.filter((entry) => entry.collectible)) {
      objects.get(item.id).visible = !state?.inventory.includes(item.id);
    }
    objects.get("pakuob").visible = false;
    objects.get("pakuob").scale.setScalar(0.01);
    objects.get("sina-atuk").visible = stageId === STAGES.SACRIFICIAL_OFFERING;
    for (const id of ["bori-oran", "depan-bori-oran", "gondang-oguong"]) setObjectScale(id, 1);
    objects.get("live-chicken").position.set(...getDetailsById("live-chicken").position);
    objects.get("land-observation").visible = true;
    objects.get("bawar-sadis").visible = state?.paadSadisStep > 0;
    const finalOffering = objects.get("final-offering");
    if (finalOffering) finalOffering.visible = Boolean(state?.eventCompleted[STAGES.FINAL_OFFERING]);

    if (stageId === STAGES.ELDER_ARRIVAL && !state?.eventCompleted[stageId]) {
      characters.pinyigar.position.set(4, 0, -19);
      characters.pinotog.position.set(5.5, 0, -20);
      characters.nyoma.position.set(7, 0, -21);
    }
    if (stageId === STAGES.STRUCTURE_CONSTRUCTION && !state?.eventCompleted[stageId]) {
      setObjectScale("bawar", 0.01);
      setObjectScale("tajur", 0.01);
    } else {
      setObjectScale("bawar", 1);
      setObjectScale("tajur", 1);
    }

    const sceneNumber = STAGE_DETAILS[stageId]?.scene ?? 0;
    for (const id of ["bawar", "tajur"]) objects.get(id).visible = sceneNumber >= 7;
    for (const id of ["carving", "sanar"]) if (objects.has(id)) objects.get(id).visible = sceneNumber >= 3 && sceneNumber < 15;
    if (objects.has("family-elder")) objects.get("family-elder").visible = stageId === STAGES.INTRODUCTION || stageId === STAGES.COMPLETED;
    const performance = sceneNumber === 12 || sceneNumber === 13;
    const leader = characters.pinyigar.userData;
    if (leader.sadis) {
      leader.sadis.visible = performance;
      for (const elder of [characters.pinyigar, characters.pinotog, characters.nyoma]) {
        const { juah, headCloth } = elder.userData.parts;
        juah.visible = headCloth.visible = stageId === STAGES.SADIS_PREPARATION;
      }
      leader.parts.bells.visible = performance;
    }
    if (stageId === STAGES.STRUCTURE_CONSTRUCTION) {
      characters.pinyigar.position.set(1.8, 0, 1.8);
      characters.pinotog.position.set(1.5, 0, -1.2);
      characters.nyoma.position.set(-2, 0, 1.5);
    }
    if (stageId === STAGES.SADIS_PREPARATION) {
      characters.pinotog.position.set(1.6, 0, -3.8);
      characters.nyoma.position.set(4.7, 0, -3.6);
    }
    if (stageId === STAGES.GONDANG_OGUONG) {
      characters.pinyigar.position.set(-1.35, 0, 3.2);
      characters.pinyimong.position.set(-2.5, 0, 2.4);
    }
    if (stageId === STAGES.PAAD_SADIS) {
      characters.pinyigar.position.set(-0.95, 0, -0.35);
      characters.pinyigar.rotation.y = Math.atan2(0.95, 0.35);
    }
    if (stageId === STAGES.RITUAL_DANCE || stageId === STAGES.FINAL_OFFERING) applyCompletedEvent(STAGES.GONDANG_OGUONG);
    if (stageId === STAGES.AJANG_EXCHANGE) applyCompletedEvent(STAGES.FEASTING);
    const charactersVisible = sceneNumber >= 6;
    [...Object.values(characters), ...extraDayung].forEach((character) => { character.visible = charactersVisible; });
    if (state?.eventCompleted[stageId]) applyCompletedEvent(stageId);
    if ([STAGES.PORIS_DECLARATION, STAGES.COMPLETED].includes(stageId)) applyCompletedEvent(STAGES.CLEARING_BORI_ORAN);

    const view = STAGE_VIEWS[stageId] ?? { position: [15, 3.2, 18], target: [0, 1.5, 0] };
    camera.position.set(...view.position);
    camera.lookAt(...view.target);
    camera.fov = 66;
    camera.updateProjectionMatrix();
    renderer.domElement.classList.remove("is-looking");
    resize();
    syncTargets(state);
    updateLabels();
  }

  function syncTargets(state) {
    activeTargets = STAGE_TARGETS[currentStage] ?? [];
    const stage = STAGE_DETAILS[currentStage];
    if (stage.event && (!state?.eventCompleted[currentStage] || ![6, 7, 9].includes(stage.scene))) activeTargets = [];
    if (currentStage === STAGES.NGAWAH && (!state.scenario || state.reported)) activeTargets = [];
    if (currentStage === STAGES.FOOD_PREPARATION && foodReady(state)) activeTargets = state.skuud ? [] : ["skuud-station"];
    if (currentStage === STAGES.AJANG_EXCHANGE) activeTargets = state.ajangReady ? activeTargets.filter(id => !state.ajangRecipients.includes(id)) : [];
    if (currentStage === STAGES.PORIS_DECLARATION) {
      sunlight.position.x = [-18, 16, 7, -12, -18][state.porisDays];
      sunlight.color.set([0xffdfaa, 0xffebb5, 0xffc087, 0xffb577, 0xffdfaa][state.porisDays]);
      activeTargets = [["pakuob"], [], ["side-path"], [], []][state.porisDays];
      objects.get("pakuob").visible = state.porisDays < 4;
    }
    if (state && [3, 6, 7, 9, 11].includes(stage.scene)) activeTargets = activeTargets.filter(id => !observed(state).includes(id));
    if (currentStage === STAGES.ITEM_COLLECTION) activeTargets = activeTargets.filter(id => !state.inventory.includes(id));
    objects.get("griak-bird").visible = currentStage === STAGES.NGAWAH && state.scenario === "griak";
    objects.get("dead-snake").visible = currentStage === STAGES.NGAWAH && state.scenario === "snake";
    for (const id of ["forest-floor", "tree-sounds", "bawar-site", "side-path"]) {
      if (objects.has(id)) objects.get(id).visible = activeTargets.includes(id);
    }
    if (currentStage === STAGES.COMPLETED) objects.get("pakuob").visible = false;
  }

  function syncState(state) {
    syncTargets(state);
    latestState = state;
    for (const item of RITUAL_ITEMS.filter((entry) => entry.collectible)) {
      const object = objects.get(item.id);
      if (object) object.visible = !state.inventory.includes(item.id);
    }
    objects.get("bawar-sadis").visible = state.paadSadisStep > 0;
    updateLabels();
  }

  function updateLabels() {
    // Keep one legible destination in the scene. Every other stop is available in the guide.
    const destination = activeTargets.includes(nearbyId) ? nearbyId : activeTargets[0];
    for (const label of labels) {
      const id = label.userData.labelFor;
      const object = objects.get(id);
      if (characters[id] && activeTargets.includes(id)) label.position.copy(object.position).y += 2.65;
      const distance = camera.position.distanceTo(label.position);
      const scale = Math.min(1, distance * 0.18);
      label.scale.set(2.6 * scale, 0.57 * scale, 1);
      label.visible = id === destination && !(id === "family-elder" && container.clientWidth <= 700)
        && object?.visible !== false
        && distance < 18 && !ceremony;
    }
  }

  function setMenuView() {
    setStage(STAGES.START);
    camera.position.set(8.5, 3.8, 12);
    camera.lookAt(0, 1.5, 0);
  }

  function playEvent(stageId) {
    if (stageId !== currentStage || ceremony) return false;
    const durations = {
      ELDER_ARRIVAL: 5,
      STRUCTURE_CONSTRUCTION: 7,
      SACRIFICIAL_OFFERING: 6,
      SADIS_PREPARATION: 6,
      GONDANG_OGUONG: 5,
      RITUAL_DANCE: DANCE_ROUNDS * DANCE_ROUND_SECONDS,
      FINAL_OFFERING: 5,
      FEASTING: 5,
      CLEARING_BORI_ORAN: 7
    };
    if (!durations[stageId]) return false;
    const performers = [...Object.values(characters), ...extraDayung];
    performers.forEach((character) => playPerformance(character, "Idle"));
    if ([STAGES.ELDER_ARRIVAL, STAGES.GONDANG_OGUONG].includes(stageId)) {
      performers.forEach((character) => playPerformance(character, "Walk"));
    }
    if (stageId === STAGES.STRUCTURE_CONSTRUCTION) {
      [characters.pinyigar, characters.pinotog, characters.nyoma].forEach((character) => playPerformance(character, "Offering"));
    }
    if (stageId === STAGES.SADIS_PREPARATION) {
      playPerformance(characters.pinyigar, "Carry");
      [characters["dayung-boris"], ...extraDayung].forEach((character) => playPerformance(character, "Walk"));
    }
    if (stageId === STAGES.GONDANG_OGUONG) playPerformance(characters.pinyimong, "Gong");
    if (stageId === STAGES.RITUAL_DANCE) troupe.forEach((character) => playPerformance(character, "Dance"));
    if ([STAGES.FINAL_OFFERING, STAGES.CLEARING_BORI_ORAN].includes(stageId)) playPerformance(characters.pinyigar, "Offering");
    ceremony = {
      kind: "event",
      stage: stageId,
      elapsed: stageId === STAGES.RITUAL_DANCE ? latestState.danceRounds * DANCE_ROUND_SECONDS : 0,
      duration: durations[stageId],
      starts: new Map([...Object.values(characters), ...extraDayung].map((character) => [character, character.position.clone()])),
      scales: new Map(["bawar", "tajur", "pakuob"].map((id) => [id, objects.get(id).scale.x]))
    };
    return true;
  }

  function playPaadStep(step) {
    if (currentStage !== STAGES.PAAD_SADIS || ceremony) return false;
    playPerformance(characters.pinyigar, "Offering");
    ceremony = { kind: "paad", stage: currentStage, step, elapsed: 0, duration: 1.8 };
    return true;
  }

  function animateFood(id) {
    const object = objects.get(id);
    if (!object) return;
    object.userData.foodAnimation = { elapsed: 0, duration: 0.8, baseY: object.position.y };
  }

  function playExchange(id) {
    const character = characters[id];
    if (!character) return;
    character.lookAt(camera.position.x, character.position.y, camera.position.z);
    playPerformance(character, "Offering");
    character.userData.exchangeAnimation = { elapsed: 0, duration: 1.25 };
  }

  function walkAnimation(character, time, strength = 0.55) {
    if (character.userData.mixer) {
      playPerformance(character, "Walk");
      return;
    }
    const { leftArm, rightArm, leftLeg, rightLeg } = character.userData.parts;
    const swing = Math.sin(time * 8) * strength;
    leftArm.rotation.x = swing;
    rightArm.rotation.x = -swing;
    leftLeg.rotation.x = -swing * 0.7;
    rightLeg.rotation.x = swing * 0.7;
  }

  function danceAnimation(character, time, index) {
    if (character.userData.mixer) {
      playPerformance(character, "Dance");
      character.position.y = Math.abs(Math.sin(time * 4 + index * 0.3)) * 0.018;
      return;
    }
    const { leftArm, rightArm, leftLeg, rightLeg } = character.userData.parts;
    const isDayung = index >= 2;
    const swing = Math.sin(time * (isDayung ? 4 : 6) + index * 0.4);
    leftLeg.rotation.x = swing * 0.18;
    rightLeg.rotation.x = -swing * 0.18;
    leftArm.rotation.z = -0.25 + (isDayung ? swing * 0.32 : 0);
    rightArm.rotation.z = 0.25 + (isDayung ? swing * 0.32 : swing * 0.12);
    rightArm.rotation.x = isDayung ? swing * 0.25 : -0.25 + swing * 0.18;
    character.position.y = Math.abs(Math.sin(time * 4 + index * 0.3)) * 0.035;
  }

  function updateCeremony(delta) {
    if (!ceremony) return;
    ceremony.elapsed = Math.min(ceremony.duration, ceremony.elapsed + delta);
    const time = ceremony.elapsed;
    const progress = time / ceremony.duration;
    const eased = progress * progress * (3 - 2 * progress);

    if (ceremony.kind === "paad") {
      const parts = characters.pinyigar.userData.parts;
      parts.rightArm.rotation.x = -Math.sin(progress * Math.PI) * 1.4;
      parts.leftArm.rotation.x = -Math.sin(progress * Math.PI) * 0.8;
      if (ceremony.step >= 1) {
        const chicken = objects.get("live-chicken");
        chicken.visible = true;
        chicken.position.set(-0.46, 1.1 + Math.sin(progress * Math.PI) * 0.35, 0.05);
      }
      if (progress >= 1) {
        const step = ceremony.step;
        ceremony = null;
        onPaadStepComplete?.(step);
      }
      return;
    }

    const stage = ceremony.stage;
    if (stage === STAGES.ELDER_ARRIVAL) {
      const arrivals = [characters.pinyigar, characters.pinotog, characters.nyoma];
      const destinations = [[1.8, 0, 1.8], [1.5, 0, -1.2], [-2, 0, 1.5]];
      arrivals.forEach((character, index) => {
        const start = ceremony.starts.get(character);
        character.position.lerpVectors(start, new THREE.Vector3(...destinations[index]), eased);
        character.rotation.y = Math.atan2(destinations[index][0] - start.x, destinations[index][2] - start.z);
        walkAnimation(character, time + index * 0.2);
      });
    } else if (stage === STAGES.STRUCTURE_CONSTRUCTION) {
      for (const id of ["bawar", "tajur"]) setObjectScale(id, Math.max(0.01, eased));
      [characters.pinyigar, characters.pinotog, characters.nyoma].forEach((character, index) => {
        const parts = character.userData.parts;
        parts.rightArm.rotation.x = -0.8 + Math.sin(time * 7 + index) * 0.75;
        character.position.y = Math.abs(Math.sin(time * 3 + index)) * 0.025;
      });
    } else if (stage === STAGES.SACRIFICIAL_OFFERING) {
      const fire = objects.get("wood-fire").getObjectByName("flames");
      if (fire) fire.scale.y = 0.9 + Math.sin(time * 9) * 0.12;
      characters.pinyigar.position.set(-3.2, 0, -2.2);
      characters.pinyigar.userData.parts.headCloth.visible = false;
    } else if (stage === STAGES.SADIS_PREPARATION) {
      characters.pinyigar.userData.parts.headCloth.visible = true;
      const dayungs = [characters["dayung-boris"], ...extraDayung];
      const destinations = [[7, 0.85, -6], [8, 0.85, -6], [6.4, 0, -4.5]];
      dayungs.forEach((character, index) => {
        const start = ceremony.starts.get(character);
        character.position.lerpVectors(start, new THREE.Vector3(...destinations[index]), eased);
        if (index === 2 || progress < 0.9) walkAnimation(character, time + index * 0.3, 0.35);
      });
      characters.pinyigar.position.set(3.2 + Math.sin(time * 0.8) * 0.5, 0, -2.5);
      walkAnimation(characters.pinyigar, time, 0.18);
    } else if (stage === STAGES.GONDANG_OGUONG) {
      troupe.forEach((character, index) => {
        const start = ceremony.starts.get(character);
        const angle = Math.PI / 2 - index * 0.32;
        const end = new THREE.Vector3(Math.cos(angle) * 3.35, 0, Math.sin(angle) * 3.35);
        character.position.lerpVectors(start, end, eased);
        character.rotation.y = Math.PI;
        walkAnimation(character, time + index * 0.2, 0.32);
      });
      characters.pinyimong.userData.parts.rightArm.rotation.x = -0.6 + Math.sin(time * 7) * 0.45;
    } else if (stage === STAGES.RITUAL_DANCE) {
      const rounds = time / DANCE_ROUND_SECONDS;
      const theta = Math.PI / 2 + rounds * Math.PI * 2;
      troupe.forEach((character, index) => {
        const offset = index * 0.32;
        const angle = theta - offset;
        character.position.x = Math.cos(angle) * 3.35;
        character.position.z = Math.sin(angle) * 3.35;
        character.rotation.y = -angle;
        danceAnimation(character, time, index);
      });
      characters.pinyimong.userData.parts.rightArm.rotation.x = -0.5 + Math.sin(time * 7) * 0.4;
      onDanceProgress?.(rounds);
    } else if (stage === STAGES.FINAL_OFFERING) {
      const leader = characters.pinyigar;
      leader.position.set(0, 0, THREE.MathUtils.lerp(3.35, 1.25, eased));
      leader.rotation.y = Math.PI;
      leader.userData.parts.rightArm.rotation.x = progress < 0.4 ? -Math.sin(progress / 0.4 * Math.PI) * 1.7 : -0.4;
      leader.userData.parts.leftArm.rotation.x = -eased * 1.2;
      if (progress > 0.72) {
        leader.userData.sadis.visible = false;
        objects.get("final-offering").visible = true;
      }
    } else if (stage === STAGES.FEASTING) {
      const seats = [[5, 0, 5], [8.8, 0, 5], [6, 0, 8], [9, 0, 8], [5, 0, 7]];
      troupe.forEach((character, index) => {
        const start = ceremony.starts.get(character);
        character.position.lerpVectors(start, new THREE.Vector3(...seats[index]), eased);
        character.rotation.y = Math.atan2(7 - character.position.x, 6 - character.position.z);
        character.userData.parts.rightArm.rotation.x = -0.4 + Math.sin(time * 3 + index) * 0.35;
      });
    } else if (stage === STAGES.CLEARING_BORI_ORAN) {
      const clearingProgress = THREE.MathUtils.clamp((progress - 0.15) / 0.55, 0, 1);
      for (const id of ["bori-oran", "bawar", "tajur", "gondang-oguong", "depan-bori-oran"]) {
        objects.get(id).scale.setScalar(Math.max(0.01, 1 - clearingProgress));
        if (clearingProgress >= 1) objects.get(id).visible = false;
      }
      objects.get("pakuob").visible = true;
      objects.get("pakuob").scale.setScalar(Math.max(0.01, (progress - 0.55) / 0.45));
      characters.pinyigar.position.set(1.5, 0, 9);
      characters.pinyigar.userData.parts.rightArm.rotation.x = -0.7 + Math.sin(time * 7) * 0.6;
    }

    if (progress >= 1) {
      const completedStage = ceremony.stage;
      ceremony = null;
      applyCompletedEvent(completedStage);
      onEventComplete?.(completedStage, {
        fraction: progress,
        juah: [characters.pinyigar, characters.pinotog, characters.nyoma]
          .every(elder => elder.userData.parts.juah?.visible && elder.userData.parts.headCloth.visible),
        value: objects.get("final-offering").visible ? "bawar" : null
      });
    }
  }

  function updateMovement(delta) {
    const forwardInput = Number(keys.has("up") || touchDirections.has("up")) - Number(keys.has("down") || touchDirections.has("down"));
    const sideInput = Number(keys.has("right") || touchDirections.has("right")) - Number(keys.has("left") || touchDirections.has("left"));
    const moving = forwardInput !== 0 || sideInput !== 0;
    if (!moving) {
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, PLAYER_HEIGHT, 0.15);
      return;
    }
    const direction = new THREE.Vector3(sideInput, 0, forwardInput).normalize().multiplyScalar(4.25 * delta);
    const yaw = camera.rotation.y;
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    camera.position.addScaledVector(forward, direction.z);
    camera.position.addScaledVector(right, direction.x);
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -WORLD_LIMIT, WORLD_LIMIT);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -WORLD_LIMIT, WORLD_LIMIT);
    const resolved = resolvePlayerPosition(camera.position.x, camera.position.z, colliders);
    const bounded = constrainKupuo(latestState, resolved.x, resolved.z);
    if (bounded.x !== resolved.x || bounded.z !== resolved.z) onBoundary?.();
    Object.assign(camera.position, bounded);
    bobTime += delta * 9;
    camera.position.y = PLAYER_HEIGHT + Math.sin(bobTime) * 0.025;
  }

  function animate(timestamp = 0) {
    if (disposed) return;
    animationId = requestAnimationFrame(animate);
    if (paused) {
      if (timestamp - lastPausedFrame < 1000 / 15) return;
      lastPausedFrame = timestamp;
    }
    const rawDelta = clock.getDelta();
    const delta = Math.min(rawDelta, 0.05);
    const elapsed = clock.elapsedTime;
    for (const character of [...Object.values(characters), ...extraDayung]) {
      const mixer = character.userData.mixer;
      if (!mixer) continue;
      mixer.update(delta);
      animateBidayuhCharacter(character, character.userData.currentClip, mixer.time);
    }
    realisticTrees.forEach((tree, index) => {
      tree.rotation.z = Math.sin(elapsed * 0.35 + index) * 0.0008;
    });
    if (ritualFireLight) ritualFireLight.intensity = 8.5 + Math.sin(elapsed * 11) * 1.2 + Math.sin(elapsed * 17) * 0.6;
    swayingTrees.forEach((tree, index) => {
      tree.rotation.z = Math.sin(elapsed * 0.45 + index) * 0.004;
    });
    const flames = objects.get("wood-fire").getObjectByName("flames");
    if (flames) flames.children.forEach((flame, index) => {
      flame.scale.y = 0.82 + Math.sin(elapsed * 8 + index) * 0.18;
    });
    const chicken = objects.get("live-chicken");
    if (chicken.visible && !ceremony) chicken.rotation.y = Math.sin(elapsed * 0.7) * 0.35;
    for (const [id, object] of objects) {
      if (object.userData.foodAnimation) {
        const animation = object.userData.foodAnimation;
        animation.elapsed += delta;
        const p = Math.min(1, animation.elapsed / animation.duration);
        object.position.y = animation.baseY + Math.sin(p * Math.PI) * 0.12;
        object.rotation.y = Math.sin(p * Math.PI * 2) * 0.05;
        if (p === 1) {
          object.position.y = animation.baseY;
          object.rotation.y = 0;
          delete object.userData.foodAnimation;
        }
      }
      if (id === "griak-bird" && object.visible) object.position.y = OBJECT_PLACEMENTS[id][1] + Math.sin(elapsed * 2) * 0.06;
    }
    if (!paused) {
      updateMovement(delta);
      updateCeremony(Math.min(rawDelta, 1));
      for (const character of troupe) {
        const exchange = character.userData.exchangeAnimation;
        if (!exchange) continue;
        exchange.elapsed = Math.min(exchange.duration, exchange.elapsed + Math.min(rawDelta, 1));
        const progress = exchange.elapsed / exchange.duration;
        const gesture = Math.sin(progress * Math.PI);
        character.userData.parts.rightArm.rotation.x = -gesture * 1.35;
        character.userData.parts.leftArm.rotation.x = -gesture * 0.45;
        if (progress === 1) {
          character.userData.parts.rightArm.rotation.x = 0;
          character.userData.parts.leftArm.rotation.x = 0;
          delete character.userData.exchangeAnimation;
        }
      }
    }
    labels.forEach((label, index) => {
      if (label.visible) {
        const baseY = label.userData.baseY ?? label.position.y;
        label.userData.baseY = baseY;
        label.position.y = baseY + Math.sin(elapsed * 1.8 + index) * 0.08;
      }
    });
    updateLabels();
    updateNearby();
    if (!ready) renderer.clear();
    else if (usePostprocessing) composer.render();
    else renderer.render(scene, camera);
  }

  function handlePointerDown(event) {
    if (paused || event.button !== 0) return;
    dragPointer = event.pointerId;
    dragMoved = false;
    dragX = event.clientX;
    dragY = event.clientY;
    renderer.domElement.setPointerCapture(event.pointerId);
    renderer.domElement.classList.add("is-looking");
  }

  function handlePointerMove(event) {
    if (paused || event.pointerId !== dragPointer) return;
    const deltaX = event.clientX - dragX;
    const deltaY = event.clientY - dragY;
    if (Math.abs(deltaX) + Math.abs(deltaY) > 0) dragMoved = true;
    camera.rotation.y -= deltaX * 0.0022 * lookSensitivity;
    camera.rotation.x = THREE.MathUtils.clamp(
      camera.rotation.x - deltaY * 0.0022 * lookSensitivity,
      -Math.PI / 2 + 0.05,
      Math.PI / 2 - 0.05
    );
    dragX = event.clientX;
    dragY = event.clientY;
  }

  function handlePointerUp(event) {
    if (event.pointerId === dragPointer) {
      dragPointer = null;
      renderer.domElement.classList.remove("is-looking");
    }
  }

  function handleCanvasClick() {
    dragMoved = false;
  }

  function handleBlur() {
    keys.clear();
    touchDirections.clear();
    dragPointer = null;
    dragMoved = false;
    renderer.domElement.classList.remove("is-looking");
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  window.addEventListener("keydown", keys.keyDown);
  window.addEventListener("keyup", keys.keyUp);
  window.addEventListener("blur", handleBlur);
  renderer.domElement.addEventListener("pointerdown", handlePointerDown);
  renderer.domElement.addEventListener("pointermove", handlePointerMove);
  renderer.domElement.addEventListener("pointerup", handlePointerUp);
  renderer.domElement.addEventListener("pointercancel", handlePointerUp);
  renderer.domElement.addEventListener("click", handleCanvasClick);
  resize();
  setMenuView();
  upgradeEnvironment();
  animate();

  return {
    setStage,
    syncState,
    setMenuView,
    playEvent,
    playPaadStep,
    animateFood,
    playExchange,
    focus() {
      renderer.domElement.focus({ preventScroll: true });
    },
    interact(options) {
      const id = nearbyId;
      if (id) onInteract?.(id, options);
      return id;
    },
    setDirection(direction, pressed) {
      if (pressed) touchDirections.add(direction);
      else touchDirections.delete(direction);
    },
    setPaused(value) {
      paused = value;
      handleBlur();
    },
    setSensitivity(value) {
      lookSensitivity = THREE.MathUtils.clamp(Number(value) || 1, 0.5, 2);
    },
    setQuality(level) {
      const ratio = level === "low" ? 0.85 : level === "balanced" ? 1.35 : 2;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, ratio));
      composer.setPixelRatio(renderer.getPixelRatio());
      renderer.shadowMap.enabled = level !== "low";
      const shadowSize = level === "high" ? 4096 : 2048;
      if (sunlight.shadow.mapSize.x !== shadowSize) {
        sunlight.shadow.mapSize.set(shadowSize, shadowSize);
        sunlight.shadow.map?.dispose();
        sunlight.shadow.map = null;
      }
      usePostprocessing = level !== "low";
      ambientOcclusion.enabled = level === "high";
      bloom.enabled = level === "high";
      resize();
    },
    focusTarget(id) {
      const object = objects.get(id);
      if (!object || !activeTargets.includes(id) || !isShownInScene(object)) return false;
      const bounds = new THREE.Box3();
      expandVisibleBounds(object, bounds);
      if (bounds.isEmpty()) return false;
      const center = bounds.getCenter(new THREE.Vector3());
      const offset = new THREE.Vector3(0, Math.max(0.3, center.y * 0.2), 1.3);
      camera.position.copy(center).add(offset);
      camera.position.y = Math.max(PLAYER_HEIGHT, camera.position.y);
      if (id === "pakuob") camera.position.z = 8.35;
      if (id === "side-path") {
        camera.position.set(8.15, PLAYER_HEIGHT, 6);
        center.y = 1.05;
      }
      if (id === "tree-sounds") center.y = 3.1;
      Object.assign(camera.position, constrainKupuo(latestState, camera.position.x, camera.position.z));
      camera.lookAt(center);
      updateNearby();
      return nearbyId === id;
    },
    inspectTarget(id) {
      const object = objects.get(id);
      if (!object) return null;
      const bounds = new THREE.Box3();
      expandVisibleBounds(object, bounds);
      return {
        visible: isShownInScene(object),
        min: bounds.min.toArray(),
        max: bounds.max.toArray(),
        ancestors: (() => {
          const result = [];
          for (let node = object.parent; node && node !== scene; node = node.parent) if (node.userData.interactableId) result.push(node.userData.interactableId);
          return result;
        })()
      };
    },
    getActiveTargets() { return [...activeTargets]; },
    getNearbyCandidates() {
      const { x, z } = camera.position;
      return activeTargets.map((id) => {
        const object = objects.get(id);
        if (!object || !isShownInScene(object)) return { id, hidden: true };
        const bounds = new THREE.Box3();
        expandVisibleBounds(object, bounds);
        const dx = Math.max(bounds.min.x - x, 0, x - bounds.max.x);
        const dz = Math.max(bounds.min.z - z, 0, z - bounds.max.z);
        const ancestors = [];
        for (let node = object.parent; node && node !== scene; node = node.parent) if (node.userData.interactableId) ancestors.push(node.userData.interactableId);
        return { id, distance: Math.hypot(dx, dz), ancestors };
      });
    },
    setCameraView(position, target) {
      camera.position.set(...position);
      camera.lookAt(...target);
    },
    getSnapshot() {
      return {
        stage: currentStage,
        ready,
        activeTargets: [...activeTargets],
        nearbyId,
        camera: camera.position.toArray(),
        ceremony: ceremony ? { stage: ceremony.stage, kind: ceremony.kind, elapsed: ceremony.elapsed, duration: ceremony.duration } : null,
        objects: objects.size,
        characters: troupe.length,
        assets: {
          realisticTrees: realisticTrees.length,
          realisticFerns: realisticFerns.length,
          postprocessing: usePostprocessing,
          ...productionStats,
          animations: troupe.map((character) => character.userData.currentClip ?? "procedural"),
          manifest: assetManager.getReport()
        },
        renderer: renderer.info.render
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(animationId);
      resizeObserver.disconnect();
      window.removeEventListener("keydown", keys.keyDown);
      window.removeEventListener("keyup", keys.keyUp);
      window.removeEventListener("blur", handleBlur);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      renderer.domElement.removeEventListener("pointercancel", handlePointerUp);
      renderer.domElement.removeEventListener("click", handleCanvasClick);
      const geometries = new Set();
      const materials = new Set();
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (Array.isArray(object.material)) object.material.forEach((material) => materials.add(material));
        else if (object.material) materials.add(object.material);
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => {
        material.map?.dispose();
        material.dispose();
      });
      scene.environment?.dispose();
      scene.background?.dispose();
      troupe.forEach((character) => character.userData.mixer?.stopAllAction());
      ambientOcclusion.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
