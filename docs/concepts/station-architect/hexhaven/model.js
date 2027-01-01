// ============================================================
// HEXHAVEN — a grand habitat station (concept, plain grey).
// Story: ships arrive at the big HEXAGONAL HUB at the front (the front
// door and town hall; docking entrances are added later by Agent 8).
// People ride a tram down the LONG SPINE past tanks and workshops to the
// BIG RING in the middle, where everyone lives (rows of windows). The
// SMALL RING at the back holds farms, labs and hotels. HEX SOLAR WINGS at
// the tail power it all; BEACONS and LIT SIGNS guide ships in.
// Built in design units along the z axis (front = -z), then the whole
// station is scaled x10 at the end. Every part overlaps what it hangs on.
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

// ============================================================
// SPINE: a long hexagonal core tube from the hub to the tail, with a
// frame collar every so often and a tram rail along the top.
// ============================================================
const SPINE = { r: 0.42, z0: -3.4, z1: 9.7 };
const spineMeshes = [loftRings([hexRing(SPINE.r, SPINE.z0), hexRing(SPINE.r, SPINE.z1)])];
{
  const collars = [];
  for (let z = -2.9; z < 9.5; z += 0.55) collars.push(loftRings([hexRing(SPINE.r + 0.06, z - 0.04), hexRing(SPINE.r + 0.06, z + 0.04)]));
  spineMeshes.push(bake(collars));
  // tram rail: twin rails on the flat top of the spine, on little sleepers
  const rail = [];
  [-0.12, 0.12].forEach((x) => rail.push(boxAt(0.04, 0.05, SPINE.z1 - SPINE.z0 - 0.6, x, SPINE.r * Math.sin(Math.PI / 3) + 0.06, (SPINE.z0 + SPINE.z1) / 2)));
  // sleepers evenly spaced, with one under each end of the rails
  const railLen = SPINE.z1 - SPINE.z0 - 0.6, nSleep = Math.round(railLen / 0.3);
  for (let i = 0; i <= nSleep; i++) rail.push(boxAt(0.36, 0.04, 0.06, 0, SPINE.r * Math.sin(Math.PI / 3) + 0.02, SPINE.z0 + 0.3 + (i * railLen) / nSleep));
  spineMeshes.push(bake(rail));
}
addGroupPart("spine", "Spine (hex core, collars, tram rail)", groupOf(spineMeshes), spineMeshes);

