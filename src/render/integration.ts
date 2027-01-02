// The decisions for putting Agent 8's designs into the screens. Pure numbers and words: no Three.js, no browser.
// (Easy to test. The screens in docked.ts, flight.ts and systemview.ts do the drawing.)

import { BAY_SIZE, FLAME_FLYING, FLAME_PARKED, FLAME_WARP } from "./assets/style";
import { liveriesFor } from "./assets/liveries";
import { OUTPOST_IDS, pickOutpostVariant, pickStationVariant, STATION_IDS } from "./assets/pickers";
import { clamp } from "./helpers";
import { getPortDesign, getPortsMode } from "./portsmode";
import type { FlightPhase } from "./flightplan";

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

// ------------------------------------------------------------------ which ship

/** The ship used when the game gives an id we do not know: the Crate Expectations (the equivalent of the old Cargo Hauler). */
export const FALLBACK_SHIP_ID = "cargo-crate-expectations";

/** The ships that have a 3D design in the game: the 3 small new ships (stage S1, Agent 8) that replaced the old three in S2. These are model ids. */
export const SHIP_MODEL_IDS: readonly string[] = ["cargo-crate-expectations", "passenger-eggspress", "explorer-pocket-rocket"];

/**
 * Every ship id the game may hold -> the model drawn for it. Until the game data is renamed (S2 part B) the game still says
 * "cargo-hauler", "passenger-liner" and "scout": each of those shows its equivalent by role. The new ids map to themselves.
 * The old models stay in the catalog but the game no longer draws them.
 */
const MODEL_FOR_SHIP: Readonly<Record<string, string>> = {
  "cargo-hauler": "cargo-crate-expectations",
  "passenger-liner": "passenger-eggspress",
  scout: "explorer-pocket-rocket",
  "cargo-crate-expectations": "cargo-crate-expectations",
  "passenger-eggspress": "passenger-eggspress",
  "explorer-pocket-rocket": "explorer-pocket-rocket",
};

export function isKnownShip(id: string | null | undefined): id is string {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(MODEL_FOR_SHIP, id);
}

/**
 * The MODEL to draw for a ship id. `forced` is the ?ship= testing aid: if it is a real ship, it wins. Unknown ids fall back to the
 * Crate Expectations. Asking again with a model id gives the same model (so it is safe to call twice).
 */
export function resolveShipId(id: string | null | undefined, forced?: string | null): string {
  const key = isKnownShip(forced) ? forced : isKnownShip(id) ? id : null;
  return key === null ? FALLBACK_SHIP_ID : (MODEL_FOR_SHIP[key] ?? FALLBACK_SHIP_ID);
}

/**
 * The paint each new ship is shown in when the game asks for "standard" (or for a paint job this ship does not have, like an old
 * "hazard-yellow" saved on an old ship): the starting paints Andy chose in S1. Eggspress = Mint Green, Crate = the standard paint,
 * Pocket Rocket = Arctic Teal (A, a cool scheme: no yellow or orange beside the dark blue canopy).
 */
export const STARTING_PAINT: Readonly<Record<string, string>> = {
  "cargo-crate-expectations": "standard",
  "passenger-eggspress": "paint-c",
  "explorer-pocket-rocket": "paint-a",
};

/** The paint job id to build a model with: the asked one if this model has it (and it is not "standard"), else its starting paint. */
export function paintFor(modelId: string, livery?: string | null): string {
  const start = STARTING_PAINT[modelId] ?? "standard";
  if (!livery || livery === "standard") return start;
  return liveriesFor(modelId).some((l) => l.id === livery) ? livery : start;
}

