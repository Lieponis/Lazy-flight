# Stage S2d brief (Agent 4): balance the 3 starter ships (Andy 2026-11-28)

Build on CURRENT main (after S2 part C). Andy wants the starter ships balanced BEFORE Agent 6 does the final QA of S2. Step by step with Andy (Step N of M / DO max 3 / LOOK FOR / REPLY WITH), lean, A/B/C options for the numbers, Andy answers. Never change code outside src/game numbers (ships.ts, settings.ts) and tests; no UI, no render. A save migration is only needed if you change a stored shape (you should not).

## Facts today (read src/game/ships.ts, settings.ts)
- A new game starts with ANY of the 3 for free, 200 credits. Fuel 2 per ly, refuel 2 credits per unit (outposts 20% cheaper). 60 seconds of travel per ly.
- Crate Expectations: cargo 30, cabin 0, tank 60 (range 30 ly), price 3,528.
- Eggspress: cargo 6, cabin 12, tank 100 (range 50 ly), price 7,350.
- Pocket Rocket: cargo 10, cabin 2, tank 110 (range 55 ly), price 3,528, explorer discoveries bonus.
- Upgrades: 5 levels, 1,500 to 35,000 credits per track. Earlier targets: first ship about 2.8 h of play (6h note).

## Andy's goals (Lead's reading, confirm with him in your first step)
1. A REAL CHOICE: none of the 3 is clearly best; each starts a different play style (Crate = bulk freight, short range; Eggspress = passengers and tours; Pocket Rocket = long range and discoveries).
2. Similar early earnings per hour for each ship doing its own job type (a few minutes of simulated play with the real jobs near the start dock), but different feel.
3. Prices of the second ship make sense relative to what each ship earns (the shipyard price list will also hold medium and large ships later, S3, so leave headroom: small ships clearly the cheapest tier).
4. Range/fuel: every ship can always reach at least a few jobs from the start dock and is never stuck at the start; the explorer reaches farther, the freighter needs refuelling more often.
5. Passenger vs cargo vs discovery income must not make one job type pointless.

## DO
1. Build a small simulation tool (a test helper or script under tests/ or scripts/, not in the game): for each ship from the start dock (and from 2 other docks of different kinds), play greedily with the real job board for N simulated hours (pick best credits per minute that the ship can take, refuel, repeat) and print credits per hour, jobs per hour, share of time spent refuelling, and time to afford each other ship. Same seed = same output.
2. Report the table to Andy in plain words: what each ship earns, where it is too strong or too weak.
3. Propose 3 options (A/B/C) for the numbers (cargo, cabin, tank, price; small changes to reward factors only if unavoidable, and say so). Andy picks; apply; rerun; show the final table.
4. Update tests that pin the numbers; keep everything else green. Update the shipyard descriptions only if a number they mention changes (text in ships.ts only).

## REPORT (short, docs/report-agent-4l.md)
The table before/after, what changed, the simulation tool and how to rerun it, risks (e.g. things that need S3: medium/large prices), what Agent 6 should check.
