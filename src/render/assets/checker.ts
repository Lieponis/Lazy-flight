// THE PROBLEM CHECKER: looks at a built model and lists problems in plain words.
// Used by the viewer ("Check this asset", "Check all assets") and by the tests.

import * as THREE from "three";
import { BAY_SIZE, RULES, SPIN_ANCHOR } from "./style";
import { applyFold } from "./gear";
import { checkGates, checkPads } from "./portChecks";
import type { PartInfo } from "./kit";
import type { AssetEntry, AssetKind, AssetModel } from "./types";

export interface Problem {
  level: "error" | "warning";
  text: string;
}

export interface Counts {
  triangles: number;
  meshes: number;
  materials: number;
  /** Size of the bounding box in crate units (x = width, y = height, z = length). */
  size: { x: number; y: number; z: number };
}

/** Counts triangles, meshes and materials of a model (animated parts included). */
export function countModel(model: AssetModel): Counts {
  let triangles = 0;
  let meshes = 0;
  const materials = new Set<THREE.Material>();
  model.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshes++;
    const g = mesh.geometry;
    triangles += g.index ? g.index.count / 3 : g.getAttribute("position").count / 3;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(m);
  });
  const box = boundsOf(model);
  const s = box.isEmpty() ? new THREE.Vector3() : box.getSize(new THREE.Vector3());
  return { triangles: Math.round(triangles), meshes, materials: materials.size, size: { x: s.x, y: s.y, z: s.z } };
}

/** The box around the whole model, ignoring flames (they change length). */
export function boundsOf(model: AssetModel): THREE.Box3 {
  model.group.updateMatrixWorld(true);
  const box = new THREE.Box3();
  model.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || model.animation.flames.includes(mesh)) return;
    const pos = mesh.geometry.getAttribute("position");
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) box.expandByPoint(v);
    }
  });
  return box;
}

interface WorldPart {
  label: string;
  box: THREE.Box3;
  volume: number; // signed: below zero means the faces point inwards
  closedish: boolean;
}

function partsOf(mesh: THREE.Mesh): WorldPart[] {
  const pos = mesh.geometry.getAttribute("position");
  const triCount = pos.count / 3;
  const infos: PartInfo[] = (mesh.geometry.userData.parts as PartInfo[] | undefined) ?? [
    { name: mesh.name || "mesh", start: 0, count: triCount },
  ];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const out: WorldPart[] = [];
  for (const info of infos) {
    const box = new THREE.Box3();
    for (let i = info.start * 3; i < (info.start + info.count) * 3; i++) {
      box.expandByPoint(a.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
    }
    // Volume measured from the part's own middle, so open shapes (a dome without a floor) still read the right way.
    const mid = box.getCenter(new THREE.Vector3());
    let volume = 0;
    let area = 0;
    for (let t = info.start; t < info.start + info.count; t++) {
      a.fromBufferAttribute(pos, t * 3).applyMatrix4(mesh.matrixWorld).sub(mid);
      b.fromBufferAttribute(pos, t * 3 + 1).applyMatrix4(mesh.matrixWorld).sub(mid);
      c.fromBufferAttribute(pos, t * 3 + 2).applyMatrix4(mesh.matrixWorld).sub(mid);
      volume += a.dot(b.clone().cross(c)) / 6;
      area += b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
    }
    // A flat or open shape has almost no volume compared to its skin: we cannot judge its facing.
    const size = box.getSize(new THREE.Vector3());
    const thin = Math.min(size.x, size.y, size.z);
    out.push({ label: `${mesh.name}:${info.name}`, box, volume, closedish: thin > 1e-4 && Math.abs(volume) > area * thin * 0.02 });
  }
  return out;
}

/**
 * Stations: names of parts that cut into the bay room (the camera sits inside it).
 * The room is BAY_SIZE big, from the slot mouth (dockEntrance) inwards, with the parking point in the middle of its floor.
 * The bay's own floor, walls, ceiling, marks and lights (parts named "bay ...") are allowed.
 */
export function bayIntrusions(model: AssetModel): string[] {
  const park = model.anchors.parking?.pos;
  const mouth = model.anchors.dockEntrance?.pos;
  if (!park || !mouth) return [];
  const room = new THREE.Box3(
    new THREE.Vector3(park.x - BAY_SIZE.width / 2, park.y, mouth.z),
    new THREE.Vector3(park.x + BAY_SIZE.width / 2, park.y + BAY_SIZE.height, mouth.z + BAY_SIZE.depth),
  ).expandByScalar(-0.05);
  model.group.updateMatrixWorld(true);
  const found = new Set<string>();
  const tri = new THREE.Triangle();
  model.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute("position");
    const infos: PartInfo[] = (mesh.geometry.userData.parts as PartInfo[] | undefined) ?? [{ name: mesh.name, start: 0, count: pos.count / 3 }];
    for (const info of infos) {
      if (info.name.startsWith("bay ")) continue;
      for (let t = info.start; t < info.start + info.count; t++) {
        tri.a.fromBufferAttribute(pos, t * 3).applyMatrix4(mesh.matrixWorld);
        tri.b.fromBufferAttribute(pos, t * 3 + 1).applyMatrix4(mesh.matrixWorld);
        tri.c.fromBufferAttribute(pos, t * 3 + 2).applyMatrix4(mesh.matrixWorld);
        if (room.intersectsTriangle(tri)) {
          found.add(info.name);
          break;
        }
      }
    }
  });
  return [...found];
}

