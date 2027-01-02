# Report: Agent 8 (PORTS) design 5, Spanner Rock (station)

**Done.** Agent 9's Spanner Rock rebuilt in game style (`src/render/assets/stationsV2SpannerRock.ts`), asset id `station-spanner-rock`, status PORTED (not wired into the game).
- The gatehouse above the hangar mouth now has its flat closed front face with THREE docking gates: Large (lower middle), Medium (upper left), Small (upper right). Each gate has its room, door frame, lights and bay details. The hangar mouth below stays the open REPAIR HANGAR (deck, cradle, towers, part racks, clutter), not a dock.
- Whole design is 2.2 times the concept (same shape) so the Large bay fits; the gatehouse sits 0.5 concept units higher so the Large bay clears the rock.
- Rock = one merged low-poly mesh (colour hullDark, recoloured in schemes B/C). Windows are single lit faces; red beacons blink. Colour schemes A/B/C are palette swaps only.
- Checks: `npm run check` green; checker has no errors on all 3 schemes; no room intrusions; no blocked door rays; magenta overlay test clean (only hairline edge seams).

**Link:** https://lieponis.github.io/Lazy-flight/models.html?page=model&asset=station-spanner-rock (private tab).

**Numbers:** 13,930 triangles, 3 meshes, 1 material (provisional station budget 25,000 / 10 / 4). Size 347.9 x 373.3 x 534.0. **Phone FPS: not measured yet.**

**For Agent 3 (anchors), all facing -Z:** parkingLarge (0, 130.7, -123.2), parkingMedium (-12, 157.2, -134.6), parkingSmall (13.5, 157.2, -141.3); dockEntranceLarge (0, 138.7, -147.7), dockEntranceMedium (-12, 161.2, -147.7), dockEntranceSmall (13.5, 159.2, -147.7); bayCameraSmall/Medium/Large inside each bay; beacon on the radiator tip (0, 31.9, 261.5), dir up. The gates are HIGH on the model (y 130-160): the approach is from the front (-Z) at that height, above the hangar.

**Known issues:** none open. Colour scheme not yet picked (A stands).
