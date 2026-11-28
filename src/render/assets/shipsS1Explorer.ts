// POCKET ROCKET (Explorer, small), stage S1 of the ship rebuild (Agent 8). Same shapes as Agent 9's approved concept
// (docs/concepts/ship-architect/explorer-1/): a chunky faceted arrowhead lifting body with thick cranked wings, hexagonal
// engine bulges that are part of the hull, a faceted canopy and tall wing-tip plates (no tail). It must never look like a
// real jet. Nose points to -Z, up is +Y, the parking point is between the landing feet.

import * as THREE from "three";
import { bake, lowestPoint, paint, Placement } from "./conceptPort";
import { ModelKit, type ColorName } from "./kit";
import { liveryRecolour } from "./liveries";
import type { AssetModel, BuildOptions } from "./types";
import { group, HALF_PI, named, strut } from "./shipsS1";

type P3 = [number, number, number];
type Ring = P3[];

const LEN = 0.72; // the whole ship (except the legs) is squashed to 72% along Z, as in the concept
const Y0 = -0.02;
const MIRROR = [1, -1];
const V = (a: readonly number[]): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);

function polyMesh(positions: number[], color: ColorName, o: { twoSided?: boolean; outwardFrom?: [number, number, number] } = {}): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  return new THREE.Mesh(geo, paint(color, o));
}

/** Splits a quad (a, b, c, d) into two triangles along its SHORTER diagonal. The rule does not depend on left or
 *  right, so a mirrored piece gets exactly the mirrored triangles (a fixed corner order made left and right differ). */
function splitQuad(a: P3, b: P3, c: P3, d: P3): P3[][] {
  const ac = V(a).distanceTo(V(c));
  const bd = V(b).distanceTo(V(d));
  return bd < ac - 1e-9 ? [[a, b, d], [b, c, d]] : [[a, b, c], [a, c, d]];
}

/**
 * A closed loft through rings of points, both ends capped with a fan. Every face is turned the right way round here:
 * the sides by the sign of their volume, each end cap away from the other end (the concept drew everything two-sided,
 * which hid caps that faced inwards, so they showed as invisible planes in the game).
 */
function loftRings(rings: Ring[], color: ColorName): THREE.Mesh {
  const n = rings[0]!.length;
  const sides: P3[][] = [];
  for (let r = 0; r < rings.length - 1; r++)
    for (let i = 0; i < n; i++) {
      const a = rings[r]![i]!;
      const b = rings[r]![(i + 1) % n]!;
      const c = rings[r + 1]![(i + 1) % n]!;
      const d = rings[r + 1]![i]!;
      sides.push(...splitQuad(a, b, c, d));
    }
  const centreOf = (ring: Ring): THREE.Vector3 => ring.reduce((s, p) => s.add(V(p)), new THREE.Vector3()).multiplyScalar(1 / n);
  const first = centreOf(rings[0]!);
  const last = centreOf(rings[rings.length - 1]!);
  const mid = first.clone().add(last).multiplyScalar(0.5);
  let volume = 0;
  for (const [a, b, c] of sides) volume += V(a!).sub(mid).dot(V(b!).sub(mid).cross(V(c!).sub(mid)));
  const flip = volume < 0;
  const pos: number[] = [];
  const tri = (a: P3, b: P3, c: P3): void => void pos.push(...(flip ? [...a, ...c, ...b] : [...a, ...b, ...c]));
  for (const [a, b, c] of sides) tri(a!, b!, c!);
  const cap = (ring: Ring, centre: THREE.Vector3, away: THREE.Vector3): void => {
    for (let i = 0; i < n; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % n]!;
      const normal = V(a).sub(centre).cross(V(b).sub(centre));
      if (normal.dot(centre.clone().sub(away)) >= 0) pos.push(...centre.toArray(), ...a, ...b);
      else pos.push(...centre.toArray(), ...b, ...a);
    }
  };
  cap(rings[0]!, first, last);
  cap(rings[rings.length - 1]!, last, first);
  return polyMesh(pos, color);
}

