import "./previewboot"; // KEEP THIS FIRST: it must run before any other code reads the save box (src/previewboot.ts)
// The /game-debug.html test page: plain text and buttons. It makes its OWN Game (never the live one).
// No Three.js, no menus. Buttons marked TEST break the normal rules so Andy can try everything quickly.

import {
  Game,
  checkJob,
  createClock,
  formatDuration,
  getShip,
  LIVERY_PRICE,
  newGameState,
  normalizeState,
  parseSpeedParam,
  tripFuelCost,
  type BoardEntry,
  type GameClock,
} from "./game";
import {
  MAX_IMPORT_CHARS,
  SAVE_KEY,
  applyImport,
  browserPageEvents,
  canUndoImport,
  checkSaveData,
  exportSaveFile,
  inspectImport,
  undoImport,
  getBrowserStorage,
  loadIntoGame,
  makeSaveData,
  migrateSave,
  readSave,
  writeSave,
  startAutoSave,
  universeVersionOf,
  type AutoSaver,
  type SaveData,
  type SaveSummary,
  type StorageLike,
} from "./save";
import {
  UNIVERSE_VERSION,
  distanceBetweenSystems,
  docksOf,
  generateJobBoard,
  getDock,
  getJobBoard,
  getPlanet,
  getPlanetsOfSystem,
  getSite,
  getSystem,
  nearestDocks,
  type StarSystem,
  START_POINT,
  nearestSystems,
  startDockOf,
  type Seed,
  type Vec3,
} from "./universe";

const HOUR_MS = 3_600_000;

/** The nearest `count` star systems around a point, nearest first (the new galaxy is asked by count, never by radius). */
function systemsNear(sd: Seed, centre: Vec3, count: number): StarSystem[] {
  const out: StarSystem[] = [];
  for (const near of nearestSystems(sd, centre, count)) out.push(near.system);
  return out;
}
const seedMatch = /[?&]seed=(-?\d{1,12})(?:&|$)/.exec(window.location.search);
const seed: Seed = seedMatch && seedMatch[1] !== undefined ? Number(seedMatch[1]) : 12345;
const speed = parseSpeedParam(window.location.search);

// ------------------------------------------------------------ the page's own game and clock

function findStartDockId(): string {
  return startDockOf(seed).id; // the same start dock the real game uses
}

let offsetMs = 0; // TEST buttons move game time forward by changing this
const baseClock = createClock(speed);
const clock: GameClock = { speed, now: () => baseClock.now() + offsetMs };

// This page saves in its OWN place in the browser (keys start with "gamedebug."),
// so trying things here never touches the real game's save. Reloading the page keeps your test game.
function prefixed(storage: StorageLike, prefix: string): StorageLike {
  return {
    getItem: (key) => storage.getItem(prefix + key),
    setItem: (key, value) => storage.setItem(prefix + key, value),
    removeItem: (key) => storage.removeItem(prefix + key),
  };
}
const browserStorage = getBrowserStorage();
const storage: StorageLike | null = browserStorage ? prefixed(browserStorage, "gamedebug.") : null;
let saver: AutoSaver | null = null;

let startNotice: string | null = null; // set when a loaded save was from an older universe and was moved
let game = makeGame(true);
let message = startNotice ?? (storage ? "Welcome. This page saves its own test game, so a reload keeps it." : "Welcome. Saving is off in this browser.");

function makeGame(tryLoad: boolean): Game {
  saver?.stop(); // the old game must not be written over the new one
  const startDockId = findStartDockId();
  const g = new Game(seed, startDockId, clock);
  if (tryLoad) {
    const saved = readSave(storage);
    if (saved.kind === "ok" && saved.data.seed === seed && saved.data.state) {
      // A save from an older universe is moved first (same rules as the real game), and the message is shown once.
      const moved = migrateSave(saved.data);
      if (moved.message) startNotice = moved.message;
      if (moved.data.state) loadIntoGame(g, moved.data, moved.data.state, startDockId, Date.now());
    }
  }
  g.subscribe(() => render());
  saver = startAutoSave(g, storage, tryLoad ? browserPageEvents() : null);
  return g;
}

// ------------------------------------------------------------ tiny DOM helpers

type Child = Node | string;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: { class?: string; id?: string } = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (attrs.class) node.className = attrs.class;
  if (attrs.id) node.id = attrs.id;
  for (const k of kids) node.append(k);
  return node;
}

function button(text: string, onClick: () => void, opts: { test?: boolean; disabled?: boolean; title?: string } = {}): HTMLButtonElement {
  const b = h("button", opts.test ? { class: "test" } : {}, text);
  b.type = "button";
  b.disabled = opts.disabled === true;
  if (opts.title) b.title = opts.title;
  b.addEventListener("click", onClick);
  return b;
}

function dockLabel(dockId: string): string {
  const dock = getDock(seed, dockId);
  const system = dock ? getSystem(seed, dock.systemId) : null;
  return dock ? `${dock.name} (${system?.name ?? "?"})` : dockId;
}

/** The name of a dock, or of a planet without a dock, with its star system. */
function placeLabel(id: string): string {
  const dock = getDock(seed, id);
  if (dock) return dockLabel(id);
  const planet = getPlanet(seed, id);
  const system = planet ? getSystem(seed, planet.systemId) : null;
  return planet ? `${planet.name} (${system?.name ?? "?"}, no dock)` : id;
}

function say(text: string): void {
  message = text;
  saver?.saveNow(); // TEST buttons change the state directly, so save here too
  render();
}

// ------------------------------------------------------------ the dock chooser (TEST teleport)

let dockCacheKey = "";
let dockCache: { id: string; text: string }[] = [];

