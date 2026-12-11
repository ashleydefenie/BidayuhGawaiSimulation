import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);
const LEAF_GEOMETRY = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.18, 0.45, 0, 1);
  shape.quadraticCurveTo(-0.18, 0.45, 0, 0);
  return new THREE.ShapeGeometry(shape, 5);
})();

export function ritualMaterial(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.86,
    metalness: options.metalness ?? 0,
    side: options.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    transparent: Boolean(options.transparent),
    opacity: options.opacity ?? 1,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0
  });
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

function box(parent, size, position, color, rotation = [0, 0, 0]) {
  return mesh(new THREE.BoxGeometry(...size), ritualMaterial(color), parent, position, rotation);
}

function cylinder(parent, radiusTop, radiusBottom, height, position, color, segments = 10, rotation = [0, 0, 0]) {
  return mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    ritualMaterial(color),
    parent,
    position,
    rotation
  );
}

function sphere(parent, radius, position, color, scale = [1, 1, 1], segments = 12) {
  const object = mesh(new THREE.SphereGeometry(radius, segments, 8), ritualMaterial(color), parent, position);
  object.scale.set(...scale);
  return object;
}

function pole(parent, start, end, radius, color, segments = 8) {
  const from = new THREE.Vector3(...start);
  const to = new THREE.Vector3(...end);
  const direction = to.clone().sub(from);
  const object = cylinder(parent, radius * 0.88, radius, direction.length(), [0, 0, 0], color, segments);
  object.position.copy(from.clone().add(to).multiplyScalar(0.5));
  object.quaternion.setFromUnitVectors(UP, direction.normalize());
  return object;
}

function ring(parent, radius, tube, position, color, rotation = [Math.PI / 2, 0, 0]) {
  return mesh(new THREE.TorusGeometry(radius, tube, 6, 24), ritualMaterial(color), parent, position, rotation);
}

function leaf(parent, position, scale, rotation, color = 0x48643a) {
  const object = mesh(
    LEAF_GEOMETRY,
    ritualMaterial(color, { doubleSide: true }),
    parent,
    position,
    rotation
  );
  object.scale.set(...scale);
  return object;
}

function bamboo(parent, position, height = 0.85, radius = 0.12, peeled = false) {
  const group = new THREE.Group();
  group.position.set(...position);
  parent.add(group);
  const color = peeled ? 0xe2d5a6 : 0x9a9b5c;
  cylinder(group, radius, radius * 1.03, height, [0, height / 2, 0], color, 12);
  for (const y of [0.06, height * 0.5, height - 0.05]) {
    ring(group, radius * 1.02, 0.012, [0, y, 0], peeled ? 0xbcae7d : 0x686e3e);
  }
  if (!peeled) {
    cylinder(group, radius * 0.83, radius * 0.83, 0.025, [0, height + 0.005, 0], 0x4e4b2e, 12);
  }
  return group;
}

function basket(parent, position, scale = 1, color = 0x987044) {
  const group = new THREE.Group();
  group.position.set(...position);
  group.scale.setScalar(scale);
  parent.add(group);
  mesh(
    new THREE.CylinderGeometry(0.34, 0.2, 0.58, 14, 1, true),
    ritualMaterial(color, { doubleSide: true }),
    group,
    [0, 0.29, 0]
  );
  cylinder(group, 0.2, 0.2, 0.04, [0, 0.02, 0], 0x725338, 14);
  for (let row = 1; row <= 6; row += 1) {
    const y = row * 0.085;
    const radius = 0.2 + (y / 0.58) * 0.14;
    ring(group, radius, 0.011, [0, y, 0], row % 2 ? 0xc09a62 : 0x725338);
  }
  for (let strand = 0; strand < 12; strand += 1) {
    const angle = (strand / 12) * Math.PI * 2;
    pole(group,
      [Math.cos(angle) * 0.2, 0.02, Math.sin(angle) * 0.2],
      [Math.cos(angle) * 0.34, 0.57, Math.sin(angle) * 0.34],
      0.009,
      strand % 2 ? 0xb28a55 : 0x715236,
      5
    );
  }
  ring(group, 0.34, 0.025, [0, 0.58, 0], 0x6c4b30);
  return group;
}

function ricePack(parent, position = [0, 0, 0], scale = 1) {
  const group = new THREE.Group();
  group.position.set(...position);
  group.scale.setScalar(scale);
  parent.add(group);
  for (const angle of [-0.65, 0, 0.65]) {
    leaf(group, [0, 0.03, 0], [0.75, 0.9, 1], [-Math.PI / 2, 0, angle], 0x587b43);
  }
  for (const [x, z] of [[-0.13, 0], [0.12, 0.03], [0, -0.12], [0.03, 0.15]]) {
    sphere(group, 0.15, [x, 0.14, z], 0xeee1bd, [1, 0.48, 0.85], 8);
  }
  return group;
}

