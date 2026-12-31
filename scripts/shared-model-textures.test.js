import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { shareTextures } from "./shared-model-textures.js";

function unpack(bytes) {
  const length = bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  assert.equal(bytes.readUInt32LE(length + 20), bytes.length - length - 28);
  const json = JSON.parse(bytes.subarray(20, 20 + length));
  const data = bytes.subarray(28 + length);
  assert.equal(json.buffers[0].byteLength, data.length);
  const slice = ({byteOffset = 0, byteLength}) => data.subarray(byteOffset, byteOffset + byteLength);
  return { json, slice };
}

test("stations share byte-identical images while retaining geometry, names and materials", () => {
  const textures = new Map();
  let total = 0;
  let transferred = 0;
  for (const name of ["skuud", "sukoi"]) {
    const file = readFileSync(`public/game-assets/models/ritual/${name}-station.glb`);
    const packed = shareTextures(file, textures);
    total += file.length;
    transferred += packed.length;
    const original = unpack(file);
    const result = unpack(packed);
    for (const key of ["nodes", "meshes", "materials", "textures"]) {
      assert.deepEqual(result.json[key], original.json[key]);
    }
    result.json.images.forEach((image, i) => {
      const url = new URL(image.uri, "https://test.invalid/game-assets/models/ritual/").pathname;
      const view = original.json.bufferViews[original.json.images[i].bufferView];
      assert.deepEqual(textures.get(url), original.slice(view));
    });
    result.json.accessors.forEach((accessor, i) => {
      const before = original.json.bufferViews[original.json.accessors[i].bufferView];
      const after = result.json.bufferViews[accessor.bufferView];
      assert.deepEqual(result.slice(after.extensions.EXT_meshopt_compression),
        original.slice(before.extensions.EXT_meshopt_compression));
    });
    assert.equal(shareTextures(packed, textures), packed);
  }
  for (const image of textures.values()) transferred += image.length;
  assert.ok(transferred < total * 0.6, "the two stations should share their large texture set");
});
