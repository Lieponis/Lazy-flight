// STACKOPOLIS (outpost, grand sci-fi trade depot), rebuilt in game style (stage PORTS, Agent 8, 2027-01-02).
// Same shapes as Agent 9's approved concept (docs/concepts/station-architect/stackopolis/model.js), built with the same code;
// differences: game paints (containers and cranes get colour), windows are single lit faces, and THREE LANDING PADS (Small 9, Medium 20,
// Large 44 wide) now stand in front of the control block, each joined to it by a covered walkway. The pads and walkways are the same as
// Crunchworks' (same control block size), built by the same functions.
//
//   Story: cargo from across the sector lands here. Two gantry cranes roll along rails over a yard of stacked containers, a tall rack tower
//   swallows containers into its slots, enclosed cargo tubes carry goods to the big warehouse and the control block, fuel tanks keep the
//   haulers topped up. Visitors check in at the control block in front.
//
// Front = -Z (ships park facing -Z), up = +Y, ground = y 0 (no ground is modelled: the underside of everything is at y = 0).
// Paint zones (colour schemes only swap these): paintWhite = hull, paintGrey = floors and trim, metalDark = frames and struts, teal = accent.

import * as THREE from "three";
import { ModelKit, type ColorName } from "./kit";
import { STACKOPOLIS_SCHEMES } from "./stationsV2Schemes";
import { bakeMerged, beamBetween, boxAt, circle, groupOf, loftRings, nowPaint, revolve, rodBetween, use, V } from "./stationsV2Common";
import {
  bandAround, bevelBlock, CLASSES, faceWin, PAD_HEIGHT, PADS, padEntrancePoint, padParts, range, span, tiltWin, tube, upright, wayParts,
} from "./outpostsV2Crunchworks";
import type { AssetModel, BuildOptions } from "./types";

const HULL: ColorName = "paintWhite";
const TRIM: ColorName = "paintGrey";
const DARK: ColorName = "metalDark";
const ACCENT: ColorName = "teal";

const hash = (...n: number[]): number => {
  let h = 2166136261;
  n.forEach((v) => {
    h = Math.imul(h ^ (v + 7), 16777619);
  });
  return ((h >>> 0) % 1000) / 1000;
};
const BOX_COLOURS: ColorName[] = ["orange", "teal", "rust", "blue", "yellow", "red"];

// a cargo container lying along x, bottom at y: body (plus two end frames when `frames`)
const CL = 1.2;
const CH = 0.5;
const CW = 0.5;
function container(x: number, y: number, z: number, out: THREE.Object3D[], colour: ColorName, frames = true): void {
  use(colour);
  out.push(boxAt(CL, CH, CW, x, y + CH / 2, z));
  if (frames) [-1, 1].forEach((s) => out.push(boxAt(0.06, CH - 0.04, CW + 0.04, x + s * (CL / 2 - 0.02), y + CH / 2, z)));
}
const cylZ = (r: number, len: number, x: number, y: number, z: number): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), nowPaint());
  m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  return m;
};

const YARD = { x0: -7.0, x1: 7.0, z0: -1.0, z1: 6.0, top: 0.2 };
const RK = { x0: 7.7, z0: -0.2, nx: 2, nz: 6, ny: 7, sx: 1.35, sz: 0.62, sy: 0.62, y0: 0.5 };
const WH = { x0: -6.2, x1: 4.2, z0: 7.0, z1: 11.0, h: 3.4 };

function yardParts(): THREE.Group {
  const y: THREE.Object3D[] = [];
  use(TRIM);
  y.push(bevelBlock(YARD.x0, YARD.x1, YARD.z0, YARD.z1, YARD.top, 0.4, 0.05));
  use(DARK);
  [-0.6, 5.6].forEach((z) => y.push(boxAt(YARD.x1 - YARD.x0 - 0.4, 0.1, 0.16, 0, YARD.top + 0.04, z)));
  use("yellow");
  [2.05, 2.85].forEach((z) => range(-6.4, 6.4, 0.8).forEach((x) => y.push(boxAt(0.4, 0.04, 0.06, x, YARD.top + 0.01, z))));
  return groupOf(y, "yard");
}

function stackParts(): THREE.Group {
  const c: THREE.Object3D[] = [];
  const cols = [-5.6, -4.3, -3.0, -0.6, 0.7, 2.1, 4.5, 5.8];
  const rows = [0.3, 0.9, 1.5, 3.4, 4.0, 4.6];
  cols.forEach((x, i) =>
    rows.forEach((z, j) => {
      const n = Math.floor(hash(i, j) * 4.99);
      for (let k = 0; k < n; k++) container(x, YARD.top - 0.005 + k * CH, z, c, BOX_COLOURS[Math.floor(hash(i, j, k, 3) * 6)]!);
    }),
  );
  return groupOf(c, "containers");
}