// ============================================================
// HEX HUB (front): the big hexagonal main block — a bevelled front rim,
// the long hexagonal body, and a tapered back that grips the spine.
// Corner ribs run along all six edges, window rows cover the six side
// faces, and a raised frame panel sits on the (closed) front face.
// ============================================================
const HUB = { r: 2.1, zf: -6.4, zb: -3.4 };
const hubMeshes = [];
hubMeshes.push(loftRings([
  hexRing(HUB.r * 0.62, HUB.zf - 0.02), hexRing(HUB.r * 0.78, HUB.zf), hexRing(HUB.r, HUB.zf + 0.45),
  hexRing(HUB.r, HUB.zb - 0.6), hexRing(HUB.r * 0.92, HUB.zb - 0.35), hexRing(HUB.r * 0.5, HUB.zb + 0.1),
]));
{
  const ribs = [], wins = [];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3, c = [HUB.r * Math.cos(a), HUB.r * Math.sin(a)];
    // corner rib: a bevelled cap that wraps the edge evenly, hugging both faces it joins
    {
      const za = HUB.zf + 0.45, zb2 = HUB.zb - 0.6, u1 = a - Math.PI / 3, u2 = a + Math.PI / 3;
      const e1 = [Math.cos(a + (2 * Math.PI) / 3), Math.sin(a + (2 * Math.PI) / 3)]; // along face k-1 toward its other corner
      const dir1 = [Math.cos(a - (2 * Math.PI) / 3) * 0 + (Math.cos(u1) - Math.cos(a)), (Math.sin(u1) - Math.sin(a))];
      const dir2 = [Math.cos(u2) - Math.cos(a), Math.sin(u2) - Math.sin(a)];
      const n1 = [Math.cos(a - Math.PI / 6), Math.sin(a - Math.PI / 6)], n2 = [Math.cos(a + Math.PI / 6), Math.sin(a + Math.PI / 6)];
      const w = 0.16, t = 0.05, sec = (z) => [
        [c[0] + dir1[0] * w - n1[0] * 0.01, c[1] + dir1[1] * w - n1[1] * 0.01, z],
        [c[0] + dir1[0] * w + n1[0] * t, c[1] + dir1[1] * w + n1[1] * t, z],
        [c[0] + Math.cos(a) * t * 1.15, c[1] + Math.sin(a) * t * 1.15, z],
        [c[0] + dir2[0] * w + n2[0] * t, c[1] + dir2[1] * w + n2[1] * t, z],
        [c[0] + dir2[0] * w - n2[0] * 0.01, c[1] + dir2[1] * w - n2[1] * 0.01, z],
        [c[0] - Math.cos(a) * 0.05, c[1] - Math.sin(a) * 0.05, z],
      ];
      ribs.push(loftRings([sec(za - 0.05), sec(zb2 + 0.05)]));
    }
    // three window rows on side face k (between corner k and k+1)
    const am = a + Math.PI / 6, d = HUB.r * Math.cos(Math.PI / 6);
    const tx = -Math.sin(am), ty = Math.cos(am);
    [-0.55, 0, 0.55].forEach((t) => {
      for (let z = HUB.zf + 0.75; z < HUB.zb - 0.8; z += 0.22) {
        wins.push(windowPane(0.32, 0.03, 0.12, d * Math.cos(am) + tx * t, d * Math.sin(am) + ty * t, z, am - Math.PI / 2));
      }
    });
    // two slim trim strips framing the window rows, kept well inside the face (never past its edges)
    [-0.82, 0.82].forEach((t) => wins.push(boxAt(0.06, 0.04, HUB.zb - HUB.zf - 1.6, d * Math.cos(am) + tx * t, d * Math.sin(am) + ty * t, (HUB.zf + HUB.zb) / 2 - 0.05, am - Math.PI / 2)));
  }
  hubMeshes.push(bake(ribs), bake(wins));
  // front face: a raised hexagonal frame and a centre panel (no entrances yet)
  const f = HUB.zf - 0.02;
  hubMeshes.push(loftRings([hexRing(HUB.r * 0.6, f + 0.03), hexRing(HUB.r * 0.6, f - 0.06)]));
  hubMeshes.push(loftRings([hexRing(HUB.r * 0.42, f + 0.02), hexRing(HUB.r * 0.4, f - 0.12)]));
  // front rim band where the bevel meets the body
  hubMeshes.push(loftRings([hexRing(HUB.r + 0.05, HUB.zf + 0.42), hexRing(HUB.r + 0.05, HUB.zf + 0.58)]));
  // rear collar band
  hubMeshes.push(loftRings([hexRing(HUB.r + 0.05, HUB.zb - 0.72), hexRing(HUB.r + 0.05, HUB.zb - 0.56)]));
}
addGroupPart("hexHub", "Hex hub (front main block)", groupOf(hubMeshes), hubMeshes);

// ============================================================
// FORE MODULES (between hub and big ring): three hexagonal workshop
// pods and three capsule tanks clustered round the spine, each held by
// two short struts.
// ============================================================
const foreMeshes = [];
[90, 210, 330].forEach((deg) => {
  const a = deg * DEG, cx = 1.02 * Math.cos(a), cy = 1.02 * Math.sin(a);
  foreMeshes.push(loftRings([hexRing(0.32, -2.75, cx, cy, a), hexRing(0.5, -2.55, cx, cy, a), hexRing(0.5, -0.75, cx, cy, a), hexRing(0.34, -0.55, cx, cy, a)]));
  [-2.2, -1.1].forEach((z) => foreMeshes.push(beamBetween(V([0.3 * Math.cos(a), 0.3 * Math.sin(a), z]), V([cx * 0.75, cy * 0.75, z]), 0.1)));
});
[30, 150, 270].forEach((deg) => {
  const a = deg * DEG, cx = 0.95 * Math.cos(a), cy = 0.95 * Math.sin(a), r = 0.3;
  foreMeshes.push(loftRings([circle(0.001, -2.55, 16, cx, cy), circle(r * 0.7, -2.5, 16, cx, cy), circle(r, -2.35, 16, cx, cy), circle(r, -1.0, 16, cx, cy), circle(r * 0.7, -0.85, 16, cx, cy), circle(0.001, -0.8, 16, cx, cy)]));
  foreMeshes.push(loftRings([circle(r + 0.03, -1.72, 16, cx, cy), circle(r + 0.03, -1.62, 16, cx, cy)]));
  [-2.0, -1.3].forEach((z) => foreMeshes.push(beamBetween(V([0.3 * Math.cos(a), 0.3 * Math.sin(a), z]), V([cx * 0.8, cy * 0.8, z]), 0.08)));
});
addGroupPart("foreModules", "Fore modules (workshops + tanks)", groupOf(foreMeshes), foreMeshes);

