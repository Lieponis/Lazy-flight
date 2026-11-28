// RETRACTABLE LANDING GEAR: moves the leg parts of a model between extended (t = 0, exactly as built) and folded (t = 1).
// Pure placing, no timing: whoever animates (the model viewer today, the game later) calls applyFold every frame with its own t.

import * as THREE from "three";
import type { AssetModel, GearPose } from "./types";

const q = new THREE.Quaternion();
const axis = new THREE.Vector3();

/** Puts every leg in the pose between extended (0) and folded (1). Legs without a pose are left alone. */
export function applyFold(model: AssetModel, poses: readonly GearPose[] | undefined, t: number): void {
  if (!model.gear || !poses) return;
  const f = Math.min(1, Math.max(0, t));
  for (const leg of model.gear) {
    const pose = poses.find((p) => p.anchor === leg.name);
    if (!pose) continue;
    axis.set(...pose.axis).normalize();
    leg.object.quaternion.copy(q.setFromAxisAngle(axis, pose.angle * f || 0));
    const s = pose.shift ?? [0, 0, 0];
    leg.object.position.set(leg.pivot.x + s[0] * f, leg.pivot.y + s[1] * f, leg.pivot.z + s[2] * f);
  }
}
