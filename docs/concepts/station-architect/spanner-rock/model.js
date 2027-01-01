// ============================================================
// SPANNER ROCK — a grand shipyard / repair dock built into an asteroid
// (concept, plain grey).
// Story: miners hollowed out a chunky potato-shaped asteroid and turned
// it into the best repair yard in the sector. A huge lit HANGAR MOUTH is
// cut into its front; a long DECK slides out of it carrying an empty SHIP
// CRADLE waiting for the next customer, ringed by WELDING-LIGHT TOWERS.
// SPARE-PART RACKS line the hangar walls, visitors arrive at the ENTRANCE
// HUB (a gatehouse above the mouth), the crew lives in HABITAT PODS
// half-buried in the stone, and big
// RADIATOR fins at the back shed the heat of the welding.
// Front = -z. Built in design units, then scaled x10.
// ============================================================
function polyMesh(positions) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, partMaterial());
}
function loftRings(rings, capStart = true, capEnd = true) {
  const n = rings[0].length, pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
    const a = rings[r][i], b = rings[r][(i + 1) % n], c = rings[r + 1][(i + 1) % n], d = rings[r + 1][i];
    tri(a, b, c); tri(a, c, d);
  }
  const cap = (r) => { const c = [0, 1, 2].map((k) => rings[r].reduce((s, p) => s + p[k], 0) / n); for (let i = 0; i < n; i++) tri(c, rings[r][i], rings[r][(i + 1) % n]); };
  if (capStart) cap(0);
  if (capEnd) cap(rings.length - 1);
  return polyMesh(pos);
}
// hexagon with a flat top and bottom (corners at 0, 60, 120 ... degrees)
const hexRing = (r, z, cx = 0, cy = 0, rot = 0) => Array.from({ length: 6 }, (_, i) => {
  const a = rot + (i * Math.PI) / 3; return [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
});
const circle = (r, z, n = 24, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a), z];
});
const V = (a) => new THREE.Vector3(...a);
function boxAt(sx, sy, sz, x, y, z, rotZ = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), partMaterial());
  m.position.set(x, y, z);
  m.rotation.z = rotZ;
  return m;
}
// a window pane: a thin box, half sunk into the face it sits on, parallel to it
function windowPane(sx, sy, sz, x, y, z, rotZ) { const m = boxAt(sx, sy, sz, x, y, z, rotZ); m.name = "window"; return m; }
function beamBetween(p0, p1, s1, s2 = s1) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const m = new THREE.Mesh(new THREE.BoxGeometry(s1, dir.length(), s2), partMaterial());
  m.position.copy(p0).add(p1).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}
function rodBetween(p0, p1, r, segs = 8) {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), segs), partMaterial());
  m.position.copy(p0).add(p1).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}
// revolve a closed [radius, z] section around the station's axis
function revolve(section, seg) {
  const pos = [], n = section.length;
  const P = (i, k) => { const a = (i / seg) * Math.PI * 2, [r, z] = section[k % n]; return [r * Math.cos(a), r * Math.sin(a), z]; };
  for (let i = 0; i < seg; i++) for (let k = 0; k < n; k++) {
    const a = P(i, k), b = P(i, k + 1), c = P(i + 1, k + 1), d = P(i + 1, k);
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  return polyMesh(pos);
}
// merge many small meshes into one (keeps the viewer fast)
function bake(meshes) {
  if (typeof NO_BAKE !== "undefined" && NO_BAKE) return groupOf(meshes); // checking mode: keep pieces separate
  const pos = [];
  meshes.forEach((m) => {
    m.updateMatrix();
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    pos.push(...g.attributes.position.array);
  });
  return polyMesh(pos);
}
function groupOf(meshes) { const g = new THREE.Group(); meshes.forEach((m) => g.add(m)); return g; }

const DEG = Math.PI / 180;
function place(meshes, M) { meshes.forEach((m) => m.applyMatrix4(M)); return meshes; }
function facetWindows(R, n, zs, w, h, cx = 0, cy = 0, skip = () => false) {
  const out = [], ap = R * Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const f = ((i + 0.5) * 2 * Math.PI) / n;
    if (skip(f)) continue;
    zs.forEach((z) => out.push(windowPane(w, 0.03, h, cx + ap * Math.cos(f), cy + ap * Math.sin(f), z, f - Math.PI / 2)));
  }
  return out;
}
const range = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-9; v += s) o.push(+v.toFixed(4)); return o; };
const part = { rock: [], hangar: [], deck: [], cradle: [], towers: [], racks: [], clutter: [], entranceHub: [], habitats: [], control: [], radiators: [], beacons: [] };

