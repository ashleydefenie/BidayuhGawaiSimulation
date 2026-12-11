import * as THREE from "three";

function pole(start, end, radius, material, parent, radialSegments = 8) {
  const curve = new THREE.LineCurve3(new THREE.Vector3(...start), new THREE.Vector3(...end));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, radius, radialSegments, false), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addMesh(parent, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createBasket(materials, radius, height, name) {
  const basket = new THREE.Group();
  basket.name = name;
  const profile = [
    [0, 0], [radius * 0.62, 0.025], [radius * 0.84, height * 0.18],
    [radius, height * 0.82], [radius * 0.96, height],
    [radius * 0.82, height], [radius * 0.76, height * 0.78],
    [radius * 0.58, height * 0.18], [0, height * 0.16]
  ];
  addMesh(basket, new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 16), materials.bamboo);
  for (const fraction of [0.2, 0.48, 0.78, 0.98]) {
    addMesh(
      basket,
      new THREE.TorusGeometry(radius * (0.7 + fraction * 0.24), 0.018, 5, 32),
      materials.wood,
      [0, height * fraction, 0],
      [Math.PI / 2, 0, 0]
    );
  }
  for (let index = 0; index < 14; index += 1) {
    const angle = index / 14 * Math.PI * 2;
    pole(
      [Math.cos(angle) * radius * 0.7, height * 0.1, Math.sin(angle) * radius * 0.7],
      [Math.cos(angle) * radius * 0.95, height * 0.94, Math.sin(angle) * radius * 0.95],
      0.008,
      materials.wood,
      basket,
      5
    );
  }
  return basket;
}

function createLeafGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.11, 0.2, 0.075, 0.48);
  shape.quadraticCurveTo(0.04, 0.73, 0, 0.92);
  shape.quadraticCurveTo(-0.04, 0.73, -0.075, 0.48);
  shape.quadraticCurveTo(-0.11, 0.2, 0, 0);
  return new THREE.ShapeGeometry(shape, 5);
}

function createYellowCloth(parent, material, angle) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.27, 0.08);
  shape.quadraticCurveTo(-0.22, -0.32, -0.25, -0.76);
  shape.lineTo(-0.2, -1.64);
  shape.quadraticCurveTo(-0.1, -1.72, 0, -1.62);
  shape.quadraticCurveTo(0.12, -1.7, 0.23, -1.61);
  shape.lineTo(0.25, -0.78);
  shape.quadraticCurveTo(0.21, -0.34, 0.28, 0.08);
  shape.closePath();
  const cloth = addMesh(
    parent,
    new THREE.ShapeGeometry(shape, 8),
    material,
    [Math.sin(angle) * 0.22, 3.12, Math.cos(angle) * 0.22]
  );
  cloth.rotation.y = angle;
  cloth.name = "sanggar-yellow-cloth-panel";
  return cloth;
}

