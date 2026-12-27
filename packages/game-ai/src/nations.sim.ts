/**
 * Which nation wins how often (v0.31)? Every pair of nations plays the same match twice, once from each corner.
 * SHARD=0/8 plays every eighth match, SEEDS=1,2 repeats with other maps and commanders, ONLY=usa,china limits the nations (with PAIR=1 to matches between these),
 * MINUTES=30 ends undecided matches. Prints `@ nationA nationB winner seconds map personality powersA powersB` per match,
 * `! nation power uses` per commander power, then `% nation type dealt spent` per kind of unit: worth of the enemy things it destroyed, and what it cost.
 */
import { it } from 'vitest';
import type { MapId, Personality, UnitTypeId } from '@shadow-front/shared-types';
import { NATION_IDS, UNITS } from '@shadow-front/game-data';
import { World } from '@shadow-front/game-core';
import { AICommander } from './index';

const env = (name: string, fallback: string) => process.env[name] ?? fallback;
const MAPS = env('MAPS', 'desert-storm,river-crossing,forest-warfare,coastal-front').split(',') as MapId[];
const PERS: Personality[] = ['warlord', 'eagle', 'rush', 'fortress'];

it('nations against each other', () => {
  const [shard, of] = env('SHARD', '0/1').split('/').map(Number);
  const only = env('ONLY', NATION_IDS.join()).split(',');
  let n = 0;
  for (const seed of env('SEEDS', '1').split(',').map(Number))
    for (const a of NATION_IDS)
      for (const b of NATION_IDS) {
        if (a === b || (!only.includes(a) && !only.includes(b)) || (process.env.PAIR && (!only.includes(a) || !only.includes(b))) || n++ % of !== shard) continue;
        // The same setting for a against b and b against a.
        const pair = NATION_IDS.indexOf(a) + NATION_IDS.indexOf(b) + seed;
        const mapId = MAPS[pair % MAPS.length];
        const personality = PERS[(pair + seed) % PERS.length];
        const w = new World({
          mapId,
          mission: 'annihilation',
          startingCredits: 5000,
          seed: seed * 100 + pair,
          unitCap: 150,
          oreTrucks: true,
          slots: [a, b].map((faction, team) => ({ kind: 'ai', name: faction, faction, team, difficulty: 'hard', personality })),
        });
        const ais = w.players.map((p) => new AICommander(w, p.id));
        const used = [0, 0];
        const uses: Record<string, number>[] = [{}, {}];
        const dealt: Record<string, number>[] = [{}, {}];
        // Drones launched by a power cost nothing, so they are counted apart from the bought ones.
        const shooter = (id: number | null) => {
          const e = w.get(id);
          return !e ? 'other' : e.kind === 'unit' && e.expiresTick ? `*${e.type}` : e.type;
        };
        const damage = w.damage.bind(w);
        w.damage = (target, amount, attacker, source = null) => {
          const before = target.dead ? 0 : Math.max(0, target.hp);
          damage(target, amount, attacker, source);
          if (target.owner === attacker) return;
          // Blasts of a commander power have the source -1.
          const strike = source === -1 && w.strikes.find((s) => s.owner === attacker && s.blasts.some((b) => b.tick === w.tick));
          const from = strike ? `*${strike.power}` : shooter(source);
          dealt[attacker][from] = (dealt[attacker][from] ?? 0) + ((before - Math.max(0, target.hp)) / target.maxHp) * target.def.cost;
        };
        const max = 1200 * Number(env('MINUTES', '30'));
        while (w.tick < max && w.winningTeam === null) {
          for (const x of ais) x.update();
          w.step();
          for (const e of w.drainEvents()) if (e.type === 'power') {
            used[e.player]++;
            uses[e.player][e.power] = (uses[e.player][e.power] ?? 0) + 1;
          }
        }
        const won = w.winningTeam === null ? 'draw' : [a, b][w.winningTeam];
        console.log(`@ ${a} ${b} ${won} ${Math.round(w.tick / 20)} ${mapId} ${personality} ${used.join(' ')}`);
        w.players.forEach((p, i) => {
          for (const [power, times] of Object.entries(uses[i])) console.log(`! ${p.faction} ${power} ${times}`);
          const types = new Set([...Object.keys(dealt[i]), ...Object.keys(p.stats.byUnit)]);
          for (const t of types)
            console.log(`% ${p.faction} ${t} ${Math.round(dealt[i][t] ?? 0)} ${(p.stats.byUnit[t as UnitTypeId]?.built ?? 0) * (UNITS[t as UnitTypeId]?.cost ?? 0)}`);
        });
      }
}, 3_600_000);
