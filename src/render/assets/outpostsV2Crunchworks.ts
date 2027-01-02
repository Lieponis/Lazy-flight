// CRUNCHWORKS (outpost, grand sci-fi mining camp), rebuilt in game style (stage PORTS, Agent 8, 2027-01-02).
// Same shapes as Agent 9's approved concept (docs/concepts/station-architect/crunchworks/model.js), built with the same code;
// differences: game paints, windows are single lit faces, and THREE LANDING PADS (Small 9, Medium 20, Large 44 wide) now stand in
// front of the control block, each joined to it by a covered walkway (Large straight ahead, Medium and Small out to the right and left).
//
//   Story: ore is shot in through an enclosed TRANSPORT TUBE to the round INTAKE FUNNEL, climbs a second tube to the hexagonal
//   CRUSHER SPIRE on the bevelled PROCESSING HALL (glass ridge, two VENT TOWERS, a glowing POWER CORE), and leaves by a third tube to
//   the LOADING ARCH where chunky HOVER HAULERS wait. The crew lives in linked CAPSULE BARRACKS; visitors arrive at the CONTROL BLOCK.
//
// Front = -Z (ships park facing -Z), up = +Y, ground = y 0 (no ground is modelled: the underside of everything is at y = 0).
// Paint zones (colour schemes only swap these): paintWhite = hull, paintGrey = floors and trim, metalDark = frames and struts,
// teal = accent. Haulers keep their orange, the core its glow.

import * as THREE from "three";
import { ModelKit, type ColorName } from "./kit";
import { CRUNCHWORKS_SCHEMES } from "./stationsV2Schemes";
import {
  bakeMerged, beamBetween, boxAt, circle, DEG, glowFace, groupOf, hexRing, loftRings, nowPaint, revolve, rodBetween, use, V, windowPane, type P3,
} from "./stationsV2Common";
import type { AssetModel, BuildOptions } from "./types";

const HULL: ColorName = "paintWhite";
const TRIM: ColorName = "paintGrey";
const DARK: ColorName = "metalDark";
const ACCENT: ColorName = "teal";

export const range = (a: number, b: number, s: number): number[] => {
  const o: number[] = [];
  for (let v = a; v <= b + 1e-9; v += s) o.push(+v.toFixed(4));
  return o;
};
export const place = <T extends THREE.Object3D>(meshes: T[], M: THREE.Matrix4): T[] => {
  meshes.forEach((m) => m.applyMatrix4(M));
  return meshes;
};
const Z2Y = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
export const upright = <T extends THREE.Object3D>(meshes: T[], x: number, z: number): T[] => place(meshes, new THREE.Matrix4().makeTranslation(x, 0, z).multiply(Z2Y));
export const span = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): THREE.Mesh =>
  boxAt(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** A lit window lying flat on a wall whose outside points along (nx, nz). */
export function faceWin(w: number, h: number, x: number, y: number, z: number, nx: number, nz: number): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h);
  g.rotateY(Math.atan2(nx, nz));
  return glowFace(g, x + nx * 0.012, y, z + nz * 0.012);
}
/** A lit window on a tilted wall: outside direction n (any 3D direction). */
export function tiltWin(w: number, h: number, pos: THREE.Vector3, n: THREE.Vector3): THREE.Mesh {
  const g = new THREE.PlaneGeometry(w, h);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.clone().normalize()));
  return glowFace(g, pos.x + n.x * 0.012, pos.y + n.y * 0.012, pos.z + n.z * 0.012);
}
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

/** Chamfered rectangle (8 points) in the x-z plane at height y. */
export const cham = (x0: number, x1: number, z0: number, z1: number, c: number, y: number): P3[] =>
  ([[x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c], [x0 + c, z0], [x1 - c, z0]] as const).map(([x, z]) => [x, y, z] as P3);
/** A bevelled block: straight walls up to h - b, then a bevelled top edge. */
export const bevelBlock = (x0: number, x1: number, z0: number, z1: number, h: number, c: number, b: number, y0 = 0): THREE.Mesh =>
  loftRings([cham(x0, x1, z0, z1, c, y0), cham(x0, x1, z0, z1, c, y0 + h - b), cham(x0 + b, x1 - b, z0 + b, z1 - b, Math.max(0.02, c - b * 0.4), y0 + h)]);
