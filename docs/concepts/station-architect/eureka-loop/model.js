// ============================================================
// EUREKA LOOP — a grand research camp, round starport family
// (outpost concept, plain grey). No ground is modelled: everything stands
// level on y = 0 (the courtyard is open planet ground).
// Story: scientists work in a big round RING OF LABS circling an open
// courtyard. In the middle stands the THINK TANK, a round meeting drum
// under a dome, joined to the ring by four glass WALKWAY BRIDGES; another
// bridge leads out to the ROVER GARAGE, where six-wheeled ROVERS head off
// to explore. WEATHER MASTS sniff the wind, and visitors sign in at the
// CONTROL BLOCK in front (its front face left closed for the docking
// entrances). Front = -z, y up, design units scaled x10.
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
const range = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-9; v += s) o.push(+v.toFixed(4)); return o; };
const place = (meshes, M) => { meshes.forEach((m) => m.applyMatrix4(M)); return meshes; };
function zWindow(w, h, x, y, z) { const m = windowPane(w, 0.03, h, x, y, z); m.rotation.set(Math.PI / 2, 0, 0); return m; }
function xWindow(w, h, x, y, z) { const m = windowPane(w, 0.03, h, x, y, z); m.rotation.set(Math.PI / 2, 0, Math.PI / 2); return m; }
function facetWindows(R, n, zs, w, h, cx = 0, cy = 0, skip = () => false) {
  const out = [], ap = R * Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) { const f = ((i + 0.5) * 2 * Math.PI) / n; if (skip(f)) continue; zs.forEach((z) => out.push(windowPane(w, 0.03, h, cx + ap * Math.cos(f), cy + ap * Math.sin(f), z, f - Math.PI / 2))); }
  return out;
}
const Z2Y = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
const upright = (meshes, x, z) => place(meshes, new THREE.Matrix4().makeTranslation(x, 0, z).multiply(Z2Y));
const span = (x0, y0, z0, x1, y1, z1) => boxAt(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
// chamfered rectangle (8 points) in the x-z plane at height y
const cham = (x0, x1, z0, z1, c, y) => [[x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c], [x0 + c, z0], [x1 - c, z0]].map(([x, z]) => [x, y, z]);
// a bevelled block: straight walls up to h - b, then a bevelled top edge
const bevelBlock = (x0, x1, z0, z1, h, c, b, y0 = 0) => loftRings([cham(x0, x1, z0, z1, c, y0), cham(x0, x1, z0, z1, c, y0 + h - b), cham(x0 + b, x1 - b, z0 + b, z1 - b, Math.max(0.02, c - b * 0.4), y0 + h)]);
const bandAround = (x0, x1, z0, z1, c, y, t = 0.06, th = 0.1) => loftRings([cham(x0 - t, x1 + t, z0 - t, z1 + t, c + t * 0.4, y - th / 2), cham(x0 - t, x1 + t, z0 - t, z1 + t, c + t * 0.4, y + th / 2)]);
const ringBand = (r0, r1, z0, z1, seg = 64) => revolve([[r0, z0], [r1, z0], [r1, z1], [r0, z1]], seg);
const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// facet angle f (in the revolve's own plane) points to world direction (cos f, 0, -sin f) once stood upright
const worldAng = (f) => Math.atan2(-Math.sin(f), Math.cos(f));
// window panes on the INSIDE of a round wall (facing the centre)
function innerWindows(R, n, ys, w, h, skip = () => false) {
  const out = [], ap = R * Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) { const f = ((i + 0.5) * 2 * Math.PI) / n; if (skip(f)) continue; ys.forEach((y) => out.push(windowPane(w, 0.03, h, ap * Math.cos(f), ap * Math.sin(f), y, f + Math.PI / 2))); }
  return out;
}
// a glass walkway bridge between two points at the same height (deck y0, roof y1), on pillars
function bridge(p0, p1, y0, y1, pillars = []) {
  const d = new THREE.Vector3(p1.x - p0.x, 0, p1.z - p0.z), len = d.length(), ang = Math.atan2(d.z, d.x), b = [];
  b.push(boxAt(len, 0.1, 0.8, len / 2, y0, 0), boxAt(len, 0.1, 0.8, len / 2, y1, 0), boxAt(len, 0.06, 0.5, len / 2, y1 + 0.08, 0));
  [-0.4, 0.4].forEach((z) => { b.push(boxAt(len, y1 - y0, 0.03, len / 2, (y0 + y1) / 2, z)); range(0, len, 0.45).forEach((x) => b.push(boxAt(0.06, y1 - y0, 0.06, x, (y0 + y1) / 2, z))); });
  pillars.forEach((t) => b.push(boxAt(0.2, y0, 0.2, len * t, y0 / 2, 0), boxAt(0.42, 0.04, 0.42, len * t, 0.02, 0)));
  return place(b, new THREE.Matrix4().makeTranslation(p0.x, 0, p0.z).multiply(new THREE.Matrix4().makeRotationY(-ang)));
}

