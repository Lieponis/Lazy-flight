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
  { id: "a", name: "A: Aurora mint", recolour: { paintWhite: 0xf0fff8, paintGrey: 0x86e3c4, metalDark: 0x1d4d55, teal: 0x2dffa0, blue: 0x3fd0ff } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae } },
];

export const PASSENGER_HUB_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Royal blue and gold", recolour: { paintWhite: 0xf4f8ff, paintGrey: 0x8fb0f0, metalDark: 0x1f2f78, teal: 0xffc83d, blue: 0x4f8bff } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae } },
];

export const HAGGLE_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Violet and magenta", recolour: { paintWhite: 0xf8f0ff, paintGrey: 0xc09cf0, metalDark: 0x3a2470, teal: 0xff5fd2, blue: 0x6fa0ff } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae } },
];

export const DOUBLE_BUBBLE_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Ice and cyan", recolour: { paintWhite: 0xeefcff, paintGrey: 0x9ad8f0, metalDark: 0x16405f, teal: 0x00e5ff, blue: 0x3f8cff } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae } },
];

export const EUREKA_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Lab lime", recolour: { paintWhite: 0xf8fff0, paintGrey: 0xa8e06a, metalDark: 0x24502e, teal: 0xd8ff3d, blue: 0x3f8cff } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae } },
];

export const CRUNCHWORKS_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Dusty ochre", recolour: { paintWhite: 0x8f8369, paintGrey: 0x655a45, metalDark: 0x2b2620, teal: 0xc27a2a, blue: 0x3d5a7a } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae } },
];

export const SPANNER_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Rusty red-brown", recolour: { paintWhite: 0x857a74, paintGrey: 0x5e4f4a, metalDark: 0x2a2321, teal: 0xb8442d, blue: 0x3d5a7a, hullDark: 0x3c3330 } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a, hullDark: 0x7a6a64 } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae, hullDark: 0x4a5080 } },
];

export const STACKOPOLIS_SCHEMES: readonly Scheme[] = [
  { id: "a", name: "A: Faded steel blue", recolour: { paintWhite: 0x7a8288, paintGrey: 0x535b63, metalDark: 0x23292a, teal: 0x5b8aa8, blue: 0x3d5a7a } },
  { id: "b", name: "B: Sunset cream and coral", recolour: { paintWhite: 0xf1e7dc, paintGrey: 0xc9a99a, metalDark: 0x5d4a52, teal: 0xe8765a } },
  { id: "c", name: "C: Dusk blue and pink", recolour: { paintWhite: 0xd6ddf0, paintGrey: 0x7f8fb8, metalDark: 0x2f3556, teal: 0xff7fae } },
];
