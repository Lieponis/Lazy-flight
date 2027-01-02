// SHARED TOOLS FOR THE NEW STATIONS AND OUTPOSTS (stage PORTS, Agent 8, 2027-01-02).
// The approved concept designs (docs/concepts/station-architect/) are built from many small pieces with helper
// functions (loftRings, boxAt, ...). The game versions use the SAME shapes: this file has the same helpers, but every
// piece gets a palette colour ("paint") instead of a grey material, windows are single flat lit faces, and
// `bakeMerged` moves everything into the model kit, which merges it into a few meshes with the game's flat shading.
// Nothing here knows about a particular design.

import * as THREE from "three";
import { paint, type PaintInfo } from "./conceptPort";
import type { ColorName, Layer, ModelKit } from "./kit";

// ------------------------------------------------------------------ the "current paint" (what partMaterial() did in the concept)

const paints = new Map<string, THREE.MeshBasicMaterial>();
let current: THREE.MeshBasicMaterial = paint("paintWhite", { twoSided: true });

/** Everything built from now on gets this palette colour (and layer) until the next `use`. */
export function use(color: ColorName, layer: Layer = "body"): void {
  const key = `${color}/${layer}`;
  let m = paints.get(key);
  if (!m) {
    m = paint(color, { layer, twoSided: true });
    paints.set(key, m);
  }
  current = m;
}

const mat = (): THREE.MeshBasicMaterial => current;

/** The paint that is current right now (for pieces made with their own geometry classes). */
export const nowPaint = (): THREE.MeshBasicMaterial => current;

// ------------------------------------------------------------------ the concept's helpers (same maths, game paints)

export const DEG = Math.PI / 180;
export const V = (a: readonly [number, number, number]): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);
export type P3 = [number, number, number];

export function polyMesh(positions: number[]): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat());
}

/** A solid made by joining rings of points (each ring = a list of corners); both ends closed unless told otherwise. */
export function loftRings(rings: P3[][], capStart = true, capEnd = true): THREE.Mesh {
  const n = rings[0]!.length;
  const pos: number[] = [];
  const tri = (a: P3, b: P3, c: P3): void => void pos.push(...a, ...b, ...c);
  const mid = [0, 1, 2].map((k) => rings.reduce((s, ring) => s + ring.reduce((t, p) => t + p[k]!, 0) / n, 0) / rings.length) as P3;
  // The sides: first built one way, then turned round if they came out facing inwards (it depends on the order of the ring's corners),
  // so the sides AND the end caps always face outwards together (else the game, which never draws back faces, loses a surface).
  const sides: P3[][] = [];
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < n; i++) {
      const a = rings[r]![i]!;
      const b = rings[r]![(i + 1) % n]!;
      const c = rings[r + 1]![(i + 1) % n]!;
      const d = rings[r + 1]![i]!;
      sides.push([a, b, c], [a, c, d]);
    }
  }
  let facing = 0;
  for (const [a, b, c] of sides as [P3, P3, P3][]) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const nx = u[1]! * v[2]! - u[2]! * v[1]!;
    const ny = u[2]! * v[0]! - u[0]! * v[2]!;
    const nz = u[0]! * v[1]! - u[1]! * v[0]!;
    const cx = (a[0] + b[0] + c[0]) / 3 - mid[0];
    const cy = (a[1] + b[1] + c[1]) / 3 - mid[1];
    const cz = (a[2] + b[2] + c[2]) / 3 - mid[2];
    const len = Math.hypot(nx, ny, nz) || 1;
    // only the part of the outward direction that is round the loft's axis counts (skip near-axial faces)
    facing += (nx * cx + ny * cy + nz * cz) / len;
  }
  for (const [a, b, c] of sides as [P3, P3, P3][]) (facing >= 0 ? tri(a, b, c) : tri(a, c, b));
  // Each end cap must face away from the middle of the solid.
  const cap = (r: number): void => {
    const c = [0, 1, 2].map((k) => rings[r]!.reduce((s, p) => s + p[k]!, 0) / n) as P3;
    const a = rings[r]![0]!;
    const b = rings[r]![1]!;
    const nx = (a[1] - c[1]) * (b[2] - c[2]) - (a[2] - c[2]) * (b[1] - c[1]);
    const ny = (a[2] - c[2]) * (b[0] - c[0]) - (a[0] - c[0]) * (b[2] - c[2]);
    const nz = (a[0] - c[0]) * (b[1] - c[1]) - (a[1] - c[1]) * (b[0] - c[0]);
    const outwards = nx * (c[0] - mid[0]) + ny * (c[1] - mid[1]) + nz * (c[2] - mid[2]) >= 0;
    for (let i = 0; i < n; i++) {
      const p = rings[r]![i]!;
      const q = rings[r]![(i + 1) % n]!;
      if (outwards) tri(c, p, q);
      else tri(c, q, p);
    }
  };
  if (capStart) cap(0);
  if (capEnd) cap(rings.length - 1);
  return polyMesh(pos);
}