/**
 * Cockpits: names of parts that block the window opening, seen from the eye.
 * Rays go from the eye to points spread over the window (kept a little inside its edge); any face they cross
 * before reaching the window is a blocker. Window struts (parts named "strut ...") are allowed: they are the frame.
 */
export function windowBlockers(model: AssetModel): string[] {
  const openings = model.windowOpenings;
  const eye = model.anchors.eye?.pos;
  if (!openings || openings.length === 0 || !eye) return [];
  model.group.updateMatrixWorld(true);
  // Points spread over every opening: fan triangles from its middle, a grid in each, pulled 8% towards the middle
  // so the window's own edge (and the frame on it) does not count.
  const targets: THREE.Vector3[] = [];
  for (const w of openings) {
    const pts = w.points.map((p) => new THREE.Vector3(...p));
    const mid = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]!;
      const n = openings.length > 20 ? 2 : 6;
      for (let u = 0; u <= n; u++) {
        for (let v = 0; u + v <= n; v++) {
          const pt = mid.clone().multiplyScalar(1 - (u + v) / n).addScaledVector(p, u / n).addScaledVector(q, v / n);
          targets.push(mid.clone().lerp(pt, 0.92));
        }
      }
    });
  }
  const found = new Set<string>();
  const ray = new THREE.Ray();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const hitPoint = new THREE.Vector3();
  model.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.getAttribute("position");
    const infos: PartInfo[] = (mesh.geometry.userData.parts as PartInfo[] | undefined) ?? [{ name: mesh.name, start: 0, count: pos.count / 3 }];
    for (const info of infos) {
      if (info.name.startsWith("strut") || info.name.includes("may cover window")) continue; // allowed on purpose
      let blocked = false;
      for (let t = info.start; t < info.start + info.count && !blocked; t++) {
        a.fromBufferAttribute(pos, t * 3).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(pos, t * 3 + 1).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(pos, t * 3 + 2).applyMatrix4(mesh.matrixWorld);
        for (const target of targets) {
          const dist = target.distanceTo(eye);
          ray.set(eye, target.clone().sub(eye).normalize());
          if (ray.intersectTriangle(a, b, c, false, hitPoint) && hitPoint.distanceTo(eye) < dist - 0.01) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) found.add(info.name);
    }
  });
  return [...found];
}

/** How far a folded leg may reach outside the body's box (model units). */
export const GEAR_TOLERANCE = 0.05;
/** Folded legs must stay at least this far apart (model units). */
export const GEAR_GAP = 0.05;

function boxOfMesh(mesh: THREE.Mesh): THREE.Box3 {
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const pos = mesh.geometry.getAttribute("position");
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) box.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
  return box;
}

/**
 * The share of a folded leg's corner points that are enclosed by the body: a point counts as inside when rays sent from it in at
 * least 5 of 6 directions (up, down, left, right, front, back) hit the body. Overlapping solids (visor over hull) do not confuse it.
 */