function beamBetween(p0: THREE.Vector3, p1: THREE.Vector3, sx: number, sz: number, color: ColorName): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, dir.length(), sz), paint(color));
  m.position.copy(p0).add(p1).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

function lathe(profile: [number, number][], x: number, y: number, segs: number, color: ColorName): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, t]) => new THREE.Vector2(r, t)), segs), paint(color, { twoSided: true }));
  m.rotation.x = HALF_PI;
  m.position.set(x, y, 0);
  return m;
}

// ---- the faceted arrowhead body: 12 corners per cross-section, flat facets between them.
interface Sec { z: number; w: number; t1: number; t2: number; b1: number; b2: number }
const BODY: Sec[] = [
  { z: -1.75, w: 0.0, t1: 0.0, t2: 0.0, b1: 0.0, b2: 0.0 },
  { z: -1.5, w: 0.07, t1: 0.048, t2: 0.08, b1: 0.032, b2: 0.048 },
  { z: -1.0, w: 0.2, t1: 0.112, t2: 0.192, b1: 0.064, b2: 0.096 },
  { z: -0.5, w: 0.34, t1: 0.128, t2: 0.272, b1: 0.08, b2: 0.128 },
  { z: 0.0, w: 0.5, t1: 0.128, t2: 0.304, b1: 0.08, b2: 0.144 },
  { z: 0.5, w: 0.62, t1: 0.112, t2: 0.288, b1: 0.08, b2: 0.144 },
  { z: 0.9, w: 0.6, t1: 0.096, t2: 0.256, b1: 0.072, b2: 0.128 },
  { z: 1.3, w: 0.48, t1: 0.08, t2: 0.208, b1: 0.064, b2: 0.112 },
];
function bodyAt(z: number): Sec {
  for (let i = 0; i < BODY.length - 1; i++) {
    const a = BODY[i]!;
    const b = BODY[i + 1]!;
    if (z >= a.z && z <= b.z) {
      const t = (z - a.z) / (b.z - a.z);
      const L = (k: "w" | "t1" | "t2" | "b1" | "b2"): number => a[k] + t * (b[k] - a[k]);
      return { z, w: L("w"), t1: L("t1"), t2: L("t2"), b1: L("b1"), b2: L("b2") };
    }
  }
  return { ...(z < BODY[0]!.z ? BODY[0]! : BODY[BODY.length - 1]!), z };
}
const edgeHalf = (s: Sec): number => Math.min(0.09, s.w * 0.25);
function bodyRing(s: Sec): Ring {
  const e = edgeHalf(s);
  const w = s.w;
  return ([
    [w, Y0 - e], [w, Y0 + e], [0.6 * w, Y0 + s.t1], [0.2 * w, Y0 + s.t2], [-0.2 * w, Y0 + s.t2], [-0.6 * w, Y0 + s.t1],
    [-w, Y0 + e], [-w, Y0 - e], [-0.55 * w, Y0 - s.b1], [-0.15 * w, Y0 - s.b2], [0.15 * w, Y0 - s.b2], [0.55 * w, Y0 - s.b1],
  ] as [number, number][]).map(([x, y]) => [x, y, s.z] as P3);
}
function topY(x: number, z: number): number {
  const s = bodyAt(z);
  const ax = Math.abs(x);
  const w = s.w || 1e-6;
  const e = edgeHalf(s);
  if (ax <= 0.2 * w) return Y0 + s.t2;
  if (ax <= 0.6 * w) return Y0 + s.t2 + ((ax - 0.2 * w) / (0.4 * w)) * (s.t1 - s.t2);
  return Y0 + s.t1 + ((Math.min(ax, w) - 0.6 * w) / (0.4 * w)) * (e - s.t1);
}
function bottomY(x: number, z: number): number {
  const s = bodyAt(z);
  const ax = Math.abs(x);
  const w = s.w || 1e-6;
  const e = edgeHalf(s);
  if (ax <= 0.15 * w) return Y0 - s.b2;
  if (ax <= 0.55 * w) return Y0 - s.b2 + ((ax - 0.15 * w) / (0.4 * w)) * (s.b2 - s.b1);
  return Y0 - s.b1 + ((Math.min(ax, w) - 0.55 * w) / (0.45 * w)) * (s.b1 - e);
}