function createBawar() {
  const group = new THREE.Group();
  const bambooColor = 0xa49b61;
  for (let tier = 0; tier < 3; tier += 1) {
    const y = 0.2 + tier * 0.34;
    const width = 0.6 - tier * 0.055;
    box(group, [width, 0.055, width], [0, y, 0], bambooColor);
    for (let slat = -2; slat <= 2; slat += 1) {
      box(group, [0.085, 0.025, width + 0.04], [slat * 0.105, y + 0.04, 0], 0xc1b276);
    }
    box(group, [width + 0.025, 0.1, 0.025], [0, y - 0.025, width / 2], 0xeee9dc);
    box(group, [width + 0.025, 0.1, 0.025], [0, y - 0.025, -width / 2], 0xeee9dc);
    box(group, [0.025, 0.1, width], [width / 2, y - 0.025, 0], 0xf5f0e5);
    box(group, [0.025, 0.1, width], [-width / 2, y - 0.025, 0], 0xf5f0e5);
  }
  for (const [x, z] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) {
    pole(group, [x, 0.02, z], [x * 0.85, 0.95, z * 0.85], 0.027, 0x8f8b50);
  }
  for (const [index, x, z, height] of [[0, -0.2, 0, 3.7], [1, 0.18, -0.12, 3.25], [2, 0.04, 0.16, 2.85]]) {
    pole(group, [x, 0.7, z], [x + 0.08, height, z], 0.035, 0x9fa75f);
    for (let leafIndex = 0; leafIndex < 6; leafIndex += 1) {
      const angle = (leafIndex / 6) * Math.PI * 2 + index;
      leaf(group,
        [x + 0.06, height - 0.35, z],
        [0.65, 0.8 + (leafIndex % 2) * 0.25, 1],
        [0.35, angle, angle + Math.PI / 2],
        leafIndex % 2 ? 0x557344 : 0x6d854b
      );
    }
  }
  for (let frond = 0; frond < 7; frond += 1) {
    const angle = (frond / 7) * Math.PI * 2;
    for (let leaflet = 0; leaflet < 5; leaflet += 1) {
      leaf(group,
        [Math.cos(angle) * 0.13, 1.25, Math.sin(angle) * 0.13],
        [0.3, 0.55 + leaflet * 0.07, 1],
        [0.65, angle, -angle + leaflet * 0.15],
        0x3f673e
      );
    }
  }
  for (const [x, color] of [[-0.23, 0xb64735], [0.22, 0xd6a53c], [0.02, 0xede4cd]]) {
    box(group, [0.11, 0.65, 0.025], [x, 1.04, 0.26], color, [0, 0, x * 0.3]);
  }
  const taya = new THREE.Group();
  taya.name = "taya";
  taya.userData.interactableId = "taya";
  ring(taya, 0.12, 0.018, [0, 0, 0], 0xd5aa4f, [0, 0, 0]);
  box(taya, [0.13, 0.25, 0.025], [0, -0.17, 0], 0xb64735);
  taya.position.set(0, 1.55, 0.15);
  group.add(taya);
  const vessel = new THREE.Group();
  vessel.name = "descent-vessel";
  vessel.userData.interactableId = "descent-vessel";
  cylinder(vessel, 0.1, 0.16, 0.25, [0, 0.125, 0], 0x9a643c, 12);
  ring(vessel, 0.1, 0.016, [0, 0.25, 0], 0xc09259);
  vessel.position.set(0.12, 0.91, 0);
  group.add(vessel);
  const sadis = new THREE.Group();
  sadis.name = "bawar-sadis";
  sadis.userData.interactableId = "bawar-sadis";
  ricePack(sadis, [0, 0, 0], 0.45);
  sadis.position.set(-0.1, 0.27, 0.02);
  group.add(sadis);
  return group;
}

function createSanggar() {
  const group = new THREE.Group();
  for (const x of [-2.1, -0.7, 0.7, 2.1]) {
    for (const z of [-0.42, 0.42]) {
      pole(group, [x, 0, z], [x, 1.08, z], 0.055, 0x827a45);
    }
  }
  for (let slat = 0; slat < 18; slat += 1) {
    box(group, [0.23, 0.08, 1.05], [-2.12 + slat * 0.25, 1.08, 0], slat % 3 ? 0xa79b60 : 0xc0ad72);
  }
  pole(group, [-2.35, 0.85, -0.46], [2.35, 0.85, -0.46], 0.045, 0x7e7744);
  pole(group, [-2.35, 0.85, 0.46], [2.35, 0.85, 0.46], 0.045, 0x7e7744);
  const offerings = new THREE.Group();
  offerings.name = "sanggar-offerings";
  for (let index = 0; index < 6; index += 1) {
    basket(offerings, [-1.75 + index * 0.7, 1.13, 0], 0.55);
    ricePack(offerings, [-1.75 + index * 0.7, 1.48, 0], 0.4);
  }
  offerings.visible = false;
  group.add(offerings);
  return group;
}

