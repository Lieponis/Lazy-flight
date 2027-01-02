# Report — Agent 9, Space Station & Outpost Architect

**Status: done.** Andy approved the look of 8 new assets: 4 stations in orbit and 4 outposts on planet surfaces. As Andy instructed, my part ends here: **Agent 8 adds the docking openings (stations) and landing pads (outposts)**, then rebuilds each model in the game's style. I did no docking step and wrote no game code.

- **Branch:** `station-architect` (21 commits). **Not merged to main**; this needs your decision (see the end of this report).
- **Folder:** `docs/concepts/station-architect/`
- **Viewer (all 8 designs, one page):** https://claude.ai/artifact/2AcbVVpHfwDEQ9ZCt4DKMV
  - The same page is also in the repo: `docs/concepts/station-architect/viewer.html`. Open it directly in a browser; there is no build step.
  - Viewer features: rotate/zoom, highlight or hide each named part, switch design, and a "Ships for scale" toggle. The toggle shows the approved Pocket Rocket (small), Haul Monty (medium) and Snoozemarine (large) from `ship-architect/`.

## What was built

Every design is a plain grey concept made of **separately named parts**, each its own mesh group. It is built in design units and scaled ×10 at the end of its `model.js`; sizes below are world units. **Front = −z** on every design, **y is up**, and it uses three.js 0.170.0 via an import map.

### Stations (orbit)

| Design | Folder | Role | Size W×H×L | Where Agent 8 puts the openings |
|---|---|---|---|---|
| **Hexhaven** | `hexhaven/` | Grand habitat town | 151 × 153 × 184 | Front face of the **hex hub** (`hexHub`, front at z −64). It has a raised frame panel and is left closed. |
| **Haggle Harbour** | `haggle-harbour/` | Grand trade market | 202 × 198 × 138 | Flat closed front face of the **exchange core** (`core`, front at z −27, ring frame + centre panel). |
| **Spanner Rock** | `spanner-rock/` | Shipyard in an asteroid | 158 × 165 × 243 | Flat closed front of the **entrance hub** (`entranceHub`, the gatehouse above the hangar mouth, front at z −66). The hangar mouth is the repair hangar, **not** a dock. |
| **Double Bubble** | `double-bubble/` | Science observatory | 171 × 153 × 73 | Flat closed outer face of the **entrance hub** (`entranceHub`) on the **−x end** of the left sphere, in line with the central drum. **This station's dock faces −x, not −z** (Andy's choice). |

### Outposts (planet surface)

| Design | Folder | Role | Size W×H×L | Entrance hub for pads |
|---|---|---|---|---|
| **Passenger Hub (redo)** | `passenger-hub-v4/` | Round tiered starport | 183 × 55 × 230 | The **tiered hub** itself (`hub`, round, centre at 0,0) with **six wings** (`wings`). The pads go round it; the clearest space is between the wings, and the front (−z) apron is clear. |
| **Crunchworks** | `crunchworks/` | Sci-fi mining outpost | 266 × 83 × 105 | **Control block** at the front (`control`, closed front face at z −38). |
| **Stackopolis** | `stackopolis/` | Sci-fi trade depot | 262 × 65 × 150 | **Control block** at the front (`control`, closed front face at z −38). |
| **Eureka Loop** | `eureka-loop/` | Research camp (starport family) | 230 × 41 × 180 | **Control block** in front of the lab ring (`control`, closed front face at z −79). |

Each folder holds `model.js`, which is the model. The viewer is rebuilt by `viewer-tools/build_viewer.py`, which reads every `<slug>/model.js`.

## Rules Andy set during this work (for Agent 8 and future agents)

1. **Outposts have no ground or terrain.** Model only the building complex. Its underside sits level at y = 0, because the ground differs on every planet. This applies to all future outposts.
2. **Walkways, tubes and bridges must join buildings at both ends.** Andy rejected two designs where one led "nowhere". Every end is now checked by measurement.
3. **Sci-fi, not real-world.** Andy rejected an airport-like terminal and a real-world-looking mining plant. Use bevelled or rounded volumes, hex and round forms, and enclosed tubes instead of open belts.
4. The **entrance hub** should be compact and tucked into the structure, so the station still feels grand (Double Bubble feedback).
5. Stay child-friendly: no weapons and no military look. Each design has a short story in the header of its `model.js`.

## Passenger Hub: v4 replaces v3

Andy chose to **redo** the Passenger Hub. The new round starport (`passenger-hub-v4/`) is approved and **replaces** the earlier approved dome concourse. I left `passenger-hub-v3/` untouched in the repo so nothing is lost. Its old hand-off note and SIZE-TABLE numbers describe v3, not v4.

## Checks (run on every round, all passing)

- **Build:** every model builds in three.js 0.170.0 with no errors, and the viewer script parses and runs all 8 builders.
- **Nothing floating:** every mesh touches or sits inside another, checked both unbaked and baked. The check also samples along edges, so pieces that only cross count as attached. Free-standing ground items (outpost trucks, haulers, rovers, masts) stand on y = 0.
- **Windows flush:** every window pane lies parallel to its face and is half-sunk. Rays from all four corners hit the surface it sits on, at the same distance.
- **Level:** every outpost piece that reaches the ground sits exactly at y = 0, with nothing below ground and nothing tilted.
- **Connections:** all bridge and tube ends were verified inside a solid building: Passenger Hub 2, Stackopolis 4, Eureka Loop 10.

## Known issues / notes

- **Sizes are not docking-checked.** As the brief required, this phase had no size numbers, budgets, triangle limits or docking rules. Agent 8 must fit gates and pads to `docs/SIZE-TABLE.md`.
- **Triangle counts vary.** The stations are heavier, for example Hexhaven at about 37k triangles, because of window and lattice detail. Agent 8's rebuild should simplify.
- **Double Bubble's dock faces −x**, unlike the others (−z).
- The old file `docs/concepts/station-architect/design-rules.md` (golden templates, size standards) predates this brief and conflicts with its "no sizes now" rule. I did not follow or edit it.

## Decisions needed from you (Lead)

1. **Merge `station-architect` into main?** I did not push to main, as the brief required.
2. **Passenger Hub v3:** delete `passenger-hub-v3/`, or keep it as an archive now that v4 replaces it?
3. **Brief Agent 8:**
   - Add openings to the 4 stations' entrance hubs, and landing pads round the 4 outposts' entrance hubs, using SIZE-TABLE.
   - Rebuild all 8 in game style, following the rules above (especially "no ground" and Double Bubble's −x dock).

## How to open / rebuild

- **View:** open the link above on any device, or open `docs/concepts/station-architect/viewer.html` in a browser.
- **Rebuild the viewer after editing a model:** from the repo root, run `python3 docs/concepts/station-architect/viewer-tools/build_viewer.py`.
