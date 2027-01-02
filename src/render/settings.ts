// ONE EASY PLACE for the choices of the two screens (starmap and system view).
// Change a number here, save, and the pictures change. Nothing else needs touching.

import type { Seed } from "../universe";

/** The universe seed. Same seed = same universe. (You can also add ?seed=777 to the web address.) */
export const START_SEED: Seed = 12345;

/**
 * Which system you start in.
 *   null          = the universe's own start system (`startSystem(seed)`: the nearest system with a dock to the universe's START_POINT)
 *   44776692551   = a specific system number (copy one from /debug.html)
 */
export const START_SYSTEM_ID: number | null = null;

// ---- The galaxy map (stage G5a). The map shows the nearest stars by COUNT, never by distance (80 ly at the dense centre holds
// 363,000 systems, 1,000 ly at the rim holds 718). Numbers from the G2 phone test (iPhone 17 Air held 60 fps with all of these).

/** Stars the map draws as one coloured pixel each: the nearest ones around the player (fallback if a phone is slow: 30,000). */
export const MAP_NEAR_STARS = 60_000;

/** Diamonds drawn for stars inside the ship's reach, at most this many (the nearest ones). The hard maximum is 10,000. */
export const MAP_DIAMOND_CAP = 5_000;

/** The nearest stars a tap can pick. */
export const MAP_TAPPABLE_STARS = 10_000;

/** How close (in CSS pixels) a tap must be to a star on the galaxy map to pick it. */
export const MAP_TAP_RADIUS_PX = 20;

/**
 * The sky behind the map: what you would see from where you stand (a soft glow plus single-pixel dots), rebuilt only when you move
 * into another "sky cell" (60 ly near the galaxy centre up to 3,840 ly at the rim), a few milliseconds per frame, the old sky staying
 * until the new one is ready. Fallbacks for a slow phone: MAP_SKY_SIZE 32 (a quarter of the squares), then fewer dots.
 */
export const MAP_SKY_DOTS = 60_000;
/** Squares per cube face the glow is built from (64 = 24,600 squares in the sphere; 32 = 6,200). */
export const MAP_SKY_SIZE: 32 | 64 | 128 = 64;
/** How strong the glow under the dots is (0..1): the "medium" level Andy picked in G2. */
export const MAP_SKY_GLOW = 0.24;
/** Steps along each ray of the glow, and the milliseconds per frame the sky build may use. */
export const MAP_SKY_STEPS = 56;
export const MAP_SKY_BUDGET_MS = 6;
/** Sky dots that share a patch of sky with one of this many nearest real stars are left out. */
export const MAP_SKY_OVERLAP_STARS = 3000;
export const MAP_SKY_OVERLAP_CELL_DEG = 0.35;
/**
 * The map's sky is also built ahead of time, a slice per frame while another screen is showing (Andy: "make the backdrop on the
 * galaxy map draw as fast as on the system view"). So it is usually already there when the map opens. This is the time per frame
 * that background work may use, and how many frames the app waits after the start (or after a jump) before it asks for the stars and
 * begins, so the very first picture is not disturbed (10 frames is about a sixth of a second).
 *
 * First try: 4 ms per frame and 30 frames. On Andy's iPhone the sky is about 0.75 s of work, so that took about 4 s from the start
 * to "ready" (Andy: "seems like it took 4 seconds"). Now 8 ms and 10 frames: about 2 s. If a busy screen ever stutters while this
 * runs, lower MAP_SKY_IDLE_MS (it only costs time-to-ready); the work stops by itself once the sky is built.
 */
export const MAP_SKY_IDLE_MS = 8;
export const MAP_SKY_WARM_DELAY_FRAMES = 10;

/**
 * The faint galaxy backdrop behind the system view (Andy: "very faint backdrop of the galaxy, same as in the galaxy map, for immersion").
 * It is the map's own sky (same builders, same real-universe shape) drawn at SYSTEM_SKY_FAINT of the map's strength: 1 = as bright as the
 * map, 0 = off. Make it a bit more or less visible by changing this one number (0.15 = barely there, 0.4 = easy to see).
 */
