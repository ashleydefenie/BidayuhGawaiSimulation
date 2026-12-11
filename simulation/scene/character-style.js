import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

let cachedTextures = null;

function createCanvasTexture(draw, repeatX = 1, repeatY = 1) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  draw(ctx, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.needsUpdate = true;
  return texture;
}

function getCostumeTextures() {
  if (cachedTextures) return cachedTextures;

  const weave = (base, threadA, threadB, step = 8) => createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        ctx.fillStyle = ((x + y) / step) % 2 === 0 ? threadA : threadB;
        ctx.fillRect(x, y, step - 1, Math.max(1, step / 2));
      }
    }
  }, 4, 4);

  const plaid = createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#2b3a66";
    ctx.fillRect(0, 0, w, h);
    const stripes = [
      [0, 26, "#8d1c2e"], [44, 14, "#d8b44e"], [82, 30, "#1d2238"],
      [130, 24, "#9a2334"], [174, 16, "#e8dec0"], [214, 24, "#222942"]
    ];
    for (const [pos, size, color] of stripes) {
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = color;
      ctx.fillRect(pos, 0, size, h);
      ctx.fillRect(0, pos, w, size);
    }
    ctx.globalAlpha = 1;
  }, 3, 2);

  const beadPattern = createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#19151a";
    ctx.fillRect(0, 0, w, h);
    const colors = ["#f2ebd4", "#ba2037", "#f4cb3d", "#f2ebd4", "#221c22"];
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 16) {
        const idx = Math.abs(((x / 16) + (y / 16))) % colors.length;
        ctx.fillStyle = colors[idx];
        ctx.beginPath();
        ctx.arc(x + 8, y + 8, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, 2, 6);

  const silverBelt = createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#8a8f96";
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      for (let x = 0; x < w; x += 24) {
        ctx.fillStyle = "#d5dce2";
        ctx.beginPath();
        ctx.arc(x + 12, y + 16, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#484d55";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }, 4, 1);

  const rattan = createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#bfa058";
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 12) {
      ctx.fillStyle = (y / 12) % 2 === 0 ? "#cfa95c" : "#a5833e";
      ctx.fillRect(0, y, w, 9);
    }
    for (let x = 0; x < w; x += 16) {
      ctx.fillStyle = "rgba(85, 58, 22, 0.25)";
      ctx.fillRect(x, 0, 3, h);
    }
  }, 4, 4);

  const diamondTrim = createCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#1c181d";
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) {
      for (let x = 0; x < w; x += 10) {
        ctx.fillStyle = ((x + y) / 10) % 2 === 0 ? "#241e25" : "#151217";
        ctx.fillRect(x, y, 9, 9);
      }
    }
    ctx.strokeStyle = "rgba(216, 180, 95, 0.28)";
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);
  }, 2, 2);

  cachedTextures = {
    black: diamondTrim,
    red: weave("#b41e35", "#cc2840", "#97172b", 8),
    darkRed: weave("#741d2d", "#872336", "#5e1522", 8),
    white: weave("#ece6d8", "#f6f1e6", "#ded6c5", 10),
    ochre: weave("#b57636", "#ca8944", "#9a6028", 8),
    yellow: weave("#e9bc34", "#f7cc45", "#d1a324", 8),
    brightYellow: weave("#f4cb3d", "#ffdb58", "#deb127", 8),
    green: weave("#237747", "#2e8b56", "#1a6139", 8),
    blue: weave("#2f5498", "#3d66b2", "#254580", 8),
    plaid,
    beadPattern,
    silverBelt,
    rattan
  };
  return cachedTextures;
}

