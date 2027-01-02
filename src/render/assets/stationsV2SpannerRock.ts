// SPANNER ROCK (station, grand shipyard in an asteroid), rebuilt in game style (stage PORTS, Agent 8, 2027-01-02).
// Same shapes as Agent 9's approved concept (docs/concepts/station-architect/spanner-rock/model.js), built with the same code;
// differences: game paints, windows are single lit faces, and the flat closed front of the ENTRANCE HUB (the gatehouse above the hangar
// mouth) now has THREE docking gates. The hangar mouth below stays what it was: the open REPAIR HANGAR, not a dock.
//
//   Story: miners hollowed out a chunky potato-shaped asteroid and made it the best repair yard in the sector. A huge lit hangar mouth is
//   cut into its front; a long deck slides out carrying an empty ship cradle ringed by welding-light towers. Spare-part racks line the
//   hangar walls, visitors arrive at the gatehouse, the crew lives in habitat pods half-buried in the stone, and big radiator fins at the
//   back shed the heat of the welding.
//
// Front = -Z (the gates face -Z), up = +Y. Gates (all in the gatehouse's front face): Large in the lower middle, Medium upper left, Small
// upper right. Room sizes and doors from docs/SIZE-TABLE.md. The whole design is scaled evenly (2.2 times the concept) so the Large bay fits.
//
// Paint zones (colour schemes only swap these): paintWhite = hull, paintGrey = panels and trim, metalDark = frames and struts,
// teal = accent, hullDark = the rock.

import * as THREE from "three";
import { ModelKit, type ColorName } from "./kit";
import { SPANNER_SCHEMES } from "./stationsV2Schemes";
import {
  bakeMerged, beamBetween, boxAt, buildGate, circle, DEG, doorOf, groupOf, loftRings, nowPaint, plateWithHoles, rect, revolve, rodBetween,
  setWindowColor, use, V, windowPane, type GatePlacement, type P3,
} from "./stationsV2Common";
import type { AssetModel, BuildOptions } from "./types";

export const SPANNER_ENLARGE = 2.2;
export const SPANNER_SCALE = 10 * SPANNER_ENLARGE;

const HULL: ColorName = "paintWhite";
const TRIM: ColorName = "paintGrey";
const DARK: ColorName = "metalDark";
const ACCENT: ColorName = "teal";
const ROCKC: ColorName = "hullDark";

const range = (a: number, b: number, s: number): number[] => {
  const o: number[] = [];
  for (let v = a; v <= b + 1e-9; v += s) o.push(+v.toFixed(4));
  return o;
};
const hash3 = (a: number, b: number): number => {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const place = <T extends THREE.Object3D>(meshes: T[], M: THREE.Matrix4): T[] => {
  meshes.forEach((m) => m.applyMatrix4(M));
  return meshes;
};
const cyl = (r: number, len: number, seg: number): THREE.Mesh => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), nowPaint());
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

// ------------------------------------------------------------------ THE ROCK: a lumpy potato with craters (and the hangar carved into its front)