export const SYSTEM_SKY_FAINT = 0.25;
/** Stars closer than this many star gaps are left out of that sky (no single stars are drawn on the system view). */
export const SYSTEM_SKY_NEAR_SPACINGS = 3;
/**
 * How much work that sky takes. Because it is only a faint backdrop it is built much coarser than the map's (a third of the dots, a
 * quarter of the glow squares): about 0.3 seconds of work on a phone instead of about 1, so it appears within a second or two.
 * (The first version used the map's full detail and took about 10 seconds to appear on Andy's iPhone.)
 */
export const SYSTEM_SKY_DOTS = 30_000;
export const SYSTEM_SKY_SIZE: 32 | 64 | 128 = 32;
export const SYSTEM_SKY_STEPS = 24;
/** Milliseconds per frame the system view's sky build may use (same as the map's MAP_SKY_BUDGET_MS = 6). */
export const SYSTEM_SKY_BUDGET_MS = 6;
/**
 * The sky is also built ahead of time, a few milliseconds per frame while another screen is showing: at the start for the system the ship
 * is in, and for a star the moment it is picked on the map. So it is usually already there when the system view opens (Andy: "can it
 * appear in 0.1 s?"). This is the time per frame that background work may use.
 */
export const SYSTEM_SKY_IDLE_MS = 3;

/** The reach (light years) the map uses until the app has told it the ship's real reach. */
export const MAP_REACH_FALLBACK_LY = 35;

// ---------------------------------------------------------------- the flight-plan line and place markers on the map (NAV-2)

/** The look of the plan line: "line" (A, plain), "dashed" (B, Andy chose B), "dots" (C, a dim line with dots moving to the target). `?mapline=a|b|c` tries one. */
export const MAP_ROUTE_LOOK: "line" | "dashed" | "dots" = "dashed";
/**
 * How many milliseconds the map camera takes to follow your finger when you drag to turn the map (0 = at once, as it was). I tried 60 and 120
 * against Andy's complaint that the picture shakes while turning: it made no difference he could see (the shake is the whole picture stepping in
 * big pixels, see docs/report-agent-3n.md), so it is OFF. `?mapturn=60|120` still tries it.
 */
export const MAP_TURN_SMOOTH_MS = 0;
/** Only the first this-many hops of a plan are drawn (the game gives at most 20). */
export const MAP_ROUTE_MAX_HOPS = 40;
/** "Show the plan" frames the ship and this many first hops. */
export const MAP_ROUTE_FRAME_HOPS = 4;
/** Dashed line: the length of one dash plus gap in screen pixels of the small picture, and how much of it is dash. */
export const MAP_ROUTE_DASH_PX = 6;
export const MAP_ROUTE_DASH_SHARE = 0.5;
/** Moving dots: pixels between two dots, and how many gaps a dot travels per second. */
export const MAP_ROUTE_DOT_GAP_PX = 14;
export const MAP_ROUTE_DOT_SPEED = 0.6;
/** Upper limits so the line never costs frame time: dashes and dots drawn at most. */
export const MAP_ROUTE_MAX_DASHES = 1200;
export const MAP_ROUTE_MAX_DOTS = 400;
/**
 * Place markers: at most this many at once. Since 3q a place beyond the drawn stars is drawn where it REALLY is (dimmer, not tappable) and
 * is not pushed to the edge, so there is no separate limit for far ones any more; the most important kinds come first.
 */
export const MAP_PLACE_MAX = 16;
/** How strong a far place's marker is drawn next to a near one (1 = the same, 0 = invisible). Same pictures and colours, just dimmer. */
export const MAP_FAR_MARK_OPACITY = 0.5;
/**
 * What the flight-plan target does when it is off the picture or beyond the drawn stars (Andy chose A, 3q): "A" = nothing at the edge, the target
 * is drawn only where it really is (it moves with the sky like every other marker, with its name and distance beside it); "B" = it keeps ONE
 * marker on the edge with its name and distance (the 3n look). `?maptarget=a|b` tries one.
 */
export const MAP_TARGET_MODE: "A" | "B" = "A";
/** Two markers closer than this (pixels of the small picture) are not both drawn (the less important one is left out). */
export const MAP_MARKER_MIN_SEP_PX = 6;
/** Free space kept at the left and right of the picture for edge markers (pixels of the small picture). */
export const MAP_EDGE_SIDE_MARGIN_PX = 8;

/** How close (in screen pixels) a tap must be to a star or planet to select it. */
export const TAP_RADIUS_PX = 18;

