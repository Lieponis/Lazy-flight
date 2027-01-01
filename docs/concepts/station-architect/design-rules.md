# Station Architect — Design Rules

**Rewritten for the no-source-model workflow.** Passenger Hub and Ring Habitat were both built by
measuring an uploaded CAD model. From here on there is no uploaded model — every future design is
built from scratch, in code, directly to spec. So Passenger Hub and Ring Habitat stop being "the
model we measured" and become **golden templates**: the literal structural pattern to copy and
reskin for every new design of that type, using Andy's theme/visual idea as the input that changes
the skin (shape details, materials, colors, motifs) while the proven skeleton (bay standard,
scale, part layout, construction order) stays the same unless Andy explicitly asks to change it.

Andy's three standing rules still sit above everything here:
- A station/outpost's docking bays must fit the one proven size standard for their class — never
  invent a new number.
- Only ever scale a whole design uniformly — never stretch or skew one part relative to the rest.
- For lights, use a single flat emissive face — never a 3D light fixture.

Andy: edit this freely, it's meant to be a living checklist.

---

## 50 rules for OUTPOSTS — Passenger Hub is the golden template

Passenger Hub is a **ground installation**, not an orbital hull: a planet-surface site with a
central hub building, a shared landmark tower, and three separate landing pads (one per ship
class) linked to the hub by tube walkways, all built on a curved local ground plane. That ground-
site layout — not a hex-prism body — is the real golden template.

**Starting point**
1. Start every new outpost from Passenger Hub's literal structure: a curved local ground plate, a
   central hub building + foundation, one shared landmark tower, three pads (small/medium/large)
   fanned close around the hub, and a tube walkway from the hub to each pad — not a blank scene.
2. Carry over Passenger Hub's proven numbers by default (pad radii 22/10/4.5, ship-box lengths
   30/14/7.8, hub/foundation radii, the tower's offset behind the hub) and only change what Andy's
   new theme requires.
3. Treat "one hub building + one shared tower + three pads, all close together, not spread into
   separate satellite buildings" as the one true outpost skeleton. A new theme (a freight yard, a
   fuel depot, a listening post) changes the hub building's shape and the tower's silhouette, not
   this overall site layout — don't quietly switch to a different layout without asking.
4. If a theme genuinely calls for a different site layout (pads not clustered around one hub, no
   shared tower, etc.), say so as an explicit suggestion to Andy before building it.
5. Build everything from THREE's own built-in geometries (`CylinderGeometry`, `BoxGeometry`,
   `SphereGeometry`, `CircleGeometry`, `RingGeometry`, `TubeGeometry`) and move only vertex
   positions for anything that must follow the ground's curvature — never hand-roll a custom
   face/index buffer. An early draft that did so got every pad's winding backwards, making them
   invisible from outside.

