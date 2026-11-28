# Stage S2e brief (Agent 4): prices must match the new, slower earnings (Andy 2026-11-29)

Follow-up of S2d (docs/report-agent-4l.md). Build on CURRENT main. Step by step with Andy, A/B/C options, lean. Numbers and tests only (src/game, tests); no UI, no render. Run after Andy has seen the S2d table. Rerun the simulation: `npx tsx tests/sim/ship-sim.ts 24`.

Open points from S2d, with Lead's DEFAULT proposal for each (offer them to Andy as option A and add one B and C of your own):
1. **Upgrade prices** (1,500 / 4,000 / 9,000 / 18,000 / 35,000): the first now costs about a whole ship. Default: scale all by the same factor as ship prices fell, so the first upgrade is about 25 to 35 percent of a ship and the 5th is a long-term goal.
2. **Outpost price** (about 5,000 and up, OUTPOST_REFUND_ESTIMATE 20,000): far too dear for ~550 credits/hour. Default: scale by the same factor, keep the relation outpost = a goal of several evenings.
3. **Paint price** 500: about a third of a ship. Default: about 10 percent of a ship.
4. **Hold upgrade +10%** does nothing on tiny holds at levels 1 and 2. Default: round UP so each level gives at least +1 unit (cargo/cabin) when the base is under 20.
5. **Pocket Rocket exploring edge**: exploring pays about 620/h for every ship. Default: give the Pocket Rocket an EXPLORER bonus built in (for example +30 percent on discovery pay, it stacks with ranks) so the explorer is the best exploring ship but not the best earner on jobs. (This is a design addition: label it "suggestion" and let Andy decide.)
6. Emergency refuel amount (20) and refuel price (2/unit): check they still make sense with a 60 to 80 tank.

Report docs/report-agent-4m.md (short): before/after table, simulation numbers (credits/hour per ship, hours to first upgrade, ship 2, first outpost), what Agent 6 should check.
