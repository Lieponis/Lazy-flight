// ============================================================
// DOUBLE BUBBLE — a grand science observatory (concept, plain grey).
// Story: two great spheres sit side by side, joined by a fat windowed
// drum where the scientists meet for lunch. The LEFT sphere welcomes
// visitors through the ENTRANCE HUB on its outer end, in line with the drum (docking entrances are
// added later by Agent 8). The RIGHT sphere listens to the stars with a
// RADIO DISH ARRAY. Both wear GLASS LAB DOMES on top, and long SENSOR
// BOOMS reach out with instruments sniffing at space.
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
const ringBand = (r0, r1, z0, z1, seg = 64) => revolve([[r0, z0], [r1, z0], [r1, z1], [r0, z1]], seg);
// frame whose local x points along d
function frameAlong(d, pos) {
  const x = d.clone().normalize(); let up = new THREE.Vector3(0, 1, 0); if (Math.abs(x.y) > 0.9) up = new THREE.Vector3(0, 0, 1);
  const z = new THREE.Vector3().crossVectors(x, up).normalize(), y = new THREE.Vector3().crossVectors(z, x).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(pos);
}
function truss(x0, x1, h = 0.2, rail = 0.08, brace = 0.04, step = 0.45) {
  const m = [], cs = [[h, h], [-h, h], [-h, -h], [h, -h]];
  cs.forEach(([y, z]) => m.push(beamBetween(V([x0, y, z]), V([x1, y, z]), rail)));
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let f = 0; f < 4; f++) {
    const a = cs[f], b = cs[(f + 1) % 4];
    for (let i = 0; i < n; i++) { const xa = x0 + ((x1 - x0) * i) / n, xb = x0 + ((x1 - x0) * (i + 1)) / n, p = i % 2 ? [a, b] : [b, a]; m.push(beamBetween(V([xa, ...p[0]]), V([xb, ...p[1]]), brace)); }
  }
  return m;
}
// axis turns: build along z, then stand it on y or lay it along x
const Z2Y = new THREE.Matrix4().makeRotationX(-Math.PI / 2), Z2X = new THREE.Matrix4().makeRotationY(Math.PI / 2);
const at = (M, x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(M);

const R = 3.3, C = 4.3, BAND = 3.26;
const part = { spheres: [], drum: [], domes: [], entranceHub: [], dishes: [], booms: [], beacons: [] };

// ============================================================
// TWIN SPHERES: each a globe (axis upright) with a raised windowed belt
// round its middle, two latitude ribs, and rows of windows.
// ============================================================
[-1, 1].forEach((side) => {
  const cx = side * C, s = [];
  const sec = [[0.001, -R]];
  for (let z = -R + 0.15; z < -0.85; z += 0.15) sec.push([Math.sqrt(R * R - z * z), z]);
  sec.push([BAND, -0.8], [BAND, 0.8]);
  for (let z = 0.85; z < R - 0.1; z += 0.15) sec.push([Math.sqrt(R * R - z * z), z]);
  sec.push([0.001, R]);
  const globe = revolve(sec, 48); globe.applyMatrix4(at(Z2Y, cx, 0, 0)); s.push(globe);
  [[-0.86, -0.78], [0.78, 0.86]].forEach(([a, b]) => { const r = ringBand(BAND - 0.05, BAND + 0.06, a, b, 48); r.applyMatrix4(at(Z2Y, cx, 0, 0)); s.push(r); });
  [-2.0, 2.0].forEach((y) => { const rr = Math.sqrt(R * R - y * y); const r = ringBand(rr - 0.1, rr + 0.06, y - 0.06, y + 0.06, 48); r.applyMatrix4(at(Z2Y, cx, 0, 0)); s.push(r); });
  // belt windows (facet angle f points to world (cos f, 0, -sin f)); gaps where the drum and the hub join
  const skip = (f) => { const wx = Math.cos(f), wz = -Math.sin(f); if (wx * -side > 0.62) return true; if (side < 0 && wx < -0.9) return true; return false; };
  const w = facetWindows(BAND, 48, range(-0.6, 0.6, 0.2), 0.3, 0.12, 0, 0, skip); w.forEach((m) => m.applyMatrix4(at(Z2Y, cx, 0, 0)));
  s.push(bake(w));
  part.spheres.push(...s);
});

// ============================================================
// CENTRAL DRUM: a fat cylinder across between the spheres, bands at
// each end and the middle, and two rows of windows each side.
// ============================================================
{
  const rD = 2.1, L = C - 0.4, d = [];
  d.push(loftRings([circle(rD, -L, 32), circle(rD, L, 32)]));
  [-L + 0.9, 0, L - 0.9].forEach((x) => d.push(loftRings([circle(rD + 0.08, x - 0.12, 32), circle(rD + 0.08, x + 0.12, 32)])));
  d.push(bake(facetWindows(rD, 32, range(-L + 1.3, -0.4, 0.24).concat(range(0.4, L - 1.3, 0.24)), 0.28, 0.13, 0, 0, (f) => Math.abs(Math.cos(f)) > 0.75)));
  part.drum.push(...place(d, Z2X));
}

// ============================================================
// GLASS LAB DOMES on top of both spheres: a collar ring, a dome with
// meridian ribs and a top lantern.
// ============================================================
[[-1, 1.55], [1, 1.85]].forEach(([side, rd]) => {
  const cx = side * C, y0 = Math.sqrt(R * R - rd * rd) - 0.25, d = [];
  d.push(loftRings([circle(rd + 0.1, 0, 32), circle(rd + 0.1, 0.55, 32), circle(rd, 0.6, 32)]));
  const H = rd * 1.12, E = (a, grow = 0) => [(rd + grow) * Math.cos(a * DEG), 0.55 + (H + grow) * Math.sin(a * DEG)];
  const sec = [[0.001, 0.55]]; for (let a = 0; a <= 90; a += 7.5) { const [r, z] = E(a); sec.push([r + 0.001, z]); }
  d.push(revolve(sec, 48));
  // slim frame: 16 meridian ribs and 4 rings following the tall dome
  const ribs = [];
  for (let k = 0; k < 16; k++) {
    const t = (k * 2 * Math.PI) / 16;
    for (let a = 0; a < 90; a += 7.5) {
      const p = (aa) => { const [r, z] = E(Math.min(90, aa), 0.02); return V([r * Math.cos(t), r * Math.sin(t), z]); };
      ribs.push(beamBetween(p(a), p(a + 7.5), 0.04));
    }
  }
  d.push(bake(ribs));
  [20, 40, 58, 74].forEach((a) => { const [r0, z0] = E(a); d.push(ringBand(r0 - 0.04, r0 + 0.04, z0 - 0.03, z0 + 0.03, 48)); });
  d.push(loftRings([circle(0.24, 0.55 + H - 0.05, 12), circle(0.24, 0.55 + H + 0.3, 12), circle(0.1, 0.55 + H + 0.45, 12)]));
  part.domes.push(...place(d, at(Z2Y, cx, y0, 0)));
});

// ============================================================
// ENTRANCE HUB on the outer end of the left sphere, in line with the
// central drum (station reads hub - sphere - drum - sphere). A compact
// bevelled block; its flat outer face is left closed: Agent 8 adds the
// docking entrances there.
// ============================================================
{
  const e = [], HB = { x0: -C - R + 0.6, x1: -C - R - 1.5, hw: 1.1, hh: 0.85 };
  const sec = (a, b, c, x) => [[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]].map(([z, y]) => [x, y, z]);
  e.push(loftRings([sec(HB.hw, HB.hh, 0.3, HB.x0), sec(HB.hw, HB.hh, 0.3, HB.x1 + 0.2), sec(HB.hw - 0.18, HB.hh - 0.18, 0.22, HB.x1)]));
  // collar where it meets the sphere, and a band near the face
  [HB.x0 - 0.55, HB.x1 + 0.55].forEach((x) => e.push(loftRings([sec(HB.hw + 0.06, HB.hh + 0.06, 0.33, x - 0.08), sec(HB.hw + 0.06, HB.hh + 0.06, 0.33, x + 0.08)])));
  // outer face: raised frame and centre panel (closed)
  e.push(loftRings([sec(HB.hw - 0.35, HB.hh - 0.35, 0.18, HB.x1 + 0.02), sec(HB.hw - 0.35, HB.hh - 0.35, 0.18, HB.x1 - 0.08)]));
  e.push(loftRings([sec(HB.hw - 0.6, HB.hh - 0.55, 0.12, HB.x1 + 0.02), sec(HB.hw - 0.6, HB.hh - 0.55, 0.12, HB.x1 - 0.13)]));
  // windows on both sides and the top, between collar and band
  const wins = [], xa = HB.x1 + 0.8, xb = HB.x0 - 0.85;
  range(Math.min(xa, xb), Math.max(xa, xb), 0.2).forEach((x) => {
    [-1, 1].forEach((sd) => wins.push(windowPane(0.12, 0.03, 0.2, x, 0.15, sd * HB.hw, 0), windowPane(0.12, 0.03, 0.2, x, -0.25, sd * HB.hw, 0)));
    wins.push(windowPane(0.12, 0.03, 0.3, x, HB.hh, 0));
  });
  // side windows: thin along z -> turn them so the thin side faces out (+/- z)
  wins.forEach((w) => { if (Math.abs(w.position.z) > 0.5) { w.rotation.set(Math.PI / 2, 0, 0); } });
  e.push(bake(wins));
  part.entranceHub.push(...e);
  part.beacons.push(bake([-1, 1].flatMap((sd) => [rodBetween(V([HB.x1 + 0.4, HB.hh - 0.1, sd * 0.6]), V([HB.x1 + 0.4, HB.hh + 0.6, sd * 0.6]), 0.03, 6), boxAt(0.13, 0.13, 0.13, HB.x1 + 0.4, HB.hh + 0.64, sd * 0.6)])));
}

// ============================================================
// RADIO DISH ARRAY on the right sphere (and one big dish under the
// drum): each dish on a mast, with a feed horn held by three legs.
// ============================================================
function dishOn(dir, base, mastLen, rDish) {
  const d = dir.clone().normalize(), out = [];
  const top = base.clone().addScaledVector(d, mastLen);
  out.push(rodBetween(base.clone().addScaledVector(d, -0.4), top, 0.09, 10));
  const collar = loftRings([circle(0.2, -0.2, 12), circle(0.2, 0.0, 12)]); collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); collar.position.copy(top); out.push(collar);
  // the bowl: opens away from the mast
  const bowl = revolve([[0.001, 0.0], [rDish, rDish * 0.32], [rDish * 1.04, rDish * 0.28], [0.001, -0.06]], 32);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
  bowl.quaternion.copy(q); bowl.position.copy(top); out.push(bowl);
  const focus = top.clone().addScaledVector(d, rDish * 0.85);
  const f = frameAlong(d, new THREE.Vector3()), ex = new THREE.Vector3(), ey = new THREE.Vector3(), ez = new THREE.Vector3(); f.extractBasis(ex, ey, ez);
  [0, 120, 240].forEach((a) => {
    const rim = top.clone().addScaledVector(d, rDish * 0.27).addScaledVector(ey, Math.cos(a * DEG) * rDish * 0.93).addScaledVector(ez, Math.sin(a * DEG) * rDish * 0.93);
    out.push(rodBetween(rim, focus, 0.03, 6));
  });
  const horn = boxAt(0.18, 0.18, 0.18, focus.x, focus.y, focus.z); horn.quaternion.copy(q); out.push(horn);
  return out;
}
{
  const cr = new THREE.Vector3(C, 0, 0);
  // a cluster of small dishes round the right sphere's outer and back side
  [[0.3, 0.5, 0.8, 0.6], [0.7, 0.45, 0.55, 0.55], [0.9, 0.4, 0.15, 0.7], [0.9, -0.42, 0.15, 0.55], [0.65, -0.45, 0.6, 0.6], [0.25, -0.5, 0.82, 0.5], [0.0, 0.42, 0.9, 0.65], [0.5, 0.8, 0.3, 0.5]]
    .forEach(([x, y, z, rd], k) => { const dd = new THREE.Vector3(x, y, z).normalize(); part.dishes.push(bake(dishOn(dd, cr.clone().addScaledVector(dd, R - 0.2), 0.55 + (k % 3) * 0.2, rd))); });
  // a neat row of three under the drum
  [-1.6, 0, 1.6].forEach((x) => part.dishes.push(bake(dishOn(new THREE.Vector3(0, -1, 0.25), new THREE.Vector3(x, -1.95, 0.0), 0.7, 0.75))));
}

