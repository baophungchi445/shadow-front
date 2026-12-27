/**
 * How long matches between Hard commanders last on each map size (v0.30). Environment: SIZES=96,128 SEEDS=1,2 TRUCKS=1
 * PLAYERS=4,2 MAPS=desert-storm limit what is played. Prints one line per match; run with `sim siege`.
 */
import { it } from 'vitest';
import type { MapId, Personality } from '@shadow-front/shared-types';
import { World } from '@shadow-front/game-core';
import { AICommander } from './index';

const list = (name: string, fallback: string) => (process.env[name] ?? fallback).split(',');
const MAX_TICKS = 1200 * 30;
const PERS: Personality[] = ['warlord', 'rush', 'eagle', 'fortress'];
const FACTIONS = ['western', 'eastern', 'western', 'eastern'] as const;

it('length of matches by map size', () => {
  const rows: string[] = [];
  for (const size of list('SIZES', '64,96,128').map(Number)) {
    let ended = 0;
    let total = 0;
    let minutes = 0;
    for (const n of list('PLAYERS', '4,2').map(Number))
      for (const mapId of list('MAPS', 'desert-storm,river-crossing,coastal-front,forest-warfare') as MapId[])
        for (const seed of list('SEEDS', '1').map(Number)) {
          const w = new World({
            mapId,
            mapSize: size,
            mission: 'annihilation',
            startingCredits: 5000,
            seed,
            unitCap: 150,
            oreTrucks: !!process.env.TRUCKS,
            slots: Array.from({ length: n }, (_, i) => ({
              kind: 'ai' as const,
              name: `P${i}`,
              faction: FACTIONS[i],
              team: i,
              difficulty: 'hard' as const,
              personality: PERS[(i + seed - 1) % 4],
            })),
          });
          const ais = w.players.map((p) => new AICommander(w, p.id));
          const out: string[] = [];
          const attacks = ais.map(() => 0);
          const last = ais.map(() => 0);
          const t0 = performance.now();
          while (w.tick < MAX_TICKS && w.winningTeam === null) {
            ais.forEach((a, i) => {
              a.update();
              const at = (a as unknown as { lastAttackTick: number }).lastAttackTick;
              if (at !== last[i]) attacks[i]++;
              last[i] = at;
            });
            w.step();
            w.drainEvents();
            for (const p of w.players)
              if (p.defeated && !out.some((o) => o.startsWith(p.name))) out.push(`${p.name}@${(w.tick / 1200).toFixed(1)}`);
          }
          total++;
          minutes += w.tick / 1200;
          if (w.winningTeam !== null) ended++;
          rows.push(
            `${size} ${n}p ${mapId} s${seed} ${(w.tick / 1200).toFixed(1)}min winner=${w.winningTeam} out=[${out.join(' ')}] ` +
              w.players
                .map(
                  (p, i) =>
                    `${p.personality}: att${attacks[i]} army${w.playerUnits(p.id).length} $${Math.round(p.credits)} bl${p.stats.buildingsLost} ul${p.stats.unitsLost}`,
                )
                .join(' | ') +
              ` ${((performance.now() - t0) / w.tick).toFixed(2)}ms/tick`,
          );
        }
    rows.push(`== ${size}: ${ended}/${total} decided within 30 min, average ${(minutes / total).toFixed(1)} min`);
  }
  console.log('\n' + rows.join('\n'));
}, 1_800_000);
