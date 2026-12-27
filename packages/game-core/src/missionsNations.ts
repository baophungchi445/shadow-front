import type { BuildingTypeId, PlayerId, UnitTypeId } from '@shadow-front/shared-types';
import type { MissionDef } from './missions';
import { SEC, add, build, clearStart, config, count, dist, foeOf, legion, many, march, once, pointHeld, say, troops, type Spot } from './missionKit';
import type { Building, Unit } from './types';
import { storyStrike } from './systems/powers';
import type { World } from './world';

/*
 * v0.32: the campaigns of the USA, Russia and China. Made-up stories of today: every army meets the Shadow Legion in
 * its own part of the world, with its own weapons.
 */

const MIN = 60 * SEC;
const near = (units: Unit[], z: Spot & { radius: number }) => units.filter((u) => dist(u, z) <= z.radius);
const ofType = (w: World, pid: PlayerId, type: BuildingTypeId) => w.playerBuildings(pid).filter((b) => b.type === type);
const theirs = (w: World, pid: PlayerId, type: BuildingTypeId) => ofType(w, foeOf(w, pid), type);
const clock = (ticks: number) => {
  const s = Math.max(0, Math.ceil(ticks / SEC));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
/** The one of `list` nearest to the player's troops, as a place to mark. */
function nearestOf(w: World, pid: PlayerId, list: Building[], radius: number) {
  const at = w.playerUnits(pid)[0] ?? w.playerBuildings(pid)[0] ?? list[0];
  const b = list.reduce((a, c) => (dist(c, at) < dist(a, at) ? c : a));
  return { x: b.x, y: b.y, radius };
}
/** Attackers that have nothing to do go on towards `goal`. */
function pressOn(w: World, foe: PlayerId, goal: Spot): void {
  if (w.tick % (5 * SEC) === 0)
    march(w, w.playerUnits(foe).filter((u) => !u.guard && u.order.type === 'idle' && u.targetId === null), goal);
}

// ================================================================ USA

// ---------------------------------------------------------------- 1 · Lost Crew

const CREW = { crash: { x: 56, y: 40, radius: 4 }, pickup: { x: 9, y: 46, radius: 4 }, limit: 5 * MIN, needed: 2 };
const crew = (w: World, pid: PlayerId) => w.playerUnits(pid).filter((u) => u.type === 'engineer');
const found = (w: World) => w.missionMarks.has('found');

const lostCrew: MissionDef = {
  id: 'us-lost-crew',
  title: 'Lost Crew',
  subtitle: 'Snowfield · rescue, no base',
  briefing:
    'A helicopter with three of our people has gone down behind the lines of the Shadow Legion, in the middle of a blizzard. ' +
    'Their radio still works, but the search parties are closing in: you have five minutes to reach the wreck. ' +
    'Then clear the two air defence sites and bring the crew to the pickup point in the west. Nobody is left behind.',
  debriefing: 'The rotor blades throw up the snow, the door closes, and somebody laughs for the first time that night. All that the Legion finds is an empty wreck.',
  objectives: [
    {
      id: 'reach',
      title: 'Reach the wreck',
      hint: 'The marked circle in the east. The enemy holds the crossroads in the middle: go round it or strike fast.',
      done: (w) => found(w),
      progress: (w) => clock(CREW.limit - w.tick),
    },
    {
      id: 'sam',
      title: 'Destroy the 2 SAM Sites',
      hint: 'No helicopter can land while they stand. The AT Soldiers do it quickest; keep the crew behind.',
      done: (w, pid) => theirs(w, pid, 'sam-site').length === 0,
      progress: (w, pid) => `${2 - theirs(w, pid, 'sam-site').length}/2`,
    },
    {
      id: 'home',
      title: 'Bring at least 2 of the crew to the pickup point',
      hint: 'The marked circle in the west. The crew is unarmed, and hunters follow your tracks.',
      done: (w, pid) => near(crew(w, pid), CREW.pickup).length >= CREW.needed,
      progress: (w, pid) => `${near(crew(w, pid), CREW.pickup).length}/${CREW.needed}`,
    },
  ],
  ordered: true,
  passive: true,
  config: config('usa', 'us-lost-crew', { mapId: 'snowfield', startingCredits: 0, dayTime: 'night', weather: 'snow' }, [legion('Shadow Legion')]),
  zone: (w, pid) => (!found(w) ? CREW.crash : theirs(w, pid, 'sam-site').length ? nearestOf(w, pid, theirs(w, pid, 'sam-site'), 3) : CREW.pickup),
  failed: (w, pid) =>
    !found(w)
      ? w.tick > CREW.limit
        ? 'The search parties were there first'
        : null
      : crew(w, pid).length < CREW.needed
        ? 'The crew did not survive'
        : null,
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    clearStart(w, pid);
    clearStart(w, foe);
    troops(w, pid, [...many('navy-seal', 7), 'at-soldier', 'at-soldier', 'at-soldier', 'sniper', 'medic'], { x: 8, y: 10 });
    build(w, foe, 'sam-site', 31, 47);
    build(w, foe, 'sam-site', 18, 39);
    troops(w, foe, many('rifleman', 4), { x: 31, y: 32 }, true);
    troops(w, foe, ['rifleman', 'rifleman', 'recon-vehicle'], { x: 34, y: 18 }, true);
    troops(w, foe, [...many('rifleman', 4), 'recon-vehicle'], { x: 32, y: 44 }, true);
    build(w, foe, 'defense-turret', 22, 40);
    troops(w, foe, many('rifleman', 4), { x: 21, y: 42 }, true);
    for (const [a, b] of [
      [{ x: 22, y: 16 }, { x: 40, y: 26 }],
      [{ x: 48, y: 30 }, { x: 46, y: 50 }],
    ]) {
      const patrol = troops(w, foe, many('rifleman', 3), a);
      w.issue({ type: 'patrol', player: foe, units: patrol.map((u) => u.id), x: b.x, y: b.y });
    }
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'We hear their beacon. The wreck is in the east, on the other side of the crossroads.');
    if (w.tick % SEC) return;
    const own = w.playerUnits(pid);
    if (!found(w)) {
      if (!near(own, CREW.crash).length) return;
      once(w, 'found');
      troops(w, pid, ['engineer', 'engineer', 'engineer', 'rifleman'], CREW.crash);
      say(w, 'We have found them, all three can walk! The helicopter cannot land until the SAM Sites are gone.');
      return;
    }
    const since = w.tick - count(w, 'found');
    // The search parties follow the tracks.
    if (since % (55 * SEC) === 20 * SEC && own.length) {
      march(w, troops(w, foeOf(w, pid), [...many('rifleman', 3), ...(since > MIN ? many('recon-vehicle', 1) : [])], { x: 60, y: 30 }), crew(w, pid)[0] ?? own[0]);
      say(w, 'A search party is on your tracks. Keep moving!');
    }
    if (crew(w, pid).length) pressOn(w, foeOf(w, pid), crew(w, pid)[0]);
    if (!theirs(w, pid, 'sam-site').length) say(w, 'The sky is clear. The helicopter is on its way to the pickup point in the west.');
  },
};

