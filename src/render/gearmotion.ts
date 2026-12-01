// LANDING GEAR TIMELINE (stage G2). Pure maths, no graphics: when do a ship's legs fold and unfold during a flight?
//   - extended while parked at a dock (docked, shipyard, start-ship preview: those screens never fold anything); at a planet without a dock the legs stay folded (Andy);
//   - folds a little AFTER lift-off, when the ship is clear of the pad or the station slot;
//   - stays folded in flight and warp;
//   - unfolds BEFORE touchdown during the approach, fully out before the ship reaches the pad or enters the slot.
// The caller turns the number (0 = legs out, 1 = folded) into a pose with applyFold (assets/gear.ts). Ships without gear data never call this.
// Three timings for Andy to compare (?gear=A|B|C): A quick, B relaxed, C slow.

export type GearTiming = "A" | "B" | "C";
/** What the ship leaves from / arrives at: the three dock kinds look different (a station slot is long; a planet without a dock has no ground, so its legs stay folded). */
export type GearKind = "station" | "outpost" | "planet";
export type GearPhase = "LAUNCH" | "WARP" | "APPROACH" | "DONE";

export interface GearTimes {
  /** Real seconds the legs take to fold or unfold. */
  seconds: number;
  /** Seconds after the launch starts when folding begins (the ship is clear of the pad / out of the slot). */
  foldAfter: Record<GearKind, number>;
  /** Seconds before the end of the approach when unfolding begins (it is finished before the pad or the slot is reached). */
  unfoldBefore: Record<GearKind, number>;
}

/**
 * A quick, B relaxed, C slow. Reference points of the current motions: leaving a pad the ship is clear of it after about 2.5 s,
 * out of a station slot after about 3 s; arriving at a station the slot is entered about 7.5 s before the end of the approach,
 * a pad is reached at the end (the last 2 s are the landing).
 */
export const GEAR_TIMINGS: Readonly<Record<GearTiming, GearTimes>> = {
  A: {
    seconds: 0.8,
    foldAfter: { station: 3.2, outpost: 2.8, planet: 1.0 },
    unfoldBefore: { station: 9.5, outpost: 4.5, planet: 3.0 },
  },
  B: {
    seconds: 1.3,
    foldAfter: { station: 3.8, outpost: 3.3, planet: 1.8 },
    unfoldBefore: { station: 10.5, outpost: 5.5, planet: 4.5 },
  },
  C: {
    seconds: 2.0,
    foldAfter: { station: 4.6, outpost: 4.0, planet: 3.0 },
    unfoldBefore: { station: 12.0, outpost: 6.5, planet: 6.0 },
  },
};

export const GEAR_TIMING_NAMES: Readonly<Record<GearTiming, string>> = { A: "quick", B: "relaxed", C: "slow" };

/** `?gear=a|b|c`: which timing to show while Andy chooses. Null = not given. */
export function parseGearTiming(search: string): GearTiming | null {
  const raw = new URLSearchParams(search).get("gear");
  if (raw === null) return null;
  const word = raw.trim().toUpperCase();
  return word === "A" || word === "B" || word === "C" ? word : null;
}

function smooth(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

/**
 * How folded the legs are (0 = out, 1 = folded) `elapsed` seconds into a phase that lasts `phaseSeconds`. `kind` is the dock the ship
 * is leaving (LAUNCH) or arriving at (APPROACH). Short, squeezed trips keep the same order: the fold never starts later than 60 percent
 * of a launch and the unfold never earlier than 30 percent of an approach.
 */
export function gearFoldAt(phase: GearPhase, elapsed: number, phaseSeconds: number, kind: GearKind, times: GearTimes): number {
  const length = Math.max(0.01, phaseSeconds);
  if (phase === "WARP" || kind === "planet") return 1; // a planet without a dock has no ground: the legs stay folded there, leaving and arriving
  if (phase === "LAUNCH") {
    const start = Math.max(0, Math.min(times.foldAfter[kind], length * 0.6, length - times.seconds));
    return smooth((elapsed - start) / times.seconds);
  }
  if (phase === "APPROACH") {
    const lead = Math.max(times.seconds, Math.min(times.unfoldBefore[kind], length * 0.7));
    const left = length - elapsed;
    return 1 - smooth((lead - left) / times.seconds);
  }
  return 0; // DONE: parked
}

/** The fastest the legs may travel between folded and out, in full strokes per second: a jump in the timeline (a skip, a tab coming back) never snaps them. */
export const GEAR_MAX_RATE = 2.5;

/** Moves `current` towards `target` by at most GEAR_MAX_RATE strokes per second. Normal timelines are slower, so they are not touched. */
export function stepGear(current: number, target: number, seconds: number): number {
  const step = GEAR_MAX_RATE * Math.max(0, seconds);
  if (target > current) return Math.min(target, current + step);
  return Math.max(target, current - step);
}
