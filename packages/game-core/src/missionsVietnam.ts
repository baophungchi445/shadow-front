import { hypot } from '@shadow-front/game-data';
import type { BuildingTypeId, MatchConfig, MatchSlot, PlayerId, UnitTypeId } from '@shadow-front/shared-types';
import { BALANCE, BUILDINGS, DEFAULT_UNIT_CAP } from '@shadow-front/game-data';
import type { MissionDef } from './missions';
import type { Building, Unit } from './types';
import { airlift } from './systems/powers';
import type { World } from './world';

/*
 * v0.30: the Vietnam campaign. A made-up story of today: the Shadow Legion lands and the people's army throws it out again.
 * These missions decide themselves when they are won or lost (`scripted`), and a `script` runs after every tick.
 */

const SEC = 20;
type Spot = { x: number; y: number };

const dist = (a: Spot, b: Spot) => hypot(a.x - b.x, a.y - b.y);
const foeOf = (w: World, pid: PlayerId) => w.players.find((p) => p.team !== w.players[pid].team)!.id;
const pointHeld = (w: World, pid: PlayerId, name: string) => w.points.some((p) => p.name === name && p.team === w.players[pid].team);

/** True the first time it is asked for `key`. */
function once(w: World, key: string): boolean {
  if (w.missionMarks.has(key)) return false;
  w.missionMarks.set(key, w.tick);
  return true;
}
const count = (w: World, key: string) => w.missionMarks.get(key) ?? 0;
const add = (w: World, key: string, n: number) => w.missionMarks.set(key, count(w, key) + n);

/** A radio message, shown once. */
function say(w: World, text: string): void {
  if (once(w, `say:${text}`)) w.emit({ type: 'radio', text });
}

