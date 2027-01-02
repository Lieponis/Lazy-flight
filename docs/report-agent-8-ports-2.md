# Report: Agent 8 (PORTS), design 2 of 8: outpost Passenger Hub v4 (kept by Andy 2027-01-02)

**Done.** `outpost-passenger-hub-v4` (status PORTED, 3 colour variants): Agent 9's round tiered hub, six wings, dome cab, tank farm, service drum with bridge and lattice masts, plus three landing pads in front: Small 9, Medium 20, Large 44 wide (square, top at height 1.2, level), each with a covered walkway joined at both ends (Large from the hub drum, Medium and Small out of the two front wing tips), lamp posts, guide lights, landing marks. The front-centre light mast moved sideways (x 30, z -112) because the big pad stands there. No ground is modelled; underside at y = 0.

**Link:** https://lieponis.github.io/Lazy-flight/models.html?page=model&asset=outpost-passenger-hub-v4&buddy=ports-ships-bays&compare=1

**Size:** 183.1 x 55.2 x 267.2. **Counts:** 14,630 triangles, 3 meshes, 1 material (budget 15,000 / 8 / 4). Checker: all 3 variants pass, including the new pad check (anchors and facing, level top, nothing below y = 0, real ship box fits each pad with clearance and free air above).

**Phone FPS:** not yet read (Andy did not send a number). Budgets stay provisional.

**Known issues / notes**
- Colour scheme A (white/teal) stands; B and C exist (`PASSENGER_HUB_SCHEMES`), Andy did not pick.
- Struts and ring bands are open (no hidden faces). Shared helper `loftRings` now makes sides and end caps face outwards together (fixes invisible faces on wing-shaped solids); Hexhaven unchanged (24,448 tris).
- Added `checkPads` (portChecks.ts), `ports.kind "pads"`, viewer buttons for pads; game bundle still includes the unused builder.

**For Agent 3 (all facing -Z):** `parkingSmall/Medium/Large` (on pad top, y 1.2), `padEntranceSmall/Medium/Large` (where the walkway meets the pad), `beacon` (top of the dome cab mast, up).
