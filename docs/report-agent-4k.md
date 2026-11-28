# Report Agent 4k: S2 Part B (ships wiring in the game and save layer)

Status: DONE, on main (commits de25636, b8a984f). GitHub Actions "Build and publish" is green. Andy checked his old save on the live game: "Everything seems okay" (credits and ships; he did not report the notice text, so the notice itself is not confirmed by a human).

## What was built
- New ship ids = render model ids: `cargo-crate-expectations`, `passenger-eggspress`, `explorer-pocket-rocket`. Stats stay by role (Crate = old hauler, Eggspress = old liner, Pocket Rocket = old scout).
- Prices: Crate Expectations 3,528 (**Andy's choice, not from the brief; Lead please note**), Eggspress 7,350, Pocket Rocket 3,528.
- No limit on owned ships (nothing was ever coded; the shipyard list must cope with many ships).
- Start-ship choice for a NEW game: `STARTER_SHIP_CHOICES`, `newGameState(dockId, shipId)`, `new Game(seed, dock, clock, startShipId)`, `Game.startNewGame(shipId, dockId?)` (returns `{ok}` or `{ok:false, reason}`). Default Crate.
- Paint table replaced with S1 paints. "standard" = the ship's starting paint (Crate standard, Eggspress paint-c, Pocket Rocket paint-a per `STARTING_PAINT`). Sold: Crate [paint-b, paint-c], Eggspress [paint-b], Pocket Rocket [paint-b, paint-c]; price 500. Paint ids are per ship.
- Save version 1 -> 2 (`SAVE_VERSION`, `OLDEST_READABLE_SAVE_VERSION = 1`). `migrateSave` renames ships (ownedShips, upgrades, active ship), resets paint, keeps credits, fuel, cargo, job, outposts, place. Notice: `MESSAGE_NEW_SHIPS`; import warning: `WARN_OLD_SHIPS`. Old exported files still import.

## For Agent 5 (Part C, UI)
Use the API above. Show `MESSAGE_NEW_SHIPS` and `WARN_OLD_SHIPS` as already done by the save layer. Build the "choose first ship" screen with `startNewGame`.

## Known issues / suggestions
- Paint credits spent earlier are not refunded (refund-free move).
- The Eggspress's original A paint is not selectable (suggestion for Agent 3/8: add a paint-a id).
- I edited tests only outside my area: `tests/ui.test.ts`, `tests/floatpick.test.ts` (id renames), and `tests/merge-6h-oldsaves.test.ts` (maps old ids, expects paint dropped). Not edited: shipswiring and integration3d (render mapping).
- Start-ship choice not tried in a browser UI (no screen yet); covered by 19 new tests in `tests/ships-s2.test.ts`. Fixtures: `tests/fixtures/s2/`.
- Local test runner is a stand-in; the real proof is the green CI run.