/** Number of background stars (cheap: they are single dots). */
export const STARFIELD_COUNT = 260;

// ---------------------------------------------------------------- the flight view (part 3b)

/** Real seconds the take-off takes (only on trips long enough; short trips are squeezed). */
export const FLIGHT_LAUNCH_SECONDS = 10;

/** Real seconds the approach to the destination takes. It starts this long before arrival. */
export const FLIGHT_APPROACH_SECONDS = 10;

/** The shortest warp we still want to show. A trip shorter than launch + this + approach is squeezed in proportion. */
export const FLIGHT_MIN_WARP_SECONDS = 3;

/** After the approach finishes, the screen waits this long ("docked") before showing the system view. */
export const FLIGHT_DOCKED_HOLD_SECONDS = 0.6;

/** The ship computer changes its line this often (real seconds). */
export const FLIGHT_LINE_SECONDS = 25;

/** The warp (3e): stars and haze. */
export const WARP_STREAKS = 1400; // stars shooting past (fewer = lighter on phones)
export const WARP_AHEAD = 170; // stars appear this far ahead of the ship...
export const WARP_BEHIND = 170; // ...and stream on until this far behind it, stretching as they go
export const WARP_SPAN = WARP_AHEAD + WARP_BEHIND; // the length of one run before a star starts again
export const WARP_SPEED = 100; // how fast the stars fly, units per second
export const WARP_RADIUS_MIN = 2.2; // the dark gap in the middle
export const WARP_RADIUS_MAX = 20;
export const WARP_HAZE_COUNT = 16; // nebula clouds all around the ship (styles B and C)
export const WARP_HAZE_DISTANCE = 70; // how far from the ship the clouds hang (the nearest ones; others are further out)
export const WARP_STAR_BRIGHTNESS = 0.6; // how bright the stars are (1 = full; Andy asked for less)
/** Which warp look is used when ?warp= is not given. Andy chose C. */
export const WARP_DEFAULT_STYLE: "A" | "B" | "C" = "C";

// ---------------------------------------------------------------- the docked view (part 3c)

/** How steeply the camera looks down at the ship, in degrees (0 = level with the ground, 90 = straight down). */
export const DOCKED_CAMERA_ANGLE_DEG = 28;

/** How far the camera is from the ship. The height above the ground follows from this and the angle. */
export const DOCKED_CAMERA_DISTANCE = 14;

/** How close and how far you can zoom. */
export const DOCKED_ZOOM_MIN = 6;
export const DOCKED_ZOOM_MAX = 40;

/** Lowest and highest camera angle you can drag to, in degrees. */
export const DOCKED_ANGLE_MIN_DEG = 8;
export const DOCKED_ANGLE_MAX_DEG = 80;

/** How fast the camera drifts around the ship by itself, in radians per second (0.04 = one full circle in about 2.5 minutes). 0 = no drift. */
export const DOCKED_DRIFT_SPEED = 0.04;

// ---------------------------------------------------------------- Agent 8's designs in the screens (part 3d)

/** Docked at an OUTPOST: the planet surface under the pad. A big ball, so it looks nearly flat; the detail number is how many facets it has. */
export const DOCKED_GROUND_RADIUS = 150;
export const DOCKED_GROUND_DETAIL = 12;

/** Docked at a STATION: the camera is inside the bay. */
export const DOCKED_BAY_MARGIN = 0.7; // the camera never gets closer than this to a wall, floor or ceiling
export const DOCKED_BAY_ZOOM_MIN = 4.5; // how close you can zoom to the ship in the bay
export const DOCKED_BAY_ANGLE_MIN_DEG = 18; // lowest camera angle in the bay (so it never sinks into the hull)
export const DOCKED_BAY_ANGLE_MAX_DEG = 65;
export const DOCKED_BAY_SWAY = 0.14; // how far (radians) the camera slowly sways left and right by itself in the bay; 0 = still