// ============================================================
// RINGS: each ring has a hexagonal drum on the spine, a round ring with
// an 8-corner cross-section, raised rims along both edges, ROWS OF
// WINDOWS around the outer face, and box-truss spokes (four rails plus
// zig-zag bracing) each with a lift tube up its middle.
// ============================================================
function ringStation({ zc, R, width, depth, spokes, drumR, drumLen, windowRows, seg, spokeSize, spokeOffset = 0 }) {
  const meshes = [];
  meshes.push(loftRings([hexRing(drumR * 0.7, zc - drumLen / 2 - 0.12), hexRing(drumR, zc - drumLen / 2), hexRing(drumR, zc + drumLen / 2), hexRing(drumR * 0.7, zc + drumLen / 2 + 0.12)]));
  const ri = R - depth / 2, ro = R + depth / 2, hw = width / 2, ch = Math.min(width, depth) * 0.22;
  meshes.push(revolve([[ri, zc - hw + ch], [ri + ch, zc - hw], [ro - ch, zc - hw], [ro, zc - hw + ch], [ro, zc + hw - ch], [ro - ch, zc + hw], [ri + ch, zc + hw], [ri, zc + hw - ch]], seg));
  // edge rims
  // (on the flat outer face, just inside where it turns into the angled corner)
  [-1, 1].forEach((s) => meshes.push(revolve([[ro - 0.02, zc + s * (hw - ch)], [ro + 0.05, zc + s * (hw - ch)], [ro + 0.05, zc + s * (hw - ch - 0.1)], [ro - 0.02, zc + s * (hw - ch - 0.1)]], seg)));
  // window rows on the outer face
  const wins = [];
  const nWin = Math.round((2 * Math.PI * ro) / 0.2);
  windowRows.forEach((zoff) => {
    for (let i = 0; i < nWin; i++) {
      const a = (i / nWin) * Math.PI * 2;
      wins.push(windowPane(0.13, 0.03, 0.11, ro * Math.cos(a), ro * Math.sin(a), zc + zoff, a - Math.PI / 2));
    }
  });
  meshes.push(bake(wins));
  // spokes
  for (let k = 0; k < spokes; k++) {
    const a = spokeOffset + (k / spokes) * Math.PI * 2, d = [Math.cos(a), Math.sin(a)], t = [-Math.sin(a), Math.cos(a)];
    const r0 = drumR * 0.8, r1 = ri + 0.12, s = spokeSize / 2;
    const P = (r, u, w) => V([d[0] * r + t[0] * u, d[1] * r + t[1] * u, zc + w]);
    const parts = [];
    const corners = [[-s, -s], [s, -s], [s, s], [-s, s]];
    corners.forEach(([u, w]) => parts.push(beamBetween(P(r0, u, w), P(r1, u, w), 0.06)));
    const segs = Math.max(4, Math.round((r1 - r0) / (spokeSize * 1.4)));
    for (let i = 0; i < segs; i++) {
      const ra = r0 + ((r1 - r0) * i) / segs, rb = r0 + ((r1 - r0) * (i + 1)) / segs, f = i % 2 ? 1 : -1;
      parts.push(beamBetween(P(ra, -s, f * s), P(rb, -s, -f * s), 0.03)); // side bracing
      parts.push(beamBetween(P(ra, s, -f * s), P(rb, s, f * s), 0.03));
      parts.push(beamBetween(P(ra, f * s, -s), P(rb, -f * s, -s), 0.03));
      parts.push(beamBetween(P(ra, -f * s, s), P(rb, f * s, s), 0.03));
    }
    parts.push(rodBetween(P(r0, 0, 0), P(r1 + 0.1, 0, 0), spokeSize * 0.22, 6)); // lift tube
    parts.push(boxAt(spokeSize * 1.7, 0.25, spokeSize * 1.7, d[0] * (ri + 0.05), d[1] * (ri + 0.05), zc, a - Math.PI / 2)); // spoke foot
    meshes.push(bake(parts));
  }
  return meshes;
}
const bigRingMeshes = ringStation({ zc: 1.5, R: 7, width: 1.3, depth: 0.95, spokes: 6, drumR: 1.35, drumLen: 1.3, windowRows: [-0.28, -0.094, 0.094, 0.28], seg: 120, spokeSize: 0.42, spokeOffset: Math.PI / 6 });
addGroupPart("bigRing", "Big ring (homes, 6 spokes)", groupOf(bigRingMeshes), bigRingMeshes);

