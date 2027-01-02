# Report: Agent 8 (PORTS), design 1 of 8: station Hexhaven (kept by Andy 2027-01-02)

**Done.** `station-hexhaven` (status PORTED, 3 colour variants) has three docking gates cut into the hex hub's front: Small (door 8x4, bay 11x6.5x13), Medium (18x8, 24x12x28), Large (40x16, 52x24x58). Each door's bottom sits on its bay floor. Bays have ribs, lamps, beams, pipes, a control window, crates. The big ring turns with its spokes and hub drum (one turn a minute). Look unchanged from the approved concept except: the whole station is scaled evenly 2.2x (so the Large bay fits the hub), and the raised front panels were replaced by door frames.

**Link:** https://lieponis.github.io/Lazy-flight/models.html?page=model&asset=station-hexhaven&variant=0&buddy=ports-ships-bays&compare=1

**Size:** 331.1 x 336.8 x 404.1. **Counts:** 24,448 triangles, 4 meshes (3 + the spinning ring), 1 material. Checker: all 3 variants pass.

**Phone FPS:** not yet read by Andy. Lead: budget stays provisional until this number exists.

**Known issues / notes**
- Colour scheme not yet chosen: variants A white/teal (default), B cream/coral, C dusk blue/pink exist; Andy skipped the pick, so A stands.
- The ring's spin is driven by the model's `update(t)` (not listed in `animation.spinners`), anchor `spinAxis` marks the axis.
- The game bundle imports registry.ts, so this builder ships unused in the game (same as the S1 ships).
- Small additions to checker.ts (gate check), types.ts (PORTED, `ports`), models.ts (viewer: ships in bays, FPS box, inside-bay buttons).
- Struts use open-ended beams (saves ~1,900 triangles); hidden faces only.

**For Agent 3 (anchors, all facing -Z):** `parkingSmall/Medium/Large`, `dockEntranceSmall/Medium/Large`, `bayCameraSmall/Medium/Large`, `beacon` (up), `spinAxis` (+Z).
