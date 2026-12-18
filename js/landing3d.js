// Low-poly 3D landing: faceted snow, a few snowy spruces at the frame edges, a board with two bindings that slides in along a curve and leaves a groove,
// and a board that morphs to the style the dial points at. three.js, units in cm.
// World: the board rests at the origin. The camera is placed so the origin lands on the
// layout slot (#lboard) and the board spans the slot width.
import * as THREE from "three";

const SNOW = "#f4f8fd";
const BOARD_EDGE = "#0c111d"; // blue-black sidewall under the black top
const TILT = THREE.MathUtils.degToRad(56); // camera looks down at 56 degrees
const FOV = 28;
const T = 1.4; // board thickness, a little thicker than real so it reads
const EXP = 2.3; // nose and tail roundness
const CELL = 22; // terrain cell size
const REST_YAW = THREE.MathUtils.degToRad(10);

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };

// dunes like the photo: long diagonal ridges and two soft mounds, flat around the board
function hBase(x, z) {
  const r = Math.hypot(x / 230, z / 150);
  const amp = 0.25 + 0.75 * smooth(0.7, 2.2, r);
  const ridges = Math.sin(x * 0.011 + z * 0.006 + Math.sin(z * 0.004) * 1.6) * 9 + Math.sin(x * 0.027 - z * 0.019 + 1.3) * 3.2;
  const mounds = 34 * Math.exp(-(((x - 430) / 260) ** 2 + ((z + 330) / 200) ** 2)) + 24 * Math.exp(-(((x + 560) / 240) ** 2 + ((z - 260) / 220) ** 2));
  return amp * ridges + mounds;
}

function halfWidth(p, x) {
  const xN = p.L / 2, xT = -p.L / 2, cN = xN - p.nt, cT = xT + p.tt;
  const hn = p.nw / 2, ht = p.tw / 2, hw = p.ww / 2, mx = (cN + cT) / 2;
  if (x >= cN) { const u = Math.min(1, (x - cN) / p.nt); return hn * Math.pow(Math.max(0, 1 - Math.pow(u, EXP)), 1 / EXP); }
  if (x <= cT) { const u = Math.min(1, (cT - x) / p.tt); return ht * Math.pow(Math.max(0, 1 - Math.pow(u, EXP)), 1 / EXP); }
  const a = ((x - mx) * (x - cN)) / ((cT - mx) * (cT - cN));
  const b = ((x - cT) * (x - cN)) / ((mx - cT) * (mx - cN));
  const c = ((x - cT) * (x - mx)) / ((cN - cT) * (cN - mx));
  return ht * a + hw * b + hn * c; // sidecut through the waist
}
function lift(p, x) {
  const cN = p.L / 2 - p.nt, cT = -p.L / 2 + p.tt;
  const kn = 7, kt = 7 * Math.sqrt(p.tt / p.nt);
  if (x > cN) return kn * ((x - cN) / p.nt) ** 2;
  if (x < cT) return kt * ((cT - x) / p.tt) ** 2;
  return 0;
}

// a low-poly board: stations along the length, top, bottom and both sides. X = nose, Y = up, Z = width
function boardGeometry(p) {
  const cN = p.L / 2 - p.nt, cT = -p.L / 2 + p.tt;
  const tipU = [1, 0.93, 0.8, 0.6, 0.35];
  const xs = [];
  tipU.forEach((u) => xs.push(cT - u * p.tt));
  for (let i = 0; i <= 8; i++) xs.push(cT + ((cN - cT) * i) / 8);
  [...tipU].reverse().forEach((u) => xs.push(cN + u * p.nt));
  const st = xs.map((x) => ({ x, w: halfWidth(p, x), y: lift(p, x) }));
  const top = [], rest = [];
  const v = (arr, x, y, z) => arr.push(x, y, z);
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i], b = st[i + 1];
    // top (normal up): far(-z) a, near(+z) a, near b / far a, near b, far b
    v(top, a.x, a.y + T, -a.w); v(top, a.x, a.y + T, a.w); v(top, b.x, b.y + T, b.w);
    v(top, a.x, a.y + T, -a.w); v(top, b.x, b.y + T, b.w); v(top, b.x, b.y + T, -b.w);
    // bottom
    v(rest, a.x, a.y, -a.w); v(rest, b.x, b.y, b.w); v(rest, a.x, a.y, a.w);
    v(rest, a.x, a.y, -a.w); v(rest, b.x, b.y, -b.w); v(rest, b.x, b.y, b.w);
    // sides
    for (const s of [-1, 1]) {
      v(rest, a.x, a.y, s * a.w); v(rest, a.x, a.y + T, s * a.w); v(rest, b.x, b.y + T, s * b.w);
      v(rest, a.x, a.y, s * a.w); v(rest, b.x, b.y + T, s * b.w); v(rest, b.x, b.y, s * b.w);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...top, ...rest], 3));
  const half = Math.max(p.nw, p.tw) / 2, uv = new Float32Array(((top.length + rest.length) / 3) * 2);
  for (let i = 0; i < top.length / 3; i++) { uv[i * 2] = (top[i * 3] + p.L / 2) / p.L; uv[i * 2 + 1] = (top[i * 3 + 2] / half + 1) / 2; }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.addGroup(0, top.length / 3, 0);
  g.addGroup(top.length / 3, rest.length / 3, 1);
  g.computeVertexNormals();
  return g;
}

// merge [geometry, matrix] pairs into one flat-shaded geometry (one draw call per material)
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
function mergeParts(parts) {
  const pos = [];
  for (const [g, m] of parts) {
    const n = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m);
    const a = n.attributes.position.array;
    for (let i = 0; i < a.length; i++) pos.push(a[i]);
    n.dispose(); g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.computeVertexNormals();
  return out;
}

// a low-poly strap binding, fifth round: white frame (base, walls, heel cup) so it reads on the black board, black
// highback with a white stripe, black straps with a white ankle pad and toe cap, a gray footbed and metal hardware
// (base disc screws, ratchets, ladder straps).
// Local axes: X across the foot, Z from heel (-) to toe (+), Y up. Units cm.
function bindingGeos() {
  const W = 6.6, HEEL = -6, HR = 6.8;
  const plate = new THREE.Shape();
  const outline = [[-W + 2, 11], [W - 2, 11], [W, 9]];
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; outline.push([W * Math.cos(a), HEEL - HR * Math.sin(a)]); }
  outline.push([-W, 9]);
  outline.forEach(([x, zc], i) => (i ? plate.lineTo(x, -zc) : plate.moveTo(x, -zc)));
  const base = new THREE.ExtrudeGeometry(plate, { depth: 1.4, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.25, bevelSegments: 1, curveSegments: 1 }).rotateX(-Math.PI / 2);
  // side walls with a cut-out window, so the frame reads as a frame and not a block
  const wallShape = new THREE.Shape();
  [[9, 0], [9, 1.8], [1, 3.2], [-5, 7.8], [-8.4, 7.8], [-8.4, 0]].forEach(([zc, y], i) => (i ? wallShape.lineTo(-zc, y) : wallShape.moveTo(-zc, y)));
  const hole = new THREE.Path();
  [[4.5, 1.2], [0, 2.4], [-4, 5.2], [-6.2, 5.2], [-6.2, 1.2]].forEach(([zc, y], i) => (i ? hole.lineTo(-zc, y) : hole.moveTo(-zc, y)));
  wallShape.holes.push(hole);
  const wall = () => new THREE.ExtrudeGeometry(wallShape, { depth: 1.0, bevelEnabled: false }).rotateY(Math.PI / 2);
  const cup = new THREE.CylinderGeometry(HR + 0.5, HR + 0.5, 7.6, 10, 1, true, Math.PI / 2, Math.PI);
  const high = new THREE.CylinderGeometry(6.6, 7.6, 23, 9, 1, true, Math.PI / 2 + 0.3, Math.PI - 0.6).translate(0, 11.5, 0);
  const stripe = new THREE.CylinderGeometry(6.5, 7.08, 13, 9, 1, true, Math.PI - 0.32, 0.64).translate(0, 14, 0); // just inside the shell, on the side the camera sees
  const rib = () => new THREE.BoxGeometry(0.9, 15, 0.9).translate(0, 9.5, 0);
  const HL = 0.17; // highback forward lean
  const disc = new THREE.CylinderGeometry(5.4, 5.6, 0.7, 12);
  const screws = [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]].map(([x, z]) => [new THREE.CylinderGeometry(0.55, 0.55, 0.5, 6), M(x, 2.1, z + 1)]);
  const ankle = new THREE.TorusGeometry(7.7, 1.35, 5, 12, Math.PI);
  const anklePad = new THREE.TorusGeometry(7.5, 1.0, 4, 12, Math.PI);
  const toe = new THREE.TorusGeometry(6.9, 0.95, 4, 10, Math.PI);
  const toeCap = new THREE.TorusGeometry(6.95, 1.05, 4, 6, Math.PI * 0.42);
  // ladder: a thin strip with small teeth, runs from the inside of the strap down to the ratchet
  const ladder = (len) => {
    const parts = [[new THREE.BoxGeometry(0.4, len, 1.3), M()]];
    for (let i = 0; i < 4; i++) parts.push([new THREE.BoxGeometry(0.7, 0.35, 1.3), M(0.2, -len / 2 + 0.8 + i * (len - 1.6) / 3, 0)]);
    return parts;
  };
  const place = (parts, m) => parts.map(([g, pm]) => [g, m.clone().multiply(pm)]);
  const ratchet = (m) => place([
    [new THREE.BoxGeometry(1.1, 2.6, 2.4), M()],
    [new THREE.BoxGeometry(0.5, 0.6, 3.6), M(0.6, 1.1, 0.5, 0.25)], // the lever
  ], m);
  return {
    black: mergeParts([
      [high, M(0, 2.6, HEEL - 0.4, HL)],
      [rib(), M(-2.4, 2.6, HEEL - 0.4, HL).multiply(M(0, 0, -7.55))], [rib(), M(2.4, 2.6, HEEL - 0.4, HL).multiply(M(0, 0, -7.55))],
      [new THREE.BoxGeometry(3.2, 2.2, 1.4), M(0, 4.2, HEEL - 7.9, HL)], // forward lean adjuster
      [ankle, M(0, 4.5, -1.8, -0.3, 0, 0, 1, 0.74, 1.58)],
      [toe, M(0, 1.9, 8.4, 0.55, 0, 0, 1, 0.5, 1.25)],
    ]),
    white: mergeParts([
      [base, M()], [wall(), M(W - 0.55)], [wall(), M(-W - 0.45)], [cup, M(0, 3.8, HEEL)], [disc, M(0, 1.6, 1)],
      [anklePad, M(0, 4.3, -1.8, -0.3, 0, 0, 1, 0.7, 2.7)], // wider than the strap, so a white rim shows on both edges
      [stripe, M(0, 2.6, HEEL - 0.4, HL)],
      [toeCap, M(0, 1.95, 8.4, 0.55, 0, 0, 1, 0.52, 1.27).multiply(M(0, 0, 0, 0, 0, Math.PI * 0.29))],
    ]),
    pad: mergeParts([
      [new THREE.BoxGeometry(11.2, 0.4, 15), M(0, 1.9, 1.8)],
      [new THREE.BoxGeometry(10.4, 0.9, 4.2), M(0, 2.3, 8.6, -0.12)], // toe ramp
    ]),
    metal: mergeParts([
      ...screws,
      ...ratchet(M(W + 1.4, 4.8, -1.8, 0, 0, -0.35)),
      ...ratchet(M(W + 0.9, 2.3, 8.4, 0, 0, -0.5, 0.8, 0.8, 0.8)),
      ...place(ladder(4.2), M(-W - 1.2, 3.6, -1.6, 0, 0, 0.3)),
      ...place(ladder(3.2), M(-W - 0.9, 2.0, 8.4, 0, 0, 0.45)),
    ]),
  };
}

