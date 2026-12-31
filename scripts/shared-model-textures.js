import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import sharp from "sharp";
import { characterRig, encodeGlb } from "./character-rig.js";
import { ASSET_MANIFEST, PBR_TEXTURES, hasCompressedModel } from "../simulation/assets/asset-manifest.js";

const compressed = new Set(Object.entries(ASSET_MANIFEST)
  .filter(([id]) => hasCompressedModel(id))
  .flatMap(([, model]) => model.levels.map(level => level.url)));
const modelUrls = new Set([...compressed, ...ASSET_MANIFEST["architecture/baruk"].levels.map(level => level.url)]);
const textureDir = "/game-assets/models/shared/";

// Our meshopt exports store the embedded images first, then the compressed
// geometry. Publish identical images once, leaving source GLBs untouched.
export function shareTextures(bytes, textures) {
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength));
  const count = gltf.images?.length;
  if (!count) return bytes;

  const geometry = gltf.bufferViews.slice(count);
  const compressed = geometry.map(view => view.extensions?.EXT_meshopt_compression);
  // Leave other GLB layouts intact, including models with external textures.
  if (!gltf.images.every((img, i) => img.bufferView === i && gltf.bufferViews[i].buffer === 0
      && ["image/jpeg", "image/png"].includes(img.mimeType))
    || !geometry.length || geometry.some(view => view.buffer !== 1)
    || compressed.some(view => view?.buffer !== 0)
    || gltf.accessors.some(accessor => !(accessor.bufferView >= count) || accessor.sparse)
    || gltf.meshes.some(mesh => mesh.primitives.some(p => p.extensions?.KHR_draco_mesh_compression))) {
    return bytes;
  }

  const binary = bytes.subarray(28 + jsonLength);
  const offset = Math.min(...compressed.map(view => view.byteOffset));
  if (!Number.isInteger(offset) || offset <= 0 || offset % 4
    || gltf.bufferViews.slice(0, count).some(v => (v.byteOffset ?? 0) + v.byteLength > offset)) return bytes;
  gltf.images.forEach((image, index) => {
    const { byteOffset = 0, byteLength } = gltf.bufferViews[index];
    const data = binary.subarray(byteOffset, byteOffset + byteLength);
    const hash = createHash("sha256").update(data).digest("hex");
    const name = hash + (image.mimeType === "image/jpeg" ? ".jpg" : ".png");
    if (!textures.has(textureDir + name)) textures.set(textureDir + name, Buffer.from(data));
    image.uri = "../shared/" + name;
    delete image.bufferView;
  });
  gltf.bufferViews = geometry;
  for (const accessor of gltf.accessors) accessor.bufferView -= count;
  for (const view of compressed) view.byteOffset -= offset;
  gltf.buffers[0].byteLength -= offset;

  return encodeGlb(gltf, binary.subarray(offset));
}

const rigs = new Map(Object.entries(ASSET_MANIFEST)
  .filter(([id]) => id.startsWith("characters/"))
  .flatMap(([, model]) => model.levels.map(({ url }) => [url.replace(/\.glb$/, ".rig.glb"), url])));
const surfaces = new Set(Object.values(PBR_TEXTURES)
  .flatMap(definition => Object.values(definition))
  .filter(url => url.startsWith("/game-assets/textures/")));

function preview(data) {
  return sharp(data).resize(320, 320, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 1 }).toBuffer();
}

export function sharedModelTextures() {
  return {
    name: "shared-model-textures",
    configureServer(server) {
      const textures = new Map();
      const cache = new Map();
      server.watcher.on("all", (_, file) => {
        cache.delete(file);
        cache.delete(file + ".gz");
      });
      server.middlewares.use(async (req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") return next();
        const url = req.url.split("?")[0];
        const zipped = url.endsWith(".glb.gz");
        const small = url.endsWith(".preview.webp");
        const source = url.replace(/(\.preview\.webp|\.gz)$/, "");
        const shared = textures.has(source);
        const rig = rigs.get(url);
        if (zipped && !compressed.has(source)) return next();
        if (small && !shared && !surfaces.has(source)) return next();
        if (!zipped && !small && !textures.has(url) && !modelUrls.has(url) && !rig) return next();
        try {
          const file = join(server.config.publicDir, rig ?? source);
          if (shared) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          else res.setHeader("Cache-Control", "no-cache");
          if (shared && !small) {
            res.setHeader("Content-Type", source.endsWith(".jpg") ? "image/jpeg" : "image/png");
            return res.end(textures.get(source));
          }
          if (!cache.has(file)) {
            const data = shared ? Promise.resolve(textures.get(source)) : readFile(file);
            const prepare = small ? preview : rig ? characterRig : bytes => shareTextures(bytes, textures);
            cache.set(file, data.then(prepare).catch(error => {
              cache.delete(file);
              throw error;
            }));
          }
          if (zipped) {
            const bytes = await cache.get(file);
            if (!cache.has(file + ".gz")) cache.set(file + ".gz", gzipSync(bytes, { level: 1 }));
            res.setHeader("Content-Type", "application/gzip");
            return res.end(cache.get(file + ".gz"));
          }
          res.setHeader("Content-Type", small ? "image/webp" : "model/gltf-binary");
          res.end(await cache.get(file));
        } catch (error) {
          next(error);
        }
      });
    },
    async writeBundle({ dir }) {
      const textures = new Map();
      for (const [url, source] of rigs) {
        await writeFile(join(dir, url), characterRig(await readFile(join(dir, source))));
      }
      for (const url of modelUrls) {
        const file = join(dir, url);
        const bytes = await readFile(file);
        const optimized = shareTextures(bytes, textures);
        if (optimized !== bytes) await writeFile(file, optimized);
        if (compressed.has(url)) await writeFile(file + ".gz", gzipSync(optimized));
      }
      await mkdir(join(dir, textureDir), { recursive: true });
      for (const [url, data] of textures) await writeFile(join(dir, url), data);
      await Promise.all([...surfaces, ...textures.keys()].map(async url => {
        const file = join(dir, url);
        const image = textures.get(url) ?? await readFile(file);
        await writeFile(file + ".preview.webp", await preview(image));
      }));
    }
  };
}