// ============================================================
// THE ROCK: a lumpy potato (a subdivided ball pushed in and out by
// smooth bumps, with a few craters), stretched a little.
// ============================================================
const ROCK = { R: 6.5, S: new THREE.Vector3(1.15, 0.95, 1.05) };
const CRATERS = [
  [0.6, 0.7, 0.35, 0.3, 0.07], [-0.7, 0.5, 0.5, 0.26, 0.06], [0.2, -0.8, 0.55, 0.33, 0.08], [-0.5, -0.4, 0.75, 0.28, 0.06],
  [0.9, -0.2, 0.4, 0.2, 0.05], [-0.95, -0.1, -0.3, 0.22, 0.06], [0.75, -0.55, -0.35, 0.18, 0.05], [-0.3, -0.9, -0.3, 0.2, 0.06],
  [0.1, 0.35, 0.95, 0.24, 0.06], [-0.8, 0.45, -0.1, 0.13, 0.05], [0.55, 0.2, 0.85, 0.14, 0.05], [-0.25, -0.55, 0.85, 0.12, 0.05],
  [0.85, 0.5, -0.2, 0.12, 0.04], [-0.55, -0.8, 0.3, 0.11, 0.04],
].map(([x, y, z, s, d]) => ({ c: new THREE.Vector3(x, y, z).normalize(), s, d }));
function rockR(v) {
  let r = 1 + 0.1 * Math.sin(2.1 * v.x + 0.7) * Math.cos(1.7 * v.y - 0.4) + 0.07 * Math.sin(3.3 * v.y + 1.9 * v.z)
    + 0.05 * Math.cos(4.1 * v.z + 2.3 * v.x) + 0.03 * Math.sin(7 * v.x + 5 * v.y + 3 * v.z);
  // ridges: sharp crests where smooth waves fold over
  r += 0.045 * Math.pow(1 - Math.abs(Math.sin(3.1 * v.x + 2.2 * v.y - 1.3 * v.z)), 3) + 0.035 * Math.pow(1 - Math.abs(Math.sin(-1.7 * v.x + 3.6 * v.z + 0.9 * v.y + 1.1)), 3);
  // craters: a bowl with a raised rim
  CRATERS.forEach(({ c, s, d }) => {
    const u = Math.acos(Math.min(1, v.dot(c))) / s;
    if (u < 1) r -= d * (1 - u * u);
    else if (u < 1.45) r += d * 0.4 * Math.sin(((u - 1) / 0.45) * Math.PI);
  });
  return ROCK.R * r;
}
const rockPoint = (v) => v.clone().normalize().multiplyScalar(rockR(v.clone().normalize())).multiply(ROCK.S);
// a frame sitting on the rock surface at direction v: local y = outward, local z = along "t"
function surfaceFrame(v, sink = 0) {
  const d = v.clone().normalize(), p = rockPoint(d), e = 0.02;
  let a = new THREE.Vector3(0, 0, 1); if (Math.abs(d.z) > 0.9) a = new THREE.Vector3(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(d, a).normalize(), t2 = new THREE.Vector3().crossVectors(t1, d).normalize();
  const n = new THREE.Vector3().subVectors(rockPoint(d.clone().addScaledVector(t1, e)), rockPoint(d.clone().addScaledVector(t1, -e)))
    .cross(new THREE.Vector3().subVectors(rockPoint(d.clone().addScaledVector(t2, e)), rockPoint(d.clone().addScaledVector(t2, -e)))).normalize();
  if (n.dot(d) < 0) n.negate();
  const z = new THREE.Vector3().crossVectors(n, t1).normalize(), x = new THREE.Vector3().crossVectors(n, z).normalize();
  return new THREE.Matrix4().makeBasis(x, n, z).setPosition(p.addScaledVector(n, -sink));
}

// hangar opening (a rectangle cut into the front of the rock)
const MOUTH = { w: 7.2, h: 4.0, cy: 0.3, back: -1.6, front: -7.2 };
{
  const g = new THREE.IcosahedronGeometry(1, 12), pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const p = rockPoint(v);
    if (p.z < MOUTH.back && Math.abs(p.x) < MOUTH.w / 2 + 0.8 && Math.abs(p.y - MOUTH.cy) < MOUTH.h / 2 + 0.8) p.z = MOUTH.back; // carve the hangar (the collar hides the cut edge)
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  part.rock.push(new THREE.Mesh(g, partMaterial()));
}

// ============================================================
// HANGAR MOUTH: a tapered portal collar that grows out of the rock (its
// inner faces are the hangar walls), a ribbed back wall, ceiling light
// bars, lamp strips round the opening and a lit sign band above it.
// ============================================================
{
  const { w, h, cy, back, front } = MOUTH, hx = [];
  // rectangle with cut corners (8 points), half-width a, half-height b, corner cut c
  const rect = (a, b, c, z) => [[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]].map(([x, y]) => [x, cy + y, z]);
  const inB = rect(w / 2, h / 2, 0.35, back + 0.1), inF = rect(w / 2, h / 2, 0.35, front);
  const outF = rect(w / 2 + 0.6, h / 2 + 0.6, 0.6, front), outM = rect(w / 2 + 1.0, h / 2 + 1.0, 0.8, front + 0.9), outB = rect(w / 2 + 1.9, h / 2 + 1.9, 1.2, back - 1.0);
  hx.push(loftRings([inB, inF, outF, outM, outB, inB], false, false));
  // back wall with ribs
  hx.push(boxAt(w + 0.2, h + 0.2, 0.3, 0, cy, back));
  range(-2.4, 2.4, 0.8).forEach((x) => hx.push(boxAt(0.18, h - 0.7, 0.2, x, cy, back - 0.2)));
  hx.push(boxAt(w - 0.4, 0.25, 0.2, 0, cy + 0.6, back - 0.25));
  // ceiling light bars across the hangar, resting in the side walls
  [-6.4, -5.2, -4.0, -2.8].forEach((z) => hx.push(boxAt(w + 0.2, 0.12, 0.3, 0, cy + h / 2 - 0.06, z)));
  // lamp strips along the inner edges of the opening
  range(-2.1, 2.1, 0.7).forEach((x) => hx.push(boxAt(0.3, 0.1, 0.16, x, cy + h / 2 - 0.02, front + 0.35)));
  range(-1.05, 1.05, 0.7).forEach((y) => [-1, 1].forEach((s) => hx.push(boxAt(0.1, 0.3, 0.16, s * (w / 2 - 0.02), cy + y, front + 0.35))));
  // lit sign band on the front face above the opening
  [0.42, 0.2].forEach((dy, k) => hx.push(boxAt(k ? 3.0 : 4.4, 0.12, 0.06, 0, cy + h / 2 + dy, front - 0.01)));
  part.hangar.push(bake(hx));
}

// ============================================================
// DECK sliding out of the hangar, with support struts and edge rails.
// ============================================================
const DECK = { w: 5.0, y: MOUTH.cy - MOUTH.h / 2 + 0.15, z0: MOUTH.back + 0.2, z1: -12.0 };
{
  const d = [];
  d.push(boxAt(DECK.w, 0.3, DECK.z0 - DECK.z1, 0, DECK.y, (DECK.z0 + DECK.z1) / 2));
  [-1, 1].forEach((s) => {
    d.push(rodBetween(V([s * 2.2, DECK.y - 0.1, -11.4]), V([s * 2.2, MOUTH.cy - MOUTH.h / 2 - 0.35, MOUTH.front + 0.25]), 0.12));
    for (let z = DECK.z1 + 0.2; z < MOUTH.front; z += 0.6) d.push(rodBetween(V([s * 2.42, DECK.y + 0.1, z]), V([s * 2.42, DECK.y + 0.55, z]), 0.025, 6));
    d.push(beamBetween(V([s * 2.42, DECK.y + 0.55, DECK.z1 + 0.2]), V([s * 2.42, DECK.y + 0.55, MOUTH.front - 0.2]), 0.05));
  });
  d.push(boxAt(DECK.w, 0.5, 0.3, 0, DECK.y - 0.05, DECK.z1 + 0.15)); // end bumper
  part.deck.push(bake(d));
}

// ============================================================
// EMPTY SHIP CRADLE: a ship-shaped frame of U-ribs on a keel, held up by
// posts, waiting for a customer (nose toward the front).
// ============================================================
{
  const c = [], top = DECK.y + 0.15, ky = top + 0.35, z0 = -11.3, z1 = -5.0, n = 8, tips = [];
  c.push(beamBetween(V([0, ky, z0]), V([0, ky, z1]), 0.18));
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = z0 + (z1 - z0) * t, wv = 0.35 + 0.85 * Math.pow(Math.sin(Math.PI * (0.15 + 0.7 * t)), 0.7) * (0.55 + 0.45 * t);
    const hgt = 0.45 + 0.5 * t;
    c.push(beamBetween(V([-wv * 0.55, ky, z]), V([wv * 0.55, ky, z]), 0.1));
    [-1, 1].forEach((s) => { c.push(beamBetween(V([s * wv * 0.5, ky, z]), V([s * wv, ky + hgt, z]), 0.1)); tips.push([s, i, V([s * wv, ky + hgt, z])]); });
    c.push(rodBetween(V([0, top - 0.05, z]), V([0, ky, z]), 0.07, 8));
    c.push(boxAt(0.18, 0.08, 0.18, -wv, ky + hgt + 0.04, z), boxAt(0.18, 0.08, 0.18, wv, ky + hgt + 0.04, z)); // soft pads
  }
  [-1, 1].forEach((s) => { const pts = tips.filter((t) => t[0] === s).map((t) => t[2]); for (let i = 0; i < pts.length - 1; i++) c.push(rodBetween(pts[i], pts[i + 1], 0.04, 6)); });
  part.cradle.push(bake(c));
}

