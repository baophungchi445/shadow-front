# SHADOW FRONT — Gameplay Systems

All numbers live in `packages/game-data`. This document defines rules, not balance values.

## 1. Grid & terrain

- Map = `width × height` tiles. Tile kinds: `sand`, `grass`, `road`, `rock` (blocked), `water` (blocked), `building-lot`, `urban` (blocked structures), `ore` (resource field, walkable).
- Navigation grid: a tile is walkable for ground units when terrain is walkable and no building footprint occupies it. Air units ignore the grid.

## 2. Movement & pathfinding

- A* on 8-connected grid, octile heuristic, no diagonal corner cutting.
- When a destination is blocked, the nearest walkable tile (BFS ring search) is used.
- Group move: destinations are spread in a spiral around the clicked tile so units don't stack.
- Units follow waypoints; light separation pushes overlapping ground units apart.
- If the next waypoint becomes blocked (new building), the unit re-paths.

## 3. Economy

- **Credits**: starting amount from match settings. Income from **Resource Extractors** built on/adjacent to `ore` tiles (ore within 5 tiles; each field has finite credits, then deep mining keeps 40%, v0.30) plus a small HQ trickle.
- **Power**: Power Plants produce, other buildings consume. When `consumed > produced` the team is in **low power**: production and construction speed ×0.5, defenses fire at ×0.5 rate.
- Costs are deducted when production/construction is queued; cancel refunds in full. Units ordered without enough credits (`produce` with
  `wait`, v0.30) are paid for bit by bit while they are built; without credits the work stops until there are more.

## 4. Buildings

- Placement rules: footprint inside map, all tiles buildable, not overlapping, not on unexplored tiles. Any distance from the own base is fine, but
  beyond `buildRadius` (8) of an own building new ones keep `enemyGap` (12) tiles from known enemy buildings. AI commanders stay within `buildRadius`.
- Construction: building spawns with `progress = 0`, HP grows with progress, completes after `buildTime`.
- Prerequisites: e.g. War Factory requires Barracks; Airfield and Research Center require War Factory; Heavy Tank requires Research Center.
  v0.6: Radar Station requires War Factory, Wall requires Barracks, Missile Launcher requires Research Center; Sniper and Ranger require War Factory,
  MLRS requires Research Center.
- Production queue per producer (max 5). Produced units spawn at the nearest free tile next to the building and move to the rally point.

## 5. Combat

- Each unit/defense has a weapon: `damage`, `range`, `cooldown`, `projectile speed`, `weaponType` (`bullet`, `shell`, `rocket`, `artillery`, `missile`), `canTargetGround`, `canTargetAir`, optional `minRange`, optional `splash`.
- Damage = `weapon.damage × multiplier[weaponType][armorClass] × factionModifier`.
- Projectiles travel with finite speed; damage applies on arrival (hit detection at impact point). Artillery uses splash.
- Auto-acquire: idle / attack-moving units pick the best target within vision (priority: can-hit-back → lowest HP ratio → nearest).
- Stances: `aggressive` (default: chase within leash), `hold` (fire only in range, never move), `move` (ignore enemies until arrival).
- Commands: Move, Attack (focus fire), Attack-Move, Hold Position, Stop, Retreat (move to HQ ignoring enemies), Patrol (v0.6).
  Building commands: Build, Cancel build, Produce, Cancel, Rally, Research, Cancel research, Repair, Sell (v0.6).
- Destruction emits events for explosion/smoke effects; buildings leave rubble.

### Counter multipliers (rows = weapon, cols = armor)

|           | infantry | light | heavy | air | building |
| --------- | -------- | ----- | ----- | --- | -------- |
| bullet    | 1.0      | 0.4   | 0.15  | 0.5 | 0.2      |
| shell     | 0.5      | 1.0   | 1.0   | 0   | 0.8      |
| rocket    | 0.3      | 1.2   | 1.4   | 0.8 | 0.9      |
| artillery | 1.2      | 0.9   | 0.7   | 0   | 1.2      |
| missile   | 0.2      | 0.6   | 0.6   | 1.8 | 0.2      |

## 5b. Strategic control points

- Each map defines 3 points (`MapDef.strategicPoints`). Radius 3 tiles.
- Ground units of a single team inside the radius capture the point: 240 ticks (12 s) with one unit, up to 3× faster with three or more.
- An enemy-held point must first be **neutralised**, then captured. If several teams are present the point is **contested** and progress freezes. Without units, progress decays.
- Aircraft cannot capture.
- Owner receives +6 credits/s per point; the owning team gets 7-tile vision around it.
- Ownership of a defeated player passes to a living teammate, otherwise the point becomes neutral.

