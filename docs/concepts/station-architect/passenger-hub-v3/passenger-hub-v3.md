# Passenger Hub outpost — hand-over note (concept, approved)

Agent: 10 (station & outpost architect). Approved by Andy 2026-12-31.
Model: `docs/concepts/station-architect/passenger-hub-v3/viewer.html`
(self-contained Three.js viewer — open directly in a browser, no build step).

## Role & personality

- Keeps today's established Passenger Hub character: dark-glass dome
  concourse, holo signage, a transit tube out to the city. This concept
  is grey-shape only — colour, glass material and cyan lighting are
  not part of this stage.
- Redesigned so one concourse serves **all three ship size classes**
  from a single hub, rather than one pad per outpost as before: a
  sprawling-but-clustered airport-terminal feel — grand, not cramped,
  but not spread into separate satellite buildings either.
- The one small funny touch is kept from today's asset catalog entry:
  a forgotten suitcase by a walkway.

## Key dimensions (SIZE-TABLE.md compliance)

| Part | Width/size | Position (x, z) |
|---|---|---|
| Large pad | 44 wide (padR 22) | (0, 42) |
| Medium pad | 20 wide (padR 10) | (-25.6, 13.6) |
| Small pad | 9 wide (padR 4.5) | (20.3, 10.8) |
| Dome concourse foundation | radius 11.5 | (0, 0) |
| Dome shell | radius 11, flatten 0.62 | (0, 0) |
| Transit tower foundation | radius 4.2 | (0, -14.5) — overlaps the dome's own foundation by 1.2 units (intentional, see below) |
| Reference ship boxes | small 7.8 / medium 14 / large 30 long | sit on their own pad, parallel to it |

All three pad footprints, and every pad-to-dome / dome-to-tower
clearance, were hand-checked against the size table and against each
other (no accidental overlaps between pads; the only deliberate
overlaps are at the dome/tower foundation join and at the tube→dome,
tube→pad joins, by design — see "What to keep" below).

## What to keep when Agent 8 rebuilds this

- **The layout**: dome + transit tower + three pads fanned close
  around the dome (not satellite buildings). Clearances were
  hand-verified — don't push the pads closer together.
- **The overlap/intercept principle**: every join (dome shell into
  its foundation, tower foundation into the dome's foundation, each
  tube into the dome wall, each tube into its pad) is built with a
  deliberate ~0.25–0.3 unit overlap rather than placed exactly
  tangent. That overlap is what reads as solidly built rather than
  floating/seamed. Keep that margin if rebuilding or retexturing.
- **Per-vertex ground curvature**: every wide flat shape (pads,
  foundations, the ground plate) is built by sampling the planet's
  local curvature at every one of its own vertices, not by anchoring
  at one point and tilting it. Needed for anything wider than a few
  units; reuse this approach for later outposts/stations, or
  coordinate with the real planet-terrain system if it differs from
  this concept's approximate paraboloid.
- **Exact-normal placement** for small single-anchor objects (lamps,
  ship boxes, the tower, the dome): orientation is set by aligning to
  the true analytic surface normal (a quaternion rotation), not an
  angle approximation. This is what makes the reference ship boxes
  genuinely parallel to the pad they sit on.
- **Isogrid lattice construction**: the dome's ribs and diagonal
  braces are lofted tubes sampled from the *same* sphere
  parametrization that builds the dome shell itself (radius 11,
  flatten 0.62) — not straight chords between two points. That's what
  makes the lattice visibly follow the dome's curvature. Reuse this
  method for any other domed structure later (Dome Habitat will need
  it).

## For Agent 8 specifically

- Every material here is placeholder flat grey — none of this is
  final colour, glass or lighting.
- No anchors (`parking`, `beacon`, `entrance`) are defined yet, per
  ASSET-PIPELINE.md — that's Agent 8's job. This concept only shows
  pad footprints/positions for fit-checking.
- Triangle counts are not optimized to the outpost budget (≤1500 tri)
  — this concept runs higher resolution for on-screen clarity.
  Treat shapes and positions as reference, not a final mesh.
- Keep the one small funny touch (the forgotten suitcase) in the
  final asset, per STYLE-GUIDE.md §11.

## Known issues / open notes

- Andy's exact words on the isogrid: "Its not an isogrid i imagined
  but now its better architecturally better" — he approved it as-is,
  but a denser/more literal triangulated isogrid pattern is a
  possible future refinement if ever revisited. Not a blocker.
- Two earlier draft revisions of this same outpost (never committed —
  only existed as since-deleted Claude artifacts) had real bugs:
  (1) inverted face winding on every pad/foundation, making them
  invisible from outside, and (2) tube centerlines lifted less than
  their own radius, burying them in the ground. Both are fixed in
  this build by (1) only ever building solid shapes from THREE's own
  built-in geometries (CircleGeometry/RingGeometry/CylinderGeometry/
  SphereGeometry/TubeGeometry) and just moving vertex positions,
  never hand-rolling a custom face/index buffer, and (2) a documented
  rule that a tube's centerline lift must exceed its own radius plus
  a margin. Worth keeping both disciplines for the remaining designs.

## Next

Agent 10 moves on to the next design in the brief's order: **Ring
Habitat** (station). Same process — reference-based multiple-choice
questions first, one self-contained concept viewer, iterate with
Andy, hand-over note + push only on his approval.
