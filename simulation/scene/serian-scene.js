import { createMovementKeys } from "./movement-keys.js";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createSerianStations, TARGET_NAMES } from "./serian-stations.js";
import { GameAssetManager } from "../assets/game-asset-manager.js";
import { createPBRMaterialLibrary } from "./pbr-materials.js";
import { animateBidayuhCharacter, applyBidayuhCharacterStyle } from "./character-style.js";
import { createSerianLonghouse, FLOOR_HEIGHT } from "./serian-longhouse.js";
import {
  HOUSEHOLD_SPOTS,
  DANCE_RADIUS,
  inDanceFormation,
  PROCESSION_LENGTH,
  PROCESSION_PATH,
  PROCESSION_WAIT_DISTANCE,
  SANGGAR_CENTRE,
  SERIAN_COLLIDERS,
  SERIAN_WORLD_LIMIT,
  chooseNearbyTarget,
  isInsideLonghouse,
  processionPoseAt,
  resolvePlayerPosition
} from "./serian-layout.js";
import {
  createSerianOfferingMaterials,
  createSerianSanggar
} from "../objects/serian-offerings.js";
import { SERIAN_HOUSEHOLDS, FOODS, MIPIS } from "../rules/serian-rules.js";
import { STAGE } from "../fsm/serian-journey.js";

const PLAYER_HEIGHT = 1.68;
const TARGETS = {
  [STAGE.INTRODUCTION]: ["elder"],
  [STAGE.LONGHOUSE_EXPLORATION]: ["mat", "julang", "tampi", "padi", "sanggar", "gong", "bamboo"],
  [STAGE.PADDY_PREPARATION]: ["julang", "tampi", "padi", "plate", "rice", "mat"],
  [STAGE.SAJEN_EXPLORATION]: FOODS.map(({ id }) => id),
  [STAGE.HOUSEHOLD_VALIDATION]: ["mat"],
  [STAGE.SANGGAR_DISCOVERY]: ["sanggar"],
  [STAGE.BAMBOO_WELCOME]: ["bamboo"],
  [STAGE.TABUR_CEREMONY]: ["sanggar"],
  [STAGE.BIREHE_CEREMONY]: ["birehe"],
  [STAGE.CIRCLE_FORMATION]: ["circle"]
};
const EVENTS = {
  [STAGE.BAMBOO_WELCOME]: [6, "GUESTS_ARRIVED"],
  [STAGE.TRADITIONAL_PROCESSION]: [7, "PROCESSION_COMPLETE"],
  [STAGE.CEREMONIAL_SACRIFICE]: [9, "SACRIFICE_OBSERVED"],
  [STAGE.TABUR_CEREMONY]: [8, "TABUR_OBSERVED"],
  [STAGE.BIREHE_CEREMONY]: [6, "PRESENT_BIREHE"],
  [STAGE.COMMUNITY_DANCE]: [24, "DANCE_COMPLETE"]
};
// First-person staging points, with clear paths to each interaction.
const VIEWS = {
  [STAGE.START]: [[16, 5, 12], [0, 2, -13]],
  [STAGE.INTRODUCTION]: [[-12.5, 2, -21.15], [-12.5, 1.4, -24.6]],
  [STAGE.HOUSEHOLD_REPRESENTATIVE]: [[-12.5, 2, -22.8], [-12.5, 1.4, -24.6]],
  [STAGE.LONGHOUSE_EXPLORATION]: [[-12.5, 2, -19.1], [-11.3, 0.8, -14.6]],
  [STAGE.PADDY_PREPARATION]: [[-10.5, 2, -12.1], [-14.1, 1.1, -12.1]],
  [STAGE.SAJEN_EXPLORATION]: [[-9, 2, -15.5], [-8, 1.1, -18.95]],
  [STAGE.HOUSEHOLD_VALIDATION]: [[-9, 2, -16], [-11.3, 0.5, -14.6]],
  [STAGE.SANGGAR_DISCOVERY]: [[-7.3, 2, -13.2], [0, 2.3, -14.25]],
  [STAGE.BAMBOO_WELCOME]: [[-3.4, 2, -12.2], [2.2, 1.3, -9.65]],
  [STAGE.TRADITIONAL_PROCESSION]: [[-1.6, 2, -12.2], [0, 1.4, -8]],
  [STAGE.CEREMONIAL_SACRIFICE]: [[4, 2, -11.6], [1.2, 1.55, -13.45]],
  [STAGE.TABUR_CEREMONY]: [[4.8, 2, -13], [0.8, 1.75, -14.25]],
  [STAGE.BIREHE_CEREMONY]: [[3.8, 2, -14.8], [8, 1.25, -16.9]],
  [STAGE.CIRCLE_FORMATION]: [[7, 2, -14.25], [3.8, 0.7, -14.25]],
  [STAGE.COMMUNITY_DANCE]: [[DANCE_RADIUS, 2, -14.25], [1.7, 1.4, -14.25]],
  [STAGE.CLOSING_REFLECTION]: [[3.8, 2, -14.25], [0, 1.9, -14.25]],
  [STAGE.COMPLETED]: [[14, 2.1, -5.8], [6, 0.3, 7]]
};

