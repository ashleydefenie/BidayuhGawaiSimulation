import { SceneTextures } from "./scene-textures.js";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import { ASSET_MANIFEST, hasCompressedModel } from "./asset-manifest.js";

export function getAssetDefinition(id) {
  return ASSET_MANIFEST[id] ?? null;
}

// Separate GLTF parsers normally decode each texture again. Share the image
// source across models but leave sampler and UV settings local to each use.
function createModelLoader(textures) {
  const manager = new THREE.LoadingManager();
  manager.addHandler(/\/shared\/[a-f0-9]+\.(?:jpg|png)$/, {
    load(url, onLoad, _onProgress, onError) {
      const key = new URL(url, document.baseURI).href;
      textures.loadAsync(key).then(onLoad, onError);
    }
  });
  return new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
}

// Static hosts don't always compress GLBs. Keep the normal URL available
// for older browsers and for deployments missing a compressed copy.
async function loadModel(loader, id, url) {
  if (id.startsWith("characters/")) return loader.loadAsync(url.replace(/\.glb$/, ".rig.glb"));
  if (hasCompressedModel(id) && typeof DecompressionStream === "function") {
    try {
      const response = await fetch(url + ".gz");
      if (!response.ok) throw new Error(response.statusText);
      const stream = response.headers.get("Content-Encoding") === "gzip"
        ? response.body
        : response.body.pipeThrough(new DecompressionStream("gzip"));
      const bytes = await new Response(stream).arrayBuffer();
      return loader.parseAsync(bytes, THREE.LoaderUtils.extractUrlBase(url));
    } catch {
      return loader.loadAsync(url);
    }
  }
  return loader.loadAsync(url);
}

export class GameAssetManager {
  constructor(renderer, { onStatus = () => {} } = {}) {
    this.renderer = renderer;
    this.onStatus = onStatus;
    this.textures = new SceneTextures();
    this.loader = createModelLoader(this.textures);
    this.cache = new Map();
    this.instances = new Set();
    this.maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }

  async load(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    const definition = getAssetDefinition(id);
    if (!definition || definition.type !== "model") throw new Error(`No GLB/GLTF asset is registered for ${id}.`);
    this.onStatus({ id, status: "loading" });
    const promise = Promise.all(definition.levels.map(async (level) => {
      const gltf = await loadModel(this.loader, id, level.url);
      this.prepareModel(gltf.scene);
      return { ...level, scene: gltf.scene, animations: gltf.animations };
    })).then((levels) => {
      const asset = { id, definition, levels };
      this.onStatus({ id, status: "ready", levels: levels.length });
      return asset;
    }).catch((error) => {
      this.cache.delete(id);
      this.onStatus({ id, status: "error", message: error.message });
      throw error;
    });
    this.cache.set(id, promise);
    return promise;
  }

  async loadAll(ids, concurrency = 5) {
    const queue = [...new Set(ids)];
    const loaded = [];
    async function worker() {
      while (queue.length) {
        const id = queue.shift();
        loaded.push(await this.load(id));
      }
    }
    const workers = Array.from({ length: Math.min(concurrency, queue.length) }, () => worker.call(this));
    await Promise.all(workers);
    return loaded;
  }

  // Only cosmetic models belong here. Gameplay objects and colliders are
  // already in place when the menu opens. Each group can finish independently.
  async loadScenery({ buildTrees, buildGroundCover, isDisposed }) {
    // Give the first playable frame priority over optional transfers.
    if (typeof requestAnimationFrame === "function") {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
    const build = async (ids, place) => {
      if (isDisposed()) return;
      try {
        await this.loadAll(ids, 2);
        if (!isDisposed()) await place();
      } catch (error) {
        if (!isDisposed()) console.warn("Some scenery could not be loaded.", error);
      }
    };
    await Promise.all([
      this.textures.refine(isDisposed),
      build(["environment/island-tree", "environment/island-tree-secondary"], buildTrees),
      build(["environment/fern", "environment/grass", "environment/rocks", "environment/dead-trunk"], buildGroundCover)
    ]);
  }

  prepareModel(root) {
    root.traverse((object) => {
      if (!object.isMesh) return;
      object.castShadow = true;
      object.receiveShadow = true;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      const needsUV = materials.some((material) => ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap"].some((key) => material[key]));
      if (needsUV && !object.geometry.attributes.uv) {
        const positions = object.geometry.attributes.position;
        const uv = new Float32Array(positions.count * 2);
        for (let index = 0; index < positions.count; index += 1) {
          uv[index * 2] = positions.getX(index) * 4;
          uv[index * 2 + 1] = (positions.getY(index) + positions.getZ(index)) * 4;
        }
        object.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      }
      for (const material of materials) {
        for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "alphaMap"]) {
          const texture = material[key];
          if (!texture) continue;
          if (!Number.isInteger(texture.channel) || texture.channel < 0 || texture.channel > 3) texture.channel = 0;
          if (texture.repeat.x === 0 || texture.repeat.y === 0) texture.repeat.set(1, 1);
          texture.anisotropy = this.maxAnisotropy;
          if (key === "map" || key === "emissiveMap") texture.colorSpace = THREE.SRGBColorSpace;
        }
        if (material.transparent || material.alphaTest > 0) {
          material.alphaTest = Math.max(0.24, material.alphaTest);
          material.transparent = material.opacity < 0.95;
          material.depthWrite = !material.transparent;
          material.side = THREE.DoubleSide;
          material.shadowSide = THREE.DoubleSide;
        }
        material.envMapIntensity = 0.85;
        material.needsUpdate = true;
      }
    });
  }

  instantiate(id, { useLOD = true, nodeName = "" } = {}) {
    const cached = this.cache.get(id);
    if (!cached) throw new Error(`Asset ${id} must be loaded before it can be instantiated.`);
    const definition = getAssetDefinition(id);
    const clone = (level) => {
      const source = nodeName ? level.scene.getObjectByName(nodeName) : level.scene;
      if (!source) throw new Error(`Asset ${id} does not contain the production node ${nodeName}.`);
      const object = cloneSkeleton(source);
      object.userData.assetId = id;
      object.userData.animations = level.animations;
      this.instances.add(object);
      return object;
    };

    return cached.then((asset) => {
      if (!useLOD) return clone(asset.levels[0]);
      const lod = new THREE.LOD();
      for (const level of asset.levels) lod.addLevel(clone(level), level.distance);
      if (definition.cullDistance) lod.addLevel(new THREE.Group(), definition.cullDistance);
      lod.userData.assetId = id;
      lod.userData.isAssetLOD = true;
      this.instances.add(lod);
      return lod;
    });
  }

  getReport() {
    return Object.entries(ASSET_MANIFEST).map(([id, definition]) => ({
      id,
      source: definition.source,
      license: definition.license,
      sourceUrl: definition.sourceUrl,
      status: this.cache.has(id) ? "loaded" : "not-loaded"
    }));
  }
}
