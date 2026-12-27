import { expect, it } from 'vitest';
import { World, getMission, missionTracker, type Unit } from '@shadow-front/game-core';
import { AICommander } from './commander';

/*
 * Plays the scripted campaigns (Vietnam, USA, Russia, China) with simple players: can every mission be won, how long does it take, how close is it?
 * MISSION=vn-night-raid SEEDS=1,2,3 npx vitest run -c vitest.sim.config.ts campaign
 */
type Spot = { x: number; y: number };
type Bot = (w: World, me: number, foe: number) => void;
const d = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.y - b.y);
const go = (w: World, us: Unit[], t: Spot, attackMove = true) => us.length && w.issue({ type: 'move', player: 0, units: us.map((u) => u.id), x: t.x, y: t.y, attackMove });
const hit = (w: World, us: Unit[], id: number) => us.length && w.issue({ type: 'attack', player: 0, units: us.map((u) => u.id), target: id });

const issue = (w: World, c: Parameters<World['issue']>[0]) => w.issue(c).ok;
const middle = (us: Unit[]) => ({ x: us.reduce((s, u) => s + u.x, 0) / us.length, y: us.reduce((s, u) => s + u.y, 0) / us.length });
/** An army that fights what it sees nearby and otherwise goes on to its goal; the others follow behind. */
const advance = (w: World, foe: number, army: Unit[], goal: Spot, followers: Unit[] = [], keep = false) => {
  const seen = w.playerUnits(foe).filter((u) => !u.air && w.isVisibleTo(0, u) && army.some((a) => d(a, u) < 9));
  const guns = w.playerBuildings(foe).filter((b) => b.def.weapon && !w.isStunned(b) && w.isVisibleTo(0, b) && army.some((a) => d(a, b) < 9));
  if (seen.length) go(w, army, seen[0]);
  else if (guns.length && !keep) hit(w, army, guns[0].id);
  else go(w, army, goal);
  if (army.length) go(w, followers, d(middle(army), goal) < 6 && !seen.length ? goal : middle(army), false);
  return !seen.length;
};
/** Players that need a base play with an AI commander once they have one. */
const late = new WeakMap<World, AICommander>();

