// THE PORT CHECKS (stage PORTS, Agent 8): the extra checks for stations with docking gates and outposts with landing pads.
// Called by the problem checker when a registry entry has `ports`. Each check speaks plain words.
//
// Stations ("gates"): for Small, Medium and Large:
//   - the anchors parking<Class>, dockEntrance<Class>, bayCamera<Class> exist and face the way the registry says;
//   - the door is really open: rays from inside the room through the door reach the outside without hitting anything;
//   - the ship fits: the real ship's box (portShips.ts) goes through the door and into the room with clearance;
//   - nothing cuts across the room (only its own walls, floor and lights, parts named "bay ..." or "gate ...", may be there).

import * as THREE from "three";
import type { PartInfo } from "./kit";
import { CLEARANCE, SHIP_BOXES, type ShipClass } from "./portShips";
import { GATE_SIZES, ROOM_GAP } from "./stationsV2Common";
import type { AssetEntry, AssetModel } from "./types";

const CLASSES: ShipClass[] = ["Small", "Medium", "Large"];

interface GateFrame {
  origin: THREE.Vector3; // on the room floor, in the middle
  inward: THREE.Vector3; // from the door into the room
  lateral: THREE.Vector3;
  up: THREE.Vector3;
  doorCentre: THREE.Vector3;
}

function frameOf(model: AssetModel, cls: ShipClass): GateFrame | null {
  const park = model.anchors[`parking${cls}`];
  const dock = model.anchors[`dockEntrance${cls}`];
  if (!park || !dock) return null;
  const inward = dock.dir.clone().negate().normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const lateral = new THREE.Vector3().crossVectors(up, inward).normalize();
  return { origin: park.pos.clone(), inward, lateral, up, doorCentre: dock.pos.clone() };
}

/** The walls and floor named "bay ..." or "gate ..." belong to the gate itself. */
const OWN = /^(bay|gate) /;

function eachTriangle(model: AssetModel, visit: (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, partName: string) => boolean | void): void {
  model.group.updateMatrixWorld(true);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  model.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || model.animation.flames.includes(mesh)) return;
    const pos = mesh.geometry.getAttribute("position");
    const infos: PartInfo[] = (mesh.geometry.userData.parts as PartInfo[] | undefined) ?? [{ name: mesh.name, start: 0, count: pos.count / 3 }];
    for (const info of infos) {
      for (let t = info.start; t < info.start + info.count; t++) {
        a.fromBufferAttribute(pos, t * 3).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(pos, t * 3 + 1).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(pos, t * 3 + 2).applyMatrix4(mesh.matrixWorld);
        if (visit(a, b, c, info.name) === false) return;
      }
    }
  });
}

/** Names of parts (not the gate's own) that cut into the room of one gate. */
export function roomIntrusions(model: AssetModel, cls: ShipClass): string[] {
  const f = frameOf(model, cls);
  if (!f) return [];
  const room = GATE_SIZES[cls].room;
  // Work in the room's own frame: x = lateral, y = up, z = inward, origin at the floor's middle on the door side.
  const toLocal = new THREE.Matrix4().makeBasis(f.lateral, f.up, f.inward).invert();
  const depthStart = f.doorCentre.clone().sub(f.origin).dot(f.inward); // negative: the door is before the parking point
  const local = new THREE.Box3(
    new THREE.Vector3(-room.w / 2 + 0.05, 0.05, depthStart + ROOM_GAP + 0.05),
    new THREE.Vector3(room.w / 2 - 0.05, room.h - 0.05, depthStart + ROOM_GAP + room.d - 0.05),
  );
  const found = new Set<string>();
  const tri = new THREE.Triangle();
  eachTriangle(model, (a, b, c, name) => {
    if (OWN.test(name)) return;
    tri.a.copy(a).sub(f.origin).applyMatrix4(toLocal);
    tri.b.copy(b).sub(f.origin).applyMatrix4(toLocal);
    tri.c.copy(c).sub(f.origin).applyMatrix4(toLocal);
    if (local.intersectsTriangle(tri)) found.add(name);
  });
  return [...found];
}

