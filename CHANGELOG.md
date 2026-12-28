# Changelog

## Unreleased

- **Aircraft Carrier reaches further**: its jets strike targets up to 28 tiles away (16 before) and follow them up to 38 (26 before). The ship itself sees 28 tiles far (12 before).
- **Aircraft Carrier launches its jets together**: all four jets take off at the same moment instead of one after the other, whatever the target, and the next strike goes out once they are rearmed. Jets also land closer behind each other.
- **T selects all units of the same type**: select one unit and press T to get every one of its type on the whole map; with several types selected, all of each. Patrol moved to Y (*Settings → Controls* changes both).
- **Groups on every number**: Ctrl + 0 works like Ctrl + 1 to 9, and so do the numbers of the numeric keypad. Selected units show the number of their group above their heads.
- **Bombers strike once and return**: a bomber drops its whole load of three bombs on one run and flies back to the airfield by itself, instead of circling over the target. There it takes on fuel and bombs for 10 s before it can strike again (blue bar); an attack ordered meanwhile starts as soon as it is ready. Carpet Bombing uses up the load as well.
- **Damaged jets are repaired at home**: jets and bombers below 30% HP break off and fly back. Whoever lands damaged is repaired for free (15 s from nothing to full) and only takes off again with full HP; orders given meanwhile are carried out then. An Aircraft Carrier waits until all its jets are repaired.
- **Longer runway**: the Airfield is twice as long (6 × 3 tiles, 3 × 3 before), with a second row of shelters. Jets and bombers roll along the whole runway. R turns it while placing.
- **Build far from your base**: buildings can be placed anywhere on explored ground, no longer only within 8 tiles of your own. Outposts have to keep 12 tiles from enemy buildings; a red line shows where.
- **Calmer mouse**: the picture no longer moves by itself when you click to send units; only the screen edge, the keys, the minimap or a middle-button drag move it. *Settings → Camera follows move orders* brings the old behaviour back. Edge scrolling starts within 24 px of the edge (48 before), and sudden jumps of the locked mouse are ignored.
- **Vehicles drive 25% faster**: tanks, armored vehicles, artillery, rocket launchers, the Mobile SAM and the Mobile Command Vehicle. Ore trucks keep their speed.
- **Vehicles fire 50% faster**: tanks, armored vehicles, artillery, rocket launchers and the Mobile SAM, with the same damage per shot. A main battle tank shoots every 1.5 s (2.3 before), a heavy tank every 2 s (3 before).

## 0.32.0

- **Watch the replay**: *Watch the replay* after a match, or *Replays* in the main menu (the last 20 matches are kept in this browser). Pause, fast-forward, jump to any minute, and look at the battle through the eyes of any commander or with everything visible. A replay is a small file: the match is played again from the recorded orders.
- **Three new campaigns**, three missions each, open from the start. **USA**: *Lost Crew* (find a helicopter crew behind the lines), *Beachhead* (land tanks, set up a base, hold it), *Dust Storm* (15 minutes to destroy a missile silo). **Russia**: *The Winter Line* (nine attacks from all sides), *The Iron Ring* (relieve a surrounded garrison), *Hammer Blow* (hold three squares and rockets shell the enemy base). **China**: *Rocket Rain* (artillery duel across a river), *The Long Voyage* (escort eight transports past submarines), *Three Keys* (capture radar stations and switch a fortress off).
- **Balance**: the Sniper fells most infantry with one shot (105 damage, before 70) and fires a little faster; the Mobile SAM costs 750 (before 900). AI commanders keep at most three Snipers, and buy fewer Mobile SAMs. The USA against China is even now: Tomahawks land closer together and hit harder, the Hypersonic Missile does 25% less damage.
- Troops board a ship from a little further away, so nobody is left waiting on the beach.
- Fixed: an error when leaving a match while the 3D view was still being prepared.

## 0.30.0

