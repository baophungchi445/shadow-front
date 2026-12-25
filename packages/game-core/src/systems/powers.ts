import { AIRSTRIKE, BUILDINGS, POWERS, POWER_IDS, SCAN_TICKS, STRIKE_WEAPONS } from '@shadow-front/game-data';
import type { PlayerId, PowerId } from '@shadow-front/shared-types';
import type { Strike } from '../types';
import type { World } from '../world';
import { impact } from './combat';

/** Fraction 0..1 a power is charged. */
export function powerCharge(world: World, pid: PlayerId, id: PowerId): number {
  return Math.min(1, (world.players[pid].powers[id] ?? 0) / POWERS[id].cooldown);
}

/** Orders a power at (x, y). Returns an error message or null. */
export function usePower(world: World, pid: PlayerId, id: PowerId, x: number, y: number): string | null {
  const def = POWERS[id];
  const p = world.players[pid];
  if (!def) return 'Unknown power';
  if (!world.grid.inBounds(Math.floor(x), Math.floor(y))) return 'Bad target';
  if (!world.hasCompleted(pid, def.requires)) return `Requires ${BUILDINGS[def.requires].name}`;
  if (powerCharge(world, pid, id) < 1) return `${def.name} is not ready`;
  if (id !== 'recon-scan' && !world.fog.isExplored(p.team, Math.floor(x), Math.floor(y))) return 'Unexplored area';
  p.powers[id] = 0;
  if (id === 'recon-scan') {
    world.scans.push({ team: p.team, x, y, radius: def.radius, until: world.tick + SCAN_TICKS });
    world.updateFog();
  } else world.strikes.push(plan(world, pid, id, x, y));
  world.emit({ type: 'power', power: id, player: pid, x, y, inTicks: def.delay });
  return null;
}

function plan(world: World, pid: PlayerId, power: Strike['power'], x: number, y: number): Strike {
  // The planes and the missile come from the owner's base.
  const home = world.playerBuildings(pid).find((b) => b.type === POWERS[power].requires);
  const angle = home ? Math.atan2(y - home.y, x - home.x) : 0;
  const at = world.tick + POWERS[power].delay;
  const blasts: Strike['blasts'] = [];
  if (power === 'missile-strike') blasts.push({ x, y, tick: at });
  else
    for (let i = 0; i < AIRSTRIKE.bombs; i++) {
      const along = (i - (AIRSTRIKE.bombs - 1) / 2) * AIRSTRIKE.spacing;
      const side = ((i % 3) - 1) * 0.9 + (world.rng() - 0.5) * AIRSTRIKE.scatter;
      blasts.push({
        x: x + Math.cos(angle) * along - Math.sin(angle) * side,
        y: y + Math.sin(angle) * along + Math.cos(angle) * side,
        tick: at + i * AIRSTRIKE.interval,
      });
    }
  return {
    id: world.allocId(),
    power,
    owner: pid,
    team: world.players[pid].team,
    x,
    y,
    fromX: home?.x ?? x,
    fromY: home?.y ?? y,
    angle,
    start: world.tick,
    impact: at,
    blasts,
  };
}

/** Charges every power whose building stands, and lets the strikes under way hit. */
export function updatePowers(world: World): void {
  for (const p of world.players) {
    if (p.defeated || p.raider) continue;
    for (const id of POWER_IDS) {
      const def = POWERS[id];
      if (!world.hasCompleted(p.id, def.requires)) p.powers[id] = 0;
      else if (!def.needsPower || !world.isLowPower(p.id))
        p.powers[id] = Math.min(def.cooldown, (p.powers[id] ?? 0) + 1);
    }
  }
  if (world.scans.length) world.scans = world.scans.filter((s) => s.until > world.tick);
  if (!world.strikes.length) return;
  for (const s of world.strikes)
    for (const b of s.blasts)
      if (b.tick === world.tick) impact(world, s.owner, s.team, STRIKE_WEAPONS[s.power], 1, b.x, b.y, null, -1);
  // Kept a moment longer so the planes can be seen leaving.
  world.strikes = world.strikes.filter((s) => s.blasts[s.blasts.length - 1].tick + 60 > world.tick);
}
