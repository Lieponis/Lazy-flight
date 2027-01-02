# SIZE TABLE (DRAFT for Andy's approval), Lead 2026-12-30

One unit = one standard cargo crate (about 2 m), as in STYLE-GUIDE section 4. Orientation, parking point and nose direction unchanged (ship nose -Z, origin = parking point). The old limit "any ship 2.5 to 8" is lifted for medium and large ships.

## Decisions (Andy 2026-12-30)
- Every ship is one of 3 SIZE CLASSES: SMALL, MEDIUM, LARGE.
- Bays by size: every station has a small, a medium and a large docking slot; the game sends the ship to the slot of its class.
- Everyone everywhere: every outpost AND every station can serve every size, so outposts get pads of all three sizes too.
- Outposts and stations are redesigned (new, bigger designs) to make that work.

## Ship classes
| Class | Longest side of the ship (units) | Examples today | Planned |
|---|---|---|---|
| Small | 3 to 8 | Eggspress 3.8, Pocket Rocket 6.5, Crate Expectations 7.8 | P1, C1, E1 |
| Medium | 10 to 18 | | P2 Droopliner, C2 Haul Monty, E2 Wanderwedge |
| Large | 22 to 40 | | P3 Snoozemarine, C3 Stacks McGee, E3 Halo There |
Rule: a medium ship is roughly 2 to 2.5 times the length of a small one, a large about 5 times (Andy's "N times bigger" rule from S1). Exact sizes of each of the 6 ships are set when Agent 8 builds them and Andy approves them in the viewer, inside these bands.

## Slots (what stations and outposts must provide)
Clearance rule: a bay is the ship plus about 25 percent on every side; a pad is the longest side plus about 15 percent.
| Class | Station bay (W x H x D) | Outpost pad (width) | Slot door |
|---|---|---|---|
| Small | 11 x 6.5 x 13 (as today) | 9 (as today) | about 8 x 4 |
| Medium | 24 x 12 x 28 | 20 | about 18 x 8 |
| Large | 52 x 24 x 58 | 44 | about 40 x 16 |
Consequences to design for: a station with all three bays is about 110 to 160 units across (today 36 to 45); an outpost with three pads becomes a landing field (about 70 to 110 across, today 8 to 28), with small, medium and large pads side by side and buildings sized to match. The small ships will look small next to a large station: that is wanted (scale feel), and Agent 3 sets camera distances per class.

## For the other agents
- Agent 8 (models): each ship has parking, eye, nose, engine1..N and gear1..N anchors as today; triangle budget for medium and large to be set after a phone check (concept sizes: Snoozemarine 73k triangles).
- Agent 3 (render): camera distance, bay camera and approach by class; planet-side view of pads; speed check on Andy's iPhone after each new station.
- Agent 4 (game): every ship has `sizeClass`; dock assignment picks the slot of that class. Stats and prices for medium and large are PLACEHOLDERS (draft) until the mechanics redesign.
- Open for later: slot traffic (ships of other players), out-of-range pads, what happens with outposts' fuel and shops.

## Update 2027-01-02
The 8 final station and outpost designs are the Agent 9 concepts in docs/concepts/station-architect/ (Passenger Hub v4 replaces v3). The numbers above are applied to them by Agent 8 (brief docs/briefs/agent-8-ports-brief.md). Concept sizes are already larger than the 110 to 160 / 70 to 110 estimate (stations 150 to 200 wide, outposts 230 to 270 wide); Agent 8 reports the final sizes.