// ============================================================
// WELDING-LIGHT TOWERS: four lattice masts on the deck with lamp heads
// leaning in over the cradle.
// ============================================================
[[-1, -11.0], [1, -11.0], [-1, -8.6], [1, -8.6]].forEach(([s, z]) => {
  const t = [], x = s * 2.05, y0 = DECK.y + 0.15, H = 3.4, r = 0.16;
  const legs = [0, 120, 240].map((a) => [x + r * Math.cos(a * DEG), z + r * Math.sin(a * DEG)]);
  legs.forEach(([lx, lz]) => t.push(rodBetween(V([lx, y0 - 0.05, lz]), V([lx, y0 + H, lz]), 0.035, 6)));
  for (let k = 0; k < 7; k++) { const ya = y0 + (k * H) / 7, yb = y0 + ((k + 1) * H) / 7; legs.forEach((l, i) => { const m = legs[(i + 1) % 3]; t.push(rodBetween(V([l[0], ya, l[1]]), V([m[0], yb, m[1]]), 0.018, 4)); }); }
  t.push(boxAt(0.5, 0.12, 0.5, x, y0 + H, z));
  t.push(rodBetween(V([x, y0 + H, z]), V([x - s * 0.6, y0 + H + 0.3, z]), 0.04, 6));
  const head = boxAt(0.42, 0.24, 0.3, x - s * 0.7, y0 + H + 0.25, z, s * 0.5); t.push(head);
  t.push(boxAt(0.04, 0.2, 0.26, x - s * 0.7 - s * 0.2 * Math.cos(0.5), y0 + H + 0.25 - 0.2 * Math.sin(0.5), z, s * 0.5)); // lamp glass, sunk in the head
  part.towers.push(bake(t));
});

