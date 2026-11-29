# Report: Agent 8, stage G1, retractable landing gear for the 3 new ships (2026-11-29)

Brief: docs/briefs/ships-gear-brief.md, Part G1. Done on current main. No game code, current ships or saves changed. The extended look of all three ships is exactly as approved (triangle counts identical to before: 10,201 / 7,188 / 7,136).

## What was built
- Each leg is its own mesh with the hip as pivot, plus an anchor of the same name: `gear1` (nose leg), `gear2` (right main), `gear3` (left main). Each ship went from 4 to 7 meshes (limit 8), still 1 material.
- Folded pose data per ship in the registry (`gear: { legs: [{ anchor, axis, angle, shift? }] }`). The built pose is the extended one and is never changed.
- `applyFold(model, entry.gear.legs, t)` in src/render/assets/gear.ts: t = 0 legs out, t = 1 folded. Pure placing, no timing and no easing (the caller animates).
- Checker rule (checkGear in checker.ts) and tests.
- Viewer /models.html: "Landing gear (legs)" section with FOLD, UNFOLD and a slider (also `?fold=0..1` in the link). It glides in under a second.
- Recipe: docs/ASSET-PIPELINE.md ("How to give a ship retractable gear", 10 steps). Anchor naming: docs/STYLE-GUIDE.md section 8.

## Folded poses (approved by Andy)
| Ship | gear1 (nose) | gear2 (right) / gear3 (left) | How it moves |
|---|---|---|---|
| Eggspress | angle 0, shift [0, 0.9, 0] | same | Straight up 0.9, no turning, no sideways (Andy's wish). Approved. |
| Crate Expectations | x-axis, -2.4 rad | z-axis -2.4 / +2.4, shift [+-0.3, 0.5, 0] | Turns up and in. Andy: matches. |
| Pocket Rocket | x-axis, -2.0 rad, shift [0, 0.12, 0] | z-axis -1.7 / +1.7, shift [0, 0.12, 0] | Turns up and in. Andy: matches. |
Why not straight up for Crate and Pocket Rocket: their legs splay wider than the hull, so a straight lift leaves the feet outside the sides (tested lifts up to 2.6: main legs stay under 85% inside). Andy kept the turning fold (option A). Option B (shorter feet, straight up) was not chosen.

## Checker rule (gear)
Applies only to models that have gear anchors or a `gear` entry:
1. Anchors gear1..N with no gaps, one leg part per anchor, anchor exactly on the hip pivot.
2. One folded pose per leg (real axis, angle within +-180 degrees); no pose without a leg.
3. Extended: all feet on one level (within 0.02).
4. Folded: inside the body box (tolerance 0.05), at least 85% of each leg's corner points enclosed by the hull (rays in at least 5 of 6 directions hit the body), and no two folded legs closer than 0.05 (corner points).
Tests (tests/assets.test.ts): per ship legs exist and pass; fold then unfold returns the exact extended pose; a bad pose (angle 0.2) is caught; ships without gear are untouched; a gap in the numbering is caught. Full suite 1,489 passed.

## Files
src/render/assets/gear.ts (new), kit.ts (`gear()`), conceptPort.ts (`bake` makes gear meshes), types.ts (GearPose, `gear` on AssetEntry/AssetModel), checker.ts (checkGear, insideShare), registry.ts, shipsS1*.ts (`gearLeg`), src/models.ts (viewer controls only), tests/assets.test.ts, docs.

## What the wiring stage (G2) needs to know
- Read `model.gear` (leg meshes with `pivot`) and `entry.gear.legs`; call `applyFold` every frame with your own t and easing. Hips are at the gear anchors.
- Folded legs hide inside the hull, so no doors or covers are needed. Ships without `gear` data should simply not move.
- Flames, nav lights and glow are separate and unaffected.
- The Eggspress still has engineL/engineR plus gear1-3; the Crate and Pocket Rocket have numbered engines.

## Known limits (honest)
- "Inside the hull" is checked by sampling points and rays, not a full overlap test. It cannot detect a leg touching an internal part; there are none modelled inside the hulls today.
- Folded legs are checked against each other, not against wings or engines (they are outside the hull volume).
- Eggspress, Crate and Pocket Rocket pads sit flush at best; one render of the Pocket Rocket belly shows small dark marks that are existing hull details, not legs.
- Mistake worth knowing: one commit was pushed with one failing test (the fold test assumed turning). Fixed in the next commit; published build is green.
- Corrected size: Pocket Rocket is 6.1 x 2.0 x 6.6 (earlier report said 6.0 x 6.5).

## For the Lead
Andy should send this report to the Lead. Next: G2 wiring (animate gear on takeoff/landing).
