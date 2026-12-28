import type {
  AiTactic,
  PlayStyle,
  Formation,
  BuildingTypeId,
  Command,
  CommandResult,
  EntityId,
  GameEvent,
  ResearchId,
  MatchConfig,
  MapMark,
  MarkKind,
  PlayerId,
  PowerId,
  UnitTypeId,
} from '@shadow-front/shared-types';
import { ABILITIES, BUILDABLE, BUILDINGS, POWERS, RESEARCH, TICK_MS, TICK_RATE, UNIT_IDS, UNITS } from '@shadow-front/game-data';
import { canEscort, bridgeAt,
  TutorialTracker,
  type World,
  abilityWait, needsRearm,
  wounded,
  powerCharge,
  powerLevel,
  type Strike,
  getMission,
  SPECTATOR,
  type MissionDef,
  footprint,
  restoreWorld,
  saveWorld,
  ownWallAt,
  planWall,
  type Tile,
  type WorldState,
  missionTracker,
  type Building,
  type Entity,
  type MatchSummary,
  type ObjectiveTracker,
  type Unit,
} from '@shadow-front/game-core';
import {
  type AICommander,
  CHECK_EVERY,
  HASH_EVERY,
  TICKS_PER_TURN,
  Playback,
  Recorder,
  applyOrder,
  applyTurn,
  playTick,
  startMatch,
  type ReplayLog,
  restoreAIs,
  saveAIs,
  worldHash,
  type SavedAIs,
} from '@shadow-front/game-ai';
import { FORMATIONS, FORMATION_NAMES } from './formations';
import { engineOf, Sfx, type EngineKind, type Hearing } from './audio';
import { Voices, type Said } from './voice';
import type { OnlineMatch } from './online';

export type CommandMode = 'none' | 'attackMove' | 'repair' | 'sell' | 'forceFire' | 'patrol' | 'smoke' | 'power' | 'ability' | 'mark';

/** v0.31: colours and words of the places players show each other. */
export const MARKS: Record<MarkKind, { color: number; icon: string; text: string; button: string }> = {
  attack: { color: 0xff5a4a, icon: '⚔', text: 'attack here!', button: 'Show the team where to attack' },
  help: { color: 0x6fc3ff, icon: '🛡', text: 'help me here!', button: 'Ask the team for help at a place' },
  look: { color: 0xffd04a, icon: '👁', text: 'look here', button: 'Show the team a place' },
};
/** How long a mark stays (ms). */
export const MARK_MS = 8000;

export const GAME_SPEEDS = [0.5, 1, 2, 3] as const;
/** v0.32: while watching a replay. */
export const REPLAY_SPEEDS = [0.5, 1, 2, 4, 8, 16] as const;

/** Veterancy rank names (index = rank). */
export const RANK_NAMES = ['Recruit', 'Veteran', 'Elite', 'Heroic'] as const;

/** A recent "under attack" location, shown as a minimap ping. */
export interface AttackAlert {
  x: number;
  y: number;
  /** performance.now() when raised. */
  time: number;
  building: boolean;
}

export interface MatchResult {
  victory: boolean;
  durationSec: number;
  mapName: string;
  mission: World['mission'];
  /** v0.30: why a campaign mission was lost. */
  failure?: string | null;
  /** Campaign mission id, if this was a campaign mission. */
  campaignMission: string | null;
  /** v0.30: played with others over the network. */
  online: boolean;
  /** Survival only: waves that entered the map / total waves. */
  waves: { reached: number; total: number } | null;
  /** Facts for the offline profile (campaign completion is filled in by the app store). */
  summary: Omit<MatchSummary, 'campaignComplete'>;
  players: {
    name: string;
    faction: string;
    team: number;
    isAI: boolean;
    raider: boolean;
    color: number;
    defeated: boolean;
    stats: World['players'][number]['stats'];
  }[];
  /** v0.17: tactic changes of enemy AI commanders, in order (`remembered`: prepared from earlier matches). */
  adaptations: { name: string; tactic: AiTactic; sec: number; remembered?: boolean }[];
  /**
   * v0.17.2: the player's play styles noticed by enemy AI commanders this match (any difficulty); null when no
   * enemy AI commander played (survival, tutorial, no AI) — the offline memory then stays as it was.
   */
  detectedStyles: PlayStyle[] | null;
}

/** v0.17: what an enemy commander's tactic change means, as told to the player. */
export const AI_TACTIC_TEXT: Record<AiTactic, string> = {
  patience: 'gathering a bigger army after a failed attack',
  'switch-target': 'attacking somewhere else',
  press: 'pressing the attack after a success',
  'anti-rush': 'fortifying against your early attacks',
  siege: 'bringing long-range siege weapons against your defenses',
  'anti-air': 'building anti-air against your aircraft',
  'anti-naval': 'building submarines against your fleet',
};

/** Enemy building as last seen: stays on the map (frozen) until its area is scouted again. */
export interface LastSeen {
  b: Building;
  progress: number;
  complete: boolean;
  turret: number;
}

/** A running match as stored in a saved game. */
export interface MatchState {
  world: WorldState;
  ais: SavedAIs;
  /** The player's side of it: control groups, objectives, what was scouted, where the camera is. */
  player: {
    groups: Map<number, EntityId[]>;
    objectives: boolean[] | null;
    heroic: boolean;
    adaptations: MatchResult['adaptations'];
    scouted: Map<EntityId, LastSeen>;
    camera: { x: number; y: number } | null;
    speed: number;
  };
  /** v0.32: the match so far, for its replay (missing in older saves: they have none). */
  replay?: ReplayLog | null;
}

/** v0.32: a replay as the page showing it keeps it, across the controllers made by jumping back. */
export interface ReplaySource {
  log: ReplayLog;
  /** The match at certain ticks, collected while watching, to jump back to. */
  snapshots: Map<number, MatchState>;
}

type Listener<T> = (payload: T) => void;

/** Tiny typed event emitter used between the controller, Phaser scene and React HUD. */
class Emitter<Events extends object> {
  private map = new Map<keyof Events, Set<Listener<never>>>();
  on<K extends keyof Events>(k: K, fn: Listener<Events[K]>): () => void {
    let s = this.map.get(k);
    if (!s) {
      s = new Set();
      this.map.set(k, s);
    }
    s.add(fn as Listener<never>);
    return () => s.delete(fn as Listener<never>);
  }
  emit<K extends keyof Events>(k: K, payload: Events[K]): void {
    this.map.get(k)?.forEach((fn) => (fn as Listener<Events[K]>)(payload));
  }
  clear(): void {
    this.map.clear();
  }
}

export interface ControllerEvents {
  message: { text: string; tone: 'info' | 'warn' | 'alert' };
  centerCamera: { x: number; y: number };
  /** Units were sent to a point of the map (the camera may follow). */
  moveOrder: { x: number; y: number };
  gameOver: MatchResult;
}

/**
 * Owns the simulation for an offline skirmish: World + AI commanders + the local player's
 * selection and command state. Rendering (Phaser) and UI (React) only talk to this object.
 */
/** Orders the units answer to. */
const ANSWERS: Partial<Record<Command['type'], Said>> = {
  move: 'move',
  patrol: 'move',
  retreat: 'move',
  load: 'move',
  capture: 'move',
  deploy: 'move',
  attack: 'attack',
  attackGround: 'attack',
  ability: 'attack',
};

