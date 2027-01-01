// ============================================================
// SPANNER ROCK — a grand shipyard / repair dock built into an asteroid
// (concept, plain grey).
// Story: miners hollowed out a chunky potato-shaped asteroid and turned
// it into the best repair yard in the sector. A huge lit HANGAR MOUTH is
// cut into its front; a long DECK slides out of it carrying an empty SHIP
// CRADLE waiting for the next customer, ringed by WELDING-LIGHT TOWERS.
// SPARE-PART RACKS cling to the rock, the crew lives in HABITAT PODS
// half-buried in the stone, a CONTROL TOWER keeps watch on top and big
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
const part = { rock: [], hangar: [], deck: [], cradle: [], towers: [], racks: [], habitats: [], control: [], radiators: [], beacons: [] };

// ============================================================
// THE ROCK: a lumpy potato (a subdivided ball pushed in and out by
// smooth bumps, with a few craters), stretched a little.
// ============================================================
const ROCK = { R: 6.5, S: new THREE.Vector3(1.15, 0.95, 1.05) };
const CRATERS = [[0.6, 0.7, 0.35, 0.32, 0.07], [-0.7, 0.5, 0.5, 0.28, 0.06], [0.2, -0.8, 0.55, 0.35, 0.08], [-0.5, -0.4, 0.75, 0.3, 0.06], [0.9, -0.2, 0.4, 0.22, 0.05]]
  .map(([x, y, z, s, d]) => ({ c: new THREE.Vector3(x, y, z).normalize(), cosS: Math.cos(s), d }));
