import { describe, expect, it } from 'vitest';
import { World } from './world';
import { CAMPAIGN, CAMPAIGNS, CONVOY_HOLD_TICKS, CONVOY_SITE, chapterOf, getMission, missionTracker, missionUnlocked } from './missions';
import { VIETNAM } from './missionsVietnam';
import { restoreWorld, saveWorld } from './save';

describe('campaign', () => {
  it('every mission builds a valid world', () => {
    for (const m of CAMPAIGN) {
      const cfg = m.config('Tester', 3);
      expect(cfg.campaignMission).toBe(m.id);
      const w = new World(cfg);
      expect(w.players[0].name).toBe('Tester');
      expect(m.objectives.length).toBeGreaterThan(0);
    }
  });

  it('unlocks missions in order', () => {
    expect(missionUnlocked('boot-camp', [])).toBe(true);
    expect(missionUnlocked('hold-the-river', [])).toBe(false);
    expect(missionUnlocked('hold-the-river', ['boot-camp'])).toBe(true);
    expect(missionUnlocked('iron-fist', ['boot-camp'])).toBe(false);
    expect(missionUnlocked('nope', ['boot-camp'])).toBe(false);
    expect(missionUnlocked('highland-siege', ['boot-camp', 'hold-the-river', 'iron-fist'])).toBe(true);
    expect(CAMPAIGN.map((m) => m.config('x', 1).mapId)).toEqual([
      'desert-storm',
      'river-crossing',
      'urban-conflict',
      'highland-pass',
      'strait-crossing',
      'snowfield',
      'forest-warfare',
    ]);
    const before = (id: string) => CAMPAIGN.slice(0, CAMPAIGN.findIndex((m) => m.id === id)).map((m) => m.id);
    expect(missionUnlocked('iron-convoy', before('tidewater'))).toBe(false);
    expect(missionUnlocked('iron-convoy', before('iron-convoy'))).toBe(true);
    expect(missionUnlocked('shadow-front', before('iron-convoy'))).toBe(false);
    expect(missionUnlocked('shadow-front', before('shadow-front'))).toBe(true);
    expect(missionUnlocked('tidewater', ['boot-camp', 'hold-the-river', 'iron-fist'])).toBe(false);
    expect(missionUnlocked('tidewater', ['boot-camp', 'hold-the-river', 'iron-fist', 'highland-siege'])).toBe(true);
  });

  it('unordered objectives complete independently and stay complete', () => {
    const m = getMission('hold-the-river')!;
    const w = new World(m.config('T', 1));
    const t = missionTracker(m);
    const ui = { selectedOwnUnits: 0 };
    const bridge = w.points.find((p) => p.name === 'Central Bridge')!;
    bridge.team = 0;
    expect(t.update(w, 0, ui).map((o) => o.id)).toEqual(['bridge']);
    bridge.team = null; // lost again: the objective stays done
    const hq = w.playerBuildings(0)[0];
    w.createBuilding(0, 'defense-turret', hq.tx + 4, hq.ty + 4, true);
    expect(t.update(w, 0, ui).map((o) => o.id)).toEqual(['turret']);
    expect(t.done).toEqual([true, true, false]);
    expect(t.finished).toBe(false);
  });

  it('Iron Fist is won only when both enemy HQs fall', () => {
    const m = getMission('iron-fist')!;
    const w = new World(m.config('T', 1));
    const t = missionTracker(m);
    const ui = { selectedOwnUnits: 0 };
    const hqOf = (pid: number) => w.playerBuildings(pid).find((b) => b.type === 'headquarters')!;
    w.destroy(hqOf(2));
    for (let i = 0; i < 40; i++) w.step();
    expect(t.update(w, 0, ui).map((o) => o.id)).not.toContain('hqs');
    expect(w.winningTeam).toBeNull();
    w.destroy(hqOf(3));
    for (let i = 0; i < 40; i++) w.step();
    expect(t.update(w, 0, ui).map((o) => o.id)).toContain('hqs');
    expect(w.winningTeam).toBe(0);
  });

  it('Tidewater: Naval Yard, 3 sunk enemy ships and the South Shore are tracked (v0.16)', () => {
    const m = getMission('tidewater')!;
    const w = new World(m.config('T', 1));
    const t = missionTracker(m);
    const ui = { selectedOwnUnits: 0 };
    // The player starts on the north shore, the enemy on the south shore.
    expect(w.playerBuildings(0)[0].y).toBeLessThan(32);
    expect(w.playerBuildings(1)[0].y).toBeGreaterThan(32);
    expect(t.update(w, 0, ui)).toEqual([]);
    const hq = w.playerBuildings(0)[0];
    w.createBuilding(0, 'naval-yard', hq.tx + 4, hq.ty, true);
    expect(t.update(w, 0, ui).map((o) => o.id)).toEqual(['yard']);
    // Two sunk ships and a dead tank do not count; the third ship does.
    for (const type of ['patrol-boat', 'destroyer', 'main-battle-tank'] as const)
      w.destroy(w.createUnit(1, type, 32.5, 32.5));
    expect(t.update(w, 0, ui)).toEqual([]);
    w.destroy(w.createUnit(1, 'submarine', 32.5, 32.5));
    expect(t.update(w, 0, ui).map((o) => o.id)).toEqual(['sink']);
    w.points.find((p) => p.name === 'South Shore')!.team = 0;
    expect(t.update(w, 0, ui).map((o) => o.id)).toEqual(['beach']);
    expect(t.done).toEqual([true, true, true, false]);
  });

  it('Iron Convoy: no base, a convoy and an ambush; escort → deploy → hold 5 min (clock restarts) → destroy (v0.17)', () => {
    const m = getMission('iron-convoy')!;
    const w = new World(m.config('Tester', 2));
    m.setup!(w, 0);
    expect(w.playerBuildings(0)).toEqual([]);
    const own = w.playerUnits(0).map((u) => u.type);
    expect(own).toContain('mcv');
    expect(own.filter((t) => t === 'main-battle-tank').length).toBe(2);
    expect(w.playerUnits(1).some((u) => Math.hypot(u.x - 20, u.y - 20) < 4)).toBe(true); // the ambush
    // With an armed escort the player is not defeated for having no buildings.
    w.step();
    expect(w.players[0].defeated).toBe(false);
    const t = missionTracker(m);
    const ui = { selectedOwnUnits: 0 };
    t.update(w, 0, ui);
    expect(t.index).toBe(0);
    // Drive the MCV to the crossroads and deploy it there.
    const mcv = w.playerUnits(0).find((u) => u.type === 'mcv')!;
    mcv.x = CONVOY_SITE.x;
    mcv.y = CONVOY_SITE.y;
    w.updateFog(); // it saw the way while driving there
    t.update(w, 0, ui);
    expect(t.index).toBe(1);
    const hq = w.deploy(mcv);
    expect(typeof hq).not.toBe('string');
    const base = hq as Exclude<typeof hq, string>;
    base.progress = 1;
    base.complete = true;
    base.hp = base.maxHp;
    t.update(w, 0, ui);
    expect(t.index).toBe(2);
    // Hold: 5 minutes from completion; losing the base restarts the clock.
    for (let i = 0; i < CONVOY_HOLD_TICKS - 100; i++) {
      w.tick++;
      t.update(w, 0, ui);
    }
    expect(t.index).toBe(2);
    w.removeBuilding(base);
    t.update(w, 0, ui);
    expect(w.missionMarks.has('hold:0')).toBe(false);
    const again = w.createBuilding(0, 'headquarters', base.tx, base.ty, true);
    expect(again.complete).toBe(true);
    t.update(w, 0, ui); // the clock starts now
    for (let i = 0; i < CONVOY_HOLD_TICKS - 1; i++) {
      w.tick++;
      t.update(w, 0, ui);
    }
    expect(t.index).toBe(2);
    w.tick++;
    t.update(w, 0, ui);
    expect(t.index).toBe(3);
    // Last: the Iron Guard falls.
    for (const e of [...w.playerBuildings(1), ...w.playerUnits(1)]) w.destroy(e);
    for (let i = 0; i < 40; i++) w.step();
    t.update(w, 0, ui);
    expect(t.finished).toBe(true);
  });

  it('Shadow Front: 2 vs 2 against adaptive commanders; all points + both HQs (v0.17)', () => {
    const m = getMission('shadow-front')!;
    const cfg = m.config('Tester', 4);
    expect(cfg.mission).toBe('decapitation');
    // One Hard commander (reads your style) and one Normal (learns from its attacks) — tuned with simulations.
    expect(cfg.slots.filter((s) => s.team === 1).map((s) => s.difficulty)).toEqual(['hard', 'normal']);
    expect(cfg.slots.filter((s) => s.team === 0).length).toBe(2);
    const w = new World(cfg);
    const t = missionTracker(m);
    const ui = { selectedOwnUnits: 0 };
    for (const pt of w.points.slice(0, -1)) pt.team = 0;
    t.update(w, 0, ui);
    expect(t.done).toEqual([false, false]);
    w.points[w.points.length - 1].team = 0;
    t.update(w, 0, ui);
    expect(t.done).toEqual([true, false]);
    // Points lost again: the objective stays done; one HQ is not enough.
    for (const pt of w.points) pt.team = 1;
    w.destroy(w.playerBuildings(2).find((b) => b.type === 'headquarters')!);
    for (let i = 0; i < 40; i++) w.step();
    t.update(w, 0, ui);
    expect(t.done).toEqual([true, false]);
    w.destroy(w.playerBuildings(3).find((b) => b.type === 'headquarters')!);
    for (let i = 0; i < 40; i++) w.step();
    t.update(w, 0, ui);
    expect(t.done).toEqual([true, true]);
    expect(w.winningTeam).toBe(0);
  });
});