## 5c. Research (Research Center)

| Technology           | Cost | Time | Effect                                                    |
| -------------------- | ---- | ---- | --------------------------------------------------------- |
| Composite Armor      | 1200 | 30 s | Vehicles & artillery +20% max HP (existing and new units) |
| Improved Munitions   | 1500 | 35 s | +15% damage for all units and defenses                    |
| Advanced Optics      | 800  | 20 s | +25% unit vision                                          |
| Efficient Extraction | 1000 | 25 s | Resource Extractors +30% credits                          |

One technology at a time per Research Center; cancel refunds; low power halves research speed.

## 5d. Repair

Owner toggles repair on a completed, damaged building. A full 0→100% repair takes 25 s and costs 50% of the building price, paid per tick. Repair stops automatically when full or when credits run out.

## 5e. Survival mode (v0.4, offline)

- `mission: 'survival'` with `MatchConfig.survival = { difficulty, waves }` (5 / 10 / 15 waves). All commanders are on one team and at least one
  map spawn must stay free: the free spawns are the wave **entry points**.
- The attacker is a special base-less player (**Hostile Forces**, `Player.raider`). Waves are a rule of the mode, spawned by
  `game-core/systems/waves.ts`, not an AI Commander; defenders follow the normal economy.
- Timing: first wave at 3:00, then every 1:30; each wave is announced 20 s ahead (`waveIncoming` with its entry point), enters at a random
  entry point (`waveSpawned`) and attack-moves to the nearest defender building; idle wave units are re-targeted every 5 s.
- Size: budget `450 + 420·n + 45·n²` credits of units (every 5th wave ×1.3) × difficulty (Easy 0.6, Normal 1, Hard 1.35, Insane 1.75), max 36 units.
  Pool: infantry + recon from wave 1, APC + MBT from 3, artillery + helicopter from 5, heavy tanks from 7. Deterministic per seed.
- Victory: every wave has entered and been destroyed. Defeat: all defenders eliminated.

## 5f. Tutorial (v0.4, offline)

- `mission: 'tutorial'`, fixed setup (`tutorialConfig()`): Desert Storm, 8000 credits, the player vs. a passive **Enemy Outpost**
  (starting HQ + units, no AI Commander — its units only defend themselves). Annihilation rules apply.
- Objectives are completed strictly in order (`TutorialTracker`): select units → move → Power Plant → Resource Extractor → Barracks →
  train 3 units → capture a strategic point → destroy the outpost.

## 5g. Population cap (v0.5, optional)

- `MatchConfig.unitCap` (0 = unlimited; setup offers 100 / 150 (default) / 200 / unlimited). Supply per unit (`UNIT_SUPPLY`): infantry and drones 1,
  recon vehicle and APC 2, MBT / artillery / helicopter 3, heavy tank 4. Units waiting in production queues count.
  v0.6 units: Sniper / Medic / Engineer / Ranger 1, Light Tank 2, MLRS / Gunship / IFV 3.
- `produce` over the cap fails with "Unit limit reached (N)"; dead units free supply. Survival wave units are not counted.

## 5h. Campaign (v0.5, offline)

- `game-core/missions.ts`: each mission has a briefing, a fixed `MatchConfig` (with `campaignMission`) and objectives tracked by `ObjectiveTracker`
  (ordered for the tutorial, independent otherwise; a completed objective stays completed). Winning the match completes the mission.
- Missions unlock in order: 1 Boot Camp (tutorial, Desert Storm) → 2 Hold the River (Survival 6 waves, River Crossing) →
  3 Iron Fist (2v2 decapitation with an AI ally, Urban Conflict) → 4 Highland Siege (1v1 annihilation, Highland Pass).
  Progress is stored per browser (`shadow-front.campaign`).
- **Several campaigns** (v0.30): `CAMPAIGNS`; missions unlock in order inside each. The Vietnam campaign is in `missionsVietnam.ts`, those of the USA, Russia and China (v0.32) in `missionsNations.ts`, shared helpers in `missionKit.ts`. With `MatchConfig.scripted`
  the mission alone decides: won when all objectives are complete, lost when `failed` gives a reason (or nothing of the player is left).
  `script` runs after every tick and must be deterministic; it keeps its state in `World.missionMarks`, which is saved. `passive`: no AI commander.
  `zone` is the marked circle, `TutorialStep.progress` the counter in the panel, the `radio` event a message.
