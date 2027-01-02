// COLOUR SCHEMES of the new stations and outposts (stage PORTS, Agent 8). A scheme only swaps palette colours
// (which zone gets which colour); shapes never change. Lights, windows and glow are never repainted.
// Zones: paintWhite = hull, paintGrey = panels and trim, metalDark = frames and struts, teal = accent, blue = solar tiles.

export interface Scheme {
  id: string;
  name: string;
  /** Palette colours to replace (see palette.ts); missing = the normal palette. */
  recolour: Partial<Record<string, number>>;
}

export const HEXHAVEN_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Bright sci-fi", recolour: { paintWhite: 0xf4f8ff, paintGrey: 0x9cc3ec, metalDark: 0x27366a, teal: 0x00e0ff, blue: 0x3f8cff } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a, blue: 0x4fa8ff } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae, blue: 0x4fa8ff } },
];

export const PASSENGER_HUB_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Bright sci-fi", recolour: { paintWhite: 0xf4f8ff, paintGrey: 0x9cc3ec, metalDark: 0x27366a, teal: 0x00e0ff, blue: 0x3f8cff } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae } },
];

export const HAGGLE_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Bright sci-fi", recolour: { paintWhite: 0xf4f8ff, paintGrey: 0x9cc3ec, metalDark: 0x27366a, teal: 0x00e0ff, blue: 0x3f8cff } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae } },
];

export const CRUNCHWORKS_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Dull and grimy", recolour: { paintWhite: 0x8b8678, paintGrey: 0x615d54, metalDark: 0x2b2926, teal: 0xa98a3c, blue: 0x3d5a7a } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae } },
];

export const SPANNER_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Dull and grimy", recolour: { paintWhite: 0x8b8678, paintGrey: 0x615d54, metalDark: 0x2b2926, teal: 0xa98a3c, blue: 0x3d5a7a, hullDark: 0x3c3834 } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a, hullDark: 0x7a6a64 } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae, hullDark: 0x4a5080 } },
];

export const STACKOPOLIS_SCHEMES: readonly Scheme[] = CRUNCHWORKS_SCHEMES;