function materials() {
  const tex = getCostumeTextures();
  const defs = {
    skin: { color: 0x8f5f43, roughness: 0.78 },
    hair: { color: 0x171313, roughness: 0.9 },
    black: { color: 0xffffff, map: tex.black, fallback: 0x211c22, roughness: 0.88 },
    red: { color: 0xffffff, map: tex.red, fallback: 0xba2037, roughness: 0.86 },
    darkRed: { color: 0xffffff, map: tex.darkRed, fallback: 0x741d2d, roughness: 0.88 },
    yellow: { color: 0xffffff, map: tex.yellow, fallback: 0xe7b932, roughness: 0.85 },
    brightYellow: { color: 0xffffff, map: tex.brightYellow, fallback: 0xf4cb3d, roughness: 0.84 },
    white: { color: 0xffffff, map: tex.white, fallback: 0xeae3d2, roughness: 0.88 },
    ivory: { color: 0xf3e8c4, roughness: 0.72 },
    ochre: { color: 0xffffff, map: tex.ochre, fallback: 0xa86d35, roughness: 0.86 },
    green: { color: 0xffffff, map: tex.green, fallback: 0x237747, roughness: 0.88 },
    straw: { color: 0xffffff, map: tex.rattan, fallback: 0xb9974e, roughness: 0.88 },
    blue: { color: 0xffffff, map: tex.blue, fallback: 0x31569a, roughness: 0.88 },
    plaid: { color: 0xffffff, map: tex.plaid, fallback: 0x404468, roughness: 0.88 },
    beadSash: { color: 0xffffff, map: tex.beadPattern, fallback: 0x362426, roughness: 0.78 },
    silver: { color: 0xffffff, map: tex.silverBelt, fallback: 0xb8c0c8, roughness: 0.36, metalness: 0.55 },
    eyes: { color: 0x171313, roughness: 0.65 }
  };
  return Object.fromEntries(Object.entries(defs).map(([name, def]) => [name, new THREE.MeshStandardMaterial({
    color: def.map ? def.color : (def.fallback ?? def.color),
    map: def.map ?? null,
    flatShading: true,
    roughness: def.roughness ?? 0.9,
    metalness: def.metalness ?? 0
  })]));
}

