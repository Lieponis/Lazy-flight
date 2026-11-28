// The Game object: holds the state and the clock, and is what the panel talks to.
// Rules live in rules.ts; this file only connects them to the universe and the clock.

import { STARTER_SHIP_CHOICES, getShip } from "./ships";
import {
  NearCache,
  distanceBetweenSystems,
  getDock,
  getDocksOfSystem,
  getJobBoard,
  getPlanet,
  getSite,
  getSystem,
  hashString,
  startDockOf,
  type Job,
  type NearDock,
  type NearSystem,
  type Seed,
} from "../universe";
import { buyShip, shipCatalog, switchShip, type ShipCatalogEntry } from "./fleet";
import { OUTPOST_LINES } from "./debriefs";
import {
  buyOutpost,
  deliveryBonusPercentAt,
  fuelDiscountPercentAt,
  outpostBlock,
  outpostPrice,
  ownsOutpost,
  systemOfDock,
  type DockFacts,
} from "./outposts";
import { discoveryBase, explorerInfo, hasExploredSystem, parsePlanetId, type ExplorerInfo } from "./explore";
import {
  checkFreeTravel,
  emergencyRefuelInSpace,
  isStuckInSpace,
  settleFreeArrival,
  startFreeTravel,
  type FreeArrival,
  type TripFacts,
} from "./freetravel";
import { currentPlaceId, isFlying, notDockedReason } from "./location";
import { MAX_PLAN_HOPS, planHops } from "./route";
import { addStar, pushRecentDock, removeStar, type PlaceKind } from "./places";
import { rankInfos, type RankInfo } from "./ranks";
import { UPGRADE_LINES } from "./debriefs";
import { buyLivery, currentLivery, liveryCatalog, setLivery, type LiveryRow } from "./liveries";
import { buyUpgrade, shipStats, upgradeOffers, type ShipStats, type UpgradeOffer } from "./upgrades";
import type { GameClock } from "./clock";
import { slotOf } from "./clock";
import { EXPLORER_DISCOVERY_BONUS_PERCENT, OUTPOST_DELIVERY_BONUS_PERCENT, OUTPOST_FUEL_DISCOUNT_PERCENT, REFUEL_PRICE_PER_UNIT } from "./settings";
import {
  acceptJob,
  checkJob,
  emergencyRefuel,
  rangeForFuel,
  reachOf,
  tripFuelCost,
  isStuck,
  refuel,
  settleArrival,
  travelProgress,
  tripSeconds,
  withBonuses,
  withoutDelivered,
  type Arrival,
  type Block,
  type Reach,
  type TravelProgress,
} from "./rules";
import { newGameState, normalizeState, type GameState } from "./state";

/** One line of the mission board. */
export interface BoardEntry {
  /** The job. Its `reward` is what you will really be paid (rank and outpost bonuses included). */
  job: Job;
  /** The reward before bonuses. */
  baseReward: number;
  /** Total bonus in percent (rank + outpost); 0 = none. */
  bonusPercent: number;
  fuelNeeded: number;
  tripSeconds: number;
  /** Null = you can take it. Otherwise the plain reason it is blocked. */
  block: Block | null;
  /** Fuel only: "now" (enough fuel), "refuel" (fits the tank, buy fuel first), "never" (more than a full tank of this ship). */
  reach: Reach;
  /** A plain sentence about the fuel for the card ("Too far for this ship: needs 80 fuel, the tank holds 60."). */
  reachText: string;
}

/** How many cards on the board you can take now, after refuelling, or never with this ship (stage G4). */
export interface BoardSummary {
  total: number;
  doNow: number;
  afterRefuel: number;
  never: number;
  /** Plain text for the board screen when no card can be taken now or after refuelling; null when something can. */
  message: string | null;
}

/** Where you are and what your ship can reach from here (stage G4). */
export interface PlaceInfo {
  systemId: number;
  systemName: string;
  /** The dock id, or the planet id where you float. */
  placeId: string;
  isDocked: boolean;
  /** The longest trip (light years) a FULL tank allows. */
  rangeLy: number;
  /** The longest trip with the fuel you have now. */
  fuelRangeLy: number;
  /** The nearest dock outside your own star system, or null if the galaxy has none near. */
  nearestOtherDock: { dockId: string; name: string; systemId: number; distanceLy: number } | null;
  /** True when the nearest other dock is farther than a full tank can fly. */
  isRemote: boolean;
  remoteMessage: string | null;
}

/** One row of MY PLACES (stage NAV-1). One row per place, with every kind that applies. */
export interface Place {
  /** A dock id, or a star system number as digits. The key for star/unstar and for planning a route. */
  id: string;
  kinds: PlaceKind[];
  name: string;
  systemId: number;
  systemName: string;
  dockId: string | null;
  /** From the ship now, one decimal (0 = here). */
  distanceLy: number;
  fuelNeeded: number;
  reach: Reach;
  reachText: string;
  starred: boolean;
  isHere: boolean;
}

