// DOUBLE BUBBLE (station, grand science observatory), rebuilt in game style (stage PORTS, Agent 8, 2027-01-02).
// Same shapes as Agent 9's approved concept (docs/concepts/station-architect/double-bubble/model.js), built with the same code;
// differences: game paints, windows are single lit faces, and the flat closed outer face of the ENTRANCE HUB (the -X end of the left
// sphere, in line with the drum) now has THREE docking gates: Large low in the middle, Medium upper left, Small upper right.
//
//   Story: two great spheres sit side by side, joined by a fat windowed drum where the scientists meet for lunch. The left sphere
//   welcomes visitors through the hub on its outer end; the right sphere listens to the stars with a radio dish array. Both wear glass
//   lab domes, and long sensor booms reach out with instruments sniffing at space.
//
// THIS STATION DOCKS ON ITS -X SIDE (all other designs dock on -Z). The gates are built facing -Z like everywhere else and the whole
// design is then turned as one piece, so the anchors carry the facing [-1, 0, 0] and the game does not have to know.
// The whole design is 3.5 times the concept size (same shape) so the Large bay fits; the hub sticks out 1.05 concept units further than in
// the concept so the bays are not cut by the sphere behind them.
//
// Paint zones (colour schemes only swap these): paintWhite = hull, paintGrey = trim, metalDark = frames and struts, teal = accent.

import * as THREE from "three";
import { ModelKit, type ColorName, type PartOptions } from "./kit";
import { STACKOPOLIS_SCHEMES as DOUBLE_BUBBLE_SCHEMES } from "./stationsV2Schemes";
import {
  bakeMerged, beamBetween, boxAt, buildGate, circle, DEG, doorOf, groupOf, hexRing, loftRings, plateWithHoles, rect, revolve, rodBetween,
  setWindowColor, use, V, windowPane, type GatePlacement, type P3,
} from "./stationsV2Common";
import { faceWin } from "./outpostsV2Crunchworks";
import type { AssetModel, BuildOptions } from "./types";

export const DB_ENLARGE = 3.5;
export const DB_SCALE = 10 * DB_ENLARGE;

const HULL: ColorName = "paintWhite";
const TRIM: ColorName = "paintGrey";
const DARK: ColorName = "metalDark";
const ACCENT: ColorName = "teal";

const range = (a: number, b: number, s: number): number[] => {
  const o: number[] = [];
  for (let v = a; v <= b + 1e-9; v += s) o.push(+v.toFixed(4));
  return o;
};
const place = <T extends THREE.Object3D>(meshes: T[], M: THREE.Matrix4): T[] => {
  meshes.forEach((m) => m.applyMatrix4(M));
  return meshes;
};
const Z2Y = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
const Z2X = new THREE.Matrix4().makeRotationY(Math.PI / 2);
const at = (M: THREE.Matrix4, x: number, y: number, z: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(x, y, z).multiply(M);
const SEG = 36; // the spheres are 36-sided: the belt windows sit on the facets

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
const ringBand = (r0: number, r1: number, z0: number, z1: number, seg = SEG): THREE.Mesh => revolve([[r0, z0], [r1, z0], [r1, z1], [r0, z1]], seg);
/** A frame whose local x points along d. */
function frameAlong(d: THREE.Vector3, pos: THREE.Vector3): THREE.Matrix4 {
  const x = d.clone().normalize();
  let up = new THREE.Vector3(0, 1, 0);
  if (Math.abs(x.y) > 0.9) up = new THREE.Vector3(0, 0, 1);
  const z = new THREE.Vector3().crossVectors(x, up).normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(pos);
}

const R = 3.3;
const C = 4.3;
const BAND = 3.26;
/** The entrance hub: in the concept its front face is at x = -C - R - 0.7; it sticks out 1.05 further here (see top of file). */
const HB = { x0: -C - R + 1.2, x1: -C - R - 1.75, hw: 1.1, hh: 0.85 };

// ------------------------------------------------------------------ TWIN SPHERES

function sphereParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  ([-1, 1] as const).forEach((side) => {
    const cx = side * C;
    const s: THREE.Object3D[] = [];
    const sec: [number, number][] = [[0.001, -R]];
    for (let z = -R + 0.3; z < -0.85; z += 0.3) sec.push([Math.sqrt(R * R - z * z), z]);
    sec.push([BAND, -0.8], [BAND, 0.8]);
    for (let z = 1.05; z < R - 0.1; z += 0.3) sec.push([Math.sqrt(R * R - z * z), z]);
    sec.push([0.001, R]);
    use(HULL);
    const globe = revolve(sec, SEG);
    globe.applyMatrix4(at(Z2Y, cx, 0, 0));
    s.push(globe);
    use(TRIM);
    ([[-0.86, -0.78], [0.78, 0.86]] as const).forEach(([a, b]) => {
      const r = ringBand(BAND - 0.05, BAND + 0.06, a, b);
      r.applyMatrix4(at(Z2Y, cx, 0, 0));
      s.push(r);
    });
    use(ACCENT);
    [-2.0, 2.0].forEach((y) => {
      const rr = Math.sqrt(R * R - y * y);
      const r = ringBand(rr - 0.1, rr + 0.06, y - 0.06, y + 0.06);
      r.applyMatrix4(at(Z2Y, cx, 0, 0));
      s.push(r);
    });
    // belt windows (facet angle f points to world (cos f, 0, -sin f)); gaps where the drum and the hub join
    const skip = (f: number): boolean => {
      const wx = Math.cos(f);
      if (wx * -side > 0.62) return true;
      if (side < 0 && wx < -0.9) return true;
      return false;
    };
    const w = facetWindows(BAND, SEG, range(-0.6, 0.6, 0.2), 0.3, 0.12, skip);
    w.forEach((m) => m.applyMatrix4(at(Z2Y, cx, 0, 0)));
    s.push(...w);
    all.push(...s);
  });
  return groupOf(all, "spheres");
}

