import type { TeamId } from '@shadow-front/shared-types';
import type { World } from '@shadow-front/game-core';
import { AICommander, teamCalls, type CommanderState, type TeamCall } from './commander';

/** All AI commanders of a match and what allies told each other. */
export interface SavedAIs {
  commanders: CommanderState[];
  attack: Map<TeamId, TeamCall>;
  help: Map<TeamId, TeamCall>;
}

/** State of the AI commanders; shares its objects with them (see `saveWorld`). */
export function saveAIs(world: World, ais: readonly AICommander[]): SavedAIs {
  return { commanders: ais.map((a) => a.save()), ...teamCalls(world) };
}

/** Rebuilds the AI commanders of a restored match from their state, which they take over (pass a copy). */
export function restoreAIs(world: World, s: SavedAIs): AICommander[] {
  const calls = teamCalls(world);
  s.attack.forEach((c, team) => calls.attack.set(team, c));
  s.help.forEach((c, team) => calls.help.set(team, c));
  return s.commanders.map((c) => {
    const ai = new AICommander(world, c.playerId);
    ai.load(c);
    return ai;
  });
}