export class GameController {
  readonly world: World;
  readonly ais: AICommander[];
  /** Enemy buildings the player has seen, as they were then (kept by the renderer in use). */
  readonly scouted: Map<EntityId, LastSeen> = new Map();
  /** Point the camera looks at, written by the renderer. */
  cameraAt: { x: number; y: number } | null = null;
  /** Slot of the player at this machine (in a replay: of the one who recorded it). */
  readonly seat: PlayerId;
  /** The player whose side is shown; differs from `seat` only in a replay. */
  humanId: PlayerId;
  /** v0.32: replay without fog of war. */
  private seesAll = false;
  private readonly recorder: Recorder | null = null;
  readonly playback: Playback | null = null;
  /** Tick a replay is hurrying to. */
  seekTo: number | null = null;
  /** The replay has reached its end. */
  ended = false;
  readonly events = new Emitter<ControllerEvents>();
  selection = new Set<EntityId>();
  private placingType: BuildingTypeId | null = null;
  /** First end of the wall being drawn; the second click (or letting go after a drag) builds up to there. */
  wallStart: Tile | null = null;
  /** The mouse button that set the first end is still down. */
  private wallDrag = false;
  /** Sections the wall under the pointer would add, for the console. */
  wallCount = 0;
  /** Front side of the building being placed (0..3, see Building.facing); rotated with the Retreat key. */
  placingFacing = 0;
  commandMode: CommandMode = 'none';
  /** Commander power being aimed (with `commandMode` 'power'). */
  aiming: PowerId | null = null;
  /** The command tree panel is open. */
  treeOpen = false;
  /** Unit type whose special ability is being aimed (command mode 'ability'). */
  aimingUnit: UnitTypeId | null = null;
  /** Formation for group move orders (mirrors Settings.formation). */
  formation: Formation = 'spread';
  /** Called when the formation changes in game (hotkey / buttons) so the setting is saved. */
  onFormation: ((f: Formation) => void) | null = null;
  private halted = false;
  /** Called before every simulation tick (the 3D renderer remembers projectile positions for smooth motion). */
  beforeTick: (() => void) | null = null;
  /** Simulation speed multiplier (offline only). */
  speed = 1;
  readonly sfx = new Sfx();
  readonly voices = new Voices();
  private engineTime = 0;
  /** Recent attack alerts (newest last). */
  alerts: AttackAlert[] = [];
  private lastJumpedAlert = -1;
  /** v0.31: places shown by the players of the team (newest last). */
  marks: (MapMark & { time: number })[] = [];
  /** Kind of the mark being placed (command mode 'mark'); null = by what lies there. */
  markKind: MarkKind | null = null;
  /** Camera footprint in world coordinates (4 corners), written by the scene for the minimap. */
  cameraView: { x: number; y: number }[] = [];
  /** Events produced since the renderer last consumed them. */
  private renderEvents: GameEvent[] = [];
  private accumulator = 0;
  private groups = new Map<number, EntityId[]>();
  private finished = false;
  /** A unit of ours reached the Heroic rank during this match. */
  private heroic = false;
  /** v0.17: enemy AI tactic changes seen this match. */
  private adaptations: { name: string; tactic: AiTactic; sec: number; remembered?: boolean }[] = [];
  /** Objectives shown in the HUD (tutorial and campaign missions only). */
  readonly objectives: ObjectiveTracker | null;
  /** The campaign mission being played. */
  readonly campaign: MissionDef | null;
  /** Why the mission was lost. */
  private failure: string | null = null;
  /** Title shown above the objectives. */
  readonly objectivesTitle: string;

  /** Starts a match, or carries on with a saved one. */
  constructor(
    readonly config: MatchConfig,
    saved?: MatchState | null,
    /** v0.30: the network side of an online match. */
    readonly net: OnlineMatch | null = null,
    /** v0.32: the match is not played but watched. */
    readonly replay: ReplaySource | null = null,
  ) {
    // React may build the controller twice from the same state.
    const s = saved ? structuredClone(saved) : null;
    this.seat =
      replay?.log.seat ??
      net?.seat ??
      Math.max(
        0,
        config.slots.findIndex((s) => s.kind === 'human'),
      );
    this.humanId = this.seat;
    if (s) {
      this.world = restoreWorld(config, s.world);
      this.ais = restoreAIs(this.world, s.ais);
    } else ({ world: this.world, ais: this.ais } = startMatch(config, this.seat));
    if (replay) this.playback = new Playback(replay.log, this.world.tick);
    // A match saved by an older version has no beginning to show.
    else if (!s || s.replay) this.recorder = new Recorder(config, this.seat, s?.replay ?? undefined);
    const mission = getMission(config.campaignMission);
    this.campaign = mission ?? null;
    this.objectives = mission
      ? missionTracker(mission)
      : config.mission === 'tutorial'
        ? new TutorialTracker()
        : null;
    // It asks for selections and camera moves, which are not part of a replay.
    if (replay && config.mission === 'tutorial') this.objectives = null;
    this.objectivesTitle = mission?.title ?? 'Tutorial';
    if (!s) return;
    const p = s.player;
    this.groups = p.groups;
    this.heroic = p.heroic;
    this.adaptations = p.adaptations;
    this.scouted = p.scouted;
    this.cameraAt = p.camera;
    this.speed = p.speed;
    p.objectives?.forEach((done, i) => {
      if (this.objectives) this.objectives.done[i] = done;
    });
  }

  /** An online match goes on for the others: it cannot be paused. */
  get paused(): boolean {
    return this.halted;
  }

  set paused(on: boolean) {
    this.halted = on && !this.net;
  }

  /** The match can be saved until it is decided. */
  get saveable(): boolean {
    return !this.net && !this.replay && !this.finished && this.world.winningTeam === null;
  }

  /** The match right now; shares its objects with it, so it must be copied or stored before the next tick. */
  save(): MatchState {
    return {
      world: saveWorld(this.world),
      ais: saveAIs(this.world, this.ais),
      player: {
        groups: this.groups,
        objectives: this.objectives?.done ?? null,
        heroic: this.heroic,
        adaptations: this.adaptations,
        scouted: this.scouted,
        camera: this.cameraAt,
        speed: this.speed,
      },
      replay: this.recorder?.log ?? null,
    };
  }

  /** Building type being placed. */
  get placing(): BuildingTypeId | null {
    return this.placingType;
  }

  set placing(type: BuildingTypeId | null) {
    this.placingType = type;
    this.wallStart = null;
    this.wallDrag = false;
    this.wallCount = 0;
  }

  get human() {
    return this.world.players[this.humanId];
  }

  /** Whose eyes the battlefield is seen with. */
  get team() {
    return this.seesAll ? SPECTATOR : this.human.team;
  }

  /** Advances the fixed-timestep simulation. Returns interpolation alpha in [0, 1). */
  update(dtMs: number): number {
    if (this.paused || this.finished) return 0;
    if (this.net) return this.updateOnline(this.net, dtMs);
    if (this.replay && this.hurry()) return 0;
    this.accumulator += Math.min(dtMs, 250) * this.speed;
    let steps = 0;
    const maxSteps = 8 * Math.ceil(this.speed);
    while (this.accumulator >= TICK_MS && steps < maxSteps && !this.ended) {
      this.tick();
      this.accumulator -= TICK_MS;
      steps++;
    }
    if (steps) this.updateObjectives();
    return this.accumulator / TICK_MS;
  }

  private tick(): void {
    this.beforeTick?.();
    if (this.replay) this.replayOrders(this.replay);
    this.recorder?.tick(this.world);
    this.handleEvents(playTick(this.world, this.ais, this.seat, this.campaign));
    if (this.replay && (this.world.winningTeam !== null || this.world.tick >= this.replay.log.end)) {
      this.playback?.check(this.world);
      this.ended = true;
      this.seekTo = null;
    }
  }