/** Docks near the start, with how many passenger and tour jobs the active ship could take there with a full tank. */
function dockList(): { id: string; text: string }[] {
  const slot = game.currentSlot();
  const key = `${seed}|${slot}|${game.state.shipId}|${game.state.ownedOutposts.join(",")}|${JSON.stringify(game.state.shipUpgrades)}`;
  if (key === dockCacheKey) return dockCache;
  const list: { id: string; text: string }[] = [];
  const tank = game.getShipStats().fuelTankSize;
  for (const system of systemsNear(seed, START_POINT, 30).slice(0, 25)) {
    for (const dock of docksOf(seed, system)) {
      const board = generateJobBoard(seed, dock, slot);
      let passengers = 0;
      let tours = 0;
      for (const job of board) {
        if (job.kind === "TRADE") continue;
        const probe = { ...game.state, currentDockId: dock.id, fuel: tank, currentJob: null, travelStartMs: null, travelEndMs: null };
        if (checkJob(probe, job) !== null) continue; // counts only jobs the active ship could take with a full tank
        if (job.kind === "PASSENGER") passengers++;
        else if (job.kind === "TOUR") tours++;
      }
      const offer = game.getOutpostOffer(dock.id);
      const place = offer.isOutpost ? `OUTPOST ${offer.price} cr${offer.owned ? " (yours)" : ""}` : "station";
      list.push({ id: dock.id, text: `${dock.name} (${system.name}, ${system.planetCount} planets, ${docksOf(seed, system).length} dock(s)) - ${place} - passenger jobs: ${passengers}, tours: ${tours}` });
    }
  }
  dockCacheKey = key;
  dockCache = list;
  return list;
}


// ------------------------------------------------------------ old saves (universe version 1)

/** Moves an old save to the current universe the same way the real game does, and plays it here. */
function playMovedSave(save: SaveData): void {
  if (save.seed !== Number(seed)) {
    say(`That save is for seed ${save.seed}, this page uses seed ${seed}. Open this page with ?seed=${save.seed} first.`);
    return;
  }
  const moved = migrateSave(save);
  if (!moved.data.state) {
    say("That save held no progress, so there is nothing to move.");
    return;
  }
  offsetMs = 0;
  game = makeGame(false);
  loadIntoGame(game, moved.data, moved.data.state, findStartDockId(), Date.now());
  dockCacheKey = "";
  say(moved.message ?? "That save was already current: loaded as it is.");
}

/** A made-up save as universe version 1 wrote it: an old dock id, a job in flight, two outposts, no universeVersion. */
function sampleOldSave(): SaveData {
  const here = game.state.currentDockId;
  const job = (getJobBoard(seed, here, game.currentSlot()) ?? [])[0] ?? null;
  const outposts: string[] = [];
  for (const system of systemsNear(seed, START_POINT, 40)) {
    for (const dock of docksOf(seed, system)) {
      if (dock.kind === "OUTPOST" && outposts.length < 2) outposts.push(dock.id);
    }
  }
  const now = clock.now();
  const state = {
    ...game.state,
    currentDockId: "1:1:1:0/6", // a dock of the OLD universe: it does not exist now
    currentJob: job,
    travelStartMs: job ? now : null,
    travelEndMs: job ? now + 3 * HOUR_MS : null,
    ownedOutposts: outposts,
    outpostCount: outposts.length,
    outpostPrices: {},
    deliveredJobIds: ["old-1", "old-2"],
  };
  const { universeVersion: _drop, ...old } = makeSaveData(Number(seed), state, now, Date.now());
  void _drop;
  return old;
}

let pastedSaveText = "";

// ------------------------------------------------------------ save file (stage P2): export, import, undo

let exportView: { title: string; filename: string; json: string; text: string; summary: SaveSummary } | null = null;
let importText = "";
let importNote: { ok: boolean; lines: string[] } | null = null;

/** Plain lines describing a save (all shown as text, never as HTML). */
function summaryLines(sum: SaveSummary): string[] {
  return [
    `Credits: ${sum.credits}   |   Seed: ${sum.seed}   |   Saved: ${sum.savedAt.replace("T", " ").slice(0, 16)} UTC`,
    `Ships: ${sum.ships.join(", ")} (flying the ${sum.activeShip})   |   Outposts: ${sum.outposts}   |   Extra paint jobs: ${sum.paintJobs}`,
    `Ranks: ${sum.ranks.map((r) => `${r.label} ${r.rankName} (rank ${r.rankNumber}, ${r.jobsDone} jobs)`).join("; ")}`,
    `Explorer: ${sum.explorer.rankName}, ${sum.explorer.systems} systems and ${sum.explorer.planets} planets   |   ${sum.travelling ? "A trip was under way" : "Docked or floating"}   |   Universe version ${sum.universeVersion}`,
  ];
}

/** After an import or undo the page starts again from storage (the cleanest way), in the save's own universe. */
function reloadFor(seedOfSave: number | null): void {
  const params = new URLSearchParams(window.location.search);
  if (seedOfSave !== null) params.set("seed", String(seedOfSave));
  const q = params.toString();
  window.setTimeout(() => window.location.assign(`${window.location.pathname}${q ? `?${q}` : ""}`), 900);
}

