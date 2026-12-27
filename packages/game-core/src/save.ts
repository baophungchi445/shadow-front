import type { MatchConfig } from '@shadow-front/shared-types';
import { BUILDINGS, UNITS } from '@shadow-front/game-data';
import type { Entity } from './types';
import { canLand, newFlight } from './systems/flight';
import { World } from './world';

/**
 * Format of saved games. Raise it whenever the state of the World, the AI commanders or the controller changes shape:
 * saves of another version are refused instead of being loaded half-right.
 */
export const SAVE_VERSION = 1;

export type State = Record<string, unknown>;

/** Everything a match needs to carry on exactly where it was. */
export interface WorldState {
  rng: number;
  fields: State;
  grid: State;
  fog: State;
  spatial: State;
}

/** The data an object holds, without `skip` (parts that are saved separately or rebuilt). */
export function stateOf(o: object, skip: readonly string[] = []): State {
  return Object.fromEntries(Object.entries(o).filter(([k]) => !skip.includes(k)));
}

/**
 * State of a running match. It shares its objects with the match: copy it with `structuredClone` (which keeps
 * references between entities, maps and typed arrays) or store it at once, before the next tick.
 */
export function saveWorld(w: World): WorldState {
  return {
    rng: w.rng.save(),
    fields: stateOf(w, ['rng', 'grid', 'water', 'fog', 'spatial']),
    grid: stateOf(w.grid),
    fog: stateOf(w.fog),
    spatial: stateOf(w.spatial),
  };
}

/** Rebuilds a match from its state, which it takes over (pass a copy). */
export function restoreWorld(config: MatchConfig, s: WorldState): World {
  const w = new World(config);
  Object.assign(w, s.fields);
  Object.assign(w.grid, s.grid);
  Object.assign(w.fog, s.fog);
  Object.assign(w.spatial, s.spatial);
  w.rng.load(s.rng);
  for (const e of w.entities.values()) {
    relink(e);
    // Saves from before v0.29.
    if (e.kind === 'unit' && canLand(e.def)) e.flight ??= newFlight(1);
    if (e.kind === 'building') e.builder ??= w.players[e.owner].faction;
  }
  return w;
}

/** Points an entity (and whoever is inside) back at the game's own definitions. */
function relink(e: Entity): void {
  if (e.kind === 'unit') e.def = UNITS[e.type];
  else e.def = BUILDINGS[e.type];
  e.passengers.forEach(relink);
}
