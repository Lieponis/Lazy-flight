// CONCEPT PORT: turns a concept ship (built from many separate Three.js parts by Agent 9) into game parts.
//
// Why: Agent 9's approved concept models are made of one hundred or more named pieces. To keep their shapes exactly as
// Andy approved them, the game versions are built with the same code. Every piece gets a "paint" (a palette colour
// and a layer) instead of a grey material. `bake` then moves every piece into the ship's final place and hands it to
// the model kit, which merges everything into a few meshes (one draw call each) with the game's flat four-step shading.
//
// Nothing here knows about a particular ship.

import * as THREE from "three";
import type { ColorName, Layer, ModelKit } from "./kit";

export interface PaintInfo {
  color: ColorName;
  layer: Layer;
  /** Concept pieces drawn two-sided: their faces are turned the right way round when baked. */
  twoSided: boolean;
  /** Open surfaces (a canopy skin): faces pointing towards this point (concept units) are turned round. */
  outwardFrom?: [number, number, number];
}

/** A material that only remembers which palette colour (and layer) a piece gets. */
export function paint(color: ColorName, o: { layer?: Layer; twoSided?: boolean; outwardFrom?: [number, number, number] } = {}): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial();
  const info: PaintInfo = { color, layer: o.layer ?? "body", twoSided: o.twoSided ?? false };
  if (o.outwardFrom) info.outwardFrom = o.outwardFrom;
  m.userData = info;
  return m;
}

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const N = new THREE.Vector3();

/** Turns triangles round (swaps two corners) when they face the wrong way. */
function orient(g: THREE.BufferGeometry, info: PaintInfo): void {
  const pos = g.getAttribute("position");
  const tris = pos.count / 3;
  if (info.outwardFrom) {
    // Open surface: every triangle should face away from the given inside point.
    const from = new THREE.Vector3(...info.outwardFrom);
    for (let t = 0; t < tris; t++) {
      A.fromBufferAttribute(pos, t * 3);
      B.fromBufferAttribute(pos, t * 3 + 1);
      C.fromBufferAttribute(pos, t * 3 + 2);
      N.subVectors(B, A).cross(C.clone().sub(A));
      const centre = A.clone().add(B).add(C).divideScalar(3);
      if (N.dot(centre.sub(from)) < 0) swap(pos, t);
    }
    return;
  }
  if (!info.twoSided) return;
  // Closed (or nearly closed) solid: the signed volume around its middle must be positive.
  const box = new THREE.Box3().setFromBufferAttribute(pos as THREE.BufferAttribute);
  const mid = box.getCenter(new THREE.Vector3());
  let volume = 0;
  for (let t = 0; t < tris; t++) {
    A.fromBufferAttribute(pos, t * 3).sub(mid);
    B.fromBufferAttribute(pos, t * 3 + 1).sub(mid);
    C.fromBufferAttribute(pos, t * 3 + 2).sub(mid);
    volume += A.dot(B.clone().cross(C)) / 6;
  }
  if (volume < 0) for (let t = 0; t < tris; t++) swap(pos, t);
}

function swap(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, t: number): void {
  B.fromBufferAttribute(pos, t * 3 + 1);
  C.fromBufferAttribute(pos, t * 3 + 2);
  pos.setXYZ(t * 3 + 1, C.x, C.y, C.z);
  pos.setXYZ(t * 3 + 2, B.x, B.y, B.z);
}

/**
 * Moves every piece of `root` (a group whose children are the named parts, with `scale` and `position` already set)
 * into the kit. Each piece becomes one named kit part ("hull", "engineL 3", ...).
 */
export function bake(k: ModelKit, root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  for (const top of root.children) {
    let n = 0;
    const parts: { name: string; g: THREE.BufferGeometry; info: PaintInfo }[] = [];
    top.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.visible) return;
      const info = (mesh.material as THREE.Material).userData as PaintInfo;
      const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      g.applyMatrix4(mesh.matrixWorld);
      orient(g, info);
      n++;
      parts.push({ name: n === 1 && top === mesh ? top.name : `${top.name} ${n}`, g, info });
    });
    const hip = top.userData.gearPivot as THREE.Vector3 | undefined;
    if (hip) {
      // A retractable leg: its own mesh with the hip as pivot (gear1..N). `gearPivot` is given in root (concept) coordinates.
      const p = hip.clone().applyMatrix4(root.matrixWorld);
      k.gear(top.name, [p.x, p.y, p.z], (sub) => {
        for (const part of parts) sub.add(part.name, part.g, part.info.color, { layer: part.info.layer });
      });
    } else {
      for (const part of parts) k.add(part.name, part.g, part.info.color, { layer: part.info.layer });
    }
  }
}

/** The lowest point of everything under `root` (concept units, before any scaling). */
export function lowestPoint(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root).min.y;
}

/** Where a concept point ends up: scaled by `s`, lifted so the feet touch y = 0 and centred on the parking point. */
export class Placement {
  constructor(
    readonly scale: number,
    readonly floor: number,
    readonly parkZ: number,
  ) {}
  /** Moves the root group so that `bake` puts everything in place. */
  apply(root: THREE.Object3D): void {
    root.scale.setScalar(this.scale);
    root.position.set(0, -this.floor * this.scale, -this.parkZ * this.scale);
    root.updateMatrixWorld(true);
  }
  /** A concept point in final model coordinates. */
  at(x: number, y: number, z: number): [number, number, number] {
    return [x * this.scale, (y - this.floor) * this.scale, (z - this.parkZ) * this.scale];
  }
  /** A concept length in final model units. */
  len(v: number): number {
    return v * this.scale;
  }
}
