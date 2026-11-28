// SHIP BALANCE SIMULATOR (stage S2d, test-only, never shipped in the game).
// Flies ONE starter ship (no buying, no upgrades) on the REAL job board from a chosen dock for N game hours at speed 1.
// Greedy: always takes the job with the best (reward - fuel cost) per minute that the ship can take (buying fuel when needed).
// Same seed + same dock + same ship = same output.
// Run:  npx tsx tests/sim/ship-sim.ts [hours]

import { Game, SHIP_ORDER, createClock, getShip, type BoardEntry } from "../../src/game";
import { simulateExplorer } from "./explorer-sim";
import { START_POINT, docksOf, nearestSystems, startDockOf, type Seed } from "../../src/universe";
import { JOB_BOARD_REFRESH_SLOTS } from "../../src/universe/settings";

const HOUR = 3_600_000;
const MIN = 60_000;
const THINK_MS = 30_000;

export interface ShipRun {
  ship: string;
  dock: string;
  dockLabel: string;
  seed: number;
  hours: number;
  jobs: number;
  earned: number;
  fuelSpent: number;
  avgTripMin: number;
  kinds: Record<string, number>;
  waitShare: number;
  stuck: number;
  /** Jobs the ship could take (maybe after refuelling) on the first board at the start dock. */
  firstBoardTakeable: number;
  firstBoardLines: number;
  /** Game hours until total credits earned (start 200) reach each ship's price, or null. */
  hoursToPrice: Record<string, number | null>;
}

function takeable(game: Game, e: BoardEntry): boolean {
  if (!e.block) return true;
  if (e.block.code !== "not-enough-fuel") return false;
  const tank = game.getShipStats().fuelTankSize;
  return e.fuelNeeded <= Math.min(tank, game.state.fuel + Math.floor(game.state.credits / 2));
}

export function simulateShip(seed: number, shipId: string, dockId: string, dockLabel: string, hours: number): ShipRun {
  let t = 1_000 * HOUR;
  const t0 = t;
  const end = t0 + hours * HOUR;
  const game = new Game(seed, dockId, createClock(1, () => t), shipId);
  const r: ShipRun = {
    ship: shipId, dock: dockId, dockLabel, seed, hours, jobs: 0, earned: 0, fuelSpent: 0, avgTripMin: 0,
    kinds: { TRADE: 0, PASSENGER: 0, TOUR: 0 }, waitShare: 0, stuck: 0, firstBoardTakeable: 0, firstBoardLines: 0, hoursToPrice: {},
  };
  for (const id of SHIP_ORDER) r.hoursToPrice[id] = null;
  const first = game.getBoard();
  r.firstBoardLines = first.length;
  r.firstBoardTakeable = first.filter((e) => takeable(game, e)).length;
  let tripMin = 0;
  let waitMs = 0;
  const startCredits = game.state.credits;
  const note = (): void => {
    for (const id of SHIP_ORDER) {
      if (r.hoursToPrice[id] === null && game.state.credits >= getShip(id).price) r.hoursToPrice[id] = (t - t0) / HOUR;
    }
  };
  while (t < end) {
    if (game.state.currentJob) {
      t = Math.max(t, game.state.travelEndMs ?? t);
      const a = game.update();
      if (a) {
        r.jobs++;
        r.earned += a.job.reward;
        r.kinds[a.job.kind] = (r.kinds[a.job.kind] ?? 0) + 1;
        note();
      }
      continue;
    }
    t += THINK_MS;
    let best: { e: BoardEntry; score: number } | null = null;
    for (const e of game.getBoard()) {
      if (!takeable(game, e)) continue;
      const s = (e.job.reward - e.fuelNeeded * 2) / (e.tripSeconds + 60);
      if (!best || s > best.score) best = { e, score: s };
    }
    if (best) {
      if (game.state.fuel < best.e.fuelNeeded) {
        const before = game.state.credits;
        game.refuel();
        r.fuelSpent += before - game.state.credits;
      }
      const res = game.accept(best.e.job.id);
      if (res.ok) {
        tripMin += ((game.state.travelEndMs ?? t) - t) / MIN;
        continue;
      }
    }
    if (game.isStuck()) {
      r.stuck++;
      if (game.emergencyRefuel().ok) continue;
    }
    const period = JOB_BOARD_REFRESH_SLOTS * HOUR;
    const next = (Math.floor(t / period) + 1) * period;
    waitMs += next - t;
    t = next;
  }
  void startCredits;
  r.avgTripMin = r.jobs ? tripMin / r.jobs : 0;
  r.waitShare = Math.min(1, waitMs / (hours * HOUR));
  return r;
}

