import test from "node:test";
import assert from "node:assert/strict";
import { Texture } from "three";
import { SceneTextures } from "./scene-textures.js";

const url = "/game-assets/textures/bamboo_veneer/bamboo_veneer_diff_1k.jpg";

test("shared previews and their UV clones upgrade together without changing transforms", async () => {
  const requests = [];
  const textures = new SceneTextures({
    async loadAsync(path) {
      requests.push(path);
      return new Texture({ src: path });
    }
  });
  const [first, second] = await Promise.all([textures.loadAsync(url), textures.loadAsync(url)]);
  const third = second.clone();
  third.repeat.set(3, 5);
  first.flipY = false;
  assert.equal(first.image.src, url + ".preview.webp");
  let released = 0;
  third.addEventListener("dispose", () => { released++; });
  await textures.refine(() => false);
  assert.equal(released, 1);
  assert.equal(first.image.src, url);
  assert.equal(first.source, second.source);
  assert.equal(first.source, third.source);
  assert.equal(first.flipY, false);
  assert.deepEqual(third.repeat.toArray(), [3, 5]);
  assert.deepEqual(second.repeat.toArray(), [1, 1]);
  assert.equal((await textures.loadAsync(url)).image.src, url);
  assert.deepEqual(requests, [url + ".preview.webp", url]);
});

test("a missing preview falls back to the original texture", async () => {
  const textures = new SceneTextures({
    async loadAsync(path) {
      if (path !== url) throw new Error("Unavailable");
      return new Texture({ src: path });
    }
  });
  assert.equal((await textures.loadAsync(url)).image.src, url);
});

test("a missing full texture leaves the preview usable", async t => {
  t.mock.method(console, "warn", () => {});
  const textures = new SceneTextures({
    async loadAsync(path) {
      if (path === url) throw new Error("Unavailable");
      return new Texture({ src: path });
    }
  });
  const texture = await textures.loadAsync(url);
  await textures.refine(() => false);
  assert.equal(texture.image.src, url + ".preview.webp");
});
