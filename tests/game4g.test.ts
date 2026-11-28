// Stage 4g (Agent 4): paint jobs (liveries) in the game rules and the save. Cosmetic only.
import { describe, expect, it } from "vitest";
import {
  Game,
  LIVERY_IDS,
  LIVERY_PRICE,
  SHIPS,
  SHIP_ORDER,
  STANDARD_LIVERY,
  cleanShipLivery,
  createClock,
  newGameState,
  normalizeState,
  shipStats,
  type GameState,
} from "../src/game";
import { fitToUniverse, loadIntoGame, makeSaveData, migrateSave, readSave, type SaveData } from "../src/save";
import { DEFAULT_LIVERY, LIVERIES_S1, liveriesFor } from "../src/render/assets/liveries";
import { STARTING_PAINT } from "../src/render/integration";
import { docksOf, getPlanetsOfSystem, getSystem, startDockOf } from "../src/universe";
import { nearStart } from "./helpers/near";

const SEED = 12345;

function makeGame(startDockId: string = startDockOf(SEED).id) {
  let t = 1_000_000_000;
  const game = new Game(SEED, startDockId, createClock(1, () => t));
  return { game, advance: (ms: number) => void (t += ms), now: () => t };
}

/** A game with money (the plain state is data, so a test may set it) and a Scout in the hangar. */
function richGame() {
  const g = makeGame();
  g.game.state = { ...g.game.state, credits: 10_000, ownedShips: { "explorer-pocket-rocket": { fuel: 50 } } };
  return g;
}

describe("the game's list of paint job ids matches the render list", () => {
  it("has the same ships and the same ids in the same order (standard first)", () => {
    expect(Object.keys(LIVERY_IDS).sort()).toEqual([...SHIP_ORDER].sort());
    expect(Object.keys(LIVERIES_S1).sort()).toEqual(Object.keys(LIVERY_IDS).sort());
    // Stage S2: the game sells the S1 paints. "standard" IS the ship's starting paint (Andy: Pocket Rocket A, Eggspress C),
    // so the render list minus "standard" and minus the starting paint is what is for sale.
    for (const shipId of SHIP_ORDER) {
      const start = STARTING_PAINT[shipId];
      const forSale = liveriesFor(shipId).map((l) => l.id).filter((id) => id !== STANDARD_LIVERY && id !== start);
      expect(LIVERY_IDS[shipId]).toEqual([STANDARD_LIVERY, ...forSale]);
      expect(LIVERY_IDS[shipId]?.[0]).toBe(STANDARD_LIVERY);
    }
    expect(STARTING_PAINT["explorer-pocket-rocket"]).toBe("paint-a"); // Andy's pick
    expect(LIVERY_IDS["explorer-pocket-rocket"]).toEqual(["standard", "paint-b", "paint-c"]);
    expect(LIVERY_IDS["passenger-eggspress"]).toEqual(["standard", "paint-b"]);
    expect(LIVERY_IDS["cargo-crate-expectations"]).toEqual(["standard", "paint-b", "paint-c"]);
    expect(STANDARD_LIVERY).toBe(DEFAULT_LIVERY);
  });
});

describe("a new game", () => {
  it("owns and wears the standard paint on its ship; the other paint jobs cost the price", () => {
    const { game } = makeGame();
    expect(game.state.shipLiveries).toEqual({});
    expect(game.currentLivery("cargo-crate-expectations")).toBe("standard");
    const rows = game.getLiveryCatalog("cargo-crate-expectations");
    expect(rows.map((r) => r.id)).toEqual(["standard", "paint-b", "paint-c"]);
    expect(rows[0]).toMatchObject({ owned: true, worn: true, price: 0, canBuy: false, canWear: false });
    for (const row of rows.slice(1)) {
      expect(row).toMatchObject({ owned: false, worn: false, price: LIVERY_PRICE, canBuy: false, canWear: false });
      expect(row.reason).toBe(`Costs ${LIVERY_PRICE} credits, you have 200.`);
    }
    expect(LIVERY_PRICE).toBe(500);
  });

  it("an unknown ship has no paint jobs, and a ship you do not own has none to wear", () => {
    const { game } = makeGame();
    expect(game.getLiveryCatalog("nope")).toEqual([]);
    const scoutRows = game.getLiveryCatalog("explorer-pocket-rocket");
    expect(scoutRows.length).toBe(3);
    expect(scoutRows.every((r) => !r.owned && !r.worn && !r.canBuy && !r.canWear)).toBe(true);
    expect(scoutRows[1]?.reason).toBe("You do not own this ship.");
  });
});