// snowy low-poly deciduous trees (Sehyun's reference, fifth round): bent brown trunks and branches carrying round
// canopies of snow, white on top with an olive underside. Three kinds: a big round tree, a tall branched one and a
// small bush-like one. Each kind is one geometry with per-face colors, so all trees cost three draw calls.
const C_SNOW = new THREE.Color(1.16, 1.18, 1.21) /* above 1 so the snow tops read bright white */, C_UNDER = new THREE.Color("#6f6b3e"), C_BARK = new THREE.Color("#6a4a37");
function limb(a, b, r0, r1, sides = 5) { // a tapered cylinder from point a to point b
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1).translate(0, len / 2, 0);
  const m = new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
  return [g, m];
}
function canopy(r, seed) { // a lumpy snow ball, a little flattened, the underside pulled up flat
  const g = new THREE.IcosahedronGeometry(r, 1), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
    const k = 1 + (hash(x * 0.13 + seed, z * 0.17 + y * 0.11 - seed) - 0.5) * 0.28; // same point, same jitter, so no cracks
    a.setXYZ(i, x * k, Math.max(y * k * 0.8, -r * 0.34), z * k);
  }
  g.userData.canopy = true;
  return g;
}
function mergeColored(parts) { // [geometry, matrix, color or "canopy"], per-face colors
  const pos = [], col = [], n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), v = [0, 1, 2].map(() => new THREE.Vector3());
  for (const [g, m, c] of parts) {
    const ng = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m), a = ng.attributes.position.array;
    for (let i = 0; i < a.length; i += 9) {
      for (let j = 0; j < 3; j++) v[j].fromArray(a, i + j * 3);
      n.crossVectors(e1.subVectors(v[1], v[0]), e2.subVectors(v[2], v[0])).normalize();
      let cc = c;
      if (c === "canopy") { cc = n.y < 0.02 ? C_UNDER : C_SNOW.clone().multiplyScalar(0.96 + hash(v[0].x, v[0].z) * 0.04); }
      for (let j = 0; j < 9; j++) pos.push(a[i + j]);
      for (let j = 0; j < 3; j++) col.push(cc.r, cc.g, cc.b);
    }
    ng.dispose(); g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function treeGeos() {
  // [R footprint radius, H height] per kind, used for placement
  const dims = [{ R: 48, H: 152 }, { R: 42, H: 150 }, { R: 34, H: 78 }];
  // A: a big round canopy on a thick bent trunk
  const trunkA = [V(0, 0, 0), V(6, 30, 2), V(-5, 64, -2), V(2, 98, 0)];
  const A = [];
  for (let i = 0; i < 3; i++) A.push([...limb(trunkA[i], trunkA[i + 1], 9 - i * 2, 7 - i * 2, 6), C_BARK]);
  A.push([...limb(V(-5, 62, -2), V(-28, 92, 6), 3, 1.6), C_BARK], [...limb(V(4, 80, 1), V(24, 104, -4), 2.6, 1.4), C_BARK]);
  A.push([canopy(40, 1), M(0, 124, 0, 0, 0, 0, 1, 0.8, 1), "canopy"], [canopy(17, 2), M(-30, 100, 6), "canopy"], [canopy(15, 4), M(26, 110, -4), "canopy"]);
  // B: a tall thin trunk with side branches, each ending in a small snow ball
  const B = [[...limb(V(0, 0, 0), V(2, 70, 0), 4, 3), C_BARK], [...limb(V(2, 70, 0), V(-2, 126, 1), 3, 1.8), C_BARK]];
  const twigs = [[36, -1, 26, 15], [58, 1, 24, 13], [84, -1, 22, 14], [104, 1, 18, 12]];
  twigs.forEach(([y, side, len, r], i) => {
    const end = V(side * len, y + 16, (i % 2 ? 1 : -1) * 8);
    B.push([...limb(V(0.6, y, 0), end, 1.9, 1.1, 4), C_BARK]);
    B.push([canopy(r, 3 + i), M(end.x, end.y + r * 0.45, end.z), "canopy"]);
  });
  B.push([canopy(19, 9), M(-2, 136, 1), "canopy"]);
  // C: a short trunk that splits in two, a cluster of snow balls
  const C = [[...limb(V(0, 0, 0), V(2, 24, 0), 4.6, 3.6), C_BARK],
    [...limb(V(2, 24, 0), V(-14, 46, 4), 2.6, 1.6, 4), C_BARK], [...limb(V(2, 24, 0), V(16, 44, -3), 2.6, 1.6, 4), C_BARK]];
  C.push([canopy(20, 11), M(-15, 56, 4), "canopy"], [canopy(17, 12), M(17, 52, -3), "canopy"], [canopy(13, 13), M(2, 66, -1), "canopy"]);
  return { geos: [A, B, C].map(mergeColored), dims };
}

// the board top graphic (Sehyun's reference, fifth round): a black top with a faint blue cast and a marbled
// wedge that is wide at the tail and narrows to a fine point toward the nose. Painted once on a canvas, no image file.
// U runs tail to nose, V across the board.
function boardTexture(maxAniso) {
  const W = 1400, H = 256, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d"), rnd = rng(11);
  // blue-black base with a soft cool sheen along the middle
  g.fillStyle = "#0f121a"; g.fillRect(0, 0, W, H);
  const sheen = g.createLinearGradient(0, 0, 0, H);
  sheen.addColorStop(0, "rgba(28,40,70,0)"); sheen.addColorStop(0.5, "rgba(34,50,92,.38)"); sheen.addColorStop(1, "rgba(28,40,70,0)");
  g.fillStyle = sheen; g.fillRect(0, 0, W, H);
  // the wedge: from the tail edge (wide) to a point at 76% of the length
  const tipX = W * 0.76, baseHalf = H * 0.24, cy = H / 2;
  g.save();
  g.beginPath(); g.moveTo(-4, cy - baseHalf); g.lineTo(tipX, cy); g.lineTo(-4, cy + baseHalf); g.closePath(); g.clip();
  g.fillStyle = "#53638e"; g.fillRect(0, 0, tipX, H);
  // marble: long soft swirls in white, ice blue, slate and navy, blurred into each other
  const cols = ["#f4f6fb", "#c9d4ea", "#8d9cc4", "#56669a", "#27345e", "#151d38"];
  g.filter = "blur(3px)";
  for (let i = 0; i < 150; i++) {
    const x = rnd() * tipX, y = cy + (rnd() - 0.5) * baseHalf * 2.2, len = 60 + rnd() * 180, amp = 8 + rnd() * 26;
    g.strokeStyle = cols[Math.floor(rnd() * cols.length)];
    g.globalAlpha = 0.35 + rnd() * 0.5;
    g.lineWidth = 3 + rnd() * 14;
    g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y);
    g.bezierCurveTo(x + len * 0.3, y - amp, x + len * 0.6, y + amp, x + len, y + (rnd() - 0.5) * amp);
    g.stroke();
  }
  g.filter = "none"; g.globalAlpha = 1;
  // a few crisp white veins on top
  for (let i = 0; i < 26; i++) {
    const x = rnd() * tipX * 0.9, y = cy + (rnd() - 0.5) * baseHalf * 1.8, len = 40 + rnd() * 120;
    g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 0.8 + rnd() * 1.6;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len / 2, y + (rnd() - 0.5) * 30, x + len, y + (rnd() - 0.5) * 20); g.stroke();
  }
  g.restore();
  // the point carries on as a hairline toward the nose
  const hair = g.createLinearGradient(tipX - 40, 0, W * 0.86, 0);
  hair.addColorStop(0, "rgba(220,228,244,.9)"); hair.addColorStop(1, "rgba(220,228,244,0)");
  g.strokeStyle = hair; g.lineWidth = 1.6; g.beginPath(); g.moveTo(tipX - 40, cy); g.lineTo(W * 0.86, cy); g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- the Card scene (note 98): a wooden sign with the rider painted on it at their real height ----------
