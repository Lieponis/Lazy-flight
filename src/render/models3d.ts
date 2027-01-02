// Builds Agent 8's designs for the screens. Every call builds a FRESH model: the screen that asks owns it
// and must throw it away with disposeAll() when it is done (so memory does not grow).

import * as THREE from "three";
import type { Planet } from "../universe";
import { getAsset, type AssetModel } from "./assets";
import { NEW_OUTPOST_IDS, NEW_STATION_IDS } from "./assets/pickers";
import { hexToNumber } from "./helpers";
import { outpostModelFor, paintFor, resolveShipId, slotAnchor, stationModelFor, yawToFaceMinusZ, type DockKind, type PortSlot } from "./integration";

/**
 * The ship design for a ship id: one of the 3 small new ships (an old game id like "scout" gives its equivalent, unknown ids give the
 * Crate Expectations). Flames start short (parked). `liveryId` is a paint job id like "paint-b" (see liveriesFor in ./assets); missing,
 * "standard" or one this ship does not have = the ship's starting paint (see STARTING_PAINT in ./integration).
 */
export function buildShipModel(shipId: string, liveryId?: string): AssetModel {
  const id = resolveShipId(shipId);
  return getAsset(id).build({ livery: paintFor(id, liveryId) });
}

export interface DockModel {
  id: string;
  kind: DockKind;
  model: AssetModel;
  /** The model's own `parking` anchor position (where the ship rests). */
  parking: THREE.Vector3;
  /** Stage 3t: a new port (pads or gates). Its slot anchors are used, and it may be turned so its docking side faces -Z. */
  isNewPort: boolean;
  slot: PortSlot;
  /** Turn about the up axis (radians) applied to the whole model so the docking direction is -Z (0 for every design but Double Bubble). */
  yaw: number;
}

/** The outpost or station design picked for this dock. Outposts get the planet's main colour on their ground and dust. */
export function buildDockModel(kind: DockKind, dockId: string, planet: Planet, slot: PortSlot = "Small"): DockModel {
  const id = kind === "OUTPOST" ? outpostModelFor(dockId, planet.type) : stationModelFor(dockId);
  const entry = getAsset(id);
  const model = entry.build({ tint: hexToNumber(planet.colors.primary) });
  const isNewPort = NEW_OUTPOST_IDS.includes(id) || NEW_STATION_IDS.includes(id);
  const yaw = isNewPort ? yawToFaceMinusZ(entry.ports?.facing) : 0;
  const park = slotAnchor(model.anchors, "parking", slot)?.pos;
  const parking = park ? new THREE.Vector3(park.x, park.y, park.z) : new THREE.Vector3();
  return { id, kind, model, parking, isNewPort, slot, yaw };
}

/** Where a model anchor lands in the scene's own frame (the model turned to face -Z, its parking anchor moved to the origin). */
export function dockAnchor(dock: DockModel, base: string): THREE.Vector3 | null {
  const a = slotAnchor(dock.model.anchors, base, dock.slot);
  if (!a) return null;
  const v = new THREE.Vector3(a.pos.x, a.pos.y, a.pos.z);
  v.applyAxisAngle(new THREE.Vector3(0, 1, 0), dock.yaw);
  const park = dock.parking.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), dock.yaw);
  return v.sub(park);
}

/** Moves the model so that its parking anchor sits at the origin of its parent (after turning it to face -Z). */
export function parkAtOrigin(dock: DockModel): void {
  const g = dock.model.group;
  g.rotation.y = dock.yaw;
  g.position.copy(dock.parking).applyAxisAngle(new THREE.Vector3(0, 1, 0), dock.yaw).negate();
}

/** How big the ship is for the camera: the radius of a ball that holds (nearly) all of it. Used to keep the ship in the picture. */
export function shipRadius(model: AssetModel): number {
  const size = new THREE.Box3().setFromObject(model.group).getSize(new THREE.Vector3());
  return Math.max(1, 0.5 * Math.hypot(size.x, size.y, size.z) * 0.85);
}
