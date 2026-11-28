// THE THREE NEW SMALL SHIPS (stage S1 of the ship rebuild, Agent 8, 2026-11-28).
// Rebuilt from Agent 9's approved concept models (docs/concepts/ship-architect/) with the same shapes, in the game's
// pipeline: palette colours, flat four-step shading, a few merged meshes, anchors, lights and flames.
// Detail budget for these ships: 20,000 triangles, 8 meshes, 4 materials (see src/render/assets/style.ts, SHIP_S1).
//
//   eggspress          Passenger, small. A cheerful little egg with a big round visor, A-shaped wings and a top fin.
//   crate-expectations Cargo, small. A stubby chamfered-box delivery van with a hex front frame and 4 thrusters.
//   pocket-rocket      Explorer, small. A chunky faceted arrowhead lifting body with hex engine bulges.
//
// Nose points to -Z, up is +Y, the parking point (between the landing feet) is (0, 0, 0).
// Paint zones (so paint jobs can be added later, see docs/report-agent-8-ships-s1.md):
//   hull = paintWhite, panels = paintGrey, dark = metalDark, underside = underside, marks = one accent colour.
// Glass (glassDark), lights and flames are never repainted.

import * as THREE from "three";
import { bake, lowestPoint, paint, Placement } from "./conceptPort";
import { ModelKit, type ColorName } from "./kit";
import { liveryRecolour } from "./liveries";
import type { AssetModel, BuildOptions } from "./types";

export const HALF_PI = Math.PI / 2;
const V = (a: readonly [number, number, number]): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);

/** A round strut (cylinder) from p0 to p1. */
export function strut(p0: THREE.Vector3, p1: THREE.Vector3, radius: number, color: ColorName, segs = 10): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), segs), paint(color));
  mesh.position.copy(p0).add(p1).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

export function group(name: string, meshes: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  for (const m of meshes) g.add(m);
  return g;
}

/** A retractable leg: its own group named gearN with the hip as pivot (concept coordinates); `bake` turns it into its own mesh. */
export function gearLeg(name: string, pivot: THREE.Vector3, meshes: THREE.Object3D[]): THREE.Group {
  const g = group(name, meshes);
  g.userData.gearPivot = pivot.clone();
  return g;
}

export function named<T extends THREE.Object3D>(name: string, o: T): T {
  o.name = name;
  return o;
}

/** Engine flames growing backwards from z, at the given x positions. */
export function flames(k: ModelKit, xs: number[], y: number, z: number, r: number, len: number): void {
  for (const x of xs) k.cone(`flame ${x.toFixed(2)}`, r, len, 6, "engine", { at: [x, y, z + len / 2], rot: [HALF_PI, 0, 0], layer: "flame" });
  k.flameOrigin([0, y, z]);
}

// ================================================================== Eggspress (Passenger, small)

/** Concept to game size: the concept is 2.9 wide, so x1.25 gives a small ship 3.6 across. */
const EGG_SCALE = 1.25;
const EGG_PARK_Z = -0.04; // halfway between the nose foot (z -0.5) and the main feet (z 0.42)

const EGG_PROFILE: [number, number][] = [
  [0.0, -1.15], [0.18, -1.08], [0.34, -0.98], [0.52, -0.82], [0.67, -0.6], [0.78, -0.34], [0.85, -0.04],
  [0.88, 0.22], [0.885, 0.42], [0.86, 0.62], [0.77, 0.84], [0.58, 1.02], [0.3, 1.15], [0.0, 1.22],
];
const EGG_HULL_SCALE = new THREE.Vector3(0.95, 0.92, 0.72);

/** Radius of the egg hull's surface at a concept z (to seat wings, fin and engines flush on it). */
function eggRadiusAtZ(z: number): number {
  const y = z / EGG_HULL_SCALE.z;
  for (let i = 0; i < EGG_PROFILE.length - 1; i++) {
    const a = EGG_PROFILE[i]!;
    const b = EGG_PROFILE[i + 1]!;
    if (y >= a[1] && y <= b[1]) {
      const t = (y - a[1]) / (b[1] - a[1]);
      return (a[0] + t * (b[0] - a[0])) * (EGG_HULL_SCALE.x + EGG_HULL_SCALE.y) * 0.5;
    }
  }
  return 0;
}