// a lumpy snow pile or cap: a jittered icosahedron squashed by s, its underside cut flat
function lump(r, [sx, sy, sz], seed) {
  const g = new THREE.IcosahedronGeometry(r, 1), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
    const k = 1 + (hash(x * 0.21 + seed, z * 0.17 + y * 0.13 - seed) - 0.5) * 0.3; // same point, same jitter, no cracks
    a.setXYZ(i, x * k * sx, Math.max(y * k, -r * 0.15) * sy, z * k * sz);
  }
  g.computeVertexNormals();
  return g;
}
// a low-poly peak, base radius 1 and height 1 with its foot at y 0: a cone whose sides curve in toward the top
// (real peaks steepen near the summit) and jitter by position, so the seam and the apex stay closed like lump()
function peakGeo(seed, segs) {
  const g = new THREE.ConeGeometry(1, 1, segs, 4, true), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    let x = a.getX(i), y = a.getY(i) + 0.5, z = a.getZ(i);
    if (y < 0.999) {
      const f = Math.pow(1 - y, 0.6), j = hash(x * 3.1 + seed, z * 2.7 - y * 1.9 + seed), j2 = hash(z * 4.3 - seed, x * 1.7 + y * 2.3);
      x *= f * (1 + (j - 0.5) * 0.36); z *= f * (1 + (j - 0.5) * 0.36);
      if (y > 0.001) y = Math.min(0.97, y + (j2 - 0.5) * 0.12);
    }
    a.setXYZ(i, x, y, z);
  }
  return g.toNonIndexed();
}
// the sign: three planks, 80 cm wide, standing 229 to 236 cm out of the snow and 16 cm into it. Its front is one canvas
// (5 px per cm) that spans the planks, so the painting runs across the gaps like paint on a real fence
const SIGN = { W: 80, gap: 1.2, H: [229, 236, 231], bury: 16, T: 3.6, PX: 5 };
SIGN.top = Math.max(...SIGN.H);
SIGN.pw = (SIGN.W - SIGN.gap * 2) / 3;
function paintWood() {
  const { W, PX, top, bury, pw, gap } = SIGN, c = document.createElement("canvas");
  c.width = W * PX; c.height = (top + bury) * PX;
  const g = c.getContext("2d"), rnd = rng(23);
  ["#b07f55", "#a5744b", "#b38459"].forEach((base, i) => {
    const x0 = i * (pw + gap) * PX, w = pw * PX;
    g.save(); g.beginPath(); g.rect(x0, 0, w, c.height); g.clip();
    g.fillStyle = base; g.fillRect(x0, 0, w, c.height);
    // grain: long wavy streaks down the plank, darker and lighter than the base
    for (let k = 0; k < 46; k++) {
      const x = x0 + rnd() * w, amp = 1 + rnd() * 3, f = 0.004 + rnd() * 0.01, ph = rnd() * 6;
      g.strokeStyle = rnd() < 0.7 ? `rgba(84,50,26,${0.12 + rnd() * 0.22})` : `rgba(255,228,196,${0.08 + rnd() * 0.12})`;
      g.lineWidth = 0.6 + rnd() * 2.4;
      g.beginPath();
      for (let y = 0; y <= c.height; y += 12) { const xx = x + Math.sin(y * f + ph) * amp; y ? g.lineTo(xx, y) : g.moveTo(xx, y); }
      g.stroke();
    }
    // a knot or two, with the grain bending round it
    for (let k = 0; k < 2; k++) {
      const kx = x0 + w * (0.25 + rnd() * 0.5), ky = c.height * (0.12 + rnd() * 0.7), r = 6 + rnd() * 6;
      for (let j = 4; j >= 1; j--) {
        g.strokeStyle = `rgba(74,42,20,${0.12 + j * 0.06})`; g.lineWidth = 1.2;
        g.beginPath(); g.ellipse(kx, ky, r * j * 0.55, r * j * 1.3, 0, 0, Math.PI * 2); g.stroke();
      }
      g.fillStyle = "rgba(70,40,18,.55)"; g.beginPath(); g.ellipse(kx, ky, r * 0.45, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    // darker plank edges, so each board reads as its own
    const e = g.createLinearGradient(x0, 0, x0 + w, 0);
    e.addColorStop(0, "rgba(60,34,16,.38)"); e.addColorStop(0.06, "rgba(60,34,16,0)"); e.addColorStop(0.94, "rgba(60,34,16,0)"); e.addColorStop(1, "rgba(60,34,16,.38)");
    g.fillStyle = e; g.fillRect(x0, 0, w, c.height);
    g.restore();
  });
  return c;
}
// the rider, front view, painted at height h (cm) with the feet on the snow line. Black helmet, light blue goggles, a black
// jacket with a white front panel, black pants and gloves, dark boots (the rider of the style loops, CLAUDE.md Dec 12).
// The face is a plain cream like a sign painter's figure. Chin at 0.86 h and the nose tip at 0.92 h, the rule's two marks
function drawRider(g, h) {
  const P = (f) => f * h;
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(P(x), P(y)) : g.moveTo(P(x), P(y)))); g.closePath(); g.fillStyle = fill; g.fill(); };
  const box = (x0, y0, x1, y1, r, fill) => { g.beginPath(); if (g.roundRect) g.roundRect(P(x0), P(y0), P(x1 - x0), P(y1 - y0), P(r)); else g.rect(P(x0), P(y0), P(x1 - x0), P(y1 - y0)); g.fillStyle = fill; g.fill(); };
  // boots, then the pants cuffs over their tops
  for (const s of [-1, 1]) {
    box(s * 0.085 - 0.0375, 0, s * 0.085 + 0.0375, 0.075, 0.018, "#30353d");
    box(s * 0.085 - 0.0375, 0, s * 0.085 + 0.0375, 0.012, 0.006, "#5d6470");
    box(s * 0.085 - 0.03, 0.04, s * 0.085 + 0.03, 0.047, 0.003, "#454b55");
  }
  for (const s of [-1, 1]) poly([[s * 0.108, 0.5], [s * 0.008, 0.47], [s * 0.034, 0.27], [s * 0.04, 0.05], [s * 0.135, 0.05], [s * 0.126, 0.27]].map(([x, y]) => [x, y]), "#1f2228");
  // jacket, sleeves, gloves
  poly([[-0.132, 0.46], [0.132, 0.46], [0.128, 0.7], [0.118, 0.795], [0.085, 0.822], [0.045, 0.836], [-0.045, 0.836], [-0.085, 0.822], [-0.118, 0.795], [-0.128, 0.7]], "#1b1e24");
  poly([[-0.04, 0.463], [0.04, 0.463], [0.036, 0.832], [-0.036, 0.832]], "#eef1f5");
  box(-0.002, 0.47, 0.002, 0.83, 0.001, "#a3abb7");
  for (const s of [-1, 1]) {
    poly([[s * 0.122, 0.805], [s * 0.152, 0.64], [s * 0.16, 0.5], [s * 0.112, 0.5], [s * 0.11, 0.64], [s * 0.094, 0.765]], "#2b2f37");
    box(s * 0.136 - 0.026, 0.425, s * 0.136 + 0.026, 0.508, 0.018, "#121418");
  }
  box(-0.05, 0.8, 0.05, 0.862, 0.014, "#1b1e24"); // high collar
  // head: the face, the nose tip at 0.92, then the helmet and the goggles over it
  box(-0.0425, 0.856, 0.0425, 0.935, 0.03, "#ecdcc4");
  g.strokeStyle = "#b39676"; g.lineWidth = P(0.006); g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); g.moveTo(P(0.002), P(0.934)); g.lineTo(P(0.009), P(0.921)); g.lineTo(P(-0.005), P(0.92)); g.stroke();
  // a plain smile under the goggles, corners up (y runs up here), note 101
  g.strokeStyle = "#7a5640"; g.lineWidth = P(0.0065);
  g.beginPath(); g.moveTo(P(-0.017), P(0.889)); g.quadraticCurveTo(0, P(0.869), P(0.017), P(0.889)); g.stroke();
  g.beginPath(); g.ellipse(0, P(0.928), P(0.061), P(0.072), 0, 0, Math.PI); g.closePath(); g.fillStyle = "#16181c"; g.fill();
  box(-0.063, 0.921, 0.063, 0.936, 0.004, "#16181c");
  g.strokeStyle = "rgba(255,255,255,.16)"; g.lineWidth = P(0.006);
  g.beginPath(); g.ellipse(0, P(0.93), P(0.046), P(0.056), 0, Math.PI * 0.58, Math.PI * 0.86); g.stroke();
  box(-0.057, 0.921, 0.057, 0.957, 0.013, "#f2f4f7");
  const lens = g.createLinearGradient(0, P(0.951), 0, P(0.927));
  lens.addColorStop(0, "#d6efff"); lens.addColorStop(1, "#78bdec");
  box(-0.051, 0.926, 0.051, 0.952, 0.009, lens);
  g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = P(0.003);
  g.beginPath(); g.moveTo(P(-0.04), P(0.947)); g.lineTo(P(-0.018), P(0.947)); g.stroke();
}