function createBoriOran() {
  const group = new THREE.Group();
  for (const [x, z] of [[-2, -1.5], [2, -1.5], [-2, 1.5], [2, 1.5]]) {
    pole(group, [x, 0, z], [x, 2.45, z], 0.11, 0x695039);
  }
  for (let plank = 0; plank < 13; plank += 1) {
    box(group, [0.3, 0.12, 3.4], [-1.85 + plank * 0.31, 0.62, 0], plank % 2 ? 0x7f6747 : 0x927955);
  }
  box(group, [4.1, 1.25, 0.12], [0, 1.35, -1.45], 0x806b49);
  for (let slat = 0; slat < 16; slat += 1) {
    box(group, [0.045, 1.25, 0.08], [-1.9 + slat * 0.25, 1.35, -1.36], 0x55452f);
  }
  const roof = mesh(
    new THREE.ConeGeometry(3.25, 1.75, 4),
    ritualMaterial(0x76623c),
    group,
    [0, 3.1, 0],
    [0, Math.PI / 4, 0]
  );
  roof.scale.z = 0.82;
  for (let rib = 0; rib < 12; rib += 1) {
    const angle = (rib / 12) * Math.PI * 2;
    pole(group, [0, 3.92, 0], [Math.cos(angle) * 2.55, 2.35, Math.sin(angle) * 2.05], 0.025, 0x4f422c);
  }
  return group;
}

function createDepan() {
  const group = new THREE.Group();
  for (let log = 0; log < 9; log += 1) {
    cylinder(group, 0.17, 0.19, 2.3, [0, 0.16, -2 + log * 0.48], log % 2 ? 0x72553b : 0x806146, 9, [0, 0, Math.PI / 2]);
  }
  for (const side of [-1, 1]) {
    for (let index = 0; index < 3; index += 1) {
      const statue = new THREE.Group();
      box(statue, [0.34, 1.1, 0.32], [0, 0.55, 0], 0x5e4531);
      sphere(statue, 0.25, [0, 1.25, 0], 0x70543a, [0.85, 1.1, 0.75], 8);
      for (const eyeSide of [-1, 1]) {
        sphere(statue, 0.035, [eyeSide * 0.08, 1.29, 0.18], 0x211c17, [1, 0.6, 0.5], 6);
      }
      box(statue, [0.12, 0.025, 0.035], [0, 1.16, 0.2], 0x2e241b);
      statue.position.set(side * 1.35, 0, -1.5 + index * 1.55);
      group.add(statue);
      pole(group,
        [side * 1.8, 0, -1.5 + index * 1.55],
        [side * 1.35, 1.55, -1.5 + index * 1.55],
        0.06,
        0x8a704a
      );
    }
  }
  return group;
}

function createTajur() {
  const group = new THREE.Group();
  for (const x of [-1.5, 1.5]) {
    pole(group, [x, 0, 0], [x, 4.25, 0], 0.065, 0xa5a660);
    for (const y of [0.6, 1.7, 2.8, 3.9]) ring(group, 0.068, 0.012, [x, y, 0], 0x646b3e).position.x = x;
    box(group, [0.18, 0.65, 0.035], [x + 0.12, 3.45, 0], x < 0 ? 0xb64735 : 0xe5d9b8);
  }
  return group;
}

function createChicken() {
  const group = new THREE.Group();
  sphere(group, 0.28, [0, 0.42, 0], 0x8a4d32, [1, 0.9, 1.25], 10);
  sphere(group, 0.17, [0, 0.7, 0.2], 0xa6603d, [0.85, 1.05, 0.85], 10);
  mesh(new THREE.ConeGeometry(0.07, 0.18, 5), ritualMaterial(0xd3a444), group, [0, 0.68, 0.39], [Math.PI / 2, 0, 0]);
  for (let index = 0; index < 3; index += 1) {
    sphere(group, 0.06, [0, 0.88 + index * 0.015, 0.17 - index * 0.1], 0xb84032, [0.6, 1.25, 0.75], 7);
  }
  for (const side of [-1, 1]) {
    sphere(group, 0.025, [side * 0.11, 0.75, 0.31], 0x181713, [1, 1, 0.5], 6);
    pole(group, [side * 0.1, 0.27, 0], [side * 0.1, 0.04, 0.05], 0.022, 0xc19a52, 6);
    pole(group, [side * 0.1, 0.04, 0.05], [side * 0.1, 0.025, 0.2], 0.014, 0xc19a52, 5);
  }
  for (let feather = 0; feather < 4; feather += 1) {
    const object = leaf(group, [0, 0.52, -0.2], [0.32, 0.48, 1], [0.2, feather * 0.3, Math.PI + feather * 0.2], 0x543b2e);
    object.rotation.x = -0.65;
  }
  return group;
}

