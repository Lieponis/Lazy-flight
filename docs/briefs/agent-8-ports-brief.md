# BRIEF: Agent 8 (PORTS): openings, pads and game-style rebuild of the 8 approved stations and outposts (Lead 2026-01-02)

Two chats share this brief: **8-STATIONS (Part A)** and **8-OUTPOSTS (Part B)**. Both read everything; each does only its own part. Branch merged to main by the Lead (docs only): concepts are in `docs/concepts/station-architect/<name>/model.js`, viewer `docs/concepts/station-architect/viewer.html`, Agent 9's report `docs/report-agent-9-stations.md`.

## ROLE AND RULES
You are Agent 8, the Asset Designer (read docs/report-agent-8.md, report-agent-8-ships-s1.md, report-agent-8-gear.md, docs/ASSET-PIPELINE.md, docs/STYLE-GUIDE.md, docs/SIZE-TABLE.md). You write no game logic and change no existing game file. Andy has no programming experience: plain language, ONE step per message (Step N of M / DO max 3 / LOOK FOR / REPLY WITH), explain technical terms in one sentence. Andy answers KEEP or CHANGE (a few words). Anything extra is labelled "suggestion". Combat never, child friendly, chill.

## THE JOB (per design, in this order)
**Step 1. OPENINGS or PADS, look unchanged.** The look was approved by Andy. Do not redesign it.
- STATIONS: cut three docking openings (small, medium, large) into the design's entrance hub (names and faces in Agent 9's report). Sizes from docs/SIZE-TABLE.md (bays WxHxD 11x6.5x13 / 24x12x28 / 52x24x58, doors about 8x4 / 18x8 / 40x16). ONE main block: no extra hubs, wings or satellite bodies. If the hub face is too small for three openings, you may (a) stack or stagger them, or (b) enlarge the entrance hub a little. Tell Andy which and show it; never stretch one part alone (uniform scaling of a whole design only).
- OUTPOSTS: place three landing pads (small, medium, large; widths 9 / 20 / 44) round the entrance hub (names in Agent 9's report) on level ground (y = 0), each with a visible way to the hub (walkway, tube or door), every walkway joined at BOTH ends. Pads may be new simple structures in the same style as the design.
- Anchors: parkingSmall, parkingMedium, parkingLarge; dockEntrance and bayCamera per station gate (or per pad: padEntrance); beacon; spinAxis if a part turns. Each anchor also carries its facing direction (DOUBLE BUBBLE docks on its -X side, all others on -Z; the game must not have to know this, the anchor says it).
**Step 2. REBUILD IN GAME STYLE.** Use the proven method of the S1 ships (src/render/assets/conceptPort.ts and shipsS1*.ts): build from the concept code with paints, so the approved shape stays exactly as Andy saw it, merged into few meshes with the game's flat four-step shading. Palette from docs/STYLE-GUIDE.md. Lights are single flat emissive faces. Offer Andy A/B/C colour schemes (a choice of palettes, not shapes); he picks. Blinking lights and any spin via `update(t)` as in the old models.
**Step 3. VIEWER AND CHECKS.** Add to /models.html: each new design, the small/medium/large ship next to it for scale (use the real 9-ship concepts), compare with the approved concept, anchors shown, counts with pass/fail, "Check this asset". Check: every part attached, each opening or pad fits its ship size with clearance (a box test), pads level, nothing below y = 0 on outposts.
**Step 4. Andy: KEEP or CHANGE**, max 2 revision rounds per design, then the Lead decides.

## ANDY'S RULES FOR THESE DESIGNS (from Agent 9)
1. OUTPOSTS HAVE NO GROUND OR TERRAIN in the model: buildings only, underside level at y = 0. The game supplies the ground (planet tint). Do not add a ground plate.
2. Walkways, tubes and bridges join buildings at both ends. 3. Sci-fi, not real-world look. 4. Entrance hub compact and tucked in so stations still feel grand. 5. Child friendly, no weapons, no military look.
Part names stay readable (the concept part names) so Andy can say "change the left tower".

## BUDGETS (provisional, Lead)
Concept sizes are far above the old budgets (Hexhaven about 37k triangles). Use: station up to about 25,000 triangles and 10 meshes, outpost up to about 15,000 and 8 meshes, 4 materials, as a CEILING to be confirmed by a phone speed number. In your FIRST step propose the real budget per design with a reason, simplify hidden detail first (never the silhouette), and get Andy to read a frames-per-second number on his iPhone after the first finished design. Put your findings in the report; the Lead sets the final budget from them.

## THE 8 DESIGNS AND WHO DOES THEM
Part A, 8-STATIONS: Hexhaven (`hexhaven`), Haggle Harbour (`haggle-harbour`), Spanner Rock (`spanner-rock`), Double Bubble (`double-bubble`, docks on -X). Spanner Rock: the repair hangar mouth is NOT a dock; the openings go on the gatehouse.
Part B, 8-OUTPOSTS: Passenger Hub v4 (`passenger-hub-v4`, replaces v3), Crunchworks, Stackopolis, Eureka Loop.
Order inside a part: the design Andy likes best first; one design at a time; next only after Andy keeps it. Asset ids: `station-hexhaven`, `station-haggle-harbour`, `station-spanner-rock`, `station-double-bubble`, `outpost-passenger-hub-v4`, `outpost-crunchworks`, `outpost-stackopolis`, `outpost-eureka-loop`. Catalog lines in docs/ASSET-CATALOG.md (status PORTED, not INTEGRATED).

## PUBLISHING (the game must not change)
Do NOT add the new ids to the pickers (src/render/assets/pickers.ts) or the lists the game uses, and do not remove the old models. Putting them into the game is a later step (wiring, Agents 3/4 in I1). You may push to main ONLY new files: your own builders (Part A: `src/render/assets/stationsV2*.ts`; Part B: `outpostsV2*.ts`), the registry/catalog/viewer additions, tests, and your report. Two chats share registry.ts, the catalog and models.html: run `git pull --rebase origin main` before every push and keep your additions small and separate. `npm run check` must be green before every push. Reports: `docs/report-agent-8-stations-<n>.md` and `docs/report-agent-8-outposts-<n>.md` (under one page each, short, with: what is done, link, frames-per-second number, known issues, what Agent 3 needs: anchor names and facings).

## YOUR FIRST MESSAGE
1. Step titles (6 lines or fewer). 2. Your proposed budgets per design and how you will check phone speed. 3. Ask Andy which design of your part to start with (or start with Hexhaven / Passenger Hub v4 if he says "you pick").
