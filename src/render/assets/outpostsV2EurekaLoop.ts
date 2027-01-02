// EUREKA LOOP (outpost, grand research camp), rebuilt in game style (stage PORTS, Agent 8, 2027-01-02).
// Same shapes as Agent 9's approved concept (docs/concepts/station-architect/eureka-loop/model.js), built with the same code;
// differences: game paints, windows are single lit faces, and THREE LANDING PADS (Small 9, Medium 20, Large 44 wide) now stand in
// front of the control block, each joined to it by a covered walkway (Large straight ahead, Medium and Small out to the right and left).
// The pads and walkways are built by the same functions as Crunchworks' and Stackopolis', moved out to this camp's control block.
//
//   Story: scientists live and work in the big round LAB RING; in its courtyard the THINK TANK (a domed meeting drum) is linked to the
//   ring by four glass WALKWAY BRIDGES. Explorer ROVERS wait in the ROVER GARAGE on the right, WEATHER MASTS watch the sky, and
//   visitors arrive at the CONTROL BLOCK in front of the ring.
//
// Front = -Z (ships park facing -Z), up = +Y, ground = y 0 (no ground is modelled: the underside of everything is at y = 0).
// Paint zones (colour schemes only swap these): paintWhite = hull, paintGrey = trim, metalDark = frames, teal = accent.

import * as THREE from "three";
import { ModelKit, type ColorName } from "./kit";
import { STACKOPOLIS_SCHEMES as EUREKA_SCHEMES } from "./stationsV2Schemes";
import {
  bakeMerged, beamBetween, boxAt, circle, DEG, groupOf, loftRings, nowPaint, revolve, rodBetween, setWindowColor, use, V, windowPane,
} from "./stationsV2Common";
import {
  bandAround, bevelBlock, CLASSES, faceWin, PAD_HEIGHT, padParts, place, range, span, upright, wayParts, type PadClass, type PadSpec,
} from "./outpostsV2Crunchworks";
import type { AssetModel, BuildOptions } from "./types";

const HULL: ColorName = "paintWhite";
const TRIM: ColorName = "paintGrey";
const DARK: ColorName = "metalDark";
const ACCENT: ColorName = "teal";

const ringBand = (r0: number, r1: number, z0: number, z1: number, seg = 64): THREE.Mesh => revolve([[r0, z0], [r1, z0], [r1, z1], [r0, z1]], seg);
const angDiff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** Facet angle f (in the revolve's own plane) points to world direction (cos f, 0, -sin f) once stood upright. */
const worldAng = (f: number): number => Math.atan2(-Math.sin(f), Math.cos(f));
function facetWindows(R: number, n: number, zs: number[], w: number, h: number, skip: (f: number) => boolean = () => false): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const ap = R * Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const f = ((i + 0.5) * 2 * Math.PI) / n;
    if (skip(f)) continue;
    for (const z of zs) out.push(windowPane(w, 0.03, h, ap * Math.cos(f), ap * Math.sin(f), z, f - Math.PI / 2));
  }
  return out;
}
/** Window panes on the INSIDE of a round wall (facing the centre). */
function innerWindows(R: number, n: number, ys: number[], w: number, h: number, skip: (f: number) => boolean = () => false): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const ap = R * Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const f = ((i + 0.5) * 2 * Math.PI) / n;
    if (skip(f)) continue;
    for (const y of ys) out.push(windowPane(w, 0.03, h, ap * Math.cos(f), ap * Math.sin(f), y, f + Math.PI / 2));
  }
  return out;
}
/** A glass walkway bridge between two points at the same height (deck y0, roof y1), on a pillar. */
function bridge(p0: THREE.Vector3, p1: THREE.Vector3, y0: number, y1: number, pillars: number[]): THREE.Object3D[] {
  const d = new THREE.Vector3(p1.x - p0.x, 0, p1.z - p0.z);
  const len = d.length();
  const ang = Math.atan2(d.z, d.x);
  const b: THREE.Object3D[] = [];
  use(TRIM);
  b.push(boxAt(len, 0.1, 0.8, len / 2, y0, 0));
  use(HULL);
  b.push(boxAt(len, 0.1, 0.8, len / 2, y1, 0), boxAt(len, 0.06, 0.5, len / 2, y1 + 0.08, 0));
  [-0.4, 0.4].forEach((z) => {
    use("glass");
    b.push(boxAt(len, y1 - y0 - 0.16, 0.03, len / 2, (y0 + y1) / 2, z));
    use(DARK);
    range(0, len, 0.45).forEach((x) => b.push(boxAt(0.06, y1 - y0 - 0.02, 0.06, x, (y0 + y1) / 2, z)));
  });
  use(TRIM);
  pillars.forEach((t) => b.push(boxAt(0.2, y0, 0.2, len * t, y0 / 2, 0), boxAt(0.42, 0.04, 0.42, len * t, 0.02, 0)));
  return place(b, new THREE.Matrix4().makeTranslation(p0.x, 0, p0.z).multiply(new THREE.Matrix4().makeRotationY(-ang)));
}

