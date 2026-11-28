# Report: Agent 8, stage S1, the 3 small new ships (2026-11-28)

Built on current main. Nothing in src/ game code, the 3 current ships, their tests or saves was changed. The new ships exist only in the model viewer (https://lieponis.github.io/Lazy-flight/models.html). All three are status DRAFT in the catalog (not yet in the game).

## What was built
Agent 9's approved designs (Eggspress, Crate Expectations, Pocket Rocket), rebuilt with a raised detail limit, anchors, sizes and paint options.

| Ship (asset id) | Triangles | Meshes | Materials | Size W x H x L (crates) | Paint chosen by Andy |
|---|---|---|---|---|---|
| Eggspress (passenger-eggspress) | 10,201 | 4 | 1 | 3.8 x 3.2 x 2.6 | C (Mint Green). Size NOT explicitly confirmed by Andy |
| Crate Expectations (cargo-crate-expectations) | 7,188 | 4 | 1 | 3.6 x 4.0 x 7.8 | A (standard). Size ok: 2x the Eggspress, bigger than the old Hauler |
| Pocket Rocket (explorer-pocket-rocket) | 7,136 | 4 | 1 | 6.0 x 2.0 x 6.5 | A (Arctic Teal, a cool scheme, no yellow/orange beside the blue canopy) |

Budget per small ship: 20,000 triangles / 8 meshes / 4 materials. All three are far under it.
Size rule used for "N times bigger": compare the longest side (Eggspress 3.8; Crate 7.8 = 2x; Pocket Rocket 1.7x = about 6.5). Andy asked for these ratios.

## Phone check
The three ships together in one scene (24,525 triangles) on Andy's iPhone: SMOOTH (his report, 2026-11-28; model not stated).
Budget recommendation: the limit of 20,000 per small ship can stay. Current ships use 7k to 10k each, so there is headroom. Note that a scene with 3 ships was tested, not a full system view with planet and station together.
Link: ...models.html?page=model&asset=explorer-pocket-rocket&livery=paint-a&buddy=fleet-s1&cam=0.5,0.35,24 (the "Size buddy" drop-down entry "PHONE CHECK: all 3 new ships").

## Files
- src/render/assets/shipsS1.ts (Eggspress, plus shared helpers strut, group, named, flames), shipsS1Cargo.ts (Crate), shipsS1Explorer.ts (Pocket Rocket)
- src/render/assets/conceptPort.ts: adapter that turns the concept models into game-kit meshes (orients every face outward, places parts on the real hull)
- src/render/assets/registry.ts (3 entries, SHIP_S1_BUDGET), types.ts (optional per-entry budget), checker.ts (budget merge, numbered engine anchors), style.ts (comment only; RULES.ship unchanged)
- src/render/assets/liveries.ts (ROLES for the 3 ids and LIVERIES_S1; the game's LIVERIES list is untouched)
- src/models.ts (viewer only: engine1-4 anchor colours, the phone-check scene)
- tests/assets.test.ts, docs/ASSET-CATALOG.md, docs/STYLE-GUIDE.md (anchor wording)

## Existing tests touched (least invasive)
- tests/assets.test.ts: per-entry budget is merged into the rules; livery minimum is 3 instead of 4 for ships that have a budget; plus 2 new tests for the engine anchor rule. Full suite: 1,439 passed.
- game4g.test.ts first failed when the new paints were put into LIVERIES, so they live in LIVERIES_S1.

## Rules decision (shared engine-anchor rule widened, Andy's request)
A ship may have engineL+engineR, OR engineMain, OR numbered engine1..N with no gaps. Crate has engine1-4 (upper left, upper right, lower left, lower right); Pocket Rocket has engine1 (left bulge), engine2 (right bulge), engine3 (dorsal); Eggspress keeps engineL/engineR. The game code never reads engine anchors today. The Lead may drop engineL/R in future.

## Anchors
All three: parking, eye, nose, plus engines as above. Flames and nav lights follow STYLE-GUIDE section 7. No weapons.
Notes for the wiring stage:
- The kit has ONE flame exit z for all flames. Crate's 2 belly pods have glow but no flames. Pocket Rocket's engine3 is dorsal and its flame starts at the side nozzles' z.
- In the final model the nose points toward -z. Anchor values are in final (placed) coordinates, ship standing on its pads at y = 0.

## Livery paint-area plan (for the later livery stage)
Roles per ship (liveries.ts ROLES): hull = paintWhite, panels = paintGrey, dark = metalDark, underside = underside, marks = one accent colour (Eggspress: blue, Crate: orange, Pocket Rocket: orange; the accent marks Eggspress top fin, Crate bands, Pocket Rocket wing-tip plates and probe plugs).
- Never repainted: canopy and visor glass, window panes, nav lights, flames, engine glow cores.
- Eggspress: hull = egg body and wings; marks = top fin.
- Crate: hull = body; panels = panes frames and plates; dark = engine block and vents; marks = two bands.
- Pocket Rocket: hull = body; panels = wings; marks = wing-tip plates and plugs.
Paints on file: Eggspress standard/B cream+yellow fin/C mint+teal fin; Crate standard/B hazard yellow/C teal line; Pocket Rocket standard (original orange, reference only)/A Arctic Teal (ice white, slate, teal)/B Rescue Red (red, white, charcoal)/C Night Graphite (graphite, light grey, cyan). Colour-theory rule from Andy: no blue next to yellow (the canopy glass is dark blue and cannot be repainted).
Open point: the Pocket Rocket "standard" is still the orange original. Andy picked paint A; the Lead can decide to make A the standard.

## Lessons for the next agent (all cost time here)
1. The concept viewers use double-sided faces, which hides inward faces. The game needs outward faces, so every closed or open piece must be oriented explicitly (conceptPort.bake, outwardFrom, twoSided).
2. Split every quad along its shorter diagonal, so left and right mirror exactly.
3. Add-ons like the canopy must be placed on the real hull surface by reading the hull's own triangles, not a formula. Glass ends must rise above the skin so no hull shows between glass and frame.
4. Which end of a part is "front" is easy to mix up (the model's nose points to -z). Check by anchors before editing.
5. Browsers keep an old cached copy of the viewer: use a private tab.

## Known issues, open points
- Eggspress size (3.8 x 3.2 x 2.6) was never explicitly confirmed by Andy.
- Left/right symmetry was proven by test only for Pocket Rocket; Eggspress and Crate by eye (the Crate roof antenna is single by design).
- "No interference" was checked by eye and by the checker, not by a full automatic overlap test.
- Phone smoothness tested for the 3-ship scene only.

## For the Lead
Next stage: wiring (switching the game's small ships to these models). Andy should send this report to the Lead.
