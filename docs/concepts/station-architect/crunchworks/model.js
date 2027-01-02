// ============================================================
// CRUNCHWORKS — a grand sci-fi mining outpost (concept, plain grey).
// No ground is modelled: every building stands level on y = 0.
// Story: ore is scooped up far away and shot in through an enclosed
// TRANSPORT TUBE to the round INTAKE FUNNEL, then climbs a second tube to
// the hexagonal CRUSHER SPIRE on top of the bevelled PROCESSING HALL. The
// hall hums under a glass ridge, cooled by two finned VENT TOWERS and fed
// by a glowing POWER CORE. Crushed ore leaves by a third tube to the
// LOADING ARCH, where chunky HOVER HAULERS wait on their landing skids.
// The crew lives in linked CAPSULE BARRACKS, and visitors arrive at the
// CONTROL BLOCK in front (its front face is left closed for the docking
// entrances). LIGHT MASTS stand round the camp. Front = -z, y up, x10.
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
const part = { hall: [], spire: [], vents: [], core: [], control: [], funnel: [], tubes: [], arch: [], haulers: [], barracks: [], masts: [], beacons: [] };

// ============================================================
// PROCESSING HALL: a big bevelled octagonal block with a sloped upper
// storey, two seam bands, window bands on the long faces and a glass
// ridge along the roof.
// ============================================================
const P = { x0: -3.2, x1: 3.2, z0: -1.0, z1: 3.6, c: 0.9, h: 2.4, top: 3.1 };
{
  const p = [];
  p.push(loftRings([cham(P.x0, P.x1, P.z0, P.z1, P.c, 0), cham(P.x0, P.x1, P.z0, P.z1, P.c, P.h), cham(P.x0 + 0.5, P.x1 - 0.5, P.z0 + 0.5, P.z1 - 0.5, P.c - 0.2, P.top)]));
  p.push(bandAround(P.x0, P.x1, P.z0, P.z1, P.c, 0.6), bandAround(P.x0, P.x1, P.z0, P.z1, P.c, P.h - 0.05));
  const w = [];
  range(P.z0 + P.c + 0.25, P.z1 - P.c - 0.25, 0.32).forEach((z) => [P.x0, P.x1].forEach((x) => w.push(xWindow(0.2, 0.4, x, 1.6, z))));
  range(P.x0 + P.c + 0.25, P.x1 - P.c - 0.25, 0.32).forEach((x) => w.push(zWindow(0.2, 0.4, x, 1.6, P.z1)));
  p.push(bake(w));
  // glass ridge: a long hexagonal skylight along the roof, right of the spire
  const ridge = loftRings([[[-0.4, P.top - 0.05, 0.6], [-0.4, P.top + 0.35, 0.9], [-0.4, P.top + 0.35, 1.7], [-0.4, P.top - 0.05, 2.0]], [[2.3, P.top - 0.05, 0.6], [2.3, P.top + 0.35, 0.9], [2.3, P.top + 0.35, 1.7], [2.3, P.top - 0.05, 2.0]]]);
  p.push(ridge);
  range(-0.2, 2.1, 0.46).forEach((x) => p.push(loftRings([[[x - 0.03, P.top - 0.05, 0.55], [x - 0.03, P.top + 0.39, 0.87], [x - 0.03, P.top + 0.39, 1.73], [x - 0.03, P.top - 0.05, 2.05]], [[x + 0.03, P.top - 0.05, 0.55], [x + 0.03, P.top + 0.39, 0.87], [x + 0.03, P.top + 0.39, 1.73], [x + 0.03, P.top - 0.05, 2.05]]])));
  // big bay doors on the right face
  [0.5, 2.1].forEach((z) => { p.push(span(P.x1 - 0.02, 0, z - 0.5, P.x1 + 0.06, 1.2, z + 0.5)); p.push(span(P.x1 + 0.02, 1.2, z - 0.55, P.x1 + 0.1, 1.3, z + 0.55)); });
  part.hall.push(...p);
}

