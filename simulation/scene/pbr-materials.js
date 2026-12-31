import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { PBR_TEXTURES, ENVIRONMENT_HDRI } from "../assets/asset-manifest.js";

function loadTexture(loader, url, { color = false, repeat = 1, anisotropy = 8 } = {}) {
  return loader.loadAsync(url).then(texture => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat, repeat);
    texture.anisotropy = anisotropy;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });
}

function mapsFor(loader, definition, repeat, anisotropy) {
  return Promise.all([
    loadTexture(loader, definition.diffuse, { color: true, repeat, anisotropy }),
    loadTexture(loader, definition.normal, { repeat, anisotropy }),
    definition.arm
      ? loadTexture(loader, definition.arm, { repeat, anisotropy })
      : loadTexture(loader, definition.roughness, { repeat, anisotropy }),
    definition.displacement && loadTexture(loader, definition.displacement, { repeat, anisotropy })
  ]);
}

export function createPBRMaterialLibrary(renderer, scene, textureLoader = new THREE.TextureLoader()) {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const groundMaps = mapsFor(textureLoader, PBR_TEXTURES.ground, 15, anisotropy);
  const groundPromise = groundMaps.then(([map, normalMap, roughnessMap, displacementMap]) => (
    new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap,
      roughness: 0.96,
      metalness: 0,
      displacementMap,
      displacementScale: 0.38,
      displacementBias: -0.08
    })
  ));
  // Texture clones keep independent UV repeats while sharing the decoded images.
  const clearingPromise = groundMaps.then((maps) => {
    const [map, normalMap, roughnessMap] = maps.slice(0, 3).map((source) => {
      const texture = source.clone();
      texture.repeat.set(5, 5);
      return texture;
    });
    return new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap,
      roughness: 0.98,
      metalness: 0,
      color: 0xd4c4a3
    });
  });
  const woodPromise = mapsFor(textureLoader, PBR_TEXTURES.wood, 2, anisotropy).then(([map, normalMap, armMap]) => (
    new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: armMap,
      metalnessMap: armMap,
      aoMap: armMap,
      roughness: 1,
      metalness: 0.04,
      aoMapIntensity: 0.65
    })
  ));

  const environmentPromise = new HDRLoader().loadAsync(ENVIRONMENT_HDRI.url).then((hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = hdr;
    scene.backgroundBlurriness = 0.16;
    scene.backgroundIntensity = 0.62;
    const generator = new THREE.PMREMGenerator(renderer);
    generator.compileEquirectangularShader();
    const environment = generator.fromEquirectangular(hdr);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.85;
    generator.dispose();
    return { environment, background: hdr };
  });

  return {
    ready: Promise.all([groundPromise, clearingPromise, woodPromise, environmentPromise]).then(
      ([ground, clearing, wood, environment]) => ({ ground, clearing, wood, environment })
    )
  };
}

export function applyWoodMaterials(root, materials) {
  root.traverse((object) => {
    if (!object.isMesh) return;
    const source = Array.isArray(object.material) ? object.material[0] : object.material;
    if (!source?.color) return;
    const color = source.color;
    const brown = color.r > color.g * 1.04 && color.g > color.b * 1.08 && color.r > 0.18;
    if (!brown) return;
    object.material = materials.wood;
    if (object.geometry.attributes.uv && !object.geometry.attributes.uv1) {
      object.geometry.setAttribute("uv1", object.geometry.attributes.uv);
    }
  });
}
