// ============================================================
// CRUNCHWORKS — a grand, chunky mining camp (outpost concept, plain grey).
// No ground is modelled: every building stands level on y = 0.
// Story: ore rides in on a long CONVEYOR on stilts, tumbles into the giant
// HOPPER, and climbs a second belt to the CRUSHER TOWER on top of the
// PROCESSING PLANT, which rumbles under a sawtooth roof with two friendly
// chimneys. Crushed ore leaves on a third belt to the LOAD-OUT GANTRY,
// where chunky HAUL TRUCKS wait. The crew sleeps in the BARRACKS, and
// visitors come in through the CONTROL BLOCK at the front (its front face
// is left closed: docking entrances/pads come later). LIGHT MASTS stand
// round the camp. Front = -z, y up, design units scaled x10.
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
const Z2Y = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
const upright = (m, x, y, z) => { m.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, z).multiply(Z2Y)); return m; };
// a box spanning two corners
const span = (x0, y0, z0, x1, y1, z1) => boxAt(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const part = { plant: [], crusher: [], stacks: [], control: [], hopper: [], conveyors: [], loadout: [], trucks: [], barracks: [], masts: [], beacons: [] };

// ============================================================
// PROCESSING PLANT: a big hall with ribbed walls, strip windows, a
// sawtooth skylight roof, a plinth skirt and roll-up doors.
// ============================================================
const P = { x0: -3.2, x1: 3.2, z0: -1.0, z1: 3.6, h: 3.0 };
{
  const p = [];
  p.push(span(P.x0, 0, P.z0, P.x1, P.h, P.z1));
  p.push(span(P.x0 - 0.12, 0, P.z0 - 0.12, P.x1 + 0.12, 0.35, P.z1 + 0.12)); // skirt
  p.push(span(P.x0 - 0.08, P.h - 0.2, P.z0 - 0.08, P.x1 + 0.08, P.h, P.z1 + 0.08)); // cornice
  // wall fins on the long sides (x faces) and the back
  range(P.z0 + 0.4, P.z1 - 0.4, 0.6).forEach((z) => [P.x0, P.x1].forEach((x) => p.push(boxAt(0.2, P.h - 0.6, 0.1, x, 0.35 + (P.h - 0.55) / 2, z))));
  range(P.x0 + 0.4, P.x1 - 0.4, 0.6).forEach((x) => p.push(boxAt(0.1, P.h - 0.6, 0.2, x, 0.35 + (P.h - 0.55) / 2, P.z1)));
  // strip windows between the fins, high up
  const w = [];
  range(P.z0 + 0.7, P.z1 - 0.7, 0.6).forEach((z) => [P.x0, P.x1].forEach((x) => w.push(xWindow(0.36, 0.3, x, 2.35, z))));
  range(P.x0 + 0.7, P.x1 - 0.7, 0.6).forEach((x) => w.push(zWindow(0.36, 0.3, x, 2.35, P.z1)));
  p.push(bake(w));
  // roll-up doors on the right side
  [0.6, 2.2].forEach((z) => { p.push(boxAt(0.06, 1.4, 0.9, P.x1 + 0.02, 0.35 + 0.7, z)); range(0.5, 1.6, 0.2).forEach((y) => p.push(boxAt(0.08, 0.03, 0.9, P.x1 + 0.03, y, z))); });
  // sawtooth roof: five teeth across the right part of the roof, glass on the steep faces
  for (let i = 0; i < 5; i++) {
    const x0 = -0.6 + i * 0.76, x1 = x0 + 0.76;
    const tooth = loftRings([[[x0, P.h, P.z0 + 0.3], [x1, P.h, P.z0 + 0.3], [x1, P.h + 0.7, P.z0 + 0.3]], [[x0, P.h, P.z1 - 0.3], [x1, P.h, P.z1 - 0.3], [x1, P.h + 0.7, P.z1 - 0.3]]]);
    p.push(tooth);
    p.push(span(x1 - 0.04, P.h, P.z0 + 0.3, x1 + 0.03, P.h + 0.72, P.z1 - 0.3));
  }
  part.plant.push(...p);
}

// ============================================================
// CRUSHER TOWER on the plant's left roof: a tall ribbed block, a top
// housing for the incoming belt, and two chutes sliding down into
// side bins.
// ============================================================
const CR = { x0: -3.0, x1: -0.9, z0: -0.4, z1: 2.4, y0: P.h, y1: 6.2 };
{
  const c = [];
  [[CR.y0 - 0.1, 4.0], [4.0, 5.0], [5.0, CR.y1]].forEach(([a, b]) => c.push(span(CR.x0, a, CR.z0, CR.x1, b, CR.z1))); // storeys meeting inside the bands
  c.push(span(CR.x0 - 0.1, CR.y1 - 0.15, CR.z0 - 0.1, CR.x1 + 0.1, CR.y1 + 0.05, CR.z1 + 0.1));
  c.push(span(CR.x0 + 0.3, CR.y1, CR.z0 + 0.5, CR.x1 - 0.2, CR.y1 + 0.8, CR.z1 - 0.5)); // belt head house
  [4.0, 5.0].forEach((y) => c.push(span(CR.x0 - 0.06, y - 0.06, CR.z0 - 0.06, CR.x1 + 0.06, y + 0.06, CR.z1 + 0.06)));
  const w = [];
  range(CR.z0 + 0.4, CR.z1 - 0.4, 0.45).forEach((z) => [4.5, 5.6].forEach((y) => w.push(xWindow(0.25, 0.22, CR.x0, y, z))));
  range(CR.x0 + 0.35, CR.x1 - 0.35, 0.45).forEach((x) => [4.5, 5.6].forEach((y) => w.push(zWindow(0.25, 0.22, x, y, CR.z0))));
  c.push(bake(w));
  // chutes: slanted boxes from the tower down to bins on the plant roof
  [[CR.x1 - 0.05, 3.9, 0.2, 0.2, P.h + 0.3, 0.2], [CR.x1 - 0.05, 3.9, 1.8, 0.2, P.h + 0.3, 1.8]].forEach(([xa, ya, za, xb, yb, zb]) => {
    c.push(beamBetween(V([xa, ya, za]), V([xb + 0.2, yb + 0.2, zb]), 0.4, 0.4));
  });
  [0.2, 1.8].forEach((z) => c.push(span(0.0, P.h - 0.02, z - 0.35, 0.8, P.h + 0.55, z + 0.35)));
  part.crusher.push(...c);
}

// ============================================================
// CHIMNEYS: two fat friendly stacks on the plant roof with rings and caps.
// ============================================================
[[2.55, 0.3, 0.32, 5.6], [2.55, 2.7, 0.28, 5.0]].forEach(([x, z, r, top]) => {
  const s = [];
  s.push(upright(loftRings([circle(r + 0.12, 0, 16), circle(r, 0.3, 16), circle(r, top - P.h - 0.2, 16), circle(r + 0.08, top - P.h - 0.1, 16), circle(r + 0.08, top - P.h, 16)], true, false), x, P.h - 0.02, z));
  [0.9, 1.7].forEach((h) => s.push(upright(loftRings([circle(r + 0.05, h, 16), circle(r + 0.05, h + 0.1, 16)]), x, P.h, z)));
  part.stacks.push(bake(s));
});

// ============================================================
// CONTROL BLOCK (entrance) at the front: a chunky bevelled block leaning
// on the plant, with a closed flat front face, a window band on its
// sides, a glazed upper office and a roof comms mast.
// ============================================================
{
  const c = [], x0 = -2.0, x1 = 2.0, z0 = -3.8, z1 = P.z0 + 0.05, h = 2.2;
  c.push(span(x0, 0, z0, x1, h, z1));
  c.push(span(x0 - 0.1, 0, z0 - 0.1, x1 + 0.1, 0.3, z1)); // skirt
  c.push(span(x0 + 0.2, h, z0 + 0.4, x1 - 0.2, h + 0.9, z1)); // upper office
  c.push(span(x0 + 0.1, h + 0.85, z0 + 0.3, x1 - 0.1, h + 1.0, z1)); // office roof lip
  // front face: raised frame and centre panel (closed for now)
  c.push(span(x0 + 0.35, 0.45, z0 - 0.06, x1 - 0.35, h - 0.35, z0 + 0.01), span(x0 + 0.75, 0.6, z0 - 0.1, x1 - 0.75, h - 0.55, z0 - 0.04));
  const w = [];
  range(z0 + 0.45, z1 - 0.4, 0.35).forEach((z) => [x0, x1].forEach((x) => w.push(xWindow(0.22, 0.32, x, 1.35, z))));
  range(x0 + 0.5, x1 - 0.5, 0.36).forEach((x) => w.push(zWindow(0.26, 0.45, x, h + 0.45, z0 + 0.4)));
  c.push(bake(w));
  c.push(rodBetween(V([1.3, h + 0.98, -1.6]), V([1.3, h + 2.3, -1.6]), 0.04, 6));
  const d = revolve([[0.001, 0], [0.35, 0.12], [0.37, 0.1], [0.001, -0.03]], 20); d.rotation.set(-Math.PI / 2 + 0.7, 0.4, 0); d.position.set(-1.0, h + 1.3, -1.8);
  c.push(rodBetween(V([-1.0, h + 0.98, -1.8]), V([-1.0, h + 1.3, -1.8]), 0.05, 6), d);
  part.control.push(...c);
  part.beacons.push(bake([boxAt(0.12, 0.12, 0.12, 1.3, h + 2.33, -1.6), boxAt(0.14, 0.14, 0.14, x0 + 0.1, 0.38, z0 - 0.05), boxAt(0.14, 0.14, 0.14, x1 - 0.1, 0.38, z0 - 0.05)]));
}

// ============================================================
// HOPPER: a giant square funnel on four braced legs, with a rim walkway.
// ============================================================
const HOP = { x: -6.6, z: 1.2, top: 4.3, r1: 1.25, r0: 0.45, bot: 2.2 };
{
  const h = [], sq = (r, y) => [[r, y, r], [-r, y, r], [-r, y, -r], [r, y, -r]].map(([x, yy, z]) => [HOP.x + x, yy, HOP.z + z]);
  h.push(loftRings([sq(HOP.r0, HOP.bot), sq(HOP.r1, HOP.top - 0.6), sq(HOP.r1, HOP.top)]));
  h.push(span(HOP.x - 0.3, HOP.bot - 0.5, HOP.z - 0.3, HOP.x + 0.3, HOP.bot + 0.02, HOP.z + 0.3)); // gate
  const L = HOP.r1 - 0.1;
  [[L, L], [-L, L], [-L, -L], [L, -L]].forEach(([dx, dz]) => { h.push(boxAt(0.16, HOP.top - 0.5, 0.16, HOP.x + dx, (HOP.top - 0.5) / 2, HOP.z + dz)); h.push(boxAt(0.4, 0.06, 0.4, HOP.x + dx, 0.03, HOP.z + dz)); });
  [[L, L, -L, L], [-L, L, -L, -L], [-L, -L, L, -L], [L, -L, L, L]].forEach(([ax, az, bx, bz]) => { h.push(beamBetween(V([HOP.x + ax, 0.3, HOP.z + az]), V([HOP.x + bx, HOP.top - 0.7, HOP.z + bz]), 0.07)); h.push(beamBetween(V([HOP.x + ax, 1.3, HOP.z + az]), V([HOP.x + bx, 1.3, HOP.z + bz]), 0.08)); });
  // rim walkway with rails
  h.push(span(HOP.x - HOP.r1 - 0.35, HOP.top - 0.08, HOP.z - HOP.r1 - 0.35, HOP.x + HOP.r1 + 0.35, HOP.top, HOP.z - HOP.r1));
  range(HOP.x - HOP.r1 - 0.3, HOP.x + HOP.r1 + 0.3, 0.42).forEach((x) => h.push(boxAt(0.04, 0.4, 0.04, x, HOP.top + 0.2, HOP.z - HOP.r1 - 0.32)));
  h.push(boxAt(2 * HOP.r1 + 0.7, 0.04, 0.04, HOP.x, HOP.top + 0.4, HOP.z - HOP.r1 - 0.32));
  part.hopper.push(bake(h));
}

// ============================================================
// CONVEYOR BELTS on stilts: a trough with rollers and an arched cover,
// carried on A-frame stilts down to the ground.
// ============================================================
function conveyor(p0, p1, stiltAt = [], w = 0.7) {
  const d = new THREE.Vector3().subVectors(p1, p0), len = d.length(), dir = d.clone().normalize();
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(side, dir).normalize();
  const M = new THREE.Matrix4().makeBasis(dir, up, side).setPosition(p0), c = [];
  c.push(boxAt(len, 0.18, w, len / 2, 0, 0));                                     // trough
  [-1, 1].forEach((s) => c.push(boxAt(len, 0.22, 0.05, len / 2, 0.08, s * (w / 2 - 0.02)))); // side rails
  range(0.3, len - 0.3, 0.4).forEach((x) => c.push(boxAt(0.08, 0.34, w - 0.02, x, 0.2, 0))); // cover hoops
  c.push(boxAt(len, 0.05, w, len / 2, 0.38, 0));                           // cover spine
  place(c, M);
  // A-frame stilts, straight down to the ground
  stiltAt.forEach((t) => {
    const q = p0.clone().addScaledVector(d, t), top = q.y - 0.06;
    const legs = [-1, 1].map((s) => q.clone().addScaledVector(side, s * (w / 2 + 0.08)));
    legs.forEach((l) => c.push(boxAt(0.12, top, 0.12, l.x, top / 2, l.z), boxAt(0.3, 0.05, 0.3, l.x, 0.025, l.z)));
    c.push(beamBetween(V([legs[0].x, 0.35, legs[0].z]), V([legs[1].x, top - 0.25, legs[1].z]), 0.06));
    const cb = boxAt(w + 0.34, 0.08, 0.14, q.x, top - 0.02, q.z); cb.rotation.y = -Math.atan2(side.z, side.x); c.push(cb);
  });
  return c;
}
{
  const c = [];
  // 1) long feed belt coming in from the far left, up to the hopper rim
  const tail = V([-14.0, 1.0, 1.2]);
  c.push(...conveyor(tail, V([HOP.x - HOP.r1 + 0.3, HOP.top + 0.15, HOP.z]), [0.08, 0.32, 0.56, 0.8]));
  c.push(span(-14.35, 0, 0.75, -13.75, 1.15, 1.65)); // tail pulley stand
  // 2) hopper gate up to the crusher tower's head house
  c.push(...conveyor(V([HOP.x + 1.65, 1.3, HOP.z]), V([CR.x0 + 0.6, CR.y1 + 0.4, 1.2]), [0.04, 0.38]));
  c.push(beamBetween(V([HOP.x, HOP.bot - 0.4, HOP.z]), V([HOP.x + 1.75, 1.45, HOP.z]), 0.34, 0.5)); // chute from the hopper gate onto the belt
  // 3) plant right wall out to the load-out gantry
  c.push(...conveyor(V([P.x1 - 0.2, 2.5, 1.2]), V([8.0, 3.7, 1.2]), [0.45]));
  part.conveyors.push(bake(c));
}

// ============================================================
// LOAD-OUT GANTRY: a four-legged tower with a platform, a hanging chute
// and a little operator cabin.
// ============================================================
{
  const g = [], cx = 8.2, cz = 1.2, H = 3.5;
  [[0.9, 0.9], [-0.9, 0.9], [-0.9, -0.9], [0.9, -0.9]].forEach(([dx, dz]) => { g.push(boxAt(0.2, H, 0.2, cx + dx, H / 2, cz + dz), boxAt(0.45, 0.06, 0.45, cx + dx, 0.03, cz + dz)); });
  [[0.9, 0.9, -0.9, 0.9], [-0.9, 0.9, -0.9, -0.9], [-0.9, -0.9, 0.9, -0.9], [0.9, -0.9, 0.9, 0.9]].forEach(([ax, az, bx, bz]) => g.push(beamBetween(V([cx + ax, 2.2, cz + az]), V([cx + bx, H - 0.1, cz + bz]), 0.07)));
  g.push(span(cx - 1.15, H, cz - 1.15, cx + 1.15, H + 0.15, cz + 1.15));
  g.push(span(cx - 0.6, H + 0.15, cz - 0.6, cx + 0.6, H + 0.95, cz + 0.6)); // bin house
  const sq = (r, y) => [[r, y, r], [-r, y, r], [-r, y, -r], [r, y, -r]].map(([x, yy, z]) => [cx + x, yy, cz + z]);
  g.push(loftRings([sq(0.55, H + 0.02), sq(0.2, H - 0.8), sq(0.2, H - 1.5)]));  // chute
  g.push(span(cx + 0.6, H + 0.15, cz - 1.05, cx + 1.1, H + 0.75, cz - 0.45));     // operator cabin
  g.push(bake([zWindow(0.36, 0.25, cx + 0.85, H + 0.5, cz - 1.05)]));
  part.loadout.push(...g);
  part.beacons.push(bake([rodBetween(V([cx - 0.5, H + 0.93, cz]), V([cx - 0.5, H + 1.6, cz]), 0.03, 6), boxAt(0.13, 0.13, 0.13, cx - 0.5, H + 1.62, cz)]));
}

// ============================================================
// HAUL TRUCKS: big friendly dump trucks — one under the chute, two
// parked beside the gantry.
// ============================================================
function truck(x, z, rotY) {
  const t = [];
  // chassis, cab, dump bed and six fat wheels (local: front = -z)
  t.push(boxAt(1.0, 0.25, 2.2, 0, 0.55, 0));
  t.push(boxAt(0.9, 0.6, 0.6, 0, 0.98, -0.75), boxAt(0.8, 0.06, 0.62, 0, 1.31, -0.75));
  t.push(zWindow(0.6, 0.25, 0, 1.08, -1.05));
  t.push(loftRings([[[0.55, 0.68, -0.4], [-0.55, 0.68, -0.4], [-0.6, 1.35, -0.5], [0.6, 1.35, -0.5]], [[0.55, 0.68, 1.05], [-0.55, 0.68, 1.05], [-0.6, 1.2, 1.15], [0.6, 1.2, 1.15]]]));
  [-0.75, 0.35, 0.8].forEach((wz) => [-1, 1].forEach((s) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.28, 14), partMaterial()); w.rotation.z = Math.PI / 2; w.position.set(s * 0.58, 0.42, wz); t.push(w); }));
  t.push(boxAt(1.1, 0.12, 0.12, 0, 0.5, -1.15)); // bumper
  return place(t, new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z));
}
part.trucks.push(...truck(8.2, 1.2, 0), ...truck(10.6, -0.6, 0.35), ...truck(10.8, 2.9, -0.25));

