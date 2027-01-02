// THE THREE SHIP SIZES, as boxes, for the gate and pad checks (stage PORTS, Agent 8).
// The real ships: small = Pocket Rocket (built, 6.1 x 2.0 x 6.6), medium = Haul Monty and large = Snoozemarine (Agent 9 concepts,
// scaled into the bands of docs/SIZE-TABLE.md: medium longest side 10 to 18, large 22 to 40). The viewer shows them beside each design.

export type ShipClass = "Small" | "Medium" | "Large";

export interface ShipBox {
  /** Width, height, length in crate units (nose along -Z). */
  w: number;
  h: number;
  l: number;
}

/** Concept size (Agent 9) and the scale the viewer uses for the "ship for scale". */
export const SCALE_SHIP_SPECS: Record<ShipClass, { name: string; slug: string; concept: ShipBox; scale: number }> = {
  Small: { name: "Pocket Rocket", slug: "explorer-1", concept: { w: 2.43, h: 0.8, l: 2.63 }, scale: 2.5 },
  Medium: { name: "Haul Monty", slug: "cargo-2", concept: { w: 1.76, h: 1.58, l: 4.4 }, scale: 3.4 },
  Large: { name: "Snoozemarine", slug: "passenger-3", concept: { w: 1.78, h: 1.62, l: 6.8 }, scale: 5.0 },
};

export const SHIP_BOXES: Record<ShipClass, ShipBox> = {
  Small: boxOf("Small"),
  Medium: boxOf("Medium"),
  Large: boxOf("Large"),
};

function boxOf(c: ShipClass): ShipBox {
  const s = SCALE_SHIP_SPECS[c];
  return { w: s.concept.w * s.scale, h: s.concept.h * s.scale, l: s.concept.l * s.scale };
}

/** Free room a ship needs round its box when it goes through a door or stands on a pad (crate units). */
export const CLEARANCE = 0.5;
