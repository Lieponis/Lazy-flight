// HAGGLE HARBOUR (station, grand trade market), rebuilt in game style (stage PORTS, Agent 8, 2027-01-02).
// Same shapes as Agent 9's approved concept (docs/concepts/station-architect/haggle-harbour/model.js), built with the same code;
// differences: game paints, windows are single lit faces, and the closed front face of the round EXCHANGE CORE now has THREE docking gates.
//
//   Story: traders meet at the big round EXCHANGE CORE, where the market floor runs round its windowed belt. Six truss ARMS reach out
//   like a star: two hold long WAREHOUSES, two hold open CONTAINER YARDS piled high with cargo boxes, and the top and bottom arms carry
//   clusters of round fuel TANKS. Behind the core stands the stacked EXCHANGE TOWER; big lit BILLBOARDS face arriving ships.
//
// Front = -Z (the gates face -Z), up = +Y, origin = middle of the whole station.
// Gates (stacked on the core's flat front face): Medium on top, Large in the middle, Small below. Room sizes and doors from docs/SIZE-TABLE.md.
// The whole design is scaled evenly (same shape, 2 times bigger than the concept) so the Large bay (52 x 24 x 58) fits inside the core.
//
// Paint zones (colour schemes A/B/C only swap these):
//   paintWhite = hull, paintGrey = panels and trim, metalDark = frames and struts, teal = accent (door frames).

import * as THREE from "three";
import { ModelKit, type ColorName } from "./kit";
import { HAGGLE_SCHEMES } from "./stationsV2Schemes";
import {
  bakeMerged, beamBetween, boxAt, buildGate, circle, DEG, doorOf, groupOf, hexRing, loftRings, nowPaint, plateWithHoles, rect, revolve, rodBetween,
  setWindowColor, use, V, windowPane, type GatePlacement, type P3,
} from "./stationsV2Common";
import type { AssetModel, BuildOptions } from "./types";

/** Concept units to game units: the concept's own x10, times the enlargement that lets the Large bay fit. */
export const HAGGLE_ENLARGE = 2;
export const HAGGLE_SCALE = 10 * HAGGLE_ENLARGE;

const CORE = { R: 3.2, band: 3.1, front: -2.7 };
const ARM_L = 7.0;
/** Where the gates sit, in game units relative to the core axis (y up). Medium above, Large in the middle, Small below. */
export const HAGGLE_GATES: GatePlacement[] = [
  { cls: "Medium", cx: 0, cy: 20 },
  { cls: "Large", cx: 0, cy: 0 },
  { cls: "Small", cx: 0, cy: -17.25 },
];

const HULL: ColorName = "paintWhite";
const TRIM: ColorName = "paintGrey";
const DARK: ColorName = "metalDark";
const ACCENT: ColorName = "teal";

const ARMS = [
  { th: 30 * DEG, kind: "warehouse" }, { th: 90 * DEG, kind: "tanks" }, { th: 150 * DEG, kind: "yard" },
  { th: 210 * DEG, kind: "warehouse" }, { th: 270 * DEG, kind: "tanks" }, { th: 330 * DEG, kind: "yard" },
] as const;

const FACE_Z = CORE.front;
const FACE_R = Math.sqrt(CORE.R ** 2 - CORE.front ** 2);

// ------------------------------------------------------------------ the concept's little helpers