  // ------------------------------------------------------------------ replay

  /** The match as it was played, once it is over. */
  recording(): ReplayLog | null {
    return this.recorder && this.finished ? this.recorder.log : null;
  }

  private replayOrders(r: ReplaySource): void {
    const { tick } = this.world;
    if (tick % CHECK_EVERY === 0 && !r.snapshots.has(tick)) r.snapshots.set(tick, structuredClone(this.save()));
    this.playback?.before(this.world, this.ais);
  }

  /** Plays towards `seekTo` as fast as the machine can; false when there is nothing to hurry for. */
  private hurry(): boolean {
    if (this.seekTo === null) return false;
    const until = performance.now() + 30;
    this.catchingUp = true;
    while (this.seekTo !== null && this.world.tick < this.seekTo && performance.now() < until) {
      this.tick();
      this.updateObjectives();
    }
    this.catchingUp = false;
    this.renderEvents = [];
    this.accumulator = 0;
    if (this.seekTo !== null && this.world.tick >= this.seekTo) this.seekTo = null;
    return true;
  }

  /** The player whose side is shown, or null while everything is. */
  get view(): PlayerId | null {
    return this.seesAll ? null : this.humanId;
  }

  /** Shows a replay from the side of a player, or without fog (null). */
  setView(player: PlayerId | null): void {
    if (!this.replay || player === this.view) return;
    this.seesAll = player === null;
    if (player !== null) this.humanId = player;
    this.selection.clear();
    this.alerts = [];
    this.scouted.clear();
    // What this side has seen before is not known; take everything that stands where it has been.
    for (const b of this.world.buildings())
      if (b.team !== this.team && this.world.fog.isExplored(this.team, Math.floor(b.x), Math.floor(b.y)))
        this.scouted.set(b.id, { b, progress: b.progress, complete: b.complete, turret: b.turretFacing });
  }

  /** Ticks still to play before the online match is up to date (0 while it runs normally). */
  behind = 0;

  /**
   * Plays the turns that have arrived. The clock runs a little faster or slower so that about one turn is always
   * waiting (it hides an uneven network); after a lost connection everything missed is played at full speed.
   */
  private updateOnline(net: OnlineMatch, dtMs: number): number {
    net.setLoaded();
    let ready = net.ready(this.world.tick);
    if (ready > 30 || document.hidden) {
      this.behind = ready > 100 ? ready : 0;
      this.catchingUp = ready > 30;
      const until = performance.now() + 25;
      while (ready > 2 && !this.finished && performance.now() < until) {
        this.onlineTick(net);
        ready--;
      }
      if (this.catchingUp || document.hidden) this.renderEvents = [];
      if (ready <= 30) this.behind = 0;
      this.catchingUp = false;
      this.accumulator = 0;
      return 0;
    }
    this.behind = 0;
    this.accumulator += Math.min(dtMs, 250) * (1 + Math.max(-0.1, Math.min(0.5, (ready - 3) * 0.04)));
    while (this.accumulator >= TICK_MS && ready > 0 && !this.finished) {
      this.onlineTick(net);
      this.accumulator -= TICK_MS;
      ready--;
    }
    // Nothing to play: stand still at the end of the last tick.
    this.accumulator = Math.min(this.accumulator, TICK_MS * 0.999);
    return this.accumulator / TICK_MS;
  }

  /** Playing missed turns: nothing of it is announced. */
  private catchingUp = false;

  private onlineTick(net: OnlineMatch): void {
    if (this.world.tick % TICKS_PER_TURN === 0) {
      const n = this.world.tick / TICKS_PER_TURN;
      if (n % HASH_EVERY === 0) net.sendHash(n, worldHash(this.world));
      const turn = net.turn(n);
      for (const o of turn?.orders ?? []) this.recorder?.order(this.world, o);
      applyTurn(this.world, this.ais, turn, (o, r) => {
        if (o.type === 'seat' && o.player !== this.humanId) {
          const name = this.world.players[o.player].name;
          this.message(o.ai ? `${name} is gone: the computer takes command` : `${name} is back in command`, o.ai ? 'warn' : 'info');
        } else if (!r.ok && o.player === this.humanId && o.type !== 'seat') this.refused(r.reason);
      });
    }
    this.tick();
  }

  // ------------------------------------------------------------------ marks

  /** The next click shows a place to the team. */
  aimMark(kind: MarkKind | null): void {
    if (!this.net) return;
    const same = this.commandMode === 'mark' && this.markKind === kind;
    this.placing = null;
    this.markKind = kind;
    this.commandMode = same ? 'none' : 'mark';
  }

  /** Shows (x, y) to the team: an enemy is to be attacked, our own things need help, anything else is worth a look. */
  mark(x: number, y: number, kind: MarkKind | null = this.markKind): void {
    if (!this.net || !this.world.grid.inBounds(Math.floor(x), Math.floor(y))) return;
    if (!kind) {
      const near = (e: Entity) => (e.kind === 'building' ? Math.max(e.w, e.h) / 2 + 0.7 : 1.5);
      let foe = false;
      let own = false;
      for (const e of this.world.entities.values()) {
        if (e.dead || Math.hypot(e.x - x, e.y - y) > near(e)) continue;
        if (e.team === this.team) own = true;
        else if (this.world.isVisibleTo(this.team, e)) foe = true;
      }
      for (const s of this.scouted.values()) if (Math.hypot(s.b.x - x, s.b.y - y) <= near(s.b)) foe = true;
      kind = foe ? 'attack' : own ? 'help' : 'look';
    }
    this.net.mark(x, y, kind);
    this.commandMode = 'none';
    this.markKind = null;
  }

  /** A mark of someone in the team arrives (our own too: then it is sure that the others got it). */
  showMark(m: MapMark): void {
    const p = this.world.players[m.seat];
    if (!p || p.team !== this.team) return;
    const now = performance.now();
    this.marks = [...this.marks.filter((o) => now - o.time < MARK_MS && o.seat !== m.seat).slice(-5), { ...m, time: now }];
    if (m.seat === this.humanId) return this.sfx.play('click');
    this.message(`${p.name}: ${MARKS[m.kind].text}`, m.kind === 'look' ? 'info' : 'warn');
    this.sfx.play('produced');
  }

  private lastRefusal = { text: '', time: 0 };

  /** An order was not carried out; the same reason is told once, not for every section of a wall. */
  private refused(reason: string): void {
    const now = performance.now();
    if (reason === this.lastRefusal.text && now - this.lastRefusal.time < 1000) return;
    this.lastRefusal = { text: reason, time: now };
    this.message(reason, 'warn');
    if (!this.catchingUp) this.sfx.play('error');
  }

  private updateObjectives(): void {
    const o = this.objectives;
    if (!o || o.finished || this.finished) return;
    const failure = this.campaign?.failed?.(this.world, this.seat);
    // A replay ends when the match did.
    if (failure && this.replay) return;
    if (failure && this.world.winningTeam === null) {
      this.failure = failure;
      this.message(failure, 'alert');
      this.finish(this.world.players.find((p) => p.team !== this.team)!.team);
      return;
    }
    const done = o.update(this.world, this.seat, { selectedOwnUnits: this.selectedOwnUnits().length });
    if (!done.length) return;
    const next = o.current;
    const last = done[done.length - 1].title;
    this.message(
      next
        ? o.ordered
          ? `Objective complete: ${last}. Next: ${next.title}`
          : `Objective complete: ${last}`
        : `${this.objectivesTitle} complete!`,
      'info',
    );
    this.sfx.play('built');
    if (o.finished && this.world.scripted && !this.replay) this.finish(this.team);
  }

