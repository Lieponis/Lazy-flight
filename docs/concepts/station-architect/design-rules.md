# Station Architect — Design Rules

Written after the first two approved designs (Passenger Hub, an outpost; Ring Habitat, a
station), to make the remaining six designs faster and more consistent. These are the concrete
lessons from doing the work, not theory. Andy: edit freely — this is meant to be a living
checklist, not a locked spec.

Andy's three standing rules still sit above everything here, on every design:
- Never change, add to, or remove a single triangle of his original uploaded model.
- Only scale it to game size / station size — never change its shape or proportions.
- For lights, use a single flat emissive face — never a 3D light fixture.

---

## 50 rules for OUTPOSTS (single-hub, no ring — Passenger Hub was the template)

**Reading the source model**
1. Never trust a round number for a dimension — measure it from the mesh (bounding box, face
   clustering) even when it "should" be a nice value.
2. Find docking-bay cavities by face-normal + plane-offset clustering, not by looking for holes
   in the boundary loop — a recessed cut-extrude has no boundary to find.
3. A triangle set's "outward" direction is not universal across the mesh — verify it numerically
   (does offsetting along the normal increase or decrease distance from the hub's own axis?) for
   each new triangle cluster; never reuse a sign convention from a different part of the same mesh.
4. Use connected-component clustering (shared-vertex union-find), not an azimuth-bucket filter,
   to separate mesh features that sit at similar angles but are actually different physical parts.
5. Keep the custom glTF/.bin parser approach — it reads the original export exactly as Andy
   exported it, with no risk of a third-party loader silently changing vertex order or precision.

**Scale and bay sizing**
6. An outpost gets exactly one docking bay class unless Andy asks for more — don't add bays to
   "balance" the design.
7. Default an outpost's one bay to small-class, since that's the only standard proven in-engine
   (11 × 6.5 × 13 game units, 9-wide pad) — ask Andy before sizing it medium or large.
8. If the raw opening in Andy's model is smaller than the target bay standard, the fix is a single
   uniform scale multiplier on the whole outpost — never stretch, skew, or resize one cavity alone.
9. Re-measure the target cavity's real width/height/depth after any scale change — don't assume
   the multiplier landed where you expected.
10. Keep one named scale constant (e.g. `SCALE`, `OUTPOST_SCALE_UP`) rather than scattering
    multiply-by-N literals through the file — the next pass needs to find it in one place.

**Attaching new detail to old geometry**
11. Every new detail (light, greeble, panel, vent) attaches to a face or cavity that exists in
    the original mesh — never invent a new structural feature Andy didn't model.
12. Work face-by-face: measure one face's real bounds (apothem, corner radius, z-span) before
    placing anything on it, rather than eyeballing a position.
13. Keep a short list of which faces are "free" (no cavity, no panel, available for greebling)
    vs. which are "claimed" (dock, panel mount) before adding any decoration — overlap is the
    single most common mistake in this whole process.
14. Small outposts have little surface area — prefer a few well-placed details per face over
    maximum density; "busy" reads as clutter fast on a small hull.
15. A single flat decal (light, placard, vent grille) is one quad — cheap. A structural line or
    frame (grid, beam, panel seam) is worth a thin extruded box instead of a flat plane once Andy
    asks for a "3D" look — it's barely more expensive and reads as real structure, not paint.

**Geometry / orientation math (the recurring bug class)**
16. `mesh.lookAt()` uses a default up-vector that can rotate an elongated (non-square) plane 90°
    from what you expect — for anything wider than it is tall (or vice versa), build the
    orientation basis explicitly (`Matrix4.makeBasis`) instead of trusting `lookAt`.
17. Never pass a `(0, 0)` or any other zero-length vector as a surface normal to an
    orientation helper — it normalizes to a degenerate basis and the result's rotation is
    effectively undefined, not "default." Always confirm the normal is non-zero before using it.
18. When reorienting a cylinder's default axis (Y) to a radial direction, bake the reorientation
    into the geometry (`geo.rotateZ(...)`) before applying the mesh's own azimuth rotation — don't
    set two separate Euler rotations on the mesh and hope the composition order works out.
19. A helper written for one surface type (e.g. a radial hex-wall normal) will silently produce
    wrong results on a different surface type (e.g. a flat horizontal panel, whose own normal is
    ±Z) — write a dedicated helper per surface family rather than reusing one that "mostly" fits.
20. After any orientation fix, re-derive the expected result by hand for one instance (not just
    "it looks plausible in the render") before trusting the same code pattern across many calls.

**Verification**
21. The sandboxed browser cannot reach the three.js CDN — don't rely on seeing real WebGL output;
    fall back to an offline matplotlib position/placement render for every self-check.
22. A position-only self-check (dots/wireframe, no real shading) catches placement and clipping
    bugs; it will NOT catch orientation bugs (a light facing the wrong way still "looks" right as
    a dot) — reason through orientation math by hand, don't rely on the render to catch it.
23. Before publishing, numerically re-verify any "offset from surface" claim (compute the actual
    distance from the true surface to the placed object) rather than trusting the formula once it
    compiles.
24. Run a JS syntax check (`node --check` on the extracted module script) before every publish —
    it's cheap and catches invalid-identifier and bracket-matching mistakes immediately.
25. Keep the repo-local copy of the viewer file in sync (`cp`) after every single publish, not
    batched at the end — a lost sync step is easy to forget later.

**Lighting**
26. One light = one flat emissive quad, full stop — never a bulb mesh, housing, or lamp fixture.
27. Keep light sizes consistent within one logical group (e.g. "the 3 top-deck nav lights") unless
    there's a stated reason for variation — an unexplained size mismatch reads as a bug, not design.
28. Check a light's placement radius against the nearest opening's radius before finalizing — a
    light can end up literally inside a hole in the hull if you only check azimuth, not radius.
29. Space repeated small lights (strobes, nav markers) as far as possible from any functional
    opening (dock, vent, hatch) — place them at the angular midpoint between openings, not just
    "nearby but offset."
30. Reuse one shared `MeshStandardMaterial` per light color/function rather than creating a new
    material per light instance — same visual result, far fewer objects for the engine to track.

**Density and greebling**
31. When Andy says "too sparse," increase actual feature count (more windows, more lines, more
    rivets) — don't just make the existing features bigger; both together read better still.
32. Rivets/bolts are cheap flat quads at line intersections — a fast way to add density without
    new structural shapes.
33. An isogrid or frame pattern on one face should be mirrored (same density, same layout logic)
    on every equivalent "free" face — an outpost with one busy face and two bare ones looks
    unfinished, not intentional.
34. Keep a margin between any two detail types that might occupy the same real estate (e.g.
    greebling vs. a panel-mount bracket) — check their z-ranges/azimuths don't overlap before
    adding either.
35. More detail is not free — re-run the JS syntax check and a placement render after any
    "densify" pass; it's exactly the kind of change most likely to introduce a copy-paste
    identifier collision.

**Workflow and process**
36. Work one outpost at a time, only moving to the next after Andy explicitly approves the
    current one — never get ahead of approval.
37. Once Andy has said his plain-text confirmation counts as approval, don't fall back to asking
    via a multiple-choice question for routine changes — only ask when something is genuinely
    ambiguous.
38. Publish early and often during iteration (every meaningful change), rather than batching many
    changes into one big publish — it's much easier for Andy to pinpoint what he's reacting to.
39. When Andy's feedback is ambiguous ("that one, no, the other one"), state your best reading of
    which element he means and act on it — don't stall the whole conversation on a clarifying
    question if a reasonable, reversible guess is possible.
40. Every real bug fix (not just a tweak) is worth one sentence of "what was actually wrong,"
    not just "fixed it" — Andy has caught several bugs this way that a silent fix would have
    hidden until the next complaint.

**Scope discipline**
41. Stay inside `docs/concepts/station-architect/` for any file write — never touch gameplay code,
    the universe generator, or other agents' folders.
42. Don't add a feature (a second dock, a rotating section, a visible interior) that's out of
    scope for "menu-driven gameplay, no landing, no free flight" without flagging it to Andy as a
    suggestion first.
43. Hand off only after a design is fully approved — write the one hand-over note, then push, then
    stop; don't pre-emptively start the next design's file structure.
44. Keep each outpost's viewer as its own self-contained HTML file/folder (matching the Passenger
    Hub precedent) rather than sharing mutable global state between designs.