function downloadFile(filename: string, json: string): void {
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function saveFileSection(): HTMLElement[] {
  const out: HTMLElement[] = [h("h2", {}, "10. Save file: export and import (stage P2)")];
  const box = h("div", { class: "box" });
  box.append(
    h("div", { class: "note" }, "Export makes a copy of THIS page's test game as a file or as one line of text. Import puts such a copy back (it first keeps the current test game, so Undo can bring it back). The real game page gets its own buttons later (stage P3)."),
    button("Export this test game", () => {
      saver?.saveNow(); // the freshest state, also mid-trip
      const r = exportSaveFile(storage);
      exportView = r.ok ? { title: "This test game", filename: r.filename, json: r.json, text: r.text, summary: r.summary } : null;
      say(r.ok ? `Exported. File name: ${r.filename} (${r.json.length} characters).` : r.reason);
    }),
    button("Export the REAL game's save (read only)", () => {
      const r = exportSaveFile(browserStorage);
      exportView = r.ok ? { title: "The real game (main page)", filename: r.filename, json: r.json, text: r.text, summary: r.summary } : null;
      say(r.ok ? `Exported the real game's save. Nothing was changed there. File name: ${r.filename}.` : `Real game: ${r.reason}`);
    }),
  );
  if (exportView) {
    const view = exportView;
    const ex = h("div", { class: "debrief" });
    ex.append(h("div", {}, h("b", {}, `${view.title}:`)));
    for (const line of summaryLines(view.summary)) ex.append(h("div", {}, line));
    const area = h("textarea");
    area.rows = 3;
    area.cols = 60;
    area.readOnly = true;
    area.value = view.text;
    area.addEventListener("focus", () => area.select());
    ex.append(
      area,
      h("div", {}),
      button("Download the file", () => downloadFile(view.filename, view.json)),
      button("Copy the text", () => {
        const done = (ok: boolean): void => say(ok ? "Copied. Paste it on the other device." : "Could not copy here: select the text in the box and copy it by hand.");
        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(view.text).then(() => done(true), () => done(false));
        else done(false);
      }),
    );
    box.append(ex);
  }

  // Import
  const im = h("div", { class: "box" });
  const area = h("textarea");
  area.rows = 3;
  area.cols = 60;
  area.placeholder = "Paste the save text (starts with LFSAVE1:) or a whole save file here";
  area.value = importText;
  area.addEventListener("input", () => (importText = area.value));
  const picker = h("input");
  picker.type = "file";
  picker.accept = ".json,application/json,text/plain";
  picker.addEventListener("change", () => {
    const file = picker.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_CHARS) {
      importNote = { ok: false, lines: ["That file is far too big to be a Lazy Flight save."] };
      render();
      return;
    }
    file.text().then(
      (t) => {
        importText = t;
        const r = inspectImport(t, Number(seed));
        importNote = r.ok ? { ok: true, lines: [`File "${file.name}" is a good save:`, ...summaryLines(r.summary), ...r.warnings.map((w) => `Note: ${w}`)] } : { ok: false, lines: [r.reason] };
        render();
      },
      () => {
        importNote = { ok: false, lines: ["That file could not be read."] };
        render();
      },
    );
  });
  im.append(
    h("div", {}, h("b", {}, "Import into this test page")),
    area,
    h("div", {}, "Or choose a save file: ", picker),
    button("Check it (changes nothing)", () => {
      const r = inspectImport(importText, Number(seed));
      importNote = r.ok ? { ok: true, lines: ["This is a good save:", ...summaryLines(r.summary), ...r.warnings.map((w) => `Note: ${w}`)] } : { ok: false, lines: [r.reason] };
      render();
    }),
    button("Import it (replaces this test game)", () => {
      const r = applyImport(storage, importText, Number(seed));
      if (!r.ok) {
        importNote = { ok: false, lines: [r.reason] };
        render();
        return;
      }
      importNote = { ok: true, lines: ["Imported. The page starts again with it in a moment...", ...summaryLines(r.summary)] };
      render();
      reloadFor(r.summary.seed);
    }),
    button("Undo the last import", () => {
      const r = undoImport(storage);
      if (!r.ok) {
        importNote = { ok: false, lines: [r.reason] };
        render();
        return;
      }
      importNote = { ok: true, lines: ["Undone. The page starts again with the previous game in a moment... (Undo again brings the import back.)"] };
      render();
      let backSeed: number | null = null;
      try {
        const back: unknown = storage ? JSON.parse(storage.getItem(SAVE_KEY) ?? "null") : null;
        if (back && typeof back === "object" && typeof (back as SaveData).seed === "number") backSeed = (back as SaveData).seed;
      } catch {
        backSeed = null;
      }
      reloadFor(backSeed);
    }, { disabled: !canUndoImport(storage) }),
    button("TEST: wipe this page's save (as on a new phone)", () => {
      saver?.stop();
      storage?.removeItem(SAVE_KEY);
      importNote = { ok: true, lines: ["Wiped. The page starts again with a new test game in a moment..."] };
      render();
      reloadFor(null);
    }, { test: true }),
  );
  if (importNote) {
    const note = h("div", { class: importNote.ok ? "debrief" : "msg" });
    if (!importNote.ok) note.append(h("span", { class: "bad" }, "Refused: "));
    for (const line of importNote.lines) note.append(h("div", {}, line));
    im.append(note);
  }
  out.push(box, im);
  return out;
}

// ------------------------------------------------------------ drawing the page

let countdownEl: HTMLElement | null = null;
let pendingSelect = "";

