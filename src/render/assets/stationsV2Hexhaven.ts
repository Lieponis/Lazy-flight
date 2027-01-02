// HEXHAVEN (station, grand habitat town), rebuilt in game style (stage PORTS, Agent 8, 2027-01-02).
// Same shapes as Agent 9's approved concept (docs/concepts/station-architect/hexhaven/model.js), built with the same code;
// differences: game paints, windows are single lit faces, and the closed front of the hex hub now has THREE docking gates.
//
//   Story: ships arrive at the big HEXAGONAL HUB at the front (the front door and town hall). People ride a tram down the
//   LONG SPINE past tanks and workshops to the BIG RING, where everyone lives. The SMALL RING at the back holds farms, labs
//   and hotels. HEX SOLAR WINGS at the tail power it all; BEACONS and LIT SIGNS guide ships in.
//
// Front = -Z (the gates face -Z), up = +Y, origin = middle of the whole station.
// Gates (stacked on the hub's front face): Medium on top, Large in the middle, Small below. Room sizes and doors from docs/SIZE-TABLE.md.
// The whole design is scaled evenly (same shape, 2.2 times bigger than the concept) so the Large bay (52 x 24 x 58) fits inside the hub.
//
// Paint zones (colour schemes A/B/C only swap these):
//   paintWhite = hull, paintGrey = panels and trim, metalDark = frames and struts, teal = accent (door frames, sign), blue = solar tiles.

import * as THREE from "three";
import { ModelKit, type ColorName } from "./kit";
import { HEXHAVEN_SCHEMES } from "./stationsV2Schemes";
import {
  bakeMerged, beamBetween, boxAt, buildGate, circle, DEG, doorOf, groupOf, hexRevolve, hexRing, loftRings, plateWithHoles, rect, revolve, rodBetween, setWindowColor,
  nowPaint, use, V, windowPane, WALL, type GatePlacement, type P3,
} from "./stationsV2Common";
import type { AssetModel, BuildOptions } from "./types";

/** Concept units to game units: the concept's own x10, times the enlargement that lets the Large bay fit. */
export const HEXHAVEN_ENLARGE = 2.2;
/** How fast the big ring turns (radians per second): one turn in about a minute. */
export const HEXHAVEN_RING_SPIN = 0.1;
export const HEXHAVEN_SCALE = 10 * HEXHAVEN_ENLARGE;

const HUB = { r: 2.1, zf: -6.4, zb: -3.4 };
/** Where the gates sit, in game units relative to the hub axis (y up). Medium above, Large in the middle, Small below. */
export const HEXHAVEN_GATES: GatePlacement[] = [
  { cls: "Medium", cx: 0, cy: 20 },
  { cls: "Large", cx: 0, cy: 0 },
  { cls: "Small", cx: 0, cy: -17.25 },
];

const HULL: ColorName = "paintWhite";
const TRIM: ColorName = "paintGrey";
const DARK: ColorName = "metalDark";
const ACCENT: ColorName = "teal";
const SOLAR: ColorName = "blue";

// ------------------------------------------------------------------ the concept's parts

function spineParts(): THREE.Group {
  const SPINE = { r: 0.42, z0: -3.4, z1: 9.7 };
  const meshes: THREE.Object3D[] = [];
  use(TRIM);
  meshes.push(loftRings([hexRing(SPINE.r, SPINE.z0), hexRing(SPINE.r, SPINE.z1)]));
  use(HULL);
  for (let z = -2.9; z < 9.5; z += 0.55) meshes.push(loftRings([hexRing(SPINE.r + 0.06, z - 0.04), hexRing(SPINE.r + 0.06, z + 0.04)]));
  // tram rail: twin rails on the flat top of the spine, on little sleepers
  use(DARK);
  const top = SPINE.r * Math.sin(Math.PI / 3);
  [-0.12, 0.12].forEach((x) => meshes.push(boxAt(0.04, 0.05, SPINE.z1 - SPINE.z0 - 0.6, x, top + 0.06, (SPINE.z0 + SPINE.z1) / 2)));
  const railLen = SPINE.z1 - SPINE.z0 - 0.6;
  const nSleep = Math.round(railLen / 0.3);
  for (let i = 0; i <= nSleep; i++) meshes.push(boxAt(0.36, 0.04, 0.06, 0, top + 0.02, SPINE.z0 + 0.3 + (i * railLen) / nSleep));
  return groupOf(meshes, "spine");
}

