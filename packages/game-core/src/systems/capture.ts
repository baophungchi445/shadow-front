import { atan2, hypot } from '@shadow-front/game-data';
import { BALANCE, FACTIONS } from '@shadow-front/game-data';
import type { PlayerId } from '@shadow-front/shared-types';
import type { Building, Entity, Unit } from '../types';
import type { World } from '../world';
import { clearPath, pathTo } from './movement';

/** Why `pid` cannot capture `target` right now, or null when it can. */
export function captureError(world: World, pid: PlayerId, target: Entity | undefined): string | null {
  if (!target || target.kind !== 'building') return 'Invalid target';
  if (!world.areEnemies(world.players[pid].team, target.team)) return 'Only enemy buildings can be captured';
  if (target.type === 'wall') return 'Walls cannot be captured';
  if (!target.complete) return 'Building under construction';
  if (target.passengers.length) return 'Clear the garrison first';
  if (target.type === 'headquarters' && target.hp > target.maxHp * BALANCE.captureHqHealth)
    return 'Damage the Headquarters below half first';
  return null;
}

/** The building changes hands as it stands; everything the old owner had running in it is lost. */
export function captureBuilding(world: World, b: Building, pid: PlayerId): void {
  const from = b.owner;
  const p = world.players[pid];
  world.players[from].stats.buildingsLost++;
  b.owner = pid;
  b.team = p.team;
  b.queue = [];
  b.unpaid = 0;
  b.paidIn = 0;
  b.queueProgress = 0;
  b.research = null;
  b.upgrading = null;
  b.unitUpgrade = null;
  b.repairing = false;
  b.targetId = null;
  b.burn = null;
  if (b.def.weapon) b.damageMul *= (FACTIONS[p.faction].modifiers.damage.defense ?? 1) / (FACTIONS[world.players[from].faction].modifiers.damage.defense ?? 1);
  world.emit({ type: 'captured', id: b.id, player: pid, from, x: b.x, y: b.y });
}

function giveUp(u: Unit): void {
  u.order = { type: 'idle' };
  u.anchorX = u.x;
  u.anchorY = u.y;
  clearPath(u);
}

/** Engineers with a `capture` order walk to the building, work on it for a few seconds and are used up. */
export function updateCapture(world: World): void {
  for (const u of world.units()) {
    const o = u.order;
    if (o.type !== 'capture' || world.isStunned(u)) continue;
    const b = world.get(o.target);
    if (!b || b.kind !== 'building' || captureError(world, u.owner, b)) {
      giveUp(u);
      continue;
    }
    const dx = Math.max(0, Math.abs(b.x - u.x) - b.w / 2);
    const dy = Math.max(0, Math.abs(b.y - u.y) - b.h / 2);
    if (hypot(dx, dy) > 1) {
      o.work = 0;
      if (!u.moving && world.tick - u.pathTick >= 15) pathTo(world, u, b.x, b.y);
      continue;
    }
    if (u.moving) clearPath(u);
    u.facing = atan2(b.y - u.y, b.x - u.x);
    u.lastFiredTick = world.tick;
    if (++o.work < BALANCE.captureTicks) continue;
    u.dead = true;
    u.hp = 0;
    world.entities.delete(u.id);
    captureBuilding(world, b, u.owner);
  }
}