const range = (a: number, b: number, s: number): number[] => {
  const o: number[] = [];
  for (let v = a; v <= b + 1e-9; v += s) o.push(+v.toFixed(4));
  return o;
};
const hash = (...n: number[]): number => {
  let h = 2166136261;
  n.forEach((v) => {
    h = Math.imul(h ^ (v + 7), 16777619);
  });
  return ((h >>> 0) % 1000) / 1000;
};
const place = <T extends THREE.Object3D>(meshes: T[], M: THREE.Matrix4): T[] => {
  meshes.forEach((m) => m.applyMatrix4(M));
  return meshes;
};
/** Frame for an arm at angle th: local x points out along the arm, local y is sideways, local z stays the front-back axis. */
function armFrame(th: number): THREE.Matrix4 {
  const d = new THREE.Vector3(Math.cos(th), Math.sin(th), 0);
  const t = new THREE.Vector3(-Math.sin(th), Math.cos(th), 0);
  return new THREE.Matrix4().makeBasis(d, t, new THREE.Vector3(0, 0, 1));
}
/** A solid ring (annulus) of rectangular section round the station axis. */
const ringBand = (r0: number, r1: number, z0: number, z1: number, seg = 48): THREE.Mesh => revolve([[r0, z0], [r1, z0], [r1, z1], [r0, z1]], seg);
/** Window panes on the flat facets of an n-sided cylinder (axis = local z). */
function facetWindows(R: number, n: number, zs: number[], w: number, h: number, cx = 0, cy = 0, skip: (f: number) => boolean = () => false): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const ap = R * Math.cos(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const f = ((i + 0.5) * 2 * Math.PI) / n;
    if (skip(f)) continue;
    for (const z of zs) out.push(windowPane(w, 0.03, h, cx + ap * Math.cos(f), cy + ap * Math.sin(f), z, f - Math.PI / 2));
  }
  return out;
}
/** A square box truss along local x: four rails, zig-zag bracing and rungs (open-ended: their ends vanish into rails). */
function truss(x0: number, x1: number, h = 0.25, rail = 0.1, brace = 0.05, step = 0.5): THREE.Mesh[] {
  const m: THREE.Mesh[] = [];
  const cs: [number, number][] = [[h, h], [-h, h], [-h, -h], [h, -h]];
  use(DARK);
  cs.forEach(([y, z]) => m.push(beamBetween(V([x0, y, z]), V([x1, y, z]), rail, rail, true)));
  use(TRIM);
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let f = 0; f < 4; f++) {
    const a = cs[f]!;
    const b = cs[(f + 1) % 4]!;
    for (let i = 0; i < n; i++) {
      const xa = x0 + ((x1 - x0) * i) / n;
      const xb = x0 + ((x1 - x0) * (i + 1)) / n;
      const p = i % 2 ? [a, b] : [b, a];
      m.push(beamBetween(V([xa, ...p[0]!]), V([xb, ...p[1]!]), brace, brace, true));
    }
  }
  return m;
}

// ------------------------------------------------------------------ EXCHANGE CORE: globe with a flat front face (the gates wall closes it), market belt, ribs

function coreParts(): THREE.Group {
  const meshes: THREE.Object3D[] = [];
  use(HULL);
  // the globe's skin, left OPEN at the front (the gate wall closes it): rings from the front rim round to the back pole
  const sec: [number, number][] = [[FACE_R, CORE.front]];
  for (let z = -2.55; z <= -1.2; z += 0.15) sec.push([Math.sqrt(CORE.R ** 2 - z * z), +z.toFixed(3)]);
  sec.push([CORE.band, -1.1], [CORE.band, 1.1]);
  for (let z = 1.2; z <= 3.15; z += 0.15) sec.push([Math.sqrt(CORE.R ** 2 - z * z), +z.toFixed(3)]);
  sec.push([0.5, Math.sqrt(CORE.R ** 2 - 0.25)]);
  const skin = loftRings(sec.map(([r, z]) => circle(r, z, 48)), false, true);
  skin.geometry.userData.open = true;
  meshes.push(skin);
  use(TRIM);
  meshes.push(ringBand(3.04, 3.17, -1.16, -1.04), ringBand(3.04, 3.17, 1.04, 1.16));
  meshes.push(ringBand(2.4, 2.56, -2.05, -1.95), ringBand(2.4, 2.56, 1.95, 2.05));
  // the raised ring frame round the gates (the concept's centre panel is gone: the gates are there)
  meshes.push(ringBand(1.4, 1.68, CORE.front - 0.08, CORE.front + 0.02));
  // market belt windows: 7 rows on the belt's flat facets, leaving room where arms join
  const nearArm = (f: number): boolean => ARMS.some((a) => Math.abs(Math.atan2(Math.sin(f - a.th), Math.cos(f - a.th))) < 13 * DEG);
  meshes.push(...facetWindows(CORE.band, 48, range(-0.75, 0.75, 0.25), 0.3, 0.13, 0, 0, nearArm));
  return groupOf(meshes, "core");
}

// ------------------------------------------------------------------ ARMS: a box truss out of the core, with a round collar