// ============================================================
// CREW BARRACKS behind the plant: a long two-storey block with window
// rows, a porch, roof units and a little flag mast.
// ============================================================
{
  const b = [], x0 = 3.6, x1 = 9.0, z0 = 4.6, z1 = 6.6, h = 1.9;
  b.push(span(x0, 0, z0, x1, 0.98, z1), span(x0, 0.92, z0, x1, h, z1));
  b.push(span(x0 - 0.08, 0.9, z0 - 0.08, x1 + 0.08, 1.0, z1 + 0.08));                   // floor band
  b.push(span(x0 - 0.06, h - 0.05, z0 - 0.06, x1 + 0.06, h + 0.08, z1 + 0.06));         // roof lip
  const w = [];
  range(x0 + 0.35, x1 - 0.35, 0.42).forEach((x) => [0.55, 1.45].forEach((y) => { w.push(zWindow(0.26, 0.26, x, y, z0), zWindow(0.26, 0.26, x, y, z1)); }));
  b.push(bake(w));
  b.push(span(5.9, 0, z0 - 0.7, 6.9, 0.08, z0 + 0.02), span(5.9, 0.95, z0 - 0.7, 6.9, 1.02, z0 + 0.02));  // porch + canopy
  [5.95, 6.85].forEach((x) => b.push(boxAt(0.06, 0.9, 0.06, x, 0.5, z0 - 0.65)));
  [4.4, 5.6, 7.6].forEach((x, k) => b.push(span(x, h + 0.05, z0 + 0.5, x + 0.7, h + 0.45, z0 + 1.2)));
  b.push(rodBetween(V([8.7, h + 0.05, z1 - 0.3]), V([8.7, h + 1.3, z1 - 0.3]), 0.025, 6), boxAt(0.02, 0.3, 0.45, 8.7, h + 1.12, z1 - 0.08));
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

addGroupPart("plant", "Processing plant", groupOf(part.plant), part.plant);
addGroupPart("crusher", "Crusher tower + chutes", groupOf(part.crusher), part.crusher);
addGroupPart("stacks", "Chimneys", groupOf(part.stacks), part.stacks);
addGroupPart("control", "Control block (entrance)", groupOf(part.control), part.control);
addGroupPart("hopper", "Ore hopper", groupOf(part.hopper), part.hopper);
addGroupPart("conveyors", "Conveyor belts", groupOf(part.conveyors), part.conveyors);
addGroupPart("loadout", "Load-out gantry", groupOf(part.loadout), part.loadout);
addGroupPart("trucks", "Haul trucks", groupOf(part.trucks), part.trucks);
addGroupPart("barracks", "Crew barracks", groupOf(part.barracks), part.barracks);
addGroupPart("masts", "Light masts", groupOf(part.masts), part.masts);
addGroupPart("beacons", "Beacons", groupOf(part.beacons), part.beacons);
ship.scale.setScalar(10);
