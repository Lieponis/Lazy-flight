# WORLD SCALE RULE (Andy, 2027-01-02): planets must be big enough for the new outposts and stations

**Andy's rule:** an outpost must fit on ONE FACET (one flat triangle) of its planet. Stations must look small next to their planet. Status: RULE AGREED, numbers are a first estimate, NOT built yet. Work for Agent 3 (render) after Agent 8 finishes the outposts (final footprints).

## Today (the problem)
- Outpost ground ball (docked view): radius `DOCKED_GROUND_RADIUS` 150, detail 12 => 3,380 facets, each facet edge about 12 units. Old outposts were 8 to 28 wide, so they fitted. The new outposts are 230 to 270 wide: about 20 facets wide.
- Station planet (docked view): `DOCKED_STATION_PLANET_RADIUS` 150, detail 5 => 720 facets, edge about 26. The new stations are 150 to 200 wide: the station is BIGGER than its planet. Orbit altitudes are 8 (docked) and 30 (flight): far too low for a 200-wide station.

## The rule (maths)
1 unit = 1 crate = about 2 m. A flat facet is an equilateral triangle with edge `e`. The biggest circle that fits inside it has radius `e / 3.46` (0.289 e).
- Outpost footprint radius `r` (half the diagonal of its bounding box, measured from the centre that sits on the facet centre). First estimate from the concepts: Passenger Hub v4 about 147, Crunchworks about 143, Stackopolis about 151, Eureka Loop about 146 (Agent 8's pads may make them a bit bigger).
- Rule: facet edge `e >= 4.2 * r` (includes a 20 percent margin). With r about 150: **e about 630 units**.
- For the ground ball: `e = 1.0515 * R / (detail + 1)`. At detail 12: **R about 7,800**. (Detail 8: R about 5,400; detail 6: R about 4,200. Fewer facets = chunkier planet, both are fine. Agent 3 picks detail by the look and Andy approves A/B/C.)
- The outpost's centre must sit on the CENTRE of a facet, not on a corner. Today `outpostSpot` picks a spot on the ball; it must snap to a facet centre.
- Station planet: radius at least 10 times the station width, so about 2,000 to 3,000 at least (use the same planet as the ground ball if simpler). Orbit altitude (docked and flight) at least 1.5 times the station width, about 300.

## Knock-on effects for Agent 3 (list, not a brief yet)
1. Camera far plane and depth precision for a planet of radius 8,000 (check on the iPhone).
2. System view: outposts and stations are drawn as a fraction of the planet's drawn radius (`SYSTEM_OUTPOST_SCALE`, `SYSTEM_STATION_SCALE`). Scale by each model's measured footprint so they keep today's apparent size.
3. Station orbit speed: keep the same time per trip (300 s), the linear speed grows; check the sky, sun angle and ice cap rules still work.
4. Docked outpost camera framing (`outpostFraming`) and zoom limits for 270-wide models; the drifting camera.
5. Ship scale vs planet scale is unchanged (ships are 3 to 40 units).
6. Flight and landing animations that assume a small planet.
Measure the final footprints from the PORTED models, not from the concepts.

## Open question for later
How many facets the planet should show on the horizon (planet look) and whether the horizon should curve visibly: Andy decides with A/B/C when Agent 3 builds it.

## FINAL FOOTPRINTS (from the ported models, Agent 8, 2027-01-02) and final numbers
Sizes (W x H x L): stations Hexhaven 331 x 337 x 404, Haggle Harbour 404 x 395 x 277, Spanner Rock 348 x 373 x 534, Double Bubble 631 x 536 x 254 (docks on -X). Outposts: Passenger Hub v4 183 x 55 x 267, Crunchworks 266 x 83 x 210, Stackopolis 262 x 65 x 255, Eureka Loop 218 x 41 x 285. The outposts are not centred on the model origin: the game centres them by their bounding box (or the pads' centre), NOT by the origin.
Outpost footprint radius (half the diagonal of the bounding box in x and z): Passenger Hub 162, Crunchworks 170, Stackopolis 183, Eureka Loop 179. Largest r = 185.
- Rule e >= 4.2 r => facet edge **about 780 units**.
- Ground ball: radius **about 9,600 at detail 12** (about 6,700 at detail 8, about 5,200 at detail 6).
- Stations: the widest is Double Bubble, 631. Planet radius at least 10 times that, so 6,300 or more: use the SAME ball (about 9,600) for docked station and outpost views. Orbit altitude at least 1.5 times 631, so **about 950**.
This replaces the first estimates above.