// ---------------------------------------------------------------- 2 · Beachhead

const BEACH = { place: { x: 32, y: 41.5, radius: 6 }, hold: 4 * MIN, every: 40 };
const beachHq = (w: World, pid: PlayerId) => ofType(w, pid, 'headquarters').find((b) => b.y > 36);
const ashore = (w: World) => w.missionMarks.has('ashore');
const held = (w: World) => (w.missionMarks.has('base') ? w.tick - count(w, 'base') : 0);

const beachhead: MissionDef = {
  id: 'us-beachhead',
  title: 'Beachhead',
  subtitle: 'Strait Crossing · landing',
  briefing:
    'The Legion has closed the strait with three howitzers on the south shore. Your destroyers open the way, the Landing Craft bring the tanks across. ' +
    'Silence the guns, take the shore, and set up a base there with the Mobile Command Vehicle that follows. ' +
    'Then hold on: they will try to throw us back into the sea.',
  debriefing: 'In the morning the first ships unload in peace. The strait is open again, and the Legion has nowhere left to go but the desert.',
  objectives: [
    {
      id: 'guns',
      title: 'Silence the 3 coastal guns',
      hint: 'Your Destroyers reach as far as the howitzers, but they need someone who sees the target: land the SEALs or fly on ahead.',
      done: (w, pid) => theirs(w, pid, 'howitzer').length === 0,
      progress: (w, pid) => `${3 - theirs(w, pid, 'howitzer').length}/3`,
    },
    {
      id: 'shore',
      title: 'Capture the South Shore',
      hint: 'Load tanks and infantry into a Landing Craft (right-click it), sail across and unload (U).',
      done: (w, pid) => ashore(w) || pointHeld(w, pid, 'South Shore'),
    },
    {
      id: 'base',
      title: 'Set up the base on the south shore',
      hint: 'Select the Mobile Command Vehicle on the beach and press U.',
      done: (w, pid) => !!beachHq(w, pid)?.complete,
    },
    {
      id: 'hold',
      title: 'Hold the beachhead for 4 minutes',
      hint: 'They come from the south. Build a Barracks, a War Factory and turrets; the Destroyers help from the water.',
      done: (w) => held(w) >= BEACH.hold,
      progress: (w) => clock(BEACH.hold - held(w)),
    },
  ],
  ordered: true,
  passive: true,
  config: config('usa', 'us-beachhead', { mapId: 'strait-crossing', startingCredits: 0 }, [legion('Coast Guard of the Legion')]),
  zone: (w, pid) => (theirs(w, pid, 'howitzer').length ? nearestOf(w, pid, theirs(w, pid, 'howitzer'), 3) : BEACH.place),
  failed: (w, pid) =>
    w.missionMarks.has('base') && !beachHq(w, pid)
      ? 'The base on the beach has fallen'
      : ashore(w) && !beachHq(w, pid) && !w.playerUnits(pid).some((u) => u.type === 'mcv')
        ? 'The Mobile Command Vehicle was lost'
        : null,
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    clearStart(w, pid);
    clearStart(w, foe);
    troops(w, pid, [...many('m1a2-abrams', 4), ...many('navy-seal', 4), 'at-soldier', 'at-soldier', 'medic', 'engineer'], { x: 31, y: 24 });
    for (const [type, x, y] of [
      ['destroyer', 28.5, 31.5],
      ['destroyer', 32.5, 32.5],
      ['destroyer', 36.5, 31.5],
      ['landing-craft', 29.5, 29.5],
      ['landing-craft', 32.5, 29.5],
      ['landing-craft', 35.5, 29.5],
    ] as [UnitTypeId, number, number][])
      w.createUnit(pid, type, x, y);
    w.createUnit(pid, 'recon-drone', 32.5, 26.5);
    for (const [x, y] of [[25, 45], [32, 47], [40, 43]]) {
      build(w, foe, 'howitzer', x, y);
      troops(w, foe, ['rifleman', 'rifleman', 'at-soldier'], { x: x + 1, y: y - 2 }, true);
    }
    build(w, foe, 'defense-turret', 32, 42);
    troops(w, foe, ['light-tank', 'light-tank', 'rifleman', 'rifleman'], { x: 32, y: 43 }, true);
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'Fleet in position. The guns on the south shore first, then the landing.');
    if (w.tick % SEC) return;
    const foe = foeOf(w, pid);
    if (!ashore(w)) {
      if (theirs(w, pid, 'howitzer').length || !pointHeld(w, pid, 'South Shore')) return;
      once(w, 'ashore');
      w.players[pid].credits += 6000;
      troops(w, pid, ['mcv', 'engineer', 'rifleman', 'rifleman', 'rifleman', 'at-soldier', 'at-soldier'], { x: 32, y: 40 });
      say(w, 'The shore is ours! The command vehicle has landed: set up the base.');
      return;
    }
    const base = beachHq(w, pid);
    if (base?.complete && once(w, 'base')) say(w, 'The base stands. They are gathering in the south: hold for four minutes!');
    const since = w.tick - count(w, 'ashore');
    if (since >= 45 * SEC && (since - 45 * SEC) % (BEACH.every * SEC) === 0) {
      add(w, 'attack', 1);
      const n = count(w, 'attack');
      const force = [...many('rifleman', 2 + Math.min(3, n)), 'at-soldier', ...many('light-tank', 1 + Math.floor(n / 3)), ...many('main-battle-tank', n >= 4 ? Math.floor(n / 4) : 0)] as UnitTypeId[];
      march(w, troops(w, foe, force, { x: n % 2 ? 24 : 42, y: 60 }), base ?? BEACH.place);
      w.emit({ type: 'radio', text: `Counter-attack ${n} from the south` });
    }
    pressOn(w, foe, base ?? BEACH.place);
  },
};