function rockR(v) {
  let r = 1 + 0.1 * Math.sin(2.1 * v.x + 0.7) * Math.cos(1.7 * v.y - 0.4) + 0.07 * Math.sin(3.3 * v.y + 1.9 * v.z)
    + 0.05 * Math.cos(4.1 * v.z + 2.3 * v.x) + 0.03 * Math.sin(7 * v.x + 5 * v.y + 3 * v.z);
  CRATERS.forEach(({ c, cosS, d }) => { const k = v.dot(c); if (k > cosS) { const t = (k - cosS) / (1 - cosS); r *= 1 - d * Math.sin(t * Math.PI * 0.5); } });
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
const MOUTH = { w: 6.0, h: 3.6, cy: 0.3, back: -3.2, front: -7.2 };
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
  range(-2.4, 2.4, 1.2).forEach((x) => hx.push(boxAt(0.18, h - 0.7, 0.2, x, cy, back - 0.2)));
  hx.push(boxAt(w - 0.4, 0.25, 0.2, 0, cy + 0.6, back - 0.25));
  // ceiling light bars across the hangar, resting in the side walls
  [-6.4, -5.2, -4.0].forEach((z) => hx.push(boxAt(w + 0.2, 0.12, 0.3, 0, cy + h / 2 - 0.06, z)));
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
const DECK = { w: 3.6, y: MOUTH.cy - MOUTH.h / 2 + 0.15, z0: MOUTH.back + 0.2, z1: -12.0 };
{
  const d = [];
  d.push(boxAt(DECK.w, 0.3, DECK.z0 - DECK.z1, 0, DECK.y, (DECK.z0 + DECK.z1) / 2));
  [-1, 1].forEach((s) => {
    d.push(rodBetween(V([s * 1.5, DECK.y - 0.1, -11.4]), V([s * 1.5, MOUTH.cy - MOUTH.h / 2 - 0.35, MOUTH.front + 0.25]), 0.12));
    for (let z = DECK.z1 + 0.2; z < MOUTH.front; z += 0.6) d.push(rodBetween(V([s * 1.72, DECK.y + 0.1, z]), V([s * 1.72, DECK.y + 0.55, z]), 0.025, 6));
    d.push(beamBetween(V([s * 1.72, DECK.y + 0.55, DECK.z1 + 0.2]), V([s * 1.72, DECK.y + 0.55, MOUTH.front - 0.2]), 0.05));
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
  const t = [], x = s * 1.45, y0 = DECK.y + 0.15, H = 3.4, r = 0.16;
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
// SPARE-PART RACKS on the rock: a footing sunk into the stone, a frame
// with two shelves, engines, hull panels and crates neatly stacked.
// ============================================================
[new THREE.Vector3(0.9, 0.3, -0.45), new THREE.Vector3(-0.9, 0.15, -0.45), new THREE.Vector3(0.35, -0.85, -0.35)].forEach((dir) => {
  const r = [], M = surfaceFrame(dir, 0.55);
  r.push(boxAt(3.2, 0.9, 1.6, 0, 0, 0));
  [[-1.45, -0.65], [1.45, -0.65], [-1.45, 0.65], [1.45, 0.65]].forEach(([x, z]) => r.push(boxAt(0.12, 2.6, 0.12, x, 1.7, z)));
  [1.25, 2.2, 3.0].forEach((y) => r.push(boxAt(3.02, 0.08, 1.42, 0, y, 0)));
  // engines on the lower shelf (lying sideways): can + nozzle
  [-0.75, 0.75].forEach((x) => {
    const can = loftRings([circle(0.28, -0.55, 12), circle(0.32, -0.45, 12), circle(0.32, 0.3, 12), circle(0.2, 0.55, 12)]);
    can.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, 1.29 + 0.32, 0));
    const noz = loftRings([circle(0.2, 0, 12), circle(0.3, 0.3, 12)], false, true);
    noz.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x + 0.5, 1.29 + 0.32, 0));
    r.push(can, noz);
  });
  // hull panels stacked on the middle shelf
  [0, 1, 2, 3].forEach((k) => r.push(boxAt(2.4 - k * 0.2, 0.06, 1.2 - k * 0.08, 0, 2.24 + 0.04 + k * 0.06, 0)));
  // crates on the top shelf
  [-1.0, -0.35, 0.4, 1.05].forEach((x, k) => r.push(boxAt(0.5, 0.4 + (k % 2) * 0.15, 0.6, x, 3.04 + (0.4 + (k % 2) * 0.15) / 2, (k % 2 ? 0.25 : -0.2))));
  part.racks.push(bake(place(r, M)));
});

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
// CONTROL TOWER on top of the rock: a footing, a column, a windowed cab,
// a dish and a beacon.
// ============================================================
{
  const M = surfaceFrame(new THREE.Vector3(0, 1, -0.25), 0.9), c = [];
  const yUp = (geo) => { geo.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2)); return geo; };
  c.push(yUp(loftRings([circle(1.5, 0, 24), circle(1.5, 1.2, 24), circle(1.0, 1.5, 24)])));
  c.push(yUp(loftRings([circle(0.55, 1.4, 16), circle(0.55, 4.0, 16)])));
  c.push(yUp(loftRings([circle(0.9, 3.9, 24), circle(1.4, 4.2, 24), circle(1.4, 4.9, 24), circle(1.1, 5.2, 24), circle(0.4, 5.35, 24)])));
  const w = facetWindows(1.4, 24, [4.55], 0.3, 0.42); w.forEach((m) => m.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2))); c.push(bake(w));
  const dish = revolve([[0.001, 0.0], [0.8, 0.25], [0.85, 0.21], [0.001, -0.08]], 28); dish.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 5.8, 0)); c.push(dish);
  c.push(rodBetween(V([0, 5.3, 0]), V([0, 5.85, 0]), 0.08));
  part.control.push(...place(c, M));
  part.beacons.push(bake(place([rodBetween(V([0.6, 5.2, 0]), V([0.6, 6.6, 0]), 0.035, 6), boxAt(0.16, 0.16, 0.16, 0.6, 6.65, 0)], M)));
}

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
part.beacons.push(bake([-1, 1].map((s) => boxAt(0.2, 0.2, 0.2, s * 1.6, DECK.y + 0.25, DECK.z1 + 0.15))));

addGroupPart("rock", "Asteroid rock", groupOf(part.rock), part.rock);
addGroupPart("hangar", "Hangar mouth", groupOf(part.hangar), part.hangar);
addGroupPart("deck", "Repair deck", groupOf(part.deck), part.deck);
addGroupPart("cradle", "Empty ship cradle", groupOf(part.cradle), part.cradle);
addGroupPart("towers", "Welding-light towers", groupOf(part.towers), part.towers);
addGroupPart("racks", "Spare-part racks", groupOf(part.racks), part.racks);
addGroupPart("habitats", "Habitat pods", groupOf(part.habitats), part.habitats);
addGroupPart("control", "Control tower", groupOf(part.control), part.control);
addGroupPart("radiators", "Radiators", groupOf(part.radiators), part.radiators);
addGroupPart("beacons", "Beacons", groupOf(part.beacons), part.beacons);
ship.scale.setScalar(10);