function fitHeight(model, height) {
  const bounds = new THREE.Box3().setFromObject(model);
  const scale = height / Math.max(0.01, bounds.max.y - bounds.min.y);
  model.scale.setScalar(scale);
  model.position.y = -bounds.min.y * scale;
  return model;
}

function createLabel(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const context = canvas.getContext("2d");
  context.fillStyle = "rgba(16,20,16,.9)";
  context.beginPath();
  context.roundRect(4, 4, 504, 104, 14);
  context.fill();
  context.strokeStyle = "#d9b86b";
  context.lineWidth = 3;
  context.stroke();
  context.fillStyle = "#fff3d7";
  context.font = "600 29px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 256, 57, 475);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false }));
  label.scale.set(2.2, 0.48, 1);
  label.renderOrder = 12;
  return label;
}

export function createSerianScene({ container, onReady, onAssetError, onNearbyChange, onAction, onEventProgress, onBambooDistance }) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x8f9a86, 0.012);
  const camera = new THREE.PerspectiveCamera(65, 1, 0.07, 150);
  camera.rotation.order = "YXZ";
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute("aria-label", "First-person Gawai Mparing Sawa longhouse and ritual scene");
  container.appendChild(renderer.domElement);

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.blendIntensity = 0.72;
  composer.addPass(ao);
  composer.addPass(new OutputPass());

  const hemisphere = new THREE.HemisphereLight(0xdde5d7, 0x3c3327, 0.9);
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight(0xffdfad, 3.2);
  sun.position.set(-18, 26, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 90 });
  sun.shadow.bias = -0.00022;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  for (const x of [-10, 0, 10]) {
    const light = new THREE.PointLight(0xffd5a0, 9, 18, 2);
    light.position.set(x, 2.65, -15.5);
    scene.add(light);
  }

  const assetManager = new GameAssetManager(renderer);
  const pbr = createPBRMaterialLibrary(renderer, scene);
  const offeringMaterials = createSerianOfferingMaterials();
  const objects = new Map();
  const labels = [];
  const mixers = new Set();
  const householdModels = [];
  const performers = [];
  const guests = [];
  const colliders = [...SERIAN_COLLIDERS];
  let stations;
  let elder;
  let musician;
  let journey;
  const keys = createMovementKeys(() => paused);
  const touchDirections = new Set();
  const clock = new THREE.Clock();
  let longhouse;
  let tuaGawai;
  let chicken;
  let paused = true;
  let ready = false;
  let disposed = false;
  let currentStage = STAGE.START;
  let nearbyId = "";
  let dragPointer = null;
  let dragX = 0;
  let dragY = 0;
  let ceremony = null;
  let animationId = 0;
  let postprocessing = false;
  const stats = { trees: 0, ferns: 0, characters: 0, offeringModels: 0 };

  function register(id, object, position) {
    object.position.set(...position);
    object.userData.interactableId = id;
    scene.add(object);
    objects.set(id, object);
    const label = createLabel(TARGET_NAMES[id]);
    const height = { elder: 1.95, mat: 0.72, bamboo: 2.1, gong: 1.95, sanggar: 2.7, circle: 0.65 }[id] ?? 0.58;
    label.position.set(position[0], position[1] + height, position[2]);
    label.visible = false;
    scene.add(label);
    labels.push({ id, label });
    return object;
  }

  function playClip(model, name, fade = 0.2) {
    if (!model || model.userData.currentClip === name) return;
    if (model.userData.lowPolyHuman) {
      model.userData.currentClip = name;
      return;
    }
    const actions = model.userData.actions;
    const next = actions?.[name];
    if (!next) return;
    const previous = actions[model.userData.currentClip];
    next.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(fade).play();
    previous?.fadeOut(fade);
    model.userData.currentClip = name;
  }

  function addCharacter(asset, position, clip = "Idle") {
    return assetManager.instantiate(asset, { useLOD: false }).then((model) => {
      applyBidayuhCharacterStyle(model, { female: asset === "characters/female" });
      const mixer = new THREE.AnimationMixer(model);
      model.userData.mixer = mixer;
      model.userData.actions = {};
      mixers.add(mixer);
      model.position.set(...position);
      playClip(model, clip, 0);
      scene.add(model);
      stats.characters += 1;
      return model;
    });
  }

  async function scatter(id, placements, targetSize, { vertical = true, shadows = false } = {}) {
    const template = await assetManager.instantiate(id, { useLOD: false });
    template.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(template);
    const size = bounds.getSize(new THREE.Vector3());
    const sourceSize = vertical ? size.y : Math.max(size.x, size.y, size.z);
    const meshes = [];
    template.traverse((object) => {
      if (object.isMesh) meshes.push({ geometry: object.geometry, material: object.material, matrix: object.matrixWorld.clone() });
    });
    const root = new THREE.Object3D();
    const matrix = new THREE.Matrix4();
    for (const source of meshes) {
      const instances = new THREE.InstancedMesh(source.geometry, source.material, placements.length);
      instances.castShadow = shadows;
      instances.receiveShadow = true;
      placements.forEach(([x, z], index) => {
        const scale = targetSize(index) / Math.max(0.001, sourceSize);
        root.position.set(x, -bounds.min.y * scale, z);
        root.rotation.set(0, index * 2.39996, 0);
        root.scale.setScalar(scale);
        root.updateMatrix();
        matrix.multiplyMatrices(root.matrix, source.matrix);
        instances.setMatrixAt(index, matrix);
      });
      instances.instanceMatrix.needsUpdate = true;
      instances.computeBoundingSphere();
      scene.add(instances);
    }
  }

  async function build() {
    try {
      const ids = [
        "environment/island-tree", "environment/island-tree-secondary", "environment/fern",
        "environment/grass", "environment/rocks", "environment/dead-trunk",
        "characters/male", "characters/female", "ritual/live-chicken"
      ];
      const [materials, offerings] = await Promise.all([pbr.ready, offeringMaterials, assetManager.loadAll(ids, 3)]);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100, 128, 128), materials.ground);
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);
      longhouse = createSerianLonghouse(materials);
      scene.add(longhouse.group);
      register("sanggar", createSerianSanggar(offerings), [SANGGAR_CENTRE.x, FLOOR_HEIGHT, SANGGAR_CENTRE.z]);

      stations = createSerianStations(scene, register, offerings, colliders);
      stats.offeringModels = FOODS.length;
      const lamp = new THREE.PointLight(0xffe3b0, 11, 8);
      lamp.position.set(-12.5, 2.8, -23);
      scene.add(lamp);
      // Stubble in low-cut rows beyond the entrance frames the end of harvest.
      const field = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.024, 0.38, 4), offerings.padi, 12800);
      const stalk = new THREE.Object3D();
      for (let i = 0; i < field.count; i++) {
        const tuft = Math.floor(i / 4);
        const row = Math.floor(tuft / 80);
        const x = 2 + tuft % 80 * 0.18 + 0.045 * Math.sin(i * 2.3);
        const z = -2 + row * 0.4 + Math.floor(row / 10) * 0.7 + 0.08 * Math.cos(i);
        stalk.position.set(x, 0.17, z);
        stalk.rotation.set(0.26 * Math.cos(i * 3), 0, 0.34 * Math.sin(i));
        stalk.scale.y = 0.95 + Math.sin(i * 2.2) * 0.32;
        stalk.updateMatrix();
        field.setMatrixAt(i, stalk.matrix);
      }
      scene.add(field);

      const outsideHouse = ([x, z]) => z > -6 || Math.abs(x) > 17 || z < -29;
      const treePositions = Array.from({ length: 42 }, (_, index) => {
        const angle = index / 42 * Math.PI * 2;
        const radius = 34 + index % 3 * 3;
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      }).filter(outsideHouse);
      await Promise.all(treePositions.map(async ([x, z], index) => {
        const tree = await assetManager.instantiate("environment/island-tree");
        fitHeight(tree, 8 + index % 4);
        tree.position.x = x;
        tree.position.z = z;
        tree.rotation.y = index * 1.7;
        scene.add(tree);
      }));
      stats.trees = treePositions.length;
      const fernPositions = Array.from({ length: 38 }, (_, index) => {
        const angle = index * 2.39996;
        const radius = 22 + index % 5;
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      }).filter(outsideHouse);
      await Promise.all(fernPositions.map(async ([x, z], index) => {
        const fern = await assetManager.instantiate("environment/fern");
        fitHeight(fern, 0.65 + index % 4 * 0.13);
        fern.position.x = x;
        fern.position.z = z;
        fern.rotation.y = index * 1.9;
        scene.add(fern);
      }));
      stats.ferns = fernPositions.length;
      await scatter("environment/grass", Array.from({ length: 190 }, (_, index) => {
        const angle = index * 2.39996;
        const radius = 21 + index % 8;
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      }).filter(outsideHouse), (index) => 0.3 + index % 5 * 0.05);
      for (const [index, [x, z]] of [[-32, -22], [32, -20], [-30, 22], [30, 24]].entries()) {
        const tree = await assetManager.instantiate("environment/island-tree-secondary");
        fitHeight(tree, 11 + index * 0.7);
        tree.position.x = x;
        tree.position.z = z;
        tree.rotation.y = index * 1.9;
        scene.add(tree);
        stats.trees += 1;
      }
      await Promise.all([
        scatter("environment/rocks", Array.from({ length: 20 }, (_, index) => {
          const angle = index * 2.39996 + 0.5;
          const radius = 23 + (index % 6) * 1.4;
          return [Math.cos(angle) * radius, Math.sin(angle) * radius];
        }).filter(outsideHouse), (index) => 0.75 + (index % 4) * 0.25, { vertical: false, shadows: true }),
        scatter("environment/dead-trunk", Array.from({ length: 8 }, (_, index) => {
          const angle = index * 2.39996 + 1.1;
          const radius = 25 + (index % 4) * 1.8;
          return [Math.cos(angle) * radius, Math.sin(angle) * radius];
        }).filter(outsideHouse), (index) => 1.8 + (index % 4) * 0.45, { vertical: false, shadows: true })
      ]);

      elder = await addCharacter("characters/female", [-12.5, FLOOR_HEIGHT, -24.6], "Sit");
      register("elder", elder, elder.position.toArray());
      musician = await addCharacter("characters/male", [2.2, FLOOR_HEIGHT, -9.05]);
      musician.rotation.y = Math.PI;
      for (const asset of ["characters/female", "characters/male"]) guests.push(await addCharacter(asset, [0, 0, -5]));
      tuaGawai = await addCharacter("characters/male", [0, FLOOR_HEIGHT, -17.2]);
      for (const [index, spot] of HOUSEHOLD_SPOTS.entries()) {
        const model = await addCharacter(index % 2 ? "characters/female" : "characters/male", [spot.x, FLOOR_HEIGHT, spot.z]);
        model.lookAt(SANGGAR_CENTRE.x, FLOOR_HEIGHT + 1.3, SANGGAR_CENTRE.z);
        householdModels.push(model);
      }
      for (let index = 0; index < 3; index += 1) {
        const start = PROCESSION_PATH[0];
        const model = await addCharacter(index === 1 ? "characters/female" : "characters/male", [start.x + index * 0.7, 0, start.z + index * 0.6]);
        performers.push(model);
      }
      chicken = await assetManager.instantiate("ritual/live-chicken", { useLOD: false });
      chicken.visible = false;
      chicken.scale.multiplyScalar(0.68);
      attachChickenTo(performers[0]);
      setStage(STAGE.START);
      ready = true;
      onReady?.();
    } catch (error) {
      console.error("The Serian production scene could not load.", error);
      onAssetError?.(error);
    }
  }

  function activeTargets() {
    if (ceremony || (currentStage === STAGE.BIREHE_CEREMONY && journey?.presented)) return [];
    return TARGETS[currentStage] ?? [];
  }

  function attachChickenTo(character) {
    const holder = character?.userData.lowPolyHuman;
    if (!chicken || !holder) return;
    holder.add(chicken);
    chicken.position.set(-0.28, 1.16, 0.45);
    chicken.rotation.set(0, 0, 0);
  }

  function useView(stage) {
    const [position, target] = VIEWS[stage];
    camera.position.set(...position);
    camera.lookAt(...target);
  }

  function placeDancers(angle) {
    householdModels.forEach((model, index) => {
      const a = angle + (index + 1) * 2 * Math.PI / (householdModels.length + 1);
      model.position.set(Math.cos(a) * DANCE_RADIUS, FLOOR_HEIGHT, SANGGAR_CENTRE.z + Math.sin(a) * DANCE_RADIUS);
      model.rotation.set(0, -Math.PI / 2 - a, 0);
    });
  }

  function positionPerformers(distance) {
    performers.forEach((model, index) => {
      const pose = processionPoseAt(distance - index * 0.95);
      model.position.set(pose.x, isInsideLonghouse(pose.x, pose.z) ? FLOOR_HEIGHT : 0, pose.z);
      model.rotation.y = pose.heading;
    });
  }

  function setStage(stage) {
    currentStage = stage;
    ceremony = null;
    nearbyId = "";
    onNearbyChange?.("");
    useView(stage);
    for (const model of [...householdModels, ...performers, ...guests, tuaGawai, musician]) playClip(model, "Idle");
    performers.forEach((model) => { model.visible = stage === STAGE.TRADITIONAL_PROCESSION; });
    positionPerformers(PROCESSION_WAIT_DISTANCE - 0.5);
    guests.forEach((model, index) => {
      model.visible = stage > STAGE.BAMBOO_WELCOME && stage < STAGE.CIRCLE_FORMATION;
      model.position.set(index ? -5.6 : 5.6, FLOOR_HEIGHT, -11.2);
      model.rotation.y = index ? 1.5 : -1.5;
    });
    householdModels.forEach((model, index) => {
      const spot = HOUSEHOLD_SPOTS[index];
      model.position.set(spot.x, FLOOR_HEIGHT, spot.z);
      model.lookAt(0, FLOOR_HEIGHT, SANGGAR_CENTRE.z);
    });
    if (stage >= STAGE.CIRCLE_FORMATION) placeDancers(0);
    const atHome = stage <= STAGE.HOUSEHOLD_REPRESENTATIVE;
    elder.position.set(...(atHome ? [-12.5, FLOOR_HEIGHT, -24.6] : [-10.3, FLOOR_HEIGHT, -13.5]));
    elder.rotation.y = atHome ? 0 : Math.PI;
    playClip(elder, atHome ? "Sit" : "Idle");
    if (stage === STAGE.BIREHE_CEREMONY) {
      elder.position.set(7.5, FLOOR_HEIGHT, -17.73);
      elder.rotation.y = 0;
    }
    if (stage === STAGE.CLOSING_REFLECTION) {
      elder.position.set(1.95, FLOOR_HEIGHT, -13.7);
      elder.rotation.y = 1.8;
    }
    tuaGawai.position.set(1.65, FLOOR_HEIGHT, SANGGAR_CENTRE.z);
    tuaGawai.rotation.y = Math.PI / 2;
    if (stage === STAGE.SANGGAR_DISCOVERY) {
      tuaGawai.position.set(-1.4, FLOOR_HEIGHT, -15.85);
      tuaGawai.rotation.y = -1;
    }
    if (stage === STAGE.SAJEN_EXPLORATION) {
      tuaGawai.position.set(-5, FLOOR_HEIGHT, -17.3);
      tuaGawai.rotation.y = -1.2;
    }
    playClip(musician, stage === STAGE.BAMBOO_WELCOME ? "PlayMusic" : "Idle");
    chicken.visible = stage === STAGE.TRADITIONAL_PROCESSION || stage === STAGE.CEREMONIAL_SACRIFICE;
    if (chicken.visible) attachChickenTo(stage === STAGE.TRADITIONAL_PROCESSION ? performers[0] : tuaGawai);
    stations.pot.visible = stations.birehe.visible = stage === STAGE.BIREHE_CEREMONY;
    stations.birehe.position.set(7.5, 1.06, -16.9);
    stations.circle.visible = stage === STAGE.CIRCLE_FORMATION;
  }

  function syncState(state) {
    journey = state;
    const { prepared } = stations;
    prepared.julang.visible = state.vessel === "julang";
    prepared.tampi.visible = state.vessel === "tampi";
    prepared.seeds.visible = state.placed;
    for (const household of SERIAN_HOUSEHOLDS) {
      longhouse.setJulangPresence(household.id, { julang: state.reviewed, padi: state.reviewed });
    }
  }

  function playEvent(stage) {
    if (stage !== currentStage || ceremony || !EVENTS[stage]) return false;
    const [duration, type] = EVENTS[stage];
    ceremony = { stage, elapsed: 0, duration, type };
    nearbyId = "";
    onNearbyChange?.("");
    if (stage === STAGE.BAMBOO_WELCOME) {
      camera.position.set(1.5, 2, -12.2);
      camera.lookAt(0, 1.35, -8);
      guests.forEach((model) => { model.visible = true; playClip(model, "Walk"); });
    } else if (stage === STAGE.TRADITIONAL_PROCESSION) {
      useView(stage);
      performers.forEach((model, index) => playClip(model, index === 0 ? "Carry" : "Walk"));
    } else if (stage === STAGE.TABUR_CEREMONY || stage === STAGE.CEREMONIAL_SACRIFICE) {
      useView(stage);
      householdModels.forEach((model) => playClip(model, "Observe"));
      playClip(tuaGawai, "Offering");
    } else if (stage === STAGE.BIREHE_CEREMONY) {
      camera.position.set(7.5, 2, -15.05);
      camera.lookAt(7.5, 1.55, -17.4);
      playClip(elder, "Offering");
    } else if (stage === STAGE.COMMUNITY_DANCE) {
      useView(stage);
      attachChickenTo(tuaGawai);
      chicken.visible = true;
      playClip(tuaGawai, "Offering");
      householdModels.forEach((model) => playClip(model, "Dance"));
    }
    return true;
  }

  function updateDance(delta) {
    const { x, z } = camera.position;
    const inside = inDanceFormation(x, z);
    if (inside !== journey.inCircle) onAction({ type: "FORMATION", inside });
    if (!inside) {
      onEventProgress({ label: "You’ve moved away. Return to the circle around the Sanggar.", outside: true });
      return;
    }
    const offset = new THREE.Vector2(x, z - SANGGAR_CENTRE.z);
    const angle = offset.angle() + 0.095 * delta;
    const radius = THREE.MathUtils.damp(offset.length(), DANCE_RADIUS, 1.3, delta);
    camera.position.set(Math.cos(angle) * radius, 2, SANGGAR_CENTRE.z + Math.sin(angle) * radius);
    placeDancers(angle);
    // Keep the Tua Gawai visible in the opening between the dancers and the Sanggar.
    const leaderAngle = angle + 0.68;
    tuaGawai.position.set(Math.cos(leaderAngle) * 1.68, FLOOR_HEIGHT, SANGGAR_CENTRE.z + Math.sin(leaderAngle) * 1.68);
    tuaGawai.rotation.y = Math.PI / 2 - angle + 0.32;
    camera.lookAt(tuaGawai.position.x * 0.5, 1.78, (tuaGawai.position.z + SANGGAR_CENTRE.z) / 2);
    const progress = ceremony.elapsed / ceremony.duration;
    if (progress >= 0.48 && !journey.witnessed.includes(MIPIS[0])) onAction({ type: "WITNESS_MIPIS", id: MIPIS[0] });
    if (progress >= 0.96 && !journey.witnessed.includes(MIPIS[1])) onAction({ type: "WITNESS_MIPIS", id: MIPIS[1] });
    return progress < 0.15 ? "You are moving together with the community. Watch the Tua Gawai."
      : progress < 0.5 ? "During the dance, the Tua Gawai performs Mipis Ratus and Mipis Ihang Padi with a chicken."
      : progress < 0.75 ? "Together these ceremonies symbolically drive away spirits and supernatural beings that might disturb the villagers."
      : "The community seeks blessings so the paddy can grow undisturbed throughout the coming year.";
  }

  function updateCeremony(delta) {
    if (!ceremony) return;
    const { stage, duration, type } = ceremony;
    const progress = ceremony.elapsed / duration;
    let label;
    let blackout = false;
    if (stage === STAGE.BAMBOO_WELCOME) {
      guests.forEach((model, index) => {
        const z = -4.7 - progress * 7.1;
        model.position.set((index ? 1 : -1) * (0.42 + Math.max(0, progress - 0.65) * 4), isInsideLonghouse(0, z) ? FLOOR_HEIGHT : 0, z);
        model.rotation.y = Math.PI;
      });
      label = "Bamboo music welcomes the guests as they enter the longhouse.";
    } else if (stage === STAGE.TRADITIONAL_PROCESSION) {
      const start = PROCESSION_WAIT_DISTANCE - 0.5;
      positionPerformers(THREE.MathUtils.lerp(start, PROCESSION_LENGTH, progress));
      const bearer = performers[0].position;
      camera.position.x = -1.6 - 0.6 * progress;
      camera.position.z = -12.2 - 0.9 * progress;
      camera.lookAt(bearer.x, 1.45, bearer.z);
      label = progress < 0.36 ? "TRA TRAAA!!" : "The gong sounds as the performers carry the chicken towards the gathering.";
    } else if (stage === STAGE.CEREMONIAL_SACRIFICE) {
      blackout = progress > 0.32 && progress < 0.68;
      if (progress >= 0.5) {
        chicken.visible = false;
        stations.pot.visible = true;
        camera.position.set(7, 2, -14.9);
        camera.lookAt(8.52, 1.45, -16.9);
      }
      label = progress < 0.5 ? "You stand with the villagers as the ritual specialists continue the ceremony."
        : "The chicken is cooked with rice to make Birehe.";
    } else if (stage === STAGE.TABUR_CEREMONY) {
      label = progress < 0.5 ? "The Tua Gawai conducts Tabur beside the Sanggar on the Tanju Gawai."
        : "Through Tabur, the unseen guests are invited to join the celebration.";
    } else if (stage === STAGE.BIREHE_CEREMONY) {
      const lift = Math.min(1, progress * 3, (1 - progress) * 3);
      stations.birehe.position.set(7.5, 1.06 + lift * 0.31, -16.9 - lift * 0.29);
      label = "The community presents Birehe to the unseen guests invited by the Tua Gawai during Tabur.";
    } else if (stage === STAGE.COMMUNITY_DANCE) {
      label = updateDance(delta);
      if (!label) return;
    }
    onEventProgress({ label, blackout });
    ceremony.elapsed += delta;
    if (ceremony.elapsed >= duration) {
      ceremony = null;
      onAction({ type });
    }
  }

  function focusTarget(id) {
    const object = objects.get(id);
    if (!object) return false;
    const { x, y, z } = object.position;
    const supply = ["julang", "tampi", "plate", "rice", "padi"].includes(id);
    const [dx, dz] = {
      elder: [0, 2.2], mat: [0, 1.45], sanggar: currentStage === STAGE.TABUR_CEREMONY ? [2.2, 1.95] : [-2.85, 0.7],
      bamboo: [0, -1.75], gong: [0, -1.7], circle: [0.53, 0]
    }[id] ?? (supply ? [1.45, 0] : [0, 1.18]);
    camera.position.set(x + dx, 2, z + dz);
    const height = { elder: 1.3, sanggar: 2.05, bamboo: 0.95, gong: 1, circle: 0 }[id] ?? 0.12;
    camera.lookAt(x, y + height, z);
    if (currentStage === STAGE.SAJEN_EXPLORATION && camera.aspect < 1.25) camera.rotation.x -= 0.2;
    updateNearby();
    return true;
  }

  function updateNearby() {
    if (paused) return;
    const view = camera.getWorldDirection(new THREE.Vector3());
    const candidates = [];
    const targets = activeTargets();
    for (const { id, label } of labels) {
      const object = objects.get(id);
      const { x, y, z } = object.position;
      const distance = Math.hypot(camera.position.x - x, camera.position.z - z);
      const active = targets.includes(id) && object.visible;
      const food = FOODS.some((item) => item.id === id);
      label.visible = active && distance < (food ? 3.6 : 12);
      if (!active) continue;
      const aimAt = new THREE.Vector3(x, id === "sanggar" ? 2 : Math.min(y + 0.4, label.position.y), z);
      const aim = view.angleTo(aimAt.sub(camera.position));
      const reach = id === "circle" ? 0.75 : id === "sanggar" ? 3.1 : 2.25;
      if (distance <= reach && (aim < (id === "mat" ? 0.95 : 1.25) || id === "circle")) {
        candidates.push({ id, distance: distance * 0.35 + aim * 0.6 });
      }
      if (id === "sanggar" || id === "elder") label.scale.set(1.45, 0.32, 1);
      if (food) {
        label.visible = label.visible && aim < 0.65;
        label.scale.set(0.92, 0.21, 1);
        label.material.opacity = journey?.foods.includes(id) ? 0.55 : 1;
      } else if (["julang", "tampi", "rice", "plate", "padi"].includes(id)) label.scale.set(1.24, 0.28, 1);
    }
    const next = chooseNearbyTarget(candidates, nearbyId);
    if (next === nearbyId) return;
    nearbyId = next;
    onNearbyChange?.(next);
  }

  function animate() {
    if (disposed) return;
    animationId = requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.12);
    if (!paused) mixers.forEach((mixer) => {
      mixer.update(delta);
      const character = mixer.getRoot();
      animateBidayuhCharacter(character, character.userData.currentClip, mixer.time);
    });
    if (!paused) {
      const forwardInput = Number(keys.has("up") || touchDirections.has("up")) - Number(keys.has("down") || touchDirections.has("down"));
      const sideInput = Number(keys.has("right") || touchDirections.has("right")) - Number(keys.has("left") || touchDirections.has("left"));
      const canWalk = !ceremony || currentStage === STAGE.COMMUNITY_DANCE || currentStage === STAGE.TABUR_CEREMONY;
      if (canWalk && (forwardInput || sideInput)) {
        const direction = new THREE.Vector3(sideInput, 0, forwardInput).normalize().multiplyScalar(4.1 * delta);
        const forward = new THREE.Vector3(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y));
        const right = new THREE.Vector3(Math.cos(camera.rotation.y), 0, -Math.sin(camera.rotation.y));
        camera.position.addScaledVector(forward, direction.z);
        camera.position.addScaledVector(right, direction.x);
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -SERIAN_WORLD_LIMIT, SERIAN_WORLD_LIMIT);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -SERIAN_WORLD_LIMIT, SERIAN_WORLD_LIMIT);
        if (ceremony && currentStage === STAGE.TABUR_CEREMONY) {
          camera.position.x = THREE.MathUtils.clamp(camera.position.x, 3.3, 5.4);
          camera.position.z = THREE.MathUtils.clamp(camera.position.z, -13.9, -11.5);
        }
        const resolved = resolvePlayerPosition(camera.position.x, camera.position.z, colliders);
        camera.position.x = resolved.x;
        camera.position.z = resolved.z;
      }
      const floor = isInsideLonghouse(camera.position.x, camera.position.z) ? FLOOR_HEIGHT : 0;
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, floor + PLAYER_HEIGHT, 0.2);
      stations?.updateSteam(clock.elapsedTime);
      updateCeremony(delta);
      if (currentStage === STAGE.BAMBOO_WELCOME) onBambooDistance?.(camera.position.distanceTo(objects.get("bamboo").position));
      updateNearby();
    }
    if (!ready) renderer.clear();
    else if (postprocessing) composer.render();
    else renderer.render(scene, camera);
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
  }

  function pointerDown(event) {
    const returning = currentStage === STAGE.COMMUNITY_DANCE && !journey.inCircle;
    if (paused || event.button !== 0 || (ceremony && currentStage !== STAGE.TABUR_CEREMONY && !returning)) return;
    dragPointer = event.pointerId;
    dragX = event.clientX;
    dragY = event.clientY;
    renderer.domElement.setPointerCapture(event.pointerId);
    renderer.domElement.classList.add("is-looking");
  }
  function pointerMove(event) {
    if (paused || event.pointerId !== dragPointer) return;
    camera.rotation.y -= (event.clientX - dragX) * 0.0022;
    camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x - (event.clientY - dragY) * 0.0022, -1.5, 1.5);
    dragX = event.clientX;
    dragY = event.clientY;
  }
  function pointerUp(event) {
    if (event.pointerId === dragPointer) {
      dragPointer = null;
      renderer.domElement.classList.remove("is-looking");
    }
  }
  function blur() {
    keys.clear();
    touchDirections.clear();
    dragPointer = null;
  }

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
    syncState,
    playEvent,
    setPaused(value) {
      paused = value;
      keys.clear();
      touchDirections.clear();
      if (paused) blur();
    },
    setDirection(direction, pressed) {
      if (pressed) touchDirections.add(direction);
      else touchDirections.delete(direction);
    },
    setQuality(level) {
      const pixelRatio = level === "low" ? 0.85 : level === "balanced" ? 1 : Math.min(window.devicePixelRatio, 1.5);
      renderer.setPixelRatio(pixelRatio);
      composer.setPixelRatio(renderer.getPixelRatio());
      renderer.shadowMap.enabled = level !== "low";
      sun.shadow.mapSize.set(level === "high" ? 2048 : 1024, level === "high" ? 2048 : 1024);
      postprocessing = level === "high";
      ao.enabled = level === "high";
      resize();
    },
    interact() {
      return nearbyId;
    },
    focusTarget,
    rotateFood(id, angle) {
      if (FOODS.some((item) => item.id === id)) objects.get(id).rotation.y += angle;
    },
    showFields() { useView(STAGE.COMPLETED); },
    rejoin() {
      if (ceremony?.stage === STAGE.COMMUNITY_DANCE) useView(STAGE.COMMUNITY_DANCE);
    },
    getSnapshot() {
      return {
        ready,
        paused,
        stage: currentStage,
        nearbyId,
        ceremony: ceremony ? { ...ceremony } : null,
        camera: camera.position.toArray(),
        ...stats,
        manifest: assetManager.getReport()
      };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(animationId);
      observer.disconnect();
      window.removeEventListener("keydown", keys.keyDown);
      window.removeEventListener("keyup", keys.keyUp);
      window.removeEventListener("blur", blur);
      renderer.domElement.removeEventListener("pointerdown", pointerDown);
      renderer.domElement.removeEventListener("pointermove", pointerMove);
      renderer.domElement.removeEventListener("pointerup", pointerUp);
      renderer.domElement.removeEventListener("pointercancel", pointerUp);
      mixers.forEach((mixer) => mixer.stopAllAction());
      longhouse?.dispose();
      scene.environment?.dispose();
      scene.background?.dispose();
      ao.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