// ---------------------------------------------------------------- 3 · Dust Storm

const SILO = { limit: 15 * MIN };

const dustStorm: MissionDef = {
  id: 'us-dust-storm',
  title: 'Dust Storm',
  subtitle: 'Desert Storm · race against the clock',
  briefing:
    'The last base of the Legion in this war hides in the desert, and in it a missile silo. Our experts give us fifteen minutes until the launch. ' +
    'A sandstorm covers both sides: aircraft see little, tanks a little more. Build up, break through and destroy the silo before the time runs out. Then finish it.',
  debriefing: 'The wind dies down. Where the silo stood there is a hole in the sand, and the tank crews drink their first cold water in three weeks. It is over.',
  objectives: [
    {
      id: 'silo',
      title: 'Destroy the missile silo',
      hint: 'In the enemy base in the south-east. Do not wait too long: the launch cannot be stopped.',
      done: (w, pid) => w.tick > SEC && theirs(w, pid, 'missile-silo').length === 0,
      progress: (w) => clock(SILO.limit - w.tick),
    },
    {
      id: 'hq',
      title: 'Destroy the enemy Headquarters',
      hint: 'Without the silo there is no more hurry: bring everything you have.',
      done: (w, pid) => w.tick > SEC && theirs(w, pid, 'headquarters').length === 0,
    },
  ],
  ordered: false,
  config: config('usa', 'us-dust-storm', { mapId: 'desert-storm', startingCredits: 14000, weather: 'sandstorm' }, [
    legion('Shadow Legion', { personality: 'fortress', difficulty: 'normal' }),
  ]),
  zone: (w, pid) => {
    const silo = theirs(w, pid, 'missile-silo')[0] ?? theirs(w, pid, 'headquarters')[0];
    return silo ? { x: silo.x, y: silo.y, radius: 4 } : null;
  },
  failed: (w, pid) => (w.tick > SILO.limit && theirs(w, pid, 'missile-silo').length ? 'The missile has been launched' : null),
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    build(w, pid, 'power-plant', 11, 4);
    build(w, pid, 'power-plant', 11, 8);
    build(w, pid, 'barracks', 5, 11);
    build(w, pid, 'war-factory', 15, 3);
    build(w, foe, 'power-plant', 58, 49);
    build(w, foe, 'missile-silo', 51, 58);
    build(w, foe, 'defense-turret', 50, 52);
    troops(w, pid, ['m1a2-abrams', 'm1a2-abrams'], { x: 12, y: 13 });
  },
  script: (w, pid) => {
    // The silo works on one thing only: the launch.
    w.players[foeOf(w, pid)].powers['missile-strike'] = 0;
    w.players[foeOf(w, pid)].powers.icbm = 0;
    if (w.tick === 2 * SEC) say(w, 'The clock is running: fifteen minutes. The silo is in their base in the south-east.');
    if (!theirs(w, pid, 'missile-silo').length) {
      if (w.tick > SEC) say(w, 'The silo is destroyed! Now the Headquarters.');
    } else if (w.tick === SILO.limit - 10 * MIN) say(w, 'Ten minutes until the launch.');
    else if (w.tick === SILO.limit - 3 * MIN) say(w, 'Three minutes! They are opening the silo doors!');
  },
};

export const USA: MissionDef[] = [lostCrew, beachhead, dustStorm];

// ================================================================ Russia

// ---------------------------------------------------------------- 1 · Winter Line

const LINE = { attacks: 9, first: 75, gap: 50 };
const GATES: Spot[] = [{ x: 58, y: 12 }, { x: 6, y: 50 }, { x: 32, y: 3 }, { x: 60, y: 44 }];
const FROM = ['north-east', 'south-west', 'north', 'south-east'];
const attack = (n: number): UnitTypeId[] => [
  ...many('rifleman', 3 + Math.floor(n / 2)),
  ...many('at-soldier', Math.floor(n / 3)),
  ...many('light-tank', n >= 2 ? Math.ceil(n / 3) : 0),
  ...many('main-battle-tank', n >= 6 ? Math.floor(n / 4) : 0),
  ...many('attack-helicopter', n === 5 || n === 8 ? 1 : 0),
];
const intruders = (w: World, pid: PlayerId) => w.playerUnits(foeOf(w, pid));