/** One hop of the flight plan (stage NAV-1). Every hop lands at a dock. */
export interface RouteHop {
  /** 1-based. */
  index: number;
  dockId: string;
  dockName: string;
  systemId: number;
  systemName: string;
  /** From the previous stop (the first hop: from where the ship is). Never more than one full tank flies. */
  distanceLy: number;
  fuelNeeded: number;
  /** True when the fuel on board is not enough for this hop: refuel at the stop you are leaving first. */
  refuelBefore: boolean;
  /** Estimated cost of that refuel (a full tank, at the price of the stop you leave; cheaper where you own an outpost). 0 when not needed. */
  refuelCredits: number;
}

export interface RoutePlan {
  status: "ok" | "here" | "too-far-no-docks" | "stuck" | "no-such-place";
  target: { id: string; name: string; systemId: number } | null;
  /** At most 20 (the next 20); empty unless status is "ok". */
  hops: RouteHop[];
  /** True when the plan shows only the next 20 hops of the whole way. */
  moreHops: boolean;
  /** About how many hops the whole way takes (the shown hops when the plan is complete). */
  hopsTotalEstimate: number;
  totalLy: number;
  totalFuel: number;
  totalRefuelCredits: number;
  /** The longest hop of this plan: one full tank minus the 1 fuel strand reserve, in whole light years (1 ly less than getPlaceInfo().rangeLy for the Crate Expectations). */
  rangeLy: number;
  closestLy: number | null;
  gapLy: number | null;
  message: string | null;
}

export type GameListener = () => void;

/** What the shipyard-style screen needs to show an outpost for sale. */
export interface OutpostOffer {
  dockId: string;
  dockName: string;
  systemName: string;
  /** False for stations (not for sale). */
  isOutpost: boolean;
  owned: boolean;
  /** Whole credits, or null for a station. */
  price: number | null;
  canBuy: boolean;
  /** Why it cannot be bought ("" when it can). */
  reason: string;
  /** What owning an outpost gives you in its star system. */
  perks: { fuelDiscountPercent: number; deliveryBonusPercent: number };
}

export interface OwnedOutpost {
  dockId: string;
  dockName: string;
  systemId: number;
  systemName: string;
}

/** What a free trip to a place would cost and give, or the plain reason it cannot be made. */
export type FreeTravelCheck =
  | {
      ok: true;
      targetId: string;
      targetName: string;
      /** True for a dock, false for a planet without a dock. */
      isDock: boolean;
      distanceLy: number;
      fuelNeeded: number;
      /** Fuel left on arrival. */
      fuelLeft: number;
      seconds: number;
      /** What exploring this star system would pay now (0 if you have been there). */
      discoveryCredits: number;
      /** True if you have never been to this star system. */
      newSystem: boolean;
    }
  | { ok: false; reason: string };

export class Game {
  state: GameState;
  /** The last delivery, shown as a funny debrief until the next job is accepted. */
  lastArrival: Arrival | null = null;
  /** The last free trip that ended (a funny line, discovery credits). Cleared when a trip or job starts. */
  lastFreeArrival: FreeArrival | null = null;
  private listeners: GameListener[] = [];
  /** Remembers the nearest-systems lists of the last few positions (the same position again costs almost nothing). */
  private readonly near: NearCache;

  constructor(
    readonly seed: Seed,
    startDockId: string,
    readonly clock: GameClock,
    startShipId?: string,
  ) {
    this.state = newGameState(startDockId, startShipId);
    this.near = new NearCache(seed);
  }

  /**
   * NEW GAME with a chosen first ship (stage S2): replaces the whole state with a fresh game at `dockId`
   * (default: where you are) flying one of STARTER_SHIP_CHOICES, free, full tank. Refuses anything else.
   * Only for starting over: the screens call it right after the player chose, never on a loaded game.
   */
  startNewGame(shipId: string, dockId: string = this.state.currentDockId): { ok: true } | { ok: false; reason: string } {
    if (!STARTER_SHIP_CHOICES.includes(shipId)) return { ok: false, reason: "You can start with Crate Expectations, Eggspress or Pocket Rocket." };
    this.state = newGameState(dockId, shipId);
    this.lastArrival = null;
    this.lastFreeArrival = null;
    this.changed();
    return { ok: true };
  }

  subscribe(fn: GameListener): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  private changed(): void {
    for (const fn of this.listeners.slice()) fn();
  }

  /** The time slot (whole game hour) right now. */
  currentSlot(): number {
    return slotOf(this.clock.now());
  }

  /** The plain jobs on this dock's board right now, without jobs you already delivered this board period. */
  private boardJobs(): Job[] {
    return withoutDelivered(this.state, getJobBoard(this.seed, this.state.currentDockId, this.currentSlot()) ?? []);
  }

