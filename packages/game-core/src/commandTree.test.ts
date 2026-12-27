import { describe, expect, it } from 'vitest';
import type { BuildingTypeId, MatchConfig, PowerId } from '@shadow-front/shared-types';
import { COMMAND, POWERS, POWER_IDS } from '@shadow-front/game-data';
import { powerLevel, powerStats } from './systems/powers';
import { World } from './world';

const config = (unitCap = 0): MatchConfig => ({
  mapId: 'desert-storm',
  mission: 'annihilation',
  startingCredits: 20000,
  seed: 1,
  unitCap,
  slots: [
    { kind: 'human', name: 'P1', faction: 'western', team: 0 },
    { kind: 'ai', name: 'AI', faction: 'eastern', team: 1, difficulty: 'normal', personality: 'warlord' },
  ],
});

const run = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step();
};

/** Levels the middle of the map; returns its centre. */
function openArea(w: World, r = 9): { x: number; y: number } {
  const x = Math.floor(w.map.width / 2);
  const y = Math.floor(w.map.height / 2);
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) w.grid.setTerrain(x + i, y + j, 'grass');
  return { x: x + 0.5, y: y + 0.5 };
}

/** Player 0 knows `id` at `level`, owns its building and has it charged; the middle of the map is in sight. */
function ready(w: World, id: PowerId, level = 1) {
  const c = openArea(w);
  const hq = w.playerBuildings(0)[0];
  w.createBuilding(0, POWERS[id].requires, hq.tx - 4, hq.ty, true);
  for (let i = 0; i < 4; i++) w.createBuilding(0, 'power-plant', hq.tx + i * 3 - 3, hq.ty + 6, true);
  w.players[0].tree[id] = level;
  w.players[0].powers[id] = POWERS[id].levels[level - 1].cooldown;
  w.createUnit(0, 'recon-drone', c.x - 8, c.y);
  run(w, 6);
  return c;
}

const use = (w: World, power: PowerId, x: number, y: number) => w.issue({ type: 'power', player: 0, power, x, y });
const enemy = (w: World, type: BuildingTypeId, x: number, y: number) => w.createBuilding(1, type, Math.floor(x), Math.floor(y), true);

describe('command tree', () => {
  it('has sound data: every branch starts somewhere and prerequisites exist', () => {
    for (const id of POWER_IDS) {
      const d = POWERS[id];
      expect(d.levels).toHaveLength(3);
      for (let i = 1; i < 3; i++) expect(d.levels[i].cooldown).toBeLessThanOrEqual(d.levels[i - 1].cooldown);
      if (d.after) {
        expect(d.after.level).toBeLessThanOrEqual(3);
        expect(POWERS[d.after.power].branch).toBe(d.branch);
      }
    }
  });

  it('gives points for destroyed enemies and over time', () => {
    const w = new World(config());
    const c = openArea(w);
    const foe = w.createUnit(1, 'heavy-tank', c.x, c.y);
    w.damage(foe, 99999, 0);
    expect(w.players[0].commandEarned).toBe(1);
    expect(w.players[0].commandXp).toBe(foe.def.cost - COMMAND.base);
    w.players[0].commandXp = COMMAND.base + COMMAND.step - COMMAND.perSecond;
    run(w, 20);
    expect(w.players[0].commandPoints).toBe(2);
    expect(w.drainEvents().some((e) => e.type === 'commandPoint' && e.player === 0)).toBe(true);
  });

  it('spends points, checks prerequisites and stops at level 3', () => {
    const w = new World(config());
    const learn = (power: PowerId) => w.issue({ type: 'learn', player: 0, power });
    expect(learn('paradrop')).toEqual({ ok: false, reason: 'Not enough command points' });
    w.players[0].commandPoints = 20;
    expect(learn('icbm')).toEqual({ ok: false, reason: 'Requires Cruise Missile level 2' });
    expect(learn('cruise-missile').ok && learn('cruise-missile').ok && learn('icbm').ok).toBe(true);
    expect(w.players[0].commandPoints).toBe(16);
    expect(learn('cruise-missile').ok).toBe(true);
    expect(learn('cruise-missile')).toEqual({ ok: false, reason: 'Already at the highest level' });
    expect(powerLevel(w.players[0], 'icbm')).toBe(1);
    expect(powerLevel(w.players[1], 'icbm')).toBe(0);
  });

  it('a power that has not been learned neither charges nor fires', () => {
    const w = new World(config());
    const c = ready(w, 'paradrop');
    w.players[0].tree.paradrop = 0;
    run(w, 5);
    expect(w.players[0].powers.paradrop).toBe(0);
    expect(use(w, 'paradrop', c.x, c.y)).toEqual({ ok: false, reason: 'Paradrop has not been learned' });
  });

  it('level 3 of the scan paints the enemies it finds', () => {
    const w = new World(config());
    ready(w, 'recon-scan', 3);
    const foe = w.playerBuildings(1)[0];
    expect(use(w, 'recon-scan', foe.x, foe.y).ok).toBe(true);
    expect(foe.markedUntil).toBeGreaterThan(w.tick);
  });
});

