import { COCKPIT_BASE_WIP } from '../src/render/assets/cockpitBase';
import { DEFAULT_LIVERY, liveriesFor } from '../src/render/assets/liveries';
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { ASSETS } from '../src/render/assets/registry';
import { bayIntrusions, checkEntry, checkModel, countModel, windowBlockers } from '../src/render/assets/checker';
import { ModelKit } from '../src/render/assets/kit';
import { applyFold } from '../src/render/assets/gear';
import { BROKEN_DEMO, SCALE_TEST } from '../src/render/assets/reference';
import { RULES } from '../src/render/assets/style';
import { parseHexColor, safeTint, TINT_EXAMPLES } from '../src/render/assets/palette';

function listTsFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) found.push(...listTsFiles(full));
    else if (name.endsWith('.ts')) found.push(full);
  }
  return found;
}

function hasProblem(problems: { text: string }[], words: string): boolean {
  return problems.some((p) => p.text.includes(words));
}

describe('asset layer rule', () => {
  it('src/render/assets never imports game, ui or save code', () => {
    const bad = /from\s+['"](\.\.?\/)+(game|ui|save)(\/[^'"]*)?['"]|from\s+['"]@\/(game|ui|save)/;
    const offenders = listTsFiles('src/render/assets').filter((f) => bad.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('registry', () => {
  it('ids are unique and written in lowercase with hyphens', () => {
    const ids = ASSETS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('every entry builds every variant with all required anchors, within budget, with no problems', () => {
    for (const entry of ASSETS) {
      const rules = { ...RULES[entry.kind], ...(entry.budget ?? {}) };
      for (let v = 0; v < entry.variants; v++) {
        const model = entry.build({ variant: v });
        for (const name of rules.requiredAnchors) expect(model.anchors[name], `${entry.id} ${name}`).toBeDefined();
        for (const name of entry.anchorNames) expect(model.anchors[name], `${entry.id} ${name}`).toBeDefined();
        const counts = countModel(model);
        expect(counts.triangles, entry.id).toBeLessThanOrEqual(rules.maxTriangles);
        expect(counts.triangles, `${entry.id} declared count`).toBeLessThanOrEqual(entry.triangles);
      }
      expect(checkEntry(entry).flatMap((r) => r.problems.filter((p) => p.level === 'error'))).toEqual([]);
    }
  });
});

describe('station bays', () => {
  const stations = ASSETS.filter((a) => a.kind === 'station');

  it('nothing but the bay floor, walls, ceiling, marks and lights is inside any station bay', () => {
    expect(stations.length).toBeGreaterThan(0);
    for (const entry of stations) expect(bayIntrusions(entry.build()), entry.id).toEqual([]);
  });

  it('the bay test itself catches a face across the bay', () => {
    const m = stations[0]!.build();
    const k = new ModelKit();
    const z = m.anchors.dockEntrance!.pos.z + 6;
    k.box('wall across the bay', 20, 20, 0.2, 'hullMid', { at: [0, 0, z] });
    m.group.add(k.finish().group);
    expect(bayIntrusions(m)).toContain('wall across the bay');
  });
});

describe('cockpit tooling (kept after the C1 reset; no cockpit designs exist)', () => {
  /** A bare test frame, not a design: one window opening in front of the eye and a desk below it. */
  function testCockpit(extra?: (k: ModelKit) => void) {
    const k = new ModelKit();
    k.windowOpening('front glass', [[-1, 0, -2], [1, 0, -2], [1, 1, -2], [-1, 1, -2]]);
    k.box('desk', 2, 0.3, 0.6, 'hullMid', { at: [0, -0.6, -1.5] });
    k.screenAnchor('screenInfo', [-0.5, -0.4, -1.4], [0, 0.5, 1], 0.4, 0.3);
    k.screenAnchor('screenMap', [0, -0.4, -1.4], [0, 0.5, 1], 0.4, 0.3);
    k.screenAnchor('screenFuel', [0.5, -0.4, -1.4], [0, 0.5, 1], 0.4, 0.3);
    k.box('sill light', 2, 0.05, 0.1, 'windowLight', { at: [0, -0.43, -1.75], layer: 'light' });
    k.anchor('windowLight', [0, 0.5, -2], [0, 0, 1]);
    k.anchor('eye', [0, 0, 0], [0, 0, -1]);
    extra?.(k);
    return k.finish();
  }

  it('there are no cockpit designs in the registry', () => {
    expect(ASSETS.filter((a) => a.kind === 'cockpit')).toEqual([]);
  });

  it('the window rule passes a clear window and catches something in front of it', () => {
    expect(windowBlockers(testCockpit())).toEqual([]);
    const blocked = testCockpit((k) => k.box('cup in the way', 0.3, 0.3, 0.3, 'orange', { at: [0.2, 0.3, -1.2] }));
    expect(windowBlockers(blocked)).toContain('cup in the way');
    expect(checkModel(blocked, 'cockpit').some((p) => p.text.includes('block the window'))).toBe(true);
  });

  it('screen anchors keep their size, and the window-light mesh can be tinted', () => {
    const m = testCockpit();
    expect(m.anchors.screenMap!.size).toEqual({ w: 0.4, h: 0.3 });
    expect(m.windowLight).toBeDefined();
    for (const name of RULES.cockpit.requiredAnchors) expect(m.anchors[name], name).toBeDefined();
  });
});

describe('base cockpit screen anchors', () => {
  it('screenRightWing is the mirror of screenFuel across the cockpit middle line, facing into the cabin', () => {
    const m = COCKPIT_BASE_WIP.build({});
    const fuel = m.anchors.screenFuel!;
    const right = m.anchors.screenRightWing!;
    expect(right).toBeDefined();
    // The eye (origin) sits in the left seat, 0.6 crates left of the cockpit's middle line.
    expect(right.pos.x).toBeCloseTo(2 * 0.6 - fuel.pos.x, 5);
    expect(right.pos.y).toBeCloseTo(fuel.pos.y, 5);
    expect(right.pos.z).toBeCloseTo(fuel.pos.z, 5);
    expect(right.dir.x).toBeCloseTo(-fuel.dir.x, 5);
    expect(right.dir.z).toBeCloseTo(fuel.dir.z, 5);
    expect(right.dir.x).toBeLessThan(0); // faces left, into the cabin
    expect(right.size!.w).toBeCloseTo(fuel.size!.w, 5);
    expect(right.size!.h).toBeCloseTo(fuel.size!.h, 5);
    for (const name of ['screenInfo', 'screenMap', 'screenFuel', 'screenRightWing']) expect(m.anchors[name]?.size, name).toBeDefined();
  });
});

describe('ship liveries (paint jobs)', () => {
  const colours = (m: { group: THREE.Group }): number[] => {
    const out: number[] = [];
    m.group.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      const c = g?.getAttribute('color');
      if (c) for (let i = 0; i < c.count * 3; i++) out.push(c.array[i]!);
    });
    return out;
  };
  const glowColours = (m: { group: THREE.Group }): number[] => {
    const out: number[] = [];
    m.group.traverse((o) => {
      if (o.name !== 'body' && (o as THREE.Mesh).isMesh) {
        const c = (o as THREE.Mesh).geometry.getAttribute('color');
        if (c) for (let i = 0; i < c.count * 3; i++) out.push(c.array[i]!);
      }
    });
    return out;
  };
  for (const ship of ASSETS.filter((a) => a.kind === 'ship')) {
    const list = liveriesFor(ship.id);
    it(`${ship.id}: standard first, at least 4 liveries (3 for the S1 ships: paint A, B, C), unique ids`, () => {
      expect(list[0]!.id).toBe(DEFAULT_LIVERY);
      expect(list.length).toBeGreaterThanOrEqual(ship.budget ? 3 : 4);
      expect(new Set(list.map((l) => l.id)).size).toBe(list.length);
    });
    it(`${ship.id}: no livery, "standard" and an unknown id all look exactly as before`, () => {
      const base = colours(ship.build());
      expect(colours(ship.build({ livery: DEFAULT_LIVERY }))).toEqual(base);
      expect(colours(ship.build({ livery: 'no-such-paint' }))).toEqual(base);
    });
    for (const l of list.slice(1)) {
      it(`${ship.id} / ${l.id}: same shape, anchors and lights, new paint, checker clean`, () => {
        const base = ship.build();
        const m = ship.build({ livery: l.id });
        expect(countModel(m)).toEqual(countModel(base));
        expect(Object.keys(m.anchors).sort()).toEqual(Object.keys(base.anchors).sort());
        for (const [k, a] of Object.entries(base.anchors)) expect(m.anchors[k]!.pos.distanceTo(a.pos)).toBeLessThan(1e-9);
        expect(colours(m)).not.toEqual(colours(base));
        expect(glowColours(m)).toEqual(glowColours(base)); // lights, glass glow and flames never repainted
        expect(checkModel(m, 'ship', ship)).toEqual(checkModel(base, 'ship', ship));
      });
    }
  }
});

describe('model kit', () => {
  it('the size yard reference model is clean', () => {
    const problems = checkModel(SCALE_TEST.build(), 'reference', SCALE_TEST);
    expect(problems).toEqual([]);
  });

  it('builds the same model twice', () => {
    const a = countModel(SCALE_TEST.build());
    const b = countModel(SCALE_TEST.build());
    expect(a).toEqual(b);
  });

  it('every shape of the kit faces outwards', () => {
    const k = new ModelKit();
    k.box('box', 1, 1, 1, 'hullMid', { at: [0, 0.5, 0] });
    k.cyl('cyl', 0.5, 0.5, 1, 8, 'hullMid', { at: [0.8, 0.5, 0] });
    k.cone('cone', 0.5, 1, 6, 'hullMid', { at: [1.6, 0.5, 0] });
    k.ball('ball', 0.5, 1, 'hullMid', { at: [2.4, 0.5, 0] });
    k.dome('dome', 0.5, 8, 'hullMid', { at: [3.2, 0.0, 0] });
    k.ring('ring', 1, 0.2, 8, 'hullMid', { at: [4.4, 0.2, 0] });
    k.wedge('wedge', 1, 1, 2, 0.5, 1, 'hullMid', { at: [5.8, 0.5, 0], topShiftZ: 0.3 });
    k.anchor('parking', [0, 0, 0]);
    const problems = checkModel(k.finish(), 'reference');
    expect(problems.filter((p) => p.text.includes('inside out'))).toEqual([]);
  });

  it('blinking groups take turns', () => {
    const m = SCALE_TEST.build();
    m.update(0.1);
    const [a, b] = m.animation.blinkers;
    expect(a!.mesh.visible).toBe(true);
    expect(b!.mesh.visible).toBe(false);
    m.update(1.5);
    expect(a!.mesh.visible).toBe(false);
    expect(b!.mesh.visible).toBe(true);
  });
});

describe('problem checker catches a broken model', () => {
  const problems = checkModel(BROKEN_DEMO.build(), 'outpost');

  it('finds the inside-out roof', () => expect(hasProblem(problems, 'inside out')).toBe(true));
  it('finds the floating antenna', () => expect(hasProblem(problems, 'antenna (floating)')).toBe(true));
  it('finds too many triangles', () => expect(hasProblem(problems, 'Too many triangles')).toBe(true));
  it('finds the missing anchors', () => {
    expect(hasProblem(problems, 'Missing anchor "beacon"')).toBe(true);
    expect(hasProblem(problems, 'Missing anchor "entrance"')).toBe(true);
  });
  it('does not blame the good parts', () => {
    expect(hasProblem(problems, 'shed')).toBe(false);
    expect(hasProblem(problems, 'floor')).toBe(false);
  });

  it('finds broken numbers (NaN)', () => {
    const m = SCALE_TEST.build();
    const mesh = m.group.children[0] as THREE.Mesh;
    (mesh.geometry.getAttribute('position').array as Float32Array)[4] = Number.NaN;
    expect(hasProblem(checkModel(m, 'reference'), 'broken (NaN')).toBe(true);
  });

  it('finds a model that is far too big', () => {
    const m = SCALE_TEST.build();
    m.group.scale.setScalar(10);
    expect(hasProblem(checkModel(m, 'reference'), 'Size is off')).toBe(true);
  });

  it('finds a ship with no engine anchors', () => {
    const k = new ModelKit();
    k.box('hull', 1.5, 1, 4, 'hullLight', { at: [0, 0.5, 0] });
    k.anchor('parking', [0, 0, 0]).anchor('eye', [0, 1, -1]).anchor('nose', [0, 0.5, -2]);
    expect(hasProblem(checkModel(k.finish(), 'ship'), 'engine anchors')).toBe(true);
  });
});

describe('palette tint rules', () => {
  it('keeps every tint readable (not too dark, not washed out)', () => {
    for (const hex of [0x000000, 0xffffff, 0x05060d, 0xff0000, ...TINT_EXAMPLES.map((t) => t.hex)]) {
      const t = safeTint(hex);
      const ch = [(t >> 16) & 255, (t >> 8) & 255, t & 255].map((v) => v / 255);
      const l = (Math.max(...ch) + Math.min(...ch)) / 2;
      expect(l).toBeGreaterThanOrEqual(0.39);
      expect(l).toBeLessThanOrEqual(0.66);
    }
  });
  it('reads colour text from the address', () => {
    expect(parseHexColor('ff8844')).toBe(0xff8844);
    expect(parseHexColor('#FF8844')).toBe(0xff8844);
    expect(parseHexColor('nope')).toBeNull();
  });
});

describe('variant pickers', async () => {
  const { pickOutpostVariant, pickStationVariant, OUTPOST_IDS, STATION_IDS } = await import('../src/render/assets/pickers');
  const ids = Array.from({ length: 400 }, (_, i) => `${i % 7}:${-i % 5}:${i % 3}:0/${i % 8}`);

  it('give the same answer for the same dock every time', () => {
    for (const id of ids) {
      expect(pickOutpostVariant(id, 'DESERT')).toBe(pickOutpostVariant(id, 'DESERT'));
      expect(pickStationVariant(id)).toBe(pickStationVariant(id));
    }
  });

  it('only return designs that exist in the registry, and use every one of them', () => {
    for (const [list, pick] of [
      [OUTPOST_IDS, (id: string) => pickOutpostVariant(id, 'ROCKY')],
      [STATION_IDS, (id: string) => pickStationVariant(id)],
    ] as const) {
      const seen = new Set(ids.map(pick));
      if (list.length === 0) {
        expect([...seen]).toEqual([null]);
        continue;
      }
      for (const id of seen) expect(ASSETS.some((a) => a.id === id)).toBe(true);
      expect(seen.size).toBe(list.length);
    }
  });
});

describe('engine anchor rule (widened 2026-11-28)', () => {
  const entry = ASSETS.find((a) => a.id === 'cargo-crate-expectations')!;
  it('accepts numbered engines engine1..N with no gaps', () => {
    const m = entry.build();
    expect(Object.keys(m.anchors).filter((n) => /^engine\d+$/.test(n)).sort()).toEqual(['engine1', 'engine2', 'engine3', 'engine4']);
    expect(checkModel(m, 'ship', entry).filter((p) => p.text.includes('engine anchors'))).toEqual([]);
  });
  it('still complains when numbered engines have a gap and no other engine set exists', () => {
    const m = entry.build();
    delete m.anchors.engine2;
    expect(checkModel(m, 'ship').some((p) => p.text.includes('engine anchors'))).toBe(true);
  });
});

describe('retractable gear rule (stage G1, 2026-11-29)', () => {
  const gearShips = ['passenger-eggspress', 'cargo-crate-expectations', 'explorer-pocket-rocket'];
  for (const id of gearShips) {
    const entry = ASSETS.find((a) => a.id === id)!;
    const gearProblems = (e: typeof entry, m = e.build()) => checkModel(m, 'ship', e).filter((p) => /gear|leg/i.test(p.text));
    it(`${id}: legs gear1..3 exist, are listed, and the folded pose passes the checker`, () => {
      const m = entry.build();
      expect(m.gear?.map((g) => g.name)).toEqual(['gear1', 'gear2', 'gear3']);
      for (const n of ['gear1', 'gear2', 'gear3']) expect(entry.anchorNames).toContain(n);
      expect(m.group.children.length).toBeLessThanOrEqual(8); // mesh budget of the S1 ships
      expect(gearProblems(entry)).toEqual([]);
    });
    it(`${id}: folding and unfolding gives back exactly the approved extended pose`, () => {
      const m = entry.build();
      const before = m.gear!.map((g) => [g.object.position.toArray(), g.object.quaternion.toArray()]);
      applyFold(m, entry.gear!.legs, 1);
      expect(m.gear!.some((g, i) => g.object.quaternion.toArray().join() !== (before[i]![1] as number[]).join() || g.object.position.toArray().join() !== (before[i]![0] as number[]).join())).toBe(true); // turned or lifted
      applyFold(m, entry.gear!.legs, 0);
      m.gear!.forEach((g, i) => {
        expect(g.object.position.toArray()).toEqual(before[i]![0]);
        expect(g.object.quaternion.toArray()).toEqual(before[i]![1]);
      });
    });
    it(`${id}: the checker catches a leg that does not fold into the hull`, () => {
      const bad = { ...entry, gear: { legs: entry.gear!.legs.map((l) => ({ ...l, angle: 0.2, shift: undefined })) } };
      expect(gearProblems(bad).length).toBeGreaterThan(0);
    });
  }
  it('a ship without gear data is not touched by the gear rule', () => {
    const hauler = ASSETS.find((a) => a.id === 'cargo-hauler')!;
    expect(hauler.gear).toBeUndefined();
    expect(checkModel(hauler.build(), 'ship', hauler).filter((p) => /gear|leg/i.test(p.text))).toEqual([]);
  });
  it('complains about gaps in the gear numbering', () => {
    const entry = ASSETS.find((a) => a.id === 'explorer-pocket-rocket')!;
    const m = entry.build();
    delete m.anchors.gear2;
    expect(checkModel(m, 'ship', entry).some((p) => p.text.includes('no gaps'))).toBe(true);
  });
});