export function insideShare(model: AssetModel, leg: THREE.Object3D): number {
  const body = model.group.children.find((c) => c.name === "body") as THREE.Mesh | undefined;
  if (!body) return 1;
  const mat = body.material as THREE.Material;
  const side = mat.side;
  mat.side = THREE.DoubleSide; // the rays must also hit faces seen from behind
  model.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const pos = (leg as THREE.Mesh).geometry.getAttribute("position");
  const v = new THREE.Vector3();
  const dirs = [[1, 0.01, 0.02], [-1, 0.01, 0.02], [0.02, 1, 0.01], [0.02, -1, 0.01], [0.01, 0.02, 1], [0.01, 0.02, -1]].map((d) => new THREE.Vector3(...d).normalize());
  let inside = 0;
  let total = 0;
  for (let i = 0; i < pos.count; i += 7) {
    v.fromBufferAttribute(pos, i).applyMatrix4(leg.matrixWorld);
    let hits = 0;
    for (const d of dirs) {
      ray.set(v, d);
      if (ray.intersectObject(body).length > 0) hits++;
    }
    if (hits >= 5) inside++;
    total++;
  }
  mat.side = side;
  return total === 0 ? 1 : inside / total;
}

/** A folded leg must be at least this much inside the body (the pads sit flush with the skin, so not quite all). */
export const GEAR_INSIDE_MIN = 0.85;

/**
 * The retractable gear rule: if a ship has legs "gear1".."gearN" they need a folded pose each; extended they stand on one level;
 * folded they stay inside the body's box (give or take GEAR_TOLERANCE) and do not touch each other.
 */
function checkGear(model: AssetModel, entry: AssetEntry | undefined, names: string[], err: (t: string) => void): void {
  const gearNames = names.filter((n) => /^gear\d+$/.test(n));
  const legs = model.gear ?? [];
  if (gearNames.length === 0 && legs.length === 0 && !entry?.gear) return;
  const wanted = Array.from({ length: gearNames.length }, (_, i) => `gear${i + 1}`);
  if (!wanted.every((n) => gearNames.includes(n))) err(`Gear anchors must be numbered "gear1", "gear2", ... with no gaps (found ${gearNames.join(", ")}).`);
  if (legs.length !== gearNames.length || !legs.every((l) => gearNames.includes(l.name))) err("Every gear anchor needs a leg part with the same name (and the other way round).");
  if (!entry?.gear) return err("The model has gear legs but the registry has no folded pose (field \"gear\").");
  for (const l of legs) {
    const pose = entry.gear.legs.find((p) => p.anchor === l.name);
    if (!pose) err(`Leg "${l.name}" has no folded pose in the registry.`);
    else if (!(Math.hypot(...pose.axis) > 0) || !Number.isFinite(pose.angle) || Math.abs(pose.angle) > Math.PI + 1e-6) err(`The folded pose of "${l.name}" is not sensible (needs a real axis and an angle within +-180 degrees).`);
    const a = model.anchors[l.name];
    if (a && a.pos.distanceTo(l.pivot) > 1e-4) err(`Anchor "${l.name}" must sit exactly on the hip pivot of its leg.`);
  }
  for (const p of entry.gear.legs) if (!legs.some((l) => l.name === p.anchor)) err(`The registry has a folded pose for "${p.anchor}" but the model has no such leg.`);
  if (legs.length === 0) return;

  // Extended: every foot on one level (the ground).
  model.group.updateMatrixWorld(true);
  const feet = legs.map((l) => boxOfMesh(l.object as THREE.Mesh).min.y);
  if (Math.max(...feet) - Math.min(...feet) > 0.02) err(`Extended legs do not stand on one level (feet heights ${feet.map((y) => y.toFixed(2)).join(", ")}).`);

  // Folded: inside the body's box and apart from each other.
  const body = new THREE.Box3();
  model.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !legs.some((l) => l.object === mesh) && !model.animation.flames.includes(mesh)) body.union(boxOfMesh(mesh));
  });
  applyFold(model, entry.gear.legs, 1);
  const folded = legs.map((l) => boxOfMesh(l.object as THREE.Mesh));
  const shares = legs.map((l) => insideShare(model, l.object));
  applyFold(model, entry.gear.legs, 0);
  legs.forEach((l, i) => {
    if (shares[i]! < GEAR_INSIDE_MIN) err(`Folded leg "${l.name}" is only ${Math.round(shares[i]! * 100)}% inside the body (needs ${Math.round(GEAR_INSIDE_MIN * 100)}%): it would stick out of the hull.`);
  });
  const roomy = body.clone().expandByScalar(GEAR_TOLERANCE);
  legs.forEach((l, i) => {
    if (!roomy.containsBox(folded[i]!)) err(`Folded leg "${l.name}" sticks out of the body (by more than ${GEAR_TOLERANCE}).`);
  });
  // Folded legs must not touch each other: no corner point of one closer than GEAR_GAP to a corner point of another
  // (boxes alone are too strict: a leg that lies diagonally has a big box but little volume).
  applyFold(model, entry.gear.legs, 1);
  model.group.updateMatrixWorld(true);
  const cloud = legs.map((l) => {
    const pos = (l.object as THREE.Mesh).geometry.getAttribute("position");
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i += 3) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(l.object.matrixWorld));
    return pts;
  });
  applyFold(model, entry.gear.legs, 0);
  for (let i = 0; i < legs.length; i++)
    for (let j = i + 1; j < legs.length; j++)
      if (cloud[i]!.some((a) => cloud[j]!.some((b) => a.distanceTo(b) < GEAR_GAP))) err(`Folded legs "${legs[i]!.name}" and "${legs[j]!.name}" touch each other.`);
}

