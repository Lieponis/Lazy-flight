// S2 part A (Agent 3): the 3 small new ships (Eggspress, Crate Expectations, Pocket Rocket) are the ships the game draws everywhere.
// Real three.js (CI): the models are built through the same function the docked screen, the flight screen and the shipyard pictures use.

import { readdirSync, readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { boundsOf, getAsset } from "../src/render/assets";
import { STATION_IDS } from "../src/render/assets/pickers";
import { BAY_SIZE, PAD_DIAMETER } from "../src/render/assets/style";
import { SHIP_MODEL_IDS, STARTING_PAINT, paintFor, resolveShipId } from "../src/render/integration";
import { buildShipModel } from "../src/render/models3d";

const OLD_TO_NEW: [string, string][] = [
  ["cargo-hauler", "cargo-crate-expectations"],
  ["passenger-liner", "passenger-eggspress"],
  ["scout", "explorer-pocket-rocket"],
];

/** The flat (unshaded) colours of every mesh added up: the same number only when the same paint is on the same shape. */
function paintSum(model: { group: THREE.Group }): number {
  let sum = 0;
  model.group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const base = mesh.geometry.getAttribute("baseColor");
    if (!base) return;
    for (let i = 0; i < base.count * 3; i++) sum += (base.array as ArrayLike<number>)[i]! * (1 + (i % 7));
  });
  return sum;
}

describe("the game draws the three small new ships", () => {
  it("every game ship id, old or new, builds one of the new models", () => {
    for (const [oldId, newId] of OLD_TO_NEW) {
      const a = buildShipModel(oldId);
      const b = buildShipModel(newId);
      expect(resolveShipId(oldId)).toBe(newId);
      expect(a.group.children.length).toBeGreaterThan(0);
      expect(paintSum(a)).toBe(paintSum(b)); // the old id shows exactly the new ship
    }
    expect(buildShipModel("no-such-ship").group.children.length).toBeGreaterThan(0); // unknown = the Crate Expectations
  });

  it("starts in the paint Andy chose in S1: Eggspress Mint Green, Crate standard, Pocket Rocket Arctic Teal", () => {
    expect(STARTING_PAINT).toEqual({
      "cargo-crate-expectations": "standard",
      "passenger-eggspress": "paint-c",
      "explorer-pocket-rocket": "paint-a",
    });
    for (const id of SHIP_MODEL_IDS) {
      const start = paintSum(getAsset(id).build({ livery: STARTING_PAINT[id]! }));
      expect(paintSum(buildShipModel(id)), id).toBe(start); // no paint asked
      expect(paintSum(buildShipModel(id, "standard")), id).toBe(start); // "standard" asked (what the game says today)
    }
    // The Pocket Rocket's own standard is still the orange original: the game must not show that one.
    expect(paintSum(buildShipModel("explorer-pocket-rocket"))).not.toBe(paintSum(getAsset("explorer-pocket-rocket").build({ livery: "standard" })));
  });

  it("an old paint job id (saved on an old ship) falls back to the starting paint; a paint the ship has is used as asked", () => {
    expect(paintFor("explorer-pocket-rocket", "rescue-red")).toBe("paint-a");
    expect(paintFor("passenger-eggspress", "sky-blue")).toBe("paint-c");
    expect(paintFor("cargo-crate-expectations", "hazard-yellow")).toBe("standard");
    expect(paintFor("cargo-crate-expectations", "paint-b")).toBe("paint-b");
    expect(paintFor("explorer-pocket-rocket", "paint-b")).toBe("paint-b");
    expect(paintFor("passenger-eggspress", null)).toBe("paint-c");
    expect(paintSum(buildShipModel("scout", "paint-b"))).not.toBe(paintSum(buildShipModel("scout"))); // the Rescue Red really is another paint
  });

  it("every paint job of every new ship builds, and a paint never changes the shape", () => {
    for (const id of SHIP_MODEL_IDS) {
      const entry = getAsset(id);
      const plain = buildShipModel(id);
      const size = boundsOf(plain).getSize(new THREE.Vector3());
      for (const paint of ["standard", "paint-a", "paint-b", "paint-c", "no-such-paint"]) {
        const m = buildShipModel(id, paint);
        const s = boundsOf(m).getSize(new THREE.Vector3());
        expect(s.distanceTo(size), `${id} ${paint}`).toBeLessThan(1e-6);
      }
      expect(entry.kind).toBe("ship");
    }
  });
});