export function applyBidayuhCharacterStyle(model, { female = false, padawan = true } = {}) {
  model.traverse((object) => {
    if (object.isMesh) object.visible = false;
  });

  const mat = materials();
  const human = new THREE.Group();
  human.name = "bidayuh-low-poly-human";

  function add(geometry, material, position = [0, 0, 0], scale = [1, 1, 1], parent = human) {
    const object = new THREE.Mesh(geometry, mat[material]);
    object.position.set(...position);
    object.scale.set(...scale);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  function band(top, bottom, height, y, material, segments = 10) {
    return add(new THREE.CylinderGeometry(top, bottom, height, segments, 1), material, [0, y, 0]);
  }

  function frontPanel(points, material, z = 0.3, depth = 0.025) {
    const shape = new THREE.Shape();
    shape.moveTo(points[0][0], points[0][1]);
    for (const [x, y] of points.slice(1)) shape.lineTo(x, y);
    shape.closePath();
    return add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 }), material, [0, 0, z]);
  }

  // Reference-accurate Bidayuh lower garments across all simulations (matching bidayuh-costumes.png).
  band(0.34, 0.43, 0.76, 0.48, "black", 10);
  if (female) {
    band(0.43, 0.445, 0.065, 0.16, "red", 10);
    band(0.425, 0.44, 0.035, 0.215, "brightYellow", 10);
    band(0.39, 0.41, 0.045, 0.78, "red", 10);
    band(0.38, 0.4, 0.035, 0.73, "brightYellow", 10);
    // Silver coin waist belt (poring) visible on the female reference costume.
    band(0.355, 0.37, 0.075, 0.89, "silver", 12);
    frontPanel([[-0.29, 0.77], [0.29, 0.77], [0.39, 0.14], [-0.39, 0.14]], "black", 0.295, 0.025);
    for (const [y, color] of [[0.66, "brightYellow"], [0.39, "red"], [0.19, "brightYellow"]]) {
      const diamond = add(new THREE.BoxGeometry(0.165, 0.165, 0.035), color, [0, y, 0.335]);
      diamond.rotation.z = Math.PI / 4;
    }
    for (const side of [-1, 1]) {
      const diamond = add(new THREE.BoxGeometry(0.11, 0.11, 0.035), side < 0 ? "red" : "blue", [side * 0.22, 0.48, 0.34]);
      diamond.rotation.z = Math.PI / 4;
      frontPanel([[side * 0.28, 0.91], [side * 0.4, 0.88], [side * 0.44, 0.13], [side * 0.34, 0.13]], "darkRed", 0.12, 0.025);
    }
  } else {
    // Plaid lower sarong peek + layered striped horizontal bands matching the male reference costume.
    band(0.438, 0.452, 0.12, 0.11, "plaid", 10);
    band(0.43, 0.445, 0.11, 0.22, "red", 10);
    band(0.418, 0.432, 0.11, 0.33, "blue", 10);
    band(0.402, 0.418, 0.11, 0.44, "brightYellow", 10);
    band(0.386, 0.402, 0.11, 0.55, "white", 10);
    band(0.368, 0.386, 0.1, 0.655, "black", 10);
    band(0.354, 0.368, 0.075, 0.74, "red", 10);
    band(0.345, 0.354, 0.04, 0.81, "brightYellow", 10);
  }

  // Male wears black long-sleeve shirt + ochre vest + crossing beaded sashes + yellow fringed waist sash.
  // Female wears white long-sleeve blouse + red sleeveless overdress + black center panel + green/gold trim.
  band(0.28, 0.32, 0.63, 1.24, female ? "white" : "black");
  if (female) {
    frontPanel([[-0.25, 1.55], [0.25, 1.55], [0.3, 0.91], [-0.3, 0.91]], "red", 0.285, 0.035);
    frontPanel([[-0.13, 1.48], [0.13, 1.48], [0.15, 0.93], [-0.15, 0.93]], "black", 0.325, 0.025);
    for (const side of [-1, 1]) {
      frontPanel([[side * 0.21, 1.5], [side * 0.25, 1.49], [side * 0.28, 0.94], [side * 0.23, 0.94]], "yellow", 0.33, 0.02);
      frontPanel([[side * 0.17, 1.46], [side * 0.19, 1.46], [side * 0.2, 0.96], [side * 0.18, 0.96]], "green", 0.354, 0.016);
      add(new THREE.BoxGeometry(0.14, 0.84, 0.055), "red", [side * 0.29, 0.88, 0.21]);
      add(new THREE.BoxGeometry(0.03, 0.84, 0.06), "brightYellow", [side * 0.35, 0.88, 0.215]);
    }
    frontPanel([[-0.16, 1.52], [0, 1.63], [0.16, 1.52], [0.11, 1.46], [-0.11, 1.46]], "yellow", 0.34, 0.025);
    frontPanel([[-0.12, 1.54], [0.12, 1.54], [0.15, 1.48], [-0.15, 1.48]], "brightYellow", 0.352, 0.018);
  } else {
    frontPanel([[-0.22, 1.57], [0.22, 1.57], [0.25, 1.02], [0.15, 0.99], [-0.15, 0.99], [-0.25, 1.02]], "ochre", 0.29, 0.035);
    frontPanel([[-0.12, 1.56], [0.12, 1.56], [0.2, 1.02], [-0.2, 1.02]], "red", 0.337, 0.025);
    // Crossing diagonal beaded sashes.
    frontPanel([[-0.19, 1.55], [-0.13, 1.57], [0.17, 1.03], [0.11, 1.02]], "beadSash", 0.365, 0.02);
    frontPanel([[0.17, 1.55], [0.22, 1.55], [-0.12, 1.02], [-0.18, 1.02]], "beadSash", 0.365, 0.02);
    // Gold/red chest trim on the ochre vest.
    frontPanel([[-0.23, 1.56], [-0.19, 1.56], [-0.17, 1.03], [-0.22, 1.03]], "brightYellow", 0.334, 0.018);
    frontPanel([[0.19, 1.56], [0.23, 1.56], [0.22, 1.03], [0.17, 1.03]], "brightYellow", 0.334, 0.018);
    // Golden waist sash with hanging fringed end.
    band(0.34, 0.36, 0.14, 0.95, "brightYellow");
    band(0.35, 0.36, 0.045, 0.86, "red");
    frontPanel([[-0.4, 0.9], [-0.27, 0.94], [-0.31, 0.28], [-0.42, 0.24]], "brightYellow", 0.31, 0.03);
    frontPanel([[-0.405, 0.87], [-0.38, 0.88], [-0.4, 0.3], [-0.42, 0.29]], "red", 0.345, 0.012);
  }

  // Bead strands and ivory tooth/shell pendants over the chest.
  const beadColors = female ? ["yellow", "red", "white"] : ["white", "yellow"];
  for (let strand = 0; strand < beadColors.length; strand += 1) {
    for (let index = 0; index < 13; index += 1) {
      const angle = index / 12 * Math.PI;
      const radius = 0.22 + strand * 0.035;
      add(new THREE.SphereGeometry(0.025, 6, 4), beadColors[strand], [
        Math.cos(angle) * radius,
        (padawan ? 1.65 : 1.63) - Math.sin(angle) * (0.17 + strand * 0.04),
        0.34 + strand * 0.012
      ]);
    }
  }
  const pendantCount = female ? 9 : 13;
  for (let index = 0; index < pendantCount; index += 1) {
    const angle = index / (pendantCount - 1) * Math.PI;
    const x = Math.cos(angle) * 0.235;
    const y = 1.59 - Math.sin(angle) * 0.2;
    const pendant = add(new THREE.ConeGeometry(female ? 0.027 : 0.038, female ? 0.075 : 0.14, 5), "ivory", [x, y - (female ? 0.025 : 0.055), 0.365]);
    pendant.rotation.z = Math.PI;
  }

  // Head, hair, and facial features (natural human proportions, low-poly geometry).
  add(new THREE.CylinderGeometry(0.08, 0.09, 0.16, 8), "skin", [0, 1.67, 0]);
  add(new THREE.SphereGeometry(0.23, 8, 6), "skin", [0, 1.89, 0], [0.88, 1.08, 0.88]);
  const hair = add(new THREE.SphereGeometry(0.235, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.62), "hair", [0, 1.98, -0.025], [0.94, 0.78, 0.9]);
  hair.rotation.x = -0.08;
  for (const side of [-1, 1]) {
    add(new THREE.SphereGeometry(0.023, 6, 4), "eyes", [side * 0.077, 1.93, 0.196], [1, 0.7, 0.5]);
    add(new THREE.SphereGeometry(0.055, 6, 4), "skin", [side * 0.215, 1.9, 0], [0.45, 0.85, 0.5]);
  }
  add(new THREE.ConeGeometry(0.035, 0.095, 6), "skin", [0, 1.875, 0.23], [1, 1, 1], human).rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.09, 0.018, 0.022), "red", [0, 1.81, 0.21]);

  if (female) {
    // Broad woven sunhat (siambok) with colored crown rings, radial spokes, and hanging fringe.
    add(new THREE.CylinderGeometry(0.58, 0.55, 0.045, 12), "straw", [0, 2.13, 0]);
    band(0.28, 0.31, 0.2, 2.24, "straw", 10);
    band(0.285, 0.29, 0.045, 2.18, "darkRed", 10);
    band(0.29, 0.29, 0.04, 2.23, "red", 10);
    band(0.28, 0.28, 0.035, 2.28, "brightYellow", 10);
    for (let index = 0; index < 12; index += 1) {
      const spoke = add(new THREE.BoxGeometry(1.04, 0.009, 0.012), index % 3 === 0 ? "ochre" : "yellow", [0, 2.157, 0]);
      spoke.rotation.y = index * Math.PI / 12;
    }
    for (const [radius, color] of [[0.47, "darkRed"], [0.4, "red"], [0.32, "brightYellow"]]) {
      const wovenRing = add(new THREE.TorusGeometry(radius, 0.012, 4, 12), color, [0, 2.16, 0]);
      wovenRing.rotation.x = Math.PI / 2;
    }
    for (let index = 0; index < 16; index += 1) {
      const angle = index / 16 * Math.PI * 2;
      const x = Math.cos(angle) * 0.54;
      const z = Math.sin(angle) * 0.54;
      add(new THREE.CylinderGeometry(0.012, 0.018, 0.12, 5), "brightYellow", [x, 2.06, z]);
    }
    for (const side of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.035, 0.025, 0.58, 6), "hair", [side * 0.2, 1.61, -0.11]);
      add(new THREE.CylinderGeometry(0.045, 0.045, 0.045, 6), "red", [side * 0.2, 1.58, -0.11]);
      add(new THREE.CylinderGeometry(0.012, 0.018, 0.1, 6), "brightYellow", [side * 0.225, 1.83, 0.02]);
    }
  } else {
    // Male red headgear with gold/dark-red trim bands.
    add(new THREE.CylinderGeometry(0.22, 0.24, 0.18, 8), "red", [0, 2.16, 0]);
    band(0.225, 0.24, 0.045, 2.075, "brightYellow", 8);
    add(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 8), "brightYellow", [0, 2.257, 0]);
    band(0.2, 0.2, 0.025, 2.22, "darkRed", 8);
  }

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  for (const [arm, side] of [[leftArm, -1], [rightArm, 1]]) {
    arm.position.set(side * 0.32, 1.53, 0);
    add(new THREE.CylinderGeometry(0.06, 0.052, 0.56, 6), female ? "white" : "black", [0, -0.27, 0], [1, 1, 1], arm);
    add(new THREE.SphereGeometry(0.068, 6, 4), "skin", [0, -0.6, 0], [0.85, 1.2, 0.8], arm);
    add(new THREE.CylinderGeometry(0.069, 0.069, 0.055, 8), side < 0 ? "yellow" : "red", [0, -0.48, 0], [1, 1, 1], arm);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.025, 8), female ? "black" : "yellow", [0, -0.43, 0], [1, 1, 1], arm);
    human.add(arm);
  }
  leftArm.rotation.z = -0.1;
  rightArm.rotation.z = 0.1;

  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();
  for (const [leg, side] of [[leftLeg, -1], [rightLeg, 1]]) {
    leg.position.set(side * 0.13, 0.79, 0);
    add(new THREE.CylinderGeometry(0.065, 0.055, 0.65, 6), "skin", [0, -0.32, 0], [1, 1, 1], leg);
    add(new THREE.SphereGeometry(0.085, 6, 4), "black", [0, -0.68, 0.065], [0.85, 0.5, 1.5], leg);
    human.add(leg);
  }

  const headCloth = add(new THREE.BoxGeometry(0.46, 0.1, 0.4), "white", [0, 2.34, 0]);
  headCloth.visible = false;
  headCloth.name = "human-headcloth";

  const staticMeshes = human.children.filter((child) => child.isMesh && child !== headCloth);
  const grouped = new Map();
  for (const object of staticMeshes) {
    object.updateMatrix();
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geometry.applyMatrix4(object.matrix);
    if (!grouped.has(object.material)) grouped.set(object.material, []);
    grouped.get(object.material).push(geometry);
    human.remove(object);
  }
  for (const [material, geometries] of grouped) {
    const geometry = mergeGeometries(geometries, false);
    if (!geometry) throw new Error("Unable to batch the low-poly human geometry.");
    geometries.forEach((part) => part.dispose());
    add(geometry, Object.keys(mat).find((key) => mat[key] === material));
  }

  // Keep the procedural body upright at the character root. Parenting it to a
  // posed spine bone made the whole low-poly body inherit the rig's bent pose.
  model.add(human);
  human.userData.baseQuaternion = human.quaternion.clone();
  human.userData.motionQuaternion = new THREE.Quaternion();
  human.userData.parts = { leftArm, rightArm, leftLeg, rightLeg, headCloth };
  model.userData.lowPolyHuman = human;
  model.userData.mascot = human;
  model.userData.mascotHeadCloth = headCloth;
  return model;
}