  /** The mission board of the dock you are at. Empty while you are flying. */
  getBoard(): BoardEntry[] {
    if (isFlying(this.state) || this.state.spacePlanetId !== null) return [];
    const jobs = this.boardJobs();
    return jobs.map((plain) => {
      // Bonuses are added here, so the card shows exactly what the arrival will pay.
      const { job, baseReward, bonusPercent } = withBonuses(this.state, plain);
      const fuel = reachOf(this.state, job.totalDistance);
      return {
        job,
        baseReward,
        bonusPercent,
        fuelNeeded: fuel.fuelNeeded,
        tripSeconds: tripSeconds(job.totalDistance),
        block: checkJob(this.state, plain),
        reach: fuel.reach,
        reachText: fuel.text,
      };
    });
  }

  /** Counts of what you can take (now, after refuelling, never) and the text to show when nothing can be taken. */
  getBoardSummary(): BoardSummary {
    const board = this.getBoard();
    const doNow = board.filter((e) => e.block === null).length;
    const afterRefuel = board.filter((e) => e.block !== null && e.reach === "refuel" && e.block.code === "not-enough-fuel").length;
    const never = board.filter((e) => e.reach === "never").length;
    let message: string | null = null;
    if (doNow + afterRefuel === 0 && !isFlying(this.state) && this.state.spacePlanetId === null) {
      const info = this.getPlaceInfo();
      if (board.length === 0) message = "There are no jobs on this board right now.";
      else if (never === board.length) message = info.remoteMessage ?? "Every job here is too far for this ship.";
      else message = "No job here fits your ship right now (cargo, cabin, rank or tank).";
    }
    return { total: board.length, doNow, afterRefuel, never, message };
  }

  /** The star system, range and nearest other dock of the place you are at. */
  getPlaceInfo(): PlaceInfo {
    const systemId = this.currentSystemId();
    const placeId = currentPlaceId(this.state);
    const rangeLy = rangeForFuel(this.state, shipStats(this.state).fuelTankSize);
    const fuelRangeLy = rangeForFuel(this.state, this.state.fuel);
    const position = getSite(this.seed, systemId)?.position;
    let nearestOtherDock: PlaceInfo["nearestOtherDock"] = null;
    let sameSystemDocks = 0; // other docks in THIS system (0 ly away); their jobs are just as far (6h text fix)
    if (position) {
      const around = this.near.docks(position, 6);
      sameSystemDocks = around.filter((d) => d.systemId === systemId && d.dockId !== placeId).length;
      const other = around.find((d) => d.systemId !== systemId);
      if (other) nearestOtherDock = { dockId: other.dockId, name: this.placeName(other.dockId), systemId: other.systemId, distanceLy: Math.round(other.distance * 10) / 10 };
    }
    const isRemote = nearestOtherDock !== null && nearestOtherDock.distanceLy > rangeLy;
    return {
      systemId,
      systemName: this.currentSystemName(),
      placeId,
      isDocked: !isFlying(this.state) && this.state.spacePlanetId === null,
      rangeLy,
      fuelRangeLy,
      nearestOtherDock,
      isRemote,
      remoteMessage: isRemote && nearestOtherDock
        ? `Nothing here is within reach of this ship.${sameSystemDocks > 0 ? " The other docks in this system are just as far from everything." : ""} The nearest dock in another system is ${nearestOtherDock.distanceLy} ly away; a full tank takes you ${rangeLy} ly.`
        : null,
    };
  }

  // ------------------------------------------------------------ MY PLACES (NAV-1)

  /** The dock a place id leads to, with its star system: a dock id, or a system number (its first dock). Null if it does not exist. */
  private resolvePlace(id: string): { dockId: string | null; systemId: number; name: string } | null {
    if (id.includes("/")) {
      const dock = getDock(this.seed, id);
      return dock ? { dockId: dock.id, systemId: dock.systemId, name: dock.name } : null;
    }
    if (!/^\d{1,12}$/.test(id)) return null;
    const systemId = Number(id);
    const system = getSystem(this.seed, systemId);
    if (!system) return null;
    const dock = getDocksOfSystem(this.seed, systemId)[0];
    return { dockId: dock ? dock.id : null, systemId, name: dock ? dock.name : system.name };
  }