/** Reads ?ship=scout (or a new id like ?ship=explorer-pocket-rocket) from the web address. Returns null if missing or not a real ship. */
export function parseShipParam(search: string): string | null {
  const m = /[?&]ship=([^&#]*)/.exec(search);
  if (!m) return null;
  let value = m[1] ?? "";
  try {
    value = decodeURIComponent(value);
  } catch {
    // keep the raw text
  }
  return isKnownShip(value) ? value : null;
}

// ------------------------------------------------------------------ slots and anchors of the new ports (stage 3t)

/** Which size of slot a ship uses. Every ship is Small today; stage I1 will pass the ship's size class. */
export type PortSlot = "Small" | "Medium" | "Large";

/** Bay room per slot (width x height x depth), from docs/SIZE-TABLE.md. Small is the size every station had before. */
export const BAY_SIZES: Readonly<Record<PortSlot, { width: number; height: number; depth: number }>> = {
  Small: { width: 11, height: 6.5, depth: 13 },
  Medium: { width: 24, height: 12, depth: 28 },
  Large: { width: 52, height: 24, depth: 58 },
};

/** The anchor name for a slot: "parking" + "Small" = "parkingSmall". */
export function slotAnchorName(base: string, slot: PortSlot): string {
  return `${base}${slot}`;
}

/** The anchor to use: the slot's own (new ports) if the model has it, else the plain one (old ports). */
export function slotAnchor(anchors: Record<string, { pos: Vec3 } | undefined>, base: string, slot: PortSlot): { pos: Vec3 } | undefined {
  return anchors[slotAnchorName(base, slot)] ?? anchors[base];
}

/**
 * Turn (about the up axis, radians) that makes a port's docking direction point along -Z, which is where the ship and all the
 * flight and bay code look. facing (0,0,-1) gives 0; Double Bubble's (-1,0,0) gives -PI/2. Same convention as Three.js rotation.y.
 */
export function yawToFaceMinusZ(facing: readonly [number, number, number] | undefined): number {
  const f = facing ?? [0, 0, -1];
  // rotation.y = t sends (x, z) to (x cos t + z sin t, -x sin t + z cos t); we want f -> (0, -1)
  const t = Math.atan2(f[0], -f[2]);
  return t === 0 ? 0 : t; // (avoids -0)
}

// ------------------------------------------------------------------ which dock design

/** The outpost design for a dock. Never empty: falls back to the first outpost. */
export function outpostModelFor(dockId: string, planetType: string): string {
  return pickOutpostVariant(dockId, planetType, getPortsMode(), getPortDesign()) ?? OUTPOST_IDS[0] ?? "outpost-depot";
}

/** The station design for a dock. Never empty: falls back to the first station. */
export function stationModelFor(dockId: string): string {
  return pickStationVariant(dockId, getPortsMode(), getPortDesign()) ?? STATION_IDS[0] ?? "station-ring";
}

// ------------------------------------------------------------------ small maths

export function smoothstep(x: number): number {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerp3(a: Vec3, b: Vec3, t: number): Vec3 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t) };
}

/** Turns a point around the up axis (positive angle = the same way as Three.js rotation.y). */
export function rotateY(v: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x * c + v.z * s, y: v.y, z: -v.x * s + v.z * c };
}

// ------------------------------------------------------------------ the station bay (docked view)

export interface Box {
  min: Vec3;
  max: Vec3;
}

/**
 * The room inside a station bay, in the docked scene where the ship's parking point is the middle (0, 0, 0).
 * `entrance` and `parking` are the model's own anchor positions. The floor is at y = 0.
 */
export function bayBoxWorld(entrance: Vec3, parking: Vec3, size = BAY_SIZE): Box {
  const zMouth = entrance.z - parking.z;
  return {
    min: { x: -size.width / 2, y: 0, z: zMouth },
    max: { x: size.width / 2, y: size.height, z: zMouth + size.depth },
  };
}

/** Pulls a point into the box, keeping `margin` away from every wall. A box too small for the margin gives its middle. */
export function clampToBox(p: Vec3, box: Box, margin: number): Vec3 {
  const fit = (v: number, lo: number, hi: number): number => (lo + margin > hi - margin ? (lo + hi) / 2 : clamp(v, lo + margin, hi - margin));
  return { x: fit(p.x, box.min.x, box.max.x), y: fit(p.y, box.min.y, box.max.y), z: fit(p.z, box.min.z, box.max.z) };
}

