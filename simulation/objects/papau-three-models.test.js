import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { createBotangRomin, createPapauArtifacts } from "./papau-three-models.js";

const materials = Object.fromEntries([
  "ironwood", "bark", "sago", "toring", "rattan", "dark", "rice", "leaf"
].map((name) => [name, new THREE.MeshStandardMaterial({ name })]));
materials.cloth = new THREE.MeshPhysicalMaterial({ name: "cloth" });

test("the Three.js botang romin has full-scale detailed smooth PBR geometry", () => {
  const house = createBotangRomin(materials);
  const bounds = new THREE.Box3().setFromObject(house);
  assert.ok(bounds.max.x - bounds.min.x > 19);
  assert.ok(bounds.max.y > 5.4);
  assert.ok(bounds.max.z - bounds.min.z > 9);
  assert.ok(house.children.length <= 6);
  for (const mesh of house.children) {
    assert.ok(mesh.isMesh);
    assert.ok(mesh.material.isMeshStandardMaterial);
    assert.ok(mesh.geometry.attributes.normal);
    assert.ok(mesh.geometry.attributes.uv);
    const triangleCount = (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3;
    assert.ok(triangleCount > 100);
  }
});

test("Papau woven artifacts are built from detailed Three.js strand geometry", () => {
  const artifacts = createPapauArtifacts(materials);
  assert.equal(artifacts.children.length, 2);
  const jumuoCloth = artifacts.getObjectByName("Jumuo Simongi white cloth");
  assert.ok(jumuoCloth?.isMesh);
  assert.ok(jumuoCloth.material.isMeshPhysicalMaterial);
  let triangles = 0;
  artifacts.traverse((object) => {
    if (object.isMesh) triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles > 20000);
});

test("Papau and Poris Oran retain separate names and Bau destinations", () => {
  const bau = readFileSync("pages/bau/index.html", "utf8");
  const oran = readFileSync("simulation/ui/oran/index.html", "utf8");
  const papau = readFileSync("simulation/ui/papau/index.html", "utf8");
  assert.match(oran, /<option value="low" selected>Low \(smoothest\)<\/option>/);
  assert.match(papau, /<option value="balanced" selected>Balanced<\/option>/);
  assert.match(bau, /href="\/pages\/information\/oran\/index\.html">Read about Gawia Poris Oran<\/a>\s*<a class="simulation-link" href="\/simulation\/ui\/oran\/index\.html">Explore the Gawia Poris Oran simulation/);
  assert.match(bau, /\/simulation\/ui\/papau\/index\.html">Explore the Gawia Papau simulation/);
  assert.match(oran, /<span>Gawia<\/span> Poris Oran/);
  assert.doesNotMatch(oran, /<span>Gawia<\/span> Papau/);
  assert.match(papau, /<span>Gawia<\/span> Papau/);
  assert.match(papau, /after (?:the )?farmland is cleared|after land clearing/i);
});