describe("anchors of the new ships as the screens use them", () => {
  for (const id of SHIP_MODEL_IDS) {
    it(`${id}: parks at the origin, nose points -z, the eye is inside the hull, flames sit in the rear half`, () => {
      const m = buildShipModel(id);
      const box = boundsOf(m);
      const park = m.anchors.parking!.pos;
      expect(park.length(), "parking is the model's origin (docked.ts puts the ship at the scene's middle)").toBeLessThan(1e-6);
      expect(box.min.y, "standing on its pads").toBeGreaterThan(-0.05);
      expect(box.min.y).toBeLessThan(0.3);
      const eye = m.anchors.eye!.pos;
      const nose = m.anchors.nose!.pos;
      expect(nose.z, "the nose is in front of the eye").toBeLessThan(eye.z);
      expect(nose.z, "front is -z: the nose is near the front of the hull").toBeLessThan(box.min.z + 1.2);
      expect(box.clone().expandByScalar(0.3).containsPoint(eye), "the pilot's eye is inside the ship").toBe(true);
      const flames = m.animation.flames;
      expect(flames.length, "the design has a flame mesh").toBeGreaterThan(0);
      const centreZ = (box.min.z + box.max.z) / 2;
      for (const f of flames) expect(f.position.z, "the flames start behind the middle of the ship").toBeGreaterThan(centreZ);
    });
  }
});

describe("bay and pad fit of the new ships", () => {
  const MARGIN = 0.3; // spare room kept to every wall, so the ship never touches one

  for (const id of SHIP_MODEL_IDS) {
    it(`${id} fits the landing pad (${PAD_DIAMETER} wide) and every station bay with ${MARGIN} to spare`, () => {
      const box = boundsOf(buildShipModel(id));
      const size = box.getSize(new THREE.Vector3());
      const slack = { padX: PAD_DIAMETER / 2 - Math.max(-box.min.x, box.max.x), padZ: PAD_DIAMETER / 2 - Math.max(-box.min.z, box.max.z) };
      expect(slack.padX, `${id} wings overhang the pad: ${JSON.stringify(slack)}`).toBeGreaterThanOrEqual(0);
      expect(slack.padZ, `${id} nose or tail overhang the pad: ${JSON.stringify(slack)}`).toBeGreaterThanOrEqual(0);
      expect(size.y).toBeLessThan(BAY_SIZE.height - MARGIN);
      const lines = [`FIT ${id}: size ${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)}, x ${box.min.x.toFixed(2)}..${box.max.x.toFixed(2)}, z ${box.min.z.toFixed(2)}..${box.max.z.toFixed(2)}; pad spare x ${slack.padX.toFixed(2)} z ${slack.padZ.toFixed(2)}`];

      for (const stationId of STATION_IDS) {
        const station = getAsset(stationId).build({ variant: 0 });
        const park = station.anchors.parking!.pos;
        const mouth = station.anchors.dockEntrance!.pos;
        // The room, relative to the parking point (the ship's origin sits there).
        const room = {
          minX: -BAY_SIZE.width / 2,
          maxX: BAY_SIZE.width / 2,
          minZ: mouth.z - park.z,
          maxZ: mouth.z - park.z + BAY_SIZE.depth,
          maxY: BAY_SIZE.height,
        };
        const spare = {
          left: box.min.x - room.minX,
          right: room.maxX - box.max.x,
          front: box.min.z - room.minZ,
          back: room.maxZ - box.max.z,
          top: room.maxY - box.max.y,
        };
        lines.push(`  bay ${stationId}: spare left ${spare.left.toFixed(2)} right ${spare.right.toFixed(2)} front ${spare.front.toFixed(2)} back ${spare.back.toFixed(2)} top ${spare.top.toFixed(2)}`);
        for (const [side, value] of Object.entries(spare)) expect(value, `${id} in ${stationId}: ${side} spare ${value.toFixed(2)} ${JSON.stringify(spare)}`).toBeGreaterThanOrEqual(MARGIN);
      }
      console.info(lines.join("\n")); // read in the CI log: how much room each ship really has
    });
  }
});

describe("no screen or tool names an old ship model by its id any more (only the id table does)", () => {
  const strip = (code: string): string => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  it("the render screens only know the old ids inside integration.ts", () => {
    const dir = new URL("../src/render/", import.meta.url);
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".ts") && f !== "integration.ts")) {
      const code = strip(readFileSync(new URL(file, dir), "utf8"));
      expect(code, file).not.toMatch(/["'](cargo-hauler|passenger-liner)["']/);
      expect(code, file).not.toMatch(/["']scout["']/);
    }
  });

  it("the ship pictures of the shipyard, the docked screen and the flight screen all build through buildShipModel", () => {
    const read = (p: string): string => strip(readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8"));
    for (const file of ["render/docked.ts", "render/flight.ts", "ui/shippreview.ts"]) {
      const code = read(file);
      expect(code, file).toMatch(/buildShipModel\(/);
      expect(code, file).not.toMatch(/getAsset\(["']/);
    }
  });
});