const RING = { ri: 4.0, ro: 6.0, y1: 1.8, rTi: 4.4, rTo: 5.6, y2: 2.6 };
const CORE = { r: 1.6, h: 2.3 };
const BRIDGE_ANGS = [45, 135, 225, 315].map((d) => d * DEG);
const GARAGE = { x: 10.2, z0: -1.2, z1: 3.0, r: 1.7 };
const FRONT = -Math.PI / 2, RIGHT = 0; // world angles of the control block and garage bridge
const part = { ring: [], roof: [], core: [], bridges: [], control: [], garage: [], rovers: [], weather: [], beacons: [] };

// ============================================================
// LAB RING: a big round ring building with a set-back upper tier, rim
// bands, windows outside and in, and ribs between the window bays.
// ============================================================
{
  const r = [];
  r.push(revolve([[RING.ri, 0], [RING.ro, 0], [RING.ro, RING.y1 - 0.15], [RING.ro + 0.15, RING.y1 - 0.08], [RING.ro + 0.15, RING.y1], [RING.rTo, RING.y1], [RING.rTo, RING.y2 - 0.1], [RING.rTo + 0.08, RING.y2], [RING.rTi - 0.08, RING.y2], [RING.rTi, RING.y2 - 0.1], [RING.rTi, RING.y1], [RING.ri - 0.12, RING.y1], [RING.ri - 0.12, RING.y1 - 0.08], [RING.ri, RING.y1 - 0.15]], 64));
  r.push(ringBand(RING.ro - 0.05, RING.ro + 0.07, 0.35, 0.45, 64));
  const outSkip = (f) => angDiff(worldAng(f), FRONT) < 22 * DEG || angDiff(worldAng(f), RIGHT) < 8 * DEG;
  r.push(bake(facetWindows(RING.ro, 64, [0.8, 1.25], 0.34, 0.24, 0, 0, outSkip)));
  r.push(bake(facetWindows(RING.rTo, 64, [2.2], 0.3, 0.2)));
  const inSkip = (f) => BRIDGE_ANGS.some((a) => angDiff(worldAng(f), a) < 10 * DEG);
  r.push(bake(innerWindows(RING.ri, 64, [0.8, 1.25], 0.24, 0.24, inSkip)));
  for (let i = 0; i < 64; i += 4) { const f = (i * 2 * Math.PI) / 64; if (outSkip(f) || outSkip(f + 0.05) || outSkip(f - 0.05)) continue; r.push(boxAt(0.08, 0.14, RING.y1 - 0.65, RING.ro * Math.cos(f), RING.ro * Math.sin(f), (0.5 + RING.y1 - 0.15) / 2, f)); }
  part.ring.push(...upright(r, 0, 0));
}