export function insideBox(p: Vec3, box: Box, margin = 0): boolean {
  return (
    p.x >= box.min.x + margin && p.x <= box.max.x - margin &&
    p.y >= box.min.y + margin && p.y <= box.max.y - margin &&
    p.z >= box.min.z + margin && p.z <= box.max.z - margin
  );
}

/** The orbit-camera numbers (turn, tilt, distance) that put the camera at `point` looking at `target`. Same convention as dockedcam.ts. */
export function camFromPoint(point: Vec3, target: Vec3): { yaw: number; pitch: number; dist: number } {
  const dx = point.x - target.x;
  const dy = point.y - target.y;
  const dz = point.z - target.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-6) return { yaw: 0, pitch: 0, dist: 0 };
  return { yaw: Math.atan2(dx, dz), pitch: Math.asin(clamp(dy / dist, -1, 1)), dist };
}

/** Where a model's anchor lands when the model is moved so that its parking anchor is at (0, 0, 0). */
export function relativeToParking(anchor: Vec3, parking: Vec3): Vec3 {
  return { x: anchor.x - parking.x, y: anchor.y - parking.y, z: anchor.z - parking.z };
}

// ------------------------------------------------------------------ the outpost view (docked)

export interface Framing {
  target: Vec3;
  dist: number;
  maxDist: number;
}

/** Where the docked camera looks, and how far away it starts, so the ship AND the buildings fit in the picture. */
export function outpostFraming(min: Vec3, max: Vec3, minZoom: number, maxZoom: number): Framing {
  const cx = (min.x + max.x) / 2;
  const cz = (min.z + max.z) / 2;
  const longest = Math.max(max.x - min.x, max.z - min.z);
  const dist = clamp(longest * 0.75 + 7, 12, 30);
  return { target: { x: cx * 0.55, y: 1.4, z: cz * 0.55 }, dist: clamp(dist, minZoom, maxZoom), maxDist: Math.max(maxZoom, dist * 1.6) };
}

// ------------------------------------------------------------------ the flight view

export type DockKind = "OUTPOST" | "STATION";

/** How far the origin dock has slid away at progress p (0 to 1) of the launch: back and down. */
export function launchOffset(p: number, far: { y: number; z: number }): Vec3 {
  const e = clamp(p, 0, 1) ** 2; // speeds up
  return { x: 0, y: -far.y * e, z: far.z * e };
}

/** Where the destination dock is at progress p of the approach: far ahead at first, then exactly at the ship. Ends at (0, 0, 0). */
export function approachOffset(p: number, from: { y: number; z: number }): Vec3 {
  const e = 1 - (1 - clamp(p, 0, 1)) ** 3; // slows down
  return { x: 0, y: -from.y * (1 - e), z: -from.z * (1 - e) };
}

/** Engine flame length (scale along Z) for the phase. 0.15 parked, 1 flying, 3 in warp. */
export function flameLength(phase: FlightPhase, p: number, t: number): number {
  const q = clamp(p, 0, 1);
  switch (phase) {
    case "LAUNCH":
      return q < 0.8 ? lerp(FLAME_PARKED, FLAME_FLYING, smoothstep(q / 0.5)) : lerp(FLAME_FLYING, FLAME_WARP, smoothstep((q - 0.8) / 0.2));
    case "WARP":
      return FLAME_WARP + Math.sin(t * 20) * 0.2;
    case "APPROACH":
      return q < 0.15 ? lerp(FLAME_WARP, FLAME_FLYING, smoothstep(q / 0.15)) : lerp(FLAME_FLYING, FLAME_PARKED, smoothstep((q - 0.15) / 0.85));
    default:
      return FLAME_PARKED;
  }
}

/**
 * Leaving a station: 0 while the camera is still inside the bay, then 1 once the station has slid clear
 * (so the orbit camera can swing round without going through a wall). `slide` = how far back the station has moved.
 */
export function launchCameraBlend(slide: number): number {
  return smoothstep((slide - 12) / 14);
}

/** Arriving at a station: 0 while it is still far ahead, 1 before its front face reaches the camera. `ahead` = how far in front it still is. */
export function approachCameraBlend(ahead: number): number {
  return smoothstep((60 - ahead) / 30);
}

