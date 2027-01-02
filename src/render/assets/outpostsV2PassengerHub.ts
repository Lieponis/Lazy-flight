// PASSENGER HUB v4 (outpost, grand planet-side starport), rebuilt in game style (stage PORTS, Agent 8, 2027-01-02).
// Same shapes as Agent 9's approved concept (docs/concepts/station-architect/passenger-hub-v4/model.js), built with the same code;
// differences: game paints, windows are single lit faces, the front lattice mast moved aside, and THREE LANDING PADS
// (Small 9, Medium 20, Large 44 wide) now stand in front of the hub, each joined to it by a covered walkway.
//
//   Story: a big round, tiered HUB is the heart of the port. Six chunky WINGS reach out like a star; a little DOME CAB on the
//   roof watches the sky. Behind the hub a TANK FARM keeps ships fuelled, linked by a WALKWAY BRIDGE to its service drum, and
//   LATTICE LIGHT MASTS ring the port. In front: three pads, each with its own covered walkway, lamp posts and marks.
//
// Front = -Z (ships park facing -Z), up = +Y, ground = y 0 (no ground is modelled: the underside of everything is at y = 0).
// Paint zones (colour schemes only swap these): paintWhite = hull, paintGrey = floors and trim, metalDark = frames and struts,
// teal = accent, yellow = landing marks.

import * as THREE from "three";
import { ModelKit, type ColorName } from "./kit";
import { PASSENGER_HUB_SCHEMES } from "./stationsV2Schemes";
import {
  bakeMerged, beamBetween, boxAt, circle, DEG, glowFace, groupOf, loftRings, nowPaint, revolve, ringBandOpen, rodBetween, use, V, windowPane, type P3,
} from "./stationsV2Common";
import type { AssetModel, BuildOptions } from "./types";

const HULL: ColorName = "paintWhite";
const TRIM: ColorName = "paintGrey";
const DARK: ColorName = "metalDark";
const ACCENT: ColorName = "teal";

const HUB = { base: 5.7, r1: 4.6, r2: 3.6, r3: 2.9, y1: 1.7, y2: 2.6, y3: 3.5 };
const WINGS = [0, 60, 120, 180, 240, 300].map((d) => d * DEG);
const Z2Y = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
const range = (a: number, b: number, s: number): number[] => {
  const o: number[] = [];
  for (let v = a; v <= b + 1e-9; v += s) o.push(+v.toFixed(4));
  return o;
};
const angDiff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const yaw = (a: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationY(-a);
const place = (meshes: THREE.Object3D[], M: THREE.Matrix4): THREE.Object3D[] => {
  meshes.forEach((m) => m.applyMatrix4(M));
  return meshes;
};
/** Stands a shape built along the z axis upright at (x, z): its z becomes height. */
const standUp = (meshes: THREE.Object3D[], x = 0, z = 0): THREE.Object3D[] => place(meshes, new THREE.Matrix4().makeTranslation(x, 0, z).multiply(Z2Y));
const ringBand = (r0: number, r1: number, z0: number, z1: number, seg = 64): THREE.Mesh => ringBandOpen(r0, r1, z0, z1, seg);

/** Lit windows on the flat faces of a round drum (concept helper; the drum is built along z, then stood up). */
function facetWindows(R: number, n: number, zs: number[], w: number, h: number, cx = 0, cy = 0, skip: (f: number) => boolean = () => false): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const ap = R * Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const f = ((i + 0.5) * 2 * Math.PI) / n;
    if (skip(f)) continue;
    zs.forEach((z) => out.push(windowPane(w, 0.03, h, cx + ap * Math.cos(f), cy + ap * Math.sin(f), z, f - Math.PI / 2)));
  }
  return out;
}

/** A lit face on a wall that faces +z (side = 1) or -z (side = -1). */
function sidePane(w: number, h: number, x: number, y: number, z: number, side: 1 | -1): THREE.Object3D {
  const g = new THREE.PlaneGeometry(w, h);
  if (side < 0) g.rotateY(Math.PI);
  return glowFace(g, x, y, z + side * 0.012);
}