export const bandAround = (x0: number, x1: number, z0: number, z1: number, c: number, y: number, t = 0.06, th = 0.1): THREE.Mesh =>
  loftRings([cham(x0 - t, x1 + t, z0 - t, z1 + t, c + t * 0.4, y - th / 2), cham(x0 - t, x1 + t, z0 - t, z1 + t, c + t * 0.4, y + th / 2)]);

// ------------------------------------------------------------------ the concept's parts (concept units, built x1, scaled x10 later)

const P = { x0: -3.2, x1: 3.2, z0: -1.0, z1: 3.6, c: 0.9, h: 2.4, top: 3.1 };
const SP = { x: -1.9, z: 1.3, y0: P.top - 0.3, y1: 6.6 };
const FUN = { x: -6.6, z: 1.2, top: 4.3, bot: 2.1 };

function hallParts(): THREE.Group {
  const p: THREE.Object3D[] = [];
  use(HULL);
  p.push(loftRings([cham(P.x0, P.x1, P.z0, P.z1, P.c, 0), cham(P.x0, P.x1, P.z0, P.z1, P.c, P.h), cham(P.x0 + 0.5, P.x1 - 0.5, P.z0 + 0.5, P.z1 - 0.5, P.c - 0.2, P.top)]));
  use(TRIM);
  p.push(bandAround(P.x0, P.x1, P.z0, P.z1, P.c, 0.6), bandAround(P.x0, P.x1, P.z0, P.z1, P.c, P.h - 0.05));
  // window bands on the long faces (right and left) and the back
  range(P.z0 + P.c + 0.25, P.z1 - P.c - 0.25, 0.32).forEach((z) => {
    p.push(faceWin(0.2, 0.4, P.x0, 1.6, z, -1, 0), faceWin(0.2, 0.4, P.x1, 1.6, z, 1, 0));
  });
  range(P.x0 + P.c + 0.25, P.x1 - P.c - 0.25, 0.32).forEach((x) => p.push(faceWin(0.2, 0.4, x, 1.6, P.z1, 0, 1)));
  // glass ridge: a long hexagonal skylight along the roof, right of the spire
  use("glass");
  const T = P.top;
  p.push(loftRings([[[-0.4, T - 0.05, 0.6], [-0.4, T + 0.35, 0.9], [-0.4, T + 0.35, 1.7], [-0.4, T - 0.05, 2.0]], [[2.3, T - 0.05, 0.6], [2.3, T + 0.35, 0.9], [2.3, T + 0.35, 1.7], [2.3, T - 0.05, 2.0]]]));
  use(DARK);
  range(-0.2, 2.1, 0.46).forEach((x) =>
    p.push(loftRings([[[x - 0.03, T - 0.05, 0.55], [x - 0.03, T + 0.39, 0.87], [x - 0.03, T + 0.39, 1.73], [x - 0.03, T - 0.05, 2.05]], [[x + 0.03, T - 0.05, 0.55], [x + 0.03, T + 0.39, 0.87], [x + 0.03, T + 0.39, 1.73], [x + 0.03, T - 0.05, 2.05]]])),
  );
  // big bay doors on the right face
  [0.5, 2.1].forEach((z) => {
    use(DARK);
    p.push(span(P.x1 - 0.02, 0, z - 0.5, P.x1 + 0.08, 1.2, z + 0.5));
    use(TRIM);
    p.push(span(P.x1 + 0.02, 1.2, z - 0.55, P.x1 + 0.1, 1.3, z + 0.55));
  });
  return groupOf(p, "hall");
}