describe('paradrop', () => {
  it('lands the troops around the target', () => {
    const w = new World(config());
    const c = ready(w, 'paradrop', 3);
    const before = w.playerUnits(0).length;
    expect(use(w, 'paradrop', c.x, c.y).ok).toBe(true);
    run(w, POWERS.paradrop.delay - 2);
    expect(w.playerUnits(0)).toHaveLength(before);
    run(w, 60);
    const troops = powerStats(w.players[0], 'paradrop').troops!;
    expect(w.playerUnits(0)).toHaveLength(before + troops.length);
    expect(w.playerUnits(0).filter((u) => u.type === 'recon-vehicle' && Math.hypot(u.x - c.x, u.y - c.y) < 5).length).toBe(2);
  });

  it('respects the unit limit and needs land', () => {
    const w = new World(config(1));
    const c = ready(w, 'paradrop');
    expect(use(w, 'paradrop', c.x, c.y)).toEqual({ ok: false, reason: 'Unit limit reached (1)' });
    const w2 = new World(config());
    const c2 = ready(w2, 'paradrop');
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) w2.grid.setTerrain(Math.floor(c2.x) + i, Math.floor(c2.y) + j, 'water');
    expect(use(w2, 'paradrop', c2.x, c2.y)).toEqual({ ok: false, reason: 'Troops cannot land there' });
    expect(w2.players[0].powers.paradrop).toBeGreaterThan(100);
  });
});

describe('kamikaze drones', () => {
  it('dive by themselves on enemies nearby, also in passing, but not on Hold or far away', () => {
    const w = new World(config());
    const c = openArea(w);
    const foe = w.createUnit(1, 'mcv', c.x + 5, c.y);
    foe.stunnedUntil = 1e9;
    const held = w.createUnit(0, 'kamikaze-drone', c.x + 1, c.y);
    w.issue({ type: 'hold', player: 0, units: [held.id] });
    const waiting = w.createUnit(0, 'kamikaze-drone', c.x - 3, c.y);
    run(w, 60);
    expect([held.dead, waiting.dead, foe.hp]).toEqual([false, false, foe.maxHp]);
    // A plain move past the enemy is enough.
    w.issue({ type: 'move', player: 0, units: [waiting.id], x: c.x + 1, y: c.y - 3 });
    run(w, 80);
    expect(waiting.dead).toBe(true);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(held.dead).toBe(false);
  });

  it('blow up with their target when ordered, and wait on Hold', () => {
    const w = new World(config());
    const c = openArea(w);
    const foe = w.createUnit(1, 'recon-vehicle', c.x + 3, c.y);
    foe.hp = 100;
    foe.stunnedUntil = 1e9;
    const d = w.createUnit(0, 'kamikaze-drone', c.x, c.y);
    w.issue({ type: 'hold', player: 0, units: [d.id] });
    run(w, 60);
    expect(d.dead || foe.dead).toBe(false);
    expect(w.issue({ type: 'attack', player: 0, units: [d.id], target: foe.id }).ok).toBe(true);
    run(w, 80);
    expect(d.dead).toBe(true);
    expect(foe.dead).toBe(true);
    expect(w.players[0].stats.kills).toBe(1);
    expect(w.players[0].stats.byUnit['kamikaze-drone']?.kills).toBe(1);
  });

  it('can be sent into a spot on the ground', () => {
    const w = new World(config());
    const c = openArea(w);
    const d = w.createUnit(0, 'kamikaze-drone', c.x, c.y);
    expect(w.issue({ type: 'attackGround', player: 0, units: [d.id], x: c.x + 5, y: c.y }).ok).toBe(true);
    run(w, 80);
    expect(d.dead).toBe(true);
  });

  it('do not all dive on the same weak target', () => {
    const w = new World(config());
    const c = openArea(w);
    const weak = w.createUnit(1, 'medic', c.x + 5, c.y);
    const tanks = [-3, 3].map((dy) => w.createUnit(1, 'mcv', c.x + 6, c.y + dy));
    const ds = [0, 1, 2, 3].map((i) => w.createUnit(0, 'kamikaze-drone', c.x - 3, c.y + i * 0.5));
    w.issue({ type: 'move', player: 0, units: ds.map((d) => d.id), x: c.x + 6, y: c.y, attackMove: true });
    run(w, 100);
    expect(ds.every((d) => d.dead)).toBe(true);
    expect(tanks.some((t) => t.hp < t.maxHp)).toBe(true);
    void weak;
  });

  it('a swarm flies to the area, needs no supply, can be shot down and runs out of fuel', () => {
    const w = new World(config(200));
    const c = ready(w, 'drone-swarm', 2);
    const supply = w.supplyUsed(0);
    expect(use(w, 'drone-swarm', c.x, c.y).ok).toBe(true);
    const drones = w.playerUnits(0).filter((u) => u.expiresTick);
    expect(drones).toHaveLength(8);
    expect(w.supplyUsed(0)).toBe(supply);
    run(w, 20 * 50);
    expect(drones.every((d) => d.dead)).toBe(true);
  });

  it('a swarm destroys what it finds', () => {
    const w = new World(config());
    const c = ready(w, 'drone-swarm', 3);
    const foe = w.createUnit(1, 'mobile-artillery', c.x, c.y);
    use(w, 'drone-swarm', c.x, c.y);
    run(w, 20 * 44);
    expect(foe.dead).toBe(true);
  });
});

