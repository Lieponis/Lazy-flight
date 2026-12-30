# BUILD ORDER v2 (Lead, 2026-12-31): from today's game to "Mechanics v2"

Source of truth for WHAT: docs/design/mechanics-v2.md (Andy's decisions), docs/SIZE-TABLE.md (ship classes, bays, pads), docs/status.md (log). This file is HOW and IN WHAT ORDER. Nothing here is started yet except Track B step B1 (Agent 10, stations and outposts concept). Andy can reorder anything; the Lead keeps this file current after every stage.

## 1. Big picture
Two tracks that meet in the middle.
- **Track B, "Ports and ships"** (look and size): stations and outposts for all ship sizes, then the 6 medium and large ships. Mostly Agents 10, 8, 3.
- **Track T, "Mechanics"** (rules and feel): fast travel, fuel, jobs and trading, ranks, stats. Mostly Agents 4, 2, 3, 5.
They are independent until stage I1 (the meeting point), because the new travel flow can use the CURRENT stations and ships. Agent 6 (lean QA) checks at every milestone.

Milestones for Andy:
| Milestone | Name | What Andy can do afterwards |
|---|---|---|
| V2-M1 | Fast travel | Jump across the galaxy in seconds, arrive at the star, refuel with Sun Sipper, get towed if dry |
| V2-M2 | Ports and ships | Every station/outpost takes small, medium and large ships; all 9 ships exist in the shipyard |
| V2-M3 | Economy | Trade goods, multi-stop jobs, deadlines, ranks, large ships need rank |
| V2-M4 | Stats and unlocks | STATS screen, map layers, badges, special paints, 67 special outposts |
| V2-M5 | Release 2.0 | Sound, polish, final QA, published |

## 2. Rules for EVERY stage (from the project rules)
1. One stage = one small step with Andy (Step N of M, DO max 3 actions, LOOK FOR, REPLY WITH). Visual things get A/B/C options and "matches / does not match".
2. The stage ends with a working build and a link; the next stage starts only after the previous one is on main (or the branch) and green.
3. Agents build on CURRENT main. Tests stay green. Report = docs/report-agent-<n><letter>.md, short.
4. Lead checks every report against its brief, updates docs/status.md, writes the next brief. Andy pastes prompts and relays reports.
5. Before every stage that changes the save: Andy exports a SAVE FILE (MENU, SAVE FILE). Every save change = new save version + migration + tests including old exported files (Andy's real export is a test fixture).
6. Combat never. Max complexity for children; no way to lose money below zero; never a dead end (a stuck player can always be towed).
7. Suggestions are labelled "suggestion". Scope creep goes to docs/OUT-OF-SCOPE.md.

## 3. How to release without breaking the live game (DECISION for Andy)
Stages T1 (travel flow) rewrites how arrival, docking, fuel and trips work; its parts only make sense together. Options:
- **A. Branch + preview + one big merge (Lead recommends for T1 to T2).** Work on branch `mechanics-v2`, published at a preview link on the same site (same method as universe-v3: separate storage prefix so Andy's real save is never touched), safe copy branch `backup-before-mechanics-v2`, one merge when V2-M1 is green and Andy approves on his phone. Rollback = revert the merge commit.
- **B. Straight to main, stage by stage.** Every stage must keep the game playable on its own (old and new rules side by side behind a switch). More code, but each step is live at once.
Later stages (V2-M3 and onward) can go straight to main because they build on a stable base. Track B (ships and ports) always goes straight to main: it only ADDS models and, in I1, a size-class switch.

## 4. Track B: ports and ships (parallel to Track T)
| Step | Who | What | Input | Output / Andy checks |
|---|---|---|---|---|
| B1 | Agent 10 (Station Architect) | 8 designs in grey 3D: 4 outposts, 4 stations, each with small/medium/large slots or pads, by Andy's picks | docs/SIZE-TABLE.md | docs/concepts/station-architect/ notes + viewers; Andy approves each. IN PROGRESS (Passenger Hub approved) |
| B2 | Agent 8 | Rebuild each approved design in the game style, catalog entries, anchors per slot (parkingSmall, parkingMedium, parkingLarge, slot doors, bay camera points), budgets from a phone check | B1 notes | models in /models.html; speed number on Andy's iPhone; game still uses OLD ports |
| B3 | Agent 8 | Build the 6 medium and large ships (P2 Droopliner, C2 Haul Monty, E2 Wanderwedge, P3 Snoozemarine, C3 Stacks McGee, E3 Halo There) with gear (recipe in docs/ASSET-PIPELINE.md), starting paints A/B/C, livery zones. Can be a second Agent 8 chat (8b) so ports and ships run in parallel | docs/concepts/ship-architect/, SIZE-TABLE | models; Andy approves paints and sizes; phone check (Snoozemarine 73k triangles in the concept needs trimming) |
| I1 (MEETING POINT) | Agents 4, 3, 5, then 6 | `sizeClass` on every ship; the game assigns each ship to the slot of its class; new ports replace the old; camera in bay/pad by class; shipyard shows 9 ships (stats and prices of medium/large = DRAFT placeholders); save migration only if the shape changes | B2 + B3 + SIZE-TABLE | V2-M2. Andy checks: dock each size at a station and at an outpost; speed on iPhone |

Risks: the three-pad outposts and three-bay stations are much bigger than today (landing field 70 to 110 across, station 110 to 160 across): camera distances, planet-side view, and phone speed need checks at B2. Agent 8 has one long queue (8 ports + 6 ships): suggest two Agent 8 chats.

## 5. Track T: mechanics, stage by stage
### T1: Fast travel (the ultimate goal) -> part of V2-M1
**T1a Agent 4, "rules of the jump"**
- Elite-style range: each ship has `maxJumpLy` (small about 40, explorers furthest, cargo shortest, passenger between); fuel per jump grows with distance (curve in settings.ts); no more tank-is-range.
- Trips are no longer real time. Jump duration is data for the render: 3 s for a tiny hop to 10 s for a jump at the ship's maximum range (formula in settings). Same-system flights: about 3 s, no jump.
- Game clock exists ONLY for jobs with deadlines (jobs without deadline ignore it). Late jobs pay down to 50 percent. Deadlines generous.
- Route planner: a destination within range = ONE direct jump; otherwise a multi-jump plan that shows refuel stops (extends planRoute/nextHop; MAX_PLAN_HOPS and the 20-hop cost problem disappear).
- Arrival is ORBITING THE STAR of the destination system (no longer the dock). Docking = a calm flight from the star to a dock, then the existing landing.
- Save: new version; a trip in progress at migration time is completed instantly (player arrives at the destination star). Old nav targets kept.
- Output: tested rules + a simulation (extend tests/sim) of "how many jumps to the galaxy centre" per ship. Andy checks: numbers on a test page (no visuals).
**T1b Agent 3, "the look of the jump"** (can start in parallel with T1a once the data contract is agreed): JUMP splash (3 to 10 s, scaled to the jump), arrival at the star (system scene with the star, ship orbiting the star, the faint sky continues from the trip direction as in 3o/3p), calm 3-second flight between places inside a system (no warp), launch and landing sequences adapted (gear animation stays), Sun Sipper placeholder camera. Andy checks: A/B/C of the splash, orbit feel, speed on iPhone.
**T1c Agent 5, "the screens"**: arrival-at-the-star screen (what is here: star, planets, docks; fly there), destination and route display (refuel stops marked, direct if within range), NEXT JUMP from orbit, MY PLACES with parked ships (stub until T4), text for fuel and clock; remove "real time" wording; 320 px check.
**T1d Agent 6**: lean QA of T1 on the branch or main: old save migrates, a trip with each ship, jump times, no stuck states, iPhone speed, installed app update.

### T2: Fuel, tow and Sun Sipper -> V2-M1
- **T2a Agent 4**: tow (percentage of credits with a minimum, never below zero, to the nearest dock) replaces the free emergency refuel; Sun Sipper as a ship upgrade (price and levels designed with Andy; fill speed and size per level); usable stars = ORANGE, YELLOW, WHITE (StarType exists in src/universe/system.ts; RED_DWARF, BLUE, RED_GIANT not usable); check whether a system can have more than one star, else single-star only.
- **T2b Agent 3/5**: the tap-to-hold minigame (hold a button, a heat meter rises and falls, always safe, no game over; upgrade levels change the meter); photo mode at the star ("look around", counts as exploring); tow screen (friendly lines in the game's voice).
- **T2c Agent 6**: lean QA, then MERGE of the branch (if option A) = V2-M1. Andy checks: dry tank far from home, refuel at a warm star, photo, jump from orbit.

### T3: Economy -> V2-M3 (needs I1 for size classes only in T4)
- **T3a Agent 2** (universe): goods and clusters. About 12 goods (names in the game's silly voice, Andy approves); about 1 in 3 docks trade goods; clusters MAKE some goods and WANT others, plus a small random wobble per dock; all seed based. Multi-stop job generation (2 to 4 stops anywhere: docks, stars, planets, special places; the job gives the route). Pay with a cap at about 500 ly; far docks hold their best jobs for ranked pilots. Universe version bump if the output changes (UNIVERSE_VERSION), fingerprint tests updated on purpose.
- **T3b Agent 4**: buy and sell goods at docks (shared hold with jobs), deadlines and late pay, multi-stop job logic (legs, bonus, completion at stars/places), economy simulation and balance (this replaces the shelved S2e price brief: upgrade, outpost and paint prices are rebalanced here).
- **T3c Agent 5**: trading screen, multi-stop job card and route, deadline and late-pay display; job board with rank-locked jobs shown as "needs RANK n".
- **T3d Agent 6**: economy and reward balance pass with the simulation, lean QA.

### T4: Ships and ranks -> V2-M3 (after I1)
- **T4a Agent 4**: 8 ranks per job type (thresholds, pay bonuses, special jobs unlock), large ships need a high rank in the MATCHING job type, medium ships credits only, final stats and prices for the 6 medium and large ships (replace DRAFT), many ships parked where left, leaving a ship parks it at that dock; save migration.
- **T4b Agent 5**: shipyard (9 ships, locks with reasons), rank screens, swapping ships at a dock; navigation to a parked ship (MY PLACES list "SHIPS").
- **T4c Agent 6**: QA and balance.

### T5: Stats and unlocks -> V2-M4
- **T5a Agent 4**: statistics collected in the save (explored systems visited/flown through, furthest from home, closest to and furthest from the centre, jumps, light-years, trips, credits earned and spent, jobs by type, passengers, cargo, favourite star and planet types), compact and capped (explored cap exists); about 40 badges (list designed with Andy, first draft by Lead), special paints tied to badges and big milestones, rule: NO outpost can be bought within 300 ly of the galaxy centre.
- **T5b Agent 2**: the 67 special outposts: deterministic landmark places across the galaxy (one near the centre; rim, arm tips, far corners, odd places), each a docking place that is unlocked only by reaching it.
- **T5c Agent 3 + Agent 8/10**: map layers (explored systems, travel trail, records, where you earned most); unique looks for special outposts (Agent 10 designs, Agent 8 builds); special paints (liveries) for the unlock rewards (Andy heavily involved).
- **T5d Agent 5**: STATS screen, badges screen, unlock notices.
- **T5e Agent 6**: QA.

### T6: Polish and release 2.0 -> V2-M5
Agent 7: sounds (jump, star refuel meter, gear, tow), music tweaks, title screen note, final publish, sharing page; Agent 6: full QA, performance, regression; Lead: final docs, status and a short release note.

## 6. Dependencies (who waits for whom)
- T1a before T1c (screens need the rules); T1b can run next to T1a using the agreed contract (jump seconds, arrival point).
- T1 before T2. T2 before T3? No: T3a (universe) can start while T2 is built because it touches only universe generation; T3b needs T1a.
- I1 needs B2 + B3 + a `sizeClass` field; T4 needs I1.
- T5 needs T4 (ranks) and T3 (job stats); the 67 special outposts need B1 designs.
- V2-M1 = T1 + T2 merged and live; V2-M2 = Track B + I1; V2-M3 = T3 + T4; V2-M4 = T5; V2-M5 = T6.

## 7. Suggested order of work (one Andy-friendly sequence)
1. NOW: B1 (Agent 10 keeps designing, already running).
2. Next: T1a (Agent 4) and T1b (Agent 3) together, then T1c (Agent 5), T1d, T2, merge = V2-M1.
3. In parallel with 2, whenever Agent 10 is done: B2 and B3 (Agent 8), then I1.
4. Then T3 (economy), T4 (ranks and ships), T5 (stats), T6 (polish).
Andy's load: roughly 2 to 4 short check-ins per stage, each a few taps; the multiple-choice windows keep decisions small.

## 8. Details still to design (each is settled when its stage starts; see "Remaining details" in mechanics-v2.md)
Jump-range numbers for medium and large ships; fuel-per-jump curve; splash formula; Sun Sipper price/levels/minigame feel; tow percentage and minimum; late-pay curve; the 12 goods and clusters; multi-stop pay bonus; rank thresholds and perks; the 40 badges; special paints; the 67 outpost places and looks.

## 9. Open decisions for Andy (answer when asked)
1. Release method for T1 to T2: branch + preview + big merge (recommended) or straight to main with switches.
2. Whether Agent 8 gets a second chat so ports and ships run in parallel.
3. Whether the first mechanics stage (T1a/T1b) starts before Agent 10 finishes all 8 designs (recommended: yes).

## 10. Risks and safeguards
- Biggest risk: T1 touches arrival, docking, trips, fuel and saves at once. Safeguards: branch + preview, safe copy branch, SAVE FILE export, migration tests with Andy's real save, lean QA, rollback by reverting the merge.
- Performance: bigger ports and ships, orbiting stars, jump splash: iPhone speed number at each visual stage; budgets in docs/SIZE-TABLE.md and STYLE-GUIDE.
- Balance: three changes at once (range, fuel, pay) move the economy; the simulation (tests/sim/ship-sim.ts) is extended in T1a and T3b and its table is shown to Andy as A/B/C.
- Andy's time: stages are small; no stage waits for Andy longer than one answer.
- Copyright: designs come from Andy's references but must stay original (as in Agent 9's report).
- Scope: out of scope remains combat, free flight and planet landing; multiplayer and accounts. New ideas go to "suggestions".

## 11. Documents to keep current
docs/status.md (log), docs/design/mechanics-v2.md (decisions), this file, docs/SIZE-TABLE.md, docs/ASSET-CATALOG.md and docs/STYLE-GUIDE.md (new models and anchors), docs/OUT-OF-SCOPE.md, one report per agent stage, docs/briefs/ (one brief per stage, written by the Lead before the stage starts).
