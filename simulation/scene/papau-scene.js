import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GameAssetManager } from "../assets/game-asset-manager.js";
import { animateBidayuhCharacter, applyBidayuhCharacterStyle } from "./character-style.js";
import { createPBRMaterialLibrary } from "./pbr-materials.js";
import {
  createPapauModelLibrary,
  createBotangRomin,
  createPapauArtifacts,
  createPapauCloth
} from "../objects/papau-three-models.js";

const PLAYER_HEIGHT = 1.68;
const WORLD_LIMIT = 28;
const PORIS_BARRIER_COLLIDER = { minX: 3, maxX: 9, minZ: 7.8, maxZ: 9.2 };
const PAPAU_CLEARING = { x: -11, z: 11, radius: 8.5 };
const HOTSPOT_ENTER_DISTANCE = 1.8;
const HOTSPOT_EXIT_DISTANCE = 2.2;

const HOTSPOTS = [
  {
    id: "papau-timing",
    title: "Papau · cleared farming areas",
    position: [-11, 1.1, 11],
    description: "Gawia Papau aims to bless the fields and observe whether good or bad luck relates to the forthcoming podi crop. The procession visits cleared farming areas called papau."
  },
  {
    id: "botang-romin",
    title: "Gawia hut · procession gathering place",
    position: [0, 1.6, -2.8],
    description: "The three men leave the Gawia hut for the Papau round and return here afterward. The jumuo simongi is placed on the offering stand before it is given to the dayung borih for safekeeping in the longhouse attic."
  },
  {
    id: "woven-artifacts",
    title: "Jumuo simongi and sadis",
    position: [4.5, 1.7, -3.6],
    description: "The jumuo simongi is a small basket covered with white cloth and holding a little tubi sabud, or ritual rice. A complete sadis basket is prepared for each family and includes a share of the pig's head."
  },
  {
    id: "papau-validation",
    title: "Poris · four-day observance",
    position: [8, 1.1, 6],
    description: "At the close, a Gawia elder announces four days of Poris. People must not go to farm clearings; the chief places a pakuob barrier across the main path. Farmers observe for bad omens, and the pinyigar decides whether a remedial ritual is needed or lifts the barrier if none are found."
  }
];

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