function createBoar() {
  const group = new THREE.Group();
  sphere(group, 0.55, [0, 0.62, 0], 0x51453a, [1.35, 0.85, 0.82], 12);
  sphere(group, 0.34, [0.63, 0.62, 0], 0x5e4d3e, [1, 0.85, 0.8], 10);
  sphere(group, 0.2, [0.91, 0.53, 0], 0x77604a, [0.8, 0.65, 0.8], 9);
  for (const side of [-1, 1]) {
    for (const x of [-0.36, 0.38]) {
      pole(group, [x, 0.45, side * 0.25], [x, 0.05, side * 0.25], 0.075, 0x453b32);
    }
    mesh(new THREE.ConeGeometry(0.11, 0.28, 5), ritualMaterial(0x493d32), group, [0.57, 0.94, side * 0.2], [0, 0, side * -0.4]);
    sphere(group, 0.028, [0.81, 0.71, side * 0.19], 0x171512, [1, 1, 0.6], 6);
  }
  return group;
}

function createFoodStation(id) {
  const group = new THREE.Group();
  box(group, [2.1, 0.14, 1.15], [0, 0.88, 0], 0x795b3c);
  for (const [x, z] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]]) {
    box(group, [0.12, 0.85, 0.12], [x, 0.43, z], 0x5f4630);
  }
  if (id === "purut-station") {
    for (let index = 0; index < 4; index += 1) bamboo(group, [-0.6 + index * 0.38, 0.96, 0], 0.72, 0.09);
    sphere(group, 0.24, [0.63, 1.06, 0.15], 0xe6d7af, [1, 0.35, 0.8], 9);
  } else if (id === "pogang-station") {
    bamboo(group, [-0.3, 0.96, 0], 1.05, 0.14);
    bamboo(group, [0.15, 0.96, 0.1], 0.88, 0.13);
    cylinder(group, 0.22, 0.16, 0.18, [0.65, 1.03, 0], 0x8b5e3d, 12);
  } else if (id === "sukoi-station") {
    bamboo(group, [0.55, 0.96, 0], 1.1, 0.14);
    for (let index = 0; index < 4; index += 1) {
      const packet = box(group, [0.52, 0.08, 0.13], [-0.63 + index * 0.15, 1.02 + index * 0.035, 0], 0x607d46, [0, index * 0.25, 0]);
      packet.rotation.z = index * 0.07;
    }
    leaf(group, [-0.5, 0.98, 0.2], [0.75, 0.85, 1], [-Math.PI / 2, 0, 1.2], 0x4f743e);
  } else {
    const unpeeled = bamboo(group, [-0.28, 1.1, 0], 0.9, 0.12, false);
    unpeeled.rotation.z = Math.PI / 2;
    const peeled = bamboo(group, [0.05, 1.12, 0.12], 0.82, 0.11, true);
    peeled.rotation.z = -Math.PI / 2;
    ring(group, 0.2, 0.025, [0, 1.13, 0.04], 0x4d6e3c, [0, 0, 0]);
  }
  return group;
}

function createWoodFire() {
  const group = new THREE.Group();
  for (const angle of [-0.7, 0.7, 0]) {
    cylinder(group, 0.09, 0.11, 1.1, [0, 0.16, 0], 0x4b3528, 8, [Math.PI / 2, 0, angle]);
  }
  for (let stone = 0; stone < 9; stone += 1) {
    const angle = (stone / 9) * Math.PI * 2;
    sphere(group, 0.16, [Math.cos(angle) * 0.63, 0.11, Math.sin(angle) * 0.63], 0x777063, [1, 0.65, 0.85], 7);
  }
  const flames = new THREE.Group();
  flames.name = "flames";
  for (let index = 0; index < 5; index += 1) {
    mesh(
      new THREE.ConeGeometry(0.13 + index * 0.015, 0.55 + (index % 2) * 0.22, 7),
      ritualMaterial(index % 2 ? 0xe09a37 : 0xc95b2d, { emissive: index % 2 ? 0xe09a37 : 0xc95b2d, emissiveIntensity: 0.7 }),
      flames,
        [-0.32 + index * 0.16, 0.42, (index % 2) * 0.12]
    );
  }
  group.add(flames);
  return group;
}

