// CRATE EXPECTATIONS (Cargo, small), stage S1 of the ship rebuild (Agent 8). Same shapes as Agent 9's approved concept
// (docs/concepts/ship-architect/cargo-1/): a chamfered-box delivery van with angular windshield panes, a hex front
// frame, two raised bands, a rear ramp and a 2x2 thruster block. See shipsS1.ts for the paint-zone idea.
// Nose points to -Z, up is +Y, the parking point is between the landing feet.

import * as THREE from "three";
import { bake, lowestPoint, paint, Placement } from "./conceptPort";
import { ModelKit, type ColorName } from "./kit";
import { liveryRecolour } from "./liveries";
import type { AssetModel, BuildOptions } from "./types";
import { gearLeg, group, HALF_PI, named, strut } from "./shipsS1";

type P3 = [number, number, number];
type P2 = [number, number];
interface Station { z: number; w: number; h: number; c: number; cy: number }

const ST: Station[] = [
  { z: -1.1, w: 0.3, h: 0.2, c: 0.08, cy: -0.12 },
  { z: -0.92, w: 0.44, h: 0.29, c: 0.11, cy: -0.09 },
  { z: -0.5, w: 0.5, h: 0.4, c: 0.14, cy: 0.0 },
  { z: 0.55, w: 0.5, h: 0.4, c: 0.14, cy: 0.0 },
  { z: 1.05, w: 0.5, h: 0.33, c: 0.14, cy: 0.07 },
];
const S = (i: number): Station => ST[i]!;

/** Octagon corners (a rectangle with 45 degree cut corners). */
function octa(s: Omit<Station, "z">): P2[] {
  const { w, h, c, cy } = s;
  return [[w, cy + h - c], [w - c, cy + h], [-(w - c), cy + h], [-w, cy + h - c], [-w, cy - h + c], [-(w - c), cy - h], [w - c, cy - h], [w, cy - h + c]];
}
const corner = (s: Station, k: number): P3 => {
  const p = octa(s)[k % 8]!;
  return [p[0], p[1], s.z];
};
const faceQuad = (a: number, b: number, k: number): P3[] => [corner(S(a), k), corner(S(a), k + 1), corner(S(b), k + 1), corner(S(b), k)];

const V = (a: readonly number[]): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);
const MIRROR = [1, -1];

function polyMesh(positions: number[], color: ColorName, twoSided = false): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  return new THREE.Mesh(geo, paint(color, { twoSided }));
}

interface Basis { p0: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; n: THREE.Vector3 }

function hullCentreAt(z: number): P3 {
  if (z <= S(0).z) return [0, S(0).cy, z];
  for (let i = 0; i < ST.length - 1; i++)
    if (z <= S(i + 1).z) {
      const t = (z - S(i).z) / (S(i + 1).z - S(i).z);
      return [0, S(i).cy + t * (S(i + 1).cy - S(i).cy), z];
    }
  return [0, S(ST.length - 1).cy, z];
}
type Outward = (p: THREE.Vector3) => P3;
const fromHull: Outward = (p) => hullCentreAt(p.z);

function planeBasis(pts: P3[], outwardFrom: Outward): Basis {
  const p0 = V(pts[0]!);
  const u = V(pts[1]!).sub(p0).normalize();
  let n = new THREE.Vector3();
  for (let i = 2; i < pts.length && n.lengthSq() < 1e-10; i++) n = V(pts[1]!).sub(p0).cross(V(pts[i]!).sub(p0));
  n.normalize();
  const ctr = pts.reduce((a, p) => a.add(V(p)), new THREE.Vector3()).multiplyScalar(1 / pts.length);
  if (n.dot(ctr.clone().sub(V(outwardFrom(ctr)))) < 0) n.negate();
  const v = new THREE.Vector3().crossVectors(n, u);
  return { p0, u, v, n };
}
const to2 = (B: Basis, p: P3): P2 => {
  const d = V(p).sub(B.p0);
  return [d.dot(B.u), d.dot(B.v)];
};
const to3 = (B: Basis, q: P2, lift = 0): THREE.Vector3 => B.p0.clone().addScaledVector(B.u, q[0]).addScaledVector(B.v, q[1]).addScaledVector(B.n, lift);