45. Name constants and variables descriptively per design (`HUB_TOP_Z`, `LIGHT_SIZE_GAME`) instead
    of generic names — the next person (or future you) re-reading the file needs to understand it
    without re-deriving the measurements.

**Judgment calls specific to small structures**
46. An outpost usually reads better with fewer, bigger, well-lit details than a station does —
    don't copy a station's raw detail density onto a much smaller hull.
47. Prefer warm/functional light colors (white nav, red/green markers, amber accent) consistent
    with what's already approved for stations, unless Andy asks for a different palette per design
    — visual consistency across the universe matters more than per-design novelty.
48. If Andy's uploaded model has an awkward or very small "free" face, it's fine to leave it bare
    rather than force detail onto it — a clean bare face beats visibly cramped greebling.
49. When in doubt about whether a new mast/antenna/fixture should exist at all, treat it as a
    "suggestion" the way the project brief asks, and get a quick yes before modeling it.
50. Keep the final design visually legible from the standard menu/orbit camera distance — detail
    invisible at the normal viewing distance isn't worth the polygon cost.

---

## 50 rules for STATIONS (ring/spoke/hub structures — Ring Habitat was the template)

**Multi-class docking requirement**
1. A station must serve all 3 ship classes (small/medium/large) — identify which of the model's
   existing cavities maps to which class before doing anything else; don't assume the widest
   opening is automatically "large" without checking it clears the large-class standard too.