function spireParts(): THREE.Group[] {
  const s: THREE.Object3D[] = [];
  const R = 1.2;
  const yc = 5.9;
  const hx = (r: number, z: number): P3[] => hexRing(r, z, 0, 0, Math.PI / 6);
  use(HULL);
  s.push(loftRings([hx(R, SP.y0), hx(R, yc), hx(0.95, SP.y1), hx(0.65, SP.y1 + 0.35)]));
  use(TRIM);
  [4.2, 5.4].forEach((y) => s.push(loftRings([hx(R + 0.08, y - 0.07), hx(R + 0.08, y + 0.07)])));
  s.push(loftRings([hx(R + 0.1, SP.y0 + 0.25), hx(R + 0.1, SP.y0 + 0.45)]));
  // windows: two on each of the six faces
  const ap = R * Math.cos(Math.PI / 6);
  for (let k = 0; k < 6; k++) {
    const f = (k * Math.PI) / 3;
    [-0.3, 0.3].forEach((t) => s.push(windowPane(0.36, 0.03, 0.55, ap * Math.cos(f) - t * Math.sin(f), ap * Math.sin(f) + t * Math.cos(f), 4.8, f - Math.PI / 2)));
  }
  upright(s, SP.x, SP.z);
  use(DARK);
  ([[0.3, 0.9], [-0.35, 0.6], [0, 1.3]] as const).forEach(([dx, h]) => s.push(rodBetween(V([SP.x + dx, SP.y1 + 0.3, SP.z]), V([SP.x + dx, SP.y1 + 0.35 + h, SP.z]), 0.03, 6, true)));
  use("lightRed", "blinkA");
  const b = [boxAt(0.12, 0.12, 0.12, SP.x, SP.y1 + 1.67, SP.z)];
  return [groupOf(s, "spire"), groupOf(b, "spireBeacon")];
}

function ventParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  ([[2.3, -0.1, 0.34, 5.3], [2.4, 2.9, 0.3, 4.8]] as const).forEach(([x, z, r, top]) => {
    const v: THREE.Object3D[] = [];
    const y0 = P.top - 0.35;
    use(TRIM);
    v.push(loftRings([circle(r + 0.15, y0, 16), circle(r, y0 + 0.4, 16), circle(r * 0.8, top - 0.3, 16), circle(r * 0.95, top - 0.15, 16), circle(r * 0.95, top, 16)], true, true));
    use(HULL);
    [y0 + 1.0, y0 + 1.6].forEach((y) => v.push(loftRings([circle(r * 0.95, y - 0.05, 16), circle(r * 0.95, y + 0.05, 16)])));
    upright(v, x, z);
    use(DARK);
    [0, 90, 180, 270].forEach((d) => {
      const a = (d + 45) * DEG;
      v.push(beamBetween(V([x + 0.15 * Math.cos(a), y0 + 0.3, z + 0.15 * Math.sin(a)]), V([x + (r + 0.32) * Math.cos(a), y0 + 0.3, z + (r + 0.32) * Math.sin(a)]), 0.05, 0.05));
      const fin = boxAt(0.3, top - y0 - 1.2, 0.05, x + (r * 0.85 + 0.12) * Math.cos(a), (y0 + 0.5 + top - 0.7) / 2, z + (r * 0.85 + 0.12) * Math.sin(a));
      fin.rotation.y = -a;
      v.push(fin);
    });
    all.push(...v);
  });
  return groupOf(all, "vents");
}

function coreParts(): THREE.Group {
  const c: THREE.Object3D[] = [];
  const x = -4.9;
  const z = -1.6;
  const r = 0.85;
  const cy = 1.45;
  use(TRIM);
  c.push(...upright([revolve([[0.001, 0], [1.2, 0], [1.2, 0.3], [0.9, 0.5], [0.001, 0.5]], 24)], x, z));
  use("cyan", "glow"); // the glowing sphere
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), nowPaint());
  s.position.set(x, cy, z);
  c.push(s);
  use(DARK);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.12, 0.08, 5, 24), nowPaint());
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, cy, z);
  c.push(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(r + 0.05, 0.05, 5, 24), nowPaint());
  ring2.rotation.set(0, 0, Math.PI / 2);
  ring2.position.set(x, cy, z);
  c.push(ring2);
  [45, 135, 225, 315].forEach((d) => {
    const a = d * DEG;
    c.push(boxAt(0.14, cy + 0.05 - 0.45, 0.14, x + (r + 0.12) * Math.cos(a), (cy + 0.05 + 0.45) / 2, z + (r + 0.12) * Math.sin(a)));
  });
  use(TRIM);
  c.push(span(x + 0.9, 0, z - 0.2, P.x0 + P.c * 0.5, 0.35, z + 0.2)); // duct to the hall
  return groupOf(c, "core");
}

