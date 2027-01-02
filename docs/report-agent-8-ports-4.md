# Report: Agent 8 (PORTS) design 4, Crunchworks (outpost)

**Done.** Agent 9's Crunchworks rebuilt in game style (`src/render/assets/outpostsV2Crunchworks.ts`), asset id `outpost-crunchworks`, status PORTED (not wired into the game).
- Three landing pads on level ground in front of the control block: Large (44) straight ahead on a straight covered walkway; Medium (20, right) and Small (9, left) on L-shaped covered walkways. Every walkway starts inside the control block and ends on its pad's edge (joined at both ends). Pads have edge lights, yellow marks and blinking lamp posts.
- Everything stands on y = 0 (no ground). Windows are single lit faces; blinking lamps on spire, control block and arch; the power core glows; haulers keep their orange. Colour schemes A/B/C (palette swaps only).
- Checks: `npm run check` green; checker has no errors on all 3 schemes; pad tops level, ship boxes fit with clearance, nothing below y = 0; no missing faces (magenta overlay test from several sides).

**Link:** https://lieponis.github.io/Lazy-flight/models.html?page=model&asset=outpost-crunchworks (private tab).

**Numbers:** 10,036 triangles, 3 meshes, 1 material (provisional outpost budget 15,000 / 8 / 4). Size 265.6 x 83.3 x 209.6 (x -146 to +120, z -144 to +66). **Phone FPS: not measured yet.**

**For Agent 3 (anchors):** parkingSmall (-45, 1.2, -60), parkingMedium (50, 1.2, -60), parkingLarge (0, 1.2, -122), all facing -Z; padEntranceSmall (-40.5, 1.2, -60), padEntranceMedium (40, 1.2, -60), padEntranceLarge (0, 1.2, -100) (the pad edge where the walkway arrives; Small and Medium arrive from the side, so the approach to them runs along x); beacon on the crusher spire mast (-19, 83.7, 13), dir up. The model's centre is NOT the camp's middle: the camp lies x -146..120, z -144..66. For the world-scale rule measure this footprint, the pads make it deeper than the concept (209.6 instead of 105).

**Known issues:** none open. Colour scheme not yet picked (A stands).