/** Convex counter-clockwise polygon, every edge moved inward by d. */
function insetPoly(pts: P2[], d: number): P2[] {
  const n = pts.length;
  const lines = pts.map((a, i) => {
    const b = pts[(i + 1) % n]!;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const L = Math.hypot(dx, dy);
    return { px: a[0] + (-dy / L) * d, py: a[1] + (dx / L) * d, dx, dy };
  });
  return lines.map((l1, i) => {
    const l0 = lines[(i - 1 + n) % n]!;
    const den = l0.dx * l1.dy - l0.dy * l1.dx;
    const t = ((l1.px - l0.px) * l1.dy - (l1.py - l0.py) * l1.dx) / den;
    return [l0.px + l0.dx * t, l0.py + l0.dy * t] as P2;
  });
}

interface PanelOpts { outer?: number; inner?: number; proud?: number; fill?: boolean; fillLift?: number; outwardFrom?: Outward; frame: ColorName; plate?: ColorName }

/** A frame (and optional plate) lying flush on a flat face; faces turn outward by construction. */
function planarPanel(pts3: P3[], o: PanelOpts): { meshes: THREE.Mesh[]; B: Basis } {
  const { outer = 0, inner = 0.025, proud = 0.008, fill = false, fillLift = 0.002, outwardFrom = fromHull } = o;
  const B = planeBasis(pts3, outwardFrom);
  let p2 = pts3.map((p) => to2(B, p));
  const area = p2.reduce((a, p, i) => {
    const q = p2[(i + 1) % p2.length]!;
    return a + p[0] * q[1] - q[0] * p[1];
  }, 0);
  if (area < 0) p2 = p2.reverse();
  const oo = insetPoly(p2, outer);
  const ii = insetPoly(p2, inner);
  const n = oo.length;
  const pos: number[] = [];
  const push = (...qs: THREE.Vector3[]): void => qs.forEach((q) => pos.push(q.x, q.y, q.z));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const oT0 = to3(B, oo[i]!, proud), oT1 = to3(B, oo[j]!, proud), iT0 = to3(B, ii[i]!, proud), iT1 = to3(B, ii[j]!, proud);
    const oB0 = to3(B, oo[i]!, -proud), oB1 = to3(B, oo[j]!, -proud), iB0 = to3(B, ii[i]!, -proud), iB1 = to3(B, ii[j]!, -proud);
    push(oT0, oT1, iT1, oT0, iT1, iT0);
    push(oB0, oB1, oT1, oB0, oT1, oT0);
    push(iT0, iT1, iB1, iT0, iB1, iB0);
  }
  const meshes = [polyMesh(pos, o.frame)];
  if (fill) {
    const g: number[] = [];
    const c = ii.reduce((a, q) => [a[0] + q[0] / n, a[1] + q[1] / n], [0, 0]) as P2;
    // The plate is a thin closed slab (top face out, a hidden underside the other way round), so it is a solid part.
    for (let i = 0; i < n; i++) {
      const tri = [c, ii[i]!, ii[(i + 1) % n]!];
      g.push(...tri.flatMap((q) => to3(B, q, fillLift).toArray()));
      g.push(...[tri[0]!, tri[2]!, tri[1]!].flatMap((q) => to3(B, q, -proud).toArray()));
    }
    meshes.push(polyMesh(g, o.plate ?? o.frame));
  }
  return { meshes, B };
}

/** A box sitting on a flat face (sizes along u, v and the face normal). */
function faceBox(B: Basis, centre3: P3, su: number, sv: number, depth: number, lift: number, color: ColorName): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(su, sv, depth), paint(color));
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(B.u, B.v, B.n));
  m.position.copy(V(centre3)).addScaledVector(B.n, lift);
  return m;
}

/** A closed lathe (round) piece with its axis along z. */
function lathe(x: number, y: number, profile: [number, number][], segs: number, color: ColorName): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, t]) => new THREE.Vector2(r, t)), segs), paint(color, { twoSided: true }));
  m.rotation.x = HALF_PI;
  m.position.set(x, y, 0);
  return m;
}

