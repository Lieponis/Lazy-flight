// ============================================================
// STACKOPOLIS — a grand sci-fi trade depot (outpost concept, plain grey).
// No ground is modelled: every building stands level on y = 0.
// Story: cargo from across the sector lands here. Two giant GANTRY CRANES
// roll along rails over a yard of STACKED CONTAINERS, lifting boxes with
// their spreaders. A tall automated RACK TOWER swallows containers into
// its slots, enclosed CARGO TUBES carry goods to the big WAREHOUSE and the
// CONTROL BLOCK, and FUEL TANKS keep the haulers topped up. Visitors check
// in at the control block in front (its front face is left closed for the
// docking entrances). Front = -z, y up, design units scaled x10.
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
const part = { yard: [], containers: [], cranes: [], rack: [], warehouse: [], control: [], tubes: [], fuel: [], masts: [], beacons: [] };
const hash = (...n) => { let h = 2166136261; n.forEach((v) => { h = Math.imul(h ^ (v + 7), 16777619); }); return ((h >>> 0) % 1000) / 1000; };
// a cargo container lying along x, bottom at y: body plus two end frames
const CL = 1.2, CH = 0.5, CW = 0.5;
const container = (x, y, z, out) => { out.push(boxAt(CL, CH, CW, x, y + CH / 2, z)); [-1, 1].forEach((s) => out.push(boxAt(0.06, CH + 0.04, CW + 0.04, x + s * (CL / 2 - 0.03), y + CH / 2, z))); };

// ============================================================
// YARD: a low bevelled deck with two crane rails and painted-lane kerbs.
// ============================================================
const YARD = { x0: -7.0, x1: 7.0, z0: -1.0, z1: 6.0, top: 0.2 };
{
  const y = [];
  y.push(bevelBlock(YARD.x0, YARD.x1, YARD.z0, YARD.z1, YARD.top, 0.4, 0.05));
  [-0.6, 5.6].forEach((z) => y.push(boxAt(YARD.x1 - YARD.x0 - 0.4, 0.1, 0.16, 0, YARD.top + 0.05 - 0.01, z)));
  [2.05, 2.85].forEach((z) => range(-6.4, 6.4, 0.8).forEach((x) => y.push(boxAt(0.4, 0.03, 0.06, x, YARD.top + 0.005, z))));
  part.yard.push(bake(y));
}

// ============================================================
// CONTAINER STACKS: blocks of containers 1 to 4 high, with an aisle down
// the middle of the yard for the haulers.
// ============================================================
{
  const c = [];
  const cols = [-5.6, -4.3, -3.0, -0.6, 0.7, 2.1, 4.5, 5.8], rows = [0.3, 0.9, 1.5, 3.4, 4.0, 4.6];
  cols.forEach((x, i) => rows.forEach((z, j) => { const n = Math.floor(hash(i, j) * 4.99); for (let k = 0; k < n; k++) container(x, YARD.top - 0.005 + k * CH, z, c); }));
  part.containers.push(bake(c));
}

