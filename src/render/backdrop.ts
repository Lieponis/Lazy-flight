// The plain background dots behind a screen (system view, flight, docked, floating, models page).
// Plain words: every system has its own pattern of dots, the same every time, so flying to another system changes the sky a little.
// Decoration only: nothing in the game reads these dots. A screen makes the dots once and gives them a new pattern when its system changes.

import * as THREE from "three";
import { systemSkySeed, starfieldPositions } from "./helpers";

/** Dots in the colour the game has always used. `systemId` null = the one pattern all screens had before. */
export function makeBackdrop(count: number, radius: number, systemId: number | null = null): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(starfieldPositions(count, radius, seedFor(systemId)), 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0x8890c8, size: 1, sizeAttenuation: false }));
  points.userData.skySystem = systemId;
  return points;
}

/** Gives the dots the pattern of another system (null = the default pattern). Same system again = nothing to do. */
export function reseedBackdrop(points: THREE.Points, count: number, radius: number, systemId: number | null): void {
  if (points.userData.skySystem === systemId) return;
  const attribute = points.geometry.getAttribute("position") as THREE.BufferAttribute;
  attribute.array.set(starfieldPositions(count, radius, seedFor(systemId)));
  attribute.needsUpdate = true;
  points.userData.skySystem = systemId;
}

function seedFor(systemId: number | null): number | undefined {
  return systemId === null ? undefined : systemSkySeed(systemId);
}

/**
 * Stage 3t: a true sky. The dots are drawn first, never hidden by or hiding anything, and travel with the camera, so they are always
 * behind everything (a big planet cannot clash with them, and there is no bubble of nearby stars). Off = the dots as they were: a ball
 * of 450 units in the scene. Turned on only for the new ports' big planets.
 */
export function setBackdropAsSky(points: THREE.Points, on: boolean): void {
  const material = points.material as THREE.PointsMaterial;
  material.depthTest = !on;
  material.depthWrite = !on;
  material.needsUpdate = true;
  points.renderOrder = on ? -1000 : 0;
  points.frustumCulled = !on;
  if (on) {
    points.onBeforeRender = (_renderer, _scene, camera): void => {
      points.position.copy(camera.position);
      points.updateMatrixWorld();
    };
  } else {
    points.onBeforeRender = (): void => {};
    points.position.set(0, 0, 0);
  }
}