/** A hexagon with a flat top and bottom (corners at 0, 60, 120 ... degrees). */
export const hexRing = (r: number, z: number, cx = 0, cy = 0, rot = 0): P3[] =>
  Array.from({ length: 6 }, (_, i) => {
    const a = rot + (i * Math.PI) / 3;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a), z] as P3;
  });

export const circle = (r: number, z: number, n = 24, cx = 0, cy = 0): P3[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a), z] as P3;
  });

export function boxAt(sx: number, sy: number, sz: number, x: number, y: number, z: number, rotZ = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat());
  m.position.set(x, y, z);
  m.rotation.z = rotZ;
  return m;
}

/**
 * A lit window: ONE flat face (2 triangles) instead of the concept's thin box (12), lying on the surface with its front
 * pointing along (cos, sin) of `rotZ + 90 degrees`, lifted 0.01 so it never hides in the skin.
 */
export function windowPane(sx: number, _sy: number, sz: number, x: number, y: number, z: number, rotZ: number): THREE.Mesh {
  const g = new THREE.PlaneGeometry(sx, sz);
  g.rotateX(-Math.PI / 2); // front now points to +y
  g.translate(0, 0.01, 0);
  const m = new THREE.Mesh(g, windowPaint(windowColor));
  m.position.set(x, y, z);
  m.rotation.z = rotZ;
  return m;
}
/** A flat lit face (any plane geometry already in place) in the window paint. */
export function glowFace(g: THREE.BufferGeometry, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(g, windowPaint(windowColor));
  m.position.set(x, y, z);
  return m;
}
let windowColor: ColorName = "window";
const flatPaints = new Map<string, THREE.MeshBasicMaterial>();
function windowPaint(c: ColorName): THREE.MeshBasicMaterial {
  let m = flatPaints.get(c);
  if (!m) {
    m = paint(c, { layer: "glow", twoSided: false });
    flatPaints.set(c, m);
  }
  return m;
}
/** Which palette colour windows get (default "window", the warm lit glass). */
export function setWindowColor(c: ColorName): void {
  windowColor = c;
}

/** A square beam. `open` leaves off the two end faces (for struts whose ends vanish into another part: saves 4 triangles each). */
export function beamBetween(p0: THREE.Vector3, p1: THREE.Vector3, s1: number, s2 = s1, open = false): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const geo = new THREE.BoxGeometry(s1, dir.length(), s2);
  if (open) {
    const idx = Array.from(geo.getIndex()!.array);
    geo.setIndex([...idx.slice(0, 12), ...idx.slice(24)]); // the box's +y and -y faces are the beam's two ends
    geo.clearGroups();
    geo.userData.open = true;
  }
  const m = new THREE.Mesh(geo, mat());
  m.position.copy(p0).add(p1).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

/** A round rod. `open` leaves off both end discs (for struts whose ends vanish into another part). */
export function rodBetween(p0: THREE.Vector3, p1: THREE.Vector3, r: number, segs = 8, open = false): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p1, p0);
  const geo = new THREE.CylinderGeometry(r, r, dir.length(), segs, 1, open);
  if (open) geo.userData.open = true;
  const m = new THREE.Mesh(geo, mat());
  m.position.copy(p0).add(p1).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return m;
}

/**
 * A hexagonal ring (a band, a collar): a closed [corner radius, z] outline swept round a hexagon's six corners.
 * Unlike `loftRings` it has NO end caps, so it never closes off the inside of a hub (the concept's bands were solid discs).
 */