/** How many of a grid of rays from inside the room through the door (towards the outside) are stopped by something. */
export function blockedDoorRays(model: AssetModel, cls: ShipClass): { blocked: number; total: number; by: string[] } {
  const f = frameOf(model, cls);
  if (!f) return { blocked: 0, total: 0, by: [] };
  const door = GATE_SIZES[cls].door;
  const out = f.inward.clone().negate();
  const pts: THREE.Vector3[] = [];
  for (const u of [-0.45, 0, 0.45]) for (const v of [-0.45, 0, 0.45]) pts.push(f.doorCentre.clone().addScaledVector(f.lateral, u * door.w).addScaledVector(f.up, v * door.h).addScaledVector(f.inward, 1.5));
  const ray = new THREE.Ray();
  const hit = new THREE.Vector3();
  const by = new Set<string>();
  let blocked = 0;
  const stopped = new Array<boolean>(pts.length).fill(false);
  eachTriangle(model, (a, b, c, name) => {
    pts.forEach((p, i) => {
      if (stopped[i] || OWN.test(name)) return;
      ray.set(p, out);
      if (ray.intersectTriangle(a, b, c, false, hit)) {
        stopped[i] = true;
        by.add(name);
      }
    });
  });
  blocked = stopped.filter(Boolean).length;
  return { blocked, total: pts.length, by: [...by] };
}

/** Problems of the gates of a station. */
export function checkGates(model: AssetModel, entry: AssetEntry | undefined, err: (t: string) => void): void {
  const facing = new THREE.Vector3(...(entry?.ports?.facing ?? [0, 0, -1])).normalize();
  for (const cls of CLASSES) {
    const f = frameOf(model, cls);
    if (!f) {
      err(`The ${cls} gate is missing anchors (needs parking${cls} and dockEntrance${cls}).`);
      continue;
    }
    if (!model.anchors[`bayCamera${cls}`]) err(`The ${cls} gate has no bayCamera${cls} anchor.`);
    const dock = model.anchors[`dockEntrance${cls}`]!;
    if (dock.dir.distanceTo(facing) > 1e-3) err(`Anchor dockEntrance${cls} faces (${dock.dir.toArray().map((v) => v.toFixed(2)).join(", ")}) but the registry says (${facing.toArray().join(", ")}).`);
    // The ship fits (door, room), with clearance.
    const { door, room } = GATE_SIZES[cls];
    const ship = SHIP_BOXES[cls];
    if (ship.w + 2 * CLEARANCE > door.w || ship.h + 2 * CLEARANCE > door.h) err(`The ${cls} ship (${ship.w.toFixed(1)} x ${ship.h.toFixed(1)}) does not fit through the ${cls} door (${door.w} x ${door.h}) with ${CLEARANCE} to spare.`);
    if (ship.w + 2 * CLEARANCE > room.w || ship.h + 2 * CLEARANCE > room.h || ship.l + 2 * CLEARANCE > room.d) err(`The ${cls} ship (${ship.w.toFixed(1)} x ${ship.h.toFixed(1)} x ${ship.l.toFixed(1)}) does not fit into the ${cls} bay (${room.w} x ${room.h} x ${room.d}).`);
    const intr = roomIntrusions(model, cls);
    if (intr.length > 0) err(`Parts cut across the inside of the ${cls} bay: ${intr.join(", ")}.`);
    const r = blockedDoorRays(model, cls);
    if (r.blocked > 0) err(`The ${cls} door is not open: ${r.blocked} of ${r.total} sight lines from inside are blocked by ${r.by.join(", ")}.`);
  }
}

// ------------------------------------------------------------------ outposts with landing pads

/** The pad's own flat things (slab, marks, guide lights) may lie under the ship; everything else must keep clear of it. */
const PAD_OWN = /^pad \w+ (paintGrey|yellow|lights)$/;

