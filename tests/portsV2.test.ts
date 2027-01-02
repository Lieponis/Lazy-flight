// The new stations and outposts (stage PORTS, Agent 8, 2027-01-02): Hexhaven so far.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { checkEntry, checkModel, countModel } from "../src/render/assets/checker";
import { blockedDoorRays, roomIntrusions } from "../src/render/assets/portChecks";
import { CLEARANCE, SHIP_BOXES } from "../src/render/assets/portShips";
import { getAsset } from "../src/render/assets/registry";
import { GATE_SIZES } from "../src/render/assets/stationsV2Common";
import { HEXHAVEN_GATES } from "../src/render/assets/stationsV2Hexhaven";

const CLASSES = ["Small", "Medium", "Large"] as const;

describe("Hexhaven (station with three gates)", () => {
  const entry = getAsset("station-hexhaven");

  it("is registered as PORTED with the gate budget and all three schemes build and pass the checker", () => {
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

  it("has the room sizes and doors of the size table (small, medium, large)", () => {
    expect(GATE_SIZES.Small).toEqual({ room: { w: 11, h: 6.5, d: 13 }, door: { w: 8, h: 4 } });
    expect(GATE_SIZES.Medium).toEqual({ room: { w: 24, h: 12, d: 28 }, door: { w: 18, h: 8 } });
    expect(GATE_SIZES.Large).toEqual({ room: { w: 52, h: 24, d: 58 }, door: { w: 40, h: 16 } });
    expect(HEXHAVEN_GATES.map((g) => g.cls).sort()).toEqual(["Large", "Medium", "Small"]);
  });

  it("every ship class fits its door and its bay with clearance", () => {
    for (const c of CLASSES) {
      const { door, room } = GATE_SIZES[c];
      const s = SHIP_BOXES[c];
      expect(s.w + 2 * CLEARANCE).toBeLessThanOrEqual(door.w);
      expect(s.h + 2 * CLEARANCE).toBeLessThanOrEqual(door.h);
      expect(s.l + 2 * CLEARANCE).toBeLessThanOrEqual(room.d);
    }
  });

  it("every gate has its three anchors, facing -Z, with the parking point on the floor inside", () => {
    const m = entry.build({});
    for (const c of CLASSES) {
      for (const n of [`parking${c}`, `dockEntrance${c}`, `bayCamera${c}`]) expect(m.anchors[n], n).toBeDefined();
      expect(m.anchors[`dockEntrance${c}`]!.dir.toArray()).toEqual([0, 0, -1]);
      expect(m.anchors[`parking${c}`]!.pos.z).toBeGreaterThan(m.anchors[`dockEntrance${c}`]!.pos.z);
    }
    expect(m.anchors.beacon).toBeDefined();
  });

  it("the doors are open and nothing cuts across the bays", () => {
    const m = entry.build({});
    for (const c of CLASSES) {
      expect(roomIntrusions(m, c), c).toEqual([]);
      expect(blockedDoorRays(m, c).blocked, c).toBe(0);
    }
  });

  it("the checker notices a wall across a bay and a closed door", () => {
    const m = entry.build({});
    const park = m.anchors.parkingLarge!.pos;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 1), new THREE.MeshBasicMaterial());
    wall.position.set(park.x, park.y + 5, park.z);
    wall.name = "cross wall";
    m.group.add(wall);
    expect(roomIntrusions(m, "Large")).toContain("cross wall");
    const door = m.anchors.dockEntranceLarge!.pos;
    const shut = new THREE.Mesh(new THREE.BoxGeometry(30, 10, 0.5), new THREE.MeshBasicMaterial());
    shut.position.copy(door).add(new THREE.Vector3(0, 0, 0.3));
    shut.name = "shut door";
    m.group.add(shut);
    expect(blockedDoorRays(m, "Large").by).toContain("shut door");
    expect(checkModel(m, "station", entry).some((p) => p.level === "error")).toBe(true);
  });

  it("a gate the registry does not know about is reported", () => {
    const m = entry.build({});
    delete m.anchors.parkingMedium;
    expect(checkModel(m, "station", entry).some((p) => /Medium/.test(p.text))).toBe(true);
  });
});
