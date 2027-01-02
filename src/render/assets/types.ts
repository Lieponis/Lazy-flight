// The shapes of things in the asset system. No drawing here.
//
// Words used:
//   asset   = one design (a ship, an outpost or a station), with an id like "cargo-hauler".
//   variant = one of several looks of the same asset (outposts and stations have 4).
//   anchor  = a named point on the model that other code uses (where the ship parks, where the engine is).
//   tint    = the planet's colour, used to colour some parts so the model suits its planet.

import type * as THREE from "three";

export type AssetKind = "ship" | "outpost" | "station" | "cockpit" | "reference";

/** A named point. `dir` is the way it faces (for example where the cockpit camera looks). */
export interface Anchor {
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  /** Only for flat screens on cockpit dashboards: width and height in crate units. */
  size?: { w: number; h: number };
}

export type Anchors = Record<string, Anchor>;

/** Things that move. The game (and the viewer) call `update(seconds)` every frame; nothing else changes per frame. */
export interface AssetAnimation {
  /** Blinking lights: meshes that are shown and hidden. Group "A" and group "B" take turns. */
  blinkers: { mesh: THREE.Mesh; group: "A" | "B" }[];
  /** Parts that turn slowly, for example a station ring. Speed in radians per second. */
  spinners: { object: THREE.Object3D; axis: THREE.Vector3; speed: number }[];
  /** Engine flames. Scale them along Z (length) for launch and warp. Kept short when parked. */
  flames: THREE.Mesh[];
  /**
   * Cockpits: levers and joysticks (for looks only, the cockpit is a view). Turn `object` around `axis`
   * by up to `maxAngle` radians, for example a nudge at launch and in the warp. Nothing moves them yet.
   */
  levers: { object: THREE.Object3D; axis: THREE.Vector3; maxAngle: number }[];
}

export interface AssetModel {
  group: THREE.Group;
  anchors: Anchors;
  animation: AssetAnimation;
  /** Moves the declared animations to time `t` (seconds since start). Cheap. */
  update(t: number): void;
  /**
   * Cockpits only: the window openings (front, sides, roof...), each a ring of 3D points in model space.
   * Everything seen through them is outside. The checker makes sure nothing inside blocks them.
   */
  windowOpenings?: { name: string; points: [number, number, number][] }[];
  /**
   * Cockpits only: the mesh lit by light coming in through the window. Its material colour starts white;
   * set `windowLight.material.color` to tint it (for example by the nearest planet's colour).
   */
  windowLight?: THREE.Mesh;
  /** Ships with retractable landing gear: one entry per leg (anchor gear1..N). `object` turns around `pivot` to fold. */
  gear?: { name: string; object: THREE.Object3D; pivot: THREE.Vector3 }[];
}

/** The folded pose of one leg: turn by `angle` radians around `axis` (through the pivot), then move by `shift` (model units). */
export interface GearPose {
  anchor: string;
  axis: readonly [number, number, number];
  angle: number;
  shift?: readonly [number, number, number];
}

export interface BuildOptions {
  /** Which look (0, 1, 2, ...). Ignored by assets with one look. */
  variant?: number;
  /** Planet colour as a number, e.g. 0xff8844. Only parts marked "tinted" use it. */
  tint?: number;
  /** Ships only: paint job id (see liveries.ts). Missing or unknown = the standard look. */
  livery?: string;
}

export interface AssetEntry {
  id: string;
  name: string;
  kind: AssetKind;
  /** One line for menus and the catalog. */
  description: string;
  /** How many looks it has (1 for ships). */
  variants: number;
  /** Builds a fresh model. Same options give the same model every time. */
  build(options?: BuildOptions): AssetModel;
  /** Names of the anchors it provides. */
  anchorNames: readonly string[];
  /** Triangle count of the largest variant (checked by the tests against the real number). */
  triangles: number;
  status: "DRAFT" | "APPROVED" | "PORTED" | "INTEGRATED";
  /** Optional bigger budget for this one asset (the new small ships, stage S1). Missing = the kind's normal rules. */
  budget?: { maxTriangles: number; maxMeshes: number; maxMaterials: number; size?: { min: number; max: number }; requiredAnchors?: readonly string[] };
  /** Stations with docking gates and outposts with landing pads (stage PORTS): which way the ships come in. */
  ports?: { kind: "gates" | "pads"; facing: readonly [number, number, number] };
  /** Ships with retractable gear: the folded pose of every gear anchor. Missing = the legs do not move. */
  gear?: { legs: readonly GearPose[] };
  /** Cockpits only: field of view from the pilot's seat, in degrees (the viewer starts with it). */
  eyeFov?: number;
}
