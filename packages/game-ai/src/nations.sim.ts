/**
 * Which nation wins how often (v0.31)? Every pair of nations plays the same match twice, once from each corner.
 * SHARD=0/8 plays every eighth match, SEEDS=1,2 repeats with other maps and commanders, ONLY=usa,china limits the nations,
 * MINUTES=30 ends undecided matches. Prints `@ nationA nationB winner seconds map personality powersA powersB` per match.
 */
import { it } from 'vitest';
import type { MapId, Personality } from '@shadow-front/shared-types';
import { NATION_IDS } from '@shadow-front/game-data';
import { World } from '@shadow-front/game-core';
import { AICommander } from './index';

const env = (name: string, fallback: string) => process.env[name] ?? fallback;
const MAPS: MapId[] = ['desert-storm', 'river-crossing', 'forest-warfare', 'coastal-front'];
const PERS: Personality[] = ['warlord', 'eagle', 'rush', 'fortress'];

it('nations against each other', () => {
  const [shard, of] = env('SHARD', '0/1').split('/').map(Number);
  const only = env('ONLY', NATION_IDS.join()).split(',');
  let n = 0;
  for (const seed of env('SEEDS', '1').split(',').map(Number))
    for (const a of NATION_IDS)
      for (const b of NATION_IDS) {
        if (a === b || (!only.includes(a) && !only.includes(b)) || n++ % of !== shard) continue;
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
        const max = 1200 * Number(env('MINUTES', '30'));
        while (w.tick < max && w.winningTeam === null) {
          for (const x of ais) x.update();
          w.step();
          for (const e of w.drainEvents()) if (e.type === 'power') used[e.player]++;
        }
        const won = w.winningTeam === null ? 'draw' : [a, b][w.winningTeam];
        console.log(`@ ${a} ${b} ${won} ${Math.round(w.tick / 20)} ${mapId} ${personality} ${used.join(' ')}`);
      }
}, 3_600_000);