const winterLine: MissionDef = {
  id: 'ru-winter-line',
  title: 'The Winter Line',
  subtitle: 'Snowfield · defence on all sides',
  briefing:
    'All roads of the north meet at one frozen crossroads, and tonight the Legion wants it. A handful of tanks and an unfinished base are all we have there. ' +
    'Nine attacks will come, each from another side, and every one that breaks brings us supplies. The Headquarters must stand until the morning.',
  debriefing: 'The sun comes up over burnt-out wrecks and tracks in the snow. Nobody has passed. Behind the line the trains are rolling again.',
  objectives: [
    {
      id: 'waves',
      title: 'Repel all 9 attacks',
      hint: 'The radio tells the direction. Keep the tanks in the middle and move them to the side that is attacked.',
      done: (w, pid) => count(w, 'attack') >= LINE.attacks && intruders(w, pid).length === 0,
      progress: (w) => `${count(w, 'attack')}/${LINE.attacks}`,
    },
    {
      id: 'cross',
      title: 'Hold the Frozen Crossroads',
      hint: 'The flag in the middle must be ours at the end.',
      done: (w, pid) => count(w, 'attack') >= LINE.attacks && intruders(w, pid).length === 0 && pointHeld(w, pid, 'Frozen Crossroads'),
    },
  ],
  ordered: false,
  passive: true,
  config: config('russia', 'ru-winter-line', { mapId: 'snowfield', startingCredits: 5000, dayTime: 'night', weather: 'snow' }, [legion('Shadow Legion')]),
  zone: () => ({ x: 32, y: 32, radius: 6 }),
  failed: (w, pid) => (w.tick > SEC && !ofType(w, pid, 'headquarters').length ? 'The Headquarters has fallen' : null),
  setup: (w, pid) => {
    clearStart(w, pid);
    clearStart(w, foeOf(w, pid));
    build(w, pid, 'headquarters', 33, 33);
    build(w, pid, 'power-plant', 28, 34);
    build(w, pid, 'power-plant', 37, 31);
    build(w, pid, 'barracks', 28, 29);
    build(w, pid, 'war-factory', 34, 26);
    build(w, pid, 'defense-turret', 37, 27);
    build(w, pid, 'defense-turret', 28, 38);
    build(w, pid, 'defense-turret', 28, 27);
    // Two of the attacks bring a helicopter.
    build(w, pid, 'sam-site', 31, 26);
    build(w, pid, 'defense-turret', 37, 38);
    troops(w, pid, ['t90m-proryv', 't90m-proryv', 't90m-proryv', 'sam-vehicle', ...many('rifleman', 4), 'at-soldier', 'at-soldier', 'engineer', 'medic'], { x: 32, y: 31 });
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'They are out there in the snow. First attack in about one minute: dig in!');
    if (w.tick % SEC) return;
    const foe = foeOf(w, pid);
    const hq = ofType(w, pid, 'headquarters')[0];
    const t = w.tick / SEC - LINE.first;
    if (hq && t >= 0 && t % LINE.gap === 0 && count(w, 'attack') < LINE.attacks) {
      add(w, 'attack', 1);
      const n = count(w, 'attack');
      const side = (n - 1) % GATES.length;
      march(w, troops(w, foe, attack(n), GATES[side]), hq);
      // The last ones come from two sides.
      if (n >= 7) march(w, troops(w, foe, attack(n - 6), GATES[(side + 2) % GATES.length]), hq);
      if (n > 1) w.players[pid].credits += 1500;
      w.emit({ type: 'radio', text: `Attack ${n} of ${LINE.attacks} from the ${FROM[side]}` });
    }
    if (hq) pressOn(w, foe, hq);
  },
};

// ---------------------------------------------------------------- 2 · The Iron Ring

const RING = { town: { x: 32, y: 32, radius: 5 }, needed: 5, post: { x: 50, y: 50 } };
const garrison = (w: World, pid: PlayerId) => w.players.find((p) => p.id !== pid && p.team === w.players[pid].team)!.id;
const relieved = (w: World) => w.missionMarks.has('relieved');