/** The hex hub: body, corner ribs, window rows, rims. The flat front face is made separately (it has the gates). */
function hubParts(): THREE.Group {
  const meshes: THREE.Object3D[] = [];
  use(HULL);
  // (the concept's front ring and step are kept; the front face itself is left open here and closed by the gate wall)
  meshes.push(
    loftRings(
      [
        hexRing(HUB.r * 0.62, HUB.zf - 0.02), hexRing(HUB.r * 0.78, HUB.zf), hexRing(HUB.r, HUB.zf + 0.45),
        hexRing(HUB.r, HUB.zb - 0.6), hexRing(HUB.r * 0.92, HUB.zb - 0.35), hexRing(HUB.r * 0.5, HUB.zb + 0.1),
      ],
      false,
      true,
    ),
  );
  const ribs: THREE.Object3D[] = [];
  const wins: THREE.Object3D[] = [];
  const strips: THREE.Object3D[] = [];
  use(TRIM);
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const c = [HUB.r * Math.cos(a), HUB.r * Math.sin(a)] as const;
    // corner rib: a bevelled cap that wraps the edge evenly, hugging both faces it joins
    const za = HUB.zf + 0.45;
    const zb2 = HUB.zb - 0.6;
    const u1 = a - Math.PI / 3;
    const u2 = a + Math.PI / 3;
    const dir1 = [Math.cos(u1) - Math.cos(a), Math.sin(u1) - Math.sin(a)] as const;
    const dir2 = [Math.cos(u2) - Math.cos(a), Math.sin(u2) - Math.sin(a)] as const;
    const n1 = [Math.cos(a - Math.PI / 6), Math.sin(a - Math.PI / 6)] as const;
    const n2 = [Math.cos(a + Math.PI / 6), Math.sin(a + Math.PI / 6)] as const;
    const w = 0.16;
    const t = 0.05;
    const sec = (z: number): P3[] => [
      [c[0] + dir1[0] * w - n1[0] * 0.01, c[1] + dir1[1] * w - n1[1] * 0.01, z],
      [c[0] + dir1[0] * w + n1[0] * t, c[1] + dir1[1] * w + n1[1] * t, z],
      [c[0] + Math.cos(a) * t * 1.15, c[1] + Math.sin(a) * t * 1.15, z],
      [c[0] + dir2[0] * w + n2[0] * t, c[1] + dir2[1] * w + n2[1] * t, z],
      [c[0] + dir2[0] * w - n2[0] * 0.01, c[1] + dir2[1] * w - n2[1] * 0.01, z],
      [c[0] - Math.cos(a) * 0.05, c[1] - Math.sin(a) * 0.05, z],
    ];
    ribs.push(loftRings([sec(za - 0.05), sec(zb2 + 0.05)]));
    // three window rows on side face k (between corner k and k+1) and two slim trim strips
    const am = a + Math.PI / 6;
    const d = HUB.r * Math.cos(Math.PI / 6);
    const tx = -Math.sin(am);
    const ty = Math.cos(am);
    use("window", "glow");
    [-0.55, 0, 0.55].forEach((tt) => {
      for (let z = HUB.zf + 0.75; z < HUB.zb - 0.8; z += 0.22) wins.push(windowPane(0.32, 0.03, 0.12, d * Math.cos(am) + tx * tt, d * Math.sin(am) + ty * tt, z, am - Math.PI / 2));
    });
    use(TRIM);
    [-0.82, 0.82].forEach((tt) => strips.push(boxAt(0.06, 0.04, HUB.zb - HUB.zf - 1.6, d * Math.cos(am) + tx * tt, d * Math.sin(am) + ty * tt, (HUB.zf + HUB.zb) / 2 - 0.05, am - Math.PI / 2)));
  }
  meshes.push(...ribs, ...wins, ...strips);
  // front rim band where the bevel meets the body, rear collar band
  use(DARK);
  // (made as open bands: the concept's versions had solid end discs, which would have walled off the bays)
  const band = (z1: number, z2: number): THREE.Mesh => hexRevolve([[HUB.r + 0.05, z1], [HUB.r + 0.05, z2], [HUB.r - 0.1, z2], [HUB.r - 0.1, z1]]);
  meshes.push(band(HUB.zf + 0.42, HUB.zf + 0.58), band(HUB.zb - 0.72, HUB.zb - 0.56));
  return groupOf(meshes, "hexHub");
}