describe('strategic missiles', () => {
  it('a cruise missile hits precisely', () => {
    const w = new World(config());
    const c = ready(w, 'cruise-missile', 1);
    const hit = enemy(w, 'radar-station', c.x, c.y);
    const spared = enemy(w, 'radar-station', c.x + 5, c.y);
    use(w, 'cruise-missile', hit.x, hit.y);
    run(w, POWERS['cruise-missile'].delay + 5);
    expect(hit.hp).toBeLessThan(hit.maxHp * 0.8);
    expect(spared.hp).toBe(spared.maxHp);
  });

  it('an ICBM reaches unexplored places with all its warheads', () => {
    const w = new World(config());
    ready(w, 'icbm', 3);
    const hq = w.playerBuildings(1)[0];
    expect(use(w, 'icbm', hq.x, hq.y).ok).toBe(true);
    expect(w.strikes[0].blasts).toHaveLength(6);
    run(w, POWERS.icbm.delay + 40);
    expect(hq.hp).toBeLessThan(hq.maxHp);
  });

  it('missile defense stops missiles until its magazine is empty, then reloads', () => {
    const w = new World(config());
    const c = ready(w, 'icbm', 3);
    const b = enemy(w, 'missile-defense', c.x, c.y);
    const ehq = w.playerBuildings(1)[0];
    for (let i = 0; i < 3; i++) w.createBuilding(1, 'power-plant', ehq.tx + i * 3 - 3, ehq.ty - 5, true);
    const target = enemy(w, 'barracks', c.x + 3, c.y + 3);
    run(w, 5);
    use(w, 'icbm', target.x, target.y);
    w.drainEvents();
    run(w, POWERS.icbm.delay - 1);
    expect(b.interceptors).toBeLessThan(4);
    run(w, 60);
    const shot = w.drainEvents().filter((e) => e.type === 'intercepted');
    expect(shot).toHaveLength(4);
    expect(b.dead ? 0 : b.interceptors).toBe(0);
  });

  it('missile defense without power does nothing', () => {
    const w = new World(config());
    const c = ready(w, 'cruise-missile', 1);
    const b = enemy(w, 'missile-defense', c.x, c.y);
    for (let i = 0; i < 3; i++) enemy(w, 'missile-defense', c.x - 6 + i * 3, c.y - 7);
    run(w, 3);
    expect(w.isLowPower(1)).toBe(true);
    use(w, 'cruise-missile', b.x, b.y);
    run(w, POWERS['cruise-missile'].delay + 5);
    expect(b.hp).toBeLessThan(b.maxHp);
    expect(b.interceptors).toBe(4);
  });
});
