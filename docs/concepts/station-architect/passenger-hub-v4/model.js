// ============================================================
// PASSENGER HUB (v4, redo) — a grand planet-side passenger terminal
// (outpost concept, plain grey). No ground is modelled: the complex sits
// on its own level podium (y = 0 is the planet surface, whatever it is).
// Story: travellers step off their ships onto the airside (front, -z) of
// a long GLASS TERMINAL under a sweeping wave roof. Inside they queue for
// snacks, then ride the MONORAIL out the back to the city, or cross the
// glass bridge to the HOTEL for a nap. The CONTROL TOWER at the far end
// keeps every ship in line. Someone has, again, forgotten a suitcase.
// Landing pads are added later (docking step), in front of the terminal.
// Built in design units, y up, then scaled x10.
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
const standUp = (meshes, x, z) => { const M = new THREE.Matrix4().makeTranslation(x, 0, z).multiply(Z2Y); meshes.forEach((m) => m.applyMatrix4(M)); return meshes; };
// a window pane on a wall facing +z or -z (thin side along z)
function zWindow(w, h, x, y, z) { const m = windowPane(w, 0.03, h, x, y, z); m.rotation.set(Math.PI / 2, 0, 0); return m; }
// a window pane on a wall facing +x or -x
function xWindow(w, h, x, y, z) { const m = windowPane(w, 0.03, h, x, y, z); m.rotation.set(Math.PI / 2, 0, Math.PI / 2); return m; }

const PLINTH = { x0: -8.0, x1: 8.0, z0: -3.2, z1: 5.2, top: 0.3 };
const T = { x0: -6.0, x1: 5.0, zf: -1.6, zb: 1.6 };               // terminal glass box
const ROOF = { x0: -6.7, x1: 5.7, zf: -2.7, zb: 2.5, th: 0.14 };  // wave roof slab
const roofTop = (x, z) => 2.05 + 0.32 * Math.sin((x + 6.7) * 0.5) + 0.3 * Math.cos(((z + 0.1) / 2.6) * Math.PI * 0.5);
const roofBot = (x, z) => roofTop(x, z) - ROOF.th;
const part = { podium: [], terminal: [], roof: [], tower: [], hotel: [], bridge: [], monorail: [], train: [], details: [], beacons: [] };

// ============================================================
// PODIUM: the complex's own level base slab with a chamfered lip and
// steps along the landside. Its underside is exactly y = 0.
// ============================================================
{
  const p = [], P = PLINTH;
  const w = P.x1 - P.x0, d = P.z1 - P.z0, cx = (P.x0 + P.x1) / 2, cz = (P.z0 + P.z1) / 2;
  p.push(boxAt(w, 0.22, d, cx, 0.11, cz), boxAt(w - 0.2, 0.1, d - 0.2, cx, 0.25, cz));
  [P.z0 + 0.5, P.z1 - 0.5].forEach((z) => range(P.x0 + 0.5, P.x1 - 0.5, 1.0).forEach((x) => p.push(boxAt(0.08, 0.03, 0.08, x, P.top + 0.01, z)))); // edge studs
  part.podium.push(bake(p));
}