- `packages/game-ai/src/campaign.sim.ts` plays every mission with simple players:
  `MISSION=vn-night-raid SEEDS=1,2 npx vitest run -c vitest.sim.config.ts campaign`.

## 5h-2. Replays (v0.32)

- `game-ai/replay.ts`: `Recorder` keeps the match settings, every order with its tick and a hash of the world every 1200 ticks; `Playback` feeds the orders
  into a new match and reports in `differs` when a hash is not the same. AI commanders are not recorded: they decide the same again.
  A replay therefore only fits the game version (and rules) it was recorded with.
- `apps/web/src/game/replays.ts` stores the last 20 in IndexedDB. The team `SPECTATOR` sees everything.

## 5i. v0.6 additions

- **Patrol** (`patrol` command): armed units attack-move between their start position and the target, turning around on arrival.
- **Sell** (`sell` command): completed buildings except the HQ; refund = 50% of the price × HP ratio, plus full refund of queued units and running research.
  Not counted as a lost building.
- **Veterancy**: XP = cost of destroyed enemies (buildings 50%); ranks at 1× / 2.5× / 5× the unit's own cost → Veteran / Elite / Heroic,
  +10% damage and +10% max HP per rank; Heroic regenerates 1% max HP per second. Defensive buildings do not gain ranks.
- **Sniper** (Barracks, 350): range 9 and 105 damage per shot (one shot kills a Rifleman, v0.32); ineffective vs armor and cannot hit aircraft.
- **Support units**: Medic heals 8 HP/s to the most wounded friendly infantry within 3 tiles; Engineer repairs 15 HP/s to vehicles and completed
  buildings within 3 tiles (free).
- **Faction units** (`UnitDef.faction`, only that faction can produce them): Western Ranger, Eastern MLRS, Pacific Gunship, Desert Light Tank, Iron IFV.
- **Nation units** (v0.28, `nationUnits.ts`): `UnitDef.replaces` hides the common unit for that nation (`availableTo`); `sharesWith` gives a
  nation the building and technology of its bloc.
- **Buildings**: Radar Station (vision 20; since v0.30 the whole map while powered, `BuildingDef.fullVision`), Wall (blocks ground units, 50 credits), Missile Launcher (rocket, range 12, splash 1, ground and air since v0.30).
- **Domination** (`mission: 'domination'`): every owned point gives its team 1 point per second; first team to 1500 wins; annihilation still applies.
- **Random map** (`mapId: 'random'`, `mapSeed`): 3 themes, obstacles, lakes, ridges, ore, 3 points, 180° symmetry; candidates failing
  `mapIsPlayable` (connectivity, ore near bases) are re-rolled.
- **Offline profile** (`game-core/progression.ts`): XP per match, levels (500 + 250·(n−1) XP each), statistics, 20-match history, 13 achievements.
  Match XP = 100 + 250 on victory + 3 per kill + 1 per unit built + 10 per minute (max 60 min), × enemy AI difficulty (Easy 1, Normal 1.25, Hard 1.6, Insane 2).

## 5j. Transport & bunker (v0.7)

- `load` / `unload` commands; infantry walk to the carrier and are removed from the world while inside (`passengers`). Capacity: APC 5,
  Transport Helicopter 6 (unarmed, Airfield, 900), Bunker 4 (Barracks, 600, 2×2).
- A bunker only fires while garrisoned; its damage grows with the number of occupants. Bunker occupants escape when it is destroyed;
  passengers of a destroyed vehicle die with it. Passengers keep counting toward the population cap.
- HUD: right-click a friendly carrier with infantry selected to board; the panel shows `inside N/M` and an **Unload** button (key **U**).
  A Transport Helicopter only unloads over open ground. Events `boarded` / `unloaded`. Covered by game-core tests.
- Since v0.8 the AI uses APCs, Transport Helicopters (drop raids) and Bunkers (see AI_DESIGN §6g).

## 5j. v0.7 additions

- **Transports / garrison** (`load`, `unload`): APC 5, Transport Helicopter 6 (unloads only above open ground), Bunker 4. Passengers leave the world
  (stored in `passengers`), still count toward the population cap, die with a destroyed vehicle and escape a destroyed / sold bunker.
  A bunker's weapon fires only when occupied, damage × occupants.