const RING = { ri: 4.0, ro: 6.0, y1: 1.8, rTi: 4.4, rTo: 5.6, y2: 2.6 };
const CORE = { r: 1.6, h: 2.3 };
const BRIDGE_ANGS = [45, 135, 225, 315].map((d) => d * DEG);
const GARAGE = { x: 10.2, z0: -1.2, z1: 3.0, r: 1.7 };
const FRONT = -Math.PI / 2;
const RIGHT = 0;
const CB = { x0: -2.1, x1: 2.1, z0: -7.9, z1: -5.3, h: 2.0 };

function ringParts(): THREE.Group[] {
  const r: THREE.Object3D[] = [];
  use(HULL);
  r.push(revolve([[RING.ri, 0], [RING.ro, 0], [RING.ro, RING.y1 - 0.15], [RING.ro + 0.15, RING.y1 - 0.08], [RING.ro + 0.15, RING.y1], [RING.rTo, RING.y1], [RING.rTo, RING.y2 - 0.1], [RING.rTo + 0.08, RING.y2], [RING.rTi - 0.08, RING.y2], [RING.rTi, RING.y2 - 0.1], [RING.rTi, RING.y1], [RING.ri - 0.12, RING.y1], [RING.ri - 0.12, RING.y1 - 0.08], [RING.ri, RING.y1 - 0.15]], 64));
  use(TRIM);
  r.push(ringBand(RING.ro - 0.05, RING.ro + 0.07, 0.35, 0.45, 64));
  const outSkip = (f: number): boolean => angDiff(worldAng(f), FRONT) < 22 * DEG || angDiff(worldAng(f), RIGHT) < 8 * DEG;
  r.push(...facetWindows(RING.ro, 64, [0.8, 1.25], 0.34, 0.24, outSkip), ...facetWindows(RING.rTo, 64, [2.2], 0.3, 0.2));
  const inSkip = (f: number): boolean => BRIDGE_ANGS.some((a) => angDiff(worldAng(f), a) < 10 * DEG);
  r.push(...innerWindows(RING.ri, 64, [0.8, 1.25], 0.24, 0.24, inSkip));
  use(ACCENT);
  for (let i = 0; i < 64; i += 4) {
    const f = (i * 2 * Math.PI) / 64;
    if (outSkip(f) || outSkip(f + 0.05) || outSkip(f - 0.05)) continue;
    r.push(boxAt(0.08, 0.14, RING.y1 - 0.65, RING.ro * Math.cos(f), RING.ro * Math.sin(f), (0.5 + RING.y1 - 0.15) / 2, f));
  }
  upright(r, 0, 0);
  // roof gear: hatches, small dishes and antennas spaced round the upper tier's roof
  const g: THREE.Object3D[] = [];
  const y = RING.y2;
  const rm = (RING.rTi + RING.rTo) / 2;
  [20, 80, 160, 200, 250, 290, 340].forEach((d, k) => {
    const a = d * DEG;
    const x = rm * Math.cos(a);
    const z = rm * Math.sin(a);
    if (k % 3 === 0) {
      use(DARK);
      g.push(rodBetween(V([x, y - 0.02, z]), V([x, y + 0.45, z]), 0.06, 6));
      use(HULL);
      const dd = revolve([[0.001, 0], [0.35, 0.12], [0.37, 0.1], [0.001, -0.04]], 16);
      dd.rotation.set(-Math.PI / 2 + 0.6, a, 0);
      dd.position.set(x, y + 0.45, z);
      g.push(dd);
    } else if (k % 3 === 1) {
      use(TRIM);
      const b = boxAt(0.5, 0.18, 0.4, x, y + 0.08, z);
      b.rotation.y = -a;
      g.push(b);
    } else {
      use(DARK);
      g.push(rodBetween(V([x, y - 0.02, z]), V([x, y + 1.2, z]), 0.03, 6, true), boxAt(0.1, 0.1, 0.1, x, y + 1.2, z));
    }
  });
  const b: THREE.Object3D[] = [];
  use("lightRed", "blinkA");
  [0, 90, 180, 270].forEach((d) => b.push(boxAt(0.14, 0.14, 0.14, (RING.ro + 0.1) * Math.cos((d + 45) * DEG), RING.y1 + 0.06, (RING.ro + 0.1) * Math.sin((d + 45) * DEG))));
  return [groupOf(r, "ring"), groupOf(g, "roofGear"), groupOf(b, "ringBeacons")];
}