// ============================================================
// CRUSHER SPIRE: a tapering hexagonal tower on the hall's left roof,
// ring bands, windows on its six faces, a crown and antenna spikes.
// ============================================================
const SP = { x: -1.9, z: 1.3, y0: P.top - 0.3, y1: 6.6, r0: 1.35, r1: 1.0 };
{
  const s = [], R = 1.2, yc = 5.9;
  s.push(loftRings([hexRing(R, SP.y0, 0, 0, Math.PI / 6), hexRing(R, yc, 0, 0, Math.PI / 6), hexRing(0.95, SP.y1, 0, 0, Math.PI / 6), hexRing(0.65, SP.y1 + 0.35, 0, 0, Math.PI / 6)]));
  [4.2, 5.4].forEach((y) => s.push(loftRings([hexRing(R + 0.08, y - 0.07, 0, 0, Math.PI / 6), hexRing(R + 0.08, y + 0.07, 0, 0, Math.PI / 6)])));
  s.push(loftRings([hexRing(R + 0.1, SP.y0 + 0.25, 0, 0, Math.PI / 6), hexRing(R + 0.1, SP.y0 + 0.45, 0, 0, Math.PI / 6)]));
  // windows: two on each of the six faces (faces point at 0, 60, 120 ... degrees)
  [4.8, 5.1].forEach((y, row) => { if (row) return; for (let k = 0; k < 6; k++) { const f = (k * Math.PI) / 3, ap = R * Math.cos(Math.PI / 6); [-0.3, 0.3].forEach((t) => s.push(windowPane(0.36, 0.03, 0.55, ap * Math.cos(f) - t * Math.sin(f), ap * Math.sin(f) + t * Math.cos(f), y, f - Math.PI / 2))); } });
  upright(s, SP.x, SP.z);
  [[0.3, 0.9], [-0.35, 0.6], [0, 1.3]].forEach(([dx, h]) => s.push(rodBetween(V([SP.x + dx, SP.y1 + 0.3, SP.z]), V([SP.x + dx, SP.y1 + 0.35 + h, SP.z]), 0.03, 6)));
  part.spire.push(...s);
  part.beacons.push(bake([boxAt(0.12, 0.12, 0.12, SP.x, SP.y1 + 1.67, SP.z)]));
}

// ============================================================
// VENT TOWERS: two slim tapering stacks with four cooling fins each,
// rings and a crown.
// ============================================================
[[2.3, -0.1, 0.34, 5.3], [2.4, 2.9, 0.3, 4.8]].forEach(([x, z, r, top]) => {
  const v = [], y0 = P.top - 0.35;
  v.push(loftRings([circle(r + 0.15, y0, 16), circle(r, y0 + 0.4, 16), circle(r * 0.8, top - 0.3, 16), circle(r * 0.95, top - 0.15, 16), circle(r * 0.95, top, 16)], true, true));
  [y0 + 1.0, y0 + 1.6].forEach((y) => v.push(loftRings([circle(r * 0.95, y - 0.05, 16), circle(r * 0.95, y + 0.05, 16)])));
  upright(v, x, z);
  [0, 90, 180, 270].forEach((d) => { const a = (d + 45) * DEG; v.push(beamBetween(V([x + 0.15 * Math.cos(a), y0 + 0.3, z + 0.15 * Math.sin(a)]), V([x + (r + 0.32) * Math.cos(a), y0 + 0.3, z + (r + 0.32) * Math.sin(a)]), 0.05, 0.05));
    const fin = boxAt(0.3, top - y0 - 1.2, 0.05, x + (r * 0.85 + 0.12) * Math.cos(a), (y0 + 0.5 + top - 0.7) / 2, z + (r * 0.85 + 0.12) * Math.sin(a)); fin.rotation.y = -a; v.push(fin); });
  part.vents.push(bake(v));
});

// ============================================================
// POWER CORE beside the hall: a big sphere held in a ring cradle on a
// round base, with a cable duct into the hall.
// ============================================================
{
  const c = [], x = -4.9, z = -1.6, r = 0.85, cy = 1.45;
  c.push(...upright([revolve([[0.001, 0], [1.2, 0], [1.2, 0.3], [0.9, 0.5], [0.001, 0.5]], 32)], x, z));
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), partMaterial()); s.position.set(x, cy, z); c.push(s);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.12, 0.08, 8, 32), partMaterial()); ring.rotation.x = Math.PI / 2; ring.position.set(x, cy, z); c.push(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(r + 0.05, 0.05, 8, 32), partMaterial()); ring2.rotation.set(0, 0, Math.PI / 2); ring2.position.set(x, cy, z); c.push(ring2);
  [45, 135, 225, 315].forEach((d) => { const a = d * DEG; c.push(boxAt(0.14, cy + 0.05 - 0.45, 0.14, x + (r + 0.12) * Math.cos(a), (cy + 0.05 + 0.45) / 2, z + (r + 0.12) * Math.sin(a))); });
  c.push(span(x + 0.9, 0, z - 0.2, P.x0 + P.c * 0.5, 0.35, z + 0.2)); // duct to the hall
  part.core.push(...c);
}