2. If no medium/large bay standard exists yet in the project docs, that's a blocker to flag to
   Andy immediately, not something to invent a number for yourself.
3. When all of a station's real cavities are narrower than even the small-class standard, the fix
   is a uniform whole-station scale-up, applied once at the top-level group — never resize
   individual cavities independently of each other.
4. After a whole-station scale-up, remember to also widen the camera's far plane, default distance,
   and `controls.maxDistance` — a bigger model that clips against the old camera limits looks broken
   even though the model itself is correct.
5. Re-verify every cavity's resulting size against its assigned class standard after the scale-up —
   don't just check the one cavity that originally drove the decision.
6. Keep each docking bay's class (small/medium/large) explicitly documented in a comment next to
   its azimuth/position constants — six to eight bays across a project is too many to keep in your
   head without a label.

**Scaling strategy**
7. Keep the whole-station scale factor as one named constant at the top of the file
   (`STATION_SCALE_UP`), applied via `root.scale.setScalar(...)` — never bake it into individual
   part positions.
8. A station-level scale multiplies on top of the existing hub/world `SCALE` constant — know which
   coordinate space (pre- or post-station-scale) every other constant in the file is written in,
   or position math will be off by that factor.
9. Landing pads and dock lights are placed in the SAME coordinate space as the hull they attach
   to (pre-station-scale "ring group space") — don't re-derive them in post-scale game units.

**Torus / ring / spoke geometry**
10. A torus's surface normal at parameter (theta around the ring, phi around the tube) is exactly
    `(cos(phi)cos(theta), cos(phi)sin(theta), sin(phi))` — derive any surface-mounted detail
    (window, light, panel) from this, not from a flat "radius at this height" approximation.
11. A flat-radius approximation for anything off the torus's equator (phi ≠ 0) will drift off the
    true surface the further from the equator it goes — the error grows with phi, so it's invisible
    near phi = 0 and glaring near phi = ±90°.
12. Parametrize ring-mounted detail by (theta, phi) pairs, not by "x, y, fixed-z-offset" — this is
    the single biggest source of "floating detail" bugs on a ring structure.
13. A ring's circumferential tangent (width axis for windows/panels) is
    `(-sin(theta), cos(theta), 0)` regardless of phi; the meridian tangent (height axis, around the
    tube) is `(-sin(phi)cos(theta), -sin(phi)sin(theta), cos(phi))` — keep both formulas on hand,
    they're reused for every ring-surface detail type.
