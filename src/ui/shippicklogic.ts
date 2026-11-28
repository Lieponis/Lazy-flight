// Stage S2 Part C (Agent 5): the words of the "CHOOSE YOUR FIRST SHIP" screen (Andy chose A: one ship at a time,
// and the fun one-liners below). Numbers come from the game's ship list; nothing is computed here but text.

import { SHIPS, STARTER_SHIP_CHOICES, type ShipDef } from "../game";

export const SHIP_PICK_TITLE = "CHOOSE YOUR FIRST SHIP";
export const SHIP_PICK_BUTTON = "FLY THIS ONE";
export const SHIP_PICK_HINT = "Swipe or tap the arrows to see all three. The others can be bought later in the SHIPYARD.";

/** Role and one-line personality per starter ship (Andy's pick, Nov 2026). Unknown ids fall back to the shipyard line. */
const PERSONALITY: Record<string, { role: string; line: string }> = {
  "cargo-crate-expectations": { role: "CARGO HAULER", line: "Never in a hurry, never empty." },
  "passenger-eggspress": { role: "PASSENGER LINER", line: "Smooth ride, warm snacks, zero cracks." },
  "explorer-pocket-rocket": { role: "EXPLORER", line: "Goes far. Asks questions later." },
};

export interface ShipPickText {
  id: string;
  name: string;
  role: string;
  line: string;
  /** "CARGO 30 · CABIN 0 · TANK 60" */
  stats: string;
}

export function shipPickText(ship: ShipDef): ShipPickText {
  const p = PERSONALITY[ship.id] ?? { role: "SHIP", line: ship.description };
  return {
    id: ship.id,
    name: ship.name.toUpperCase(),
    role: p.role,
    line: `"${p.line}"`,
    stats: `CARGO ${ship.cargoCapacity} · CABIN ${ship.cabinCapacity} · TANK ${ship.fuelTankSize}`,
  };
}

/** The ships you may start with, in the game's order. */
export function shipPickChoices(): ShipPickText[] {
  return STARTER_SHIP_CHOICES.map((id) => SHIPS[id]).filter((s): s is ShipDef => !!s).map(shipPickText);
}

/** Next index when stepping left (-1) or right (+1), wrapping round. */
export function stepPick(index: number, step: number, count: number): number {
  return count <= 0 ? 0 : (((index + step) % count) + count) % count;
}
