import { describe, expect, it } from 'vitest';
import type { MatchConfig, UnitTypeId } from '@shadow-front/shared-types';
import { World } from './world';
import { restoreWorld, saveWorld } from './save';
import { escortsOf, jetReady, wingOf } from './systems/wing';
import type { Unit } from './types';

const config: MatchConfig = {
  mapId: 'coastal-front',
  mission: 'annihilation' as const,
  startingCredits: 20000,
  seed: 5,
  slots: [
    { kind: 'human' as const, name: 'A', faction: 'usa' as const, team: 0 },
    { kind: 'human' as const, name: 'B', faction: 'russia' as const, team: 1 },
  ],
};

function sea() {
  const w = new World(config);
  for (const u of w.units()) w.entities.delete(u.id);
  // Open sea with land along the top and bottom, away from the bases.
  for (const b of [...w.entities.values()]) if (b.kind === 'building' && b.type !== 'headquarters') w.entities.delete(b.id);
  for (let y = 9; y < 39; y++) for (let x = 0; x < w.map.width; x++) w.grid.setTerrain(x, y, 'water');
  for (let y = 39; y < 46; y++) for (let x = 10; x < 40; x++) w.grid.setTerrain(x, y, 'grass');
  const c = w.createUnit(0, 'aircraft-carrier', 20, 24);
  c.facing = 0;
  w.step();
  const foe = (type: UnitTypeId, x: number, y: number): Unit => {
    const u = w.createUnit(1, type, x, y);
    u.def = { ...u.def, weapon: null };
    u.order = { type: 'hold' };
    return u;
  };
  // Everything in sight: this is about the weapons.
  w.scans.push({ team: 0, x: 24, y: 24, radius: 60, until: Infinity });
  w.updateFog();
  return { w, c, foe };
}
const run = (w: World, n: number, each?: () => void) => {
  for (let i = 0; i < n; i++) {
    w.step();
    each?.();
  }
};