// ============================================================
// CONTROL BLOCK (entrance) in front: a bevelled block leaning on the hall,
// with a closed flat front face, a raked visor office on top, side windows
// and a dish.
// ============================================================
{
  const c = [], x0 = -2.0, x1 = 2.0, z0 = -3.8, z1 = P.z0 + 0.6, h = 2.1;
  c.push(bevelBlock(x0, x1, z0, z1, h, 0.35, 0.2));
  c.push(bandAround(x0, x1, z0, z1, 0.35, 0.5));
  // front face: raised frame and centre panel (closed)
  c.push(span(x0 + 0.5, 0.75, z0 - 0.06, x1 - 0.5, h - 0.35, z0 + 0.01), span(x0 + 0.85, 0.9, z0 - 0.1, x1 - 0.85, h - 0.55, z0 - 0.04));
  // visor office: a raked glass-front cab on the roof
  c.push(loftRings([[[x0 + 0.5, h - 0.02, z0 + 0.5], [x0 + 0.5, h + 0.75, z0 + 0.9], [x0 + 0.5, h + 0.75, z1 - 0.6], [x0 + 0.5, h - 0.02, z1 - 0.6]], [[x1 - 0.5, h - 0.02, z0 + 0.5], [x1 - 0.5, h + 0.75, z0 + 0.9], [x1 - 0.5, h + 0.75, z1 - 0.6], [x1 - 0.5, h - 0.02, z1 - 0.6]]]));
  const w = [], rake = Math.atan2(0.4, 0.77);
  range(x0 + 0.75, x1 - 0.75, 0.36).forEach((x) => { const m = windowPane(0.26, 0.03, 0.5, x, h + 0.37, z0 + 0.7); m.rotation.set(-(Math.PI / 2 - rake), 0, 0); w.push(m); });
  range(z0 + 0.5, z1 - 0.5, 0.33).forEach((z) => [x0, x1].forEach((x) => w.push(xWindow(0.2, 0.3, x, 1.25, z))));
  c.push(bake(w));
  const d = revolve([[0.001, 0], [0.35, 0.12], [0.37, 0.1], [0.001, -0.03]], 20); d.rotation.set(-Math.PI / 2 + 0.7, 0.4, 0); d.position.set(1.2, h + 1.1, -0.9);
  c.push(rodBetween(V([1.2, h + 0.73, -0.9]), V([1.2, h + 1.1, -0.9]), 0.05, 6), d);
  part.control.push(...c);
  part.beacons.push(bake([boxAt(0.14, 0.14, 0.14, x0 + 0.55, 0.35, z0 - 0.02), boxAt(0.14, 0.14, 0.14, x1 - 0.55, 0.35, z0 - 0.02), rodBetween(V([-1.2, h + 0.73, -0.9]), V([-1.2, h + 1.7, -0.9]), 0.03, 6), boxAt(0.12, 0.12, 0.12, -1.2, h + 1.72, -0.9)]));
}

// ============================================================
// INTAKE FUNNEL: a round funnel with a rim collar, held by three legs
// that stand straight on the ground and knee in to grip it.
// ============================================================
const FUN = { x: -6.6, z: 1.2, top: 4.3, bot: 2.1 };
{
  const f = [];
  f.push(...upright([revolve([[0.001, FUN.bot], [0.42, FUN.bot], [1.25, FUN.top - 0.55], [1.35, FUN.top], [0.001, FUN.top]], 32), revolve([[1.3, FUN.top - 0.2], [1.5, FUN.top - 0.2], [1.5, FUN.top + 0.05], [1.3, FUN.top + 0.05]], 32), revolve([[0.001, FUN.bot - 0.45], [0.38, FUN.bot - 0.45], [0.38, FUN.bot + 0.05], [0.001, FUN.bot + 0.05]], 16)], FUN.x, FUN.z));
  [90, 210, 330].forEach((d) => { const a = d * DEG, rx = Math.cos(a), rz = Math.sin(a);
    f.push(boxAt(0.22, 1.6, 0.22, FUN.x + 1.7 * rx, 0.8, FUN.z + 1.7 * rz), boxAt(0.5, 0.06, 0.5, FUN.x + 1.7 * rx, 0.03, FUN.z + 1.7 * rz));
    f.push(beamBetween(V([FUN.x + 1.7 * rx, 1.5, FUN.z + 1.7 * rz]), V([FUN.x + 1.15 * rx, 3.55, FUN.z + 1.15 * rz]), 0.18)); });
  part.funnel.push(bake(f));
}