- **Radar Station shows the whole map** for its team while it has enough power. Without power, stunned or destroyed, the fog returns.
- **Recon Scan** needs the War Factory instead of the Radar Station: it is the look ahead before there is a radar.
- **Extractors no longer run dry in a minute**: they reach ore within 5 tiles (3.5 before) and keep 40% of their income (deep mining) once it is used up. The income per minute is shown under the credits, the ore left in the extractor panel, and a message says when a field is empty.
- **Right-click a tile in the sidebar** to take back one unit from the queue, a building under construction or a placement, with a full refund.
- **Fixed: anti-air sites stayed silent at night and in bad weather** because they could not see the helicopters shooting at them. They now have a radar of their own.
- **Missile defences fire at aircraft on their own**: the Missile Defense Battery got anti-air missiles (11 tiles), the Missile Launcher can now hit aircraft too.
- **Faster combat aircraft**: fighters +35%, bombers +70%, attack helicopters and gunships +30%; jets turn tighter to match.
- **Order units without the money**: the factory starts at once and is paid bit by bit while it works. Out of credits it stops, and goes on as soon as there are more. Up to 20 per building; cancelling gives back what was paid.
- **Mines work visibly**: ore travels up the conveyor, excavators dig, winding wheels and the kiln turn; slower without power or ore.
- **Bridges can be destroyed and repaired** (Urban Conflict, River Crossing, Industrial Zone and own maps with roads over water): shell one with *Fire at spot* (Ctrl + right-click), bombs or a missile; it falls with everything on it and ships can pass. Click it with *Repair building* (up to 500 credits) or park an Engineer beside it (free). Bridges are models of their own in 3D.
- **Troops defend on their own**: idle units within 12 tiles of anything under fire go after the attacker and return to their post afterwards (they used to react only to what they saw themselves). *Hold* keeps them in place.
- **Attack goes on**: after destroying the target you clicked, units look for the next enemy in sight within 16 tiles, and if there is none, advance to where the target stood. A building stays the target when it slips out of sight.
- **Vehicles and ships fire on the move** at whatever comes into range.
- **Stronger strike aircraft**: helicopter rockets explode and do 2.8 times the damage to infantry; Rafale and Su-30MK2V hit ground targets 4 to 10 times harder; bombers carry 33% more; gunships also hurt vehicles.
- **Stronger tanks**: about 30% more damage, and their shells explode: the target takes the full hit, enemies around it part of it (radius 0.8 light, 1.1 main, 1.5 heavy tank).
- **Sell button** in the sidebar: click it, then your buildings; the one under the pointer is marked and shows what you get for it.
- **More factories, faster units**: every further Barracks, War Factory, Airfield or Naval Yard makes all of that type 30% faster (up to 5: ×2.2), besides having its own queue. The sidebar shows the speed.
- **Cleaner selection**: selected units have one soft ring instead of two rings and a jagged rim; aircraft carry theirs with them in the air. Slimmer health bars.
- **Explored ground stays bright** once your units have been there, also on the minimap. Enemies there still show only while one of yours sees them.
- **More extractors, more from each**: every further extractor makes all of them earn 15% more (up to 5: ×1.6) without using up more ore. The extractor panel shows it.
- **Kamikaze drones dive by themselves** on enemies within 6 tiles, waiting or in passing, and speed up on the way down. *Hold* keeps them waiting.
- **Air defence no longer swats bombers**: SAM Sites and Missile Defense hit aircraft 28% less hard; bombers have twice the health (1400, B-2 1300), strike jets and helicopters 25–47% more. Several sites together still bring them down. Jets hit other aircraft 30% harder, so they still win against helicopters.
- **Only missiles hit aircraft**: SAM Sites, Missile Defense, Missile Launchers, jets and attack helicopters. Infantry, machine guns, autocannons, bunkers and gunboats no longer can. AI commanders build a SAM Site as soon as they have seen an aircraft.
- **Bigger maps**: *Map size* in the skirmish setup: Normal (64×64), Large (96×96, the new default) and Huge (128×128) for every built-in and random map. Bases keep their room and home ore; ways, seas and ore fields between them grow. The map editor offers 96 and 128 too.
- Fixed: a black square on the ground near ore and a dark strip across the names of strategic points (High graphics).
- **Aircraft Carrier** (Naval Yard, 3,200; needs Research Center and Airfield): its 4 jets start from the deck, strike land, soldiers, ships, submarines and aircraft within 16 tiles, land again and rearm; lost jets are replaced. If the ship sinks, jets in the air stay with you.
- **Escort fleet**: the new *Escort Frigate* (1,100) fires missiles at aircraft, ships and submarines. Right-click your carrier with warships selected, or press *Call escorts* on the carrier: they keep formation around it, fight what comes near and return. AI commanders build carrier groups too.
- **Ore trucks** (new option in the skirmish setup, on by default): every extractor has a truck that carries the ore to the nearest Headquarters; only there it becomes money. Whoever destroys a loaded truck gets half of the load. A lost truck is replaced for free after 30 s; until then the ore waits at the extractor (up to 900).
- Fixed: a selected building turned almost black on High graphics.
- **The six nations are balanced against each other**: in matches between AI commanders each nation now wins 44–55% (26–66% before). Stronger: the United Kingdom (cheaper Challenger 3, Ajax and SAS, no longer slower, bigger SAS Raid every 195 s), France (CAESAR, Leclerc, Legionnaires, guided bombs), the USA (Abrams, Apache) and Vietnam (tougher soldiers and vehicles). Weaker: China (Hypersonic Missile, Type 99A, PHL-16, Z-10) and Russia (Thermobaric Barrage, T-90M, Spetsnaz).
- **Fair corners**: Desert Storm is now point-symmetric (the south-east base had half as much ore again near it), extractors dig the nearest ore first instead of row by row from the north-west, and ore trucks load and unload at the side of the building that faces their way. On Coastal Front the southern AI commander used to win 4 of 5 mirror matches of air-minded commanders; now about half.
- **Chat and map marks online**: talk in the room and during the match (Enter; Tab switches between everyone and the team). Show teammates where to attack, where to help or where to look: the buttons above the selection panel, V, or Alt + click on the battlefield or the minimap. Space jumps to a teammate's mark.
- **Online play**: *Play online* in the main menu. Open a room, send friends the link or the five-letter code, and play together or against each other, with AI commanders in the free places (up to four commanders). The host chooses the map, **its size (64, 96 or 128)**, the mission and all other rules. `pnpm online` starts the server and shows the address for friends. A lost connection or a reload comes back into the running match; meanwhile the computer commands that army.
- **Vietnam campaign**: five missions with a story of their own (*Campaign → Vietnam*, open from the start): *Night Raid* (commandos without a base against a radar and three howitzers), *The Supply Road* (bring trucks through ambushes), *Nights Over the City* (air defence against eight raids), *Sea Wolf* (sink an aircraft carrier) and *The Valley* (cut the airlift, take the last stronghold). Radio messages, a marked target area, progress in the objectives and a closing text after each one.
- **Every nation has a weapon of its own** (F8, needs the Research Center, two upgrades in the command tree): USA *Tomahawk Salvo*, Russia *Thermobaric Barrage*, China *Hypersonic Missile* (no missile defense stops it), United Kingdom *SAS Raid* (veterans by parachute), France *Rafale Precision Strike* (guided bombs follow their targets), Vietnam *Tunnel Ambush* (commandos climb out of the ground without warning). AI commanders use theirs too.
- **AI commanders attack harder**, above all with several enemies and on large maps: they pick one enemy (near, weak, already losing buildings) and stay with it, wait for their slow units on the way instead of arriving one by one, no longer keep the whole army at home for a few raiders, build more extractors on larger maps, and give up a minute after their last building is gone if only a handful of units is left. Of 8 test matches with four Hard commanders on Large maps 7 were decided within 30 minutes (before: 2), on Huge maps 7 (before: 3).
- **Mobile SAM** (War Factory, 900): shoots down aircraft within 9 tiles while driving along with the army and stays behind when the group attacks something on the ground. Every nation has its own model. AI commanders build some once they have seen aircraft.
- **Repair buttons** in the sidebar: *Repair building* turns the mouse into a wrench, *Repair all* repairs everything that is damaged.
- **New sounds**: twelve weapon sounds instead of five, layered explosions, left / right placement, distance muffling, and engines for tracks, wheels, jets, rotors, drones and ships.
- **Voices**: units answer when selected and ordered, in the language of their nation when the browser has such a voice (else in English); an announcer reads the most important messages. New *Voice volume* setting.