// ============================================================
// RING ROOF: hatches, small dishes and antennas spaced round the upper
// tier's roof.
// ============================================================
{
  const r = [], y = RING.y2, rm = (RING.rTi + RING.rTo) / 2;
  [20, 80, 160, 200, 250, 290, 340].forEach((d, k) => { const a = d * DEG, x = rm * Math.cos(a), z = rm * Math.sin(a);
    if (k % 3 === 0) { r.push(rodBetween(V([x, y - 0.02, z]), V([x, y + 0.45, z]), 0.06, 8)); const dd = revolve([[0.001, 0], [0.35, 0.12], [0.37, 0.1], [0.001, -0.04]], 20); dd.rotation.set(-Math.PI / 2 + 0.6, a, 0); dd.position.set(x, y + 0.45, z); r.push(dd); }
    else if (k % 3 === 1) { const b = boxAt(0.5, 0.18, 0.4, x, y + 0.08, z); b.rotation.y = -a; r.push(b); }
    else r.push(rodBetween(V([x, y - 0.02, z]), V([x, y + 1.2, z]), 0.03, 6), boxAt(0.1, 0.1, 0.1, x, y + 1.2, z)); });
  part.roof.push(bake(r));
  part.beacons.push(bake([0, 90, 180, 270].map((d) => boxAt(0.14, 0.14, 0.14, (RING.ro + 0.1) * Math.cos((d + 45) * DEG), RING.y1 + 0.06, (RING.ro + 0.1) * Math.sin((d + 45) * DEG)))));
}

// ============================================================
// THINK TANK: the round meeting drum in the courtyard, with a window band,
// a ribbed dome and a lantern.
// ============================================================
{
  const c = [];
  c.push(revolve([[0.001, 0], [CORE.r, 0], [CORE.r, CORE.h - 0.12], [CORE.r + 0.1, CORE.h], [0.001, CORE.h]], 32));
  c.push(ringBand(CORE.r - 0.04, CORE.r + 0.06, 0.4, 0.48, 32));
  const sec = [[0.001, CORE.h - 0.02]]; for (let a = 0; a <= 90; a += 10) sec.push([1.35 * Math.cos(a * DEG) + 0.001, CORE.h - 0.02 + 1.0 * Math.sin(a * DEG)]);
  c.push(revolve(sec, 32));
  c.push(loftRings([circle(0.22, CORE.h + 0.93, 12), circle(0.22, CORE.h + 1.2, 12), circle(0.08, CORE.h + 1.32, 12)]));
  const skip = (f) => BRIDGE_ANGS.some((a) => angDiff(worldAng(f), a) < 18 * DEG);
  c.push(bake(facetWindows(CORE.r, 32, [0.8, 1.85], 0.22, 0.26, 0, 0, skip)));
  const ribs = [];
  for (let k = 0; k < 12; k++) { const t = (k * 2 * Math.PI) / 12; for (let a = 0; a < 90; a += 15) { const p = (aa) => V([1.37 * Math.cos(aa * DEG) * Math.cos(t), 1.37 * Math.cos(aa * DEG) * Math.sin(t), CORE.h - 0.02 + 1.02 * Math.sin(aa * DEG)]); ribs.push(beamBetween(p(a), p(Math.min(90, a + 15)), 0.04)); } }
  c.push(bake(ribs));
  part.core.push(...upright(c, 0, 0));
}

// ============================================================
// WALKWAY BRIDGES: four from the Think Tank to the ring's inner wall, and
// one from the ring's outer wall to the rover garage.
// ============================================================
{
  const b = [];
  BRIDGE_ANGS.forEach((a) => { const u = V([Math.cos(a), 0, Math.sin(a)]); b.push(...bridge(u.clone().multiplyScalar(CORE.r - 0.15), u.clone().multiplyScalar(RING.ri + 0.2), 1.1, 1.65, [0.5])); });
  b.push(...bridge(V([RING.ro - 0.2, 0, 0.8]), V([GARAGE.x - 0.7, 0, 0.8]), 0.95, 1.5, [0.55]));
  part.bridges.push(bake(b));
}