- **Building upgrades** (`upgrade`, `BuildingDef.upgrade`): Power Plant (+20% HP, +50% power), Defense Turret / SAM (+50% HP and damage),
  Missile Launcher (+40% / +40%), Bunker (+60% HP); slowed by low power; selling refunds a running upgrade.
- **Faction technologies** (`ResearchDef.faction`): Combat Medkits (Western, infantry +25% HP), Reactive Armor (Eastern, heavy armor −15% damage),
  Nano Repair (Pacific, vehicles & aircraft +0.5% HP/s), Turbo Engines (Desert, vehicles +15% speed), Fortified Structures (Iron, buildings +25% HP).
- **Capture the Flag** (`mission: 'ctf'`): one flag per team near its HQ; enemy ground units pick it up, carriers move at 60%, a dropped flag
  returns home when its owner touches it, a capture needs your own flag at home; 3 captures win.
- **Terrain**: `snow` (walkable), `forest` (blocked). Maps: Snowfield, Forest Warfare, Island Conflict, Industrial Zone (Tiled, mirrored).
- **Teams**: army colour per slot (`MatchSlot.color`), credit transfers to living teammates (`transfer`).

## 5k. v0.8 additions

- **Fighter Jet** (Airfield, needs Radar Station, 1100): speed 0.24, missile 55 (×1.8 vs air), range 8, **air targets only**.
- **Bomber** (Airfield, needs Research Center, 1800): 650 HP, bombs 150 damage, splash 1.8, range 1.5 (flies over the target), ground only.
- **Mobile Command Vehicle** (War Factory, needs Research Center, 2500, unarmed): `deploy` command turns it into a Headquarters centred
  where it stands, however close the enemy is (`placementError(..., anywhere)`); the HQ starts 60% built and cannot be cancelled
  (no 2500 → 3000 refund). Event `deployed`. Key: the unload key (default U) or the panel button.
- **Attack orders** split by weapon: units that cannot hit the target (e.g. tanks vs aircraft) attack-move toward it; the order fails only
  when nobody can hit it.
- **Formations** (`move.formation`): `spread` (default, old behaviour), `line` (≤ 8 per rank, across the travel direction), `column`
  (two abreast), `wedge` (toughest unit at the tip). Non-spread formations cap every member at the slowest member's speed
  (`order.speed`); slots on blocked tiles fall back to free tiles; a blocked target anchors on the nearest open tile. Air keeps the ring.
- **Faction mastery** (offline profile): faction XP = match XP earned with that faction; levels 0–10 (300 … 16000 XP);
  titles Specialist (level 5) and Grandmaster (level 10). Old profiles rebuild mastery from their history.
- **Settings**: graphics quality Low / Medium / High (particles 350 / 800 / 1400, optional smoke kept 1/3 / 1/2 / all, scorch none /
  buildings / all, anti-aliasing off on Low — from the next match), zoom speed and drag-pan sensitivity (0.5–2).

## 5l. v0.9 additions

- **Custom maps**: `MatchConfig.mapId: 'custom'` + `customMap: MapDef`; the World refuses a map that fails `customMapErrors`
  (size 32–96, 2–4 spawns with a free 3×3 non-ore HQ footprint ≥ 1 tile from the edge and ≥ 8 tiles apart, ≤ 8 strategic points on open
  ground, every base / point reachable on foot, ≥ 5 ore tiles within 12 tiles of each base). Stored compactly (`StoredMap`, one digit
  per tile) in the browser; the editor offers 180° mirror painting.
- **Long-range Missile System** (War Factory; Research Center + Radar Station; 2000): artillery missile 150, range 20, min range 6,
  splash 1.4, incendiary.
- **Burning** (`WeaponDef.burn`): hit ground units / buildings take `dps` for `seconds` (Missile System 6 × 5 s, MLRS 4 × 4 s);
  re-ignition refreshes, does not stack; aircraft do not burn.
- **Suppression**: infantry hit by bullets / artillery gain suppression equal to damage taken (max 120, −0.6 per tick); at ≥ 40 they move at
  55% speed and reload at 60% rate. Rockets / missiles do not suppress; vehicles are never suppressed.

## 5m. v0.10 additions

