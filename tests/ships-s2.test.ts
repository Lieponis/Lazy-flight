// Stage S2 part B (Agent 4): the 3 small new ships replace the old 3 in the game data and in saves.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  Game,
  LIVERY_IDS,
  OLD_SHIP_IDS,
  SHIPS,
  SHIP_ORDER,
  STARTER_SHIP_CHOICES,
  createClock,
  getShip,
  hasOldShipIds,
  isShipId,
  newGameState,
  normalizeState,
  ownedShipIds,
  shipCatalog,
  type GameState,
} from "../src/game";
import {
  MESSAGE_NEW_SHIPS,
  MESSAGE_REBUILT,
  OLDEST_READABLE_SAVE_VERSION,
  SAVE_KEY,
  SAVE_VERSION,
  WARN_OLD_SHIPS,
  applyImport,
  checkSaveData,
  exportSaveFile,
  inspectImport,
  loadIntoGame,
  makeSaveData,
  migrateSave,
  needsShipMove,
  planStart,
  readSave,
  type SaveData,
  type StorageLike,
} from "../src/save";
import { WORLD_SEED, startDockOf } from "../src/universe";

const START = startDockOf(WORLD_SEED).id;
const CRATE = "cargo-crate-expectations";
const EGG = "passenger-eggspress";
const ROCKET = "explorer-pocket-rocket";

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  writes = 0;
  getItem(k: string): string | null {
    return this.data.has(k) ? (this.data.get(k) as string) : null;
  }
  setItem(k: string, v: string): void {
    this.writes++;
    this.data.set(k, v);
  }
  removeItem(k: string): void {
    this.data.delete(k);
  }
}

const read = (name: string): string => {
  if (name === "export-before-s2") return readFileSync("tests/fixtures/s2/export-before-s2.txt", "utf8");
  const dir = name === "state-before-s2" ? "s2" : "old-saves";
  return readFileSync(`tests/fixtures/${dir}/${name}.json`, "utf8");
};
const fixture = (name: string): SaveData => JSON.parse(read(name)) as SaveData;

function pageLoad(storage: StorageLike) {
  const plan = planStart("", storage);
  const dock = startDockOf(plan.seed).id;
  const game = new Game(plan.seed, dock, createClock(1, () => 20_000));
  if (plan.state && plan.save) loadIntoGame(game, plan.save, plan.state, dock, Date.now());
  return { plan, game };
}
function storageWith(save: unknown): MemoryStorage {
  const s = new MemoryStorage();
  s.data.set(SAVE_KEY, typeof save === "string" ? save : JSON.stringify(save));
  s.writes = 0;
  return s;
}

describe("the three new ships (S2d rookie numbers, Andy 2026-11-28)", () => {
  it("ids, names, stats, prices and order", () => {
    expect(SHIP_ORDER).toEqual([CRATE, EGG, ROCKET]);
    expect(Object.keys(SHIPS)).toEqual([CRATE, EGG, ROCKET]);
    expect(getShip(CRATE)).toMatchObject({ name: "Crate Expectations", cargoCapacity: 6, cabinCapacity: 0, fuelTankSize: 60, price: 1600 });
    expect(getShip(EGG)).toMatchObject({ name: "Eggspress", cargoCapacity: 2, cabinCapacity: 4, fuelTankSize: 60, price: 1700 });
    expect(getShip(ROCKET)).toMatchObject({ name: "Pocket Rocket", cargoCapacity: 3, cabinCapacity: 2, fuelTankSize: 80, price: 1650 });
    for (const old of Object.keys(OLD_SHIP_IDS)) expect(isShipId(old)).toBe(false);
    expect(STARTER_SHIP_CHOICES).toEqual([CRATE, EGG, ROCKET]);
  });

  it("the paint table is the S1 paints: standard first, the starting paint is not sold twice", () => {
    expect(LIVERY_IDS[CRATE]).toEqual(["standard", "paint-b", "paint-c"]);
    expect(LIVERY_IDS[EGG]).toEqual(["standard", "paint-b"]); // standard = paint C (Mint Green, Andy's pick)
    expect(LIVERY_IDS[ROCKET]).toEqual(["standard", "paint-b", "paint-c"]); // standard = paint A (Arctic Teal, Andy's pick)
    expect(Object.keys(LIVERY_IDS).sort()).toEqual([...SHIP_ORDER].sort());
  });

  it("there is no limit on owned ships: all three can be owned, the list has no 'max' text, and any number of ids is kept", () => {
    let st: GameState = { ...newGameState(START), credits: 50_000 };
    const game = new Game(WORLD_SEED, START, createClock(1, () => 1));
    game.state = st;
    expect(game.buyShip(EGG)).toEqual({ ok: true });
    expect(game.buyShip(ROCKET)).toEqual({ ok: true });
    expect(ownedShipIds(game.state).length).toBe(3);
    for (const row of shipCatalog(game.state)) expect(row.reason).not.toMatch(/max|limit|only .* ships/i);
    st = normalizeState({ ...game.state, ownedShips: { [EGG]: { fuel: 1 }, [ROCKET]: { fuel: 1 }, extra1: { fuel: 1 }, extra2: { fuel: 1 } } as GameState["ownedShips"] });
    expect(Object.keys(st.ownedShips).sort()).toEqual([EGG, ROCKET].sort()); // unknown ids are dropped, known ones all kept
  });
});