/** Puts a finished building on the free ground nearest to (x, y). */
function build(w: World, pid: PlayerId, type: BuildingTypeId, x: number, y: number): Building {
  const d = BUILDINGS[type];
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
function troops(w: World, pid: PlayerId, types: UnitTypeId[], at: Spot, guard = false): Unit[] {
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

const many = (type: UnitTypeId, n: number) => Array<UnitTypeId>(n).fill(type);
const march = (w: World, units: Unit[], to: Spot) => {
  if (units.length) w.issue({ type: 'move', player: units[0].owner, units: units.map((u) => u.id), x: to.x, y: to.y, attackMove: true });
};

/** Takes away the standard start of a player. */
function clearStart(w: World, pid: PlayerId): void {
  for (const b of w.playerBuildings(pid)) w.removeBuilding(b);
  for (const u of w.playerUnits(pid)) w.retire(u);
}

/** Middle of a group. */
function centre(units: Unit[]): Spot {
  return { x: units.reduce((s, u) => s + u.x, 0) / units.length, y: units.reduce((s, u) => s + u.y, 0) / units.length };
}

const legion = (name: string, extra: Partial<MatchSlot> = {}): MatchSlot => ({
  kind: 'ai',
  name,
  faction: 'iron',
  team: 1,
  difficulty: 'normal',
  personality: 'warlord',
  ...extra,
});

const config = (id: string, m: Omit<MatchConfig, 'seed' | 'slots' | 'mission'>, others: MatchSlot[]) => (name: string, seed: number): MatchConfig => ({
  mission: 'annihilation',
  unitCap: DEFAULT_UNIT_CAP,
  scripted: true,
  campaignMission: id,
  ...m,
  seed,
  slots: [{ kind: 'human', name, faction: 'vietnam', team: 0 }, ...others],
});

// ---------------------------------------------------------------- 1 · Night Raid

const RAID = { camp: { x: 31, y: 31 }, guns: [{ x: 41, y: 43 }, { x: 55, y: 42 }, { x: 29, y: 50 }], exit: { x: 8, y: 50, radius: 5 }, survivors: 4 };
const left = (w: World, pid: PlayerId, type: BuildingTypeId) => w.playerBuildings(foeOf(w, pid)).filter((b) => b.type === type).length;

function nearestGun(w: World, pid: PlayerId) {
  const guns = w.playerBuildings(foeOf(w, pid)).filter((b) => b.type === 'howitzer');
  const own = w.playerUnits(pid);
  const at = own.length ? centre(own) : RAID.camp;
  const g = guns.reduce((a, b) => (dist(b, at) < dist(a, at) ? b : a));
  return { x: g.x, y: g.y, radius: 3 };
}

const nightRaid: MissionDef = {
  id: 'vn-night-raid',
  title: 'Night Raid',
  subtitle: 'Forest Warfare · commandos, no base',
  briefing:
    'The Shadow Legion has landed on our coast. Its radar in the forest guides three heavy howitzers that shell our villages every night. ' +
    'Twelve sappers slip through the trees after dark. Silence the radar, blow up the guns, and bring your people home. There are no reinforcements to waste: every soldier counts.',
  debriefing: 'The guns are silent. For the first time in weeks the villages sleep through the night, and the Legion knows that the forest is not theirs.',
  objectives: [
    {
      id: 'radar',
      title: 'Destroy the enemy radar',
      hint: 'It stands in the clearing in the middle of the forest. While it works, the guns see you everywhere. Without its Power Plants it is blind too.',
      done: (w, pid) => left(w, pid, 'radar-station') === 0,
    },
    {
      id: 'guns',
      title: 'Blow up the 3 howitzers',
      hint: 'They stand far apart in the south; the circle marks the nearest one. Without the radar they cannot aim, only their guards can stop you.',
      done: (w, pid) => left(w, pid, 'howitzer') === 0,
      progress: (w, pid) => `${3 - left(w, pid, 'howitzer')}/3`,
    },
    {
      id: 'home',
      title: 'Bring at least 4 soldiers to the meeting point',
      hint: 'The marked circle in the south-west of the forest. The hunters are behind you: do not stop to fight.',
      done: (w, pid) => w.playerUnits(pid).filter((u) => dist(u, RAID.exit) <= RAID.exit.radius).length >= RAID.survivors,
      progress: (w, pid) => `${w.playerUnits(pid).filter((u) => dist(u, RAID.exit) <= RAID.exit.radius).length}/${RAID.survivors}`,
    },
  ],
  ordered: true,
  passive: true,
  config: config('vn-night-raid', { mapId: 'forest-warfare', startingCredits: 0, dayTime: 'night' }, [legion('Shadow Legion')]),
  zone: (w, pid) =>
    left(w, pid, 'radar-station')
      ? { ...RAID.camp, radius: 4 }
      : left(w, pid, 'howitzer')
        ? nearestGun(w, pid)
        : RAID.exit,
  failed: (w, pid) => (w.playerUnits(pid).length < RAID.survivors ? 'Too few soldiers are left to go on' : null),
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    clearStart(w, pid);
    clearStart(w, foe);
    troops(w, pid, [...many('dac-cong', 8), 'sniper', 'at-soldier', 'at-soldier', 'medic'], { x: 8, y: 11 });
    build(w, foe, 'radar-station', RAID.camp.x, RAID.camp.y);
    build(w, foe, 'power-plant', 34, 30);
    build(w, foe, 'power-plant', 34, 34);
    build(w, foe, 'defense-turret', 29, 34);
    for (const g of RAID.guns) build(w, foe, 'howitzer', g.x, g.y);
    troops(w, foe, many('rifleman', 4), { x: 28, y: 29 }, true);
    troops(w, foe, many('rifleman', 3), { x: 31, y: 35 }, true);
    for (const g of RAID.guns) troops(w, foe, many('rifleman', 3), { x: g.x + 1, y: g.y - 2 }, true);
    troops(w, foe, ['rifleman', 'rifleman'], { x: 18, y: 20 }, true);
    // Two patrols between the camp and the guns.
    for (const [a, b] of [
      [{ x: 24, y: 21 }, { x: 36, y: 21 }],
      [{ x: 40, y: 37 }, { x: 50, y: 42 }],
    ]) {
      const patrol = troops(w, foe, ['rifleman', 'rifleman', 'rifleman'], a);
      w.issue({ type: 'patrol', player: foe, units: patrol.map((u) => u.id), x: b.x, y: b.y });
    }
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'Commandos in position. The radar is in the clearing ahead: stay together and stay quiet.');
    if (w.tick % SEC) return;
    const own = w.playerUnits(pid);
    if (!own.length) return;
    if (!left(w, pid, 'radar-station')) {
      // Blind without the radar.
      for (const b of w.playerBuildings(foeOf(w, pid))) if (b.type === 'howitzer') b.stunnedUntil = w.tick + 2 * SEC;
      if (once(w, 'tunnel')) {
        say(w, 'Radar destroyed! Local guerrillas come out of their tunnels and join you. Now the guns.');
        const at = centre(own);
        troops(w, pid, [...many('dac-cong', 4), 'at-soldier', 'at-soldier', 'medic'], at);
        w.addSmoke(at.x, at.y, pid);
      }
      // The camp is awake: hunters come from the enemy base again and again.
      if ((w.tick - count(w, 'tunnel')) % (80 * SEC) === 50 * SEC) {
        const foe = foeOf(w, pid);
        march(w, troops(w, foe, ['rifleman', 'rifleman', 'rifleman', 'recon-vehicle'], { x: 55, y: 52 }), centre(own));
        say(w, 'They are sending hunters after you. Keep moving!');
      }
    }
    if (!left(w, pid, 'howitzer') && !left(w, pid, 'radar-station')) say(w, 'All guns destroyed. Go to the meeting point in the south-west, the boats are waiting.');
  },
};