  /** The places: start dock, outposts, starred, then the last docks (newest first). One row per place, never twice. */
  getPlaces(): Place[] {
    const start = startDockOf(this.seed).id;
    const here = this.state.spacePlanetId === null && !isFlying(this.state) ? this.state.currentDockId : null;
    const kinds = new Map<string, PlaceKind[]>();
    const add = (id: string, kind: PlaceKind): void => {
      const list = kinds.get(id) ?? [];
      if (!list.includes(kind)) list.push(kind);
      kinds.set(id, list);
    };
    add(start, "start");
    for (const id of this.state.ownedOutposts) add(id, "outpost");
    for (const id of this.state.starredPlaces) add(id, "starred");
    const recent = here !== null && !this.state.recentDocks.includes(here) ? [here, ...this.state.recentDocks] : this.state.recentDocks;
    for (const id of recent.slice(0, 10)) add(id, "recent");
    const fromSystem = this.currentSystemId();
    const rows: Place[] = [];
    for (const [id, k] of kinds) {
      const found = this.resolvePlace(id);
      if (!found) continue; // an id that does not exist in this universe is skipped
      const ly = distanceBetweenSystems(this.seed, fromSystem, found.systemId);
      if (ly === null) continue;
      const r = reachOf(this.state, ly);
      rows.push({
        id,
        kinds: k,
        name: found.name,
        systemId: found.systemId,
        systemName: getSystem(this.seed, found.systemId)?.name ?? "?",
        dockId: found.dockId,
        distanceLy: Math.round(ly * 10) / 10,
        fuelNeeded: r.fuelNeeded,
        reach: r.reach,
        reachText: r.text,
        starred: this.state.starredPlaces.includes(id),
        isHere: found.dockId !== null && found.dockId === here,
      });
    }
    const order: PlaceKind[] = ["start", "outpost", "starred", "recent"];
    const rank = (p: Place): number => Math.min(...p.kinds.map((x) => order.indexOf(x)));
    const position = new Map(rows.map((p, i) => [p.id, i]));
    return rows.sort((a, b) => rank(a) - rank(b) || (a.kinds.includes("recent") && b.kinds.includes("recent") ? (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0) : 0));
  }

  isStarred(id: string): boolean {
    return this.state.starredPlaces.includes(id);
  }

  /** Star a dock or star system. The 31st returns { ok: false, full: true, reason } so the screen can ask the player to remove one. */
  starPlace(id: string): { ok: true } | { ok: false; reason: string; full?: true } {
    if (this.resolvePlace(id) === null) return { ok: false, reason: "There is no such place." };
    const r = addStar(this.state.starredPlaces, id);
    if (!r.ok) return r;
    if (r.list.length !== this.state.starredPlaces.length) {
      this.state = { ...this.state, starredPlaces: r.list };
      this.changed();
    }
    return { ok: true };
  }

  unstarPlace(id: string): { ok: true } | { ok: false; reason: string } {
    const r = removeStar(this.state.starredPlaces, id);
    if (!r.ok) return r;
    this.state = { ...this.state, starredPlaces: r.list };
    this.changed();
    return { ok: true };
  }

  // ------------------------------------------------------------ the hopping flight plan (NAV-1)

  /**
   * A plan to a place (a dock id, or a star system number as digits): hops that land at docks, each one within a FULL tank of this ship.
   * Changes nothing in the game. Ask again after every arrival. The player flies a hop with freeTravel(hop.dockId).
   */
  planRoute(targetId: string): RoutePlan {
    // Strand protection: after a hop at least the reserve (1 fuel) must be left, so a hop may use the tank minus that reserve.
    const reserve = tripFuelCost(this.state, 0);
    const rangeLy = rangeForFuel(this.state, Math.max(0, shipStats(this.state).fuelTankSize - reserve));
    const empty = (status: RoutePlan["status"], target: RoutePlan["target"], message: string, extra: Partial<RoutePlan> = {}): RoutePlan => ({
      status, target, hops: [], moreHops: false, hopsTotalEstimate: 0, totalLy: 0, totalFuel: 0, totalRefuelCredits: 0, rangeLy, closestLy: null, gapLy: null, message, ...extra,
    });
    const found = this.resolvePlace(targetId);
    if (!found || found.dockId === null) return empty("no-such-place", null, "There is no such place.");
    const target = { id: targetId, name: found.name, systemId: found.systemId };
    const fromSystemId = this.currentSystemId();
    const from = getSite(this.seed, fromSystemId)?.position;
    const to = getSite(this.seed, found.systemId)?.position;
    if (!from || !to) return empty("no-such-place", null, "There is no such place.");
    if (found.systemId === fromSystemId) return empty("here", target, "You are already in that star system. Fly there directly.");
    const answer = planHops({ seed: this.seed, from, fromSystemId, to, toSystemId: found.systemId, toDockId: found.dockId, rangeLy, maxHops: MAX_PLAN_HOPS });
    if (answer.status === "here") return empty("here", target, "You are already in that star system. Fly there directly.");
    if (answer.status === "no-docks-in-reach" || (answer.status === "stuck" && answer.hops.length === 0 && rangeLy < 1)) {
      return empty("too-far-no-docks", target, `No dock lies within one tank of here (${rangeLy} ly). A flight plan is not possible from this place.`, { closestLy: answer.closestLy, gapLy: answer.gapLy });
    }
    const tank = shipStats(this.state).fuelTankSize;
    let fuel = this.state.fuel;
    let previousSystem = fromSystemId;
    let departDock = this.state.currentDockId;
    const hops: RouteHop[] = [];
    let totalLy = 0;
    let totalFuel = 0;
    let totalCredits = 0;
    answer.hops.forEach((h, i) => {
      const ly = distanceBetweenSystems(this.seed, previousSystem, h.systemId) ?? 0;
      const need = tripFuelCost(this.state, ly);
      const refuelBefore = fuel - need < reserve;
      let credits = 0;
      if (refuelBefore) {
        const price = (REFUEL_PRICE_PER_UNIT * (100 - fuelDiscountPercentAt(this.state, departDock))) / 100;
        credits = Math.round((tank - fuel) * price);
        fuel = tank;
      }
      fuel -= need;
      hops.push({
        index: i + 1,
        dockId: h.dockId,
        dockName: this.placeName(h.dockId),
        systemId: h.systemId,
        systemName: getSystem(this.seed, h.systemId)?.name ?? "?",
        distanceLy: Math.round(ly * 10) / 10,
        fuelNeeded: need,
        refuelBefore,
        refuelCredits: credits,
      });
      totalLy += ly;
      totalFuel += need;
      totalCredits += credits;
      previousSystem = h.systemId;
      departDock = h.dockId;
    });
    if (answer.status === "stuck") {
      return empty("stuck", target, `The way is blocked: the closest this ship can get is ${Math.round((answer.closestLy ?? 0) * 10) / 10} ly from the target${answer.gapLy !== null ? `, with an empty gap of ${answer.gapLy} ly beyond one tank (${rangeLy} ly)` : ""}.`, { closestLy: answer.closestLy, gapLy: answer.gapLy });
    }
    const avg = hops.length > 0 ? totalLy / hops.length : 1;
    const estimate = answer.truncated ? hops.length + Math.ceil(answer.remainingLy / Math.max(avg, 1)) : hops.length;
    let message: string | null = null;
    if (answer.truncated) message = `The plan shows the next ${hops.length} hops of about ${estimate}. Ask again after you arrive.`;
    if (this.state.spacePlanetId !== null && hops[0]?.refuelBefore) message = "You float in space: you cannot refuel here. Fly to a dock first, or use the emergency fuel." + (message ? ` ${message}` : "");
    return {
      status: "ok",
      target,
      hops,
      moreHops: answer.truncated,
      hopsTotalEstimate: estimate,
      totalLy: Math.round(totalLy * 10) / 10,
      totalFuel,
      totalRefuelCredits: totalCredits,
      rangeLy,
      closestLy: null,
      gapLy: null,
      message,
    };
  }