const ironRing: MissionDef = {
  id: 'ru-iron-ring',
  title: 'The Iron Ring',
  subtitle: 'Industrial Zone · breakthrough',
  briefing:
    'For eleven days a garrison has held the refinery in the middle of the city, surrounded and short of everything. ' +
    'Your column is the only one that can still reach it: tanks, two flamethrower launchers and a company of infantry. ' +
    'Break the ring before the garrison falls, then destroy the command post that directs the siege.',
  debriefing: 'The gates of the refinery open from the inside. Nobody says much; they pass round bread and cigarettes, and the ring is history.',
  objectives: [
    {
      id: 'relieve',
      title: 'Reach the garrison with 5 units',
      hint: 'The marked circle in the middle of the city. The roads are blocked at the Rail Yard and in the west: the TOS-1A burns out what the tanks cannot pass.',
      done: (w) => relieved(w),
      progress: (w, pid) => `${Math.min(RING.needed, near(w.playerUnits(pid), RING.town).length)}/${RING.needed}`,
    },
    {
      id: 'post',
      title: 'Destroy the enemy command post',
      hint: 'A Headquarters in the south-east. The garrison joins you: take their tanks along.',
      done: (w, pid) => w.tick > SEC && theirs(w, pid, 'headquarters').length === 0,
    },
  ],
  ordered: false,
  passive: true,
  config: config('russia', 'ru-iron-ring', { mapId: 'industrial-zone', startingCredits: 0, dayTime: 'cycle', weather: 'rain' }, [
    legion('Garrison', { faction: 'russia', team: 0 }),
    legion('Shadow Legion'),
  ]),
  zone: (w) => (relieved(w) ? { ...RING.post, radius: 4 } : RING.town),
  failed: (w, pid) =>
    w.tick <= SEC
      ? null
      : !ofType(w, garrison(w, pid), 'headquarters').length
        ? 'The garrison has fallen'
        : w.playerUnits(pid).length < 3
          ? 'Too few soldiers are left to go on'
          : null,
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    const inside = garrison(w, pid);
    for (const p of w.players) clearStart(w, p.id);
    troops(w, pid, [...many('t90m-proryv', 4), 'tos1a-solntsepyok', 'tos1a-solntsepyok', ...many('spetsnaz', 3), ...many('rifleman', 3), 'at-soldier', 'at-soldier', 'engineer', 'medic', 'medic'], { x: 9, y: 9 });
    build(w, inside, 'headquarters', 31, 32);
    build(w, inside, 'defense-turret', 35, 35);
    build(w, inside, 'defense-turret', 35, 30);
    troops(w, inside, [...many('rifleman', 5), 'at-soldier', 'at-soldier'], { x: 34, y: 33 }, true);
    build(w, foe, 'headquarters', RING.post.x - 1, RING.post.y - 1);
    build(w, foe, 'power-plant', 54, 54);
    build(w, foe, 'defense-turret', 46, 48);
    build(w, foe, 'defense-turret', 49, 45);
    build(w, foe, 'defense-turret', 45, 51);
    troops(w, foe, [...many('main-battle-tank', 2), ...many('rifleman', 3), ...many('at-soldier', 2)], { x: 47, y: 46 }, true);
    // The ring: the Rail Yard, the west and the road between.
    build(w, foe, 'defense-turret', 30, 20);
    troops(w, foe, ['main-battle-tank', 'main-battle-tank', 'light-tank', ...many('rifleman', 4), ...many('at-soldier', 3)], { x: 32, y: 21 }, true);
    build(w, foe, 'defense-turret', 20, 31);
    troops(w, foe, ['main-battle-tank', 'light-tank', ...many('rifleman', 3), ...many('at-soldier', 3)], { x: 22, y: 33 }, true);
    troops(w, foe, ['light-tank', 'light-tank', ...many('rifleman', 3), 'at-soldier', 'at-soldier'], { x: 19, y: 18 }, true);
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'Garrison to column: we can hear your engines. Hurry, we are running out of shells!');
    if (w.tick % SEC) return;
    const foe = foeOf(w, pid);
    const inside = garrison(w, pid);
    const home = ofType(w, inside, 'headquarters')[0];
    if (!relieved(w)) {
      if (home && near(w.playerUnits(pid), RING.town).length >= RING.needed) {
        once(w, 'relieved');
        say(w, 'The ring is broken! The garrison joins you. Their command post is in the south-east.');
        troops(w, pid, [...many('t90m-proryv', 3), 'heavy-tank', 'at-soldier', 'at-soldier', 'rifleman', 'rifleman', 'medic'], { x: 34, y: 37 });
        for (const b of w.playerBuildings(inside)) b.hp = b.maxHp;
        return;
      }
      if (w.tick % (45 * SEC) === 0) {
        const n = w.tick / (45 * SEC);
        march(w, troops(w, foe, [...many('rifleman', 2 + Math.floor(n / 2)), ...(n % 2 ? [] : many('light-tank', 1))], { x: 53, y: n % 2 ? 37 : 22 }), RING.town);
      }
      if (home && home.hp < home.maxHp * 0.5) say(w, 'Garrison: the Headquarters is burning. We cannot hold much longer!');
    }
    pressOn(w, foe, RING.town);
  },
};

// ---------------------------------------------------------------- 3 · Hammer Blow

const CITY = ['City Center', 'Industrial South', 'Industrial North'];
const cityHeld = (w: World, pid: PlayerId) => CITY.filter((n) => pointHeld(w, pid, n)).length;

const hammerBlow: MissionDef = {
  id: 'ru-hammer-blow',
  title: 'Hammer Blow',
  subtitle: 'Urban Conflict · assault on the city',
  briefing:
    'The commander of the Legion sits in the south-east of the city, behind walls that no tank gets through quickly. ' +
    'But our rocket launchers stand ready outside: from the three squares of the city your observers can guide them. ' +
    'As long as you hold all three, a barrage falls on his base every 40 seconds. Then send in the tanks.',
  debriefing: 'The last barrage has fallen silent and dust hangs over the streets. In the cellar of the Headquarters a telephone rings, and nobody answers it.',
  objectives: [
    {
      id: 'squares',
      title: 'Hold all 3 squares of the city at once',
      hint: 'City Center, Industrial North and Industrial South. While you hold them, the launchers shell the enemy base.',
      done: (w, pid) => cityHeld(w, pid) === CITY.length,
      progress: (w, pid) => `${cityHeld(w, pid)}/${CITY.length}`,
    },
    {
      id: 'hq',
      title: 'Destroy the enemy Headquarters',
      hint: 'In the south-east. Let the barrage do its work and follow with heavy tanks.',
      done: (w, pid) => w.tick > SEC && theirs(w, pid, 'headquarters').length === 0,
    },
  ],
  ordered: false,
  config: config('russia', 'ru-hammer-blow', { mapId: 'urban-conflict', startingCredits: 10000, dayTime: 'cycle' }, [
    legion('Shadow Legion', { personality: 'warlord', difficulty: 'normal' }),
  ]),
  zone: (w, pid) => {
    const open = w.points.find((p) => p.team !== w.players[pid].team);
    if (open) return { x: open.x, y: open.y, radius: 3 };
    const hq = theirs(w, pid, 'headquarters')[0];
    return hq ? { x: hq.x, y: hq.y, radius: 4 } : null;
  },
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    build(w, pid, 'power-plant', 11, 4);
    build(w, pid, 'barracks', 5, 11);
    build(w, pid, 'war-factory', 11, 9);
    troops(w, pid, ['t90m-proryv', 't90m-proryv', 'rifleman', 'rifleman'], { x: 14, y: 14 });
    for (const [x, y] of [[49, 51], [51, 49]]) build(w, foe, 'defense-turret', x, y);
    for (const p of w.points) troops(w, foe, ['rifleman', 'rifleman', 'at-soldier'], { x: p.x, y: p.y }, true);
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'The launchers are loaded. Take the three squares, and we show them what a hammer is.');
    if (w.tick % SEC) return;
    if (cityHeld(w, pid) < CITY.length) return void w.missionMarks.delete('ready');
    if (once(w, 'ready')) say(w, 'All squares are ours. First barrage on its way!');
    const targets = w.playerBuildings(foeOf(w, pid));
    if ((w.tick - count(w, 'ready')) % (40 * SEC) || !targets.length) return;
    // From the edge of the base inwards.
    const centre = { x: 32, y: 32 };
    storyStrike(w, pid, 'thermobaric-barrage', targets.reduce((a, b) => (dist(b, centre) < dist(a, centre) ? b : a)), 18);
  },
};

