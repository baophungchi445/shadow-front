import { describe, expect, it } from 'vitest';
import type { FactionId, MatchConfig } from '@shadow-front/shared-types';
import { FACTION_IDS, UNITS, UNIT_IDS, availableTo, isNation } from '@shadow-front/game-data';
import { World } from './world';
import { impact } from './systems/combat';
import { playerIncome } from './systems/economy';

const config = (faction: FactionId = 'western'): MatchConfig => ({
  mapId: 'desert-storm',
  mission: 'annihilation',
  startingCredits: 50000,
  seed: 1,
  slots: [
    { kind: 'human', name: 'P1', faction, team: 0 },
    { kind: 'ai', name: 'AI', faction: 'eastern', team: 1, difficulty: 'normal', personality: 'warlord' },
  ],
});

const run = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step();
};

describe('faction-specific units', () => {
  it('every faction has exactly one signature unit, every nation five', () => {
    for (const f of FACTION_IDS) expect(UNIT_IDS.filter((u) => UNITS[u].faction === f)).toHaveLength(isNation(f) ? 5 : 1);
  });

  it('only the owning faction can produce its signature unit', () => {
    const w = new World(config('western'));
    const hq = w.playerBuildings(0)[0];
    const rax = w.createBuilding(0, 'barracks', hq.tx, hq.ty + 4, true);
    w.createBuilding(0, 'war-factory', hq.tx + 5, hq.ty + 4, true);
    expect(w.issue({ type: 'produce', player: 0, producer: rax.id, unit: 'ranger' }).ok).toBe(true);
    const wf = w.playerBuildings(0).find((b) => b.type === 'war-factory')!;
    expect(w.issue({ type: 'produce', player: 0, producer: wf.id, unit: 'light-tank' })).toEqual({
      ok: false,
      reason: 'Light Tank is not available to your faction',
    });
    expect(availableTo('light-tank', 'desert')).toBe(true);
    expect(availableTo('rifleman', 'iron')).toBe(true);
  });
});

describe('support units', () => {
  it('medics heal infantry but not vehicles', () => {
    const w = new World(config());
    const medic = w.createUnit(0, 'medic', 30, 30);
    const soldier = w.createUnit(0, 'rifleman', 31, 30);
    const tank = w.createUnit(0, 'main-battle-tank', 30, 31);
    soldier.hp = 40;
    tank.hp = 100;
    run(w, 20 * 3);
    expect(soldier.hp).toBeGreaterThan(40 + 8 * 2.5);
    expect(tank.hp).toBe(100);
    expect(medic.def.weapon).toBeNull();
  });

  it('engineers repair vehicles and buildings, never enemies', () => {
    const w = new World(config());
    const hq = w.playerBuildings(0)[0];
    const eng = w.createUnit(0, 'engineer', hq.x + 2.5, hq.y);
    hq.hp = hq.maxHp / 2;
    const half = hq.hp;
    const enemyTank = w.createUnit(1, 'main-battle-tank', hq.x + 3, hq.y + 1);
    enemyTank.hp = 50;
    enemyTank.order = { type: 'hold' };
    run(w, 20 * 2);
    expect(hq.hp).toBeGreaterThan(half);
    expect(enemyTank.dead || enemyTank.hp <= 50).toBe(true);
    expect(eng.def.support?.heals).toBe('mechanical');
  });
});

describe('sniper', () => {
  it('outranges riflemen and kills them in two shots', () => {
    expect(UNITS.sniper.weapon!.range).toBeGreaterThan(UNITS.rifleman.weapon!.range + 3);
    expect(UNITS.sniper.weapon!.damage * 2).toBeGreaterThanOrEqual(UNITS.rifleman.hp);
    expect(UNITS.sniper.weapon!.canTargetAir).toBe(false);
  });
});