// ---------------------------------------------------------------- 2 · The Supply Road

const ROAD = { depot: { x: 52, y: 53, radius: 5 }, trucks: 5, needed: 3 };
const trucks = (w: World, pid: PlayerId) => w.playerUnits(pid).filter((u) => u.type === 'ore-truck');

const supplyRoad: MissionDef = {
  id: 'vn-supply-road',
  title: 'The Supply Road',
  subtitle: 'Highland Pass · convoy',
  briefing:
    'Our front in the south has fuel for one more day. Five trucks must cross the highlands tonight, and there is only one road: through the hill town the Legion has blocked. ' +
    'Clear the town, keep the trucks behind your tanks and watch the sky. At least three trucks must reach the depot in the south-east.',
  debriefing: 'The trucks roll into the depot with their lights off. The front holds, and the road that nobody could close has done its work again.',
  objectives: [
    {
      id: 'town',
      title: 'Break the roadblock at the Town Square',
      hint: 'Send the tanks ahead and take the flag in the middle of the town. Leave the trucks behind until the road is free.',
      done: (w, pid) => pointHeld(w, pid, 'Town Square'),
    },
    {
      id: 'deliver',
      title: 'Bring 3 trucks to the depot',
      hint: 'The marked circle in the south-east. The trucks are unarmed: more ambushes wait along the way.',
      done: (w) => count(w, 'delivered') >= ROAD.needed,
      progress: (w) => `${count(w, 'delivered')}/${ROAD.needed}`,
    },
  ],
  ordered: false,
  passive: true,
  config: config('vn-supply-road', { mapId: 'highland-pass', startingCredits: 0, dayTime: 'night', weather: 'rain' }, [legion('Shadow Legion')]),
  zone: () => ROAD.depot,
  failed: (w, pid) => (trucks(w, pid).length + count(w, 'delivered') < ROAD.needed ? 'Too many trucks were lost' : null),
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    clearStart(w, pid);
    clearStart(w, foe);
    troops(w, pid, many('ore-truck', ROAD.trucks), { x: 6, y: 6 });
    troops(w, pid, ['t54m3', 't54m3', 't54m3', 'sam-vehicle', 'sam-vehicle', 'engineer', ...many('rifleman', 4), 'at-soldier', 'at-soldier'], { x: 11, y: 11 });
    build(w, foe, 'defense-turret', 26, 30);
    build(w, foe, 'defense-turret', 26, 34);
    troops(w, foe, ['rifleman', 'rifleman', 'rifleman', 'at-soldier', 'at-soldier', 'light-tank', 'light-tank'], { x: 32, y: 32 }, true);
    // Ambushes: before the town, behind it, and one for those who take the road round it.
    troops(w, foe, ['rifleman', 'rifleman', 'at-soldier'], { x: 13, y: 26 }, true);
    troops(w, foe, ['rifleman', 'rifleman', 'at-soldier', 'at-soldier', 'light-tank', 'light-tank'], { x: 51, y: 42 }, true);
    troops(w, foe, ['light-tank', 'light-tank', 'at-soldier', 'rifleman', 'rifleman'], { x: 40, y: 11 }, true);
    troops(w, foe, ['light-tank', 'light-tank', 'at-soldier', 'rifleman', 'rifleman'], { x: 18, y: 51 }, true);
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'Convoy ready. Tanks first, trucks behind. The Legion holds the town on the hill.');
    for (const u of trucks(w, pid))
      if (dist(u, ROAD.depot) <= ROAD.depot.radius) {
        w.retire(u);
        add(w, 'delivered', 1);
        w.emit({ type: 'radio', text: 'A truck has reached the depot.' });
      }
    if (w.tick % SEC) return;
    const foe = foeOf(w, pid);
    const own = trucks(w, pid);
    if (pointHeld(w, pid, 'Town Square')) {
      if (once(w, 'help')) {
        say(w, 'The town is free. Local militia join the convoy.');
        troops(w, pid, ['rifleman', 'rifleman', 'at-soldier', 'at-soldier', 'medic'], { x: 32, y: 33 });
      }
    }
    // Helicopters look for the trucks.
    if (own.length && w.tick >= 60 * SEC && (w.tick - 60 * SEC) % (45 * SEC) === 0 && count(w, 'air') < 5) {
      add(w, 'air', 1);
      say(w, 'Helicopters from the east! Keep the Mobile SAMs close to the trucks.');
      const n = count(w, 'air') > 1 ? 2 : 1;
      march(w, troops(w, foe, many('attack-helicopter', n), { x: 61, y: 20 }), own[0]);
    }
    // Those that lost sight of the convoy go on searching.
    if (own.length && w.tick % (5 * SEC) === 0)
      march(w, w.playerUnits(foe).filter((u) => u.air && u.order.type === 'idle' && u.targetId === null), own[0]);
  },
};

