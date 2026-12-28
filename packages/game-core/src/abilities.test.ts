import { describe, expect, it } from 'vitest';
import type { MatchConfig, UnitTypeId } from '@shadow-front/shared-types';
import { ABILITIES, MARKED_DAMAGE, UNITS, UNIT_IDS } from '@shadow-front/game-data';
import type { Unit } from './types';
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

/** A world with an open field (or sea) of 24 × 9 tiles in the middle; `at` places units on it. */
function field(tile: 'grass' | 'water' = 'grass') {
  const w = new World(config());
  const x0 = Math.floor(w.map.width / 2) - 12;
  const y0 = Math.floor(w.map.height / 2) - 4;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 24; i++) w.grid.setTerrain(x0 + i, y0 + j, tile);
  const at = (owner: number, type: UnitTypeId, dx: number, dy = 4.5) => w.createUnit(owner, type, x0 + dx, y0 + dy);
  return { w, x0, y0, at };
}
const run = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step();
};
const use = (w: World, u: Unit | Unit[], x?: number, y?: number, target?: number) => {
  const units = Array.isArray(u) ? u : [u];
  return w.issue({ type: 'ability', player: units[0].owner, units: units.map((k) => k.id), x, y, target });
};

describe('unit abilities', () => {
  it('every unit has its own ability with a complete definition', () => {
    const names = UNIT_IDS.map((id) => ABILITIES[id].name);
    expect(new Set(names).size).toBe(UNIT_IDS.length);
    for (const id of UNIT_IDS) {
      const a = ABILITIES[id];
      expect(a.cooldown).toBeGreaterThan(a.duration ?? 0);
      if (a.target === 'point') expect(a.range, id).toBeGreaterThan(0);
      if (a.buff) expect(a.duration, id).toBeGreaterThan(0);
      if (a.barrage) expect(a.barrage.weapon.projectileSpeed, id).toBeGreaterThan(0);
    }
  });

  it.each(UNIT_IDS)('%s can use its ability once per cooldown', (id) => {
    const { w, at } = field(UNITS[id].category === 'naval' ? 'water' : 'grass');
    const u = at(0, id, 4);
    const hurt = at(0, ABILITIES[id].heal?.who === 'mechanical' ? 'mcv' : 'rifleman', 5.5);
    hurt.hp = 10;
    run(w, 1);
    const a = ABILITIES[id];
    const spot = { x: u.x + Math.max(3, (a.minRange ?? 0) + 1), y: u.y };
    expect(use(w, u, spot.x, spot.y)).toEqual({ ok: true });
    run(w, 60);
    const events = w.drainEvents().filter((e) => e.type === 'ability' && e.id === u.id);
    expect(events).toHaveLength(1);
    expect(use(w, u, spot.x, spot.y)).toEqual({ ok: false, reason: `${a.name} is not ready` });
    w.tick += a.cooldown;
    hurt.hp = 10;
    // Bombers have to rearm at an airfield as well.
    if (u.flight) u.flight.load = 0;
    expect(use(w, u, spot.x, spot.y).ok).toBe(true);
  });

  it('Dig In halves damage, and driving off ends it', () => {
    const { w, at, x0, y0 } = field();
    const u = at(0, 'rifleman', 4);
    run(w, 1);
    use(w, u);
    w.damage(u, 20, 1);
    expect(u.hp).toBeCloseTo(u.maxHp - 10);
    expect(w.rangeBonus(u)).toBe(1);
    w.issue({ type: 'move', player: 0, units: [u.id], x: x0 + 10, y: y0 + 4 });
    run(w, 3);
    expect(w.buffOf(u)).toBeNull();
  });

  it('Rapid Fire shoots more often', () => {
    const damage = (boost: boolean) => {
      const { w, at } = field();
      const u = at(0, 'main-battle-tank', 4);
      const foe = at(1, 'mcv', 9);
      foe.hp = foe.maxHp = 100000;
      run(w, 1);
      if (boost) use(w, u);
      run(w, 160);
      return foe.maxHp - foe.hp;
    };
    expect(damage(true)).toBeGreaterThan(damage(false) * 1.3);
  });

  it('Overdrive outruns the formation cap', () => {
    const { w, at, x0, y0 } = field();
    const a = at(0, 'light-tank', 2, 3);
    const b = at(0, 'light-tank', 2, 6);
    run(w, 1);
    use(w, a);
    for (const [u, dy] of [[a, 3], [b, 6]] as const)
      w.issue({ type: 'move', player: 0, units: [u.id], x: x0 + 20, y: y0 + dy });
    run(w, 80);
    expect(a.x - x0 - 2).toBeGreaterThan((b.x - x0 - 2) * 1.4);
  });

  it('an EMP stops tanks and turrets but not soldiers, then wears off', () => {
    const { w, at, x0, y0 } = field();
    const m = at(0, 'missile-system', 2);
    const tank = at(1, 'mcv', 14);
    const man = at(1, 'medic', 14, 3.5);
    const tower = w.createBuilding(1, 'defense-turret', x0 + 15, y0 + 5, true);
    run(w, 1);
    expect(use(w, m, tank.x, tank.y).ok).toBe(true);
    run(w, 60);
    expect(w.isStunned(tank)).toBe(true);
    expect(w.isStunned(tower)).toBe(true);
    expect(w.isStunned(man)).toBe(false);
    const { x } = tank;
    w.issue({ type: 'move', player: 1, units: [tank.id], x: x0 + 20, y: y0 + 4 });
    run(w, 20);
    expect(tank.x).toBe(x);
    run(w, 160);
    expect(tank.x).toBeGreaterThan(x + 0.5);
  });

  it('a stun grenade knocks out infantry only', () => {
    const { w, at } = field();
    const r = at(0, 'ranger', 4);
    const man = at(1, 'medic', 8);
    const car = at(1, 'mcv', 9);
    run(w, 1);
    use(w, r, man.x, man.y);
    run(w, 30);
    expect(w.isStunned(man)).toBe(true);
    expect(w.isStunned(car)).toBe(false);
  });

  it('painted targets take more damage', () => {
    const { w, at } = field();
    const r = at(0, 'recon-vehicle', 4);
    const foe = at(1, 'mcv', 12);
    run(w, 1);
    use(w, r, foe.x, foe.y);
    run(w, 15);
    const before = foe.hp;
    w.damage(foe, 100, 0);
    expect(before - foe.hp).toBeCloseTo(100 * MARKED_DAMAGE);
  });

  it('camouflage hides a sniper until it shoots or is found up close', () => {
    const { w, at } = field();
    const s = at(1, 'sniper', 12);
    at(0, 'medic', 7);
    run(w, 5);
    expect(w.isVisibleTo(0, s)).toBe(true);
    use(w, s);
    expect(w.isVisibleTo(0, s)).toBe(false);
    s.lastFiredTick = w.tick;
    expect(w.isVisibleTo(0, s)).toBe(true);
    s.lastFiredTick = -100;
    at(0, 'medic', 11);
    run(w, 1);
    expect(w.isVisibleTo(0, s)).toBe(true);
  });

  it('a submarine running silent escapes sonar but not depth charges', () => {
    const { w, at } = field('water');
    const boat = at(0, 'patrol-boat', 8);
    const sub = at(1, 'submarine', 10);
    run(w, 5);
    expect(w.isVisibleTo(0, sub)).toBe(true);
    use(w, sub);
    expect(w.isVisibleTo(0, sub)).toBe(false);
    const { hp } = sub;
    use(w, boat);
    expect(sub.hp).toBeLessThan(hp);
  });

  it('units out of range drive closer first, and only one spends a solo ability', () => {
    const { w, at, x0 } = field();
    const a = at(0, 'mobile-artillery', 1);
    const cars = [at(0, 'recon-vehicle', 2, 2), at(0, 'recon-vehicle', 3, 7)];
    run(w, 1);
    expect(use(w, a, a.x + 1, a.y)).toEqual({ ok: false, reason: 'Target too close' });
    use(w, a, x0 + 21, a.y);
    use(w, cars, x0 + 8, a.y);
    run(w, 200);
    expect(a.x - x0).toBeGreaterThan(5);
    expect(a.abilityReadyTick).toBeGreaterThan(0);
    expect(cars.filter((c) => c.abilityReadyTick > 0)).toHaveLength(1);
  });

  it('medics side by side do not waste their aid', () => {
    const { w, at } = field();
    const medics = [at(0, 'medic', 4, 4), at(0, 'medic', 4.6, 5)];
    const man = at(0, 'rifleman', 5);
    run(w, 1);
    expect(use(w, medics)).toEqual({ ok: false, reason: 'Nobody here needs help' });
    man.hp = 20;
    expect(use(w, medics).ok).toBe(true);
    expect(man.hp).toBe(80);
    expect(medics.filter((m) => m.abilityReadyTick > 0)).toHaveLength(1);
  });

  it('the tandem rocket follows its target', () => {
    const { w, at, x0, y0 } = field();
    const s = at(0, 'at-soldier', 3);
    const car = at(1, 'light-tank', 9);
    run(w, 5);
    expect(use(w, s, car.x, car.y, car.id).ok).toBe(true);
    w.issue({ type: 'move', player: 1, units: [car.id], x: x0 + 9, y: y0 + 1 });
    run(w, 40);
    expect(car.maxHp - car.hp).toBeGreaterThan(100);
  });
});