export function applyPadawanCharacterStyle(model, options = {}) {
  return applyBidayuhCharacterStyle(model, { ...options, padawan: true });
}

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

export function animateBidayuhCharacter(model, clip, time) {
  const human = model.userData.lowPolyHuman;
  if (!human) return;
  const { leftArm, rightArm, leftLeg, rightLeg } = human.userData.parts;
  const walking = clip === "Walk";
  const dancing = clip === "Dance";
  const offering = clip === "Offering";
  const carrying = clip === "Carry";
  const sitting = clip === "Sit" || clip === "Sitting";
  const playingInstrument = clip === "PlayInstrument" || clip === "PlayMusic";
  const observing = clip === "Observe";
  const swing = Math.sin(time * (walking || carrying ? 8 : playingInstrument ? 7 : dancing ? 5 : 2));
  human.position.y = sitting ? -0.35 : 0;
  leftArm.rotation.set(0, 0, -0.1);
  rightArm.rotation.set(0, 0, 0.1);
  leftLeg.rotation.set(0, 0, 0);
  rightLeg.rotation.set(0, 0, 0);
  if (walking) {
    leftArm.rotation.x = swing * 0.55;
    rightArm.rotation.x = -swing * 0.55;
    leftLeg.rotation.x = -swing * 0.5;
    rightLeg.rotation.x = swing * 0.5;
  } else if (dancing) {
    leftArm.rotation.x = swing * 0.35;
    rightArm.rotation.x = -swing * 0.35;
    leftArm.rotation.z = -0.42 + swing * 0.2;
    rightArm.rotation.z = 0.42 + swing * 0.2;
    leftLeg.rotation.x = swing * 0.18;
    rightLeg.rotation.x = -swing * 0.18;
  } else if (offering) {
    leftArm.rotation.x = -1.05 + swing * 0.08;
    rightArm.rotation.x = -1.05 - swing * 0.08;
  } else if (carrying) {
    leftArm.rotation.x = -0.85;
    rightArm.rotation.x = -swing * 0.4;
    leftLeg.rotation.x = -swing * 0.5;
    rightLeg.rotation.x = swing * 0.5;
  } else if (sitting) {
    leftLeg.rotation.x = -1.35;
    rightLeg.rotation.x = -1.35;
    leftArm.rotation.x = -0.45 + swing * 0.04;
    rightArm.rotation.x = -0.45 - swing * 0.04;
  } else if (playingInstrument) {
    leftArm.rotation.x = -0.95 + Math.max(0, swing) * 0.35;
    rightArm.rotation.x = -0.95 + Math.max(0, -swing) * 0.35;
    leftArm.rotation.z = -0.22;
    rightArm.rotation.z = 0.22;
  } else if (observing) {
    leftArm.rotation.x = -0.55;
    rightArm.rotation.x = -0.55;
    leftArm.rotation.z = 0.18;
    rightArm.rotation.z = -0.18;
  }
  if (dancing || sitting) {
    human.rotation.set(0, 0, 0);
  } else {
    const amplitude = walking || carrying ? 0.035 : playingInstrument ? 0.025 : 0.012;
    human.userData.motionQuaternion.setFromAxisAngle(offering || observing ? X_AXIS : Z_AXIS, swing * amplitude);
    human.quaternion.copy(human.userData.baseQuaternion).multiply(human.userData.motionQuaternion);
  }
}
