import test from "node:test";
import assert from "node:assert/strict";
import { GameAssetManager } from "./game-asset-manager.js";

function manager() {
  return new GameAssetManager({ capabilities: { getMaxAnisotropy: () => 1 } });
}

test("scenery batches place independently and skip a disposed scene", async () => {
  const assets = manager();
  let finishTrees;
  const trees = new Promise(resolve => { finishTrees = resolve; });
  let finishGround;
  const placed = new Promise(resolve => { finishGround = resolve; });
  const calls = [];
  let disposed = false;
  assets.load = async id => {
    calls.push(id);
    if (id.startsWith("environment/island-tree")) await trees;
  };
  const loading = assets.loadScenery({
    isDisposed: () => disposed,
    buildTrees: () => calls.push("placed trees"),
    buildGroundCover: finishGround
  });
  await placed;
  disposed = true;
  finishTrees();
  await loading;
  assert.deepEqual(calls.sort(), [
    "environment/dead-trunk", "environment/fern", "environment/grass",
    "environment/island-tree", "environment/island-tree-secondary", "environment/rocks"
  ]);
});

test("a failed decoration does not block the other scenery or mask required model failures", async t => {
  const assets = manager();
  const warn = t.mock.method(console, "warn", () => {});
  assets.load = async id => {
    if (id === "environment/grass" || id === "characters/male") throw new Error(id);
  };
  const placed = [];
  await assets.loadScenery({
    isDisposed: () => false,
    buildTrees: () => placed.push("trees"),
    buildGroundCover: () => placed.push("ground")
  });
  assert.deepEqual(placed, ["trees"]);
  assert.equal(warn.mock.callCount(), 1);
  await assert.rejects(assets.loadAll(["characters/male"]), /characters\/male/);
});
