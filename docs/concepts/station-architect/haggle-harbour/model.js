// ============================================================
// HAGGLE HARBOUR — a grand trade / market station (concept, plain grey).
// Story: traders from all over the sector meet at the big round EXCHANGE
// CORE, where the market floor runs round its windowed belt. Six truss
// ARMS reach out like a star: two hold long WAREHOUSES, two hold open
// CONTAINER YARDS piled high with cargo boxes, and the top and bottom arms
// carry clusters of round fuel TANKS. Behind the core stands the stacked
// EXCHANGE TOWER where prices are set, and big lit BILLBOARDS face
// arriving ships to shout the day's best deals.
// Front = -z (the dock face, left closed: Agent 8 adds the entrances).
// Built in design units, then scaled x10. Every piece overlaps what it hangs on.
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
// move finished pieces into an arm's frame (keeps each piece a normal mesh)
function place(meshes, M) { meshes.forEach((m) => m.applyMatrix4(M)); return meshes; }
// frame for an arm at angle th around the core: local x points out along the arm,
// local y is sideways, local z stays the station's front-back axis
function armFrame(th) {
  const d = new THREE.Vector3(Math.cos(th), Math.sin(th), 0), t = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0);
  return new THREE.Matrix4().makeBasis(d, t, new THREE.Vector3(0, 0, 1));
}
// tiny repeatable "random" number from a few integers (same every time)
const hash = (...n) => { let h = 2166136261; n.forEach((v) => { h = Math.imul(h ^ (v + 7), 16777619); }); return ((h >>> 0) % 1000) / 1000; };
// a square box truss along local x: four rails, zig-zag bracing and rungs on all four faces
function truss(x0, x1, h = 0.25, rail = 0.1, brace = 0.05, step = 0.5) {
  const m = [], cs = [[h, h], [-h, h], [-h, -h], [h, -h]];
  cs.forEach(([y, z]) => m.push(beamBetween(V([x0, y, z]), V([x1, y, z]), rail)));
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let f = 0; f < 4; f++) {
    const a = cs[f], b = cs[(f + 1) % 4];
    for (let i = 0; i < n; i++) {
      const xa = x0 + ((x1 - x0) * i) / n, xb = x0 + ((x1 - x0) * (i + 1)) / n, p = i % 2 ? [a, b] : [b, a];
      m.push(beamBetween(V([xa, ...p[0]]), V([xb, ...p[1]]), brace));
    }
    for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n; m.push(beamBetween(V([x, ...a]), V([x, ...b]), brace)); }
  }
  return m;
}
// a solid ring (annulus) of rectangular section, around the station axis
const ringBand = (r0, r1, z0, z1, seg = 64) => revolve([[r0, z0], [r1, z0], [r1, z1], [r0, z1]], seg);
// window panes on the flat facets of a 24-sided (or n-sided) cylinder, axis = local z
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

const CORE = { R: 3.2, band: 3.1, front: -2.7 };
const ARM_L = 7.0;
const ARMS = [
  { th: 30 * DEG, kind: "warehouse" }, { th: 90 * DEG, kind: "tanks" }, { th: 150 * DEG, kind: "yard" },
  { th: 210 * DEG, kind: "warehouse" }, { th: 270 * DEG, kind: "tanks" }, { th: 330 * DEG, kind: "yard" },
];
const part = { core: [], arms: [], warehouses: [], tanks: [], yards: [], tower: [], billboards: [], beacons: [] };

// ============================================================
// EXCHANGE CORE: a big globe with a flat closed front face, a raised
// cylindrical market belt round its middle (rows of windows), rim bands
// and two latitude ribs.
// ============================================================
{
  const sec = [[0, CORE.front], [Math.sqrt(CORE.R ** 2 - CORE.front ** 2), CORE.front]];
  for (let z = -2.55; z <= -1.2; z += 0.15) sec.push([Math.sqrt(CORE.R ** 2 - z * z), z]);
  sec.push([CORE.band, -1.1], [CORE.band, 1.1]);
  for (let z = 1.2; z <= 3.15; z += 0.15) sec.push([Math.sqrt(CORE.R ** 2 - z * z), z]);
  sec.push([0, CORE.R]);
  part.core.push(revolve(sec, 48));
  part.core.push(ringBand(3.04, 3.17, -1.16, -1.04, 48), ringBand(3.04, 3.17, 1.04, 1.16, 48));
  part.core.push(ringBand(2.4, 2.56, -2.05, -1.95, 48), ringBand(2.4, 2.56, 1.95, 2.05, 48));
  // front face: raised ring frame and a centre panel (closed; entrances come later)
  part.core.push(ringBand(1.25, 1.6, CORE.front - 0.08, CORE.front + 0.02, 48), ringBand(0.001, 0.9, CORE.front - 0.06, CORE.front + 0.02, 48));
  // market belt windows: 7 rows on the belt's flat facets, leaving room where arms join
  const nearArm = (f) => ARMS.some((a) => Math.abs(Math.atan2(Math.sin(f - a.th), Math.cos(f - a.th))) < 13 * DEG);
  part.core.push(bake(facetWindows(CORE.band, 48, range(-0.75, 0.75, 0.25), 0.3, 0.13, 0, 0, nearArm)));
}

