// Stage S2 Part C (Agent 5): the words of CHOOSE YOUR FIRST SHIP and the "new ships" start note.
import { describe, expect, it } from "vitest";
import { SHIPS, STARTER_SHIP_CHOICES } from "../src/game";
import { MESSAGE_NEW_SHIPS, MESSAGE_REBUILT } from "../src/save";
import { startNotice } from "../src/ui/logic";
import { SHIP_PICK_TITLE, shipPickChoices, shipPickText, stepPick } from "../src/ui/shippicklogic";

describe("CHOOSE YOUR FIRST SHIP (Andy chose A and the fun one-liners)", () => {
  it("one card per starter ship, in the game's order, with role, line and the game's numbers", () => {
    const c = shipPickChoices();
    expect(c.map((x) => x.id)).toEqual(STARTER_SHIP_CHOICES);
    expect(c[0]).toEqual({
      id: "cargo-crate-expectations",
      name: "CRATE EXPECTATIONS",
      role: "CARGO HAULER",
      line: '"Never in a hurry, never empty."',
      stats: `CARGO ${SHIPS["cargo-crate-expectations"].cargoCapacity} · CABIN ${SHIPS["cargo-crate-expectations"].cabinCapacity} · TANK ${SHIPS["cargo-crate-expectations"].fuelTankSize}`,
    });
    expect(c.map((x) => x.role)).toEqual(["CARGO HAULER", "PASSENGER LINER", "EXPLORER"]);
    expect(c[2].line).toBe('"Goes far. Asks questions later."');
  });

  it("an unknown ship falls back to its shipyard line", () => {
    const t = shipPickText({ ...SHIPS["passenger-eggspress"], id: "x" });
    expect(t.role).toBe("SHIP");
    expect(t.line).toBe(`"${SHIPS["passenger-eggspress"].description}"`);
  });

  it("arrows wrap round", () => {
    expect(stepPick(0, -1, 3)).toBe(2);
    expect(stepPick(2, 1, 3)).toBe(0);
    expect(stepPick(1, 1, 3)).toBe(2);
  });

  it("lines are short enough for a 320 px phone (VT323 at 20-28 px: about 26 letters a line, the rest wraps)", () => {
    expect(SHIP_PICK_TITLE.length).toBeLessThanOrEqual(24);
    for (const c of shipPickChoices()) {
      expect(c.stats.length).toBeLessThanOrEqual(30);
      expect(c.name.length).toBeLessThanOrEqual(20);
    }
  });
});

describe("the start note with the new ships (stage S2)", () => {
  it("shows the save layer's sentence alone, a bit longer", () => {
    expect(startNotice(MESSAGE_NEW_SHIPS, MESSAGE_REBUILT, "", MESSAGE_NEW_SHIPS)).toEqual({ text: MESSAGE_NEW_SHIPS, ms: 15000 });
  });
  it("adds it after the universe-rebuilt note", () => {
    const n = startNotice(`${MESSAGE_REBUILT} ${MESSAGE_NEW_SHIPS}`, MESSAGE_REBUILT, "Breezy Hill Outpost", MESSAGE_NEW_SHIPS);
    expect(n.text.startsWith("Universe rebuilt: welcome to the new spiral galaxy!")).toBe(true);
    expect(n.text.endsWith(MESSAGE_NEW_SHIPS)).toBe(true);
    expect(n.ms).toBe(20000);
  });
  it("other notes stay as they were", () => {
    expect(startNotice("Saving is off in this browser.", MESSAGE_REBUILT, "", MESSAGE_NEW_SHIPS)).toEqual({ text: "Saving is off in this browser.", ms: 7000 });
  });
});
