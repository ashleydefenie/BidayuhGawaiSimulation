const RITUAL_MODEL_IDS = [
  "bawar", "sanggar", "bori-oran", "depan-bori-oran", "tajur", "purut-station",
  "pogang-station", "sukoi-station", "skuud-station", "cooked-rice", "purut", "sukoi",
  "live-chicken", "boar", "sina-atuk", "wood-fire", "sadis", "juah", "jumuo-simongi", "biraranh", "boris-swing",
  "gondang-oguong", "pakuob", "ajang", "dead-snake", "griak-bird", "land-observation"
];

export const ASSET_MANIFEST = Object.freeze({
  ...Object.fromEntries(RITUAL_MODEL_IDS.map((id) => [`ritual/${id}`, {
    type: "model",
    source: "Local production model based on the supplied Bidayuh storyboard and cultural references",
    license: "Project asset · Poly Haven textures CC0",
    sourceUrl: "/game-assets/references/pogang.png",
    levels: [{ url: `/game-assets/models/ritual/${id}.glb`, distance: 0 }],
    cullDistance: 70,
    status: "reference-based-production-asset"
  }])),
  "environment/island-tree": {
    type: "model",
    source: "Poly Haven",
    license: "CC0",
    sourceUrl: "https://polyhaven.com/a/island_tree_02",
    levels: [
      { url: "/game-assets/models/island_tree_02/island_tree_02_lod0.glb", distance: 0 },
      { url: "/game-assets/models/island_tree_02/island_tree_02_lod1.glb", distance: 24 }
    ],
    cullDistance: 48,
    status: "verified-environment-asset"
  },
  "environment/fern": {
    type: "model",
    source: "Poly Haven",
    license: "CC0",
    sourceUrl: "https://polyhaven.com/a/fern_02",
    levels: [{ url: "/game-assets/models/fern_02/fern_02.gltf", distance: 0 }],
    cullDistance: 42,
    status: "verified-environment-asset"
  },
  "environment/island-tree-secondary": {
    type: "model",
    source: "Poly Haven",
    license: "CC0",
    sourceUrl: "https://polyhaven.com/a/island_tree_03",
    levels: [{ url: "/game-assets/models/island_tree_03/island_tree_03.glb", distance: 0 }],
    cullDistance: 62,
    status: "verified-environment-asset"
  },
  "environment/grass": {
    type: "model",
    source: "Poly Haven",
    license: "CC0",
    sourceUrl: "https://polyhaven.com/a/grass_medium_01",
    levels: [{ url: "/game-assets/models/grass_medium_01/grass_medium_01.glb", distance: 0 }],
    cullDistance: 34,
    status: "verified-environment-asset"
  },
  "environment/rocks": {
    type: "model",
    source: "Poly Haven",
    license: "CC0",
    sourceUrl: "https://polyhaven.com/a/rock_moss_set_01",
    levels: [{ url: "/game-assets/models/rock_moss_set_01/rock_moss_set_01.glb", distance: 0 }],
    cullDistance: 42,
    status: "verified-environment-asset"
  },
  "environment/dead-trunk": {
    type: "model",
    source: "Poly Haven",
    license: "CC0",
    sourceUrl: "https://polyhaven.com/a/dead_tree_trunk",
    levels: [{ url: "/game-assets/models/dead_tree_trunk/dead_tree_trunk.glb", distance: 0 }],
    cullDistance: 45,
    status: "verified-environment-asset"
  },
  "architecture/baruk": {
    type: "model",
    source: "Local production model based on the supplied baruk reference",
    license: "Project asset · Poly Haven textures CC0",
    sourceUrl: "/game-assets/references/baruk.png",
    levels: [{ url: "/game-assets/models/baruk/baruk.glb", distance: 0 }],
    cullDistance: 68,
    status: "reference-based-production-asset"
  },
  "ritual/pogang": {
    type: "model",
    source: "Local production model based on the supplied pogang reference",
    license: "Project asset · Poly Haven textures CC0",
    sourceUrl: "/game-assets/references/pogang.png",
    levels: [{ url: "/game-assets/models/pogang/pogang.glb", distance: 0 }],
    cullDistance: 38,
    status: "reference-based-production-asset"
  },
  "characters/male": {
    type: "model",
    source: "MakeHuman CC0 anatomy, rig and skin; the Padawan costume reference is applied by the Padawan character style",
    license: "CC0 and project asset",
    sourceUrl: "/game-assets/references/bidayuh-costumes.png",
    levels: [{ url: "/game-assets/models/characters/bidayuh-male.glb", distance: 0 }],
    cullDistance: 1000,
    status: "rigged-production-asset"
  },
  "characters/female": {
    type: "model",
    source: "MakeHuman CC0 anatomy, rig and skin; the Padawan costume reference is applied by the Padawan character style",
    license: "CC0 and project asset",
    sourceUrl: "/game-assets/references/bidayuh-costumes.png",
    levels: [{ url: "/game-assets/models/characters/bidayuh-female.glb", distance: 0 }],
    cullDistance: 1000,
    status: "rigged-production-asset"
  }
});