describe("buying and wearing", () => {
  it("buying costs the price, adds the paint job, and does not put it on", () => {
    const { game } = richGame();
    const r = game.buyLivery("cargo-crate-expectations", "paint-b");
    expect(r).toEqual({ ok: true, price: 500 });
    expect(game.state.credits).toBe(9_500);
    expect(game.currentLivery("cargo-crate-expectations")).toBe("standard");
    const row = game.getLiveryCatalog("cargo-crate-expectations").find((x) => x.id === "paint-b");
    expect(row).toMatchObject({ owned: true, worn: false, price: 0, canBuy: false, canWear: true, reason: "You already own this paint job." });
  });

  it("wearing is free, and standard is always available", () => {
    const { game } = richGame();
    game.buyLivery("cargo-crate-expectations", "paint-c");
    const credits = game.state.credits;
    expect(game.setLivery("cargo-crate-expectations", "paint-c")).toEqual({ ok: true });
    expect(game.currentLivery("cargo-crate-expectations")).toBe("paint-c");
    expect(game.state.credits).toBe(credits);
    expect(game.getLiveryCatalog("cargo-crate-expectations").find((x) => x.worn)?.id).toBe("paint-c");
    expect(game.setLivery("cargo-crate-expectations", "standard")).toEqual({ ok: true });
    expect(game.currentLivery("cargo-crate-expectations")).toBe("standard");
    expect(game.setLivery("cargo-crate-expectations", "paint-c")).toEqual({ ok: true }); // still owned: free again
    expect(game.state.credits).toBe(credits);
  });

  it("cannot be bought twice, and the second try costs nothing", () => {
    const { game } = richGame();
    expect(game.buyLivery("cargo-crate-expectations", "paint-c").ok).toBe(true);
    const credits = game.state.credits;
    expect(game.buyLivery("cargo-crate-expectations", "paint-c")).toEqual({ ok: false, reason: "You already own this paint job." });
    expect(game.state.credits).toBe(credits);
  });

  it("cannot be bought without the money, with the numbers in the text", () => {
    const { game } = makeGame();
    expect(game.buyLivery("cargo-crate-expectations", "paint-b")).toEqual({ ok: false, reason: "Costs 500 credits, you have 200." });
    game.state = { ...game.state, credits: 499 };
    expect(game.buyLivery("cargo-crate-expectations", "paint-b").ok).toBe(false);
    game.state = { ...game.state, credits: 500 };
    expect(game.buyLivery("cargo-crate-expectations", "paint-b").ok).toBe(true);
    expect(game.state.credits).toBe(0);
  });

  it("the standard paint cannot be bought, and unknown ships and paint jobs are refused in plain text", () => {
    const { game } = richGame();
    expect(game.buyLivery("cargo-crate-expectations", "standard")).toEqual({ ok: false, reason: "The standard paint is free and always yours." });
    expect(game.buyLivery("nope", "standard")).toEqual({ ok: false, reason: "There is no such ship." });
    expect(game.buyLivery("cargo-crate-expectations", "paint-a")).toEqual({ ok: false, reason: "There is no such paint job." }); // nobody has paint A (it is the Pocket Rocket's standard)
    expect(game.setLivery("cargo-crate-expectations", "paint-a")).toEqual({ ok: false, reason: "There is no such paint job." });
    expect(game.setLivery("nope", "standard")).toEqual({ ok: false, reason: "There is no such ship." });
    expect(game.state.credits).toBe(10_000);
  });

  it("cannot be worn before it is bought, and wearing the paint you wear is refused", () => {
    const { game } = richGame();
    const r = game.setLivery("cargo-crate-expectations", "paint-b");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("500 credits");
    expect(game.setLivery("cargo-crate-expectations", "standard")).toEqual({ ok: false, reason: "The ship already wears this paint." });
  });

  it("changes nothing about how the ship plays", () => {
    const { game } = richGame();
    const before = shipStats(game.state);
    game.buyLivery("cargo-crate-expectations", "paint-b");
    game.setLivery("cargo-crate-expectations", "paint-b");
    expect(shipStats(game.state)).toEqual(before);
    expect(game.getBoard().map((e) => e.job.reward)).toEqual(makeGame().game.getBoard().map((e) => e.job.reward));
  });
});