const sideQuad = (sx: number, z0: number, z1: number, y0: number, y1: number): P3[] => [[sx * 0.5, y0, z0], [sx * 0.5, y0, z1], [sx * 0.5, y1, z1], [sx * 0.5, y1, z0]];

function buildHull(): THREE.Mesh {
  const pos: number[] = [];
  const tri = (a: P3, b: P3, c: P3): void => void pos.push(...a, ...b, ...c);
  for (let s = 0; s < ST.length - 1; s++)
    for (let k = 0; k < 8; k++) {
      const [a, b, c, d] = faceQuad(s, s + 1, k) as [P3, P3, P3, P3];
      tri(a, b, c);
      tri(a, c, d);
    }
  for (const si of [0, ST.length - 1]) {
    const s = S(si);
    const ctr: P3 = [0, s.cy, s.z];
    for (let k = 0; k < 8; k++) tri(ctr, corner(s, k), corner(s, k + 1));
  }
  return polyMesh(pos, "paintWhite", true);
}

function offsetStation(s: Station, d: number): Station {
  return { ...s, w: s.w + d, h: s.h + d, c: s.c + d * (2 - Math.SQRT2) };
}

function band(z0: number, z1: number, d: number): THREE.Mesh {
  const out = offsetStation(S(2), d);
  const inn = offsetStation(S(2), -0.02);
  const pos: number[] = [];
  // Every face is turned to point where it should: the outside wall away from the ship's middle line, the front end
  // face towards -Z and the back end face towards +Z (the concept drew it two-sided and never checked).
  const tri = (a: P3, b: P3, c: P3, want: THREE.Vector3 | "away"): void => {
    const normal = V(b).sub(V(a)).cross(V(c).sub(V(a)));
    const centre = V(a).add(V(b)).add(V(c)).divideScalar(3);
    const dir = want === "away" ? new THREE.Vector3(centre.x, centre.y, 0) : want;
    if (normal.dot(dir) >= 0) pos.push(...a, ...b, ...c);
    else pos.push(...a, ...c, ...b);
  };
  const P = (s: Station, k: number, z: number): P3 => {
    const p = octa(s)[k % 8]!;
    return [p[0], p[1], z];
  };
  const front = new THREE.Vector3(0, 0, -1);
  const back = new THREE.Vector3(0, 0, 1);
  for (let k = 0; k < 8; k++) {
    tri(P(out, k, z0), P(out, k + 1, z0), P(out, k + 1, z1), "away");
    tri(P(out, k, z0), P(out, k + 1, z1), P(out, k, z1), "away");
    tri(P(inn, k, z0), P(inn, k + 1, z0), P(out, k + 1, z0), front);
    tri(P(inn, k, z0), P(out, k + 1, z0), P(out, k, z0), front);
    tri(P(inn, k, z1), P(inn, k + 1, z1), P(out, k + 1, z1), back);
    tri(P(inn, k, z1), P(out, k + 1, z1), P(out, k, z1), back);
  }
  return polyMesh(pos, "orange");
}

const FOOT_Y = -0.7;
function makeLeg(top: THREE.Vector3, foot: THREE.Vector3): THREE.Mesh[] {
  const knee = top.clone().lerp(foot, 0.5).add(new THREE.Vector3(0, 0, -0.04));
  const ms = [
    strut(top, knee, 0.03, "metalDark"),
    strut(knee, foot, 0.024, "metalDark"),
    strut(top.clone().add(new THREE.Vector3(0, 0, 0.06)), knee.clone().add(new THREE.Vector3(0, 0.03, 0.03)), 0.011, "metalDark", 6),
  ];
  const kj = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 8), paint("paintGrey"));
  kj.position.copy(knee);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 12), paint("underside"));
  pad.position.set(foot.x, FOOT_Y - 0.0175, foot.z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 16), paint("metalDark"));
  ring.rotation.x = HALF_PI;
  ring.position.set(foot.x, FOOT_Y + 0.004, foot.z);
  return [...ms, kj, pad, ring];
}