/** Problems of the landing pads of an outpost: anchors, level slab, inside the ground rule, room for the ship. */
export function checkPads(model: AssetModel, entry: AssetEntry | undefined, err: (t: string) => void): void {
  const facing = new THREE.Vector3(...(entry?.ports?.facing ?? [0, 0, -1])).normalize();
  const whole = new THREE.Box3().setFromObject(model.group);
  if (whole.min.y < -0.01) err(`Something sticks below the ground (lowest point y = ${whole.min.y.toFixed(2)}, must not be under 0).`);
  if (whole.min.y > 0.05) err(`The underside floats above the ground (lowest point y = ${whole.min.y.toFixed(2)}, must be 0).`);
  for (const cls of CLASSES) {
    const park = model.anchors[`parking${cls}`];
    const entrance = model.anchors[`padEntrance${cls}`];
    if (!park || !entrance) {
      err(`The ${cls} pad is missing anchors (needs parking${cls} and padEntrance${cls}).`);
      continue;
    }
    for (const a of [park, entrance]) if (a.dir.distanceTo(facing) > 1e-3) err(`An anchor of the ${cls} pad faces (${a.dir.toArray().map((v) => v.toFixed(2)).join(", ")}) but the registry says (${facing.toArray().join(", ")}).`);
    // The slab: every upward-facing triangle of the pad's own parts (named "pad <Class> ...").
    const tops: number[] = [];
    const slab = new THREE.Box3();
    const n = new THREE.Vector3();
    const prefix = `pad ${cls} `;
    eachTriangle(model, (a, b, c, name) => {
      if (!name.startsWith(prefix) || name !== `${prefix}paintGrey`) return;
      n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
      if (n.y > 0.99) {
        tops.push(a.y);
        slab.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      }
    });
    if (tops.length === 0) {
      err(`The ${cls} pad has no flat top (no part named "pad ${cls} ..." faces up).`);
      continue;
    }
    if (Math.max(...tops) - Math.min(...tops) > 0.01) err(`The ${cls} pad is not level (top heights from ${Math.min(...tops).toFixed(2)} to ${Math.max(...tops).toFixed(2)}).`);
    if (Math.abs(park.pos.y - Math.max(...tops)) > 0.02) err(`The ${cls} parking point (height ${park.pos.y.toFixed(2)}) is not on the pad top (${Math.max(...tops).toFixed(2)}).`);
    // The ship's box, with clearance, must fit on the slab and have free air above it.
    const ship = SHIP_BOXES[cls];
    const need = new THREE.Box3(
      new THREE.Vector3(park.pos.x - ship.w / 2 - CLEARANCE, park.pos.y + 0.05, park.pos.z - ship.l / 2 - CLEARANCE),
      new THREE.Vector3(park.pos.x + ship.w / 2 + CLEARANCE, park.pos.y + ship.h + CLEARANCE, park.pos.z + ship.l / 2 + CLEARANCE),
    );
    if (need.min.x < slab.min.x || need.max.x > slab.max.x || need.min.z < slab.min.z || need.max.z > slab.max.z)
      err(`The ${cls} ship (${ship.w.toFixed(1)} x ${ship.l.toFixed(1)}) does not fit on the ${cls} pad (${(slab.max.x - slab.min.x).toFixed(1)} x ${(slab.max.z - slab.min.z).toFixed(1)}) with ${CLEARANCE} to spare.`);
    const found = new Set<string>();
    const tri = new THREE.Triangle();
    eachTriangle(model, (a, b, c, name) => {
      if (PAD_OWN.test(name)) return;
      tri.a.copy(a);
      tri.b.copy(b);
      tri.c.copy(c);
      if (need.intersectsTriangle(tri)) found.add(name);
    });
    if (found.size > 0) err(`Parts stand where the ${cls} ship parks: ${[...found].join(", ")}.`);
  }
}