// ============================================================
// GLASS TERMINAL: curtain walls of tall glass bays with mullions and
// transoms on all four sides, a floor slab, and tree columns inside.
// ============================================================
{
  const g = [], m = [], bay = 0.55;
  g.push(boxAt(T.x1 - T.x0, 0.08, T.zb - T.zf, (T.x0 + T.x1) / 2, PLINTH.top + 0.04, 0)); // floor slab
  // long walls (front airside and back landside)
  [T.zf, T.zb].forEach((z) => {
    for (let x = T.x0; x < T.x1 - 1e-6; x += bay) {
      const xc = x + bay / 2, top = roofBot(xc, z) + 0.06;
      g.push(boxAt(bay, top - PLINTH.top, 0.04, xc, (top + PLINTH.top) / 2, z));
      [1.05, 1.75].forEach((y) => { if (y < top - 0.1) m.push(boxAt(bay, 0.05, 0.08, xc, PLINTH.top + y, z)); });
    }
    for (let x = T.x0; x <= T.x1 + 1e-6; x += bay) { const top = roofBot(x, z) + 0.06; m.push(boxAt(0.06, top - PLINTH.top, 0.1, x, (top + PLINTH.top) / 2, z)); }
  });
  // end walls
  [T.x0, T.x1].forEach((x) => {
    const n = Math.round((T.zb - T.zf) / bay), b = (T.zb - T.zf) / n;
    for (let i = 0; i < n; i++) {
      const zc = T.zf + b * (i + 0.5), top = roofBot(x, zc) + 0.06;
      g.push(boxAt(0.04, top - PLINTH.top, b, x, (top + PLINTH.top) / 2, zc));
      [1.05, 1.75].forEach((y) => { if (y < top - 0.1) m.push(boxAt(0.08, 0.05, b, x, PLINTH.top + y, zc)); });
    }
    for (let i = 0; i <= n; i++) { const z = T.zf + b * i, top = roofBot(x, z) + 0.06; m.push(boxAt(0.1, top - PLINTH.top, 0.06, x, (top + PLINTH.top) / 2, z)); }
  });
  // tree columns inside: a trunk that splits into four branches under the roof
  range(T.x0 + 1.4, T.x1 - 1.4, 2.2).forEach((x) => {
    const trunkTop = 1.25;
    m.push(rodBetween(V([x, PLINTH.top, 0]), V([x, trunkTop, 0]), 0.09, 8));
    [[0.55, 0.6], [-0.55, 0.6], [0.55, -0.6], [-0.55, -0.6]].forEach(([dx, dz]) => m.push(rodBetween(V([x, trunkTop - 0.05, 0]), V([x + dx, roofBot(x + dx, dz) + 0.07, dz]), 0.045, 6)));
  });
  part.terminal.push(bake(g), bake(m));
}

// ============================================================
// WAVE ROOF: one sweeping slab, gently rolling along its length and
// arched across, overhanging all round; a raised crown strip and V-pillars
// holding the airside overhang.
// ============================================================
{
  const rings = [];
  for (let x = ROOF.x0; x <= ROOF.x1 + 1e-6; x += 0.2) {
    const ring = [];
    for (let z = ROOF.zf; z <= ROOF.zb + 1e-6; z += 0.26) ring.push([x, roofTop(x, z), z]);
    for (let z = ROOF.zb; z >= ROOF.zf - 1e-6; z -= 0.26) ring.push([x, roofBot(x, z), z]);
    rings.push(ring);
  }
  part.roof.push(loftRings(rings));
  const r = [];
  // crown strip: a raised skylight spine along the top
  for (let x = ROOF.x0 + 0.5; x < ROOF.x1 - 0.6; x += 0.4) r.push(beamBetween(V([x, roofTop(x, -0.1) - 0.02, -0.1]), V([x + 0.4, roofTop(x + 0.4, -0.1) - 0.02, -0.1]), 0.5, 0.1));
  // V-pillars under the airside overhang
  range(T.x0 + 0.55, T.x1 - 0.55, 1.65).forEach((x) => [-0.45, 0.45].forEach((dx) => r.push(rodBetween(V([x, PLINTH.top, -2.05]), V([x + dx, roofBot(x + dx, -2.45) + 0.07, -2.45]), 0.06, 8))));
  range(T.x0 + 0.55, T.x1 - 0.55, 1.65).forEach((x) => r.push(boxAt(0.3, 0.06, 0.3, x, PLINTH.top + 0.03, -2.05)));
  part.roof.push(bake(r));
}