function controlParts(): THREE.Group[] {
  const c: THREE.Object3D[] = [];
  const x0 = -2.0;
  const x1 = 2.0;
  const z0 = -3.8;
  const z1 = P.z0 + 0.6;
  const h = 2.1;
  use(HULL);
  c.push(bevelBlock(x0, x1, z0, z1, h, 0.35, 0.2));
  use(TRIM);
  c.push(bandAround(x0, x1, z0, z1, 0.35, 0.5));
  // front face: raised frame and centre panel (closed: the pads' walkways arrive here)
  use(ACCENT);
  c.push(span(x0 + 0.5, 0.75, z0 - 0.06, x1 - 0.5, h - 0.35, z0 + 0.01));
  use(TRIM);
  c.push(span(x0 + 0.85, 0.9, z0 - 0.1, x1 - 0.85, h - 0.55, z0 - 0.04));
  // visor office: a raked glass-front cab on the roof
  use(HULL);
  c.push(loftRings([[[x0 + 0.5, h - 0.02, z0 + 0.5], [x0 + 0.5, h + 0.75, z0 + 0.9], [x0 + 0.5, h + 0.75, z1 - 0.6], [x0 + 0.5, h - 0.02, z1 - 0.6]], [[x1 - 0.5, h - 0.02, z0 + 0.5], [x1 - 0.5, h + 0.75, z0 + 0.9], [x1 - 0.5, h + 0.75, z1 - 0.6], [x1 - 0.5, h - 0.02, z1 - 0.6]]]));
  const rakeN = new THREE.Vector3(0, 0.4, -0.77);
  range(x0 + 0.75, x1 - 0.75, 0.36).forEach((x) => c.push(tiltWin(0.26, 0.5, new THREE.Vector3(x, h + 0.37, z0 + 0.7), rakeN)));
  range(z0 + 0.5, z1 - 0.5, 0.33).forEach((z) => c.push(faceWin(0.2, 0.3, x0, 1.25, z, -1, 0), faceWin(0.2, 0.3, x1, 1.25, z, 1, 0)));
  use(DARK);
  const d = revolve([[0.001, 0], [0.35, 0.12], [0.37, 0.1], [0.001, -0.03]], 16);
  d.rotation.set(-Math.PI / 2 + 0.7, 0.4, 0);
  d.position.set(1.2, h + 1.1, -0.9);
  c.push(rodBetween(V([1.2, h + 0.73, -0.9]), V([1.2, h + 1.1, -0.9]), 0.05, 6), d);
  const b: THREE.Object3D[] = [];
  use("lightRed", "blinkA");
  b.push(boxAt(0.14, 0.14, 0.14, x0 + 0.55, 0.35, z0 - 0.02));
  use("lightRed", "blinkB");
  b.push(boxAt(0.14, 0.14, 0.14, x1 - 0.55, 0.35, z0 - 0.02));
  use(DARK);
  b.push(rodBetween(V([-1.2, h + 0.73, -0.9]), V([-1.2, h + 1.7, -0.9]), 0.03, 6, true));
  use("lightRed", "blinkA");
  b.push(boxAt(0.12, 0.12, 0.12, -1.2, h + 1.72, -0.9));
  return [groupOf(c, "control"), groupOf(b, "controlBeacons")];
}

function funnelParts(): THREE.Group {
  const f: THREE.Object3D[] = [];
  use(TRIM);
  f.push(...upright([revolve([[0.001, FUN.bot], [0.42, FUN.bot], [1.25, FUN.top - 0.55], [1.35, FUN.top], [0.001, FUN.top]], 24), revolve([[0.001, FUN.bot - 0.45], [0.38, FUN.bot - 0.45], [0.38, FUN.bot + 0.05], [0.001, FUN.bot + 0.05]], 12)], FUN.x, FUN.z));
  use("yellow");
  f.push(...upright([revolve([[1.3, FUN.top - 0.2], [1.5, FUN.top - 0.2], [1.5, FUN.top + 0.05], [1.3, FUN.top + 0.05]], 24)], FUN.x, FUN.z));
  use(DARK);
  [90, 210, 330].forEach((d) => {
    const a = d * DEG;
    const rx = Math.cos(a);
    const rz = Math.sin(a);
    f.push(boxAt(0.22, 1.6, 0.22, FUN.x + 1.7 * rx, 0.8, FUN.z + 1.7 * rz), boxAt(0.5, 0.06, 0.5, FUN.x + 1.7 * rx, 0.03, FUN.z + 1.7 * rz));
    f.push(beamBetween(V([FUN.x + 1.7 * rx, 1.5, FUN.z + 1.7 * rz]), V([FUN.x + 1.15 * rx, 3.55, FUN.z + 1.15 * rz]), 0.18));
  });
  return groupOf(f, "funnel");
}

