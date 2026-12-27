import { expect, it } from 'vitest';
import { World, getMission, missionTracker, type Unit } from '@shadow-front/game-core';
import { AICommander } from './commander';

/*
 * Plays the Vietnam campaign with simple players: can every mission be won, how long does it take, how close is it?
 * MISSION=vn-night-raid SEEDS=1,2,3 npx vitest run -c vitest.sim.config.ts vietnam
 */
type Spot = { x: number; y: number };
type Bot = (w: World, me: number, foe: number) => void;
const d = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
const go = (w: World, us: Unit[], t: Spot, attackMove = true) => us.length && w.issue({ type: 'move', player: 0, units: us.map((u) => u.id), x: t.x, y: t.y, attackMove });
const hit = (w: World, us: Unit[], id: number) => us.length && w.issue({ type: 'attack', player: 0, units: us.map((u) => u.id), target: id });

const bots: Record<string, Bot> = {
  'vn-night-raid': (w, me, foe) => {
    if (w.tick % 60) return;
    const us = w.playerUnits(me);
    const c = us[0];
    const near = w.playerUnits(foe).filter((u) => w.isVisibleTo(0, u) && d(u, c) < 9);
    if (near.length) return void go(w, us, near[0]);
    const goals = ['radar-station', 'howitzer'].map((t) => w.playerBuildings(foe).filter((b) => b.type === t)).find((l) => l.length);
    if (!goals) return void go(w, us, { x: 8, y: 50 }, false);
    const g = goals.sort((a, b) => d(a, c) - d(b, c))[0];
    if (d(g, c) > 8) go(w, us, g);
    else hit(w, us, g.id);
  },
  'vn-supply-road': (w, me, foe) => {
    if (w.tick % 60) return;
    const us = w.playerUnits(me);
    const trucks = us.filter((u) => u.type === 'ore-truck');
    const guard = us.filter((u) => u.type !== 'ore-truck');
    const free = w.points.some((p) => p.name === 'Town Square' && p.team === 0);
    if (!guard.length) return void go(w, trucks, { x: 52, y: 53 }, false);
    const near = w.playerUnits(foe).filter((u) => !u.air && w.isVisibleTo(0, u) && guard.some((g) => d(u, g) < 9));
    if (near.length) go(w, guard, near[0]);
    else go(w, guard, free ? { x: 52, y: 53 } : { x: 32, y: 32 });
    const c = { x: guard.reduce((s, u) => s + u.x, 0) / guard.length, y: guard.reduce((s, u) => s + u.y, 0) / guard.length };
    // The trucks follow a little behind.
    if (free && !near.length) go(w, trucks, d(c, { x: 52, y: 53 }) < 8 ? { x: 52, y: 53 } : c, false);
  },
  'vn-city-nights': (w, me) => {
    if (w.tick % 100) return;
    const p = w.players[me];
    const plants = w.playerBuildings(me).filter((b) => b.type === 'power-plant');
    if (p.credits > 1200 && plants.length)
      for (let i = 0; i < 40; i++) {
        const b = plants[(w.tick / 100 + i) % plants.length];
        const at = { x: Math.round(b.x + Math.cos(i) * 3), y: Math.round(b.y + Math.sin(i) * 3) };
        if (w.issue({ type: 'build', player: me, building: 'sam-site', tx: at.x, ty: at.y }).ok) break;
      }
  },
};

const ids = (process.env.MISSION ?? 'vn-night-raid,vn-supply-road,vn-city-nights,vn-sea-wolf,vn-valley').split(',');
for (const id of ids)
  for (const seed of (process.env.SEEDS ?? '1,2').split(',').map(Number))
    it(`${id} ${seed}`, () => {
      const m = getMission(id)!;
      const w = new World(m.config('Bot', seed));
      m.setup?.(w, 0);
      const foe = w.players.find((p) => p.team !== 0)!.id;
      const ais = m.passive ? [] : w.players.filter((p) => p.isAI).map((p) => new AICommander(w, p.id));
      Object.assign(w.players[0], { difficulty: 'hard', personality: 'warlord' });
      const own = bots[id] ? null : new AICommander(w, 0);
      const t = missionTracker(m);
      const log: string[] = [];
      let why = '';
      const max = 20 * 60 * Number(process.env.MINUTES ?? 40);
      const stand = process.env.IDLE;
      while (w.winningTeam === null && w.tick < max) {
        if (!stand) {
          own?.update();
          bots[id]?.(w, 0, foe);
        }
        for (const a of ais) a.update();
        w.step();
        if (w.winningTeam === null) m.script?.(w, 0);
        for (const o of t.update(w, 0, { selectedOwnUnits: 0 })) log.push(`${o.id}@${Math.round(w.tick / 20)}s`);
        if (process.env.TRACE && w.tick % 600 === 0)
          console.log(`   ${w.tick / 20}s own ${w.playerUnits(0).map((u) => `${u.type}@${u.x.toFixed(0)},${u.y.toFixed(0)}:${Math.round(u.hp)}`).join(' ')} | near ${w.playerUnits(foe).filter((u) => w.playerUnits(0).some((o) => d(o, u) < 9)).map((u) => `${u.type}@${u.x.toFixed(0)},${u.y.toFixed(0)}`).join(' ')}`);
        for (const e of w.drainEvents()) if (e.type === 'radio' && process.env.RADIO) console.log(`   ${Math.round(w.tick / 20)}s ${e.text}`);
        why = m.failed?.(w, 0) ?? '';
        if (why) w.finish(1);
        else if (t.finished) w.finish(0);
      }
      console.log(
        `= ${id} seed ${seed}: ${w.winningTeam === 0 ? 'WON' : w.winningTeam === null ? 'OPEN' : 'LOST ' + why} ${Math.round(w.tick / 20)}s · ${log.join(' ')} · plants ${w.playerBuildings(0).filter((b) => b.type === 'power-plant').length} · own ${w.playerUnits(0).length}+${w.playerBuildings(0).length} foe ${w.playerUnits(foe).length}+${w.playerBuildings(foe).length} kills ${w.players[0].stats.kills} · ${m.objectives.map((o) => o.progress?.(w, 0) ?? '-').join(' ')}`,
      );
      expect(w.tick).toBeGreaterThan(0);
    }, 600000);
