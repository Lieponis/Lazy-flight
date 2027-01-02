// THE REGISTRY: every ship, outpost and station design the game may use.
// Rule: if an asset is not here AND in docs/ASSET-CATALOG.md, the game does not use it.
//
// How other code uses it:
//   import { getAsset } from "./assets/registry";
//   const model = getAsset("cargo-hauler").build({ variant: 0, tint: 0xff8844 });
//   scene.add(model.group);              // the model
//   model.anchors.parking.pos            // a named point
//   model.update(seconds);               // blinking lights and spinning ring, every frame
//
// Stage S1: the three ships. Stage S2: the four outposts. Stage S3: the four stations.

import { buildOutpostComms, buildOutpostDepot, buildOutpostDomes, buildOutpostHub } from "./outposts";
import { buildHexhaven } from "./stationsV2Hexhaven";
import { buildCrunchworks } from "./outpostsV2Crunchworks";
import { buildEurekaLoop } from "./outpostsV2EurekaLoop";
import { buildStackopolis } from "./outpostsV2Stackopolis";
import { buildDoubleBubble } from "./stationsV2DoubleBubble";
import { buildSpannerRock } from "./stationsV2SpannerRock";
import { buildHaggleHarbour } from "./stationsV2HaggleHarbour";
import { buildStationCargo, buildStationRefinery, buildStationRing, buildStationStarport } from "./stations";
import { buildEggspress } from "./shipsS1";
import { buildCrateExpectations } from "./shipsS1Cargo";
import { buildPocketRocket } from "./shipsS1Explorer";
import { buildCargoHauler, buildPassengerLiner, buildScout } from "./ships";
import { buildPassengerHub } from "./outpostsV2PassengerHub";
import type { AssetEntry, AssetKind } from "./types";

const OUTPOST_ANCHORS = ["parking", "beacon", "entrance"] as const;
const STATION_ANCHORS = ["parking", "dockEntrance", "bayCamera"] as const;
/** Detail budget of the new small ships (stage S1, Agent 8). */
const SHIP_S1_BUDGET = { maxTriangles: 20000, maxMeshes: 8, maxMaterials: 4 } as const;
/** Detail budget of the new stations (stage PORTS, Agent 8): provisional ceiling until a phone speed number confirms it. The gates' sizes come from docs/SIZE-TABLE.md. */
const STATION_V2_BUDGET = {
  maxTriangles: 25000,
  maxMeshes: 10,
  maxMaterials: 4,
  size: { min: 50, max: 700 },
  requiredAnchors: ["parkingSmall", "parkingMedium", "parkingLarge", "dockEntranceSmall", "dockEntranceMedium", "dockEntranceLarge", "beacon"],
} as const;
/** Detail budget of the new outposts (stage PORTS, Agent 8): provisional ceiling until a phone speed number confirms it. Pads 9 / 20 / 44 wide. */
const OUTPOST_V2_BUDGET = {
  maxTriangles: 15000,
  maxMeshes: 8,
  maxMaterials: 4,
  size: { min: 50, max: 400 },
  requiredAnchors: ["parkingSmall", "parkingMedium", "parkingLarge", "padEntranceSmall", "padEntranceMedium", "padEntranceLarge", "beacon"],
} as const;
const PAD_ANCHORS = ["parkingSmall", "padEntranceSmall", "parkingMedium", "padEntranceMedium", "parkingLarge", "padEntranceLarge", "beacon"] as const;
const GATE_ANCHORS = ["parkingSmall", "dockEntranceSmall", "bayCameraSmall", "parkingMedium", "dockEntranceMedium", "bayCameraMedium", "parkingLarge", "dockEntranceLarge", "bayCameraLarge", "beacon"] as const;
const SHIP_ANCHORS_TWIN = ["parking", "eye", "nose", "engineL", "engineR"] as const;

