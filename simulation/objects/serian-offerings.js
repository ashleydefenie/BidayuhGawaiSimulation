import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { SERIAN_SAJEN } from "../rules/serian-rules.js";
import { createRitualSanggar } from "./sanggar-model.js";

function loadTexture(url, color = false) {
  return new THREE.TextureLoader().loadAsync(url).then((map) => {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    if (color) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  });
}

export function createSerianOfferingMaterials() {
  const loadPbr = (folder) => Promise.all([
    loadTexture(`/game-assets/textures/${folder}/${folder}_diff_1k.jpg`, true),
    loadTexture(`/game-assets/textures/${folder}/${folder}_nor_gl_1k.jpg`),
    loadTexture(`/game-assets/textures/${folder}/${folder}_rough_1k.jpg`)
      .catch(() => loadTexture(`/game-assets/textures/${folder}/${folder}_arm_1k.jpg`))
  ]).then(([map, normalMap, roughnessMap]) => new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 0.85 }));
  return Promise.all([
    loadTexture("/game-assets/textures/aged_brass_diffuse.jpg", true),
    loadTexture("/game-assets/textures/aged_brass_normal.png"),
    loadTexture("/game-assets/textures/aged_brass_roughness.jpg"),
    loadPbr("bamboo_veneer"),
    loadPbr("wood_planks_dirt"),
    loadTexture("/game-assets/textures/ritual_leaf_diffuse.jpg", true),
    loadTexture("/game-assets/textures/ritual_leaf_roughness.jpg")
  ]).then(([brassMap, brassNormal, brassRough, bamboo, wood, leafMap, leafRough]) => ({
    brass: new THREE.MeshPhysicalMaterial({ map: brassMap, normalMap: brassNormal, roughnessMap: brassRough, metalness: 0.86, roughness: 0.32, clearcoat: 0.1 }),
    bamboo,
    wood,
    leaf: new THREE.MeshPhysicalMaterial({ map: leafMap, roughnessMap: leafRough, roughness: 0.66, side: THREE.DoubleSide }),
    egg: new THREE.MeshPhysicalMaterial({ color: 0xe8d7b4, roughness: 0.48, clearcoat: 0.12, clearcoatRoughness: 0.5 }),
    dahang: new THREE.MeshStandardMaterial({ color: 0x8b5933, roughness: 0.72 }),
    kuih: new THREE.MeshStandardMaterial({ color: 0xc88a3d, roughness: 0.68 }),
    tobacco: new THREE.MeshStandardMaterial({ color: 0x54351e, roughness: 0.94 }),
    paper: new THREE.MeshStandardMaterial({ color: 0xd9d0b8, roughness: 0.87 }),
    rice: new THREE.MeshPhysicalMaterial({ color: 0xeee5cf, roughness: 0.56, clearcoat: 0.08 }),
    padi: new THREE.MeshStandardMaterial({ color: 0xc49b46, roughness: 0.82 }),
    coconut: new THREE.MeshStandardMaterial({ color: 0xeee4d0, roughness: 0.74 }),
    clay: new THREE.MeshStandardMaterial({ color: 0x73432c, roughness: 0.9 }),
    tuak: new THREE.MeshPhysicalMaterial({ color: 0xb77428, roughness: 0.14, transparent: true, opacity: 0.88, transmission: 0.16, thickness: 0.04 }),
    chicken: new THREE.MeshStandardMaterial({ color: 0xa7653f, roughness: 0.66 })
  }));
}

function mesh(geometry, material, parent, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(...position);
  object.rotation.set(...rotation);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

function rounded(size, radius = 0.02) {
  return new RoundedBoxGeometry(...size, 5, radius);
}

function lathe(profile, segments = 128) {
  return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments);
}

function cylinder(radius, height, segments = 48) {
  return new THREE.CylinderGeometry(radius, radius * 0.98, height, segments, 6);
}

function sphere(radius, width = 48, height = 32) {
  return new THREE.SphereGeometry(radius, width, height);
}

function leafPacket(materials, size = [0.2, 0.065, 0.16]) {
  const group = new THREE.Group();
  mesh(rounded(size, 0.025), materials.leaf, group);
  for (const angle of [-0.65, 0.65]) mesh(rounded([0.018, size[1] + 0.008, size[2] + 0.014], 0.006), materials.tobacco, group, [0, 0, 0], [0, angle, 0]);
  for (const side of [-1, 1]) mesh(rounded([size[0] * 0.65, 0.012, 0.05], 0.008), materials.leaf, group, [0, size[1] * 0.48, side * size[2] * 0.35], [side * 0.25, 0, 0]);
  return group;
}

function grains(material, count, spread = 0.12, y = 0) {
  const geometry = sphere(0.006, 12, 8);
  const result = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();
  let seed = 719;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < count; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * spread;
    dummy.position.set(Math.cos(angle) * radius, y + random() * 0.025, Math.sin(angle) * radius);
    dummy.rotation.set(random(), random(), random() * Math.PI);
    dummy.scale.set(1.7, 0.7, 0.75);
    dummy.updateMatrix();
    result.setMatrixAt(index, dummy.matrix);
  }
  result.castShadow = true;
  return result;
}

function chickenEgg(materials) {
  const group = new THREE.Group();
  mesh(lathe([[0, 0], [0.035, 0.008], [0.061, 0.045], [0.064, 0.08], [0.052, 0.12], [0.026, 0.155], [0, 0.17]], 96), materials.egg, group, [0, 0, 0], [0.18, 0, 0.22]);
  return group;
}