// ============================================================
// ARMS: a box truss from inside the core out to each module, with a
// round socket collar where it leaves the core.
// ============================================================
ARMS.forEach((arm) => {
  const M = armFrame(arm.th), pieces = truss(2.7, ARM_L + 0.3);
  const collar = loftRings([circle(0.5, 0, 16), circle(0.5, 0.8, 16), circle(0.38, 1.0, 16)]);
  collar.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(2.75, 0, 0));
  pieces.push(collar);
  part.arms.push(bake(place(pieces, M)));
});

// ============================================================
// MODULES at the arm tips (mixed shapes)
// ============================================================
ARMS.forEach((arm, ai) => {
  const M = armFrame(arm.th), L = ARM_L;
  if (arm.kind === "warehouse") {
    // long warehouse can lying front-to-back, windows all round except the arm side
    const cx = L + 1.25, r = 1.2, body = [], wins = [], sign = [], lamp = [];
    body.push(loftRings([circle(0.7, -2.3, 24, cx), circle(1.1, -2.15, 24, cx), circle(r, -1.95, 24, cx), circle(r, 1.95, 24, cx), circle(1.1, 2.15, 24, cx), circle(0.7, 2.3, 24, cx)]));
    [-1.0, 1.0].forEach((z) => body.push(loftRings([circle(r + 0.05, z - 0.08, 24, cx), circle(r + 0.05, z + 0.08, 24, cx)])));
    wins.push(...facetWindows(r, 24, range(-1.75, -1.2, 0.18).concat(range(-0.75, 0.75, 0.25), range(1.2, 1.75, 0.18)), 0.22, 0.12, cx, 0, (f) => Math.cos(f) < -0.55));
    body.push(bake(wins));
    // billboard facing arriving ships, on two struts from the front cap
    sign.push(boxAt(1.8, 3.0, 0.12, cx, 0, -3.0));
    [[0, 1.56, 1.98, 0.2], [0, -1.56, 1.98, 0.2], [0.96, 0, 0.18, 3.3], [-0.96, 0, 0.18, 3.3]].forEach(([dx, dy, sx, sy]) => sign.push(boxAt(dy ? sx : 0.18, dy ? 0.18 : sy, 0.2, cx + dx, dy, -3.0)));
    [-0.45, 0, 0.45].forEach((dx, k) => sign.push(boxAt(0.2, k === 1 ? 2.4 : 1.8, 0.04, cx + dx, 0, -3.06)));
    [-0.3, 0.3].forEach((dy) => sign.push(rodBetween(V([cx, dy, -2.25]), V([cx, dy, -2.97]), 0.06)));
    lamp.push(rodBetween(V([cx, 0, 2.25]), V([cx, 0, 2.85]), 0.035, 6), boxAt(0.16, 0.16, 0.16, cx, 0, 2.9));
    part.warehouses.push(...place(body, M)); part.billboards.push(bake(place(sign, M))); part.beacons.push(bake(place(lamp, M)));
  }
  if (arm.kind === "tanks") {
    // three round fuel tanks round a hex hub
    const hubM = loftRings([hexRing(0.32, 0), hexRing(0.45, 0.15), hexRing(0.45, 2.05), hexRing(0.32, 2.2)]);
    hubM.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(L - 0.05, 0, 0));
    const t = [hubM], lamp = [];
    [90, 210, 330].forEach((deg) => {
      const y = 0.95 * Math.cos(deg * DEG), z = 0.95 * Math.sin(deg * DEG), cx = L + 1.1;
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.8, 20, 14), partMaterial()); s.position.set(cx, y, z); t.push(s);
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.79, 0.045, 6, 28), partMaterial()); belt.position.set(cx, y, z); belt.rotation.y = Math.PI / 2; t.push(belt);
      t.push(rodBetween(V([cx - 0.75, y * 0.6, z * 0.6]), V([cx - 0.75, y * 0.35, z * 0.35]), 0.07, 8));
    });
    lamp.push(rodBetween(V([L + 2.1, 0, 0]), V([L + 2.75, 0, 0]), 0.035, 6), boxAt(0.16, 0.16, 0.16, L + 2.8, 0, 0));
    part.tanks.push(bake(place(t, M))); part.beacons.push(bake(place(lamp, M)));
  }
  if (arm.kind === "yard") {
    // open container yard: a deck with cargo containers stacked on both faces
    const deck = [], boxes = [], sign = [], lamp = [];
    deck.push(boxAt(0.8, 0.9, 0.9, L + 0.1, 0, 0)); // head block the truss ends in
    deck.push(boxAt(2.7, 2.7, 0.14, L + 1.7, 0, 0));
    [[L + 1.7, 1.33, 2.7, 0.08], [L + 1.7, -1.33, 2.7, 0.08], [L + 3.02, 0, 0.08, 2.74]].forEach(([x, y, sx, sy]) => deck.push(boxAt(sx, sy, 0.22, x, y, 0)));
    [1, -1].forEach((side) => [0, 1, 2, 3].forEach((i) => [-0.62, 0.62].forEach((y, j) => {
      const h = 1 + Math.floor(hash(ai, side, i, j) * 3), x = L + 0.85 + i * 0.55;
      for (let k = 0; k < h; k++) {
        const z = side * (0.07 - 0.005 + 0.25 + k * 0.5);
        boxes.push(boxAt(0.5, 1.2, 0.5, x, y, z));
        [-0.575, 0.575].forEach((e) => boxes.push(boxAt(0.53, 0.05, 0.53, x, y + e, z)));
      }
    })));
    deck.push(bake(boxes));
    sign.push(rodBetween(V([L + 2.95, 0, -0.05]), V([L + 2.95, 0, -2.08]), 0.08));
    sign.push(boxAt(1.6, 2.6, 0.12, L + 2.95, 0, -2.1));
    [[0, 1.36, 1.78], [0, -1.36, 1.78]].forEach(([dx, dy, sx]) => sign.push(boxAt(sx, 0.16, 0.2, L + 2.95 + dx, dy, -2.1)));
    [0.75, -0.75].forEach((dx) => sign.push(boxAt(0.16, 2.88, 0.2, L + 2.95 + dx, 0, -2.1)));
    [-0.35, 0.35].forEach((dx, k) => sign.push(boxAt(0.2, k ? 1.6 : 2.1, 0.04, L + 2.95 + dx, 0, -2.16)));
    [1.3, -1.3].forEach((y) => [1, -1].forEach((s) => lamp.push(boxAt(0.14, 0.14, 0.14, L + 2.98, y, s * 0.14))));
    part.yards.push(...place(deck, M)); part.billboards.push(bake(place(sign, M))); part.beacons.push(bake(place(lamp, M)));
  }
});