## 0.29.0

- **Army codex in 3D**: pick a nation, see every unit and building as a 3D model (drag to turn, wheel to zoom) and start a weapon
  demo against targets, with a button for the special ability. Buildings are shown at work.
- **Attack runs**: jets and bombers no longer stop over their target; they fly over it, turn around and come in again until it is
  destroyed, then fly home. A spot on the ground is bombed three times.
- **FPS counter** on by default (switch in the settings and the pause menu).
- **Aircraft land.** Jets and bombers stand beside the airfield, taxi to its runway, take off, and come back to land when they
  have nothing left to do. Helicopters land where they are. On the ground they are hit by ground weapons, not by anti-air.
  *Hold* keeps them in the air; without an airfield jets keep circling. Drones do not land.
- **Soldiers inside** are shown over your bunkers (also empty ones) and loaded transports, for example 3/4.
- **Rocket launchers fire salvos**: BM-21 Grad 20 rockets, MLRS 16, TOS-1A 12, PHL-16 8. The special salvo of the Grad now
  empties all 40 tubes.
- **Rally point**: right-click with a factory selected; it now has a clear flag and applies to all your buildings of that type
  (unless they have their own) and to later ones. New units stand beside each other there, and no longer stop at the door.

## 0.28.0

- **Six nations** next to the five classic factions: United States, Russia, China, United Kingdom, France and Vietnam. Each has
  five weapons of its own (30 new units with 30 new abilities): its tank, fighter, helicopter, one signature weapon and its
  special forces, for example M1A2 Abrams, Su-57, J-20, Challenger 3, Rafale and T-54M3. They replace the common version, except the
  special forces, which are extra.
- **Every nation looks different** in 3D: own architecture for every building, own walls and defenses, own uniforms, helmets
  and rifles, and own vehicles, aircraft, drones and ships also where nations share the same unit type.
- **National flags** wave over buildings and vehicles and mark the nations in the menus. A captured building keeps its style and
  hoists the new owner's flag.