/** An enclosed octagonal tube between two points with ring frames, on slim upright pylons. */
export function tube(p0: THREE.Vector3, p1: THREE.Vector3, pylonsAt: number[] = [], r = 0.36): THREE.Object3D[] {
  const d = new THREE.Vector3().subVectors(p1, p0);
  const len = d.length();
  const dir = d.clone().normalize();
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(side, dir).normalize();
  const M = new THREE.Matrix4().makeBasis(dir, up, side).setPosition(p0);
  const c: THREE.Object3D[] = [];
  const oct = (rr: number, x: number): P3[] =>
    Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4;
      return [x, rr * Math.cos(a), rr * Math.sin(a)] as P3;
    });
  use(HULL);
  c.push(loftRings([oct(r, 0), oct(r, len)]));
  use(TRIM);
  range(0.35, len - 0.3, 0.9).forEach((x) => c.push(loftRings([oct(r + 0.07, x - 0.06), oct(r + 0.07, x + 0.06)])));
  place(c, M);
  use(DARK);
  pylonsAt.forEach((t) => {
    const q = p0.clone().addScaledVector(d, t);
    const top = q.y - r * 0.7;
    c.push(boxAt(0.18, top, 0.18, q.x, top / 2, q.z), boxAt(0.42, 0.06, 0.42, q.x, 0.03, q.z));
    const cap = boxAt(0.5, 0.14, 0.3, q.x, top, q.z);
    cap.rotation.y = -Math.atan2(dir.z, dir.x);
    c.push(cap);
  });
  return c;
}
function tubeParts(): THREE.Group {
  const c: THREE.Object3D[] = [];
  use(HULL);
  // far-off intake block where the feed tube starts
  c.push(bevelBlock(-14.6, -13.4, 0.5, 1.9, 1.4, 0.25, 0.15));
  c.push(...tube(V([-13.6, 1.05, 1.2]), V([FUN.x - 1.0, FUN.top + 0.2, FUN.z]), [0.2, 0.45, 0.7, 0.9]));
  c.push(...tube(V([FUN.x + 0.15, FUN.bot - 0.25, FUN.z]), V([SP.x - 0.6, 5.2, SP.z]), [0.35]));
  c.push(...tube(V([P.x1 - 0.3, 2.0, 1.3]), V([8.2, 3.9, 1.3]), [0.5]));
  return groupOf(c, "tubes");
}

function archParts(): THREE.Group[] {
  const a: THREE.Object3D[] = [];
  const cx = 8.2;
  const cz = 1.3;
  const H = 3.6;
  [-1.3, 1.3].forEach((dz) => {
    use(TRIM);
    a.push(bevelBlock(cx - 0.5, cx + 0.5, cz + dz - 0.35, cz + dz + 0.35, H + 0.2, 0.15, 0.1));
    use(HULL);
    a.push(bandAround(cx - 0.5, cx + 0.5, cz + dz - 0.35, cz + dz + 0.35, 0.15, 1.2));
  });
  use(HULL);
  const rr = 0.75;
  a.push(loftRings(Array.from({ length: 2 }, (_, k) => Array.from({ length: 12 }, (__, i) => {
    const t = (i / 12) * Math.PI * 2;
    return [cx + rr * Math.cos(t), H + 0.55 + rr * 0.8 * Math.sin(t), cz - 1.75 + k * 3.5] as P3;
  }))));
  use(DARK);
  a.push(...upright([revolve([[0.001, H - 1.3], [0.18, H - 1.3], [0.2, H - 0.9], [0.5, H - 0.1], [0.5, H + 0.2], [0.001, H + 0.2]], 12)], cx, cz));
  use(HULL);
  a.push(span(cx - 0.7, H + 0.8, cz - 1.7, cx - 0.45, H + 1.15, cz - 1.0)); // operator pod
  a.push(faceWin(0.3, 0.2, cx - 0.7, H + 0.98, cz - 1.35, -1, 0));
  const b: THREE.Object3D[] = [];
  use(DARK);
  b.push(rodBetween(V([cx, H + 1.05, cz + 1.4]), V([cx, H + 2.0, cz + 1.4]), 0.03, 6, true));
  use("lightRed", "blinkB");
  b.push(boxAt(0.13, 0.13, 0.13, cx, H + 2.02, cz + 1.4));
  return [groupOf(a, "arch"), groupOf(b, "archBeacon")];
}

