import { describe, expect, it } from 'vitest';
import type { FactionId, UnitTypeId } from '@shadow-front/shared-types';
import { World } from './world';
import type { Building, Unit } from './types';
import { BALANCE } from '@shadow-front/game-data';
import { needsRearm } from './systems/flight';

function setup(faction: FactionId = 'vietnam') {
  const w = new World({
    mapId: 'desert-storm',
    mission: 'annihilation',
    startingCredits: 50000,
    seed: 3,
    slots: [
      { kind: 'human', name: 'A', faction, team: 0 },
      { kind: 'human', name: 'B', faction: 'eastern', team: 1 },
    ],
  });
  const hq = w.playerBuildings(0)[0];
  let field: Building | null = null;
  for (let r = 5; r < 9 && !field; r++)
    for (const [dx, dy] of [[r, 0], [0, r], [r, r]])
      if (!field && !w.placementError(0, 'airfield', hq.tx + dx, hq.ty + dy, true)) field = w.createBuilding(0, 'airfield', hq.tx + dx, hq.ty + dy, true);
  w.createBuilding(0, 'power-plant', hq.tx - 3, hq.ty, true);
  return { w, hq, field: field! };
}
const run = (w: World, n: number, each?: () => void) => {
  for (let i = 0; i < n; i++) {
    w.step();
    each?.();
  }
};
const make = (w: World, b: Building, type: UnitTypeId): Unit => {
  const before = new Set(w.units().map((u) => u.id));
  b.queue.push(type);
  for (let i = 0; i < 3000; i++) {
    w.step();
    const u = w.units().find((x) => x.owner === 0 && !before.has(x.id));
    if (u) return u;
  }
  throw new Error('not built');
};