interface WingSpec {
  rootX: number; rootTopY: number; rootBotY: number; rootFrontZ: number; rootBackZ: number;
  tipX: number; tipTopY: number; tipBotY: number; tipFrontZ: number; tipBackZ: number;
}
const EGG_WING: WingSpec = {
  rootX: 0.033, rootTopY: 0.033, rootBotY: 0.027, rootFrontZ: -0.147, rootBackZ: 0.347,
  tipX: 0.8, tipTopY: 0.02, tipBotY: 0.017, tipFrontZ: -0.013, tipBackZ: 0.28,
};

/** The concept's tapered wing (also the top fin): root at x = rootX, tip at x = tipX, mirrored by signX. */
function wingGeometry(s: WingSpec, signX: number): THREE.BufferGeometry {
  const raw: [number, number, number][] = [
    [s.rootX, s.rootTopY, s.rootFrontZ], [s.rootX, -s.rootBotY, s.rootFrontZ], [s.rootX, 0, s.rootBackZ],
    [s.tipX, s.tipTopY, s.tipFrontZ], [s.tipX, -s.tipBotY, s.tipFrontZ], [s.tipX, 0, s.tipBackZ],
  ];
  const verts = raw.map(([x, y, z]) => [x * signX, y, z] as const);
  let tris: [number, number, number][] = [
    [0, 3, 5], [0, 5, 2], [1, 2, 5], [1, 5, 4], [0, 1, 4], [0, 4, 3], [3, 4, 5],
  ];
  if (signX < 0) tris = tris.map(([a, b, c]) => [a, c, b]);
  const positions = new Float32Array(verts.length * 3);
  verts.forEach(([x, y, z], i) => {
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setIndex(tris.flat());
  return geo;
}

function eggEngine(signX: number): THREE.Group {
  const meshes: THREE.Mesh[] = [];
  const profile = [
    [0.1, -0.33], [0.17, -0.2], [0.15, -0.07], [0.19, 0.1], [0.3, 0.23], [0.34, 0.33],
  ].map(([r, z]) => new THREE.Vector2(r!, z!));
  const bodyGeo = new THREE.LatheGeometry(profile, 16);
  bodyGeo.rotateX(HALF_PI);
  meshes.push(new THREE.Mesh(bodyGeo, paint("metalDark")));
  // The exhaust end glows (never shaded); the hull end is closed.
  const exhaust = new THREE.Mesh(new THREE.CircleGeometry(0.34, 16), paint("engine", { layer: "glow" }));
  exhaust.position.z = 0.33;
  const hullCap = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), paint("metalDark"));
  hullCap.position.z = -0.33;
  hullCap.rotation.y = Math.PI;
  meshes.push(exhaust, hullCap);
  const ribNeck = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.014, 6, 18), paint("paintGrey"));
  ribNeck.position.z = -0.07;
  const ribThroat = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.016, 6, 18), paint("paintGrey"));
  ribThroat.position.z = 0.1;
  meshes.push(ribNeck, ribThroat);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.14), paint("paintGrey"));
    vane.position.set(Math.cos(angle) * 0.27, Math.sin(angle) * 0.27, 0.22);
    vane.rotation.z = angle;
    meshes.push(vane);
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.02, 7, 20), paint("paintGrey"));
  rim.position.z = 0.335;
  meshes.push(rim);
  const g = group(signX < 0 ? "engineL" : "engineR", meshes);
  g.position.set(signX * eggRadiusAtZ(0.78 - 0.2) * 0.62, -0.08, 0.78);
  return g;
}