function craneParts(): THREE.Group[] {
  const out: THREE.Group[] = [];
  const beacons: THREE.Object3D[] = [];
  ([[-1.85, 2.45, 1.9], [3.35, 4.0, 2.55]] as const).forEach(([cx, tz, hookY], n) => {
    const g: THREE.Object3D[] = [];
    const top = 4.5;
    [-0.6, 5.6].forEach((z) => {
      use(DARK);
      g.push(bevelBlock(cx - 0.95, cx + 0.95, z - 0.28, z + 0.28, 0.42, 0.1, 0.06, YARD.top + 0.09)); // bogie
      [-0.75, 0.75].forEach((dx) => g.push(cylZ(0.13, 0.62, cx + dx, YARD.top + 0.13, z)));
      use("yellow");
      [-0.6, 0.6].forEach((dx) => g.push(beamBetween(V([cx + dx, YARD.top + 0.45, z]), V([cx + dx * 0.7, top + 0.05, z]), 0.26, 0.3))); // legs lean in
      g.push(boxAt(1.2, 0.22, 0.26, cx, 2.4, z)); // knee brace
    });
    use("yellow");
    [-0.5, 0.5].forEach((dx) => g.push(bevelBlock(cx + dx - 0.18, cx + dx + 0.18, -1.2, 6.2, 0.5, 0.06, 0.08, top))); // girders
    use(DARK);
    g.push(boxAt(1.5, 0.36, 0.36, cx, top + 0.25, -1.0), boxAt(1.5, 0.36, 0.36, cx, top + 0.25, 6.0)); // end beams (wider than the girders so no faces share a plane)
    // trolley, machinery house, hanging cab
    use(TRIM);
    g.push(bevelBlock(cx - 0.75, cx + 0.75, tz - 0.45, tz + 0.45, 0.45, 0.12, 0.08, top + 0.48));
    use(HULL);
    g.push(span(cx + 0.55, top - 0.55, tz - 0.3, cx + 0.95, top + 0.02, tz + 0.3));
    g.push(faceWin(0.3, 0.28, cx + 0.95, top - 0.27, tz, 1, 0));
    // cables and spreader frame, with a container hanging from it
    use(DARK);
    ([[-0.45, -0.18], [0.45, -0.18], [-0.45, 0.18], [0.45, 0.18]] as const).forEach(([dx, dz]) => g.push(rodBetween(V([cx + dx, top + 0.5, tz + dz]), V([cx + dx, hookY + 0.08, tz + dz]), 0.015, 4, true)));
    g.push(boxAt(1.25, 0.1, 0.55, cx, hookY + 0.05, tz));
    container(cx, hookY - CH, tz, g, n ? "teal" : "orange");
    out.push(groupOf(g, `crane ${n + 1}`));
    use("lightRed", n ? "blinkA" : "blinkB");
    beacons.push(boxAt(0.14, 0.14, 0.14, cx - 0.5, top + 0.57, -1.0), boxAt(0.14, 0.14, 0.14, cx + 0.5, top + 0.57, 6.0));
  });
  out.push(groupOf(beacons, "craneBeacons"));
  return out;
}

function rackParts(): THREE.Group[] {
  const r: THREE.Object3D[] = [];
  const x1 = RK.x0 + RK.nx * RK.sx;
  const z1 = RK.z0 + RK.nz * RK.sz;
  const yTop = RK.y0 + RK.ny * RK.sy;
  use(TRIM);
  r.push(bevelBlock(RK.x0 - 0.25, x1 + 0.25, RK.z0 - 0.25, z1 + 0.25, RK.y0, 0.2, 0.06));
  use(DARK);
  for (let i = 0; i <= RK.nx; i++) for (let j = 0; j <= RK.nz; j++) r.push(boxAt(0.1, yTop - RK.y0 + 0.02, 0.1, RK.x0 + i * RK.sx, (RK.y0 + yTop) / 2, RK.z0 + j * RK.sz));
  use(TRIM);
  for (let k = 0; k <= RK.ny; k++) {
    const y = RK.y0 + k * RK.sy;
    for (let i = 0; i <= RK.nx; i++) r.push(boxAt(0.08, 0.06, z1 - RK.z0 + 0.06, RK.x0 + i * RK.sx, y, (RK.z0 + z1) / 2));
  }
  for (let i = 0; i < RK.nx; i++)
    for (let j = 0; j < RK.nz; j++)
      for (let k = 0; k < RK.ny; k++)
        if (hash(i, j, k, 9) < 0.72) container(RK.x0 + (i + 0.5) * RK.sx, RK.y0 + k * RK.sy + 0.03, RK.z0 + (j + 0.5) * RK.sz, r, BOX_COLOURS[Math.floor(hash(i, j, k, 5) * 6)]!, false);
  use(HULL);
  r.push(bevelBlock(RK.x0 - 0.2, x1 + 0.2, RK.z0 - 0.2, z1 + 0.2, 0.7, 0.2, 0.2, yTop)); // crown
  // lift rail and carriage on the yard-side face
  use(DARK);
  r.push(boxAt(0.12, yTop - RK.y0, 0.12, RK.x0 - 0.12, (RK.y0 + yTop) / 2, RK.z0 + 0.05));
  use("yellow");
  r.push(span(RK.x0 - 0.45, 2.3, RK.z0 - 0.0, RK.x0 - 0.02, 2.7, RK.z0 + 0.5));
  const b: THREE.Object3D[] = [];
  use(DARK);
  b.push(rodBetween(V([x1 - 0.3, yTop + 0.68, z1 - 0.3]), V([x1 - 0.3, yTop + 1.6, z1 - 0.3]), 0.03, 6, true));
  use("lightRed", "blinkA");
  b.push(boxAt(0.13, 0.13, 0.13, x1 - 0.3, yTop + 1.62, z1 - 0.3));
  return [groupOf(r, "rack"), groupOf(b, "rackBeacon")];
}