describe("where you can buy", () => {
  it("only at a dock: floating at a planet without a dock refuses with the planet's name, wearing still works", () => {
    const g = richGame();
    const { game, advance } = g;
    game.buyLivery("cargo-crate-expectations", "paint-c");
    let scenery: { id: string; name: string } | undefined;
    for (const system of nearStart(SEED, 60)) {
      const docks = new Set(docksOf(SEED, system).map((d) => d.id));
      const planet = getPlanetsOfSystem(SEED, system.id).find((p) => !docks.has(p.id));
      if (planet) {
        game.state = { ...game.state, currentDockId: (docksOf(SEED, system)[0] as { id: string }).id };
        scenery = planet;
        break;
      }
    }
    if (!scenery) throw new Error("no scenery planet near the start");
    expect(game.freeTravel(scenery.id).ok).toBe(true);
    advance(20_000);
    game.update();
    expect(game.state.spacePlanetId).toBe(scenery.id);
    const credits = game.state.credits; // after the trip (it may pay a discovery bonus)
    const buy = game.buyLivery("cargo-crate-expectations", "paint-b");
    expect(buy.ok).toBe(false);
    if (!buy.ok) expect(buy.reason).toContain(scenery.name);
    expect(game.state.credits).toBe(credits);
    const row = game.getLiveryCatalog("cargo-crate-expectations").find((x) => x.id === "paint-b");
    expect(row?.canBuy).toBe(false);
    expect(row?.reason).toContain(scenery.name);
    expect(game.setLivery("cargo-crate-expectations", "paint-c")).toEqual({ ok: true }); // paint you own can be put on
    expect(getSystem(SEED, scenery.id.split("/")[0] as string)).not.toBeNull();
  });

  it("not during a flight (buying and wearing)", () => {
    const { game } = richGame();
    game.buyLivery("cargo-crate-expectations", "paint-c");
    const entry = game.getBoard().find((e) => !e.block);
    if (!entry) return;
    expect(game.accept(entry.job.id).ok).toBe(true);
    expect(game.buyLivery("cargo-crate-expectations", "paint-b")).toEqual({ ok: false, reason: "You cannot buy paint during a flight." });
    expect(game.setLivery("cargo-crate-expectations", "paint-c")).toEqual({ ok: false, reason: "You cannot change paint during a flight." });
  });

  it("at any dock, not only the start dock", () => {
    const { game } = richGame();
    const other = nearStart(SEED, 20).map((s) => docksOf(SEED, s)[0]).find((d) => d && d.id !== game.state.currentDockId);
    if (!other) throw new Error("no other dock");
    game.state = { ...game.state, currentDockId: other.id };
    expect(game.buyLivery("cargo-crate-expectations", "paint-b").ok).toBe(true);
  });
});

