// The ground under a new outpost (stage 3t): one flat triangle of a big planet ball, centred on the camp. Shared by the docked and flight screens.

import * as THREE from "three";
import type { Planet } from "../universe";
import { GROUND_LOOKS, getGroundLook } from "./portsmode";
import { makePlanetMesh, type LevelFacet } from "./systemview";

export interface NewGround {
  mesh: THREE.Mesh;
  /** Camp middle (in the model's parent frame), footprint radius (half the diagonal), and the flat triangle's size. */
  centre: { x: number; z: number };
  footprint: number;
  inradius: number;
  edge: number;
}

/** Footprint radius of a box: half its diagonal in x and z, measured from the box middle. */
export function footprintRadius(box: THREE.Box3): number {
  return 0.5 * Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z);
}

/** True when the camp, centred on the triangle with a margin of `margin` (1.2 = 20 percent), fits inside the triangle's biggest circle. */
export function campFits(footprint: number, inradius: number, margin = 1.2): boolean {
  return footprint * margin <= inradius + 1e-6;
}

/**
 * Builds the big ball for `planet` and places it so the camp (the bounding box of `modelGroup`, already placed in its parent's frame)
 * stands on the middle of one flat triangle, a hair under the camp's underside.
 */
export function makeNewOutpostGround(planet: Planet, modelGroup: THREE.Object3D, toStar: THREE.Vector3): NewGround {
  const look = GROUND_LOOKS[getGroundLook()];
  const mesh = makePlanetMesh(planet, look.radius, toStar, look.detail, { rings: false, clouds: false, outpostGround: true, levelFacet: true });
  const facet = mesh.userData.facet as LevelFacet;
  const box = new THREE.Box3().setFromObject(modelGroup);
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  mesh.position.set(cx - facet.x, box.min.y - 0.2 - facet.y, cz - facet.z);
  return { mesh, centre: { x: cx, z: cz }, footprint: footprintRadius(box), inradius: facet.inradius, edge: facet.edge };
}