  /** The first hop of the plan to this place, or null (no plan, or you are already there). */
  nextHop(targetId: string): RouteHop | null {
    return this.planRoute(targetId).hops[0] ?? null;
  }

  /** Remembers the dock you just docked at (newest first). */
  private rememberDock(): void {
    if (this.state.spacePlanetId !== null || isFlying(this.state)) return;
    this.state = { ...this.state, recentDocks: pushRecentDock(this.state.recentDocks, this.state.currentDockId) };
  }

  /** The nearest `count` star systems around the place you are at, nearest first (your own system first, distance 0). A count, never a radius. */
  nearbySystems(count = 40): NearSystem[] {
    const position = getSite(this.seed, this.currentSystemId())?.position;
    return position ? this.near.systems(position, count) : [];
  }

  /** The nearest `count` docks around the place you are at, nearest first. */
  nearbyDocks(count = 12): NearDock[] {
    const position = getSite(this.seed, this.currentSystemId())?.position;
    return position ? [...this.near.docks(position, count)] : [];
  }

  /** Accept a job from the current board by its id. */
  accept(jobId: string): { ok: true } | { ok: false; block: Block } {
    if (this.state.currentJob) {
      return { ok: false, block: { code: "busy", text: "You already have a job. Finish it first." } };
    }
    const away = this.whyNotDocked();
    if (away !== null) return { ok: false, block: { code: this.state.freeTrip ? "busy" : "wrong-dock", text: away } };
    const plain = this.boardJobs().find((j) => j.id === jobId);
    if (!plain) return { ok: false, block: { code: "wrong-dock", text: "That job is no longer on the board." } };
    // Check the job WITHOUT bonuses (the same check the board shows), so your own rank or outpost bonus can never
    // push a job over a rank limit (bug 6b-1). The job you carry keeps the bonus pay, which is paid on arrival.
    const result = acceptJob(this.state, plain, this.clock.now());
    if (!result.ok) return result;
    this.state = { ...result.state, currentJob: withBonuses(this.state, plain).job };
    this.lastArrival = null;
    this.lastFreeArrival = null;
    this.changed();
    return { ok: true };
  }

  /** Buy fuel. Returns the reason text if nothing was bought. */
  refuel(): { ok: true } | { ok: false; reason: string } {
    const away = this.whyNotDocked();
    if (away !== null) return { ok: false, reason: away };
    const result = refuel(this.state);
    if (!result.ok) return result;
    this.state = result.state;
    this.changed();
    return { ok: true };
  }

  /** Is the player stuck (no job takeable even after spending all credits on fuel, because of fuel)? */
  isStuck(): boolean {
    if (isFlying(this.state)) return false;
    if (this.state.spacePlanetId !== null) return isStuckInSpace(this.state, this.nearestDockLy(this.currentSystemId()));
    return isStuck(this.state, this.boardJobs());
  }