// ============================================================
// CONTROL TOWER at the far end: a base block, a tall shaft, a flared
// glass cab with a gallery ring, a roof cap and an antenna.
// ============================================================
{
  const t = [], cx = 6.6, cz = 1.0, y0 = PLINTH.top;
  t.push(boxAt(1.5, 0.9, 1.5, cx, y0 + 0.45, cz));
  const s = [loftRings([circle(0.5, y0 + 0.8, 16), circle(0.42, y0 + 5.2, 16)])];
  s.push(loftRings([circle(0.42, y0 + 5.1, 16), circle(0.95, y0 + 5.45, 16), circle(1.25, y0 + 5.7, 16), circle(1.25, y0 + 6.35, 16), circle(1.0, y0 + 6.6, 16), circle(0.35, y0 + 6.75, 16)]));
  s.push(loftRings([circle(1.42, y0 + 5.6, 16), circle(1.42, y0 + 5.7, 16)]));
  const w = facetWindows(1.25, 16, [y0 + 6.02], 0.36, 0.44); s.push(bake(w));
  [2.0, 3.4].forEach((y) => s.push(loftRings([circle(0.52, y0 + y - 0.06, 16), circle(0.52, y0 + y + 0.06, 16)])));
  t.push(...standUp(s, cx, cz));
  t.push(rodBetween(V([cx, y0 + 6.7, cz]), V([cx, y0 + 7.7, cz]), 0.05, 6));
  part.tower.push(...t);
  part.beacons.push(bake([boxAt(0.16, 0.16, 0.16, cx, y0 + 7.75, cz)]));
}

// ============================================================
// HOTEL: a tall slab behind the terminal with a grid of windows, floor
// bands, a rooftop pavilion and a blank sign frame.
// ============================================================
const H = { cx: -5.5, cz: 3.9, w: 3.2, d: 1.6, h: 5.6 };
{
  const h = [], y0 = PLINTH.top, zf = H.cz - H.d / 2, zb = H.cz + H.d / 2, xl = H.cx - H.w / 2, xr = H.cx + H.w / 2;
  // body built in storeys that meet inside the floor bands
  const bands = range(1.45, H.h - 0.2, 1.3), cuts = [0, ...bands, H.h];
  for (let i = 0; i < cuts.length - 1; i++) h.push(boxAt(H.w, cuts[i + 1] - cuts[i], H.d, H.cx, y0 + (cuts[i] + cuts[i + 1]) / 2, H.cz));
  h.push(boxAt(H.w + 0.3, 0.7, H.d + 0.3, H.cx, y0 + 0.35, H.cz)); // lobby base
  range(1.45, H.h - 0.2, 1.3).forEach((y) => h.push(boxAt(H.w + 0.08, 0.08, H.d + 0.08, H.cx, y0 + y, H.cz)));
  const w = [];
  range(0.95, H.h - 0.35, 0.325).forEach((y) => {
    if (range(1.45, H.h - 0.2, 1.3).some((b) => Math.abs(b - y) < 0.12)) return;
    range(xl + 0.25, xr - 0.25, 0.3).forEach((x) => { w.push(zWindow(0.2, 0.18, x, y0 + y, zf), zWindow(0.2, 0.18, x, y0 + y, zb)); });
    range(zf + 0.3, zb - 0.3, 0.33).forEach((z) => { w.push(xWindow(0.2, 0.18, xl, y0 + y, z), xWindow(0.2, 0.18, xr, y0 + y, z)); });
  });
  h.push(bake(w));
  // rooftop pavilion, a blank sign frame (no lettering) and a mast
  h.push(boxAt(1.4, 0.5, 0.9, H.cx + 0.5, y0 + H.h + 0.25, H.cz));
  [-1.2, -0.3].forEach((dx) => h.push(rodBetween(V([H.cx + dx, y0 + H.h - 0.02, zf + 0.25]), V([H.cx + dx, y0 + H.h + 0.9, zf + 0.25]), 0.04, 6)));
  h.push(boxAt(1.4, 0.55, 0.06, H.cx - 0.75, y0 + H.h + 0.8, zf + 0.25));
  part.hotel.push(...h);
  part.beacons.push(bake([rodBetween(V([H.cx + 1.2, y0 + H.h + 0.48, H.cz]), V([H.cx + 1.2, y0 + H.h + 1.3, H.cz]), 0.03, 6), boxAt(0.14, 0.14, 0.14, H.cx + 1.2, y0 + H.h + 1.33, H.cz)]));
}