// ============================================================
// GANTRY CRANES: two big cranes on the rails. Each has four bevelled legs
// on wheeled bogies, twin box girders across the yard, a trolley with a
// hanging cab, and a spreader on four cables holding a container.
// ============================================================
[[-1.85, 2.45, 1.9], [3.35, 4.0, 2.55]].forEach(([cx, tz, hookY]) => {
  const g = [], top = 4.5;
  [-0.6, 5.6].forEach((z) => {
    g.push(bevelBlock(cx - 0.95, cx + 0.95, z - 0.28, z + 0.28, 0.42, 0.1, 0.06, YARD.top + 0.09));           // bogie
    [-0.75, 0.75].forEach((dx) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 12), partMaterial()); w.rotation.x = Math.PI / 2; w.position.set(cx + dx, YARD.top + 0.13, z); g.push(w); });
    [-0.6, 0.6].forEach((dx) => g.push(beamBetween(V([cx + dx, YARD.top + 0.45, z]), V([cx + dx * 0.7, top + 0.05, z]), 0.26, 0.3)));  // legs lean in
    g.push(boxAt(1.2, 0.22, 0.26, cx, 2.4, z));                                                             // knee brace
  });
  [-0.5, 0.5].forEach((dx) => g.push(bevelBlock(cx + dx - 0.18, cx + dx + 0.18, -1.2, 6.2, 0.5, 0.06, 0.08, top)));   // girders
  g.push(boxAt(1.36, 0.36, 0.36, cx, top + 0.25, -1.0), boxAt(1.36, 0.36, 0.36, cx, top + 0.25, 6.0));           // end beams
  // trolley, machinery house, hanging cab
  g.push(bevelBlock(cx - 0.75, cx + 0.75, tz - 0.45, tz + 0.45, 0.45, 0.12, 0.08, top + 0.48));
  g.push(span(cx + 0.55, top - 0.55, tz - 0.3, cx + 0.95, top + 0.02, tz + 0.3));
  const w = windowPane(0.28, 0.03, 0.3, cx + 0.95, top - 0.27, tz); w.rotation.set(Math.PI / 2, 0, -Math.PI / 2); g.push(w);
  // cables and spreader frame, with a container hanging from it
  [[-0.45, -0.18], [0.45, -0.18], [-0.45, 0.18], [0.45, 0.18]].forEach(([dx, dz]) => g.push(rodBetween(V([cx + dx, top + 0.5, tz + dz]), V([cx + dx, hookY + 0.08, tz + dz]), 0.015, 4)));
  g.push(boxAt(1.25, 0.1, 0.55, cx, hookY + 0.05, tz));
  container(cx, hookY - CH, tz, g);
  part.cranes.push(...g);
  part.beacons.push(bake([boxAt(0.14, 0.14, 0.14, cx - 0.5, top + 0.57, -1.0), boxAt(0.14, 0.14, 0.14, cx + 0.5, top + 0.57, 6.0)]));
});

// ============================================================
// RACK TOWER: an automated tower of container slots (two wide, six deep,
// seven high) on a bevelled plinth, with a lift rail and carriage on its
// face and a crown housing on top.
// ============================================================
const RK = { x0: 7.7, z0: -0.2, nx: 2, nz: 6, ny: 7, sx: 1.35, sz: 0.62, sy: 0.62, y0: 0.5 };
{
  const r = [], x1 = RK.x0 + RK.nx * RK.sx, z1 = RK.z0 + RK.nz * RK.sz, yTop = RK.y0 + RK.ny * RK.sy;
  r.push(bevelBlock(RK.x0 - 0.25, x1 + 0.25, RK.z0 - 0.25, z1 + 0.25, RK.y0, 0.2, 0.06));
  for (let i = 0; i <= RK.nx; i++) for (let j = 0; j <= RK.nz; j++) r.push(boxAt(0.1, yTop - RK.y0 + 0.02, 0.1, RK.x0 + i * RK.sx, (RK.y0 + yTop) / 2, RK.z0 + j * RK.sz));
  for (let k = 0; k <= RK.ny; k++) { const y = RK.y0 + k * RK.sy; for (let i = 0; i <= RK.nx; i++) r.push(boxAt(0.08, 0.06, z1 - RK.z0 + 0.06, RK.x0 + i * RK.sx, y, (RK.z0 + z1) / 2)); }
  const boxes = [];
  for (let i = 0; i < RK.nx; i++) for (let j = 0; j < RK.nz; j++) for (let k = 0; k < RK.ny; k++) if (hash(i, j, k, 9) < 0.72) container(RK.x0 + (i + 0.5) * RK.sx, RK.y0 + k * RK.sy + 0.03, RK.z0 + (j + 0.5) * RK.sz, boxes);
  r.push(bake(boxes));
  r.push(bevelBlock(RK.x0 - 0.2, x1 + 0.2, RK.z0 - 0.2, z1 + 0.2, 0.7, 0.2, 0.2, yTop));            // crown
  // lift rail and carriage on the yard-side face
  r.push(boxAt(0.12, yTop - RK.y0, 0.12, RK.x0 - 0.12, (RK.y0 + yTop) / 2, RK.z0 + 0.05));
  r.push(span(RK.x0 - 0.45, 2.3, RK.z0 - 0.0, RK.x0 - 0.02, 2.7, RK.z0 + 0.5));
  part.rack.push(...r);
  part.beacons.push(bake([rodBetween(V([x1 - 0.3, yTop + 0.68, z1 - 0.3]), V([x1 - 0.3, yTop + 1.6, z1 - 0.3]), 0.03, 6), boxAt(0.13, 0.13, 0.13, x1 - 0.3, yTop + 1.62, z1 - 0.3)]));
}

