# Retractable landing gear: animation for the current ships + a way to add it to future ships (Andy 2026-11-29)

Two agents, in this order: **Part G1 Agent 8** (models and the rule), then **Part G2 Agent 3** (animation in the game). Build on CURRENT main. One step at a time with Andy (Step N of M / DO max 3 / LOOK FOR / REPLY WITH), lean, A/B/C options for looks, Andy answers "matches / does not match". Suggestions labelled. Old retired ships are NOT touched.

## What Andy wants
Gear that really folds up when the ship leaves the ground and comes down again before it lands/parks, for the 3 current ships (Eggspress, Crate Expectations, Pocket Rocket), AND a simple, documented mechanic so any future ship (the 6 medium and large ones, S3) gets it by following a recipe, without code changes in the game.

## Lead's finding
The legs of each ship are already a separate group ("legs") built from small parts (shipsS1.ts eggLeg; shipsS1Cargo.ts makeLeg; shipsS1Explorer.ts "legs"), but the pipeline merges parts into 4 meshes per ship, so today the legs cannot move on their own.

## Part G1 (Agent 8): the models and the recipe
1. Make each leg (or each leg PAIR that moves together) its own object with a PIVOT ANCHOR at the hip: names like `gear1`, `gear2`, ... (numbered, no gaps, like engine1..N). Mesh budget: at most 8 meshes per ship (S1 rule), so merge the parts of one leg into one mesh per leg; if that is too many, merge mirrored legs in pairs and say so.
2. Catalog data for each ship (types.ts, one optional field `gear`): for each gear anchor the folded pose, as a rotation (axis and angle) and optionally a shift, plus whether the leg tucks into a hull bay (door optional, suggestion only). Folded legs must stay INSIDE or flush with the hull silhouette (no part poking out), never touch other parts, and the extended pose must stay exactly as approved (feet on one level, parking point unchanged).
3. Checker rule (like the engine rule): if `gear` is declared, every gear anchor exists, numbering has no gaps, folded pose keeps parts within the bounding box and does not leave the hull outside by more than a small tolerance; a test per ship.
4. Write a short recipe in docs/ASSET-PIPELINE.md ("How to give a ship retractable gear", 10 lines max, plain words) and update docs/STYLE-GUIDE.md section 8 (anchors) with the gear naming. Show Andy each ship's folded and extended pose in /models.html with a FOLD/UNFOLD button and a slider. Andy approves each ship ("matches"); numbers of triangles/meshes reported.
5. Not allowed: changes to src game code or the live look; the S1 models must keep their approved looks when extended.
Report docs/report-agent-8-gear.md (short): what changed, the recipe, pose values, new mesh counts.

## Part G2 (Agent 3): the animation in the game
1. A small generic animator: reads a ship's `gear` data and moves the gear anchors between extended and folded (smooth ease). Ships without `gear` data show no change (so future ships work automatically).
2. When: extended while docked/parked/floating at a dock and in the shipyard/start-ship preview; folds shortly AFTER lift-off (about when the ship is clear of the pad or station slot), stays folded in flight and warp, extends BEFORE touchdown during the approach, fully extended when parked. Bay/station take-off and landing follow the same rule. Show Andy 2 or 3 timings (A/B/C: quick, relaxed, slow), he picks. Cockpit view: no change.
3. Keep 60 fps on Andy's iPhone, no new draw calls beyond the extra gear meshes (report numbers), and the pose must always be extended when the page opens docked, after loading a save and when the tab returns from the background.
4. Tests: pure maths of the animation timeline (gear position over time per phase), and one that a ship without gear data is unchanged.
Report docs/report-agent-3s.md (short).

## Out of scope
Gear sounds (suggestion only, ask Andy), leg doors, wheels rolling, dust effects.