// These GLBs have a separate, losslessly compressed copy on static hosts.
export function hasCompressedModel(id) {
  return id.startsWith("ritual/") || id.startsWith("environment/island-tree");
}

// These sets ship with a separate roughness map. Wood uses a packed ARM map.
function surfaceMaps(folder) {
  const base = `/game-assets/textures/${folder}/${folder}`;
  return {
    diffuse: `${base}_diff_1k.jpg`,
    normal: `${base}_nor_gl_1k.jpg`,
    roughness: `${base}_rough_1k.jpg`
  };
}

export const PBR_TEXTURES = Object.freeze({
  bamboo: surfaceMaps("bamboo_veneer"),
  wall: surfaceMaps("bamboo_wall_02"),
  thatch: surfaceMaps("thatch_roof_angled"),
  ground: {
    source: "Poly Haven",
    license: "CC0",
    sourceUrl: "https://polyhaven.com/a/forest_ground_04",
    diffuse: "/game-assets/textures/forest_ground_04/forest_ground_04_diff_1k.jpg",
    normal: "/game-assets/textures/forest_ground_04/forest_ground_04_nor_gl_1k.jpg",
    roughness: "/game-assets/textures/forest_ground_04/forest_ground_04_rough_1k.jpg",
    displacement: "/game-assets/textures/forest_ground_04/forest_ground_04_disp_1k.jpg"
  },
  bark: {
    source: "Poly Haven",
    license: "CC0",
    sourceUrl: "https://polyhaven.com/a/bark_brown_02",
    diffuse: "/game-assets/textures/bark_brown_02/bark_brown_02_diff_1k.jpg",
    normal: "/game-assets/textures/bark_brown_02/bark_brown_02_nor_gl_1k.jpg",
    roughness: "/game-assets/textures/bark_brown_02/bark_brown_02_rough_1k.jpg",
    displacement: "/game-assets/textures/bark_brown_02/bark_brown_02_disp_1k.jpg"
  },
  wood: {
    source: "Poly Haven",
    license: "CC0",
    sourceUrl: "https://polyhaven.com/a/wood_planks_dirt",
    diffuse: "/game-assets/textures/wood_planks_dirt/wood_planks_dirt_diff_1k.jpg",
    normal: "/game-assets/textures/wood_planks_dirt/wood_planks_dirt_nor_gl_1k.jpg",
    arm: "/game-assets/textures/wood_planks_dirt/wood_planks_dirt_arm_1k.jpg"
  }
});

export const ENVIRONMENT_HDRI = Object.freeze({
  url: "/game-assets/hdri/spruit_sunrise_1k.hdr",
  source: "Poly Haven",
  license: "CC0",
  sourceUrl: "https://polyhaven.com/a/spruit_sunrise"
});

export const CULTURAL_ASSET_REQUIREMENTS = Object.freeze([
  "bori-oran", "sanggar", "bawar", "depan-bori-oran", "tajur", "purut-station",
  "pogang-station", "sukoi-station", "skuud-station", "cooked-rice", "purut",
  "sukoi", "live-chicken", "boar", "sina-atuk", "wood-fire", "juah",
  "boris-swing", "taya", "descent-vessel", "bawar-sadis", "gondang-oguong",
  "sanang-gong", "biraranh", "ajang", "pakuob", "pinyigar", "pinotog", "nyoma",
  "pinyimong", "dayung-boris"
]);

export const REFERENCE_IMAGES = Object.freeze({
  baruk: "/game-assets/references/baruk.png",
  pogang: "/game-assets/references/pogang.png",
  costumes: "/game-assets/references/bidayuh-costumes.png"
});