describe('v0.6 buildings', () => {
  it('walls block ground movement, radar sees far, missile launchers hit tanks and aircraft', () => {
    const w = new World(config());
    const hq = w.playerBuildings(0)[0];
    const wall = w.createBuilding(0, 'wall', hq.tx + 4, hq.ty, true);
    expect(w.grid.walkable(wall.tx, wall.ty)).toBe(false);
    w.createBuilding(0, 'barracks', hq.tx, hq.ty + 8, true);
    expect(w.issue({ type: 'build', player: 0, building: 'wall', tx: hq.tx + 5, ty: hq.ty }).ok).toBe(true);

    const radar = w.createBuilding(0, 'radar-station', hq.tx, hq.ty + 4, true);
    expect(radar.vision).toBeGreaterThanOrEqual(20);
    w.updateFog();
    expect(w.fog.isVisible(0, radar.x + 18, radar.y)).toBe(true);

    // Enough power: defenses fire at half speed without it.
    w.createBuilding(0, 'power-plant', hq.tx - 4, hq.ty, true);
    // Far from both bases so only the launcher can shoot.
    const ml = w.createBuilding(0, 'missile-launcher', 30, 40, true);
    const heli = w.createUnit(1, 'attack-helicopter', ml.x + 5, ml.y);
    heli.order = { type: 'hold' };
    const tank = w.createUnit(1, 'main-battle-tank', ml.x + 10, ml.y);
    tank.order = { type: 'hold' };
    for (let i = 0; i < 20 * 40; i++) {
      w.step();
      heli.x = heli.prevX = ml.x + 5;
      tank.x = tank.prevX = ml.x + 10;
    }
    expect(heli.hp).toBeLessThan(heli.maxHp);
    expect(tank.hp).toBeLessThan(tank.maxHp);
  });
});

describe('radar station (v0.30)', () => {
  it('shows the whole map to its team only, while it stands and has power', () => {
    const w = new World({
      mapId: 'desert-storm',
      mission: 'annihilation',
      startingCredits: 5000,
      seed: 3,
      slots: [
        { kind: 'human', name: 'A', faction: 'vietnam', team: 0 },
        { kind: 'human', name: 'B', faction: 'eastern', team: 1 },
      ],
    });
    const hq = w.playerBuildings(0)[0];
    const foe = w.playerBuildings(1)[0];
    const sees = (team: number, e: { x: number; y: number }) => {
      for (let i = 0; i < 20; i++) w.step();
      return w.fog.isVisible(team, e.x, e.y);
    };
    const plant = w.createBuilding(0, 'power-plant', hq.tx, hq.ty + 4, true);
    expect(sees(0, foe)).toBe(false);
    const radar = w.createBuilding(0, 'radar-station', hq.tx + 4, hq.ty, true);
    expect(sees(0, foe)).toBe(true);
    expect(sees(1, hq)).toBe(false);
    for (let i = 0; i < 6; i++) w.createBuilding(0, 'war-factory', hq.tx + 4 + (i % 3) * 4, hq.ty + 5 + Math.floor(i / 3) * 4, true);
    w.destroy(plant);
    expect(sees(0, foe)).toBe(false);
    for (let i = 0; i < 5; i++) w.createBuilding(0, 'power-plant', hq.tx + i * 3, hq.ty + 14, true);
    expect(sees(0, foe)).toBe(true);
    w.destroy(radar);
    expect(sees(0, foe)).toBe(false);
  });
});

