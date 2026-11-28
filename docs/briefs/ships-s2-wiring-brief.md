# Stage S2 brief: the 3 small new ships REPLACE the 3 old ships in the game (Andy 2026-11-28)

Built by Agent 8 (S1, report docs/report-agent-8-ships-s1.md; models passenger-eggspress, cargo-crate-expectations, explorer-pocket-rocket, viewer /models.html). Each agent: one step at a time with Andy (Step N of M / DO max 3 / LOOK FOR / REPLY WITH), lean, "matches / does not match" for anything visual, suggestions labelled. Order: **3 -> 4 -> 5 -> 6**, each starts only after the previous one is on main with a green build. Back up first: Andy exports his SAVE FILE before the stage goes live.

## Andy's decisions (fixed)
- The 3 small new ships REPLACE the current 3 (cargo-hauler, passenger-liner, scout). Medium and large ships come in a later stage (S3), so in S2 there are only these 3.
- At the start of a NEW game the player picks his first ship from the 3 small ships. (Others will be bought in the shipyard once S3 exists.)
- NO limit on how many ships a player can own (the old max-3 rule is dropped; design shipyard/lists/save for many).
- Andy approves the starting paint of each ship (done in S1) and will be heavily involved in liveries later (not in S2).

## Lead defaults (Andy may change; agents ask him only if something is unclear)
- Stats stay as the old equivalent by ROLE so the economy is unchanged for now: Crate Expectations = old cargo-hauler stats, Eggspress = old passenger stats (cabin ship), Pocket Rocket = old scout stats. Real new stats/prices per size come with S3.
- Existing saves: a player who owns an old ship gets its equivalent (hauler -> Crate Expectations, liner -> Eggspress, scout -> Pocket Rocket). Livery/paint resets to the new ship's standard paint. A migration with a version bump and a refund-free move; tested; old save file still imports.
- Old models stay in the repo (catalog) but are no longer used by the game.

## Part A: Agent 3 (render)
Show the new models everywhere the old ones appear: docked, floating, flight, launch/landing, ship preview, map. Use the new anchors (parking, eye, nose, numbered engine1..N; engines/flames: the kit has one flame exit for all flames, Crate's 2 belly pods and Pocket Rocket's dorsal engine3 need a visible check). Nose points -z. Check size against stations/outposts (large ships may exceed the old 8-unit limit later; for these small ones check the bay and parking fit; tell Andy if a bay is too tight). Camera distances, cockpit view, the 3D "eye" anchor. Phone speed check on Andy's iPhone in a real system view (S1 only tested 3 ships in a viewer). Reply: what changed, speed numbers, what Andy checked.

## Part B: Agent 4 (game data and saves)
Ship definitions: new ids and names (Eggspress, Crate Expectations, Pocket Rocket) with the stats by role (defaults above); no ownership limit; start-ship choice in the game state for a NEW game (the UI is part C); save version bump and migration of old ship ids (and paint) with tests including old exported save files; the LIVERIES_S1 paints become the game's paints (keep game4g.test.ts consistent). Pocket Rocket "standard" paint = A (Andy's pick). Existing credits/fuel/cargo untouched.

## Part C: Agent 5 (UI)
New game: a "CHOOSE YOUR FIRST SHIP" screen with the 3 small ships (3D preview from Agent 3, name, one-line personality, role, cargo/cabin/tank numbers), phone friendly, reachable from the title screen, no impact on loading an existing save. Shipyard list must work with 1 to 9+ ships (scroll/pages), no "max 3" text anywhere. Check all text fits on a 320 px wide phone.

## Part D: Agent 6 (lean QA)
Only necessary checks: old save migrates, new game start choice works for each of the 3 ships, a trip with each ship (job, flight, landing, pay), save/load/export/import, iPhone speed and the installed offline app update, no console errors. Report with a MERGE/OK verdict.

## Not in S2
Medium/large ships, shipyard buying, prices, new stats, liveries for the new ships, station/outpost upgrades.