- Nations share the special building and technology of a related faction. AI commanders play nations as well.
- The simple 2D view draws nations with the common shapes.
- **The mouse stays in the game** during a match, with a cursor of its own: rest it at any screen edge to scroll there, faster
  the closer it is. Esc or the menu releases it, a click takes it back; in fullscreen a short Esc only cancels. Can be turned
  off in the settings. Edge scrolling in 2D now also works at the right and bottom, over the console.
- **Smoother picture** in 3D: Low draws at full resolution, Medium and High smooth edges twice, High also draws finer than the
  screen. On a slow graphics chip the glow is dropped before sharpness. The graphics settings show which chip draws the game.
- **Calmer bases at night**: lamps light the ground without washing it out, and walls no longer glow.
- **Walls are built from end to end**: click one end, then the other (or drag); the sections in between are built at once, round
  a corner if needed. The preview shows every section and the console the price. Obstacles are skipped, walls already standing
  are joined. Shift+click carries on from the last end; right-click or Esc takes the first end back.

## 0.27.0

- **Saved games**: *Save game* in the pause menu, and *Continue* / *Saved games* in the main menu. A match carries on exactly
  where it was, in every mode: units, orders, fog of war, what you scouted, control groups, camera, campaign objectives and
  what the AI commanders know and plan.
- **Autosave** every two minutes of play, when the tab is hidden and on *Save and quit*. It is removed when the match ends.
- Saves stay in this browser (up to 10 by hand, the oldest goes first). Saves made by another save format are listed but
  cannot be loaded.
- Switching between 3D and 2D during a match keeps the camera position and the enemy buildings you have seen.

## 0.26.0

- **Command tree** (key **C** or the ★ button): destroying enemies, and time, earn command points that unlock commander powers
  and raise them to level 3. Three branches: reconnaissance and drones, air force, strategic weapons.
- New powers: **Paradrop** (infantry, later recon vehicles, by parachute), **Drone Swarm** (5–12 kamikaze drones),
  **Cruise Missile** (precise, up to three) and **ICBM** (3–6 warheads, reaches unexplored places; needs the Missile Silo).
- New unit: **Kamikaze Drone** (Airfield), a cheap one-way attack drone. It attacks only when ordered; air defenses stop it.
- New building: **Missile Defense Battery**, shoots down cruise missiles, ballistic missiles and ICBM warheads within 9 tiles
  while it has interceptors and the base has power.
- AI commanders from Normal upwards spend command points and use the new powers; the better ones answer an enemy silo with
  missile defense.

## 0.25.0

- **Special abilities**: each of the 26 unit types has its own, free and limited only by a cooldown. Press **E** (rebindable)
  or the buttons above the command panel; press again for the next unit type. Aimed ones show their area and range, and units
  that are too far away drive closer first. Examples: riflemen dig in, snipers camouflage themselves, tanks fire faster,
  artillery fires a barrage, bombers lay a carpet, the missile system shuts vehicles and turrets down with an EMP, recon
  vehicles paint targets (+30% damage), submarines slip away from sonar.
- AI commanders from Normal upwards use them too (Normal one at a time).
- The Army page lists every ability.

## 0.24.0

Red Alert 3 is the reference for this version; all art is our own and built in code.

- **Commander powers** (buttons left of the console, F1–F3, then click the target): Recon Scan (Radar Station), Airstrike
  (Airfield) and Ballistic Missile (new **Missile Silo**, one per player). Every superweapon's countdown is visible to all.
- **Tanks crush infantry**: heavily armoured ground vehicles on the move kill enemy soldiers they drive over.
- **Engineers capture buildings**: right-click an enemy building. A headquarters must be below half health first.
- AI commanders use the powers; Hard and Insane save up for a silo in long matches.
- **New models** for every building, vehicle, soldier, aircraft and ship, with large areas in the owner's colour.
- **New ground**: paved roads with kerbs and markings, worn earth, dunes, turquoise shallows; leafy trees, palms, snowy firs,
  town houses.
- **New weapon effects**: rolling fireballs that turn to smoke, falling bombs, missile launch and mushroom cloud.
- Medium quality has glow (bloom at half resolution, shadows redrawn every other frame). It switches the glow off by itself
  when the GPU cannot keep up.
- New command console on the right: radar, power gauge, credits, and tabs for buildings, defenses, infantry, vehicles,
  aircraft and ships, with pictures taken from the 3D models. Units can be trained without selecting the producer.
- The camera starts closer, with a slightly wider lens.

## 0.23.0 — in progress (force fire, livelier picture)

- **Force fire: Ctrl + right-click** (or the "Force fire" button, then click): selected units keep shooting at that spot
  until they get another order. They drive into range, artillery backs off when the spot is too close. On an enemy it is a
  normal attack. Works into the fog of war; tank shells, rockets and artillery clear woods and city blocks. Your own units
  and buildings are never hurt. Same in 3D and 2D.