function foreParts(): THREE.Group {
  const meshes: THREE.Object3D[] = [];
  [90, 210, 330].forEach((deg) => {
    const a = deg * DEG;
    const cx = 1.02 * Math.cos(a);
    const cy = 1.02 * Math.sin(a);
    use(HULL);
    meshes.push(loftRings([hexRing(0.32, -2.75, cx, cy, a), hexRing(0.5, -2.55, cx, cy, a), hexRing(0.5, -0.75, cx, cy, a), hexRing(0.34, -0.55, cx, cy, a)]));
    use(DARK);
    [-2.2, -1.1].forEach((z) => meshes.push(beamBetween(V([0.3 * Math.cos(a), 0.3 * Math.sin(a), z]), V([cx * 0.75, cy * 0.75, z]), 0.1)));
  });
  [30, 150, 270].forEach((deg) => {
    const a = deg * DEG;
    const cx = 0.95 * Math.cos(a);
    const cy = 0.95 * Math.sin(a);
    const r = 0.3;
    use(TRIM);
    meshes.push(loftRings([circle(0.001, -2.55, 16, cx, cy), circle(r * 0.7, -2.5, 16, cx, cy), circle(r, -2.35, 16, cx, cy), circle(r, -1.0, 16, cx, cy), circle(r * 0.7, -0.85, 16, cx, cy), circle(0.001, -0.8, 16, cx, cy)]));
    use(DARK);
    meshes.push(loftRings([circle(r + 0.03, -1.72, 16, cx, cy), circle(r + 0.03, -1.62, 16, cx, cy)]));
    [-2.0, -1.3].forEach((z) => meshes.push(beamBetween(V([0.3 * Math.cos(a), 0.3 * Math.sin(a), z]), V([cx * 0.8, cy * 0.8, z]), 0.08)));
  });
  return groupOf(meshes, "foreModules");
}

interface RingSpec {
  zc: number; R: number; width: number; depth: number; spokes: number; drumR: number; drumLen: number;
  windowRows: number[]; seg: number; spokeSize: number; spokeOffset?: number;
}

