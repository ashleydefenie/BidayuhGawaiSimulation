import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const TEXTURE_ROOT = "/game-assets/textures";

function texture(loader, url, renderer, color = false) {
  return loader.loadAsync(url).then((map) => {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 2);
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (color) map.colorSpace = THREE.SRGBColorSpace;
    return map;
  });
}

async function materialSet(loader, renderer, folder, options = {}) {
  const base = `${TEXTURE_ROOT}/${folder}/${folder}`;
  const [map, normalMap, roughnessMap] = await Promise.all([
    texture(loader, `${base}_diff_1k.jpg`, renderer, true),
    texture(loader, `${base}_nor_gl_1k.jpg`, renderer),
    texture(loader, `${base}_rough_1k.jpg`, renderer).catch(() => texture(loader, `${base}_arm_1k.jpg`, renderer))
  ]);
  return new THREE.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap,
    roughness: options.roughness ?? 0.9,
    metalness: 0,
    color: options.color ?? 0xffffff,
    side: options.doubleSide ? THREE.DoubleSide : THREE.FrontSide
  });
}

export function createPapauModelLibrary(renderer) {
  const loader = new THREE.TextureLoader();
  const ready = Promise.all([
    materialSet(loader, renderer, "wood_planks_dirt"),
    materialSet(loader, renderer, "bark_brown_02"),
    materialSet(loader, renderer, "thatch_roof_angled", { doubleSide: true }),
    materialSet(loader, renderer, "bamboo_wall_02"),
    materialSet(loader, renderer, "bamboo_veneer")
  ]).then(([ironwood, bark, sago, toring, rattan]) => ({
    ironwood,
    bark,
    sago,
    toring,
    rattan,
    dark: new THREE.MeshStandardMaterial({ color: 0x17110c, roughness: 1 }),
    rice: new THREE.MeshPhysicalMaterial({ color: 0xeee4c9, roughness: 0.56, clearcoat: 0.08, clearcoatRoughness: 0.5 }),
    cloth: new THREE.MeshPhysicalMaterial({
      color: 0xf2efe6,
      roughness: 0.94,
      metalness: 0,
      sheen: 0.32,
      sheenRoughness: 0.88,
      side: THREE.DoubleSide
    }),
    leaf: new THREE.MeshPhysicalMaterial({ color: 0x315e25, roughness: 0.68, side: THREE.DoubleSide })
  }));

  return { ready, materials: null };
}

function transformGeometry(geometry, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(...position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
    new THREE.Vector3(...scale)
  );
  geometry.applyMatrix4(matrix);
  return geometry;
}