**Ground curvature (the load-bearing idea of this whole template)**
6. The outpost sits on a paraboloid approximating the planet's local surface
   (`groundHeight(x,z) = -(x²+z²)/(2·PLANET_R)`) — every new outpost reuses this exact function
   (or the project's real terrain system if one exists by then), not a flat plane.
7. Anything WIDE (ground plate, pads, foundations, tube paths) must sample the curvature at every
   one of its own vertices, so it's exactly tangent everywhere along its surface — anchoring it at
   one point and tilting the whole object is only valid for something small.
8. Anything SMALL enough to treat as one anchor point (lamps, ship boxes, the tower, a hub
   building) can use `placeOnGround`-style placement: drop it at `groundHeight(x,z)` and rotate it
   to the exact analytic surface normal at that point (via quaternion alignment) — not a
   small-angle approximation. This is what makes a reference ship box genuinely parallel to the
   pad under it.
9. A tube/walkway's centerline lift must clear the tube's OWN RADIUS above the curved ground it's
   passing over, or its lower half is buried regardless of how correctly the curvature-following
   math is done elsewhere. This sank every tube in an earlier draft; check this explicitly for any
   new tube path.
10. Every structural join (a building shell into its foundation, a tower foundation into the hub's
    own foundation, a tube into a wall, a tube into a pad) is built with a deliberate small overlap
    (~0.25–0.3 units) rather than placed exactly tangent — that overlap is what reads as solidly
    built rather than floating/seamed. Keep this margin for every new design.

**Site layout and pad standard**
11. An outpost serves all three ship classes from ONE site — build all three pads
    (small/medium/large) around the one shared hub, not one pad per separate outpost.
12. Build every pad to the proven standard directly: large 44 wide (padR 22), medium 20 wide
    (padR 10), small 9 wide (padR 4.5) — and check no two pad footprints overlap, and that each
    pad's clearance to the hub and to each other pad is real, not just eyeballed.
13. Place a reference ship box on each pad (small 7.8 / medium 14 / large 30 long, per
    SIZE-TABLE.md) using the same exact-normal ground placement as the pad itself, so the box sits
    genuinely parallel to its pad — useful for fit-checking future ship models against the site.
14. Keep the site's one shared landmark (in Passenger Hub, a tower with a sign + beacon) as a
    single feature for the whole hub, not duplicated per pad — it's what gives the site one
    coherent focal point instead of three disconnected little outposts.
15. A theme changes the hub building's shape (dome vs. shed vs. something else entirely), the
    tower's silhouette and purpose (signage vs. a crane vs. a dish), and the site's surface
    materials/colors/motifs — it does not change the pad sizes, the "one hub, one tower, three
    pads" layout, or the overlap/curvature discipline above.

**Structure and detail, reskinned per theme**
16. Every new detail attaches to the hub building, the tower, a pad, or the ground — don't invent
    an entirely separate structure outside this site layout without flagging it as a suggestion
    first.
17. Keep track of which zone of the hub building (or tower) is "free" vs. "claimed" by a functional
    feature (a door, a vent, a mount point) before adding decoration — overlap between two detail
    passes on the same zone is an easy, very avoidable mistake.
18. A domed or curved hub shell's ribs/lattice/isogrid must be lofted arcs sampled from the SAME
    sphere (or other surface) parametrization that builds the shell itself — not straight chords
    between two points — so the lattice visibly bows outward with the shell's own curvature,
    exactly like Passenger Hub's dome lattice does. Reuse this method for any curved shell.
19. Small outposts have little surface area per building — prefer a few well-placed,
    theme-appropriate details over maximum density; "busy" reads as clutter fast on a small hub.
20. A structural line or frame is a thin extruded box (reads as real structure); a pure decal
    (placard, vent grille, light, sign) is a flat plane — decide which each new detail is before
    building it, per the "3D structure vs. surface body" distinction Andy drew on Ring Habitat.

**Geometry / orientation math (general code lessons, independent of which template)**
21. `mesh.lookAt()`'s default up-vector can rotate an elongated (non-square) plane 90° from what
    you expect — for anything wider than it is tall (or vice versa), build the orientation basis
    explicitly (`Matrix4.makeBasis`) instead of trusting `lookAt`.
22. Never pass a `(0, 0)` or other zero-length vector as a surface normal to an orientation
    helper — it normalizes to a degenerate basis and the result's rotation is effectively
    undefined, not "default." Confirm the normal is non-zero before using it.
23. When reorienting a cylinder's default axis (Y) to a radial/world direction, bake the
    reorientation into the geometry (`geo.rotateZ(...)` etc.) before applying the mesh's own
    rotation — don't set two separate Euler rotations on the mesh and hope the composition order
    works out.
24. A helper written for one surface type (e.g. a flat horizontal deck, whose normal is ±Y/±Z) will
    silently produce wrong results on a different surface type (e.g. a curved dome shell, or a
    radial wall) — write a dedicated helper per surface family rather than reusing one that
    "mostly" fits.
25. After any orientation fix, re-derive the expected result by hand for one instance before
    trusting the same code pattern across many calls.

**Verification**
21. The sandboxed browser cannot reach the three.js CDN — don't rely on seeing real WebGL output;
    fall back to an offline matplotlib position/placement render for every self-check.
22. A position-only self-check (dots/wireframe, no real shading) catches placement and clipping
    bugs; it will NOT catch orientation bugs — reason through orientation math by hand, don't rely
    on the render to catch it.
23. Before publishing, numerically re-verify any "offset from surface" claim (compute the actual
    distance from the true surface to the placed object) rather than trusting the formula once it
    compiles.
24. Run a JS syntax check (`node --check` on the extracted module script) before every publish.
25. Keep the repo-local copy of the viewer file in sync after every single publish, not batched at
    the end.

**Lighting**
26. One light = one flat emissive quad, full stop — never a bulb mesh, housing, or lamp fixture.
27. Keep light sizes consistent within one logical group unless there's a stated reason for
    variation — an unexplained size mismatch reads as a bug, not design.
28. Check a light's placement radius against the nearest opening's radius before finalizing — a
    light can end up literally inside a hole if only the angle, not the radius, was checked.
29. Space repeated small lights (strobes, nav markers) at the angular midpoint between functional
    openings (dock, vent, hatch), not just "nearby but offset."
30. Reuse one shared material per light color/function rather than creating a new material per
    light instance.

**Density and greebling**
31. When Andy says "too sparse," increase actual feature count — don't just make existing features
    bigger; both together read better still.
32. Rivets/bolts are cheap flat quads at line intersections — fast density for very low cost.
33. A pattern on one "free" face should be mirrored (same density, same logic) on every equivalent
    free face — one busy face and two bare ones looks unfinished, not intentional.
34. Keep a margin between any two detail types that might occupy the same real estate — check
    their z-ranges/azimuths don't overlap before adding either.
35. Re-run the JS syntax check and a placement render after any density pass — it's exactly the
    kind of change most likely to introduce a copy-paste identifier collision.

**Workflow and process**
36. Work one outpost at a time, only moving to the next after Andy explicitly approves the
    current one.
37. Once Andy has said his plain-text confirmation counts as approval, don't fall back to a
    multiple-choice question for routine changes — only ask when something is genuinely ambiguous.
38. Publish early and often during iteration rather than batching many changes into one big
    publish.
39. When Andy's feedback is ambiguous, state your best reading of which element he means and act
    on it — don't stall on a clarifying question if a reasonable, reversible guess is possible.
40. Every real bug fix is worth one sentence of "what was actually wrong," not just "fixed it."

**Scope discipline**
41. Stay inside `docs/concepts/station-architect/` for any file write.
42. Don't add a feature out of scope for "menu-driven gameplay, no landing, no free flight"
    without flagging it to Andy as a suggestion first.
43. Hand off only after a design is fully approved — write the one hand-over note, then push, then
    stop.
44. Keep each outpost's viewer as its own self-contained HTML file/folder, matching the Passenger
    Hub precedent.
45. Name constants and variables descriptively, matching the units/meaning they had in Passenger
    Hub where the same concept recurs, so a future pass can compare designs at a glance.

**Theming and judgment calls**
46. When Andy gives a new theme idea with no further spec, propose the specific changes (color
    palette, surface motifs, one or two silhouette add-ons) as a short list before building, since
    there's no source model to fall back on if the interpretation misses — confirm the skeleton
    reuse (rule 1-4) is understood, then build.
47. An outpost usually reads better with fewer, bigger, well-lit details than a station — don't
    copy a station's raw detail density onto a much smaller hull.
48. Default to the palette conventions already established (white nav, red/green markers, amber
    accent) unless the new theme specifically calls for a different one — visual consistency
    across the universe matters more than per-design novelty.
49. If an outpost's theme implies an awkward or very small "free" face, it's fine to leave it bare
    rather than force detail onto it.
50. Keep the final design visually legible from the standard menu/orbit camera distance — detail
    invisible at normal viewing distance isn't worth the polygon cost.

---

## 50 rules for STATIONS — Ring Habitat is the golden template

**Starting point**
1. Start every new station from Ring Habitat's literal structure: one hex-prism hub, 6 spokes,
   one ring (torus), solar panels — built as parametric primitives, not a blank scene.
2. Carry over Ring Habitat's proven numbers by default (`RING_MAJOR_R`, `RING_TUBE_R`, spoke
   count and length, hub apothem) and only change what Andy's new theme requires.