14. Spokes connecting a hub to a ring: build the cylinder with its default axis reoriented via
    `geo.rotateZ(...)` baked into the geometry, then apply only a single azimuth rotation on the
    mesh — this is the proven-correct pattern; copy it exactly for conduits, collars, and any other
    radial member, don't re-derive the rotation composition from scratch each time.
15. Joint-collars (torus rings) at the inner and outer ends of a spoke read as real structural
    connections for very little polygon cost — a cheap, reusable "it's actually attached to
    something" cue.
16. A multiple-conduits-per-spoke layout should be spaced by a `side` offset (e.g. `[-1, 0, 1]`)
    perpendicular to the spoke's own axis, not just duplicated at the same centerline.

**Curved-surface detail placement**
17. Any flat decal (window, panel, strip) meant to sit on a curved surface needs its own
    orientation basis derived from that surface's real normal at that point — never reuse a flat
    hex-wall helper (whose normal is always purely radial, z=0) for a curved or tilted surface.
18. A solar panel's own face normal is ±Z (it's a flat horizontal panel), which is NOT the same as
    the radial hex-wall normal — build a dedicated helper per surface family (see outpost rule 19;
    this is the station-scale version of the same bug) rather than reusing one that "mostly" fits.
19. When wrapping repeated details (windows) in multiple bands at different phi angles, apply the
    SAME offset-from-surface margin at every band — a constant computed only for the equator band
    will be wrong (too far from the surface) at every other band if applied via flat radius instead
    of the real (theta, phi) formula.
20. Before trusting a "wrapped to the surface" claim, numerically check the actual distance from a
    sampled detail position to the true parametric surface at several different phi values, not
    just at phi = 0.

**Density and greebling at scale**
21. A station has much more surface area than an outpost — "sparse" complaints are common on the
    first detail pass; plan for at least 2–3x the per-face detail count of an outpost from the start.
22. Increase density across ALL applicable surfaces together when asked for "more detail, less
    sparse" — windows, light strips, nav markers, hub greebling, AND panel/solar-array details —
    not just the first one that comes to mind.
23. Windows on a ring look best in multiple (theta, phi) bands rather than one flat ring — vary
    band count, size, and spacing per band so it doesn't read as a dull repeated grid; offset
    off-equator bands angularly from the equator band for the same reason.
24. A second, different-colored accent light strip (e.g. amber inside a cyan main strip) adds
    visual interest for almost no extra cost — cheap way to break up a single monotone glow ring.
25. Greeble frame + isogrid infill + rivet dots is a proven three-layer density recipe for a flat
    hex face at station scale — frame first (structure), isogrid second (texture), rivets last
    (fine detail) — apply all three layers to every face in the same category, not just one.
26. When a grid/frame/isogrid pattern is asked to become "3D structure instead of surface body,"
    converting the flat plane to a thin extruded box (same width/length, small added depth) is
    enough — it stays cheap (about 10 extra triangles per line) while reading as genuinely raised.
27. Default extrusion depth for a "make it 3D" pass should be modest (a fraction of the line's own
    thickness) as a starting point — it's easy to extrude further on request, harder to judge the
    right amount blind on the first pass.

**Lighting at scale**
28. With many more lights on a station than an outpost, keep them grouped by function (dock rim,
    dock floor/pad, ring strip, ring nav/strobe, hub top nav, hub beacon) with one shared material
    per group — makes it fast to retint or resize a whole category at once.
29. A docking bay's rim lights (outer wall) and pad lights (recessed floor, where a ship actually
    parks) are NOT the same position — floor lights belong at the cavity floor depth, not at the
    outer rim depth; mixing the two up is an easy and very visible mistake (a ship appears to park
    on top of the hull instead of inside it).
30. A landing pad's long edge should run parallel to the station's central axis (not tangential) —
    orient it with an explicit basis (height axis = world Z), never `lookAt`, which can silently
    swap width and height on a non-square plane.