// ------------------------------------------------------------------ CENTRAL DRUM

function drumParts(): THREE.Group {
  const rD = 2.1;
  const L = C - 0.4;
  const d: THREE.Object3D[] = [];
  use(HULL);
  d.push(loftRings([circle(rD, -L, 32), circle(rD, L, 32)]));
  use(TRIM);
  [-L + 0.9, 0, L - 0.9].forEach((x) => d.push(loftRings([circle(rD + 0.08, x - 0.12, 32), circle(rD + 0.08, x + 0.12, 32)])));
  d.push(...facetWindows(rD, 32, range(-L + 1.3, -0.4, 0.24).concat(range(0.4, L - 1.3, 0.24)), 0.28, 0.13, (f) => Math.abs(Math.cos(f)) > 0.75));
  return groupOf(place(d, Z2X), "drum");
}

// ------------------------------------------------------------------ GLASS LAB DOMES

function domeParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  ([[-1, 1.55], [1, 1.85]] as const).forEach(([side, rd]) => {
    const cx = side * C;
    const y0 = Math.sqrt(R * R - rd * rd) - 0.25;
    const d: THREE.Object3D[] = [];
    use(TRIM);
    d.push(loftRings([circle(rd + 0.1, 0, 24), circle(rd + 0.1, 0.55, 24), circle(rd, 0.6, 24)]));
    const H = rd * 1.12;
    const E = (a: number, grow = 0): [number, number] => [(rd + grow) * Math.cos(a * DEG), 0.55 + (H + grow) * Math.sin(a * DEG)];
    const sec: [number, number][] = [[0.001, 0.55]];
    for (let a = 0; a <= 90; a += 15) {
      const [r, z] = E(a);
      sec.push([r + 0.001, z]);
    }
    use("glass");
    d.push(revolve(sec, 24));
    // slim frame: 12 meridian ribs and 3 rings following the tall dome
    use(DARK);
    for (let k = 0; k < 12; k++) {
      const t = (k * 2 * Math.PI) / 12;
      for (let a = 0; a < 90; a += 15) {
        const p = (aa: number): THREE.Vector3 => {
          const [r, z] = E(Math.min(90, aa), 0.02);
          return V([r * Math.cos(t), r * Math.sin(t), z]);
        };
        d.push(beamBetween(p(a), p(a + 15), 0.05 - ((a / 15 + k) % 3) * 0.008)); // thickness varies along and between ribs: joints never share a plane
      }
    }
    use(TRIM);
    [30, 55, 75].forEach((a) => {
      const [r0, z0] = E(a);
      d.push(ringBand(r0 - 0.04, r0 + 0.05, z0 - 0.03, z0 + 0.03, 24));
    });
    d.push(loftRings([circle(0.24, 0.55 + H - 0.05, 12), circle(0.24, 0.55 + H + 0.3, 12), circle(0.1, 0.55 + H + 0.45, 12)]));
    all.push(...place(d, at(Z2Y, cx, y0, 0)));
  });
  return groupOf(all, "domes");
}