// ---------------------------------------------------------------- 3 · Nights Over the City

const CITY = { raids: 8, first: 60, gap: 50, min: 2 };
/** Aircraft of raid `n` (1-based). */
const raid = (n: number): UnitTypeId[] => [
  ...many('attack-helicopter', n % 2 ? 1 + Math.floor(n / 3) : 1),
  ...many('bomber', n >= 2 ? Math.ceil(n / 3) : 0),
  ...many('fighter-jet', n >= 4 ? Math.floor(n / 4) : 0),
];
const raiders = (w: World, pid: PlayerId) => w.playerUnits(foeOf(w, pid)).filter((u) => u.air);
const shotDown = (w: World, pid: PlayerId) => count(w, 'sent') - raiders(w, pid).length;
const plants = (w: World, pid: PlayerId) => w.playerBuildings(pid).filter((b) => b.type === 'power-plant');

const cityNights: MissionDef = {
  id: 'vn-city-nights',
  title: 'Nights Over the City',
  subtitle: 'Urban Conflict · air defence',
  briefing:
    'They could not stop us on the ground, so now they come by air. Eight raids are heading for the power stations that keep the city alive. ' +
    'Build your air defences between the raids, light no fires and keep the lights on. If fewer than two Power Plants are left, the city falls silent.',
  debriefing: 'Morning comes. The streets are full of smoke, but the lamps are burning. The bombers will not return.',
  objectives: [
    {
      id: 'kills',
      title: 'Shoot down 12 aircraft',
      hint: 'SAM Sites, Mobile SAMs and jets hit aircraft. Build some on every side of the Power Plants, not all in one place.',
      done: (w, pid) => shotDown(w, pid) >= 12,
      progress: (w, pid) => `${Math.min(12, shotDown(w, pid))}/12`,
    },
    {
      id: 'raids',
      title: 'Survive all 8 raids',
      hint: 'At least 2 Power Plants must stand. Repair between the raids: they come every 50 seconds from the east.',
      done: (w, pid) => count(w, 'raid') >= CITY.raids && raiders(w, pid).length === 0,
      progress: (w) => `${count(w, 'raid')}/${CITY.raids}`,
    },
  ],
  ordered: false,
  passive: true,
  config: config('vn-city-nights', { mapId: 'urban-conflict', startingCredits: 5000, dayTime: 'night' }, [legion('Legion Air Wing')]),
  zone: () => null,
  failed: (w, pid) =>
    plants(w, pid).filter((b) => b.complete).length < CITY.min
      ? 'The city lies in the dark'
      : w.playerBuildings(pid).some((b) => b.type === 'headquarters')
        ? null
        : 'The Headquarters has fallen',
  setup: (w, pid) => {
    clearStart(w, foeOf(w, pid));
    for (const [x, y] of [[11, 3], [12, 8], [10, 12], [4, 12], [2, 3]]) build(w, pid, 'power-plant', x, y);
    build(w, pid, 'barracks', 6, 11);
    build(w, pid, 'war-factory', 12, 5);
    build(w, pid, 'resource-extractor', 12, 10);
    build(w, pid, 'sam-site', 14, 5);
    build(w, pid, 'sam-site', 10, 9);
    troops(w, pid, ['sam-vehicle', 'engineer', 'engineer'], { x: 10, y: 7 });
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'Radar shows aircraft gathering in the east. First raid in one minute!');
    if (w.tick % SEC) return;
    const foe = foeOf(w, pid);
    const t = w.tick / SEC - CITY.first;
    if (t >= 0 && t % CITY.gap === 0 && count(w, 'raid') < CITY.raids) {
      add(w, 'raid', 1);
      const n = count(w, 'raid');
      const types = raid(n);
      add(w, 'sent', types.length);
      // Later raids split up and also come from the south.
      types.forEach((type, i) => troops(w, foe, [type], n > 3 && i % 2 ? { x: 14 + i, y: 61 } : { x: 61, y: 6 + i * 2 }));
      w.emit({ type: 'radio', text: n === CITY.raids ? 'Last raid! Everything they have left is coming.' : `Raid ${n} of ${CITY.raids}: ${types.length} aircraft` });
    }
    if (w.tick % (2 * SEC)) return;
    // Every aircraft without a job takes the next power station.
    const targets = plants(w, pid);
    const goals = targets.length ? targets : w.playerBuildings(pid);
    if (goals.length)
      for (const u of raiders(w, pid))
        if (u.order.type === 'idle') {
          const g = goals[(u.id + Math.floor(w.tick / 200)) % goals.length];
          if (u.type === 'fighter-jet' || !w.issue({ type: 'attackGround', player: foe, units: [u.id], x: g.x, y: g.y }).ok) march(w, [u], g);
        }
  },
};