// ============================================================
// WAREHOUSE behind the yard: a huge bevelled hall with three big doors,
// seam bands, end windows and roof vents.
// ============================================================
const WH = { x0: -6.2, x1: 4.2, z0: 7.0, z1: 11.0, h: 3.4 };
{
  const w = [];
  w.push(bevelBlock(WH.x0, WH.x1, WH.z0, WH.z1, WH.h, 0.8, 0.5));
  w.push(bandAround(WH.x0, WH.x1, WH.z0, WH.z1, 0.8, 0.5), bandAround(WH.x0, WH.x1, WH.z0, WH.z1, 0.8, 2.2));
  [-4.0, -1.0, 2.0].forEach((x) => { w.push(span(x - 0.9, 0, WH.z0 - 0.08, x + 0.9, 1.9, WH.z0 + 0.02)); range(0.3, 1.7, 0.2).forEach((y) => w.push(span(x - 0.9, y - 0.015, WH.z0 - 0.1, x + 0.9, y + 0.015, WH.z0 - 0.07))); w.push(span(x - 1.0, 1.9, WH.z0 - 0.12, x + 1.0, 2.05, WH.z0 + 0.02)); });
  const win = [];
  range(WH.z0 + 1.0, WH.z1 - 1.0, 0.32).forEach((z) => [WH.x0, WH.x1].forEach((x) => [1.2, 1.7].forEach((y) => win.push(xWindow(0.2, 0.3, x, y, z)))));
  w.push(bake(win));
  [-4.5, -2.2, 0.1, 2.4].forEach((x) => w.push(bevelBlock(x - 0.4, x + 0.4, 8.4, 9.6, 0.4, 0.1, 0.08, WH.h - 0.02)));
  part.warehouse.push(...w);
}

// ============================================================
// CONTROL BLOCK (entrance) in front of the yard: bevelled, with a closed
// flat front face, a raked visor office, side windows and a dish.
// ============================================================
{
  const c = [], x0 = -2.0, x1 = 2.0, z0 = -3.8, z1 = YARD.z0 + 0.3, h = 2.1;
  c.push(bevelBlock(x0, x1, z0, z1, h, 0.35, 0.2));
  c.push(bandAround(x0, x1, z0, z1, 0.35, 0.5));
  c.push(span(x0 + 0.5, 0.75, z0 - 0.06, x1 - 0.5, h - 0.35, z0 + 0.01), span(x0 + 0.85, 0.9, z0 - 0.1, x1 - 0.85, h - 0.55, z0 - 0.04));
  c.push(loftRings([[[x0 + 0.5, h - 0.02, z0 + 0.5], [x0 + 0.5, h + 0.75, z0 + 0.9], [x0 + 0.5, h + 0.75, z1 - 0.6], [x0 + 0.5, h - 0.02, z1 - 0.6]], [[x1 - 0.5, h - 0.02, z0 + 0.5], [x1 - 0.5, h + 0.75, z0 + 0.9], [x1 - 0.5, h + 0.75, z1 - 0.6], [x1 - 0.5, h - 0.02, z1 - 0.6]]]));
  const w = [], rake = Math.atan2(0.4, 0.77);
  range(x0 + 0.75, x1 - 0.75, 0.36).forEach((x) => { const m = windowPane(0.26, 0.03, 0.5, x, h + 0.37, z0 + 0.7); m.rotation.set(-(Math.PI / 2 - rake), 0, 0); w.push(m); });
  range(z0 + 0.5, z1 - 0.5, 0.33).forEach((z) => [x0, x1].forEach((x) => w.push(xWindow(0.2, 0.3, x, 1.25, z))));
  c.push(bake(w));
  const d = revolve([[0.001, 0], [0.35, 0.12], [0.37, 0.1], [0.001, -0.03]], 20); d.rotation.set(-Math.PI / 2 + 0.7, -0.4, 0); d.position.set(-1.2, h + 1.1, -1.5);
  c.push(rodBetween(V([-1.2, h + 0.73, -1.5]), V([-1.2, h + 1.1, -1.5]), 0.05, 6), d);
  part.control.push(...c);
  part.beacons.push(bake([boxAt(0.14, 0.14, 0.14, x0 + 0.55, 0.35, z0 - 0.02), boxAt(0.14, 0.14, 0.14, x1 - 0.55, 0.35, z0 - 0.02)]));
}