function dahang(materials) {
  const group = new THREE.Group();
  for (const side of [-1, 1]) {
    const fillet = new THREE.Group();
    mesh(rounded([0.13, 0.035, 0.25], 0.025), materials.dahang, fillet, [0, 0, 0], [0, side * 0.2, side * 0.12]);
    for (let score = 0; score < 5; score += 1) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.055, 0.019, -0.09 + score * 0.045),
        new THREE.Vector3(0, 0.024, -0.085 + score * 0.045),
        new THREE.Vector3(0.055, 0.019, -0.09 + score * 0.045)
      ]);
      mesh(new THREE.TubeGeometry(curve, 20, 0.0025, 6), materials.kuih, fillet);
    }
    fillet.position.x = side * 0.09;
    group.add(fillet);
  }
  return group;
}

function kuihSekepeng(materials) {
  const group = new THREE.Group();
  for (let index = 0; index < 5; index += 1) {
    const geometry = lathe([[0, 0], [0.048, 0], [0.057, 0.009], [0.055, 0.022], [0.045, 0.027], [0, 0.025]], 64);
    const snack = mesh(geometry, materials.kuih, group, [-0.15 + index * 0.073, 0, Math.sin(index) * 0.035], [0, index * 0.35, 0]);
    snack.scale.set(1, 0.85 + index * 0.03, 0.92);
  }
  return group;
}

function tobaccoRoll(materials, cigarettes = false) {
  const group = new THREE.Group();
  const material = cigarettes ? materials.paper : materials.tobacco;
  for (let index = 0; index < (cigarettes ? 5 : 3); index += 1) {
    mesh(cylinder(cigarettes ? 0.008 : 0.022, 0.22, 48), material, group, [-0.055 + index * 0.026, 0.02, 0], [0, 0, Math.PI / 2]);
  }
  const apong = leafPacket(materials, [0.09, 0.015, 0.26]);
  apong.position.set(0, -0.018, 0);
  group.add(apong);
  return group;
}

function tuakCup(materials) {
  const group = new THREE.Group();
  mesh(lathe([[0.045, 0], [0.055, 0.015], [0.062, 0.13], [0.066, 0.15], [0.061, 0.154], [0.057, 0.14], [0.052, 0.02], [0.045, 0.01]], 128), materials.brass, group);
  mesh(new THREE.CircleGeometry(0.057, 96), materials.tuak, group, [0, 0.135, 0], [-Math.PI / 2, 0, 0]);
  return group;
}

function sagonSpoon(materials) {
  const group = new THREE.Group();
  mesh(rounded([0.025, 0.014, 0.19], 0.008), materials.wood, group, [0, 0.02, -0.06]);
  const bowl = mesh(sphere(0.055, 48, 24), materials.wood, group, [0, 0.02, 0.07]);
  bowl.scale.set(0.75, 0.16, 1);
  const coconut = grains(materials.coconut, 45, 0.031, 0.032);
  coconut.position.z = 0.07;
  group.add(coconut);
  return group;
}

function riceBowl(materials) {
  const group = new THREE.Group();
  mesh(lathe([[0.055, 0], [0.07, 0.015], [0.12, 0.11], [0.13, 0.14], [0.121, 0.145], [0.109, 0.11], [0.06, 0.025]], 128), materials.clay, group);
  group.add(grains(materials.rice, 220, 0.104, 0.12));
  return group;
}

function asaam(materials) {
  const group = new THREE.Group();
  mesh(lathe([[0.075, 0], [0.08, 0.02], [0.08, 0.29], [0.084, 0.3], [0.071, 0.3], [0.069, 0.035], [0.075, 0]], 96), materials.bamboo, group);
  group.add(grains(materials.rice, 150, 0.063, 0.28));
  for (let index = 0; index < 8; index += 1) {
    const piece = mesh(rounded([0.028, 0.022, 0.034], 0.009), materials.chicken, group, [Math.sin(index) * 0.035, 0.29, Math.cos(index) * 0.035], [index * 0.2, index, 0]);
    piece.scale.setScalar(0.9);
  }
  return group;
}

export function createSerianOffering(id, materials) {
  let group;
  if (id === "telur-ayam") group = chickenEgg(materials);
  else if (id === "dahang") group = dahang(materials);
  else if (id === "kuih-sekepeng") group = kuihSekepeng(materials);
  else if (id === "tembakau") group = tobaccoRoll(materials);
  else if (id === "rokok-dan-apung") group = tobaccoRoll(materials, true);
  else if (id === "pangkang" || id === "sungkoi-bungkus") group = leafPacket(materials, id === "pangkang" ? [0.2, 0.07, 0.16] : [0.17, 0.065, 0.22]);
  else if (id === "tuak") group = tuakCup(materials);
  else if (id === "sagon") group = sagonSpoon(materials);
  else if (id === "beras") group = riceBowl(materials);
  else if (id === "asaam") group = asaam(materials);
  else if (id === "padi") {
    group = new THREE.Group();
    group.add(grains(materials.padi, 240, 0.18));
  } else group = new THREE.Group();
  group.name = id;
  group.userData.interactableId = id;
  return group;
}

export function createSerianSanggar(materials) {
  return createRitualSanggar(materials);
}

export function createBirehe(materials) {
  const group = riceBowl(materials);
  group.name = "birehe";
  for (let index = 0; index < 10; index += 1) mesh(rounded([0.025, 0.018, 0.035], 0.008), materials.chicken, group, [Math.sin(index) * 0.07, 0.15, Math.cos(index) * 0.07], [0, index, 0]);
  return group;
}

export function createSerianOfferingSet(materials) {
  return Object.fromEntries(SERIAN_SAJEN.map((item) => [item.id, createSerianOffering(item.id, materials)]));
}
