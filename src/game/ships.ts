// Ship definitions. The ids match the 3D models of Agent 8 (stage S1/S2): do not rename them.
// Stage S2: the 3 small new ships replaced the old Cargo Hauler, Passenger Liner and Scout. There is NO limit on how many ships you own.
// All numbers are first guesses; Agent 6 balances them later.

export interface ShipDef {
  id: string;
  name: string;
  /** One line shown in the shipyard. */
  description: string;
  /** Credits to buy it. 0 = the starter ship (you already own it). */
  price: number;
  /** How many units of goods the cargo bay holds. */
  cargoCapacity: number;
  /** How many passengers the cabin holds (0 = no cabin). */
  cabinCapacity: number;
  /** How much fuel the tank holds. */
  fuelTankSize: number;
}

export const SHIPS: Record<string, ShipDef> = {
  "cargo-crate-expectations": {
    id: "cargo-crate-expectations",
    name: "Crate Expectations",
    description: "A little boxy freight hauler. Room for crates, no seats.",
    price: 1600, // S2 (Andy 2026-11-28): you may now start with any of the 3 for free, so the Crate is bought like the others
    cargoCapacity: 6,
    cabinCapacity: 0, // no passengers on this one
    fuelTankSize: 60,
  },
  "passenger-eggspress": {
    id: "passenger-eggspress",
    name: "Eggspress",
    description: "A cosy cabin for 4 passengers, with a tiny cargo closet.",
    price: 1700, // 1500 -> 2500 (6b) -> x2.94 = 7350 (6h, Andy: "funny price, you need to work more"); first ship about 2.8 h
    cargoCapacity: 2,
    cabinCapacity: 4,
    fuelTankSize: 60, // was 70; raised by Andy's decision (5b) so more tours fit
  },
  "explorer-pocket-rocket": {
    id: "explorer-pocket-rocket",
    name: "Pocket Rocket",
    description: "Small and thirsty for distance: the biggest tank, two seats, a little cargo.",
    price: 1650, // 1200 x2.94 (6h, Andy decided 2026-11-18)
    cargoCapacity: 3,
    cabinCapacity: 2,
    fuelTankSize: 80,
  },
};

/** The order ships are listed in (the shipyard shows them like this). */
export const SHIP_ORDER: string[] = ["cargo-crate-expectations", "passenger-eggspress", "explorer-pocket-rocket"];

/** The ships a NEW game may start with (stage S2): the player picks one of these, free. */
export const STARTER_SHIP_CHOICES: string[] = [...SHIP_ORDER];

/**
 * The ships of before stage S2 and the ship that replaced each by role (same numbers: cargo ship, cabin ship, long-range ship).
 * Saves and imported save files with the old ids are moved to the new ids (their paint resets to the standard paint).
 */
export const OLD_SHIP_IDS: Readonly<Record<string, string>> = {
  "cargo-hauler": "cargo-crate-expectations",
  "passenger-liner": "passenger-eggspress",
  scout: "explorer-pocket-rocket",
};

export function isOldShipId(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(OLD_SHIP_IDS, id);
}

export function getShip(id: string): ShipDef {
  const ship = SHIPS[id];
  if (!ship) throw new Error(`Unknown ship: ${id}`);
  return ship;
}

export function isShipId(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(SHIPS, id);
}