// ============================================================
// GLASS BRIDGE from the terminal's back wall to the hotel lobby.
// ============================================================
{
  const b = [], x = -4.7, y0 = PLINTH.top + 0.9, y1 = PLINTH.top + 1.5, z0 = T.zb - 0.02, z1 = H.cz - H.d / 2 + 0.02;
  b.push(boxAt(0.9, 0.08, z1 - z0, x, y0, (z0 + z1) / 2), boxAt(0.9, 0.08, z1 - z0, x, y1, (z0 + z1) / 2));
  [-0.45, 0.45].forEach((dx) => { b.push(boxAt(0.03, y1 - y0, z1 - z0, x + dx, (y0 + y1) / 2, (z0 + z1) / 2)); range(z0, z1, 0.35).forEach((z) => b.push(boxAt(0.06, y1 - y0, 0.06, x + dx, (y0 + y1) / 2, z))); });
  [z0 + 0.4, z1 - 0.4].forEach((z) => b.push(boxAt(0.15, y0 - PLINTH.top, 0.15, x, (y0 + PLINTH.top) / 2, z)));
  part.bridge.push(bake(b));
}

// ============================================================
// MONORAIL: a station platform with a canopy behind the terminal, the
// track beam leaving for the city on T-pylons, and a two-car train.
// ============================================================
const RAIL = { x: 1.6, top: 1.5, bot: 1.15, z0: T.zb - 0.02, z1: 15.0 };
{
  const r = [];
  r.push(boxAt(0.32, RAIL.top - RAIL.bot, RAIL.z1 - RAIL.z0, RAIL.x, (RAIL.top + RAIL.bot) / 2, (RAIL.z0 + RAIL.z1) / 2));
  r.push(boxAt(0.42, 0.4, 0.3, RAIL.x, (RAIL.top + RAIL.bot) / 2, RAIL.z1 - 0.15)); // end cap (the line continues to the city)
  [2.6, 4.2].forEach((z) => { r.push(boxAt(0.26, RAIL.bot - PLINTH.top, 0.26, RAIL.x, (RAIL.bot + PLINTH.top) / 2 + 0.01, z)); });
  [6.6, 9.4, 12.2, 14.6].forEach((z) => { r.push(boxAt(0.3, RAIL.bot - 0.12, 0.3, RAIL.x, (RAIL.bot - 0.12) / 2, z), boxAt(0.9, 0.2, 0.36, RAIL.x, RAIL.bot - 0.09, z), boxAt(0.6, 0.06, 0.6, RAIL.x, 0.03, z)); });
  // platform (left of the track) with columns and a canopy
  const pz0 = T.zb - 0.02, pz1 = 5.8, px0 = 0.35, px1 = 1.38, py = 1.38;
  r.push(boxAt(px1 - px0, 0.1, pz1 - pz0, (px0 + px1) / 2, py, (pz0 + pz1) / 2));
  [2.4, 3.9].forEach((z) => r.push(boxAt(0.16, py - PLINTH.top, 0.16, (px0 + px1) / 2, (py + PLINTH.top) / 2, z)));
  r.push(boxAt(0.16, py, 0.16, (px0 + px1) / 2, py / 2, 5.5)); // beyond the podium: stands on the planet (y = 0)
  range(2.2, 5.6, 1.1).forEach((z) => r.push(boxAt(0.07, 1.2, 0.07, px0 + 0.08, py + 0.6, z)));
  r.push(boxAt(1.9, 0.07, pz1 - pz0, 1.2, py + 1.22, (pz0 + pz1) / 2));
  range(2.2, 5.6, 1.1).forEach((z) => r.push(boxAt(0.04, 0.2, 0.04, 2.05, py + 1.1, z)));
  r.push(boxAt(0.05, 0.05, pz1 - pz0, 2.05, py + 1.0, (pz0 + pz1) / 2));
  // benches on the platform
  [2.6, 4.6].forEach((z) => r.push(boxAt(0.3, 0.2, 0.7, 0.62, py + 0.15, z)));
  part.monorail.push(bake(r));
  // train: two rounded cars riding on top of the beam, windows down both sides
  const tr = [];
  const sec = (a, b, c, z) => [[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]].map(([x, y]) => [RAIL.x + x, RAIL.top + 0.1 + 0.36 + y, z]);
  [[2.2, 3.9], [4.0, 5.7]].forEach(([a, b], k) => {
    const rings = k === 0 ? [sec(0.15, 0.15, 0.1, a), sec(0.34, 0.33, 0.14, a + 0.35), sec(0.36, 0.36, 0.14, a + 0.6), sec(0.36, 0.36, 0.14, b - 0.08), sec(0.32, 0.32, 0.12, b)]
      : [sec(0.32, 0.32, 0.12, a), sec(0.36, 0.36, 0.14, a + 0.08), sec(0.36, 0.36, 0.14, b - 0.08), sec(0.32, 0.32, 0.12, b)];
    tr.push(loftRings(rings));
    tr.push(boxAt(0.3, 0.12, 0.5, RAIL.x, RAIL.top + 0.05, a + 0.5), boxAt(0.3, 0.12, 0.5, RAIL.x, RAIL.top + 0.05, b - 0.5)); // bogies on the beam
    range(a + 0.75, b - 0.25, 0.22).forEach((z) => [-1, 1].forEach((sd) => tr.push(xWindow(0.15, 0.2, RAIL.x + sd * 0.36, RAIL.top + 0.1 + 0.42, z))));
  });
  tr.push(boxAt(0.3, 0.3, 0.14, RAIL.x, RAIL.top + 0.46, 3.95)); // coupler
  part.train.push(...tr);
}