// ============================================================
// TRANSPORT TUBES: enclosed octagonal tubes with ring frames, carried on
// slim upright pylons (straight down to the ground).
// ============================================================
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
{
  const c = [];
  // far-off intake block where the feed tube starts
  c.push(bevelBlock(-14.6, -13.4, 0.5, 1.9, 1.4, 0.25, 0.15));
  c.push(...tube(V([-13.6, 1.05, 1.2]), V([FUN.x - 1.0, FUN.top + 0.2, FUN.z]), [0.2, 0.45, 0.7, 0.9]));
  c.push(...tube(V([FUN.x + 0.15, FUN.bot - 0.25, FUN.z]), V([SP.x - 0.6, 5.2, SP.z]), [0.35]));
  c.push(...tube(V([P.x1 - 0.3, 2.0, 1.3]), V([8.2, 3.9, 1.3]), [0.5]));
  part.tubes.push(bake(c));
}

// ============================================================
// LOADING ARCH: two bevelled pillars, a big rounded lintel housing the
// bin, and a nozzle hanging over the hauler bay.
// ============================================================
{
  const a = [], cx = 8.2, cz = 1.3, H = 3.6;
  [-1.3, 1.3].forEach((dz) => { a.push(bevelBlock(cx - 0.5, cx + 0.5, cz + dz - 0.35, cz + dz + 0.35, H + 0.2, 0.15, 0.1)); a.push(bandAround(cx - 0.5, cx + 0.5, cz + dz - 0.35, cz + dz + 0.35, 0.15, 1.2)); });
  const rr = 0.75, lint = loftRings(Array.from({ length: 2 }, (_, k) => Array.from({ length: 12 }, (__, i) => { const t = (i / 12) * Math.PI * 2; return [cx + rr * Math.cos(t), H + 0.55 + rr * 0.8 * Math.sin(t), cz - 1.75 + k * 3.5]; })));
  a.push(lint);
  a.push(...upright([revolve([[0.001, H - 1.3], [0.18, H - 1.3], [0.2, H - 0.9], [0.5, H - 0.1], [0.5, H + 0.2], [0.001, H + 0.2]], 16)], cx, cz));
  a.push(span(cx - 0.7, H + 0.8, cz - 1.7, cx - 0.45, H + 1.15, cz - 1.0)); // operator pod
  a.push(bake([xWindow(0.3, 0.2, cx - 0.7, H + 0.98, cz - 1.35)]));
  part.arch.push(...a);
  part.beacons.push(bake([rodBetween(V([cx, H + 1.05, cz + 1.4]), V([cx, H + 2.0, cz + 1.4]), 0.03, 6), boxAt(0.13, 0.13, 0.13, cx, H + 2.02, cz + 1.4)]));
}

// ============================================================
// HOVER HAULERS: chunky bevelled ore haulers with a rounded cab, an open
// ore bin and four thruster pods, parked on landing skids.
// ============================================================
function hauler(x, z, rotY) {
  const h = [], y0 = 0.55;
  h.push(bevelBlock(-0.55, 0.55, -1.2, 1.2, 0.45, 0.2, 0.1, y0));                       // hull
  h.push(bevelBlock(-0.45, 0.45, -1.15, -0.45, 0.5, 0.2, 0.15, y0 + 0.43));             // cab
  const vm = windowPane(0.4, 0.03, 0.2, 0, y0 + 0.62, -1.15); vm.rotation.set(Math.PI / 2, 0, 0); h.push(vm);
  h.push(loftRings([[[0.5, y0 + 0.43, -0.35], [-0.5, y0 + 0.43, -0.35], [-0.58, y0 + 0.95, -0.42], [0.58, y0 + 0.95, -0.42]], [[0.5, y0 + 0.43, 1.15], [-0.5, y0 + 0.43, 1.15], [-0.58, y0 + 0.85, 1.22], [0.58, y0 + 0.85, 1.22]]])); // ore bin
  [[0.62, -0.8], [-0.62, -0.8], [0.62, 0.8], [-0.62, 0.8]].forEach(([dx, dz]) => {
    const pod = loftRings([circle(0.16, -0.32, 12), circle(0.2, -0.22, 12), circle(0.2, 0.22, 12), circle(0.14, 0.32, 12)]); pod.position.set(dx, y0 + 0.2, dz); h.push(pod);
    h.push(boxAt(0.08, y0 + 0.05, 0.08, dx * 0.7, (y0 + 0.05) / 2, dz), boxAt(0.14, 0.05, 0.55, dx * 0.7, 0.025, dz));   // skid leg + skid
  });
  return place(h, new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z));
}
part.haulers.push(...hauler(8.2, 1.3, 0), ...hauler(10.7, -0.7, 0.35), ...hauler(10.9, 3.2, -0.25));

