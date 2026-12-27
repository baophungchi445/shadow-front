import { describe, expect, it } from 'vitest';
import { World } from './world';
import { CAMPAIGN, CAMPAIGNS, CONVOY_HOLD_TICKS, CONVOY_SITE, chapterOf, getMission, missionTracker, missionUnlocked } from './missions';
import { VIETNAM } from './missionsVietnam';
import { CHINA, RUSSIA, USA } from './missionsNations';
import { captureBuilding } from './systems/capture';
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

describe('campaigns of the nations (v0.30, v0.32)', () => {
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
    expect(CAMPAIGNS.map((c) => c.id)).toEqual(['shadow-front', 'vietnam', 'usa', 'russia', 'china']);
    expect(missionUnlocked(VIETNAM[0].id, [])).toBe(true);
    expect(missionUnlocked(VIETNAM[1].id, CAMPAIGN.map((m) => m.id))).toBe(false);
    expect(missionUnlocked(VIETNAM[1].id, [VIETNAM[0].id])).toBe(true);
    expect(chapterOf(VIETNAM[2].id)?.id).toBe('vietnam');
  });

  it.each([...VIETNAM, ...USA, ...RUSSIA, ...CHINA].map((m) => m.id))('%s starts, is neither won nor lost, and can be saved', (id) => {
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

  it('Lost Crew: found in time, then brought home', () => {
    const { m, w, run, done } = start('us-lost-crew');
    const late = start('us-lost-crew');
    late.run(20 * 60 * 5 + 1);
    expect(late.m.failed!(late.w, 0)).toMatch(/there first/);
    const at = m.zone!(w, 0)!;
    Object.assign(w.playerUnits(0)[0], { x: at.x, y: at.y });
    run(20);
    expect(done()).toEqual(['reach']);
    const crew = w.playerUnits(0).filter((u) => u.type === 'engineer');
    expect(crew).toHaveLength(3);
    for (const b of foes(w, 'sam-site')) w.destroy(b);
    expect(done()).toEqual(['sam']);
    const home = m.zone!(w, 0)!;
    for (const u of crew.slice(0, 2)) Object.assign(u, { x: home.x, y: home.y });
    expect(done()).toEqual(['home']);
  });

  it('Dust Storm: the silo never fires by itself, and must be gone in time', () => {
    const { m, w, run } = start('us-dust-storm');
    run(20 * 30);
    expect(w.players[1].powers['missile-strike']).toBe(0);
    w.tick = 20 * 60 * 15 + 1;
    expect(m.failed!(w, 0)).toMatch(/launched/);
    for (const b of foes(w, 'missile-silo')) w.destroy(b);
    expect(m.failed!(w, 0)).toBeNull();
  });

  it('The Iron Ring: lost with the garrison, which joins once it is reached', () => {
    const { m, w, run, done } = start('ru-iron-ring');
    const ally = w.players.find((p) => p.id !== 0 && p.team === 0)!.id;
    const n = w.playerUnits(0).length;
    for (const u of w.playerUnits(0).slice(0, 5)) Object.assign(u, { x: 31, y: 34.5 });
    run(40);
    expect(done()).toEqual(['relieve']);
    expect(w.playerUnits(0).length).toBeGreaterThan(n);
    for (const b of w.playerBuildings(ally)) w.destroy(b);
    expect(m.failed!(w, 0)).toMatch(/garrison/);
  });

  it('Hammer Blow: the barrage falls while all squares are held', () => {
    const { w, run } = start('ru-hammer-blow');
    const barrages = () => w.strikes.filter((s) => s.power === 'thermobaric-barrage').length;
    run(20);
    expect(barrages()).toBe(0);
    for (const p of w.points) Object.assign(p, { team: 0, player: 0 });
    run(20);
    expect(barrages()).toBe(1);
  });

  it('Rocket Rain: rockets fall on the port until the batteries are silent', () => {
    const { w, run, done } = start('cn-rocket-rain');
    run(20 * 36);
    expect(w.strikes.some((s) => s.power === 'cruise-missile' && s.team !== 0)).toBe(true);
    for (const b of foes(w, 'howitzer')) w.destroy(b);
    expect(done()).toEqual(['batteries']);
    run(20 * 15);
    const n = w.missionMarks.get('shot');
    run(20 * 100);
    expect(w.missionMarks.get('shot')).toBe(n);
  });

  it('The Long Voyage: transports sail two at a time', () => {
    const { m, w, run } = start('cn-long-voyage');
    const cargo = () => w.playerUnits(0).filter((u) => u.type === 'landing-craft');
    expect(cargo()).toHaveLength(2);
    const port = m.zone!(w, 0)!;
    for (const u of cargo()) Object.assign(u, { x: port.x, y: port.y });
    run(1);
    expect(w.missionMarks.get('delivered')).toBe(2);
    for (const u of cargo()) w.destroy(u);
    run(20 * 71);
    expect(cargo().length).toBe(2);
    expect(m.failed!(w, 0)).toBeNull();
  });

  it('Three Keys: captured stations count, and the third switches the fortress off', () => {
    const { w, run, done } = start('cn-three-keys');
    const stations = foes(w, 'radar-station');
    expect(stations).toHaveLength(3);
    for (const b of stations) captureBuilding(w, b, 0);
    run(40);
    expect(done()).toEqual(['keys']);
    expect(foes(w, 'howitzer').every((b) => w.isStunned(b))).toBe(true);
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