function armParts(): THREE.Group {
  const meshes: THREE.Object3D[] = [];
  ARMS.forEach((arm) => {
    const M = armFrame(arm.th);
    const pieces: THREE.Object3D[] = truss(2.7, ARM_L + 0.3);
    use(TRIM);
    const collar = loftRings([circle(0.5, 0, 16), circle(0.5, 0.8, 16), circle(0.38, 1.0, 16)]);
    collar.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(2.75, 0, 0));
    pieces.push(collar);
    meshes.push(...place(pieces, M));
  });
  // the tower's truss out of the back
  const TM = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0));
  meshes.push(...place(truss(2.9, 6.6), TM));
  return groupOf(meshes, "arms");
}

// ------------------------------------------------------------------ MODULES at the arm tips

function moduleParts(): THREE.Group[] {
  const warehouses: THREE.Object3D[] = [];
  const tanks: THREE.Object3D[] = [];
  const yards: THREE.Object3D[] = [];
  const signs: THREE.Object3D[] = [];
  const lamps: THREE.Object3D[] = [];
  ARMS.forEach((arm, ai) => {
    const M = armFrame(arm.th);
    const L = ARM_L;
    if (arm.kind === "warehouse") {
      // long warehouse can lying front-to-back, windows all round except the arm side
      const cx = L + 1.25;
      const r = 1.2;
      const body: THREE.Object3D[] = [];
      use(HULL);
      body.push(loftRings([circle(0.7, -2.3, 24, cx), circle(1.1, -2.15, 24, cx), circle(r, -1.95, 24, cx), circle(r, 1.95, 24, cx), circle(1.1, 2.15, 24, cx), circle(0.7, 2.3, 24, cx)]));
      use(TRIM);
      [-1.0, 1.0].forEach((z) => body.push(loftRings([circle(r + 0.05, z - 0.08, 24, cx), circle(r + 0.05, z + 0.08, 24, cx)])));
      body.push(...facetWindows(r, 24, range(-1.75, -1.2, 0.18).concat(range(-0.75, 0.75, 0.25), range(1.2, 1.75, 0.18)), 0.22, 0.12, cx, 0, (f) => Math.cos(f) < -0.55));
      warehouses.push(...place(body, M));
      // billboard facing arriving ships, on two struts from the front cap
      const sign: THREE.Object3D[] = [];
      use(DARK);
      sign.push(boxAt(1.8, 3.0, 0.12, cx, 0, -3.0));
      [-0.3, 0.3].forEach((dy) => sign.push(rodBetween(V([cx, dy, -2.25]), V([cx, dy, -2.97]), 0.06, 8, true)));
      use(TRIM);
      ([[0, 1.56, 1.98, 0.2], [0, -1.56, 1.98, 0.2], [0.96, 0, 0.18, 3.3], [-0.96, 0, 0.18, 3.3]] as const).forEach(([dx, dy, sx, sy]) =>
        sign.push(boxAt(dy ? sx : 0.18, dy ? 0.18 : sy, 0.2, cx + dx, dy, -3.0)),
      );
      [-0.45, 0, 0.45].forEach((dx, k) => {
        use(k === 1 ? "yellow" : "cyan", "glow");
        sign.push(boxAt(0.2, k === 1 ? 2.4 : 1.8, 0.04, cx + dx, 0, -3.09));
      });
      signs.push(...place(sign, M));
      const lamp: THREE.Object3D[] = [];
      use(DARK);
      lamp.push(rodBetween(V([cx, 0, 2.25]), V([cx, 0, 2.85]), 0.035, 6, true));
      use("lightRed", ai % 2 ? "blinkA" : "blinkB");
      lamp.push(boxAt(0.16, 0.16, 0.16, cx, 0, 2.9));
      lamps.push(...place(lamp, M));
    }
    if (arm.kind === "tanks") {
      // three round fuel tanks round a hex hub
      const t: THREE.Object3D[] = [];
      use(DARK);
      const hubM = loftRings([hexRing(0.32, 0), hexRing(0.45, 0.15), hexRing(0.45, 2.05), hexRing(0.32, 2.2)]);
      hubM.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(L - 0.05, 0, 0));
      t.push(hubM);
      [90, 210, 330].forEach((deg) => {
        const y = 0.95 * Math.cos(deg * DEG);
        const z = 0.95 * Math.sin(deg * DEG);
        const cx = L + 1.1;
        use(HULL);
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 9), nowPaint());
        s.position.set(cx, y, z);
        t.push(s);
        use(TRIM);
        const belt = new THREE.Mesh(new THREE.TorusGeometry(0.79, 0.045, 4, 20), nowPaint());
        belt.position.set(cx, y, z);
        belt.rotation.y = Math.PI / 2;
        t.push(belt);
        use(DARK);
        t.push(rodBetween(V([cx - 0.75, y * 0.6, z * 0.6]), V([cx - 0.75, y * 0.35, z * 0.35]), 0.07, 6, true));
      });
      tanks.push(...place(t, M));
      const lamp: THREE.Object3D[] = [];
      use(DARK);
      lamp.push(rodBetween(V([L + 2.1, 0, 0]), V([L + 2.75, 0, 0]), 0.035, 6, true));
      use("lightRed", ai % 2 ? "blinkA" : "blinkB");
      lamp.push(boxAt(0.16, 0.16, 0.16, L + 2.8, 0, 0));
      lamps.push(...place(lamp, M));
    }
    if (arm.kind === "yard") {
      // open container yard: a deck with cargo containers stacked on both faces
      const deck: THREE.Object3D[] = [];
      const boxes: THREE.Object3D[] = [];
      const cargo: ColorName[] = ["orange", "teal", "red", "blue", "yellow", "rust"];
      use(DARK);
      deck.push(boxAt(0.8, 0.9, 0.9, L + 0.1, 0, 0)); // head block the truss ends in
      use(TRIM);
      deck.push(boxAt(2.7, 2.7, 0.14, L + 1.7, 0, 0));
      ([[L + 1.7, 1.33, 2.7, 0.08], [L + 1.7, -1.33, 2.7, 0.08], [L + 3.02, 0, 0.08, 2.74]] as const).forEach(([x, y, sx, sy]) => deck.push(boxAt(sx, sy, 0.22, x, y, 0)));
      [1, -1].forEach((side) =>
        [0, 1, 2, 3].forEach((i) =>
          [-0.62, 0.62].forEach((y, j) => {
            const h = 1 + Math.floor(hash(ai, side, i, j) * 3);
            const x = L + 0.85 + i * 0.55;
            for (let k = 0; k < h; k++) {
              const z = side * (0.07 - 0.005 + 0.25 + k * 0.5);
              use(cargo[Math.floor(hash(ai, side, i, j, k, 9) * cargo.length)]!);
              // a container: a slightly slimmer body with a thin grey end plate at each end (as in the concept, but no shared faces and nothing poking into its neighbours)
              boxes.push(boxAt(0.46, 1.16, 0.46, x, y, z));
              use(TRIM);
              [-0.58, 0.58].forEach((e) => boxes.push(boxAt(0.5, 0.04, 0.5, x, y + e, z)));
            }
          }),
        ),
      );
      yards.push(...place([...deck, ...boxes], M));
      // billboard on a rod in front of the yard
      const sign: THREE.Object3D[] = [];
      use(DARK);
      sign.push(rodBetween(V([L + 2.95, 0, -0.05]), V([L + 2.95, 0, -2.08]), 0.08, 8, true));
      sign.push(boxAt(1.6, 2.6, 0.12, L + 2.95, 0, -2.1));
      use(TRIM);
      [1.36, -1.36].forEach((dy) => sign.push(boxAt(1.78, 0.16, 0.2, L + 2.95, dy, -2.1)));
      [0.75, -0.75].forEach((dx) => sign.push(boxAt(0.16, 2.88, 0.2, L + 2.95 + dx, 0, -2.1)));
      [-0.35, 0.35].forEach((dx, k) => {
        use(k ? "cyan" : "yellow", "glow");
        sign.push(boxAt(0.2, k ? 1.6 : 2.1, 0.04, L + 2.95 + dx, 0, -2.19));
      });
      signs.push(...place(sign, M));
      const lamp: THREE.Object3D[] = [];
      [1.3, -1.3].forEach((y, yi) =>
        [1, -1].forEach((s, si) => {
          use("lightRed", (yi + si) % 2 ? "blinkA" : "blinkB");
          lamp.push(boxAt(0.14, 0.14, 0.14, L + 2.98, y, s * 0.14));
        }),
      );
      lamps.push(...place(lamp, M));
    }
  });
  return [groupOf(warehouses, "warehouses"), groupOf(tanks, "tanks"), groupOf(yards, "yards"), groupOf(signs, "billboards"), groupOf(lamps, "beacons")];
}