// ============================================================
// SPARE-PART RACKS inside the hangar: one long rack down each side wall,
// three shelves of engines, hull panels and crates.
// ============================================================
const FLOOR = MOUTH.cy - MOUTH.h / 2;
function engineAlongZ(x, y, z, len = 1.1, r = 0.3) {
  return [loftRings([circle(r * 0.85, z - len / 2, 12, x, y), circle(r, z - len / 2 + 0.1, 12, x, y), circle(r, z + len / 2 - 0.25, 12, x, y), circle(r * 0.65, z + len / 2, 12, x, y)]),
    loftRings([circle(r * 0.62, z + len / 2 - 0.02, 12, x, y), circle(r * 0.95, z + len / 2 + 0.3, 12, x, y)], false, true)];
}
[-1, 1].forEach((side) => {
  const r = [], xo = side * (MOUTH.w / 2 - 0.05), xi = side * (MOUTH.w / 2 - 0.95), xm = (xo + xi) / 2, za = -2.1, zb = -6.7;
  [za, (za + zb) / 2, zb].forEach((z) => [xo, xi].forEach((x) => r.push(boxAt(0.12, 3.0, 0.12, x - side * 0.06, FLOOR + 1.48, z))));
  const shelves = [0.2, 1.1, 2.0, 2.9];
  shelves.forEach((y) => r.push(boxAt(0.92, 0.08, za - zb + 0.12, xm, FLOOR + y, (za + zb) / 2)));
  // bottom: engines lying front-to-back
  [-2.9, -4.4, -5.9].forEach((z) => r.push(...engineAlongZ(xm, FLOOR + 0.24 + 0.3, z)));
  // middle: stacks of hull panels
  [-3.0, -5.5].forEach((z, k) => [0, 1, 2, 3, 4].forEach((i) => r.push(boxAt(0.8 - i * 0.04, 0.06, 1.8 - i * 0.12, xm, FLOOR + 1.14 + 0.03 + i * 0.06, z + k * 0.1))));
  // top shelf: crates of different sizes
  [-2.5, -3.2, -3.9, -4.7, -5.4, -6.2].forEach((z, k) => { const hh = 0.35 + hash3(k, side) * 0.35; r.push(boxAt(0.6 + (k % 2) * 0.15, hh, 0.55, xm, FLOOR + 2.04 + hh / 2, z)); });
  // very top: spare ribbed panels leaning on the wall
  [-3.4, -5.0].forEach((z) => r.push(boxAt(0.1, 0.8, 1.2, xo - side * 0.12, FLOOR + 2.94 + 0.4, z)));
  part.racks.push(bake(r));
});
function hash3(a, b) { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); }