// ============================================================
// SENSOR BOOMS: long trusses with instrument pods at the tips.
// ============================================================
function boom(base, dir, len) {
  const d = dir.clone().normalize(), M = frameAlong(d, base), b = truss(-0.4, len);
  const pod = loftRings([hexRing(0.2, 0), hexRing(0.38, 0.2), hexRing(0.38, 0.9), hexRing(0.2, 1.1)]); pod.applyMatrix4(at(Z2X, len - 0.15, 0, 0)); b.push(pod);
  [[0.3, 0.9], [-0.3, 0.7], [0, 1.2]].forEach(([y, l], k) => { b.push(rodBetween(V([len + 0.6, y * 0.5, k ? -0.15 : 0.15]), V([len + 0.6 + l * 0.5, y, k ? -0.35 : 0.35]), 0.025, 6), boxAt(0.1, 0.1, 0.1, len + 0.6 + l * 0.5, y, k ? -0.35 : 0.35)); });
  b.push(rodBetween(V([len + 0.95, 0, 0]), V([len + 1.8, 0, 0]), 0.03, 6), boxAt(0.14, 0.14, 0.14, len + 1.8, 0, 0));
  return place(b, M);
}
part.booms.push(bake(boom(new THREE.Vector3(-C - 0.9, R - 0.6, 1.0), new THREE.Vector3(-0.5, 0.85, 0.45), 3.8)));
part.booms.push(bake(boom(new THREE.Vector3(-C - 0.6, -R + 0.4, 0.6), new THREE.Vector3(-0.25, -1, 0.3), 3.4)));
part.booms.push(bake(boom(new THREE.Vector3(C + 1.2, R - 0.5, -1.0), new THREE.Vector3(0.45, 0.9, -0.35), 3.6)));

// beacons on the drum and the spheres' outer poles
part.beacons.push(bake([rodBetween(V([0, 2.0, 0]), V([0, 3.0, 0]), 0.04, 6), boxAt(0.18, 0.18, 0.18, 0, 3.05, 0)]));
part.beacons.push(bake([-1, 1].flatMap((s) => [rodBetween(V([s * (C + 2.3), -2.2, -0.6]), V([s * (C + 2.8), -2.9, -0.9]), 0.04, 6), boxAt(0.16, 0.16, 0.16, s * (C + 2.8), -2.9, -0.9)])));

addGroupPart("spheres", "Twin spheres", groupOf(part.spheres), part.spheres);
addGroupPart("drum", "Central drum", groupOf(part.drum), part.drum);
addGroupPart("domes", "Glass lab domes", groupOf(part.domes), part.domes);
addGroupPart("entranceHub", "Entrance hub (for docking)", groupOf(part.entranceHub), part.entranceHub);
addGroupPart("dishes", "Radio dish array", groupOf(part.dishes), part.dishes);
addGroupPart("booms", "Sensor booms", groupOf(part.booms), part.booms);
addGroupPart("beacons", "Beacons", groupOf(part.beacons), part.beacons);
ship.scale.setScalar(10);