  /** The mission decides the match. */
  private finish(team: number): void {
    this.recorder?.order(this.world, { type: 'finish', team });
    this.world.finish(team);
  }

  private handleEvents(events: GameEvent[]): void {
    for (const e of events) {
      if (this.catchingUp && e.type !== 'gameOver' && e.type !== 'promoted') continue;
      this.renderEvents.push(e);
      switch (e.type) {
        case 'underAttack':
          if (e.player === this.humanId) {
            this.message(
              e.building ? 'Our base is under attack!' : 'Our forces are engaged',
              e.building ? 'alert' : 'warn',
            );
            this.alerts = [
              ...this.alerts.filter((a) => performance.now() - a.time < 8000).slice(-4),
              { x: e.x, y: e.y, time: performance.now(), building: e.building },
            ];
            if (e.building) this.sfx.play('alert');
          }
          break;
        case 'bridge':
          if (!this.world.fog.isVisible(this.team, e.x, e.y)) break;
          this.message(e.down ? 'A bridge has collapsed' : 'The bridge is open again', e.down ? 'warn' : 'info');
          this.sfx.play(e.down ? 'explosionBig' : 'built');
          break;
        case 'oreDry':
          if (e.player === this.humanId)
            this.message('An extractor has used up its ore: build another at a new field', 'warn');
          break;
        case 'oreDelivered':
          if (e.looted && e.player === this.humanId) this.message(`Ore truck looted: +${e.amount}`, 'info');
          break;
        case 'produced':
          if (e.player === this.humanId) this.sfx.play('produced');
          break;
        case 'pointCaptured': {
          const pt = this.world.points[e.point];
          if (e.team === this.team) {
            this.message(`Strategic point captured: ${pt.name}`, 'info');
            this.sfx.play('built');
          } else this.message(`Enemy captured ${pt.name}`, 'warn');
          break;
        }
        case 'pointNeutralized':
          if (e.previousTeam === this.team) {
            this.message(`We lost ${this.world.points[e.point].name}`, 'alert');
            this.sfx.play('alert');
          }
          break;
        case 'researchComplete':
          if (e.player === this.humanId) {
            this.message(`Research complete: ${RESEARCH[e.research].name}`, 'info');
            this.sfx.play('built');
          }
          break;
        case 'built':
          if (e.player === this.humanId) {
            const b = this.world.get(e.id);
            if (b?.kind === 'building' && b.def.fullVision)
              this.message(
                this.world.isLowPower(b.owner) ? 'Radar has no power: build more power plants' : 'Radar online: the whole map is visible',
                this.world.isLowPower(b.owner) ? 'warn' : 'info',
              );
            else if (b) this.message(`${b.kind === 'building' ? b.def.name : ''} construction complete`, 'info');
            this.sfx.play('built');
          } else {
            const b = this.world.get(e.id);
            if (b?.kind === 'building' && b.type === 'missile-silo' && b.team !== this.team) {
              this.message(`${this.world.players[e.player].name} has built a Missile Silo`, 'alert');
              this.sfx.play('alert');
            }
          }
          break;
        case 'captured': {
          const b = this.world.get(e.id);
          const name = b?.kind === 'building' ? b.def.name : 'Building';
          if (e.player === this.humanId) {
            this.message(`${name} captured`, 'info');
            this.sfx.play('built');
          } else if (e.from === this.humanId) {
            this.message(`The enemy captured our ${name}`, 'alert');
            this.sfx.play('alert');
            this.ping(e.x, e.y);
          }
          break;
        }
        case 'power': {
          const p = this.world.players[e.player];
          if (e.power === 'recon-scan') break;
          if (p.team === this.team) {
            this.message(`${POWERS[e.power].name} on its way`, 'info');
            break;
          }
          // The launch is announced to everyone; planes only when they come for something of ours.
          const ours = [...this.world.playerBuildings(this.humanId), ...this.world.playerUnits(this.humanId)];
          const def = POWERS[e.power];
          // Nobody hears them digging.
          if (def.style === 'tunnel') break;
          if (!def.superweapon && !ours.some((o) => Math.hypot(o.x - e.x, o.y - e.y) < 8)) break;
          this.message(
            def.superweapon ? 'Enemy missile launched — press Space to see the target' : `Enemy ${def.name} incoming`,
            'alert',
          );
          this.sfx.play('alert');
          this.ping(e.x, e.y);
          break;
        }
        case 'radio':
          this.message(e.text, 'info');
          break;
        case 'commandPoint':
          if (e.player === this.humanId) {
            this.message('Command point earned — open the command tree', 'info');
            this.sfx.play('built');
          }
          break;
        case 'intercepted':
          if (this.world.players[e.player].team === this.team) this.message(`${POWERS[e.power].name} intercepted`, 'info');
          else if (this.world.players[e.by].team === this.team) this.message(`Our ${POWERS[e.power].name} was intercepted`, 'warn');
          break;
        case 'playerDefeated': {
          const p = this.world.players[e.player];
          if (p.raider) this.message('All waves repelled!', 'info');
          else this.message(`${p.name} has been eliminated`, p.team === this.team ? 'alert' : 'info');
          break;
        }
        case 'waveIncoming': {
          const s = this.world.survival!;
          this.message(
            `Wave ${e.wave}/${s.total} incoming in ${Math.round(e.inTicks / TICK_RATE)} s — press Space to view`,
            'alert',
          );
          this.alerts = [
            ...this.alerts.filter((a) => performance.now() - a.time < 8000).slice(-4),
            { x: e.x, y: e.y, time: performance.now(), building: true },
          ];
          this.sfx.play('alert');
          break;
        }
        case 'promoted':
          if (e.player === this.humanId) {
            if (e.rank >= 3) this.heroic = true;
            const u = this.world.get(e.id);
            this.message(
              `${u?.kind === 'unit' ? u.def.name : 'Unit'} promoted to ${RANK_NAMES[e.rank]}`,
              'info',
            );
            this.sfx.play('produced');
          }
          break;
        case 'flagTaken':
          if (e.team === this.team) {
            this.message('Our flag has been taken!', 'alert');
            this.sfx.play('alert');
            this.alerts = [
              ...this.alerts.filter((a) => performance.now() - a.time < 8000).slice(-4),
              { x: e.x, y: e.y, time: performance.now(), building: true },
            ];
          } else if (e.by === this.team) this.message('We have the enemy flag — bring it home!', 'info');
          break;
        case 'flagDropped':
          this.message(
            e.team === this.team ? 'Our flag was dropped — recover it!' : 'The enemy flag was dropped',
            'warn',
          );
          break;
        case 'flagReturned':
          this.message(
            e.team === this.team ? 'Our flag is back home' : 'The enemy recovered their flag',
            'info',
          );
          break;
        case 'flagCaptured':
          if (e.team === this.team) {
            this.message('Flag captured!', 'info');
            this.sfx.play('built');
          } else this.message('The enemy captured our flag!', 'alert');
          break;
        case 'creditsSent':
          if (e.from === this.humanId)
            this.message(`Sent ${e.amount} credits to ${this.world.players[e.to].name}`);
          else if (e.to === this.humanId)
            this.message(`${this.world.players[e.from].name} sent you ${e.amount} credits`, 'info');
          break;
        case 'deployed':
          if (e.player === this.humanId) {
            this.message('Mobile Command Vehicle deployed: forward Headquarters unfolding', 'info');
            this.sfx.play('built');
          }
          break;
        case 'unitUpgraded':
          if (e.player === this.humanId) {
            this.message(`Upgrade complete: ${UNITS[e.unit].name}`, 'info');
            this.sfx.play('built');
          }
          break;
        case 'upgraded':
          if (e.player === this.humanId) {
            const b = this.world.get(e.id);
            this.message(`${b?.kind === 'building' ? b.def.name : 'Building'} upgraded to level 2`, 'info');
            this.sfx.play('built');
          }
          break;
        case 'sold':
          if (e.player === this.humanId) this.message(`Building sold for ${e.refund} credits`, 'info');
          break;
        case 'aiAdapted': {
          const p = this.world.players[e.player];
          if (p.team === this.team) break;
          this.adaptations.push({
            name: p.name,
            tactic: e.tactic,
            sec: Math.floor((this.world.tick * TICK_MS) / 1000),
            remembered: e.remembered,
          });
          this.message(
            e.remembered
              ? `${p.name} remembers your play style: ${AI_TACTIC_TEXT[e.tactic]}`
              : `${p.name} changes tactics: ${AI_TACTIC_TEXT[e.tactic]}`,
            'warn',
          );
          break;
        }
        case 'waveSpawned':
          this.message(`Wave ${e.wave}: ${e.count} hostiles entering the area`, 'warn');
          break;
        case 'gameOver':
          if (this.replay) break;
          this.finished = true;
          this.recorder?.close(this.world);
          this.net?.over();
          this.events.emit('gameOver', this.result());
          break;
      }
    }
    // Drop dead entities from the selection.
    for (const id of this.selection) if (!this.world.get(id)) this.selection.delete(id);
  }

