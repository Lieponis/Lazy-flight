// G2: a ship without gear data is unchanged by the animator; one with gear data is moved and put back exactly.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { applyFold } from "../src/render/assets/gear";
import { getAsset, listAssets } from "../src/render/assets";

function snapshot(g: THREE.Object3D): string {
  const out: string[] = [];
  g.traverse((o) => out.push([o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w].map((n) => n.toFixed(5)).join(",")));
  return out.join("|");
}

describe("gear animator and models", () => {
  for (const entry of listAssets().filter((a) => a.kind === "ship")) {
    if (!entry.gear) {
      it(`${entry.id}: no gear data, nothing moves`, () => {
        const m = getAsset(entry.id).build({});
        const before = snapshot(m.group);
        applyFold(m, entry.gear?.legs, 1);
        applyFold(m, entry.gear?.legs, 0.5);
        expect(snapshot(m.group)).toBe(before);
      });
    } else {
      it(`${entry.id}: gear folds and comes back exactly as built`, () => {
        const m = getAsset(entry.id).build({});
        const before = snapshot(m.group);
        applyFold(m, entry.gear.legs, 1);
        expect(snapshot(m.group)).not.toBe(before);
        applyFold(m, entry.gear.legs, 0);
        expect(snapshot(m.group)).toBe(before);
      });
    }
  }
});
