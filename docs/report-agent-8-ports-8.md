# Report: Agent 8 (PORTS) design 8, Eureka Loop (outpost)

**Done.** Agent 9's Eureka Loop rebuilt in game style (`src/render/assets/outpostsV2EurekaLoop.ts`), asset id `outpost-eureka-loop`, status PORTED (not wired into the game).
- Three landing pads on level ground in front of the control block: Large (44) straight ahead; Medium (20, right) and Small (9, left) on L-shaped covered walkways. Same pads and walkways as Crunchworks, moved forward because this control block's front face is at z = -79. Every walkway starts inside the control block and ends on its pad's edge (joined at both ends).
- Everything stands on y = 0 (no ground). Windows are single lit faces; blinking lamps on the ring, control block, garage and weather masts. Colour schemes A/B/C are palette swaps only (same as Crunchworks).
- Checks: `npm run check` green; checker has no errors on all 3 schemes; pad tops level, ship boxes fit; nothing below y = 0; magenta overlay test clean; flat-surface clash scan clean apart from two hairline overlaps inside the glass bridges.

**Link:** https://lieponis.github.io/Lazy-flight/models.html?page=model&asset=outpost-eureka-loop (private tab).

**Numbers:** 11,584 triangles, 3 meshes, 1 material (provisional outpost budget 15,000 / 8 / 4). Size 217.8 x 41.0 x 284.6 (x -95 to +122.8, z -185 to +100). **Phone FPS: not measured yet.**

**For Agent 3 (anchors), all facing -Z:** parkingSmall (-45, 1.2, -101), parkingMedium (50, 1.2, -101), parkingLarge (0, 1.2, -163); padEntranceSmall (-40.5, 1.2, -101), padEntranceMedium (40, 1.2, -101), padEntranceLarge (0, 1.2, -141); beacon on the control block roof mast (0, 37.3, -66), dir up. The camp is NOT centred on the model origin (ring centre is the origin): it lies x -95..122.8, z -185..100.

**Known issues:** none open. Colour scheme not yet picked (A stands).

**Revision 1:** rovers scaled to 0.4 (about Small-ship size).