/** The orbit camera spot, relative to the ship: angle a, distance and height. */
export function orbitPosition(angle: number, radius: number, height: number): Vec3 {
  return { x: Math.sin(angle) * radius, y: height, z: Math.cos(angle) * radius };
}

// ------------------------------------------------------------------ leaving a station along the planet

export interface ExitSettings {
  /** The launch length (seconds) these numbers are made for. */
  seconds: number;
  /** Straight out of the slot for this far. */
  straight: number;
  /** The turning stops here; after it the ship flies straight along its last heading. */
  curveEnd: number;
  /** How fast the orbit widens (0 = a perfect circle round the planet). */
  growth: number;
  /** Gentle speed-up for this many seconds, reaching `slowSpeed` units per second. */
  slowSeconds: number;
  slowSpeed: number;
  /** After that the speed multiplies by e (about 2.7) every this many seconds. */
  speedUpSeconds: number;
}

/** How far the ship has flown at progress p (0 to 1) of the launch: a slow start, then faster and faster. */
export function exitDistance(p: number, e: ExitSettings): number {
  const t = clamp(p, 0, 1) * e.seconds;
  if (t <= e.slowSeconds) return (0.5 * e.slowSpeed * t * t) / e.slowSeconds;
  const sSlow = 0.5 * e.slowSpeed * e.slowSeconds;
  return sSlow + e.slowSpeed * e.speedUpSeconds * (Math.exp((t - e.slowSeconds) / e.speedUpSeconds) - 1);
}

export interface ExitPose {
  /** How far the ship has flown. */
  slide: number;
  /** How far the nose has turned down, in radians. */
  pitch: number;
  /** Where the ship is, in the station's own frame, measured from its parking spot (forward is -Z, up is +Y). */
  pos: Vec3;
}

/** The turn angle after flying `s` units: 0 while straight, then the circle of radius r0 that slowly widens, then no more turning. */
export function exitPitch(s: number, r0: number, e: ExitSettings): number {
  const d = Math.max(0, Math.min(s, e.curveEnd) - e.straight);
  if (d <= 0 || r0 <= 0) return 0;
  return e.growth > 1e-9 ? Math.log(1 + (e.growth * d) / r0) / e.growth : d / r0;
}

/** Where the ship is at progress p (0 to 1) of a launch from a station. `r0` = distance from the ship's start height down to the planet's centre. */
export function stationExitPose(p: number, r0: number, e: ExitSettings): ExitPose {
  const q = clamp(p, 0, 1);
  const slide = exitDistance(q, e);
  const curved = Math.min(slide, e.curveEnd);
  const steps = 64;
  const ds = curved / steps;
  let y = 0;
  let z = 0;
  for (let i = 0; i < steps; i++) {
    const a = exitPitch((i + 0.5) * ds, r0, e);
    z -= Math.cos(a) * ds;
    y -= Math.sin(a) * ds;
  }
  const pitch = exitPitch(slide, r0, e);
  const rest = Math.max(0, slide - e.curveEnd); // the straight run after the curve
  z -= Math.cos(pitch) * rest;
  y -= Math.sin(pitch) * rest;
  return { slide, pitch, pos: { x: 0, y, z } };
}

/** The same launch with every distance stretched `k` times (same times): for docks much bigger than the old ones. */
export function scaleStationExit(e: ExitSettings, k: number): ExitSettings {
  return { ...e, straight: e.straight * k, curveEnd: e.curveEnd * k, slowSpeed: e.slowSpeed * k };
}

export function scaleStationEntry(e: EntrySettings, k: number): EntrySettings {
  return { ...e, startDistance: e.startDistance * k };
}

export function scaleOutpostExit(e: OutpostExitSettings, k: number): OutpostExitSettings {
  return {
    ...e,
    tiltStart: e.tiltStart * k,
    tiltEnd: e.tiltEnd * k,
    v1: e.v1 * k,
    v2: e.v2 * k,
    v3: e.v3 * k,
    curveStart: e.curveStart * k,
    curveEnd: e.curveEnd * k,
    curveRadius: e.curveRadius * k,
  };
}