// ------------------------------------------------------------------ ENTRANCE HUB (compact block on the outer end of the left sphere)

const sec8 = (a: number, b: number, c: number, x: number): P3[] =>
  ([[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]] as const).map(([z, y]) => [x, y, z] as P3);

function hubParts(): THREE.Group[] {
  const e: THREE.Object3D[] = [];
  use(HULL);
  // the body is left OPEN at the front (the gate wall closes it)
  const body = loftRings([sec8(HB.hw, HB.hh, 0.3, HB.x0), sec8(HB.hw, HB.hh, 0.3, HB.x1 + 0.2), sec8(HB.hw - 0.18, HB.hh - 0.18, 0.22, HB.x1)], true, false);
  body.geometry.userData.open = true;
  e.push(body);
  // a collar where the hub leaves the sphere and a band near the face (thin open rings: solid slabs would cut across the bays)
  use(TRIM);
  [-C - R - 0.35, HB.x1 + 0.45].forEach((x) => {
    const band = loftRings([sec8(HB.hw + 0.06, HB.hh + 0.06, 0.33, x - 0.08), sec8(HB.hw + 0.06, HB.hh + 0.06, 0.33, x + 0.08)], false, false);
    band.geometry.userData.open = true;
    e.push(band);
  });
  // windows on both sides and the top, between the collar and the band
  range(HB.x1 + 0.85, HB.x1 + 1.25, 0.2).forEach((x) => {
    ([-1, 1] as const).forEach((sd) => e.push(faceWin(0.12, 0.2, x, 0.15, sd * HB.hw, 0, sd), faceWin(0.12, 0.2, x, -0.25, sd * HB.hw, 0, sd)));
    e.push(windowPane(0.12, 0.03, 0.3, x, HB.hh, 0, 0));
  });
  const b: THREE.Object3D[] = [];
  ([-1, 1] as const).forEach((sd, i) => {
    use(DARK);
    b.push(rodBetween(V([HB.x1 + 0.65, HB.hh - 0.1, sd * 0.75]), V([HB.x1 + 0.65, HB.hh + 0.6, sd * 0.75]), 0.03, 6, true));
    use("lightRed", i ? "blinkA" : "blinkB");
    b.push(boxAt(0.13, 0.13, 0.13, HB.x1 + 0.65, HB.hh + 0.64, sd * 0.75));
  });
  return [groupOf(e, "hub"), groupOf(b, "hubBeacons")];
}

// ------------------------------------------------------------------ RADIO DISH ARRAY

function dishOn(dir: THREE.Vector3, base: THREE.Vector3, mastLen: number, rDish: number): THREE.Object3D[] {
  const d = dir.clone().normalize();
  const out: THREE.Object3D[] = [];
  const top = base.clone().addScaledVector(d, mastLen);
  use(DARK);
  out.push(rodBetween(base.clone().addScaledVector(d, -0.4), top, 0.09, 6));
  use(TRIM);
  const collar = loftRings([circle(0.2, -0.2, 10), circle(0.2, 0.0, 10)]);
  collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
  collar.position.copy(top);
  out.push(collar);
  use(HULL);
  const bowl = revolve([[0.001, 0.0], [rDish, rDish * 0.32], [rDish * 1.04, rDish * 0.28], [0.001, -0.06]], 16);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
  bowl.quaternion.copy(q);
  bowl.position.copy(top);
  out.push(bowl);
  const focus = top.clone().addScaledVector(d, rDish * 0.85);
  const f = frameAlong(d, new THREE.Vector3());
  const ex = new THREE.Vector3();
  const ey = new THREE.Vector3();
  const ez = new THREE.Vector3();
  f.extractBasis(ex, ey, ez);
  use(DARK);
  [0, 120, 240].forEach((a) => {
    const rim = top.clone().addScaledVector(d, rDish * 0.27).addScaledVector(ey, Math.cos(a * DEG) * rDish * 0.93).addScaledVector(ez, Math.sin(a * DEG) * rDish * 0.93);
    out.push(rodBetween(rim, focus, 0.03, 4, true));
  });
  use("orange");
  const horn = boxAt(0.18, 0.18, 0.18, focus.x, focus.y, focus.z);
  horn.quaternion.copy(q);
  out.push(horn);
  return out;
}
function dishParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  const cr = new THREE.Vector3(C, 0, 0);
  // a cluster of small dishes round the right sphere's outer and back side
  ([[0.3, 0.5, 0.8, 0.6], [0.7, 0.45, 0.55, 0.55], [0.9, 0.4, 0.15, 0.7], [0.9, -0.42, 0.15, 0.55], [0.65, -0.45, 0.6, 0.6], [0.25, -0.5, 0.82, 0.5], [0.0, 0.42, 0.9, 0.65], [0.5, 0.8, 0.3, 0.5]] as const).forEach(([x, y, z, rd], k) => {
    const dd = new THREE.Vector3(x, y, z).normalize();
    all.push(...dishOn(dd, cr.clone().addScaledVector(dd, R - 0.2), 0.55 + (k % 3) * 0.2, rd));
  });
  // a neat row of three under the drum
  [-1.6, 0, 1.6].forEach((x) => all.push(...dishOn(new THREE.Vector3(0, -1, 0.25), new THREE.Vector3(x, -1.95, 0.0), 0.7, 0.75)));
  return groupOf(all, "dishes");
}