function naturalPole(start, end, radius, sides = 20, rings = 10) {
  const from = new THREE.Vector3(...start);
  const to = new THREE.Vector3(...end);
  const direction = to.clone().sub(from).normalize();
  const tangent = direction.clone().cross(new THREE.Vector3(0, 0, 1));
  if (tangent.length() < 0.01) tangent.set(1, 0, 0);
  tangent.normalize();
  const bitangent = direction.clone().cross(tangent).normalize();
  const positions = [];
  const uv = [];
  const indices = [];
  for (let ring = 0; ring < rings; ring += 1) {
    const t = ring / (rings - 1);
    const center = from.clone().lerp(to, t).addScaledVector(tangent, Math.sin(t * Math.PI) * radius * 0.08);
    for (let side = 0; side < sides; side += 1) {
      const angle = side / sides * Math.PI * 2;
      const r = radius * (1 - t * 0.1) * (1 + Math.sin(angle * 5 + t * 8) * 0.025);
      const point = center.clone().addScaledVector(tangent, Math.cos(angle) * r).addScaledVector(bitangent, Math.sin(angle) * r);
      positions.push(point.x, point.y, point.z);
      uv.push(side / sides, t * 2);
    }
  }
  for (let ring = 0; ring < rings - 1; ring += 1) {
    for (let side = 0; side < sides; side += 1) {
      const next = (side + 1) % sides;
      const a = ring * sides + side;
      const b = ring * sides + next;
      indices.push(a, b, b + sides, a, b + sides, a + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function batchBuilder() {
  const batches = new Map();
  return {
    add(geometry, material, position, rotation, scale) {
      if (geometry.index) {
        const indexed = geometry;
        geometry = indexed.toNonIndexed();
        indexed.dispose();
      }
      if (position) transformGeometry(geometry, position, rotation, scale);
      if (!geometry.attributes.uv) {
        const count = geometry.attributes.position.count;
        geometry.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
      }
      if (!batches.has(material)) batches.set(material, []);
      batches.get(material).push(geometry);
    },
    finish(name) {
      const group = new THREE.Group();
      group.name = name;
      for (const [material, geometries] of batches) {
        const merged = mergeGeometries(geometries, false);
        if (!merged) continue;
        if (merged.attributes.uv && !merged.attributes.uv1) merged.setAttribute("uv1", merged.attributes.uv);
        const object = new THREE.Mesh(merged, material);
        object.castShadow = true;
        object.receiveShadow = true;
        group.add(object);
        geometries.forEach((geometry) => geometry.dispose());
      }
      return group;
    }
  };
}

function plank(batch, material, size, position, radius = 0.015) {
  batch.add(new RoundedBoxGeometry(...size, 3, radius), material, position);
}

export function createBotangRomin(materials) {
  const batch = batchBuilder();
  const length = 18;
  const floor = 1.65;
  for (let index = 0; index < 7; index += 1) {
    const x = -length / 2 + index * length / 6;
    for (const z of [-2.35, -1.05, 2.35]) {
      batch.add(naturalPole([x, 0, z], [x + Math.sin(index + z) * 0.04, floor + 0.1, z], 0.11), materials.bark);
      if (index < 6) batch.add(naturalPole([x, 0.35, z], [x + 2.1, 1.52, z], 0.055), materials.bark);
    }
  }
  for (let index = 0; index < 144; index += 1) {
    const x = -9 + (index + 0.5) * 18 / 144;
    plank(batch, materials.toring, [0.11, 0.065, 6.2], [x, floor, 0.45], 0.006);
  }
  for (let unit = 0; unit < 6; unit += 1) {
    const center = -7.5 + unit * 3;
    for (const z of [1.15, -1.3, -2.55]) {
      batch.add(naturalPole([center - 1.48, floor + 0.12, z], [center + 1.48, floor + 0.12, z], 0.055), materials.ironwood);
    }
    for (const x of [center - 1.48, center + 1.48]) {
      batch.add(naturalPole([x, floor, -1.1], [x, 3.85, -2.55], 0.075), materials.ironwood);
      for (const z of [-1.2, -1.55, -1.9, -2.25, -2.5]) {
        batch.add(naturalPole([x, floor + 0.05, z], [x, 3.7, z], 0.045, 14), materials.toring);
      }
    }
    for (let slat = 0; slat < 28; slat += 1) {
      const x = center - 1.45 + slat * 0.105;
      for (const z of [1.15, -2.55]) {
        if (z > 0 && Math.abs(x - center) < 0.43) continue;
        plank(batch, materials.toring, [0.088, 1.95, 0.065], [x, 2.67, z], 0.006);
      }
    }
    plank(batch, materials.dark, [0.82, 1.68, 0.04], [center, 2.5, 1.1], 0.01);
    for (const x of [center - 0.46, center + 0.46]) {
      batch.add(naturalPole([x, floor, 1.18], [x, 3.42, 1.18], 0.055), materials.ironwood);
    }
    for (let step = 0; step < 9; step += 1) {
      plank(batch, materials.ironwood, [1.15, 0.075, 0.28], [center, 0.12 + step * 0.18, 4.75 - step * 0.19], 0.015);
    }
    for (const x of [center - 0.57, center + 0.57]) {
      batch.add(naturalPole([x, 0.02, 4.9], [x, 1.62, 3.1], 0.055), materials.bark);
      batch.add(naturalPole([x, 0.7, 4.7], [x, 2.25, 3.15], 0.035), materials.ironwood);
    }
  }
  for (let index = 0; index < 42; index += 1) {
    const x = -9 + index * 18 / 41;
    if (Array.from({ length: 6 }, (_, unit) => -7.5 + unit * 3).some((door) => Math.abs(x - door) < 0.7)) continue;
    batch.add(naturalPole([x, floor, 3.42], [x, floor + 0.78, 3.42], 0.027, 12), materials.toring);
  }
  batch.add(naturalPole([-9, floor + 0.78, 3.42], [9, floor + 0.78, 3.42], 0.045), materials.ironwood);

  for (const side of [-1, 1]) {
    for (let course = 0; course < 5; course += 1) {
      const inner = course * 0.78;
      const outer = inner + 1.12;
      const yInner = 5.45 - inner * 0.63;
      const yOuter = 5.45 - outer * 0.63;
      for (let panel = 0; panel < 36; panel += 1) {
        const x0 = -9.65 + panel * 19.3 / 36;
        const x1 = x0 + 19.3 / 36 + 0.045;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.Float32BufferAttribute([
          x0, yInner, side * inner,
          x1, yInner, side * inner,
          x1, yOuter - 0.03, side * outer,
          x0, yOuter + 0.01, side * outer
        ], 3));
        geometry.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
        geometry.setIndex(side > 0 ? [0, 1, 2, 0, 2, 3] : [2, 1, 0, 3, 2, 0]);
        geometry.computeVertexNormals();
        batch.add(geometry, materials.sago);
        for (let fibre = 0; fibre < 4; fibre += 1) {
          const x = x0 + (fibre + 0.5) / 4 * (x1 - x0);
          batch.add(naturalPole([x, yInner + 0.02, side * inner], [x, yOuter + 0.02, side * outer], 0.006, 6, 4), materials.sago);
        }
      }
    }
  }
  return batch.finish("Botang romin · Three.js production model");
}

function basketGeometry(height = 0.44, bottom = 0.16, top = 0.29) {
  const pieces = [];
  for (let row = 0; row < 30; row += 1) {
    const t = row / 29;
    const points = [];
    for (let side = 0; side <= 96; side += 1) {
      const angle = side / 96 * Math.PI * 2;
      const radius = bottom + (top - bottom) * t + Math.sin(angle * 40) * 0.003;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, 0.02 + t * height, Math.sin(angle) * radius));
    }
    pieces.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 144, 0.0045, 6, false));
  }
  for (let strand = 0; strand < 48; strand += 1) {
    const angle = strand / 48 * Math.PI * 2;
    const points = [];
    for (let index = 0; index < 32; index += 1) {
      const t = index / 31;
      const radius = bottom + (top - bottom) * t + Math.sin(t * Math.PI * 29) * 0.004;
      points.push(new THREE.Vector3(Math.cos(angle) * radius, 0.02 + t * height, Math.sin(angle) * radius));
    }
    pieces.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 48, 0.004, 6, false));
  }
  for (let ring = 0; ring < 15; ring += 1) {
    const radius = 0.01 + ring / 14 * bottom;
    const points = Array.from({ length: 65 }, (_, index) => {
      const angle = index / 64 * Math.PI * 2;
      return new THREE.Vector3(Math.cos(angle) * radius, 0.018, Math.sin(angle) * radius);
    });
    pieces.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 96, 0.004, 6, false));
  }
  const merged = mergeGeometries(pieces, false);
  pieces.forEach((piece) => piece.dispose());
  return merged;
}

