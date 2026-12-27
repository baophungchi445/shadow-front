import { describe, expect, it } from 'vitest';
import type { FactionId, PowerId } from '@shadow-front/shared-types';
import { NATION_IDS, POWERS, POWER_IDS, powersOf } from '@shadow-front/game-data';
import { World } from './world';
import { powerLevel } from './systems/powers';

const own = (f: FactionId) => powersOf(f).filter((id) => POWERS[id].nation);

function setup(faction: FactionId, missiles = false) {
  const w = new World({
    mapId: 'desert-storm',
    mission: 'annihilation',
    startingCredits: 5000,
    seed: 5,
    slots: [
      { kind: 'human', name: 'A', faction, team: 0 },
      { kind: 'human', name: 'B', faction: 'western', team: 1 },
    ],
  });
  const hq = w.playerBuildings(0)[0];
  w.createBuilding(0, 'research-center', hq.tx + 5, hq.ty, true);
  for (let i = 0; i < 3; i++) w.createBuilding(0, 'power-plant', hq.tx + 5, hq.ty + 4 + i * 3, true);
  const id = own(faction)[0];
  w.players[0].powers[id] = POWERS[id].levels[0].cooldown;
  w.fog.revealAll(0);
  w.scans.push({ team: 0, x: 32, y: 32, radius: 12, until: 100000 });
  if (missiles) {
    w.createBuilding(1, 'power-plant', 34, 36, true);
    w.createBuilding(1, 'missile-defense', 34, 32, true);
    w.playerBuildings(1).at(-1)!.interceptors = 4;
  }
  const foes = [0, 1, 2, 3].map((i) => w.createUnit(1, 'main-battle-tank', 31 + (i % 2) * 2, 31 + Math.floor(i / 2) * 2));
  // They stand still and hold their fire.
  for (const u of foes) u.stunnedUntil = 100000;
  w.step();
  const fire = () => w.issue({ type: 'power', player: 0, power: id, x: 32, y: 32 });
  const run = (n: number) => {
    for (let i = 0; i < n; i++) w.step();
  };
  const hurt = () => foes.reduce((s, u) => s + (u.maxHp - Math.max(0, u.hp)), 0);
  return { w, id, foes, fire, run, hurt };
}

describe('weapons of the nations (v0.30)', () => {
  it('every nation has exactly one, on the same key; the old factions have none', () => {
    for (const n of NATION_IDS) {
      expect(own(n)).toHaveLength(1);
      expect(powersOf(n).indexOf(own(n)[0])).toBe(7);
    }
    expect(own('western')).toEqual([]);
    const { w } = setup('vietnam');
    const others = POWER_IDS.filter((id) => POWERS[id].nation && POWERS[id].nation !== 'vietnam');
    for (const id of others) {
      expect(powerLevel(w.players[0], id)).toBe(0);
      w.players[0].powers[id] = 99999;
      w.players[0].commandPoints = 9;
      expect(w.issue({ type: 'power', player: 0, power: id, x: 32, y: 32 }).ok).toBe(false);
      expect(w.issue({ type: 'learn', player: 0, power: id }).ok).toBe(false);
    }
  });

  it.each(['usa', 'russia', 'china', 'france'] as const)('%s strikes what is in the area', (n) => {
    const { fire, run, hurt } = setup(n);
    expect(fire()).toEqual({ ok: true });
    run(20 * 14);
    expect(hurt()).toBeGreaterThan(600);
  });

  it('missile defense stops Tomahawks but not the hypersonic missile', () => {
    const damage = (n: FactionId, defended: boolean) => {
      const s = setup(n, defended);
      s.fire();
      s.run(20 * 8);
      return s.hurt();
    };
    expect(damage('usa', true)).toBeLessThan(damage('usa', false) * 0.7);
    expect(damage('china', true)).toBe(damage('china', false));
  });

  it('guided bombs follow a moving target', () => {
    const { w, foes, fire, run } = setup('france');
    for (const u of foes.slice(1)) w.destroy(u);
    foes[0].stunnedUntil = 0;
    w.issue({ type: 'move', player: 1, units: [foes[0].id], x: 40, y: 32 });
    fire();
    run(20 * 6);
    expect(foes[0].dead).toBe(true);
  });

  it.each([['uk', 'sas-trooper', 6], ['vietnam', 'dac-cong', 6]] as const)('%s brings special forces under smoke', (n, type, count) => {
    const { w, id, fire, run } = setup(n);
    const before = w.playerUnits(0).length;
    fire();
    run(POWERS[id as PowerId].delay + 12);
    const troops = w.units().filter((u) => u.owner === 0 && u.type === type);
    expect(w.playerUnits(0).length).toBeGreaterThan(before + 3);
    expect(troops.length).toBeGreaterThan(count - 3);
    expect(w.smokes.length).toBeGreaterThan(0);
    if (n === 'uk') expect(troops.every((u) => u.rank >= 1)).toBe(true);
  });
});