/** The station group's turn (about X) and position so that the ship, which never moves, ends up at `pose`. */
export function stationExitTransform(pose: ExitPose): { rotX: number; position: Vec3 } {
  const c = Math.cos(pose.pitch);
  const s = Math.sin(pose.pitch);
  return { rotX: pose.pitch, position: { x: -pose.pos.x, y: -(pose.pos.y * c - pose.pos.z * s), z: -(pose.pos.y * s + pose.pos.z * c) } };
}

/** Where the planet's centre is, relative to the ship's parking spot: straight below, so the slot points along the surface. */
export function stationPlanetCentre(radius: number, altitude: number, straight: number): Vec3 {
  return { x: 0, y: -(radius + altitude), z: -straight };
}

// ------------------------------------------------------------------ camera shake before the jump

/** 0 to 1: how strong the shake is. Builds up during the launch (from `start`, as a share of the launch) and is full when the white flash starts at 0.8. */
export function shakeAmount(phase: FlightPhase, p: number, start: number): number {
  if (phase !== "LAUNCH") return 0;
  return smoothstep((p - start) / Math.max(0.01, 0.8 - start));
}

/** A small, jittery offset for time t (seconds). Always between -amount and +amount on every axis. */
export function shakeOffset(t: number, amount: number): Vec3 {
  const a = clamp(amount, 0, 1);
  return {
    x: a * 0.5 * (Math.sin(t * 47.1) + Math.sin(t * 31.7 + 1.3)) ,
    y: a * 0.5 * (Math.sin(t * 53.3 + 2.1) + Math.sin(t * 27.9 + 0.4)),
    z: a * 0.5 * (Math.sin(t * 41.9 + 0.7) + Math.sin(t * 36.1 + 2.6)),
  };
}

// ------------------------------------------------------------------ leaving an outpost (lift off, tilt, angled line, curve into orbit)

export interface OutpostExitSettings {
  seconds: number;
  tiltStart: number;
  tiltEnd: number;
  /** The nose-up angle of the angled line, in radians. */
  tilt: number;
  t1: number;
  v1: number;
  t2: number;
  v2: number;
  t3: number;
  v3: number;
  curveStart: number;
  /** The turning stops here; after it the ship flies straight along its last heading. */
  curveEnd: number;
  curveRadius: number;
  growth: number;
  speedUpSeconds: number;
}

/** How far the ship has flown at progress p of the launch. Slow, then faster, then the angled line, then faster and faster. */
export function outpostExitDistance(p: number, e: OutpostExitSettings): number {
  const t = clamp(p, 0, 1) * e.seconds;
  if (t <= e.t1) return (0.5 * e.v1 * t * t) / e.t1;
  const s1 = 0.5 * e.v1 * e.t1;
  if (t <= e.t2) {
    const u = t - e.t1;
    const a = (e.v2 - e.v1) / (e.t2 - e.t1);
    return s1 + e.v1 * u + 0.5 * a * u * u;
  }
  const s2 = s1 + ((e.v1 + e.v2) / 2) * (e.t2 - e.t1);
  if (t <= e.t3) {
    const u = t - e.t2;
    const a = (e.v3 - e.v2) / (e.t3 - e.t2);
    return s2 + e.v2 * u + 0.5 * a * u * u;
  }
  const s3 = s2 + ((e.v2 + e.v3) / 2) * (e.t3 - e.t2);
  return s3 + e.v3 * e.speedUpSeconds * (Math.exp((t - e.t3) / e.speedUpSeconds) - 1);
}

/** The nose-up angle (radians) after flying `s` units: flat, tilting up, the angled line, then curving back down into the orbit. */
export function outpostExitHeading(s: number, e: OutpostExitSettings): number {
  if (s <= e.tiltStart) return 0;
  if (s < e.tiltEnd) return e.tilt * smoothstep((s - e.tiltStart) / (e.tiltEnd - e.tiltStart));
  if (s <= e.curveStart) return e.tilt;
  const d = Math.min(s, e.curveEnd) - e.curveStart;
  return e.tilt - (e.growth > 1e-9 ? Math.log(1 + (e.growth * d) / e.curveRadius) / e.growth : d / e.curveRadius);
}