// ---- hexagonal engine bulges
const HEX: [number, number][] = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)] as [number, number];
});
const hexRing = (cx: number, cy: number, rx: number, ry: number, z: number): Ring => HEX.map(([ux, uy]) => [cx + ux * rx, cy + uy * ry, z] as P3);

/** One bulge: its body, a stepped hex nozzle (dark), a hex band and a glowing core inside the recess. */
function hexBulge(cx: number, cy: number, st: [number, number, number][], nz: number, scale: number): THREE.Mesh[] {
  const meshes = [loftRings(st.map(([z, rx, ry]) => hexRing(cx, cy, rx, ry, z)), "paintGrey")];
  const [z0, rx0, ry0] = st[st.length - 1]!;
  const s = scale;
  meshes.push(loftRings([
    hexRing(cx, cy, rx0 * 0.98, ry0 * 0.98, z0 - 0.02),
    hexRing(cx, cy, rx0 * 1.14, ry0 * 1.14, z0 + 0.05 * s),
    hexRing(cx, cy, rx0 * 1.06, ry0 * 1.06, z0 + 0.11 * s),
    hexRing(cx, cy, rx0 * 0.78, ry0 * 0.78, z0 + 0.11 * s),
    hexRing(cx, cy, rx0 * 0.72, ry0 * 0.72, z0 + 0.04 * s),
    hexRing(cx, cy, rx0 * 0.25, ry0 * 0.25, z0 + 0.08 * s),
  ], "metalDark"));
  meshes.push(loftRings([hexRing(cx, cy, rx0 * 1.06, ry0 * 1.06, nz - 0.025), hexRing(cx, cy, rx0 * 1.06, ry0 * 1.06, nz + 0.025)], "metalDark"));
  const core = new THREE.Mesh(new THREE.CircleGeometry(rx0 * 0.42, 6), paint("engine", { layer: "glow" }));
  core.scale.y = ry0 / rx0;
  core.position.set(cx, cy, z0 + 0.065 * s);
  meshes.push(core);
  return meshes;
}

// ---- wings
const WING_SECTION: [number, number][] = [[0.12, 0.8], [0.4, 1.0], [0.75, 0.7]];
const CRANK_X = 0.8;
const TIP_X = 1.15;

interface PanelSpec {
  rootAt: (z: number) => [number, number];
  dir: [number, number];
  nrm: [number, number];
  rootLE: number; rootChord: number; tipLE: number; tipChord: number; span: number; thickRoot: number; thickTip: number;
}
function panel(p: PanelSpec, color: ColorName, N = 4): THREE.Mesh {
  const rings: Ring[] = [];
  for (let k = 0; k <= N; k++) {
    const s = k / N;
    const le = p.rootLE + (p.tipLE - p.rootLE) * s;
    const ch = p.rootChord + (p.tipChord - p.rootChord) * s;
    const halfT = (p.thickRoot + (p.thickTip - p.thickRoot) * s) / 2;
    const at = (f: number, side: number, rel: number): P3 => {
      const [rx, ry] = p.rootAt(p.rootLE + f * p.rootChord);
      return [rx + p.dir[0] * p.span * s + p.nrm[0] * side * halfT * rel, ry + p.dir[1] * p.span * s + p.nrm[1] * side * halfT * rel, le + f * ch];
    };
    const ring: Ring = [at(0, 0, 0)];
    WING_SECTION.forEach(([f, rel]) => ring.push(at(f, 1, rel)));
    ring.push(at(1, 0, 0));
    [...WING_SECTION].reverse().forEach(([f, rel]) => ring.push(at(f, -1, rel)));
    rings.push(ring);
  }
  return loftRings(rings, color);
}
function innerPanel(sx: number): THREE.Mesh {
  const N = 5;
  const rings: Ring[] = [];
  for (let k = 0; k <= N; k++) {
    const s = k / N;
    const le = -0.15 + 0.4 * s;
    const ch = 1.0 - 0.4 * s;
    const halfT = (0.18 - 0.03 * s) / 2;
    const at = (f: number, side: number, rel: number): P3 => {
      const z = le + f * ch;
      const rootX = bodyAt(-0.15 + f * 1.0).w - 0.03;
      return [sx * (rootX + (CRANK_X - rootX) * s), Y0 + side * halfT * rel, z];
    };
    const ring: Ring = [at(0, 0, 0)];
    WING_SECTION.forEach(([f, rel]) => ring.push(at(f, 1, rel)));
    ring.push(at(1, 0, 0));
    [...WING_SECTION].reverse().forEach(([f, rel]) => ring.push(at(f, -1, rel)));
    rings.push(ring);
  }
  return loftRings(rings, "paintGrey");
}

