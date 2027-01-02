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

import { outpostEntryState } from "../src/render/integration";
import { OUTPOST_ENTRY } from "../src/render/settings";
describe("arriving at a new outpost", () => {
  const steps = Array.from({ length: 201 }, (_, i) => i / 200);
  for (const k of [1, 4, 8]) {
    it(`k=${k}: the ship stays in front of the pad and above the ground, never crossing the camp`, () => {
      for (const p of steps) {
        const s = outpostEntryState(p, OUTPOST_ENTRY, k);
        expect(s.pose.pos.z).toBeLessThanOrEqual(1e-9); // in front of the parking spot (the camp is at positive z)
        expect(s.pose.pos.y).toBeGreaterThanOrEqual(-1e-9);
        expect(s.pose.pos.x).toBe(0);
      }
    });
    it(`k=${k}: starts far in front heading in (yaw PI), ends exactly at the parking spot facing out`, () => {
      const a = outpostEntryState(0, OUTPOST_ENTRY, k);
      expect(a.yaw).toBeCloseTo(Math.PI);
      expect(a.pose.pos.z).toBeLessThan(-200 * k + 1);
      expect(a.pose.pos.y).toBeGreaterThan(OUTPOST_ENTRY.hoverHeight);
      const z = outpostEntryState(1, OUTPOST_ENTRY, k);
      expect(z.yaw).toBeCloseTo(0);
      expect(z.pose.pos.y).toBeCloseTo(0);
      expect(z.pose.pos.z).toBeCloseTo(0);
      expect(Math.abs(z.pose.pitch)).toBeLessThan(1e-9);
    });
    it(`k=${k}: the turn overlaps the landing but stays high enough to clear the pad, and the yaw never goes back`, () => {
      let last = Math.PI + 1e-9;
      let sinkingWhileTurning = false;
      for (const p of steps) {
        const s = outpostEntryState(p, OUTPOST_ENTRY, k);
        expect(s.yaw).toBeLessThanOrEqual(last + 1e-9);
        last = s.yaw;
        if (s.yaw > 0.05 && s.yaw < Math.PI - 0.05) {
          expect(Math.abs(s.pose.pos.z)).toBeLessThan(2); // over the parking spot
          if (s.pose.pos.y < OUTPOST_ENTRY.hoverHeight - 0.5) sinkingWhileTurning = true; // landing has begun while the turn is still going
        }
        if (s.yaw > Math.PI / 4 && s.yaw < (3 * Math.PI) / 4) expect(s.pose.pos.y).toBeGreaterThanOrEqual(0.6 * OUTPOST_ENTRY.hoverHeight); // at least 8 units above the pad while the ship is sideways
      }
      expect(sinkingWhileTurning).toBe(true);
    });
    it(`k=${k}: the height never jumps between two frames`, () => {
      let prev = outpostEntryState(0, OUTPOST_ENTRY, k).pose.pos;
      for (const p of steps.slice(1)) {
        const cur = outpostEntryState(p, OUTPOST_ENTRY, k).pose.pos;
        expect(Math.hypot(cur.y - prev.y, cur.z - prev.z)).toBeLessThan(90 * k);
        prev = cur;
      }
    });
  }
});