- **Faction buildings** (`BuildingDef.faction`, `buildingAvailableTo`; one per faction, refused for other factions):
  Field Hospital (Western, 900, heals all friendly infantry within 6 tiles by 5 HP/s), Howitzer Emplacement (Eastern, 1400, artillery 90,
  range 13, min 3, splash 1.6), Repair Bay (Pacific, 900, repairs vehicles / aircraft / buildings within 5 tiles by 12 HP/s), Oil Derrick
  (Desert, 1200, +4 credits/s without ore), Bastion (Iron, 1600, 5200 HP, shell 70, range 8). Support buildings work only while powered.
- **Smoke grenades** (`UnitDef.smoke`, command `smoke`): range 7, radius 2.5, 20 s, 30 s cooldown per unit. Ground units inside a cloud are
  invisible to a team unless one of its units is within 2 tiles (`World.isVisibleTo`), so they cannot be targeted.
- **Critical hits**: rolled on firing with the match RNG: 8% + 3% per veterancy rank, damage × 1.5 (event `crit`).

## 5n. v0.11 additions

- **Unit upgrades** (commands `upgradeUnit` / `cancelUnitUpgrade`, `UNIT_UPGRADE`): at the producing building, one unit type at a time
  per building, 500 ticks (power-scaled), cost `max(300, round50(1.5 × unit cost))`. Effect for every unit of that type of the player —
  existing, carried and future: max HP × 1.2, damage × 1.15. Selling refunds a running upgrade; a destroyed building loses it.
- **Unit mastery** (`PlayerStats.byUnit`, `Profile.unitMastery`): per unit type, units produced and enemies destroyed. Points = built +
  2 × kills; levels at 10 / 30 / 75 / 150 / 300. Title *Weapons Expert* at level 5.
- **Weather / time of day** (`MatchConfig.weather`, `dayTime`; `WEATHER`, `DAY_NIGHT`): vision × (rain 0.85, sandstorm 0.65, snow 0.9) ×
  (night 0.7; the cycle is 5 min day, 30 s dusk, 2 min night, 30 s dawn), never below 2.5 tiles; applies to fog of war and target
  scanning. Ground speed: rain vehicles × 0.85; sandstorm vehicles × 0.95, infantry × 0.9; snow vehicles × 0.9, infantry × 0.85.
  Aircraft are not slowed. Formation speed caps include weather.
- **Ballistic artillery**: `artillery` shells fly at constant horizontal speed with a parabolic height (`Projectile.apex` = 0.35 ×
  distance; bombs from aircraft have apex 0). Gunners lead moving units by their current velocity × flight time (`leadPoint`, two
  refinement passes); scatter ± (0.35 + 0.025 × distance) tiles per axis. The client marks the landing zone while the shell is in the air.

## 5o. v0.12 additions

- **High ground** (`TileKind 'hill'`, walkable): ground units / buildings on a hill get +2 vision (`BALANCE.hillVision`) and +1 weapon
  range (`hillRange`, `World.rangeBonus`). Direct (homing) fire from lower ground at a target on a hill misses 25% of the time
  (`hillMissChance`: the round lands just beside the target). Artillery and aircraft are unaffected. Desert Storm has two mirrored hills;
  random maps get 1–2 (own RNG stream). Custom maps store tile index ≥ 10 as letters (`a` = hill), older maps unchanged.
- **Destructible terrain** (`World.damageTerrain`, event `terrainDestroyed`): splash impacts damage forest (260) and urban (700) tiles by
  `damage × multiplier × DAMAGE_TABLE[type].building`, falling off to 50% at the edge. Destroyed forest → grass, urban → concrete (both
  walkable); the nav grid version bumps so paths are recomputed. Each World owns a copy of the map tiles.
- **Mouse** (client, `mouseLock.ts`): Pointer Lock on the match page, a drawn cursor, and every mouse event sent on to the element below it;
  hover styles use `data-hover`. `edgeScroll.ts` scrolls within 48 px of an edge (8 px over HUD panels), in 3D and 2D.
- **Building facing** (`Building.facing` 0..3 = +y, +x, −y, −x; `build.facing`; `frontOf`): units leave through the front edge and the
  default rally point is in front. The client rotates the placement with the Retreat key; the AI faces producers toward the map centre.
- **Avatar** (`Profile.avatar`): one of 8 glyphs (`AVATAR_ICONS`) on one of 8 colours (`AVATAR_COLORS`).

## 5p. v0.13 additions