describe('extractors (v0.30)', () => {
  it('drain their ore, say so once, then go on with deep mining', () => {
    const w = new World({
      mapId: 'desert-storm',
      mission: 'annihilation',
      startingCredits: 0,
      seed: 3,
      slots: [
        { kind: 'human', name: 'A', faction: 'vietnam', team: 0 },
        { kind: 'human', name: 'B', faction: 'eastern', team: 1 },
      ],
    });
    const hq = w.playerBuildings(0)[0];
    w.createBuilding(0, 'power-plant', hq.tx, hq.ty + 5, true);
    const ore = w.map.tiles.indexOf('ore');
    const ex = w.createBuilding(0, 'resource-extractor', ore % w.map.width, Math.floor(ore / w.map.width) - 2, true);
    w.step();
    expect(playerIncome(w, 0)).toBe(29);
    for (const i of ex.oreTiles) w.oreRemaining[i] = 0;
    let dry = 0;
    const before = w.players[0].credits;
    for (let i = 0; i < 200; i++) {
      w.step();
      dry += w.drainEvents().filter((e) => e.type === 'oreDry').length;
    }
    expect(dry).toBe(1);
    expect(playerIncome(w, 0)).toBe(14);
    expect(w.players[0].credits - before).toBeCloseTo(140, 0);
  });
});

describe('several extractors (v0.30)', () => {
  it('earn more each, without using up more ore', () => {
    const run = (count: number) => {
      const w = new World({
        mapId: 'desert-storm',
        mission: 'annihilation',
        startingCredits: 0,
        seed: 3,
        slots: [
          { kind: 'human', name: 'A', faction: 'vietnam', team: 0 },
          { kind: 'human', name: 'B', faction: 'eastern', team: 1 },
        ],
      });
      const hq = w.playerBuildings(0)[0];
      for (let i = 0; i < 3; i++) w.createBuilding(0, 'power-plant', hq.tx + i * 3, hq.ty + 5, true);
      const ore = w.map.tiles.indexOf('ore');
      const [x, y] = [ore % w.map.width, Math.floor(ore / w.map.width) - 2];
      for (let i = 0; i < count; i++) w.createBuilding(0, 'resource-extractor', x + (i % 3) * 2, y + 2 * Math.floor(i / 3), true);
      w.step();
      const left = () => w.oreRemaining.reduce((s, v) => s + v, 0);
      const before = [w.players[0].credits, left()];
      const promised = playerIncome(w, 0);
      for (let i = 0; i < 200; i++) w.step();
      const earned = w.players[0].credits - before[0];
      expect(earned / 10).toBeCloseTo(promised, 1);
      return { mined: earned / 10 - 4, used: (before[1] - left()) / 10 };
    };
    const [one, three, six] = [1, 3, 6].map(run);
    expect(one.mined).toBeCloseTo(25, 1);
    expect(three.mined).toBeCloseTo(25 * 3 * 1.3, 1);
    expect(six.mined).toBeCloseTo(25 * 6 * 1.6, 1);
    expect(three.used).toBeCloseTo(75, 1);
  });
});