/** Docked at a STATION: the planet seen through the slot. Radius, and where it is relative to the slot mouth. */
export const DOCKED_STATION_PLANET_RADIUS = 150;
export const DOCKED_STATION_PLANET_ALTITUDE = 8; // from the bay floor down to the planet's surface (small, so the planet shows low in the opening). The slot points along the surface.
export const DOCKED_STATION_PLANET_DETAIL = 5; // facets of the planet (more = rounder)
export const DOCKED_STATION_ORBIT_SECONDS = 300; // 3o: the station goes once round its planet in this many seconds (0 = stands still). Testing word ?orbit=A|B|C|off tries 300 / 150 / 60.
export const STATION_ORBIT_INCLINATION_DEG = 25; // the station's path is tilted this much from the planet's equator: it passes over low and middle latitudes, never over the ice caps
export const STATION_SUN_ABOVE_ORBIT_DEG = 50; // how high the sun stands above the station's path (more = more of the orbit in daylight)
export const STATION_START_SPREAD_DEG = 40; // a visit starts within this many degrees of the sun being straight overhead, so you arrive in daylight
export const FLIGHT_STATION_PLANET_ALTITUDE = 30; // the same in the flight view: higher, so the station never touches the planet

/** System view: how big the dock models are drawn, as a fraction of the planet's drawn radius (clamped to the min and max). */
export const SYSTEM_OUTPOST_SCALE = 0.01; // Andy: docks 5x smaller in the system view (was 0.05)
export const SYSTEM_OUTPOST_SCALE_MIN = 0.008;
export const SYSTEM_OUTPOST_SCALE_MAX = 0.024;
export const SYSTEM_STATION_SCALE = 0.009;
/** Stage 3t: the new ports are scaled by their measured size so they look as big as the old docks did: an old outpost was about 20 units across, an old station about 40. */
export const SYSTEM_OLD_OUTPOST_WIDTH = 20;
export const SYSTEM_OLD_STATION_WIDTH = 40;

/** Flight view: the orbit camera around the ship (distance and height) while docking/launching and in warp. */
export const FLIGHT_ORBIT_RADIUS = 13;
export const FLIGHT_ORBIT_HEIGHT_DOCK = 7;
export const FLIGHT_ORBIT_HEIGHT_WARP = 3;

/** Flight view: how far ahead (and how high) the destination outpost starts on the approach. */
export const FLIGHT_APPROACH_FROM_OUTPOST = { y: 60, z: 200 };

/**
 * Leaving a station. The ship flies straight out of the slot (`straight` units), then curves round the planet
 * (nose slowly turning down, like an orbit, the orbit widening: `growth`), and at `curveEnd` units it stops turning
 * and flies straight along that heading until the planet is a dot.
 * The speed: gentle for `slowSeconds` (reaching `slowSpeed` units per second), then it multiplies by e every
 * `speedUpSeconds` (smaller = a more dramatic speed-up). `seconds` = the length of the launch these numbers are made for;
 * a launch that is squeezed (very short trips) plays the same picture faster.
 */
export const STATION_EXIT = { seconds: 10, straight: 20, curveEnd: 260, growth: 0.5, slowSeconds: 4, slowSpeed: 12, speedUpSeconds: 1.1 };

/** Flight view: where the camera sits inside a station bay while you leave or arrive, relative to the ship (right, up, behind). */
export const FLIGHT_BAY_CAMERA = { x: 3.2, y: 3.4, z: 4.8 };


/** Flight view: the camera shakes a little before the jump (strength in scene units), building up from this point of the launch (0 to 1) to full at the flash. */
export const FLIGHT_SHAKE_STRENGTH = 0.1;
export const FLIGHT_SHAKE_START = 0.5;
/** Inside the cockpit the shake is much gentler (the room is close to the eye): this share of the normal shake. */
export const COCKPIT_SHAKE_FACTOR = 0.2;
/** Looking around in the cockpit (drag): how far left/right and up/down, in degrees. */
export const COCKPIT_LOOK_YAW_MAX_DEG = 110;
export const COCKPIT_LOOK_PITCH_MIN_DEG = -40;
export const COCKPIT_LOOK_PITCH_MAX_DEG = 55;
/** The cockpit's info screen shows the trip facts for this many seconds, then a funny ship-computer message for this many, and so on. */
export const COCKPIT_STATUS_SECONDS = 15;
export const COCKPIT_MESSAGE_SECONDS = 10;
/** The cockpit starts (and double tap returns) zoomed OUT this many times compared with the approved 70-degree view (Andy: 1.5 to 2 times). */
export const COCKPIT_DEFAULT_ZOOM_OUT = 1.75;
/** From that start the player can zoom in and out this many times (wheel or pinch). */
export const COCKPIT_ZOOM_RANGE = 5;
/** The widest view allowed, side to side in degrees (the lens and the hidden picture get heavy beyond this). */
export const COCKPIT_FOV_CAP = 150;