function warehouseParts(): THREE.Group {
  const w: THREE.Object3D[] = [];
  use(HULL);
  w.push(bevelBlock(WH.x0, WH.x1, WH.z0, WH.z1, WH.h, 0.8, 0.5));
  use(TRIM);
  w.push(bandAround(WH.x0, WH.x1, WH.z0, WH.z1, 0.8, 0.5), bandAround(WH.x0, WH.x1, WH.z0, WH.z1, 0.8, 2.2));
  [-4.0, -1.0, 2.0].forEach((x) => {
    use(DARK);
    w.push(span(x - 0.9, 0, WH.z0 - 0.08, x + 0.9, 1.9, WH.z0 + 0.02));
    use(TRIM);
    range(0.3, 1.7, 0.2).forEach((y) => w.push(span(x - 0.9, y - 0.015, WH.z0 - 0.1, x + 0.9, y + 0.015, WH.z0 - 0.07)));
    use(ACCENT);
    w.push(span(x - 1.0, 1.9, WH.z0 - 0.12, x + 1.0, 2.05, WH.z0 + 0.02));
  });
  range(WH.z0 + 1.0, WH.z1 - 1.0, 0.32).forEach((z) => [-1, 1].forEach((s) => [1.2, 1.7].forEach((y) => w.push(faceWin(0.2, 0.3, s < 0 ? WH.x0 : WH.x1, y, z, s, 0)))));
  use(TRIM);
  [-4.5, -2.2, 0.1, 2.4].forEach((x) => w.push(bevelBlock(x - 0.4, x + 0.4, 8.4, 9.6, 0.4, 0.1, 0.08, WH.h - 0.02)));
  return groupOf(w, "warehouse");
}

function controlParts(): THREE.Group[] {
  const c: THREE.Object3D[] = [];
  const x0 = -2.0;
  const x1 = 2.0;
  const z0 = -3.8;
  const z1 = YARD.z0 + 0.3;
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
  // raked visor office on the roof
  use(HULL);
  c.push(loftRings([[[x0 + 0.5, h - 0.02, z0 + 0.5], [x0 + 0.5, h + 0.75, z0 + 0.9], [x0 + 0.5, h + 0.75, z1 - 0.6], [x0 + 0.5, h - 0.02, z1 - 0.6]], [[x1 - 0.5, h - 0.02, z0 + 0.5], [x1 - 0.5, h + 0.75, z0 + 0.9], [x1 - 0.5, h + 0.75, z1 - 0.6], [x1 - 0.5, h - 0.02, z1 - 0.6]]]));
  const rakeN = new THREE.Vector3(0, 0.4, -0.77);
  range(x0 + 0.75, x1 - 0.75, 0.36).forEach((x) => c.push(tiltWin(0.26, 0.5, new THREE.Vector3(x, h + 0.37, z0 + 0.7), rakeN)));
  range(z0 + 0.5, z1 - 0.5, 0.33).forEach((z) => c.push(faceWin(0.2, 0.3, x0, 1.25, z, -1, 0), faceWin(0.2, 0.3, x1, 1.25, z, 1, 0)));
  use(DARK);
  const d = revolve([[0.001, 0], [0.35, 0.12], [0.37, 0.1], [0.001, -0.03]], 16);
  d.rotation.set(-Math.PI / 2 + 0.7, -0.4, 0);
  d.position.set(-1.2, h + 1.1, -1.5);
  c.push(rodBetween(V([-1.2, h + 0.73, -1.5]), V([-1.2, h + 1.1, -1.5]), 0.05, 6), d);
  const b: THREE.Object3D[] = [];
  use("lightRed", "blinkA");
  b.push(boxAt(0.14, 0.14, 0.14, -1.8, 0.35, z0 - 0.02)); // front lamps sit beside the walkways
  use("lightRed", "blinkB");
  b.push(boxAt(0.14, 0.14, 0.14, 1.8, 0.35, z0 - 0.02));
  return [groupOf(c, "control"), groupOf(b, "controlBeacons")];
}