function ringParts(name: string, s: RingSpec): THREE.Group {
  const { zc, R, width, depth, spokes, drumR, drumLen, windowRows, seg, spokeSize } = s;
  const spokeOffset = s.spokeOffset ?? 0;
  const meshes: THREE.Object3D[] = [];
  use(TRIM);
  meshes.push(loftRings([hexRing(drumR * 0.7, zc - drumLen / 2 - 0.12), hexRing(drumR, zc - drumLen / 2), hexRing(drumR, zc + drumLen / 2), hexRing(drumR * 0.7, zc + drumLen / 2 + 0.12)]));
  const ri = R - depth / 2;
  const ro = R + depth / 2;
  const hw = width / 2;
  const ch = Math.min(width, depth) * 0.22;
  use(HULL);
  meshes.push(revolve([[ri, zc - hw + ch], [ri + ch, zc - hw], [ro - ch, zc - hw], [ro, zc - hw + ch], [ro, zc + hw - ch], [ro - ch, zc + hw], [ri + ch, zc + hw], [ri, zc + hw - ch]], seg));
  // edge rims on the flat outer face
  use(DARK);
  [-1, 1].forEach((sg) => meshes.push(revolve([[ro - 0.02, zc + sg * (hw - ch)], [ro + 0.05, zc + sg * (hw - ch)], [ro + 0.05, zc + sg * (hw - ch - 0.1)], [ro - 0.02, zc + sg * (hw - ch - 0.1)]], seg)));
  // window rows on the outer face
  use("window", "glow");
  const nWin = Math.round((2 * Math.PI * ro) / 0.2);
  windowRows.forEach((zoff) => {
    for (let i = 0; i < nWin; i++) {
      const a = (i / nWin) * Math.PI * 2;
      meshes.push(windowPane(0.13, 0.03, 0.11, ro * Math.cos(a), ro * Math.sin(a), zc + zoff, a - Math.PI / 2));
    }
  });
  // spokes
  for (let k = 0; k < spokes; k++) {
    const a = spokeOffset + (k / spokes) * Math.PI * 2;
    const d = [Math.cos(a), Math.sin(a)] as const;
    const t = [-Math.sin(a), Math.cos(a)] as const;
    const r0 = drumR * 0.8;
    const r1 = ri + 0.12;
    const sz = spokeSize / 2;
    const Pt = (r: number, u: number, w: number): THREE.Vector3 => V([d[0] * r + t[0] * u, d[1] * r + t[1] * u, zc + w]);
    use(DARK);
    ([[-sz, -sz], [sz, -sz], [sz, sz], [-sz, sz]] as const).forEach(([u, w]) => meshes.push(beamBetween(Pt(r0, u, w), Pt(r1, u, w), 0.06, 0.06, true)));
    const segs = Math.max(4, Math.round((r1 - r0) / (spokeSize * 1.4)));
    for (let i = 0; i < segs; i++) {
      const ra = r0 + ((r1 - r0) * i) / segs;
      const rb = r0 + ((r1 - r0) * (i + 1)) / segs;
      const f = i % 2 ? 1 : -1;
      meshes.push(beamBetween(Pt(ra, -sz, f * sz), Pt(rb, -sz, -f * sz), 0.03, 0.03, true));
      meshes.push(beamBetween(Pt(ra, sz, -f * sz), Pt(rb, sz, f * sz), 0.03, 0.03, true));
      meshes.push(beamBetween(Pt(ra, f * sz, -sz), Pt(rb, -f * sz, -sz), 0.03, 0.03, true));
      meshes.push(beamBetween(Pt(ra, -f * sz, sz), Pt(rb, f * sz, sz), 0.03, 0.03, true));
    }
    use(TRIM);
    meshes.push(rodBetween(Pt(r0, 0, 0), Pt(r1 + 0.1, 0, 0), spokeSize * 0.22, 6)); // lift tube
    meshes.push(boxAt(spokeSize * 1.7, 0.25, spokeSize * 1.7, d[0] * (ri + 0.05), d[1] * (ri + 0.05), zc, a - Math.PI / 2)); // spoke foot
  }
  return groupOf(meshes, name);
}

function aftParts(): THREE.Group {
  const meshes: THREE.Object3D[] = [];
  for (let k = 0; k < 6; k++) {
    const a = k * 60 * DEG + 30 * DEG;
    const long = k % 2 === 0;
    const cx = 0.9 * Math.cos(a);
    const cy = 0.9 * Math.sin(a);
    const z0 = 2.75;
    const z1 = long ? 5.0 : 4.2;
    const r = long ? 0.42 : 0.34;
    use(long ? HULL : TRIM);
    meshes.push(loftRings([hexRing(r * 0.6, z0, cx, cy, a), hexRing(r, z0 + 0.18, cx, cy, a), hexRing(r, z1 - 0.18, cx, cy, a), hexRing(r * 0.6, z1, cx, cy, a)]));
    // window strip on an outward face (faces point between the corners, at corner angle + 30 degrees)
    const am = a + Math.PI / 6;
    const wx = Math.cos(am);
    const wy = Math.sin(am);
    const d = r * Math.cos(Math.PI / 6);
    use("window", "glow");
    for (let z = z0 + 0.3; z < z1 - 0.3; z += 0.2) meshes.push(windowPane(r * 0.7, 0.025, 0.1, cx + wx * d, cy + wy * d, z, am - Math.PI / 2));
    use(DARK);
    [z0 + 0.5, z1 - 0.5].forEach((z) => meshes.push(beamBetween(V([0.3 * Math.cos(a), 0.3 * Math.sin(a), z]), V([cx * 0.75, cy * 0.75, z]), 0.08)));
  }
  return groupOf(meshes, "aftModules");
}