function render(): void {
  const app = document.getElementById("app");
  if (!app) return;
  const s = game.state;
  const ship = getShip(s.shipId);
  const flying = s.currentJob !== null || s.freeTrip !== null;
  const stuck = game.isStuck();
  const explorer = game.getExplorer();
  app.replaceChildren();
  countdownEl = null;

  // Status
  const owned = [`${ship.name} (active, fuel ${s.fuel}/${game.getShipStats().fuelTankSize})`];
  for (const [id, entry] of Object.entries(s.ownedShips)) owned.push(`${getShip(id).name} (fuel ${entry.fuel}/${game.getShipStats(id).fuelTankSize})`);
  const status = h("div", { class: "box" });
  status.append(
    h("div", {}, `Credits: ${s.credits}   |   Fuel: ${s.fuel}/${game.getShipStats().fuelTankSize}   |   Active ship: ${ship.name}`),
    h("div", {}, `Owned ships: ${owned.join("; ")}`),
    h("div", {}, s.spacePlanetId !== null && !flying
      ? `Location: FLOATING IN SPACE at ${placeLabel(s.spacePlanetId)} (last dock: ${dockLabel(s.currentDockId)})   |   Game speed: x${speed}   |   Time slot: ${game.currentSlot()}`
      : `Dock: ${dockLabel(s.currentDockId)}   |   Game speed: x${speed}   |   Time slot: ${game.currentSlot()}`),
    h("div", {}, `Explorer: ${explorer.systems} systems and ${explorer.planets} planets explored = ${explorer.discoveries} discoveries   |   Rank ${explorer.rankNumber}: ${explorer.rankName}   |   Discovery bonus +${explorer.discoveryBonusPercent}%   |   Next: ${explorer.nextRankName ?? "(top rank)"}${explorer.discoveriesToNext === null ? "" : ` in ${explorer.discoveriesToNext} discoveries`}`),
  );
  const stuckLine = h("div", {}, "Stuck? ");
  stuckLine.append(h("span", { class: stuck ? "bad" : "ok" }, stuck ? "YES (no job can be taken, even by spending all credits on fuel)" : "no"));
  status.append(stuckLine);
  if (flying && s.currentJob) {
    const line = h("div", {}, `In flight: ${s.currentJob.kind} ${s.currentJob.amount} x ${s.currentJob.itemName} to ${dockLabel(s.currentJob.destinationDockId)}. Arrives in `);
    countdownEl = h("b");
    line.append(countdownEl);
    status.append(line);
    tick();
  } else if (flying && s.freeTrip) {
    const line = h("div", {}, `Free trip (no job) to ${placeLabel(s.freeTrip.toId)}, ${s.freeTrip.distanceLy.toFixed(1)} ly. Arrives in `);
    countdownEl = h("b");
    line.append(countdownEl);
    status.append(line);
    tick();
  }
  app.append(h("h2", {}, "1. State"), status);

  // Buttons
  app.append(h("h2", {}, "2. Actions"));
  const row = h("div", { class: "box" });
  row.append(
    button("Refuel (normal)", () => {
      const r = game.refuel();
      say(r.ok ? "Refuelled." : r.reason);
    }),
    button("Emergency refuel (works only when stuck)", () => {
      const r = game.emergencyRefuel();
      say(r.ok ? `+${r.units} fuel. ${r.line}` : r.reason);
    }),
    button("TEST: add 5000 credits", () => {
      game.state = { ...game.state, credits: game.state.credits + 5000 };
      say("Added 5000 credits.");
    }, { test: true }),
    button("TEST: set credits to 10", () => {
      game.state = { ...game.state, credits: 10 };
      say("Credits set to 10.");
    }, { test: true }),
    button("TEST: set fuel to 0", () => {
      game.state = { ...game.state, fuel: 0 };
      say("Fuel set to 0.");
    }, { test: true }),
    button("TEST: fast-forward the trip to its end", () => {
      const end = game.state.travelEndMs;
      if (end === null) return say("No trip is running.");
      offsetMs += Math.max(0, end - clock.now()) + 1;
      const arrival = game.update();
      const free = game.lastFreeArrival;
      say(
        arrival
          ? `Arrived! Paid ${arrival.reward} credits${arrival.discovery > 0 ? ` + ${arrival.discovery} discovery credits` : ""}. ${arrival.debrief}`
          : free
            ? `Arrived. ${free.line}${free.discovery > 0 ? ` +${free.discovery} discovery credits.` : ""}`
            : "Not there yet.",
      );
    }, { test: true, disabled: !flying }),
    button("TEST: next job board (+6 game hours)", () => {
      if (flying) return say("Not during a flight.");
      offsetMs += 6 * HOUR_MS;
      say("Moved 6 game hours ahead. The board may have changed.");
    }, { test: true, disabled: flying }),
    button("TEST: start a new game", () => {
      offsetMs = 0;
      game = makeGame(false);
      dockCacheKey = "";
      say("New game started.");
    }, { test: true }),
  );
  app.append(row, h("div", { class: "msg" }, message));

  if (game.lastArrival && !flying) {
    const a = game.lastArrival;
    app.append(h("div", { class: "debrief" }, `Last delivery: +${a.reward} credits${a.discovery > 0 ? ` and +${a.discovery} discovery credits (new star system)` : ""}. ${a.debrief}${a.explorerRankUp ? ` EXPLORER RANK UP: ${a.explorerRankUp.rankName}!` : ""}`));
  }
  if (game.lastFreeArrival && !flying) {
    const f = game.lastFreeArrival;
    app.append(h("div", { class: "debrief" }, `Last free trip: ${f.line}${f.discovery > 0 ? ` +${f.discovery} discovery credits (new star system).` : ""}${f.explorerRankUp ? ` EXPLORER RANK UP: ${f.explorerRankUp.rankName}!` : ""}`));
  }

  // Free travel and exploring (stage F1)
  app.append(h("h2", {}, "10. Free travel and exploring (no job)"));
  app.append(freeTravelBox(flying));

  // Paint jobs (stage 4g)
  app.append(h("h2", {}, "11. Paint jobs (cosmetic only)"));
  app.append(paintJobsBox());

  // One shared universe (stage N2)
  app.append(h("h2", {}, "12. One shared universe: test save on another seed"));
  app.append(worldSeedBox());

  // My places and the flight plan (stage NAV-1)
  app.append(h("h2", {}, "13. My places and the flight plan"));
  app.append(navBox(flying));

  // Ship catalog
  app.append(h("h2", {}, "3. Ship catalog (numbers include upgrades)"));
  const shipTable = h("table");
  shipTable.append(h("tr", {}, ...["Ship", "Price", "Cargo", "Cabin", "Tank", "Owned", "Active", "Can buy", "Reason", ""].map((t) => h("th", {}, t))));
  for (const entry of game.getShipCatalog()) {
    const tr = h("tr");
    const actions = h("td");
    actions.append(
      button("Buy", () => {
        const r = game.buyShip(entry.ship.id);
        say(r.ok ? `Bought the ${entry.ship.name}.` : r.reason);
      }, { disabled: !entry.canBuy }),
      button("Switch", () => {
        const r = game.switchShip(entry.ship.id);
        say(r.ok ? `Now flying the ${entry.ship.name}.` : r.reason);
      }, { disabled: !entry.canSwitch }),
    );
    tr.append(
      h("td", {}, `${entry.ship.name} - ${entry.ship.description}`),
      h("td", {}, String(entry.ship.price)),
      h("td", {}, String(entry.stats.cargoCapacity)),
      h("td", {}, String(entry.stats.cabinCapacity)),
      h("td", {}, String(entry.stats.fuelTankSize)),
      h("td", {}, entry.owned ? `yes (fuel ${entry.fuel ?? "?"})` : "no"),
      h("td", {}, entry.active ? "ACTIVE" : ""),
      h("td", {}, entry.canBuy ? "yes" : "no"),
      h("td", {}, entry.reason),
      actions,
    );
    shipTable.append(tr);
  }
  app.append(h("div", { class: "scroll" }, shipTable));

  // Upgrades
  app.append(h("h2", {}, "4. Ship upgrades (every ship you own keeps its own)"));
  app.append(h("div", { class: "note" }, "Use TEST: add 50000 credits (section 2) first. Prices: 1500, 4000, 9000, 18000, 35000 per level."));
  for (const entry of game.getShipCatalog().filter((e) => e.owned)) {
    const st = entry.stats;
    const levels = entry.upgrades;
    app.append(
      h("div", { class: "box" },
        `${entry.ship.name}${entry.active ? " (ACTIVE)" : ""}: cargo ${st.cargoCapacity}, cabin ${st.cabinCapacity}, tank ${st.fuelTankSize}, fuel burn ${st.fuelBurnPercent}% of normal, comfort pay +${st.comfortBonusPercent}%   [levels: tank ${levels.tank}, hold ${levels.hold}, engines ${levels.engines}, comfort ${levels.comfort}]`,
      ),
    );
    const upTable = h("table");
    upTable.append(h("tr", {}, ...["Upgrade", "Level", "Next level does", "Price", "Reason", ""].map((t) => h("th", {}, t))));
    for (const o of game.getUpgradeOffers(entry.ship.id)) {
      const act = h("td");
      act.append(
        button("Buy level", () => {
          const r = game.buyUpgrade(entry.ship.id, o.track);
          say(r.ok ? `${r.line} (${r.price} cr)` : r.reason);
        }, { disabled: !o.canBuy }),
      );
      upTable.append(
        h("tr", {},
          h("td", {}, o.name),
          h("td", {}, `${o.level} / ${o.maxLevel}`),
          h("td", {}, o.effect),
          h("td", {}, o.nextPrice === null ? "-" : String(o.nextPrice)),
          h("td", {}, o.reason),
          act,
        ),
      );
    }
    app.append(h("div", { class: "scroll" }, upTable));
  }

  // Dock chooser
  app.append(h("h2", {}, "5. Where am I? (TEST teleport)"));
  const chooser = h("div", { class: "box" });
  const select = h("select");
  for (const d of dockList()) {
    const opt = h("option", {}, d.text);
    opt.value = d.id;
    if (d.id === (pendingSelect || s.currentDockId)) opt.selected = true;
    select.append(opt);
  }
  select.addEventListener("change", () => {
    pendingSelect = select.value;
  });
  chooser.append(
    h("div", { class: "note" }, "Pick a dock with passenger or tour jobs for your active ship, then teleport there. Counts only include jobs the active ship could take with a full tank."),
    select,
    button("TEST: teleport here", () => {
      if (flying) return say("Not during a flight.");
      game.state = { ...game.state, currentDockId: select.value, spacePlanetId: null };
      pendingSelect = "";
      say(`Teleported to ${dockLabel(select.value)}.`);
    }, { test: true, disabled: flying }),
  );
  app.append(chooser);

  // Ranks
  app.append(h("h2", {}, "6. Ranks"));
  const rankTable = h("table");
  rankTable.append(h("tr", {}, ...["Category", "Jobs done", "Rank", "Next rank", "Jobs to go", "Pay bonus", "Biggest job allowed"].map((t) => h("th", {}, t))));
  for (const r of game.getRanks()) {
    rankTable.append(
      h("tr", {},
        h("td", {}, r.label),
        h("td", {}, String(r.jobsDone)),
        h("td", {}, `${r.rankNumber}: ${r.rankName}`),
        h("td", {}, r.nextRankName ?? "(top rank)"),
        h("td", {}, r.jobsToNext === null ? "-" : String(r.jobsToNext)),
        h("td", {}, `+${r.rewardBonusPercent}%`),
        h("td", {}, r.maxReward === null ? "no limit" : `${r.maxReward} cr`),
      ),
    );
  }
  const rankRow = h("div", { class: "box" });
  for (const [kind, label] of [["TRADE", "cargo"], ["PASSENGER", "passenger"], ["TOUR", "tour"]] as const) {
    rankRow.append(
      button(`TEST: +4 ${label} jobs done`, () => {
        game.state = { ...game.state, completedJobs: { ...game.state.completedJobs, [kind]: game.state.completedJobs[kind] + 4 } };
        say(`Added 4 delivered ${label} jobs.`);
      }, { test: true }),
    );
  }
  rankRow.append(
    button("TEST: top rank everywhere", () => {
      game.state = { ...game.state, completedJobs: { TRADE: 99, PASSENGER: 99, TOUR: 99 } };
      say("All ranks are at the top.");
    }, { test: true }),
    button("TEST: back to rank 1", () => {
      game.state = { ...game.state, completedJobs: { TRADE: 0, PASSENGER: 0, TOUR: 0 } };
      say("All ranks reset.");
    }, { test: true }),
  );
  app.append(h("div", { class: "scroll" }, rankTable), rankRow);

  // Outposts
  app.append(h("h2", {}, "7. Outposts"));
  const offer = game.getOutpostOffer(s.currentDockId);
  const perks = game.getPerks();
  const outBox = h("div", { class: "box" });
  outBox.append(
    h("div", {}, `This dock: ${offer.dockName} (${offer.systemName}) - ${offer.isOutpost ? `an outpost, price ${offer.price} cr` : "a station (not for sale)"}${offer.owned ? " - YOURS" : ""}`),
    h("div", { class: offer.canBuy ? "ok" : "note" }, offer.canBuy ? "You can buy it now." : offer.reason),
    h("div", {}, `Perks active in this star system: fuel ${perks.fuelDiscountPercent}% cheaper, jobs ending here pay +${perks.deliveryBonusPercent}%`),
    button(`Buy this outpost${offer.price !== null ? ` (${offer.price} cr)` : ""}`, () => {
      const r = game.buyOutpost(s.currentDockId);
      say(r.ok ? `Bought for ${r.price} cr. ${r.line}` : r.reason);
    }, { disabled: !offer.canBuy }),
    button("TEST: add 50000 credits", () => {
      game.state = { ...game.state, credits: game.state.credits + 50000 };
      say("Added 50000 credits.");
    }, { test: true }),
  );
  const mine = game.getOwnedOutposts();
  outBox.append(h("div", {}, mine.length === 0 ? "You own no outposts yet." : `You own ${mine.length}: ${mine.map((o) => `${o.dockName} (${o.systemName})`).join("; ")}`));
  app.append(outBox);

  // Old saves
  app.append(h("h2", {}, `9. Old saves (universe version 1 -> ${UNIVERSE_VERSION})`));
  const oldBox = h("div", { class: "box" });
  oldBox.append(
    h("div", { class: "note" }, "An old save keeps credits, ranks, ships and upgrades. The ship moves to the start dock, a job in flight is cancelled (fuel back), each outpost is refunded and the delivered list is cleared."),
    button("TEST: turn this game into an OLD save and load it", () => playMovedSave(sampleOldSave()), { test: true }),
  );
  const box = h("textarea");
  box.rows = 4;
  box.cols = 60;
  box.placeholder = "Or paste a whole old save here (the text from localStorage lazy-freight.save)";
  box.value = pastedSaveText;
  box.addEventListener("input", () => (pastedSaveText = box.value));
  oldBox.append(
    box,
    button("Load pasted save", () => {
      try {
        const parsed: unknown = JSON.parse(pastedSaveText);
        const bad = checkSaveData(parsed);
        if (bad) {
          say(`That is not a usable save: ${bad}.`);
          return;
        }
        const save = parsed as SaveData;
        say(`Save is from universe version ${universeVersionOf(save)}.`);
        playMovedSave(save);
      } catch {
        say("That text is not a save (it is not valid JSON).");
      }
    }),
  );
  app.append(oldBox);

  app.append(...saveFileSection());

  // Job board
  app.append(h("h2", {}, `8. Job board of ${dockLabel(s.currentDockId)}`));
  const board: BoardEntry[] = game.getBoard();
  if (flying) app.append(h("p", { class: "note" }, "No board while you are flying."));
  else if (s.spacePlanetId !== null) app.append(h("p", { class: "note" }, game.whyNotDocked() ?? "No board while you float in space."));
  else if (board.length === 0) app.append(h("p", { class: "note" }, "This board is empty."));
  else {
    const sum = game.getBoardSummary();
    const info = game.getPlaceInfo();
    app.append(h("p", { class: "note" }, `Board: ${sum.total} jobs, ${sum.doNow} can do now, ${sum.afterRefuel} after refuelling, ${sum.never} too far. Range ${info.rangeLy} ly on a full tank, ${info.fuelRangeLy} ly on the fuel you have. Nearest other dock: ${info.nearestOtherDock ? `${info.nearestOtherDock.distanceLy.toFixed(1)} ly` : "none"}.${sum.message ? ` MESSAGE: ${sum.message}` : ""}`));
    const t = h("table");
    t.append(h("tr", {}, ...["Kind", "Load", "To", "Stops", "Distance", "Reward", "Trip", "Fuel", "Can the ship do it?", "Status", ""].map((x) => h("th", {}, x))));
    for (const e of board) {
      const j = e.job;
      const tr = h("tr");
      const act = h("td");
      act.append(
        button("Accept", () => {
          const r = game.accept(j.id);
          say(r.ok ? "Job accepted." : r.block.text);
        }, { disabled: e.block !== null }),
      );
      tr.append(
        h("td", {}, j.kind),
        h("td", {}, `${j.amount} x ${j.itemName}`),
        h("td", {}, dockLabel(j.destinationDockId)),
        h("td", {}, j.stops.length > 1 ? j.stops.map(dockLabel).join(" > ") : "1"),
        h("td", {}, `${j.totalDistance} ly`),
        h("td", {}, e.bonusPercent > 0 ? `${j.reward} cr (base ${e.baseReward} + ${e.bonusPercent}%)` : `${j.reward} cr`),
        h("td", {}, formatDuration(e.tripSeconds)),
        h("td", {}, String(e.fuelNeeded)),
        h("td", { class: e.reach === "now" ? "ok" : e.reach === "refuel" ? "" : "bad" }, e.reach === "now" ? `CAN DO NOW - ${e.reachText}` : e.reach === "refuel" ? `NEEDS FUEL - ${e.reachText}` : `TOO FAR - ${e.reachText}`),
        e.block ? h("td", { class: "bad" }, `BLOCKED [${e.block.code}]: ${e.block.text}`) : h("td", { class: "ok" }, "can take"),
        act,
      );
      t.append(tr);
    }
    app.append(h("div", { class: "scroll" }, t));
  }
}

