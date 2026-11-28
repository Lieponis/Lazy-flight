# Report Agent 4l: S2d balance of the 3 starter ships (Andy's rookie numbers)

Status: numbers applied and the game-layer checks (CI "check-game", run by hand) are green on branch `s2d-balance`. NOT on main yet: the push to main was blocked, because the job-size change is in the universe files and needs the Lead's / Andy's go-ahead. The live game is unchanged. The full-test CI of main has not run on these changes (ui.test.ts passes in my local stand-in runner only).

## What Andy decided (2026-11-28)
- Rookie ships, tiny numbers. Cargo ship: cargo 6, tank 60, price 1,600. Passenger ship (Eggspress): cargo 2, 4 seats, tank 60, price 1,700. Explorer (Pocket Rocket): cargo 3, 2 seats, tank 80, price 1,650 (his option C; he gave cargo 2, I tested 3).
- "Offer smaller jobs and keep my numbers": job sizes were cut (a universe change, see below).
- The exact picks inside his ranges (cargo 6 / tank 60 / 60 / 80) were MY choice; flag to the Lead.

## Table BEFORE (today, 24 game hours, 3 seeds x 3 docks, greedy single ship, nothing bought)
| ship | cargo / seats / tank | price | job income per hour |
|---|---|---|---|
| Crate Expectations | 30 / 0 / 60 | 3,528 | about 1,500 |
| Eggspress | 6 / 12 / 100 | 7,350 | about 2,000 |
| Pocket Rocket | 10 / 2 / 110 | 3,528 | about 85 (broken: jobs too big for it) |

## Table AFTER (final, `npx tsx tests/sim/ship-sim.ts 24`)
Average over 3 docks: Crate Expectations about 550 credits/h, Eggspress about 720, Pocket Rocket about 575. Fuel is 6 to 15 percent of income, nobody got stuck. Exploring pays about 620 net per hour for any ship (not changed, and not ship-dependent).

Full output:
```
# Ship simulation: 24 game hours, speed 1, greedy single-ship play, no buying; seeds 12345, 777, 999
| ship | start | cr/h | jobs/h | avg trip min | trade/pass/tour jobs | fuel spent % | waiting % | stuck | takeable at first board | h to afford Crate | h to afford Eggspress | h to afford Rocket |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Crate Expectations | start | 564 | 1.75 | 6 | 42/0/0 | 6 | 89 | 0 | 2/6 | 4.4 | 6.3 | 6.3 |
| Crate Expectations | far outpost | 593 | 1.86 | 6 | 45/0/0 | 6 | 88 | 0 | 4/6 | 2.4 | 2.4 | 2.4 |
| Crate Expectations | far station | 503 | 1.61 | 6 | 39/0/0 | 7 | 90 | 0 | 3/6 | 0.5 | 0.6 | 0.5 |
| Eggspress | start | 881 | 4.14 | 8 | 49/35/16 | 13 | 41 | 0 | 2/6 | 1.5 | 1.6 | 1.5 |
| Eggspress | far outpost | 551 | 2.64 | 9 | 32/22/9 | 14 | 68 | 0 | 2/6 | 0.8 | 0.8 | 0.8 |
| Eggspress | far station | 727 | 3.44 | 9 | 40/30/12 | 15 | 52 | 0 | 4/6 | 1.3 | 1.4 | 1.4 |
| Pocket Rocket | start | 583 | 2.72 | 8 | 44/17/4 | 13 | 66 | 0 | 2/6 | 0.8 | 1.0 | 0.9 |
| Pocket Rocket | far outpost | 473 | 2.28 | 7 | 36/15/4 | 12 | 75 | 0 | 3/6 | 0.8 | 0.8 | 0.8 |
| Pocket Rocket | far station | 665 | 3.04 | 7 | 51/16/6 | 11 | 65 | 0 | 4/6 | 0.5 | 0.7 | 0.5 |

## Free exploring (no jobs): net credits per hour = discovery pay minus fuel bought; docks-only style
| ship | net cr/h | discoveries/h | fuel bought per h (units) |
|---|---|---|---|
| Crate Expectations | 622 | 23.5 | 119 |
| Eggspress | 622 | 23.5 | 119 |
| Pocket Rocket | 622 | 23.5 | 119 |
```

## What changed
- `src/game/ships.ts`: the 3 ships' cargo, seats, tank, price and the description texts.
- `src/universe/settings.ts` + `jobs.ts` (UNIVERSE FILE, not game numbers; Andy chose it): job sizes goods 1 to 8 units (was 5 to 40), passengers 1 to 4 (was 2 to 12); new settings `TRADE_REWARD_SCALE 1.1`, `PASSENGER_REWARD_SCALE 0.4`, `TRADE_BASE_PAY 200`, `PASSENGER_BASE_PAY 200` (flat pay per job, was 30 and 20). `UNIVERSE_VERSION` stays 3, so no save migration and no refund. The job boards (and the universe fingerprints in `tests/universe-v3.test.ts`) changed on purpose.
- `src/game/settings.ts`: `RANK_MAX_REWARD` cut to TRADE [400, 560], PASSENGER [200, 230], TOUR [390, 700] (was 800/1500, 900/1400, 2000/4000), so rank locks still cover about the same share of jobs.
- Tests: pinned numbers updated in game4b/c/d/e/g/i, ships-s2, ui.test.ts, universe-v3 (fingerprints). New tools: `tests/sim/ship-sim.ts` and `tests/sim/ship-sweep.ts`; `explorer-sim.ts` takes an optional ship.

## How to rerun
`npx tsx tests/sim/ship-sim.ts 24` (24 game hours; same seed = same output; about 1 minute).

## Risks and things for the Lead
1. **Job sizes and pay are in the universe files** (Andy agreed; needs the Lead's OK).
2. **Upgrade prices (1,500 to 35,000) and outpost prices (about 5,000 to 40,000) were made for the old richer economy.** The first upgrade now costs about the same as a whole ship. Needs a decision before Agent 6 QA.
3. **Hold upgrade (+10 percent per level) does nothing for tiny holds**: for example Eggspress cargo 2 and seats 4 show no change at levels 1 and 2 because of rounding. Suggestion: round up.
4. Paint costs 500, about a third of a ship.
5. Players with old saves keep their credits but their ships get smaller numbers (fuel is cut to the new tank). Andy knows.
6. The explorer has no real edge yet: exploring pays the same for all ships (the hops are short). Its niche is only the bigger tank (80).
7. Ship income numbers vary a lot with the dock (about 470 to 880), because jobs come in few big steps.
8. S3 (medium and large ships) can price from here: small ships are 1,600 to 1,700.

## For Agent 6
Check the first-ship time (about 2 to 4 hours from the start dock), the first upgrade price, the outpost prices, and that rank locks still appear in real play.
