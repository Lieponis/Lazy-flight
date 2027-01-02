// ============================================================
// PASSENGER HUB (v4, starport redo) — a grand planet-side starport
// (outpost concept, plain grey). No ground is modelled: the complex
// stands on its own level base (y = 0 is whatever planet it lands on).
// Story: a big round, tiered HUB is the heart of the port. Six chunky
// WINGS reach out like a star, carrying passengers to and from their
// ships; a little DOME CAB on the roof watches the sky. Behind the hub
// a TANK FARM keeps ships fuelled, linked by a WALKWAY BRIDGE to its
// service drum, and LATTICE LIGHT MASTS ring the whole port.
// Landing pads are added later (docking step). Built in design units,
// y up, then scaled x10.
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
function facetWindows(R, n, zs, w, h, cx = 0, cy = 0, skip = () => false) {
  const out = [], ap = R * Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) { const f = ((i + 0.5) * 2 * Math.PI) / n; if (skip(f)) continue; zs.forEach((z) => out.push(windowPane(w, 0.03, h, cx + ap * Math.cos(f), cy + ap * Math.sin(f), z, f - Math.PI / 2))); }
  return out;
}
const Z2Y = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
// stand a z-axis shape upright at (x, z): its local z becomes height
const standUp = (meshes, x = 0, z = 0) => { const M = new THREE.Matrix4().makeTranslation(x, 0, z).multiply(Z2Y); meshes.forEach((m) => m.applyMatrix4(M)); return meshes; };
const ringBand = (r0, r1, z0, z1, seg = 64) => revolve([[r0, z0], [r1, z0], [r1, z1], [r0, z1]], seg);
const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
// turn pieces built along +x so they point along world angle a (in the x-z plane)
const yaw = (a) => new THREE.Matrix4().makeRotationY(-a);
const place = (meshes, M) => { meshes.forEach((m) => m.applyMatrix4(M)); return meshes; };

const HUB = { base: 5.7, r1: 4.6, r2: 3.6, r3: 2.9, y1: 1.7, y2: 2.6, y3: 3.5 };
const WINGS = [0, 60, 120, 180, 240, 300].map((d) => d * DEG);
const part = { base: [], hub: [], roof: [], domeCab: [], wings: [], tanks: [], service: [], bridge: [], masts: [], beacons: [] };

// ============================================================
// HUB BASE: a round stepped plinth, the building's own level foot.
// ============================================================
part.base.push(...standUp([revolve([[0.001, 0], [HUB.base, 0], [HUB.base, 0.18], [HUB.base - 0.25, 0.32], [0.001, 0.32]], 64)]));

// ============================================================
// TIERED HUB: a big windowed drum, a set-back upper tier with its own
// window band, rim bands, and a flat roof with an oculus skylight.
// ============================================================
{
  const h = [];
  h.push(revolve([[0.001, 0.3], [HUB.r1, 0.3], [HUB.r1, HUB.y1 - 0.15], [HUB.r1 + 0.18, HUB.y1 - 0.1], [HUB.r1 + 0.18, HUB.y1], [HUB.r2, HUB.y1], [HUB.r2, HUB.y2 - 0.12], [HUB.r2 + 0.12, HUB.y2], [HUB.r3, HUB.y2], [HUB.r3, HUB.y3 - 0.1], [HUB.r3 + 0.1, HUB.y3], [0.001, HUB.y3]], 64));
  h.push(ringBand(HUB.r1 - 0.05, HUB.r1 + 0.06, 0.55, 0.65, 64));
  const nearWing = (f) => WINGS.some((a) => angDiff(-f, a) < 12 * DEG);
  h.push(bake(facetWindows(HUB.r1, 64, [0.9, 1.2], 0.28, 0.2, 0, 0, nearWing)));
  h.push(bake(facetWindows(HUB.r2, 64, [2.05, 2.3], 0.26, 0.16)));
  h.push(bake(facetWindows(HUB.r3, 64, [2.95, 3.2], 0.22, 0.16)));
  h.push(ringBand(HUB.r3 - 0.05, HUB.r3 + 0.06, 2.7, 2.78, 40));
  // vertical ribs on the lower drum between the window columns, every 4 facets
  for (let i = 0; i < 64; i += 4) { const f = (i * 2 * Math.PI) / 64; if (nearWing(f)) continue; h.push(boxAt(0.08, 0.12, HUB.y1 - 0.55, HUB.r1 * Math.cos(f), HUB.r1 * Math.sin(f), (0.6 + HUB.y1) / 2 - 0.05, f)); }
  part.hub.push(...standUp(h));
}