// ============================================================
// CLUTTER: busy work gear on the deck and the hangar floor — crate stacks,
// barrels, gas-bottle racks, hose reels, a tool cart, a little forklift,
// parts pallets and an overhead hook crane.
// ============================================================
{
  const c = [], top = DECK.y + 0.15;
  const crateStack = (x, z, n, seed) => { let y = top; for (let i = 0; i < n; i++) { const s = 0.55 - i * 0.07, hh = 0.38 + hash3(seed, i) * 0.12; c.push(boxAt(s, hh, s, x + (hash3(i, seed) - 0.5) * 0.08, y + hh / 2 - 0.005, z)); y += hh - 0.01; } };
  const barrels = (x, z, n) => { for (let i = 0; i < n; i++) { const bx = x + (i % 2) * 0.32, bz = z + Math.floor(i / 2) * 0.32; c.push(loftRings([circle(0.14, top - 0.01, 10, bx, -bz), circle(0.15, top + 0.25, 10, bx, -bz), circle(0.14, top + 0.5, 10, bx, -bz)]).rotateX(-Math.PI / 2)); } };
  const bottles = (x, z) => { c.push(boxAt(0.5, 0.08, 0.3, x, top + 0.03, z), boxAt(0.5, 0.06, 0.08, x, top + 0.83, z + 0.05)); [-0.16, 0, 0.16].forEach((dx) => c.push(rodBetween(V([x + dx, top, z]), V([x + dx, top + 0.85, z]), 0.065, 8))); };
  const reel = (x, z) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.35, 14), partMaterial()); d.rotation.z = Math.PI / 2; d.position.set(x, top + 0.28, z); c.push(d, boxAt(0.5, 0.1, 0.3, x, top + 0.04, z)); };
  const pallet = (x, z, seed) => { c.push(boxAt(0.9, 0.12, 0.9, x, top + 0.05, z)); [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([dx, dz], i) => { const hh = 0.2 + hash3(seed, i) * 0.25; c.push(boxAt(0.36, hh, 0.36, x + dx, top + 0.1 + hh / 2, z + dz)); }); };
  const cart = (x, z) => { c.push(boxAt(0.5, 0.35, 0.8, x, top + 0.32, z), boxAt(0.5, 0.05, 0.8, x, top + 0.5, z), rodBetween(V([x, top + 0.5, z + 0.4]), V([x, top + 0.9, z + 0.55]), 0.025, 6)); [[-0.2, -0.3], [0.2, -0.3], [-0.2, 0.3], [0.2, 0.3]].forEach(([dx, dz]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), partMaterial()); w.rotation.z = Math.PI / 2; w.position.set(x + dx, top + 0.08, z + dz); c.push(w); }); };
  const forklift = (x, z) => {
    c.push(boxAt(0.7, 0.45, 1.0, x, top + 0.42, z), boxAt(0.6, 0.06, 0.6, x, top + 1.15, z + 0.1));
    [[-0.28, -0.15], [0.28, -0.15], [-0.28, 0.35], [0.28, 0.35]].forEach(([dx, dz]) => c.push(rodBetween(V([x + dx, top + 0.6, z + dz]), V([x + dx, top + 1.16, z + dz]), 0.025, 6)));
    [-0.3, 0.3].forEach((dx) => { c.push(boxAt(0.08, 1.2, 0.08, x + dx * 0.8, top + 0.7, z - 0.55)); c.push(boxAt(0.08, 0.05, 0.7, x + dx * 0.6, top + 0.12, z - 0.9)); });
    c.push(boxAt(0.6, 0.08, 0.1, x, top + 0.12, z - 0.55));
    [[-0.38, -0.3], [0.38, -0.3], [-0.38, 0.3], [0.38, 0.3]].forEach(([dx, dz]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 12), partMaterial()); w.rotation.z = Math.PI / 2; w.position.set(x + dx, top + 0.15, z + dz); c.push(w); });
  };
  // out on the deck, between the cradle and the rails
  crateStack(-1.85, -11.75, 3, 1); crateStack(1.9, -9.8, 2, 2); crateStack(-1.9, -9.8, 4, 3);
  barrels(1.55, -11.75, 4); bottles(-1.95, -7.8); reel(1.95, -7.9); cart(1.95, -10.5);
  // on the hangar floor behind the cradle
  forklift(-1.3, -3.6); pallet(0.9, -3.9, 4); pallet(1.6, -2.5, 5); crateStack(-0.2, -2.3, 3, 6); barrels(-2.0, -2.2, 4); reel(1.9, -5.4); bottles(-1.95, -5.6);
  // overhead hook crane: a beam across the ceiling, a trolley, a cable and a hook block
  const cy = MOUTH.cy + MOUTH.h / 2 - 0.2;
  c.push(boxAt(MOUTH.w + 0.2, 0.2, 0.3, 0, cy, -4.6), boxAt(0.5, 0.3, 0.5, 0.6, cy - 0.2, -4.6));
  c.push(rodBetween(V([0.6, cy - 0.3, -4.6]), V([0.6, cy - 1.6, -4.6]), 0.02, 4), boxAt(0.3, 0.25, 0.2, 0.6, cy - 1.7, -4.6));
  c.push(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 12, Math.PI * 1.4), partMaterial()));
  c[c.length - 1].position.set(0.6, cy - 1.92, -4.6);
  part.clutter.push(bake(c));
}