function hauler(x: number, z: number, rotY: number): THREE.Object3D[] {
  const h: THREE.Object3D[] = [];
  const y0 = 0.55;
  use("orange");
  h.push(bevelBlock(-0.55, 0.55, -1.2, 1.2, 0.45, 0.2, 0.1, y0)); // hull
  use(HULL);
  h.push(bevelBlock(-0.45, 0.45, -1.15, -0.45, 0.5, 0.2, 0.15, y0 + 0.43)); // cab
  h.push(faceWin(0.4, 0.2, 0, y0 + 0.62, -1.15, 0, -1));
  use(TRIM);
  h.push(loftRings([[[0.5, y0 + 0.43, -0.35], [-0.5, y0 + 0.43, -0.35], [-0.58, y0 + 0.95, -0.42], [0.58, y0 + 0.95, -0.42]], [[0.5, y0 + 0.43, 1.15], [-0.5, y0 + 0.43, 1.15], [-0.58, y0 + 0.85, 1.22], [0.58, y0 + 0.85, 1.22]]])); // ore bin
  ([[0.62, -0.8], [-0.62, -0.8], [0.62, 0.8], [-0.62, 0.8]] as const).forEach(([dx, dz]) => {
    use(DARK);
    const pod = loftRings([circle(0.16, -0.32, 10), circle(0.2, -0.22, 10), circle(0.2, 0.22, 10), circle(0.14, 0.32, 10)]);
    pod.position.set(dx, y0 + 0.2, dz);
    h.push(pod);
    h.push(boxAt(0.08, y0 + 0.05, 0.08, dx * 0.7, (y0 + 0.05) / 2, dz), boxAt(0.14, 0.05, 0.55, dx * 0.7, 0.025, dz)); // skid leg + skid
  });
  return place(h, new THREE.Matrix4().makeRotationY(rotY).setPosition(x, 0, z));
}
function haulerParts(): THREE.Group {
  return groupOf([...hauler(8.2, 1.3, 0), ...hauler(10.7, -0.7, 0.35), ...hauler(10.9, 3.2, -0.25)], "haulers");
}

function barrackParts(): THREE.Group {
  const b: THREE.Object3D[] = [];
  const y = 0.95;
  const r = 0.62;
  const z = 5.6;
  [4.4, 6.35, 8.3].forEach((x) => {
    const c: THREE.Object3D[] = [];
    use(HULL);
    c.push(loftRings([circle(0.001, -1.05, 12), circle(0.4, -0.95, 12), circle(r, -0.7, 12), circle(r, 0.7, 12), circle(0.4, 0.95, 12), circle(0.001, 1.05, 12)]));
    use(TRIM);
    [-0.35, 0.35].forEach((zz) => c.push(loftRings([circle(r + 0.04, zz - 0.05, 12), circle(r + 0.04, zz + 0.05, 12)])));
    c.push(...facetWindows(r, 12, [-0.55, -0.15, 0.15, 0.55].filter((q) => Math.abs(Math.abs(q) - 0.35) > 0.1), 0.15, 0.16, (f) => Math.cos(f) < -0.1));
    place(c, new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)));
    b.push(...c);
    use(DARK);
    [-0.5, 0.5].forEach((dx) => b.push(span(x + dx - 0.12, 0, z - 0.45, x + dx + 0.12, y - r * 0.8, z + 0.45)));
  });
  use(TRIM);
  ([[5.2, 5.55], [7.15, 7.5]] as const).forEach(([a, c2]) => {
    const t = loftRings([circle(0.3, a - 0.15, 10), circle(0.3, c2 + 0.15, 10)]);
    t.rotation.y = Math.PI / 2;
    t.position.set(0, y, z);
    b.push(t);
  });
  return groupOf(b, "barracks");
}

function mastParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  ([[-9.0, -3.2], [5.5, -3.6], [-9.5, 5.2], [11.6, 6.2]] as const).forEach(([x, z]) => {
    const H = 4.2;
    const k = 0.2;
    use(DARK);
    all.push(boxAt(0.7, 0.12, 0.7, x, 0.06, z));
    const legs = ([[k, k], [-k, k], [-k, -k], [k, -k]] as const).map(([dx, dz]) => [x + dx, z + dz] as const);
    legs.forEach(([lx, lz]) => all.push(rodBetween(V([lx, 0.1, lz]), V([lx, H, lz]), 0.035, 4, true)));
    for (let i = 0; i < 8; i++) {
      const ya = 0.12 + (i * (H - 0.12)) / 8;
      const yb = 0.12 + ((i + 1) * (H - 0.12)) / 8;
      legs.forEach((l, j) => {
        const n = legs[(j + 1) % 4]!;
        all.push(rodBetween(V([l[0], ya, l[1]]), V([n[0], yb, n[1]]), 0.016, 4, true));
      });
    }
    all.push(boxAt(0.7, 0.08, 0.7, x, H, z));
    use("window", "glow");
    ([[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]] as const).forEach(([dx, dz]) => all.push(boxAt(0.22, 0.2, 0.22, x + dx, H + 0.14, z + dz)));
  });
  return groupOf(all, "masts");
}

// ------------------------------------------------------------------ the new pads and walkways (game units, built directly at final size)

export const PAD_HEIGHT = 1.2;
export type PadClass = "Small" | "Medium" | "Large";
export interface PadSpec {
  /** Pad centre (x, z) and size (width = depth). */
  cx: number;
  cz: number;
  size: number;
  wayW: number;
  wayH: number;
  /** The walkway: a line of corners from inside the control block to the pad's edge (first point inside the block, last on the pad's edge). */
  way: [number, number][];
}
export const PADS: Record<PadClass, PadSpec> = {
  Large: { cx: 0, cz: -122, size: 44, wayW: 7, wayH: 6.5, way: [[0, -36], [0, -100]] },
  Medium: { cx: 50, cz: -60, size: 20, wayW: 5, wayH: 5.5, way: [[12.5, -36], [12.5, -60], [40, -60]] },
  Small: { cx: -45, cz: -60, size: 9, wayW: 4, wayH: 5, way: [[-12.5, -36], [-12.5, -60], [-40.5, -60]] },
};
export const CLASSES = ["Small", "Medium", "Large"] as const;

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