// ============================================================
// AFT MODULES (between the rings): a cluster of hexagonal lab and
// hotel modules round the spine, alternating long and short.
// ============================================================
const aftMeshes = [];
for (let k = 0; k < 6; k++) {
  const a = k * 60 * DEG + 30 * DEG, long = k % 2 === 0, cx = 0.9 * Math.cos(a), cy = 0.9 * Math.sin(a);
  const z0 = 2.75, z1 = long ? 5.0 : 4.2, r = long ? 0.42 : 0.34;
  aftMeshes.push(loftRings([hexRing(r * 0.6, z0, cx, cy, a), hexRing(r, z0 + 0.18, cx, cy, a), hexRing(r, z1 - 0.18, cx, cy, a), hexRing(r * 0.6, z1, cx, cy, a)]));
  // window strip on an outward FACE (faces point between the corners, at corner angle + 30 degrees)
  const am = a + Math.PI / 6, wx = Math.cos(am), wy = Math.sin(am), d = r * Math.cos(Math.PI / 6);
  const strip = [];
  for (let z = z0 + 0.3; z < z1 - 0.3; z += 0.2) strip.push(windowPane(r * 0.7, 0.025, 0.1, cx + wx * d, cy + wy * d, z, am - Math.PI / 2));
  aftMeshes.push(bake(strip));
  [z0 + 0.5, z1 - 0.5].forEach((z) => aftMeshes.push(beamBetween(V([0.3 * Math.cos(a), 0.3 * Math.sin(a), z]), V([cx * 0.75, cy * 0.75, z]), 0.08)));
}
addGroupPart("aftModules", "Aft modules (labs + hotels)", groupOf(aftMeshes), aftMeshes);

const smallRingMeshes = ringStation({ zc: 6.2, R: 3.8, width: 0.85, depth: 0.62, spokes: 3, drumR: 0.95, drumLen: 0.9, windowRows: [-0.09, 0.09], seg: 96, spokeSize: 0.32, spokeOffset: Math.PI / 2 });
addGroupPart("smallRing", "Small ring (farms, labs, hotels; 3 spokes)", groupOf(smallRingMeshes), smallRingMeshes);

// ============================================================
// HEX SOLAR WINGS (tail): four box-truss booms reaching out from a
// hexagonal mount on the spine, each carrying a honeycomb array of
// hexagonal panels with edge frames.
// ============================================================
const solarMeshes = [];
const SOLAR_Z = 8.3; // behind the small ring, so the ring never cuts through the panels
solarMeshes.push(loftRings([hexRing(0.75, SOLAR_Z - 0.35), hexRing(0.75, SOLAR_Z + 0.35)]));
[45, 135, 225, 315].forEach((deg) => {
  const a = deg * DEG, d = [Math.cos(a), Math.sin(a)], n = V([Math.sin(a), -Math.cos(a), 0]);
  const parts = [];
  const P = (r, w, h = 0) => V([d[0] * r + n.x * h, d[1] * r + n.y * h, SOLAR_Z + w]);
  [[-0.08, -0.08], [0.08, -0.08], [0.08, 0.08], [-0.08, 0.08]].forEach(([h, w]) => parts.push(beamBetween(P(0.6, w, h), P(5.7, w, h), 0.04)));
  for (let r = 0.7; r < 5.6; r += 0.4) [-0.08, 0.08].forEach((h) => parts.push(beamBetween(P(r, -0.08, h), P(r + 0.4, 0.08, h), 0.025))); // bracing on both side faces, rail to rail
  // honeycomb of hex panels in the plane of the boom and the station axis
  const a0 = 0.3, du = a0 * Math.sqrt(3), dw = a0 * 1.5;
  for (let col = -2; col <= 2; col++) {
    for (let r = 1.5; r <= 5.5; r += du) {
      const rr = r + (col % 2 ? du / 2 : 0);
      if (rr > 5.55) continue;
      const tile = new THREE.Mesh(new THREE.CylinderGeometry(a0 * 0.96, a0 * 0.96, 0.035, 6), partMaterial());
      tile.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      tile.position.copy(P(rr, col * dw));
      parts.push(tile);
    }
  }
  // backing frame: a rail under every column of tiles (the tiles sit on it)
  for (let col = -2; col <= 2; col++) parts.push(beamBetween(P(1.3, col * dw, -0.035), P(5.75, col * dw, -0.035), 0.05, 0.05));
  // edge frames along both long sides of the array
  [-1, 1].forEach((s) => parts.push(beamBetween(P(1.3, s * (2 * dw + a0), 0), P(5.75, s * (2 * dw + a0), 0), 0.05)));
  [1.3, 5.75].forEach((r) => parts.push(beamBetween(P(r, -(2 * dw + a0), -0.02), P(r, 2 * dw + a0, -0.02), 0.06)));
  solarMeshes.push(bake(parts));
});
addGroupPart("solarWings", "Hex solar wings (4)", groupOf(solarMeshes), solarMeshes);