// ---------------------------------------------------------------- 4 · Sea Wolf

const FLEET = { x: 32, y: 32 };
const carrier = (w: World, pid: PlayerId) => w.playerUnits(foeOf(w, pid)).find((u) => u.guard && u.type === 'aircraft-carrier');

const seaWolf: MissionDef = {
  id: 'vn-sea-wolf',
  title: 'Sea Wolf',
  subtitle: 'Strait Crossing · sink the carrier',
  briefing:
    'The bombers came from a ship: an aircraft carrier with its escorts lies in the strait and supplies the landing force on the south shore. ' +
    'Your yard is ready. Submarines get closest, missiles reach furthest. Sink the carrier, then put troops ashore on the South Shore.',
  debriefing: 'The carrier goes down in the strait it wanted to rule. Without supplies the landing force retreats into the highlands, to its last stronghold.',
  objectives: [
    {
      id: 'carrier',
      title: 'Sink the aircraft carrier',
      hint: 'It lies in the middle of the strait. Its frigates hunt submarines: attack with several ships at once and build SAM Sites against its jets.',
      done: (w) => w.missionMarks.has('sunk'),
    },
    {
      id: 'shore',
      title: 'Capture the South Shore',
      hint: 'Load infantry and tanks into a Landing Craft (right-click it), sail across and unload (U), or fly in with helicopters.',
      done: (w, pid) => w.missionMarks.has('sunk') && pointHeld(w, pid, 'South Shore'),
    },
  ],
  ordered: true,
  config: config('vn-sea-wolf', { mapId: 'strait-crossing', startingCredits: 9000 }, [
    legion('Landing Force', { faction: 'pacific', personality: 'warlord' }),
  ]),
  zone: (w, pid) => {
    const c = carrier(w, pid);
    return c ? { x: c.x, y: c.y, radius: 4 } : { x: 32, y: 41.5, radius: 3 };
  },
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    build(w, pid, 'power-plant', 11, 4);
    build(w, pid, 'power-plant', 11, 8);
    build(w, pid, 'barracks', 5, 11);
    build(w, pid, 'war-factory', 14, 4);
    build(w, pid, 'naval-yard', 11, 15);
    build(w, pid, 'research-center', 3, 3);
    build(w, pid, 'sam-site', 12, 11);
    for (const [type, x, y] of [
      ['aircraft-carrier', FLEET.x, FLEET.y],
      ['escort-frigate', FLEET.x - 4, FLEET.y],
      ['escort-frigate', FLEET.x + 4, FLEET.y],
      ['patrol-boat', FLEET.x - 2, FLEET.y - 2],
    ] as [UnitTypeId, number, number][]) {
      const u = w.createUnit(foe, type, x, y);
      u.guard = true;
      w.issue({ type: 'hold', player: foe, units: [u.id] });
    }
    for (const [type, x] of [['submarine', 15], ['submarine', 16], ['patrol-boat', 15]] as [UnitTypeId, number][])
      w.createUnit(pid, type, x + 0.5, type === 'submarine' ? 24.5 : 22.5);
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'The carrier is in the middle of the strait. Two of our submarines are waiting in the bay.');
    if (w.tick % SEC || w.missionMarks.has('sunk')) return;
    if (!carrier(w, pid)) {
      once(w, 'sunk');
      say(w, 'The carrier is sinking! Now take the South Shore.');
    }
  },
};