/** A made-up player in universe 777: 12,345 credits, a Pocket Rocket, a paint job, one outpost bought for 7,000. */
function otherSeedSave(): SaveData | null {
  const OTHER = 777;
  let outpostId: string | null = null;
  for (const system of systemsNear(OTHER, START_POINT, 40)) {
    for (const dock of docksOf(OTHER, system)) if (!outpostId && dock.kind === "OUTPOST") outpostId = dock.id;
  }
  if (!outpostId) return null;
  const state = normalizeState({
    ...newGameState(startDockOf(OTHER).id),
    credits: 12_345,
    shipId: "explorer-pocket-rocket",
    ownedShips: { "cargo-crate-expectations": { fuel: 20 } },
    shipLiveries: { "explorer-pocket-rocket": { owned: ["standard", "paint-b"], worn: "paint-b" } },
    ownedOutposts: [outpostId],
    outpostPrices: { [outpostId]: 7_000 },
    outpostCount: 1,
  });
  return makeSaveData(OTHER, state, 0, Date.now());
}

/** The world seed section: plants a seed-777 save into the REAL game's storage, to try the carry-over. */
function worldSeedBox(): HTMLElement {
  const box = h("div", { class: "box" });
  box.append(
    h("div", { class: "note" }, "Everybody plays in one shared universe (seed 12345). A saved game from another seed is carried over when the game page opens: credits, ranks and ships come with you, outposts are paid back, explored places are forgotten."),
    h("div", { class: "note" }, "The button below REPLACES the real game's save with a made-up player on seed 777: 12,345 credits, a Pocket Rocket wearing paint-b, one outpost bought for 7,000. Close other tabs of the game first. Then open the normal game page (no ?dev=1): you should see 19,345 credits and the message about the rebuilt universe."),
  );
  box.append(
    button("Plant the seed-777 test save in the real game", () => {
      const real = getBrowserStorage();
      const save = otherSeedSave();
      if (!real || !save) {
        say("Could not make the test save (no storage, or no outpost found in universe 777).");
        return;
      }
      say(writeSave(real, save) ? "Done. Now open the normal game page (without ?dev=1). Expect 19,345 credits and the rebuilt-universe message." : "The browser refused to store it.");
    }, { test: true }),
  );
  return box;
}