- **3D picture**, with Red Alert 3 as the reference: richer colours and contrast, bright outline around selected units and
  buildings, coloured light around buildings (stronger at night), pressure waves, buildings that go up in a chain of
  blasts, fires left burning on the ground, larger and longer-lasting scorch marks.
- **Placing a building** shows a dashed border around the area you can build in and slabs on the free ground nearby.

## 0.22.0 — in progress (walking soldiers, sharp edges)

- **Soldiers walk**: thighs and knees move, in step with the distance covered (no sliding feet), blending in and out when
  they start and stop. Soldiers face where they walk (they could walk backwards before).
- **Sharp edges**: the 3D view is drawn at full resolution; it only drops to 85 % (was 60 %) when the frame rate stays
  below ~30 FPS. The map border fades out instead of ending in a jagged line.
- Paid for by skipping the lighting of unexplored ground, not drawing scenery that is off screen, drawing the ground last,
  and removing the blur behind HUD panels.

## 0.21.0 — in progress (ready-made 3D models, camera)

- **Ready-made 3D models** replace the code-built shapes: all 26 units, 18 of 19 buildings (walls stay plain concrete),
  trees, rocks, ore and city blocks, assembled from 55 models by poly.pizza authors (CC0 / CC-BY 3.0). Faction
  camouflage, team colour bands, turning turrets, rotors and dishes are kept; ships are navy grey. Credits: Settings →
  3D model credits.
- **Edge scrolling** reacts within 48 px of the screen edge, faster the closer the pointer is, and also works at the
  very edge above HUD panels.
- **The camera follows move orders**: it glides to where units are sent (also from the minimap, in 3D and 2D).
  Scrolling by hand cancels it; Settings → "Camera follows move orders" turns it off.

## 0.20.0 — in progress (3D battlefield)

- **Matches are now drawn in 3D** (Three.js) by default, fully playable: select / box select / double click, orders,
  attack-move, patrol, smoke, building placement with a 3D preview, rally points, strategic points, flags, health and
  production bars, fog of war (enemy buildings stay as last seen), weather, day / night cycle, minimap. `[` and `]`
  turn the camera by 90°. The 2D renderer stays available: Settings or pause menu → Battlefield graphics (switches
  during a match). Falls back to 2D when WebGL is not available.
- Better picture than the prototype: ground with grain and relief, soft coasts and hills, grass tufts and pebbles,
  calmer water, readable nights, more detailed buildings.
- Separate 3D quality setting (Medium by default); the resolution adapts by itself to keep the frame rate up. Only
  the renderer in use is downloaded.

## 0.19.0 — in progress (3D graphics prototype)

- **3D graphics prototype** at `/proto3d.html` (Three.js; the Phaser game is untouched): a real match — the same
  World and AI commanders, 2–4 Hard AIs fast-forwarded ~5 minutes — drawn as a "military diorama": tilted camera
  (pan / zoom / rotate in 90° steps, auto-follow of the fighting), terrain with real hill height, blended ground
  types and a grain texture, water with shore foam and moving waves, instanced forests / rocks / city blocks / ore,
  procedural low-poly units and buildings (faction camouflage, team colour only on stripes, flags and the ring under
  each unit, turrets and rotors that turn), sun shadows, sky ambient light, day / dusk / night, rain / snow /
  sandstorm, fog of war with soft edges, muzzle flashes, tracers, explosions with smoke and debris, scorch marks,
  burning wrecks, smoking damaged buildings, flash lights. Low / Medium / High quality, FPS and draw-call stats,
  "+100 units" stress test.
- Measured on an Intel UHD 730 (integrated GPU), 1600×900: Low ~100 FPS, Medium 43–59 FPS (~95 units) and ~40 FPS
  with 150–170 units fighting, High (bloom + SSAO) 11–13 FPS — High is meant for discrete GPUs.

## 0.18.0 — in progress (offline: fair spawns, finale tuning)

