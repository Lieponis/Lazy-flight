// The new outposts (stage PORTS, Agent 8, 2027-01-02): Eureka Loop.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { checkEntry, checkModel, countModel } from "../src/render/assets/checker";
import { CLEARANCE, SHIP_BOXES } from "../src/render/assets/portShips";
import { getAsset } from "../src/render/assets/registry";
import { PAD_HEIGHT } from "../src/render/assets/outpostsV2Crunchworks";
import { EUREKA_PADS as PADS } from "../src/render/assets/outpostsV2EurekaLoop";
import { boxAt, use } from "../src/render/assets/stationsV2Common";
import { ModelKit } from "../src/render/assets/kit";

const CLASSES = ["Small", "Medium", "Large"] as const;
const errors = (m: ReturnType<typeof getAsset>["build"] extends (...a: never[]) => infer R ? R : never, entry = getAsset("outpost-eureka-loop")): string[] =>
  checkModel(m, "outpost", entry).filter((p) => p.level === "error").map((p) => p.text);

describe("Eureka Loop (outpost with three pads)", () => {
  const entry = getAsset("outpost-eureka-loop");

  it("is registered as PORTED and all three colour schemes build and pass the checker", () => {
    expect(entry.status).toBe("PORTED");
    expect(entry.variants).toBe(3);
    for (const r of checkEntry(entry)) expect(r.problems.filter((p) => p.level === "error"), `variant ${r.variant}`).toEqual([]);
  });

  it("stays inside the provisional budget and gives the same model every time", () => {
    const a = countModel(entry.build({ variant: 0 }));
    const b = countModel(entry.build({ variant: 0 }));
    expect(a).toEqual(b);
    expect(a.triangles).toBeLessThanOrEqual(entry.budget!.maxTriangles);
    expect(a.meshes).toBeLessThanOrEqual(entry.budget!.maxMeshes);
    expect(a.triangles).toBeLessThanOrEqual(entry.triangles);
  });

  it("has pads 9, 20 and 44 wide, and every ship fits its pad with clearance", () => {
    expect(CLASSES.map((c) => PADS[c].size)).toEqual([9, 20, 44]);
    for (const c of CLASSES) {
      const s = SHIP_BOXES[c];
      expect(s.w + 2 * CLEARANCE, c).toBeLessThanOrEqual(PADS[c].size);
      expect(s.l + 2 * CLEARANCE, c).toBeLessThanOrEqual(PADS[c].size);
    }
  });

  it("has its anchors on the pads, all facing -Z, and every pad top is level at the parking height", () => {
    const m = entry.build({});
    for (const c of CLASSES) {
      const p = m.anchors[`parking${c}`]!;
      expect(p.pos.y).toBeCloseTo(PAD_HEIGHT, 5);
      expect(p.pos.z).toBeCloseTo(PADS[c].cz, 5);
      expect(p.dir.toArray()).toEqual([0, 0, -1]);
      expect(m.anchors[`padEntrance${c}`]!.dir.toArray()).toEqual([0, 0, -1]);
    }
    expect(m.anchors.beacon).toBeDefined();
  });

  it("each walkway starts inside the control block and ends on its pad's edge (no gaps)", () => {
    for (const c of CLASSES) {
      const p = PADS[c];
      const end = p.way[p.way.length - 1]!;
      const half = p.size / 2;
      expect(Math.abs(end[0] - p.cx) <= half + 1e-6 && Math.abs(end[1] - p.cz) <= half + 1e-6, c).toBe(true);
      expect(Math.max(Math.abs(end[0] - p.cx), Math.abs(end[1] - p.cz)), c).toBeCloseTo(half, 5);
      expect(p.way[0]![1], c).toBeGreaterThan(-79); // inside the control block (its front face is at z = -79)
    }
  });

  it("stands on the ground: nothing below y = 0 and the underside touches y = 0", () => {
    const box = new THREE.Box3().setFromObject(entry.build({}).group);
    expect(box.min.y).toBeGreaterThanOrEqual(-0.01);
    expect(box.min.y).toBeLessThanOrEqual(0.05);
  });

  /** A metal box named `name`, centred at (x, y, z), added to a fresh copy of the outpost. */
  const withBox = (name: string, size: number, x: number, y: number, z: number): ReturnType<typeof entry.build> => {
    const m = entry.build({});
    const k = new ModelKit();
    use("metalDark");
    const b = boxAt(size, size, size, x, y, z);
    b.updateMatrixWorld(true);
    k.add(name, b.geometry.clone().applyMatrix4(b.matrixWorld), "metalDark");
    m.group.add(k.finish().group.children[0]!);
    return m;
  };

  it("the checker catches a tower on a parking spot, a part below the ground and a missing pad anchor", () => {
    expect(errors(entry.build({}))).toEqual([]);
    expect(errors(withBox("pad Large tower", 3, PADS.Large.cx, PAD_HEIGHT + 3, PADS.Large.cz)).join(" ")).toContain("Parts stand where the Large ship parks");
    expect(errors(withBox("rubble", 2, 100, -5, 100)).join(" ")).toContain("below the ground");
    const lost = entry.build({});
    delete lost.anchors.padEntranceMedium;
    expect(errors(lost).join(" ")).toContain("Medium pad is missing anchors");
  });
});
