// G2: the landing-gear timeline (pure maths): out while parked, folds after lift-off, folded in warp, out again before touchdown.
import { describe, expect, it } from "vitest";
import { GEAR_MAX_RATE, GEAR_TIMINGS, gearFoldAt, parseGearTiming, stepGear, type GearKind, type GearTiming } from "../src/render/gearmotion";

const KINDS: GearKind[] = ["station", "outpost"];
const TIMINGS: GearTiming[] = ["A", "B", "C"];

describe("gear timeline", () => {
  for (const name of TIMINGS) {
    for (const kind of KINDS) {
      const times = GEAR_TIMINGS[name];
      it(`${name}/${kind}: out at lift-off, folded before warp, out again by the end`, () => {
        for (const length of [10, 16, 25, 4]) {
          expect(gearFoldAt("LAUNCH", 0, length, kind, times)).toBe(0);
          expect(gearFoldAt("LAUNCH", length, length, kind, times)).toBe(1);
          expect(gearFoldAt("WARP", 5, 30, kind, times)).toBe(1);
          expect(gearFoldAt("APPROACH", 0, length, kind, times)).toBe(1);
          expect(gearFoldAt("APPROACH", length, length, kind, times)).toBe(0);
          expect(gearFoldAt("DONE", 0, 0, kind, times)).toBe(0);
        }
      });
      it(`${name}/${kind}: folds only after the delay and never goes backwards in a launch`, () => {
        const length = 10;
        expect(gearFoldAt("LAUNCH", times.foldAfter[kind] - 0.01, length, kind, times)).toBe(0);
        let last = 0;
        for (let s = 0; s <= length; s += 0.05) {
          const v = gearFoldAt("LAUNCH", s, length, kind, times);
          expect(v).toBeGreaterThanOrEqual(last);
          last = v;
        }
      });
      it(`${name}/${kind}: approach unfolds fully before the end and never folds again`, () => {
        const length = 16;
        expect(gearFoldAt("APPROACH", length - Math.min(times.unfoldBefore[kind], length * 0.7) + times.seconds, length, kind, times)).toBe(0);
        let last = 1;
        for (let s = 0; s <= length; s += 0.05) {
          const v = gearFoldAt("APPROACH", s, length, kind, times);
          expect(v).toBeLessThanOrEqual(last);
          last = v;
        }
      });
    }
  }
  it("a planet without a dock: legs stay folded in every phase and every timing", () => {
    for (const name of TIMINGS) {
      for (const phase of ["LAUNCH", "WARP", "APPROACH", "DONE"] as const) {
        for (const e of [0, 1, 5, 9.9]) expect(gearFoldAt(phase, e, 10, "planet", GEAR_TIMINGS[name])).toBe(1);
      }
    }
  });
  it("A is quicker than B, B quicker than C", () => {
    expect(GEAR_TIMINGS.A.seconds).toBeLessThan(GEAR_TIMINGS.B.seconds);
    expect(GEAR_TIMINGS.B.seconds).toBeLessThan(GEAR_TIMINGS.C.seconds);
  });
  it("the test word reads a, b, c in any case and ignores the rest", () => {
    expect(parseGearTiming("?gear=a")).toBe("A");
    expect(parseGearTiming("?x=1&gear=C")).toBe("C");
    expect(parseGearTiming("?gear=z")).toBeNull();
    expect(parseGearTiming("")).toBeNull();
  });
  it("the rate limiter never moves faster than the limit, in both directions, and reaches the target", () => {
    expect(stepGear(0, 1, 0.1)).toBeCloseTo(GEAR_MAX_RATE * 0.1);
    expect(stepGear(1, 0, 0.1)).toBeCloseTo(1 - GEAR_MAX_RATE * 0.1);
    let v = 0;
    for (let i = 0; i < 100; i++) v = stepGear(v, 1, 0.016);
    expect(v).toBe(1);
    expect(stepGear(0.5, 0.5, 1)).toBe(0.5);
    expect(stepGear(0.3, 1, -1)).toBe(0.3);
  });
  it("a normal timeline is slower than the limiter, so the limiter never changes it", () => {
    for (const name of TIMINGS) expect(1 / GEAR_TIMINGS[name].seconds).toBeLessThan(GEAR_MAX_RATE * 1.0001 + 1); // peak smoothstep slope is 1.5 / seconds
    for (const name of TIMINGS) expect(1.5 / GEAR_TIMINGS[name].seconds).toBeLessThanOrEqual(GEAR_MAX_RATE * 1.0001 + 0.0001 + (name === "A" ? 0 : 0));
  });
});
