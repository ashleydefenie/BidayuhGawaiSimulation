import { createMovementKeys } from "./movement-keys.js";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GameAssetManager } from "../assets/game-asset-manager.js";
import papauKnowledge from "../knowledge/gawai-papau.json" with { type: "json" };
import { animateBidayuhCharacter, applyBidayuhCharacterStyle } from "./character-style.js";
import { createPBRMaterialLibrary } from "./pbr-materials.js";
import {
  createPapauModelLibrary,
  createBotangRomin,
  createPapauCloth
} from "../objects/papau-three-models.js";
import { PAPAU_PROCESSION_FORMATION, constrainPapauFields } from "./papau-formation.js";
import { createPapauRoute } from "./papau-route.js";
import { LANDMARKS, createPapauLandmarks } from "./papau-landmarks.js";

const PLAYER_HEIGHT = 1.68;
const WORLD_LIMIT = 28;
const HOTSPOTS = [
  ...papauKnowledge.interactables, ...papauKnowledge.fields, ...papauKnowledge.decoys,
  ...papauKnowledge.materials.filter(item => item.mode !== "journal"),
  { id: "return", title: "Bori Gawia" }
].map(item => ({ ...item, title: item.title ?? item.name, position: new THREE.Vector3(...LANDMARKS[item.id]) }));

function createHotspotLabel(text) {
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
  context.font = "600 29px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#fff4d8";
  context.fillText(text, 256, 56, 470);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  label.scale.set(3.2, 0.7, 1);
  label.renderOrder = 10;
  return label;
}