// ============================================================
// ROOF: oculus skylight (raised ring, radial ribs, centre cap), service
// hatches, two dishes and three antennas.
// ============================================================
{
  const r = [], y = HUB.y3, yl = HUB.y2;
  r.push(...standUp([ringBand(0.85, 1.0, y - 0.02, y + 0.18, 40), revolve([[0.001, y - 0.02], [0.87, y - 0.02], [0.87, y + 0.06], [0.001, y + 0.06]], 40), revolve([[0.001, y + 0.04], [0.22, y + 0.04], [0.22, y + 0.2], [0.11, y + 0.27], [0.001, y + 0.27]], 20)]));
  for (let k = 0; k < 12; k++) { const a = (k * 2 * Math.PI) / 12; r.push(beamBetween(V([0.22 * Math.cos(a), y + 0.08, 0.22 * Math.sin(a)]), V([0.9 * Math.cos(a), y + 0.08, 0.9 * Math.sin(a)]), 0.05)); }
  [[-1.9, 0.6], [-0.6, -2.0], [0.9, -1.9]].forEach(([x, z]) => r.push(boxAt(0.55, 0.18, 0.4, x, y + 0.08, z)));
  // dishes and antennas stand on the ledge of the middle tier
  [[-2.9, -1.45, 0.5, 0.6], [1.1, -3.05, 0.42, -0.4]].forEach(([x, z, rd, tilt]) => {
    r.push(rodBetween(V([x, yl - 0.02, z]), V([x, yl + 0.55, z]), 0.07, 8));
    const d = revolve([[0.001, 0], [rd, 0.18], [rd * 1.04, 0.15], [0.001, -0.05]], 24);
    d.rotation.set(-Math.PI / 2 + 0.6, tilt, 0); d.position.set(x, yl + 0.55, z); r.push(d);
  });
  [[3.2, -0.6, 1.9], [3.1, 1.0, 1.4], [-3.2, 0.5, 1.6]].forEach(([x, z, hgt]) => r.push(rodBetween(V([x, yl - 0.02, z]), V([x, yl + hgt, z]), 0.03, 6), boxAt(0.1, 0.1, 0.1, x, yl + hgt, z)));
  part.roof.push(bake(r));
}

// ============================================================
// SMALL DOME CAB (control) on the roof: a low drum with a window band,
// a shallow dome, a walkway ring, a dish and a mast.
// ============================================================
{
  const cx = 1.35, cz = 1.35, y = HUB.y3, c = [];
  c.push(revolve([[0.001, y - 0.02], [0.85, y - 0.02], [0.85, y + 0.55], [0.001, y + 0.55]], 24));
  c.push(ringBand(0.83, 1.02, y + 0.12, y + 0.18, 24));
  const secD = [[0.001, y + 0.5]]; for (let a = 0; a <= 90; a += 15) secD.push([0.82 * Math.cos(a * DEG) + 0.001, y + 0.5 + 0.45 * Math.sin(a * DEG)]);
  c.push(revolve(secD, 24));
  c.push(bake(facetWindows(0.85, 24, [y + 0.36], 0.18, 0.2)));
  part.domeCab.push(...standUp(c, cx, cz));
  const top = y + 0.95;
  part.domeCab.push(bake([rodBetween(V([cx, top - 0.05, cz]), V([cx, top + 0.9, cz]), 0.03, 6), boxAt(0.1, 0.1, 0.1, cx, top + 0.9, cz)]));
  const d = revolve([[0.001, 0], [0.32, 0.1], [0.34, 0.08], [0.001, -0.03]], 20); d.rotation.set(-Math.PI / 2 + 0.7, 0.5, 0); d.position.set(cx + 0.45, top - 0.12, cz - 0.2);
  part.domeCab.push(bake([rodBetween(V([cx + 0.45, top - 0.4, cz - 0.2]), V([cx + 0.45, top - 0.12, cz - 0.2]), 0.04, 6), d]));
  part.beacons.push(bake([boxAt(0.14, 0.14, 0.14, cx, top + 1.0, cz)]));
}