// ---- canopy
const CANOPY: [number, number, number][] = [[-1.04, 0.045, 0.035], [-0.92, 0.09, 0.07], [-0.66, 0.12, 0.11], [-0.4, 0.125, 0.11], [-0.2, 0.11, 0.07], [-0.04, 0.05, 0.02]];
const ARCH: [number, number][] = [[1, 0], [0.85, 0.55], [0.4, 1], [-0.4, 1], [-0.85, 0.55], [-1, 0]];

/** The real height of the hull's top skin at (x, z), read from the hull's own triangles (not a formula), so the canopy
 *  can sit exactly on it. */
const HULL_TRIS: [P3, P3, P3][] = (() => {
  const rings = BODY.map(bodyRing);
  const out: [P3, P3, P3][] = [];
  for (let r = 0; r < rings.length - 1; r++)
    for (let i = 0; i < 12; i++) {
      const a = rings[r]![i]!;
      const b = rings[r]![(i + 1) % 12]!;
      const c = rings[r + 1]![(i + 1) % 12]!;
      const d = rings[r + 1]![i]!;
      out.push(...(splitQuad(a, b, c, d) as [P3, P3, P3][]));
    }
  return out;
})();
function hullHeightAt(x: number, z: number): number {
  let best = -Infinity;
  for (const [a, b, c] of HULL_TRIS) {
    const den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(den) < 1e-12) continue;
    const l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / den;
    const l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / den;
    const l3 = 1 - l1 - l2;
    if (l1 < -1e-9 || l2 < -1e-9 || l3 < -1e-9) continue;
    best = Math.max(best, l1 * a[1] + l2 * b[1] + l3 * c[1]);
  }
  return Number.isFinite(best) ? best : Y0;
}

/** Canopy cross-sections: the 6 keyframes, plus extra rows (every 0.07 and at the hull's own section lines) so the glass
 *  and its base follow every crease of the hull skin. */
const CANOPY_ROWS: [number, number, number][] = (() => {
  const zs = new Set<number>(CANOPY.map((c) => c[0]));
  for (let z = -1.04; z <= -0.04 + 1e-9; z += 0.07) zs.add(Math.round(z * 1000) / 1000);
  for (const st of BODY) if (st.z > -1.04 && st.z < -0.04) zs.add(st.z);
  return [...zs].sort((a, b) => a - b).map((z) => {
    let i = 0;
    while (i < CANOPY.length - 2 && z > CANOPY[i + 1]![0]) i++;
    const a = CANOPY[i]!;
    const b = CANOPY[i + 1]!;
    const t = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])));
    return [z, a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])] as [number, number, number];
  });
})();
/** A point of the canopy: its feet sit 0.005 inside the hull skin (the real skin), the arch rises ch above it. */
const canopyPt = (z: number, cw: number, ch: number, [ax, ay]: [number, number]): P3 => {
  const x = cw * ax;
  return [x, hullHeightAt(x, z) - 0.005 + ch * ay, z];
};