const ROCK = { R: 6.5, S: new THREE.Vector3(1.15, 0.95, 1.05) };
const CRATERS = (
  [
    [0.6, 0.7, 0.35, 0.3, 0.07], [-0.7, 0.5, 0.5, 0.26, 0.06], [0.2, -0.8, 0.55, 0.33, 0.08], [-0.5, -0.4, 0.75, 0.28, 0.06],
    [0.9, -0.2, 0.4, 0.2, 0.05], [-0.95, -0.1, -0.3, 0.22, 0.06], [0.75, -0.55, -0.35, 0.18, 0.05], [-0.3, -0.9, -0.3, 0.2, 0.06],
    [0.1, 0.35, 0.95, 0.24, 0.06], [-0.8, 0.45, -0.1, 0.13, 0.05], [0.55, 0.2, 0.85, 0.14, 0.05], [-0.25, -0.55, 0.85, 0.12, 0.05],
    [0.85, 0.5, -0.2, 0.12, 0.04], [-0.55, -0.8, 0.3, 0.11, 0.04],
  ] as const
).map(([x, y, z, s, d]) => ({ c: new THREE.Vector3(x, y, z).normalize(), s, d }));
function rockR(v: THREE.Vector3): number {
  let r = 1 + 0.1 * Math.sin(2.1 * v.x + 0.7) * Math.cos(1.7 * v.y - 0.4) + 0.07 * Math.sin(3.3 * v.y + 1.9 * v.z) + 0.05 * Math.cos(4.1 * v.z + 2.3 * v.x) + 0.03 * Math.sin(7 * v.x + 5 * v.y + 3 * v.z);
  r += 0.045 * Math.pow(1 - Math.abs(Math.sin(3.1 * v.x + 2.2 * v.y - 1.3 * v.z)), 3) + 0.035 * Math.pow(1 - Math.abs(Math.sin(-1.7 * v.x + 3.6 * v.z + 0.9 * v.y + 1.1)), 3);
  CRATERS.forEach(({ c, s, d }) => {
    const u = Math.acos(Math.min(1, v.dot(c))) / s;
    if (u < 1) r -= d * (1 - u * u);
    else if (u < 1.45) r += d * 0.4 * Math.sin(((u - 1) / 0.45) * Math.PI);
  });
  return ROCK.R * r;
}
const rockPoint = (v: THREE.Vector3): THREE.Vector3 => v.clone().normalize().multiplyScalar(rockR(v.clone().normalize())).multiply(ROCK.S);
/** A frame sitting on the rock's surface in direction v: local y = outward. */
function surfaceFrame(v: THREE.Vector3, sink = 0): THREE.Matrix4 {
  const d = v.clone().normalize();
  const p = rockPoint(d);
  const e = 0.02;
  let a = new THREE.Vector3(0, 0, 1);
  if (Math.abs(d.z) > 0.9) a = new THREE.Vector3(1, 0, 0);
  const t1 = new THREE.Vector3().crossVectors(d, a).normalize();
  const t2 = new THREE.Vector3().crossVectors(t1, d).normalize();
  const n = new THREE.Vector3()
    .subVectors(rockPoint(d.clone().addScaledVector(t1, e)), rockPoint(d.clone().addScaledVector(t1, -e)))
    .cross(new THREE.Vector3().subVectors(rockPoint(d.clone().addScaledVector(t2, e)), rockPoint(d.clone().addScaledVector(t2, -e))))
    .normalize();
  if (n.dot(d) < 0) n.negate();
  const z = new THREE.Vector3().crossVectors(n, t1).normalize();
  const x = new THREE.Vector3().crossVectors(n, z).normalize();
  return new THREE.Matrix4().makeBasis(x, n, z).setPosition(p.addScaledVector(n, -sink));
}

/** The hangar opening (a rectangle cut into the front of the rock). */
const MOUTH = { w: 7.2, h: 4.0, cy: 0.3, back: -1.6, front: -7.2 };
const FLOOR = MOUTH.cy - MOUTH.h / 2;
const DECK = { w: 5.0, y: MOUTH.cy - MOUTH.h / 2 + 0.2, z0: MOUTH.back + 0.2, z1: -12.0 };
/** The gatehouse above the mouth. */
const HB = { w: 4.8, h: 2.8, cy: 6.7, zf: -6.6, zb: 3.4 }; // the concept has cy 6.2: raised 0.5 so the Large bay clears the rock

function rockParts(): THREE.Group {
  use(ROCKC);
  const g = new THREE.IcosahedronGeometry(1, 10);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const p = rockPoint(v);
    if (p.z < MOUTH.back && Math.abs(p.x) < MOUTH.w / 2 + 0.8 && Math.abs(p.y - MOUTH.cy) < MOUTH.h / 2 + 0.8) p.z = MOUTH.back; // carve the hangar (the collar hides the cut edge)
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  return groupOf([new THREE.Mesh(g, nowPaint())], "rock");
}

// ------------------------------------------------------------------ HANGAR MOUTH: tapered collar (its inner faces are the hangar walls), ribbed back wall, lights

function hangarParts(): THREE.Group {
  const { w, h, cy, back, front } = MOUTH;
  const hx: THREE.Object3D[] = [];
  const rc = (a: number, b: number, c: number, z: number): P3[] =>
    ([[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]] as const).map(([x, y]) => [x, cy + y, z] as P3);
  const inB = rc(w / 2, h / 2, 0.35, back + 0.1);
  const inF = rc(w / 2, h / 2, 0.35, front);
  const outF = rc(w / 2 + 0.6, h / 2 + 0.6, 0.6, front);
  const outM = rc(w / 2 + 1.0, h / 2 + 1.0, 0.8, front + 0.9);
  const outB = rc(w / 2 + 1.9, h / 2 + 1.9, 1.2, back - 1.0);
  use(TRIM);
  hx.push(loftRings([inB, inF, outF, outM, outB, inB], false, false));
  // back wall with ribs
  use(DARK);
  hx.push(boxAt(w + 0.2, h + 0.2, 0.3, 0, cy, back));
  use(TRIM);
  range(-2.4, 2.4, 0.8).forEach((x) => hx.push(boxAt(0.18, h - 0.7, 0.2, x, cy, back - 0.2)));
  hx.push(boxAt(w - 0.4, 0.25, 0.2, 0, cy + 0.6, back - 0.25));
  // ceiling light bars across the hangar
  use("window", "glow");
  [-6.4, -5.2, -4.0, -2.8].forEach((z) => hx.push(boxAt(w - 0.2, 0.12, 0.3, 0, cy + h / 2 - 0.08, z)));
  // lamp strips along the inner edges of the opening
  range(-2.1, 2.1, 0.7).forEach((x) => hx.push(boxAt(0.3, 0.1, 0.16, x, cy + h / 2 - 0.05, front + 0.35)));
  range(-1.05, 1.05, 0.7).forEach((y) => [-1, 1].forEach((s) => hx.push(boxAt(0.1, 0.3, 0.16, s * (w / 2 - 0.05), cy + y, front + 0.35))));
  // lit sign band above the opening
  use("yellow", "glow");
  [0.42, 0.2].forEach((dy, k) => hx.push(boxAt(k ? 3.0 : 4.4, 0.12, 0.06, 0, cy + h / 2 + dy, front - 0.01)));
  return groupOf(hx, "hangar");
}