/**
 * Leaving an OUTPOST (Andy's drawing). The ship is always along its path.
 *   1. It lifts off slowly and goes forward; the nose starts to tilt up after `tiltStart` units and is at `tilt` radians (0.8 = 46 degrees) after `tiltEnd`.
 *   2. A little faster until `t1` seconds (`v1` units per second), then it speeds up until `t2` (`v2`).
 *   3. It flies the angled line, a bit faster, until `t3` (`v3`) and `curveStart` units.
 *   4. Then it curves into an orbit away from the planet, until `curveEnd` units, then flies straight (`curveRadius` = how tight it starts, `growth` = how fast the orbit widens),
 *      speeding up more and more (the speed multiplies by e every `speedUpSeconds`).
 * `seconds` = the launch length these numbers are made for; a squeezed launch (very short trips) plays the same picture faster.
 */
export const OUTPOST_EXIT = {
  seconds: 10,
  tiltStart: 2,
  tiltEnd: 25,
  tilt: 0.8,
  t1: 3,
  v1: 8,
  t2: 4.2,
  v2: 40,
  t3: 6,
  v3: 52,
  curveStart: 125,
  curveEnd: 520,
  curveRadius: 300,
  growth: 0.5,
  speedUpSeconds: 0.9,
};

/**
 * Arriving at a STATION: the reverse of leaving it, but slower and starting closer.
 * The ship comes in along the same path backwards (nose first, slowing down), enters the opening, stops, then turns round
 * (a half turn) in the bay so it rests facing the opening.
 * `startDistance` = how far from the bay (units) the ship is when it drops out of warp; `pathShare` = the share of the approach spent
 * flying in; the half turn ends at `turnEnd`; the camera goes from the orbit camera to the chase camera during the first `cameraBlend` of the approach.
 * The chase camera follows the ship from behind and a little to the side, and turns with the ship when it turns round (right, up, behind).
 */
export const STATION_ENTRY = { pathShare: 0.85, turnEnd: 0.95, startDistance: 800, cameraBlend: 0.3 };
/**
 * Arriving at a NEW outpost (stage 3t): the old way flew the ship in from behind the camp, straight over its buildings. Now the ship comes
 * in from the open front (the side the pads face), sloping down towards the pad, hovers `hoverHeight` above its parking spot, turns half
 * round (so it faces out, like when parked) and sets down. `startDistance` and `startHeight` are in front of and above the pad.
 * Shares of the approach: the flight in until `pathShare`, the half turn until `turnEnd`, the landing after that.
 */
export const OUTPOST_ENTRY = { startDistance: 260, startHeight: 70, hoverHeight: 14, pathShare: 0.3, turnEnd: 0.95, landStart: 0.45 };

/**
 * Leaving a NEW outpost (stage 3t): a steeper climb (the old one curved back down towards the planet before escaping) that keeps
 * climbing away from the ground (no growth: it turns by `curveEnd - curveStart` over `curveRadius` = 0.6 rad, ending 0.45 rad nose-up).
 */
export const NEW_OUTPOST_EXIT = { ...OUTPOST_EXIT, tilt: 1.05, curveRadius: 660, growth: 0 };

/**
 * The camera pulls back near a NEW dock so the camp or station is in the picture, and comes in to the ship as it flies away (and back out
 * on the way in). The camera's distance is multiplied by up to `outpost` / `station` when the ship is at the dock, down to 1 at
 * `fade` units from it (stretched by the ?portmotion scale).
 */
export const PORT_VIEW_WIDE = { outpost: 3.2, station: 3.2, fade: 160 };

/**
 * Near a NEW dock the camera does not only stand back: it wanders round the ship on the dock's open side, so the camp or station is seen
 * from a slowly changing angle (always smooth, never a cut). `sweep` = how far (radians) either side of the open direction it swings,
 * `sweepRate` = how fast (radians per second of the swing's own clock), `rise` = how much the height changes (a share).
 */