3. Treat the hub-spoke-ring layout as the one true station skeleton. A new theme (a comms relay, a
   dome habitat, a starport) changes surface treatment, silhouette add-ons, and proportions, not
   the underlying "central hub connected by spokes to an outer structure" logic — don't quietly
   switch to a different base topology without asking.
4. If a theme genuinely calls for a different base topology (no ring at all, a double ring, a
   non-rotating docking arm), say so as an explicit suggestion to Andy before building it.
5. Build every part as actual low-poly primitives (`TorusGeometry`, `CylinderGeometry`,
   `BoxGeometry`) — never try to approximate a hand-modeled look with raw `BufferGeometry` vertex
   data; there's no source mesh to justify that complexity anymore.

**Multi-class docking, built to spec from the start**
6. Build each station's docking bays to the proven standards for their class directly — no more
   measuring a cavity and scaling the whole station up to match; size the openings correctly the
   first time.
7. A station must serve all 3 ship classes — decide at design time which of the (typically 3+)
   openings is small/medium/large and document it in a comment next to its azimuth/position
   constants.
8. Keep a single named whole-station scale constant even though it's no longer forced by a source
   mesh — it's still the one place future detail passes look for "how big is a game unit here."
9. Re-verify every bay's resulting size against its assigned class standard once built — don't
   just trust the numbers you typed.