function tube(p0, p1, pylonsAt = [], r = 0.36) {
  const d = new THREE.Vector3().subVectors(p1, p0), len = d.length(), dir = d.clone().normalize();
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(side, dir).normalize();
  const M = new THREE.Matrix4().makeBasis(dir, up, side).setPosition(p0), c = [];
  const oct = (rr, x) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) * Math.PI) / 4; return [x, rr * Math.cos(a), rr * Math.sin(a)]; });
  c.push(loftRings([oct(r, 0), oct(r, len)]));
  range(0.35, len - 0.3, 0.7).forEach((x) => c.push(loftRings([oct(r + 0.07, x - 0.06), oct(r + 0.07, x + 0.06)])));
  place(c, M);
  pylonsAt.forEach((t) => {
    const q = p0.clone().addScaledVector(d, t), top = q.y - r * 0.7;
    c.push(boxAt(0.18, top, 0.18, q.x, top / 2, q.z), boxAt(0.42, 0.06, 0.42, q.x, 0.03, q.z));
    const cap = boxAt(0.5, 0.14, 0.3, q.x, top, q.z); cap.rotation.y = -Math.atan2(dir.z, dir.x); c.push(cap);
  });
  return c;
}
// ============================================================
// CARGO TUBES: from the warehouse to the rack tower, and from the rack
// tower round the front of the yard to the control block.
// ============================================================
{
  const c = [];
  // both tubes plug into the rack tower's solid crown housing, and into the warehouse / control block walls
  const crownY = RK.y0 + RK.ny * RK.sy + 0.33;
  c.push(...tube(V([WH.x1 - 0.5, 2.5, 8.8]), V([RK.x0 + 1.35, crownY, RK.z0 + 6 * RK.sz - 0.35]), [0.45]));
  c.push(...tube(V([RK.x0 + 0.5, crownY, RK.z0 + 0.2]), V([1.6, 1.5, -2.2]), [0.55, 0.8]));
  part.tubes.push(bake(c));
}