function solarParts(): THREE.Group {
  const meshes: THREE.Object3D[] = [];
  const SOLAR_Z = 8.3; // behind the small ring, so the ring never cuts through the panels
  use(TRIM);
  meshes.push(loftRings([hexRing(0.75, SOLAR_Z - 0.35), hexRing(0.75, SOLAR_Z + 0.35)]));
  [45, 135, 225, 315].forEach((deg) => {
    const a = deg * DEG;
    const d = [Math.cos(a), Math.sin(a)] as const;
    const n = V([Math.sin(a), -Math.cos(a), 0]);
    const Pt = (r: number, w: number, h = 0): THREE.Vector3 => V([d[0] * r + n.x * h, d[1] * r + n.y * h, SOLAR_Z + w]);
    use(DARK);
    ([[-0.08, -0.08], [0.08, -0.08], [0.08, 0.08], [-0.08, 0.08]] as const).forEach(([h, w]) => meshes.push(beamBetween(Pt(0.6, w, h), Pt(5.7, w, h), 0.04, 0.04, true)));
    for (let r = 0.7; r < 5.6; r += 0.4) [-0.08, 0.08].forEach((h) => meshes.push(beamBetween(Pt(r, -0.08, h), Pt(r + 0.4, 0.08, h), 0.025, 0.025, true)));
    // honeycomb of hex panels in the plane of the boom and the station axis
    const a0 = 0.3;
    const du = a0 * Math.sqrt(3);
    const dw = a0 * 1.5;
    use(SOLAR);
    for (let col = -2; col <= 2; col++) {
      for (let r = 1.5; r <= 5.5; r += du) {
        const rr = r + (col % 2 ? du / 2 : 0);
        if (rr > 5.55) continue;
        const tile = new THREE.Mesh(new THREE.CylinderGeometry(a0 * 0.96, a0 * 0.96, 0.035, 6), nowPaint());
        tile.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
        tile.position.copy(Pt(rr, col * dw));
        meshes.push(tile);
      }
    }
    // backing frame under every column of tiles, and edge frames round the array
    use(DARK);
    for (let col = -2; col <= 2; col++) meshes.push(beamBetween(Pt(1.3, col * dw, -0.035), Pt(5.75, col * dw, -0.035), 0.05, 0.05, true));
    [-1, 1].forEach((sg) => meshes.push(beamBetween(Pt(1.3, sg * (2 * dw + a0), 0), Pt(5.75, sg * (2 * dw + a0), 0), 0.05, 0.05, true)));
    [1.3, 5.75].forEach((r) => meshes.push(beamBetween(Pt(r, -(2 * dw + a0), -0.02), Pt(r, 2 * dw + a0, -0.02), 0.06, 0.06)));
  });
  return groupOf(meshes, "solarWings");
}