export const ASSETS: readonly AssetEntry[] = [
  {
    id: "cargo-hauler",
    name: "Cargo Hauler",
    kind: "ship",
    description: "Wide, flat hauler with a big multi-pane cockpit, cargo hidden inside and two engine pods.",
    variants: 1,
    build: buildCargoHauler,
    anchorNames: SHIP_ANCHORS_TWIN,
    triangles: 568,
    status: "DRAFT",
  },
  {
    id: "passenger-liner",
    name: "Passenger Liner",
    kind: "ship",
    description: "Long, grand white liner with a raised top deck, a row of lit windows each side and a wide engine bank.",
    variants: 1,
    build: buildPassengerLiner,
    anchorNames: SHIP_ANCHORS_TWIN,
    triangles: 684,
    status: "DRAFT",
  },
  {
    id: "scout",
    name: "Scout",
    kind: "ship",
    description: "Small, angular grey explorer with two dark side pods, short swept fins and one big engine.",
    variants: 1,
    build: buildScout,
    anchorNames: ["parking", "eye", "nose", "engineMain"],
    triangles: 540,
    status: "DRAFT",
  },
  {
    id: "passenger-eggspress",
    name: "Eggspress",
    kind: "ship",
    description: "Small, cheerful egg-shaped passenger ship with a big round visor, A-shaped wings, a top fin and two stepped engines.",
    variants: 1,
    build: buildEggspress,
    anchorNames: [...SHIP_ANCHORS_TWIN, "gear1", "gear2", "gear3"],
    triangles: 10201,
    status: "INTEGRATED",
    budget: SHIP_S1_BUDGET,
    gear: { legs: [
        { anchor: "gear1", axis: [0, 0, 1], angle: 0, shift: [0, 0.9, 0] },
        { anchor: "gear2", axis: [0, 0, 1], angle: 0, shift: [0, 0.9, 0] },
        { anchor: "gear3", axis: [0, 0, 1], angle: 0, shift: [0, 0.9, 0] },
      ] },
  },
  {
    id: "cargo-crate-expectations",
    name: "Crate Expectations",
    kind: "ship",
    description: "Small, stubby chamfered-box delivery van: angular windshield, hex front frame, two raised bands, rear ramp and four thrusters.",
    variants: 1,
    build: buildCrateExpectations,
    anchorNames: ["parking", "eye", "nose", "engine1", "engine2", "engine3", "engine4", "gear1", "gear2", "gear3"],
    triangles: 7188,
    status: "INTEGRATED",
    budget: SHIP_S1_BUDGET,
    gear: { legs: [
        { anchor: "gear1", axis: [1, 0, 0], angle: -2.4 },
        { anchor: "gear2", axis: [0, 0, 1], angle: -2.4, shift: [0.3, 0.5, 0] },
        { anchor: "gear3", axis: [0, 0, 1], angle: 2.4, shift: [-0.3, 0.5, 0] },
      ] },
  },
  {
    id: "explorer-pocket-rocket",
    name: "Pocket Rocket",
    kind: "ship",
    description: "Small, chunky faceted arrowhead explorer: thick cranked wings, hexagonal engine bulges, faceted canopy and tall wing-tip plates.",
    variants: 1,
    build: buildPocketRocket,
    anchorNames: ["parking", "eye", "nose", "engine1", "engine2", "engine3", "gear1", "gear2", "gear3"],
    triangles: 7136,
    status: "INTEGRATED",
    budget: SHIP_S1_BUDGET,
    gear: { legs: [
        { anchor: "gear1", axis: [1, 0, 0], angle: -2.0, shift: [0, 0.12, 0] },
        { anchor: "gear2", axis: [0, 0, 1], angle: -1.7, shift: [0, 0.12, 0] },
        { anchor: "gear3", axis: [0, 0, 1], angle: 1.7, shift: [0, 0.12, 0] },
      ] },
  },
  {
    id: "outpost-depot",
    name: "Supply Depot",
    kind: "outpost",
    description: "Rugged, dusty yard with a worn hangar, fuel tanks (one rusty) and a small control tower.",
    variants: 1,
    build: buildOutpostDepot,
    anchorNames: OUTPOST_ANCHORS,
    triangles: 748,
    status: "DRAFT",
  },
  {
    id: "outpost-domes",
    name: "Dome Habitat",
    kind: "outpost",
    description: "Clean white domes with lit windows, a dark glass greenhouse, a small living dome and a round pad.",
    variants: 1,
    build: buildOutpostDomes,
    anchorNames: OUTPOST_ANCHORS,
    triangles: 920,
    status: "DRAFT",
  },
  {
    id: "outpost-comms",
    name: "Comms Station",
    kind: "outpost",
    description: "Small relay: one module, a big dish, a tall mast and solar panels; the pad is painted on the dust, with flags.",
    variants: 1,
    build: buildOutpostComms,
    anchorNames: OUTPOST_ANCHORS,
    triangles: 544,
    status: "DRAFT",
  },
  {
    id: "outpost-hub",
    name: "Passenger Hub",
    kind: "outpost",
    description: "Glass dome concourse with cyan light bands, a glass tube walkway to one big pad, a holo sign and a transit tube.",
    variants: 1,
    build: buildOutpostHub,
    anchorNames: OUTPOST_ANCHORS,
    triangles: 1048,
    status: "DRAFT",
  },
  {
    id: "station-ring",
    name: "Ring Habitat",
    kind: "station",
    description: "Grand white hub with a docking slot on its axis and a slowly spinning ring of lit segments.",
    variants: 1,
    build: buildStationRing,
    anchorNames: [...STATION_ANCHORS, "spinAxis"],
    triangles: 1022,
    status: "DRAFT",
  },
  {
    id: "station-starport",
    name: "Coriolis Starport",
    kind: "station",
    description: "Huge faceted white block with a cyan-lit docking slot and rows of windows.",
    variants: 1,
    build: buildStationStarport,
    anchorNames: STATION_ANCHORS,
    triangles: 822,
    status: "DRAFT",
  },
  {
    id: "station-cargo",
    name: "Cargo Terminal",
    kind: "station",
    description: "Command block with the slot, a long spine of container racks, yellow cranes and solar wings.",
    variants: 1,
    build: buildStationCargo,
    anchorNames: STATION_ANCHORS,
    triangles: 854,
    status: "DRAFT",
  },
  {
    id: "station-refinery",
    name: "Fuel Refinery",
    kind: "station",
    description: "Docking block, four round tanks with orange bands, long tanks and a burning flare stack.",
    variants: 1,
    build: buildStationRefinery,
    anchorNames: STATION_ANCHORS,
    triangles: 1374,
    status: "DRAFT",
  },
  {
    id: "station-hexhaven",
    name: "Hexhaven",
    kind: "station",
    description: "Grand habitat town: a hexagonal entrance hub with three docking gates (small, medium, large), a long spine, a big ring of homes, a small ring, hex solar wings and a tail dish.",
    variants: 3,
    build: buildHexhaven,
    anchorNames: GATE_ANCHORS,
    triangles: 24448,
    status: "PORTED",
    budget: STATION_V2_BUDGET,
    ports: { kind: "gates", facing: [0, 0, -1] },
  },
  {
    id: "station-haggle-harbour",
    name: "Haggle Harbour",
    kind: "station",
    description: "Grand trade market: a big round exchange core with three docking gates (small, medium, large) in its flat front face, a windowed market belt, six truss arms carrying warehouses, container yards and fuel tanks, a stacked exchange tower and lit billboards.",
    variants: 3,
    build: buildHaggleHarbour,
    anchorNames: GATE_ANCHORS,
    triangles: 18840,
    status: "PORTED",
    budget: STATION_V2_BUDGET,
    ports: { kind: "gates", facing: [0, 0, -1] },
  },
  {
    id: "outpost-passenger-hub-v4",
    name: "Passenger Hub v4",
    kind: "outpost",
    description: "Grand starport: a round tiered hub with six wings, a dome cab, a tank farm and lattice light masts, with three landing pads (small, medium, large) in front, each joined to the hub by a covered walkway.",
    variants: 3,
    build: buildPassengerHub,
    anchorNames: PAD_ANCHORS,
    triangles: 14630,
    status: "PORTED",
    budget: OUTPOST_V2_BUDGET,
    ports: { kind: "pads", facing: [0, 0, -1] },
  },
  {
    id: "outpost-crunchworks",
    name: "Crunchworks",
    kind: "outpost",
    description: "Grand sci-fi mining camp: a bevelled processing hall with a crusher spire, vent towers and a glowing power core, an intake funnel fed by transport tubes, a loading arch with hover haulers, capsule barracks and a control block, with three landing pads (small, medium, large) in front joined to it by covered walkways.",
    variants: 3,
    build: buildCrunchworks,
    anchorNames: PAD_ANCHORS,
    triangles: 10036,
    status: "PORTED",
    budget: OUTPOST_V2_BUDGET,
    ports: { kind: "pads", facing: [0, 0, -1] },
  },
  {
    id: "outpost-stackopolis",
    name: "Stackopolis",
    kind: "outpost",
    description: "Grand sci-fi trade depot: two gantry cranes over a yard of stacked colourful containers, a tall rack tower, a big warehouse, cargo tubes, fuel tanks and light masts, with a control block in front and three landing pads (small, medium, large) joined to it by covered walkways.",
    variants: 3,
    build: buildStackopolis,
    anchorNames: PAD_ANCHORS,
    triangles: 12878,
    status: "PORTED",
    budget: OUTPOST_V2_BUDGET,
    ports: { kind: "pads", facing: [0, 0, -1] },
  },
  {
    id: "outpost-eureka-loop",
    name: "Eureka Loop",
    kind: "outpost",
    description: "Grand sci-fi research camp: a big round lab ring with a domed Think Tank in its courtyard joined by four glass walkway bridges, a rover garage with explorer rovers, weather masts and a control block in front, with three landing pads (small, medium, large) joined to it by covered walkways.",
    variants: 3,
    build: buildEurekaLoop,
    anchorNames: PAD_ANCHORS,
    triangles: 11584,
    status: "PORTED",
    budget: OUTPOST_V2_BUDGET,
    ports: { kind: "pads", facing: [0, 0, -1] },
  },
  {
    id: "station-double-bubble",
    name: "Double Bubble",
    kind: "station",
    description: "Grand science observatory: two great spheres joined by a fat windowed drum, glass lab domes, a radio dish array and long sensor booms, with an entrance hub on the outer end of the left sphere whose flat face has three docking gates (small, medium, large). It docks on its -X side.",
    variants: 3,
    build: buildDoubleBubble,
    anchorNames: GATE_ANCHORS,
    triangles: 17908,
    status: "PORTED",
    budget: STATION_V2_BUDGET,
    ports: { kind: "gates", facing: [-1, 0, 0] },
  },
  {
    id: "station-spanner-rock",
    name: "Spanner Rock",
    kind: "station",
    description: "Grand shipyard in an asteroid: a lumpy potato-shaped rock with a lit repair hangar (deck, cradle, welding towers, spare-part racks), habitat pods, radiator fins and a gatehouse above the hangar mouth with three docking gates (small, medium, large) in its front face.",
    variants: 3,
    build: buildSpannerRock,
    anchorNames: GATE_ANCHORS,
    triangles: 13930,
    status: "PORTED",
    budget: STATION_V2_BUDGET,
    ports: { kind: "gates", facing: [0, 0, -1] },
  },
];

export function getAsset(id: string): AssetEntry {
  const entry = ASSETS.find((a) => a.id === id);
  if (!entry) throw new Error(`Unknown asset: ${id}`);
  return entry;
}

export function findAsset(id: string): AssetEntry | undefined {
  return ASSETS.find((a) => a.id === id);
}

export function listAssets(kind?: AssetKind): AssetEntry[] {
  return ASSETS.filter((a) => !kind || a.kind === kind);
}
