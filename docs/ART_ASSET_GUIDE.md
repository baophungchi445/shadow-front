# SHADOW FRONT — Art & Asset Guide

## 1. Visual direction

Stylized realism, modern military, 2.5D isometric (2:1 diamond, 64×32 px tiles). Dark graphite UI with military green highlights and subtle orange warnings. **Not** pixel art, cartoon, anime or flat icons on the battlefield.

## 2. Current status — PLACEHOLDERS

The current build renders all battlefield objects **procedurally** with Phaser Graphics (isometric prisms for buildings, hull + turret shapes for vehicles, figures for infantry, rotor discs for helicopters). These are placeholders and **must not be presented as production art**. They exist so gameplay can be developed and the asset loader can later swap them for sprites.

Since v0.3 the shapes are drawn once and cached as textures (`render/texcache.ts`, per type / colour / direction). v0.6 units reuse the
nearest base model through `UnitDef.look` (e.g. Ranger → infantry, Light Tank → tank hull) with small distinguishing marks (Sniper long rifle,
Medic white helmet + red cross, Engineer yellow helmet + backpack).

**Audio is also procedural**: sound effects (`game/audio.ts`) and music (`game/music.ts`) are synthesised with Web Audio, so there are no
audio files and no licensing to track yet. `assets/audio/{sfx,music}` stays empty until real recordings replace them. Unit and commander
voices are not implemented.

**3D prototype (v0.19)**: `apps/web/proto3d.html` + `apps/web/src/proto3d/` render a live match in 3D with Three.js
(procedural low-poly models in `models.ts`: one part per pivot — hull / turret / rotor — and tint — faction paint,
team colour, fixed, glowing lights). Team colour is limited to stripes, pennants, flags and the ring under units so
the camouflage reads as military. It is an evaluation build to decide whether the game moves to 3D; glTF models
would replace `models.ts` part by part if it does.

**3D models (v0.21)**: the 3D battlefield uses ready-made models from poly.pizza (CC0 or CC-BY 3.0). `node tools/models/build.mjs`
downloads the sources listed in `tools/models/sources.mjs`, assembles them as described in `tools/models/config.mjs` (size,
direction, faction paint, team bands, turret / rotor parts, triangle budget) and writes
`apps/web/src/game/render3d/assets/models.glb` + `credits.json` (shown in Settings; CC-BY requires it). To swap a model: add
its file id, title, author and licence to `sources.mjs`, use it in `config.mjs`, rebuild.
`node tools/models/inspect.mjs <id>` prints a source model's size, materials and pieces.

## 3. Folder & naming convention

```text
assets/
  units/<faction>/<unit-id>/<unit-id>_<state>_<dir>.png     e.g. main-battle-tank_move_se.png
  buildings/<building-id>/<building-id>_<state>.png         states: construction, idle, damaged, destroyed
  maps/<map-id>/          (reference art only; playable maps are Tiled JSON in packages/game-data/src/maps/)
  effects/{explosions,muzzle-flash,projectiles,smoke}/
  audio/{sfx,music}/
  ui/{icons,buttons,panels,backgrounds}/
```

IDs are kebab-case and match `game-data` ids.

## 4. Manifest

Every asset must be registered in `assets/manifest.json`:

```json
{
  "id": "unit.western.main-battle-tank.move",
  "file": "units/western/main-battle-tank/main-battle-tank_move_se.png",
  "category": "unit",
  "faction": "western",
  "width": 128,
  "height": 96,
  "frames": 8,
  "state": "move",
  "license": "CC0 / generated in-house",
  "transparent": true
}
```

## 5. Requirements

- Units: idle, move, attack, hit, destroy; 8 directions where feasible; consistent frame size.
- Buildings: construction, idle, damaged, destroyed.
- Effects: muzzle flash, bullet, missile, explosion, smoke, fire, impact.
- Transparent background, consistent light from top-left.
- License documented for every file. Never use unlicensed internet images.

## 6. Generation prompts

Use the prompts in `MASTER_GAME_DEVELOPMENT.md` §5.4–5.10. Generated images are references or sprite sources; playable maps are data (`game-data/maps`), never a single painted image.

## 7. Acceptance criteria

- Every non-placeholder asset appears in the manifest with license info.
- Replacing a placeholder requires only adding the sprite + manifest entry (renderer looks up by id).