// ------------------------------------------------------------------ the concept's parts

function baseParts(): THREE.Group {
  use(TRIM);
  return groupOf(standUp([revolve([[0.001, 0], [HUB.base, 0], [HUB.base, 0.18], [HUB.base - 0.25, 0.32], [0.001, 0.32]], 64)]), "base");
}

function hubParts(): THREE.Group {
  const h: THREE.Object3D[] = [];
  use(HULL);
  h.push(revolve([[0.001, 0.3], [HUB.r1, 0.3], [HUB.r1, HUB.y1 - 0.15], [HUB.r1 + 0.18, HUB.y1 - 0.1], [HUB.r1 + 0.18, HUB.y1], [HUB.r2, HUB.y1], [HUB.r2, HUB.y2 - 0.12], [HUB.r2 + 0.12, HUB.y2], [HUB.r3, HUB.y2], [HUB.r3, HUB.y3 - 0.1], [HUB.r3 + 0.1, HUB.y3], [0.001, HUB.y3]], 64));
  use(ACCENT);
  h.push(ringBand(HUB.r1 - 0.05, HUB.r1 + 0.06, 0.55, 0.65, 64), ringBand(HUB.r3 - 0.05, HUB.r3 + 0.06, 2.7, 2.78, 40));
  const nearWing = (f: number): boolean => WINGS.some((a) => angDiff(-f, a) < 12 * DEG);
  use(HULL, "glow");
  h.push(...facetWindows(HUB.r1, 64, [0.9, 1.2], 0.28, 0.2, 0, 0, nearWing));
  h.push(...facetWindows(HUB.r2, 64, [2.05, 2.3], 0.26, 0.16));
  h.push(...facetWindows(HUB.r3, 64, [2.95, 3.2], 0.22, 0.16));
  // vertical ribs on the lower drum between the window columns, every 4 facets
  use(TRIM);
  for (let i = 0; i < 64; i += 4) {
    const f = (i * 2 * Math.PI) / 64;
    if (nearWing(f)) continue;
    h.push(boxAt(0.08, 0.12, HUB.y1 - 0.55, HUB.r1 * Math.cos(f), HUB.r1 * Math.sin(f), (0.6 + HUB.y1) / 2 - 0.05, f));
  }
  return groupOf(standUp(h), "hub");
}

function roofParts(): THREE.Group {
  const r: THREE.Object3D[] = [];
  const y = HUB.y3;
  const yl = HUB.y2;
  // oculus skylight: a raised ring, a glass disc, a centre cap and radial ribs
  use(TRIM);
  r.push(...standUp([revolve([[0.85, y - 0.02], [1.0, y - 0.02], [1.0, y + 0.18], [0.85, y + 0.18]], 40), revolve([[0.001, y + 0.04], [0.22, y + 0.04], [0.22, y + 0.2], [0.11, y + 0.27], [0.001, y + 0.27]], 20)]));
  use("cyan", "glow");
  r.push(...standUp([revolve([[0.001, y - 0.02], [0.87, y - 0.02], [0.87, y + 0.06], [0.001, y + 0.06]], 40)]));
  use(DARK);
  for (let k = 0; k < 12; k++) {
    const a = (k * 2 * Math.PI) / 12;
    r.push(beamBetween(V([0.22 * Math.cos(a), y + 0.08, 0.22 * Math.sin(a)]), V([0.9 * Math.cos(a), y + 0.08, 0.9 * Math.sin(a)]), 0.05, 0.05, true));
  }
  use(TRIM);
  ([[-1.9, 0.6], [-0.6, -2.0], [0.9, -1.9]] as const).forEach(([x, z]) => r.push(boxAt(0.55, 0.18, 0.4, x, y + 0.08, z)));
  // dishes and antennas stand on the ledge of the middle tier
  ([[-2.9, -1.45, 0.5, 0.6], [1.1, -3.05, 0.42, -0.4]] as const).forEach(([x, z, rd, tilt]) => {
    use(DARK);
    r.push(rodBetween(V([x, yl - 0.02, z]), V([x, yl + 0.55, z]), 0.07, 8));
    use(HULL);
    const d = revolve([[0.001, 0], [rd, 0.18], [rd * 1.04, 0.15], [0.001, -0.05]], 24);
    d.rotation.set(-Math.PI / 2 + 0.6, tilt, 0);
    d.position.set(x, yl + 0.55, z);
    r.push(d);
  });
  ([[3.2, -0.6, 1.9], [3.1, 1.0, 1.4], [-3.2, 0.5, 1.6]] as const).forEach(([x, z, hgt], i) => {
    use(DARK);
    r.push(rodBetween(V([x, yl - 0.02, z]), V([x, yl + hgt, z]), 0.03, 6));
    use("lightRed", i % 2 === 0 ? "blinkA" : "blinkB");
    r.push(boxAt(0.1, 0.1, 0.1, x, yl + hgt, z));
  });
  return groupOf(r, "roof");
}