function tubeParts(): THREE.Group {
  const c: THREE.Object3D[] = [];
  const crownY = RK.y0 + RK.ny * RK.sy + 0.33;
  // both tubes plug into the rack tower's solid crown and into the warehouse / control block walls
  c.push(...tube(V([WH.x1 - 0.5, 2.5, 8.8]), V([RK.x0 + 1.35, crownY, RK.z0 + 6 * RK.sz - 0.35]), [0.45]));
  c.push(...tube(V([RK.x0 + 0.5, crownY, RK.z0 + 0.2]), V([1.6, 1.5, -2.2]), [0.55, 0.8]));
  return groupOf(c, "tubes");
}

function fuelParts(): THREE.Group[] {
  const f: THREE.Object3D[] = [];
  const bx = -10.0;
  const bz = 2.5;
  use(TRIM);
  f.push(...upright([revolve([[0.001, 0], [2.4, 0], [2.4, 0.2], [2.25, 0.3], [0.001, 0.3]], 32)], bx, bz));
  const spots = [[-0.9, -0.8], [1.0, -0.6], [0.0, 1.0]] as const;
  spots.forEach(([dx, dz]) => {
    use(HULL);
    const t: THREE.Object3D[] = [loftRings([circle(0.7, 0.28, 16), circle(0.78, 0.5, 16), circle(0.78, 2.9, 16), circle(0.55, 3.25, 16), circle(0.25, 3.35, 16)])];
    use(ACCENT);
    [1.2, 2.2].forEach((y) => t.push(loftRings([circle(0.83, y - 0.06, 16), circle(0.83, y + 0.06, 16)])));
    f.push(...upright(t, bx + dx, bz + dz));
  });
  use(DARK);
  const hub = V([bx, 0.9, bz - 0.15]);
  f.push(...upright([loftRings([circle(0.25, 0.28, 12), circle(0.25, 1.1, 12)])], hub.x, hub.z));
  spots.forEach(([dx, dz]) => f.push(rodBetween(hub, V([bx + dx * 0.75, 0.9, bz + dz * 0.75]), 0.07, 8)));
  use(TRIM);
  f.push(bevelBlock(bx + 1.6, bx + 2.6, bz + 0.6, bz + 1.6, 1.1, 0.15, 0.1, 0.28)); // pump house
  use(DARK);
  f.push(rodBetween(V([bx + 0.2, 0.9, bz - 0.05]), V([bx + 1.7, 0.9, bz + 1.1]), 0.07, 8));
  f.push(rodBetween(V([bx + 2.5, 0.7, bz + 1.1]), V([YARD.x0 + 0.2, 0.7, bz + 1.1]), 0.08, 8)); // fuel line to the yard
  [-9.0, -8.1, -7.2].forEach((x) => f.push(boxAt(0.12, 0.65, 0.12, x, 0.325, bz + 1.1)));
  const b: THREE.Object3D[] = [];
  use("lightRed", "blinkB");
  b.push(boxAt(0.13, 0.13, 0.13, bx, 3.4, bz + 1.0));
  return [groupOf(f, "fuel"), groupOf(b, "fuelBeacon")];
}

function mastParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  ([[-13.0, -3.5], [12.5, -3.0], [-13.0, 10.5], [12.5, 10.0]] as const).forEach(([x, z]) => {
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

/** Builds the concept's parts (concept units, not yet scaled). */
export function stackopolisRoot(): THREE.Group {
  const root = new THREE.Group();
  root.add(yardParts(), stackParts(), ...craneParts(), ...rackParts(), warehouseParts(), ...controlParts(), tubeParts(), ...fuelParts(), mastParts());
  return root;
}

export function buildStackopolis(o: BuildOptions = {}): AssetModel {
  const scheme = STACKOPOLIS_SCHEMES[o.variant ?? 0] ?? STACKOPOLIS_SCHEMES[0]!;
  const k = new ModelKit({ recolour: scheme.recolour });
  const root = stackopolisRoot();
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
  const yTop = RK.y0 + RK.ny * RK.sy;
  k.anchor("beacon", [(RK.x0 + RK.nx * RK.sx - 0.3) * 10, (yTop + 1.62) * 10 + 1, (RK.z0 + RK.nz * RK.sz - 0.3) * 10], [0, 1, 0]);
  return k.finish();
}

