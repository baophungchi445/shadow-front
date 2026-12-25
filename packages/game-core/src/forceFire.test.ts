import { describe, expect, it } from 'vitest';
import type { MatchConfig, UnitTypeId } from '@shadow-front/shared-types';
import { UNITS } from '@shadow-front/game-data';
import { World } from './world';

const config = (): MatchConfig => ({
  mapId: 'desert-storm',
  mission: 'annihilation',
  startingCredits: 20000,
  seed: 1,
  slots: [
    { kind: 'human', name: 'P1', faction: 'western', team: 0 },
    { kind: 'ai', name: 'AI', faction: 'eastern', team: 1, difficulty: 'normal', personality: 'warlord' },
  ],
});

const run = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step();
};

/** An open spot with walkable ground 5 tiles around it, away from both bases. */
function openSpot(w: World): { x: number; y: number } {
  for (let y = 16; y < w.map.height - 16; y++)
    for (let x = 16; x < w.map.width - 16; x++) {
      let free = true;
      for (let j = -5; j <= 5 && free; j++) for (let i = -5; i <= 5 && free; i++) free = w.grid.walkable(x + i, y + j);
      if (free) return { x: x + 0.5, y: y + 0.5 };
    }
  throw new Error('no open spot');
}

const unitWith = (test: (d: (typeof UNITS)[UnitTypeId]) => boolean) =>
  (Object.values(UNITS).find((d) => !d.faction && test(d)) ?? Object.values(UNITS).find(test))!.id;

describe('force fire', () => {
  it('keeps shooting at an empty spot until told to stop', () => {
    const w = new World(config());
    const s = openSpot(w);
    const u = w.createUnit(0, 'rifleman', s.x, s.y);
    expect(w.issue({ type: 'attackGround', player: 0, units: [u.id], x: s.x + 3, y: s.y }).ok).toBe(true);
    let shots = 0;
    for (let i = 0; i < 200; i++) {
      const last = u.lastFiredTick;
      w.step();
      if (u.lastFiredTick !== last) shots++;
    }
    expect(shots).toBeGreaterThan(3);
    expect(u.order.type).toBe('attackGround');
    w.issue({ type: 'stop', player: 0, units: [u.id] });
    run(w, 1);
    const at = u.lastFiredTick;
    run(w, 60);
    expect(u.lastFiredTick).toBe(at);
  });

  it('walks into range first', () => {
    const w = new World(config());
    const s = openSpot(w);
    const u = w.createUnit(0, 'rifleman', s.x - 5, s.y);
    w.issue({ type: 'attackGround', player: 0, units: [u.id], x: s.x + 5, y: s.y });
    run(w, 600);
    expect(Math.hypot(u.x - s.x - 5, u.y - s.y)).toBeLessThanOrEqual(u.def.weapon!.range + 0.5);
    expect(u.lastFiredTick).toBeGreaterThan(0);
  });

  it('backs off when the spot is closer than the minimum range', () => {
    const w = new World(config());
    const s = openSpot(w);
    const type = unitWith((d) => !!d.weapon?.minRange && d.category === 'artillery');
    const u = w.createUnit(0, type, s.x, s.y);
    w.issue({ type: 'attackGround', player: 0, units: [u.id], x: s.x + 0.5, y: s.y });
    run(w, 900);
    expect(Math.hypot(u.x - s.x - 0.5, u.y - s.y)).toBeGreaterThanOrEqual(u.def.weapon!.minRange!);
    expect(u.lastFiredTick).toBeGreaterThan(0);
  });

  it('hurts enemies standing there but never your own units', () => {
    const w = new World(config());
    const s = openSpot(w);
    const u = w.createUnit(0, 'rifleman', s.x, s.y);

    const enemy = w.createUnit(1, unitWith((d) => !d.weapon && d.category === 'infantry'), s.x + 3, s.y);
    const friend = w.createUnit(0, 'rifleman', s.x + 3, s.y + 0.4);
    w.issue({ type: 'attackGround', player: 0, units: [u.id], x: s.x + 3, y: s.y });
    w.issue({ type: 'hold', player: 0, units: [friend.id] });
    run(w, 100);
    expect(enemy.hp).toBeLessThan(enemy.maxHp);
    expect(friend.hp).toBe(friend.maxHp);
  });

  it('lets tanks clear woods, which rifles cannot do', () => {
    const cleared = (type: UnitTypeId) => {
      const w = new World({ ...config(), mapId: 'forest-warfare' });
      const { width } = w.map;
      const i = w.map.tiles.findIndex((t, k) => t === 'forest' && w.grid.walkable((k % width) + 3, Math.floor(k / width)));
      const x = i % width;
      const y = Math.floor(i / width);
      const u = w.createUnit(0, type, x + 3.5, y + 0.5);
      w.issue({ type: 'attackGround', player: 0, units: [u.id], x: x + 0.5, y: y + 0.5 });
      run(w, 1500);
      return w.terrainVersion > 0;
    };
    expect(cleared('main-battle-tank')).toBe(true);
    expect(cleared('rifleman')).toBe(false);
  });

  it('rejects unarmed and air-only units and spots outside the map', () => {
    const w = new World(config());
    const s = openSpot(w);
    const drone = w.createUnit(0, 'recon-drone', s.x, s.y);
    const rifle = w.createUnit(0, 'rifleman', s.x, s.y);
    expect(w.issue({ type: 'attackGround', player: 0, units: [drone.id], x: s.x, y: s.y }).ok).toBe(false);
    expect(w.issue({ type: 'attackGround', player: 0, units: [rifle.id], x: -5, y: s.y }).ok).toBe(false);
    const airOnly = Object.values(UNITS).find((d) => d.weapon && !d.weapon.canTargetGround);
    if (airOnly) {
      const aa = w.createUnit(0, airOnly.id, s.x, s.y);
      expect(w.issue({ type: 'attackGround', player: 0, units: [aa.id], x: s.x + 2, y: s.y }).ok).toBe(false);
    }
  });
});