// ============================================================
// CONTROL BLOCK (entrance) in front of the ring: rounded-bevel block with
// a closed flat front face, a curved visor office and side windows.
// ============================================================
{
  const c = [], x0 = -2.1, x1 = 2.1, z0 = -7.9, z1 = -5.3, h = 2.0;
  c.push(bevelBlock(x0, x1, z0, z1, h, 0.55, 0.25));
  c.push(bandAround(x0, x1, z0, z1, 0.55, 0.45));
  c.push(span(x0 + 0.65, 0.7, z0 - 0.06, x1 - 0.65, h - 0.4, z0 + 0.01), span(x0 + 1.0, 0.85, z0 - 0.1, x1 - 1.0, h - 0.6, z0 - 0.04));
  // visor office: a low drum on the roof with a window band
  const off = [revolve([[0.001, h - 0.03], [1.05, h - 0.03], [1.05, h + 0.6], [0.9, h + 0.72], [0.001, h + 0.72]], 24), ringBand(1.03, 1.15, h + 0.08, h + 0.14, 24)];
  off.push(bake(facetWindows(1.05, 24, [h + 0.36], 0.22, 0.26)));
  c.push(...upright(off, 0, -6.6));
  const w = [];
  range(z0 + 0.75, z1 - 0.75, 0.3).forEach((z) => [x0, x1].forEach((x) => { const m = windowPane(0.2, 0.03, 0.3, x, 1.2, z); m.rotation.set(Math.PI / 2, 0, x < 0 ? Math.PI / 2 : -Math.PI / 2); w.push(m); }));
  c.push(bake(w));
  part.control.push(...c);
  part.beacons.push(bake([rodBetween(V([0, h + 0.7, -6.6]), V([0, h + 1.6, -6.6]), 0.035, 6), boxAt(0.13, 0.13, 0.13, 0, h + 1.63, -6.6), boxAt(0.14, 0.14, 0.14, x0 + 0.75, 0.32, z0 - 0.02), boxAt(0.14, 0.14, 0.14, x1 - 0.75, 0.32, z0 - 0.02)]));
}

// ============================================================
// ROVER GARAGE: a round-roofed hangar (half drum lying front to back)
// with ribs, a big ribbed door facing front, windows and a roof light.
// ============================================================
{
  const g = [], G = GARAGE, half = (r, z) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [G.x + r * Math.cos(a), r * Math.sin(a), z]; });
  g.push(loftRings([half(G.r, G.z0), half(G.r, G.z1)]));
  range(G.z0 + 0.5, G.z1 - 0.3, 0.8).forEach((z) => g.push(loftRings([half(G.r + 0.06, z - 0.06), half(G.r + 0.06, z + 0.06)])));
  g.push(span(G.x - 1.0, 0, G.z0 - 0.08, G.x + 1.0, 1.25, G.z0 + 0.02));                // door
  range(0.2, 1.1, 0.15).forEach((y) => g.push(span(G.x - 1.0, y - 0.015, G.z0 - 0.1, G.x + 1.0, y + 0.015, G.z0 - 0.07)));
  g.push(span(G.x - 1.1, 1.25, G.z0 - 0.12, G.x + 1.1, 1.38, G.z0 + 0.02));               // door header
  const w = [];
  range(G.z0 + 0.9, G.z1 - 0.5, 0.8).forEach((z) => { const a = 37.5 * DEG, m = windowPane(0.3, 0.03, 0.2, G.x + G.r * Math.cos(a) * Math.cos(Math.PI / 24), G.r * Math.sin(a) * Math.cos(Math.PI / 24), z); m.rotation.set(0, 0, a - Math.PI / 2); w.push(m); });
  g.push(bake(w));
  part.garage.push(...g);
  part.beacons.push(bake([boxAt(0.14, 0.14, 0.14, G.x, G.r + 0.05, G.z0 + 0.3)]));
}