function tailParts(): THREE.Group {
  const meshes: THREE.Object3D[] = [];
  use(TRIM);
  meshes.push(loftRings([hexRing(0.55, 9.55), hexRing(0.8, 9.75), hexRing(0.8, 10.3), hexRing(0.55, 10.45)]));
  use(HULL);
  const dish = new THREE.Mesh(
    new THREE.LatheGeometry([[0, 0], [0.3, 0.02], [0.6, 0.1], [0.85, 0.24], [0.9, 0.27], [0.86, 0.29], [0.6, 0.14], [0.3, 0.06], [0, 0.04]].map(([r, t]) => new THREE.Vector2(r!, t!)), 24),
    nowPaint(),
  );
  dish.rotation.x = Math.PI / 2;
  dish.position.set(0, 0, 10.85);
  meshes.push(dish);
  use(DARK);
  meshes.push(rodBetween(V([0, 0, 10.3]), V([0, 0, 10.92]), 0.08), rodBetween(V([0, 0, 10.9]), V([0, 0, 11.35]), 0.025, 6));
  [[0.45, 0.45], [-0.45, -0.45]].forEach(([x, y], i) => meshes.push(rodBetween(V([x! * 0.9, y! * 0.9, 10.0]), V([x! * 2.2, y! * 2.2, 10.0 + 0.3 * i]), 0.03, 6)));
  return groupOf(meshes, "tail");
}

function beaconParts(): THREE.Group {
  const meshes: THREE.Object3D[] = [];
  // lamp masts at the hub's six front corners: dark rods, blinking lamps (A and B take turns)
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    const c = [HUB.r * 0.99 * Math.cos(a), HUB.r * 0.99 * Math.sin(a)] as const;
    const tip = V([c[0] * 1.18, c[1] * 1.18, HUB.zf - 0.55]);
    use(DARK);
    meshes.push(rodBetween(V([c[0], c[1], HUB.zf + 0.5]), tip, 0.035, 6));
    use("lightRed", k % 2 === 0 ? "blinkA" : "blinkB");
    meshes.push(boxAt(0.14, 0.14, 0.14, tip.x, tip.y, tip.z));
  }
  // welcome sign on the hub's flat top: a lit board with two bars (top and bottom), held by two legs standing BEHIND the board
  const topY = HUB.r * Math.sin(Math.PI / 3);
  use(DARK);
  const legZ = -4.9;
  [-0.9, 0.9].forEach((x) => meshes.push(beamBetween(V([x, topY - 0.05, legZ]), V([x, topY + 1.28, legZ]), 0.08)));
  meshes.push(boxAt(2.45, 0.08, 0.2, 0, topY + 1.24, -4.94), boxAt(2.45, 0.08, 0.2, 0, topY + 0.56, -4.94));
  use("cyan", "glow");
  meshes.push(boxAt(2.3, 0.52, 0.08, 0, topY + 0.9, -5.0));
  // beacon blocks where spokes meet both rings
  ([[7 + 0.95 / 2, 1.5, 6, Math.PI / 6], [3.8 + 0.62 / 2, 6.2, 3, Math.PI / 2]] as const).forEach(([ro, zc, n, off], ri) => {
    for (let k = 0; k < n; k++) {
      const a = off + (k / n) * Math.PI * 2;
      use("lightRed", (k + ri) % 2 === 0 ? "blinkA" : "blinkB");
      meshes.push(boxAt(0.22, 0.2, 0.22, (ro + 0.08) * Math.cos(a), (ro + 0.08) * Math.sin(a), zc, a - Math.PI / 2));
    }
  });
  use(DARK);
  meshes.push(rodBetween(V([0, 0.62, 9.95]), V([0, 2.1, 9.95]), 0.04, 6));
  use("lightRed", "blinkA");
  meshes.push(boxAt(0.16, 0.16, 0.16, 0, 2.15, 9.95));
  return groupOf(meshes, "beacons");
}

// ------------------------------------------------------------------ the whole station

/** The face of the hub (concept coordinates): a hexagon of this radius at this z, with the gates cut in. */
const FACE_R = HUB.r * 0.62;
const FACE_Z = HUB.zf - 0.02;

/** Builds the station's parts (concept coordinates, not yet scaled). */
export function hexhavenRoot(): THREE.Group {
  setWindowColor("window");
  const root = new THREE.Group();
  root.add(spineParts(), hubParts(), foreParts());
  root.add(
    ringParts("bigRing", { zc: 1.5, R: 7, width: 1.3, depth: 0.95, spokes: 6, drumR: 1.35, drumLen: 1.3, windowRows: [-0.28, -0.094, 0.094, 0.28], seg: 120, spokeSize: 0.42, spokeOffset: Math.PI / 6 }),
    aftParts(),
    ringParts("smallRing", { zc: 6.2, R: 3.8, width: 0.85, depth: 0.62, spokes: 3, drumR: 0.95, drumLen: 0.9, windowRows: [-0.09, 0.09], seg: 96, spokeSize: 0.32, spokeOffset: Math.PI / 2 }),
    solarParts(),
    tailParts(),
    beaconParts(),
  );
  return root;
}