// ============================================================
// FUEL TANKS: three tall bevelled tanks on a shared ring base, linked by
// a pipe manifold, with a catwalk and a little pump house.
// ============================================================
{
  const f = [], bx = -10.0, bz = 2.5;
  f.push(...upright([revolve([[0.001, 0], [2.4, 0], [2.4, 0.2], [2.25, 0.3], [0.001, 0.3]], 32)], bx, bz));
  const spots = [[-0.9, -0.8], [1.0, -0.6], [0.0, 1.0]];
  spots.forEach(([dx, dz]) => {
    const t = [loftRings([circle(0.7, 0.28, 16), circle(0.78, 0.5, 16), circle(0.78, 2.9, 16), circle(0.55, 3.25, 16), circle(0.25, 3.35, 16)])];
    [1.2, 2.2].forEach((y) => t.push(loftRings([circle(0.83, y - 0.06, 16), circle(0.83, y + 0.06, 16)])));
    f.push(...upright(t, bx + dx, bz + dz));
  });
  // manifold: pipes from each tank to a hub, then to the pump house
  const hub = V([bx, 0.9, bz - 0.15]);
  f.push(...upright([loftRings([circle(0.25, 0.28, 12), circle(0.25, 1.1, 12)])], hub.x, hub.z));
  spots.forEach(([dx, dz]) => f.push(rodBetween(hub, V([bx + dx * 0.75, 0.9, bz + dz * 0.75]), 0.07, 8)));
  f.push(bevelBlock(bx + 1.6, bx + 2.6, bz + 0.6, bz + 1.6, 1.1, 0.15, 0.1, 0.28));            // pump house
  f.push(rodBetween(V([bx + 0.2, 0.9, bz - 0.05]), V([bx + 1.7, 0.9, bz + 1.1]), 0.07, 8));
  f.push(rodBetween(V([bx + 2.5, 0.7, bz + 1.1]), V([YARD.x0 + 0.2, 0.7, bz + 1.1]), 0.08, 8));   // fuel line to the yard
  [-9.0, -8.1, -7.2].forEach((x) => f.push(boxAt(0.12, 0.65, 0.12, x, 0.325, bz + 1.1)));
  part.fuel.push(bake(f));
  part.beacons.push(bake([boxAt(0.13, 0.13, 0.13, bx, 3.4, bz + 1.0)]));
}

// ============================================================
// LATTICE LIGHT MASTS at the corners of the depot.
// ============================================================
[[-13.0, -3.5], [12.5, -3.0], [-13.0, 10.5], [12.5, 10.0]].forEach(([x, z]) => {
  const m = [], H = 4.2, k = 0.2;
  m.push(boxAt(0.7, 0.12, 0.7, x, 0.06, z));
  const legs = [[k, k], [-k, k], [-k, -k], [k, -k]].map(([dx, dz]) => [x + dx, z + dz]);
  legs.forEach(([lx, lz]) => m.push(rodBetween(V([lx, 0.1, lz]), V([lx, H, lz]), 0.035, 4)));
  for (let i = 0; i < 10; i++) { const ya = 0.12 + (i * (H - 0.12)) / 10, yb = 0.12 + ((i + 1) * (H - 0.12)) / 10; legs.forEach((l, j) => { const n = legs[(j + 1) % 4]; m.push(rodBetween(V([l[0], ya, l[1]]), V([n[0], yb, n[1]]), 0.016, 4)); }); }
  m.push(boxAt(0.7, 0.08, 0.7, x, H, z));
  [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].forEach(([dx, dz]) => m.push(boxAt(0.22, 0.2, 0.22, x + dx, H + 0.14, z + dz)));
  part.masts.push(bake(m));
});

addGroupPart("yard", "Container yard deck", groupOf(part.yard), part.yard);
addGroupPart("containers", "Container stacks", groupOf(part.containers), part.containers);
addGroupPart("cranes", "Gantry cranes", groupOf(part.cranes), part.cranes);
addGroupPart("rack", "Rack tower", groupOf(part.rack), part.rack);
addGroupPart("warehouse", "Warehouse", groupOf(part.warehouse), part.warehouse);
addGroupPart("control", "Control block (entrance)", groupOf(part.control), part.control);
addGroupPart("tubes", "Cargo tubes", groupOf(part.tubes), part.tubes);
addGroupPart("fuel", "Fuel tanks", groupOf(part.fuel), part.fuel);
addGroupPart("masts", "Light masts", groupOf(part.masts), part.masts);
addGroupPart("beacons", "Beacons", groupOf(part.beacons), part.beacons);
ship.scale.setScalar(10);