// ------------------------------------------------------------------ SENSOR BOOMS

function truss(x0: number, x1: number, h = 0.2, rail = 0.08, brace = 0.04, step = 0.45): THREE.Object3D[] {
  const m: THREE.Object3D[] = [];
  const cs = [[h, h], [-h, h], [-h, -h], [h, -h]] as const;
  use(DARK);
  cs.forEach(([y, z]) => m.push(beamBetween(V([x0, y, z]), V([x1, y, z]), rail)));
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let f = 0; f < 4; f++) {
    const a = cs[f]!;
    const b = cs[(f + 1) % 4]!;
    for (let i = 0; i < n; i++) {
      const xa = x0 + ((x1 - x0) * i) / n;
      const xb = x0 + ((x1 - x0) * (i + 1)) / n;
      const p = i % 2 ? [a, b] : [b, a];
      m.push(rodBetween(V([xa, p[0]![0], p[0]![1]]), V([xb, p[1]![0], p[1]![1]]), brace / 2, 4, true));
    }
  }
  return m;
}
function boom(base: THREE.Vector3, dir: THREE.Vector3, len: number): THREE.Object3D[] {
  const M = frameAlong(dir, base);
  const b = truss(-0.4, len);
  use(HULL);
  const pod = loftRings([hexRing(0.2, 0), hexRing(0.38, 0.2), hexRing(0.38, 0.9), hexRing(0.2, 1.1)]);
  pod.applyMatrix4(at(Z2X, len - 0.15, 0, 0));
  b.push(pod);
  use(DARK);
  ([[0.3, 0.9], [-0.3, 0.7], [0, 1.2]] as const).forEach(([y, l], k) => {
    b.push(rodBetween(V([len + 0.6, y * 0.5, k ? -0.15 : 0.15]), V([len + 0.6 + l * 0.5, y, k ? -0.35 : 0.35]), 0.025, 4));
    use("orange");
    b.push(boxAt(0.1, 0.1, 0.1, len + 0.6 + l * 0.5, y, k ? -0.35 : 0.35));
    use(DARK);
  });
  b.push(rodBetween(V([len + 0.95, 0, 0]), V([len + 1.8, 0, 0]), 0.03, 4));
  use("orange");
  b.push(boxAt(0.14, 0.14, 0.14, len + 1.8, 0, 0));
  return place(b, M);
}
function boomParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  all.push(...boom(new THREE.Vector3(-C - 0.9, R - 0.6, 1.0), new THREE.Vector3(-0.5, 0.85, 0.45), 3.8));
  all.push(...boom(new THREE.Vector3(-C - 0.6, -R + 0.4, 0.6), new THREE.Vector3(-0.25, -1, 0.3), 3.4));
  all.push(...boom(new THREE.Vector3(C + 1.2, R - 0.5, -1.0), new THREE.Vector3(0.45, 0.9, -0.35), 3.6));
  return groupOf(all, "booms");
}