import { NEW_OUTPOST_EXIT, OUTPOST_EXIT, PORT_VIEW_WIDE } from "../src/render/settings";
import { outpostExitHeading, outpostExitPose, portCameraAngle, portNear, portViewFactor } from "../src/render/integration";
describe("leaving a new outpost and the camera near a new dock", () => {
  it("the new climb is steeper than the old one and never ends up heading back down to the planet", () => {
    expect(NEW_OUTPOST_EXIT.tilt).toBeGreaterThan(OUTPOST_EXIT.tilt);
    expect(outpostExitHeading(NEW_OUTPOST_EXIT.curveEnd + 100, NEW_OUTPOST_EXIT)).toBeGreaterThan(0.2);
    for (let p = 0; p <= 1; p += 0.05) expect(outpostExitPose(p, NEW_OUTPOST_EXIT).pos.y).toBeGreaterThanOrEqual(-1e-9);
    // higher than the old climb after the same share of the launch
    expect(outpostExitPose(1, NEW_OUTPOST_EXIT).pos.y).toBeGreaterThan(outpostExitPose(1, OUTPOST_EXIT).pos.y);
  });
  it("the camera factor is the full pull-back at the dock, 1 far away, and never jumps", () => {
    expect(portViewFactor(0, PORT_VIEW_WIDE.outpost, PORT_VIEW_WIDE.fade)).toBeCloseTo(PORT_VIEW_WIDE.outpost);
    expect(portViewFactor(PORT_VIEW_WIDE.fade, PORT_VIEW_WIDE.outpost, PORT_VIEW_WIDE.fade)).toBe(1);
    expect(portViewFactor(5000, PORT_VIEW_WIDE.outpost, PORT_VIEW_WIDE.fade)).toBe(1);
    let prev = portViewFactor(0, 9, 160);
    for (let d = 1; d <= 160; d++) {
      const f = portViewFactor(d, 9, 160);
      expect(f).toBeLessThanOrEqual(prev + 1e-9);
      expect(prev - f).toBeLessThan(0.5);
      prev = f;
    }
  });
});

describe("camera angle near a new dock", () => {
  const open = (yaw: number): number => Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
  const diff = (a: number, b: number): number => {
    let d = (a - b) % (2 * Math.PI);
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    return d;
  };
  it("at the dock the camera is always within the sweep of the open side, for every dock turn", () => {
    for (let yaw = 0; yaw <= Math.PI + 1e-9; yaw += Math.PI / 8) {
      for (let t = 0; t < 60; t += 0.5) {
        const a = portCameraAngle(2 + t * 0.35, yaw, t, 1, 1.15, 0.33);
        expect(Math.abs(diff(a, open(yaw)))).toBeLessThanOrEqual(1.15 + 1e-9);
      }
    }
  });
  it("far from the dock the camera angle is untouched", () => {
    expect(portCameraAngle(3.3, 1, 7, 0, 1.15, 0.33)).toBeCloseTo(3.3);
  });
  it("the angle changes smoothly (no jump between frames) while the ship approaches and the dock turns", () => {
    let prev = portCameraAngle(2, Math.PI, 0, portNear(400, 160), 1.15, 0.33);
    for (let i = 1; i <= 1000; i++) {
      const t = i * 0.01;
      const dist = Math.max(0, 400 - 40 * t);
      const yaw = Math.PI * Math.max(0, 1 - t / 10);
      const a = portCameraAngle(2 + 0.35 * t, yaw, t, portNear(dist, 160), 1.15, 0.33);
      expect(Math.abs(a - prev)).toBeLessThan(0.08);
      prev = a;
    }
  });
});