function createSwing() {
  const group = new THREE.Group();
  for (const x of [-1.45, 1.45]) {
    pole(group, [x, 0, 0], [x, 2.85, 0], 0.1, 0x60482f);
  }
  pole(group, [-1.65, 2.82, 0], [1.65, 2.82, 0], 0.11, 0x6f5234);
  for (const x of [-0.85, 0.85]) pole(group, [x, 2.8, 0], [x, 0.9, 0], 0.018, 0xbaa373, 6);
  box(group, [2.05, 0.13, 0.65], [0, 0.86, 0], 0x846443);
  return group;
}

function createGondang() {
  const group = new THREE.Group();
  for (const x of [-1.15, 1.15]) pole(group, [x, 0, 0], [x, 2.1, 0], 0.07, 0x4d3828);
  pole(group, [-1.3, 2.05, 0], [1.3, 2.05, 0], 0.075, 0x4d3828);
  for (let index = 0; index < 4; index += 1) {
    const x = -0.85 + index * 0.57;
    const radius = index === 1 ? 0.36 : 0.25;
    pole(group, [x, 2.02, 0], [x, 1.65, 0], 0.012, 0x9a7a49, 5);
    cylinder(group, radius, radius, 0.08, [x, 1.35, 0], 0xb58b42, 24, [Math.PI / 2, 0, 0]);
    ring(group, radius * 0.88, 0.025, [x, 1.35, 0.05], 0x6f522c, [0, 0, 0]);
    sphere(group, radius * 0.25, [x, 1.35, 0.09], 0x76572c, [1, 1, 0.4], 10);
  }
  const sanang = new THREE.Group();
  sanang.name = "sanang-gong";
  sanang.userData.interactableId = "sanang-gong";
  cylinder(sanang, 0.28, 0.28, 0.07, [0, 0, 0], 0xc09a4d, 24, [Math.PI / 2, 0, 0]);
  sphere(sanang, 0.08, [0, 0, 0.06], 0x6f522c, [1, 1, 0.4], 10);
  sanang.position.set(1.5, 1.15, 0);
  group.add(sanang);
  return group;
}

function createPakuob() {
  const group = new THREE.Group();
  for (const x of [-2.4, 2.4]) {
    pole(group, [x, 0, 0], [x, 1.4, 0], 0.075, 0x715239);
    leaf(group, [x, 1.05, 0], [0.4, 0.65, 1], [0, 0, x < 0 ? -1 : 1], 0x4d693b);
  }
  pole(group, [-2.4, 1.05, 0], [2.4, 1.05, 0], 0.025, 0xb49a6a, 6);
  for (let index = 0; index < 5; index += 1) {
    box(group, [0.18, 0.38, 0.025], [-1.6 + index * 0.8, 0.84, 0], index % 2 ? 0xe8dfc8 : 0xa64133);
  }
  return group;
}