describe('flight', () => {
  it('the airfield is 6 tiles long, turned with its front, and jets use the whole runway', () => {
    const { w, hq } = setup();
    for (const facing of [0, 1, 2, 3]) {
      const long = facing % 2 === 1;
      const b = w.createBuilding(0, 'airfield', hq.tx + 12, hq.ty + 12, true, facing);
      expect([b.w, b.h]).toEqual(long ? [6, 3] : [3, 6]);
      expect(w.grid.occupantAt(b.tx + (long ? 5 : 0), b.ty + (long ? 0 : 5))).toBe(b.id);
      expect(w.grid.occupantAt(b.tx + (long ? 0 : 5), b.ty + (long ? 5 : 0))).not.toBe(b.id);
      const u = make(w, b, 'fighter-jet');
      run(w, 400);
      w.issue({ type: 'move', player: 0, units: [u.id], x: 32, y: 32 });
      let roll = 0;
      let from: { x: number; y: number } | null = null;
      for (let i = 0; i < 600 && u.flight!.phase !== 'air'; i++) {
        w.step();
        if (u.flight!.phase !== 'roll') continue;
        from ??= { x: u.x, y: u.y };
        if (!u.flight!.alt) roll = Math.hypot(u.x - from.x, u.y - from.y);
      }
      expect(roll).toBeGreaterThan(4);
      w.destroy(u);
      w.destroy(b);
    }
  });

  it('a new jet taxies to a stand beside the airfield and stays on the ground', () => {
    const { w, field } = setup();
    const u = make(w, field, 'fighter-jet');
    let top = 0;
    run(w, 400, () => (top = Math.max(top, u.flight!.alt)));
    expect(top).toBe(0);
    expect(u.flight!.phase).toBe('parked');
    expect(w.grid.walkable(Math.floor(u.x), Math.floor(u.y))).toBe(true);
  });

  it('takes off along the runway, flies there, comes back and lands', () => {
    const { w, field } = setup();
    const u = make(w, field, 'su30mk2v');
    run(w, 400);
    const phases: string[] = [];
    const see = () => {
      const p = u.flight!.phase;
      if (phases.at(-1) !== p) phases.push(p);
      if (p === 'roll' && u.flight!.alt === 0) expect(Math.hypot(u.x - field.x, u.y - field.y)).toBeLessThan(3);
    };
    expect(w.issue({ type: 'move', player: 0, units: [u.id], x: 32, y: 32, attackMove: false } as never).ok).toBe(true);
    let near = Infinity;
    run(w, 1500, () => {
      see();
      near = Math.min(near, Math.hypot(u.x - 32, u.y - 32));
    });
    expect(near).toBeLessThan(0.5);
    expect(phases).toEqual(['taxi', 'roll', 'air', 'approach', 'final', 'rollout', 'taxi', 'parked']);
    expect(u.flight!.alt).toBe(0);
  });

  it('several jets share one runway and get their own stands, for every airfield layout and facing', () => {
    for (const faction of ['western', 'russia', 'usa'] as const)
      for (const facing of [0, 1, 2, 3]) {
        const { w, field } = setup(faction);
        field.facing = facing;
        const jets = [0, 1, 2, 3].map(() => make(w, field, 'fighter-jet'));
        run(w, 500);
        w.issue({ type: 'move', player: 0, units: jets.map((j) => j.id), x: 30, y: 30, attackMove: false } as never);
        run(w, 3000, () => expect(jets.filter((j) => j.flight!.hot).length).toBeLessThan(2));
        for (const j of jets) {
          expect(j.flight!.phase).toBe('parked');
          for (const o of jets) if (o !== j) expect(Math.hypot(o.x - j.x, o.y - j.y)).toBeGreaterThan(1);
        }
      }
  });

  it('helicopters land where they are, drones and jets without an airfield do not', () => {
    const { w, hq } = setup();
    const heli = w.createUnit(0, 'attack-helicopter', hq.x + 3, hq.y + 3);
    const drone = w.createUnit(0, 'recon-drone', hq.x + 3, hq.y - 1);
    const jet = w.createUnit(1, 'fighter-jet', 50, 50);
    run(w, 300);
    expect(heli.flight!.alt).toBe(0);
    expect(drone.flight).toBeUndefined();
    expect(jet.flight!.alt).toBe(1);
    w.issue({ type: 'move', player: 0, units: [heli.id], x: 25, y: 25, attackMove: false } as never);
    run(w, 40);
    expect(heli.flight!.alt).toBe(1);
    run(w, 600);
    expect(heli.flight!.alt).toBe(0);
    expect(Math.hypot(heli.x - 25, heli.y - 25)).toBeLessThan(2);
  });

  it('on the ground it is a target for tanks and not for anti-air', () => {
    const { w, hq } = setup();
    const heli = w.createUnit(0, 'transport-helicopter', hq.x + 3, hq.y + 3);
    run(w, 200);
    const tank = w.createUnit(1, 'main-battle-tank', heli.x + 3, heli.y);
    run(w, 11);
    expect(w.issue({ type: 'attack', player: 1, units: [tank.id], target: heli.id }).ok).toBe(true);
    run(w, 60);
    expect(heli.hp).toBeLessThan(heli.maxHp);
    expect(tank.targetId).toBe(heli.id);
  });

  it('a jet with a target takes off before it shoots', () => {
    const { w, field } = setup();
    const u = make(w, field, 'su30mk2v');
    run(w, 400);
    expect(w.issue({ type: 'attackGround', player: 0, units: [u.id], x: u.x + 4, y: u.y + 4 }).ok).toBe(true);
    let shotAt = -1;
    run(w, 400, () => {
      if (shotAt < 0 && w.projectiles.some((p) => p.sourceId === u.id)) shotAt = u.flight!.alt;
    });
    expect(shotAt).toBeGreaterThanOrEqual(0.5);
  });
});

describe('volleys', () => {
  it('a BM-21 Grad launches twenty rockets per attack, then reloads', () => {
    const { w } = setup();
    const u = w.createUnit(0, 'bm21-grad', 20, 20);
    expect(w.issue({ type: 'attackGround', player: 0, units: [u.id], x: 28, y: 20 }).ok).toBe(true);
    const seen = new Set<number>();
    run(w, 85, () => w.projectiles.forEach((p) => p.sourceId === u.id && seen.add(p.id)));
    expect(seen.size).toBe(20);
  });
});