// ============================================================
// CAPSULE BARRACKS: three rounded capsule modules in a row, linked by
// short tunnels, each on two cradles, windows along their upper sides.
// ============================================================
{
  const b = [], y = 0.95, r = 0.62, z = 5.6;
  [4.4, 6.35, 8.3].forEach((x, k) => {
    const c = [];
    c.push(loftRings([circle(0.001, -1.05, 16), circle(0.4, -0.95, 16), circle(r, -0.7, 16), circle(r, 0.7, 16), circle(0.4, 0.95, 16), circle(0.001, 1.05, 16)]));
    [-0.35, 0.35].forEach((zz) => c.push(loftRings([circle(r + 0.04, zz - 0.05, 16), circle(r + 0.04, zz + 0.05, 16)])));
    c.push(bake(facetWindows(r, 16, [-0.55, -0.15, 0.15, 0.55].filter((q) => Math.abs(Math.abs(q) - 0.35) > 0.1), 0.15, 0.16, 0, 0, (f) => Math.cos(f) < -0.1)));
    place(c, new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)));
    b.push(...c);
    [-0.5, 0.5].forEach((dx) => b.push(span(x + dx - 0.12, 0, z - 0.45, x + dx + 0.12, y - r * 0.8, z + 0.45)));
  });
  [[5.2, 5.55], [7.15, 7.5]].forEach(([a, c2]) => { const t = loftRings([circle(0.3, a - 0.15, 12), circle(0.3, c2 + 0.15, 12)]); t.rotation.y = Math.PI / 2; t.position.set(0, y, z); b.push(t); });
  part.barracks.push(...b);
}

// ============================================================
// LATTICE LIGHT MASTS round the camp.
// ============================================================
[[-9.0, -3.2], [5.5, -3.6], [-9.5, 5.2], [11.6, 6.2]].forEach(([x, z]) => {
  const m = [], H = 4.2, k = 0.2;
  m.push(boxAt(0.7, 0.12, 0.7, x, 0.06, z));
  const legs = [[k, k], [-k, k], [-k, -k], [k, -k]].map(([dx, dz]) => [x + dx, z + dz]);
  legs.forEach(([lx, lz]) => m.push(rodBetween(V([lx, 0.1, lz]), V([lx, H, lz]), 0.035, 4)));
  for (let i = 0; i < 10; i++) { const ya = 0.12 + (i * (H - 0.12)) / 10, yb = 0.12 + ((i + 1) * (H - 0.12)) / 10; legs.forEach((l, j) => { const n = legs[(j + 1) % 4]; m.push(rodBetween(V([l[0], ya, l[1]]), V([n[0], yb, n[1]]), 0.016, 4)); }); }
  m.push(boxAt(0.7, 0.08, 0.7, x, H, z));
  [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]].forEach(([dx, dz]) => m.push(boxAt(0.22, 0.2, 0.22, x + dx, H + 0.14, z + dz)));
  part.masts.push(bake(m));
});

addGroupPart("hall", "Processing hall", groupOf(part.hall), part.hall);
addGroupPart("spire", "Crusher spire", groupOf(part.spire), part.spire);
addGroupPart("vents", "Vent towers", groupOf(part.vents), part.vents);
addGroupPart("core", "Power core", groupOf(part.core), part.core);
addGroupPart("control", "Control block (entrance)", groupOf(part.control), part.control);
addGroupPart("funnel", "Intake funnel", groupOf(part.funnel), part.funnel);
addGroupPart("tubes", "Transport tubes", groupOf(part.tubes), part.tubes);
addGroupPart("arch", "Loading arch", groupOf(part.arch), part.arch);
addGroupPart("haulers", "Hover haulers", groupOf(part.haulers), part.haulers);
addGroupPart("barracks", "Capsule barracks", groupOf(part.barracks), part.barracks);
addGroupPart("masts", "Light masts", groupOf(part.masts), part.masts);
addGroupPart("beacons", "Beacons", groupOf(part.beacons), part.beacons);
ship.scale.setScalar(10);