export function createRitualObject(id) {
  const group = new THREE.Group();
  group.name = id;
  group.userData.interactableId = id;

  if (id === "bawar") group.add(createBawar());
  else if (id === "sanggar") group.add(createSanggar());
  else if (id === "bori-oran") group.add(createBoriOran());
  else if (id === "depan-bori-oran") group.add(createDepan());
  else if (id === "tajur") group.add(createTajur());
  else if (["purut-station", "pogang-station", "sukoi-station", "skuud-station"].includes(id)) group.add(createFoodStation(id));
  else if (id === "cooked-rice") ricePack(group, [0, 0, 0], 1.15);
  else if (id === "purut") {
    for (let index = 0; index < 3; index += 1) bamboo(group, [-0.25 + index * 0.25, 0, 0], 0.78 + index * 0.08, 0.095);
  } else if (id === "pogang" || id === "sukoi") bamboo(group, [0, 0, 0], id === "pogang" ? 1 : 1.15, 0.14);
  else if (id === "live-chicken") group.add(createChicken());
  else if (id === "boar") group.add(createBoar());
  else if (id === "wood-fire") group.add(createWoodFire());
  else if (id === "juah") basket(group, [0, 0, 0], 1.25);
  else if (id === "boris-swing") group.add(createSwing());
  else if (id === "gondang-oguong") group.add(createGondang());
  else if (id === "pakuob") group.add(createPakuob());
  else if (id === "ajang") {
    box(group, [2.5, 0.13, 1.1], [0, 0.8, 0], 0x795b3c);
    for (const x of [-1, 1]) for (const z of [-0.38, 0.38]) box(group, [0.12, 0.8, 0.12], [x, 0.4, z], 0x59432e);
    for (let index = 0; index < 9; index += 1) {
      const gift = new THREE.Group();
      ricePack(gift, [0, 0, 0], 0.38);
      ring(gift, 0.14, 0.018, [0, 0.1, 0], 0xb64735);
      gift.position.set(-0.85 + (index % 3) * 0.85, 0.9 + Math.floor(index / 3) * 0.12, -0.3 + Math.floor(index / 3) * 0.27);
      group.add(gift);
    }
  } else if (id === "sina-atuk") {
    box(group, [0.09, 0.035, 1.35], [0, 0, 0.25], 0xb7b8ae);
    box(group, [0.14, 0.09, 0.45], [0, 0, -0.62], 0x4e3728);
  } else if (id === "dead-snake") {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, index) => new THREE.Vector3(
      -0.8 + index * 0.2,
      0.035,
      Math.sin(index * 1.3) * 0.18
    )));
    mesh(new THREE.TubeGeometry(curve, 28, 0.045, 7, false), ritualMaterial(0x66665a), group);
    const hitArea = box(group, [2, 0.35, 0.9], [0, 0.16, 0], 0x66665a);
    hitArea.material.transparent = true;
    hitArea.material.opacity = 0;
    hitArea.material.depthWrite = false;
    hitArea.userData.hitProxy = true;
  } else if (id === "griak-bird") {
    sphere(group, 0.19, [0, 0, 0], 0x394a43, [0.8, 0.85, 1.3], 9);
    sphere(group, 0.12, [0, 0.16, 0.14], 0x455b50, [0.85, 1, 0.85], 8);
    mesh(new THREE.ConeGeometry(0.045, 0.16, 5), ritualMaterial(0xb8984c), group, [0, 0.14, 0.31], [Math.PI / 2, 0, 0]);
    for (const side of [-1, 1]) leaf(group, [side * 0.13, 0.04, -0.05], [0.25, 0.42, 1], [0.4, 0, side * -1.2], 0x2f403a);
  } else if (id === "land-observation") {
    for (let row = 0; row < 5; row += 1) {
      for (let plant = 0; plant < 6; plant += 1) {
        const x = -1.6 + plant * 0.62;
        const z = -1.2 + row * 0.58;
        for (const side of [-1, 0, 1]) leaf(group, [x, 0.03, z], [0.18, 0.42, 1], [0.15, side * 0.7, side * 0.35], 0x6e843e);
      }
    }
  } else if (id === "taya" || id === "descent-vessel" || id === "bawar-sadis") {
    return createRitualObject("bawar");
  }

  group.traverse((part) => {
    if (part.isMesh) {
      part.castShadow = !part.userData.hitProxy;
      part.receiveShadow = !part.userData.hitProxy;
    }
  });
  return group;
}

function frontBeadStrand(parent, { y, drop, width, z, color, count = 13, radius = 0.025 }) {
  for (let index = 0; index < count; index += 1) {
    const angle = (index / (count - 1)) * Math.PI;
    sphere(
      parent,
      radius,
      [Math.cos(angle) * width, y - Math.sin(angle) * drop, z + Math.sin(angle) * 0.025],
      color,
      [1, 1, 0.78],
      7
    );
  }
}

function fabricDiamond(parent, x, y, z, size, color) {
  box(parent, [size, size, 0.035], [x, y, z], color, [0, 0, Math.PI / 4]);
}