/** Where the ship is, relative to its pad (forward is -Z, up is +Y), and how its nose is turned (`pitch` is nose-DOWN positive, like the station launch). */
export function outpostExitPose(p: number, e: OutpostExitSettings): ExitPose {
  const slide = outpostExitDistance(p, e);
  const steps = 240;
  const ds = slide / steps;
  let y = 0;
  let z = 0;
  for (let i = 0; i < steps; i++) {
    const h = outpostExitHeading((i + 0.5) * ds, e);
    z -= Math.cos(h) * ds;
    y += Math.sin(h) * ds;
  }
  return { slide, pitch: -outpostExitHeading(slide, e), pos: { x: 0, y, z } };
}

// ------------------------------------------------------------------ arriving at a station (the departure, backwards, slower)

export interface EntrySettings {
  /** The share of the approach spent flying in; the rest is the turn round in the bay. */
  pathShare: number;
  /** The half turn is finished at this point of the approach. */
  turnEnd: number;
  /** How far from the bay (units) the ship drops out of warp. */
  startDistance: number;
  /** The camera goes from the orbit camera to the chase camera during this first share of the approach. */
  cameraBlend: number;
}

export interface EntryState {
  /** Where the ship is in the station's frame (the departure path, walked backwards). */
  pose: ExitPose;
  /** Turn of the station round the ship (radians): PI while flying in nose-first, 0 once the ship has turned round and faces the opening. */
  yaw: number;
}