/** The paint jobs section: every ship you own, its four paint jobs (ids only: the names live in the picture code), buy and wear. */
function paintJobsBox(): HTMLElement {
  const box = h("div", { class: "box" });
  box.append(h("div", { class: "note" }, `Every extra paint job costs ${LIVERY_PRICE} credits. The standard paint is free. Buying needs a dock. Putting on paint you own is free. Paint changes only the looks.`));
  const owned = [game.state.shipId, ...Object.keys(game.state.ownedShips)];
  for (const shipId of owned) {
    const ship = getShip(shipId);
    box.append(h("h3", {}, `${ship?.name ?? shipId}${shipId === game.state.shipId ? " (active)" : ""}: wears "${game.currentLivery(shipId)}"`));
    const table = h("table");
    table.append(h("tr", {}, ...["Paint job", "Owned", "Worn", "Price", "Reason", ""].map((t) => h("th", {}, t))));
    for (const row of game.getLiveryCatalog(shipId)) {
      const tr = h("tr");
      const actions = h("td");
      actions.append(
        button("Buy", () => {
          const r = game.buyLivery(shipId, row.id);
          say(r.ok ? `Bought the "${row.id}" paint for ${r.price} credits.` : r.reason);
        }, { disabled: !row.canBuy }),
        button("Wear", () => {
          const r = game.setLivery(shipId, row.id);
          say(r.ok ? `The ${ship?.name ?? shipId} now wears "${row.id}".` : r.reason);
        }, { disabled: !row.canWear }),
        // Not disabled on purpose: pressing it shows the plain refusal text.
        button("Try buy", () => {
          const r = game.buyLivery(shipId, row.id);
          say(r.ok ? `Bought "${row.id}" for ${r.price} credits.` : r.reason);
        }, { test: true }),
      );
      for (const cell of [row.id, row.owned ? "yes" : "no", row.worn ? "WORN" : "", row.price === 0 ? "free" : String(row.price), row.reason]) tr.append(h("td", {}, cell));
      tr.append(actions);
      table.append(tr);
    }
    box.append(table);
  }
  return box;
}

