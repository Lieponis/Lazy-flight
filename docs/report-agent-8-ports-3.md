# Report: Agent 8 (PORTS) design 3, Haggle Harbour (station)

**Done.** Agent 9's Haggle Harbour rebuilt in game style (`src/render/assets/stationsV2HaggleHarbour.ts`), asset id `station-haggle-harbour`, status PORTED (not wired into the game).
- Three docking gates (Small / Medium / Large, sizes from docs/SIZE-TABLE.md) cut into the flat front face of the round exchange core: Medium on top, Large in the middle, Small below. The front centre panel of the concept was dropped (the gates are there); the raised ring frame moved out a little so it clears the door frames.
- Whole design 2 times the concept (uniform), so the Large bay (52 x 24 x 58) fits inside the core. Size 404.3 x 395.2 x 276.8.
- Colour schemes A/B/C (palette swaps only). Windows are single lit faces, blinking lamps on beacons, front ring and yard billboards, billboards have lit stripes.
- Checks: `npm run check` green; checker has no errors on all 3 schemes; every bay is open and clear; no missing faces (magenta overlay test from all sides and inside a bay).

**Link:** https://lieponis.github.io/Lazy-flight/models.html?page=model&asset=station-haggle-harbour (private tab).

**Numbers:** 18,840 triangles, 3 meshes, 1 material (provisional station budget 25,000 / 10 / 4). **Phone FPS: not measured yet** (Andy has not sent a reading).

**Known issues:** none open. Colour scheme not yet picked (A stands).

**For Agent 3 (anchors, all face -Z):** parkingSmall/Medium/Large (on the bay floor), dockEntranceSmall/Medium/Large (door plane, z about -130), bayCameraSmall/Medium/Large (back corner of each bay), beacon (top of the exchange tower mast, x 12, z about +137, dir up). Gates: Medium cy +20, Large cy 0, Small cy -17.25 (door bottoms sit on bay floors). Nothing on the station spins.