- **Fair spawn corners**: six more ways one corner was favoured were found by running a mirror match tick by tick and
  fixed — the HQ rally point (it sent the south-east base's units behind its HQ), tie-breaking when spreading units /
  finding free tiles, AI building placement rounding and jitter, the AI's choice between equally far spawns to scout,
  and **centre strategic points sitting half a tile off the map centre** (they now sit exactly on it). Identical
  Hard AIs: spawn 1 vs spawn 2 wins 7–10 (30 matches; was 2–17 before v0.16), Forest Warfare 7–7 over 18 matches.
- **Shadow Front** tuned with simulations (a Hard AI standing in for you): Black Sun is now Normal (it still learns
  from its attacks); your side wins about 57 % of decided matches (was 3 of 8 with two Hard enemies).

## 0.17.0 — in progress (offline: adaptive AI, new campaign missions)

- **AI learns during a match** (Normal and up): every attack is judged (enemy losses vs own losses). Bad trades make it
  gather a bigger army; failing twice at the same place makes it strike elsewhere; a good trade makes it press on.
  From Hard it also reads your play style — early rushes (bigger home guard), turtling behind turrets (artillery,
  missile battery), aircraft (SAM sites, anti-air), fleets (submarines). Enemy tactic changes show as a message and
  are listed on the results screen ("How the enemy adapted"). Easy never adapts.
- **AI remembers your habits between skirmishes** (Hard / Insane): a style seen in two skirmishes in a row (early
  attacks, heavy defenses, aircraft, fleets) becomes a habit; the next Hard AI prepares the answer from the first
  second and tells you so. Settings: "Hard AI remembers my play style" (on by default), the remembered habits and
  a Forget button. Campaign missions are not affected.
- **Campaign mission 6 "Iron Convoy"** (Snowfield, snow at night): no base — escort a Mobile Command Vehicle past an
  ambush to the Frozen Crossroads, deploy it, hold the forward base for 5 minutes (the clock restarts if it falls)
  while the Iron Guard counter-attacks, then destroy them.
- **Campaign mission 7 "Shadow Front"** (Forest Warfare, day / night cycle, finale): 2 vs 2 with an allied Hard AI
  against two commanders that adapt (one Hard, one Normal); hold all 3 points at once and destroy both enemy
  Headquarters.
- Fixes: the AI never found an enemy that built away from every spawn (it now scouts strategic points and the map
  centre, then keeps patrolling them); the camera starts on your units when you have no base.

## 0.16.0 — 2026-11-23 (offline: Tidewater mission, random sea maps, AI balance)

- **Campaign mission 5 "Tidewater"** (Strait Crossing, unlocks after Highland Siege): build a Naval Yard, sink 3 enemy ships, land troops
  and capture the South Shore, destroy the enemy. New player stat: ships lost.
- **Random map with sea**: a 🌊 Sea option for the random map (remembered) adds an inland sea with a bay at every base ("… Coast", no
  centre point). With the option off every seed still gives the same map as before. Random map descriptions are translated for every seed.
- **AI navy**: the Naval Yard keeps building while land production is held, the AI saves up for Destroyers (it never built one before)
  and pauses the yard for 2 minutes after losing 4 ships in 3 minutes instead of feeding boats one by one.
- **Fairer spawns** (AI-vs-AI simulations): AI building placement, hill choice and A* tie-breaking no longer favour one map corner;
  routes are now mirrored on symmetric maps. Paths prefer the straight line between equally long routes.
- Balance simulations moved to `pnpm --filter @shadow-front/game-ai sim` (not part of `pnpm test`).

## 0.15.0 — 2026-11-20 (offline: submarines, AI fleets, harbour check)

- **Submarine** (Naval Yard, needs Research Center): always submerged — enemies only see it with sonar (Patrol Boat) within 7 tiles,
  anything within 2 tiles, or for 2 s after it fires. Torpedoes hit ships only. Only Patrol Boats (depth charges ×6) and other
  submarines can hurt it. Naval counters: submarine > destroyer > patrol boat > submarine.
- **AI fleets** act on their own: engage visible enemy ships, guard the coast, shell coastal buildings with 3+ warships, otherwise hold
  the home bay. The AI keeps a patrol boat for sonar and builds submarines once it has seen enemy warships.
- **Map editor**: harbour check (⚓) — size of the largest sea and which spawns can build a Naval Yard (same 300-tile rule as the AI).

## 0.14.0 — 2026-11-20 (offline: amphibious warfare, Strait Crossing)

- **Landing Craft** (Naval Yard): unarmed transport with 6 seats — infantry take 1, ground vehicles 3 (a tank + 3 riflemen fills it).
  Troops board from the nearest beach (right-click the craft); unload with U only next to a beach.
- **AI amphibious raids**: from Normal, an AI with a fleet builds one Landing Craft, loads home troops and lands them 5–12 tiles from a
  known enemy building, then sails back for more.
- New map **Strait Crossing**: a strait splits north from south; armies cross only at the two isthmuses, ships rule the middle.
- Fixes: troops just ordered into a transport are no longer pulled into the AI's main attack in the same decision; missing Vietnamese
  messages for full / empty transports.

## 0.13.0 — 2026-11-20 (offline: navy, high-ground AI, raised hills, building backs)

- **Navy**: new map **Coastal Front** (an inland sea with a bay at every base). Build a **Naval Yard** on the shore (it faces the water
  by itself) to launch **Patrol Boats** (fast machine-gun boats, also shoot aircraft) and **Destroyers** (armored, deck gun shells the
  coast from 13 tiles). Ships sail on water only and stop at the coast when sent inland; they cannot take points or flags.
- **AI**: from Normal up the AI holds the nearest hill with up to 3 long-range units (artillery first); on sea maps it builds a Naval
  Yard and keeps a fleet of up to 5 ships.
- Hills are drawn **raised** above the plain with cliff faces; units and buildings on them stand on the plateau and glide up / down
  its edges.
- Buildings now have distinct **front and back** sides (garage door / entrance in front, hatches, vents and ducts at the back) instead of
  a mirrored sprite; the Airfield paints a taxi line toward its front.

## 0.12.0 — 2026-11-20 (offline: terrain, building facing, avatars)

- **High ground**: hills give +2 vision and +1 range; direct fire from below misses a target on a hill 25% of the time. On Desert Storm,
  random maps and in the map editor.
- **Destructible terrain**: artillery, bombs and other explosions burn woods down and collapse city blocks into walkable rubble.
- **Building facing**: press R while placing to turn a building; units come out of its front. The AI points its factories at the front.
- **Avatars**: pick a glyph and a colour in the Profile; shown on the main menu.

## 0.11.0 — 2026-11-20 (offline: unit upgrades, unit mastery, weather, ballistics)

- **Unit upgrades**: at the Barracks / War Factory / Airfield, upgrade a unit type (+20% HP, +15% damage for every unit of that type,
  existing ones too). The AI upgrades the unit type its army relies on.
- **Unit mastery** in the Profile: stars per unit type from units produced and enemies destroyed; new title *Weapons Expert*.
- **Weather and time of day** (match setup): rain, sandstorm, snow; day, night or a day / night cycle. Less vision at night and in bad
  weather, slower ground units in rain / snow / sand; rain, snowflakes, blowing sand and darkness on screen.
- **Ballistic artillery**: shells fly on real arcs, gunners lead moving targets, scatter grows with range, and the landing zone is marked
  while the shell is in the air.

## 0.10.0 — 2026-11-20 (offline: faction buildings, smoke, crits, AI expansion)

- Vietnamese translation of all game data: unit / building / technology / faction names and descriptions, campaign and tutorial,
  achievements, challenges and titles (names inside messages too).
- **Faction buildings**: Field Hospital (Western, heals infantry), Howitzer Emplacement (Eastern, fixed artillery), Repair Bay
  (Pacific, repairs vehicles / buildings), Oil Derrick (Desert, income without ore), Bastion (Iron, armored fortress).
- **Smoke grenades** (Rifleman, Ranger, Engineer; Z then click): enemies cannot see units inside the cloud unless right next to it.
- **Critical hits**: 8% (+3% per veterancy rank) for ×1.5 damage.
- **AI**: Hard / Insane commanders open a forward base with a Mobile Command Vehicle after minute 10; every difficulty answers
  armored assaults on its base with anti-armor units; AI infantry hide in smoke under defensive fire.

## 0.9.0 — 2026-11-20 (offline: language, map editor, combat depth)

- **Language**: Vietnamese / English UI (Settings → Language), including in-game messages and command errors.
  Game data names (units, buildings, maps, campaign text) stay in English for now.
- **Map editor** (main menu): paint 10 terrain kinds and ore, place 2–4 spawns and up to 8 strategic points, mirror mode for fair
  maps, live validation with the game's own rules, save up to 20 maps in the browser and play them in any mode vs AI.
- New unit **Long-range Missile System** (range 20, incendiary). **Incendiary** damage over time (also the Eastern MLRS) and
  **infantry suppression** (pinned infantry move and fire slower).
- Fix: the camera drifted left at match start when the game appeared under a motionless mouse cursor.

## 0.8.0 — 2026-11-20 (offline: smarter AI, new units, formations)

- **AI** uses transports and bunkers: infantry ride APCs into attacks and dismount near the fight, air-minded commanders run
  **Transport Helicopter drop raids** on enemy extractors, defensive commanders build and man a **Bunker**.
  **Allied AIs coordinate**: they join a teammate's attack and send help when an ally's base is assaulted.
- **Rush balance**: every AI keeps a minimum standing army (scaled with match time and with the enemy army it has seen) before
  spending on tech; Rush trades economy for tempo (1 extractor, 1 strategic point). Rush AI win rate in 48 simulated matches: 96% → 35%.
- New units: **Fighter Jet** (air-to-air only), **Bomber** (drops heavy splash bombs on ground targets),
  **Mobile Command Vehicle** (deploys into a Headquarters anywhere: forward bases).
- **Formations**: Spread / Line / Column / Wedge for group moves (B cycles; formation groups move at the slowest unit's speed).
- Settings: **graphics quality** Low / Medium / High (replaces performance mode), **zoom speed**, **drag-pan sensitivity**.
- Profile: **faction mastery** levels 0–10 and two new titles (Specialist, Grandmaster).
- Fix: attack orders on aircraft no longer leave units that cannot shoot up standing idle (they attack-move instead).

## 0.7.0 — 2026-11-19 (more of docs/PLAN.md, offline)

- **Transports & garrisons**: APC carries 5 infantry, new **Transport Helicopter** carries 6; new **Bunker** for 4 infantry (fires only when occupied).
  Right-click your transport / bunker with infantry selected; **U** unloads.
- **Building upgrades** (level 2 for power plants and defenses) and one **faction technology** per faction.
- **Capture the Flag** mode (first to 3 captures; carriers move at 60% speed).
- New terrain (**snow**, **forest**) and the four maps named in PLAN.md: **Snowfield, Forest Warfare, Island Conflict, Industrial Zone**.
- **Army colour** choice, **send credits** to teammates, **rebindable hotkeys**, **performance mode**.
- **Daily / weekly challenges** with XP rewards and selectable **titles** (offline profile).

## 0.6.0 — 2026-11-19 (features from docs/PLAN.md, offline)

- Commands: **Patrol** (T), **Sell** buildings (50% × HP, queued units refunded), unit **veterancy** (Veteran / Elite / Heroic: +10% damage & HP per rank, Heroic regenerates).
- Units: **Sniper**, **Medic** (heals infantry), **Engineer** (repairs vehicles & buildings) and one **faction unit** each
  (Ranger, MLRS, Gunship, Light Tank, IFV).
- Buildings: **Radar Station** (20-tile vision), **Wall**, **Missile Launcher** (long-range anti-ground).
- Modes & maps: **Domination** (first to 1500 points), **Random Map** generator (seeded, mirrored, playability-checked).
- **Offline profile**: nickname, emblem, level & XP, statistics, match history, 13 achievements; XP / level-up / achievements on the results screen.
- Settings: **procedural music** (menu / battle) with separate music & effects volume, fullscreen toggle, working FPS counter, controls reference.
- Docs: `docs/PLAN_STATUS.md` maps every item of `docs/PLAN.md` to its status.

## 0.5.0 — 2026-11-19 (campaign & population cap)

- **Campaign** with 4 missions (Boot Camp tutorial, Hold the River, Iron Fist, Highland Siege): briefings, objectives, unlock order, saved progress,
  Next mission / Retry on the results screen. The main menu entry "Tutorial" became "Campaign".
- **Population cap** option (100 / 150 default / 200 / unlimited) with a HUD counter; the AI follows the same rule.
- Fourth map **Highland Pass** (Tiled): walled hill town with rich ore, four passes. Shared map generator library in `tools/`.
- Fix: AI randomness ignored the match seed, so matches against the AI repeated identically.

## 0.4.0 — 2026-11-19 (offline content)

- **Survival mode:** 5 / 10 / 15 escalating enemy waves from the free spawns, announced 20 s ahead; wave strength Easy–Insane; AI allies optional.
- **Tutorial:** 8 guided objectives against a passive enemy outpost, objective panel in the HUD, Tutorial entry in the main menu.
- **Tiled JSON map importer** (`parseTiledMap`) with clear authoring errors, and a third map, **River Crossing** (3 bridges, 2 fords, 180° symmetric).
- AI: no pre-attack "deathball" (production pauses at 1.5× attack threshold until the first attack is allowed); allied AIs defend in Survival.
- Fix: Match Setup panel overflowed horizontally (second map button cut off).
- Tests: dedicated AI repair test; survival, tutorial and Tiled importer suites (49 tests).

## 0.3.0 — 2026-11-19 (local play vs AI)

- Strategic control points (capture / neutralise / contested, income + vision), Research Center technologies, building repair.
- AI captures points, researches by personality, repairs buildings; first-attack timers per difficulty; building HP ×1.6.
- Game speed 0.5×–3×, procedural WebAudio sound effects + volume, attack pings on minimap and Space-to-alert, remembered skirmish setup.
- Rendering: procedural shapes baked into cached textures and pooled particle sprites (300-unit battle 25 → 124 FPS).
- Fix: hotkeys fired several times when focus was on a HUD button.
- Multiplayer menu entry hidden while development focuses on local play.

## 0.1.0 — 2026-11-19

- pnpm monorepo (apps/web, apps/server, packages/shared-types, game-data, game-core, game-ai), strict TypeScript, ESLint, Prettier.
- Documentation set in `docs/`.
- Deterministic simulation: A* pathfinding, group movement, economy (credits, power, finite ore), construction,
  production queues, projectile combat with counter table, fog of war, Annihilation/Decapitation victory.
- AI Commander with 4 difficulties and 5 personalities, fog-respecting, same rules as players.
- Phaser 3 isometric renderer with procedural placeholder art, effects, fog overlay; React HUD, minimap, menus, results.
- Two maps (Desert Storm, Urban Conflict), five faction configurations, nine unit types, nine buildings.
- NestJS + Socket.IO lobby server (in-memory rooms).