const DOME_AT = { x: 1.35, z: 1.35 };
function domeCabParts(): THREE.Group {
  const { x: cx, z: cz } = DOME_AT;
  const y = HUB.y3;
  const c: THREE.Object3D[] = [];
  use(HULL);
  c.push(revolve([[0.001, y - 0.02], [0.85, y - 0.02], [0.85, y + 0.55], [0.001, y + 0.55]], 24));
  const secD: [number, number][] = [[0.001, y + 0.5]];
  for (let a = 0; a <= 90; a += 15) secD.push([0.82 * Math.cos(a * DEG) + 0.001, y + 0.5 + 0.45 * Math.sin(a * DEG)]);
  use(TRIM);
  c.push(revolve(secD, 24));
  use(ACCENT);
  c.push(ringBand(0.83, 1.02, y + 0.12, y + 0.18, 24));
  use(HULL, "glow");
  c.push(...facetWindows(0.85, 24, [y + 0.36], 0.18, 0.2));
  const out = standUp(c, cx, cz);
  const top = y + 0.95;
  use(DARK);
  out.push(rodBetween(V([cx, top - 0.05, cz]), V([cx, top + 0.9, cz]), 0.03, 6));
  out.push(rodBetween(V([cx + 0.45, top - 0.4, cz - 0.2]), V([cx + 0.45, top - 0.12, cz - 0.2]), 0.04, 6));
  use(HULL);
  const d = revolve([[0.001, 0], [0.32, 0.1], [0.34, 0.08], [0.001, -0.03]], 20);
  d.rotation.set(-Math.PI / 2 + 0.7, 0.5, 0);
  d.position.set(cx + 0.45, top - 0.12, cz - 0.2);
  out.push(d);
  use("lightRed", "blinkA");
  out.push(boxAt(0.14, 0.14, 0.14, cx, top + 1.0, cz), boxAt(0.1, 0.1, 0.1, cx, top + 0.9, cz));
  return groupOf(out, "domeCab");
}

/** Where the top of the dome cab's mast is (concept units): the beacon anchor. */
export const DOME_BEACON = { x: DOME_AT.x, y: HUB.y3 + 0.95 + 1.0, z: DOME_AT.z };

function wingParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  const sec = (hw: number, h: number, c: number, x: number): P3[] =>
    ([[hw, c], [hw, h - c], [hw - c, h], [-hw + c, h], [-hw, h - c], [-hw, c], [-hw + c, 0], [hw - c, 0]] as const).map(([z, y]) => [x, y, z] as P3);
  WINGS.forEach((a) => {
    const w: THREE.Object3D[] = [];
    const hw = 0.68;
    use(HULL);
    w.push(loftRings([sec(hw, 1.55, 0.25, 3.9), sec(hw, 1.5, 0.25, 5.2), sec(hw, 1.15, 0.25, 7.6), sec(hw - 0.08, 0.75, 0.2, 8.4)]));
    use(ACCENT);
    w.push(loftRings([sec(hw + 0.05, 1.5, 0.27, 5.15), sec(hw + 0.05, 1.5, 0.27, 5.3)])); // step band
    // window rows on both sides (the side faces are flat and upright)
    range(5.5, 7.6, 0.24).forEach((x) => ([-1, 1] as const).forEach((s) => w.push(sidePane(0.15, 0.2, x, 0.58, s * hw, s))));
    range(4.7, 5.0, 0.2).forEach((x) => ([-1, 1] as const).forEach((s) => w.push(sidePane(0.13, 0.22, x, 0.85, s * hw, s))));
    // roof: ribbed spine and vents
    const topAt = (x: number): number => (x < 5.2 ? 1.55 - (0.05 * (x - 3.9)) / 1.3 : 1.5 - (0.35 * (x - 5.2)) / 2.4);
    use(TRIM);
    range(4.7, 7.4, 0.45).forEach((x) => w.push(boxAt(0.35, 0.08, 0.9, x, topAt(x) + 0.02, 0)));
    [5.8, 6.9].forEach((x) => w.push(boxAt(0.3, 0.16, 0.25, x, topAt(x) + 0.06, 0.35)));
    // nose: a slanted lamp strip
    use("window", "glow");
    w.push(boxAt(0.06, 0.12, 0.9, 8.42, 0.5, 0));
    all.push(...place(w, yaw(a)));
  });
  return groupOf(all, "wings");
}

function tankParts(): THREE.Group {
  const t: THREE.Object3D[] = [];
  const bx = 0;
  const bz = 8.6;
  ([[-1.2, 0, 0.75], [0.6, -0.5, 0.65], [0.5, 1.2, 0.7]] as const).forEach(([dx, dz, r]) => {
    const x = bx + dx;
    const z = bz + dz;
    const cy = 0.55 + r;
    use(HULL);
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), nowPaint());
    s.position.set(x, cy, z);
    t.push(s);
    use(ACCENT);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(r, 0.04, 4, 24), nowPaint());
    belt.rotation.x = Math.PI / 2;
    belt.position.set(x, cy, z);
    t.push(belt);
    [0, 120, 240].forEach((d) => {
      const lx = x + r * 0.65 * Math.cos(d * DEG);
      const lz = z + r * 0.65 * Math.sin(d * DEG);
      use(DARK);
      t.push(rodBetween(V([lx, 0, lz]), V([lx, cy - r * 0.55, lz]), 0.05, 6));
      use(TRIM);
      t.push(boxAt(0.16, 0.04, 0.16, lx, 0.02, lz));
    });
  });
  // capsule tanks lying side by side on cradles
  [-0.5, 0.5].forEach((dz) => {
    const x0 = bx + 1.8;
    const z = bz + 2.4 + dz;
    const r = 0.38;
    use(ACCENT);
    const cap = loftRings([circle(0.001, -1.1, 16), circle(0.25, -1.02, 16), circle(r, -0.85, 16), circle(r, 0.85, 16), circle(0.25, 1.02, 16), circle(0.001, 1.1, 16)]);
    cap.rotation.y = Math.PI / 2;
    cap.position.set(x0 - 1.0, 0.55 + r - 0.02, z);
    t.push(cap);
    use(TRIM);
    [-0.5, 0.5].forEach((dx) => t.push(boxAt(0.15, 0.66, 0.5, x0 - 1.0 + dx, 0.33, z)));
  });
  // pipe run from the tanks to the hub wall, on little stands
  use(DARK);
  ([[bx - 0.2, bz - 1.6], [bx - 0.2, bz - 2.8]] as const).forEach(([x, z]) => t.push(boxAt(0.1, 0.4, 0.1, x, 0.2, z), boxAt(0.1, 0.4, 0.1, x + 0.3, 0.2, z)));
  use(TRIM);
  [-0.2, 0.1].forEach((dx) => t.push(rodBetween(V([bx + dx, 0.38, HUB.r1 - 0.1]), V([bx + dx, 0.38, bz - 0.55]), 0.06, 8)));
  return groupOf(t, "tanks");
}