// ============================================================
// ROVERS: six-wheeled explorers with a round-nosed cab, a roof rack,
// a sensor mast and a little dish.
// ============================================================
function rover(x, z, rotY) {
  const r = [];
  r.push(bevelBlock(-0.5, 0.5, -0.9, 0.9, 0.5, 0.25, 0.12, 0.35));
  const nose = loftRings([Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [0.42 * Math.cos(a), 0.6 + 0.2 * Math.sin(a), -0.75]; }), Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [0.3 * Math.cos(a), 0.6 + 0.14 * Math.sin(a), -1.05]; })]);
  r.push(nose);
  [-0.45, 0.05].forEach((z) => [-1, 1].forEach((s) => { const m = windowPane(0.3, 0.03, 0.12, s * 0.5, 0.66, z); m.rotation.set(Math.PI / 2, 0, -s * Math.PI / 2); r.push(m); })); // cab side windows
  r.push(span(-0.42, 0.85, -0.3, 0.42, 0.9, 0.7));                                           // roof rack
  r.push(rodBetween(V([0.3, 0.83, 0.55]), V([0.3, 1.5, 0.55]), 0.025, 6), boxAt(0.1, 0.1, 0.1, 0.3, 1.5, 0.55));
  [-0.6, 0, 0.6].forEach((wz) => [-1, 1].forEach((s) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 14), partMaterial()); w.rotation.z = Math.PI / 2; w.position.set(s * 0.55, 0.28, wz); r.push(w); }));
  return place(r, new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z));
}
part.rovers.push(...rover(10.2, -3.0, 0), ...rover(12.6, -2.2, -0.4), ...rover(7.9, -3.6, 0.5));

// ============================================================
// WEATHER MASTS: slim masts with a spinning cup anemometer, a wind vane,
// an instrument box and a little solar panel.
// ============================================================
[[-9.2, -3.0], [-8.6, 6.5], [3.5, 9.6]].forEach(([x, z]) => {
  const m = [], H = 4.0;
  m.push(boxAt(0.6, 0.1, 0.6, x, 0.05, z), rodBetween(V([x, 0.09, z]), V([x, H, z]), 0.05, 8));
  [0, 120, 240].forEach((d) => { const a = d * DEG, ex = x + 0.35 * Math.cos(a), ez = z + 0.35 * Math.sin(a); m.push(rodBetween(V([x, H - 0.05, z]), V([ex, H - 0.05, ez]), 0.015, 4)); const cup = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), partMaterial()); cup.position.set(ex, H - 0.05, ez); m.push(cup); });
  m.push(rodBetween(V([x, H - 0.7, z]), V([x + 0.45, H - 0.7, z]), 0.015, 4), boxAt(0.2, 0.15, 0.02, x + 0.5, H - 0.7, z));  // vane
  m.push(boxAt(0.3, 0.35, 0.2, x, 1.2, z + 0.12));                                                                          // instrument box
  const sp = boxAt(0.6, 0.03, 0.4, x, 2.1, z - 0.2); sp.rotation.x = -0.5; m.push(sp, boxAt(0.06, 0.06, 0.2, x, 2.1, z - 0.05));  // solar panel on an arm
  part.weather.push(bake(m));
  part.beacons.push(bake([boxAt(0.1, 0.1, 0.1, x, H + 0.05, z)]));
});

addGroupPart("ring", "Lab ring", groupOf(part.ring), part.ring);
addGroupPart("roof", "Ring roof gear", groupOf(part.roof), part.roof);
addGroupPart("core", "Think Tank (courtyard drum)", groupOf(part.core), part.core);
addGroupPart("bridges", "Walkway bridges", groupOf(part.bridges), part.bridges);
addGroupPart("control", "Control block (entrance)", groupOf(part.control), part.control);
addGroupPart("garage", "Rover garage", groupOf(part.garage), part.garage);
addGroupPart("rovers", "Rovers", groupOf(part.rovers), part.rovers);
addGroupPart("weather", "Weather masts", groupOf(part.weather), part.weather);
addGroupPart("beacons", "Beacons", groupOf(part.beacons), part.beacons);
ship.scale.setScalar(10);