export function createCharacter(role, variant = 0) {
  const group = new THREE.Group();
  const isDayung = role === "dayung-boris";
  const skin = 0x9a6d4f;
  const black = 0x171820;
  const red = 0xb9122b;
  const yellow = 0xf0c51e;
  const white = 0xf1eee3;
  const gold = 0xc69c4b;
  const blue = 0x194b9a;

  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  for (const [leg, side] of [[leftLeg, -1], [rightLeg, 1]]) {
    leg.position.set(side * 0.13, 0.78, 0);
    cylinder(leg, 0.075, 0.065, 0.72, [0, -0.36, 0], skin, 8);
    sphere(leg, 0.09, [0, -0.73, 0.08], 0x2c241e, [0.9, 0.5, 1.6], 8);
    group.add(leg);
  }

  if (isDayung) {
    // Black ankle-length skirt with the bright woven bands from the reference.
    cylinder(group, 0.31, 0.49, 0.98, [0, 0.58, 0], black, 20);
    for (const [y, radius, color, height] of [
      [0.16, 0.477, red, 0.09],
      [0.26, 0.466, yellow, 0.075],
      [0.36, 0.449, blue, 0.095],
      [0.46, 0.431, red, 0.075]
    ]) cylinder(group, radius, radius, height, [0, y, 0], color, 20);
    cylinder(group, 0.34, 0.35, 0.13, [0, 1.03, 0], yellow, 20);
    ring(group, 0.35, 0.018, [0, 0.95, 0], red);

    // Front apron, paired red over-panels, and diamond motifs.
    box(group, [0.42, 0.82, 0.045], [0, 0.55, 0.39], black);
    box(group, [0.13, 1.18, 0.06], [-0.27, 0.83, 0.31], red, [0, 0, -0.04]);
    box(group, [0.13, 1.18, 0.06], [0.27, 0.83, 0.31], red, [0, 0, 0.04]);
    for (const x of [-0.34, 0.34]) {
      box(group, [0.035, 1.16, 0.07], [x, 0.83, 0.315], yellow);
    }
    fabricDiamond(group, 0, 0.79, 0.425, 0.18, yellow);
    fabricDiamond(group, 0, 0.51, 0.44, 0.18, red);
    fabricDiamond(group, 0, 0.23, 0.46, 0.18, yellow);

    // White blouse under a red woven bodice and layered bead necklaces.
    cylinder(group, 0.28, 0.25, 0.7, [0, 1.28, 0], white, 14);
    box(group, [0.43, 0.61, 0.055], [0, 1.32, 0.245], red);
    box(group, [0.055, 0.62, 0.065], [-0.22, 1.32, 0.25], yellow);
    box(group, [0.055, 0.62, 0.065], [0.22, 1.32, 0.25], yellow);
    box(group, [0.13, 0.56, 0.06], [0, 1.32, 0.285], black);
    frontBeadStrand(group, { y: 1.66, drop: 0.18, width: 0.24, z: 0.22, color: red, count: 15, radius: 0.025 });
    frontBeadStrand(group, { y: 1.62, drop: 0.27, width: 0.21, z: 0.25, color: gold, count: 13, radius: 0.022 });
    frontBeadStrand(group, { y: 1.59, drop: 0.34, width: 0.18, z: 0.28, color: 0x2e6945, count: 11, radius: 0.02 });
  } else {
    // Men's dark shirt, golden vest, and red center panel.
    cylinder(group, 0.31, 0.48, 0.86, [0, 0.55, 0], black, 18);
    for (const [y, radius, color] of [
      [0.21, 0.466, blue],
      [0.38, 0.439, red],
      [0.56, 0.413, white],
      [0.73, 0.386, yellow],
      [0.88, 0.35, red]
    ]) cylinder(group, radius, radius, 0.075, [0, y, 0], color, 18);
    cylinder(group, 0.35, 0.36, 0.15, [0, 1.01, 0], yellow, 18);
    ring(group, 0.36, 0.018, [0, 0.92, 0], red);
    box(group, [0.2, 0.72, 0.045], [-0.43, 0.52, 0.12], blue, [0, 0, -0.05]);
    for (let stripe = 0; stripe < 5; stripe += 1) {
      box(group, [0.22, 0.025, 0.05], [-0.43, 0.25 + stripe * 0.13, 0.15], stripe % 2 ? yellow : red);
    }
  }

  if (!isDayung) {
    cylinder(group, 0.28, 0.25, 0.7, [0, 1.28, 0], black, 14);
    box(group, [0.43, 0.58, 0.055], [0, 1.34, 0.245], 0xa96b32);
    box(group, [0.15, 0.61, 0.06], [0, 1.34, 0.282], red);
    box(group, [0.045, 0.58, 0.065], [-0.205, 1.34, 0.25], white);
    box(group, [0.045, 0.58, 0.065], [0.205, 1.34, 0.25], white);
    frontBeadStrand(group, { y: 1.66, drop: 0.2, width: 0.27, z: 0.22, color: white, count: 15, radius: 0.028 });
    frontBeadStrand(group, { y: 1.63, drop: 0.26, width: 0.23, z: 0.25, color: gold, count: 13, radius: 0.022 });
  }

  cylinder(group, 0.08, 0.09, 0.17, [0, 1.7, 0], skin, 9);
  sphere(group, 0.23, [0, 1.93, 0], skin, [0.9, 1.08, 0.9], 14);
  sphere(group, 0.235, [0, 2.01, -0.025], 0x211d19, [0.92, 0.72, 0.88], 12);
  for (const side of [-1, 1]) {
    sphere(group, 0.024, [side * 0.075, 1.96, 0.2], 0x171512, [1, 0.65, 0.5], 7);
  }
  box(group, [0.09, 0.018, 0.02], [0, 1.85, 0.213], 0x63382e);

  if (isDayung) {
    // Broad woven hat with red and gold edging.
    cylinder(group, 0.2, 0.66, 0.07, [0, 2.15, 0], 0xd5b66a, 24);
    cylinder(group, 0.23, 0.2, 0.2, [0, 2.27, 0], 0xc8a453, 20);
    ring(group, 0.62, 0.026, [0, 2.15, 0], red);
    ring(group, 0.53, 0.012, [0, 2.19, 0], white);
    ring(group, 0.22, 0.024, [0, 2.2, 0], red);
    box(group, [0.11, 0.55, 0.045], [0.2, 1.83, -0.02], red, [0, 0, -0.08]);
  } else {
    // Red cap and yellow band, as in the men's reference costume.
    cylinder(group, 0.19, 0.24, 0.14, [0, 2.12, 0], red, 16);
    cylinder(group, 0.24, 0.245, 0.045, [0, 2.07, 0], yellow, 16);
    ring(group, 0.2, 0.018, [0, 2.18, 0], yellow);
  }

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  for (const [arm, side] of [[leftArm, -1], [rightArm, 1]]) {
    arm.position.set(side * 0.31, 1.56, 0);
    cylinder(arm, 0.065, 0.055, 0.66, [0, -0.31, 0], isDayung ? white : black, 8);
    sphere(arm, 0.075, [0, -0.66, 0], skin, [0.85, 1.15, 0.75], 8);
    ring(arm, 0.067, 0.015, [0, -0.48, 0], isDayung ? yellow : red);
    ring(arm, 0.067, 0.012, [0, -0.53, 0], isDayung ? red : gold);
    group.add(arm);
  }
  leftArm.rotation.z = -0.12;
  rightArm.rotation.z = 0.12;

  const headCloth = box(group, [0.49, 0.13, 0.43], [0, 2.14, 0], 0xf0ede2);
  headCloth.name = "white-headcloth";
  headCloth.visible = false;

  let juah = null;
  let bells = null;
  let gong = null;
  if (role === "pinyigar") {
    juah = basket(group, [-0.44, 0.79, 0], 0.72);
    juah.name = "carried-juah";
    bells = new THREE.Group();
    for (let index = 0; index < 4; index += 1) {
      sphere(bells, 0.045, [(index - 1.5) * 0.07, 0, 0], 0xc9a34e, [1, 1.15, 0.8], 8);
    }
    bells.position.set(0, -0.68, 0.03);
    rightArm.add(bells);
  }
  if (role === "pinyimong") {
    gong = new THREE.Group();
    cylinder(gong, 0.24, 0.24, 0.055, [0, 0, 0], 0xb58b42, 20, [Math.PI / 2, 0, 0]);
    sphere(gong, 0.065, [0, 0, 0.05], 0x6f522c, [1, 1, 0.4], 8);
    gong.position.set(0, -0.55, 0.12);
    leftArm.add(gong);
  }

  group.userData.interactableId = role;
  group.userData.parts = { leftArm, rightArm, leftLeg, rightLeg, headCloth, juah, bells, gong };
  group.userData.variant = variant;
  group.traverse((part) => {
    if (part.isMesh) part.castShadow = true;
  });
  return group;
}