describe('anti-air buildings (v0.30)', () => {
  const attack = (type: 'sam-site' | 'missile-defense' | 'missile-launcher' | 'defense-turret', plane: 'bomber' | 'attack-helicopter', power: boolean) => {
    const w = new World({
      mapId: 'desert-storm',
      mission: 'annihilation',
      startingCredits: 5000,
      seed: 3,
      slots: [
        { kind: 'human', name: 'A', faction: 'vietnam', team: 0 },
        { kind: 'human', name: 'B', faction: 'eastern', team: 1 },
      ],
    });
    const hq = w.playerBuildings(0)[0];
    if (power) for (let i = 0; i < 2; i++) w.createBuilding(0, 'power-plant', hq.tx - 4, hq.ty + i * 3, true);
    const site = w.createBuilding(0, type, hq.tx + 5, hq.ty + 1, true);
    const p = w.createUnit(1, plane, hq.x + 20, hq.y + 6);
    if (p.flight) Object.assign(p.flight, { phase: 'air', alt: 1, prevAlt: 1 });
    w.issue({ type: 'attackGround', player: 1, units: [p.id], x: hq.x, y: hq.y });
    let shots = 0;
    for (let i = 0; i < 800; i++) {
      w.step();
      shots += w.drainEvents().filter((e) => e.type === 'shot' && e.from === site.id).length;
    }
    return { shots, hurt: p.maxHp - (p.dead ? 0 : p.hp) };
  };

  for (const type of ['sam-site', 'missile-defense', 'missile-launcher'] as const)
    it(`${type} shoots at attacking aircraft without an order, also on low power`, () => {
      for (const plane of ['bomber', 'attack-helicopter'] as const)
        for (const power of [true, false]) {
          const got = attack(type, plane, power);
          expect(got.shots, `${plane} ${power}`).toBeGreaterThan(0);
          expect(got.hurt).toBeGreaterThan(0);
        }
    });

  const duel = () =>
    new World({
      mapId: 'desert-storm',
      mission: 'annihilation',
      startingCredits: 5000,
      seed: 3,
      slots: [
        { kind: 'human', name: 'A', faction: 'western', team: 0 },
        { kind: 'human', name: 'B', faction: 'eastern', team: 1 },
      ],
    });

  it('idle troops drive off an attacker they do not see themselves; troops on hold stay', () => {
    const w = duel();
    const hq = w.playerBuildings(0)[0];
    const tanks = [0, 2].map((d) => w.createUnit(0, 'main-battle-tank', hq.x + 5, hq.y + d));
    const holder = w.createUnit(0, 'main-battle-tank', hq.x + 5, hq.y + 4);
    w.issue({ type: 'hold', player: 0, units: [holder.id] });
    const barracks = w.createBuilding(0, 'barracks', hq.tx + 15, hq.ty + 1, true);
    const foe = w.createUnit(1, 'main-battle-tank', hq.x + 19, hq.y);
    w.issue({ type: 'attackGround', player: 1, units: [foe.id], x: barracks.x, y: barracks.y });
    const at = holder.x;
    for (let i = 0; i < 400 && !foe.dead; i++) w.step();
    expect(foe.dead).toBe(true);
    expect(holder.x).toBe(at);
    for (let i = 0; i < 700; i++) w.step();
    for (const t of tanks) expect(Math.hypot(t.x - t.anchorX, t.y - t.anchorY)).toBeLessThan(3);
  });

  it('a tank goes on to the next enemies after the target it was ordered to attack', () => {
    const w = duel();
    const hq = w.playerBuildings(0)[0];
    const tank = w.createUnit(0, 'heavy-tank', hq.x + 5, hq.y);
    const plants = [11, 19].map((d) => w.createBuilding(1, 'power-plant', hq.tx + d, hq.ty, true));
    for (let i = 0; i < 6; i++) w.step();
    w.issue({ type: 'attack', player: 0, units: [tank.id], target: plants[0].id });
    for (let i = 0; i < 2500 && !plants[1].dead; i++) w.step();
    expect(plants.map((p) => p.dead)).toEqual([true, true]);
  });

  it('a tank fires while it drives past an enemy', () => {
    const w = duel();
    const hq = w.playerBuildings(0)[0];
    const tank = w.createUnit(0, 'main-battle-tank', hq.x + 4, hq.y + 5);
    const foe = w.createUnit(1, 'heavy-tank', hq.x + 10, hq.y + 1);
    w.issue({ type: 'hold', player: 1, units: [foe.id] });
    w.issue({ type: 'move', player: 0, units: [tank.id], x: hq.x + 14, y: hq.y + 5 });
    for (let i = 0; i < 60; i++) w.step();
    expect(tank.order.type).toBe('move');
    expect(tank.moving).toBe(true);
    expect(foe.hp).toBeLessThan(foe.maxHp);
  });

  it('tank shells hurt the enemies around the target, not their own side', () => {
    const w = new World({
      mapId: 'desert-storm',
      mission: 'annihilation',
      startingCredits: 5000,
      seed: 3,
      slots: [
        { kind: 'human', name: 'A', faction: 'usa', team: 0 },
        { kind: 'human', name: 'B', faction: 'eastern', team: 1 },
      ],
    });
    const hq = w.playerBuildings(0)[0];
    const x = hq.x + 12;
    const y = hq.y + 6;
    const [target, near, far] = [0, 0.9, 3].map((d) => w.createUnit(1, 'heavy-tank', x, y + d));
    const friend = w.createUnit(0, 'rifleman', x + 0.8, y);
    const tank = w.createUnit(0, 'main-battle-tank', x - 5, y);
    w.step();
    impact(w, 0, 0, tank.def.weapon!, 1, x, y, target.id, tank.id);
    const lost = (u: typeof target) => u.maxHp - u.hp;
    expect(lost(target)).toBeGreaterThan(80);
    expect(lost(near)).toBeGreaterThan(0.4 * lost(target));
    expect(lost(near)).toBeLessThan(0.9 * lost(target));
    expect(lost(far)).toBe(0);
    expect(friend.hp).toBe(friend.maxHp);
  });

  it('a SAM Site sees attackers at night in a sandstorm', () => {
    const w = new World({
      mapId: 'desert-storm',
      mission: 'annihilation',
      startingCredits: 5000,
      seed: 3,
      dayTime: 'night',
      weather: 'sandstorm',
      slots: [
        { kind: 'human', name: 'A', faction: 'vietnam', team: 0 },
        { kind: 'human', name: 'B', faction: 'eastern', team: 1 },
      ],
    });
    const hq = w.playerBuildings(0)[0];
    const sam = w.createBuilding(0, 'sam-site', hq.tx + 6, hq.ty + 2, true);
    const heli = w.createUnit(1, 'attack-helicopter', hq.x + 22, hq.y + 6);
    w.issue({ type: 'attackGround', player: 1, units: [heli.id], x: sam.x, y: sam.y });
    for (let i = 0; i < 600; i++) w.step();
    expect(heli.dead).toBe(true);
    expect(sam.dead).toBe(false);
  });

  it('gun turrets still cannot', () => expect(attack('defense-turret', 'bomber', true).shots).toBe(0));
});