function serviceParts(): THREE.Group {
  const sx = -2.6;
  const sz = 10.4;
  const s: THREE.Object3D[] = [];
  use(HULL);
  s.push(revolve([[0.001, 0], [1.4, 0], [1.4, 2.5], [1.2, 2.7], [0.001, 2.7]], 32));
  use(ACCENT);
  s.push(ringBand(1.37, 1.48, 1.62, 1.7, 32), ringBand(1.37, 1.48, 0.95, 1.05, 32));
  use(HULL, "glow");
  s.push(...facetWindows(1.4, 32, [0.7, 1.25, 2.0], 0.2, 0.16, 0, 0, (f) => angDiff(-f, -Math.PI / 2 - 0.35) < 0.35));
  const out = standUp(s, sx, sz);
  use(DARK);
  out.push(rodBetween(V([sx, 2.68, sz]), V([sx, 3.6, sz]), 0.035, 6));
  use("lightRed", "blinkB");
  out.push(boxAt(0.14, 0.14, 0.14, sx, 3.62, sz));
  return groupOf(out, "service");
}

function bridgeParts(): THREE.Group {
  const sx = -2.6;
  const sz = 10.4;
  const a0 = new THREE.Vector3(sx, 0, sz).normalize();
  const p0 = a0.clone().multiplyScalar(HUB.r2 - 0.1);
  const p1 = new THREE.Vector3(sx, 0, sz).addScaledVector(a0, -1.25);
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const len = dir.length();
  const ang = Math.atan2(dir.z, dir.x);
  const y0 = 1.75;
  const y1 = 2.35;
  const b: THREE.Object3D[] = [];
  use(TRIM);
  b.push(boxAt(len, 0.1, 0.8, len / 2, y0, 0), boxAt(len, 0.06, 0.5, len / 2, y1 + 0.08, 0));
  use(HULL);
  b.push(boxAt(len, 0.1, 0.8, len / 2, y1, 0));
  use(ACCENT);
  [-0.4, 0.4].forEach((z) => {
    b.push(boxAt(len, y1 - y0, 0.03, len / 2, (y0 + y1) / 2, z));
    range(0, len, 0.45).forEach((x) => b.push(beamBetween(V([x, y0, z]), V([x, y1, z]), 0.06, 0.06, true)));
  });
  use(DARK);
  range(1.4, len - 0.5, 1.6).forEach((x) => {
    b.push(boxAt(0.18, y0, 0.18, x, y0 / 2, 0));
    use(TRIM);
    b.push(boxAt(0.4, 0.04, 0.4, x, 0.02, 0));
    use(DARK);
  });
  return groupOf(place(b, new THREE.Matrix4().makeTranslation(p0.x, 0, p0.z).multiply(yaw(ang))), "bridge");
}

/** The six lattice light masts. The one at the front centre stood where the big pad is now, so it moved aside (suggestion to Andy: keep). */
function mastParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  [30, 90, 150, 210, 270, 330].forEach((d) => {
    const a = d * DEG;
    const r = d === 90 ? 12.2 : 10.2;
    let x = r * Math.cos(a);
    let z = r * Math.sin(a);
    if (d === 270) {
      x = 3.0;
      z = -11.2;
    }
    const H = 3.6;
    const k = 0.18;
    use(TRIM);
    all.push(boxAt(0.6, 0.12, 0.6, x, 0.06, z));
    const legs = ([[k, k], [-k, k], [-k, -k], [k, -k]] as const).map(([dx, dz]) => [x + dx, z + dz] as const);
    use(DARK);
    legs.forEach(([lx, lz]) => all.push(rodBetween(V([lx, 0.1, lz]), V([lx, H, lz]), 0.03, 4, true)));
    for (let i = 0; i < 9; i++) {
      const ya = 0.12 + (i * (H - 0.12)) / 9;
      const yb = 0.12 + ((i + 1) * (H - 0.12)) / 9;
      legs.forEach((l, j) => {
        const n = legs[(j + 1) % 4]!;
        all.push(rodBetween(V([l[0], ya, l[1]]), V([n[0], yb, n[1]]), 0.015, 4, true));
      });
    }
    all.push(boxAt(0.6, 0.08, 0.6, x, H, z));
    use("window", "glow");
    ([[0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]] as const).forEach(([dx, dz]) => all.push(boxAt(0.2, 0.18, 0.2, x + dx, H + 0.13, z + dz)));
  });
  return groupOf(all, "masts");
}

