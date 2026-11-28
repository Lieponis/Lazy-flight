# Agent 3 report, stage S2 part A: the 3 small new ships are drawn everywhere

Live build: https://lieponis.github.io/Lazy-flight/ (main, CI green: 1452 tests). Andy checked each ship on his iPhone ("Matches" for Crate, Pocket Rocket, and the plain game with his own save; the Eggspress got no explicit "matches", he reported the frame number only).

## What changed
- **One choke point.** Every screen builds its ship through `buildShipModel` (docked, flight incl. launch, landing and floating, the shipyard pictures). `resolveShipId` in `integration.ts` now maps every game ship id to a new model: old ids show their equivalent by role (cargo-hauler -> Crate Expectations, passenger-liner -> Eggspress, scout -> Pocket Rocket), the new ids map to themselves, unknown ids give the Crate. `?ship=` accepts old and new ids. The old models stay in the catalog (marked RETIRED) but are not drawn.
- **Starting paints** (`STARTING_PAINT`, `paintFor` in `integration.ts`): when the game asks for "standard", a missing paint, or a paint the model does not have, the ship is shown in Andy's S1 choice: Eggspress paint C (Mint Green), Crate standard, Pocket Rocket paint A (Arctic Teal; the model's own "standard" is still the orange original, which the game never shows). Paints the model has (paint-a/b/c) are used as asked.
- Registry statuses of the 3 new ships set to INTEGRATED; catalog rows updated.

## Fit (real numbers from CI, units = crates)
Pad is 9 wide (half 4.5). Bay room 11 x 6.5 x 13; all four stations give the same room.
| Ship | Size W x H x L | Pad spare x / z | Bay spare L / R / front / back / top |
|---|---|---|---|
| Crate Expectations | 3.60 x 4.01 x 7.79 (z -3.32..+4.47) | 2.70 / **0.03** | 3.70 / 3.70 / 3.68 / **1.53** / 2.49 |
| Eggspress | 3.78 x 3.20 x 2.58 | 2.61 / 3.03 | 3.61 / 3.61 / 5.89 / 4.53 / 3.30 |
| Pocket Rocket | 6.08 x 1.99 x 6.57 | 1.46 / 1.00 | 2.46 / 2.46 / 3.50 / 2.93 / 4.51 |
All fit every bay and the pad (tests require at least 0.3 to every wall). **Tight spot:** the Crate's hull is not centred on its parking point (0.6 further back than forward), so on a pad its tail ends 0.03 from the pad edge. Suggestion for Agent 8 (not done): move the hull 0.5 forward so it has 0.5 at both ends.

## Speed
Andy's iPhone, docked view in a station bay with the Crate: FRAME 16.7 ms (60 fps), JS 0.4 ms; the Eggspress (the heaviest, 10,201 triangles) showed JS 0.6 ms. Pocket Rocket and flights: Andy reported "matches", no separate numbers.

## What Andy looked at
Docked in a station bay, launch, flight and landing for each ship (`?ship=ID&stationdemo=1&skytrip=1&mapstats=1`), flames at launch, and the plain game with his own save (own ship and shipyard pictures show the new ships).

## Known issues and notes for the next agents
- **Paint shop is inert for now:** the game still sells the old paint names (hazard-yellow, rescue-red...). On the new ships they fall back to the starting paint, so buying one changes nothing visible until Part B/C replace the paint table. I did not map old paints onto the new ships, because that would show colour combinations Andy never approved (for example yellow beside the Pocket Rocket's blue canopy).
- **Flames:** the kit has one flame exit for all flames. The Crate's belly pods have glow but no flame; the Pocket Rocket's dorsal engine has no flame of its own. Andy accepted what he saw.
- Part B: game ids still old. When ids are renamed, the render already accepts both. `STARTING_PAINT` in `integration.ts` is the one place that says which paint a new ship starts in; change it there if the game's paint table changes.
- Seen only through Andy's answers and screenshots; the Eggspress and Pocket Rocket flights were confirmed by his "matches" only.

## Tests
`shipswiring.test.ts` (12, CI): id mapping, starting paints and the old-paint fallback, paints never change shape, anchors (parking at origin, nose -z, eye inside hull, flames in the rear half), fit in the pad and every bay with 0.3 spare, and no render file names the old ship ids except the id table. `integration3d.test.ts` ship-id tests rewritten for the new mapping.