function coreParts(): THREE.Group {
  const c: THREE.Object3D[] = [];
  use(HULL);
  c.push(revolve([[0.001, 0], [CORE.r, 0], [CORE.r, CORE.h - 0.12], [CORE.r + 0.1, CORE.h], [0.001, CORE.h]], 32));
  use(TRIM);
  c.push(ringBand(CORE.r - 0.04, CORE.r + 0.06, 0.4, 0.48, 32));
  const sec: [number, number][] = [[0.001, CORE.h - 0.02]];
  for (let a = 0; a <= 90; a += 10) sec.push([1.35 * Math.cos(a * DEG) + 0.001, CORE.h - 0.02 + 1.0 * Math.sin(a * DEG)]);
  use("glass");
  c.push(revolve(sec, 32));
  use(TRIM);
  c.push(loftRings([circle(0.22, CORE.h + 0.93, 12), circle(0.22, CORE.h + 1.2, 12), circle(0.08, CORE.h + 1.32, 12)]));
  const skip = (f: number): boolean => BRIDGE_ANGS.some((a) => angDiff(worldAng(f), a) < 18 * DEG);
  c.push(...facetWindows(CORE.r, 32, [0.8, 1.85], 0.22, 0.26, skip));
  use(DARK);
  for (let k = 0; k < 12; k++) {
    const t = (k * 2 * Math.PI) / 12;
    for (let a = 0; a < 90; a += 15) {
      const p = (aa: number): THREE.Vector3 => V([1.37 * Math.cos(aa * DEG) * Math.cos(t), 1.37 * Math.cos(aa * DEG) * Math.sin(t), CORE.h - 0.02 + 1.02 * Math.sin(aa * DEG)]);
      c.push(beamBetween(p(a), p(Math.min(90, a + 15)), 0.05 - ((a / 15 + k) % 3) * 0.008));
    }
  }
  return groupOf(upright(c, 0, 0), "core");
}

function bridgeParts(): THREE.Group {
  const b: THREE.Object3D[] = [];
  BRIDGE_ANGS.forEach((a) => {
    const u = V([Math.cos(a), 0, Math.sin(a)]);
    b.push(...bridge(u.clone().multiplyScalar(CORE.r - 0.15), u.clone().multiplyScalar(RING.ri + 0.2), 1.1, 1.65, [0.5]));
  });
  b.push(...bridge(V([RING.ro - 0.2, 0, 0.8]), V([GARAGE.x - 0.7, 0, 0.8]), 0.95, 1.5, [0.55]));
  return groupOf(b, "bridges");
}

function controlParts(): THREE.Group[] {
  const { x0, x1, z0, z1, h } = CB;
  const c: THREE.Object3D[] = [];
  use(HULL);
  c.push(bevelBlock(x0, x1, z0, z1, h, 0.55, 0.25));
  use(TRIM);
  c.push(bandAround(x0, x1, z0, z1, 0.55, 0.45));
  // front face: raised frame and centre panel (closed: the pads' walkways arrive here)
  use(ACCENT);
  c.push(span(x0 + 0.65, 0.7, z0 - 0.06, x1 - 0.65, h - 0.4, z0 + 0.01));
  use(TRIM);
  c.push(span(x0 + 1.0, 0.85, z0 - 0.1, x1 - 1.0, h - 0.6, z0 - 0.04));
  // visor office: a low drum on the roof with a window band
  const off: THREE.Object3D[] = [];
  use(HULL);
  off.push(revolve([[0.001, h - 0.03], [1.05, h - 0.03], [1.05, h + 0.6], [0.9, h + 0.72], [0.001, h + 0.72]], 24));
  use(TRIM);
  off.push(ringBand(1.03, 1.15, h + 0.08, h + 0.14, 24));
  off.push(...facetWindows(1.05, 24, [h + 0.36], 0.22, 0.26));
  c.push(...upright(off, 0, -6.6));
  range(z0 + 0.75, z1 - 0.75, 0.3).forEach((z) => c.push(faceWin(0.3, 0.2, x0, 1.2, z, -1, 0), faceWin(0.3, 0.2, x1, 1.2, z, 1, 0)));
  const b: THREE.Object3D[] = [];
  use(DARK);
  b.push(rodBetween(V([0, h + 0.7, -6.6]), V([0, h + 1.6, -6.6]), 0.035, 6, true));
  use("lightRed", "blinkB");
  b.push(boxAt(0.13, 0.13, 0.13, 0, h + 1.63, -6.6));
  return [groupOf(c, "control"), groupOf(b, "controlBeacon")];
}