// ------------------------------------------------------------------ the new pads and walkways (game units, built directly at final size)

export const PAD_HEIGHT = 1.2;
export type PadClass = "Small" | "Medium" | "Large";
/** Pad centre x, back edge z (where the walkway arrives), size (width = depth), walkway width and height, where the walkway starts inside the hub or wing. */
export const PADS: Record<PadClass, { cx: number; backZ: number; size: number; wayW: number; wayH: number; fromZ: number }> = {
  Small: { cx: 42, backZ: -98, size: 9, wayW: 4, wayH: 5, fromZ: -66 },
  Medium: { cx: -42, backZ: -98, size: 20, wayW: 5, wayH: 5.5, fromZ: -66 },
  Large: { cx: 0, backZ: -98, size: 44, wayW: 7, wayH: 6.5, fromZ: -42 },
};
export const padCentreZ = (c: PadClass): number => PADS[c].backZ - PADS[c].size / 2;

function padParts(cls: PadClass): THREE.Group {
  const { cx, size } = PADS[cls];
  const cz = padCentreZ(cls);
  const top = PAD_HEIGHT;
  const half = size / 2;
  const m: THREE.Object3D[] = [];
  use(TRIM);
  m.push(boxAt(size, top, size, cx, top / 2, cz)); // the slab: flat top at y = PAD_HEIGHT
  // guide lights along the edge of the top (flat lit strips) and landing marks (flat yellow bars)
  use("cyan", "glow");
  const e = 0.35;
  const flat = (w: number, d: number, x: number, z: number): THREE.Object3D => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    return glowFace(g, x, top + 0.012, z);
  };
  m.push(flat(size - 1.2, e, cx, cz - half + 0.6), flat(e, size - 1.2, cx - half + 0.6, cz), flat(e, size - 1.2, cx + half - 0.6, cz));
  use("yellow");
  const ring = size * 0.36;
  const bar = Math.max(0.25, size * 0.012);
  m.push(ringFlat(ring, ring - bar * 1.6, cx, top + 0.02, cz, 36));
  m.push(boxAt(bar, 0.04, ring * 1.0, cx, top + 0.02, cz), boxAt(ring * 1.0, 0.04, bar, cx, top + 0.02, cz));
  // lamp posts at the two front corners and the two back corners, blinking green in turns
  const post = Math.max(2.2, size * 0.09);
  ([[-1, -1], [1, -1], [-1, 1], [1, 1]] as const).forEach(([sx, sz], i) => {
    const px = cx + sx * (half - 0.5);
    const pz = cz + sz * (half - 0.5);
    use(DARK);
    m.push(rodBetween(V([px, top, pz]), V([px, top + post, pz]), 0.12, 6));
    use("lightGreen", i % 2 === 0 ? "blinkA" : "blinkB");
    m.push(boxAt(0.5, 0.5, 0.5, px, top + post + 0.25, pz));
  });
  return groupOf(m, `pad ${cls}`);
}