  /** Free fuel. Works only when stuck. Returns the funny line, or the reason it did not work. */
  emergencyRefuel(): { ok: true; units: number; line: string } | { ok: false; reason: string } {
    if (isFlying(this.state)) return { ok: false, reason: "You can only do this while docked or floating at a planet." };
    const result =
      this.state.spacePlanetId !== null
        ? emergencyRefuelInSpace(this.state, this.nearestDockLy(this.currentSystemId()))
        : emergencyRefuel(this.state, this.boardJobs());
    if (!result.ok) return result;
    this.state = result.state;
    this.changed();
    return { ok: true, units: result.units, line: result.line };
  }

  /** The shipyard list: each ship with owned, active, canBuy and the reason it cannot be bought. */
  getShipCatalog(): ShipCatalogEntry[] {
    return shipCatalog(this.state);
  }

  /** Buy a ship (any dock, not in flight). Does not switch to it. */
  buyShip(id: string): { ok: true } | { ok: false; reason: string } {
    const away = this.whyNotDocked();
    if (away !== null) return { ok: false, reason: away };
    const result = buyShip(this.state, id);
    if (!result.ok) return result;
    this.state = result.state;
    this.changed();
    return { ok: true };
  }

  /** Switch the active ship (free, docked only). */
  switchShip(id: string): { ok: true } | { ok: false; reason: string } {
    const result = switchShip(this.state, id);
    if (!result.ok) return result;
    this.state = result.state;
    this.changed();
    return { ok: true };
  }

  // ------------------------------------------------------------ ship upgrades (4d)

  /** The real numbers of a ship you own (default: the active ship): cargo, cabin, tank, fuel burn, comfort bonus. */
  getShipStats(shipId?: string): ShipStats {
    return shipStats(this.state, shipId ?? this.state.shipId);
  }

  /** The four upgrade rows (level, price of the next level, what it does, can you buy it, why not) for a ship (default: active). */
  getUpgradeOffers(shipId?: string): UpgradeOffer[] {
    return upgradeOffers(this.state, shipId ?? this.state.shipId);
  }

  /** Buy the next level of one track ("tank", "hold", "engines" or "comfort") of a ship you own. Any dock, not in flight. */
  // ------------------------------------------------------------ paint jobs (4g)

  /** The paint jobs of a ship (ids, owned, worn, price, can buy, why not). Names and pictures come from the render list. */
  getLiveryCatalog(shipId: string): LiveryRow[] {
    return liveryCatalog(this.state, shipId).map((row) => ({ ...row, reason: this.namedSpaceReason(row.reason) }));
  }

  /** The plain "no dock here" text names "this planet"; swap in the real planet's name (the same funny line). */
  private namedSpaceReason(reason: string): string {
    const generic = notDockedReason(this.state);
    return generic !== null && reason === generic ? (this.whyNotDocked() ?? reason) : reason;
  }

  /** The paint job a ship wears ("standard" by default). */
  currentLivery(shipId: string): string {
    return currentLivery(this.state, shipId);
  }

  /** Buy a paint job for any ship you own. Docked only; it does not put it on (call setLivery). */
  buyLivery(shipId: string, liveryId: string): { ok: true; price: number } | { ok: false; reason: string } {
    const result = buyLivery(this.state, shipId, liveryId);
    if (!result.ok) return { ok: false, reason: this.namedSpaceReason(result.reason) };
    this.state = result.state;
    this.changed();
    return { ok: true, price: result.price };
  }

  /** Put on a paint job you own (free). Not during a flight. */
  setLivery(shipId: string, liveryId: string): { ok: true } | { ok: false; reason: string } {
    const result = setLivery(this.state, shipId, liveryId);
    if (!result.ok) return result;
    this.state = result.state;
    this.changed();
    return { ok: true };
  }

  buyUpgrade(shipId: string, track: string): { ok: true; price: number; level: number; line: string } | { ok: false; reason: string } {
    const away = this.whyNotDocked();
    if (away !== null) return { ok: false, reason: away };
    const result = buyUpgrade(this.state, shipId, track);
    if (!result.ok) return result;
    this.state = result.state;
    const offerName = upgradeOffers(this.state, shipId).find((o) => o.track === track)?.name ?? "Upgrade";
    const line = (UPGRADE_LINES[hashString(`${shipId}|${track}|${result.level}`) % UPGRADE_LINES.length] ?? "Upgrade fitted.")
      .split("{ship}").join(getShip(shipId).name)
      .split("{upgrade}").join(offerName)
      .split("{level}").join(String(result.level));
    this.changed();
    return { ok: true, price: result.price, level: result.level, line };
  }

  // ------------------------------------------------------------ ranks and outposts (4c)

  /** The three ranks (cargo, passengers, tours): rank, name, progress to the next, bonus, biggest job allowed. */
  getRanks(): RankInfo[] {
    return rankInfos(this.state.completedJobs);
  }

  private dockFacts(dockId: string): DockFacts | null {
    const dock = getDock(this.seed, dockId);
    return dock ? { id: dock.id, kind: dock.kind, outpostPrice: dock.outpostPrice } : null;
  }

