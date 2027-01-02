# Report: Agent 8 (PORTS) design 7, Double Bubble (station, docks on -X)

**Done.** Agent 9's Double Bubble rebuilt in game style (`src/render/assets/stationsV2DoubleBubble.ts`), asset id `station-double-bubble`, status PORTED (not wired into the game).
- The flat outer face of the entrance hub (on the outer end of the left sphere) has THREE docking gates: Large (low middle), Medium (upper left), Small (upper right). Rooms and doors from docs/SIZE-TABLE.md.
- **It docks on its -X side.** Built facing -Z like the others, then turned as one piece: all dock anchors carry the facing [-1, 0, 0] and the registry says `ports.facing [-1, 0, 0]`.
- Whole design is 3.5 times the concept (same shape) so the Large bay fits. The hub sticks out 1.05 concept units further than in the concept, so the sphere behind does not cut across the bays. Station is big: 631 x 536 x 254.
- Windows are single lit faces; red beacons blink; colour schemes A/B/C are palette swaps (same as Crunchworks).
- Checks: `npm run check` green; checker has no errors on all 3 schemes; no room intrusions, no blocked door rays; magenta overlay test clean; flat-surface clash scan clean except a few hairline overlaps at the dome tops.

**Link:** https://lieponis.github.io/Lazy-flight/models.html?page=model&asset=station-double-bubble (private tab).

**Numbers:** 17,908 triangles, 3 meshes, 1 material (provisional station budget 25,000 / 10 / 4). **Phone FPS: not measured yet.**

**For Agent 3 (anchors), all facing -X:** parkingLarge (-302.8, -19.3, 0), parkingMedium (-314.1, 7.3, 12), parkingSmall (-320.9, 7.3, -13.5); dockEntranceLarge (-327.3, -11.3, 0), dockEntranceMedium (-327.3, 11.3, 12), dockEntranceSmall (-327.3, 9.3, -13.5); bayCameraSmall/Medium/Large inside each bay; beacon on the drum top mast (0, 107.8, 0), dir up. The approach to the gates is from -X; the model is centred between the spheres.

**Known issues:** none open. Colour scheme not yet picked (A stands).
