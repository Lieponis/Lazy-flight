# Report: Agent 8 (PORTS), all 8 designs finished

All 8 designs were approved (KEEP) by Andy and are marked PORTED in `docs/ASSET-CATALOG.md`. Nothing was added to the game's picker lists and no old model was removed. Detail per design is in `docs/report-agent-8-ports-1.md` to `-8.md`.

## Result
Andy measured **60 FPS on every model** (his own reading, all 8 designs).

| # | Asset id | Kind | Triangles | Own colour theme (scheme A) |
|---|---|---|---|---|
| 1 | station-hexhaven | passenger station | 24,448 | aurora mint (white, mint, green glow) |
| 2 | outpost-passenger-hub-v4 | passenger starport | 14,630 | royal blue and gold |
| 3 | station-haggle-harbour | trade market station | 18,840 | violet and magenta |
| 4 | outpost-crunchworks | mining camp | 10,036 | dusty ochre (sand grey, orange accent) |
| 5 | station-spanner-rock | asteroid shipyard | 13,930 | rusty red-brown (dark rock, red accent) |
| 6 | outpost-stackopolis | container depot | 12,878 | faded steel blue (grey-blue, cold) |
| 7 | station-double-bubble | science observatory | 17,908 | ice and cyan |
| 8 | outpost-eureka-loop | research camp | 11,584 | lab lime (white, green, lime accent) |

All are 3 meshes (Hexhaven 4 with its spinning ring), 1 material. Every station is within the provisional 25,000 / 10 / 4 budget and every outpost within 15,000 / 8 / 4.

## Colours (Andy's decision)
Theme direction: bright sci-fi for passenger and science places, dull grimy for industrial ones. **Every design has its own scheme A** so no two look alike (table above). Each scheme only swaps palette colours (shapes unchanged; lights and windows never repainted). Schemes B (sunset cream and coral) and C (dusk blue and pink) are unchanged. The schemes live in `src/render/assets/stationsV2Schemes.ts`, one list per design.

## Checks
`npm run check` green. Each design passed the port checker on all 3 schemes, a flat-surface clash scan (Andy's standing rule) and a magenta-overlay test for invisible faces.

## For Agent 3
Anchors and facings are in each per-design report. All face -Z except **Double Bubble, which docks on its -X side** (`ports.facing [-1,0,0]`). Outposts: the camp is not centred on the model origin, so use the anchors, not the bounding box.

## Open items
- Final budgets: the Lead still has to set them (mine were provisional).
- The designs are not in the game's lists yet; the Lead decides when to wire them in.