/** The free-travel section: places to fly to (this star system and the nearest others), with the plain numbers and reasons. */
// ------------------------------------------------------------ my places and the flight plan (NAV-1)

let planTarget = "";
const PLAN_PRESETS: { label: string; dx: number; dz: number }[] = [
  { label: "a dock 60 ly east", dx: 60, dz: 0 },
  { label: "a dock 300 ly south-west", dx: -210, dz: -210 },
  { label: "a dock 1,000 ly west (the plan shows the next 20 hops)", dx: -1000, dz: 0 },
  { label: "a dock 30,000 ly east (the rim side)", dx: 30000, dz: 0 },
];

function navBox(flying: boolean): HTMLElement {
  const box = h("div", { class: "box" });
  box.append(
    h("div", { class: "note" }, "MY PLACES: the start dock, your outposts, the last 10 docks you used and the places you starred (up to 30), one row each. The FLIGHT PLAN lists the docks to hop through to a far place; each hop is at most one full tank minus 1 fuel. Nothing flies by itself: use Fly hop 1."),
  );
  const row = h("div");
  row.append(
    button("TEST: make a test save (own the nearest outpost, two recent docks, one star)", () => {
      const docks = game.nearbyDocks(40);
      const outpost = docks.find((d) => game.getOutpostOffer(d.dockId).isOutpost);
      const others = docks.filter((d) => d.systemId !== game.currentSystemId());
      const recent = others.slice(0, 2).map((d) => d.dockId);
      const star = others[2];
      game.state = {
        ...game.state,
        ownedOutposts: outpost ? [outpost.dockId] : [],
        outpostCount: outpost ? 1 : 0,
        recentDocks: [...recent, ...game.state.recentDocks.filter((id) => !recent.includes(id))].slice(0, 10),
      };
      if (star) game.starPlace(star.dockId);
      say("Test save made: an outpost, two recent docks and one star were added.");
    }, { test: true }),
  );
  box.append(row);
  const places = game.getPlaces();
  const t = h("table");
  t.append(h("tr", {}, ...["Kind", "Place", "Star system", "Distance", "Fuel", "Can the ship do it?", ""].map((x) => h("th", {}, x))));
  for (const p of places) {
    const act = h("td");
    act.append(
      button(p.starred ? "Unstar" : "Star", () => {
        const r = p.starred ? game.unstarPlace(p.id) : game.starPlace(p.id);
        say(r.ok ? (p.starred ? "Star removed." : "Starred.") : r.reason);
      }),
      button("Plan route here", () => {
        planTarget = p.id;
        render();
      }, { disabled: p.isHere }),
    );
    t.append(
      h("tr", {}, h("td", {}, p.kinds.join(", ")), h("td", {}, p.isHere ? `${p.name} (you are here)` : p.name), h("td", {}, p.systemName), h("td", {}, `${p.distanceLy} ly`), h("td", {}, String(p.fuelNeeded)),
        h("td", { class: p.reach === "now" ? "ok" : p.reach === "refuel" ? "" : "bad" }, p.reach === "now" ? "CAN DO NOW" : p.reach === "refuel" ? "NEEDS FUEL" : "TOO FAR"), act),
    );
  }
  box.append(h("div", { class: "scroll" }, t));

  box.append(h("div", {}, h("b", {}, `Flight plan (ship range per hop: ${game.planRoute(game.state.currentDockId).rangeLy} ly)`)));
  const presets = h("div");
  const here = game.currentSystemId();
  const hereSite = getSite(seed, here)?.position ?? START_POINT;
  for (const preset of PLAN_PRESETS) {
    presets.append(
      button(`Plan to ${preset.label}`, () => {
        const d = nearestDocks(seed, { x: hereSite.x + preset.dx, y: hereSite.y, z: hereSite.z + preset.dz }, 1)[0];
        planTarget = d ? d.dockId : "";
        render();
      }),
    );
  }
  box.append(presets);
  if (planTarget === "") {
    box.append(h("div", { class: "note" }, "Pick a target above."));
    return box;
  }
  const plan = game.planRoute(planTarget);
  box.append(h("div", {}, `Target: ${plan.target ? `${placeLabel(plan.target.id.includes("/") ? plan.target.id : planTarget)}` : planTarget}   |   Status: ${plan.status}`));
  if (plan.message) box.append(h("div", { class: plan.status === "ok" ? "note" : "bad" }, plan.message));
  if (plan.hops.length > 0) {
    const ht = h("table");
    ht.append(h("tr", {}, ...["Hop", "Dock", "Star system", "Ly", "Fuel", "Refuel first?"].map((x) => h("th", {}, x))));
    for (const hop of plan.hops) {
      ht.append(h("tr", {}, h("td", {}, String(hop.index)), h("td", {}, hop.dockName), h("td", {}, hop.systemName), h("td", {}, String(hop.distanceLy)), h("td", {}, String(hop.fuelNeeded)), h("td", {}, hop.refuelBefore ? `YES (about ${hop.refuelCredits} cr)` : "no")));
    }
    box.append(h("div", { class: "scroll" }, ht));
    box.append(h("div", {}, `Total of the ${plan.hops.length} shown hops: ${plan.totalLy} ly, ${plan.totalFuel} fuel, about ${plan.totalRefuelCredits} credits of refuelling.${plan.moreHops ? ` The whole way is about ${plan.hopsTotalEstimate} hops.` : ""}`));
    const next = plan.hops[0];
    if (next) {
      box.append(
        button(`Fly hop 1 (${next.dockName})`, () => {
          if (next.refuelBefore && !flying) game.refuel();
          const r = game.freeTravel(next.dockId);
          say(r.ok ? `Flying to ${next.dockName}: ${r.fuelUsed} fuel, ${formatDuration(r.seconds)}. Ask for the plan again after you arrive.` : r.reason);
        }, { disabled: flying }),
      );
    }
  }
  return box;
}