function riceOffering(materials) {
  const group = new THREE.Group();
  const grains = [];
  let seed = 817;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < 100; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 0.105;
    const grain = new THREE.SphereGeometry(0.006, 10, 8);
    transformGeometry(grain, [Math.cos(angle) * radius, random() * 0.035, Math.sin(angle) * radius], [random(), random(), random()], [1.9, 0.75, 0.8]);
    grains.push(grain);
  }
  const merged = mergeGeometries(grains, false);
  grains.forEach((grain) => grain.dispose());
  group.add(new THREE.Mesh(merged, materials.rice));
  return group;
}

export function createPapauCloth(material, width, depth, edgeDrop) {
  const geometry = new THREE.PlaneGeometry(width, depth, 48, 40);
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const z = positions.getY(index);
    const edge = Math.max(Math.abs(x / (width / 2)), Math.abs(z / (depth / 2)));
    const fold = Math.sin((x + z) * 23) * 0.004 + Math.cos((x - z) * 19) * 0.003;
    positions.setXYZ(index, x, -Math.pow(edge, 1.7) * edgeDrop + fold * edge, z);
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "Jumuo Simongi white cloth";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createPapauArtifacts(materials) {
  const group = new THREE.Group();
  const jumuo = new THREE.Group();
  jumuo.name = "jumuo-simongi";
  const jumuoWeave = new THREE.Mesh(basketGeometry(), materials.rattan);
  jumuoWeave.scale.set(1.35, 0.34, 1.35);
  jumuoWeave.castShadow = jumuoWeave.receiveShadow = true;
  jumuo.add(jumuoWeave);
  const jumuoCloth = createPapauCloth(materials.cloth, 0.84, 0.76, 0.17);
  jumuoCloth.position.y = 0.16;
  jumuo.add(jumuoCloth);
  jumuo.position.set(4, 1.72, -3.95);
  group.add(jumuo);
  const sadis = new THREE.Group();
  const sadisWeave = new THREE.Mesh(basketGeometry(), materials.rattan);
  sadisWeave.castShadow = sadisWeave.receiveShadow = true;
  sadis.add(sadisWeave);
  const rice = riceOffering(materials);
  rice.position.y = 0.39;
  sadis.add(rice);
  sadis.position.set(5.1, 1.72, -3.95);
  sadis.scale.setScalar(0.85);
  group.add(sadis);
  return group;
}
