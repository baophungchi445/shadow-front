import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { EMPTY_ROOM, LOBBY_GRACE, LobbyError, MATCH_GRACE, RoomsService } from './rooms.service';

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof LobbyError ? e.code : 'OTHER';
  }
  return 'NONE';
};

describe('RoomsService', () => {
  it('creates, joins, syncs and migrates host', () => {
    const s = new RoomsService();
    const room = s.create('a', { name: 'Ops', playerName: 'Alpha' });
    expect(s.list()).toHaveLength(1);
    s.join('b', { roomId: room.id, playerName: 'Bravo' });
    expect(s.get(room.id).players.map((p) => p.name)).toEqual(['Alpha', 'Bravo']);
    s.leave('a');
    expect(s.get(room.id).hostId).toBe('b');
    s.leave('b');
    expect(s.count()).toBe(0);
  });

  it('enforces host permissions, passwords, capacity and payload validation', () => {
    const s = new RoomsService();
    const room = s.create('a', { name: 'Private', playerName: 'A', isPrivate: true, password: 'pw' });
    expect(s.list()).toHaveLength(0);
    expect(code(() => s.join('b', { roomId: room.id, playerName: 'B', password: 'x' }))).toBe('BAD_PASSWORD');
    s.join('b', { roomId: room.id, playerName: 'B', password: 'pw' });
    expect(code(() => s.addBot('b', {}))).toBe('NOT_HOST');
    expect(code(() => s.setFaction('b', 'martians'))).toBe('INVALID_PAYLOAD');
    s.addBot('a', { faction: 'iron', difficulty: 'hard', personality: 'fortress' });
    s.addBot('a', {});
    expect(code(() => s.addBot('a', {}))).toBe('ROOM_FULL');
    expect(code(() => s.create('c', { name: '', playerName: 'C' }))).toBe('INVALID_PAYLOAD');
  });

  it('starts only when everyone is ready and an enemy team exists', () => {
    const s = new RoomsService();
    const room = s.create('a', { name: 'R', playerName: 'A' });
    s.join('b', { roomId: room.id, playerName: 'B' });
    expect(code(() => s.start('a', 0))).toBe('NOT_ALL_READY');
    s.setReady('b', true);
    expect(code(() => s.start('a', 0))).toBe('NO_ENEMY');
    s.addBot('a', { team: 1 });
    expect(s.start('a', 0).status).toBe('in-match');
  });

  it('lets only the host choose the map and its size, and asks everyone again', () => {
    const s = new RoomsService();
    const room = s.create('a', { name: 'R', playerName: 'A', faction: 'vietnam' });
    expect(room.settings.mapSize).toBe(96);
    s.join('b', { roomId: room.id.toLowerCase(), playerName: 'B' });
    s.setReady('b', true);
    expect(code(() => s.updateSettings('b', { mapSize: 128 }))).toBe('NOT_HOST');
    for (const bad of [{ mapSize: 512 }, { mapId: 'custom' }, { mission: 'tutorial' }, { weather: 'hail' }, { oreTrucks: 1 }])
      expect(code(() => s.updateSettings('a', bad))).toBe('INVALID_PAYLOAD');
    s.updateSettings('a', { mapSize: 128, mapId: 'random', mapSeed: 7, mapSea: true, maxPlayers: 99 });
    expect(room.settings).toMatchObject({ mapSize: 128, mapId: 'random', mapSeed: 7, mapSea: true, maxPlayers: 4 });
    expect(room.players.map((p) => p.ready)).toEqual([false, false]);
    // Survival keeps a corner of the map free for the waves.
    s.addBot('a', {});
    s.addBot('a', {});
    expect(code(() => s.updateSettings('a', { mission: 'survival' }))).toBe('TOO_MANY_FOR_MAP');
    s.removeBot('a', room.bots[0].id);
    expect(s.updateSettings('a', { mission: 'survival' }).settings.maxPlayers).toBe(3);
    s.updateBot('a', { botId: room.bots[0].id, faction: 'usa', team: 9 });
    expect(room.bots[0]).toMatchObject({ faction: 'usa', team: 1 });
  });

  it('keeps the place of a lost player for a while', () => {
    const s = new RoomsService();
    const room = s.create('a', { name: 'R', playerName: 'A' });
    s.join('b', { roomId: room.id, playerName: 'B' });
    s.disconnect('a', 1000);
    s.sweep(1000 + LOBBY_GRACE);
    expect(room.players).toHaveLength(2);
    expect(s.reconnect('a')).toBe(room);
    s.disconnect('a', 100_000);
    s.sweep(100_001 + LOBBY_GRACE);
    expect(room.players.map((p) => p.id)).toEqual(['b']);
    expect(room.hostId).toBe('b');
    s.join('c', { roomId: room.id, playerName: 'C' });
    s.kick('b', 'c');
    expect(room.players).toHaveLength(1);
    expect(s.roomOf('c')).toBeNull();
  });

  const running = () => {
    const s = new RoomsService();
    const room = s.create('a', { name: 'R', playerName: 'A' });
    s.join('b', { roomId: room.id, playerName: 'B' });
    s.setTeam('b', 1);
    s.setReady('b', true);
    s.start('a', 0);
    const m = s.matchOf('a')!.match;
    m.setLoaded(0);
    m.setLoaded(1);
    return { s, room, m };
  };

  it('hands out the turns of a match and fills the seat of a lost player', () => {
    const { s, room, m } = running();
    expect(code(() => s.updateSettings('a', { mapSize: 64 }))).toBe('IN_MATCH');
    expect(code(() => s.join('c', { roomId: room.id, playerName: 'C' }))).toBe('IN_MATCH');
    expect(s.sweep(0)[0].turns).toEqual([{ n: 0, orders: [] }]);
    m.give(1, [{ type: 'stop', player: 0, units: [1] }], 50);
    expect(s.sweep(50)).toEqual([]);
    // Nobody can give orders in the name of someone else.
    expect(s.sweep(100)[0].turns).toEqual([{ n: 1, orders: [{ type: 'stop', player: 1, units: [1] }] }]);
    s.disconnect('b', 200);
    s.sweep(300);
    expect(m.turns).toHaveLength(1);
    s.sweep(300 + MATCH_GRACE);
    expect(m.turns[1].orders).toEqual([{ type: 'seat', player: 1, ai: true }]);
    s.reconnect('b');
    const start = s.matchStart('b')!;
    expect(start).toMatchObject({ seat: 1, count: m.count });
    s.sweep(500 + MATCH_GRACE);
    expect(m.turns[2].orders).toEqual([{ type: 'seat', player: 1, ai: false }]);
    // Leaving for good: the computer plays on.
    s.leave('b');
    s.sweep(700 + MATCH_GRACE);
    expect(m.turns[3].orders).toEqual([{ type: 'seat', player: 1, ai: true }]);
    m.setOver(0, 11_000);
    expect(s.sweep(11_000)[0].changed).toBe(true);
    expect(room.status).toBe('lobby');
    expect(s.matchStart('a')).toBeNull();
  });

  it('passes on what players say, to everyone or to their team', () => {
    const s = new RoomsService();
    const room = s.create('a', { name: 'R', playerName: 'A' });
    for (const id of ['b', 'c']) s.join(id, { roomId: room.id, playerName: id.toUpperCase() });
    s.setTeam('c', 1);
    expect(s.chat('a', { text: '  xin\n\u202E chào ' }, 0)).toEqual({ to: ['a', 'b', 'c'], line: { from: 'a', name: 'A', text: 'xin chào', team: false, seat: null } });
    expect(s.chat('a', { text: 'x'.repeat(500), team: true }, 0)).toMatchObject({ to: ['a', 'b'], line: { team: true, text: 'x'.repeat(200) } });
    for (const text of ['', '  ', 5, null, undefined]) expect(s.chat('a', { text }, 0)).toBeNull();
    expect(s.chat('nobody', { text: 'hi' }, 0)).toBeNull();
    // Marks only exist in a match, and only the team sees them.
    expect(s.mark('a', { x: 1, y: 2, kind: 'attack' }, 0)).toBeNull();
    for (const id of ['b', 'c']) s.setReady(id, true);
    s.start('a', 0);
    expect(s.mark('b', { x: 1.5, y: 2, kind: 'attack' }, 0)).toEqual({ to: ['a', 'b'], mark: { seat: 1, x: 1.5, y: 2, kind: 'attack' } });
    for (const bad of [{ x: NaN, y: 1, kind: 'look' }, { x: 1, y: 999, kind: 'look' }, { x: 1, y: 1, kind: 'party' }]) expect(s.mark('b', bad, 0)).toBeNull();
    // Not faster than anyone can read.
    let n = 0;
    for (let i = 0; i < 50; i++) if (s.chat('c', { text: 'spam' }, 100)) n++;
    expect(n).toBe(10);
    expect(s.chat('c', { text: 'sorry' }, 6000)).not.toBeNull();
  });

  it('waits while nobody is there and closes an empty room', () => {
    const { s, m } = running();
    s.sweep(0);
    s.disconnect('a', 100);
    s.disconnect('b', 100);
    s.sweep(60_000);
    expect(m.count).toBe(1);
    s.reconnect('a');
    expect(s.sweep(60_050)[0].turns).toHaveLength(1);
    s.disconnect('a', 61_000);
    s.sweep(61_001 + EMPTY_ROOM);
    expect(s.count()).toBe(0);
  });
});