  /** Red ring on the minimap; Space jumps to it. */
  private ping(x: number, y: number): void {
    this.alerts = [
      ...this.alerts.filter((a) => performance.now() - a.time < 8000).slice(-4),
      { x, y, time: performance.now(), building: true },
    ];
  }

  drainRenderEvents(): GameEvent[] {
    const out = this.renderEvents;
    this.renderEvents = [];
    return out;
  }

  result(): MatchResult {
    const victory = this.world.winningTeam === this.team;
    const durationSec = Math.floor((this.world.tick * TICK_MS) / 1000);
    const me = this.human;
    const rank: Record<string, number> = { easy: 0, normal: 1, hard: 2, insane: 3 };
    const enemyDifficulty =
      this.world.players
        .filter((p) => p.team !== me.team && p.isAI && !p.raider && p.difficulty)
        .map((p) => p.difficulty!)
        .sort((a, b) => rank[b] - rank[a])[0] ?? null;
    const waves = this.world.survival
      ? { reached: this.world.survival.wave, total: this.world.survival.total }
      : null;
    return {
      victory,
      failure: this.failure,
      durationSec,
      summary: {
        victory,
        mission: this.world.mission,
        mapId: this.config.mapId,
        mapName: this.world.map.name,
        faction: me.faction,
        durationSec,
        kills: me.stats.kills,
        unitsBuilt: me.stats.unitsBuilt,
        unitsLost: me.stats.unitsLost,
        creditsEarned: me.stats.creditsEarned,
        enemyDifficulty,
        waves,
        campaignMission: this.config.campaignMission ?? null,
        heroic: this.heroic,
        units: structuredClone(me.stats.byUnit),
      },
      mapName: this.world.map.name,
      mission: this.world.mission,
      campaignMission: this.config.campaignMission ?? null,
      online: !!this.net,
      waves,
      players: this.world.players.map((p) => ({
        name: p.name,
        faction: p.faction,
        team: p.team,
        isAI: p.isAI,
        raider: p.raider,
        color: p.color,
        defeated: p.defeated,
        stats: { ...p.stats },
      })),
      adaptations: [...this.adaptations],
      detectedStyles: this.detectedStyles(),
    };
  }

  /** Play styles of the human noticed by the enemy AI commanders (null when none played). */
  private detectedStyles(): PlayStyle[] | null {
    const foes = this.ais.filter((a) => this.world.players[a.playerId].team !== this.team);
    if (!foes.length) return null;
    const out = new Set<PlayStyle>();
    for (const a of foes) for (const s of a.adapt.detected) out.add(s);
    return [...out];
  }

  surrender(): void {
    if (this.net) return this.net.send({ type: 'surrender', player: this.humanId });
    this.recorder?.order(this.world, { type: 'surrender', player: this.humanId });
    applyOrder(this.world, this.ais, { type: 'surrender', player: this.humanId });
  }

  message(text: string, tone: 'info' | 'warn' | 'alert' = 'info'): void {
    if (this.catchingUp) return;
    this.voices.announce(text);
    this.events.emit('message', { text, tone });
  }

  /** The first selected own unit answers. */
  private answer(said: Said): void {
    const u = this.selectedOwnUnits()[0];
    if (u) this.voices.answer(said, u.type, this.human.faction);
  }

  /** v0.30: engines of the moving vehicles, aircraft and ships in sight; `hear` tells how loud a place is. */
  hearEngines(hear: (x: number, y: number) => Hearing): void {
    const now = performance.now();
    if (now - this.engineTime < 100) return;
    this.engineTime = now;
    const heard: Partial<Record<EngineKind, Hearing>> = {};
    if (!this.paused && !this.finished)
      for (const e of this.world.entities.values()) {
        if (e.kind !== 'unit' || e.dead || !(e.moving || (e.air && e.flight?.phase !== 'parked'))) continue;
        const kind = engineOf(e.type);
        if (!kind || !this.world.isVisibleTo(this.team, e)) continue;
        const { gain, pan } = hear(e.x, e.y);
        if (gain <= 0.02) continue;
        const h = (heard[kind] ??= { gain: 0, pan: 0 });
        // Louder with more of them, but never a wall of noise.
        h.pan = (h.pan * h.gain + pan * gain) / (h.gain + gain);
        h.gain = Math.min(1, Math.hypot(h.gain, gain * 0.5));
      }
    this.sfx.setEngines(heard);
  }

  /** Online the order goes to the server and comes back in a turn; here only what is certain to fail is refused at once. */
  private give(cmd: Command): CommandResult {
    if (this.replay) return { ok: false, reason: 'This is a replay' };
    if (!this.net) {
      this.recorder?.order(this.world, cmd);
      return this.world.issue(cmd);
    }
    if (cmd.type === 'build') {
      const reason =
        this.human.credits < BUILDINGS[cmd.building].cost
          ? 'Insufficient credits'
          : this.world.placementError(this.humanId, cmd.building, cmd.tx, cmd.ty, false, cmd.facing);
      if (reason) return { ok: false, reason };
    }
    this.net.send(cmd);
    return { ok: true };
  }

  private issue(cmd: Command): boolean {
    if (this.replay) return false;
    const r = this.give(cmd);
    if (!r.ok) {
      this.message(r.reason, 'warn');
      this.sfx.play('error');
    } else if (cmd.type !== 'rally') {
      this.sfx.play('click');
      const said = ANSWERS[cmd.type];
      if (said) this.answer(cmd.type === 'move' && cmd.attackMove ? 'attack' : said);
    }
    return r.ok;
  }

  // ------------------------------------------------------------- selection

  selected(): Entity[] {
    const out: Entity[] = [];
    for (const id of this.selection) {
      const e = this.world.get(id);
      if (e) out.push(e);
    }
    return out;
  }