describe('Vietnam campaign (v0.30)', () => {
  const start = (id: string, seed = 1) => {
    const m = getMission(id)!;
    const w = new World(m.config('T', seed));
    m.setup?.(w, 0);
    const t = missionTracker(m);
    const run = (n: number) => {
      for (let i = 0; i < n && w.winningTeam === null; i++) {
        w.step();
        m.script?.(w, 0);
      }
    };
    return { m, w, run, done: () => t.update(w, 0, { selectedOwnUnits: 0 }).map((o) => o.id) };
  };
  const foes = (w: World, type: string) => w.buildings().filter((b) => b.owner !== 0 && b.type === type);

  it('is a campaign of its own: its first mission is open, the others follow', () => {
    expect(CAMPAIGNS.map((c) => c.id)).toEqual(['shadow-front', 'vietnam']);
    expect(missionUnlocked(VIETNAM[0].id, [])).toBe(true);
    expect(missionUnlocked(VIETNAM[1].id, CAMPAIGN.map((m) => m.id))).toBe(false);
    expect(missionUnlocked(VIETNAM[1].id, [VIETNAM[0].id])).toBe(true);
    expect(chapterOf(VIETNAM[2].id)?.id).toBe('vietnam');
  });

  it.each(VIETNAM.map((m) => m.id))('%s starts, is neither won nor lost, and can be saved', (id) => {
    const { m, w, run, done } = start(id);
    for (let i = 0; i < 100; i++) {
      run(1);
      expect(m.failed?.(w, 0) ?? null).toBeNull();
    }
    expect(done()).toEqual([]);
    expect(w.winningTeam).toBeNull();
    expect(m.debriefing).toBeTruthy();
    // A loaded game goes on exactly like the original.
    const copy = restoreWorld(m.config('T', 1), structuredClone(saveWorld(w)));
    for (let i = 0; i < 1500; i++)
      for (const x of [w, copy]) {
        x.step();
        m.script?.(x, 0);
      }
    const state = (x: World) => [...x.entities.values()].map((e) => [e.id, e.type, e.x, e.y, e.hp]);
    expect(state(copy)).toEqual(state(w));
    expect([...copy.missionMarks]).toEqual([...w.missionMarks]);
  });

  it('Night Raid: radar, guns, home; reinforcements come, and the guns are blind without the radar', () => {
    const { m, w, run, done } = start('vn-night-raid');
    expect(w.playerBuildings(0)).toEqual([]);
    const before = w.playerUnits(0).length;
    for (const b of foes(w, 'radar-station')) w.destroy(b);
    run(20);
    expect(done()).toEqual(['radar']);
    expect(w.playerUnits(0).length).toBeGreaterThan(before);
    expect(foes(w, 'howitzer').every((b) => w.isStunned(b))).toBe(true);
    for (const b of foes(w, 'howitzer')) w.destroy(b);
    expect(done()).toEqual(['guns']);
    const zone = m.zone!(w, 0)!;
    w.playerUnits(0).slice(0, 4).forEach((u) => Object.assign(u, { x: zone.x, y: zone.y }));
    expect(done()).toEqual(['home']);
    for (const u of w.playerUnits(0).slice(3)) w.destroy(u);
    expect(m.failed!(w, 0)).toMatch(/Too few/);
  });

  it('The Supply Road: trucks that arrive count, too many lost ones end it', () => {
    const { m, w, run, done } = start('vn-supply-road');
    const trucks = () => w.playerUnits(0).filter((u) => u.type === 'ore-truck');
    expect(trucks()).toHaveLength(5);
    expect(w.issue({ type: 'move', player: 0, units: [trucks()[0].id], x: 20, y: 10 }).ok).toBe(true);
    const zone = m.zone!(w, 0)!;
    for (const u of trucks().slice(0, 3)) Object.assign(u, { x: zone.x, y: zone.y });
    run(1);
    expect(trucks()).toHaveLength(2);
    expect(done()).toEqual(['deliver']);
    const other = start('vn-supply-road');
    for (const u of other.w.playerUnits(0).filter((x) => x.type === 'ore-truck').slice(0, 3)) other.w.destroy(u);
    expect(other.m.failed!(other.w, 0)).toMatch(/trucks/);
  });

  it('Nights Over the City: raids fly at the power plants; without them the city is lost', () => {
    const { m, w, run } = start('vn-city-nights');
    run(20 * 62);
    expect(w.missionMarks.get('raid')).toBe(1);
    expect(w.units().some((u) => u.owner !== 0 && u.air)).toBe(true);
    for (const b of w.playerBuildings(0).filter((x) => x.type === 'power-plant').slice(0, 4)) w.destroy(b);
    expect(m.failed!(w, 0)).toMatch(/dark/);
  });

  it('The Valley: paratroopers arrive until the airfield is gone', () => {
    const { w, run, done } = start('vn-valley');
    run(20 * 121);
    expect(w.strikes.some((s) => s.power === 'paradrop' && s.team !== 0)).toBe(true);
    for (const b of foes(w, 'airfield')) w.destroy(b);
    run(20);
    expect(done()).toEqual(['airfield']);
    const n = w.strikes.length;
    run(20 * 125);
    expect(w.strikes.length).toBeLessThanOrEqual(n);
    for (const b of foes(w, 'headquarters')) w.destroy(b);
    expect(done()).toEqual(['hq']);
  });

  it('is only over when the mission says so, or when nothing of the player is left', () => {
    const { w } = start('vn-supply-road');
    for (const e of [...w.entities.values()]) if (e.owner !== 0) w.destroy(e);
    for (let i = 0; i < 60; i++) w.step();
    expect(w.winningTeam).toBeNull();
    for (const e of [...w.entities.values()]) w.destroy(e);
    for (let i = 0; i < 60; i++) w.step();
    expect(w.winningTeam).toBe(1);
  });
});