// ---- legs
const FOOT_Y = -0.34;
function makeLeg(top: THREE.Vector3, foot: THREE.Vector3): THREE.Mesh[] {
  const knee = top.clone().lerp(foot, 0.5).add(V([0, 0, -0.03]));
  const kj = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 8), paint("paintGrey"));
  kj.position.copy(knee);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 6), paint("underside"));
  pad.position.set(foot.x, FOOT_Y - 0.015, foot.z);
  return [
    strut(top, knee, 0.033, "metalDark"),
    strut(knee, foot, 0.027, "metalDark"),
    strut(top.clone().add(V([0, 0, 0.05])), knee.clone().add(V([0, 0.02, 0.025])), 0.012, "metalDark", 6),
    kj,
    pad,
  ];
}

const ROCKET_SCALE = 1.5; // the concept is 2.4 wide, so the game ship is 3.6 across
const SIDE_BULGE = { cx: 0.3, cy: 0.14 };
const SPINE_TOP = (z: number): number => Y0 + bodyAt(z).t2;

export function buildPocketRocket(o: BuildOptions = {}): AssetModel {
  const k = new ModelKit({ recolour: liveryRecolour("explorer-pocket-rocket", o.livery) });
  const root = new THREE.Group();

  // Hull.
  root.add(named("hull", loftRings(BODY.map(bodyRing), "paintWhite")));

  // Engine bulges: 2 on the upper body and one on the spine.
  const engines: THREE.Object3D[] = [];
  for (const sx of MIRROR) {
    engines.push(...hexBulge(sx * SIDE_BULGE.cx, SIDE_BULGE.cy, [[-0.35, 0.03, 0.03], [-0.05, 0.1, 0.1], [0.3, 0.13, 0.125], [1.2, 0.13, 0.125], [1.42, 0.12, 0.115]], 1.0, 1));
    engines.push(beamBetween(V([sx * 0.43, 0.13, 0.35]), V([sx * 0.43, 0.13, 1.18]), 0.025, 0.012, "paintGrey"));
  }
  engines.push(...hexBulge(0, SPINE_TOP(0.6) - 0.01, [[-0.1, 0.03, 0.02], [0.2, 0.08, 0.06], [1.1, 0.085, 0.065], [1.38, 0.075, 0.058]], 0.95, 0.7));
  root.add(group("engines", engines));

  // Wings and tip plates (the plates carry the company colour).
  const wings: THREE.Object3D[] = [];
  for (const sx of MIRROR) {
    wings.push(innerPanel(sx));
    wings.push(panel({ rootAt: () => [sx * (CRANK_X - 0.01), Y0], dir: [sx, 0], nrm: [0, 1], rootLE: 0.25, rootChord: 0.48, tipLE: 0.66, tipChord: 0.18, span: TIP_X - CRANK_X + 0.01, thickRoot: 0.15, thickTip: 0.09 }, "paintGrey"));
    wings.push(beamBetween(V([sx * 0.62, Y0 + 0.055, 0.06]), V([sx * (CRANK_X - 0.02), Y0 + 0.05, 0.3]), 0.035, 0.02, "metalDark"));
  }
  root.add(group("wings", wings));
  root.add(group("tipPlates", MIRROR.map((sx) => panel({ rootAt: () => [sx * (TIP_X + 0.02), Y0 - 0.15], dir: [0, 1], nrm: [1, 0], rootLE: 0.52, rootChord: 0.42, tipLE: 0.76, tipChord: 0.2, span: 0.4, thickRoot: 0.07, thickTip: 0.045 }, "orange"))));

  // Canopy: dark glass skin sitting exactly on the hull skin, thin frame bars lying on the glass, a thin rim on the hull
  // where the glass ends, and the open back end closed by a glass panel.
  const canopy: THREE.Mesh[] = [];
  const rows = CANOPY_ROWS.map(([z, cw, ch]) => ARCH.map((a) => canopyPt(z, cw, ch, a)));
  // Every glass triangle is turned to face away from the canopy's own middle line (a point on the hull under it at the
  // same z), so none can face inward, wherever it is on the canopy.
  const skin: number[] = [];
  const glassTri = (a: P3, b: P3, c: P3, inside: THREE.Vector3): void => {
    const normal = V(b).sub(V(a)).cross(V(c).sub(V(a)));
    const centre = V(a).add(V(b)).add(V(c)).divideScalar(3);
    if (normal.dot(centre.sub(inside)) >= 0) skin.push(...a, ...b, ...c);
    else skin.push(...a, ...c, ...b);
  };
  for (let r = 0; r < rows.length - 1; r++)
    for (let i = 0; i < ARCH.length - 1; i++) {
      const a = rows[r]![i]!;
      const b = rows[r]![i + 1]!;
      const c = rows[r + 1]![i + 1]!;
      const d = rows[r + 1]![i]!;
      const z = (a[2] + c[2]) / 2;
      const inside = new THREE.Vector3(0, hullHeightAt(0, z) - 0.02, z);
      for (const [p0, p1, p2] of splitQuad(a, b, c, d)) glassTri(p0!, p1!, p2!, inside);
    }
  {
    // Back end: a fan across the last arch, down to its two feet (closes the glass so the hull is not seen through it).
    const last = rows[rows.length - 1]!;
    const centre: P3 = [0, (last[0]![1] + last[last.length - 1]![1]) / 2 - 0.004, last[0]![2]];
    const inside = new THREE.Vector3(0, centre[1], centre[2] - 0.2);
    for (let i = 0; i < last.length - 1; i++) glassTri(centre, last[i]!, last[i + 1]!, inside);
    glassTri(centre, last[last.length - 1]!, last[0]!, inside);
  }
  {
    // Front end: the same kind of fan across the first arch (closes the glass at the nose end).
    const first = rows[0]!;
    const centre: P3 = [0, (first[0]![1] + first[first.length - 1]![1]) / 2 - 0.004, first[0]![2]];
    const inside = new THREE.Vector3(0, centre[1], centre[2] + 0.2);
    for (let i = 0; i < first.length - 1; i++) glassTri(centre, first[i]!, first[i + 1]!, inside);
    glassTri(centre, first[first.length - 1]!, first[0]!, inside);
  }
  const skinMesh = polyMesh(skin, "glassDark");
  canopy.push(skinMesh);
  const barRows = CANOPY.map((c) => CANOPY_ROWS.findIndex((rw) => rw[0] === c[0]));
  ARCH.forEach((_, i) => {
    if (i === 0 || i === ARCH.length - 1) return;
    for (let k = 0; k < barRows.length - 1; k++) {
      // One bar per keyframe gap, following the glass at every row in between.
      for (let r = barRows[k]!; r < barRows[k + 1]!; r++) canopy.push(strut(V(rows[r]![i]!), V(rows[r + 1]![i]!), 0.008, "metalDark", 6));
    }
  });
  for (const k of [2, 3]) {
    const r = barRows[k]!;
    for (let i = 1; i < ARCH.length - 2; i++) canopy.push(strut(V(rows[r]![i]!), V(rows[r]![i + 1]!), 0.008, "metalDark", 6));
  }
  {
    // The rim lies on the hull all round the glass: right feet front to back, across the back, left feet back to front.
    const onHull = (p: P3): P3 => [p[0], hullHeightAt(p[0], p[2]) + 0.002, p[2]];
    const loop: P3[] = [];
    rows.forEach((row) => loop.push(onHull(row[0]!)));
    const last = rows[rows.length - 1]!;
    for (let i = 1; i < ARCH.length - 1; i++) loop.push(last[i]!);
    [...rows].reverse().forEach((row) => loop.push(onHull(row[ARCH.length - 1]!)));
    const firstRow = rows[0]!;
    for (let i = ARCH.length - 2; i >= 1; i--) loop.push(firstRow[i]!);
    for (let i = 0; i < loop.length; i++) {
      const p0 = V(loop[i]!);
      const p1 = V(loop[(i + 1) % loop.length]!);
      if (p0.distanceTo(p1) > 1e-4) canopy.push(strut(p0, p1, 0.011, "metalDark", 6));
    }
  }
  root.add(group("canopy", canopy));

  // Explorer kit: sensor rods on the tip plates, a long nose probe, a chin sensor and a belly camera pod.
  const kit: THREE.Mesh[] = [];
  for (const sx of MIRROR) {
    const x = sx * (TIP_X + 0.04);
    const y = Y0 + 0.06;
    kit.push(strut(V([x, y, 0.62]), V([x, y, 0.08]), 0.011, "metalDark", 8));
    kit.push(lathe([[0, 0.02], [0.022, 0.05], [0.022, 0.1], [0.014, 0.12], [0, 0.12]], x, y, 10, "metalDark"));
    kit.push(lathe([[0, 0.5], [0.026, 0.52], [0.026, 0.66], [0, 0.68]], x, y, 8, "metalDark"));
  }
  kit.push(strut(V([0, Y0, -1.55]), V([0, Y0, -2.12]), 0.01, "paintGrey", 8));
  for (const z of [-1.8, -1.95]) kit.push(lathe([[0, z - 0.012], [0.02, z - 0.012], [0.02, z + 0.012], [0, z + 0.012]], 0, Y0, 6, "metalDark"));
  kit.push(loftRings([hexRing(0, bottomY(0, -1.1) + 0.005, 0.0, 0.0, -1.22), hexRing(0, bottomY(0, -1.1) + 0.005, 0.05, 0.03, -1.12), hexRing(0, bottomY(0, -1.0) + 0.01, 0.05, 0.03, -0.98)], "metalDark"));
  {
    const podY = bottomY(0, -0.1) - 0.045;
    kit.push(loftRings([
      hexRing(0, podY, 0.0, 0.0, -0.4), hexRing(0, podY, 0.05, 0.045, -0.37), hexRing(0, podY, 0.072, 0.065, -0.28),
      hexRing(0, podY, 0.072, 0.065, 0.1), hexRing(0, podY, 0.04, 0.035, 0.22), hexRing(0, podY, 0.0, 0.0, 0.26),
    ], "paintGrey"));
    kit.push(lathe([[0, -0.42], [0.032, -0.415], [0.032, -0.385], [0, -0.385]], 0, podY, 14, "glassDark"));
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.26), paint("metalDark"));
    pylon.position.set(0, podY + 0.05, -0.07);
    kit.push(pylon);
  }
  root.add(group("explorerKit", kit));

  // Hull details: raised trim lines along the chines and spine, vent slats, two antennas and nose plugs.
  const details: THREE.Mesh[] = [];
  const trimAlong = (fx: number, key: "t1" | "t2", z0: number, z1: number, r: number): void => {
    const pts: P3[] = Array.from({ length: 9 }, (_, i) => {
      const z = z0 + ((z1 - z0) * i) / 8;
      const s = bodyAt(z);
      return [fx * s.w, Y0 + s[key], z] as P3;
    });
    for (let i = 0; i < pts.length - 1; i++) details.push(strut(V(pts[i]!), V(pts[i + 1]!), r, "paintGrey", 6));
  };
  for (const sx of MIRROR) {
    trimAlong(sx * 0.6, "t1", -1.45, 1.28, 0.007);
    trimAlong(sx * 0.2, "t2", -0.02, 1.28, 0.006);
    const s = bodyAt(0.65);
    const slope = Math.atan2(s.t1 - edgeHalf(s), 0.4 * s.w);
    for (let i = 0; i < 4; i++) {
      const x = sx * (0.66 * s.w + i * 0.035);
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.01, 0.2), paint("metalDark"));
      slat.position.set(x, topY(x, 0.65) + 0.004, 0.65);
      slat.rotation.z = sx * -slope;
      details.push(slat);
    }
    const z = -1.2;
    const x = sx * 0.09;
    details.push(loftRings([hexRing(x, topY(x, z) - 0.006, 0.022, 0.012, z - 0.01), hexRing(x, topY(x, z) + 0.006, 0.02, 0.01, z)], "metalDark"));
  }
  for (const [x, z, h] of [[0.06, 0.9, 0.14], [-0.06, 1.0, 0.1]] as [number, number, number][]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.007, h, 6), paint("metalDark"));
    m.position.set(x, SPINE_TOP(z) + 0.07 + h / 2 - 0.02, z);
    details.push(m);
  }
  root.add(group("hullDetails", details));

  // The whole ship is squashed to 72% along Z (the concept did the same); the legs are added after, at squashed places.
  root.children.forEach((c) => c.scale.set(1, 1, LEN));
  const legs = [
    ...makeLeg(V([0, -0.06, -0.9 * LEN]), V([0, FOOT_Y, -0.95 * LEN])),
    ...MIRROR.flatMap((sx) => makeLeg(V([sx * 0.4, -0.05, 0.55 * LEN]), V([sx * 0.5, FOOT_Y, 0.6 * LEN]))),
  ];
  root.add(group("legs", legs));

  const place = new Placement(ROCKET_SCALE, lowestPoint(root), (-0.95 * LEN + 0.6 * LEN) / 2);
  place.apply(root);
  bake(k, root);

  // Nav lights on the top of the wing-tip plates: red left, green right (they blink in turn).
  for (const sx of MIRROR) {
    const at = place.at(sx * (TIP_X + 0.02), Y0 + 0.24, 0.62 * LEN);
    const size = place.len(0.07);
    k.box(sx > 0 ? "nav light right" : "nav light left", size, size, size, sx > 0 ? "lightGreen" : "lightRed", { at, layer: sx > 0 ? "blinkB" : "blinkA" });
  }

  // Flames: from the 3 nozzles (the kit wants one common exit z, so the dorsal one starts at the side nozzles' z).
  const exitZ = place.at(0, 0, 1.53 * LEN)[2];
  const dorsalY = SPINE_TOP(0.6) - 0.01;
  const nozzles: [number, number, number][] = [[-SIDE_BULGE.cx, SIDE_BULGE.cy, 0.09], [SIDE_BULGE.cx, SIDE_BULGE.cy, 0.09], [0, dorsalY, 0.06]];
  for (const [x, y, r] of nozzles) {
    const at = place.at(x, y, 0);
    k.cone(`flame ${x},${y}`, place.len(r), place.len(0.7), 6, "engine", { at: [at[0], at[1], exitZ + place.len(0.35)], rot: [HALF_PI, 0, 0], layer: "flame" });
  }
  k.flameOrigin([0, place.at(0, SIDE_BULGE.cy, 0)[1], exitZ]);

  k.anchor("parking", [0, 0, 0])
    .anchor("eye", place.at(0, topY(0, -0.6) + 0.07, -0.6 * LEN))
    .anchor("nose", place.at(0, Y0, -2.12 * LEN))
    .anchor("engine1", [place.at(-SIDE_BULGE.cx, 0, 0)[0], place.at(0, SIDE_BULGE.cy, 0)[1], exitZ], [0, 0, 1])
    .anchor("engine2", [place.at(SIDE_BULGE.cx, 0, 0)[0], place.at(0, SIDE_BULGE.cy, 0)[1], exitZ], [0, 0, 1])
    .anchor("engine3", [0, place.at(0, dorsalY, 0)[1], exitZ], [0, 0, 1]);
  return k.finish();
}
