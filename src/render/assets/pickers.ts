// VARIANT PICKERS: which outpost or station design a dock gets.
// Pure functions: the same dock always gets the same design. Nothing is stored.
// They use the universe's hash helper only (render may import universe; universe never imports render).
//
// The lists are filled when the designs exist: outposts in stage S2, stations in stage S3.
// Until then the pickers return null ("no design yet, keep the old shape").

import { hashString } from "../../universe";

/** Outpost asset ids, in a fixed order. Adding one changes which docks get which look, so add only before integration. */
export const OUTPOST_IDS: readonly string[] = ["outpost-depot", "outpost-domes", "outpost-comms", "outpost-hub"];

/** Station asset ids, in a fixed order. */
export const STATION_IDS: readonly string[] = ["station-ring", "station-starport", "station-cargo", "station-refinery"];

/**
 * The 8 ported designs (stage 3t), in the SAME order as the lists above, so a dock keeps its kind of place: hub -> Passenger Hub v4,
 * depot -> Stackopolis, domes -> Crunchworks, comms -> Eureka Loop; ring -> Hexhaven, starport -> Haggle Harbour, cargo -> Spanner Rock,
 * refinery -> Double Bubble. The old models stay in the code.
 */
export const NEW_OUTPOST_IDS: readonly string[] = ["outpost-stackopolis", "outpost-crunchworks", "outpost-eureka-loop", "outpost-passenger-hub-v4"];
export const NEW_STATION_IDS: readonly string[] = ["station-hexhaven", "station-haggle-harbour", "station-spanner-rock", "station-double-bubble"];

/** The outpost design for a dock, e.g. pickOutpostVariant("3:-2:5:0/2", "DESERT"). */
export function pickOutpostVariant(dockId: string, planetType: string, mode: "old" | "new" = "old", force: number | null = null): string | null {
  const list = mode === "new" ? NEW_OUTPOST_IDS : OUTPOST_IDS;
  if (list.length === 0) return null;
  const i = force !== null ? force % list.length : hashString(`outpost|${planetType}|${dockId}`) % list.length;
  return list[i] ?? null;
}

/** The station design for a dock, e.g. pickStationVariant("3:-2:5:0/2"). */
export function pickStationVariant(dockId: string, mode: "old" | "new" = "old", force: number | null = null): string | null {
  const list = mode === "new" ? NEW_STATION_IDS : STATION_IDS;
  if (list.length === 0) return null;
  const i = force !== null ? force % list.length : hashString(`station|${dockId}`) % list.length;
  return list[i] ?? null;
}