  selectedOwnUnits(): Unit[] {
    return this.selected().filter((e): e is Unit => e.kind === 'unit' && e.owner === this.humanId);
  }

  selectedBuilding(): Building | null {
    const s = this.selected();
    return s.length === 1 && s[0].kind === 'building' ? s[0] : null;
  }

  setSelection(ids: EntityId[], additive = false): void {
    if (!additive) this.selection.clear();
    for (const id of ids) {
      // Jets that belong to a carrier are not commanded one by one: the ship is selected instead.
      const e = this.world.get(id);
      const deck = e?.kind === 'unit' ? e.flight?.deck : null;
      // Ore trucks drive on their own: only a click on one selects it.
      if (e?.kind === 'unit' && e.haul && ids.length > 1) continue;
      if (deck == null) this.selection.add(id);
      else if (ids.length === 1) this.selection.add(deck);
    }
    this.commandMode = 'none';
    if (ids.length) this.answer('select');
  }

  toggleSelection(id: EntityId): void {
    if (this.selection.has(id)) this.selection.delete(id);
    else this.selection.add(id);
  }

  setGroup(n: number): void {
    this.groups.set(
      n,
      this.selectedOwnUnits().map((u) => u.id),
    );
    this.message(`Group ${n} assigned`);
  }

  recallGroup(n: number): boolean {
    const ids = (this.groups.get(n) ?? []).filter((id) => this.world.get(id));
    if (!ids.length) return false;
    this.setSelection(ids);
    return true;
  }

  /** All own units, anywhere on the map, of the types that are selected now. */
  selectSameType(): void {
    const types = new Set(this.selectedOwnUnits().filter((u) => !u.haul).map((u) => u.type));
    if (!types.size) return;
    this.setSelection(
      this.world
        .playerUnits(this.humanId)
        .filter((u) => types.has(u.type) && !u.haul && u.flight?.deck == null)
        .map((u) => u.id),
    );
  }

  /** Group numbers of the selected units, shown above them. */
  selectedGroups(): Map<EntityId, number[]> {
    const out = new Map<EntityId, number[]>();
    for (const n of [...this.groups.keys()].sort((a, b) => a - b))
      for (const id of this.groups.get(n)!) if (this.selection.has(id)) out.set(id, [...(out.get(id) ?? []), n]);
    return out;
  }

  selectAllArmy(): void {
    this.setSelection(
      this.world
        .playerUnits(this.humanId)
        .filter((u) => u.def.weapon)
        .map((u) => u.id),
    );
  }

  // ------------------------------------------------------------- unit commands

  moveSelected(x: number, y: number, attackMove = false): boolean {
    const units = this.selectedOwnUnits();
    if (!units.length) {
      const b = this.selectedBuilding();
      if (b && b.owner === this.humanId && b.def.produces) {
        const set = this.issue({ type: 'rally', player: this.humanId, producer: b.id, x, y });
        if (set) {
          this.message(`${b.def.name}: new units will gather here`);
          this.sfx.play('built');
        }
        return set;
      }
      return false;
    }
    const ok = this.issue({
      type: 'move',
      player: this.humanId,
      units: units.map((u) => u.id),
      x,
      y,
      attackMove,
      formation: this.formation,
    });
    if (ok) this.events.emit('moveOrder', { x, y });
    return ok;
  }

  setFormation(f: Formation): void {
    this.formation = f;
    this.onFormation?.(f);
  }

  /** Cycles spread → line → column → wedge. */
  nextFormation(): Formation {
    const f = FORMATIONS[(FORMATIONS.indexOf(this.formation) + 1) % FORMATIONS.length];
    this.setFormation(f);
    this.message(`Formation: ${FORMATION_NAMES[f]}`, 'info');
    return f;
  }

  attackTarget(target: EntityId): boolean {
    const all = this.selectedOwnUnits();
    if (!all.length) return false;
    // Engineers take the building over; everyone else shoots at the target.
    const crew = this.world.get(target)?.kind === 'building' ? all.filter((u) => u.def.captures) : [];
    const units = all.filter((u) => !crew.includes(u));
    if (crew.length) {
      const ok = this.issue({ type: 'capture', player: this.humanId, units: crew.map((u) => u.id), target });
      if (!units.some((u) => u.def.weapon)) return ok;
    }
    return this.issue({ type: 'attack', player: this.humanId, units: units.map((u) => u.id), target });
  }

  /** Starts aiming a commander power. */
  aimPower(id: PowerId): void {
    const def = POWERS[id];
    if (powerLevel(this.human, id) < 1) {
      this.message(`${def.name} has not been learned`, 'warn');
      this.treeOpen = true;
    } else if (!this.world.hasCompleted(this.humanId, def.requires)) this.message(`Requires ${BUILDINGS[def.requires].name}`, 'warn');
    else if (powerCharge(this.world, this.humanId, id) < 1) this.message(`${def.name} is not ready`, 'warn');
    else {
      this.placing = null;
      this.aiming = id;
      this.commandMode = 'power';
    }
  }

  /** Spends command points on the next level of a power. */
  learn(id: PowerId): boolean {
    const ok = this.issue({ type: 'learn', player: this.humanId, power: id });
    if (ok) this.sfx.play('built');
    return ok;
  }

  /** Whether the player knows about a strike under way: their own team's, superweapons, or one coming down in sight. */
  knowsStrike(s: Strike): boolean {
    if (POWERS[s.power].style === 'tunnel') return s.team === this.team;
    return s.team === this.team || !!POWERS[s.power].superweapon || this.world.fog.isVisible(this.team, s.x, s.y);
  }

  /** Releases the power being aimed at (x, y). */
  firePower(x: number, y: number): boolean {
    return !!this.aiming && this.issue({ type: 'power', player: this.humanId, power: this.aiming, x, y });
  }

  /** Selected own unit types with their units, always in the same order; ready = can use the ability now. */
  abilityGroups(): { type: UnitTypeId; units: Unit[]; ready: Unit[] }[] {
    const groups = new Map<UnitTypeId, Unit[]>();
    for (const u of this.selectedOwnUnits()) if (!u.haul) groups.set(u.type, [...(groups.get(u.type) ?? []), u]);
    return [...groups]
      .map(([type, units]) => ({
        type,
        units,
        ready: units.filter((u) => !abilityWait(this.world, u) && !u.salvo && !needsRearm(u) && !this.world.isStunned(u)),
      }))
      .sort((a, b) => UNIT_IDS.indexOf(a.type) - UNIT_IDS.indexOf(b.type));
  }

  /** Uses the ability of the selected units of one type, or starts aiming it. */
  startAbility(type: UnitTypeId): void {
    if (ABILITIES[type].target === 'point') {
      this.placing = null;
      this.aimingUnit = type;
      this.commandMode = 'ability';
      return;
    }
    if (this.commandMode === 'ability') this.commandMode = 'none';
    this.useAbility(type);
  }

  /** Hotkey: the next group whose ability is ready (pressing it again while aiming moves on to the next one). */
  nextAbility(): void {
    // Medics and engineers are passed over while nobody near them is hurt.
    const ready = this.abilityGroups().filter(
      (g) => g.ready.length && (!ABILITIES[g.type].heal || g.ready.some((u) => wounded(this.world, u).length)),
    );
    if (!ready.length) return;
    const at = this.commandMode === 'ability' ? ready.findIndex((g) => g.type === this.aimingUnit) : -1;
    this.startAbility(ready[(at + 1) % ready.length].type);
  }