import { blendCamera, launchCameraRel, orbitPosition, smootherstep } from "../src/render/integration";
import { LAUNCH_CAMERA } from "../src/render/settings";
describe("take-off camera at a new dock", () => {
  const front = orbitPosition(LAUNCH_CAMERA.front.angle, LAUNCH_CAMERA.front.radius, LAUNCH_CAMERA.front.height);
  const normal = (p: number) => orbitPosition(2 + p * 3.5, 13, 7);
  const held = (p: number) => ({ x: 11.8, y: 7, z: -5.4 + 60 * p * p }); // the dock-fixed spot slides back as the ship flies off
  const steps = Array.from({ length: 401 }, (_, i) => i / 400);
  it("the smoother-step starts and ends at rest", () => {
    expect(smootherstep(0)).toBe(0);
    expect(smootherstep(1)).toBe(1);
    expect(smootherstep(0.001)).toBeLessThan(1e-6);
    expect(1 - smootherstep(0.999)).toBeLessThan(1e-6);
  });
  it("blending goes round the ship at a distance: never through it", () => {
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const v = blendCamera({ x: 0, y: 5, z: 13 }, { x: 0, y: 5, z: -13 }, t);
      expect(Math.hypot(v.x, v.z)).toBeGreaterThan(12.9);
    }
  });
  it("starts at the held spot, ends at the normal camera, and is in front of the ship in between (the camp behind it)", () => {
    const a = launchCameraRel(0, held(0), front, normal(0), LAUNCH_CAMERA);
    expect(a.x).toBeCloseTo(held(0).x);
    expect(a.z).toBeCloseTo(held(0).z);
    const z = launchCameraRel(1, held(1), front, normal(1), LAUNCH_CAMERA);
    expect(z.x).toBeCloseTo(normal(1).x);
    expect(z.z).toBeCloseTo(normal(1).z);
    const mid = launchCameraRel(0.46, held(0.46), front, normal(0.46), LAUNCH_CAMERA);
    expect(mid.z).toBeLessThan(-20); // in front of the ship (its nose is -Z), so the dock is behind the ship as seen from the camera
  });
  it("never jumps between frames (distance, height and angle change a little at a time)", () => {
    let prev = launchCameraRel(0, held(0), front, normal(0), LAUNCH_CAMERA);
    for (const p of steps.slice(1)) {
      const cur = launchCameraRel(p, held(p), front, normal(p), LAUNCH_CAMERA);
      expect(Math.hypot(cur.x - prev.x, cur.y - prev.y, cur.z - prev.z)).toBeLessThan(6);
      prev = cur;
    }
  });
  it("no sudden speed-up: the camera's speed changes gently from frame to frame", () => {
    let prev = launchCameraRel(0, held(0), front, normal(0), LAUNCH_CAMERA);
    let prevSpeed = 0;
    for (const p of steps.slice(1)) {
      const cur = launchCameraRel(p, held(p), front, normal(p), LAUNCH_CAMERA);
      const speed = Math.hypot(cur.x - prev.x, cur.y - prev.y, cur.z - prev.z);
      expect(Math.abs(speed - prevSpeed)).toBeLessThan(1.5);
      prev = cur;
      prevSpeed = speed;
    }
  });
});

import { landingLook, unwrapNear } from "../src/render/integration";
import { LANDING_CAMERA } from "../src/render/settings";
describe("landing camera at a new dock", () => {
  const ps = Array.from({ length: 1001 }, (_, i) => i / 1000);
  it("starts and ends at the normal view and is fully wide in the middle", () => {
    expect(landingLook(0, LANDING_CAMERA)).toBe(0);
    expect(landingLook(1, LANDING_CAMERA)).toBe(0);
    expect(landingLook(0.5, LANDING_CAMERA)).toBeCloseTo(1, 5);
  });
  it("changes slowly and never jumps", () => {
    let prev = 0;
    let prevStep = 0;
    for (const p of ps.slice(1)) {
      const v = landingLook(p, LANDING_CAMERA);
      expect(Math.abs(v - prev)).toBeLessThan(0.006);
      expect(Math.abs(v - prev - prevStep)).toBeLessThan(0.0006);
      prevStep = v - prev;
      prev = v;
    }
  });
  it("unwrapNear keeps an angle next to the previous one", () => {
    expect(unwrapNear(3.1, -3.1)).toBeCloseTo(3.1 - 2 * Math.PI, 6);
    expect(unwrapNear(0.2, 0.1)).toBeCloseTo(0.2, 6);
  });
});

import { launchShow, standBackFor } from "../src/render/integration";
describe("take-off shows the whole camp", () => {
  it("launchShow is 0 at both ends and 1 in the middle", () => {
    expect(launchShow(0, LAUNCH_CAMERA)).toBe(0);
    expect(launchShow(1, LAUNCH_CAMERA)).toBe(0);
    expect(launchShow(0.5, LAUNCH_CAMERA)).toBeGreaterThan(0.99);
  });
  it("standing back grows with the camp and with how far off it is", () => {
    const a = standBackFor(100, 50, 0.3);
    expect(standBackFor(200, 50, 0.3)).toBeGreaterThan(a);
    expect(standBackFor(100, 150, 0.3)).toBeGreaterThan(a);
    // a camp of radius r at distance D fills the view: tan(half) = r / D (with margin)
    expect(Math.tan(0.3) * standBackFor(100, 0, 0.3, 1)).toBeCloseTo(100, 6);
  });
});