describe("several ships", () => {
  it("each ship keeps its own paint, and you can buy for a ship that is not the active one", () => {
    const { game } = richGame();
    expect(game.buyLivery("explorer-pocket-rocket", "paint-c")).toEqual({ ok: true, price: 500 }); // the Hauler is active
    expect(game.setLivery("explorer-pocket-rocket", "paint-c")).toEqual({ ok: true });
    game.buyLivery("cargo-crate-expectations", "paint-b");
    game.setLivery("cargo-crate-expectations", "paint-b");
    expect(game.currentLivery("explorer-pocket-rocket")).toBe("paint-c");
    expect(game.switchShip("explorer-pocket-rocket").ok).toBe(true);
    expect(game.currentLivery("explorer-pocket-rocket")).toBe("paint-c");
    expect(game.currentLivery("cargo-crate-expectations")).toBe("paint-b");
    expect(game.switchShip("cargo-crate-expectations").ok).toBe(true);
    expect(game.currentLivery("explorer-pocket-rocket")).toBe("paint-c");
    expect(game.currentLivery("cargo-crate-expectations")).toBe("paint-b");
    // a paint job of one ship is not the other's
    expect(game.getLiveryCatalog("explorer-pocket-rocket").find((x) => x.id === "paint-b")?.owned).toBe(false); // same id, other ship: not owned there
  });

  it("a newly bought ship starts with the standard paint", () => {
    const { game } = makeGame();
    game.state = { ...game.state, credits: 10_000 };
    expect(game.buyShip("passenger-eggspress").ok).toBe(true);
    expect(game.currentLivery("passenger-eggspress")).toBe("standard");
    const rows = game.getLiveryCatalog("passenger-eggspress");
    expect(rows[0]).toMatchObject({ owned: true, worn: true });
    expect(rows.slice(1).every((r) => !r.owned && r.price === 500 && r.canBuy)).toBe(true);
  });

  it("a ship you do not own cannot get paint", () => {
    const { game } = richGame();
    expect(game.buyLivery("passenger-eggspress", "paint-b")).toEqual({ ok: false, reason: "You do not own this ship." });
    expect(game.setLivery("passenger-eggspress", "standard")).toEqual({ ok: false, reason: "You do not own this ship." });
    expect(game.state.credits).toBe(10_000);
  });
});

describe("repairing saved data", () => {
  const base = (): GameState => ({ ...newGameState(startDockOf(SEED).id), ownedShips: { "explorer-pocket-rocket": { fuel: 40 } } });

  it("unknown ids, repeats, a worn paint that is not owned, and wrong types are repaired", () => {
    expect(cleanShipLivery("explorer-pocket-rocket", { owned: ["paint-c", "x", "paint-c", 5, "paint-a"], worn: "paint-c" })).toEqual({ owned: ["standard", "paint-c"], worn: "paint-c" });
    expect(cleanShipLivery("explorer-pocket-rocket", { owned: ["paint-c"], worn: "paint-b" })).toEqual({ owned: ["standard", "paint-c"], worn: "standard" });
    expect(cleanShipLivery("explorer-pocket-rocket", { owned: "nope", worn: 7 })).toEqual({ owned: ["standard"], worn: "standard" });
    expect(cleanShipLivery("explorer-pocket-rocket", null)).toEqual({ owned: ["standard"], worn: "standard" });
    expect(cleanShipLivery("explorer-pocket-rocket", { owned: [], worn: "standard" })).toEqual({ owned: ["standard"], worn: "standard" });
    expect(cleanShipLivery("nope", { owned: ["a"], worn: "a" })).toEqual({ owned: [], worn: "standard" });
  });

  it("normalizeState keeps good entries, drops default-only entries, other ships' and unknown ships' entries", () => {
    const state = normalizeState({
      ...base(),
      shipLiveries: {
        "explorer-pocket-rocket": { owned: ["standard", "paint-c"], worn: "paint-c" },
        "cargo-crate-expectations": { owned: ["standard"], worn: "standard" }, // nothing special: not stored
        "passenger-eggspress": { owned: ["standard", "paint-b"], worn: "paint-b" }, // not owned: dropped
        nope: { owned: ["standard"], worn: "standard" },
      },
    });
    expect(state.shipLiveries).toEqual({ "explorer-pocket-rocket": { owned: ["standard", "paint-c"], worn: "paint-c" } });
    for (const bad of [null, 7, "x", [], [1, 2]]) {
      expect(normalizeState({ ...base(), shipLiveries: bad as never }).shipLiveries).toEqual({});
    }
  });

  it("a ship's paint is dropped with the ship (an unowned ship's entry disappears)", () => {
    const state = normalizeState({ ...base(), ownedShips: {}, shipLiveries: { "explorer-pocket-rocket": { owned: ["standard", "paint-c"], worn: "paint-c" } } });
    expect(state.shipLiveries).toEqual({});
  });
});

