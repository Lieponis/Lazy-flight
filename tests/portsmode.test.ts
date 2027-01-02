// 3t: the ?ports switch, the picker mapping for the 8 new designs, and the facing turn.
import { describe, expect, it } from "vitest";
import { NEW_OUTPOST_IDS, NEW_STATION_IDS, OUTPOST_IDS, STATION_IDS, pickOutpostVariant, pickStationVariant } from "../src/render/assets/pickers";
import { ASSETS } from "../src/render/assets";
import { DEFAULT_PORTS_MODE, GROUND_LOOKS, parseGroundLook, parsePortDemo, parsePortDesign, parsePortsMode } from "../src/render/portsmode";
import { yawToFaceMinusZ } from "../src/render/integration";

describe("ports words", () => {
  it("reads ?ports, ?ground, ?portdesign and ?portdemo, ignores the rest", () => {
    expect(parsePortsMode("?ports=new")).toBe("new");
    expect(parsePortsMode("?x=1&ports=OLD")).toBe("old");
    expect(parsePortsMode("?ports=maybe")).toBeNull();
    expect(parsePortsMode("")).toBeNull();
    expect(parseGroundLook("?ground=c")).toBe("C");
    expect(parseGroundLook("?ground=z")).toBeNull();
    expect(parsePortDesign("?portdesign=3")).toBe(3);
    expect(parsePortDesign("?portdesign=4")).toBeNull();
    expect(parsePortDemo("?portdemo=outpost")).toBe("outpost");
    expect(parsePortDemo("?portdemo=x")).toBeNull();
  });
  it("the default stays OLD while the new ports are being checked", () => {
    expect(DEFAULT_PORTS_MODE).toBe("old");
  });
  it("all three ground looks have a facet edge of about 780 (the largest outpost, radius 185, fits with a 20 percent margin)", () => {
    for (const look of Object.values(GROUND_LOOKS)) {
      const edge = (1.0515 * look.radius) / (look.detail + 1);
      expect(edge).toBeGreaterThan(4.2 * 185 - 5);
      expect(edge).toBeLessThan(800);
    }
  });
});

describe("picker mapping", () => {
  it("new lists have 4 real, distinct asset ids each, in the same order as the old lists", () => {
    expect(NEW_OUTPOST_IDS.length).toBe(OUTPOST_IDS.length);
    expect(NEW_STATION_IDS.length).toBe(STATION_IDS.length);
    expect(new Set(NEW_OUTPOST_IDS).size).toBe(4);
    expect(new Set(NEW_STATION_IDS).size).toBe(4);
    const known = new Set(ASSETS.map((a) => a.id));
    for (const id of [...NEW_OUTPOST_IDS, ...NEW_STATION_IDS]) expect(known.has(id)).toBe(true);
    expect(NEW_OUTPOST_IDS[OUTPOST_IDS.indexOf("outpost-hub")]).toBe("outpost-passenger-hub-v4");
    expect(NEW_OUTPOST_IDS[OUTPOST_IDS.indexOf("outpost-depot")]).toBe("outpost-stackopolis");
    expect(NEW_OUTPOST_IDS[OUTPOST_IDS.indexOf("outpost-domes")]).toBe("outpost-crunchworks");
    expect(NEW_OUTPOST_IDS[OUTPOST_IDS.indexOf("outpost-comms")]).toBe("outpost-eureka-loop");
    expect(NEW_STATION_IDS[STATION_IDS.indexOf("station-ring")]).toBe("station-hexhaven");
    expect(NEW_STATION_IDS[STATION_IDS.indexOf("station-starport")]).toBe("station-haggle-harbour");
    expect(NEW_STATION_IDS[STATION_IDS.indexOf("station-cargo")]).toBe("station-spanner-rock");
    expect(NEW_STATION_IDS[STATION_IDS.indexOf("station-refinery")]).toBe("station-double-bubble");
  });
  it("the same dock always gets the same new design, and every one of the 8 is used", () => {
    const seenO = new Set<string>();
    const seenS = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const id = `${i * 7}:${i % 5}:${i % 3}:0/${i % 4}`;
      const o = pickOutpostVariant(id, "ROCKY", "new");
      const s = pickStationVariant(id, "new");
      expect(pickOutpostVariant(id, "ROCKY", "new")).toBe(o);
      expect(pickStationVariant(id, "new")).toBe(s);
      // the new design is the old design's partner
      expect(NEW_OUTPOST_IDS.indexOf(o ?? "")).toBe(OUTPOST_IDS.indexOf(pickOutpostVariant(id, "ROCKY", "old") ?? ""));
      expect(NEW_STATION_IDS.indexOf(s ?? "")).toBe(STATION_IDS.indexOf(pickStationVariant(id, "old") ?? ""));
      seenO.add(o ?? "");
      seenS.add(s ?? "");
    }
    expect(seenO.size).toBe(4);
    expect(seenS.size).toBe(4);
  });
  it("a forced design number picks that design in either list", () => {
    for (let n = 0; n < 4; n++) {
      expect(pickOutpostVariant("1:1:1:0/1", "ICE", "new", n)).toBe(NEW_OUTPOST_IDS[n]);
      expect(pickStationVariant("1:1:1:0/1", "new", n)).toBe(NEW_STATION_IDS[n]);
    }
  });
  it("the old mode gives the old lists exactly as before", () => {
    expect(OUTPOST_IDS.includes(pickOutpostVariant("9:9:9:0/2", "ICE") ?? "")).toBe(true);
    expect(STATION_IDS.includes(pickStationVariant("9:9:9:0/2") ?? "")).toBe(true);
  });
});

describe("facing turn", () => {
  const turn = (t: number, x: number, z: number): [number, number] => [x * Math.cos(t) + z * Math.sin(t), -x * Math.sin(t) + z * Math.cos(t)];
  it("turns every facing to -Z", () => {
    for (const f of [[0, 0, -1], [-1, 0, 0], [1, 0, 0], [0, 0, 1]] as const) {
      const [x, z] = turn(yawToFaceMinusZ(f), f[0], f[2]);
      expect(x).toBeCloseTo(0);
      expect(z).toBeCloseTo(-1);
    }
  });
  it("no turn for the usual -Z and for a missing facing", () => {
    expect(yawToFaceMinusZ([0, 0, -1])).toBe(0);
    expect(yawToFaceMinusZ(undefined)).toBe(0);
  });
});

import { BAY_SIZES } from "../src/render/integration";
describe("bay rooms", () => {
  it("small is the old bay; medium and large are bigger in every direction", () => {
    expect(BAY_SIZES.Small).toEqual({ width: 11, height: 6.5, depth: 13 });
    for (const k of ["width", "height", "depth"] as const) {
      expect(BAY_SIZES.Medium[k]).toBeGreaterThan(BAY_SIZES.Small[k]);
      expect(BAY_SIZES.Large[k]).toBeGreaterThan(BAY_SIZES.Medium[k]);
    }
  });
});