// ------------------------------------------------------------------ DECK sliding out of the hangar, and the EMPTY SHIP CRADLE

function deckParts(): THREE.Group {
  const d: THREE.Object3D[] = [];
  use(TRIM);
  d.push(boxAt(DECK.w, 0.3, DECK.z0 - DECK.z1, 0, DECK.y, (DECK.z0 + DECK.z1) / 2));
  use(DARK);
  [-1, 1].forEach((s) => {
    d.push(rodBetween(V([s * 2.2, DECK.y - 0.1, -11.4]), V([s * 2.2, MOUTH.cy - MOUTH.h / 2 - 0.35, MOUTH.front + 0.25]), 0.12, 6));
    for (let z = DECK.z1 + 0.2; z < MOUTH.front; z += 0.6) d.push(rodBetween(V([s * 2.42, DECK.y + 0.1, z]), V([s * 2.42, DECK.y + 0.55, z]), 0.025, 4, true));
    use("yellow");
    d.push(beamBetween(V([s * 2.42, DECK.y + 0.55, DECK.z1 + 0.2]), V([s * 2.42, DECK.y + 0.55, MOUTH.front - 0.2]), 0.05, 0.05));
    use(DARK);
  });
  d.push(boxAt(DECK.w + 0.12, 0.5, 0.35, 0, DECK.y - 0.05, DECK.z1 + 0.125)); // end bumper (wider and longer than the slab so no faces share a plane)
  return groupOf(d, "deck");
}

function cradleParts(): THREE.Group {
  const c: THREE.Object3D[] = [];
  const top = DECK.y + 0.15;
  const ky = top + 0.35;
  const z0 = -11.3;
  const z1 = -5.0;
  const n = 8;
  const tips: [number, number, THREE.Vector3][] = [];
  use(DARK);
  c.push(beamBetween(V([0, ky, z0]), V([0, ky, z1]), 0.18, 0.18));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const z = z0 + (z1 - z0) * t;
    const wv = 0.35 + 0.85 * Math.pow(Math.sin(Math.PI * (0.15 + 0.7 * t)), 0.7) * (0.55 + 0.45 * t);
    const hgt = 0.45 + 0.5 * t;
    use("orange");
    c.push(beamBetween(V([-wv * 0.55, ky, z]), V([wv * 0.55, ky, z]), 0.1, 0.1));
    [-1, 1].forEach((s) => {
      c.push(beamBetween(V([s * wv * 0.5, ky, z]), V([s * wv, ky + hgt, z]), 0.1, 0.08));
      tips.push([s, i, V([s * wv, ky + hgt, z])]);
    });
    use(DARK);
    c.push(rodBetween(V([0, top - 0.05, z]), V([0, ky, z]), 0.07, 6, true));
    c.push(boxAt(0.18, 0.08, 0.18, -wv, ky + hgt + 0.04, z), boxAt(0.18, 0.08, 0.18, wv, ky + hgt + 0.04, z)); // soft pads
  }
  use("orange");
  [-1, 1].forEach((s) => {
    const pts = tips.filter((t) => t[0] === s).map((t) => t[2]);
    for (let i = 0; i < pts.length - 1; i++) c.push(rodBetween(pts[i]!, pts[i + 1]!, 0.04, 4, true));
  });
  return groupOf(c, "cradle");
}

function towerParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  ([[-1, -11.0], [1, -11.0], [-1, -8.6], [1, -8.6]] as const).forEach(([s, z]) => {
    const x = s * 2.05;
    const y0 = DECK.y + 0.15;
    const H = 3.4;
    const r = 0.16;
    const legs = [0, 120, 240].map((a) => [x + r * Math.cos(a * DEG), z + r * Math.sin(a * DEG)] as const);
    use(DARK);
    legs.forEach(([lx, lz]) => all.push(rodBetween(V([lx, y0 - 0.05, lz]), V([lx, y0 + H, lz]), 0.035, 4, true)));
    for (let k = 0; k < 7; k++) {
      const ya = y0 + (k * H) / 7;
      const yb = y0 + ((k + 1) * H) / 7;
      legs.forEach((l, i) => {
        const m = legs[(i + 1) % 3]!;
        all.push(rodBetween(V([l[0], ya, l[1]]), V([m[0], yb, m[1]]), 0.018, 3, true));
      });
    }
    all.push(boxAt(0.5, 0.12, 0.5, x, y0 + H, z));
    all.push(rodBetween(V([x, y0 + H, z]), V([x - s * 0.6, y0 + H + 0.3, z]), 0.04, 4));
    use(TRIM);
    all.push(boxAt(0.42, 0.24, 0.3, x - s * 0.7, y0 + H + 0.25, z, s * 0.5)); // lamp head
    use("window", "glow");
    all.push(boxAt(0.06, 0.2, 0.26, x - s * 0.7 - s * 0.2 * Math.cos(0.5), y0 + H + 0.25 - 0.2 * Math.sin(0.5) - 0.01, z, s * 0.5)); // lamp glass
  });
  return groupOf(all, "towers");
}

// ------------------------------------------------------------------ SPARE-PART RACKS inside the hangar

function engineAlongZ(x: number, y: number, z: number, len = 1.1, r = 0.3): THREE.Mesh[] {
  return [
    loftRings([circle(r * 0.85, z - len / 2, 10, x, y), circle(r, z - len / 2 + 0.1, 10, x, y), circle(r, z + len / 2 - 0.25, 10, x, y), circle(r * 0.65, z + len / 2, 10, x, y)]),
    loftRings([circle(r * 0.62, z + len / 2 - 0.02, 10, x, y), circle(r * 0.95, z + len / 2 + 0.3, 10, x, y)], false, true),
  ];
}
function rackParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  const crate: ColorName[] = ["orange", "teal", "rust", "blue", "yellow", "red"];
  [-1, 1].forEach((side) => {
    const xo = side * (MOUTH.w / 2 - 0.05);
    const xi = side * (MOUTH.w / 2 - 0.95);
    const xm = (xo + xi) / 2;
    const za = -2.1;
    const zb = -6.7;
    use(DARK);
    [za, (za + zb) / 2, zb].forEach((z) => [xo, xi].forEach((x) => all.push(boxAt(0.12, 3.0, 0.12, x - side * 0.06, FLOOR + 1.48, z))));
    use(TRIM);
    [0.2, 1.1, 2.0, 2.9].forEach((y) => all.push(boxAt(0.92, 0.08, za - zb + 0.2, xm, FLOOR + y, (za + zb) / 2)));
    use(HULL);
    [-2.9, -4.4, -5.9].forEach((z) => all.push(...engineAlongZ(xm, FLOOR + 0.24 + 0.3, z)));
    use(TRIM);
    [-3.0, -5.5].forEach((z, k) => [0, 1, 2, 3, 4].forEach((i) => all.push(boxAt(0.8 - i * 0.04, 0.06, 1.8 - i * 0.12, xm, FLOOR + 1.14 + 0.03 + i * 0.06, z + k * 0.1))));
    [-2.5, -3.2, -3.9, -4.7, -5.4, -6.2].forEach((z, k) => {
      const hh = 0.35 + hash3(k, side) * 0.35;
      use(crate[(k + (side > 0 ? 2 : 0)) % crate.length]!);
      all.push(boxAt(0.6 + (k % 2) * 0.15, hh, 0.55, xm, FLOOR + 2.04 + hh / 2, z));
    });
    use(TRIM);
    [-3.4, -5.0].forEach((z) => all.push(boxAt(0.1, 0.8, 1.2, xo - side * 0.12, FLOOR + 2.94 + 0.4, z)));
  });
  return groupOf(all, "racks");
}

// ------------------------------------------------------------------ CLUTTER: busy work gear on the deck and the hangar floor

