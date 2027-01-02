# Report: Agent 8 (PORTS) design 6, Stackopolis (outpost)

**Done.** Agent 9's Stackopolis rebuilt in game style (`src/render/assets/outpostsV2Stackopolis.ts`), asset id `outpost-stackopolis`, status PORTED (not wired into the game).
- Three landing pads on level ground in front of the control block: Large (44) straight ahead; Medium (20, right) and Small (9, left) on L-shaped covered walkways. Same pads and walkways as Crunchworks (the control blocks are the same size). Every walkway starts inside the control block and ends on its pad's edge (joined at both ends).
- Everything stands on y = 0 (no ground). Containers get colour, cranes are yellow, windows are single lit faces, blinking lamps on the cranes, rack tower, fuel tanks and control block. Colour schemes A/B/C are palette swaps only (same as Crunchworks).
- Checks: `npm run check` green; checker has no errors on all 3 schemes; pad tops level, ship boxes fit; nothing below y = 0; no missing faces (magenta overlay test from three sides).

**Link:** https://lieponis.github.io/Lazy-flight/models.html?page=model&asset=outpost-stackopolis (private tab).

**Numbers:** 12,878 triangles, 3 meshes, 1 material (provisional outpost budget 15,000 / 8 / 4). Size 262.2 x 65.3 x 254.6 (x -134 to +129, z -144 to +111). **Phone FPS: not measured yet.**

**For Agent 3 (anchors), all facing -Z:** parkingSmall (-45, 1.2, -60), parkingMedium (50, 1.2, -60), parkingLarge (0, 1.2, -122); padEntranceSmall (-40.5, 1.2, -60), padEntranceMedium (40, 1.2, -60), padEntranceLarge (0, 1.2, -100); beacon on the rack tower mast (101, 65.6, 32.2), dir up. The camp is NOT centred on the model origin: it lies x -134..129, z -144..111.

**Known issues:** none open. Colour scheme not yet picked (A stands).