export function createLanding3D({ parent, before, slot, params, reduced, avoid, onRender }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.04;
  const canvas = renderer.domElement;
  canvas.className = "l3d";
  canvas.setAttribute("aria-hidden", "true");
  parent.insertBefore(canvas, before || null);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SNOW);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 8000);

  // light: cool sky, warm low sun from the upper left so every facet catches a different tone
  scene.add(new THREE.HemisphereLight("#f4f8ff", "#a3b3cb", 1.55));
  const sun = new THREE.DirectionalLight("#fff4e6", 1.95);
  sun.position.set(-480, 330, -60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -520, right: 520, top: 520, bottom: -520, near: 10, far: 1800 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.8;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);

  // ---------- terrain ----------
  // The Card step looks across the snow at eye level (note 98), so the field runs far past what the landing ever
  // shows: x ±1606, z -2394 to 1610 (it was 1760 square around z -260). The extents are whole cells past the old
  // ones, so every old vertex keeps its place and jitter and the landing snow looks the same
  const SX = 1606 * 2, SZ = 4004, Z0 = -392;
  const plane = new THREE.PlaneGeometry(SX, SZ, Math.round(SX / CELL), Math.round(SZ / CELL));
  plane.rotateX(-Math.PI / 2);
  plane.translate(0, 0, Z0);
  const pp = plane.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    let x = pp.getX(i), z = pp.getZ(i);
    const edge = Math.abs(x) > SX / 2 - 1 || Math.abs(z - Z0) > SZ / 2 - 1;
    if (!edge) { x += (hash(x, z) - 0.5) * CELL * 0.5; z += (hash(z, x) - 0.5) * CELL * 0.5; }
    const near = smooth(80, 260, Math.hypot(x, z * 1.4));
    pp.setXYZ(i, x, hBase(x, z) + (hash(x * 1.3, z * 0.7) - 0.5) * (1.0 + 1.6 * near), z);
  }
  const terrainGeo = plane.toNonIndexed();
  plane.dispose();
  // a slightly different white per facet, like hand-painted low poly
  const tp = terrainGeo.attributes.position;
  const col = new Float32Array(tp.count * 3);
  for (let i = 0; i < tp.count; i += 3) {
    const k = 0.955 + hash(tp.getX(i) * 0.37, tp.getZ(i) * 0.53) * 0.045;
    for (let j = 0; j < 3; j++) { col[(i + j) * 3] = k; col[(i + j) * 3 + 1] = k; col[(i + j) * 3 + 2] = k; }
  }
  terrainGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ color: SNOW, vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // ---------- board ----------
  const topMat = new THREE.MeshStandardMaterial({ color: "#ffffff", map: boardTexture(renderer.capabilities.getMaxAnisotropy()), flatShading: true, roughness: 0.48, metalness: 0.04 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: BOARD_EDGE, flatShading: true, roughness: 0.7, side: THREE.DoubleSide });
  const board = new THREE.Group();
  board.rotation.order = "YZX";
  // deck: the board and its bindings inside the posed board group. It turns half a round for a goofy rider, so the nose
  // and the front binding swap sides on screen (the board pose on the snow, banks and slope stay on the outer group)
  const deck = new THREE.Group();
  board.add(deck);
  const boardMesh = new THREE.Mesh(boardGeometry(params), [topMat, edgeMat]);
  boardMesh.castShadow = true;
  boardMesh.receiveShadow = true;
  deck.add(boardMesh);
  // two bindings, highbacks on the far (heel) edge so the open side faces the camera
  const bg = bindingGeos();
  const bMats = {
    black: new THREE.MeshStandardMaterial({ color: "#16181c", flatShading: true, roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide }),
    white: new THREE.MeshStandardMaterial({ color: "#e9edf2", flatShading: true, roughness: 0.55, side: THREE.DoubleSide }),
    pad: new THREE.MeshStandardMaterial({ color: "#3a3f47", flatShading: true, roughness: 0.95 }),
    metal: new THREE.MeshStandardMaterial({ color: "#aeb4bc", flatShading: true, roughness: 0.3, metalness: 0.6 }),
  };
  const binds = [0, 1].map(() => {
    const g = new THREE.Group();
    for (const k in bMats) { const m = new THREE.Mesh(bg[k], bMats[k]); m.castShadow = true; g.add(m); }
    deck.add(g);
    return g;
  });
  scene.add(board);
  let P = { ...params };
  function setBoard(p) {
    boardMesh.geometry.dispose();
    boardMesh.geometry = boardGeometry(p);
    // front binding on the nose side, angles from the rules (positive turns the toe toward the nose).
    // gf 0 = regular, 1 = goofy. Goofy is regular mirrored end to end: the whole deck turns half a round (nose and front
    // foot go to the other side of the screen) and each binding is mirrored across the board (pi minus the angle), so the
    // highbacks stay on the far heel edge and the angles read as a mirror. A morph between the two spins the board around
    const gf = p.gf ?? 0;
    deck.rotation.y = Math.PI * gf;
    // mid-turn the board points at the camera and would run tall over the UI, so it shrinks a little while it turns
    // (to 0.6 at the halfway point, full size at 0 and 1. Dec 17: 0.32 read as too big a drop)
    deck.scale.setScalar(1 - 0.4 * Math.sin(Math.PI * gf));
    binds.forEach((g, i) => {
      const a = THREE.MathUtils.degToRad(i ? p.ba ?? -6 : p.fa ?? 15);
      g.position.set((i ? -1 : 1) * (p.st / 2) - p.set, T, 0);
      g.rotation.y = a * (1 - gf) + (Math.PI - a) * gf;
    });
  }
  setBoard(P);

  // ---------- trees ----------
  const tg = treeGeos(), MAXT = 5;
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });
  const trees = tg.geos.map((g) => {
    const m = new THREE.InstancedMesh(g, treeMat, MAXT);
    m.castShadow = true; m.count = 0; scene.add(m);
    return m;
  });

  // ---------- snow chips ----------
  const CHIPS = 70;
  const chips = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1.5), new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#dfe8f3", emissiveIntensity: 0.75, flatShading: true, roughness: 0.8 }), CHIPS);
  chips.castShadow = false;
  chips.frustumCulled = false;
  const chip = Array.from({ length: CHIPS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), e3 = new THREE.Euler();
  scene.add(chips);
  let chipNext = 0;
  function spawnChip(pos, dir, side, speed) {
    const c = chip[chipNext]; chipNext = (chipNext + 1) % CHIPS;
    c.life = 0.55 + Math.random() * 0.3;
    c.p.copy(pos);
    const out = side * (60 + Math.random() * 90) * Math.min(1, speed / 300);
    c.v.set(-dir.z * out + dir.x * (Math.random() - 0.7) * 60, 90 + Math.random() * 120, dir.x * out + dir.z * (Math.random() - 0.7) * 60);
    c.r = Math.random() * 6;
  }
  function stepChips(dt) {
    let any = false;
    for (let i = 0; i < CHIPS; i++) {
      const c = chip[i];
      if (c.life > 0) {
        c.life -= dt; any = true;
        c.v.y -= 700 * dt;
        c.p.addScaledVector(c.v, dt);
        const s = Math.max(0, Math.min(1, c.life * 2.2));
        e3.set(c.r + c.life * 9, c.r * 2 + c.life * 7, 0);
        m4.compose(c.p, q.setFromEuler(e3), sv.set(s, s, s));
      } else m4.compose(c.p, q, sv.set(0, 0, 0));
      chips.setMatrixAt(i, m4);
    }
    chips.instanceMatrix.needsUpdate = true;
    return any;
  }
  stepChips(0);

  // ---------- Card: eye level, the board planted in the snow beside a painted wooden sign (note 98) ----------
  // view.st blends it in (0 = the steps before, 1 = the Card). The camera drops to eye level, the sky and a fog to
  // the same pale blue come in, a row of snowy trees grows behind, the landing trees sink, the sign rises out of the
  // snow and the board stands up and plants its tail beside it. Sign and board share one snow line (Y0), so the
  // board's nose and the painted rider's chin and nose compare at true size
  const SKY_H = new THREE.Color("#e6edf5"), SKY_Z = new THREE.Color("#bccde2"), BG0 = new THREE.Color(SNOW);
  const SIGN_X = -44, BOARD_X = 56, EYE = 150;
  const Y0 = Math.max(hBase(SIGN_X, 0), hBase(BOARD_X, 0)) + 0.6;
  const SUN0 = sun.position.clone(), SUN1 = new THREE.Vector3(-380, 420, 520); // the sun swings in front so the sign's face is lit
  scene.fog = new THREE.Fog(SKY_H.clone(), 1e5, 1.2e5); // far off until the Card pulls it in
  const domeGeo = new THREE.SphereGeometry(6000, 32, 16);
  {
    const p = domeGeo.attributes.position, c = new Float32Array(p.count * 3), t = new THREE.Color();
    for (let i = 0; i < p.count; i++) { t.copy(SKY_H).lerp(SKY_Z, Math.pow(Math.max(0, p.getY(i) / 6000), 0.55)); c[i * 3] = t.r; c[i * 3 + 1] = t.g; c[i * 3 + 2] = t.b; }
    domeGeo.setAttribute("color", new THREE.BufferAttribute(c, 3));
  }
  const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true, opacity: 0 }));
  dome.renderOrder = -1; dome.frustumCulled = false; dome.visible = false;
  scene.add(dome);

  const woodCv = paintWood();
  const signCv = document.createElement("canvas");
  signCv.width = woodCv.width; signCv.height = woodCv.height;
  const signTex = new THREE.CanvasTexture(signCv);
  signTex.colorSpace = THREE.SRGBColorSpace;
  signTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const woodSide = new THREE.MeshStandardMaterial({ color: "#7d5536", flatShading: true, roughness: 0.85 });
  const woodFront = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.78 });
  const snowMat = new THREE.MeshStandardMaterial({ color: SNOW, flatShading: true, roughness: 0.92 });
  const stand = new THREE.Group();
  stand.visible = false;
  scene.add(stand);
  const sign = new THREE.Group();
  stand.add(sign);
  SIGN.H.forEach((h, i) => {
    const x0 = -SIGN.W / 2 + i * (SIGN.pw + SIGN.gap);
    const g = new THREE.BoxGeometry(SIGN.pw, h + SIGN.bury, SIGN.T).translate(x0 + SIGN.pw / 2, (h - SIGN.bury) / 2, 0);
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    for (let k = 0; k < pos.count; k++) if (nor.getZ(k) > 0.5) uv.setXY(k, (pos.getX(k) + SIGN.W / 2) / SIGN.W, (pos.getY(k) + SIGN.bury) / (SIGN.top + SIGN.bury));
    const m = new THREE.Mesh(g, [woodSide, woodSide, woodSide, woodSide, woodFront, woodSide]);
    m.castShadow = true; m.receiveShadow = true;
    const cap = new THREE.Mesh(lump(SIGN.pw * 0.56, [1, 0.34, 0.3], 20 + i), snowMat);
    cap.position.set(x0 + SIGN.pw / 2, h + 0.4, 0.3);
    cap.castShadow = true;
    sign.add(m, cap);
  });
  // low drifts where the sign and the board go into the snow. Both cover about 5 cm, so the comparison stays fair
  // (note 100) Each drift is the top of a taller lump whose middle sits 8 to 10 cm under the snow line, so its edge runs into
  // the snow at a gentle slope. The old flat lumps sat on the line with their widest rim in the air, a thin blade
  // with a dark underside at eye level
  const signMound = new THREE.Mesh(lump(32, [2.1, 0.48, 0.78], 31), snowMat);
  const boardMound = new THREE.Mesh(lump(21, [1.6, 0.64, 1.15], 37), snowMat);
  signMound.position.set(SIGN_X, Y0 - 10, 1.5);
  boardMound.position.set(BOARD_X, Y0 - 8, 1);
  signMound.receiveShadow = boardMound.receiveShadow = true;
  stand.add(signMound, boardMound);
  // paint the rider at their height, plus a tick every 10 cm (longer every 50) down the edge that faces the board
  let rider = { h: 175, chin: 0.86, nose: 0.92 }, painted = 0;
  function paintSign(r) {
    rider = { ...rider, ...r };
    if (rider.h === painted) return;
    painted = rider.h;
    const { W, PX, top } = SIGN, g = signCv.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, signCv.width, signCv.height);
    g.drawImage(woodCv, 0, 0);
    // the figure on its own layer: a cream outline like a sign painter's, then a little grain over the paint
    const f = document.createElement("canvas");
    f.width = signCv.width; f.height = signCv.height;
    const fg = f.getContext("2d");
    fg.setTransform(PX, 0, 0, -PX, (W / 2) * PX, top * PX); // cm, x from the middle, y up from the snow line
    drawRider(fg, rider.h);
    fg.setTransform(1, 0, 0, 1, 0, 0);
    fg.globalCompositeOperation = "source-atop";
    const rnd = rng(5);
    for (let k = 0; k < 70; k++) {
      const x = rnd() * f.width;
      fg.strokeStyle = rnd() < 0.6 ? "rgba(0,0,0,.14)" : "rgba(255,240,220,.08)"; fg.lineWidth = 0.6 + rnd() * 1.8;
      fg.beginPath(); fg.moveTo(x, 0); fg.bezierCurveTo(x + 4, f.height * 0.3, x - 4, f.height * 0.7, x + 2, f.height); fg.stroke();
    }
    g.filter = "drop-shadow(2px 0 0 #f1e6d3) drop-shadow(-2px 0 0 #f1e6d3) drop-shadow(0 2px 0 #f1e6d3) drop-shadow(0 -2px 0 #f1e6d3)";
    g.globalAlpha = 0.97;
    g.drawImage(f, 0, 0);
    g.filter = "none"; g.globalAlpha = 1;
    // height ticks along the right edge
    g.setTransform(PX, 0, 0, -PX, (W / 2) * PX, top * PX);
    g.strokeStyle = "rgba(247,238,224,.85)"; g.lineWidth = 0.6; g.lineCap = "butt";
    for (let y = 10; y < top - 4; y += 10) {
      const len = y % 50 ? 3 : 6;
      g.beginPath(); g.moveTo(W / 2 - 1.4 - len, y); g.lineTo(W / 2 - 1.4, y); g.stroke();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    signTex.needsUpdate = true;
  }
  paintSign({});

  // snowy trees behind in three rows, only to the left and right so the sign and the board stand against open snow
  // and sky. Sizes run from 0.55 to 2.6 so the rows do not read as copies. [x, z, kind, size, turn]
  const BACK = [
    [-235, -330, 2, 0.7, 0.4], [-430, -520, 0, 2.1, 1.2], [-540, -400, 1, 1.5, 2.0], [235, -420, 0, 1.6, 2.2], [335, -350, 2, 0.55, 0.9], [440, -520, 1, 2.4, 0.3],
    [-300, -700, 2, 0.9, 2.6], [-450, -900, 0, 2.6, 1.1], [-720, -820, 1, 1.9, 0.5], [-960, -980, 0, 1.4, 1.9],
    [285, -850, 1, 1.3, 1.6], [530, -760, 0, 2.2, 2.8], [780, -950, 2, 1.8, 0.2], [1020, -880, 0, 2.5, 1.3],
    [-640, -1250, 0, 1.2, 0.7], [-1180, -1200, 1, 2.0, 2.4], [660, -1300, 1, 1.0, 1.0], [1260, -1150, 0, 1.6, 0.5],
  ];
  const backTrees = tg.geos.map((g, k) => {
    const m = new THREE.InstancedMesh(g, treeMat, Math.max(1, BACK.filter((b) => b[2] === k).length));
    m.count = 0; m.visible = false; m.frustumCulled = false;
    scene.add(m);
    return m;
  });

  // far behind on the left: a pale ridge with a small chairlift running up it and riders on the chairs, so the
  // eye-level view reads as a ski hill. Boxes and lines only, and the Card fog keeps it faint
  const far = new THREE.Group();
  far.visible = false;
  stand.add(far);
  const farMats = [];
  const farMat = (color) => { const m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, transparent: true, opacity: 0 }); farMats.push(m); return m; };
  const ridge = new THREE.Mesh(lump(520, [1.6, 0.62, 0.85], 41), farMat("#b9c4d3")); // shaded snow, so it parts from the sky through the fog
  ridge.position.set(-880, Y0 - 14, -1750); // its right flank ends behind the sign, clear of the chin and nose lines
  far.add(ridge);
  ridge.updateMatrixWorld(true);
  // far behind on the right: one big mountain (note 100). It stands past the fog, so it carries its own haze in its
  // colours instead: blue-gray rock and snow above a ragged line, shaded per facet from the upper left, then pulled
  // toward the sky colour, more at the foot than at the summit, so it reads faint and its foot melts into the haze.
  // Unlit and fog off, so the sun and the fog do not wash it out. placeMountain() sets where and how big
  const MTN_Z = 4200;
  const mountain = new THREE.Group();
  {
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0 });
    farMats.push(mat);
    const ROCK = new THREE.Color("#8d9db3"), SNOWC = new THREE.Color("#f4f7fb"), LIGHT = new THREE.Vector3(-0.55, 0.62, 0.56).normalize();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), o = new THREE.Vector3(), t = new THREE.Color(), hz = new THREE.Color();
    // [seed, segments, x, z, width, height, depth, snow line]: the summit, a shoulder on the left, a low one on the right
    for (const [seed, segs, x, z, w, ht, d, line] of [[3, 9, 0, 0, 1, 1, 1, 0.5], [11, 8, -0.66, 0.2, 0.62, 0.6, 0.55, 0.42], [7, 7, 0.62, 0.12, 0.46, 0.4, 0.45, 0.4]]) {
      const g = peakGeo(seed, segs), p = g.attributes.position, col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
        n.subVectors(b, a).cross(o.subVectors(c, a)).normalize();
        o.addVectors(a, b).add(c).divideScalar(3);
        if (n.x * o.x + n.z * o.z < 0) n.negate(); // outward
        const cy = o.y * ht, snow = o.y > line + (hash(o.x * 9 + seed, o.z * 7) - 0.5) * 0.18;
        t.copy(snow ? SNOWC : ROCK).multiplyScalar((snow ? 0.74 : 0.78) + 0.3 * Math.max(0, n.dot(LIGHT)));
        hz.copy(SKY_H).lerp(SKY_Z, 0.35 * cy);
        t.lerp(hz, 0.88 - 0.5 * Math.pow(cy, 0.8));
        for (let v = 0; v < 3; v++) { col[(i + v) * 3] = t.r; col[(i + v) * 3 + 1] = t.g; col[(i + v) * 3 + 2] = t.b; }
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const m = new THREE.Mesh(g, mat);
      m.position.set(x, 0, z); m.scale.set(w, ht, d);
      m.frustumCulled = false;
      m.renderOrder = -0.5; // right after the sky dome, before the nearer far pieces
      mountain.add(m);
    }
  }
  far.add(mountain);
  // a big tree in the near left foreground (note 103): it stands between the camera and the sign, cut by the left
  // edge, so the eye-level view gets a front, a middle (sign and board) and a back (tree rows, lift, mountain).
  // placeFront() sets it from the framing the camera ends at, like the mountain, so it holds still while the camera
  // glides, keeps it clear of the sign, and leaves it out where there is no room left of the sign (phones)
  const front = new THREE.Mesh(tg.geos[0], treeMat);
  front.visible = false; front.frustumCulled = false;
  stand.add(front);
  const FRONT = { on: false, sc: 1, rot: 0.35 };
  const LIFT =[new THREE.Vector3(-250, 0, -1250), new THREE.Vector3(-760, 0, -1650)]; // up and to the left, out of the frame
  const liftDir = new THREE.Vector3().subVectors(LIFT[1], LIFT[0]).normalize(), liftSide = new THREE.Vector3(-liftDir.z, 0, liftDir.x);
  const groundAt = (() => {
    const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
    return (x, z) => { rc.set(o.set(x, 5000, z), down); const hit = rc.intersectObject(ridge)[0]; return Math.max(hit ? hit.point.y : -Infinity, hBase(x, z)); };
  })();
  const towerMat = farMat("#8f9aab"), chairMat = farMat("#8693a6"), riderMat = farMat("#5b6474");
  const cableMat = new THREE.LineBasicMaterial({ color: "#8f9aab", transparent: true, opacity: 0 });
  farMats.push(cableMat);
  const CABLE = 22; // half the gap between the up and the down cable
  const tops = [0, 0.33, 0.66, 1].map((t, i, all) => {
    const x = LIFT[0].x + (LIFT[1].x - LIFT[0].x) * t, z = LIFT[0].z + (LIFT[1].z - LIFT[0].z) * t;
    const g = groundAt(x, z), h = i === all.length - 1 ? 110 : 160;
    const post = new THREE.Mesh(new THREE.BoxGeometry(5, h + 12, 5), towerMat);
    post.position.set(x, g - 12 + (h + 12) / 2, z);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(CABLE * 2 + 10, 4, 4), towerMat);
    bar.position.set(x, g + h, z);
    bar.rotation.y = Math.atan2(-liftSide.z, liftSide.x);
    far.add(post, bar);
    return new THREE.Vector3(x, g + h, z);
  });
  // each cable sags a little between towers. Chairs ride the up cable away from the camera and come back empty
  function cable(side) {
    const pts = [];
    for (let i = 0; i < tops.length - 1; i++) {
      const a = tops[i], b = tops[i + 1], sag = a.distanceTo(b) * 0.03;
      for (let k = i ? 1 : 0; k <= 8; k++) {
        const t = k / 8;
        pts.push(new THREE.Vector3().lerpVectors(a, b, t).addScaledVector(liftSide, side * CABLE).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t)));
      }
    }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    far.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
    return { pts, cum, len: cum[cum.length - 1] };
  }
  const upC = cable(1), downC = cable(-1);
  function cableAt(c, u, out) {
    const L = c.len * u;
    let i = 1;
    while (i < c.cum.length - 1 && c.cum[i] < L) i++;
    return out.lerpVectors(c.pts[i - 1], c.pts[i], (L - c.cum[i - 1]) / (c.cum[i] - c.cum[i - 1] || 1));
  }
  // a chair: hanger, seat and back, with 0 to 2 riders seen from behind, each a body, a helmet and a board hanging down
  function chairGroup(riders) {
    const c = new THREE.Group();
    const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); c.add(b); return b; };
    box(1.6, 30, 1.6, chairMat, 0, -15, 0);
    box(32, 3, 11, chairMat, 0, -31, 1);
    box(32, 12, 2, chairMat, 0, -24, -5);
    for (let k = 0; k < riders; k++) {
      const x = riders === 1 ? 0 : k ? 8 : -8;
      box(10, 15, 8, riderMat, x, -21, 0);
      const head = new THREE.Mesh(new THREE.SphereGeometry(4.4, 8, 6), riderMat);
      head.position.set(x, -9.5, 0);
      c.add(head);
      box(6, 34, 1.4, riderMat, x + 2, -50, 8).rotation.z = 0.12;
    }
    c.rotation.y = Math.atan2(liftDir.x, liftDir.z); // riders face up the hill, the camera sees their backs
    far.add(c);
    return c;
  }
  const chairs = [[0.04, 2], [0.24, 1], [0.44, 2], [0.64, 0], [0.84, 1]].map(([u, n]) => ({ u, c: upC, g: chairGroup(n) }))
    .concat([0.14, 0.39, 0.64, 0.89].map((u) => { const g = chairGroup(0); g.rotation.y += Math.PI; return { u, c: downC, g, back: true }; }));
  const LIFT_SPEED = 28; // cm per second along the cable, about 40 s bottom to top
  function placeChairs(dt) {
    for (const ch of chairs) {
      ch.u = (ch.u + (dt * LIFT_SPEED) / ch.c.len) % 1;
      cableAt(ch.c, ch.back ? 1 - ch.u : ch.u, ch.g.position);
      ch.g.scale.setScalar(Math.max(0.001, Math.min(1, ch.u / 0.04, (1 - ch.u) / 0.04))); // grow in and out at the ends, no jump
    }
  }
  placeChairs(0);

  // a light snowfall: three thin layers of soft dots spread over what the camera sees, near flakes bigger and quicker
  // across the screen. Since note 103 it falls from the first landing frame through every step, not only the Card.
  // Kept out of the downloaded image, none with reduced motion. Each flake has a soft cool shadow just under it, so it still
  // reads over the white snow of the landing and the steps (on the Card sky the shadow melts into the blue)
  const flakeTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d");
    const sh = g.createRadialGradient(16, 19, 0, 16, 19, 13); // a soft cool shadow a little under the flake
    sh.addColorStop(0, "rgba(120,140,170,.42)"); sh.addColorStop(1, "rgba(120,140,170,0)");
    g.fillStyle = sh; g.fillRect(0, 0, 32, 32);
    const gr = g.createRadialGradient(16, 15, 0, 16, 15, 11);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.55, "rgba(255,255,255,.92)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  // depth in camera distances: far = past the board into the tree rows, near = between the camera and the sign.
  // land: the same layers before the Card. That camera looks down at the snow, which hides anything past the board,
  // so every layer stays between the camera and the ground there and slides over to its Card depth with view.st.
  // lpx: the flake size there. Over white snow a Card-size dot does not read, so the flakes start bigger
  const SNOWFALL = [{ n: 140, d: [0.95, 0], extra: 1300, land: [0.72, 0.97], px: 2.4, lpx: 4.2, o: 0.9 }, { n: 56, d: [0.55, 0.95], land: [0.48, 0.72], px: 3.6, lpx: 6.2, o: 0.9 }, { n: 20, d: [0.3, 0.55], land: [0.28, 0.48], px: 5.2, lpx: 8.6, o: 0.8 }].map((L) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(L.n * 3), 3));
    const mat = new THREE.PointsMaterial({ map: flakeTex, color: "#ffffff", size: L.px, sizeAttenuation: false, transparent: true, depthWrite: false, opacity: 0 });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.matrixAutoUpdate = false; pts.visible = false;
    scene.add(pts);
    const f = Array.from({ length: L.n }, () => ({ u: Math.random(), v: Math.random(), dn: Math.random(), sp: 22 + Math.random() * 22, ph: Math.random() * 6.28, sw: 4 + Math.random() * 8 }));
    return { ...L, pts, mat, f };
  });
  let snowT = 0;
  function placeSnow(dt) {
    snowT += dt;
    const k = view.h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2)), pr = renderer.getPixelRatio();
    for (const L of SNOWFALL) {
      const c = smooth(0.3, 1, view.st), lo0 = view.D * L.d[0], hi0 = L.extra ? view.D + L.extra : view.D * L.d[1];
      const lo = view.D * L.land[0] + (lo0 - view.D * L.land[0]) * c, hi = view.D * L.land[1] + (hi0 - view.D * L.land[1]) * c, a = L.pts.geometry.attributes.position;
      for (let i = 0; i < L.f.length; i++) {
        const p = L.f[i], d = lo + (hi - lo) * p.dn;
        p.v += (p.sp * dt * k) / (view.h * d); // the screen height at this depth is h * d / k cm
        if (p.v > 1) { p.v -= 1; p.u = Math.random(); }
        a.setXYZ(i, ((p.u * view.w - view.sx) * d) / k + Math.sin(snowT * 0.8 + p.ph) * p.sw, ((view.sy - p.v * view.h) * d) / k, -d);
      }
      a.needsUpdate = true;
      L.mat.size = (L.lpx + (L.px - L.lpx) * c) * pr;
      L.pts.matrix.copy(camera.matrixWorld);
      L.pts.matrixWorld.copy(camera.matrixWorld);
    }
  }
  // the scene keeps drawing from the first frame: the snow falls on every step (note 103) and on the Card the chairs
  // move. It fades in over the first 1.2 s so the landing does not open on a full sky of flakes
  let snowK = 0;
  function stepAmbient(dt) {
    if (reduced) return false;
    if (stand.visible) placeChairs(dt);
    snowK = Math.min(1, snowK + dt / 1.2);
    for (const L of SNOWFALL) { L.pts.visible = true; L.mat.opacity = L.o * snowK; }
    placeSnow(dt);
    return true;
  }

  // the board planted upright: nose up, top sheet toward the camera, turned a little toward the sign for depth.
  // A goofy deck is turned half a round inside the board group, so the group turns back the same half round
  const TURN = THREE.MathUtils.degToRad(-14);
  const qStand = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(TURN), 0, Math.cos(TURN)), new THREE.Vector3(Math.cos(TURN), 0, -Math.sin(TURN))));
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qG = new THREE.Quaternion(), pA = new THREE.Vector3(), pB = new THREE.Vector3();
  let plantK = 0;
  function standBoard() {
    const s = view.st, k = smooth(0.06, 0.86, s), kr = smooth(0.06, 0.7, s);
    pA.copy(board.position); qA.copy(board.quaternion);
    qB.copy(qStand).multiply(qG.setFromAxisAngle(UP, -Math.PI * (P.gf ?? 0)));
    pB.set(BOARD_X, Y0 + P.L / 2, 0); // the tail tip on the snow line
    board.position.lerpVectors(pA, pB, k);
    board.position.y += Math.sin(Math.PI * k) * 34; // a small hop, then the tail comes down into the snow
    board.quaternion.slerpQuaternions(qA, qB, kr);
    // the tail lands: a puff of snow (only on the way in)
    if (k >= 0.985 && plantK < 0.985 && !reduced) {
      const base = new THREE.Vector3(BOARD_X, Y0 + 3, 0), d = new THREE.Vector3();
      for (let i = 0; i < 24; i++) { const a = Math.random() * Math.PI * 2; d.set(Math.cos(a), 0, Math.sin(a)); spawnChip(base.clone().addScaledVector(d, 6 + Math.random() * 8), d, Math.random() < 0.5 ? -1 : 1, 220 + Math.random() * 160); }
    }
    plantK = k;
  }
  function standScene() {
    const s = view.st, on = s > 0.001, fk = smooth(0, 0.7, s);
    stand.visible = dome.visible = on;
    scene.background.copy(BG0).lerp(SKY_H, fk);
    dome.material.opacity = fk;
    // the fog starts a little past the sign and the board, wherever the camera stands (phones stand much farther
    // back), so they stay clear and only the field and the tree rows fade into the sky
    const fd = Math.max(fk, 0.02);
    scene.fog.near = (view.D + 250) / fd; scene.fog.far = (view.D + 2200) / fd;
    sun.position.lerpVectors(SUN0, SUN1, fk);
    sign.position.set(SIGN_X, Y0 - (1 - smooth(0.32, 0.88, s)) * (SIGN.top + 24), 0);
    signMound.scale.setScalar(Math.max(0.001, smooth(0.3, 0.7, s)));
    boardMound.scale.setScalar(Math.max(0.001, smooth(0.8, 0.97, s)));
    // trees: the landing ones sink, the backdrop grows in, one after another from the front row
    const sinkF = 1 - smooth(0, 0.35, s);
    for (const o of placed) { treeMatrix(o, o.sunk ? 0 : sinkF); trees[o.kind].setMatrixAt(o.idx, m4); }
    const n = [0, 0, 0];
    BACK.forEach(([x, z, kind, sc, rot], i) => {
      const gk = smooth(0.15 + i * 0.02, 0.6 + i * 0.02, s);
      m4.compose(tv.set(x, hBase(x, z) - 2, z), q.setFromEuler(e3.set(0, rot, 0)), sv.set(sc * gk, sc * gk * 0.96, sc * gk));
      backTrees[kind].setMatrixAt(n[kind]++, m4);
    });
    q.identity();
    backTrees.forEach((m, k) => { m.count = on ? n[k] : 0; m.visible = on; m.instanceMatrix.needsUpdate = true; });
    growFront();
    const ka = smooth(0.4, 0.95, s); // the ridge and the lift come in once the fog is thick enough to soften them
    farMats.forEach((m) => (m.opacity = ka));
    far.visible = ka > 0.001;
    trees.forEach((t) => (t.instanceMatrix.needsUpdate = true));
  }
  // what the Card frame holds: the sign with its snow caps, the board and the labels under both, fit in a screen rect
  // r.cap (phones, note 100): the px at the bottom of r kept for the YOU and BOARD captions. Then the fit is tight,
  // the sign's snow caps at r's top and the caption anchor (5 cm under the snow line) right above that band, so the
  // stand fills the stage between the nav and the sheet instead of sitting in a margin
  function standFit(r, h) {
    const k = h / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const left = SIGN_X - SIGN.W / 2 - 10, right = BOARD_X + 40;
    let f;
    if (r.cap) {
      const top = Y0 + SIGN.top + 8, bot = Y0 - 4, hh = r.height - r.cap;
      const D = Math.max(((top - bot) * k) / hh, ((right - left) * k) / (r.width * 0.9));
      const ly = (top + bot) / 2, tilt = Math.asin(THREE.MathUtils.clamp((EYE - ly) / D, -0.4, 0.4));
      f = { sx: r.left + r.width / 2, sy: r.top + hh / 2, D, ly, ft: tilt - TILT - view.tiltT, fy: -view.yawT };
    } else {
      const top = Y0 + SIGN.top + 12, bot = Y0 - 26;
      const D = Math.max(((top - bot) * k) / (r.height * 0.92), ((right - left) * k) / (r.width * 0.7));
      const ly = (top + bot) / 2, tilt = Math.asin(THREE.MathUtils.clamp((EYE - ly) / D, -0.4, 0.4));
      f = { sx: r.left + r.width / 2, sy: r.top + r.height / 2, D, ly, ft: tilt - TILT - view.tiltT, fy: -view.yawT };
    }
    placeMountain(r, h, f, k);
    return f;
  }
  // the mountain is placed from the framing the camera ends at, so it holds still in the world while the camera
  // glides in: its summit sits a little past the middle of the free stage right of the board, a twentieth of the stage
  // down from its top, and its size follows from that, so it reads the same behind the stand on a desktop, a phone
  // and in the PNG. The foot sits on the snow line far back, where the field has already faded into the sky
  function placeMountain(r, h, f, k) {
    const th = Math.asin(THREE.MathUtils.clamp((EYE - f.ly) / f.D, -0.4, 0.4)), camZ = Math.cos(th) * f.D, dz = camZ + MTN_Z;
    const boardR = f.sx + (k * (BOARD_X + 16)) / camZ, free = Math.max(40, r.left + r.width - boardR);
    const px = boardR + free * 0.55, py = r.top + r.height * 0.05;
    const peak = EYE + dz * Math.tan(Math.atan((f.sy - py) / k) - th), base = Y0 - 60, H = Math.max(200, peak - base);
    mountain.position.set(((px - f.sx) * dz) / k, base, -MTN_Z);
    mountain.scale.set(H * 1.5, H, H * 1.1);
    placeFront(r, h, f, k);
  }
  // the foreground tree: z of the way from the camera to the sign (FRONT_CFG). Its canopy's right edge stops gap px
  // left of the sign, and its size comes from one of two rules (mode): "top" puts the canopy top a share of the
  // screen height above the frame (the trunk then falls off the left edge), "edge" stands the trunk edge px from the
  // stage's left edge (the tree is then as big as the room up to the sign allows). Needs min px between the stage's
  // left edge and the sign, else it stays out
  const FRONT_EXT = (() => { // the tree's reach to the right and its height at scale 1, at its turn
    const p = tg.geos[0].attributes.position, c = Math.cos(FRONT.rot), sn = Math.sin(FRONT.rot);
    let right = 0, top = 0;
    for (let i = 0; i < p.count; i++) { right = Math.max(right, p.getX(i) * c + p.getZ(i) * sn); top = Math.max(top, p.getY(i)); }
    return { right, top };
  })();
  // picked (note 103): "edge" at 45%, the trunk 64 px past the left edge, 20 px from the sign. The trunk then runs off
  // the bottom left, the canopy fills the upper left under the logo row, and the tree reads about 1.8x the back rows
  const FRONT_CFG = { mode: "edge", z: 0.45, top: 0.03, edge: -64, gap: 20, min: 150 };
  function placeFront(r, h, f, k) {
    const C = FRONT_CFG;
    const th = Math.asin(THREE.MathUtils.clamp((EYE - f.ly) / f.D, -0.4, 0.4)), cs = Math.cos(th), sn = Math.sin(th), camZ = cs * f.D;
    const depth = (y, z) => -(y - EYE) * sn - (z - camZ) * cs;
    const signL = f.sx + (k * (SIGN_X - SIGN.W / 2 - 6)) / depth(Y0 + SIGN.top / 2, SIGN.T / 2);
    FRONT.on = signL - r.left >= C.min;
    if (!FRONT.on) return;
    const z = camZ * C.z, Z = z - camZ, a = (f.sy + h * C.top) / k; // target top: C.top of h above the frame's top (0)
    const topY = EYE + (Z * (sn - a * cs)) / (cs + a * sn); // the height whose screen y is the target top at this depth
    const R = signL - C.gap; // screen x the canopy must stay left of
    let x = -200, sc = 1;
    for (let i = 0; i < 4; i++) { // the ground under the trunk moves with x, so settle x and the size together
      const base = hBase(x, z) - 6, yR = base + 0.7 * FRONT_EXT.top * sc;
      if (C.mode === "top") {
        sc = Math.max(0.5, (topY - base) / FRONT_EXT.top);
        x = ((R - f.sx) * depth(yR, z)) / k - FRONT_EXT.right * sc;
      } else {
        const tx = r.left + C.edge, d = depth(yR, z);
        x = ((tx - f.sx) * d) / k;
        sc = Math.max(0.5, ((R - tx) * d) / (k * FRONT_EXT.right));
      }
    }
    front.position.set(x, hBase(x, z) - 6, z);
    FRONT.sc = sc;
    growFront();
  }
  function growFront() { // it grows in with the front row of the backdrop
    const g = smooth(0.1, 0.55, view.st) * FRONT.sc;
    front.visible = FRONT.on && g > 0.001;
    front.rotation.set(0, FRONT.rot, 0);
    front.scale.set(Math.max(0.001, g), Math.max(0.001, g * 0.96), Math.max(0.001, g));
  }

  // ---------- camera and layout ----------
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  // fy: a yaw on top of the style's (the Card turns the camera square to the sign), ly: the height the camera looks at,
  // st: the Card blend (see standScene)
  const view = { w: 1, h: 1, sx: 0.5, sy: 0.5, D: 400, ft: 0, ry: 0, fy: 0, ly: 0, st: 0, px: 0, py: 0, tx: 0, ty: 0, yaw: 0, tilt: 0, yawT: 0, tiltT: 0 };
  // the frame: where the board sits on screen and how wide it reads. The landing uses the board slot in the hero,
  // later steps hand in their own rect, and frame() glides the camera from one to the other (the same board, no cut)
  let slotRect = () => slot.getBoundingClientRect();
  let measureFn = (h) => measure(h); // the Card swaps in standFit
  function measure(h) {
    const r = slotRect();
    const span = Math.max(80, r.width * 0.94);
    return { sx: r.left + r.width / 2, sy: r.top + r.height / 2, D: (h * 157 * Math.cos(0.21)) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * span) };
  }
  function layout() {
    const w = parent.clientWidth || innerWidth, h = parent.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    view.w = w; view.h = h;
    const m = measureFn(h);
    if (anim.frame) Object.assign(anim.frame.to, m); // a glide is running: only move its end point
    else Object.assign(view, m);
    camera.aspect = w / h;
    placeCamera();
    if (view.st > 0) standScene(); // the Card's fog follows the camera distance, which a resize changes
  }
  function placeCamera() {
    const yaw = view.yaw + view.fy + view.px * 0.03, tilt = TILT + view.tilt + view.ft + view.py * 0.02;
    camera.position.set(Math.sin(yaw) * Math.cos(tilt) * view.D, view.ly + Math.sin(tilt) * view.D, Math.cos(yaw) * Math.cos(tilt) * view.D);
    camera.lookAt(0, view.ly, 0);
    camera.setViewOffset(view.w, view.h, view.w / 2 - view.sx, view.h / 2 - view.sy, view.w, view.h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    dome.position.copy(camera.position); // the sky's horizon stays at eye level
  }
  function toGround(x, y) {
    ray.setFromCamera(new THREE.Vector2((x / view.w) * 2 - 1, -(y / view.h) * 2 + 1), camera);
    const out = new THREE.Vector3();
    return ray.ray.intersectPlane(ground, out) ? out : null;
  }

  // ---------- path and groove ----------
  let path = null; // { pts: [Vector3], N }
  function buildPath() {
    const { w, h, sx, sy } = view;
    const s = [[w * 0.1, -h * 0.35], [w * 0.04, h * 0.62], [sx - Math.min(w * 0.3, 380), sy + h * 0.07], [sx, sy]];
    const P3 = s.map(([x, y]) => toGround(x, y) || new THREE.Vector3(x - sx, 0, (y - sy) * 2));
    P3[3].set(0, 0, 0);
    // the last stretch lines up with the resting heading (nose a little up and to the right)
    const head = new THREE.Vector3(Math.cos(REST_YAW), 0, -Math.sin(REST_YAW));
    P3[2].copy(head).multiplyScalar(-Math.max(120, P3[1].length() * 0.55));
    const curve = new THREE.CubicBezierCurve3(...P3);
    const N = 120;
    const pts = curve.getPoints(N); // even in t, matches the eased t below
    path = { curve, pts, N };
    buildRibbon();
  }

  // the groove: a low-poly ribbon about as wide as the board waist, laid on the snow behind the board
  const ribbonMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  let ribbon = null, ribbonEnd = 0;
  function buildRibbon() {
    const { pts, N, curve } = path;
    // terrain triangles near the path, so the height lookup only tests a few hundred faces
    const near = [];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    for (let i = 0; i < tp.count; i += 3) {
      const cx = (tp.getX(i) + tp.getX(i + 1) + tp.getX(i + 2)) / 3, cz = (tp.getZ(i) + tp.getZ(i + 1) + tp.getZ(i + 2)) / 3;
      if (cx < x0 - 60 || cx > x1 + 60 || cz < z0 - 60 || cz > z1 + 60) continue; // the field is big now: skip what is far from the path
      let best = 1e9;
      for (let k = 0; k <= N; k += 2) { const d = (pts[k].x - cx) ** 2 + (pts[k].z - cz) ** 2; if (d < best) best = d; }
      if (best < 3600) for (let j = 0; j < 3; j++) near.push(tp.getX(i + j), tp.getY(i + j), tp.getZ(i + j));
    }
    const ng = new THREE.BufferGeometry();
    ng.setAttribute("position", new THREE.Float32BufferAttribute(near, 3));
    const nm = new THREE.Mesh(ng, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
    const hAt = (x, z) => { o.set(x, 600, z); rc.set(o, down); const hit = rc.intersectObject(nm, false)[0]; return hit ? hit.point.y : hBase(x, z); };
    const half = P.ww * 0.42; // a groove a little narrower than the board
    const edgeC = new THREE.Color("#f1f5fa"), midC = new THREE.Color("#e3eaf3"); // close to the snow so it melts in
    const rows = [];
    for (let k = 0; k <= N; k++) {
      const pt = pts[k], tg = curve.getTangent(Math.min(k / N, 0.999)).setY(0).normalize();
      const nx = -tg.z, nz = tg.x;
      const lx = pt.x + nx * half, lz = pt.z + nz * half, rx = pt.x - nx * half, rz = pt.z - nz * half;
      rows.push([[lx, hAt(lx, lz) + 0.45, lz], [pt.x, hAt(pt.x, pt.z) + 0.3, pt.z], [rx, hAt(rx, rz) + 0.45, rz]]);
    }
    const pos = [], col = [];
    const put = (v, c) => { pos.push(v[0], v[1], v[2]); col.push(c.r, c.g, c.b); };
    for (let k = 0; k < N; k++) {
      const [L0, C0, R0] = rows[k], [L1, C1, R1] = rows[k + 1];
      // wound so the faces point up (counter-clockwise seen from above)
      put(L0, edgeC); put(C1, midC); put(C0, midC);
      put(L0, edgeC); put(L1, edgeC); put(C1, midC);
      put(C0, midC); put(R1, edgeC); put(R0, edgeC);
      put(C0, midC); put(C1, midC); put(R1, edgeC);
    }
    ng.dispose();
    if (ribbon) { ribbon.geometry.dispose(); scene.remove(ribbon); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setDrawRange(0, 0);
    ribbon = new THREE.Mesh(g, ribbonMat);
    ribbon.receiveShadow = true;
    scene.add(ribbon);
    // stop just under the resting board's tail
    ribbonEnd = N;
    while (ribbonEnd > 0 && Math.hypot(pts[ribbonEnd].x, pts[ribbonEnd].z) < P.L * 0.36) ribbonEnd--;
  }
  function setGroove(t) {
    const segs = Math.max(0, Math.min(ribbonEnd, Math.floor(t * path.N) - 3));
    ribbon.geometry.setDrawRange(0, segs * 12);
  }

  let treesAt = "", placed = [];
  const tv = new THREE.Vector3();
  function treeMatrix(o, f) {
    m4.compose(tv.set(o.x, o.y, o.z), q.setFromEuler(e3.set(0, o.rot, 0)), sv.set(o.s * f, o.s * (0.94 + (o.rot % 0.1)) * f, o.s * f));
  }
  // screen box of a placed tree with the current camera (trunk base, canopy sides and top)
  function treeBox(o) {
    const H = tg.dims[o.kind].H * o.s, R = o.R;
    const pts = [[-R, 0, 0], [R, 0, 0], [0, 0, R], [0, 0, -R], [0, H, 0], [-R, H * 0.7, 0], [R, H * 0.7, 0]].map(([a, b, c]) => {
      tv.set(o.x + a, o.y + b, o.z + c).project(camera);
      return [((tv.x + 1) / 2) * view.w, ((1 - tv.y) / 2) * view.h];
    });
    return { l: Math.min(...pts.map((p) => p[0])), r: Math.max(...pts.map((p) => p[0])), t: Math.min(...pts.map((p) => p[1])), b: Math.max(...pts.map((p) => p[1])) };
  }
  function placeTrees(force) {
    if (view.st > 0) { treesAt = ""; return; } // the Card camera sits at eye level: place again once it has left
    const size = `${view.w}x${view.h}`;
    if (!force && size === treesAt) return;
    treesAt = size;
    // place with the current style camera but no pointer parallax
    const keep = { px: view.px, py: view.py };
    Object.assign(view, { px: 0, py: 0 }); placeCamera();
    const { w, h } = view, narrow = w < 768, pad = narrow ? 10 : 26, v = new THREE.Vector3(), out = [];
    const rects = (avoid ? avoid() : []).map((r) => ({ l: r.left - pad, r: r.right + pad, t: r.top - pad, b: r.bottom + pad }));
    const scr = (x, y, z) => { v.set(x, y, z).project(camera); return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]; };
    // hand-picked spots in the side margins: [x, y as screen fractions, size, turn, kind]. The camera looks steeply
    // down, so a tree's top leans away from a point below the frame: at the corners the top runs off and the tree reads
    // as a blob. In the side margins, a little in from the edge, the whole tree shows. Sizes differ per spot and get a
    // small fixed random nudge, so no two trees match. Each spot shrinks or slides outward until it clears the copy,
    // the picker, the board and the groove
    const spots = narrow
      ? [[0.86, 0.97, 0.72, 2.1, 2], [0.13, 0.97, 0.6, 0.4, 2]]
      : [[0.91, 1.1, 0.88, 1.7, 0, 0.4], [0.84, 1.0, 0.72, 0.9, 2, 0.4, 0.3], [0.15, 0.95, 0.7, 0.3, 1], [0.9, 0.5, 0.74, 2.4, 2], [0.07, 0.8, 0.66, 1.1, 2],
          [0.85, 0.74, 0.55, 2.0, 1, 0.5, 0.5], [0.26, 1.0, 0.55, 0.6, 2, 0.45, 0.4]];
    // the sixth value, when given, lets that tree run off the frame: only that share of it has to show (the big tree
    // in the bottom right corner, which may be cut by the edge like a foreground tree). The seventh lets a tree stand
    // closer to the ones placed before it (the small tree under the edge of the big tree's canopy)
    const nudge = rng(7);
    for (const [fx, fy, s1, rot, kind, loose, near] of spots) {
      const s0 = s1 * (0.9 + nudge() * 0.2), { R: R1, H: H1 } = tg.dims[kind];
      let done = false;
      for (let push = 0; push <= 0.16 && !done; push += 0.04) {
        const g = toGround((fx < 0.5 ? fx - push : fx + push) * w, fy * h);
        if (!g) continue;
        for (let sc = s0; sc >= s0 * 0.7 && !done; sc -= 0.06) {
          const R = R1 * sc, H = H1 * sc, y = hBase(g.x, g.z) - 2;
          if ((g.x / (P.L * 0.5 + R * 0.8 + 14)) ** 2 + (g.z / (P.ww * 0.5 + R * 0.8 + 34)) ** 2 < 1) continue; // trunk clear of the board (the canopy is checked on screen)
          if (path.pts.some((q) => (q.x - g.x) ** 2 + (q.z - g.z) ** 2 < (R * 0.5 + 18) ** 2)) continue; // trunk off the groove
          if (out.some((o) => (o.x - g.x) ** 2 + (o.z - g.z) ** 2 < ((o.R + R) * (near || 0.8)) ** 2)) continue; // neighbours may overlap a little
          const pts = [[-R, 0, 0], [R, 0, 0], [0, 0, R], [0, 0, -R], [0, H, 0], [-R, H * 0.7, 0], [R, H * 0.7, 0]].map(([a, b, c]) => scr(g.x + a, y + b, g.z + c));
          const box = { l: Math.min(...pts.map((q) => q[0])), r: Math.max(...pts.map((q) => q[0])), t: Math.min(...pts.map((q) => q[1])), b: Math.max(...pts.map((q) => q[1])) };
          if (rects.some((q) => box.l < q.r && box.r > q.l && box.t < q.b && box.b > q.t)) continue;
          const bw = box.r - box.l, bh = box.b - box.t, top = pts[4];
          const show = loose || 0.6;
          if ((!loose && (top[0] < 8 || top[0] > w - 8)) || top[1] < 8 || Math.min(box.r, w) - Math.max(box.l, 0) < show * bw || Math.min(box.b, h) - Math.max(box.t, 0) < show * bh) continue; // the top and most of the tree show
          out.push({ x: g.x, y, z: g.z, s: sc, R, rot, kind });
          done = true;
        }
      }
    }
    const n = [0, 0, 0];
    for (const o of out) { o.idx = n[o.kind]++; treeMatrix(o, 1); trees[o.kind].setMatrixAt(o.idx, m4); }
    placed = out;
    q.identity();
    trees.forEach((t, k) => { t.count = n[k]; t.instanceMatrix.needsUpdate = true; t.computeBoundingSphere(); });
    canvas.dataset.trees = out.length;
    Object.assign(view, keep); placeCamera();
  }

  // ---------- board pose on the snow ----------
  const tmpDir = new THREE.Vector3();
  function poseBoard(pos, dir, bank) {
    const yaw = Math.atan2(-dir.z, dir.x);
    const half = P.L * 0.42;
    const hN = hBase(pos.x + dir.x * half, pos.z + dir.z * half), hT = hBase(pos.x - dir.x * half, pos.z - dir.z * half);
    board.position.set(pos.x, (hN + hT) / 2 + 0.4, pos.z);
    board.rotation.set(bank, yaw, Math.atan2(hN - hT, half * 2));
  }
  let restDir = new THREE.Vector3(1, 0, 0);
  // at rest the board turns most of the way with the camera, so its angle on screen stays calm
  // and the snow, groove and light carry the camera move
  const UP = new THREE.Vector3(0, 1, 0), FOLLOW = 0.9;
  // view.ry: an extra turn of the resting board (the Style step lays it level on screen so it can be framed bigger)
  function poseRest() {
    poseBoard(new THREE.Vector3(), restDir.clone().applyAxisAngle(UP, view.yaw * FOLLOW + view.ry), 0);
    if (view.st > 0) standBoard(); // the Card: from the resting pose toward the planted one
  }
  // the turn that puts nose and tail at the same screen height for the current camera
  function levelTurn() {
    const half = P.L * 0.42, a = new THREE.Vector3(), b = new THREE.Vector3();
    const dy = (r) => { const d = restDir.clone().applyAxisAngle(UP, view.yaw * FOLLOW + r);
      a.set(d.x * half, 0, d.z * half).project(camera); b.set(-d.x * half, 0, -d.z * half).project(camera); return a.y - b.y; };
    let lo = -1.2, hi = 1.2;
    if (Math.sign(dy(lo)) === Math.sign(dy(hi))) return 0;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (Math.sign(dy(m)) === Math.sign(dy(lo))) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  // ---------- loop ----------
  let active = true, dirty = true, raf = 0, last = 0, shown = false;
  const anim = { intro: null, morph: null, frame: null, sink: null };
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    let busy = false;
    // parallax eases toward the pointer
    const dx = view.tx - view.px, dy = view.ty - view.py;
    if (Math.abs(dx) + Math.abs(dy) > 0.001) { view.px += dx * Math.min(1, dt * 4); view.py += dy * Math.min(1, dt * 4); placeCamera(); busy = true; }
    // the camera swings to a new angle per style
    const dyw = view.yawT - view.yaw, dtl = view.tiltT - view.tilt;
    if (Math.abs(dyw) + Math.abs(dtl) > 0.0005) { const k = Math.min(1, dt * 3.2); view.yaw += dyw * k; view.tilt += dtl * k; placeCamera(); if (!anim.intro) poseRest(); busy = true; }
    else if (view.yaw !== view.yawT || view.tilt !== view.tiltT) { view.yaw = view.yawT; view.tilt = view.tiltT; placeCamera(); if (!anim.intro) poseRest(); busy = true; }
    if (anim.intro) busy = stepIntro(now) || busy;
    if (anim.morph) busy = stepMorph(now) || busy;
    if (anim.frame) busy = stepFrame(now) || busy;
    if (anim.sink) busy = stepSink(now) || busy;
    busy = stepChips(dt) || busy;
    busy = stepAmbient(dt) || busy;
    if (busy || dirty) { renderer.render(scene, camera); dirty = false; if (!shown) { shown = true; canvas.classList.add("is-on"); } if (onRender) onRender(); }
    if (busy && active) raf = requestAnimationFrame(frame);
  }
  const kick = () => { dirty = true; if (!raf && active) { last = 0; raf = requestAnimationFrame(frame); } };

  function stepIntro(now) {
    const a = anim.intro;
    const k = Math.max(0, Math.min(1, (now - a.t0) / a.T));
    const t = 1 - Math.pow(1 - k, 3);
    const pos = path.curve.getPoint(t), dir = path.curve.getTangent(Math.min(t, 0.999), tmpDir).setY(0).normalize();
    // bank into the turn: compare the heading a little ahead
    const ahead = path.curve.getTangent(Math.min(0.999, t + 0.04)).setY(0).normalize();
    const turn = dir.x * ahead.z - dir.z * ahead.x;
    const speed = (1 - k) * 3; // relative
    dir.applyAxisAngle(UP, view.yaw * FOLLOW * smooth(0.5, 1, t)); // ease into the resting angle
    poseBoard(pos, dir, THREE.MathUtils.clamp(-turn * 9 * speed, -0.22, 0.22));
    board.visible = k > 0;
    if (k > 0) setGroove(t);
    // chips fly off the edge while it is moving fast
    const v = (1 - k) ** 2 * 900;
    if (k > 0 && !reduced && Math.random() < Math.min(0.9, v / 500)) {
      const back = pos.clone().addScaledVector(dir, -P.L * (0.1 + Math.random() * 0.35));
      spawnChip(back.setY(back.y + 2), dir, turn >= 0 ? 1 : -1, v);
    }
    if (k >= 1) {
      anim.intro = null;
      restDir.copy(path.curve.getTangent(1)).setY(0).normalize();
      poseRest();
      a.onDone && a.onDone();
      return false;
    }
    return true;
  }
  // trees that would cover the UI at the new framing sink into the snow (scale to 0) while the camera glides
  function stepSink(now) {
    const s = anim.sink, k = Math.min(1, Math.max(0, (now - s.t0) / s.T)), f = Math.pow(1 - k, 2);
    for (const o of s.list) { treeMatrix(o, f); trees[o.kind].setMatrixAt(o.idx, m4); }
    q.identity();
    trees.forEach((t) => (t.instanceMatrix.needsUpdate = true));
    if (k >= 1) { anim.sink = null; return false; }
    return true;
  }
  const FRAME_KEYS = ["sx", "sy", "D", "ft", "ry", "fy", "ly", "st"];
  const pick = (o) => Object.fromEntries(FRAME_KEYS.map((k) => [k, o[k]]));
  function stepFrame(now) {
    const f = anim.frame;
    // half ease-in-out, half ease-out: it leaves at once but gently, and takes its time to settle
    const k = Math.min(1, (now - f.t0) / f.T), io = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, e = 0.5 * io + 0.5 * (1 - Math.pow(1 - k, 3));
    for (const key of FRAME_KEYS) view[key] = f.from[key] + (f.to[key] - f.from[key]) * e;
    placeCamera();
    if (!anim.intro) poseRest();
    if (f.from.st || f.to.st) standScene();
    if (k >= 1) { anim.frame = null; return false; }
    return true;
  }
  function stepMorph(now) {
    const m = anim.morph;
    const k = Math.min(1, (now - m.t0) / m.T), e = 1 - Math.pow(1 - k, 3);
    for (const key in m.to) P[key] = m.from[key] + (m.to[key] - m.from[key]) * e;
    setBoard(P);
    if (k >= 1) { anim.morph = null; return false; }
    return true;
  }

  layout();
  buildPath();
  placeTrees();
  restDir.copy(path.curve.getTangent(1)).setY(0).normalize();
  poseBoard(new THREE.Vector3(), restDir, 0);
  kick();

  let rz = 0;
  addEventListener("resize", () => {
    cancelAnimationFrame(rz);
    rz = requestAnimationFrame(() => { layout(); placeTrees(); kick(); });
  });

  return {
    canvas,
    signCanvas: signCv, // the painted sign, for checking the figure at full size from the console
    intro({ delay = 0, duration = 1600, onDone } = {}) {
      if (reduced) { setGroove(1); onDone && onDone(); kick(); return; }
      board.visible = false;
      setGroove(0);
      anim.intro = { t0: performance.now() + delay, T: duration, onDone };
      kick();
    },
    morph(to) {
      if (reduced) { P = { ...to }; setBoard(P); kick(); return; }
      // a stance switch turns the whole board half a round, so it gets more time than a shape change
      anim.morph = { from: { ...P }, to: { ...to }, t0: performance.now(), T: (P.gf ?? 0) !== (to.gf ?? 0) ? 700 : 380 };
      kick();
    },
    // camera angle in degrees, relative to the default (yaw turns around the board, tilt raises or lowers the camera)
    aim({ yaw = 0, tilt = 0, instant = false } = {}) {
      view.yawT = THREE.MathUtils.degToRad(yaw); view.tiltT = THREE.MathUtils.degToRad(tilt);
      if (reduced || instant) { view.yaw = view.yawT; view.tilt = view.tiltT; placeCamera(); if (!anim.intro) poseRest(); }
      if (instant) placeTrees(true);
      kick();
    },
    setPointer(nx, ny) { if (reduced) return; view.tx = nx; view.ty = ny; kick(); },
    setActive(on) { active = on; if (on) { layout(); placeTrees(); kick(); } },
    // glide the board to a new place on screen: getRect returns the box it should fill (null = back to the landing slot)
    // tilt (degrees) raises the camera on top of the style angle while it glides, so the move has depth, not just a pan
    // clear: screen rects the trees must stay off at the new framing. Trees that would cover them sink into the snow
    // level: turn the resting board so it lies level on screen at the new framing (it eases in with the glide)
    frame(getRect, { duration = 900, tilt = 0, clear = null, level = false } = {}) {
      slotRect = getRect || (() => slot.getBoundingClientRect());
      measureFn = (h) => measure(h);
      // fy, ly and st go back to 0: leaving the Card stands the camera back up over the board
      const to = { ...measure(view.h), ft: THREE.MathUtils.degToRad(tilt), ry: 0, fy: 0, ly: 0, st: 0 };
      if (level) {
        const keep = { ...view };
        // measured at the camera's target angle, since a style pick swings the camera at the same time
        Object.assign(view, { sx: to.sx, sy: to.sy, D: to.D, ft: to.ft, fy: 0, ly: 0, yaw: view.yawT, tilt: view.tiltT }); placeCamera();
        to.ry = levelTurn();
        Object.assign(view, keep); placeCamera();
      }
      if (clear && placed.length) {
        const keep = { ...view };
        Object.assign(view, to, { px: 0, py: 0 }); placeCamera();
        const pad = view.w < 768 ? 6 : 16;
        const hit = placed.filter((o) => !o.sunk && clear.some((r) => { const b = treeBox(o); return b.l < r.right + pad && b.r > r.left - pad && b.t < r.bottom + pad && b.b > r.top - pad; }));
        Object.assign(view, keep); placeCamera();
        hit.forEach((o) => (o.sunk = true));
        if (hit.length) anim.sink = { t0: performance.now() + (reduced ? 0 : 80), T: reduced ? 1 : Math.min(600, duration * 0.6), list: hit };
      }
      const was = view.st;
      if (reduced || !duration) { anim.frame = null; Object.assign(view, to); placeCamera(); if (!anim.intro) poseRest(); if (was) standScene(); kick(); return; }
      anim.frame = { from: pick(view), to, t0: performance.now(), T: duration };
      kick();
    },
    // the Card (note 98): eye level, the board planted beside the sign. getRect: the screen box the scene should fill.
    // rider: { h (cm), chin and nose (shares of h) } paints the rider on the sign at that height
    stand(getRect, { duration = 1600, rider: who = null } = {}) {
      if (who) paintSign(who);
      measureFn = (h) => standFit(getRect(), h);
      const to = { ...pick(view), ...measureFn(view.h), st: 1 };
      if (reduced || !duration) { anim.frame = null; Object.assign(view, to); placeCamera(); poseRest(); standScene(); kick(); return; }
      anim.frame = { from: pick(view), to, t0: performance.now(), T: duration };
      kick();
    },
    // screen points (px) for the Card overlay, once the board has landed: the chin and nose lines from the painted
    // face to past the board, and the spots under the sign and under the board for their labels
    standMarks() {
      if (view.st < 0.999) return null;
      const v = new THREE.Vector3();
      const scr = (x, y, z) => { v.set(x, y, z).project(camera); return [((v.x + 1) / 2) * view.w, ((1 - v.y) / 2) * view.h]; };
      const face = SIGN_X + rider.h * 0.05, zF = SIGN.T / 2 + 0.3, edge = BOARD_X + Math.max(P.nw, P.tw) / 2 + 4;
      const line = (f) => { const y = Y0 + rider.h * f, a = scr(face, y, zF), b = scr(edge, y, 0); return { x1: a[0], x2: b[0], y: (a[1] + b[1]) / 2 }; };
      return { chin: line(rider.chin), nose: line(rider.nose), you: scr(SIGN_X, Y0 - 4, 14), board: scr(BOARD_X, Y0 - 4, 12) };
    },
    // a still of the Card scene at w × h px for the downloaded card, with its overlay points in the same px.
    // fit: the box (in those px) the sign and board should fill. Default = the card image's margins. Passing the
    // on-screen slot times a scale gives the screen framing at a higher resolution (the Figma Card frames use this)
    snapshot(w, h, fit = null) {
      const keep = { ...view }, pr = renderer.getPixelRatio();
      renderer.setPixelRatio(1); renderer.setSize(w, h, false);
      camera.aspect = w / h;
      Object.assign(view, { w, h, px: 0, py: 0, yaw: view.yawT, tilt: view.tiltT });
      Object.assign(view, standFit(fit || { left: w * 0.06, top: h * 0.04, width: w * 0.88, height: h * 0.92 }, h), { st: 1 });
      placeCamera(); poseRest(); standScene();
      for (const L of SNOWFALL) L.pts.visible = false; // flakes read as dust on a still
      renderer.render(scene, camera);
      const out = document.createElement("canvas");
      out.width = w; out.height = h;
      out.getContext("2d").drawImage(canvas, 0, 0, w, h);
      const marks = this.standMarks();
      Object.assign(view, keep);
      renderer.setPixelRatio(pr);
      layout(); poseRest(); standScene(); kick();
      return { canvas: out, marks };
    },
    relayout() { layout(); placeTrees(); kick(); },
    // where the board's nose and tail are on screen right now (px), for overlays such as the Body length ruler
    ends() {
      const half = P.L / 2, v = new THREE.Vector3();
      const px = (x) => { v.set(x, 0, 0); deck.localToWorld(v); v.project(camera); return [((v.x + 1) / 2) * view.w, ((1 - v.y) / 2) * view.h]; };
      return { nose: px(half), tail: px(-half) };
    },
    // under each binding on screen (px): the board edge nearer the bottom of the screen, front binding first
    bindingPoints() {
      const hw = (P.ww ?? 25) / 2 + 1, v = new THREE.Vector3();
      return binds.map((g) => {
        let best = null;
        for (const side of [-1, 1]) {
          v.set(g.position.x, T, side * hw); deck.localToWorld(v); v.project(camera);
          const pt = [((v.x + 1) / 2) * view.w, ((1 - v.y) / 2) * view.h];
          if (!best || pt[1] > best[1]) best = pt;
        }
        return best;
      });
    },
  };
}
