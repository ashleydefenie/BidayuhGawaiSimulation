import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GameAssetManager } from "../assets/game-asset-manager.js";
import { createPBRMaterialLibrary } from "./pbr-materials.js";
import { animateBidayuhCharacter, applyBidayuhCharacterStyle } from "./character-style.js";
import { createSerianLonghouse, FLOOR_HEIGHT } from "./serian-longhouse.js";
import {
  HOUSEHOLD_SPOTS,
  JULANG_SPOTS,
  PLAYER_START,
  PROCESSION_LENGTH,
  PROCESSION_PATH,
  PROCESSION_WAIT_DISTANCE,
  SANGGAR_ANCHOR,
  SANGGAR_CENTRE,
  SERIAN_COLLIDERS,
  SERIAN_WORLD_LIMIT,
  chooseNearbyTarget,
  isInsideLonghouse,
  processionPoseAt,
  resolvePlayerPosition
} from "./serian-layout.js";
import {
  createBirehe,
  createSerianOffering,
  createSerianOfferingMaterials,
  createSerianSanggar
} from "../objects/serian-offerings.js";
import { SERIAN_HOUSEHOLDS, SERIAN_SAJEN } from "../rules/serian-rules.js";
import { STAGE } from "../fsm/serian-journey.js";

const PLAYER_HEIGHT = 1.68;
const OFFERING_IDS = SERIAN_SAJEN.map((item) => item.id);
const SOURCE_TARGETS = ["julang", "padi", ...OFFERING_IDS];
const EVENT_STAGES = new Set([STAGE.PROCESSION, STAGE.CHICKEN_OFFERING, STAGE.MAIN_RITUAL]);
const PROCESSION_SPEED = 2.6;
const RITUAL_VIEWS = {
  [STAGE.AGREEMENT]: { position: [0, 2, 1], target: [0, 1.4, -13] },
  [STAGE.REPRESENTATIVES]: { position: [0, 2, -5], target: [0, 1.4, -14.25] },
  [STAGE.PREPARATION]: { position: [0, 2, -5], target: [0, 1.2, -19] },
  [STAGE.VERIFICATION]: { position: [0, 2, -5], target: [0, 1.2, -9.5] },
  [STAGE.SANGGAR]: { position: [0, 3.4, -8.1], target: [0, 2.15, -14.25] },
  [STAGE.PROCESSION]: { position: [0, 2.2, 8], target: [0, 1.4, -5] },
  [STAGE.CHICKEN_OFFERING]: { position: [0, 2, -7.8], target: [0, 1.2, -14.25] },
  [STAGE.MAIN_RITUAL]: { position: [8, 5.2, -9], target: [0, 1.2, -14.25] },
  [STAGE.COMPLETION]: { position: [17, 4.5, 11], target: [0, 2, -13] }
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

export function createSerianScene({ container, onReady, onAssetError, onNearbyChange, onEventComplete, onEventProgress }) {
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
  renderer.domElement.setAttribute("aria-label", "First-person Gawia Mparing Sawa longhouse and ritual scene");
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
  const arranged = new Map();
  const sourceOfferings = new Map();
  const colliders = [...SERIAN_COLLIDERS, { type: "box", minX: -14.2, maxX: 14.2, minZ: -19.7, maxZ: -18.45 }];
  const keys = new Set();
  const touchDirections = new Set();
  const clock = new THREE.Clock();
  let longhouse;
  let tuaGawai;
  let chicken;
  let birehe;
  let paused = true;
  let ready = false;
  let disposed = false;
  let currentStage = STAGE.ARRIVAL;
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
    const label = createLabel(id === "sanggar" ? "Sanggar" : id === "julang" ? "Julang" : id === "padi" ? "Padi grains" : SERIAN_SAJEN.find((item) => item.id === id)?.name ?? id);
    const labelHeight = id === "sanggar"
      ? new THREE.Box3().setFromObject(object).max.y + 0.42
      : position[1] + 0.65;
    label.position.set(position[0], labelHeight, position[2]);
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

      const table = new THREE.Mesh(new RoundedBoxGeometry(28, 0.14, 1.15, 4, 0.045), materials.wood);
      table.position.set(0, 1.02, -19.05);
      table.castShadow = table.receiveShadow = true;
      scene.add(table);
      for (const x of [-13.2, -4.4, 4.4, 13.2]) {
        const leg = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.85, 0.16, 3, 0.025), materials.wood);
        leg.position.set(x, 0.58, -19.05);
        leg.castShadow = true;
        scene.add(leg);
      }

      const julang = new THREE.Group();
      const tray = new THREE.Mesh(new THREE.LatheGeometry([
        new THREE.Vector2(0.001, 0), new THREE.Vector2(0.3, 0.012), new THREE.Vector2(0.42, 0.05),
        new THREE.Vector2(0.47, 0.1), new THREE.Vector2(0.49, 0.12)
      ], 160), offerings.brass);
      tray.castShadow = tray.receiveShadow = true;
      julang.add(tray);
      register("julang", julang, [-12.6, 1.12, -19.05]);
      register("padi", createSerianOffering("padi", offerings), [-10.4, 1.12, -19.05]);
      SOURCE_TARGETS.slice(2).forEach((id, index) => {
        const model = register(id, createSerianOffering(id, offerings), [-8.2 + index * 2.05, 1.12, -19.05]);
        sourceOfferings.set(id, model);
        stats.offeringModels += 1;
      });

      for (const [householdIndex, household] of SERIAN_HOUSEHOLDS.entries()) {
        const spot = JULANG_SPOTS[householdIndex];
        for (const [itemIndex, item] of SERIAN_SAJEN.entries()) {
          const model = createSerianOffering(item.id, offerings);
          const angle = itemIndex / SERIAN_SAJEN.length * Math.PI * 2;
          model.scale.setScalar(0.52);
          model.position.set(spot.x + Math.cos(angle) * 0.27, FLOOR_HEIGHT + 0.13, spot.z + Math.sin(angle) * 0.27);
          model.visible = false;
          scene.add(model);
          arranged.set(`${household.id}:${item.id}`, model);
          stats.offeringModels += 1;
        }
      }

      const treePositions = Array.from({ length: 42 }, (_, index) => {
        const angle = index / 42 * Math.PI * 2;
        const radius = 30 + index % 3 * 3;
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      });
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
      });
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
      }), (index) => 0.3 + index % 5 * 0.05);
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
        }), (index) => 0.75 + (index % 4) * 0.25, { vertical: false, shadows: true }),
        scatter("environment/dead-trunk", Array.from({ length: 8 }, (_, index) => {
          const angle = index * 2.39996 + 1.1;
          const radius = 25 + (index % 4) * 1.8;
          return [Math.cos(angle) * radius, Math.sin(angle) * radius];
        }), (index) => 1.8 + (index % 4) * 0.45, { vertical: false, shadows: true })
      ]);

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
      attachChickenTo(performers[0]);
      birehe = createBirehe(offerings);
      birehe.position.set(SANGGAR_CENTRE.x, FLOOR_HEIGHT + 1.15, SANGGAR_CENTRE.z);
      birehe.visible = false;
      scene.add(birehe);
      setStage(STAGE.ARRIVAL);
      ready = true;
      onReady?.();
    } catch (error) {
      console.error("The Serian production scene could not load.", error);
      onAssetError?.(error);
    }
  }

  function activeTargets() {
    if (currentStage === STAGE.PREPARATION || currentStage === STAGE.VERIFICATION) return SOURCE_TARGETS;
    if (currentStage === STAGE.SANGGAR) return ["sanggar"];
    return [];
  }

  function attachChickenTo(character) {
    const holder = character?.userData.lowPolyHuman;
    if (!chicken || !holder) return;
    holder.add(chicken);
    chicken.position.set(-0.28, 1.16, 0.45);
    chicken.rotation.set(0, 0, 0);
  }

  function setStage(stage) {
    currentStage = stage;
    ceremony = null;
    nearbyId = "";
    onNearbyChange?.("");
    const view = RITUAL_VIEWS[stage];
    if (view) {
      camera.position.set(...view.position);
      camera.lookAt(...view.target);
    } else {
      camera.position.set(19, 4.5, 17);
      camera.lookAt(0, 2.5, -12);
    }
    for (const model of [...householdModels, ...performers, tuaGawai].filter(Boolean)) playClip(model, "Idle");
    performers.forEach((model, index) => {
      const start = PROCESSION_PATH[0];
      model.position.set(start.x + index * 0.7, 0, start.z + index * 0.6);
    });
    householdModels.forEach((model, index) => {
      const spot = HOUSEHOLD_SPOTS[index];
      model.position.set(spot.x, FLOOR_HEIGHT, spot.z);
      model.lookAt(SANGGAR_CENTRE.x, FLOOR_HEIGHT + 1.3, SANGGAR_CENTRE.z);
    });
    if (tuaGawai) tuaGawai.position.set(0, FLOOR_HEIGHT, -17.2);
    if (tuaGawai) tuaGawai.rotation.set(0, 0, 0);
    if (chicken) chicken.visible = false;
    if (birehe) birehe.visible = false;
    for (const model of sourceOfferings.values()) model.visible = stage === STAGE.PREPARATION || stage === STAGE.VERIFICATION;
  }

  function syncState(state) {
    if (!longhouse) return;
    for (const household of SERIAN_HOUSEHOLDS) {
      const julang = state.julangs[household.id];
      longhouse.setJulangPresence(household.id, julang.presence);
      for (const item of SERIAN_SAJEN) {
        const model = arranged.get(`${household.id}:${item.id}`);
        if (model) model.visible = julang.sajen[item.id] === item.quantity;
      }
    }
  }

  function playEvent(stage) {
    if (stage !== currentStage || ceremony || !EVENT_STAGES.has(stage)) return false;
    const duration = stage === STAGE.PROCESSION
      ? PROCESSION_LENGTH / PROCESSION_SPEED
      : stage === STAGE.CHICKEN_OFFERING ? 8 : 20;
    ceremony = { stage, elapsed: 0, duration };
    if (stage === STAGE.PROCESSION) {
      attachChickenTo(performers[0]);
      performers.forEach((model, index) => playClip(model, index === 0 ? "Carry" : "Walk"));
      chicken.visible = true;
    } else if (stage === STAGE.CHICKEN_OFFERING) {
      tuaGawai.position.set(0, FLOOR_HEIGHT, -16.15);
      tuaGawai.rotation.set(0, 0, 0);
      attachChickenTo(tuaGawai);
      householdModels.forEach((model) => playClip(model, "Observe"));
      playClip(tuaGawai, "Offering");
      chicken.visible = true;
    }
    if (stage === STAGE.MAIN_RITUAL) {
      tuaGawai.rotation.y = Math.PI;
      attachChickenTo(tuaGawai);
      householdModels.forEach((model) => playClip(model, "Dance"));
      playClip(tuaGawai, "Offering");
      chicken.visible = true;
    }
    return true;
  }

  function updateCeremony(delta) {
    if (!ceremony) return;
    if (ceremony.stage === STAGE.PROCESSION) {
      ceremony.elapsed += delta;
      const arrivalTime = PROCESSION_WAIT_DISTANCE / PROCESSION_SPEED;
      let processionDistance;
      if (ceremony.elapsed < arrivalTime) {
        processionDistance = ceremony.elapsed * PROCESSION_SPEED;
      } else if (!ceremony.guestEntered && !isInsideLonghouse(camera.position.x, camera.position.z)) {
        processionDistance = PROCESSION_WAIT_DISTANCE;
        ceremony.waitingForGuest = true;
      } else {
        ceremony.guestEntered = true;
        if (ceremony.waitingForGuest) {
          ceremony.waitingForGuest = false;
          ceremony.circleElapsed = 0;
        }
        ceremony.circleElapsed = (ceremony.circleElapsed ?? 0) + delta;
        processionDistance = PROCESSION_WAIT_DISTANCE + ceremony.circleElapsed * PROCESSION_SPEED;
      }
      processionDistance = Math.min(PROCESSION_LENGTH, processionDistance);
      const progress = processionDistance / PROCESSION_LENGTH;
      const waitingAtEntrance = ceremony.waitingForGuest;
      performers.forEach((model, index) => {
        playClip(model, index === 0 ? "Carry" : waitingAtEntrance ? "Idle" : "Walk");
        const pose = processionPoseAt(Math.max(0, processionDistance - index * 0.55));
        model.position.set(pose.x, isInsideLonghouse(pose.x, pose.z) ? FLOOR_HEIGHT : 0, pose.z);
        model.rotation.y = pose.heading;
      });
      const label = ceremony.elapsed < arrivalTime
        ? "The chicken bearer leads the guests to the longhouse entrance."
        : waitingAtEntrance
          ? "The chicken bearer waits at the doorway. Walk inside the longhouse to continue."
          : "The procession circles the Sanggar with the chicken bearer.";
      onEventProgress?.({ stage: ceremony.stage, progress, label });
      if (progress >= 1) {
        ceremony = null;
        onEventComplete?.(STAGE.PROCESSION);
      }
      return;
    }
    ceremony.elapsed = Math.min(ceremony.duration, ceremony.elapsed + delta);
    const progress = ceremony.elapsed / ceremony.duration;
    if (ceremony.stage === STAGE.CHICKEN_OFFERING) {
      chicken.visible = progress < 0.58;
      chicken.position.y = 1.16 + Math.sin(progress * Math.PI) * 0.08;
      birehe.visible = progress >= 0.58;
      onEventProgress?.({ stage: ceremony.stage, progress, label: progress < 0.58 ? "Respectful non-graphic chicken offering at the Sanggar." : "The chicken is cooked for Birehe, served to the tetamu-tetamu ghaib." });
    } else {
      householdModels.forEach((model, index) => {
        const angle = index / householdModels.length * Math.PI * 2 + progress * Math.PI * 4;
        model.position.set(SANGGAR_CENTRE.x + Math.cos(angle) * 4.6, FLOOR_HEIGHT, SANGGAR_CENTRE.z + Math.sin(angle) * 4.6);
        model.rotation.set(0, -angle, 0);
      });
      tuaGawai.position.set(0, FLOOR_HEIGHT, -10.8);
      onEventProgress?.({ stage: ceremony.stage, progress, label: progress < 0.5 ? "Tua Gawai conducts Mipis ratus." : "Tua Gawai conducts Mipis ihang padi with chicken." });
    }
    if (progress >= 1) {
      const stage = ceremony.stage;
      ceremony = null;
      onEventComplete?.(stage);
    }
  }

  function updateNearby() {
    if (paused) return;
    const view = camera.getWorldDirection(new THREE.Vector3());
    const candidates = [];
    for (const id of activeTargets()) {
      const object = objects.get(id);
      if (!object || !object.visible) continue;
      const bounds = new THREE.Box3().setFromObject(object);
      const center = bounds.getCenter(new THREE.Vector3());
      const distance = camera.position.distanceTo(center);
      const aim = Math.acos(THREE.MathUtils.clamp(view.dot(center.sub(camera.position).normalize()), -1, 1));
      candidates.push({ id, distance: distance * 0.35 + aim * 2.2 });
    }
    const next = chooseNearbyTarget(candidates, nearbyId);
    const targets = activeTargets();
    for (const { id, label } of labels) {
      label.visible = targets.includes(id) && objects.get(id)?.visible !== false && camera.position.distanceTo(label.position) < 15;
    }
    if (next === nearbyId) return;
    nearbyId = next;
    onNearbyChange?.(next);
  }

  function animate() {
    if (disposed) return;
    animationId = requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);
    mixers.forEach((mixer) => {
      mixer.update(delta);
      const character = mixer.getRoot();
      animateBidayuhCharacter(character, character.userData.currentClip, mixer.time);
    });
    if (!paused) {
      const forwardInput = Number(keys.has("up") || touchDirections.has("up")) - Number(keys.has("down") || touchDirections.has("down"));
      const sideInput = Number(keys.has("right") || touchDirections.has("right")) - Number(keys.has("left") || touchDirections.has("left"));
      if (forwardInput || sideInput) {
        const direction = new THREE.Vector3(sideInput, 0, forwardInput).normalize().multiplyScalar(4.1 * delta);
        const forward = new THREE.Vector3(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y));
        const right = new THREE.Vector3(Math.cos(camera.rotation.y), 0, -Math.sin(camera.rotation.y));
        camera.position.addScaledVector(forward, direction.z);
        camera.position.addScaledVector(right, direction.x);
        camera.position.x = THREE.MathUtils.clamp(camera.position.x, -SERIAN_WORLD_LIMIT, SERIAN_WORLD_LIMIT);
        camera.position.z = THREE.MathUtils.clamp(camera.position.z, -SERIAN_WORLD_LIMIT, SERIAN_WORLD_LIMIT);
        const resolved = resolvePlayerPosition(camera.position.x, camera.position.z, colliders);
        camera.position.x = resolved.x;
        camera.position.z = resolved.z;
      }
      const floor = isInsideLonghouse(camera.position.x, camera.position.z) ? FLOOR_HEIGHT : 0;
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, floor + PLAYER_HEIGHT, 0.2);
      updateCeremony(Math.min(delta, 0.2));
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

  function directionForKey(key) {
    const normalized = key.toLowerCase();
    if (normalized === "w" || key === "ArrowUp") return "up";
    if (normalized === "s" || key === "ArrowDown") return "down";
    if (normalized === "a" || key === "ArrowLeft") return "left";
    if (normalized === "d" || key === "ArrowRight") return "right";
    return "";
  }

  function keyDown(event) {
    if (paused || event.target instanceof HTMLElement && event.target.closest("button, input, select, a")) return;
    const direction = directionForKey(event.key);
    if (direction) {
      event.preventDefault();
      keys.add(direction);
    }
  }

  function keyUp(event) { keys.delete(directionForKey(event.key)); }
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
  window.addEventListener("keydown", keyDown);
  window.addEventListener("keyup", keyUp);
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
      if (paused) onNearbyChange?.("");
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
    focusTarget(id) {
      const object = objects.get(id);
      if (!object) return false;
      const center = new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
      camera.position.set(center.x, Math.max(2, center.y + 0.5), center.z + 1.3);
      camera.lookAt(center);
      return true;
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
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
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