/**
 * The take-off camera at a NEW dock (stage 3t). Three parts, each eased with a smoother-step so nothing speeds up suddenly (shares of the launch):
 *  1. Close to the ship as before, held still relative to the dock (the ship rises away from it);
 *  2. `toFront`: swings round to the ship's FRONT and stands back (`front`: angle as orbit angle, distance, height), so the camp or station is behind the ship;
 *  3. `toNormal`: turns back in behind the ship, zooms in and becomes the normal departure camera.
 * At a station the first part is the camera inside the bay as before (it cannot leave through the walls), and part 2 starts once the ship is out.
 */
export const LAUNCH_CAMERA = {
  toFront: { from: 0.03, to: 0.5 },
  toNormal: { from: 0.5, to: 0.96 },
  front: { angle: 2.5, radius: 45, height: 7 },
  /** The farthest the camera may stand from its aim, and how much of the picture's half-width the ship may use (so it never leaves the picture). */
  maxBack: 80,
  /** How high the wide view stands above the camp, as a share of its distance (low = seen from the side, not from above). */
  lowRise: 0.08,
  /** How far below the ship the aim may drop toward the camp, as a share of the picture's half-height at the aim's distance. */
  aimDrop: 0.3,
  shipMargin: 0.6,
};

/**
 * The landing camera at a NEW dock: by progress of the approach. It eases out to the wide, wandering view (`out`), stays there, and
 * eases back to the normal view (`back`) before the ship touches down. Slow on both sides.
 */
export const LANDING_CAMERA = { out: { from: 0.02, to: 0.5 }, back: { from: 0.5, to: 1.0 } };

export const PORT_CAMERA_SWEEP = { sweep: 1.15, sweepRate: 0.18, rise: 0.7, riseRate: 0.12 };
export const FLIGHT_CHASE_CAMERA = { x: 2.2, y: 3.2, z: 4.6 };

/** The approach to a STATION takes this long (real seconds, on trips long enough). Outposts keep FLIGHT_APPROACH_SECONDS. */
export const FLIGHT_APPROACH_SECONDS_STATION = 16;

/** Arriving at a station: the camera shakes as the ship drops out of warp, calming down over this many seconds. */
export const FLIGHT_ARRIVAL_SHAKE_SECONDS = 1.8;

/** Keeping the ship in the picture: the room left round it (1.1 = 10 percent), and the widest the view may get when the camera cannot move back (degrees). */
export const SHIP_FIT_MARGIN = 1.1;
export const SHIP_FIT_MAX_FOV = 100;

// ---------------------------------------------------------------- the PS1 pixel look (stage 3e)
// Compare the strengths with ?lookpreview=1 (buttons Off / A / B / C). The numbers of A, B and C are in lookmath.ts.
export const LOOK_DEFAULT_STYLE: "off" | "A" | "B" | "C" = "B"; // Andy picked B
export const LOOK_FLAME_FLICKER = 0.12; // engine flames change length in chunky steps (+/- this share). 0 = steady flame.
export const LOOK_FLASH_STEPS = 6; // the warp flash fades in this many chunky steps. 0 = smooth fade.

// ---------------------------------------------------------------- the floating scene (stage F2a)
/** How the "in space at a planet" scene looks: "A" hovering above, "B" facing the planet, "C" far view (?float=A|B|C tries them). */
export const FLOAT_DEFAULT_STYLE: "A" | "B" | "C" = "A"; // Andy picked A (Hovering above)
export const FLOAT_PLANET_DETAIL = 3; // roundness of the planet in that scene (3 = 320 triangles; clouds and rings come on top)
export const FLOAT_SHIP_ORBIT_SPEED = 0.04; // how fast the ship circles the planet while floating (radians per second: one lap in about 2.5 minutes)

// ---------------------------------------------------------------- the system view with up to 10 planets (stage U3)
/** How docks are marked in the system view. Andy chose "A": bright orbit lines for docks, dim for scenery ("off" = old look, ?marks=off). */
export const SYSTEM_MARK_STYLE: "off" | "A" = "A";
export const SYSTEM_LANE_DOCK = 0x5fd4ff; // orbit line of a planet with a dock
export const SYSTEM_LANE_SCENERY = 0x1d2350; // orbit line of a scenery planet (dim)
export const SYSTEM_LANE_OLD = 0x2a3170; // the old look: every orbit line the same
export const SYSTEM_MIN_ZOOM_DIST = 0.8; // how close the player can zoom in the system view (was 4; Andy: 5x more)
