import { describe, expect, it } from 'vitest';
import { World } from '@shadow-front/game-core';
import {
  FACTION_IDS,
  MAP_IDS,
  MAP_SIZES,
  PERSONALITIES,
  SURVIVAL,
  UNIT_CAP_OPTIONS,
  WEATHER_IDS,
  getMap,
} from '@shadow-front/game-data';
import type { Command, MatchStart, OnlineTurn } from '@shadow-front/shared-types';
import { AICommander } from './commander';
import { HASH_EVERY, TICKS_PER_TURN, applyTurn, onlineConfig, worldHash } from './online';
import * as options from '../../../apps/server/src/rooms/options';
import { MatchHost, TURN_MS } from '../../../apps/server/src/rooms/match';

const room: MatchStart['room'] = {
  settings: { ...options.DEFAULT_SETTINGS, mapSize: 64 },
  players: [
    { id: 'a', name: 'An', faction: 'vietnam', ready: true, team: 0, connected: true },
    { id: 'b', name: 'Binh', faction: 'usa', ready: true, team: 1, connected: true },
  ],
  bots: [
    { id: 'x', faction: 'russia', difficulty: 'hard', personality: 'rush', team: 0 },
    { id: 'y', faction: 'china', difficulty: 'hard', personality: 'eagle', team: 1 },
  ],
};

/** One player's machine. */
class Machine {
  readonly world: World;
  readonly ais: AICommander[];
  readonly hashes: number[] = [];
  readonly failed: string[] = [];
  constructor(seed: number) {
    this.world = new World(onlineConfig(room, seed));
    this.ais = this.world.players.filter((p) => p.isAI).map((p) => new AICommander(this.world, p.id));
  }
  play(turn: OnlineTurn): void {
    if (turn.n % HASH_EVERY === 0) this.hashes.push(worldHash(this.world));
    // As it comes out of the network.
    applyTurn(this.world, this.ais, JSON.parse(JSON.stringify(turn)) as OnlineTurn, (o, r) => {
      if (!r.ok) this.failed.push(`${o.type}: ${r.reason}`);
    });
    for (let i = 0; i < TICKS_PER_TURN; i++) {
      for (const a of this.ais) a.update();
      this.world.step();
      this.world.drainEvents();
    }
  }
}

describe('online matches', () => {
  it('offers what the game offers', () => {
    expect([...options.FACTIONS].sort()).toEqual([...FACTION_IDS].sort());
    expect([...options.MAPS].sort()).toEqual([...MAP_IDS].sort());
    expect([...options.PERSONALITIES].sort()).toEqual(Object.keys(PERSONALITIES).sort());
    expect(options.MAP_SIZES).toEqual([...MAP_SIZES]);
    expect(options.UNIT_CAPS).toEqual([...UNIT_CAP_OPTIONS]);
    expect(options.WEATHERS).toEqual(WEATHER_IDS);
    expect(options.WAVES).toEqual([...SURVIVAL.waveOptions]);
    for (const id of MAP_IDS) for (const size of MAP_SIZES) expect(getMap(id, 1, false, size).spawns.length).toBe(options.MAX_SLOTS);
  });

  it('builds every kind of match a room can be set to', () => {
    for (const mission of options.MISSIONS)
      for (const mapSize of options.MAP_SIZES) {
        const bots = room.bots.slice(0, options.slotsFor(mission) - room.players.length);
        const cfg = onlineConfig({ ...room, bots, settings: { ...room.settings, mission, mapSize, mapId: 'random', mapSea: true } }, 3);
        const w = new World(cfg);
        expect(w.map.width).toBe(mapSize);
        expect(w.players.filter((p) => !p.isAI).map((p) => p.name)).toEqual(['An', 'Binh']);
        expect(new Set(w.players.map((p) => p.color)).size).toBe(w.players.length);
      }
  });

  it('comes out the same on every machine, also after a lost connection', () => {
    const host = new MatchHost('m', 77, ['a', 'b'], 0);
    host.setLoaded(0);
    host.setLoaded(1);
    const a = new Machine(host.seed);
    const b = new Machine(host.seed);
    const turns = 3000;
    const say = (seat: number, ...orders: Record<string, unknown>[]) => host.give(seat, orders, host.count * TURN_MS);
    for (let t = 0; t < turns; t++) {
      // The players look at their own world and send what they want.
      if (t % 20 === 0)
        for (const [seat, m] of [a, b].entries()) {
          const w = m.world;
          const mine = w.playerUnits(seat).map((u) => u.id);
          const foe = w.players[1 - seat];
          const at = w.playerBuildings(foe.id)[0];
          const hq = w.playerBuildings(seat).find((x) => x.type === 'headquarters');
          if (mine.length && at) say(seat, { type: 'move', units: mine, x: at.x, y: at.y, attackMove: true, formation: 'wedge' });
          for (const [i, type] of (['power-plant', 'barracks', 'extractor'] as const).entries())
            if (hq) say(seat, { type: 'build', building: type, tx: hq.tx + (seat ? -5 : 5), ty: hq.ty + (i - 1) * 4 });
          for (const p of w.playerBuildings(seat).filter((x) => x.type === 'barracks'))
            say(seat, { type: 'produce', producer: p.id, unit: 'rifleman', wait: true });
          // Nonsense fails the same way everywhere.
          say(seat, { type: 'attack' }, { type: 'build', building: 'constructor', tx: 1, ty: 1 }, { type: 'move', units: mine });
        }
      // B is away for a while and the computer plays for them.
      if (t === 1500) host.setAi(1, true);
      if (t === 2200) host.setAi(1, false);
      for (const turn of host.run([0, 1], t * TURN_MS)) {
        a.play(turn);
        b.play(turn);
      }
    }
    expect(a.world.tick).toBe(turns * TICKS_PER_TURN);
    expect(b.hashes).toEqual(a.hashes);
    expect(new Set(a.hashes).size).toBe(a.hashes.length);
    expect(a.failed).toEqual(b.failed);
    expect(a.failed).toContain('attack: Invalid order');
    expect(a.world.players[0].stats.unitsBuilt).toBeGreaterThan(5);
    expect(a.world.players[1].isAI).toBe(false);
    // C joins late with nothing but the seed and the turns that had orders.
    const c = new Machine(host.seed);
    const known = new Map(host.turns.map((x) => [x.n, x]));
    for (let n = 0; n < host.count; n++) c.play(known.get(n) ?? { n, orders: [] });
    expect(c.hashes).toEqual(a.hashes);
    expect(worldHash(c.world)).toBe(worldHash(a.world));
  }, 60_000);

  it('gives up on a surrender', () => {
    const m = new Machine(5);
    m.play({ n: 0, orders: [{ type: 'surrender', player: 1 }, { type: 'move' } as unknown as Command] });
    for (let n = 1; n < 20; n++) m.play({ n, orders: [] });
    expect(m.world.players[1].defeated).toBe(true);
    expect(m.world.players[0].defeated).toBe(false);
  });
});