export function hexRevolve(section: [number, number][], cx = 0, cy = 0, rot = 0): THREE.Mesh {
  const rings = section.map(([r, z]) => hexRing(r, z, cx, cy, rot));
  const pos: number[] = [];
  const n = section.length;
  for (let k = 0; k < n; k++) {
    const r0 = rings[k]!;
    const r1 = rings[(k + 1) % n]!;
    for (let i = 0; i < 6; i++) {
      const a = r0[i]!;
      const b = r0[(i + 1) % 6]!;
      const c = r1[(i + 1) % 6]!;
      const d = r1[i]!;
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  return polyMesh(pos);
}

/**
 * A flat band round the axis: outer wall, bottom and top, WITHOUT the inner wall (it hides against the drum the band sits on).
 * Open pieces are not re-oriented when baked, so the winding is written the right way round here.
 */
export function ringBandOpen(r0: number, r1: number, z0: number, z1: number, seg: number): THREE.Mesh {
  const section: [number, number][] = [[r0, z0], [r1, z0], [r1, z1], [r0, z1]];
  const pos: number[] = [];
  const Pt = (i: number, k: number): P3 => {
    const a = (i / seg) * Math.PI * 2;
    const [r, z] = section[k]!;
    return [r * Math.cos(a), r * Math.sin(a), z];
  };
  for (let i = 0; i < seg; i++) {
    for (let k = 0; k < 3; k++) {
      const a = Pt(i, k);
      const b = Pt(i, k + 1);
      const c = Pt(i + 1, k + 1);
      const d = Pt(i + 1, k);
      pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  }
  const m = polyMesh(pos);
  m.geometry.userData.open = true;
  return m;
}

/** Spins a closed [radius, z] outline round the station's axis. */
export function revolve(section: [number, number][], seg: number): THREE.Mesh {
  const pos: number[] = [];
  const n = section.length;
  const Pt = (i: number, k: number): P3 => {
    const a = (i / seg) * Math.PI * 2;
    const [r, z] = section[k % n]!;
    return [r * Math.cos(a), r * Math.sin(a), z];
  };
  for (let i = 0; i < seg; i++) {
    for (let k = 0; k < n; k++) {
      const a = Pt(i, k);
      const b = Pt(i, k + 1);
      const c = Pt(i + 1, k + 1);
      const d = Pt(i + 1, k);
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  return polyMesh(pos);
}

export function groupOf(meshes: THREE.Object3D[], name = ""): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  for (const m of meshes) g.add(m);
  return g;
}

// ------------------------------------------------------------------ moving the pieces into the kit

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();

function swapCorners(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, t: number): void {
  B.fromBufferAttribute(pos, t * 3 + 1);
  C.fromBufferAttribute(pos, t * 3 + 2);
  pos.setXYZ(t * 3 + 1, C.x, C.y, C.z);
  pos.setXYZ(t * 3 + 2, B.x, B.y, B.z);
}

/** Closed solids: the signed volume around the middle must be positive, else every triangle is turned round. */
function orientSolid(g: THREE.BufferGeometry): void {
  const pos = g.getAttribute("position");
  const tris = pos.count / 3;
  const mid = new THREE.Box3().setFromBufferAttribute(pos as THREE.BufferAttribute).getCenter(new THREE.Vector3());
  let volume = 0;
  for (let t = 0; t < tris; t++) {
    A.fromBufferAttribute(pos, t * 3).sub(mid);
    B.fromBufferAttribute(pos, t * 3 + 1).sub(mid);
    C.fromBufferAttribute(pos, t * 3 + 2).sub(mid);
    volume += A.dot(B.clone().cross(C)) / 6;
  }
  if (volume < 0) for (let t = 0; t < tris; t++) swapCorners(pos, t);
}

export interface BakeOptions {
  /** Part name suffix per paint, e.g. "windows" for glow. Default: the palette colour name. */
  label?: (info: PaintInfo) => string;
}

/**
 * Moves every piece of `root` (its children are the named parts; scale and position already set) into the kit.
 * Pieces of one named part with the same paint become ONE kit part called "<part> <paint label>", so the viewer and the
 * checker list readable parts ("bigRing windows") instead of thousands of tiny ones.
 */
function flipWinding(g: THREE.BufferGeometry): void {
  const a = g.getAttribute("position").array as Float32Array;
  for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) {
    const t = a[i + 3 + k]!;
    a[i + 3 + k] = a[i + 6 + k]!;
    a[i + 6 + k] = t;
  }
}

export function bakeMerged(k: ModelKit, root: THREE.Object3D, o: BakeOptions = {}): void {
  root.updateMatrixWorld(true);
  for (const top of root.children) {
    const buckets = new Map<string, { info: PaintInfo; pos: number[] }>();
    top.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.visible) return;
      const info = (mesh.material as THREE.Material).userData as PaintInfo;
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      g.applyMatrix4(mesh.matrixWorld);
      if (mesh.geometry.userData.open) {
        // open-ended pieces are not closed solids, so they are not re-oriented; a mirrored transform just flips the winding
        if (mesh.matrixWorld.determinant() < 0) flipWinding(g);
      } else if (info.twoSided) orientSolid(g);
      const key = `${info.color}/${info.layer}`;
      let b = buckets.get(key);
      if (!b) {
        b = { info, pos: [] };
        buckets.set(key, b);
      }
      const arr = g.getAttribute("position").array;
      for (let i = 0; i < arr.length; i++) b.pos.push(arr[i]!);
      g.dispose();
    });
    for (const b of buckets.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(b.pos), 3));
      const label = o.label ? o.label(b.info) : b.info.layer === "glow" ? "lights" : b.info.layer !== "body" ? b.info.layer : b.info.color;
      k.add(`${top.name} ${label}`, g, b.info.color, { layer: b.info.layer });
    }
  }
}

