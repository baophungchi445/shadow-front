import { hypot } from '@shadow-front/game-data';
import type { BuildingTypeId, FactionId, MatchConfig, MatchSlot, PlayerId, UnitTypeId } from '@shadow-front/shared-types';
import { BALANCE, BUILDINGS, DEFAULT_UNIT_CAP } from '@shadow-front/game-data';
import type { Building, Unit } from './types';
import { footprint } from './front';
import type { World } from './world';

/*
 * Building blocks of the scripted campaign missions (v0.30 Vietnam, v0.32 USA, Russia and China).
 * These missions decide themselves when they are won or lost (`scripted`), and a `script` runs after every tick.
 */

export const SEC = 20;
export type Spot = { x: number; y: number };

export const dist = (a: Spot, b: Spot) => hypot(a.x - b.x, a.y - b.y);
export const foeOf = (w: World, pid: PlayerId) => w.players.find((p) => p.team !== w.players[pid].team)!.id;
export const pointHeld = (w: World, pid: PlayerId, name: string) => w.points.some((p) => p.name === name && p.team === w.players[pid].team);

/** True the first time it is asked for `key`. */
export function once(w: World, key: string): boolean {
  if (w.missionMarks.has(key)) return false;
  w.missionMarks.set(key, w.tick);
  return true;
}
export const count = (w: World, key: string) => w.missionMarks.get(key) ?? 0;
export const add = (w: World, key: string, n: number) => w.missionMarks.set(key, count(w, key) + n);

/** A radio message, shown once. */
export function say(w: World, text: string): void {
  if (once(w, `say:${text}`)) w.emit({ type: 'radio', text });
}

/** Puts a finished building on the free ground nearest to (x, y). */
export function build(w: World, pid: PlayerId, type: BuildingTypeId, x: number, y: number): Building {
  const d = { ...BUILDINGS[type], ...footprint(BUILDINGS[type], 0) };
  const free = (tx: number, ty: number) => {
    for (let j = ty - 1; j <= ty + d.h; j++)
      for (let i = tx - 1; i <= tx + d.w; i++) {
        const inside = i >= tx && i < tx + d.w && j >= ty && j < ty + d.h;
        if (!w.grid.inBounds(i, j)) return false;
        if (inside && (!w.grid.walkable(i, j) || w.map.tiles[w.grid.index(i, j)] === 'ore')) return false;
        // A way round every building.
        if (!inside && w.grid.occupantAt(i, j)) return false;
      }
    return !d.needsWater || w.shoreWater(tx, ty, d.w, d.h) >= BALANCE.shoreWaterTiles;
  };
  for (let r = 0; r < 16; r++)
    for (let ty = y - r; ty <= y + r; ty++)
      for (let tx = x - r; tx <= x + r; tx++)
        if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) === r && free(tx, ty)) return w.createBuilding(pid, type, tx, ty, true);
  throw new Error(`No room for ${type} at ${x},${y}`);
}

/** Creates troops around (x, y). `guard`: they stay there and an AI commander does not call them away. */
export function troops(w: World, pid: PlayerId, types: UnitTypeId[], at: Spot, guard = false): Unit[] {
  const spots = w.grid.spreadTiles(Math.floor(at.x), Math.floor(at.y), types.length);
  return types.map((type, i) => {
    const u = w.createUnit(pid, type, (spots[i]?.x ?? at.x) + 0.5, (spots[i]?.y ?? at.y) + 0.5);
    if (guard) {
      u.guard = true;
      w.issue({ type: 'hold', player: pid, units: [u.id] });
    }
    return u;
  });
}

export const many = (type: UnitTypeId, n: number) => Array<UnitTypeId>(n).fill(type);
export const march = (w: World, units: Unit[], to: Spot) => {
  if (units.length) w.issue({ type: 'move', player: units[0].owner, units: units.map((u) => u.id), x: to.x, y: to.y, attackMove: true });
};

/** Takes away the standard start of a player. */
export function clearStart(w: World, pid: PlayerId): void {
  for (const b of w.playerBuildings(pid)) w.removeBuilding(b);
  for (const u of w.playerUnits(pid)) w.retire(u);
}

/** Middle of a group. */
export function centre(units: Unit[]): Spot {
  return { x: units.reduce((s, u) => s + u.x, 0) / units.length, y: units.reduce((s, u) => s + u.y, 0) / units.length };
}

export const legion = (name: string, extra: Partial<MatchSlot> = {}): MatchSlot => ({
  kind: 'ai',
  name,
  faction: 'iron',
  team: 1,
  difficulty: 'normal',
  personality: 'warlord',
  ...extra,
});

export const config = (faction: FactionId, id: string, m: Omit<MatchConfig, 'seed' | 'slots' | 'mission'>, others: MatchSlot[]) => (name: string, seed: number): MatchConfig => ({
  mission: 'annihilation',
  unitCap: DEFAULT_UNIT_CAP,
  scripted: true,
  campaignMission: id,
  ...m,
  seed,
  slots: [{ kind: 'human', name, faction, team: 0 }, ...others],
});