// ============================================================
// DETAILS: airside lamp posts along the podium edge, planters, a
// departure board on the front wall, and the forgotten suitcase.
// ============================================================
{
  const d = [];
  range(PLINTH.x0 + 0.8, PLINTH.x1 - 0.8, 1.9).forEach((x) => { d.push(rodBetween(V([x, PLINTH.top - 0.02, -2.95]), V([x, PLINTH.top + 0.9, -2.95]), 0.03, 6), boxAt(0.22, 0.06, 0.12, x, PLINTH.top + 0.92, -2.95)); });
  [-3.5, -1.0, 1.5, 4.0].forEach((x) => { d.push(boxAt(0.6, 0.25, 0.6, x, PLINTH.top + 0.12, 2.7)); d.push(new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), partMaterial())); d[d.length - 1].position.set(x, PLINTH.top + 0.42, 2.7); });
  d.push(boxAt(2.2, 0.45, 0.06, -0.5, PLINTH.top + 1.42, T.zf - 0.07)); // departure board hung on the front mullions
  // the forgotten suitcase (with a handle), all alone on the airside apron
  d.push(boxAt(0.22, 0.16, 0.08, 3.1, PLINTH.top + 0.08, -2.5), boxAt(0.1, 0.04, 0.02, 3.1, PLINTH.top + 0.18, -2.5));
  part.details.push(bake(d));
  // roof-edge lamps at the four corners
  part.beacons.push(bake([[ROOF.x0 + 0.15, ROOF.zf + 0.15], [ROOF.x1 - 0.15, ROOF.zf + 0.15], [ROOF.x0 + 0.15, ROOF.zb - 0.15], [ROOF.x1 - 0.15, ROOF.zb - 0.15]].map(([x, z]) => boxAt(0.16, 0.16, 0.16, x, roofTop(x, z) + 0.04, z))));
}

addGroupPart("podium", "Podium (level base)", groupOf(part.podium), part.podium);
addGroupPart("terminal", "Glass terminal", groupOf(part.terminal), part.terminal);
addGroupPart("roof", "Wave roof", groupOf(part.roof), part.roof);
addGroupPart("tower", "Control tower", groupOf(part.tower), part.tower);
addGroupPart("hotel", "Hotel", groupOf(part.hotel), part.hotel);
addGroupPart("bridge", "Glass bridge", groupOf(part.bridge), part.bridge);
addGroupPart("monorail", "Monorail line + platform", groupOf(part.monorail), part.monorail);
addGroupPart("train", "Monorail train", groupOf(part.train), part.train);
addGroupPart("details", "Details (lamps, planters, suitcase)", groupOf(part.details), part.details);
addGroupPart("beacons", "Beacons", groupOf(part.beacons), part.beacons);
ship.scale.setScalar(10);