function garageParts(): THREE.Group[] {
  const g: THREE.Object3D[] = [];
  const G = GARAGE;
  const half = (r: number, z: number): [number, number, number][] => Array.from({ length: 13 }, (_, i) => {
    const a = (i / 12) * Math.PI;
    return [G.x + r * Math.cos(a), r * Math.sin(a), z] as [number, number, number];
  });
  use(HULL);
  g.push(loftRings([half(G.r, G.z0), half(G.r, G.z1)]));
  use(TRIM);
  range(G.z0 + 0.5, G.z1 - 0.3, 0.8).forEach((z) => g.push(loftRings([half(G.r + 0.06, z - 0.06), half(G.r + 0.06, z + 0.06)])));
  use(DARK);
  g.push(span(G.x - 1.0, 0, G.z0 - 0.08, G.x + 1.0, 1.25, G.z0 + 0.02)); // door
  use(TRIM);
  range(0.2, 1.1, 0.15).forEach((y) => g.push(span(G.x - 1.0, y - 0.015, G.z0 - 0.1, G.x + 1.0, y + 0.015, G.z0 - 0.07)));
  use(ACCENT);
  g.push(span(G.x - 1.1, 1.25, G.z0 - 0.12, G.x + 1.1, 1.38, G.z0 + 0.02)); // door header
  range(G.z0 + 0.9, G.z1 - 0.5, 0.8).forEach((z) => {
    const a = 37.5 * DEG;
    g.push(windowPane(0.3, 0.03, 0.2, G.x + G.r * Math.cos(a) * Math.cos(Math.PI / 24), G.r * Math.sin(a) * Math.cos(Math.PI / 24), z, a - Math.PI / 2));
  });
  const b: THREE.Object3D[] = [];
  use("lightRed", "blinkA");
  b.push(boxAt(0.14, 0.14, 0.14, G.x, G.r + 0.05, G.z0 + 0.3));
  return [groupOf(g, "garage"), groupOf(b, "garageBeacon")];
}

const ROVER_SCALE = 0.4; // rovers are about the size of the Small ship
function rover(x: number, z: number, rotY: number): THREE.Object3D[] {
  const r: THREE.Object3D[] = [];
  use("orange");
  r.push(bevelBlock(-0.5, 0.5, -0.9, 0.9, 0.5, 0.25, 0.12, 0.35));
  const ring = (rx: number, ry: number, cy: number, zz: number): [number, number, number][] => Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    return [rx * Math.cos(a), cy + ry * Math.sin(a), zz] as [number, number, number];
  });
  use(HULL);
  r.push(loftRings([ring(0.42, 0.2, 0.6, -0.75), ring(0.3, 0.14, 0.6, -1.05)]));
  [-0.45, 0.05].forEach((zz) => ([-1, 1] as const).forEach((s) => r.push(faceWin(0.3, 0.12, s * 0.5, 0.66, zz, s, 0))));
  use(TRIM);
  r.push(span(-0.42, 0.85, -0.3, 0.42, 0.9, 0.7)); // roof rack
  use(DARK);
  r.push(rodBetween(V([0.3, 0.83, 0.55]), V([0.3, 1.5, 0.55]), 0.025, 6), boxAt(0.1, 0.1, 0.1, 0.3, 1.5, 0.55));
  [-0.6, 0, 0.6].forEach((wz) => ([-1, 1] as const).forEach((s) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12), nowPaint());
    w.rotation.z = Math.PI / 2;
    w.position.set(s * 0.55, 0.28, wz);
    r.push(w);
  }));
  return place(r, new THREE.Matrix4().makeRotationY(rotY).scale(new THREE.Vector3(ROVER_SCALE, ROVER_SCALE, ROVER_SCALE)).setPosition(x, 0, z));
}
const roverParts = (): THREE.Group => groupOf([...rover(10.2, -2.6, 0), ...rover(11.9, -2.2, -0.4), ...rover(8.6, -2.3, 0.5)], "rovers");