export function createVillageHouse(width = 5, depth = 4) {
  const group = new THREE.Group();
  for (const [x, z] of [[-width * 0.4, -depth * 0.38], [width * 0.4, -depth * 0.38], [-width * 0.4, depth * 0.38], [width * 0.4, depth * 0.38]]) {
    pole(group, [x, 0, z], [x, 2, z], 0.12, 0x59422f);
  }
  box(group, [width, 0.18, depth], [0, 1.75, 0], 0x71553a);
  box(group, [width * 0.92, 1.65, 0.14], [0, 2.65, -depth * 0.44], 0x8c7652);
  for (const side of [-1, 1]) box(group, [0.14, 1.65, depth * 0.88], [side * width * 0.46, 2.65, 0], 0x806b4b);
  box(group, [width * 0.92, 1.65, 0.12], [0, 2.65, depth * 0.44], 0x8c7652);
  box(group, [0.85, 1.5, 0.16], [0, 2.48, depth * 0.46], 0x2f281f);
  const roof = mesh(new THREE.ConeGeometry(width * 0.72, 2.1, 4), ritualMaterial(0x6f5e3d), group, [0, 4.25, 0], [0, Math.PI / 4, 0]);
  roof.scale.z = depth / width;
  for (let slat = 0; slat < Math.round(width * 3); slat += 1) {
    box(group, [0.045, 1.65, 0.06], [-width * 0.43 + slat * 0.31, 2.65, depth * 0.47], 0x5e4b35);
  }
  for (let rung = 0; rung < 6; rung += 1) {
    box(group, [0.85, 0.09, 0.25], [0, 0.18 + rung * 0.28, depth * 0.7 - rung * 0.17], 0x6c5036);
  }
  return group;
}