  /** Orders the ability; aimed ones at (x, y), following `target` when the weapon can. */
  useAbility(type: UnitTypeId, x?: number, y?: number, target?: EntityId): boolean {
    const units = this.abilityGroups().find((g) => g.type === type)?.ready ?? [];
    if (!units.length) return false;
    return this.issue({ type: 'ability', player: this.humanId, units: units.map((u) => u.id), x, y, target });
  }

  /** Force fire (Ctrl + right click): keep shooting at a spot until another order is given. */
  attackGround(x: number, y: number): boolean {
    const units = this.selectedOwnUnits();
    if (!units.length) return false;
    return this.issue({ type: 'attackGround', player: this.humanId, units: units.map((u) => u.id), x, y });
  }

  stopSelected(): void {
    const units = this.selectedOwnUnits();
    if (units.length) this.issue({ type: 'stop', player: this.humanId, units: units.map((u) => u.id) });
  }

  holdSelected(): void {
    const units = this.selectedOwnUnits();
    if (units.length) this.issue({ type: 'hold', player: this.humanId, units: units.map((u) => u.id) });
  }

  patrolSelected(x: number, y: number): boolean {
    const units = this.selectedOwnUnits();
    if (!units.length) return false;
    return this.issue({ type: 'patrol', player: this.humanId, units: units.map((u) => u.id), x, y });
  }

  /** The nearest ready grenadier among the selected units throws smoke at (x, y). */
  smokeSelected(x: number, y: number): boolean {
    const units = this.selectedOwnUnits().filter((u) => u.def.smoke);
    if (!units.length) return false;
    return this.issue({ type: 'smoke', player: this.humanId, units: units.map((u) => u.id), x, y });
  }

  /** Selected infantry (and vehicles, for a Landing Craft) get into a friendly transport / bunker. */
  loadInto(carrier: EntityId): boolean {
    const c = this.world.get(carrier);
    const units = c ? this.selectedOwnUnits().filter((u) => this.world.canCarry(c, u)) : [];
    if (!units.length) return false;
    return this.issue({ type: 'load', player: this.humanId, units: units.map((u) => u.id), carrier });
  }

  /** Right-click on an own aircraft carrier: the selected warships escort it. */
  escortSelected(carrier: EntityId): boolean {
    const c = this.world.get(carrier);
    if (c?.kind !== 'unit' || !c.def.wing || c.owner !== this.humanId) return false;
    const units = this.selectedOwnUnits().filter((u) => u.id !== carrier && canEscort(u));
    return units.length > 0 && this.escort(units.map((u) => u.id), carrier);
  }

  /** Every free warship sails with the selected carrier. */
  callEscorts(): void {
    const c = this.selectedOwnUnits().find((u) => u.def.wing);
    if (!c) return;
    const free = this.world.playerUnits(this.humanId).filter((u) => canEscort(u) && u.escort === undefined);
    if (free.length) this.escort(free.map((u) => u.id), c.id);
    else this.message('No free warships: build some in the Naval Yard', 'warn');
  }

  private escort(units: EntityId[], carrier: EntityId): boolean {
    const ok = this.issue({ type: 'escort', player: this.humanId, units, carrier });
    if (ok) this.message('Warships are escorting the carrier');
    return ok;
  }

  /** Unloads every selected carrier that has passengers. */
  unloadSelected(): void {
    for (const e of this.selected())
      if (e.owner === this.humanId && e.passengers.length)
        this.issue({ type: 'unload', player: this.humanId, carrier: e.id });
  }

  /** Deploys every selected Mobile Command Vehicle where it stands. */
  deploySelected(): boolean {
    let any = false;
    for (const u of this.selectedOwnUnits())
      if (u.def.deploysTo && this.issue({ type: 'deploy', player: this.humanId, unit: u.id })) any = true;
    return any;
  }

  sendCredits(to: PlayerId, amount: number): void {
    this.issue({ type: 'transfer', player: this.humanId, to, amount });
  }

  upgradeBuilding(id: EntityId): void {
    this.issue({ type: 'upgrade', player: this.humanId, building: id });
  }

  sellBuilding(id: EntityId): void {
    if (this.issue({ type: 'sell', player: this.humanId, building: id })) this.selection.delete(id);
  }

  retreatSelected(): void {
    const units = this.selectedOwnUnits();
    if (units.length) this.issue({ type: 'retreat', player: this.humanId, units: units.map((u) => u.id) });
  }

  // ------------------------------------------------------------- economy commands

  producerFor(unit: UnitTypeId): Building | null {
    const sel = this.selectedBuilding();
    const def = UNITS[unit];
    if (sel && sel.owner === this.humanId && sel.type === def.producedBy && sel.complete) return sel;
    // Otherwise pick the producer with the shortest queue.
    const options = this.world
      .playerBuildings(this.humanId)
      .filter((b) => b.type === def.producedBy && b.complete)
      .sort((a, b) => a.queue.length - b.queue.length);
    return options[0] ?? null;
  }

  produce(unit: UnitTypeId): void {
    const b = this.producerFor(unit);
    if (!b) {
      this.message(`Requires ${BUILDINGS[UNITS[unit].producedBy].name}`, 'warn');
      return;
    }
    this.issue({ type: 'produce', player: this.humanId, producer: b.id, unit, wait: true });
  }

  /** Right click on a unit in the sidebar: takes one out of the queue (the selected building's first, else the longest one). */
  cancelUnit(unit: UnitTypeId): void {
    const sel = this.selectedBuilding();
    const queues = this.world.playerBuildings(this.humanId).filter((b) => b.queue.includes(unit));
    const b = queues.find((q) => q === sel) ?? queues.sort((x, y) => y.queue.length - x.queue.length)[0];
    if (b) this.issue({ type: 'cancel', player: this.humanId, producer: b.id, unit });
  }

  /** Right click on a building in the sidebar: stops placing it, else cancels the newest one under construction. */
  cancelBuildingType(type: BuildingTypeId): void {
    if (this.placing === type) return this.cancelPlacement();
    const b = this.world.playerBuildings(this.humanId).filter((x) => x.type === type && !x.complete).pop();
    if (b) this.cancelConstruction(b.id);
  }

  cancelProduction(producer: EntityId): void {
    this.issue({ type: 'cancel', player: this.humanId, producer });
  }

  research(building: EntityId, research: ResearchId): void {
    this.issue({ type: 'research', player: this.humanId, building, research });
  }

  upgradeUnit(building: EntityId, unit: UnitTypeId): void {
    this.issue({ type: 'upgradeUnit', player: this.humanId, building, unit });
  }

  cancelUnitUpgrade(building: EntityId): void {
    this.issue({ type: 'cancelUnitUpgrade', player: this.humanId, building });
  }

  cancelResearch(building: EntityId): void {
    this.issue({ type: 'cancelResearch', player: this.humanId, building });
  }

  /** v0.30: the wrench: every building clicked is repaired (or stops) until a right click / Esc. */
  toggleRepairMode(): void {
    this.placing = null;
    this.commandMode = this.commandMode === 'repair' ? 'none' : 'repair';
  }

  toggleSellMode(): void {
    this.placing = null;
    this.commandMode = this.commandMode === 'sell' ? 'none' : 'sell';
  }

  /** Own building that a click sells: the one under the pointer, also behind a unit standing in front of it. */
  sellTarget(e: Entity | null, at: { x: number; y: number } | null): Building | null {
    const b = e?.kind === 'building' ? e : at ? this.world.get(this.world.grid.occupantAt(Math.floor(at.x), Math.floor(at.y))) : null;
    return b?.kind === 'building' && !b.dead && b.owner === this.humanId ? b : null;
  }