function eggLeg(signX: number, z: number, footZ: number, footY: number): THREE.Mesh[] {
  const p0 = new THREE.Vector3(signX * 0.18, -0.26, z);
  const p1 = new THREE.Vector3(signX * 0.52, p0.y - 0.42, z);
  const foot = new THREE.Vector3(signX * 0.52, footY, footZ);
  const upper = strut(p0, p1, 0.056, "metalDark");
  const actuator = strut(p0.clone().add(V([0, 0, 0.1])), p1.clone().add(V([0, 0, 0.1])), 0.028, "metalDark");
  const knee = new THREE.Mesh(new THREE.SphereGeometry(0.084, 10, 8), paint("paintGrey"));
  knee.position.copy(p1);
  const lower = strut(p1, foot, 0.042, "metalDark");
  const padR = 0.18;
  const padH = 0.064;
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(padR, padR, padH, 12), paint("underside"));
  pad.position.copy(foot).add(V([0, -padH / 2, 0]));
  const ringGeo = new THREE.TorusGeometry(padR * 0.58, 0.018, 6, 16);
  ringGeo.rotateX(HALF_PI);
  const ring = new THREE.Mesh(ringGeo, paint("metalDark"));
  ring.position.copy(pad.position).add(V([0, padH / 2 + 0.002, 0]));
  return [upper, actuator, knee, lower, pad, ring];
}

/** The visor frame: a thin tube that follows the curve where the visor ball meets the egg hull, lying on the surface. */
function visorFrameGeometry(profile: THREE.Vector2[]): THREE.BufferGeometry {
  const cz = -0.52;
  const cy = 0.03;
  const radial = (angle: number, t: number): THREE.Vector3 => {
    // The hull point at profile position t (0..1 along the profile), pushed out slightly so the frame sits on top.
    const f = t * (profile.length - 1);
    const i = Math.min(profile.length - 2, Math.floor(f));
    const a = profile[i]!;
    const b = profile[i + 1]!;
    const u = f - i;
    const r = a.x + (b.x - a.x) * u;
    const y = a.y + (b.y - a.y) * u;
    return new THREE.Vector3(r * EGG_HULL_SCALE.x * Math.cos(angle), r * EGG_HULL_SCALE.y * Math.sin(angle), y * EGG_HULL_SCALE.z);
  };
  const inside = (p: THREE.Vector3): number => (p.x / 0.5) ** 2 + ((p.y - cy) / 0.5) ** 2 + ((p.z - cz) / (0.5 * 0.82)) ** 2 - 1;
  const pts: THREE.Vector3[] = [];
  const N = 40;
  for (let n = 0; n < N; n++) {
    const angle = (n / N) * Math.PI * 2;
    // Walk from the nose tip backwards until the hull surface leaves the visor ball.
    let lo = 0;
    let hi = 0.6;
    for (let it = 0; it < 40; it++) {
      const mid = (lo + hi) / 2;
      if (inside(radial(angle, mid)) < 0) lo = mid;
      else hi = mid;
    }
    const p = radial(angle, (lo + hi) / 2);
    const out = new THREE.Vector3(p.x, p.y, 0).normalize().multiplyScalar(0.012);
    pts.push(p.add(out));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 80, 0.024, 8, true);
}