// ============================================================
// SIX WINGS: chunky bevelled arms growing out of the hub, stepping down
// toward a slanted nose, with a window row on each side, roof vents and
// a ribbed spine. Their undersides sit level on the ground.
// ============================================================
{
  const sec = (hw, h, c, x) => [[hw, c], [hw, h - c], [hw - c, h], [-hw + c, h], [-hw, h - c], [-hw, c], [-hw + c, 0], [hw - c, 0]].map(([z, y]) => [x, y, z]);
  WINGS.forEach((a) => {
    const w = [], hw = 0.68;
    w.push(loftRings([sec(hw, 1.55, 0.25, 3.9), sec(hw, 1.5, 0.25, 5.2), sec(hw, 1.15, 0.25, 7.6), sec(hw - 0.08, 0.75, 0.2, 8.4)]));
    w.push(loftRings([sec(hw + 0.05, 1.5, 0.27, 5.15), sec(hw + 0.05, 1.5, 0.27, 5.3)])); // step band
    // window rows on both sides (the side faces are flat and upright)
    const wins = [];
    range(5.5, 7.6, 0.24).forEach((x) => [-1, 1].forEach((s) => { const m = windowPane(0.15, 0.03, 0.2, x, 0.58, s * hw); m.rotation.set(Math.PI / 2, 0, 0); wins.push(m); }));
    range(4.7, 5.0, 0.2).forEach((x) => [-1, 1].forEach((s) => { const m = windowPane(0.13, 0.03, 0.22, x, 0.85, s * hw); m.rotation.set(Math.PI / 2, 0, 0); wins.push(m); }));
    w.push(bake(wins));
    // roof: ribbed spine and vents
    const topAt = (x) => (x < 5.2 ? 1.55 - (0.05 * (x - 3.9)) / 1.3 : 1.5 - (0.35 * (x - 5.2)) / 2.4);
    const spine = [];
    range(4.7, 7.4, 0.45).forEach((x) => spine.push(boxAt(0.35, 0.08, 0.9, x, topAt(x) + 0.02, 0)));
    [5.8, 6.9].forEach((x) => spine.push(boxAt(0.3, 0.16, 0.25, x, topAt(x) + 0.06, 0.35)));
    w.push(bake(spine));
    // nose: a slanted lamp strip
    w.push(boxAt(0.06, 0.12, 0.9, 8.42, 0.5, 0));
    part.wings.push(...place(w, yaw(a)));
  });
}

// ============================================================
// TANK FARM (behind the hub, between the back wings): three round tanks
// on legs, two capsule tanks on cradles, pipes and a catwalk.
// ============================================================
{
  const t = [], bx = 0, bz = 8.6;
  [[-1.2, 0, 0.75], [0.6, -0.5, 0.65], [0.5, 1.2, 0.7]].forEach(([dx, dz, r], k) => {
    const x = bx + dx, z = bz + dz, cy = 0.55 + r;
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), partMaterial()); s.position.set(x, cy, z); t.push(s);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(r, 0.04, 6, 28), partMaterial()); belt.rotation.x = Math.PI / 2; belt.position.set(x, cy, z); t.push(belt);
    [0, 120, 240].forEach((d) => { const lx = x + r * 0.65 * Math.cos(d * DEG), lz = z + r * 0.65 * Math.sin(d * DEG); t.push(rodBetween(V([lx, 0, lz]), V([lx, cy - r * 0.55, lz]), 0.05, 6)); t.push(boxAt(0.16, 0.04, 0.16, lx, 0.02, lz)); });
  });
  // capsule tanks lying side by side on cradles
  [-0.5, 0.5].forEach((dz) => {
    const x0 = bx + 1.8, z = bz + 2.4 + dz, r = 0.38;
    const cap = loftRings([circle(0.001, -1.1, 16), circle(0.25, -1.02, 16), circle(r, -0.85, 16), circle(r, 0.85, 16), circle(0.25, 1.02, 16), circle(0.001, 1.1, 16)]);
    cap.rotation.y = Math.PI / 2; cap.position.set(x0 - 1.0, 0.55 + r - 0.02, z); t.push(cap);
    [-0.5, 0.5].forEach((dx) => t.push(boxAt(0.15, 0.66, 0.5, x0 - 1.0 + dx, 0.33, z)));
  });
  // pipe run from the tanks to the hub wall, on little stands
  [[bx - 0.2, bz - 1.6], [bx - 0.2, bz - 2.8]].forEach(([x, z]) => t.push(boxAt(0.1, 0.4, 0.1, x, 0.2, z), boxAt(0.1, 0.4, 0.1, x + 0.3, 0.2, z)));
  [-0.2, 0.1].forEach((dx) => t.push(rodBetween(V([bx + dx, 0.38, HUB.r1 - 0.1]), V([bx + dx, 0.38, bz - 0.55]), 0.06, 8)));
  part.tanks.push(bake(t));
}