  sellClick(e: Entity | null, at: { x: number; y: number } | null): void {
    const b = this.sellTarget(e, at);
    if (b) this.sellBuilding(b.id);
    else this.message('Click one of your buildings to sell it', 'warn');
  }

  /** The wrench on whatever is under the pointer. */
  repairClick(e: Entity | null, at: { x: number; y: number } | null = null): void {
    const bridge = e || !at ? null : bridgeAt(this.world, at.x, at.y);
    if (bridge) {
      const on = bridge.repair !== this.humanId;
      if (this.issue({ type: 'repairBridge', player: this.humanId, bridge: bridge.id, on })) this.message(on ? 'Repairing the bridge' : 'Bridge repair stopped', 'info');
      return;
    }
    if (e?.kind !== 'building' || e.owner !== this.humanId) this.message('Click one of your damaged buildings or a damaged bridge', 'warn');
    else this.toggleRepair(e.id);
  }

  /** Own finished buildings that need a repair and are not being repaired yet. */
  damagedBuildings(): Building[] {
    return this.world.playerBuildings(this.humanId).filter((b) => b.complete && !b.repairing && b.hp < b.maxHp);
  }

  repairAll(): void {
    for (const b of this.damagedBuildings()) this.issue({ type: 'repair', player: this.humanId, building: b.id, on: true });
  }

  toggleRepair(building: EntityId): void {
    const b = this.world.get(building);
    if (!b || b.kind !== 'building') return;
    this.issue({ type: 'repair', player: this.humanId, building, on: !b.repairing });
  }

  beginPlacement(type: BuildingTypeId): void {
    if (!BUILDABLE.includes(type)) return;
    const def = BUILDINGS[type];
    if (!this.world.requirementsMet(this.humanId, def.requires)) {
      this.message(`Requires ${def.requires.map((r) => BUILDINGS[r].name).join(', ')}`, 'warn');
      return;
    }
    if (this.human.credits < def.cost) {
      this.message('Insufficient credits', 'warn');
      return;
    }
    this.placing = type;
    this.commandMode = 'none';
  }

  /** One step back: forgets the first end of a wall, otherwise stops placing. */
  cancelPlacement(): void {
    this.placing = this.wallStart ? 'wall' : null;
  }

  /** The wall from its first end to (tx, ty), or the single section there before the first end is set. */
  wallPlan(tx: number, ty: number): ReturnType<typeof planWall> {
    const to = { tx, ty };
    const plan = planWall(this.world, this.humanId, this.wallStart ?? to, to);
    this.wallCount = plan.filter((t) => !t.error).length;
    return plan;
  }

  /** First click: one end. Second click: builds everything in between. */
  private clickWall(tx: number, ty: number, keepPlacing: boolean): boolean {
    if (this.wallStart) return this.buildWall(tx, ty, keepPlacing);
    const err = this.world.placementError(this.humanId, 'wall', tx, ty);
    // A new wall may carry on from one that stands.
    if (err && !ownWallAt(this.world, this.humanId, tx, ty)) {
      this.message(err, 'warn');
      this.sfx.play('error');
      return false;
    }
    this.wallStart = { tx, ty };
    this.wallDrag = true;
    this.sfx.play('click');
    return true;
  }

  private buildWall(tx: number, ty: number, keepPlacing: boolean): boolean {
    const plan = this.wallPlan(tx, ty);
    let built = 0;
    for (const t of plan)
      if (!t.error && this.give({ type: 'build', player: this.humanId, building: 'wall', tx: t.tx, ty: t.ty }).ok)
        built++;
    if (!built) {
      const err = plan.find((t) => t.error)?.error;
      if (err) this.message(err, 'warn');
      this.sfx.play('error');
      return false;
    }
    this.sfx.play('click');
    this.placing = keepPlacing ? 'wall' : null;
    // Shift: the next stretch starts where this one ended.
    if (keepPlacing) this.wallStart = { tx, ty };
    return true;
  }

  /** Mouse button up while placing: a wall dragged from one end to the other is built. */
  releasePlacement(tx: number, ty: number, keepPlacing = false): boolean {
    const from = this.wallDrag ? this.wallStart : null;
    this.wallDrag = false;
    if (!from || (from.tx === tx && from.ty === ty)) return false;
    return this.buildWall(tx, ty, keepPlacing);
  }

  /** Turns the building being placed a quarter turn (its front: exit and default rally side). */
  rotatePlacement(): void {
    if (!this.placing) return;
    this.placingFacing = (this.placingFacing + 1) % 4;
  }

  /** Tiles the building being placed will cover, turned the way it is. */
  placingSize(type: BuildingTypeId): { w: number; h: number } {
    return footprint(BUILDINGS[type], this.placingFacing);
  }

  /** Facing used for a placement at (tx, ty): shipyards always face the water (v0.13), others follow R. */
  facingFor(tx: number, ty: number): number {
    if (this.placing !== 'naval-yard') return this.placingFacing;
    const def = BUILDINGS['naval-yard'];
    return this.world.shoreFacing(tx, ty, def.w, def.h);
  }

  place(tx: number, ty: number, keepPlacing = false): boolean {
    if (!this.placing) return false;
    if (this.placing === 'wall') return this.clickWall(tx, ty, keepPlacing);
    const ok = this.issue({
      type: 'build',
      player: this.humanId,
      building: this.placing,
      tx,
      ty,
      facing: this.facingFor(tx, ty),
    });
    if (ok && !keepPlacing) this.placing = null;
    return ok;
  }

  cancelConstruction(id: EntityId): void {
    this.issue({ type: 'cancelBuild', player: this.humanId, building: id });
    this.selection.delete(id);
  }

  centerOn(x: number, y: number): void {
    this.events.emit('centerCamera', { x, y });
  }

  setSpeed(speed: number): void {
    if (this.net) return;
    this.speed = speed;
  }

  /** Cycles through GAME_SPEEDS (dir = +1 faster, -1 slower). */
  stepSpeed(dir: 1 | -1): void {
    if (this.net) return;
    const speeds: readonly number[] = this.replay ? REPLAY_SPEEDS : GAME_SPEEDS;
    const i = speeds.indexOf(this.speed);
    const next = speeds[Math.max(0, Math.min(speeds.length - 1, (i < 0 ? 1 : i) + dir))];
    this.speed = next;
    this.message(`Game speed ×${next}`);
  }

  /** Space: jump to the latest unvisited attack alert (< 8 s old), otherwise to the base. */
  jumpToAlertOrBase(): void {
    // A teammate's mark counts like an alert.
    const a = [...this.alerts, ...this.marks.filter((m) => m.seat !== this.humanId)].sort((p, q) => p.time - q.time).at(-1);
    if (a && a.time !== this.lastJumpedAlert && performance.now() - a.time < 8000) {
      this.lastJumpedAlert = a.time;
      this.centerOn(a.x, a.y);
      return;
    }
    this.centerOnBase();
  }

  /** Where the view starts: back where it was (saved game, other renderer), else at the base. */
  centerOnStart(): void {
    if (this.cameraAt) this.centerOn(this.cameraAt.x, this.cameraAt.y);
    else this.centerOnBase();
  }

  centerOnBase(): void {
    // No base yet (Iron Convoy starts with a convoy only): look at our units instead.
    const hq = this.world.playerBuildings(this.humanId)[0] ?? this.world.playerUnits(this.humanId)[0];
    if (hq) this.centerOn(hq.x, hq.y);
  }

  destroy(): void {
    this.events.clear();
    this.voices.stop();
    this.sfx.destroy();
  }
}