export function buildEggspress(o: BuildOptions = {}): AssetModel {
  const k = new ModelKit({ recolour: liveryRecolour("passenger-eggspress", o.livery) });
  const root = new THREE.Group();

  // Hull: the egg (narrow nose at -Z, fuller tail at +Z).
  // The profile is smoothed (a curve through the same points) and spun finely, so the flat shading makes tiny
  // facets instead of big blotchy patches, and the visor edge meets the hull cleanly.
  const smooth = new THREE.SplineCurve(EGG_PROFILE.map(([r, z]) => new THREE.Vector2(r, z))).getPoints(36);
  smooth[0]!.x = 0;
  smooth[smooth.length - 1]!.x = 0;
  const hullGeo = new THREE.LatheGeometry(smooth, 48);
  hullGeo.rotateX(HALF_PI);
  const hull = named("hull", new THREE.Mesh(hullGeo, paint("paintWhite")));
  hull.scale.copy(EGG_HULL_SCALE);
  root.add(hull);

  // Cockpit: one big round visor in the nose (dark glass) with a thin ring where it meets the hull.
  const visorGeo = new THREE.SphereGeometry(0.5, 40, 26);
  visorGeo.scale(1, 1, 0.82);
  const visor = new THREE.Mesh(visorGeo, paint("glassDark"));
  visor.position.set(0, 0.03, -0.52);
  // The frame follows the line where the visor meets the hull, so it lies flush on the egg (it does not cut through).
  const visorRing = new THREE.Mesh(visorFrameGeometry(smooth), paint("metalDark", { twoSided: true }));
  root.add(group("cockpitWindow", [visor, visorRing]));

  // Wings: tapered, 25 degrees from horizontal, tips down and outward (an "A" seen from the front).
  const wings: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const w = named(sx < 0 ? "wingL" : "wingR", new THREE.Mesh(wingGeometry(EGG_WING, sx), paint("paintGrey", { twoSided: true })));
    w.position.set(sx * eggRadiusAtZ(0.15) * 0.9, 0, 0.15);
    w.rotation.z = -sx * ((25 * Math.PI) / 180);
    wings.push(w);
    root.add(w);
  }
  // Top fin: the same shape standing straight up on the centre line. It carries the company colour.
  // The fin stands on the centre line, so it must be the same thickness on both sides (the wing shape is a little
  // thicker on top than underneath, which would make the fin lean).
  const finSpec: WingSpec = { ...EGG_WING, rootTopY: (EGG_WING.rootTopY + EGG_WING.rootBotY) / 2, rootBotY: (EGG_WING.rootTopY + EGG_WING.rootBotY) / 2, tipTopY: (EGG_WING.tipTopY + EGG_WING.tipBotY) / 2, tipBotY: (EGG_WING.tipTopY + EGG_WING.tipBotY) / 2 };
  const fin = named("topFin", new THREE.Mesh(wingGeometry(finSpec, 1), paint("blue", { twoSided: true })));
  fin.position.set(0, eggRadiusAtZ(0.28) * 0.9, 0.28);
  fin.rotation.z = HALF_PI;
  root.add(fin);

  // Engines: two stepped nozzles at the tail.
  const engL = eggEngine(-1);
  const engR = eggEngine(1);
  root.add(engL, engR);

  // Legs: tricycle gear, one nose leg and two main legs, all pads at one height.
  const footY = -0.95;
  // Each leg is its own part with the hip as pivot (gear1 nose, gear2 right, gear3 left), so it can fold up.
  root.add(
    gearLeg("gear1", V([0, -0.26, -0.58]), eggLeg(0, -0.58, -0.5, footY)),
    gearLeg("gear2", V([0.18, -0.26, 0.42]), eggLeg(1, 0.42, 0.42, footY)),
    gearLeg("gear3", V([-0.18, -0.26, 0.42]), eggLeg(-1, 0.42, 0.42, footY)),
  );

  // Place: lowest point (the pad bottoms) on the ground, parking point under the middle of the feet.
  const place = new Placement(EGG_SCALE, lowestPoint(root), EGG_PARK_Z);
  place.apply(root);
  bake(k, root);

  // Nav lights: red left, green right, half sunk into the wing tips; they blink in turn.
  const tipOf = (w: THREE.Mesh, sx: number): [number, number, number] => {
    const p = new THREE.Vector3(sx * 0.8, 0, 0.13).applyMatrix4(w.matrixWorld.clone());
    return [p.x, p.y, p.z];
  };
  // (wings were moved by `place.apply`, so read their tips back into concept space first)
  for (const [w, sx] of [[wings[0]!, -1], [wings[1]!, 1]] as const) {
    const world = tipOf(w, sx); // already final coordinates
    k.box(sx < 0 ? "nav light left" : "nav light right", 0.12, 0.12, 0.12, sx < 0 ? "lightRed" : "lightGreen", { at: world, layer: sx < 0 ? "blinkA" : "blinkB" });
  }

  // Flames from both nozzles (exhaust face at concept z 0.78 + 0.335).
  const exhaustZ = place.at(0, 0, 0.78 + 0.335)[2];
  const engineY = place.at(0, -0.08, 0)[1];
  const engineX = eggRadiusAtZ(0.78 - 0.2) * 0.62 * place.scale;
  flames(k, [-engineX, engineX], engineY, exhaustZ, place.len(0.24), place.len(0.8));

  k.anchor("parking", [0, 0, 0])
    .anchor("eye", place.at(0, 0.05, -0.45))
    .anchor("nose", place.at(0, 0.03, -0.52 - 0.5 * 0.82))
    .anchor("engineL", [-engineX, engineY, exhaustZ], [0, 0, 1])
    .anchor("engineR", [engineX, engineY, exhaustZ], [0, 0, 1]);
  return k.finish();
}