  /** The perks that count at a dock: cheaper fuel there, and bonus pay for jobs that end there. */
  getPerks(dockId: string = this.state.currentDockId): { fuelDiscountPercent: number; deliveryBonusPercent: number } {
    return {
      fuelDiscountPercent: fuelDiscountPercentAt(this.state, dockId),
      deliveryBonusPercent: deliveryBonusPercentAt(this.state, dockId),
    };
  }

  /** What buying this dock's outpost looks like: price, whether you can, and why not. */
  getOutpostOffer(dockId: string): OutpostOffer {
    const dock = getDock(this.seed, dockId);
    const facts = this.dockFacts(dockId);
    if (!dock || !facts) {
      return { dockId, dockName: "Unknown dock", systemName: "?", isOutpost: false, owned: false, price: null, canBuy: false, reason: "There is no such dock.", perks: { fuelDiscountPercent: 0, deliveryBonusPercent: 0 } };
    }
    const price = outpostPrice(facts);
    const reason = outpostBlock(this.state, facts);
    return {
      dockId,
      dockName: dock.name,
      systemName: getSystem(this.seed, dock.systemId)?.name ?? "?",
      isOutpost: dock.kind === "OUTPOST",
      owned: ownsOutpost(this.state, dockId),
      price,
      canBuy: reason === "",
      reason,
      // What you would get from owning an outpost in this system (the same for every outpost).
      perks: { fuelDiscountPercent: OUTPOST_FUEL_DISCOUNT_PERCENT, deliveryBonusPercent: OUTPOST_DELIVERY_BONUS_PERCENT },
    };
  }

  /** Buy the outpost at a dock (you must be docked there). Returns the funny line, or the reason it failed. */
  buyOutpost(dockId: string): { ok: true; price: number; line: string } | { ok: false; reason: string } {
    const facts = this.dockFacts(dockId);
    if (!facts) return { ok: false, reason: "There is no such dock." };
    const away = this.whyNotDocked();
    if (away !== null) return { ok: false, reason: away };
    const result = buyOutpost(this.state, facts);
    if (!result.ok) return result;
    this.state = result.state;
    const name = getDock(this.seed, dockId)?.name ?? "The outpost";
    const line = (OUTPOST_LINES[hashString(dockId) % OUTPOST_LINES.length] ?? "It is yours.")
      .split("{name}").join(name)
      .split("{price}").join(String(result.price));
    this.changed();
    return { ok: true, price: result.price, line };
  }

  /** The outposts you own, in the order you bought them. */
  getOwnedOutposts(): OwnedOutpost[] {
    return this.state.ownedOutposts.map((dockId) => {
      const dock = getDock(this.seed, dockId);
      const systemId = dock?.systemId ?? systemOfDock(dockId);
      return { dockId, dockName: dock?.name ?? "Unknown dock", systemId, systemName: getSystem(this.seed, systemId)?.name ?? "?" };
    });
  }

  // ------------------------------------------------------------ free travel and exploring (4f)

  /** The name of a dock or planet ("the place" if it does not exist). */
  placeName(id: string): string {
    return getDock(this.seed, id)?.name ?? getPlanet(this.seed, id)?.name ?? "the place";
  }

  /** The funny reason you cannot do dock things (jobs, buying, refuelling) right now, or null when you are docked. */
  whyNotDocked(): string | null {
    if (isFlying(this.state)) return null; // the flight messages come from the rules themselves
    const id = this.state.spacePlanetId;
    return notDockedReason(this.state, id === null ? "this planet" : this.placeName(id));
  }

  /** Light years from a star system to the nearest dock (0: every star system has at least one dock). */
  private nearestDockLy(systemId: number): number {
    if (getDocksOfSystem(this.seed, systemId).length > 0) return 0;
    const here = getSite(this.seed, systemId);
    if (!here) return 0;
    const nearest = this.near.docks(here.position, 1)[0];
    return nearest ? nearest.distance : 0;
  }

  /** Everything the trip needs (where from and to, how far, how far to the nearest dock), or the reason it cannot be made. */
  private tripFactsTo(targetId: string): { ok: true; trip: TripFacts; targetName: string; isDock: boolean; targetSystemId: number } | { ok: false; reason: string } {
    const planet = getPlanet(this.seed, targetId);
    if (!planet) return { ok: false, reason: "There is no such place." };
    const fromId = currentPlaceId(this.state);
    const distanceLy = distanceBetweenSystems(this.seed, this.currentSystemId(), planet.systemId);
    if (distanceLy === null) return { ok: false, reason: "There is no such place." };
    return {
      ok: true,
      trip: { fromId, toId: targetId, distanceLy, nearestDockLy: this.nearestDockLy(planet.systemId) },
      targetName: this.placeName(targetId),
      isDock: getDock(this.seed, targetId) !== null,
      targetSystemId: planet.systemId,
    };
  }