// ------------------------------------------------------------------ EXCHANGE TOWER (behind the core) and its beacon

function towerParts(): THREE.Group[] {
  const t: THREE.Object3D[] = [];
  use(HULL);
  t.push(loftRings([circle(0.8, 6.2, 24), circle(1.05, 6.35, 24), circle(1.05, 9.5, 24), circle(0.7, 9.65, 24)]));
  [0, 1, 2].forEach((k) => {
    const z0 = 6.45 + k * 1.0;
    use(TRIM);
    t.push(loftRings([circle(1.0, z0, 24), circle(1.8, z0 + 0.12, 24), circle(1.8, z0 + 0.5, 24), circle(1.0, z0 + 0.62, 24)]));
    t.push(...facetWindows(1.8, 24, [z0 + 0.31], 0.36, 0.2));
  });
  use(DARK);
  const dish = revolve([[0.001, 0.0], [0.9, -0.28], [0.95, -0.24], [0.001, 0.08]], 24);
  dish.position.set(0, 0, 10.05);
  dish.rotation.x = Math.PI;
  t.push(dish);
  t.push(rodBetween(V([0, 0, 9.6]), V([0, 0, 10.1]), 0.1, 8, true));
  const b: THREE.Object3D[] = [];
  use(DARK);
  b.push(rodBetween(V([0.6, 0, 9.55]), V([0.6, 0, 10.6]), 0.035, 6, true));
  use("lightRed", "blinkA");
  b.push(boxAt(0.16, 0.16, 0.16, 0.6, 0, 10.65));
  // lamps on the core's front ring frame
  [0, 90, 180, 270].forEach((d, i) => {
    use("lightRed", i % 2 ? "blinkA" : "blinkB");
    b.push(boxAt(0.18, 0.18, 0.14, 1.54 * Math.cos(d * DEG), 1.54 * Math.sin(d * DEG), CORE.front - 0.12));
  });
  return [groupOf(t, "tower"), groupOf(b, "towerBeacons")];
}