// ============================================================
// TAIL: a hexagonal end block with a big dish and two antenna masts.
// ============================================================
const tailMeshes = [];
tailMeshes.push(loftRings([hexRing(0.55, 9.55), hexRing(0.8, 9.75), hexRing(0.8, 10.3), hexRing(0.55, 10.45)]));
{
  const dish = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.3, 0.02], [0.6, 0.1], [0.85, 0.24], [0.9, 0.27], [0.86, 0.29], [0.6, 0.14], [0.3, 0.06], [0, 0.04]].map(([r, t]) => new THREE.Vector2(r, t)), 24), partMaterial());
  dish.rotation.x = Math.PI / 2; dish.position.set(0, 0, 10.85);
  tailMeshes.push(dish, rodBetween(V([0, 0, 10.3]), V([0, 0, 10.92]), 0.08), rodBetween(V([0, 0, 10.9]), V([0, 0, 11.35]), 0.025, 6));
  [[0.45, 0.45], [-0.45, -0.45]].forEach(([x, y], i) => tailMeshes.push(rodBetween(V([x * 0.9, y * 0.9, 10.0]), V([x * 2.2, y * 2.2, 10.0 + 0.3 * i]), 0.03, 6)));
}
addGroupPart("tail", "Tail (end block, dish, antennas)", groupOf(tailMeshes), tailMeshes);

// ============================================================
// BEACONS & LIT SIGNS: lamp masts at the hub's six front corners, a big
// welcome sign on a frame on top of the hub, beacon blocks where the
// spokes meet both rings, and a tall beacon mast at the tail.
// ============================================================
const beaconMeshes = [];
{
  const parts = [];
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3, c = [HUB.r * 0.99 * Math.cos(a), HUB.r * 0.99 * Math.sin(a)];
    const tip = V([c[0] * 1.18, c[1] * 1.18, HUB.zf - 0.55]);
    parts.push(rodBetween(V([c[0], c[1], HUB.zf + 0.5]), tip, 0.035, 6));
    parts.push(boxAt(0.14, 0.14, 0.14, tip.x, tip.y, tip.z));
  }
  // welcome sign on the hub's flat top
  const topY = HUB.r * Math.sin(Math.PI / 3);
  [-0.9, 0.9].forEach((x) => parts.push(beamBetween(V([x, topY - 0.05, -5.0]), V([x, topY + 0.75, -5.0]), 0.08)));
  parts.push(boxAt(2.3, 0.6, 0.08, 0, topY + 0.9, -5.0));            // sign board
  parts.push(boxAt(2.45, 0.08, 0.12, 0, topY + 1.24, -5.0));         // top trim
  parts.push(boxAt(2.45, 0.08, 0.12, 0, topY + 0.56, -5.0));         // bottom trim
  // beacon blocks where spokes meet the rings
  [[7 + 0.95 / 2, 1.5, 6, Math.PI / 6], [3.8 + 0.62 / 2, 6.2, 3, Math.PI / 2]].forEach(([ro, zc, n, off]) => {
    for (let k = 0; k < n; k++) {
      const a = off + (k / n) * Math.PI * 2;
      parts.push(boxAt(0.22, 0.2, 0.22, (ro + 0.08) * Math.cos(a), (ro + 0.08) * Math.sin(a), zc, a - Math.PI / 2));
    }
  });
  parts.push(rodBetween(V([0, 0.62, 9.95]), V([0, 2.1, 9.95]), 0.04, 6));
  parts.push(boxAt(0.16, 0.16, 0.16, 0, 2.15, 9.95));
  beaconMeshes.push(bake(parts));
}
addGroupPart("beacons", "Beacons & lit signs", groupOf(beaconMeshes), beaconMeshes);

// the whole station, scaled up (design units x10)
ship.scale.setScalar(10);