/** Builds the tall bamboo and foliage Sanggar shown in the Padawan and Serian rituals. */
export function createRitualSanggar(suppliedMaterials = {}) {
  const bamboo = suppliedMaterials.bamboo ?? new THREE.MeshStandardMaterial({ color: 0xb99b53, roughness: 0.84 });
  const wood = suppliedMaterials.wood ?? new THREE.MeshStandardMaterial({ color: 0x59462e, roughness: 0.9 });
  const leaf = suppliedMaterials.leaf ?? new THREE.MeshStandardMaterial({ color: 0x3f6937, roughness: 0.75, side: THREE.DoubleSide });
  const lightLeaf = suppliedMaterials.lightLeaf ?? new THREE.MeshStandardMaterial({ color: 0x799348, roughness: 0.78, side: THREE.DoubleSide });
  const padi = suppliedMaterials.padi ?? new THREE.MeshStandardMaterial({ color: 0xd0ad59, roughness: 0.84 });
  const cloth = suppliedMaterials.cloth ?? new THREE.MeshStandardMaterial({ color: 0xe6c400, roughness: 0.92, side: THREE.DoubleSide });

  const group = new THREE.Group();
  group.name = "sanggar-ritual-structure";
  group.userData.interactableId = "sanggar";

  const frame = new THREE.Group();
  frame.name = "sanggar-bamboo-frame";
  group.add(frame);
  for (let index = 0; index < 4; index += 1) {
    const angle = index * Math.PI / 2 + Math.PI / 4;
    const bottom = [Math.cos(angle) * 0.76, 0.06, Math.sin(angle) * 0.76];
    const top = [Math.cos(angle) * 0.17, 2.9, Math.sin(angle) * 0.17];
    pole(bottom, top, 0.052, bamboo, frame, 9);
    pole(
      [Math.cos(angle) * 0.53, 0.1, Math.sin(angle) * 0.53],
      [Math.cos(angle) * 0.2, 2.6, Math.sin(angle) * 0.2],
      0.025,
      bamboo,
      frame,
      7
    );
  }

  const central = addMesh(group, new THREE.CylinderGeometry(0.085, 0.12, 4.35, 12, 8), bamboo, [0, 2.18, 0]);
  central.name = "sanggar-central-bamboo";
  for (const [height, radius] of [[0.43, 0.13], [1.25, 0.12], [2.15, 0.105], [3.02, 0.095], [3.8, 0.09]]) {
    addMesh(group, new THREE.TorusGeometry(radius, 0.018, 7, 24), wood, [0, height, 0], [Math.PI / 2, 0, 0]);
  }

  for (const y of [1.55, 2.65, 3.12]) {
    pole([-0.6, y, 0], [0.6, y, 0], 0.033, bamboo, frame, 7);
    pole([0, y, -0.6], [0, y, 0.6], 0.033, bamboo, frame, 7);
  }
  for (const angle of [0, Math.PI / 2]) {
    const tie = addMesh(group, new THREE.TorusGeometry(0.3, 0.022, 6, 28), wood, [0, 2.72, 0], [Math.PI / 2, 0, angle]);
    tie.name = "sanggar-bamboo-lashing";
  }

  const canopy = new THREE.Group();
  canopy.name = "sanggar-hanging-greenery";
  const leafGeometry = createLeafGeometry();
  const branchCount = 16;
  const leavesPerBranch = 16;
  const darkLeaves = new THREE.InstancedMesh(leafGeometry, leaf, branchCount * leavesPerBranch / 2);
  const lightLeaves = new THREE.InstancedMesh(leafGeometry, lightLeaf, branchCount * leavesPerBranch / 2);
  const pose = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  let darkCount = 0;
  let lightCount = 0;
  for (let branchIndex = 0; branchIndex < branchCount; branchIndex += 1) {
    const angle = branchIndex / branchCount * Math.PI * 2;
    const direction = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const length = 1.25 + (branchIndex % 4) * 0.14;
    const points = [
      new THREE.Vector3(direction.x * 0.08, 3.68, direction.z * 0.08),
      new THREE.Vector3(direction.x * 0.4, 4.35, direction.z * 0.4),
      new THREE.Vector3(direction.x * length * 0.73, 4.02 + (branchIndex % 3) * 0.08, direction.z * length * 0.73),
      new THREE.Vector3(direction.x * length, 2.94 + (branchIndex % 3) * 0.08, direction.z * length)
    ];
    const branch = new THREE.CatmullRomCurve3(points);
    const branchMesh = addMesh(canopy, new THREE.TubeGeometry(branch, 18, 0.019, 6, false), bamboo);
    branchMesh.name = "sanggar-bamboo-frond-stem";

    for (let leaflet = 0; leaflet < 8; leaflet += 1) {
      const anchor = branch.getPoint(0.24 + leaflet * 0.085);
      for (const side of [-1, 1]) {
        const tangential = new THREE.Vector3(-direction.z, 0, direction.x).multiplyScalar(side * 0.2);
        const outward = direction.clone().multiplyScalar(0.28 + leaflet * 0.012);
        const leafDirection = outward.add(tangential).add(new THREE.Vector3(0, -0.68, 0)).normalize();
        pose.position.copy(anchor);
        pose.quaternion.setFromUnitVectors(up, leafDirection);
        pose.rotateY(side * 0.25);
        const scale = 0.64 + (leaflet % 3) * 0.1;
        pose.scale.set(0.78 + (leaflet % 2) * 0.12, scale, 1);
        pose.updateMatrix();
        if ((branchIndex + leaflet + (side > 0 ? 1 : 0)) % 2) darkLeaves.setMatrixAt(darkCount++, pose.matrix);
        else lightLeaves.setMatrixAt(lightCount++, pose.matrix);
      }
    }
  }
  darkLeaves.count = darkCount;
  darkLeaves.name = "sanggar-dark-canopy-leaves";
  darkLeaves.castShadow = true;
  darkLeaves.instanceMatrix.needsUpdate = true;
  darkLeaves.computeBoundingSphere();
  lightLeaves.count = lightCount;
  lightLeaves.name = "sanggar-light-canopy-leaves";
  lightLeaves.castShadow = true;
  lightLeaves.instanceMatrix.needsUpdate = true;
  lightLeaves.computeBoundingSphere();
  canopy.add(darkLeaves, lightLeaves);
  group.add(canopy);

  const clothPanels = new THREE.Group();
  clothPanels.name = "sanggar-yellow-cloth";
  for (let index = 0; index < 4; index += 1) {
    createYellowCloth(clothPanels, cloth, index * Math.PI / 2);
  }
  group.add(clothPanels);

  pole([0, 3.05, 0], [0, 2.28, 0.03], 0.012, wood, group, 5);
  const hanging = new THREE.Group();
  hanging.name = "sanggar-hanging-offering";
  hanging.position.set(0, 2.17, 0.03);
  const hangingBasket = createBasket({ bamboo, wood }, 0.17, 0.48, "sanggar-hanging-woven-basket");
  hangingBasket.rotation.z = 0.18;
  hanging.add(hangingBasket);
  const padiSheaf = addMesh(
    hanging,
    new THREE.LatheGeometry([[0, 0], [0.09, 0.04], [0.15, 0.28], [0.1, 0.42], [0, 0.47]].map(([r, y]) => new THREE.Vector2(r, y)), 12),
    padi,
    [0, 0.08, 0]
  );
  padiSheaf.rotation.z = -0.12;
  group.add(hanging);

  const mainBasket = createBasket({ bamboo, wood }, 0.34, 0.72, "sanggar-woven-offering-basket");
  mainBasket.position.set(0.22, 0, 0.28);
  group.add(mainBasket);
  for (let index = 0; index < 18; index += 1) {
    const angle = index / 18 * Math.PI * 2;
    const stalkLength = 0.45 + (index % 4) * 0.055;
    pole(
      [0.22 + Math.cos(angle) * 0.04, 0.61, 0.28 + Math.sin(angle) * 0.04],
      [0.22 + Math.cos(angle) * 0.21, 0.61 + stalkLength, 0.28 + Math.sin(angle) * 0.21],
      0.008,
      padi,
      group,
      4
    );
  }
  const smallBasket = createBasket({ bamboo, wood }, 0.22, 0.5, "sanggar-small-woven-basket");
  smallBasket.position.set(-0.45, 0, -0.16);
  group.add(smallBasket);

  return group;
}