export function createPapauScene({ container, onReady, onAssetError, onHotspotChange, onGuidance, onGong }) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x9da283, 0.012);
  const camera = new THREE.PerspectiveCamera(66, 1, 0.08, 160);
  camera.rotation.order = "YXZ";
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute("aria-label", "First-person Gawia Papau post-clearing village landscape");
  container.appendChild(renderer.domElement);

  const renderTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.blendIntensity = 0.7;
  composer.addPass(ao);
  composer.addPass(new OutputPass());

  const hemisphere = new THREE.HemisphereLight(0xe5ede0, 0x41392b, 0.9);
  scene.add(hemisphere);
  const sunlight = new THREE.DirectionalLight(0xffe1b3, 3.1);
  sunlight.position.set(-18, 28, 15);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(4096, 4096);
  Object.assign(sunlight.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 90 });
  sunlight.shadow.bias = -0.0002;
  sunlight.shadow.normalBias = 0.025;
  scene.add(sunlight);

  const assetManager = new GameAssetManager(renderer);
  const pbr = createPBRMaterialLibrary(renderer, scene);
  const papauModels = createPapauModelLibrary(renderer);
  const mixers = [];
  const colliders = [
    { minX: -10.2, maxX: 10.2, minZ: -12.5, maxZ: -3.35 },
    { minX: 16.5, maxX: 22.5, minZ: -15.5, maxZ: -8.5 }
  ];
  const keys = createMovementKeys(() => paused);
  const touchDirections = new Set();
  const clock = new THREE.Clock();
  let paused = true;
  let disposed = false;
  let animationId = 0;
  let lastPausedFrame = 0;
  let dragPointer = null;
  let dragX = 0;
  let dragY = 0;
  let activeHotspot = "";
  let ready = false;
  const carriers = [];
  const route = createPapauRoute();
  const shoulder = new THREE.Group();
  scene.add(camera);
  camera.add(shoulder);
  let world, porisBarrier, spiritBasket, farmer, keeper, chief, gong, daylight;
  let state;
  let walking = false;
  let lastWarning = "";
  let postprocessing = true;
  const stats = { trees: 0, ferns: 0, grass: 0, logs: 0, characters: 0 };
  const labels = HOTSPOTS.map(hotspot => {
    const label = createHotspotLabel(hotspot.title);
    label.position.copy(hotspot.position);
    const person = ["family", "elder", "keeper", "farmer", "pinyigar"].includes(hotspot.id);
    label.position.y += person ? 2.65 : hotspot.mode || hotspot.id.includes("egg") || hotspot.id.includes("skins") ? 1.5 : 2;
    label.visible = false;
    scene.add(label);
    return label;
  });
  function guide(message) {
    if (message && message !== lastWarning) onGuidance?.(message);
    lastWarning = message;
  }
  function look(x, y, z, tx, ty, tz) {
    camera.position.set(x, y, z);
    camera.lookAt(tx, ty, tz);
  }

  function menuView() {
    camera.position.set(15, 4.2, 17);
    camera.lookAt(0, 2.2, -6);
  }

  function resolve(x, z) {
    let nextX = THREE.MathUtils.clamp(x, -WORLD_LIMIT, WORLD_LIMIT);
    let nextZ = THREE.MathUtils.clamp(z, -WORLD_LIMIT, WORLD_LIMIT);
    if (state.id === "introduction") {
      return [THREE.MathUtils.clamp(x, -8.65, 8.65), THREE.MathUtils.clamp(z, -6.55, -4.6)];
    }
    for (const box of colliders) {
      if (nextX < box.minX || nextX > box.maxX || nextZ < box.minZ || nextZ > box.maxZ) continue;
      const exits = [
        { distance: Math.abs(nextX - box.minX), x: box.minX - 0.35, z: nextZ },
        { distance: Math.abs(box.maxX - nextX), x: box.maxX + 0.35, z: nextZ },
        { distance: Math.abs(nextZ - box.minZ), x: nextX, z: box.minZ - 0.35 },
        { distance: Math.abs(box.maxZ - nextZ), x: nextX, z: box.maxZ + 0.35 }
      ];
      exits.sort((a, b) => a.distance - b.distance);
      nextX = exits[0].x;
      nextZ = exits[0].z;
    }
    const limit = constrainPapauFields(nextX, nextZ, state.porisActive);
    guide(limit.blocked ? "Poris is active. Wait for the Pinyigar. The agricultural clearings are closed." : "");
    return [limit.x, limit.z];
  }

  function addCharacter(asset, position, clip = "Idle") {
    return assetManager.instantiate(asset, { useLOD: false }).then((model) => {
      applyBidayuhCharacterStyle(model, { female: asset === "characters/female" });
      model.position.set(...position);
      const mixer = new THREE.AnimationMixer(model);
      const actions = new Map(model.userData.animations.map((animation) => [
        animation.name,
        mixer.clipAction(animation)
      ]));
      model.userData.animationActions = actions;
      model.userData.currentAnimation = clip;
      actions.get(clip)?.play();
      mixers.push(mixer);
      scene.add(model);
      stats.characters += 1;
      return model;
    });
  }

  function setCharacterAnimation(model, name) {
    const actions = model.userData.animationActions;
    const next = actions.get(name);
    if (!next || model.userData.currentAnimation === name) return;
    const current = actions.get(model.userData.currentAnimation);
    next.reset().play();
    if (current) next.crossFadeFrom(current, 0.25, false);
    model.userData.currentAnimation = name;
  }

  function fitRitualAsset(model, targetSize) {
    model.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const largestDimension = Math.max(size.x, size.y, size.z);
    model.position.sub(center);
    const wrapper = new THREE.Group();
    wrapper.add(model);
    wrapper.scale.setScalar(targetSize / Math.max(0.001, largestDimension));
    return wrapper;
  }

  function formation() {
    return route.group({
      leader: carriers[0].visible,
      basket: shoulder.visible && state.basket === "shoulder",
      sanang: carriers[2].visible && gong.visible
    });
  }

  function followRoute(delta, forward, side) {
    const before = route.progress;
    guide(route.tick(delta, forward, side, formation()));
    const moving = route.progress > before;
    const point = route.point;
    const gaze = route.lookAt;
    camera.position.set(point.x, PLAYER_HEIGHT, point.z);
    if (moving || !delta) camera.lookAt(gaze.x, 1.38, gaze.z);
    for (const i of [0, 2]) {
      const actor = carriers[i];
      actor.position.copy(i === 0 ? route.leader() : route.rear());
      actor.lookAt(gaze.x, 0, gaze.z);
      setCharacterAnimation(actor, moving ? "Walk" : "Idle");
    }
    gong.rotation.z = -0.18 + Math.sin(clock.elapsedTime * 6) * 0.12;
    sunlight.position.x = -18 + route.progress * 34;
    onGong?.(camera.position.distanceTo(carriers[2].position));
  }

  function sync(s) {
    const changed = state?.display.id !== s.display.id;
    const wasAttic = world.attic.visible;
    const enteredObjects = s.id === "ceremonial-objects" && s.visited && !state?.visited;
    const newDay = state?.days !== s.days;
    state = s;
    world.sync(s);
    if (s.id === "start" || s.id === "introduction") route.reset();
    walking = !s.parallel && (s.id === "papau-field-exploration" || (s.id === "return-to-bori-gawia" && !s.returned));
    route.setStop(walking ? s.target : "");
    porisBarrier.visible = s.barrierVisible;
    const procession = walking || s.id === "papau-departure" || s.id === "procession-formation";
    shoulder.visible = !s.parallel && ["shoulder", "retrieved"].includes(s.basket);
    spiritBasket.visible = s.id === "jumuo-simongi" || s.basket === "stand" || world.attic.visible;
    if (world.attic.visible) spiritBasket.position.set(0, 4.88, -8);
    else spiritBasket.position.set(s.id === "jumuo-simongi" ? 6 : 7.15, 1.23, 1);
    const night = s.id === "poris-observation" && s.days === 2;
    scene.background = night ? new THREE.Color(0x222e40) : daylight;
    scene.fog.color.set(night ? 0x263844 : 0x9da283);
    scene.fog.density = ["introduction", "poris-observation"].includes(s.id) ? 0.025 : 0.012;
    sunlight.intensity = night ? 0.36 : 3.1;
    hemisphere.intensity = night ? 0.55 : 0.93;
    sunlight.color.set(s.id === "poris-observation" && s.days === 1 ? 0xffb872 : 0xffe1b3);
    if (!walking) sunlight.position.x = s.id === "poris-observation" ? [-20, 18, 8, -16][s.days] ?? -18 : -18;
    const outside = s.vacated || s.barrierPlaced;
    farmer.visible = keeper.visible = chief.visible = s.id !== "material-discovery";
    farmer.position.set(...(s.id === "introduction" ? LANDMARKS.family : s.id === "gawia-introduction" ? LANDMARKS.elder : outside ? LANDMARKS.farmer : LANDMARKS.lunch));
    farmer.rotation.y = s.id === "introduction" ? Math.PI / 2 : 0;
    keeper.position.set(...(outside ? [4.5, 0, 6.7] : LANDMARKS.keeper));
    chief.position.set(...(outside ? LANDMARKS.pinyigar : [7.9, 0, 0.15]));
    carriers.forEach((actor, i) => {
      actor.visible = procession ? i !== 1 : !s.parallel && s.id !== "material-discovery" && !s.id.includes("exploration");
      if (!walking) {
        const home = outside ? [2.4 + i * 1.1, 0, 5.4] : [3.8 + i * 1.45, 0, -0.9];
        actor.position.set(...(procession ? [6, 0, 6.2 - i * 1.2] : home));
        actor.rotation.y = 0;
        setCharacterAnimation(actor, "Idle");
      }
    });
    gong.visible = procession;
    carriers[0].userData.pole.visible = procession;
    if (changed) {
      blur();
      resize();
      const views = {
        introduction: [0.7, 3.28, -5.35, -3, 3.06, -5.5],
        "gawia-introduction": [-4, 1.68, 3.5, -4, 1.4, 0],
        "bori-gawia-construction": [6, 1.68, 7.5, 6, 1.6, 1],
        "material-discovery": [-5, 1.68, 7.5, -6, 1, 0],
        "ceremonial-objects": [6, 1.68, 4, 6, 1.26, 1],
        "ceremonial-sacrifice": [5.7, 1.68, 3.7, 6, 1.32, 0],
        "jumuo-simongi": [6, 1.68, 2.65, 6, 1.23, 1],
        "procession-formation": [3, 1.68, 5, 6, 0.9, 5],
        "papau-departure": [6, 1.68, 5, 6, 1.35, 9],
        "sadis-preparation": [5.4, 2.15, 3.1, 5.4, 1, 1],
        "sadis-completion": [6, 2.2, 3.3, 6, 0.98, 1],
        "pinyigar-blessing": [6.4, 1.68, 3.9, 6.7, 1.1, 0.8],
        "community-lunch": [6.4, 1.68, 4.6, 3.6, 1.3, 2.9],
        "sadis-distribution": [6, 2, 3.5, 6, 1.05, 1],
        "jumuo-safekeeping": [6.8, 1.68, 3.7, 7, 1.15, 1],
        "poris-declaration": [6, 1.68, 5, 7.9, 1.35, 0.15],
        "pakuob-establishment": [6, 1.68, 3.8, 6, 1.15, 8.5],
        "pakuob-removal": [6, 1.68, 5.8, 7.2, 1.1, 8.5],
        "remedial-ritual-required": [6, 1.68, 5.8, 7.2, 1.1, 8.5],
        "farming-resumed": [6, 1.68, 6.6, 6, 1, 13],
        completed: [8, 7, -2, -5, 1, 14]
      };
      const view = views[s.display.id];
      if (view) look(...view);
      if (s.id === "start") menuView();
    }
    if (s.id === "poris-observation" && (changed || newDay)) look(6, 1.68, 5.6, s.days === 1 || s.days === 2 ? 2 : 6, 1.2, s.days === 1 || s.days === 2 ? 4 : 8.5);
    if (world.attic.visible && (changed || !wasAttic)) look(0, 5.77, -6.25, 0, 4.88, -8);
    if (enteredObjects) {
      world.inspect(papauKnowledge.objects[0].id);
      look(6, 1.72, 2.85, 6, 1.48, 1);
    }
    if (walking) followRoute(0, 0, 0);
    updateHotspot();
  }

  async function scatter(id, placements, targetSize, vertical = true) {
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
      instances.receiveShadow = true;
      instances.castShadow = id !== "environment/grass";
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
        "architecture/baruk", "environment/island-tree", "environment/island-tree-secondary",
        "environment/fern", "environment/grass", "environment/rocks", "environment/dead-trunk",
        "characters/male", "characters/female", "ritual/pakuob",
        "ritual/jumuo-simongi", "ritual/gondang-oguong", "ritual/sina-atuk", "ritual/cooked-rice",
        "ritual/sadis", "ritual/purut", "ritual/pogang", "ritual/sukoi", "ritual/boar"
      ];
      const [materials, modelMaterials] = await Promise.all([
        pbr.ready,
        papauModels.ready,
        assetManager.loadAll(ids, 3)
      ]);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100, 128, 128), materials.ground);
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);
      const longhouse = createBotangRomin(modelMaterials);
      longhouse.position.set(0, 0, -8);
      scene.add(longhouse);
      const baruk = await assetManager.instantiate("architecture/baruk");
      const barukBounds = new THREE.Box3().setFromObject(baruk);
      const barukScale = 6.2 / Math.max(0.01, barukBounds.max.y - barukBounds.min.y);
      baruk.scale.setScalar(barukScale);
      baruk.position.set(19.5, -barukBounds.min.y * barukScale, -12);
      baruk.rotation.y = -0.35;
      scene.add(baruk);

      const treePlacements = Array.from({ length: 54 }, (_, index) => {
        const angle = index / 54 * Math.PI * 2;
        const radius = 27 + (index % 4) * 3.5;
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      });
      await Promise.all(treePlacements.map(async ([x, z], index) => {
        const tree = await assetManager.instantiate("environment/island-tree");
        const bounds = new THREE.Box3().setFromObject(tree);
        const scale = (8 + index % 5 * 0.7) / Math.max(0.01, bounds.max.y - bounds.min.y);
        tree.scale.setScalar(scale);
        tree.position.set(x, -bounds.min.y * scale, z);
        tree.rotation.y = index * 1.71;
        scene.add(tree);
      }));
      stats.trees = treePlacements.length;
      for (const [index, position] of [[-32, -20], [32, 19]].entries()) {
        const tree = await assetManager.instantiate("environment/island-tree-secondary");
        const bounds = new THREE.Box3().setFromObject(tree);
        const scale = (12 + index) / Math.max(0.01, bounds.max.y - bounds.min.y);
        tree.scale.setScalar(scale);
        tree.position.set(position[0], -bounds.min.y * scale, position[1]);
        scene.add(tree);
        stats.trees += 1;
      }

      let seed = 7193;
      const random = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const randomRing = (count, minimum) => Array.from({ length: count }, () => {
        const angle = random() * Math.PI * 2;
        const radius = minimum + random() * (27 - minimum);
        return [Math.cos(angle) * radius, Math.sin(angle) * radius];
      });
      const fernPlacements = randomRing(52, 13).filter(([x, z]) => !(x > -11 && x < 12 && z < -2));
      await Promise.all(fernPlacements.map(async ([x, z], index) => {
        const fern = await assetManager.instantiate("environment/fern");
        const bounds = new THREE.Box3().setFromObject(fern);
        const scale = (0.65 + index % 4 * 0.14) / Math.max(0.01, bounds.max.y - bounds.min.y);
        fern.scale.setScalar(scale);
        fern.position.set(x, -bounds.min.y * scale, z);
        fern.rotation.y = index * 2.13;
        scene.add(fern);
      }));
      stats.ferns = fernPlacements.length;
      const grass = randomRing(210, 10);
      const logs = [[-17, 6], [-13, 6], [-9, 6], [-2, 20], [4, 21], [11, 11], [-15, 22]];
      await Promise.all([
        scatter("environment/grass", grass, (index) => 0.32 + index % 5 * 0.055),
        scatter("environment/rocks", randomRing(22, 14), (index) => 0.75 + index % 4 * 0.25, false),
        scatter("environment/dead-trunk", logs, (index) => 1.8 + index % 3 * 0.5, false)
      ]);
      stats.grass = grass.length;
      stats.logs = logs.length;


      porisBarrier = await assetManager.instantiate("ritual/pakuob", { useLOD: false });
      const barrierBounds = new THREE.Box3().setFromObject(porisBarrier);
      const barrierSize = barrierBounds.getSize(new THREE.Vector3());
      const barrierScale = 1.65 / Math.max(0.01, barrierSize.y);
      porisBarrier.scale.setScalar(barrierScale);
      porisBarrier.position.set(6, -barrierBounds.min.y * barrierScale, 8.5);
      porisBarrier.rotation.y = Math.PI / 12;
      porisBarrier.visible = false;
      scene.add(porisBarrier);
      carriers.push(await addCharacter("characters/male", [0, 0, 5.5]));
      carriers.push(await addCharacter("characters/male", [0.9, 0, 5]));
      carriers.push(await addCharacter("characters/male", [1.8, 0, 4.5]));
      farmer = await addCharacter("characters/male", [-4, 0, 0]);
      keeper = await addCharacter("characters/female", [8.5, 0, 2.9]);
      chief = await addCharacter("characters/male", [8, 0, 1]);
      const pole = new THREE.Group();
      const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.65, 12), modelMaterials.bark);
      pole.add(wood);
      const bundle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), modelMaterials.cloth);
      bundle.position.y = 0.73;
      pole.add(bundle);
      pole.position.set(0.43, 1.25, 0.24);
      carriers[0].add(pole);
      carriers[0].userData.pole = pole;
      carriers.forEach((carrier, index) => {
        carrier.userData.ritualRole = PAPAU_PROCESSION_FORMATION[index].role;
      });

      const basketModel = await assetManager.instantiate("ritual/jumuo-simongi", { useLOD: false });
      basketModel.updateMatrixWorld(true);
      const basketBounds = new THREE.Box3().setFromObject(basketModel);
      const basketSize = basketBounds.getSize(new THREE.Vector3());
      const basketCenter = basketBounds.getCenter(new THREE.Vector3());
      const basketCloth = createPapauCloth(
        modelMaterials.cloth,
        basketSize.x * 1.12,
        basketSize.z * 1.12,
        basketSize.y * 0.18
      );
      basketCloth.position.set(basketCenter.x, basketBounds.min.y + basketSize.y * 0.84, basketCenter.z);
      basketModel.add(basketCloth);
      spiritBasket = fitRitualAsset(basketModel, 0.6);
      scene.add(spiritBasket);
      const carried = spiritBasket.clone();
      shoulder.add(carried);
      shoulder.scale.setScalar(0.52);
      shoulder.rotation.z = -0.2;
      const sanangModel = await assetManager.instantiate("ritual/gondang-oguong", {
        useLOD: false,
        nodeName: "sanang-gong"
      });
      const carriedSanang = fitRitualAsset(sanangModel, 0.36);
      carriedSanang.position.set(0.68, 1.05, -0.12);
      carriedSanang.rotation.z = -0.18;
      carriers[2].add(carriedSanang);
      gong = carriedSanang;
      const load = async (id, size) => {
        if (id === "sanang") {
          const copy = carriedSanang.clone();
          copy.position.set(0, 0, 0);
          copy.scale.multiplyScalar(size / 0.36);
          return copy;
        }
        return fitRitualAsset(await assetManager.instantiate("ritual/" + id, { useLOD: false }), size);
      };
      world = await createPapauLandmarks(scene, modelMaterials, materials, load, route);
      daylight = scene.background;
      menuView();
      ready = true;
      onReady?.();
    } catch (error) {
      console.error("Papau production assets could not be loaded.", error);
      onAssetError?.(error);
    }
  }

  function allowed(hotspot) {
    if (!state || state.parallel) return false;
    if (state.id === "material-discovery") {
      return (hotspot.mode || papauKnowledge.decoys.some(item => item.id === hotspot.id)) && !state.entries.includes(hotspot.id);
    }
    return hotspot.id === state.target;
  }

  function updateHotspot() {
    let best = null;
    let nearest = 1.9;
    HOTSPOTS.forEach((spot, i) => {
      const label = labels[i];
      const distance = Math.hypot(camera.position.x - spot.position.x, camera.position.z - spot.position.z);
      label.visible = !paused && allowed(spot) && distance < (state.id === "material-discovery" ? 5 : 19);
      if (!label.visible) return;
      const size = Math.min(3, camera.position.distanceTo(label.position) * Math.min(0.56, 295 / container.clientHeight));
      label.scale.set(size, size * 0.21, 1);
      if (walking && !route.arrived) return;
      if (distance < nearest) {
        nearest = distance;
        best = spot;
      }
    });
    if ((best?.id ?? "") !== activeHotspot) {
      activeHotspot = best?.id ?? "";
      onHotspotChange?.(best);
    }
  }

  function animate(timestamp = 0) {
    if (disposed) return;
    animationId = requestAnimationFrame(animate);
    if (paused && timestamp - lastPausedFrame < 1000 / 15) return;
    if (paused) lastPausedFrame = timestamp;
    const elapsed = clock.getDelta();
    const delta = Math.min(elapsed, 0.05);
    if (ready && !paused && state) {
      mixers.forEach(mixer => {
        const character = mixer.getRoot();
        if (!character.visible) return;
        mixer.update(delta);
        animateBidayuhCharacter(character, character.userData.currentAnimation, mixer.time);
      });
      if (world.display.visible) world.display.rotation.y += delta * 0.32;
      const down = key => Number(keys.has(key) || touchDirections.has(key));
      const forward = down("up") - down("down");
      const side = down("right") - down("left");
      const fixed = world.attic.visible || world.display.visible || state.parallel || state.id === "papau-departure";
      if (walking) followRoute(Math.min(elapsed, 0.2), forward, side);
      else if (!fixed && (forward || side)) {
        const step = 4 * delta / Math.hypot(forward, side);
        const yaw = camera.rotation.y;
        const x = camera.position.x + (side * Math.cos(yaw) - forward * Math.sin(yaw)) * step;
        const z = camera.position.z - (side * Math.sin(yaw) + forward * Math.cos(yaw)) * step;
        [camera.position.x, camera.position.z] = resolve(x, z);
      }
      updateHotspot();
    }
    if (postprocessing) composer.render();
    else renderer.render(scene, camera);
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    const framed = state && state.id !== "start" && !state.complete;
    const portrait = width <= 700;
    const shift = framed && !portrait ? -Math.min(205, width * 0.22) : 0;
    camera.setViewOffset(width, height, shift, framed && portrait ? height * 0.2 : 0, width, height);
    camera.aspect = width / height;
    shoulder.position.set((portrait ? 0.33 : 0.25) * camera.aspect, portrait ? -0.15 : -0.39, -0.82);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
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
    if (world?.display.visible) {
      world.display.rotation.y += (event.clientX - dragX) * 0.015;
      dragX = event.clientX;
      return;
    }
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
  menuView();
  build();
  animate();

  return {
    sync,
    inspect(id) { world.inspect(id); },
    rotate() { world.display.rotation.y += Math.PI / 3; },
    formation,
    restoreRoute(visited) { route.reset(visited); },
    toggleGuide() { return route.toggleGuide(); },
    setPaused(value) {
      paused = value;
      blur();
      updateHotspot();
    },
    setDirection(direction, pressed) {
      if (pressed) touchDirections.add(direction);
      else touchDirections.delete(direction);
    },
    setQuality(level) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, level === "low" ? 0.85 : level === "balanced" ? 1.35 : 2));
      composer.setPixelRatio(renderer.getPixelRatio());
      renderer.shadowMap.enabled = level !== "low";
      postprocessing = level !== "low";
      ao.enabled = level === "high";
      resize();
    },
    focusHotspot(id) {
      const spot = HOTSPOTS.find(entry => entry.id === id);
      if (!spot || !allowed(spot) || walking || paused) return false;
      const { x, y, z } = spot.position;
      const offset = ["exit", "barrier", "open-path", "formation"].includes(id) ? -1.5 : 1.5;
      if (id === "family") look(x + 1.55, 3.28, z, x, 3.06, z);
      else look(x, PLAYER_HEIGHT + y, z + offset, x, y + (id === "live-pig" ? 0.55 : 1.1), z);
      updateHotspot();
      return true;
    },
    getSnapshot() {
      return {
        ready, paused, activeHotspot,
        processionActive: walking, processionProgress: route.progress, guided: route.guided,
        porisBarrierVisible: Boolean(porisBarrier?.visible), farmAccessRestricted: Boolean(state?.porisActive),
        terrainSegments: 128,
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
      scene.environment?.dispose();
      scene.background?.dispose();
      ao.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