31. Nav/strobe lights placed on a flat deck near a central mast must be checked against that mast's
    own base-opening radius — a light can end up positioned inside the hole itself if only the
    angle (not the radius) was chosen with the opening in mind.
32. Space any repeated marker lights at the angular midpoint between the station's "claimed"
    azimuths (docking bays, major features) — on a 3-bay station, the free/greeble faces (60°
    from any bay) are also the natural home for this category of light.
33. Reuse the same emissive-material-per-function convention across every station — amber accent,
    cyan main strip, red/green nav, white strobe — so future stations feel like the same universe
    without re-deciding a palette each time.

**Geometry / orientation math (recurring bug class, station-specific instances)**
34. `lookAt()`'s default up-vector bug (rule 16 for outposts) is MORE likely to bite on stations,
    because there are more non-square planes (landing pads, long window strips) — default to the
    explicit-basis pattern for any station-scale plane from the start, don't wait to hit the bug.
35. The "degenerate zero-normal" bug (outpost rule 17) is easy to introduce when copy-pasting a
    detail-placement call across many similar lights — always carry the real (nx, ny, nz) through,
    never leave a placeholder `(0, 0)` in a copy-pasted call.
36. Conduit/spoke rotation-order bugs (outpost rule 18) recur anywhere a radial member is built —
    treat the proven spoke-building pattern as the canonical template for every future radial
    member (conduits, struts, antennae) rather than writing new rotation logic per feature.
37. A triangle cluster's outward-normal sign convention must be re-verified per cluster even
    within the same station model — a convention derived for one subset (e.g. solar-panel
    attachments) does not necessarily hold for a different subset (e.g. the main hull wall) of the
    very same mesh.
38. When two different helpers exist for "flat surface" (one for radial hex walls, one for a
    horizontal panel), make sure every call site uses the one matching its actual surface — a
    silent wrong-helper call doesn't error, it just produces a subtly or badly wrong orientation
    that's easy to miss in a quick glance.

**Verification**
39. For a station, run the full offline-render self-check (rule 21–23 for outposts) separately
    for EACH structural group (hub, ring, spokes, panels) — a single combined render is harder to
    read once the object count gets into the hundreds.
40. Print a numeric sanity check (e.g. max deviation from the true parametric surface) as part of
    any self-check script, not just a visual render — the actual number catches an error the eye
    can miss, especially for small offsets.
41. Count total new objects/triangles added in a density pass and sanity-check it's still a
    reasonable budget for a station (hundreds of extra triangles is fine; tens of thousands is
    not) before publishing.
42. Re-run the JS syntax check after every edit, no exceptions — a station file gets large and a
    single typo (e.g. a negative number baked into a variable name) is easy to miss by eye.

**Workflow and process**
43. Same rule as outposts: work one station at a time, in the brief's stated order, only moving on
    after explicit approval.
44. A "looks good" from Andy on a specific change (e.g. "pads now sit right") approves that
    change — it does not retroactively approve earlier changes he hasn't commented on; keep asking
    (or noting) about anything still open.
45. When Andy's explicit per-change text approval is in effect, still call out clearly what
    changed and why in the same message — brevity in the fix doesn't mean brevity in the
    explanation of what was broken.
46. Sync the repo-local copy after every single publish (same as outposts) — a station file is
    edited far more times per approval cycle than an outpost, making this easy to skip.

**Scope discipline**
47. Stay inside `docs/concepts/station-architect/` — same boundary as outposts.
48. A station's ring/spoke/hub split into multiple files (as Ring Habitat did) is fine and often
    clearer than one giant file — but keep the split consistent across stations so future agents
    (or future you) know where to look.
49. Flag any gameplay-adjacent idea that comes up while detailing a station (e.g. "what if ships
    could dock here") as a suggestion for the Lead, not something to start implementing.
50. Only write the station's hand-over note and push to `main` once the FULL design — base
    geometry, scale, docking bays, and all detail passes — is approved, not after an individual
    detail sub-step; a station has many more sub-steps than an outpost, so this is easy to jump the
    gun on.