// ------------------------------------------------------------------ flat plates with holes (the walls the gates are cut into)

/**
 * A flat plate (in the plane z = `z`) shaped like `outer`, with `holes` cut out, facing `facing` (-1 = towards -z, +1 = towards +z).
 * Corner lists are [x, y] pairs in the same units as `z`.
 */
export function plateWithHoles(outer: [number, number][], holes: [number, number][][], z: number, facing: 1 | -1): THREE.BufferGeometry {
  const contour = outer.map(([x, y]) => new THREE.Vector2(x, y));
  const holeV = holes.map((h) => h.map(([x, y]) => new THREE.Vector2(x, y)));
  const all = [...contour, ...holeV.flat()];
  const tris = THREE.ShapeUtils.triangulateShape(contour, holeV);
  const pos: number[] = [];
  for (const [a, b, c] of tris) {
    const pa = all[a!]!;
    const pb = all[b!]!;
    const pc = all[c!]!;
    const cross = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x); // +: corners run anticlockwise seen from +z
    // A triangle whose corners run anticlockwise seen from +z faces +z.
    const faceZ = cross > 0 ? 1 : -1;
    if (faceZ === facing) pos.push(pa.x, pa.y, z, pb.x, pb.y, z, pc.x, pc.y, z);
    else pos.push(pa.x, pa.y, z, pc.x, pc.y, z, pb.x, pb.y, z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  return g;
}

/** The four corners of a rectangle centred at (cx, cy). */
export const rect = (cx: number, cy: number, w: number, h: number): [number, number][] => [
  [cx - w / 2, cy - h / 2],
  [cx + w / 2, cy - h / 2],
  [cx + w / 2, cy + h / 2],
  [cx - w / 2, cy + h / 2],
];

// ------------------------------------------------------------------ docking gates (stations)

export type GateClass = "Small" | "Medium" | "Large";

/** Sizes from docs/SIZE-TABLE.md: the room inside (W x H x D) and the door in its front wall. */
export const GATE_SIZES: Record<GateClass, { room: { w: number; h: number; d: number }; door: { w: number; h: number } }> = {
  Small: { room: { w: 11, h: 6.5, d: 13 }, door: { w: 8, h: 4 } },
  Medium: { room: { w: 24, h: 12, d: 28 }, door: { w: 18, h: 8 } },
  Large: { room: { w: 52, h: 24, d: 58 }, door: { w: 40, h: 16 } },
};

export interface GatePlacement {
  cls: GateClass;
  /** Centre of the room (x, y); the room starts at the wall plane `z0` and goes inwards (+z). */
  cx: number;
  cy: number;
}

export interface GateColors {
  floor: ColorName;
  wall: ColorName;
  frame: ColorName;
  strip: ColorName;
  mark: ColorName;
}

export const WALL = 1;
/** Distance between the face plane and the start of the room (a short sleeve joins them). */
export const ROOM_GAP = 0.5;
export const FRAME = 1.2;

/** World rectangle of a gate's door (centre and size), in final units. */
export function doorOf(g: GatePlacement): { cx: number; cy: number; w: number; h: number } {
  const s = GATE_SIZES[g.cls];
  // the door's bottom edge is exactly the bay floor, so the frame lines up with the floor from inside
  return { cx: g.cx, cy: g.cy - (s.room.h - s.door.h) / 2, w: s.door.w, h: s.door.h };
}

/**
 * Builds one gate: the room (floor, ceiling, side walls, back wall, inner front wall with the door hole), the door frame
 * standing out of the face, glowing floor strips, ceiling lights, blinking mouth lights and landing marks, and sets the
 * anchors parking<Class>, dockEntrance<Class> and bayCamera<Class>. `z0` is the face plane (final units); the room lies behind it.
 * `dir` is where the door faces (always [0, 0, -1] here: a design that docks on another side is turned as a whole afterwards).
 */
export function buildGate(k: ModelKit, z0: number, g: GatePlacement, c: GateColors): void {
  const { room, door } = GATE_SIZES[g.cls];
  const t = WALL;
  const top = g.cy + room.h / 2;
  const floorY = g.cy - room.h / 2;
  // The room starts just behind the face's rim step (0.5), so its outer corners stay inside the hub skin and its wall edges never show.
  const zr = z0 + ROOM_GAP;
  const zc = zr + room.d / 2;
  const n = g.cls;
  k.box(`bay ${n} floor`, room.w + 2 * t, t, room.d, c.floor, { at: [g.cx, floorY - t / 2, zc] });
  k.box(`bay ${n} ceiling`, room.w + 2 * t, t, room.d, c.wall, { at: [g.cx, top + t / 2, zc] });
  for (const s of [1, -1]) {
    k.box(`bay ${n} wall ${s > 0 ? "right" : "left"}`, t, room.h, room.d, c.wall, { at: [g.cx + s * (room.w / 2 + t / 2), g.cy, zc] });
    k.box(`bay ${n} strip ${s > 0 ? "right" : "left"}`, 0.25, 0.2, room.d - 0.6, c.strip, { at: [g.cx + s * (room.w / 2 - 0.2), floorY + 0.1, zc], layer: "glow" });
  }
  k.box(`bay ${n} back wall`, room.w + 2 * t, room.h + 2 * t, t, c.wall, { at: [g.cx, g.cy, zr + room.d + t / 2] });
  // Inner front wall: the room's own face with the door cut out (seen from inside the bay).
  const dy = doorOf(g).cy - g.cy;
  k.add(
    `bay ${n} front wall`,
    plateWithHoles(rect(g.cx, g.cy - t / 2, room.w, room.h + t), [rect(g.cx, g.cy + dy, door.w, door.h)], zr - 0.01, 1),
    c.wall,
  );
  // Sleeve: the short passage from the door in the face to the room (its four inner walls).
  {
    const dd = { cx: g.cx, cy: g.cy + dy, w: door.w, h: door.h };
    const sz = z0 + ROOM_GAP / 2;
    k.box(`bay ${n} sleeve top`, dd.w, 0.1, ROOM_GAP + 0.1, c.wall, { at: [dd.cx, dd.cy + dd.h / 2 - 0.05, sz] });
    k.box(`bay ${n} sleeve bottom`, dd.w, 0.1, ROOM_GAP + 0.1, c.floor, { at: [dd.cx, dd.cy - dd.h / 2 - 0.05, sz] });
    for (const s of [1, -1]) k.box(`bay ${n} sleeve ${s > 0 ? "right" : "left"}`, 0.1, dd.h, ROOM_GAP + 0.1, c.wall, { at: [dd.cx + s * (dd.w / 2 - 0.05), dd.cy, sz] });
  }
  // Landing marks on the floor, under the parked ship.
  const pz = zr + Math.min(room.d * 0.45, 24);
  const mw = Math.min(room.w * 0.5, 14);
  const ml = Math.min(room.d * 0.4, 16);
  for (const s of [1, -1]) {
    k.box(`bay ${n} mark x${s}`, mw, 0.04, 0.3, c.mark, { at: [g.cx, floorY + 0.02, pz + (ml / 2) * s] });
    k.box(`bay ${n} mark z${s}`, 0.3, 0.04, ml, c.mark, { at: [g.cx + (mw / 2) * s, floorY + 0.02, pz] });
  }
  const lights = Math.max(2, Math.round(room.d / 9));
  for (let i = 0; i < lights; i++) {
    k.box(`bay ${n} ceiling light ${i + 1}`, Math.min(room.w * 0.15, 2.4), 0.1, 0.8, "window", {
      at: [g.cx, top - 0.05, zr + (room.d * (i + 0.7)) / (lights + 0.4)],
      layer: "glow",
    });
  }
  // Door frame: four bars standing 0.8 out of the face, and four blinking lights on its corners.
  const d = { cx: g.cx, cy: g.cy + dy, w: door.w, h: door.h };
  const out = 0.8;
  const fz = z0 - out / 2;
  k.box(`gate ${n} frame top`, d.w + 2 * FRAME, FRAME, out, c.frame, { at: [d.cx, d.cy + d.h / 2 + FRAME / 2, fz] });
  k.box(`gate ${n} frame bottom`, d.w + 2 * FRAME, FRAME, out, c.frame, { at: [d.cx, d.cy - d.h / 2 - FRAME / 2, fz] });
  for (const s of [1, -1]) k.box(`gate ${n} frame ${s > 0 ? "right" : "left"}`, FRAME, d.h, out, c.frame, { at: [d.cx + s * (d.w / 2 + FRAME / 2), d.cy, fz] });
  const ls = Math.min(0.9, 0.3 + door.w * 0.02);
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sy], i) => {
    k.box(`gate ${n} light ${i + 1}`, ls, ls, ls, "lightGreen", {
      at: [d.cx + sx! * (d.w / 2 + FRAME / 2), d.cy + sy! * (d.h / 2 + FRAME / 2), z0 - out - ls / 2 + 0.05],
      layer: i % 2 === 0 ? "blinkA" : "blinkB",
    });
  });
  bayDetails(k, g, c, { zr, floorY, top, pz });
  k.anchor(`parking${n}`, [g.cx, floorY, pz], [0, 0, -1]);
  k.anchor(`dockEntrance${n}`, [d.cx, d.cy, z0], [0, 0, -1]);
  k.anchor(`bayCamera${n}`, [g.cx + room.w * 0.38, g.cy + room.h * 0.3, zr + room.d - 0.6], [-room.w * 0.38, -room.h * 0.3 - 1, -(room.d - 0.6) * 0.8]);
}