export function buildHexhaven(o: BuildOptions = {}): AssetModel {
  const scheme = HEXHAVEN_SCHEMES[o.variant ?? 0] ?? HEXHAVEN_SCHEMES[0]!;
  const k = new ModelKit({ recolour: scheme.recolour });
  const root = hexhavenRoot();
  root.scale.setScalar(HEXHAVEN_SCALE);
  root.updateMatrixWorld(true);
  // Centre the station on the origin lengthways (the axis stays on x = y = 0).
  const box = new THREE.Box3().setFromObject(root);
  const shiftZ = -((box.min.z + box.max.z) / 2);
  root.position.z = shiftZ;
  // The big ring turns together with its spokes and hub drum: it is baked into its own small kit and spun as one piece.
  const spinning = root.children.filter((c) => c.name === "bigRing");
  const still = new THREE.Group();
  const turning = new THREE.Group();
  for (const c of spinning) turning.add(c);
  for (const c of [...root.children]) if (!spinning.includes(c)) still.add(c);
  still.position.copy(root.position);
  still.scale.copy(root.scale);
  turning.position.copy(root.position);
  turning.scale.copy(root.scale);
  still.updateMatrixWorld(true);
  turning.updateMatrixWorld(true);
  bakeMerged(k, still);
  const kr = new ModelKit({ recolour: scheme.recolour });
  bakeMerged(kr, turning);

  // The front face of the hub: a hexagonal wall with the three gate doors cut out, facing -Z.
  const z0 = FACE_Z * HEXHAVEN_SCALE + shiftZ;
  const S = HEXHAVEN_SCALE;
  const hex: [number, number][] = hexRing(FACE_R * S, 0).map((p) => [p[0], p[1]]);
  const doors = HEXHAVEN_GATES.map((g) => {
    const d = doorOf(g);
    return rect(d.cx, d.cy, d.w, d.h);
  });
  k.add("hexHub front wall", plateWithHoles(hex, doors, z0, -1), HULL);
  for (const g of HEXHAVEN_GATES) buildGate(k, z0, g, { floor: TRIM, wall: DARK, frame: ACCENT, strip: "cyan", mark: "yellow" });
  void WALL;

  // Other anchors.
  const top = HUB.r * Math.sin(Math.PI / 3);
  k.anchor("spinAxis", [0, 0, 0], [0, 0, 1]); // the long axis the big ring turns round
  k.anchor("beacon", [0, (top + 1.9) * S, -5.0 * S + shiftZ], [0, 1, 0]);
  const model = k.finish();
  // Put the spinning ring into the model: same paint, its own pieces, turning round the station's long axis.
  const ring = kr.finish();
  const material = (model.group.children[0] as THREE.Mesh).material as THREE.Material;
  const pivot = new THREE.Group();
  pivot.name = "bigRing spin";
  for (const child of [...ring.group.children]) {
    const mesh = child as THREE.Mesh;
    (mesh.material as THREE.Material).dispose();
    mesh.material = material;
    pivot.add(mesh);
  }
  for (const b of ring.animation.blinkers) model.animation.blinkers.push(b);
  model.group.add(pivot);
  const axis = new THREE.Vector3(0, 0, 1);
  const baseUpdate = model.update;
  const blinkUpdate = ring.update;
  model.update = (t: number): void => {
    baseUpdate(t);
    blinkUpdate(t); // switches the ring's own blinking lights
    pivot.quaternion.setFromAxisAngle(axis, HEXHAVEN_RING_SPIN * t);
  };
  model.update(0);
  return model;
}