const CRATE_SCALE = 3.0; // Andy: twice the Eggspress size (concept is 2.6 long, so the game ship is about 7.8 long)
const CRATE_PARK_Z = -0.01; // halfway between the nose foot (z -0.72) and the main feet (z 0.70)
const BLOCK = { z0: 1.03, z1: 1.33, w: 0.46, h: 0.25, c: 0.08, cy: 0.15 };
const NOZZLE: [number, number][] = [[0, 1.3], [0.075, 1.3], [0.092, 1.335], [0.084, 1.37], [0.098, 1.42], [0.112, 1.47], [0.104, 1.48], [0.07, 1.465], [0.045, 1.45], [0, 1.45]];
const THRUSTERS: [number, number][] = [[-0.2, 0.27], [0.2, 0.27], [-0.2, 0.03], [0.2, 0.03]];

export function buildCrateExpectations(o: BuildOptions = {}): AssetModel {
  const k = new ModelKit({ recolour: liveryRecolour("cargo-crate-expectations", o.livery) });
  const root = new THREE.Group();

  const hull = named("hull", buildHull());
  root.add(hull);

  // Cockpit: angular panes with thick dark frames on the flat sloped faces (dark glass inside).
  const WS = { outer: 0.028, inner: 0.058, proud: 0.007, fill: true, frame: "metalDark", plate: "glassDark" } as const;
  const cockpit: THREE.Mesh[] = [];
  for (const kk of [1, 0, 2]) cockpit.push(...planarPanel(faceQuad(1, 2, kk), WS).meshes);
  for (const sx of MIRROR) {
    const top1 = corner(S(1), sx > 0 ? 0 : 3);
    const top2 = corner(S(2), sx > 0 ? 0 : 3);
    cockpit.push(...planarPanel([top1, top2, [sx * S(2).w, 0.04, S(2).z]], WS).meshes);
  }
  root.add(group("cockpitWindows", cockpit));

  // Front: raised hex frame, a dark grille plate and three bars.
  const front: THREE.Object3D[] = [];
  {
    const s = S(0);
    const hx = 0.24;
    const hy = 0.13;
    const hex: P3[] = ([[hx, 0], [hx / 2, hy], [-hx / 2, hy], [-hx, 0], [-hx / 2, -hy], [hx / 2, -hy]] as P2[]).map(([x, y]) => [x, s.cy + y, s.z]);
    front.push(...planarPanel(hex, { outer: 0, inner: 0.035, proud: 0.014, fill: true, fillLift: 0.003, outwardFrom: (p) => [p.x, p.y, p.z + 1], frame: "paintGrey", plate: "metalDark" }).meshes);
    for (const dy of [-0.05, 0, 0.05]) {
      const half = hx - 0.07 - Math.abs(dy) * 0.6;
      front.push(strut(V([-half, s.cy + dy, s.z - 0.008]), V([half, s.cy + dy, s.z - 0.008]), 0.009, "paintGrey", 6));
    }
  }
  root.add(group("frontFrame", front));

  root.add(group("bands", [band(-0.09, -0.01, 0.02), band(0.46, 0.54, 0.02)]));

  // Pilot doors and side vents.
  const doors: THREE.Object3D[] = [];
  const vents: THREE.Object3D[] = [];
  for (const sx of MIRROR) {
    const door = planarPanel(sideQuad(sx, -0.45, -0.14, -0.22, 0.2), { outer: 0, inner: 0.018, proud: 0.006, frame: "paintGrey" });
    doors.push(...door.meshes, faceBox(door.B, [sx * 0.5, 0, -0.19], 0.06, 0.02, 0.03, 0.01, "metalDark"), faceBox(door.B, [sx * 0.5, -0.25, -0.295], 0.24, 0.025, 0.09, 0.02, "metalDark"));
    const vent = planarPanel(sideQuad(sx, 0.06, 0.4, 0.02, 0.2), { outer: 0, inner: 0.02, proud: 0.008, fill: true, fillLift: 0.001, frame: "paintGrey", plate: "metalDark" });
    vents.push(...vent.meshes);
    for (let i = 0; i < 5; i++) vents.push(faceBox(vent.B, [sx * 0.5, 0.045 + i * 0.033, 0.23], 0.3, 0.012, 0.018, 0.006, "paintGrey"));
  }
  root.add(group("pilotDoors", doors), group("vents", vents));

  // Pipes: two conduits per side that leave the hull and dive back in.
  const pipes: THREE.Mesh[] = [];
  for (const sx of MIRROR)
    [-0.12, -0.18].forEach((y, i) => {
      const off = 0.032 + i * 0.008;
      const z0 = 0.02 + i * 0.03;
      const z1 = 0.44 - i * 0.03;
      const pts = ([[0.48, y, z0], [0.5 + off, y, z0 + 0.06], [0.5 + off, y, z1 - 0.06], [0.48, y, z1]] as P3[]).map(([x, yy, z]) => new THREE.Vector3(sx * x, yy, z));
      pipes.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.013, 8, false), paint("metalDark")));
    });
  root.add(group("pipes", pipes));

  // Rear loading ramp outline on the sloped belly face, grip ribs and a hinge bar.
  const ramp: THREE.Object3D[] = [];
  {
    const yAt = (z: number): number => S(3).cy - S(3).h + ((z - S(3).z) / (S(4).z - S(3).z)) * (S(4).cy - S(4).h - (S(3).cy - S(3).h));
    const z0 = 0.6;
    const z1 = 1.01;
    const hw = 0.3;
    const r = planarPanel([[-hw, yAt(z0), z0], [hw, yAt(z0), z0], [hw, yAt(z1), z1], [-hw, yAt(z1), z1]], { outer: 0, inner: 0.022, proud: 0.006, frame: "paintGrey" });
    ramp.push(...r.meshes);
    for (const z of [0.68, 0.76, 0.84, 0.92]) ramp.push(faceBox(r.B, [0, yAt(z), z], 0.46, 0.014, 0.012, 0.004, "metalDark"));
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 10), paint("metalDark"));
    hinge.rotation.z = HALF_PI;
    hinge.position.set(0, yAt(1.03) - 0.006, 1.03);
    ramp.push(hinge);
  }
  root.add(group("cargoRamp", ramp));

  // Engine block with a raised rim and 4 round thrusters (2 x 2). Each core glows.
  const block: THREE.Object3D[] = [];
  let blockBody: THREE.Mesh | undefined;
  {
    const s0: Station = { ...BLOCK, z: BLOCK.z0 };
    const s1: Station = { ...BLOCK, z: BLOCK.z1 };
    const pos: number[] = [];
    const tri = (a: P3, b: P3, c: P3): void => void pos.push(...a, ...b, ...c);
    const P = (s: Station, kk: number): P3 => {
      const p = octa(s)[kk % 8]!;
      return [p[0], p[1], s.z];
    };
    for (let kk = 0; kk < 8; kk++) {
      tri(P(s0, kk), P(s0, kk + 1), P(s1, kk + 1));
      tri(P(s0, kk), P(s1, kk + 1), P(s1, kk));
      tri([0, BLOCK.cy, s1.z], P(s1, kk), P(s1, kk + 1));
    }
    blockBody = polyMesh(pos, "paintGrey", true);
    block.push(blockBody);
    const rimPts: P3[] = octa({ ...BLOCK, w: BLOCK.w - 0.005, h: BLOCK.h - 0.005 }).map(([x, y]) => [x, y, BLOCK.z1]);
    block.push(...planarPanel(rimPts, { outer: 0, inner: 0.03, proud: 0.01, outwardFrom: (p) => [p.x, p.y, p.z - 1], frame: "metalDark" }).meshes);
  }
  for (const [x, y] of THRUSTERS) {
    block.push(lathe(x, y, NOZZLE, 14, "metalDark"));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.009, 6, 16), paint("paintGrey"));
    ring.position.set(x, y, 1.345);
    block.push(ring);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.044, 12), paint("engine", { layer: "glow" }));
    core.position.set(x, y, 1.447);
    block.push(core);
  }
  root.add(group("engineBlock", block));

  // Belly thrusters: two pods under the belly, tops sunk in.
  const belly: THREE.Object3D[] = [];
  for (const sx of MIRROR) {
    const x = sx * 0.24;
    const y = -0.455;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.72, 12), paint("paintGrey"));
    body.rotation.x = HALF_PI;
    body.position.set(x, y, -0.07);
    const bandA = new THREE.Mesh(new THREE.TorusGeometry(0.077, 0.008, 6, 14), paint("metalDark"));
    bandA.position.set(x, y, -0.25);
    const bandB = bandA.clone();
    bandB.material = paint("metalDark");
    bandB.position.z = 0.12;
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.04, 10), paint("engine", { layer: "glow" }));
    core.position.set(x, y, 0.363);
    belly.push(body, lathe(x, y, [[0, -0.52], [0.04, -0.5], [0.068, -0.46], [0.075, -0.43], [0, -0.43]], 12, "metalDark"), lathe(x, y, [[0, 0.28], [0.075, 0.28], [0.068, 0.31], [0.085, 0.37], [0.078, 0.38], [0.04, 0.365], [0, 0.365]], 12, "metalDark"), bandA, bandB, core);
  }
  root.add(group("bellyThrusters", belly));

  // Roof: a low equipment housing with a lid, and an antenna.
  const roof: THREE.Mesh[] = [];
  {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.28), paint("paintGrey"));
    housing.position.set(0, S(2).h + 0.02, 0.2);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.02, 0.2), paint("metalDark"));
    lid.position.set(0, S(2).h + 0.065, 0.2);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.2, 6), paint("metalDark"));
    antenna.position.set(0.12, S(2).h + 0.1, 0.75);
    roof.push(housing, lid, antenna);
  }
  root.add(group("roofDetails", roof));

  // Legs: nose leg and two main legs outside the ramp, all pads on one level.
  // Each leg is its own part with the hip as pivot (gear1 nose, gear2 right, gear3 left), so it can fold up.
  const hipN = new THREE.Vector3(0, -0.3, -0.66);
  const hipR = new THREE.Vector3(0.38, -0.28, 0.66);
  const hipL = new THREE.Vector3(-0.38, -0.28, 0.66);
  root.add(
    gearLeg("gear1", hipN, makeLeg(hipN, new THREE.Vector3(0, FOOT_Y, -0.72))),
    gearLeg("gear2", hipR, makeLeg(hipR, new THREE.Vector3(0.5, FOOT_Y, 0.7))),
    gearLeg("gear3", hipL, makeLeg(hipL, new THREE.Vector3(-0.5, FOOT_Y, 0.7))),
  );

  const place = new Placement(CRATE_SCALE, lowestPoint(root), CRATE_PARK_Z);
  place.apply(root);
  // The hull and the engine block are convex solids: every face must point away from their middle (the concept drew
  // them two-sided, which hid faces that were turned the wrong way round).
  (hull.material as THREE.Material).userData.outwardFrom = place.at(0, 0, 0.2);
  if (blockBody) (blockBody.material as THREE.Material).userData.outwardFrom = place.at(0, BLOCK.cy, (BLOCK.z0 + BLOCK.z1) / 2);
  bake(k, root);

  // Nav lights: red left, green right, on the sides of the engine block (they blink in turn).
  for (const sx of MIRROR) {
    const at = place.at(sx * (BLOCK.w + 0.01), 0.3, 1.18);
    k.box(sx > 0 ? "nav light right" : "nav light left", place.len(0.07), place.len(0.07), place.len(0.07), sx > 0 ? "lightGreen" : "lightRed", { at, layer: sx > 0 ? "blinkB" : "blinkA" });
  }

  // Flames: from the 4 big thrusters (all exit at the same z, as the kit needs).
  const exitZ = place.at(0, 0, 1.47)[2];
  for (const [x, y] of THRUSTERS) {
    const at = place.at(x, y, 0);
    k.cone(`flame ${x},${y}`, place.len(0.07), place.len(0.6), 6, "engine", { at: [at[0], at[1], exitZ + place.len(0.3)], rot: [HALF_PI, 0, 0], layer: "flame" });
  }
  k.flameOrigin([0, place.at(0, 0.15, 0)[1], exitZ]);

  k.anchor("parking", [0, 0, 0])
    .anchor("eye", place.at(0, 0.18, -0.62))
    .anchor("nose", place.at(0, -0.12, -1.12));
  // One anchor per big nozzle (engine1 upper left, engine2 upper right, engine3 lower left, engine4 lower right).
  THRUSTERS.forEach(([x, y], i) => {
    const at = place.at(x, y, 0);
    k.anchor(`engine${i + 1}`, [at[0], at[1], exitZ], [0, 0, 1]);
  });
  return k.finish();
}
