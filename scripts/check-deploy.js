// Verify the actual Vite output using exact path names, even on case-insensitive Macs.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { sep } from "node:path";
import { gunzipSync } from "node:zlib";
import { ASSET_MANIFEST, ENVIRONMENT_HDRI, PBR_TEXTURES, REFERENCE_IMAGES, hasCompressedModel } from "../simulation/assets/asset-manifest.js";

function filesIn(dir) {
  return readdirSync(dir, { recursive: true })
    .filter(file => statSync(`${dir}/${file}`).isFile())
    .map(file => file.split(sep).join("/"));
}

const output = new Set(filesIn("dist"));
const errors = new Set();
const origin = "https://build.invalid";
function check(ref, from) {
  const url = new URL(ref, new URL(from, origin));
  if (url.protocol === "file:" || /^\/(?:Users|Volumes)\//.test(url.pathname)) {
    errors.add(`${from}: local file URL ${ref}`);
    return;
  }
  if (url.origin !== origin) return;
  const path = decodeURIComponent(url.pathname.slice(1)) + (url.pathname.endsWith("/") ? "index.html" : "");
  if (!output.has(path)) errors.add(`${from}: missing or mis-cased /${path}`);
}

// Check legacy entry points too, including pages with no incoming links.
for (const file of readdirSync(".")) {
  if (file.endsWith(".html")) check("/" + file, "root entry");
}
for (const dir of ["pages", "simulation/ui"]) {
  for (const file of filesIn(dir)) {
    if (file.endsWith(".html")) check(`/${dir}/${file}`, "nested entry");
  }
}

// Paths assembled at runtime are absent from Vite's dependency graph.
for (const [id, model] of Object.entries(ASSET_MANIFEST)) {
  for (const { url } of model.levels) {
    check(url, "model manifest");
    if (id.startsWith("characters/")) check(url.replace(/\.glb$/, ".rig.glb"), id);
    if (hasCompressedModel(id)) {
      const decoded = gunzipSync(readFileSync("dist" + url + ".gz"));
      if (!decoded.equals(readFileSync("dist" + url))) errors.add("Compressed model mismatch " + url);
    }
  }
}
for (const maps of Object.values(PBR_TEXTURES)) {
  for (const key of ["diffuse", "normal", "arm", "roughness", "displacement"]) {
    if (maps[key]) {
      check(maps[key], "texture manifest");
      check(maps[key] + ".preview.webp", "texture preview");
    }
  }
}
for (const url of Object.values(REFERENCE_IMAGES)) check(url, "reference images");
check(ENVIRONMENT_HDRI.url, "environment");
for (const path of filesIn("public")) check("/" + path, "public");

for (const file of output) {
  if (/^game-assets\/models\/shared\/.+\.(jpg|png)$/.test(file)) check(file + ".preview.webp", "texture preview");
  const path = "dist/" + file;
  if (statSync(path).size === 0) errors.add(`Empty file: ${path}`);
  if (/\.gl(tf|b)$/.test(file)) {
    const bytes = readFileSync(path);
    const json = file.endsWith(".glb") ? bytes.subarray(20, 20 + bytes.readUInt32LE(12)) : bytes;
    const { buffers = [], images = [] } = JSON.parse(json.toString("utf8"));
    for (const { uri } of [...buffers, ...images]) {
      if (uri && !uri.startsWith("data:")) check(uri, file);
    }
  }
  if (!/\.(html|css|js)$/.test(file)) continue;
  const text = readFileSync(path, "utf8");
  if (/file:\/\/\/|\/(?:Users|Volumes)\//.test(text)) errors.add(`Local file path in ${file}`);
  // Literal links in built pages, CSS URLs, JS imports and asset strings.
  if (file.endsWith(".html")) {
    for (const [, url] of text.matchAll(/(?:\b(?:src|href|data-simulation)=["']|;\s*url=)([^"'<>]+)/gi)) check(url, file);
  } else if (file.endsWith(".css")) {
    for (const [, , url] of text.matchAll(/url\(\s*(["']?)(.*?)\1\s*\)/gi)) {
      if (!url.startsWith("data:")) check(url, file);
    }
  } else {
    const literal = /["'`](\.{0,2}\/[^"'`\n]*?\.(?:html|js|css|png|jpe?g|webp|svg|glb|gltf|hdr|mp3|woff2?|ttf)(?:[?#][^"'`\n]*)?)["'`]/gi;
    for (const [, url] of text.matchAll(literal)) {
      if (!url.includes("${")) check(url, file);
    }
  }
}
if (errors.size) throw new Error([...errors].join("\n"));
console.log(`Verified deployment paths in ${output.size} production files.`);