const bots: Record<string, Bot> = {
  'us-lost-crew': (w, me, foe) => {
    if (w.tick % 60) return;
    const us = w.playerUnits(me);
    const crew = us.filter((u) => u.type === 'engineer');
    const army = us.filter((u) => u.type !== 'engineer' && u.type !== 'medic');
    const rest = us.filter((u) => u.type === 'medic' || u.type === 'engineer');
    const zone = getMission('us-lost-crew')!.zone!(w, me)!;
    const sams = w.playerBuildings(foe).filter((b) => b.type === 'sam-site');
    if (!crew.length) return void (army.some((u) => d(u, zone) < 12) ? go(w, us, zone, false) : advance(w, foe, army, zone, rest));
    const s = sams.sort((a, b) => d(a, army[0] ?? crew[0]) - d(b, army[0] ?? crew[0]))[0];
    if (s && army.length && d(army[0], s) < 9 && !w.playerUnits(foe).some((u) => w.isVisibleTo(0, u) && d(u, army[0]) < 8)) hit(w, army, s.id);
    else advance(w, foe, army, zone, rest);
  },
  'us-beachhead': (w, me, foe) => {
    const base = w.playerBuildings(me).some((b) => b.type === 'headquarters' && b.complete);
    if (base) {
      if (!late.has(w)) late.set(w, new AICommander(w, me));
      return late.get(w)!.update();
    }
    if (w.tick % 60) return;
    const us = w.playerUnits(me);
    const mcv = us.find((u) => u.type === 'mcv');
    if (mcv) {
      for (const [x, y] of [[32, 39], [28, 39], [36, 39], [32, 41], [26, 40]])
        if (mcv.order.type === 'idle' && !issue(w, { type: 'deploy', player: me, unit: mcv.id })) go(w, [mcv], { x: x + (w.tick / 60) % 3, y }, false);
    }
    const guns = w.playerBuildings(foe).filter((b) => b.type === 'howitzer');
    const ships = us.filter((u) => u.type === 'destroyer');
    const drone = us.filter((u) => u.type === 'recon-drone');
    if (guns.length) {
      go(w, drone, { x: guns[0].x, y: guns[0].y - 5 }, false);
      for (const s of ships) if (w.isVisibleTo(0, guns[0])) hit(w, [s], guns[0].id);
    }
    const land = us.filter((u) => !u.naval && !u.air && u.type !== 'mcv');
    const north = land.filter((u) => u.y < 32);
    advance(w, foe, land.filter((u) => u.y > 34), guns[0] ?? { x: 32, y: 41.5 });
    const boats = us.filter((u) => u.type === 'landing-craft');
    const full = (c: Unit) => !north.some((u) => w.seatsOf(u) <= w.capacityOf(c) - w.seatsUsed(c));
    // They cross together.
    const off = boats.every(full) || boats.some((c) => c.y > 31 && c.passengers.length);
    for (const c of boats) {
      if (c.passengers.length && off) {
        if (c.y > 35.6) issue(w, { type: 'unload', player: me, carrier: c.id });
        else go(w, [c], { x: 30 + (c.id % 3) * 1.6, y: 36.5 }, false);
      } else if (north.length) {
        if (c.y > 30) go(w, [c], { x: 29.5 + (c.id % 3) * 3, y: 28.5 }, false);
        else if (!north.some((u) => u.order.type === 'board' && u.order.carrier === c.id)) issue(w, { type: 'load', player: me, units: north.filter((u) => u.order.type !== 'board').map((u) => u.id), carrier: c.id });
      }
    }
  },
  'ru-iron-ring': (w, me, foe) => {
    if (w.tick % 60) return;
    const us = w.playerUnits(me);
    const army = us.filter((u) => u.type !== 'medic' && u.type !== 'engineer');
    const zone = getMission('ru-iron-ring')!.zone!(w, me)!;
    const hq = w.playerBuildings(foe).find((b) => b.type === 'headquarters');
    if (hq && army[0] && d(army[0], hq) < 9 && !w.playerUnits(foe).some((u) => d(u, army[0]) < 8)) hit(w, army, hq.id);
    else advance(w, foe, army, zone, us.filter((u) => !army.includes(u)));
  },
  'cn-rocket-rain': (w, me, foe) => {
    if (w.tick % 60) return;
    const us = w.playerUnits(me);
    const guns = w.playerBuildings(foe).filter((b) => b.type === 'howitzer');
    const rockets = us.filter((u) => u.type === 'phl16-mlrs');
    const army = us.filter((u) => u.def.weapon && !rockets.includes(u));
    const b = guns.sort((p, q) => d(p, army[0] ?? us[0]) - d(q, army[0] ?? us[0]))[0];
    const goal = b ?? { x: 32, y: 32 };
    for (const p of w.playerBuildings(me)) if (p.type === 'war-factory' && w.players[me].credits > 1000 && !p.queue.length) issue(w, { type: 'produce', player: me, producer: p.id, unit: 'type-99a' });
    go(w, us.filter((u) => u.type === 'recon-drone'), { x: goal.x, y: goal.y - 4 }, false);
    const r = rockets[0];
    if (b && r && w.isVisibleTo(0, b) && d(r, b) < 16) hit(w, rockets, b.id);
    else if (army.length) go(w, rockets, middle(army), false);
    advance(w, foe, army, goal, us.filter((u) => u.type === 'engineer'));
  },
  'cn-long-voyage': (w, me, foe) => {
    if (w.tick % 60) return;
    const us = w.playerUnits(me);
    const cargo = us.filter((u) => u.type === 'landing-craft');
    const navy = us.filter((u) => u.type !== 'landing-craft');
    const subs = w.playerUnits(foe).filter((u) => u.naval && w.isVisibleTo(0, u));
    const front = navy.length ? middle(navy) : { x: 52, y: 32 };
    if (subs.length && navy.length) go(w, navy, subs.sort((a, b) => d(a, front) - d(b, front))[0]);
    else go(w, navy, { x: Math.min(51, front.x + 6), y: 32.5 });
    go(w, cargo, front.x > 46 || !navy.length ? { x: 52, y: 32.5 } : { x: Math.max(10, front.x - 8), y: 32.5 }, false);
  },
  'cn-three-keys': (w, me, foe) => {
    if (w.tick % 60) return;
    const us = w.playerUnits(me);
    const army = us.filter((u) => u.def.weapon);
    const rest = us.filter((u) => !u.def.weapon);
    if (!army.length) return;
    const zone = getMission('cn-three-keys')!.zone!(w, me)!;
    const key = w.playerBuildings(foe).filter((b) => b.type === 'radar-station').sort((a, b) => d(a, army[0]) - d(b, army[0]))[0];
    const hq = w.playerBuildings(foe).find((b) => b.type === 'headquarters');
    const calm = !w.playerUnits(foe).some((u) => d(u, army[0]) < 9) && !w.playerBuildings(foe).some((b) => b.def.weapon && !w.isStunned(b) && d(b, army[0]) < 8);
    if (key && calm && d(army[0], key) < 8) {
      const e = rest.find((u) => u.type === 'engineer');
      if (e && e.order.type !== 'capture') issue(w, { type: 'capture', player: me, units: [e.id], target: key.id });
      return;
    }
    if (!key && hq && d(army[0], hq) < 10 && calm) hit(w, army, hq.id);
    else advance(w, foe, army, zone, rest.filter((u) => u.order.type !== 'capture'));
  },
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

const ids = (process.env.MISSION ?? 'vn-night-raid,vn-supply-road,vn-city-nights,vn-sea-wolf,vn-valley,us-lost-crew,us-beachhead,us-dust-storm,ru-winter-line,ru-iron-ring,ru-hammer-blow,cn-rocket-rain,cn-long-voyage,cn-three-keys').split(',');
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
        if (process.env.TRACE && w.tick % (20 * Number(process.env.TRACE)) === 0)
          console.log(`   ${w.tick / 20}s own ${w.playerUnits(0).map((u) => `${u.type}@${u.x.toFixed(0)},${u.y.toFixed(0)}:${Math.round(u.hp)}:${u.order.type}${u.passengers.length ? `(${u.passengers.length})` : ""}`).join(' ')} | near ${w.playerUnits(foe).filter((u) => w.playerUnits(0).some((o) => d(o, u) < 9)).map((u) => `${u.type}@${u.x.toFixed(0)},${u.y.toFixed(0)}`).join(' ')}`);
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