describe("choosing the first ship of a NEW game", () => {
  for (const id of [CRATE, EGG, ROCKET]) {
    it(`${id}: free, full tank, 200 credits, nothing else owned, paint standard`, () => {
      const st = newGameState(START, id);
      expect(st.shipId).toBe(id);
      expect(st.fuel).toBe(getShip(id).fuelTankSize);
      expect(st.credits).toBe(200);
      expect(st.ownedShips).toEqual({});
      const game = new Game(WORLD_SEED, START, createClock(1, () => 1), id);
      expect(game.state.shipId).toBe(id);
      expect(game.currentLivery(id)).toBe("standard");
      expect(game.getBoard().length).toBe(6);
      // the other two cost their price
      for (const other of SHIP_ORDER.filter((x) => x !== id)) expect(game.getShipCatalog().find((r) => r.ship.id === other)?.reason).toContain(`Costs ${getShip(other).price} credits`);
      expect(game.getShipCatalog().find((r) => r.ship.id === id)?.reason).toBe("You already own this ship.");
    });
  }

  it("no choice or an unknown/old id gives the default (Crate Expectations); startNewGame accepts only the three", () => {
    expect(newGameState(START).shipId).toBe(CRATE);
    expect(newGameState(START, "scout").shipId).toBe(CRATE);
    expect(newGameState(START, "nonsense").shipId).toBe(CRATE);
    const game = new Game(WORLD_SEED, START, createClock(1, () => 1));
    game.state = { ...game.state, credits: 9999 };
    for (const bad of ["scout", "cargo-hauler", "", "x"]) expect(game.startNewGame(bad).ok).toBe(false);
    expect(game.state.credits).toBe(9999);
    expect(game.startNewGame(ROCKET)).toEqual({ ok: true });
    expect(game.state).toEqual(newGameState(START, ROCKET));
    expect(game.startNewGame(EGG, START).ok).toBe(true);
    expect(game.state.shipId).toBe(EGG);
  });

  it("a game started with each ship can take a job it fits and be saved and loaded", () => {
    for (const id of SHIP_ORDER) {
      const game = new Game(WORLD_SEED, START, createClock(1, () => 1_000_000), id);
      const doable = game.getBoard().find((e) => e.block === null);
      if (doable) expect(game.accept(doable.job.id).ok).toBe(true);
      const data = JSON.parse(JSON.stringify(makeSaveData(WORLD_SEED, game.state, 1, 2))) as SaveData;
      expect(data.version).toBe(2);
      const again = new Game(WORLD_SEED, START, createClock(1, () => 1_000_000));
      loadIntoGame(again, data, data.state as GameState, START, 1_000_000);
      expect(again.state.shipId).toBe(id);
    }
  });
});

describe("save version 2", () => {
  it("is the version written now; version 1 is still read; 0 and 3 are refused", () => {
    expect(SAVE_VERSION).toBe(2);
    expect(OLDEST_READABLE_SAVE_VERSION).toBe(1);
    const base = makeSaveData(WORLD_SEED, newGameState(START), 1, 2);
    expect(checkSaveData(base)).toBeNull();
    expect(checkSaveData({ ...base, version: 1 })).toBeNull();
    expect(checkSaveData({ ...base, version: 0 })).toContain("wrong version");
    expect(checkSaveData({ ...base, version: 3 })).toContain("wrong version");
    expect(checkSaveData({ ...base, version: 1.5 })).toContain("wrong version");
  });
});