// ============================================================
// ENTRANCE HUB: a chunky bevelled gatehouse set into the rock above the
// hangar mouth. Its flat front face is left closed: Agent 8 adds the
// docking entrances there. Windows on its sides and top, lamp posts on
// its front corners, two struts resting on the hangar collar.
// ============================================================
{
  const e = [], HB = { w: 4.8, h: 2.8, cy: 6.2, zf: -6.6, zb: 3.4 };
  const rr = (a, b, c, z) => [[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]].map(([x, y]) => [x, HB.cy + y, z]);
  e.push(loftRings([rr(HB.w / 2 - 0.3, HB.h / 2 - 0.3, 0.4, HB.zf), rr(HB.w / 2, HB.h / 2, 0.55, HB.zf + 0.3), rr(HB.w / 2, HB.h / 2, 0.55, HB.zb - 0.4), rr(HB.w / 2 - 0.35, HB.h / 2 - 0.3, 0.4, HB.zb)]));
  // front face: raised frame and centre panel (closed)
  e.push(loftRings([rr(HB.w / 2 - 0.55, HB.h / 2 - 0.55, 0.3, HB.zf + 0.02), rr(HB.w / 2 - 0.55, HB.h / 2 - 0.55, 0.3, HB.zf - 0.08)]));
  e.push(loftRings([rr(HB.w / 2 - 0.95, HB.h / 2 - 0.85, 0.2, HB.zf + 0.02), rr(HB.w / 2 - 0.95, HB.h / 2 - 0.85, 0.2, HB.zf - 0.14)]));
  // bands round the body
  [HB.zf + 0.9, HB.zf + 2.6, HB.zf + 4.4, HB.zf + 6.2, HB.zb - 0.9].forEach((z) => e.push(loftRings([rr(HB.w / 2 + 0.06, HB.h / 2 + 0.06, 0.58, z - 0.1), rr(HB.w / 2 + 0.06, HB.h / 2 + 0.06, 0.58, z + 0.1)])));
  // windows on both side faces and the top face
  const wins = [];
  [-1, 1].forEach((s) => [0.35, -0.2].forEach((y) => range(HB.zf + 1.2, HB.zf + 2.35, 0.23).concat(range(HB.zf + 2.9, HB.zf + 4.1, 0.23), range(HB.zf + 4.7, HB.zf + 5.9, 0.23)).forEach((z) => wins.push(windowPane(0.26, 0.03, 0.14, s * HB.w / 2, HB.cy + y, z, -s * Math.PI / 2)))));
  [-1.2, -0.6, 0, 0.6, 1.2].forEach((x) => range(HB.zf + 1.2, HB.zf + 2.35, 0.23).forEach((z) => wins.push(windowPane(0.36, 0.03, 0.14, x, HB.cy + HB.h / 2, z))));
  e.push(bake(wins));
  // ---- back half: roof machinery and a detailed rear end ----
  const zr = HB.zb, yt = HB.cy + HB.h / 2;
  // roof: two AC units with fan rings, a pair of tanks, vent boxes, pipe runs, a comms mast and dish
  [[-1.0, zr - 2.4], [0.9, zr - 2.4]].forEach(([x, z]) => {
    e.push(boxAt(1.0, 0.45, 1.0, x, yt + 0.2, z));
    const fan = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 16), partMaterial()); fan.rotation.x = Math.PI / 2; fan.position.set(x, yt + 0.44, z); e.push(fan);
    e.push(boxAt(0.5, 0.04, 0.05, x, yt + 0.44, z));
  });
  [-0.7, 0.7].forEach((x) => { e.push(loftRings([circle(0.22, zr - 4.8, 14, x, yt + 0.22), circle(0.28, zr - 4.65, 14, x, yt + 0.22), circle(0.28, zr - 3.45, 14, x, yt + 0.22), circle(0.22, zr - 3.3, 14, x, yt + 0.22)])); [zr - 4.4, zr - 3.7].forEach((z) => e.push(boxAt(0.5, 0.12, 0.1, x, yt + 0.02, z))); });
  [-1.4, -0.5, 0.4, 1.3].forEach((x, k) => e.push(boxAt(0.35, 0.3 + (k % 2) * 0.15, 0.35, x, yt + 0.13, zr - 1.1)));
  [-0.25, 0.25].forEach((x) => e.push(beamBetween(V([x, yt + 0.03, zr - 5.2]), V([x, yt + 0.03, zr - 0.4]), 0.08)));
  e.push(rodBetween(V([1.6, yt - 0.05, zr - 3.6]), V([1.6, yt + 2.2, zr - 3.6]), 0.07, 8));
  [0.9, 1.6].forEach((h) => e.push(rodBetween(V([1.6, yt + h, zr - 3.6]), V([1.15, yt + h + 0.25, zr - 3.6]), 0.025, 6)));
  const hd = revolve([[0.001, 0.0], [0.7, 0.22], [0.75, 0.18], [0.001, -0.07]], 24); hd.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2 - 0.5).setPosition(-1.3, yt + 0.9, zr - 4.0)); e.push(hd);
  e.push(rodBetween(V([-1.3, yt - 0.05, zr - 4.0]), V([-1.3, yt + 0.85, zr - 4.0]), 0.09, 8));
  // rear end face: raised frame, a service hatch, vents, and pipes running down into the rock
  e.push(loftRings([rr(HB.w / 2 - 0.6, HB.h / 2 - 0.55, 0.3, zr - 0.02), rr(HB.w / 2 - 0.6, HB.h / 2 - 0.55, 0.3, zr + 0.1)]));
  e.push(boxAt(0.9, 1.0, 0.1, 0, HB.cy + 0.1, zr + 0.13));
  [-1.2, 1.2].forEach((x) => range(-0.3, 0.5, 0.2).forEach((y) => e.push(boxAt(0.7, 0.07, 0.06, x, HB.cy + y, zr + 0.13))));
  [-1.55, 1.55].forEach((x) => { e.push(rodBetween(V([x, HB.cy + 0.4, zr - 0.2]), V([x, HB.cy + 0.4, zr + 0.35]), 0.08, 8)); e.push(rodBetween(V([x, HB.cy + 0.4, zr + 0.35]), V([x, 2.5, zr + 0.35]), 0.08, 8)); });
  // side service ladders along the back half
  [-1, 1].forEach((sd) => [zr - 1.6, zr - 2.2].forEach((z) => e.push(boxAt(0.06, HB.h - 1.3, 0.06, sd * (HB.w / 2 + 0.03), HB.cy, z))));
  [-1, 1].forEach((sd) => range(-0.55, 0.55, 0.22).forEach((y) => e.push(boxAt(0.05, 0.04, 0.66, sd * (HB.w / 2 + 0.05), HB.cy + y, zr - 1.9))));
  // struts down to the hangar collar
  [-1.6, 1.6].forEach((x) => e.push(rodBetween(V([x, HB.cy - HB.h / 2 + 0.1, -5.9]), V([x, 3.0, -6.5]), 0.12)));
  part.entranceHub.push(...e);
  part.beacons.push(bake([-1, 1].flatMap((s) => [rodBetween(V([s * 1.6, HB.cy + HB.h / 2 - 0.1, HB.zf + 0.5]), V([s * 1.6, HB.cy + HB.h / 2 + 0.8, HB.zf + 0.5]), 0.035, 6), boxAt(0.16, 0.16, 0.16, s * 1.6, HB.cy + HB.h / 2 + 0.85, HB.zf + 0.5)])));
}