// ---------------------------------------------------------------- 5 · The Valley

const VALLEY = { hq: { x: 33, y: 37 }, field: { x: 24, y: 21 }, airlift: 120 };

const theValley: MissionDef = {
  id: 'vn-valley',
  title: 'The Valley',
  subtitle: 'Highland Pass · final battle',
  briefing:
    'The last of the Legion has dug in inside the walled town and trusts its airlift: every two minutes a transport drops fresh troops, as long as the airfield works. ' +
    'Your allies come from the south-east, you from the north-west. Ring the valley, cut the airlift, then take the Headquarters. This is where it ends.',
  debriefing: 'The flag goes up over the bunker. The valley is quiet; the soldiers sit down where they stand and laugh. The country is free, and the road home is open.',
  objectives: [
    {
      id: 'airfield',
      title: 'Destroy the airfield',
      hint: 'It lies in the north-west of the town. Artillery on the edge of the valley reaches it; as long as it stands, paratroopers keep coming.',
      done: (w) => w.missionMarks.has('cut'),
    },
    {
      id: 'hq',
      title: 'Take the enemy Headquarters',
      hint: 'In the south of the town. Destroy it, or capture it with an Engineer.',
      done: (w, pid) => w.tick > SEC && !w.playerBuildings(foeOf(w, pid)).some((b) => b.type === 'headquarters'),
    },
  ],
  ordered: false,
  config: config('vn-valley', { mapId: 'highland-pass', startingCredits: 12000, dayTime: 'cycle' }, [
    legion('Highland Division', { faction: 'vietnam', team: 0, difficulty: 'hard', personality: 'warlord' }),
    legion('Shadow Legion', { personality: 'fortress', difficulty: 'easy' }),
  ]),
  zone: (w) => (w.missionMarks.has('cut') ? { ...VALLEY.hq, radius: 4 } : { x: VALLEY.field.x + 1.5, y: VALLEY.field.y + 1.5, radius: 3.5 }),
  setup: (w, pid) => {
    const foe = foeOf(w, pid);
    clearStart(w, foe);
    // They live on what the airlift brings.
    w.players[foe].credits = 500;
    build(w, pid, 'power-plant', 3, 10);
    build(w, pid, 'barracks', 10, 4);
    build(w, pid, 'sam-site', 10, 9);
    build(w, foe, 'headquarters', VALLEY.hq.x - 1, VALLEY.hq.y - 1);
    build(w, foe, 'airfield', VALLEY.field.x, VALLEY.field.y);
    build(w, foe, 'power-plant', 36, 23);
    build(w, foe, 'power-plant', 39, 25);
    build(w, foe, 'power-plant', 25, 39);
    build(w, foe, 'barracks', 37, 38);
    build(w, foe, 'war-factory', 39, 28);
    build(w, foe, 'resource-extractor', 40, 35);
    // Strongpoints at the four gates.
    for (const [x, y] of [[30, 21], [34, 21], [30, 43], [34, 43], [22, 30], [22, 34], [42, 30], [42, 34]]) build(w, foe, 'defense-turret', x, y);
    for (const [x, y] of [[29, 24], [38, 32]]) build(w, foe, 'sam-site', x, y);
    troops(w, foe, ['rifleman', 'rifleman', 'at-soldier', 'main-battle-tank'], { x: 27, y: 31 }, true);
    troops(w, foe, ['rifleman', 'rifleman', 'at-soldier', 'main-battle-tank'], { x: 36, y: 31 }, true);
    troops(w, foe, ['rifleman', 'rifleman', 'at-soldier', 'recon-vehicle'], { x: 32, y: 33 });
  },
  script: (w, pid) => {
    if (w.tick === 2 * SEC) say(w, 'The town is surrounded. Cut the airlift first: their airfield is in the north-west of the town.');
    if (w.tick % SEC || w.missionMarks.has('cut')) return;
    const foe = foeOf(w, pid);
    if (!w.playerBuildings(foe).some((b) => b.type === 'airfield')) {
      once(w, 'cut');
      say(w, 'The airfield is burning. No more reinforcements for them. Forward to the Headquarters!');
      return;
    }
    if (w.tick % (VALLEY.airlift * SEC) === 0) {
      const n = w.tick / (VALLEY.airlift * SEC);
      airlift(w, foe, { x: 32, y: 32 }, [...many('rifleman', 3), 'at-soldier', ...(n % 4 === 0 ? many('light-tank', 1) : [])]);
      say(w, 'A transport drops paratroopers over the town. The airfield must go!');
    }
  },
};

export const VIETNAM: MissionDef[] = [nightRaid, supplyRoad, cityNights, seaWolf, theValley];