describe('rally point', () => {
  it('new vehicles drive to it and do not stand on each other, also from another factory of the type', () => {
    const { w, hq } = setup();
    const at = (dx: number, dy: number) => w.createBuilding(0, 'war-factory', hq.tx + dx, hq.ty + dy, true);
    const a = at(-1, 6);
    const b = at(4, 12);
    w.createBuilding(0, 'power-plant', hq.tx, hq.ty - 3, true);
    const t = w.grid.nearestWalkable(24, 14, 6)!;
    const goal = { x: t.x + 0.5, y: t.y + 0.5 };
    expect(w.issue({ type: 'rally', player: 0, producer: a.id, ...goal }).ok).toBe(true);
    expect([b.rallyX, b.rallyY]).toEqual([goal.x, goal.y]);
    const made = [make(w, a, 'recon-vehicle'), make(w, b, 'recon-vehicle'), make(w, b, 'recon-vehicle')];
    run(w, 900);
    for (const u of made) expect(Math.hypot(u.x - goal.x, u.y - goal.y)).toBeLessThan(2.5);
    expect(Math.hypot(made[0].x - made[1].x, made[0].y - made[1].y)).toBeGreaterThan(0.6);
  });
});

describe('attack runs', () => {
  it('a bomber drops all its bombs on one run and goes home by itself, though the target still stands', () => {
    const { w, field } = setup();
    const u = make(w, field, 'bomber');
    run(w, 300);
    const foe = w.createBuilding(1, 'power-plant', 26, 26, true);
    w.createUnit(0, 'recon-vehicle', 24, 24);
    run(w, 5);
    expect(w.issue({ type: 'attack', player: 0, units: [u.id], target: foe.id }).ok).toBe(true);
    foe.maxHp = foe.hp = 10000;
    let bombs = 0;
    let still = 0;
    const sortie = () =>
      run(w, 1500, () => {
        bombs += w.drainEvents().filter((e) => e.type === 'shot' && e.from === u.id).length;
        if (u.flight!.phase === 'air' && u.flight!.alt === 1 && Math.hypot(u.x - at.x, u.y - at.y) < 0.01) still++;
        at = { x: u.x, y: u.y };
      });
    let at = { x: u.x, y: u.y };
    sortie();
    expect(bombs).toBe(3);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(foe.dead).toBe(false);
    expect(still).toBe(0);
    expect(u.order.type).toBe('idle');
    expect(u.flight!.phase).toBe('parked');
    // It stays there until the next order.
    expect(w.issue({ type: 'attack', player: 0, units: [u.id], target: foe.id }).ok).toBe(true);
    sortie();
    expect(bombs).toBe(6);
    expect(u.flight!.phase).toBe('parked');
  });

  it('a bomber without bombs lands and rearms before it carries out the next attack', () => {
    const { w, field } = setup();
    const u = make(w, field, 'bomber');
    run(w, 300);
    let bombs = 0;
    const seen: string[] = [];
    const watch = (n: number, until: () => boolean) => {
      for (let i = 0; i < n && !until(); i++) {
        w.step();
        bombs += w.drainEvents().filter((e) => e.type === 'shot' && e.from === u.id).length;
        if (seen.at(-1) !== u.flight!.phase) seen.push(u.flight!.phase);
      }
    };
    const strike = () => w.issue({ type: 'attackGround', player: 0, units: [u.id], x: 24, y: 24 }).ok;
    expect(strike()).toBe(true);
    watch(1500, () => bombs === 3);
    expect(needsRearm(u)).toBe(true);
    // Ordered again right after the drop, and the ability is refused.
    expect(strike()).toBe(true);
    expect(w.issue({ type: 'ability', player: 0, units: [u.id], x: 24, y: 24 }).ok).toBe(false);
    seen.length = 0;
    watch(2000, () => u.flight!.phase === 'parked');
    expect(u.flight!.load).toBe(BALANCE.bomberRearm);
    watch(BALANCE.bomberRearm - 5, () => false);
    expect(u.flight!.phase).toBe('parked');
    expect(bombs).toBe(3);
    watch(1500, () => bombs === 6);
    expect(bombs).toBe(6);
    expect(seen).toEqual(['approach', 'final', 'rollout', 'taxi', 'parked', 'taxi', 'roll', 'air']);
  });

  it('a jet that landed damaged only takes off again with full HP, whatever the order', () => {
    const { w, field } = setup();
    const u = make(w, field, 'fighter-jet');
    run(w, 400);
    expect(u.flight!.phase).toBe('parked');
    u.hp = u.maxHp / 2;
    w.issue({ type: 'move', player: 0, units: [u.id], x: 32, y: 32 });
    run(w, 140);
    expect(u.flight!.phase).toBe('parked');
    expect(u.hp).toBeGreaterThan(u.maxHp * 0.9);
    for (let i = 0; i < 100 && u.flight!.phase === 'parked'; i++) w.step();
    expect(u.hp).toBe(u.maxHp);
    let near = Infinity;
    run(w, 900, () => (near = Math.min(near, Math.hypot(u.x - 32, u.y - 32))));
    expect(near).toBeLessThan(0.5);
  });

  it('a badly damaged jet breaks off its attack, is repaired and goes on with it', () => {
    const { w, field } = setup();
    const u = make(w, field, 'su30mk2v');
    run(w, 400);
    const strike = () => w.issue({ type: 'attackGround', player: 0, units: [u.id], x: 28, y: 28 });
    strike();
    for (let i = 0; i < 800 && u.flight!.alt < 1; i++) w.step();
    u.hp = u.maxHp * 0.2;
    const seen: string[] = [];
    let shots = 0;
    w.drainEvents();
    for (let i = 0; i < 2500 && !shots; i++) {
      w.step();
      shots += w.drainEvents().filter((e) => e.type === 'shot' && e.from === u.id).length;
      if (seen.at(-1) !== u.flight!.phase) seen.push(u.flight!.phase);
    }
    expect(seen.filter((p) => p !== 'air')).toEqual(['approach', 'final', 'rollout', 'taxi', 'parked', 'taxi', 'roll']);
    expect(shots).toBeGreaterThan(0);
    expect(u.hp).toBe(u.maxHp);
  });

  it('without an airfield a badly damaged jet keeps fighting', () => {
    const { w, field } = setup();
    const u = make(w, field, 'su30mk2v');
    run(w, 400);
    w.issue({ type: 'attackGround', player: 0, units: [u.id], x: 28, y: 28 });
    for (let i = 0; i < 800 && u.flight!.alt < 1; i++) w.step();
    w.destroy(field);
    u.hp = u.maxHp * 0.2;
    w.drainEvents();
    let shots = 0;
    run(w, 600, () => (shots += w.drainEvents().filter((e) => e.type === 'shot' && e.from === u.id).length));
    expect(shots).toBeGreaterThan(0);
  });

  it('without an airfield a bomber cannot bomb a second time', () => {
    const { w, field } = setup();
    const u = make(w, field, 'bomber');
    run(w, 300);
    w.issue({ type: 'attackGround', player: 0, units: [u.id], x: 24, y: 24 });
    for (let i = 0; i < 1500 && !u.flight!.load; i++) w.step();
    w.destroy(field);
    run(w, 100);
    w.drainEvents();
    w.issue({ type: 'attackGround', player: 0, units: [u.id], x: 24, y: 24 });
    let bombs = 0;
    run(w, 1000, () => (bombs += w.drainEvents().filter((e) => e.type === 'shot' && e.from === u.id).length));
    expect(bombs).toBe(0);
    expect(u.flight!.phase).toBe('air');
  });

  it('strike jets come in again and again until the target is destroyed', () => {
    const { w, field } = setup();
    const u = make(w, field, 'su30mk2v');
    run(w, 300);
    const foe = w.createBuilding(1, 'power-plant', 26, 26, true);
    w.createUnit(0, 'recon-vehicle', 24, 24);
    run(w, 5);
    expect(w.issue({ type: 'attack', player: 0, units: [u.id], target: foe.id }).ok).toBe(true);
    let runs = 0;
    for (let i = 0; i < 6000 && !foe.dead; i++) {
      w.step();
      runs = Math.max(runs, u.flight!.runs ?? 0);
    }
    expect(foe.dead).toBe(true);
    expect(runs).toBeGreaterThan(1);
    run(w, 1500);
    expect(u.flight!.phase).toBe('parked');
  });

  it('drops three bombs on a spot and comes back', () => {
    const { w, field } = setup();
    const u = make(w, field, 'bomber');
    run(w, 300);
    w.issue({ type: 'attackGround', player: 0, units: [u.id], x: 24, y: 24 });
    let hits = 0;
    run(w, 2500, () => (hits += w.drainEvents().filter((e) => e.type === 'hit').length));
    expect(hits).toBe(3);
    expect(u.flight!.phase).toBe('parked');
  });
});