describe('Mobile SAM (v0.30)', () => {
  const field = () => {
    const w = new World(config('western'));
    const hq = w.playerBuildings(0)[0];
    // Only the units of the test: the starting troops would shoot too.
    for (const u of w.playerUnits(0)) w.entities.delete(u.id);
    return { w, x: hq.x + 6, y: hq.y + 6 };
  };

  it('shoots down a helicopter while driving, and not anything on the ground', () => {
    const { w, x, y } = field();
    const s = w.createUnit(0, 'sam-vehicle', x, y);
    const car = w.createUnit(1, 'recon-vehicle', x + 3, y);
    const heli = w.createUnit(1, 'transport-helicopter', x + 4, y + 2);
    car.stunnedUntil = heli.stunnedUntil = 1e9;
    w.issue({ type: 'move', player: 0, units: [s.id], x: x + 2, y: y + 2 });
    run(w, 30);
    expect(heli.hp).toBeLessThan(heli.maxHp);
    run(w, 20 * 20);
    expect(heli.dead).toBe(true);
    expect(car.hp).toBe(car.maxHp);
    expect(w.issue({ type: 'attack', player: 0, units: [s.id], target: car.id }).ok).toBe(false);
  });

  it('stays behind the tanks it attacks a ground target with', () => {
    const { w, x, y } = field();
    const tank = w.createUnit(0, 'main-battle-tank', x, y);
    const s = w.createUnit(0, 'sam-vehicle', x, y + 1);
    const foe = w.createUnit(1, 'mcv', x + 12, y);
    foe.stunnedUntil = 1e9;
    w.createUnit(0, 'recon-drone', x + 10, y);
    w.step();
    w.updateFog();
    expect(w.issue({ type: 'attack', player: 0, units: [tank.id, s.id], target: foe.id }).ok).toBe(true);
    run(w, 200);
    expect(Math.hypot(s.x - foe.x, s.y - foe.y)).toBeGreaterThan(5);
    expect(foe.hp).toBeLessThan(foe.maxHp);
  });
});