export function padParts(cls: PadClass, table: Record<PadClass, PadSpec> = PADS): THREE.Group {
  const { cx, cz, size } = table[cls];
  const top = PAD_HEIGHT;
  const half = size / 2;
  const m: THREE.Object3D[] = [];
  use(TRIM);
  m.push(boxAt(size, top, size, cx, top / 2, cz)); // the slab: flat top at y = PAD_HEIGHT
  use("cyan", "glow");
  const e = 0.35;
  const flat = (w: number, d: number, x: number, z: number): THREE.Object3D => {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    return glowFace(g, x, top + 0.012, z);
  };
  m.push(flat(size - 1.2, e, cx, cz - half + 0.6), flat(e, size - 1.2, cx - half + 0.6, cz), flat(e, size - 1.2, cx + half - 0.6, cz));
  m.push(flat(size - 1.2, e, cx, cz + half - 0.6));
  use("yellow");
  const ring = size * 0.36;
  const bar = Math.max(0.25, size * 0.012);
  m.push(ringFlat(ring, ring - bar * 1.6, cx, top + 0.02, cz, 36));
  m.push(boxAt(bar, 0.04, ring, cx, top + 0.02, cz), boxAt(ring, 0.04, bar, cx, top + 0.02, cz));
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

/** One straight covered stretch of walkway from (x0,z0) to (x1,z1): floor, roof, side walls, lit windows. `extra` makes it run a little past both corners. */
function waySegment(cls: PadClass, a: [number, number], b: [number, number], lastEnd: boolean, table: Record<PadClass, PadSpec> = PADS): THREE.Object3D[] {
  const { wayW, wayH } = table[cls];
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len0 = Math.hypot(dx, dz);
  const ext = wayW / 2 + 0.4; // run over the corner so joints are closed
  const len = len0 + ext + (lastEnd ? 0.5 : ext);
  const start = -ext; // local x of the segment's start
  const xc = start + len / 2;
  const t = 0.5;
  const m: THREE.Object3D[] = [];
  use(TRIM);
  m.push(boxAt(len, 0.6, wayW, xc, 0.3, 0));
  use(HULL);
  m.push(boxAt(len, 0.6, wayW + 0.8, xc, wayH - 0.3, 0));
  ([-1, 1] as const).forEach((s) => m.push(boxAt(len, wayH - 1.1, t, xc, 0.6 + (wayH - 1.1) / 2 - 0.1, s * (wayW / 2 - t / 2 + 0.2))));
  use("window", "glow");
  const step = wayW * 0.6 + 1.2;
  for (let x = 2; x < len0 - 1; x += step) {
    ([-1, 1] as const).forEach((s) => {
      const g = new THREE.PlaneGeometry(step * 0.55, wayH * 0.22);
      if (s < 0) g.rotateY(Math.PI);
      m.push(glowFace(g, x, wayH * 0.58, s * (wayW / 2 + 0.2 + 0.012)));
    });
  }
  if (lastEnd) {
    // frame round the end that meets the pad
    use(ACCENT);
    const fw = 0.6;
    const ex = len0 + 0.5 - fw / 2;
    m.push(boxAt(fw, fw, wayW + 1.4, ex, wayH + fw / 2 - 0.3, 0), boxAt(fw, wayH, fw, ex, wayH / 2, -wayW / 2 - 0.5), boxAt(fw, wayH, fw, ex, wayH / 2, wayW / 2 + 0.5));
  }
  const ang = Math.atan2(dz, dx);
  return place(m, new THREE.Matrix4().makeRotationY(-ang).setPosition(a[0], 0, a[1]));
}
export function wayParts(cls: PadClass, table: Record<PadClass, PadSpec> = PADS): THREE.Group {
  const { way } = table[cls];
  const m: THREE.Object3D[] = [];
  for (let i = 0; i < way.length - 1; i++) m.push(...waySegment(cls, way[i]!, way[i + 1]!, i === way.length - 2, table));
  return groupOf(m, `walkway ${cls}`);
}

/** Where the walkway meets the pad (on the pad's edge). */
export const padEntrancePoint = (c: PadClass): [number, number] => PADS[c].way[PADS[c].way.length - 1]!;

// ------------------------------------------------------------------ the whole outpost

/** Builds the concept's parts (concept units, not yet scaled). */
export function crunchworksRoot(): THREE.Group {
  const root = new THREE.Group();
  root.add(hallParts(), ...spireParts(), ventParts(), coreParts(), ...controlParts(), funnelParts(), tubeParts(), ...archParts(), haulerParts(), barrackParts(), mastParts());
  return root;
}

export function buildCrunchworks(o: BuildOptions = {}): AssetModel {
  const scheme = CRUNCHWORKS_SCHEMES[o.variant ?? 0] ?? CRUNCHWORKS_SCHEMES[0]!;
  const k = new ModelKit({ recolour: scheme.recolour });
  const root = crunchworksRoot();
  root.scale.setScalar(10);
  root.updateMatrixWorld(true);
  bakeMerged(k, root);
  const pads = new THREE.Group();
  for (const c of CLASSES) pads.add(padParts(c), wayParts(c));
  pads.updateMatrixWorld(true);
  bakeMerged(k, pads);
  for (const c of CLASSES) {
    const p = PADS[c];
    const [ex, ez] = padEntrancePoint(c);
    k.anchor(`parking${c}`, [p.cx, PAD_HEIGHT, p.cz], [0, 0, -1]);
    k.anchor(`padEntrance${c}`, [ex, PAD_HEIGHT, ez], [0, 0, -1]);
  }
  k.anchor("beacon", [SP.x * 10, (SP.y1 + 1.67) * 10 + 1, SP.z * 10], [0, 1, 0]);
  return k.finish();
}
