import { describe, expect, it } from 'vitest';
import type { BuildingTypeId, MatchConfig } from '@shadow-front/shared-types';
import { BALANCE, POWERS } from '@shadow-front/game-data';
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

/** Levels 13 × 13 tiles in the middle of the map; returns their top-left tile. */
function openArea(w: World): { x: number; y: number } {
  const x = Math.floor(w.map.width / 2) - 6;
  const y = Math.floor(w.map.height / 2) - 6;
  for (let j = 0; j < 13; j++) for (let i = 0; i < 13; i++) w.grid.setTerrain(x + i, y + j, 'grass');
  return { x, y };
}

const place = (w: World, owner: number, type: BuildingTypeId, dx = 5, dy = 5) => {
  const a = openArea(w);
  return w.createBuilding(owner, type, a.x + dx, a.y + dy, true);
};

/** Player 0 owns the building of `power`, fully charged. */
function charge(w: World, power: keyof typeof POWERS) {
  const hq = w.playerBuildings(0)[0];
  w.createBuilding(0, POWERS[power].requires, hq.tx - 4, hq.ty, true);
  w.createBuilding(0, 'power-plant', hq.tx, hq.ty + 5, true);
  w.createBuilding(0, 'power-plant', hq.tx + 3, hq.ty + 5, true);
  w.createBuilding(0, 'power-plant', hq.tx + 6, hq.ty + 5, true);
  w.players[0].powers[power] = POWERS[power].levels[0].cooldown;
}

describe('crushing', () => {
  it('a tank on the move rolls over enemy infantry but not its own', () => {
    const w = new World(config());
    const a = openArea(w);
    const y = a.y + 6.5;
    const tank = w.createUnit(0, 'heavy-tank', a.x + 1.5, y);
    const foe = w.createUnit(1, 'medic', a.x + 5.5, y);
    const friend = w.createUnit(0, 'medic', a.x + 7.5, y);
    w.issue({ type: 'move', player: 0, units: [tank.id], x: a.x + 11, y });
    run(w, 300);
    expect(foe.dead).toBe(true);
    expect(friend.dead).toBe(false);
    expect(w.players[0].stats.kills).toBe(1);
  });

  it('a parked heavy vehicle crushes nobody', () => {
    const w = new World(config());
    const a = openArea(w);
    const y = a.y + 6.5;
    const car = w.createUnit(0, 'mcv', a.x + 6.5, y);
    const foe = w.createUnit(1, 'medic', a.x + 6.6, y);
    run(w, 60);
    expect(car.dead || foe.dead).toBe(false);
  });
});

describe('capturing', () => {
  it('an engineer takes over an enemy building and is used up', () => {
    const w = new World(config());
    const b = place(w, 1, 'barracks');
    b.queue.push('rifleman');
    const eng = w.createUnit(0, 'engineer', b.x - 4, b.y);
    run(w, 6);
    expect(w.issue({ type: 'capture', player: 0, units: [eng.id], target: b.id }).ok).toBe(true);
    run(w, 200 + BALANCE.captureTicks);
    expect(b.owner).toBe(0);
    expect(b.team).toBe(0);
    expect(b.queue).toHaveLength(0);
    expect(w.get(eng.id)).toBeUndefined();
    expect(w.issue({ type: 'produce', player: 0, producer: b.id, unit: 'rifleman' }).ok).toBe(true);
  });

  it('refuses soldiers, own buildings and a healthy headquarters', () => {
    const w = new World(config());
    const b = place(w, 1, 'headquarters');
    const eng = w.createUnit(0, 'engineer', b.x - 4, b.y);
    const gun = w.createUnit(0, 'rifleman', b.x - 4, b.y + 1);
    run(w, 6);
    expect(w.issue({ type: 'capture', player: 0, units: [gun.id], target: b.id }).ok).toBe(false);
    expect(w.issue({ type: 'capture', player: 0, units: [eng.id], target: b.id }).ok).toBe(false);
    expect(w.issue({ type: 'capture', player: 0, units: [eng.id], target: w.playerBuildings(0)[0].id }).ok).toBe(false);
    b.hp = b.maxHp * 0.4;
    expect(w.issue({ type: 'capture', player: 0, units: [eng.id], target: b.id }).ok).toBe(true);
  });
});

describe('commander powers', () => {
  it('charge while the building stands and are lost with it', () => {
    const w = new World(config());
    const b = place(w, 0, 'airfield');
    run(w, 50);
    expect(w.players[0].powers.airstrike).toBe(50);
    expect(w.issue({ type: 'power', player: 0, power: 'airstrike', x: 20, y: 20 }).ok).toBe(false);
    w.destroy(b);
    run(w, 1);
    expect(w.players[0].powers.airstrike).toBe(0);
  });

  it('a recon scan shows an unexplored area for a while', () => {
    const w = new World(config());
    charge(w, 'recon-scan');
    const foe = w.playerBuildings(1)[0];
    expect(w.isVisibleTo(0, foe)).toBe(false);
    expect(w.issue({ type: 'power', player: 0, power: 'recon-scan', x: foe.x, y: foe.y }).ok).toBe(true);
    expect(w.isVisibleTo(0, foe)).toBe(true);
    run(w, 260);
    expect(w.isVisibleTo(0, foe)).toBe(false);
    expect(w.issue({ type: 'power', player: 0, power: 'recon-scan', x: foe.x, y: foe.y }).ok).toBe(false);
  });

  it('strikes need an explored target and hit enemies only', () => {
    const w = new World(config());
    charge(w, 'missile-strike');
    const foe = place(w, 1, 'power-plant');
    const near = w.createUnit(0, 'rifleman', foe.x + 2.5, foe.y);
    const far = w.playerBuildings(1)[0];
    expect(w.issue({ type: 'power', player: 0, power: 'missile-strike', x: far.x, y: far.y }).ok).toBe(false);
    run(w, 6);
    expect(w.issue({ type: 'power', player: 0, power: 'missile-strike', x: foe.x, y: foe.y }).ok).toBe(true);
    run(w, POWERS['missile-strike'].delay - 2);
    expect(foe.dead).toBe(false);
    run(w, 4);
    expect(foe.dead).toBe(true);
    expect(near.dead).toBe(false);
    run(w, 80);
    expect(w.strikes).toHaveLength(0);
  });

  it('an airstrike lays its bombs around the target', () => {
    const w = new World(config());
    charge(w, 'airstrike');
    const foe = place(w, 1, 'power-plant');
    w.createUnit(0, 'rifleman', foe.x + 2.5, foe.y);
    run(w, 6);
    const hp = foe.hp;
    expect(w.issue({ type: 'power', player: 0, power: 'airstrike', x: foe.x, y: foe.y }).ok).toBe(true);
    run(w, POWERS.airstrike.delay + 40);
    expect(foe.hp).toBeLessThan(hp - 250);
  });

  it('allows one missile silo per commander', () => {
    const w = new World(config());
    const hq = w.playerBuildings(0)[0];
    w.createBuilding(0, 'missile-silo', hq.tx - 4, hq.ty, true);
    w.createBuilding(0, 'research-center', hq.tx, hq.ty + 5, true);
    const r = w.issue({ type: 'build', player: 0, building: 'missile-silo', tx: hq.tx + 5, ty: hq.ty });
    expect(r).toEqual({ ok: false, reason: 'Only one can be built' });
  });
});
