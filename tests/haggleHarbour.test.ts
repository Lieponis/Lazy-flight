// Haggle Harbour (station with three gates in the core's flat front face), stage PORTS, Agent 8.
import { describe, expect, it } from "vitest";
import { checkEntry, countModel } from "../src/render/assets/checker";
import { blockedDoorRays, roomIntrusions } from "../src/render/assets/portChecks";
import { getAsset } from "../src/render/assets/registry";
import { HAGGLE_GATES } from "../src/render/assets/stationsV2HaggleHarbour";

const CLASSES = ["Small", "Medium", "Large"] as const;

describe("Haggle Harbour (station with three gates)", () => {
  const entry = getAsset("station-haggle-harbour");

  it("is registered as PORTED and all three schemes build and pass the checker", () => {
    expect(entry.status).toBe("PORTED");
    expect(entry.variants).toBe(3);
    for (const r of checkEntry(entry)) expect(r.problems.filter((p) => p.level === "error"), `variant ${r.variant}`).toEqual([]);
  });

  it("stays inside the provisional budget and gives the same model every time", () => {
    const a = countModel(entry.build({ variant: 0 }));
    expect(a).toEqual(countModel(entry.build({ variant: 0 })));
    expect(a.triangles).toBeLessThanOrEqual(entry.budget!.maxTriangles);
    expect(a.meshes).toBeLessThanOrEqual(entry.budget!.maxMeshes);
    expect(a.triangles).toBeLessThanOrEqual(entry.triangles);
  });

  it("has one gate of each size, anchors facing -Z, parking inside behind the door", () => {
    expect(HAGGLE_GATES.map((g) => g.cls).sort()).toEqual(["Large", "Medium", "Small"]);
    const m = entry.build({});
    for (const c of CLASSES) {
      for (const n of [`parking${c}`, `dockEntrance${c}`, `bayCamera${c}`]) expect(m.anchors[n], n).toBeDefined();
      expect(m.anchors[`dockEntrance${c}`]!.dir.toArray()).toEqual([0, 0, -1]);
      expect(m.anchors[`parking${c}`]!.pos.z).toBeGreaterThan(m.anchors[`dockEntrance${c}`]!.pos.z);
      expect(roomIntrusions(m, c), c).toEqual([]);
      expect(blockedDoorRays(m, c).blocked, c).toBe(0);
    }
    expect(m.anchors.beacon).toBeDefined();
  });
});