/**
 * Checks one model. `kind` decides the budgets. `entry` (optional) lets it compare the declared numbers.
 * Returns an empty list when everything is fine.
 */
export function checkModel(model: AssetModel, kind: AssetKind, entry?: AssetEntry): Problem[] {
  const problems: Problem[] = [];
  const err = (text: string): void => void problems.push({ level: "error", text });
  const warn = (text: string): void => void problems.push({ level: "warning", text });
  const rules = { ...RULES[kind], ...(entry?.budget ?? {}) };
  model.group.updateMatrixWorld(true);

  // 1. Broken numbers.
  let badNumbers = 0;
  model.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const arr = mesh.geometry.getAttribute("position").array as ArrayLike<number>;
    for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i]!)) badNumbers++;
  });
  if (badNumbers > 0) err(`${badNumbers} corner numbers are broken (NaN or infinity). Parts of the model will not draw.`);

  // 2. Counts against the budget.
  const counts = countModel(model);
  if (counts.triangles > rules.maxTriangles)
    err(`Too many triangles: ${counts.triangles}, the budget is ${rules.maxTriangles}.`);
  if (counts.meshes > rules.maxMeshes) err(`Too many meshes: ${counts.meshes}, at most ${rules.maxMeshes}. Each mesh costs phones a little.`);
  if (counts.materials > rules.maxMaterials) err(`Too many materials: ${counts.materials}, at most ${rules.maxMaterials}.`);
  if (entry && entry.triangles < counts.triangles)
    warn(`The registry says ${entry.triangles} triangles but the model has ${counts.triangles}. Update the registry.`);

  // 3. Size.
  const longest = Math.max(counts.size.x, counts.size.y, counts.size.z);
  if (longest < rules.size.min || longest > rules.size.max)
    err(`Size is off: the longest side is ${longest.toFixed(1)} crates, it should be ${rules.size.min} to ${rules.size.max}.`);

  // 4. Anchors.
  const names = Object.keys(model.anchors);
  for (const name of rules.requiredAnchors) if (!names.includes(name)) err(`Missing anchor "${name}".`);
  // Engines: "engineL" + "engineR", or "engineMain", or numbered engines "engine1", "engine2", ... (as many as the
  // ship has, no gaps; Andy 2026-11-28: ships have different engine layouts).
  const numbered = names.filter((n) => /^engine\d+$/.test(n)).length;
  const numberedOk = numbered > 0 && Array.from({ length: numbered }, (_, i) => `engine${i + 1}`).every((n) => names.includes(n));
  if (rules.engineAnchors && !numberedOk && !rules.engineAnchors.some((set) => set.every((n) => names.includes(n))))
    err(`Missing engine anchors: needs "engineL" and "engineR", or "engineMain", or numbered "engine1", "engine2", ... with no gaps.`);
  checkGear(model, entry, names, err);
  if (kind === "station" && model.animation.spinners.length > 0 && !names.includes(SPIN_ANCHOR))
    err(`It spins but has no "${SPIN_ANCHOR}" anchor.`);
  const box = boundsOf(model);
  const grown = box.clone().expandByScalar(Math.max(1, longest * 0.15));
  for (const [name, a] of Object.entries(model.anchors)) {
    const ok = [a.pos.x, a.pos.y, a.pos.z, a.dir.x, a.dir.y, a.dir.z].every(Number.isFinite);
    if (!ok) err(`Anchor "${name}" has broken numbers.`);
    else if (!box.isEmpty() && !grown.containsPoint(a.pos)) warn(`Anchor "${name}" is far away from the model.`);
  }
  if (entry) for (const name of entry.anchorNames) if (!names.includes(name)) err(`The registry lists anchor "${name}" but the model does not have it.`);

  // 5. Faces pointing inside out, and parts floating away from the body.
  const parts: WorldPart[] = [];
  model.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !model.animation.flames.includes(mesh)) parts.push(...partsOf(mesh));
  });
  // Parts named "interior ..." are walls seen from inside a room (a cockpit): they face inwards on purpose.
  const inside = parts.filter((p) => p.closedish && p.volume < 0 && !(p.label.split(":")[1] ?? "").startsWith("interior")).map((p) => p.label.split(":")[1]);
  if (inside.length > 0) err(`Faces point inside out (they show as holes): ${inside.join(", ")}.`);

  if (parts.length > 1) {
    const reach = parts.map((p) => p.box.clone().expandByScalar(0.05));
    let biggest = 0;
    parts.forEach((p, i) => {
      if (p.box.getSize(new THREE.Vector3()).lengthSq() > parts[biggest]!.box.getSize(new THREE.Vector3()).lengthSq()) biggest = i;
    });
    const joined = new Set<number>([biggest]);
    let grew = true;
    while (grew) {
      grew = false;
      for (let i = 0; i < parts.length; i++) {
        if (joined.has(i)) continue;
        for (const j of joined) {
          if (reach[i]!.intersectsBox(reach[j]!)) {
            joined.add(i);
            grew = true;
            break;
          }
        }
      }
    }
    const loose = parts.filter((_, i) => !joined.has(i)).map((p) => p.label.split(":")[1]);
    if (loose.length > 0) err(`Parts float away from the body (they touch nothing): ${loose.join(", ")}.`);
  }

  // 6. Stations: nothing may cut across the bay, where the docked camera sits.
  if (kind === "station") {
    const cutting = bayIntrusions(model);
    if (cutting.length > 0) err(`Parts cut across the inside of the docking bay: ${cutting.join(", ")}.`);
  }

  // 6b. Stations with gates (stage PORTS): doors open, ships fit, nothing across the rooms.
  if (entry?.ports?.kind === "gates") checkGates(model, entry, err);
  if (entry?.ports?.kind === "pads") checkPads(model, entry, err);

  // 7. Cockpits: the window must show the outside.
  if (kind === "cockpit") {
    if (!model.windowOpenings || model.windowOpenings.length === 0) err("This cockpit has no window opening recorded.");
    const blocking = windowBlockers(model);
    if (blocking.length > 0) err(`Faces block the window opening: ${blocking.join(", ")}.`);
  }

  return problems;
}

/** Builds and checks one registry entry, every variant. */
export function checkEntry(entry: AssetEntry): { variant: number; problems: Problem[] }[] {
  const out: { variant: number; problems: Problem[] }[] = [];
  for (let v = 0; v < entry.variants; v++) {
    try {
      out.push({ variant: v, problems: checkModel(entry.build({ variant: v }), entry.kind, entry) });
    } catch (e) {
      out.push({ variant: v, problems: [{ level: "error", text: `The model could not be built: ${(e as Error).message}` }] });
    }
  }
  return out;
}
