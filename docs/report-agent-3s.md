# Report: Agent 3s (stage G2, landing-gear animator)

## What was built
- `src/render/gearmotion.ts`: pure timeline. `gearFoldAt(phase, elapsed, phaseSeconds, kind, times)` gives 0 (legs out) to 1 (folded), smoothstep-eased. `stepGear` limits the shown value to 2.5 strokes per second, so a skip, a quick finish or a tab coming back never snaps the legs. `parseGearTiming` reads `?gear=a|b|c`.
- `src/render/flight.ts` (`moveGear`, `setGearNow`): drives `applyFold` (G1) once per frame in `applyPlan`, next to the flames. Ships without gear data return early, so they are unchanged.
- `src/render/index.ts`: passes `?gear=` to the flight screen. Default is **B (relaxed)**, the timing Andy picked.

## Behaviour
- Station / outpost, leaving: legs out at lift-off, fold after the ship is clear (B: about 3.8 s station, 3.3 s outpost, 1.3 s stroke). Folded in warp.
- Station / outpost, arriving: legs come out before touchdown (B: 10.5 s / 5.5 s before the end), fully out when parked.
- **Planet without a dock (scenery): legs stay folded, leaving, arriving and floating** (Andy's request). This overrides the brief's "extended while floating".
- Docked screen, shipyard and start-ship preview never move gear, so they are always out. `begin`, `setShip` and `beginFloat` reset the pose, so opening the page docked, loading a save and returning from the background start extended.
- Cockpit view unchanged.

## Timings (seconds; A quick / B relaxed / C slow)
Stroke 0.8 / 1.3 / 2.0. Fold after: station 3.2 / 3.8 / 4.6, outpost 2.8 / 3.3 / 4.0. Unfold before the end: station 9.5 / 10.5 / 12, outpost 4.5 / 5.5 / 6.5. Short trips are clamped so the order never changes.

## Checks
- Tests: `tests/gearmotion.test.ts` (timeline per phase, kind and timing, monotonic fold/unfold, planet stays folded, rate limiter, test word) and `tests/gearunchanged.test.ts` (ships without gear data unchanged; ships with gear fold and return exactly as built). CI green.
- Andy checked on his iPhone: order of events (A/B/C compared, B chosen), planet and dock rules "matches", smoothness "matches".
- Draw calls: no new ones from the animator. The only cost is the leg meshes G1 already put in the models; the animator just sets their position and rotation (3 legs per ship, once per frame).
- Honest limit: Andy answered "matches" for speed without sending FRAME numbers, so I have no measured milliseconds.

## Known issues / notes
- Floating at a planet now shows folded legs (see above). If Andy wants them out while floating, change the `this.floating` target in `moveGear` to 0.
- Out of scope, not done: gear sounds (suggestion), leg doors, rolling wheels, dust.
- Test words (Safari only): `?gear=A|B|C`, with `?skytrip=1` and `?mapstats=1`.