function clutterParts(): THREE.Group {
  const c: THREE.Object3D[] = [];
  const top = DECK.y + 0.15;
  const crateStack = (x: number, z: number, n: number, seed: number): void => {
    let y = top;
    const cols: ColorName[] = ["orange", "rust", "teal", "yellow"];
    for (let i = 0; i < n; i++) {
      const s = 0.55 - i * 0.07;
      const hh = 0.38 + hash3(seed, i) * 0.12;
      use(cols[(seed + i) % cols.length]!);
      c.push(boxAt(s, hh, s, x + (hash3(i, seed) - 0.5) * 0.08, y + hh / 2 - 0.005, z));
      y += hh - 0.01;
    }
  };
  const barrels = (x: number, z: number, n: number): void => {
    use("blue");
    for (let i = 0; i < n; i++) {
      const b = cyl(0.15, 0.5, 8);
      b.position.set(x + (i % 2) * 0.32, top + 0.25, z + Math.floor(i / 2) * 0.32);
      c.push(b);
    }
  };
  const bottles = (x: number, z: number): void => {
    use(DARK);
    c.push(boxAt(0.5, 0.08, 0.3, x, top + 0.03, z), boxAt(0.5, 0.06, 0.08, x, top + 0.83, z + 0.05));
    use("red");
    [-0.16, 0, 0.16].forEach((dx) => c.push(rodBetween(V([x + dx, top, z]), V([x + dx, top + 0.85, z]), 0.065, 6)));
  };
  const reel = (x: number, z: number): void => {
    use("yellow");
    const d = cyl(0.28, 0.35, 10);
    d.rotation.z = Math.PI / 2;
    d.position.set(x, top + 0.28, z);
    c.push(d);
    use(DARK);
    c.push(boxAt(0.5, 0.1, 0.3, x, top + 0.04, z));
  };
  const pallet = (x: number, z: number, seed: number): void => {
    use(TRIM);
    c.push(boxAt(0.9, 0.12, 0.9, x, top + 0.05, z));
    use("rust");
    ([[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]] as const).forEach(([dx, dz], i) => {
      const hh = 0.2 + hash3(seed, i) * 0.25;
      c.push(boxAt(0.36, hh, 0.36, x + dx, top + 0.1 + hh / 2, z + dz));
    });
  };
  const cart = (x: number, z: number): void => {
    use("teal");
    c.push(boxAt(0.5, 0.35, 0.8, x, top + 0.32, z));
    use(DARK);
    c.push(boxAt(0.5, 0.05, 0.8, x, top + 0.5, z), rodBetween(V([x, top + 0.5, z + 0.4]), V([x, top + 0.9, z + 0.55]), 0.025, 4));
    ([[-0.2, -0.3], [0.2, -0.3], [-0.2, 0.3], [0.2, 0.3]] as const).forEach(([dx, dz]) => {
      const w = cyl(0.08, 0.06, 8);
      w.rotation.z = Math.PI / 2;
      w.position.set(x + dx, top + 0.08, z + dz);
      c.push(w);
    });
  };
  const forklift = (x: number, z: number): void => {
    use("yellow");
    c.push(boxAt(0.7, 0.45, 1.0, x, top + 0.42, z), boxAt(0.6, 0.06, 0.6, x, top + 1.15, z + 0.1));
    use(DARK);
    ([[-0.28, -0.15], [0.28, -0.15], [-0.28, 0.35], [0.28, 0.35]] as const).forEach(([dx, dz]) => c.push(rodBetween(V([x + dx, top + 0.6, z + dz]), V([x + dx, top + 1.16, z + dz]), 0.025, 4, true)));
    [-0.3, 0.3].forEach((dx) => {
      c.push(boxAt(0.08, 1.2, 0.08, x + dx * 0.8, top + 0.7, z - 0.55), boxAt(0.08, 0.05, 0.7, x + dx * 0.6, top + 0.12, z - 0.9));
    });
    c.push(boxAt(0.6, 0.08, 0.1, x, top + 0.12, z - 0.55));
    ([[-0.38, -0.3], [0.38, -0.3], [-0.38, 0.3], [0.38, 0.3]] as const).forEach(([dx, dz]) => {
      const w = cyl(0.15, 0.1, 8);
      w.rotation.z = Math.PI / 2;
      w.position.set(x + dx, top + 0.15, z + dz);
      c.push(w);
    });
  };
  // out on the deck, between the cradle and the rails
  crateStack(-1.85, -11.75, 3, 1);
  crateStack(1.9, -9.8, 2, 2);
  crateStack(-1.9, -9.8, 4, 3);
  barrels(1.55, -11.75, 4);
  bottles(-1.95, -7.8);
  reel(1.95, -7.9);
  cart(1.95, -10.5);
  // on the hangar floor behind the cradle
  forklift(-1.3, -3.6);
  pallet(0.9, -3.9, 4);
  pallet(1.6, -2.5, 5);
  crateStack(-0.2, -2.3, 3, 6);
  barrels(-2.0, -2.2, 4);
  reel(1.9, -5.4);
  bottles(-1.95, -5.6);
  // overhead hook crane
  const cy = MOUTH.cy + MOUTH.h / 2 - 0.2;
  use(DARK);
  c.push(boxAt(MOUTH.w - 0.2, 0.2, 0.3, 0, cy, -4.6), boxAt(0.5, 0.3, 0.5, 0.6, cy - 0.2, -4.6));
  c.push(rodBetween(V([0.6, cy - 0.3, -4.6]), V([0.6, cy - 1.6, -4.6]), 0.02, 4, true));
  use("yellow");
  c.push(boxAt(0.3, 0.25, 0.2, 0.6, cy - 1.7, -4.6));
  return groupOf(c, "clutter");
}

// ------------------------------------------------------------------ ENTRANCE HUB (gatehouse): bevelled body, windows, roof machinery, rear end