export const RUSSIA: MissionDef[] = [winterLine, ironRing, hammerBlow];

// ================================================================ China

// ---------------------------------------------------------------- 1 · Rocket Rain

const RAIN = { batteries: 4, least: 4 };
/** Seconds between two rockets, by the number of batteries left. */
const PAUSE = [0, 90, 60, 45, 35];
const batteries = (w: World, pid: PlayerId) => theirs(w, pid, 'howitzer');

const rocketRain: MissionDef = {
  id: 'cn-rocket-rain',
  title: 'Rocket Rain',
  subtitle: 'River Crossing · artillery duel',
  briefing:
    'Rockets fall on our river port, one after the other, from four hidden batteries on the other bank. ' +
    'Your PHL-16 launchers shoot further than anything they have, but only at what somebody sees: send the drones ahead. ' +
    'Every battery you silence gives the port time to breathe. Then take the Central Bridge, so that they do not come back.',
  debriefing: 'The sirens stay quiet. On the quay the cranes start to move again, and children collect splinters that are still warm.',
  objectives: [
    {
      id: 'batteries',
      title: 'Destroy the 4 batteries',
      hint: 'South of the river; the circle marks the nearest one. Drones find them, the PHL-16 hits them from 16 tiles away.',
      done: (w, pid) => batteries(w, pid).length === 0,
      progress: (w, pid) => `${RAIN.batteries - batteries(w, pid).length}/${RAIN.batteries}`,
    },
    {
      id: 'bridge',
      title: 'Capture the Central Bridge',
      hint: 'Move ground units into the flag circle in the middle of the river.',
      done: (w, pid) => batteries(w, pid).length === 0 && pointHeld(w, pid, 'Central Bridge'),
    },
  ],
  ordered: true,
  passive: true,
  config: config('china', 'cn-rocket-rain', { mapId: 'river-crossing', startingCredits: 4000 }, [legion('Shadow Legion')]),
  zone: (w, pid) => (batteries(w, pid).length ? nearestOf(w, pid, batteries(w, pid), 4) : { x: 32, y: 32, radius: 3 }),
  failed: (w, pid) => (w.tick > SEC && w.playerBuildings(pid).length < RAIN.least ? 'The port is destroyed' : null),
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    clearStart(w, foe);
    build(w, pid, 'power-plant', 11, 4);
    build(w, pid, 'power-plant', 3, 12);
    build(w, pid, 'power-plant', 16, 4);
    build(w, pid, 'barracks', 5, 11);
    build(w, pid, 'war-factory', 12, 12);
    build(w, pid, 'resource-extractor', 14, 9);
    build(w, pid, 'field-hospital', 3, 2);
    troops(w, pid, ['phl16-mlrs', 'phl16-mlrs', 'type-99a', 'type-99a', ...many('rifleman', 4), 'at-soldier', 'at-soldier', 'engineer', 'engineer'], { x: 13, y: 20 });
    w.createUnit(pid, 'recon-drone', 14.5, 22.5);
    w.createUnit(pid, 'recon-drone', 16.5, 22.5);
    for (const [x, y] of [[14, 45], [28, 52], [38, 39], [55, 46]]) {
      build(w, foe, 'howitzer', x, y);
      build(w, foe, 'defense-turret', x + 3, y - 3);
      troops(w, foe, ['rifleman', 'rifleman', 'rifleman', 'at-soldier', 'at-soldier', 'light-tank'], { x: x + 1, y: y - 3 }, true);
    }
    troops(w, foe, ['main-battle-tank', 'light-tank', 'rifleman', 'rifleman', 'at-soldier', 'at-soldier'], { x: 32, y: 35 }, true);
    troops(w, foe, ['light-tank', 'light-tank', 'rifleman', 'rifleman', 'at-soldier'], { x: 11, y: 36 }, true);
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'Incoming rockets every half minute! Find the batteries on the other bank.');
    if (w.tick % SEC) return;
    const foe = foeOf(w, pid);
    const left = batteries(w, pid);
    const town = w.playerBuildings(pid);
    if (!town.length) return;
    if (left.length && w.tick - count(w, 'last') >= PAUSE[Math.min(4, left.length)] * SEC) {
      w.missionMarks.set('last', w.tick);
      add(w, 'shot', 1);
      storyStrike(w, foe, 'cruise-missile', town[(count(w, 'shot') * 5) % town.length], 1);
    }
    if (!left.length) say(w, 'No more launches! Now the Central Bridge.');
    // Now and then a raid across the river.
    if (left.length && w.tick >= 2 * MIN && w.tick % (100 * SEC) === 0) {
      march(w, troops(w, foe, ['rifleman', 'rifleman', 'rifleman', 'at-soldier', 'light-tank'], { x: 48, y: 46 }), town[0]);
      say(w, 'A raiding party is crossing the river towards the port.');
    }
    pressOn(w, foe, town[0]);
  },
};