// ============================================================
// HABITAT PODS: three capsules half-buried in the rock, windows only on
// the side that faces out.
// ============================================================
[new THREE.Vector3(0.8, 0.5, 0.3), new THREE.Vector3(0.1, 0.55, 0.85), new THREE.Vector3(-0.7, 0.5, 0.5)].forEach((dir) => {
  const M = surfaceFrame(dir, 0.35), p = [], r = 0.8, len = 2.6;
  p.push(loftRings([circle(0.001, -len / 2 - 0.5, 20), circle(0.5, -len / 2 - 0.35, 20), circle(r, -len / 2, 20), circle(r, len / 2, 20), circle(0.5, len / 2 + 0.35, 20), circle(0.001, len / 2 + 0.5, 20)]));
  [-0.6, 0.6].forEach((z) => p.push(loftRings([circle(r + 0.04, z - 0.06, 20), circle(r + 0.04, z + 0.06, 20)])));
  p.push(bake(facetWindows(r, 20, range(-1.05, -0.8, 0.25).concat(range(-0.35, 0.35, 0.23), range(0.8, 1.05, 0.25)), 0.18, 0.13, 0, 0, (f) => Math.sin(f) < 0.55)));
  part.habitats.push(...place(p, M));
});

// ============================================================
// RADIATORS at the back: a truss boom out of the rock and two pairs of
// big ribbed heat fins.
// ============================================================
{
  const r = [], h = 0.25, z0 = 3.0, z1 = 12.0;
  [[h, h], [-h, h], [-h, -h], [h, -h]].forEach(([x, y]) => r.push(beamBetween(V([x, y, z0]), V([x, y, z1]), 0.1)));
  for (let z = z0; z < z1 - 0.1; z += 0.5) { r.push(beamBetween(V([h, h, z]), V([-h, h, z + 0.5]), 0.05), beamBetween(V([h, -h, z]), V([-h, -h, z + 0.5]), 0.05), beamBetween(V([h, h, z]), V([h, -h, z + 0.5]), 0.05), beamBetween(V([-h, h, z]), V([-h, -h, z + 0.5]), 0.05)); }
  r.push(boxAt(0.8, 0.8, 0.5, 0, 0, z1));
  [[8.6, 10.0], [10.4, 11.8]].forEach(([za, zb]) => [-1, 1].forEach((s) => {
    r.push(boxAt(4.2, 0.08, zb - za, s * (h + 2.05), 0, (za + zb) / 2));
    range(0.4, 3.9, 0.5).forEach((x) => r.push(boxAt(0.06, 0.16, zb - za, s * (h + x), 0, (za + zb) / 2)));
    r.push(boxAt(4.3, 0.18, 0.12, s * (h + 2.1), 0, za), boxAt(4.3, 0.18, 0.12, s * (h + 2.1), 0, zb));
  }));
  part.radiators.push(bake(r));
  part.beacons.push(bake([rodBetween(V([0, 0.3, z1]), V([0, 1.4, z1]), 0.035, 6), boxAt(0.16, 0.16, 0.16, 0, 1.45, z1)]));
}