- **Navy**: `UnitCategory 'naval'` (`Unit.naval`). Ships move on `World.water` (`WaterNav`: water tiles only, nearest-water search up to
  64 tiles) through `World.navFor(u)`; `findPath` takes any `Nav`. A move order on land sends ships to the closest reachable water.
  Ships are ground targets (not air), count as vehicles for armor / turbo research and the faction `armored` damage modifier, and are
  ignored by strategic points, flags and building eviction.
  - **Naval Yard** (1500, 3×3, −40 power, needs War Factory): `BuildingDef.needsWater` — at least `BALANCE.shoreWaterTiles` (2) water
    tiles along its edges (`World.shoreWater`). The client always faces it toward the water (`World.shoreFacing`); ships launch on the
    nearest water tile in front (radius 3, then 5 around the yard).
  - **Patrol Boat** (700, 380 HP, light, speed 0.12, MG 16 dmg / range 6, hits ground and air). **Destroyer** (1800, needs Research
    Center, 1400 HP, heavy, speed 0.06, artillery 130 dmg / range 13 / min 3, splash 1.3). Supply 2 / 4.
  - Map **Coastal Front** (`coastal-front`): point-symmetric, central sea (r ≈ 13) with a 4-tile bay toward each base, home ore away
    from the bays, two hills on the capes, four strategic points on land.
- **Rendering**: hill plateaus are drawn `HILL_PX` (8 px) above the plain; `groundElevation` blends units across the half tile at the
  edge. Buildings are drawn per facing (front details on the front face for facings 0 / 1, rear details for 2 / 3) instead of flipping.

## 5q. v0.14 additions

- **Seats** (`World.seatsOf / seatsUsed / canCarry / fits`): transport capacity is counted in seats; infantry take 1, ground vehicles
  (armored / artillery) `BALANCE.vehicleSeats` (3). Only a carrier with `transport.vehicles` (Landing Craft) takes vehicles; aircraft and
  ships never board. `load` hands out seats in selection order and skips units that no longer fit.
- **Landing Craft** (600, 500 HP, light, speed 0.1, unarmed, 6 seats, supply 2): boarding reach 2.6 tiles for naval carriers (troops
  board from the nearest shore tile). `unload` needs open ground within `BALANCE.beachReach` (2.5) tiles; passengers die with the craft.
- Map **Strait Crossing** (`strait-crossing`): strait across rows ≈ 27–36 from x 9 to 54, beaches, a 3-tile bay toward every base, land
  routes only over the two isthmuses (hills, rich ore, strategic points), point-symmetric.

## 5r. v0.15 additions

- **Submarine** (1300, Research Center, 450 HP, light, speed 0.075; torpedo `rocket` 110 dmg, range 6, cooldown 80, `navalOnly`,
  `antiSub: 1`; supply 3). `UnitDef.submarine`: `World.isVisibleTo` hides it from a team unless `World.subDetected` — a unit of that
  team with an `antiSub` weapon within `BALANCE.sonarRange` (7), any entity within `subSpotRange` (2), or it fired within
  `subRevealTicks` (40).
- **Targeting** (`canTarget`): submarines only by weapons with `antiSub` (damage × `antiSub`: Patrol Boat 6); `navalOnly` weapons only
  hit naval units. Splash uses the same filter, so artillery never hurts submarines.
- `BALANCE.navalSeaMin` (300): open-sea threshold shared by the AI and `navalInfo` (map editor harbour check: 3×3 open ground within 14
  tiles of a spawn with ≥ 2 sea tiles along its edges).

## 5s. v0.24 additions

- **Commander powers** (`power` command, `game-data/powers.ts`), each charged by a building:
  Recon Scan (War Factory since v0.30, 75 s, reveals radius 8), Airstrike (Airfield, 150 s, arrives after 3 s, radius 3.5),
  Ballistic Missile (Missile Silo, 360 s, lands after 6 s, radius 5, 2400 damage).
- **Missile Silo**: 3×3, 3000 credits, −120 power, requires Research Center, one per player.
- **Crushing**: moving ground vehicles with heavy armour kill enemy infantry they drive over.
- **Capture** (`capture` command): an Engineer takes an enemy building after working next to it for 60 ticks (3 s) and is used up.
  Headquarters only below 50% health.
- **AI**: uses all powers; engineers capture buildings within 12 tiles; Hard / Insane save for a silo after 12 minutes while
  they have at least 12 armed units.

## 5t. v0.25 special abilities