export function createPapauScene({ container, onReady, onAssetError, onHotspotChange }) {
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
  const keys = new Set();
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
  let processionPath = null;
  let processionPhases = [];
  let procession = null;
  let processionGong = null;
  let porisBarrier = null;
  let porisBarrierActive = false;
  let papauRitualActor = null;
  let papauRitualMixer = null;
  let symbolicOffering = null;
  let symbolicCamera = null;
  let postprocessing = true;
  const stats = { trees: 0, ferns: 0, grass: 0, logs: 0, characters: 0 };
  const hotspotLabels = HOTSPOTS.map((hotspot) => {
    const label = createHotspotLabel(hotspot.title);
    label.position.set(hotspot.position[0], hotspot.position[1] + 1.5, hotspot.position[2]);
    scene.add(label);
    return label;
  });

  function menuView() {
    camera.position.set(15, 4.2, 17);
    camera.lookAt(0, 2.2, -6);
  }

  function resolve(x, z) {
    let nextX = THREE.MathUtils.clamp(x, -WORLD_LIMIT, WORLD_LIMIT);
    let nextZ = THREE.MathUtils.clamp(z, -WORLD_LIMIT, WORLD_LIMIT);
    const activeColliders = porisBarrierActive ? [...colliders, PORIS_BARRIER_COLLIDER] : colliders;
    for (const box of activeColliders) {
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
    if (porisBarrierActive) {
      const dx = nextX - PAPAU_CLEARING.x;
      const dz = nextZ - PAPAU_CLEARING.z;
      const distance = Math.hypot(dx, dz);
      if (distance < PAPAU_CLEARING.radius) {
        const scale = PAPAU_CLEARING.radius / Math.max(distance, 0.001);
        nextX = PAPAU_CLEARING.x + dx * scale;
        nextZ = PAPAU_CLEARING.z + dz * scale;
      }
    }
    return [nextX, nextZ];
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

  function resetPapauSymbolicOffering(completed = false) {
    if (symbolicOffering) {
      const active = symbolicOffering;
      symbolicOffering = null;
      if (papauRitualActor) {
        setCharacterAnimation(papauRitualActor, "Idle");
        papauRitualActor.visible = completed;
        if (!completed) papauRitualActor.position.set(1.15, 0, -1.8);
      }
      if (!completed) restoreSymbolicCamera();
      paused = active.wasPaused;
      active.resolve(completed);
    }
  }

  function restoreSymbolicCamera() {
    if (!symbolicCamera) return;
    camera.position.copy(symbolicCamera.position);
    camera.rotation.copy(symbolicCamera.rotation);
    symbolicCamera = null;
  }

  function showPapauKnifeSymbol() {
    if (!ready || !papauRitualActor || !papauRitualMixer) {
      return Promise.reject(new Error("Papau symbolic-scene assets are not ready."));
    }
    if (symbolicOffering) return symbolicOffering.promise;
    const offeringAction = papauRitualActor.userData.animationActions.get("Offering");
    if (!offeringAction) return Promise.reject(new Error("The performer has no Offering animation."));

    let resolve;
    const promise = new Promise((complete) => { resolve = complete; });
    symbolicOffering = {
      elapsed: 0,
      duration: Math.max(2.5, offeringAction.getClip().duration),
      promise,
      resolve,
      wasPaused: paused
    };
    symbolicCamera = {
      position: camera.position.clone(),
      rotation: camera.rotation.clone()
    };
    papauRitualActor.position.set(1.15, 0, -1.8);
    papauRitualActor.rotation.set(0, 0, 0);
    papauRitualActor.visible = true;
    camera.position.set(1.15, PLAYER_HEIGHT, 2.7);
    camera.lookAt(1.15, 1, -1.8);
    paused = true;
    setCharacterAnimation(papauRitualActor, "Offering");
    offeringAction.setLoop(THREE.LoopOnce, 1);
    offeringAction.clampWhenFinished = true;
    return promise;
  }

  function hidePapauKnifeSymbol() {
    resetPapauSymbolicOffering(false);
    restoreSymbolicCamera();
    if (!papauRitualActor) return;
    papauRitualActor.visible = false;
    papauRitualActor.position.set(1.15, 0, -1.8);
    setCharacterAnimation(papauRitualActor, "Idle");
  }

  function createProcessionPath() {
    const points = [
      [1.8, 0, 4.5],
      [0.9, 0, 5],
      [0, 0, 5.5],
      [-5, 0, 8],
      [-11, 0, 11],
      [-15, 0, 7],
      [-18, 0, -8],
      [-12, 0, -11],
      [-8, 0, 3]
    ].map((point) => new THREE.Vector3(...point));
    return new THREE.CatmullRomCurve3(points, true, "centripetal", 0.18);
  }

  function startPapauRound() {
    if (!ready || !processionPath || carriers.length !== 3) {
      return Promise.reject(new Error("Papau procession assets are not ready."));
    }
    if (procession) return procession.promise;
    let resolve;
    const promise = new Promise((complete) => { resolve = complete; });
    procession = {
      elapsed: 0,
      duration: processionPath.getLength() / 3.8,
      promise,
      resolve
    };
    carriers.forEach((carrier) => setCharacterAnimation(carrier, "Walk"));
    return promise;
  }

  function resetPapauRound() {
    if (procession) {
      procession.resolve(false);
      procession = null;
    }
    if (processionGong) processionGong.rotation.z = -0.18;
    const home = [[0, 0, 5.5], [0.9, 0, 5], [1.8, 0, 4.5]];
    carriers.forEach((carrier, index) => {
      carrier.position.set(...home[index]);
      carrier.rotation.y = -1;
      setCharacterAnimation(carrier, "Idle");
    });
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
        "ritual/jumuo-simongi", "ritual/gondang-oguong", "ritual/sina-atuk"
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
      const farmClearing = new THREE.Mesh(new THREE.CircleGeometry(8.5, 64), materials.clearing);
      farmClearing.rotation.x = -Math.PI / 2;
      farmClearing.position.set(-11, 0.015, 11);
      farmClearing.receiveShadow = true;
      scene.add(farmClearing);
      const distantClearing = new THREE.Mesh(new THREE.CircleGeometry(5.5, 64), materials.clearing);
      distantClearing.rotation.x = -Math.PI / 2;
      distantClearing.position.set(-18, 0.015, -8);
      distantClearing.receiveShadow = true;
      scene.add(distantClearing);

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
      const logs = Array.from({ length: 9 }, (_, index) => [-17 + index % 3 * 3.4, 7 + Math.floor(index / 3) * 3.2]);
      await Promise.all([
        scatter("environment/grass", grass, (index) => 0.32 + index % 5 * 0.055),
        scatter("environment/rocks", randomRing(22, 14), (index) => 0.75 + index % 4 * 0.25, false),
        scatter("environment/dead-trunk", logs, (index) => 1.8 + index % 3 * 0.5, false)
      ]);
      stats.grass = grass.length;
      stats.logs = logs.length;

      const artifacts = createPapauArtifacts(modelMaterials);
      scene.add(artifacts);
      porisBarrier = await assetManager.instantiate("ritual/pakuob", { useLOD: false });
      const barrierBounds = new THREE.Box3().setFromObject(porisBarrier);
      const barrierSize = barrierBounds.getSize(new THREE.Vector3());
      const barrierScale = 1.65 / Math.max(0.01, barrierSize.y);
      porisBarrier.scale.setScalar(barrierScale);
      porisBarrier.position.set(6, -barrierBounds.min.y * barrierScale, 8.5);
      porisBarrier.rotation.y = Math.PI / 12;
      porisBarrier.visible = porisBarrierActive;
      scene.add(porisBarrier);
      carriers.push(await addCharacter("characters/male", [0, 0, 5.5]));
      carriers.push(await addCharacter("characters/male", [0.9, 0, 5]));
      carriers.push(await addCharacter("characters/male", [1.8, 0, 4.5]));
      await addCharacter("characters/female", [-4, 0, 0]);
      papauRitualActor = await addCharacter("characters/male", [1.15, 0, -1.8]);
      papauRitualActor.visible = false;
      papauRitualMixer = mixers.at(-1);
      const sinaAtukModel = await assetManager.instantiate("ritual/sina-atuk", { useLOD: false });
      const sinaAtuk = fitRitualAsset(sinaAtukModel, 0.85);
      sinaAtuk.traverse((part) => {
        if (!part.isMesh) return;
        const brightenSteel = (material) => {
          if (material.name !== "Forged steel") return material;
          const steel = material.clone();
          steel.color.set(0xd0d8d5);
          steel.emissive.set(0x161b19);
          steel.emissiveIntensity = 0.18;
          steel.metalness = 0.25;
          steel.roughness = 0.32;
          steel.side = THREE.DoubleSide;
          return steel;
        };
        part.material = Array.isArray(part.material)
          ? part.material.map(brightenSteel)
          : brightenSteel(part.material);
      });
      papauRitualActor.add(sinaAtuk);
      sinaAtuk.position.set(0.68, 1.25, 0.65);
      sinaAtuk.rotation.x = Math.PI / 2;
      sinaAtuk.scale.x *= 1.6;
      carriers[0].userData.ritualRole = "Pig-head carrier";
      carriers[1].userData.ritualRole = "Jumuo simongi carrier";
      carriers[2].userData.ritualRole = "Sanang carrier";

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
      const carriedBasket = fitRitualAsset(basketModel, 0.55);
      carriedBasket.position.set(-0.68, 1.05, -0.12);
      carriedBasket.rotation.z = -0.28;
      carriers[1].add(carriedBasket);

      const sanangModel = await assetManager.instantiate("ritual/gondang-oguong", {
        useLOD: false,
        nodeName: "sanang-gong"
      });
      const carriedSanang = fitRitualAsset(sanangModel, 0.36);
      carriedSanang.position.set(0.68, 1.05, -0.12);
      carriedSanang.rotation.z = -0.18;
      carriers[2].add(carriedSanang);
      processionGong = carriedSanang;
      processionPath = createProcessionPath();
      const processionLength = processionPath.getLength();
      processionPhases = [2.4, 1.2, 0].map((distance) => distance / processionLength);
      menuView();
      ready = true;
      onReady?.();
    } catch (error) {
      console.error("Papau production assets could not be loaded.", error);
      onAssetError?.(error);
    }
  }

  function updateHotspot() {
    if (paused) return;
    let best = null;
    let bestScore = Infinity;
    const view = camera.getWorldDirection(new THREE.Vector3());
    for (const hotspot of HOTSPOTS) {
      const target = new THREE.Vector3(...hotspot.position);
      const distance = camera.position.distanceTo(target);
      if (distance > (hotspot.id === activeHotspot ? HOTSPOT_EXIT_DISTANCE : HOTSPOT_ENTER_DISTANCE)) continue;
      const aim = Math.acos(THREE.MathUtils.clamp(view.dot(target.sub(camera.position).normalize()), -1, 1));
      const score = distance * 0.3 + aim * 5;
      if (score < bestScore) {
        best = hotspot;
        bestScore = score;
      }
    }
    const id = best?.id ?? "";
    if (id !== activeHotspot) {
      activeHotspot = id;
      onHotspotChange?.(best ?? null);
    }
  }

  function animate(timestamp = 0) {
    if (disposed) return;
    animationId = requestAnimationFrame(animate);
    hotspotLabels.forEach((label) => {
      label.visible = !paused && camera.position.distanceTo(label.position) < 20;
    });
    if (paused) {
      if (timestamp - lastPausedFrame < 1000 / 15) return;
      lastPausedFrame = timestamp;
    }
    const delta = Math.min(clock.getDelta(), 0.05);
    if (!paused) {
      mixers.forEach((mixer) => {
        mixer.update(delta);
        const character = mixer.getRoot();
        animateBidayuhCharacter(character, character.userData.currentAnimation, mixer.time);
      });
      if (procession) {
        procession.elapsed += delta;
        const progress = Math.min(1, procession.elapsed / procession.duration);
        processionGong.rotation.z = -0.18 + Math.sin(procession.elapsed * 6) * 0.12;
        carriers.forEach((carrier, index) => {
          const routeProgress = (progress + processionPhases[index]) % 1;
          const point = processionPath.getPointAt(routeProgress);
          const tangent = processionPath.getTangentAt(routeProgress);
          carrier.position.copy(point);
          carrier.rotation.y = Math.atan2(tangent.x, tangent.z);
        });
        if (progress === 1) {
          const finish = procession.resolve;
          procession = null;
          processionGong.rotation.z = -0.18;
          carriers.forEach((carrier) => setCharacterAnimation(carrier, "Idle"));
          finish(true);
        }
      }
      const forwardInput = Number(keys.has("up") || touchDirections.has("up")) - Number(keys.has("down") || touchDirections.has("down"));
      const sideInput = Number(keys.has("right") || touchDirections.has("right")) - Number(keys.has("left") || touchDirections.has("left"));
      if (forwardInput || sideInput) {
        const direction = new THREE.Vector3(sideInput, 0, forwardInput).normalize().multiplyScalar(4.1 * delta);
        const forward = new THREE.Vector3(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y));
        const right = new THREE.Vector3(Math.cos(camera.rotation.y), 0, -Math.sin(camera.rotation.y));
        camera.position.addScaledVector(forward, direction.z);
        camera.position.addScaledVector(right, direction.x);
        [camera.position.x, camera.position.z] = resolve(camera.position.x, camera.position.z);
      }
      updateHotspot();
    } else if (symbolicOffering) {
      papauRitualMixer.update(delta);
      animateBidayuhCharacter(papauRitualActor, papauRitualActor.userData.currentAnimation, papauRitualMixer.time);
      symbolicOffering.elapsed += delta;
      if (symbolicOffering.elapsed >= symbolicOffering.duration) resetPapauSymbolicOffering(true);
    }
    if (postprocessing) composer.render();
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

  function keyDirection(key) {
    const normalized = key.toLowerCase();
    if (normalized === "w" || key === "ArrowUp") return "up";
    if (normalized === "s" || key === "ArrowDown") return "down";
    if (normalized === "a" || key === "ArrowLeft") return "left";
    if (normalized === "d" || key === "ArrowRight") return "right";
    return "";
  }

  function keyDown(event) {
    if (paused || event.target instanceof HTMLElement && event.target.closest("button, input, select, a")) return;
    const direction = keyDirection(event.key);
    if (direction) {
      event.preventDefault();
      keys.add(direction);
    }
  }

  function keyUp(event) {
    keys.delete(keyDirection(event.key));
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
  menuView();
  build();
  animate();

  return {
    begin() {
      resetPapauSymbolicOffering(false);
      hidePapauKnifeSymbol();
      resetPapauRound();
      activeHotspot = "";
      onHotspotChange?.(null);
      camera.position.set(10, PLAYER_HEIGHT, 13);
      camera.lookAt(0, 1.9, -5);
      paused = false;
      renderer.domElement.focus({ preventScroll: true });
    },
    focus() {
      renderer.domElement.focus({ preventScroll: true });
    },
    setPaused(value) {
      if (value && symbolicOffering) resetPapauSymbolicOffering(false);
      paused = value;
      keys.clear();
      touchDirections.clear();
      if (paused) {
        activeHotspot = "";
        onHotspotChange?.(null);
      }
    },
    showPapauKnifeSymbol,
    hidePapauKnifeSymbol,
    setDirection(direction, pressed) {
      if (pressed) touchDirections.add(direction);
      else touchDirections.delete(direction);
    },
    setPorisBarrier(visible) {
      porisBarrierActive = Boolean(visible);
      if (porisBarrier) porisBarrier.visible = porisBarrierActive;
    },
    startPapauRound,
    setQuality(level) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, level === "low" ? 0.85 : level === "balanced" ? 1.35 : 2));
      composer.setPixelRatio(renderer.getPixelRatio());
      renderer.shadowMap.enabled = level !== "low";
      postprocessing = level !== "low";
      ao.enabled = level === "high";
      resize();
    },
    focusHotspot(id) {
      const hotspot = HOTSPOTS.find((entry) => entry.id === id);
      if (!hotspot) return false;
      camera.position.set(hotspot.position[0], Math.max(PLAYER_HEIGHT, hotspot.position[1]), hotspot.position[2] + 1.5);
      camera.lookAt(...hotspot.position);
      return true;
    },
    getSnapshot() {
      return {
        ready,
        paused,
        activeHotspot,
        processionActive: Boolean(procession),
        processionProgress: procession ? procession.elapsed / procession.duration : 0,
        porisBarrierVisible: Boolean(porisBarrier?.visible),
        farmAccessRestricted: porisBarrierActive,
        terrainSegments: 128,
        camera: camera.position.toArray(),
        ...stats,
        manifest: assetManager.getReport()
      };
    },
    dispose() {
      disposed = true;
      hidePapauKnifeSymbol();
      resetPapauRound();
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
      scene.environment?.dispose();
      scene.background?.dispose();
      ao.dispose();
      composer.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    }
  };
}