function beaconParts(): THREE.Group {
  const b: THREE.Object3D[] = [];
  use(DARK);
  b.push(rodBetween(V([0, 2.0, 0]), V([0, 3.0, 0]), 0.04, 6, true));
  use("lightRed", "blinkA");
  b.push(boxAt(0.18, 0.18, 0.18, 0, 3.05, 0));
  ([-1, 1] as const).forEach((s, i) => {
    use(DARK);
    b.push(rodBetween(V([s * (C + 2.3), -2.2, -0.6]), V([s * (C + 2.8), -2.9, -0.9]), 0.04, 6));
    use("lightRed", i ? "blinkA" : "blinkB");
    b.push(boxAt(0.16, 0.16, 0.16, s * (C + 2.8), -2.9, -0.9));
  });
  return groupOf(b, "beacons");
}

// ------------------------------------------------------------------ the whole station

/** Where the three gates sit (game units, in the hub's front face, centred on the hub axis). Large low in the middle, Medium upper left, Small upper right. */
export const DB_GATES: GatePlacement[] = [
  { cls: "Large", cx: 0, cy: -7.25 },
  { cls: "Medium", cx: -12, cy: 13.25 },
  { cls: "Small", cx: 13.5, cy: 10.5 },
];

/** A kit that turns everything by a quarter turn as it is added (gates and bays are built facing -Z, the design docks on -X). */
const TURN = new THREE.Matrix4().makeRotationY(Math.PI / 2);
class TurnedKit extends ModelKit {
  override add(name: string, geometry: THREE.BufferGeometry, color: ColorName, o: PartOptions = {}): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    const m = new THREE.Matrix4();
    if (o.q) m.makeRotationFromQuaternion(o.q);
    else {
      const r = o.rot ?? [0, 0, 0];
      m.makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2], "XYZ"));
    }
    const p = o.at ?? [0, 0, 0];
    m.setPosition(p[0], p[1], p[2]);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(TURN, m));
    geometry.dispose();
    return super.add(name, g, color, { layer: o.layer });
  }
  override anchor(name: string, pos: readonly [number, number, number], dir: readonly [number, number, number] = [0, 0, -1]): this {
    const p = new THREE.Vector3(...pos).applyMatrix4(TURN);
    const d = new THREE.Vector3(...dir).transformDirection(TURN);
    const r = (v: number): number => Math.round(v * 1e6) / 1e6 + 0; // no 1e-16 dust, no -0
    return super.anchor(name, [r(p.x), r(p.y), r(p.z)], [r(d.x), r(d.y), r(d.z)]);
  }
}

/** The station's parts in the DOCK frame (hub facing -Z, game size). */
export function doubleBubbleRoot(): THREE.Group {
  setWindowColor("window");
  const outer = new THREE.Group();
  outer.add(sphereParts(), drumParts(), domeParts(), ...hubParts(), dishParts(), boomParts(), beaconParts());
  outer.rotation.y = -Math.PI / 2; // concept x (the hub side) becomes -z
  outer.scale.setScalar(DB_SCALE);
  outer.updateMatrixWorld(true);
  return outer;
}

export function buildDoubleBubble(o: BuildOptions = {}): AssetModel {
  const scheme = DOUBLE_BUBBLE_SCHEMES[o.variant ?? 0] ?? DOUBLE_BUBBLE_SCHEMES[0]!;
  const k = new TurnedKit({ recolour: scheme.recolour });
  bakeMerged(k, doubleBubbleRoot());

  // The hub's front face: a bevelled wall with the three gate doors cut out (dock frame: facing -Z, then turned with everything).
  const S = DB_SCALE;
  const z0 = HB.x1 * S;
  const a = (HB.hw - 0.18) * S + 0.08; // 0.08 wider than the hub's front ring so there is no hairline crack between plate and skin
  const b = (HB.hh - 0.18) * S + 0.08;
  const c = 0.22 * S;
  const outline: [number, number][] = ([[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]] as const).map(([x, y]) => [x, y]);
  const doors = DB_GATES.map((g) => {
    const d = doorOf(g);
    return rect(d.cx, d.cy, d.w, d.h);
  });
  k.add("hub front wall", plateWithHoles(outline, doors, z0, -1), HULL);
  for (const g of DB_GATES) buildGate(k, z0, g, { floor: TRIM, wall: DARK, frame: ACCENT, strip: "cyan", mark: "yellow" });

  k.anchor("beacon", [0, 3.05 * S + 1, 0], [0, 1, 0]);
  const model = k.finish();
  model.update(0);
  return model;
}