function weatherParts(): THREE.Group[] {
  const all: THREE.Object3D[] = [];
  const b: THREE.Object3D[] = [];
  ([[-9.2, -3.0], [-8.6, 6.5], [3.5, 9.6]] as const).forEach(([x, z], n) => {
    const H = 4.0;
    use(DARK);
    all.push(boxAt(0.6, 0.1, 0.6, x, 0.05, z), rodBetween(V([x, 0.09, z]), V([x, H, z]), 0.05, 6));
    [0, 120, 240].forEach((d) => {
      const a = d * DEG;
      const ex = x + 0.35 * Math.cos(a);
      const ez = z + 0.35 * Math.sin(a);
      use(DARK);
      all.push(rodBetween(V([x, H - 0.05, z]), V([ex, H - 0.05, ez]), 0.015, 4));
      use(TRIM);
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), nowPaint());
      cup.position.set(ex, H - 0.05, ez);
      all.push(cup);
    });
    use(DARK);
    all.push(rodBetween(V([x, H - 0.7, z]), V([x + 0.45, H - 0.7, z]), 0.015, 4));
    use(TRIM);
    all.push(boxAt(0.2, 0.15, 0.02, x + 0.5, H - 0.7, z), boxAt(0.3, 0.35, 0.2, x, 1.2, z + 0.12)); // vane, instrument box
    use("blue");
    const sp = boxAt(0.6, 0.03, 0.4, x, 2.1, z - 0.2);
    sp.rotation.x = -0.5;
    all.push(sp);
    use(DARK);
    all.push(boxAt(0.06, 0.06, 0.2, x, 2.1, z - 0.05));
    use("lightRed", n % 2 ? "blinkA" : "blinkB");
    b.push(boxAt(0.1, 0.1, 0.1, x, H + 0.05, z));
  });
  return [groupOf(all, "weatherMasts"), groupOf(b, "weatherBeacons")];
}

// ------------------------------------------------------------------ the new pads and walkways (game units)

/** Same pads and walkways as Crunchworks, moved 41 forward because this control block's front face is at z = -79 (not -38). */
export const EUREKA_PADS: Record<PadClass, PadSpec> = {
  Large: { cx: 0, cz: -163, size: 44, wayW: 7, wayH: 6.5, way: [[0, -77], [0, -141]] },
  Medium: { cx: 50, cz: -101, size: 20, wayW: 5, wayH: 5.5, way: [[12.5, -77], [12.5, -101], [40, -101]] },
  Small: { cx: -45, cz: -101, size: 9, wayW: 4, wayH: 5, way: [[-12.5, -77], [-12.5, -101], [-40.5, -101]] },
};

/** Builds the concept's parts (concept units, not yet scaled). */
export function eurekaRoot(): THREE.Group {
  setWindowColor("window");
  const root = new THREE.Group();
  root.add(...ringParts(), coreParts(), bridgeParts(), ...controlParts(), ...garageParts(), roverParts(), ...weatherParts());
  return root;
}

export function buildEurekaLoop(o: BuildOptions = {}): AssetModel {
  const scheme = EUREKA_SCHEMES[o.variant ?? 0] ?? EUREKA_SCHEMES[0]!;
  const k = new ModelKit({ recolour: scheme.recolour });
  const root = eurekaRoot();
  root.scale.setScalar(10);
  root.updateMatrixWorld(true);
  bakeMerged(k, root);
  const pads = new THREE.Group();
  for (const c of CLASSES) pads.add(padParts(c, EUREKA_PADS), wayParts(c, EUREKA_PADS));
  pads.updateMatrixWorld(true);
  bakeMerged(k, pads);
  for (const c of CLASSES) {
    const p = EUREKA_PADS[c];
    const end = p.way[p.way.length - 1]!;
    k.anchor(`parking${c}`, [p.cx, PAD_HEIGHT, p.cz], [0, 0, -1]);
    k.anchor(`padEntrance${c}`, [end[0], PAD_HEIGHT, end[1]], [0, 0, -1]);
  }
  k.anchor("beacon", [0, (CB.h + 1.63) * 10 + 1, -66], [0, 1, 0]);
  return k.finish();
}