function hubParts(): THREE.Group[] {
  const e: THREE.Object3D[] = [];
  const rr = (a: number, b: number, c: number, z: number): P3[] =>
    ([[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]] as const).map(([x, y]) => [x, HB.cy + y, z] as P3);
  use(HULL);
  // the body, left OPEN at the front (the gate wall closes it)
  const body = loftRings([rr(HB.w / 2 - 0.3, HB.h / 2 - 0.3, 0.4, HB.zf), rr(HB.w / 2, HB.h / 2, 0.55, HB.zf + 0.3), rr(HB.w / 2, HB.h / 2, 0.55, HB.zb - 0.4), rr(HB.w / 2 - 0.35, HB.h / 2 - 0.3, 0.4, HB.zb)], false, true);
  body.geometry.userData.open = true;
  e.push(body);
  use(TRIM);
  // bands round the body: thin open rings (solid slabs would cut across the bays inside)
  [HB.zf + 0.9, HB.zf + 2.6, HB.zf + 4.4, HB.zf + 6.2, HB.zb - 0.9].forEach((z) => {
    const band = loftRings([rr(HB.w / 2 + 0.06, HB.h / 2 + 0.06, 0.58, z - 0.1), rr(HB.w / 2 + 0.06, HB.h / 2 + 0.06, 0.58, z + 0.1)], false, false);
    band.geometry.userData.open = true;
    e.push(band);
  });
  // windows on both side faces and the top face
  const zr = HB.zb;
  const yt = HB.cy + HB.h / 2;
  [-1, 1].forEach((s) =>
    [0.35, -0.2].forEach((y) =>
      range(HB.zf + 1.2, HB.zf + 2.35, 0.23).concat(range(HB.zf + 2.9, HB.zf + 4.1, 0.23), range(HB.zf + 4.7, HB.zf + 5.9, 0.23)).forEach((z) => e.push(windowPane(0.26, 0.03, 0.14, (s * HB.w) / 2, HB.cy + y, z, (-s * Math.PI) / 2))),
    ),
  );
  [-1.2, -0.6, 0, 0.6, 1.2].forEach((x) => range(HB.zf + 1.2, HB.zf + 2.35, 0.23).forEach((z) => e.push(windowPane(0.36, 0.03, 0.14, x, yt, z, 0))));
  // roof: two AC units with fan rings, a pair of tanks, vent boxes, pipe runs, a comms mast and dish
  [[-1.0, zr - 2.4], [0.9, zr - 2.4]].forEach(([x, z]) => {
    use(TRIM);
    e.push(boxAt(1.0, 0.45, 1.0, x!, yt + 0.2, z!));
    use(DARK);
    const fan = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 4, 12), nowPaint());
    fan.rotation.x = Math.PI / 2;
    fan.position.set(x!, yt + 0.44, z!);
    e.push(fan, boxAt(0.5, 0.04, 0.05, x!, yt + 0.44, z!));
  });
  use(HULL);
  [-0.7, 0.7].forEach((x) => {
    e.push(loftRings([circle(0.22, zr - 4.8, 10, x, yt + 0.22), circle(0.28, zr - 4.65, 10, x, yt + 0.22), circle(0.28, zr - 3.45, 10, x, yt + 0.22), circle(0.22, zr - 3.3, 10, x, yt + 0.22)]));
    use(TRIM);
    [zr - 4.4, zr - 3.7].forEach((z) => e.push(boxAt(0.5, 0.12, 0.1, x, yt + 0.02, z)));
    use(HULL);
  });
  use(TRIM);
  [-1.4, -0.5, 0.4, 1.3].forEach((x, k) => e.push(boxAt(0.35, 0.3 + (k % 2) * 0.15, 0.35, x, yt + 0.13, zr - 1.1)));
  use(DARK);
  [-0.25, 0.25].forEach((x) => e.push(beamBetween(V([x, yt + 0.03, zr - 5.2]), V([x, yt + 0.03, zr - 0.4]), 0.08, 0.08, true)));
  e.push(rodBetween(V([1.6, yt - 0.05, zr - 3.6]), V([1.6, yt + 2.2, zr - 3.6]), 0.07, 6));
  [0.9, 1.6].forEach((h) => e.push(rodBetween(V([1.6, yt + h, zr - 3.6]), V([1.15, yt + h + 0.25, zr - 3.6]), 0.025, 4)));
  const hd = revolve([[0.001, 0.0], [0.7, 0.22], [0.75, 0.18], [0.001, -0.07]], 16);
  hd.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2 - 0.5).setPosition(-1.3, yt + 0.9, zr - 4.0));
  e.push(hd, rodBetween(V([-1.3, yt - 0.05, zr - 4.0]), V([-1.3, yt + 0.85, zr - 4.0]), 0.09, 6));
  // rear end face: raised frame, a service hatch, vents, and pipes running down into the rock
  use(TRIM);
  e.push(loftRings([rr(HB.w / 2 - 0.6, HB.h / 2 - 0.55, 0.3, zr - 0.02), rr(HB.w / 2 - 0.6, HB.h / 2 - 0.55, 0.3, zr + 0.1)]));
  use(DARK);
  e.push(boxAt(0.9, 1.0, 0.1, 0, HB.cy + 0.1, zr + 0.13));
  use(TRIM);
  [-1.2, 1.2].forEach((x) => range(-0.3, 0.5, 0.2).forEach((y) => e.push(boxAt(0.7, 0.07, 0.06, x, HB.cy + y, zr + 0.13))));
  use(DARK);
  [-1.55, 1.55].forEach((x) => {
    e.push(rodBetween(V([x, HB.cy + 0.4, zr - 0.2]), V([x, HB.cy + 0.4, zr + 0.35]), 0.08, 6));
    e.push(rodBetween(V([x, HB.cy + 0.4, zr + 0.35]), V([x, 2.5, zr + 0.35]), 0.07, 6));
  });
  // side service ladders along the back half
  [-1, 1].forEach((sd) => [zr - 1.6, zr - 2.2].forEach((z) => e.push(boxAt(0.06, HB.h - 1.3, 0.06, sd * (HB.w / 2 + 0.03), HB.cy, z))));
  [-1, 1].forEach((sd) => range(-0.55, 0.55, 0.22).forEach((y) => e.push(boxAt(0.05, 0.04, 0.6, sd * (HB.w / 2 + 0.05), HB.cy + y, zr - 1.9))));
  // struts down to the hangar collar
  [-1.6, 1.6].forEach((x) => e.push(rodBetween(V([x, HB.cy - HB.h / 2 + 0.1, -5.9]), V([x, 3.0, -6.5]), 0.12, 6)));
  // beacons on the front top corners
  const b: THREE.Object3D[] = [];
  [-1, 1].forEach((s, i) => {
    use(DARK);
    b.push(rodBetween(V([s * 1.6, HB.cy + HB.h / 2 - 0.1, HB.zf + 0.5]), V([s * 1.6, HB.cy + HB.h / 2 + 0.8, HB.zf + 0.5]), 0.035, 4));
    use("lightRed", i ? "blinkA" : "blinkB");
    b.push(boxAt(0.16, 0.16, 0.16, s * 1.6, HB.cy + HB.h / 2 + 0.85, HB.zf + 0.5));
  });
  return [groupOf(e, "hub"), groupOf(b, "hubBeacons")];
}