// ---------------------------------------------------------------- 2 · The Long Voyage

const VOYAGE = { port: { x: 52, y: 32.5, radius: 4 }, groups: 4, gap: 70, needed: 6, wolves: 4 };
const freighters = (w: World, pid: PlayerId) => w.playerUnits(pid).filter((u) => u.type === 'landing-craft');
/** Transports still to sail. */
const waiting = (w: World) => (VOYAGE.groups - count(w, 'sailed')) * 2;
const wolves = (w: World, pid: PlayerId) => w.playerUnits(foeOf(w, pid)).filter((u) => u.type === 'submarine' && u.guard);

const longVoyage: MissionDef = {
  id: 'cn-long-voyage',
  title: 'The Long Voyage',
  subtitle: 'Strait Crossing · naval escort',
  briefing:
    'Eight transports with medicine and grain must pass the strait from west to east, two at a time. The Legion has laid submarines across the way and hides more in the bays. ' +
    'Your frigates and Patrol Boats find what lies under water, your Destroyers answer the coast. At least six transports must reach the port in the east.',
  debriefing: 'The harbour horns greet the ships one by one. On the last one a sailor paints a small submarine on the bridge, and crosses it out.',
  objectives: [
    {
      id: 'wolves',
      title: 'Sink the 4 submarines in the strait',
      hint: 'Only Patrol Boats and Frigates find them. Send these ahead and keep the transports back.',
      done: (w, pid) => w.tick > SEC && wolves(w, pid).length === 0,
      progress: (w, pid) => `${VOYAGE.wolves - wolves(w, pid).length}/${VOYAGE.wolves}`,
    },
    {
      id: 'arrive',
      title: 'Bring 6 transports to the port in the east',
      hint: 'The marked circle. The transports are the Landing Craft; they are unarmed, and two more arrive in the west every 70 seconds.',
      done: (w) => count(w, 'delivered') >= VOYAGE.needed,
      progress: (w) => `${count(w, 'delivered')}/${VOYAGE.needed}`,
    },
  ],
  ordered: false,
  passive: true,
  config: config('china', 'cn-long-voyage', { mapId: 'strait-crossing', startingCredits: 0, dayTime: 'cycle', weather: 'rain' }, [legion('Shadow Legion', { faction: 'pacific' })]),
  zone: () => VOYAGE.port,
  failed: (w, pid) => (freighters(w, pid).length + waiting(w) + count(w, 'delivered') < VOYAGE.needed ? 'Too many transports were lost' : null),
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    clearStart(w, pid);
    clearStart(w, foe);
    const ship = (owner: PlayerId, type: UnitTypeId, x: number, y: number) => {
      const u = w.createUnit(owner, type, x + 0.5, y + 0.5);
      if (owner !== foe) return;
      u.guard = true;
      w.issue({ type: 'hold', player: foe, units: [u.id] });
    };
    for (const y of [31, 34]) ship(pid, 'landing-craft', 10, y);
    add(w, 'sailed', 1);
    for (const y of [31, 34]) ship(pid, 'destroyer', 13, y);
    for (const y of [30, 33, 35]) ship(pid, 'escort-frigate', 16, y);
    for (const y of [31, 34]) ship(pid, 'patrol-boat', 18, y);
    for (const [x, y] of [[27, 31], [29, 34], [40, 30], [42, 34]]) ship(foe, 'submarine', x, y);
    for (const [x, y] of [[33, 32], [35, 34], [46, 31]]) ship(foe, 'patrol-boat', x, y);
    build(w, foe, 'howitzer', 30, 41);
    troops(w, foe, ['rifleman', 'rifleman'], { x: 32, y: 40 }, true);
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'Convoy ready to sail. Contacts under water ahead: frigates to the front!');
    for (const u of freighters(w, pid))
      if (dist(u, VOYAGE.port) <= VOYAGE.port.radius) {
        w.retire(u);
        add(w, 'delivered', 1);
        w.emit({ type: 'radio', text: 'A transport has reached the port.' });
      }
    if (w.tick % SEC) return;
    const foe = foeOf(w, pid);
    if (waiting(w) && w.tick % (VOYAGE.gap * SEC) === 0) {
      add(w, 'sailed', 1);
      for (const y of [31, 34]) w.createUnit(pid, 'landing-craft', 10.5, y + 0.5);
      w.emit({ type: 'radio', text: `Transports ${count(w, 'sailed') * 2 - 1} and ${count(w, 'sailed') * 2} of 8 are ready in the west` });
    }
    const goal = freighters(w, pid)[0];
    if (!goal) return;
    // Every 40 seconds something else: helicopters, submarines from the bays, fast boats.
    if (w.tick >= 45 * SEC && (w.tick - 45 * SEC) % (40 * SEC) === 0) {
      add(w, 'raid', 1);
      const n = count(w, 'raid');
      if (n % 3 === 1) {
        say(w, 'Helicopters from the south! The frigates have the missiles for them.');
        march(w, troops(w, foe, many('attack-helicopter', n > 3 ? 2 : 1), { x: 34, y: 61 }), goal);
      } else {
        say(w, 'More submarines and fast boats are coming out of the bays!');
        const x = n % 3 === 2 ? 48.5 : 15.5;
        const types: UnitTypeId[] = n > 3 ? ['submarine', 'submarine', 'patrol-boat'] : ['submarine', 'patrol-boat'];
        types.forEach((type, i) => march(w, [w.createUnit(foe, type, x, (x > 30 ? 24.5 : 40.5) + i * 1.5)], goal));
      }
    }
    pressOn(w, foe, goal);
  },
};