10. Landing pads and dock lights are placed in the same coordinate space as the hull they attach
    to — know which space every constant in the file is written in before adding new geometry.

**Torus / ring / spoke geometry (this is the reusable engine, independent of theme)**
11. A torus's surface normal at parameter (theta around the ring, phi around the tube) is exactly
    `(cos(phi)cos(theta), cos(phi)sin(theta), sin(phi))` — derive any surface-mounted detail
    (window, light, panel) from this, never from a flat "radius at this height" approximation.
12. A flat-radius approximation for anything off the torus's equator (phi ≠ 0) drifts off the true
    surface the further from the equator it goes — invisible near phi = 0, glaring near phi = ±90°.
13. Parametrize every ring-mounted detail by (theta, phi) pairs, not "x, y, fixed-z-offset" — this
    is the single biggest source of "floating detail" bugs on a ring structure.
14. Ring tangent formulas to keep on hand for every new station: width axis (around the ring)
    `(-sin(theta), cos(theta), 0)`; height axis (around the tube) `(-sin(phi)cos(theta),
    -sin(phi)sin(theta), cos(phi))`.
15. Build spokes with the proven pattern: reorient the cylinder's default axis via `geo.rotateZ(...)`
    baked into the geometry, then apply a single azimuth rotation on the mesh — copy this exactly
    for conduits, collars, or any other radial member on every future station.
16. Joint-collars (small tori) at the inner and outer ends of a spoke read as real structural
    connections for very little polygon cost — reuse this on every station, themed or not.
17. Multiple conduits per spoke should be spaced by a `side` offset perpendicular to the spoke's
    own axis, not duplicated at the same centerline.

**Curved-surface detail placement**
18. Any flat decal (window, panel, strip) on a curved surface needs its own orientation basis
    derived from that surface's real normal at that point — never reuse a flat hex-wall helper
    (purely radial, z=0) for a curved or tilted surface.
19. A solar panel's own face normal is ±Z (flat horizontal panel) — not the radial hex-wall
    normal; keep a dedicated helper per surface family rather than reusing one that "mostly" fits.
20. When wrapping repeated details in multiple phi bands, apply the real (theta, phi) formula at
    every band — a margin computed only for the equator band will be wrong at every other band if
    applied via flat radius.
21. Numerically check the actual distance from a sampled detail to the true parametric surface at
    several different phi values before trusting a "wrapped to the surface" claim.

**Density and greebling at scale**
22. A station has much more surface area than an outpost — plan for at least 2–3x the per-face
    detail count of an outpost from the start of the first detail pass, not after a complaint.
23. When asked for "more detail, less sparse," increase density across ALL applicable surfaces
    together (windows, light strips, nav markers, hub greebling, panel details) — not just the
    first one that comes to mind.
24. Windows on a ring: multiple (theta, phi) bands rather than one flat ring, with varied band
    count/size/spacing, and off-equator bands angularly offset from the equator band so it doesn't
    read as a dull repeated grid.
