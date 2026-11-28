// What-if sweep for stage S2d (test-only): average net credits per hour over 3 seeds x 3 docks for a given ship setup.
// Run: npx tsx tests/sim/ship-sweep.ts
import { SHIPS } from "../../src/game";
import { SEEDS, simulateShip, testDocks } from "./ship-sim";

export function avgCrPerHour(shipId: string, hours = 24): number {
  let sum = 0;
  let n = 0;
  for (const seed of SEEDS) {
    for (const d of testDocks(seed)) {
      const r = simulateShip(seed, shipId, d.id, d.label, hours);
      sum += (r.earned - r.fuelSpent) / hours;
      n++;
    }
  }
  return sum / n;
}

if (process.argv[1]?.endsWith("ship-sweep.ts")) {
  const pr = SHIPS["explorer-pocket-rocket"]!;
  const cr = SHIPS["cargo-crate-expectations"]!;
  const eg = SHIPS["passenger-eggspress"]!;
  console.log("Pocket Rocket cargo/cabin sweep (cr/h):");
  for (const [cargo, cabin] of [[10, 2], [15, 4], [20, 4], [20, 6], [25, 6], [30, 6]]) {
    pr.cargoCapacity = cargo!; pr.cabinCapacity = cabin!;
    console.log(`  cargo ${cargo} cabin ${cabin}: ${avgCrPerHour(pr.id).toFixed(0)}`);
  }
  pr.cargoCapacity = 10; pr.cabinCapacity = 2;
  console.log("Crate cargo sweep (cr/h):");
  for (const cargo of [20, 25, 30, 40]) { cr.cargoCapacity = cargo; console.log(`  cargo ${cargo}: ${avgCrPerHour(cr.id).toFixed(0)}`); }
  cr.cargoCapacity = 30;
  console.log("Eggspress cabin/cargo sweep (cr/h):");
  for (const [cargo, cabin] of [[6, 8], [6, 10], [6, 12], [10, 12], [15, 12]]) { eg.cargoCapacity = cargo!; eg.cabinCapacity = cabin!; console.log(`  cargo ${cargo} cabin ${cabin}: ${avgCrPerHour(eg.id).toFixed(0)}`); }
}
