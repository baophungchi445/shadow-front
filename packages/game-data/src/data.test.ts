import { describe, expect, it } from 'vitest';
import {
  BUILDINGS,
  FACTIONS,
  MAP_IDS,
  MAP_SIZES,
  NATION_IDS,
  availableTo,
  factionBuilding,
  SURVIVAL,
  TILE_BLOCKED,
  UNITS,
  getMap,
  mulberry32,
  waveComposition,
} from './index';

describe('game-data', () => {
  it('has five factions and six nations, 6+ buildings, the shared roster, one unit per faction and five per nation', () => {
    expect(Object.keys(FACTIONS)).toHaveLength(11);
    expect(NATION_IDS).toEqual(['usa', 'russia', 'china', 'uk', 'france', 'vietnam']);
    expect(Object.keys(BUILDINGS).length).toBeGreaterThanOrEqual(6);
    const all = Object.values(UNITS);
    const shared = all.filter((u) => !u.faction).length;
    expect(shared).toBeGreaterThanOrEqual(8);
    expect(all.length - shared).toBe(5 + 30);
  });

  it('a nation builds its own version of a common unit instead of the common one', () => {
    for (const n of NATION_IDS) {
      const own = Object.values(UNITS).filter((u) => u.faction === n);
      expect(own.filter((u) => u.replaces)).toHaveLength(4);
      for (const u of own) {
        expect(availableTo(u.id, n)).toBe(true);
        expect(availableTo(u.id, 'western')).toBe(false);
        if (!u.replaces) continue;
        expect(availableTo(u.replaces, n)).toBe(false);
        expect(availableTo(u.replaces, 'western')).toBe(true);
        expect(u.producedBy).toBe(UNITS[u.replaces].producedBy);
      }
      for (const base of ['main-battle-tank', 'fighter-jet', 'attack-helicopter'] as const)
        expect(own.some((u) => u.replaces === base)).toBe(true);
      expect(factionBuilding(n)).toBe(factionBuilding(FACTIONS[n].bloc!));
    }
  });

  it('every unit producer is a producing building', () => {
    for (const u of Object.values(UNITS)) expect(BUILDINGS[u.producedBy].produces).toBe(true);
  });

  for (const id of MAP_IDS) for (const size of MAP_SIZES) {
    it(`${id} ${size}: all spawns and strategic points are reachable; ore near every base`, () => {
      const m = getMap(id, undefined, false, size);
      expect([m.width, m.height]).toEqual([size, size]);
      expect(m.tiles).toHaveLength(m.width * m.height);
      const start = m.spawns[0];
      const seen = new Uint8Array(m.width * m.height);
      const q: number[] = [start.ty * m.width + start.tx];
      seen[q[0]] = 1;
      while (q.length) {
        const cur = q.pop()!;
        const x = cur % m.width;
        const y = (cur / m.width) | 0;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= m.width || ny >= m.height) continue;
          const ni = ny * m.width + nx;
          if (seen[ni] || TILE_BLOCKED[m.tiles[ni]]) continue;
          seen[ni] = 1;
          q.push(ni);
        }
      }
      for (const sp of m.strategicPoints) expect(seen[sp.y * m.width + sp.x]).toBe(1);
      for (const s of m.spawns) {
        expect(seen[s.ty * m.width + s.tx]).toBe(1);
        let ore = 0;
        for (let j = -12; j <= 12; j++)
          for (let i = -12; i <= 12; i++) if (m.tiles[(s.ty + j) * m.width + s.tx + i] === 'ore') ore++;
        expect(ore).toBeGreaterThan(4);
      }
    });
  }

  it('survival waves are deterministic and grow with wave number and difficulty', () => {
    const value = (ts: string[]) => ts.reduce((s, t) => s + UNITS[t as keyof typeof UNITS].cost, 0);
    expect(waveComposition(4, 'normal', mulberry32(9))).toEqual(waveComposition(4, 'normal', mulberry32(9)));
    const w1 = value(waveComposition(1, 'normal', mulberry32(1)));
    const w8 = value(waveComposition(8, 'normal', mulberry32(1)));
    expect(w8).toBeGreaterThan(w1 * 3);
    const easy = value(waveComposition(6, 'easy', mulberry32(2)));
    const insane = value(waveComposition(6, 'insane', mulberry32(2)));
    expect(insane).toBeGreaterThan(easy * 2);
    // Heavy units only appear in later waves.
    expect(waveComposition(2, 'insane', mulberry32(3))).not.toContain('heavy-tank');
    for (let w = 1; w <= 15; w++)
      expect(waveComposition(w, 'insane', mulberry32(w)).length).toBeLessThanOrEqual(
        SURVIVAL.maxUnitsPerWave,
      );
  });
});

describe('anti-air (v0.30)', () => {
  it('only missiles of buildings, aircraft, the Mobile SAM, carriers and their escorts reach aircraft', () => {
    for (const u of Object.values(UNITS))
      if (u.weapon?.canTargetAir && !['sam-vehicle', 'aircraft-carrier', 'escort-frigate'].includes(u.id)) expect([u.id, u.category]).toEqual([u.id, 'air']);
    for (const d of [...Object.values(UNITS), ...Object.values(BUILDINGS)])
      if (d.weapon?.canTargetAir) expect(['missile', 'rocket'], d.id).toContain(d.weapon.type);
    expect(Object.values(BUILDINGS).filter((b) => b.weapon?.canTargetAir).map((b) => b.id).sort()).toEqual(['missile-defense', 'missile-launcher', 'sam-site']);
  });
});