25. A second, different-colored accent light strip (e.g. amber inside a cyan main strip) adds
    visual interest for almost no extra cost.
26. Greeble frame + isogrid infill + rivet dots is a proven three-layer density recipe for a flat
    hex face at station scale — frame first, isogrid second, rivets last; apply all three to every
    face in the same category.
27. When a grid/frame/isogrid pattern is asked to become "3D structure instead of surface body,"
    convert the flat plane to a thin extruded box (same width/length, modest added depth) — about
    10 extra triangles per line, reads as genuinely raised.
28. Start extrusion depth modest and extrude further on explicit request — it's easy to go deeper,
    harder to judge the right amount blind on the first pass.

**Lighting at scale**
29. Group lights by function (dock rim, dock floor/pad, ring strip, ring nav/strobe, hub top nav,
    hub beacon) with one shared material per group.
30. A docking bay's rim lights (outer wall) and pad lights (recessed floor, where a ship parks)
    are NOT the same position — floor lights belong at the cavity floor depth, rim lights at the
    outer rim depth.
31. A landing pad's long edge runs parallel to the station's central axis — orient it with an
    explicit basis (height axis = world Z), never `lookAt`.
32. Nav/strobe lights on a flat deck near a central mast must be checked against the mast's own
    base-opening radius — a light can end up inside the hole if only angle, not radius, is chosen.
33. Space repeated marker lights at the angular midpoint between the station's "claimed" azimuths
    (docking bays, major features) — the free/greeble faces are the natural home for this
    category of light.
34. Reuse the same emissive-material-per-function convention across every station (amber accent,
    cyan main strip, red/green nav, white strobe) so every new station feels like the same
    universe without re-deciding a palette each time.

**Geometry / orientation math (recurring bug class, station-scale instances)**
35. `lookAt()`'s default up-vector bug (outpost rule 16) is MORE likely to bite on stations —
    more non-square planes (landing pads, long window strips) — default to the explicit-basis
    pattern for any station-scale plane from the start.
36. The degenerate zero-normal bug (outpost rule 17) is easy to introduce copy-pasting a
    detail-placement call across many similar lights — always carry the real (nx, ny, nz) through,
    never leave a placeholder `(0, 0)`.
37. Conduit/spoke rotation-order bugs (outpost rule 18) recur anywhere a radial member is built —
    treat the proven spoke-building pattern as the canonical template for every future radial
    member rather than writing new rotation logic per feature.
38. A triangle/surface's outward-normal sign convention must be re-verified per surface type even
    within the same station — a convention derived for one part does not necessarily hold for a
    different part.
39. When two different helpers exist for "flat surface" (radial hex wall vs. horizontal panel),
    make sure every call site uses the one matching its actual surface.

**Verification**
40. Run the full offline-render self-check separately for EACH structural group (hub, ring,
    spokes, panels) — a single combined render gets harder to read once object count climbs into
    the hundreds.
41. Print a numeric sanity check (e.g. max deviation from the true parametric surface) as part of
    any self-check script, not just a visual render.
42. Count total new objects/triangles added in a density pass and sanity-check it's still a
    reasonable budget before publishing.
43. Re-run the JS syntax check after every edit, no exceptions.

**Workflow and process**
44. Work one station at a time, in the brief's stated order, only moving on after explicit
    approval.
45. A "looks good" on a specific change approves that change — it does not retroactively approve
    earlier changes Andy hasn't commented on; keep tracking what's still open.
46. When Andy's explicit per-change text approval is in effect, still call out clearly what
    changed and why in the same message.
47. Sync the repo-local copy after every single publish — a station file is edited far more times
    per approval cycle than an outpost, making this easy to skip.

**Scope discipline and theming**
48. Stay inside `docs/concepts/station-architect/`.
49. When Andy gives a new theme idea with no further spec, propose the specific changes (palette,
    surface motifs, one or two silhouette add-ons, any topology change per rule 4) as a short list
    before building, since there's no source model to fall back on if the interpretation misses.
50. Only write the station's hand-over note and push to `main` once the FULL design — base
    geometry, scale, docking bays, and all detail passes — is approved, not after an individual
    detail sub-step.
