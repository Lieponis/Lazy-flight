# GAME MECHANICS v2 (design, Andy's answers 2026-12-31). NOT implemented. Nothing in the game changes until Andy says "start".

Ultimate goal: fast trips like Elite Dangerous (see docs/status.md, "ULTIMATE GOAL"). Prices, fuel, rewards and job timing get redesigned together; S2e (prices) is shelved until this is built.

## Decisions
### Travel
- Jump: take-off, then a JUMP splash of 3 to 10 seconds depending on distance, then land/orbit. Inside one system (planet to planet): no jump animation, a calm 3-second flight in front of the galaxy backdrop.
- Navigation: set a destination; the game plans the route A to B. Flying stays MANUAL, jump by jump. If the range allows it the route is ONE direct jump. A multi-jump route shows on the route where to refuel. (Builds on FLIGHT PLAN / NEXT HOP / MY PLACES.) Parked ships appear in navigation: the player can navigate to a parked ship to go and swap ships.
- Range: ELITE-STYLE: each ship has a maximum distance per jump and a jump uses fuel (not "tank = total range"). Exact numbers per ship and size class: to be designed.
- Game clock: exists ONLY for jobs with deadlines. A jump uses a little game time; jobs without deadline are not affected. A job that arrives LATE pays LESS (down to a minimum; never fails, never lose money).
### Fuel
- Buy at docks AND collect fuel from stars (new mechanic). Rules from Andy: (1) not every star can be used for refuelling; (2) ORBITING STARS means a FLIGHT mechanic (not double stars): the DESTINATION can be the star itself and the ship can ORBIT the star (like a planet or station); refuelling happens while orbiting a usable star; (3) the ship needs an UPGRADE to refuel from stars; (4) it must be RENAMED, not Elite's "fuel scoop" (Andy does not want to go too far into Elite territory; naming ideas to be proposed, Andy picks).
- Out of fuel far from any dock: PAID TOW to the nearest dock (the free emergency refuel is replaced; price to be designed so that a stuck player is never locked out: tow cost must be payable or a minimum).
### Jobs and trading
- Job types: keep trade, passenger, tour, exploring; ADD MULTI-STOP jobs (one job, several systems in a row).
- Pay rises with distance with a cap, so short jobs stay worth doing.
- GOODS TRADING (buy low, sell high, side mode, not the main income): clusters of systems across the galaxy have goods to sell; NOT every place has goods and NOT every place accepts goods (so trade routes are regional, to be generated from the seed).
### Ships and progression
- Medium ships: enough credits is enough. Large ships: credits PLUS a minimum rank.
- Upgrades: keep the 4 tracks (tank, hold, engines, comfort), 5 levels, per ship; ADD the star-refuel upgrade.
- Own many ships (no limit). A ship stays parked where the player left it.
- Ranks: keep per job type; they give pay bonuses AND unlock large ships, special jobs and far regions.
### Goals, stats, outposts
- NO end goal. Instead STATISTICS for the player to improve.
- Stats to track: explored systems and % of the galaxy; furthest from home and closest to / furthest from the centre; jumps, light-years, trips; credits earned, money spent, jobs by type, passengers, cargo; which planet and star types the player visits most.
- "Explored" = visited or flown through (docked or ended a jump in it).
- Display: a STATS screen plus MAP LAYERS (explored areas, furthest points).
- Milestones give UNLOCKS: special ship paints, badges, and special OUTPOSTS that cannot be bought but are unlocked by reaching a place (example: an outpost near the galaxy centre).
- Outposts become USEFUL ROUTE STOPS (refuel and rest stops on long routes: cheaper fuel, bonuses, parked ships). Buying outposts stays.

## Settled 2026-12-31 (jump range and star refuel)
- Jump range: SMALL ship max about 40 ly per jump; explorers go furthest in every size, cargo shortest, passenger in between; splash length 3 s (tiny hop) to 10 s (a jump at the ship's max range); fuel per jump GROWS with distance (long jumps cost more per ly than short ones).
- Star refuel: warm stars only (yellow, orange, white; red dwarfs too weak; blue giants and dead stars not usable); refuelling is a TAP-TO-HOLD mini-game (hold a button while a meter shows heat; always safe, no game over); upgrade levels make it faster/bigger. NAME: SUN SIPPER (Andy's pick).
- ARRIVAL: after a jump the ship arrives ORBITING THE STAR of the destination system; from there the player picks where to fly (planets, docks) with the calm in-system flight (about 3 s). Orbiting a star the player can: refuel (usable star + Sun Sipper), look around and take a photo (counts as exploring), and START THE NEXT JUMP from orbit without docking. (Impact: docks are no longer the arrival point; jobs/boards are only at docks.)

- TOW (settled): costs a PERCENTAGE OF THE PLAYER'S CREDITS (with a minimum; if the player has less than that, pays what he has and is still towed); takes the ship to the NEAREST DOCK. LATE JOBS: pay falls steadily the later it is, down to 50% (never below). DEADLINES: generous (a normal trip plus some waiting).

- GOODS (settled): about 1 IN 3 docks trade goods; about 12 goods; prices = clusters MAKE some goods and WANT others (profit grows with distance) PLUS a small random wobble per dock; traded goods use the SAME HOLD as jobs (you choose cargo space between jobs and goods).

- MULTI-STOP JOBS (settled): 2 to 4 stops, stops can be ANYWHERE (docks, stars, planets, special places); the JOB SETS THE OPTIMAL JUMPS and the player just follows the route (no route puzzle); pay = SUM OF THE LEGS PLUS A BONUS for finishing the tour.

- PAY AND RANKS (settled): pay grows with distance up to a CAP at about 500 ly; EIGHT ranks per job type; LARGE ships need a high rank in the MATCHING job type (large passenger ship = passenger rank, large cargo = trade rank, large explorer = exploring rank); medium ships only credits; far docks give their best, highest-paying jobs to ranked pilots (never a locked door: you can always fly anywhere); ranks also give pay bonuses and unlock special jobs.

- STATS (settled): STATS screen plus map layers: explored systems, travel trail, records (furthest from home, closest to the centre), where the player earned most. About 40 badges (distance, exploring, jobs, trading, ships, fun things). Special ship paints come from badges and a few big milestones. SPECIAL OUTPOSTS that cannot be bought and are unlocked only by reaching them: **67** of them (Andy's funny number) across the galaxy at landmarks, ONE OF THEM NEAR THE GALAXY CENTRE. Also: NO outpost can be bought within **300 ly of the galaxy centre**, so owning one there means something.

## Remaining details (to settle when briefs are written; Andy may add his own ideas any time)
1. Exact jump-range numbers for medium and large ships (small about 40 ly; explorers furthest), fuel-per-jump curve, splash-length formula.
2. Sun Sipper: upgrade price and levels, fill speed, usable star list (warm yellow/orange/white), heat-meter minigame design.
3. Tow: the percentage and minimum; late-pay curve; how often deadlines appear.
4. Goods: the 12 goods and their funny names, cluster size and generation rules, how many docks per cluster.
5. Multi-stop jobs: pay bonus size, how stops are shown on the route, how a stop at a star or special place is completed.
6. Ranks: thresholds for 8 ranks, what each rank gives, which special jobs exist, "far regions" depth.
7. The list of 40 badges, the special paints, the 67 special outposts' places and designs.
8. Build order: see docs/status.md (to be written with Andy).
9. Impact: most of src/game, saves (new version and migration), universe settings (jobs), UI (navigation, STATS, trading, tow, arrival at the star), render (jump splash, calm in-system flight, orbiting a star, Sun Sipper minigame), stations/outposts (arrival is at the star now), docs.