// ============================================================
// SERVICE DRUM beside the tank farm, and a covered WALKWAY BRIDGE on
// pillars from the hub's upper tier out to it.
// ============================================================
{
  const sx = -2.6, sz = 10.4, s = [];
  s.push(revolve([[0.001, 0], [1.4, 0], [1.4, 2.5], [1.2, 2.7], [0.001, 2.7]], 32));
  s.push(ringBand(1.37, 1.48, 1.62, 1.7, 32));
  s.push(ringBand(1.37, 1.48, 0.95, 1.05, 32));
  s.push(bake(facetWindows(1.4, 32, [0.7, 1.25, 2.0], 0.2, 0.16, 0, 0, (f) => angDiff(-f, -Math.PI / 2 - 0.35) < 0.35)));
  part.service.push(...standUp(s, sx, sz));
  part.beacons.push(bake([rodBetween(V([sx, 2.68, sz]), V([sx, 3.6, sz]), 0.035, 6), boxAt(0.14, 0.14, 0.14, sx, 3.62, sz)]));
  // bridge: from the upper tier wall (r2) at the hub's back-left, straight to the service drum
  const a0 = new THREE.Vector3(sx, 0, sz).normalize(), p0 = a0.clone().multiplyScalar(HUB.r2 - 0.1), p1 = new THREE.Vector3(sx, 0, sz).addScaledVector(a0, -1.25);
  const dir = new THREE.Vector3().subVectors(p1, p0), len = dir.length(), ang = Math.atan2(dir.z, dir.x), y0 = 1.75, y1 = 2.35;
  const b = [];
  b.push(boxAt(len, 0.1, 0.8, len / 2, y0, 0), boxAt(len, 0.1, 0.8, len / 2, y1, 0));
  [-0.4, 0.4].forEach((z) => { b.push(boxAt(len, y1 - y0, 0.03, len / 2, (y0 + y1) / 2, z)); range(0, len, 0.45).forEach((x) => b.push(boxAt(0.06, y1 - y0, 0.06, x, (y0 + y1) / 2, z))); });
  b.push(boxAt(len, 0.06, 0.5, len / 2, y1 + 0.08, 0));
  const legX = range(1.4, len - 0.5, 1.6);
  legX.forEach((x) => b.push(boxAt(0.18, y0, 0.18, x, y0 / 2, 0), boxAt(0.4, 0.04, 0.4, x, 0.02, 0)));
  part.bridge.push(bake(place(b, new THREE.Matrix4().makeTranslation(p0.x, 0, p0.z).multiply(yaw(ang)))));
}

// ============================================================
// LATTICE LIGHT MASTS ringing the port, with lamp clusters on top.
// ============================================================
[30, 90, 150, 210, 270, 330].forEach((d) => {
  const a = d * DEG, r = d === 90 ? 12.2 : 10.2, x = r * Math.cos(a), z = r * Math.sin(a), H = 3.6, m = [], k = 0.18;
  m.push(boxAt(0.6, 0.12, 0.6, x, 0.06, z));
  const legs = [[k, k], [-k, k], [-k, -k], [k, -k]].map(([dx, dz]) => [x + dx, z + dz]);
  legs.forEach(([lx, lz]) => m.push(rodBetween(V([lx, 0.1, lz]), V([lx, H, lz]), 0.03, 4)));
  for (let i = 0; i < 9; i++) { const ya = 0.12 + (i * (H - 0.12)) / 9, yb = 0.12 + ((i + 1) * (H - 0.12)) / 9; legs.forEach((l, j) => { const n = legs[(j + 1) % 4]; m.push(rodBetween(V([l[0], ya, l[1]]), V([n[0], yb, n[1]]), 0.015, 4)); }); }
  m.push(boxAt(0.6, 0.08, 0.6, x, H, z));
  [[0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]].forEach(([dx, dz]) => m.push(boxAt(0.2, 0.18, 0.2, x + dx, H + 0.13, z + dz)));
  part.masts.push(bake(m));
});

addGroupPart("base", "Hub base (level plinth)", groupOf(part.base), part.base);
addGroupPart("hub", "Tiered hub", groupOf(part.hub), part.hub);
addGroupPart("roof", "Roof (oculus, dishes, antennas)", groupOf(part.roof), part.roof);
addGroupPart("domeCab", "Dome control cab", groupOf(part.domeCab), part.domeCab);
addGroupPart("wings", "Six wings", groupOf(part.wings), part.wings);
addGroupPart("tanks", "Tank farm", groupOf(part.tanks), part.tanks);
addGroupPart("service", "Service drum", groupOf(part.service), part.service);
addGroupPart("bridge", "Walkway bridge", groupOf(part.bridge), part.bridge);
addGroupPart("masts", "Lattice light masts", groupOf(part.masts), part.masts);
addGroupPart("beacons", "Beacons", groupOf(part.beacons), part.beacons);
ship.scale.setScalar(10);