describe("old ship ids inside a state (the second net of every load path)", () => {
  it("normalizeState renames the ships, keeps upgrades and fuel, drops old paint, keeps the new id if both are there", () => {
    const old = {
      ...newGameState(START),
      shipId: "scout",
      fuel: 50,
      ownedShips: { "cargo-hauler": { fuel: 20 }, "passenger-liner": { fuel: 99 } },
      shipUpgrades: { scout: { tank: 2, hold: 0, engines: 1, comfort: 0 }, "cargo-hauler": { tank: 0, hold: 3, engines: 0, comfort: 0 } },
      shipLiveries: { scout: { owned: ["standard", "rescue-red"], worn: "rescue-red" }, "cargo-hauler": { owned: ["standard", "teal-line"], worn: "teal-line" } },
    } as unknown as GameState;
    expect(hasOldShipIds(old)).toBe(true);
    const s = normalizeState(old);
    expect(s.shipId).toBe(ROCKET);
    expect(Object.keys(s.ownedShips).sort()).toEqual([CRATE, EGG].sort());
    expect(s.ownedShips[CRATE]).toEqual({ fuel: 20 });
    expect(s.shipUpgrades[ROCKET]).toEqual({ tank: 2, hold: 0, engines: 1, comfort: 0 });
    expect(s.shipUpgrades[CRATE]?.hold).toBe(3);
    expect(s.shipLiveries).toEqual({});
    expect(hasOldShipIds(s)).toBe(false);
    expect(s.fuel).toBe(50);
    const both = normalizeState({ ...newGameState(START, CRATE), ownedShips: { "cargo-hauler": { fuel: 1 }, [CRATE]: { fuel: 30 } } } as unknown as GameState);
    expect(both.shipId).toBe(CRATE);
    expect(Object.keys(both.ownedShips)).toEqual([]);
    const two = normalizeState({ ...newGameState(START, EGG), ownedShips: { "cargo-hauler": { fuel: 5 }, [CRATE]: { fuel: 30 } } } as unknown as GameState);
    expect(two.ownedShips[CRATE]).toEqual({ fuel: 30 });
  });
});

describe("old saves through the WHOLE load path (real files made by the code before S2)", () => {
  it("a current-universe save with old ships: ONLY the ships change; job in flight, outposts, place, credits all stay", () => {
    const old = fixture("state-before-s2");
    expect(old.version).toBe(1);
    expect(old.state?.shipId).toBe("cargo-hauler");
    expect(old.state?.currentJob).not.toBeNull();
    const storage = storageWith(old);
    const { plan, game } = pageLoad(storage);
    expect(plan.why).toBe("continue");
    expect(plan.notice).toBe(MESSAGE_NEW_SHIPS); // no "universe rebuilt": same universe
    const s = game.state;
    const before = normalizeState(old.state as GameState);
    expect(s.shipId).toBe(CRATE);
    expect(Object.keys(s.ownedShips).sort()).toEqual([EGG, ROCKET].sort());
    expect(s.shipUpgrades[ROCKET]).toEqual({ tank: 1, hold: 0, engines: 0, comfort: 0 });
    expect(s.shipLiveries).toEqual({}); // paint reset to standard
    expect(game.currentLivery(CRATE)).toBe("standard");
    expect(s.credits).toBe(before.credits);
    expect(s.currentJob).toEqual(before.currentJob);
    expect(s.currentDockId).toBe(before.currentDockId);
    expect(s.travelEndMs === null).toBe(before.travelEndMs === null);
    expect(s.fuel).toBe(before.fuel);
    expect(s.ownedOutposts).toEqual(before.ownedOutposts);
    const stored = readSave(storage);
    expect(stored.kind === "ok" && stored.data.version).toBe(2);
    expect(stored.kind === "ok" && stored.data.universeVersion).toBe(old.universeVersion);
  });

  it("two loads in a row: the message shows once and the second load writes nothing", () => {
    for (const name of ["state-before-s2", "v2-job-in-flight", "v2-free-trip-explored", "v2-floating", "v1-plain"]) {
      const storage = storageWith(fixture(name));
      const first = pageLoad(storage);
      expect(first.plan.notice).toContain(MESSAGE_NEW_SHIPS);
      expect(hasOldShipIds(first.game.state)).toBe(false);
      const text = storage.getItem(SAVE_KEY);
      const writes = storage.writes;
      const second = pageLoad(storage);
      expect(second.plan.notice).toBeNull();
      expect(storage.writes).toBe(writes);
      expect(storage.getItem(SAVE_KEY)).toBe(text);
      expect(second.game.state.credits).toBe(first.game.state.credits);
      expect(second.game.state.shipId).toBe(first.game.state.shipId);
    }
  });

  it("a universe-2 save gets BOTH messages once, ships renamed, universe moved as before", () => {
    const { plan, game } = pageLoad(storageWith(fixture("v2-job-in-flight")));
    expect(plan.notice).toContain(MESSAGE_REBUILT);
    expect(plan.notice).toContain(MESSAGE_NEW_SHIPS);
    expect(game.state.shipId).toBe(ROCKET);
    expect(Object.keys(game.state.ownedShips)).toEqual([CRATE]);
    expect(game.state.shipUpgrades[ROCKET]).toEqual({ tank: 1, hold: 0, engines: 2, comfort: 0 });
    expect(game.state.currentJob).toBeNull();
  });

  it("a save already on version 2 with the new ships is untouched (same object, no message)", () => {
    const data = makeSaveData(WORLD_SEED, newGameState(START, EGG), 1, 2);
    const m = migrateSave(data, WORLD_SEED);
    expect(m.data).toBe(data);
    expect(m.message).toBeNull();
    expect(needsShipMove(data)).toBe(false);
  });

  it("a version 1 save with new-looking ids and no old ship is stamped version 2 without a message", () => {
    const data = { ...makeSaveData(WORLD_SEED, newGameState(START, EGG), 1, 2), version: 1 };
    const m = migrateSave(data, WORLD_SEED);
    expect(m.data.version).toBe(2);
    expect(m.message).toBeNull();
  });

  it("a 'fresh' save (state null) is stamped too", () => {
    const m = migrateSave({ version: 1, seed: WORLD_SEED, savedAtRealMs: 1, gameNowMs: 1, universeVersion: 3, state: null });
    expect(m.data.version).toBe(2);
    expect(m.message).toBeNull();
  });
});