function freeTravelBox(flying: boolean): HTMLElement {
  const box = h("div", { class: "box" });
  box.append(
    h("div", { class: "note" }, "Fly to a dock or to a planet without a dock, with no job. You pay fuel only. A trip is refused if you could not reach a dock afterwards. The first arrival in a star system pays 50 to 100 discovery credits, once."),
  );
  const row = h("div");
  row.append(
    button("TEST: set fuel to 3", () => {
      game.state = { ...game.state, fuel: 3 };
      say("Fuel set to 3.");
    }, { test: true }),
    button("TEST: set fuel to exactly what the nearest other star system needs (so that trip would strand you)", () => {
      const from = getSystem(seed, game.currentSystemId());
      const near = from ? systemsNear(seed, from.position, 40).find((x) => x.id !== from.id) : undefined;
      if (!from || !near) return say("No other star system is near.");
      const need = tripFuelCost(game.state, distanceBetweenSystems(seed, from.id, near.id) ?? 0);
      game.state = { ...game.state, fuel: need };
      say(`Fuel set to ${need}: exactly the trip to ${near.name}. The game should refuse it (you would arrive with 0).`);
    }, { test: true }),
    button("TEST: add 24 made-up explored systems (48 discoveries: the next arrival ranks up)", () => {
      const fake: Record<string, number> = { ...game.state.explored };
      for (let i = 0; i < 24; i++) fake[`fake:${i}`] = 1;
      game.state = { ...game.state, explored: fake };
      say("Added 24 made-up systems.");
    }, { test: true }),
    button("TEST: forget everything explored", () => {
      game.state = { ...game.state, explored: {} };
      say("Explored list cleared.");
    }, { test: true }),
    button("TEST: show the explored list as saved", () => {
      const text = JSON.stringify(game.state.explored);
      say(`Explored list (${Object.keys(game.state.explored).length} systems, ${text.length} characters): ${text.length > 300 ? `${text.slice(0, 300)}...` : text}`);
    }, { test: true }),
  );
  box.append(row);

  const here = getSystem(seed, game.currentSystemId());
  if (!here) return box;
  const systems = [here, ...systemsNear(seed, here.position, 40).filter((x) => x.id !== here.id).slice(0, 6)];
  const table = h("table");
  table.append(h("tr", {}, ...["Place", "What", "Star system", "Distance", "Trip", ""].map((t) => h("th", {}, t))));
  for (const system of systems) {
    const dockIds = new Set(docksOf(seed, system).map((d) => d.id));
    for (const planet of getPlanetsOfSystem(seed, system.id)) {
      const isDock = dockIds.has(planet.id);
      const dock = isDock ? getDock(seed, planet.id) : null;
      const check = game.canFreeTravel(planet.id);
      const ly = distanceBetweenSystems(seed, game.currentSystemId(), system.id) ?? 0;
      const act = h("td");
      act.append(
        button("Fly here", () => {
          const r = game.freeTravel(planet.id);
          say(r.ok ? `Flying to ${placeLabel(planet.id)}: fuel -${r.fuelUsed}, ${formatDuration(r.seconds)}.` : r.reason);
        }, { disabled: flying || !check.ok, title: check.ok ? "" : check.reason }),
      );
      table.append(
        h("tr", {},
          h("td", {}, dock ? dock.name : planet.name),
          h("td", {}, dock ? `${dock.kind.toLowerCase()} on ${planet.name}` : `planet without a dock (${planet.type.toLowerCase()})`),
          h("td", {}, `${system.name}${system.id === here.id ? " (here)" : ""}`),
          h("td", {}, `${ly.toFixed(1)} ly`),
          check.ok
            ? h("td", { class: "ok" }, `fuel ${check.fuelNeeded}, left ${check.fuelLeft}, ${formatDuration(check.seconds)}${check.newSystem ? `, NEW SYSTEM +${check.discoveryCredits} cr` : ""}`)
            : h("td", { class: "bad" }, check.reason),
          act,
        ),
      );
    }
  }
  box.append(h("div", { class: "scroll" }, table));
  return box;
}

/** Updates the "arrives in" text (real seconds left), without rebuilding the page. */
function tick(): void {
  const p = game.progress();
  if (countdownEl && p) countdownEl.textContent = formatDuration(p.remainingMs / 1000 / speed);
}

window.setInterval(() => {
  game.update(); // arrival redraws the page through the subscription
  tick();
}, 500);

render();