describe('aircraft carrier (v0.30)', () => {
  it('comes with four jets on deck that move along with the ship and cannot be hit or ordered', () => {
    const { w, c } = sea();
    const jets = wingOf(w, c);
    expect(jets).toHaveLength(4);
    w.issue({ type: 'move', player: 0, units: [c.id, ...jets.map((j) => j.id)], x: 30, y: 28 });
    run(w, 200);
    expect(c.x).toBeGreaterThan(25);
    for (const j of jets) {
      expect(Math.hypot(j.x - c.x, j.y - c.y)).toBeLessThan(1.6);
      w.damage(j, 1000, 1);
      expect(j.dead).toBe(false);
      expect(j.order.type).toBe('idle');
    }
  });

  it.each(['main-battle-tank', 'rifleman', 'destroyer', 'submarine', 'attack-helicopter'] as const)('its jets destroy a %s and come back', (type) => {
    const { w, c, foe } = sea();
    const land = type === 'main-battle-tank' || type === 'rifleman';
    // A submarine is only found by sonar.
    const t = foe(type, 21, land ? 40 : type === 'submarine' ? 29 : 36);
    if (t.flight) t.order = { type: 'hold' };
    run(w, 4);
    expect(w.issue({ type: 'attack', player: 0, units: [c.id], target: t.id })).toEqual({ ok: true });
    let flying = 0;
    for (let i = 0; i < 1500 && !t.dead; i++) {
      w.step();
      flying = Math.max(flying, wingOf(w, c).filter((j) => j.flight!.phase === 'air').length);
    }
    expect(t.dead).toBe(true);
    expect(flying).toBeGreaterThan(0);
    run(w, 900);
    expect(wingOf(w, c).every(jetReady)).toBe(true);
    expect(Math.hypot(c.x - 20, c.y - 24)).toBeLessThan(5);
  });

  it('strikes a ship 27 tiles away without moving, and its jets come back', () => {
    const { w, c, foe } = sea();
    const t = foe('destroyer', 47, 24);
    w.issue({ type: 'attack', player: 0, units: [c.id], target: t.id });
    for (let i = 0; i < 2500 && !t.dead; i++) w.step();
    expect(t.dead).toBe(true);
    expect(Math.hypot(c.x - 20, c.y - 24)).toBeLessThan(0.5);
    run(w, 900);
    expect(wingOf(w, c).every(jetReady)).toBe(true);
  });

  it('sends all four jets off at the same moment, strike after strike', () => {
    const { w, c, foe } = sea();
    const t = foe('destroyer', 40, 24);
    t.maxHp = t.hp = 100000;
    w.issue({ type: 'attack', player: 0, units: [c.id], target: t.id });
    const jets = wingOf(w, c);
    const phase = new Map(jets.map((j) => [j.id, j.flight!.phase]));
    const starts: number[] = [];
    let closest = Infinity;
    run(w, 2400, () => {
      for (const j of jets) {
        const f = j.flight!;
        if (f.phase === 'roll' && phase.get(j.id) !== 'roll') starts.push(w.tick);
        phase.set(j.id, f.phase);
        for (const o of jets) {
          const [a, b] = [f.spot, o.flight!.spot];
          if (o !== j && a && b) closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y));
        }
      }
    });
    expect(starts.length).toBeGreaterThanOrEqual(8);
    expect(starts[0]).toBeLessThan(60);
    for (let i = 0; i + 3 < starts.length; i += 4) expect(new Set(starts.slice(i, i + 4)).size).toBe(1);
    // They never roll through each other on deck.
    expect(closest).toBeGreaterThan(0.25);
  });

  it('sends all four jets even against one soldier', () => {
    const { w, c, foe } = sea();
    const t = foe('rifleman', 21, 40);
    w.issue({ type: 'attack', player: 0, units: [c.id], target: t.id });
    let rolling = 0;
    run(w, 60, () => (rolling = Math.max(rolling, wingOf(w, c).filter((j) => j.flight!.phase === 'roll').length)));
    expect(rolling).toBe(4);
  });

  it('waits until every jet is repaired', () => {
    const { w, c, foe } = sea();
    run(w, 2);
    const hurt = wingOf(w, c)[2];
    hurt.hp = hurt.maxHp / 2;
    const t = foe('rifleman', 21, 40);
    w.issue({ type: 'attack', player: 0, units: [c.id], target: t.id });
    const out = () => wingOf(w, c).filter((j) => j.flight!.phase !== 'parked').length;
    run(w, 130);
    expect(out()).toBe(0);
    run(w, 40);
    expect(out()).toBe(4);
    expect(hurt.hp).toBe(hurt.maxHp);
  });

  it('sees as far as its jets reach', () => {
    const { w } = sea();
    w.scans.length = 0;
    w.updateFog();
    expect(w.isVisibleTo(0, { team: 1, x: 47, y: 24 } as Unit)).toBe(true);
  });

  it('attacks by itself what comes into range, and bombs a spot on the ground', () => {
    const { w, c, foe } = sea();
    const t = foe('patrol-boat', 33, 24);
    run(w, 700);
    expect(t.dead).toBe(true);
    run(w, 700);
    const b = w.createBuilding(1, 'power-plant', 20, 40, true);
    w.issue({ type: 'attackGround', player: 0, units: [c.id], x: b.x, y: b.y });
    run(w, 500);
    expect(b.hp).toBeLessThan(b.maxHp);
  });

  it('lost jets are replaced; when the ship sinks, those in the air stay as ordinary jets', () => {
    const { w, c, foe } = sea();
    w.destroy(wingOf(w, c)[0]);
    run(w, 20);
    expect(wingOf(w, c)).toHaveLength(3);
    run(w, 400);
    expect(wingOf(w, c)).toHaveLength(4);
    const t = foe('destroyer', 20, 37);
    w.issue({ type: 'attack', player: 0, units: [c.id], target: t.id });
    for (let i = 0; i < 400 && !wingOf(w, c).some((j) => j.flight!.phase === 'air'); i++) w.step();
    const up = wingOf(w, c).filter((j) => !j.flight!.spot);
    w.destroy(c);
    expect(up.length).toBeGreaterThan(0);
    expect(w.units().filter((u) => u.type === 'carrier-jet' && !u.dead)).toEqual(up);
    run(w, 100);
    expect(w.issue({ type: 'move', player: 0, units: [up[0].id], x: 10, y: 20 }).ok).toBe(true);
  });

  it('survives saving in the middle of an attack', () => {
    const { w, c, foe } = sea();
    foe('destroyer', 20, 37);
    run(w, 150);
    const copy = restoreWorld(config, structuredClone(saveWorld(w)));
    run(w, 300);
    run(copy, 300);
    expect(wingOf(copy, copy.get(c.id) as Unit).map((j) => [j.x, j.y, j.hp])).toEqual(wingOf(w, c).map((j) => [j.x, j.y, j.hp]));
  });

  it('escorts keep their place around the moving carrier, fight, and leave with an order of their own', () => {
    const { w, c, foe } = sea();
    const ships = (['destroyer', 'escort-frigate', 'escort-frigate', 'patrol-boat'] as const).map((t, i) => w.createUnit(0, t, 10 + i, 12));
    const all = [c, ...ships].map((u) => u.id);
    expect(w.issue({ type: 'escort', player: 0, units: all, carrier: c.id }).ok).toBe(true);
    expect(escortsOf(w, c)).toEqual(ships);
    w.issue({ type: 'move', player: 0, units: all, x: 34, y: 26 });
    run(w, 700);
    expect(c.x).toBeGreaterThan(32);
    for (const s of ships) expect(Math.hypot(s.x - c.x, s.y - c.y), s.type).toBeLessThan(5);
    // Ships do not sit on top of each other.
    for (const s of ships) for (const o of ships) if (s !== o) expect(Math.hypot(s.x - o.x, s.y - o.y)).toBeGreaterThan(1);
    const heli = foe('attack-helicopter', c.x, c.y + 5);
    const shots = new Set<number>();
    for (let i = 0; i < 200 && !heli.dead; i++) {
      w.step();
      for (const p of w.projectiles) if (p.team === 0) shots.add(p.sourceId!);
    }
    expect(heli.dead).toBe(true);
    expect(ships.filter((s) => s.type === 'escort-frigate').some((s) => shots.has(s.id))).toBe(true);
    w.issue({ type: 'move', player: 0, units: [ships[0].id], x: 10, y: 20 });
    expect(escortsOf(w, c)).toHaveLength(3);
  });
});