/** A flat ring lying on the ground plane (facing up), between radius r1 (outer) and r0 (inner). */
function ringFlat(r1: number, r0: number, cx: number, y: number, cz: number, seg: number): THREE.Mesh {
  const pos: number[] = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const b = ((i + 1) / seg) * Math.PI * 2;
    const p = (r: number, t: number): number[] => [cx + r * Math.cos(t), y, cz + r * Math.sin(t)];
    pos.push(...p(r1, a), ...p(r0, b), ...p(r1, b), ...p(r1, a), ...p(r0, a), ...p(r0, b));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  return new THREE.Mesh(geo, nowPaint());
}

function wayParts(cls: PadClass): THREE.Group {
  const { cx, backZ, wayW, wayH, fromZ } = PADS[cls];
  const z0 = backZ + 0.5; // joins the pad's back edge
  const len = Math.abs(fromZ - z0); // runs from inside the hub or wing wall to the pad
  const zc = (fromZ + z0) / 2;
  const t = 0.5;
  const m: THREE.Object3D[] = [];
  use(TRIM);
  m.push(boxAt(wayW, 0.6, len, cx, 0.3, zc));
  use(HULL);
  m.push(boxAt(wayW + 0.8, 0.6, len, cx, wayH - 0.3, zc));
  ([-1, 1] as const).forEach((s) => m.push(boxAt(t, wayH - 1.1, len, cx + s * (wayW / 2 - t / 2 + 0.2), 0.6 + (wayH - 1.1) / 2 - 0.1, zc)));
  // lit windows along both outer sides
  use("window", "glow");
  const step = wayW * 0.6 + 1.2;
  for (let z = z0 - 2; z > fromZ + 3; z -= step) ([-1, 1] as const).forEach((s) => {
    const g = new THREE.PlaneGeometry(step * 0.55, wayH * 0.22);
    g.rotateY(s * Math.PI / 2);
    m.push(glowFace(g, cx + s * (wayW / 2 + 0.2 + 0.012), wayH * 0.58, z));
  });
  // frame round the end that meets the pad
  use(ACCENT);
  const fw = 0.6;
  m.push(boxAt(wayW + 1.4, fw, fw, cx, wayH + fw / 2 - 0.3, z0 + fw / 2), boxAt(fw, wayH, fw, cx - wayW / 2 - 0.5, wayH / 2, z0 + fw / 2), boxAt(fw, wayH, fw, cx + wayW / 2 + 0.5, wayH / 2, z0 + fw / 2));
  return groupOf(m, `walkway ${cls}`);
}

// ------------------------------------------------------------------ the whole outpost

/** Builds the concept's parts (concept units, not yet scaled). */
export function passengerHubRoot(): THREE.Group {
  const root = new THREE.Group();
  root.add(baseParts(), hubParts(), roofParts(), domeCabParts(), wingParts(), tankParts(), serviceParts(), bridgeParts(), mastParts());
  return root;
}

export function buildPassengerHub(o: BuildOptions = {}): AssetModel {
  const scheme = PASSENGER_HUB_SCHEMES[o.variant ?? 0] ?? PASSENGER_HUB_SCHEMES[0]!;
  const k = new ModelKit({ recolour: scheme.recolour });
  const root = passengerHubRoot();
  root.scale.setScalar(10);
  root.updateMatrixWorld(true);
  bakeMerged(k, root);
  const pads = new THREE.Group();
  for (const c of ["Small", "Medium", "Large"] as const) pads.add(padParts(c), wayParts(c));
  pads.updateMatrixWorld(true);
  bakeMerged(k, pads);
  for (const c of ["Small", "Medium", "Large"] as const) {
    const p = PADS[c];
    k.anchor(`parking${c}`, [p.cx, PAD_HEIGHT, padCentreZ(c)], [0, 0, -1]);
    k.anchor(`padEntrance${c}`, [p.cx, PAD_HEIGHT, p.backZ], [0, 0, -1]);
  }
  k.anchor("beacon", [DOME_BEACON.x * 10, DOME_BEACON.y * 10 + 1.2, DOME_BEACON.z * 10], [0, 1, 0]);
  return k.finish();
}
