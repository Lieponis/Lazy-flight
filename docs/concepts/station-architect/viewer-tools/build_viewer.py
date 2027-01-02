"""Build the one viewer page for all station and outpost concepts.

Run:  python3 docs/concepts/station-architect/viewer-tools/build_viewer.py
Writes docs/concepts/station-architect/viewer.html.

Each design's model code lives in docs/concepts/station-architect/<slug>/model.js
(it builds its parts into `ship` with addPart/addGroupPart). To add a design,
put its model.js in a new folder and add one line to DESIGNS below.

The "ships for scale" helper reuses three approved ships straight from the
ship gallery (docs/concepts/ship-architect/gallery.html), only so Andy can
judge how big things feel.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)                                  # docs/concepts/station-architect
SHIP_GALLERY = os.path.join(os.path.dirname(ROOT), "ship-architect", "gallery.html")

DESIGNS = [
    # slug, name, category, kind, camera home, camera target, min/max zoom distance
    ("hexhaven", "Hexhaven", "Station", "grand habitat", [-150, 95, -175], [0, 0, 5], 3, 900),
    ("haggle-harbour", "Haggle Harbour", "Station", "grand trade market", [-170, 120, -215], [0, 0, 10], 3, 1000),
    ("spanner-rock", "Spanner Rock", "Station", "grand shipyard in an asteroid", [-150, 95, -215], [0, 0, -10], 3, 1000),
    ("double-bubble", "Double Bubble", "Station", "grand science observatory", [-140, 90, -200], [0, 0, 0], 3, 1000),
    ("passenger-hub-v4", "Passenger Hub (redo)", "Outpost", "grand round starport", [-130, 120, -180], [0, 5, 15], 3, 900),
    ("crunchworks", "Crunchworks", "Outpost", "grand sci-fi mining outpost", [-130, 110, -190], [-10, 15, 10], 3, 1000),
    ("stackopolis", "Stackopolis", "Outpost", "grand sci-fi trade depot", [-130, 115, -180], [0, 15, 25], 3, 1000),
    ("eureka-loop", "Eureka Loop", "Outpost", "grand research camp", [-120, 115, -175], [10, 10, 0], 3, 1000),
]
SCALE_SHIPS = [("explorer-1", -10), ("cargo-2", 0), ("passenger-3", 14)]  # small, medium, large; x position in the row

def design_entry(slug, name, cat, kind, home, target, mn, mx):
    code = open(os.path.join(ROOT, slug, "model.js")).read()
    return (f"  {{\n    slug: {json.dumps(slug)}, name: {json.dumps(name)}, cat: {json.dumps(cat)}, size: {json.dumps(kind)},\n"
            f"    home: {json.dumps(home)}, target: {json.dumps(target)}, minD: {mn}, maxD: {mx},\n"
            f"    build(THREE, ship, partMaterial, addPart, addGroupPart) {{\n{code}\n    }},\n  }}")

def scale_entry(slug, x):
    g = open(SHIP_GALLERY).read()
    start = g.index(f'  {{\n    slug: "{slug}"')
    end = g.index("\n    },\n  }", start) + len("\n    },\n  }")
    return g[start:end].replace(f'slug: "{slug}",', f'slug: "{slug}", x: {x},', 1)

page = open(os.path.join(HERE, "viewer-template.html")).read()
page = page.replace("/*__DESIGNS__*/", ",\n".join(design_entry(*d) for d in DESIGNS))
page = page.replace("/*__SCALE_SHIPS__*/", ",\n".join(scale_entry(*s) for s in SCALE_SHIPS))
open(os.path.join(ROOT, "viewer.html"), "w").write(page)
print("viewer built with", len(DESIGNS), "design(s) and", len(SCALE_SHIPS), "scale ships")