// ------------------------------------------------------------------ HABITAT PODS half-buried in the rock

function habitatParts(): THREE.Group {
  const all: THREE.Object3D[] = [];
  [new THREE.Vector3(0.8, 0.5, 0.3), new THREE.Vector3(0.1, 0.55, 0.85), new THREE.Vector3(-0.7, 0.5, 0.5)].forEach((dir) => {
    const M = surfaceFrame(dir, 0.35);
    const p: THREE.Object3D[] = [];
    const r = 0.8;
    const len = 2.6;
    use(HULL);
    p.push(loftRings([circle(0.001, -len / 2 - 0.5, 14), circle(0.5, -len / 2 - 0.35, 14), circle(r, -len / 2, 14), circle(r, len / 2, 14), circle(0.5, len / 2 + 0.35, 14), circle(0.001, len / 2 + 0.5, 14)]));
    use(TRIM);
    [-0.6, 0.6].forEach((z) => p.push(loftRings([circle(r + 0.04, z - 0.06, 14), circle(r + 0.04, z + 0.06, 14)])));
    p.push(...facetWindows(r, 14, range(-1.05, -0.8, 0.25).concat(range(-0.35, 0.35, 0.23), range(0.8, 1.05, 0.25)), 0.18, 0.13, (f) => Math.sin(f) < 0.55));
    all.push(...place(p, M));
  });
  return groupOf(all, "habitats");
}

// ------------------------------------------------------------------ RADIATORS at the back, and BEACONS

