// The simulations draw their own character bodies. Keep the node hierarchy,
// joints and original animation data, without the invisible source meshes.
export function characterRig(bytes) {
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength));
  const binary = bytes.subarray(28 + jsonLength);
  const { asset, nodes, scenes, scene, skins, animations } = gltf;
  const used = new Set();
  for (const skin of skins) {
    if (skin.inverseBindMatrices !== undefined) used.add(skin.inverseBindMatrices);
  }
  for (const clip of animations) {
    for (const sampler of clip.samplers) {
      used.add(sampler.input);
      used.add(sampler.output);
    }
  }

  const indices = new Map([...used].map((index, i) => [index, i]));
  const accessors = [...used].map(index => gltf.accessors[index]);
  const views = [...new Set(accessors.map(a => a.bufferView))];
  const bufferViews = views.map(index => gltf.bufferViews[index]);
  // Future exports with a different buffer layout can still use the full GLB.
  if (accessors.some(a => a.sparse) || bufferViews.some(view =>
    view?.buffer !== 1 || view.extensions?.EXT_meshopt_compression?.buffer !== 0
  )) return bytes;

  for (const node of nodes) {
    delete node.mesh;
    delete node.skin;
  }
  for (const skin of skins) {
    if (skin.inverseBindMatrices !== undefined) skin.inverseBindMatrices = indices.get(skin.inverseBindMatrices);
  }
  for (const clip of animations) {
    for (const sampler of clip.samplers) {
      sampler.input = indices.get(sampler.input);
      sampler.output = indices.get(sampler.output);
    }
  }
  for (const accessor of accessors) accessor.bufferView = views.indexOf(accessor.bufferView);

  const buffers = gltf.buffers;
  const parts = [];
  let packed = 0;
  let unpacked = 0;
  for (const view of bufferViews) {
    const encoded = view.extensions.EXT_meshopt_compression;
    const start = encoded.byteOffset ?? 0;
    parts.push(binary.subarray(start, start + encoded.byteLength));
    encoded.byteOffset = packed;
    view.byteOffset = unpacked;
    const padding = (4 - encoded.byteLength % 4) % 4;
    parts.push(Buffer.alloc(padding));
    packed += encoded.byteLength + padding;
    unpacked += Math.ceil(view.byteLength / 4) * 4;
  }
  buffers[0].byteLength = packed;
  buffers[1].byteLength = unpacked;
  const extensions = ["EXT_meshopt_compression"];
  return encodeGlb({
    asset, nodes, scenes, scene, skins, animations, accessors, bufferViews, buffers,
    extensionsUsed: extensions, extensionsRequired: extensions
  }, Buffer.concat(parts));
}

export function encodeGlb(gltf, binary) {
  const json = Buffer.from(JSON.stringify(gltf));
  const padded = Math.ceil(json.length / 4) * 4;
  const result = Buffer.alloc(28 + padded + binary.length, 0x20);
  result.write("glTF", 0);
  result.writeUInt32LE(2, 4);
  result.writeUInt32LE(result.length, 8);
  result.writeUInt32LE(padded, 12);
  result.write("JSON", 16);
  json.copy(result, 20);
  result.writeUInt32LE(binary.length, 20 + padded);
  result.write("BIN\0", 24 + padded);
  binary.copy(result, 28 + padded);
  return result;
}