// ============================================================
// BEACONS round the rock and deck
// ============================================================
[new THREE.Vector3(-0.55, 0.8, -0.2), new THREE.Vector3(0.6, -0.5, 0.6), new THREE.Vector3(-0.7, -0.6, 0.1), new THREE.Vector3(-0.2, 0.3, 0.95)].forEach((dir) => {
  const M = surfaceFrame(dir, 0.4);
  part.beacons.push(bake(place([rodBetween(V([0, -0.1, 0]), V([0, 1.5, 0]), 0.05, 6), boxAt(0.2, 0.2, 0.2, 0, 1.55, 0)], M)));
});
part.beacons.push(bake([-1, 1].map((s) => boxAt(0.2, 0.2, 0.2, s * 2.3, DECK.y + 0.25, DECK.z1 + 0.15))));

addGroupPart("rock", "Asteroid rock", groupOf(part.rock), part.rock);
addGroupPart("hangar", "Hangar mouth", groupOf(part.hangar), part.hangar);
addGroupPart("deck", "Repair deck", groupOf(part.deck), part.deck);
addGroupPart("cradle", "Empty ship cradle", groupOf(part.cradle), part.cradle);
addGroupPart("towers", "Welding-light towers", groupOf(part.towers), part.towers);
addGroupPart("racks", "Spare-part racks (in the hangar)", groupOf(part.racks), part.racks);
addGroupPart("clutter", "Work clutter", groupOf(part.clutter), part.clutter);
addGroupPart("entranceHub", "Entrance hub (for docking)", groupOf(part.entranceHub), part.entranceHub);
addGroupPart("habitats", "Habitat pods", groupOf(part.habitats), part.habitats);
addGroupPart("radiators", "Radiators", groupOf(part.radiators), part.radiators);
addGroupPart("beacons", "Beacons", groupOf(part.beacons), part.beacons);
ship.scale.setScalar(10);
