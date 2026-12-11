import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import {
  ASSET_MANIFEST,
  PBR_TEXTURES,
  ENVIRONMENT_HDRI,
  CULTURAL_ASSET_REQUIREMENTS,
  REFERENCE_IMAGES
} from "./asset-manifest.js";

function publicPath(url) {
  return `public${url}`;
}

test("all registered production models are local GLB or GLTF assets with source licenses", () => {
  for (const [id, definition] of Object.entries(ASSET_MANIFEST)) {
    assert.ok(definition.license, id);
    assert.ok(
      definition.sourceUrl.startsWith("https://polyhaven.com/")
        || definition.sourceUrl.startsWith("/game-assets/references/"),
      `${id} must identify its source or supplied reference`
    );
    let previousDistance = -1;
    for (const level of definition.levels) {
      assert.ok(level.url.endsWith(".glb") || level.url.endsWith(".gltf"), level.url);
      assert.ok(level.distance > previousDistance, `${id} LOD distances must increase`);
      assert.ok(existsSync(publicPath(level.url)), `missing ${level.url}`);
      assert.ok(statSync(publicPath(level.url)).size > 100, `empty ${level.url}`);
      previousDistance = level.distance;
    }
    assert.ok(definition.cullDistance > previousDistance, `${id} must cull beyond its final model LOD`);
  }
});

test("optimized tree GLBs have the glTF binary signature and bounded file sizes", () => {
  for (const level of ASSET_MANIFEST["environment/island-tree"].levels) {
    const file = publicPath(level.url);
    assert.equal(readFileSync(file).subarray(0, 4).toString("ascii"), "glTF");
    assert.ok(statSync(file).size < 15 * 1024 * 1024, `${level.url} is not browser-budgeted`);
  }
});

test("fern GLTF buffer and texture references resolve locally", () => {
  const url = ASSET_MANIFEST["environment/fern"].levels[0].url;
  const root = publicPath(url).replace(/\/[^/]+$/, "");
  const gltf = JSON.parse(readFileSync(publicPath(url), "utf8"));
  for (const buffer of gltf.buffers) assert.ok(existsSync(`${root}/${buffer.uri}`), buffer.uri);
  for (const image of gltf.images) assert.ok(existsSync(`${root}/${image.uri}`), image.uri);
});

test("all PBR maps, HDRI lighting and supplied cultural references exist", () => {
  for (const definition of Object.values(PBR_TEXTURES)) {
    for (const key of ["diffuse", "normal", "roughness", "arm", "displacement"]) {
      if (definition[key]) assert.ok(existsSync(publicPath(definition[key])), definition[key]);
    }
  }
  assert.ok(existsSync(publicPath(ENVIRONMENT_HDRI.url)));
  for (const url of Object.values(REFERENCE_IMAGES)) assert.ok(existsSync(publicPath(url)), url);
});

test("unverified cultural assets are not silently substituted with environment models", () => {
  assert.ok(CULTURAL_ASSET_REQUIREMENTS.length >= 30);
  for (const id of CULTURAL_ASSET_REQUIREMENTS) assert.equal(ASSET_MANIFEST[id], undefined, id);
  assert.ok(CULTURAL_ASSET_REQUIREMENTS.includes("pinyigar"));
  assert.ok(CULTURAL_ASSET_REQUIREMENTS.includes("dayung-boris"));
  assert.ok(CULTURAL_ASSET_REQUIREMENTS.includes("bawar"));
});


test("local production assets preserve detail with browser-friendly material batching", () => {
  for (const [id, minimumTriangles] of [["architecture/baruk", 30000], ["ritual/pogang", 3000]]) {
    const url = ASSET_MANIFEST[id].levels[0].url;
    const data = readFileSync(publicPath(url));
    const jsonLength = data.readUInt32LE(12);
    const gltf = JSON.parse(data.subarray(20, 20 + jsonLength).toString("utf8"));
    const triangles = gltf.meshes.reduce((total, mesh) => total + mesh.primitives.reduce(
      (sum, primitive) => sum + (primitive.indices === undefined ? 0 : gltf.accessors[primitive.indices].count / 3),
      0
    ), 0);
    assert.ok(triangles >= minimumTriangles, `${id} lost important geometric detail`);
    assert.ok(gltf.materials.length <= 6, `${id} has too many material batches`);
    assert.ok(gltf.nodes.length <= 4, `${id} was not batched for browser rendering`);
  }
});


function gltfJson(url) {
  const data = readFileSync(publicPath(url));
  return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString("utf8"));
}

test("all cultural production GLBs retain named roots and PBR materials", () => {
  const culturalAssets = Object.entries(ASSET_MANIFEST).filter(([id]) => id.startsWith("ritual/") && id !== "ritual/pogang");
  assert.ok(culturalAssets.length >= 27);
  for (const [id, definition] of culturalAssets) {
    const gltf = gltfJson(definition.levels[0].url);
    assert.ok(gltf.nodes.some((node) => node.name === id.slice("ritual/".length)), `${id} named root was not preserved`);
    assert.ok(gltf.meshes.length > 0, `${id} has no production mesh`);
    for (const material of gltf.materials) assert.ok(material.pbrMetallicRoughness, `${id} has a non-PBR material`);
  }
});

test("Bidayuh performers retain skeletal rigs and all production animation clips", () => {
  for (const id of ["characters/male", "characters/female"]) {
    const gltf = gltfJson(ASSET_MANIFEST[id].levels[0].url);
    assert.ok(gltf.skins.length > 0, `${id} is not skinned`);
    const clips = new Set(gltf.animations.map((animation) => animation.name));
    for (const name of ["Idle", "Walk", "Carry", "Dance", "Gong", "Offering"]) assert.ok(clips.has(name), `${id} lacks ${name}`);
    assert.ok(gltf.meshes.length <= 20, `${id} was not batch-optimized`);
  }
});
