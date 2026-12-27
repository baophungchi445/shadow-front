import { describe, expect, it } from 'vitest';
import type { MapId } from '@shadow-front/shared-types';
import { findPath } from './pathfinding';
import { World } from './world';

const world = (mapId: Exclude<MapId, 'custom'> = 'urban-conflict') =>
  new World({
    mapId,
    mission: 'annihilation',
    startingCredits: 5000,
    seed: 3,
    slots: [
      { kind: 'human', name: 'A', faction: 'usa', team: 0 },
      { kind: 'human', name: 'B', faction: 'russia', team: 1 },
    ],
  });

/** The bridge at (8, 29) of Urban Conflict, blown up by a tank (which stands north of it). */
function blown() {
  const w = world();
  const b = w.bridges.find((x) => x.tx === 8)!;
  const tank = w.createUnit(0, 'heavy-tank', 9, 25);
  const own = w.createUnit(0, 'rifleman', 8.6, 30);
  const foe = w.createUnit(1, 'recon-vehicle', 9.4, 30.4);
  w.issue({ type: 'hold', player: 1, units: [foe.id] });
  for (let i = 0; i < 6; i++) w.step();
  w.issue({ type: 'attackGround', player: 0, units: [tank.id], x: 9, y: 30 });
  return { w, b, tank, own, foe };
}

describe('bridges (v0.30)', () => {
  it('finds the roads over water of every map', () => {
    const count = (id: Exclude<MapId, 'custom'>) => world(id).bridges.length;
    expect(count('urban-conflict')).toBe(4);
    expect(count('river-crossing')).toBe(3);
    expect(count('industrial-zone')).toBe(4);
    expect(count('desert-storm')).toBe(0);
  });

  it('falls under fire aimed at it, with everybody on it, and the way is cut', () => {
    const { w, b, tank, own, foe } = blown();
    const length = () => findPath(w.grid, 9, 27.5, 9, 32.5)?.length;
    const before = length()!;
    for (let i = 0; i < 1500 && !b.down; i++) w.step();
    expect(b.down).toBe(true);
    expect([own.dead, foe.dead]).toEqual([true, true]);
    expect(w.grid.tile(8, 29)).toBe('water');
    expect(length()).not.toBe(before);
    expect(tank.order.type).toBe('idle');
    expect(w.placementError(0, 'wall', 16, 29, true)).toBe('Cannot build on a bridge');
  });

  it('is not hurt by a fight that is not aimed at it', () => {
    const w = world();
    const b = w.bridges.find((x) => x.tx === 8)!;
    const tank = w.createUnit(0, 'heavy-tank', 9, 25);
    const foe = w.createUnit(1, 'main-battle-tank', 9, 30);
    for (let i = 0; i < 6; i++) w.step();
    w.issue({ type: 'attack', player: 0, units: [tank.id], target: foe.id });
    for (let i = 0; i < 600 && !foe.dead; i++) w.step();
    expect(foe.dead).toBe(true);
    expect(b.hp).toBe(b.maxHp);
  });

  it('is repaired for credits, or for free by an engineer', () => {
    for (const paid of [true, false]) {
      const { w, b } = blown();
      for (let i = 0; i < 1500 && !b.down; i++) w.step();
      const credits = w.players[0].credits;
      if (paid) expect(w.issue({ type: 'repairBridge', player: 0, bridge: b.id, on: true }).ok).toBe(true);
      else w.createUnit(0, 'engineer', 9, 27.5);
      for (let i = 0; i < 1000 && b.down; i++) w.step();
      expect(b.down).toBe(false);
      expect(w.grid.tile(8, 29)).toBe('road');
      expect(findPath(w.grid, 9, 27.5, 9, 32.5)).toBeTruthy();
      if (paid) expect(w.players[0].credits).toBeLessThan(credits - 300);
      else expect(w.players[0].credits).toBeGreaterThanOrEqual(credits);
      expect(w.issue({ type: 'repairBridge', player: 0, bridge: b.id, on: true }).ok).toBe(false);
    }
  });
});
