import { hypot } from '@shadow-front/game-data';
import { BALANCE } from '@shadow-front/game-data';
import type { MapDef, PlayerId } from '@shadow-front/shared-types';
import type { Unit } from '../types';
import type { World } from '../world';
import { orderStop } from './movement';

/** v0.30: a road over water. Destroyed, its tiles are water until somebody repairs it. */
export interface Bridge {
  id: number;
  /** Tile indices of the part over the water. */
  tiles: number[];
  /** Tile rectangle around it, and the direction the road runs in. */
  tx: number;
  ty: number;
  w: number;
  h: number;
  along: 'x' | 'y';
  hp: number;
  maxHp: number;
  down: boolean;
  /** Who pays for the repair under way. */
  repair: PlayerId | null;
}

/** Widest road that still counts as a bridge (tiles). */
const MAX_WIDTH = 6;

/** Every place where a road runs over water: road tiles with water on both sides. */
export function findBridges(map: MapDef): Bridge[] {
  const { width: W, height: H, tiles } = map;
  const kind = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? null : tiles[y * W + x]);
  const flanked = (x: number, y: number, dx: number, dy: number) =>
    [1, -1].every((s) => {
      for (let d = 1; d <= MAX_WIDTH; d++) {
        const k = kind(x + dx * d * s, y + dy * d * s);
        if (k !== 'road') return k === 'water';
      }
      return false;
    });
  const out: Bridge[] = [];
  const done = new Set<number>();
  for (const along of ['y', 'x'] as const) {
    const [dx, dy] = along === 'y' ? [1, 0] : [0, 1];
    const part = (x: number, y: number) => kind(x, y) === 'road' && !done.has(y * W + x) && flanked(x, y, dx, dy);
    for (let i = 0; i < tiles.length; i++) {
      if (!part(i % W, Math.floor(i / W))) continue;
      const found = [i];
      done.add(i);
      for (const j of found)
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x = (j % W) + a;
          const y = Math.floor(j / W) + b;
          if (!part(x, y)) continue;
          done.add(y * W + x);
          found.push(y * W + x);
        }
      // One tile of a wider road between the corners of two ponds is no bridge.
      if (found.length === 1 && [1, -1].some((s) => kind((i % W) + dx * s, Math.floor(i / W) + dy * s) === 'road')) continue;
      const xs = found.map((j) => j % W);
      const ys = found.map((j) => Math.floor(j / W));
      const tx = Math.min(...xs);
      const ty = Math.min(...ys);
      out.push({
        id: out.length,
        tiles: found.sort((a, b) => a - b),
        tx,
        ty,
        w: Math.max(...xs) - tx + 1,
        h: Math.max(...ys) - ty + 1,
        along,
        hp: BALANCE.bridgeHp,
        maxHp: BALANCE.bridgeHp,
        down: false,
        repair: null,
      });
    }
  }
  return out;
}

/** Distance from a point to the bridge (0 = on it). */
export function bridgeDistance(b: Bridge, x: number, y: number): number {
  return hypot(Math.max(b.tx - x, 0, x - b.tx - b.w), Math.max(b.ty - y, 0, y - b.ty - b.h));
}

/** The nearest bridge within `reach` tiles of the point. */
export function bridgeAt(world: World, x: number, y: number, reach = 0.6): Bridge | null {
  let best: Bridge | null = null;
  let bestD = reach;
  for (const b of world.bridges) {
    const d = bridgeDistance(b, x, y);
    if (d <= bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function bridgeVisible(world: World, team: number, b: Bridge): boolean {
  const W = world.map.width;
  return b.tiles.some((i) => world.fog.isVisible(team, (i % W) + 0.5, Math.floor(i / W) + 0.5));
}

function setTiles(world: World, b: Bridge, kind: 'water' | 'road'): void {
  const W = world.map.width;
  for (const i of b.tiles) {
    const was = world.map.tiles[i];
    world.map.tiles[i] = kind;
    world.grid.setTerrain(i % W, Math.floor(i / W), kind);
    world.emit({ type: 'terrainDestroyed', tx: i % W, ty: Math.floor(i / W), was, kind });
  }
  world.terrainVersion++;
}

function unitsOn(world: World, b: Bridge): Unit[] {
  const on = new Set(b.tiles);
  return world.units().filter((u) => !u.dead && !u.air && on.has(world.grid.index(Math.floor(u.x), Math.floor(u.y))));
}

/** An explosion aimed at the ground at (x, y). */
export function damageBridges(world: World, x: number, y: number, radius: number, amount: number, by: PlayerId): void {
  for (const b of world.bridges) {
    if (b.down || bridgeDistance(b, x, y) > Math.max(0.4, radius)) continue;
    b.hp -= amount;
    if (b.hp > 0) continue;
    b.hp = 0;
    b.down = true;
    b.repair = null;
    // Everything on it falls into the river.
    for (const u of unitsOn(world, b)) {
      if (world.areEnemies(world.players[by].team, u.team)) world.damage(u, u.maxHp * 100, by);
      else world.destroy(u);
    }
    setTiles(world, b, 'water');
    world.emit({ type: 'bridge', id: b.id, x: b.tx + b.w / 2, y: b.ty + b.h / 2, down: true });
    // Mission accomplished: nobody keeps shelling the water.
    orderStop(world.units().filter((u) => !u.air && u.order.type === 'attackGround' && bridgeDistance(b, u.order.x, u.order.y) < 1));
  }
}

/** Repairs `hp` of the bridge; a destroyed one can be crossed again once it is complete. */
export function mendBridge(world: World, b: Bridge, hp: number): void {
  b.hp = Math.min(b.maxHp, b.hp + hp);
  if (b.hp < b.maxHp) return;
  if (b.down) {
    // A ship below: wait until it is through.
    if (unitsOn(world, b).length) return;
    b.down = false;
    setTiles(world, b, 'road');
    world.emit({ type: 'bridge', id: b.id, x: b.tx + b.w / 2, y: b.ty + b.h / 2, down: false });
  }
  b.repair = null;
}

/** Why `pid` cannot have the bridge repaired right now, or null when it can. */
export function bridgeRepairError(world: World, pid: PlayerId, b: Bridge | undefined): string | null {
  if (!b) return 'Invalid target';
  if (b.hp >= b.maxHp && !b.down) return 'The bridge is not damaged';
  if (!bridgeVisible(world, world.players[pid].team, b)) return 'Target not visible';
  if (b.repair !== null && b.repair !== pid) return 'Somebody else is repairing this bridge';
  return null;
}

/** Repairs paid for with credits. */
export function updateBridges(world: World): void {
  for (const b of world.bridges) {
    if (b.repair === null) continue;
    const p = world.players[b.repair];
    if (p.defeated) {
      b.repair = null;
      continue;
    }
    const cost = b.hp < b.maxHp ? (BALANCE.bridgeRepairRate / b.maxHp) * BALANCE.bridgeRepairCost : 0;
    if (p.credits < cost) continue;
    p.credits -= cost;
    mendBridge(world, b, BALANCE.bridgeRepairRate);
  }
}