// ============================================================
// EXCHANGE TOWER (behind the core): a truss out the back, then three
// stacked windowed discs on a central column, a dish and a beacon mast.
// ============================================================
{
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0));
  part.arms.push(bake(place(truss(2.9, 6.6), M)));
  part.tower.push(loftRings([circle(0.8, 6.2, 24), circle(1.05, 6.35, 24), circle(1.05, 9.5, 24), circle(0.7, 9.65, 24)]));
  const wins = [];
  [0, 1, 2].forEach((k) => {
    const z0 = 6.45 + k * 1.0;
    part.tower.push(loftRings([circle(1.0, z0, 24), circle(1.8, z0 + 0.12, 24), circle(1.8, z0 + 0.5, 24), circle(1.0, z0 + 0.62, 24)]));
    wins.push(...facetWindows(1.8, 24, [z0 + 0.31], 0.36, 0.2));
  });
  part.tower.push(bake(wins));
  const dish = revolve([[0.001, 0.0], [0.9, -0.28], [0.95, -0.24], [0.001, 0.08]], 32);
  dish.position.set(0, 0, 10.05); dish.rotation.x = Math.PI; part.tower.push(dish);
  part.tower.push(rodBetween(V([0, 0, 9.6]), V([0, 0, 10.1]), 0.1));
  part.beacons.push(bake([rodBetween(V([0.6, 0, 9.55]), V([0.6, 0, 10.6]), 0.035, 6), boxAt(0.16, 0.16, 0.16, 0.6, 0, 10.65)]));
  // core lamps on the front frame
  part.beacons.push(bake([0, 90, 180, 270].map((d) => boxAt(0.18, 0.18, 0.14, 1.42 * Math.cos(d * DEG), 1.42 * Math.sin(d * DEG), CORE.front - 0.12))));
}

addGroupPart("core", "Exchange core (market belt)", groupOf(part.core), part.core);
addGroupPart("arms", "Truss arms", groupOf(part.arms), part.arms);
addGroupPart("warehouses", "Warehouses", groupOf(part.warehouses), part.warehouses);
addGroupPart("tanks", "Fuel tank clusters", groupOf(part.tanks), part.tanks);
addGroupPart("yards", "Container yards", groupOf(part.yards), part.yards);
addGroupPart("tower", "Exchange tower", groupOf(part.tower), part.tower);
addGroupPart("billboards", "Billboards", groupOf(part.billboards), part.billboards);
addGroupPart("beacons", "Beacons", groupOf(part.beacons), part.beacons);
ship.scale.setScalar(10);