- One per unit type, defined as data in `game-data/abilities.ts` (`ABILITIES`); `ability` command, `systems/abilities.ts`.
- Building blocks: `buff` (speed, reload, damage taken, range, rooted, cloak, silent), `heal`, `barrage`, `mark` (+30% damage),
  `scan`, `smoke`, `depth`. A weapon may carry `stun` (infantry, or vehicles / ships / armed buildings; never aircraft).
- `rooted` effects end when the unit moves. `solo` abilities are used by one of the selected units per order.
- `ai` tells the AI commander when an ability pays off (`manageAbilities`). Easy commanders do not use abilities.

## 5u. v0.26 command tree and strategic weapons

- `game-data/powers.ts`: every power has three `levels` (cost, cooldown, radius, count, damage, troops) and may need another
  power first (`after`). Powers whose first level costs 0 are known from the start. `learn` command; `COMMAND` sets how fast
  points come (price of destroyed enemies, buildings half, plus a trickle).
- `Strike.blasts` lists every bomb, missile, warhead or paratrooper with the tick it comes down.
- Interception: `INTERCEPT_TICKS` before impact a blast is removed if an enemy battery (`BuildingDef.interceptor`) in range has
  `INTERCEPT_COST` interceptors, power, and is not stunned. Bombs, drones and paratroopers cannot be intercepted this way.
- **Signature weapons** (v0.30): powers with `nation` belong to that nation only (`powersOf(faction)` lists what a commander has, in the order
  of the F keys). `style` tells the renderers how a strike arrives (bombs, cruise, ballistic, rockets, troops, tunnel). Guided bombs pick their
  targets one second before the first impact (`guide`); hypersonic missiles have no `INTERCEPT_COST`; a tunnel ambush is only announced to its own team.
- `UnitDef.kamikaze`: the unit blows up with its target. Drones of a swarm are real units with `expiresTick` (fuel) and use no supply.

## 6. Fog of War

- Per team: `explored` (ever seen) and `visible` (seen now) bitsets, recomputed at 4 Hz from vision radius of units and buildings.
- Allies share vision.
- Explored ground is drawn at full brightness for good (v0.30), only unexplored ground is dark.
- Enemies outside `visible` are not rendered and are not available to the AI.

## 7. Victory

- **Ore trucks** (v0.30, `MatchConfig.oreTrucks`, `systems/haul.ts`, numbers in `HAUL`): the income of an extractor goes to
  `Building.stock`; its truck (`Unit.haul`, takes no orders, no supply) leaves with ≥ 150 or after 8 s, at most 600, and is
  paid at the nearest Headquarters. Without a way it is paid after 6 tries. `BALANCE.truckLoot` of the load goes to the
  destroyer. Missing option = income is paid directly (campaign missions unless they set it).
- Annihilation: a team loses when it has no buildings left and no units. An AI commander without buildings gives up after 60 s when it has at most 6 units and no Mobile Command Vehicle (v0.30).
- Decapitation: a team loses when its Headquarters is destroyed.
- Match ends when only one alliance remains.

- **Saved games** (v0.27): `saveWorld` / `restoreWorld` (game-core), `saveAIs` / `restoreAIs` (game-ai) and
  `GameController.save` copy the whole state, random generators included; `apps/web/src/game/saves.ts` keeps it in IndexedDB.
  Raise `SAVE_VERSION` whenever that state changes shape. State kept outside these objects (module-level maps, closures) must
  be added by hand; `save.test.ts` compares a loaded match with the uninterrupted one after 1500 more ticks.

## 8. Acceptance criteria

- Unit tests cover: iso conversion, A*, placement validation, credit deduction/refund, power, damage multipliers, targeting, fog, control points, research, repair, survival waves and victory, tutorial objectives, Tiled map import, population cap, campaign missions, patrol, sell, veterancy,
  faction-restricted production, medic/engineer support, new buildings, domination scoring, random maps, offline progression.

## Flight (v0.29)

The airfield covers 6 × 3 tiles and turns with its front (`BuildingDef.turns`, `footprint(def, facing)`); jets use the runway along its whole length.

`systems/flight.ts`. Every aircraft except drones has `Unit.flight` (phase and altitude 0..1).
- Jets / bombers: parked → taxi → roll → air → approach → final → rollout → taxi → parked. One aircraft at a time holds the runway
  (`hot`); take-off and landing directions avoid the map edge. After 3 s without orders or targets they fly to the nearest own airfield.