  /** Could you fly to this dock or planet now (no job)? Gives the fuel numbers and what exploring would pay, or the reason not. */
  canFreeTravel(targetId: string): FreeTravelCheck {
    const facts = this.tripFactsTo(targetId);
    if (!facts.ok) return facts;
    const block = checkFreeTravel(this.state, facts.trip);
    if (block) return { ok: false, reason: block.text };
    const fuelNeeded = tripFuelCost(this.state, facts.trip.distanceLy);
    const newSystem = !hasExploredSystem(this.state.explored, facts.targetSystemId);
    const rankBonus = EXPLORER_DISCOVERY_BONUS_PERCENT[explorerInfo(this.state.explored).rankIndex];
    return {
      ok: true,
      targetId,
      targetName: facts.targetName,
      isDock: facts.isDock,
      distanceLy: facts.trip.distanceLy,
      fuelNeeded,
      fuelLeft: this.state.fuel - fuelNeeded,
      seconds: tripSeconds(facts.trip.distanceLy),
      discoveryCredits: newSystem ? Math.round(discoveryBase(this.seed, facts.targetSystemId) * (1 + rankBonus / 100)) : 0,
      newSystem,
    };
  }

  /** Fly to a dock or a planet without a dock, with no job. Costs fuel only. */
  freeTravel(targetId: string): { ok: true; fuelUsed: number; seconds: number } | { ok: false; reason: string } {
    const facts = this.tripFactsTo(targetId);
    if (!facts.ok) return facts;
    const result = startFreeTravel(this.state, facts.trip, this.clock.now());
    if (!result.ok) return result;
    this.state = result.state;
    this.lastArrival = null;
    this.lastFreeArrival = null;
    this.changed();
    return { ok: true, fuelUsed: result.fuelUsed, seconds: result.seconds };
  }

  /** The Explorer rank: star systems explored, planets arrived at, discoveries, rank, progress, discovery bonus. */
  getExplorer(): ExplorerInfo {
    return explorerInfo(this.state.explored);
  }

  /** Replace the state with saved data (old saves without ownedShips get sensible defaults). */
  loadState(raw: Partial<GameState> & { currentDockId: string }): void {
    const state = normalizeState(raw);
    // Keep only outposts that really exist in this universe (a save for another seed must not bring fake ones).
    const real = state.ownedOutposts.filter((id) => getDock(this.seed, id)?.kind === "OUTPOST");
    const prices: Record<string, number> = {};
    for (const id of real) {
      const paid = state.outpostPrices[id];
      if (paid !== undefined) prices[id] = paid;
    }
    let loaded: GameState = {
      ...state,
      ownedOutposts: real,
      outpostPrices: prices,
      outpostCount: real.length,
      recentDocks: state.recentDocks.filter((id) => getDock(this.seed, id) !== null),
      starredPlaces: state.starredPlaces.filter((id) => this.resolvePlace(id) !== null),
    };
    // A place that does not exist in this universe cannot be where you float or fly to: you stay docked at the last dock.
    if (typeof loaded.spacePlanetId === "string" && (getPlanet(this.seed, loaded.spacePlanetId) === null || getDock(this.seed, loaded.spacePlanetId) !== null)) {
      loaded = { ...loaded, spacePlanetId: null };
    }
    if (loaded.freeTrip && getPlanet(this.seed, loaded.freeTrip.toId) === null) {
      loaded = { ...loaded, freeTrip: null, travelStartMs: null, travelEndMs: null };
    }
    this.state = loaded;
    this.lastArrival = null;
    this.lastFreeArrival = null;
    this.changed();
  }

  /** Checks the clock. If the trip is over: pays, moves, clears the job. Returns the arrival (or null). */
  update(): Arrival | null {
    if (this.state.freeTrip) {
      const free = settleFreeArrival(
        this.state,
        this.clock.now(),
        (id) => getDock(this.seed, id) !== null,
        (id) => this.placeName(id),
        (systemId) => discoveryBase(this.seed, systemId),
      );
      if (free.arrival) {
        this.state = free.state;
        this.rememberDock();
        this.lastFreeArrival = free.arrival;
        this.changed();
      }
      return null;
    }
    const { state, arrival } = settleArrival(
      this.state,
      this.clock.now(),
      (id) => getDock(this.seed, id)?.name ?? "the dock",
      (systemId) => discoveryBase(this.seed, systemId),
    );
    if (!arrival) return null;
    this.state = state;
    this.rememberDock();
    this.lastArrival = arrival;
    this.changed();
    return arrival;
  }

  /** How far the current trip is (for "arrives in..." and for a progress bar). Null if not flying. */
  progress(): TravelProgress | null {
    return travelProgress(this.state, this.clock.now());
  }

  /** The system id of the place you are at: your dock, or the planet you float at. */
  currentSystemId(): number {
    const placeId = currentPlaceId(this.state);
    return getDock(this.seed, placeId)?.systemId ?? parsePlanetId(placeId)?.systemId ?? systemOfDock(placeId);
  }

  currentSystemName(): string {
    return getSystem(this.seed, this.currentSystemId())?.name ?? "?";
  }
}