/**
 * The fun inside of a bay: wall ribs and lamps, ceiling beams, a striped threshold, a guide line, pipes and a control window
 * on the back wall, and crates in the back corners. Everything stands against a wall (or lies flat on the floor), well away from
 * the parked ship's box (the small ship has 2.4 spare on each side, the others far more).
 */
function bayDetails(k: ModelKit, g: GatePlacement, c: GateColors, at: { zr: number; floorY: number; top: number; pz: number }): void {
  const { room, door } = GATE_SIZES[g.cls];
  const n = g.cls;
  const { zr, floorY, top, pz } = at;
  const halfW = room.w / 2;
  const nRibs = Math.max(2, Math.round(room.d / 6.5));
  const z0 = zr + 2.2;
  const step = (room.d - 2.2 - 1.2) / (nRibs - 1);
  const ribZ = (i: number): number => z0 + i * step;
  const small = g.cls === "Small";
  for (const s of [1, -1]) {
    const side = s > 0 ? "right" : "left";
    const wx = g.cx + s * (halfW - 0.06);
    for (let i = 0; i < nRibs; i++) {
      k.box(`bay ${n} rib ${side} ${i + 1}`, 0.5, room.h, 0.6, c.floor, { at: [wx - 0.25, g.cy, ribZ(i)] });
      if (i < nRibs - 1)
        k.box(`bay ${n} lamp ${side} ${i + 1}`, 0.2, Math.min(room.h * 0.1, 1.2), Math.min(step * 0.35, 1.6), "window", {
          at: [wx - 0.1, floorY + room.h * 0.66, ribZ(i) + step / 2],
          layer: "glow",
        });
    }
    k.box(`bay ${n} wall stripe ${side}`, 0.08, 0.35, room.d - 2, c.frame, { at: [wx - 0.04, floorY + room.h * 0.36, zr + room.d / 2] });
  }
  for (let i = 0; i < nRibs; i++) k.box(`bay ${n} ceiling beam ${i + 1}`, room.w, small ? 0.4 : 0.6, 0.6, c.floor, { at: [g.cx, top - (small ? 0.2 : 0.3) - 0.03, ribZ(i)] });
  // striped threshold just inside the door
  const segs = small ? 4 : 8;
  const sw = door.w / segs;
  for (let i = 0; i < segs; i += 2) k.box(`bay ${n} threshold stripe ${i / 2 + 1}`, sw, 0.05, 1.0, c.mark, { at: [g.cx - door.w / 2 + sw * (i + 0.5), floorY + 0.025, zr + 0.9] });
  // guide line from the door to the parking marks
  const dashes = Math.max(2, Math.floor((pz - zr - 6) / 2.4));
  for (let i = 0; i < dashes; i++) k.box(`bay ${n} guide dash ${i + 1}`, 0.2, 0.04, 1.2, c.mark, { at: [g.cx, floorY + 0.02, zr + 3 + i * 2.4] });
  // back wall: two pipes up high, a lit control window, pips for the size class, and a striped foot
  const bz = zr + room.d - 0.06;
  for (const [j, yy] of [[1, top - 1.1], [2, top - 1.9]] as const) k.box(`bay ${n} pipe ${j}`, room.w - 1, 0.4, 0.4, c.frame, { at: [g.cx, yy, bz - 0.25] });
  k.box(`bay ${n} control window`, room.w * 0.36, room.h * 0.14, 0.06, "cyan", { at: [g.cx, floorY + room.h * 0.55, bz - 0.03], layer: "glow" });
  const pips = g.cls === "Small" ? 1 : g.cls === "Medium" ? 2 : 3;
  for (let i = 0; i < pips; i++) k.box(`bay ${n} size pip ${i + 1}`, 0.6, 0.6, 0.06, "window", { at: [g.cx + (i - (pips - 1) / 2) * 1.2, floorY + room.h * 0.78, bz - 0.03], layer: "glow" });
  k.box(`bay ${n} back stripe`, room.w - 1, 0.6, 0.06, c.mark, { at: [g.cx, floorY + 0.5, bz - 0.03] });
  // crates and pods in the back corners
  const crate = (name: string, w: number, h: number, d: number, x: number, y: number, z: number, col: GateColors["frame"]): void => {
    k.box(`bay ${n} ${name}`, w, h, d, col, { at: [x, floorY + y + h / 2, z] });
    k.box(`bay ${n} ${name} band`, w + 0.1, h * 0.18, d + 0.1, c.mark, { at: [x, floorY + y + h * 0.5, z] });
  };
  if (small) {
    crate("fuel pod", 1.4, 1.4, 1.4, g.cx + halfW - 1.1, 0, bz - 1.2, c.frame);
  } else {
    const e = g.cls === "Medium" ? 3 : 4;
    const lx = halfW - e / 2 - 0.3;
    const bzc = bz - e / 2 - 0.4;
    crate("crate A", e, e, e, g.cx - lx, 0, bzc, c.frame);
    crate("crate B", e, e, e, g.cx - lx, e, bzc, c.floor);
    crate("crate C", e, e, e, g.cx - lx + e + 0.3, 0, bzc, c.floor);
    crate("crate D", e * 0.7, e * 0.7, e * 0.7, g.cx + lx, 0, bzc, c.frame);
    crate("crate E", e * 0.7, e * 0.7, e * 0.7, g.cx + lx - e * 0.7 - 0.2, 0, bzc, c.floor);
  }
}