- Helicopters rise and land vertically on open ground after 1.5 s without orders.
- Attack runs (`attackRun`): over the target, 5 tiles on, around again. After an ordered attack `Flight.home` sends the jet home
  without looking for other targets; force fire ends after 3 runs. Bombers drop their whole load (`volley`, 3 bombs) on one run and then
  fly home, whether the target still stands or not. `Flight.load` then counts `bomberRearm` (10 s) down while the bomber stands at an airfield;
  until it is 0 (`needsRearm`) it cannot bomb, and an attack ordered meanwhile is kept. Carpet Bombing uses up the load too. Players without any building
  (mission raiders) rearm in the air.
- Repair (`Flight.mend`): a jet or bomber below `jetRetreat` (30% HP) breaks off and flies home; one that lands with any damage is repaired
  (`jetRepair`, 15 s from nothing to full) and does not take off before it has full HP. Orders given meanwhile are kept. Without an airfield it
  fights on. Carrier jets follow the same rules on their ship.
- `isAir()` is false on the ground: armor class `light`, ground weapons hit, anti-air does not. Weapons and abilities work from half altitude.

## Production speed (v0.30)

`productionSpeed` (systems/economy.ts): finished producers of one type work at 1 + 0.3 × (count − 1), counting at most 5 (×2.2).
Each keeps its own queue, so two factories with orders deliver 2 × 1.3 = 2.6 times as much as one. Same rule for the AI.
Extractors likewise earn 15% more for each further one (×1.6 with 5); the extra credits use up no ore.

## Bridges (v0.30)

`World.bridges` (systems/bridges.ts): connected road tiles with water on both sides, at most 4 wide, found when the match starts.
1500 HP, armor class building. Only ground fire aimed at the spot hurts them (`attackGround`, bombs, barrages, powers), never bullets
or a fight that merely takes place on them. A destroyed bridge turns into water tiles: ground units on it die, ships can pass, paths
are searched again. `repairBridge` mends 5 HP per tick for up to 500 credits; an idle Engineer within 3 tiles does it for free
(60 HP/s). It can be crossed again at full HP. Nothing can be built on a bridge. AI commanders rebuild destroyed bridges in sight
when they have more than 1500 credits.

## Reactions (v0.30)

- **Help**: whoever is hit by a unit alarms idle ground units of the same player within 12 tiles; they go after the attacker for
  10 s after the last hit, at most 22 tiles from their post. *Hold* and mission guards stay.
- **Hunt**: after its ordered target is gone a unit takes the next enemy in sight within 16 tiles, else advances to where the target
  stood (not artillery). Any new order ends it.
- **On the move**: vehicles and ships with a plain move order shoot at what is in range (not infantry, artillery, cloaked units).

## Volleys (v0.29)

`WeaponDef.volley` (`shots`, `interval`, `spread`): each attack launches all rounds one after another at random spots in the circle
around the target; `damage` is per rocket and the reload counts from the first one.

## Air war (v0.30)

- Only missiles and guided rockets of buildings (SAM Site, Missile Defense, Missile Launcher), aircraft and the Mobile SAM reach
  aircraft; infantry, guns and ships do not (`canTargetAir`). SAM Site and Missile Defense use 1.3 instead of the table's 1.8 against aircraft.
- Mobile SAM: range 9, fires on the move, ability *Radar Lock*. In a group ordered at a ground target it stops 7 tiles short
  (`escortDistance`).
- Kamikaze drones on idle or a plain move dive on enemies within 6 tiles (`kamikazeRadius`), 60% faster over the last 4; *Hold* stops it.

## Map sizes (v0.30)

- `MatchConfig.mapSize` (64, 96, 128; missing = 64). `enlargeMap` in `game-data/mapSize.ts` stretches the drawn map; within 13 tiles of a
  base the scale stays 1:1, so home ore and building room do not change. Campaign missions keep the drawn size; online the host chooses.

## Aircraft carriers and escorts (v0.30)

- `UnitDef.wing` (`unit`, `size`, `rebuild`); logic in `systems/wing.ts`. When the ship would fire it sends its whole wing (`sendJet`),
  whatever the target. The jets start at the same moment, and the next strike waits until all of them are back and rearmed. A sortie is two attack runs, then approach, landing and 5 s of rearming.
- On deck a jet has `flight.spot` (place relative to the ship): it cannot be hit or ordered. A sinking carrier takes those jets with it;
  jets in the air become ordinary ones.
- Command `escort`: warships get `Unit.escort` and keep a station around the ship while idle. An order of their own ends it, an order
  that also goes to the carrier does not.