describe("the save", () => {
  it("owned and worn paint jobs survive a save and a load", () => {
    const a = richGame();
    a.game.buyLivery("explorer-pocket-rocket", "paint-b");
    a.game.setLivery("explorer-pocket-rocket", "paint-b");
    a.game.buyLivery("cargo-crate-expectations", "paint-b");
    a.game.buyLivery("cargo-crate-expectations", "paint-c");
    a.game.setLivery("cargo-crate-expectations", "paint-c");
    const save: SaveData = JSON.parse(JSON.stringify(makeSaveData(SEED, a.game.state, a.now(), 1)));
    const b = makeGame();
    loadIntoGame(b.game, save, save.state as GameState, startDockOf(SEED).id, 1);
    expect(b.game.currentLivery("cargo-crate-expectations")).toBe("paint-c");
    expect(b.game.currentLivery("explorer-pocket-rocket")).toBe("paint-b");
    expect(b.game.getLiveryCatalog("cargo-crate-expectations").filter((r) => r.owned).map((r) => r.id)).toEqual(["standard", "paint-b", "paint-c"]);
    expect(b.game.state.credits).toBe(a.game.state.credits);
  });

  it("a save made BEFORE paint jobs (the field missing) loads through the whole path without crashing", () => {
    // This is what every existing player has in the browser. (The first version of F1 crashed on exactly this kind of save.)
    const start = startDockOf(SEED).id;
    const raw: Record<string, unknown> = { ...newGameState(start), credits: 4321, ownedShips: { "explorer-pocket-rocket": { fuel: 30 } } };
    delete raw.shipLiveries;
    const rawState = raw as unknown as GameState;
    expect(() => fitToUniverse(rawState, SEED, start)).not.toThrow();
    const save: SaveData = { version: 1, seed: SEED, savedAtRealMs: 1, gameNowMs: 1, universeVersion: 2, state: rawState };
    const { game } = makeGame();
    expect(() => loadIntoGame(game, save, rawState, start, 1)).not.toThrow();
    expect(game.state.credits).toBe(4321);
    expect(game.state.shipLiveries).toEqual({});
    expect(game.currentLivery("cargo-crate-expectations")).toBe("standard");
    expect(game.currentLivery("explorer-pocket-rocket")).toBe("standard");
    expect(game.getLiveryCatalog("explorer-pocket-rocket").length).toBe(3);
    expect(game.getBoard().length).toBe(6);
    // the field with wrong types, through the same path
    for (const bad of [null, 7, "x", [], { "explorer-pocket-rocket": 3 }, { "explorer-pocket-rocket": { owned: 5, worn: [] } }]) {
      const odd = { ...raw, shipLiveries: bad } as unknown as GameState;
      expect(() => fitToUniverse(odd, SEED, start)).not.toThrow();
      expect(() => makeGame().game.loadState(odd)).not.toThrow();
    }
    // and a Game whose state was set by hand without the field (a test, a debug page) does not crash either
    const hand = makeGame();
    hand.game.state = rawState;
    expect(() => hand.game.getLiveryCatalog("cargo-crate-expectations")).not.toThrow();
    expect(hand.game.currentLivery("cargo-crate-expectations")).toBe("standard");
    // and through the storage reader
    const storage = new Map<string, string>();
    const fake = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v), removeItem: (k: string) => void storage.delete(k) };
    fake.setItem("lazy-freight.save", JSON.stringify(save));
    expect(readSave(fake).kind).toBe("ok");
  });

  it("an old (universe v1) save keeps its paint jobs when it is moved to the new universe", () => {
    const start = startDockOf(SEED).id;
    const state = normalizeState({ ...newGameState(start), credits: 900, ownedShips: { "explorer-pocket-rocket": { fuel: 30 } }, shipLiveries: { "explorer-pocket-rocket": { owned: ["standard", "paint-c"], worn: "paint-c" } } });
    const moved = migrateSave({ version: 1, seed: SEED, savedAtRealMs: 1, gameNowMs: 1, state });
    expect(moved.data.state?.shipLiveries).toEqual({ "explorer-pocket-rocket": { owned: ["standard", "paint-c"], worn: "paint-c" } });
    expect(moved.data.state?.credits).toBe(900);
  });
});

describe("how much a paint job costs against income", () => {
  it("is the price in settings (500): the cheapest thing in the game", () => {
    expect(LIVERY_PRICE).toBe(500);
    expect(LIVERY_PRICE).toBeLessThan(Math.min(...Object.values(SHIPS).map((s) => s.price))); // cheaper than the cheapest ship
    expect(LIVERY_PRICE).toBeLessThan(1500); // the first ship upgrade
  });
});