// ---------------------------------------------------------------- 3 · Three Keys

const KEYS = { stations: [{ x: 18, y: 34 }, { x: 40, y: 16 }, { x: 34, y: 38 }], fort: { x: 52, y: 52 } };
const keys = (w: World) => count(w, 'keys');

const threeKeys: MissionDef = {
  id: 'cn-three-keys',
  title: 'Three Keys',
  subtitle: 'Forest Warfare · capture, then strike',
  briefing:
    'The fortress of the Legion in the forest is run by computers: every turret and every missile obeys one network, and three radar stations are its keys. ' +
    'Do not destroy them, capture them with your Engineers. With all three keys we switch the fortress off, and the marines walk in.',
  debriefing: 'One after the other the lights of the fortress go out. The turrets lower their barrels as if they were bowing, and the forest belongs to the birds again.',
  objectives: [
    {
      id: 'keys',
      title: 'Capture the 3 radar stations',
      hint: 'Clear the guards, then select an Engineer and right-click the station. The circle marks the nearest one.',
      done: (w) => keys(w) >= 3,
      progress: (w) => `${Math.min(3, keys(w))}/3`,
    },
    {
      id: 'fort',
      title: 'Destroy the Headquarters of the fortress',
      hint: 'In the south-east. Without the keys its defences are deadly; with them they are switched off.',
      done: (w, pid) => w.tick > SEC && theirs(w, pid, 'headquarters').length === 0,
    },
  ],
  ordered: true,
  passive: true,
  config: config('china', 'cn-three-keys', { mapId: 'forest-warfare', startingCredits: 0, dayTime: 'night' }, [legion('Shadow Legion')]),
  zone: (w, pid) => {
    const open = theirs(w, pid, 'radar-station');
    return keys(w) < 3 && open.length ? nearestOf(w, pid, open, 3) : { ...KEYS.fort, radius: 5 };
  },
  failed: (w, pid) => (w.playerUnits(pid).length < 3 ? 'Too few soldiers are left to go on' : null),
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    clearStart(w, pid);
    clearStart(w, foe);
    troops(w, pid, [...many('sea-dragon', 8), ...many('type-99a', 3), 'at-soldier', 'at-soldier', 'at-soldier', 'sniper', 'engineer', 'engineer', 'engineer', 'medic', 'medic'], { x: 8, y: 9 });
    for (const s of KEYS.stations) {
      build(w, foe, 'radar-station', s.x, s.y);
      build(w, foe, 'defense-turret', s.x + 3, s.y - 2);
      troops(w, foe, ['rifleman', 'rifleman', 'at-soldier'], { x: s.x - 1, y: s.y - 2 }, true);
    }
    build(w, foe, 'headquarters', KEYS.fort.x - 1, KEYS.fort.y - 1);
    build(w, foe, 'power-plant', 56, 48);
    build(w, foe, 'power-plant', 48, 56);
    for (const [x, y] of [[47, 48], [50, 46], [45, 51]]) build(w, foe, 'defense-turret', x, y);
    for (const [x, y] of [[49, 49], [54, 46]]) build(w, foe, 'howitzer', x, y);
    troops(w, foe, ['rifleman', 'rifleman', 'rifleman', 'at-soldier', 'main-battle-tank'], { x: 47, y: 45 }, true);
    for (const [a, b] of [
      [{ x: 26, y: 14 }, { x: 24, y: 30 }],
      [{ x: 44, y: 30 }, { x: 30, y: 46 }],
    ]) {
      const patrol = troops(w, foe, many('rifleman', 3), a);
      w.issue({ type: 'patrol', player: foe, units: patrol.map((u) => u.id), x: b.x, y: b.y });
    }
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'Three stations, three keys. Do not shoot at them: the Engineers take them over.');
    if (w.tick % SEC) return;
    const foe = foeOf(w, pid);
    // Shots do not break what we need whole.
    for (const b of theirs(w, pid, 'radar-station')) b.hp = b.maxHp;
    for (const b of ofType(w, pid, 'radar-station'))
      if (once(w, `key:${b.id}`)) {
        add(w, 'keys', 1);
        w.emit({ type: 'radio', text: `Key ${keys(w)} of 3 is ours: reinforcements are coming through the forest` });
        troops(w, pid, ['type-99a', 'type-99a', 'sea-dragon', 'sea-dragon', 'at-soldier', 'medic', 'engineer'], { x: b.x - 3, y: b.y - 3 });
      }
    if (keys(w) >= 3) {
      if (once(w, 'off')) {
        say(w, 'We are in their network: the fortress is switched off. Go in!');
      }
      for (const b of w.playerBuildings(foe)) if (b.def.weapon) b.stunnedUntil = w.tick + 2 * SEC;
      return;
    }
    // Without Engineers no key: others follow.
    if (!w.playerUnits(pid).some((u) => u.type === 'engineer')) {
      if (once(w, 'wait')) return;
      if (w.tick - count(w, 'wait') < 40 * SEC) return;
      w.missionMarks.delete('wait');
      troops(w, pid, ['engineer', 'engineer'], { x: 8, y: 9 });
      w.emit({ type: 'radio', text: 'New Engineers have arrived in the north-west.' });
    }
  },
};

export const CHINA: MissionDef[] = [rocketRain, longVoyage, threeKeys];