describe("an old exported SAVE FILE (made by the code before S2) imports", () => {
  it("checksum ok, warnings name the ship change, the import loads, the ships are the new ones", () => {
    const text = read("export-before-s2");
    const inspected = inspectImport(text);
    expect(inspected.ok).toBe(true);
    if (!inspected.ok) return;
    expect(inspected.warnings).toContain(WARN_OLD_SHIPS);
    expect(inspected.summary.activeShip).toBe("Crate Expectations");
    expect(inspected.summary.ships).toEqual(["Crate Expectations", "Pocket Rocket", "Eggspress"]);
    const target = new MemoryStorage();
    const applied = applyImport(target, text, WORLD_SEED);
    expect(applied.ok).toBe(true);
    const { plan, game } = pageLoad(target);
    expect(plan.notice).toBe(MESSAGE_NEW_SHIPS);
    expect(game.state.shipId).toBe(CRATE);
    expect(Object.keys(game.state.ownedShips).sort()).toEqual([EGG, ROCKET].sort());
    expect(game.state.currentJob).not.toBeNull(); // same universe: the trip survives
    expect(game.state.shipLiveries).toEqual({});
    const stored = readSave(target);
    expect(stored.kind === "ok" && stored.data.version).toBe(2);
  });

  it("Andy's own real export file from 2026-11-18 (Eggspress active, Scout and Cargo Hauler owned) imports and keeps his credits", () => {
    const text = read("andy-live-2026-11-18");
    const inspected = inspectImport(text);
    expect(inspected.ok).toBe(true);
    if (!inspected.ok) return;
    expect(inspected.warnings).toContain(WARN_OLD_SHIPS);
    expect(inspected.summary.credits).toBe(37554);
    expect(inspected.summary.activeShip).toBe("Eggspress");
    expect(inspected.summary.ships.sort()).toEqual(["Crate Expectations", "Eggspress", "Pocket Rocket"]);
    const target = new MemoryStorage();
    expect(applyImport(target, text, WORLD_SEED).ok).toBe(true);
    const { plan, game } = pageLoad(target);
    expect(plan.notice).toContain(MESSAGE_NEW_SHIPS);
    expect(game.state.credits).toBe(37554);
    expect(game.state.shipId).toBe(EGG);
    expect(Object.keys(game.state.ownedShips).sort()).toEqual([CRATE, ROCKET].sort());
    expect(hasOldShipIds(game.state)).toBe(false);
  });

  it("a file made by THIS version imports without the ship warning", () => {
    const storage = storageWith(makeSaveData(WORLD_SEED, newGameState(START, ROCKET), 1, 2));
    const file = exportSaveFile(storage, new Date(Date.UTC(2026, 10, 28)));
    expect(file.ok).toBe(true);
    if (!file.ok) return;
    const inspected = inspectImport(file.text);
    expect(inspected.ok).toBe(true);
    if (inspected.ok) expect(inspected.warnings).not.toContain(WARN_OLD_SHIPS);
  });
});
