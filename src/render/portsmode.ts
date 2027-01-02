// PORTS MODE (stage 3t): which stations and outposts the game shows, and the big-planet look. Testing words (Safari only):
//   ?ports=new | old      the 8 new designs, or the old ones (default: old while the work is checked; the last step flips it)
//   ?ground=A|B|C         outpost ground detail: A chunky, B medium, C fine (same facet size for all)
//   ?portdesign=0..3      force one of the four designs of each kind (so Andy can look at every one)
//   ?portdemo=outpost|station   show the nearest dock of that kind instead of the home dock (picture only, the save is untouched)
// Only the picture changes. Nothing here is saved.

export type PortsMode = "old" | "new";
export type GroundLook = "A" | "B" | "C";

/** The default while the new ports are being checked. Flipped to "new" in the last step of stage 3t. */
export const DEFAULT_PORTS_MODE: PortsMode = "old";

/**
 * Ground ball choices (WORLD-SCALE.md, final numbers). The facet edge is about 780 for all three, so the biggest outpost (footprint
 * radius 185) fits on one facet with a 20 percent margin: edge = 1.0515 * radius / (detail + 1).
 */
export const GROUND_LOOKS: Readonly<Record<GroundLook, { detail: number; radius: number }>> = {
  A: { detail: 6, radius: 5200 },
  B: { detail: 8, radius: 6700 },
  C: { detail: 12, radius: 9600 },
};
export const DEFAULT_GROUND_LOOK: GroundLook = "C"; // Andy picked the fine ground (2027-01-02)

/** Station orbit altitude in the docked and flight views (WORLD-SCALE.md: at least 1.5 times the widest station, 631). */
export const NEW_STATION_ALTITUDE = 950;

let mode: PortsMode = DEFAULT_PORTS_MODE;
let ground: GroundLook = DEFAULT_GROUND_LOOK;
let design: number | null = null;

export const getPortsMode = (): PortsMode => mode;
export const setPortsMode = (m: PortsMode): void => {
  mode = m;
};
export const getGroundLook = (): GroundLook => ground;
export const setGroundLook = (g: GroundLook): void => {
  ground = g;
};
export const getPortDesign = (): number | null => design;
export const setPortDesign = (d: number | null): void => {
  design = d;
};

function word(search: string, key: string): string | null {
  const raw = new URLSearchParams(search).get(key);
  return raw === null ? null : raw.trim().toLowerCase();
}

export function parsePortsMode(search: string): PortsMode | null {
  const w = word(search, "ports");
  return w === "new" || w === "old" ? w : null;
}
export function parseGroundLook(search: string): GroundLook | null {
  const w = word(search, "ground");
  return w === "a" || w === "b" || w === "c" ? (w.toUpperCase() as GroundLook) : null;
}
export function parsePortDesign(search: string): number | null {
  const w = word(search, "portdesign");
  return w !== null && /^[0-3]$/.test(w) ? Number(w) : null;
}
export function parsePortDemo(search: string): "outpost" | "station" | null {
  const w = word(search, "portdemo");
  return w === "outpost" || w === "station" ? w : null;
}

/** Reads all the words from the address once, at start. */
export function applyPortsWords(search: string): void {
  mode = parsePortsMode(search) ?? DEFAULT_PORTS_MODE;
  ground = parseGroundLook(search) ?? DEFAULT_GROUND_LOOK;
  design = parsePortDesign(search);
  motion = parsePortMotion(search) ?? DEFAULT_PORT_MOTION;
}

/**
 * Flight motion of the new ports (stage 3t): the old lift-off and slot-exit numbers were made for docks 10 to 40 units wide. A new
 * camp is about 360 wide and a station about 400 to 630, so the distances can be stretched (same times, same shape, longer paths).
 * A = as before (1), B = 4 times, C = 8 times. Testing word ?portmotion=A|B|C.
 */
export type PortMotion = "A" | "B" | "C";
export const PORT_MOTION_SCALE: Readonly<Record<PortMotion, number>> = { A: 1, B: 4, C: 8 };
export const DEFAULT_PORT_MOTION: PortMotion = "A";
let motion: PortMotion = DEFAULT_PORT_MOTION;
export const getPortMotionScale = (): number => PORT_MOTION_SCALE[motion];
export function parsePortMotion(search: string): PortMotion | null {
  const w = word(search, "portmotion");
  return w === "a" || w === "b" || w === "c" ? (w.toUpperCase() as PortMotion) : null;
}