/** The 3 test docks: the real start dock, plus the first OUTPOST and the first STATION found among systems 15-40 nearest to the start. */
export function testDocks(seed: Seed): { id: string; label: string }[] {
  const out = [{ id: startDockOf(seed).id, label: "start" }];
  let outpost = false;
  let station = false;
  const near = nearestSystems(seed, START_POINT, 40).slice(15);
  for (const n of near) {
    for (const d of docksOf(seed, n.system)) {
      if (d.kind === "OUTPOST" && !outpost) { outpost = true; out.push({ id: d.id, label: "far outpost" }); }
      if (d.kind === "STATION" && !station) { station = true; out.push({ id: d.id, label: "far station" }); }
    }
  }
  return out;
}

export const SEEDS = [12345, 777, 999];

if (process.argv[1] && process.argv[1].endsWith("ship-sim.ts")) {
  const hours = Number(process.argv[2] ?? 6);
  console.log(`# Ship simulation: ${hours} game hours, speed 1, greedy single-ship play, no buying; seeds ${SEEDS.join(", ")}`);
  console.log("| ship | start | cr/h | jobs/h | avg trip min | trade/pass/tour jobs | fuel spent % | waiting % | stuck | takeable at first board | h to afford Crate | h to afford Eggspress | h to afford Rocket |");
  console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const ship of SHIP_ORDER) {
    for (const label of ["start", "far outpost", "far station"]) {
      const runs = SEEDS.map((s) => {
        const d = testDocks(s).find((x) => x.label === label);
        return d ? simulateShip(s, ship, d.id, label, hours) : null;
      }).filter((x): x is ShipRun => x !== null);
      const avg = (f: (r: ShipRun) => number): number => runs.reduce((a, r) => a + f(r), 0) / runs.length;
      const h = (id: string): string => {
        const v = runs.map((r) => r.hoursToPrice[id] ?? null);
        const ok = v.filter((x): x is number => x !== null);
        return ok.length === 0 ? "never" : `${(ok.reduce((a, b) => a + b, 0) / ok.length).toFixed(1)}${ok.length < v.length ? ` (${ok.length}/${v.length})` : ""}`;
      };
      console.log(
        `| ${getShip(ship).name} | ${label} | ${avg((r) => (r.earned - r.fuelSpent) / r.hours).toFixed(0)} | ${avg((r) => r.jobs / r.hours).toFixed(2)} | ${avg((r) => r.avgTripMin).toFixed(0)} | ${avg((r) => r.kinds.TRADE ?? 0).toFixed(0)}/${avg((r) => r.kinds.PASSENGER ?? 0).toFixed(0)}/${avg((r) => r.kinds.TOUR ?? 0).toFixed(0)} | ${(100 * avg((r) => r.fuelSpent / Math.max(1, r.earned))).toFixed(0)} | ${(100 * avg((r) => r.waitShare)).toFixed(0)} | ${runs.reduce((a, r) => a + r.stuck, 0)} | ${avg((r) => r.firstBoardTakeable).toFixed(0)}/${avg((r) => r.firstBoardLines).toFixed(0)} | ${h("cargo-crate-expectations")} | ${h("passenger-eggspress")} | ${h("explorer-pocket-rocket")} |`,
      );
    }
  }
}

if (process.argv[1] && process.argv[1].endsWith("ship-sim.ts")) {
  const hours = Number(process.argv[2] ?? 6);
  console.log("\n## Free exploring (no jobs): net credits per hour = discovery pay minus fuel bought; docks-only style");
  console.log("| ship | net cr/h | discoveries/h | fuel bought per h (units) |");
  console.log("|---|---|---|---|");
  for (const ship of SHIP_ORDER) {
    const runs = SEEDS.map((s) => simulateExplorer(s, "docks", hours, ship));
    const a = (f: (r: (typeof runs)[number]) => number): number => runs.reduce((x, r) => x + f(r), 0) / runs.length;
    console.log(`| ${getShip(ship).name} | ${a((r) => (r.discoveryEarned - 2 * r.fuelBought) / hours).toFixed(0)} | ${a((r) => r.discoveries / hours).toFixed(1)} | ${a((r) => r.fuelBought / hours).toFixed(0)} |`);
  }
}