function radiatorParts(): THREE.Group[] {
  const r: THREE.Object3D[] = [];
  const h = 0.25;
  const z0 = 3.0;
  const z1 = 12.0;
  use(DARK);
  ([[h, h], [-h, h], [-h, -h], [h, -h]] as const).forEach(([x, y]) => r.push(beamBetween(V([x, y, z0]), V([x, y, z1]), 0.1, 0.1, true)));
  use(TRIM);
  for (let z = z0; z < z1 - 0.1; z += 0.5) {
    r.push(beamBetween(V([h, h, z]), V([-h, h, z + 0.5]), 0.05, 0.05, true), beamBetween(V([h, -h, z]), V([-h, -h, z + 0.5]), 0.05, 0.05, true));
    r.push(beamBetween(V([h, h, z]), V([h, -h, z + 0.5]), 0.05, 0.05, true), beamBetween(V([-h, h, z]), V([-h, -h, z + 0.5]), 0.05, 0.05, true));
  }
  use(DARK);
  r.push(boxAt(0.8, 0.8, 0.5, 0, 0, z1));
  ([[8.6, 10.0], [10.4, 11.8]] as const).forEach(([za, zb]) =>
    [-1, 1].forEach((s) => {
      use(HULL);
      r.push(boxAt(4.2, 0.08, zb - za, s * (h + 2.05), 0, (za + zb) / 2));
      use(TRIM);
      range(0.4, 3.9, 0.5).forEach((x) => r.push(boxAt(0.06, 0.16, zb - za - 0.06, s * (h + x), 0, (za + zb) / 2)));
      use(DARK);
      r.push(boxAt(4.3, 0.18, 0.12, s * (h + 2.1), 0, za), boxAt(4.3, 0.18, 0.12, s * (h + 2.1), 0, zb));
    }),
  );
  const b: THREE.Object3D[] = [];
  use(DARK);
  b.push(rodBetween(V([0, 0.3, z1]), V([0, 1.4, z1]), 0.035, 4));
  use("lightRed", "blinkA");
  b.push(boxAt(0.16, 0.16, 0.16, 0, 1.45, z1));
  // beacons round the rock and deck
  [new THREE.Vector3(-0.55, 0.8, -0.2), new THREE.Vector3(0.6, -0.5, 0.6), new THREE.Vector3(-0.7, -0.6, 0.1), new THREE.Vector3(-0.2, 0.3, 0.95)].forEach((dir, i) => {
    const M = surfaceFrame(dir, 0.4);
    use(DARK);
    const rod = rodBetween(V([0, -0.1, 0]), V([0, 1.5, 0]), 0.05, 4);
    use("lightRed", i % 2 ? "blinkA" : "blinkB");
    const lamp = boxAt(0.2, 0.2, 0.2, 0, 1.55, 0);
    b.push(...place([rod, lamp], M));
  });
  use("lightRed", "blinkB");
  [-1, 1].forEach((s) => b.push(boxAt(0.2, 0.2, 0.2, s * 2.3, DECK.y + 0.25, DECK.z1 + 0.15)));
  return [groupOf(r, "radiators"), groupOf(b, "beacons")];
}

// ------------------------------------------------------------------ the whole station

/** Where the three gates sit (game units, in the gatehouse's front face; y is absolute). Large lower middle, Medium upper left, Small upper right. */
const HUB_CY = HB.cy * SPANNER_SCALE;
export const SPANNER_GATES: GatePlacement[] = [
  { cls: "Large", cx: 0, cy: HUB_CY - 4.75 },
  { cls: "Medium", cx: -12, cy: HUB_CY + 15.75 },
  { cls: "Small", cx: 13.5, cy: HUB_CY + 13 },
];

/** Builds the station's parts (concept coordinates, not yet scaled). */
export function spannerRoot(): THREE.Group {
  setWindowColor("window");
  const root = new THREE.Group();
  root.add(rockParts(), hangarParts(), deckParts(), cradleParts(), towerParts(), rackParts(), clutterParts(), ...hubParts(), habitatParts(), ...radiatorParts());
  return root;
}

export function buildSpannerRock(o: BuildOptions = {}): AssetModel {
  const scheme = SPANNER_SCHEMES[o.variant ?? 0] ?? SPANNER_SCHEMES[0]!;
  const k = new ModelKit({ recolour: scheme.recolour });
  const root = spannerRoot();
  root.scale.setScalar(SPANNER_SCALE);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const shiftZ = -((box.min.z + box.max.z) / 2);
  root.position.z = shiftZ;
  root.updateMatrixWorld(true);
  bakeMerged(k, root);

  // The gatehouse's front face: a bevelled wall with the three gate doors cut out, facing -Z.
  const S = SPANNER_SCALE;
  const z0 = HB.zf * S + shiftZ;
  const a = (HB.w / 2 - 0.3) * S;
  const b = (HB.h / 2 - 0.3) * S;
  const c = 0.4 * S;
  const outline: [number, number][] = ([[a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b], [a, -b + c]] as const).map(([x, y]) => [x, HUB_CY + y]);
  const doors = SPANNER_GATES.map((g) => {
    const d = doorOf(g);
    return rect(d.cx, d.cy, d.w, d.h);
  });
  k.add("hub front wall", plateWithHoles(outline, doors, z0, -1), HULL);
  for (const g of SPANNER_GATES) buildGate(k, z0, g, { floor: TRIM, wall: DARK, frame: ACCENT, strip: "cyan", mark: "yellow" });

  k.anchor("beacon", [0, 1.45 * S, 12 * S + shiftZ], [0, 1, 0]);
  const model = k.finish();
  model.update(0);
  return model;
}

