import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { characterRig } from "./character-rig.js";

function json(bytes) {
  return JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
}

for (const role of ["male", "female"]) {
  test(`${role} startup rig preserves the animated joints and every clip`, async () => {
    const original = readFileSync(`public/game-assets/models/characters/bidayuh-${role}.glb`);
    const before = json(original);
    const bytes = characterRig(original);
    const after = json(bytes);
    assert.ok(bytes.length < original.length / 10);
    assert.deepEqual(after.skins[0].joints, before.skins[0].joints);
    assert.deepEqual(after.nodes, before.nodes.map(({ mesh, skin, ...node }) => node));
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const { scene, animations } = await loader.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), ""
    );
    for (const bone of ["wristL", "wristR", "upperarm01L", "upperarm01R"]) {
      assert.ok(scene.getObjectByName(bone)?.isBone, bone);
    }
    assert.deepEqual(animations.map(clip => clip.name), before.animations.map(clip => clip.name));
    for (const [index, clip] of animations.entries()) {
      assert.equal(clip.tracks.length, before.animations[index].channels.length);
      assert.ok(clip.validate());
      assert.ok(clip.duration > 0);
    }
  });
}
