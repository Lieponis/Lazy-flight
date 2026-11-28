// Moving an old save to the current universe ("move + refund", plan: docs/plan-fewer-docks.md).
// When the universe is rebuilt (UNIVERSE_VERSION goes up), old dock ids can mean something else or nothing,
// so the progress that does not depend on places is kept and everything place-bound is reset:
//   KEPT     credits, ranks, ships, ship upgrades, fuel (sound settings live under another key)
//   MOVED    the ship is placed at the start dock of the new universe, like a new game
//   CANCELLED a job in flight: the cargo goes back and the fuel it burned is given back (no penalty)
//   REFUNDED each owned outpost: the price paid if the save stored it, otherwise OUTPOST_REFUND_ESTIMATE
//   CLEARED  the list of delivered jobs, the explored list (old ids mean other places now), a float in space or a free trip
// (Universe 3, stage G4: the same rule moves every version 1 and version 2 save into the spiral galaxy.)
// The same move is used when a save belongs to ANOTHER SEED than the shared world (stage N2, plan docs/plan-unique-names-world-seed.md):
// every player lives in the one world universe, so a save made on seed 777 (a test link, "New random universe") is carried over.
// Pure logic: the storage is not touched here.

import { OUTPOST_REFUND_ESTIMATE, hasOldShipIds, normalizeState, shipStats, tripFuelCost, type GameState } from "../game";
import { UNIVERSE_VERSION, isLegacyId, startDockOf } from "../universe";
import { SAVE_VERSION, type SaveData } from "./save";

/** What the player is told, once, after a move. */
export const MESSAGE_REBUILT = "The universe was rebuilt. Your credits and ships came with you.";

/** The universe version a save was made in (a save without the number is version 1). */
export function universeVersionOf(save: SaveData): number {
  return save.universeVersion ?? 1;
}

/**
 * True when the state holds a place id of the old kind ("3:-2:5:0/2", universe 1 and 2). Normally the saved universe
 * number says so already; this is the second net for a save whose number is wrong or missing.
 */
export function hasLegacyIds(state: GameState | null): boolean {
  if (!state) return false;
  const ids: unknown[] = [state.currentDockId, state.spacePlanetId, ...(Array.isArray(state.ownedOutposts) ? state.ownedOutposts : [])];
  if (state.currentJob) ids.push(state.currentJob.originDockId, state.currentJob.destinationDockId);
  if (state.freeTrip) ids.push(state.freeTrip.fromId, state.freeTrip.toId);
  return ids.some((id) => typeof id === "string" && isLegacyId(id));
}

/** What the player is told, once, after the ships were replaced (stage S2). */
export const MESSAGE_NEW_SHIPS =
  "Your ships have new looks: Cargo Hauler is now Crate Expectations, Passenger Liner is now Eggspress, Scout is now Pocket Rocket. Their numbers are the same; paint jobs went back to the standard paint.";

/** True when a save was written before the new ships (save version 1) or still holds an old ship id. */
export function needsShipMove(save: SaveData): boolean {
  return save.version < SAVE_VERSION || hasOldShipIds(save.state);
}

export interface Migration {
  data: SaveData;
  /** True when the save was moved to the current universe (stage G4/N2 rule). */
  universeMoved?: boolean;
  /** True when old ship ids were replaced by the new ships (stage S2). */
  shipsMoved?: boolean;
  /** The one-time message, or null if nothing changed for the player. */
  message: string | null;
  /** Credits given back for outposts. */
  refund: number;
  /** Fuel given back for a cancelled trip. */
  fuelBack: number;
}

/**
 * Brings a save up to the current universe (version 3, the spiral galaxy). A save that is already current comes back untouched.
 * A version 1 or 2 save (or one holding an old-shape id) is moved as described at the top of this file.
 * `toSeed` (stage N2): when given and the save belongs to another seed, the save is moved to that seed too
 * (same rule as an old universe: credits, ranks, ships, upgrades, paint jobs kept; the rest reset or refunded).
 * Without `toSeed` the save keeps its own seed (developer pages, the "continue as it is" path of ?dev=1).
 */
export function migrateSave(save: SaveData, toSeed?: number): Migration {
  const universe = migrateUniverse(save, toSeed);
  if (!needsShipMove(universe.data)) return { ...universe, universeMoved: universe.message !== null, shipsMoved: false };
  // Stage S2: replace the old ships (cargo-hauler, passenger-liner, scout) by the new ones, stamp the new save version.
  const state = universe.data.state ? normalizeState(universe.data.state) : null; // normalizeState renames the ships and drops old paint
  const hadShips = hasOldShipIds(save.state); // asked of the save as it came in: the universe move already renamed the ships inside
  const data: SaveData = { ...universe.data, version: SAVE_VERSION, state };
  const message = hadShips ? (universe.message ? `${universe.message} ${MESSAGE_NEW_SHIPS}` : MESSAGE_NEW_SHIPS) : universe.message;
  return { ...universe, data, message, universeMoved: universe.message !== null, shipsMoved: hadShips };
}

function migrateUniverse(save: SaveData, toSeed?: number): Migration {
  const otherSeed = toSeed !== undefined && save.seed !== toSeed;
  if (universeVersionOf(save) >= UNIVERSE_VERSION && !otherSeed && !hasLegacyIds(save.state)) return { data: save, message: null, refund: 0, fuelBack: 0 };
  const seed: number = otherSeed ? (toSeed as number) : save.seed;

  if (save.state === null) {
    // Nothing to keep: it was "start fresh in this universe". Just stamp it.
    return { data: { ...save, seed, universeVersion: UNIVERSE_VERSION }, message: null, refund: 0, fuelBack: 0 };
  }

  const old: GameState = normalizeState(save.state);
  let refund = 0;
  for (const id of old.ownedOutposts) refund += old.outpostPrices[id] ?? OUTPOST_REFUND_ESTIMATE;

  // A trip in flight is cancelled: the fuel it burned comes back, up to the tank.
  const fuelBack = old.currentJob ? tripFuelCost(old, old.currentJob.totalDistance) : old.freeTrip ? tripFuelCost(old, old.freeTrip.distanceLy) : 0;
  const tank = shipStats(old).fuelTankSize;

  const moved: GameState = {
    ...old,
    credits: old.credits + refund,
    fuel: Math.min(tank, old.fuel + fuelBack),
    currentDockId: startDockOf(seed).id,
    spacePlanetId: null,
    currentJob: null,
    freeTrip: null,
    explored: {},
    travelStartMs: null,
    travelEndMs: null,
    ownedOutposts: [],
    outpostPrices: {},
    outpostCount: 0,
    deliveredJobIds: [],
    recentDocks: [],
    starredPlaces: [],
  };

  const message = refund > 0 ? `${MESSAGE_REBUILT} Your outposts were sold back for ${refund} credits.` : MESSAGE_REBUILT;
  return { data: { ...save, seed, state: moved, universeVersion: UNIVERSE_VERSION }, message, refund, fuelBack };
}