/** The launch progress (0 to 1) at which the ship has flown `distance` units. Used to start the arrival closer than the end of the launch. */
export function exitProgressForDistance(distance: number, e: ExitSettings): number {
  let lo = 0;
  let hi = 1;
  if (exitDistance(1, e) <= distance) return 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (exitDistance(mid, e) < distance) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** The arrival at progress p (0 to 1) of the approach. */
export function stationEntryState(p: number, r0: number, exit: ExitSettings, e: EntrySettings): EntryState {
  const q = clamp(p / e.pathShare, 0, 1);
  const p0 = exitProgressForDistance(e.startDistance, exit);
  const pose = stationExitPose(p0 * (1 - q), r0, exit);
  const turn = smoothstep((p - e.pathShare) / Math.max(1e-6, e.turnEnd - e.pathShare));
  return { pose, yaw: Math.PI * (1 - turn) };
}

// ------------------------------------------------------------------ arriving at a NEW outpost (from the open front, turn round over the pad)

export interface OutpostEntrySettings {
  startDistance: number;
  startHeight: number;
  hoverHeight: number;
  pathShare: number;
  /** The half turn takes this share of the time after the flight in (the rest of it the ship is already turned). */
  turnEnd: number;
  /** The ship starts to sink onto the pad at this share of the time after the flight in: the landing overlaps the turn. */
  landStart: number;
}

/** 1 at the dock, 0 when the ship is `fade` units or more away: how much of the new-dock camera treatment is on. Smooth. */
export function portNear(distance: number, fade: number): number {
  return 1 - smoothstep(clamp(distance / Math.max(1e-6, fade), 0, 1));
}

/**
 * The orbit camera's angle near a new dock. Far away (`near` 0) it is `baseAngle`. Near the dock it swings slowly side to side round the
 * dock's OPEN side (so it is never inside the camp or the station): `dockYaw` is the dock group's turn about the up axis, time `t` in seconds.
 * The change is blended over the shortest way round, so it is continuous.
 */
export function portCameraAngle(baseAngle: number, dockYaw: number, t: number, near: number, sweep: number, sweepRate: number): number {
  // The dock's open direction (its own -Z) seen from the ship, as an orbit angle (orbitPosition: x = sin(angle), z = cos(angle)).
  const open = Math.atan2(-Math.sin(dockYaw), -Math.cos(dockYaw));
  const want = open + sweep * Math.sin(t * sweepRate);
  let delta = (want - baseAngle) % (2 * Math.PI);
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  return baseAngle + clamp(near, 0, 1) * delta;
}

/** The same angle as `a` plus a whole number of turns, whichever is closest to `prev` (so a value followed over time never jumps a full turn). */
export function unwrapNear(a: number, prev: number): number {
  return a + 2 * Math.PI * Math.round((prev - a) / (2 * Math.PI));
}

/** The dock's open side as the camera angle to wander round (see portCameraAngle), at time t. */
export function portWantAngle(dockYaw: number, t: number, sweep: number, sweepRate: number): number {
  return Math.atan2(-Math.sin(dockYaw), -Math.cos(dockYaw)) + sweep * Math.sin(t * sweepRate);
}

/**
 * How far the camera has "gone to look at the dock" during an ARRIVAL, by how far the approach has got (not by distance, which changes
 * very fast near the end): 0 at the start, up to 1 in the middle, back to 0 at the end, each part eased with a smoother-step (no jump in
 * speed). `c` = LANDING_CAMERA.
 */
export function landingLook(p: number, c: { out: { from: number; to: number }; back: { from: number; to: number } }): number {
  const up = smootherstep((p - c.out.from) / Math.max(1e-6, c.out.to - c.out.from));
  const down = smootherstep((p - c.back.from) / Math.max(1e-6, c.back.to - c.back.from));
  return up * (1 - down);
}

// ------------------------------------------------------------------ the take-off camera at a new dock

/** Smoother-step: 0 to 1 with no jump in speed or in acceleration at either end. */
export function smootherstep(x: number): number {
  const t = clamp(x, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * A camera spot between two spots (both relative to the ship), found through angle round the ship, distance and height, so it goes AROUND
 * the ship (never through it). The angle takes the shorter way round.
 */
export function blendCamera(a: Vec3, b: Vec3, t: number): Vec3 {
  const k = clamp(t, 0, 1);
  const aa = Math.atan2(a.x, a.z);
  let delta = Math.atan2(b.x, b.z) - aa;
  while (delta > Math.PI) delta -= 2 * Math.PI;
  while (delta < -Math.PI) delta += 2 * Math.PI;
  const r = lerp(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z), k);
  return orbitPosition(aa + delta * k, r, lerp(a.y, b.y, k));
}

/**
 * The take-off camera (relative to the ship) at progress p of the launch: `dockFixed` (the spot held still relative to the dock, null =
 * start with the front view, as at a station) to the front view, then to the normal departure camera. See LAUNCH_CAMERA.
 */
export function launchCameraRel(p: number, dockFixed: Vec3 | null, front: Vec3, normal: Vec3, c: { toFront: { from: number; to: number }; toNormal: { from: number; to: number } }): Vec3 {
  const s1 = smootherstep((p - c.toFront.from) / Math.max(1e-6, c.toFront.to - c.toFront.from));
  const s2 = smootherstep((p - c.toNormal.from) / Math.max(1e-6, c.toNormal.to - c.toNormal.from));
  const first = dockFixed ? blendCamera(dockFixed, front, s1) : front;
  return blendCamera(first, normal, s2);
}

/** How much the take-off camera is "looking at the whole dock" (0 at the start and end, 1 in between), with the same windows as launchCameraRel. */
export function launchShow(p: number, c: { toFront: { from: number; to: number }; toNormal: { from: number; to: number } }): number {
  const s1 = smootherstep((p - c.toFront.from) / Math.max(1e-6, c.toFront.to - c.toFront.from));
  const s2 = smootherstep((p - c.toNormal.from) / Math.max(1e-6, c.toNormal.to - c.toNormal.from));
  return s1 * (1 - s2);
}

/** How far back a camera must stand to keep a ball of radius `r` whose middle is `d` away in the picture, for the narrower half-angle `halfAngle` (radians). */
export function standBackFor(r: number, d: number, halfAngle: number, margin = 1.2): number {
  return ((r + d) * margin) / Math.max(1e-3, Math.tan(halfAngle));
}

/** 1 when the ship is at the dock, down to `far` (default 1) when it is `fade` units or more from it: the camera distance factor near a new dock. */
export function portViewFactor(distance: number, wide: number, fade: number): number {
  const x = clamp(distance / Math.max(1e-6, fade), 0, 1);
  return 1 + (wide - 1) * (1 - smoothstep(x));
}

/**
 * The arrival at a new outpost at progress p (0 to 1), in the same form as a station arrival (the dock turns round the ship). The ship
 * is in the dock's own frame: in front of the pad (negative z, the side the pads face), never behind it, so it never crosses the camp.
 * It flies in towards the camp nose-first (yaw PI), levels off and hovers over the parking spot, turns half round (yaw 0) and lands.
 * `k` stretches the distances (the ?portmotion word). At p = 1 it is exactly at the parking spot, facing out: the docked pose.
 */
export function outpostEntryState(p: number, e: OutpostEntrySettings, k = 1): EntryState {
  const q = clamp(p / e.pathShare, 0, 1);
  const u = 1 - (1 - q) ** 3; // slows down
  const d = e.startDistance * k;
  const h0 = e.startHeight * k;
  const w = clamp((p - e.pathShare) / Math.max(1e-6, 1 - e.pathShare), 0, 1); // after the flight in: turn and landing together
  const landing = smoothstep((w - e.landStart) / Math.max(1e-6, 1 - e.landStart));
  const z = -d * (1 - u);
  const y = (e.hoverHeight + (h0 - e.hoverHeight) * (1 - u)) * (1 - landing);
  // The path slopes down; it levels out as the ship arrives over the pad. The nose is down by `alpha`: the dock-frame pitch is the opposite way.
  const alpha = Math.atan2(h0 - e.hoverHeight, d) * (1 - smoothstep((u - 0.7) / 0.3));
  const turnX = clamp(w / Math.max(1e-6, e.turnEnd), 0, 1);
  const turn = 0.5 * smoothstep(turnX) + 0.5 * turnX; // even and slow (a plain smoothstep is twice as fast in the middle)
  return { pose: { slide: Math.hypot(z, y), pitch: -alpha, pos: { x: 0, y, z } }, yaw: Math.PI * (1 - turn) };
}

/** The station group's turn (`rotX` about X, then `yaw` about up) and position so that the ship, which never moves, ends up where `state` says. */
export function stationEntryTransform(state: EntryState): { rotX: number; yaw: number; position: Vec3 } {
  const t = stationExitTransform(state.pose);
  return { rotX: t.rotX, yaw: state.yaw, position: rotateY(t.position, state.yaw) };
}

/** 0 to 1: how much the camera has moved from the orbit camera to the chase camera. */
export function chaseBlend(p: number, share: number): number {
  return smoothstep(p / Math.max(1e-6, share));
}

/** The shake when the ship drops out of warp: full at once, calming down over `calmSeconds`. `secondsIn` = real seconds since the approach began. */
export function arrivalShakeAmount(secondsIn: number, calmSeconds: number): number {
  return 1 - smoothstep(secondsIn / Math.max(0.01, calmSeconds));
}

// ------------------------------------------------------------------ keeping the ship in the picture

/**
 * The distance at which a ball of `radius` (the ship) just fits in the picture, with `margin` to spare, for a camera with this
 * vertical field of view (degrees) and window shape (width / height). Tall phone windows give a bigger number than wide ones.
 */
export function fitDistance(radius: number, fovDeg: number, aspect: number, margin = 1.1): number {
  const v = (Math.max(1, fovDeg) * Math.PI) / 360;
  const h = Math.atan(Math.tan(v) * Math.max(0.1, aspect));
  return (radius * margin) / Math.sin(Math.min(v, h));
}

/** The vertical field of view (degrees) at which a ball of `radius` fits in the picture when the camera is `dist` away. */
export function fitFov(radius: number, dist: number, aspect: number, margin = 1.1): number {
  const alpha = Math.asin(clamp((radius * margin) / Math.max(1e-6, dist), 0, 1));
  const v = Math.atan(Math.tan(alpha) / Math.min(1, Math.max(0.1, aspect)));
  return (2 * v * 180) / Math.PI;
}