/** Builds the station's parts (concept coordinates, not yet scaled). */
export function haggleRoot(): THREE.Group {
  setWindowColor("window");
  const root = new THREE.Group();
  root.add(coreParts(), armParts(), ...moduleParts(), ...towerParts());
  return root;
}

export function buildHaggleHarbour(o: BuildOptions = {}): AssetModel {
  const scheme = HAGGLE_SCHEMES[o.variant ?? 0] ?? HAGGLE_SCHEMES[0]!;
  const k = new ModelKit({ recolour: scheme.recolour });
  const root = haggleRoot();
  root.scale.setScalar(HAGGLE_SCALE);
  root.updateMatrixWorld(true);
  // Centre the station on the origin lengthways (the axis stays on x = y = 0).
  const box = new THREE.Box3().setFromObject(root);
  const shiftZ = -((box.min.z + box.max.z) / 2);
  root.position.z = shiftZ;
  root.updateMatrixWorld(true);
  bakeMerged(k, root);

  // The front face of the core: a round wall with the three gate doors cut out, facing -Z.
  const S = HAGGLE_SCALE;
  const z0 = FACE_Z * S + shiftZ;
  const disc: [number, number][] = circle(FACE_R * S, 0, 48).map((p) => [p[0], p[1]]);
  const doors = HAGGLE_GATES.map((g) => {
    const d = doorOf(g);
    return rect(d.cx, d.cy, d.w, d.h);
  });
  k.add("core front wall", plateWithHoles(disc, doors, z0, -1), HULL);
  for (const g of HAGGLE_GATES) buildGate(k, z0, g, { floor: TRIM, wall: DARK, frame: ACCENT, strip: "cyan", mark: "yellow" });

  // Other anchors.
  k.anchor("beacon", [0.6 * S, 0, 10.65 * S + shiftZ], [0, 1, 0]);
  const model = k.finish();
  model.update(0);
  return model;
}

export type { P3 };
