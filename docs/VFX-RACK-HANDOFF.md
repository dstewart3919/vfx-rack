# VFX Rack — source and systems handoff

Audience: another engineer or model reviewing where every effect came from, what the rack calls it, and what was changed to run it.
Status date: 2026-11-29.
Product name: VFX Rack.
Catalog size: 112 effects on one WebGL2 stage.
Repo at time of the last code push: https://github.com/dstewart3919/vfx-rack (private), branch `main`, commit `072c5a8`. This document was written after that commit.
Machine-readable catalog (keep both copies identical): `src/fx/manifest.json` and `public/fx/manifest.json`.
Licenses: `public/fx/NOTICE.txt`. Do not strip it.

## 1. What this app is

VFX Rack is a browser viewer for particle effects pulled from existing open-source projects and from NVIDIA's public GameWorks graphics samples. It is meant to be reused by other games: pick an id from the manifest, load that engine's file or preset, and play it.

It is not a new particle solver and it does not invent effect art. Where a sample could not run as shipped (desktop compute shaders, huge sandbox cameras, fullscreen 2D canvases), the rack keeps the sample's data or integrator and changes only the host: one WebGL2 context, deck scale, and a 3D orbit / 2D front view.

Stack: TanStack Start 1.168.60, React, Vite, three.js ^0.185.1. Auth and database are not part of the effect player. UI lives in `src/components/rack-app.tsx`. The stage lives in `src/fx/stage.ts`.

## 2. Stage contract

One `THREE.WebGLRenderer` on one canvas. Every 3D system draws in that scene. Effekseer (WASM) draws into the same GL context after the three.js pass. NVIDIA point sprites draw after three.js and before Effekseer clears the depth buffer. tsParticles still renders with Canvas2D, then the bitmap is put on a card in the 3D scene so it is not a screen overlay.

| View | Camera | What the user sees |
|---|---|---|
| 3D | Perspective, fov 32, position (11, 7.5, 14), target (0, 1.2, 0) | Orbit the deck |
| 2D | Orthographic, half-height 7.2, position (0, 1.6, 18), target (0, 1.6, 0), rotate off | Same world from the front. A flat water surface becomes a horizon line with wave height. |

Orbit limits: min distance 3.5, max 40. Deck is a dark circle (radius 12) plus a 40-unit grid. Floor tap raycasts onto y=0 and moves the active effect (Effekseer replay, nebula emitters, quarks / three-particles / lightning groups, NVIDIA anchor or water splash).

Playback is seven nullable slots, one per engine: `effekseerId`, `nebulaId`, `tsparticlesId`, `quarksId`, `nkId`, `strikeId`, `nvId`. Solo mode plays only the focused engine. Layer mode plays every slot at once.

Fit: `settle()` in `stage.ts` measures a group's world box. If the longest side is greater than 6.2 it scales the group down, recenters XZ, and sits the bottom on the deck. It retries a few times after spawn. Code-built nebula systems are authored in deck units (group scale 1) because their velocities are local and a uniform scale cannot keep up. JSON nebula systems still use the manifest `fit` value. NVIDIA particles and the water mesh are authored to the deck and are not run through `settle()`.

## 3. Engine index

| Engine id | UI filter | Count | Runtime | License | Bank |
|---|---|---:|---|---|---|
| `effekseer` | Effekseer | 47 | EffekseerForWebGL 1.70e WASM | MIT | inline in `src/fx/stage.ts` |
| `nebula` | Nebula | 14 | three-nebula 13.3.0 | MIT | `src/fx/nebula-bank.ts` |
| `tsparticles` | tsParticles | 13 | tsparticles presets 4.6.0, Canvas2D | MIT | `src/fx/tsparticles-bank.ts` |
| `quarks` | Quarks | 7 | three.quarks 0.18.0 | MIT | `src/fx/quarks-bank.ts` |
| `nk` | Fire pack | 23 | @newkrok/three-particles 3.0.0 | MIT | `src/fx/nk-bank.ts` |
| `strike` | Lightning | 4 | LightningStrike from three.js r152, vendored | MIT | `src/fx/strike-bank.ts`, `src/fx/vendor/LightningStrike.js` |
| `nv` | NVIDIA | 4 | Port of GameWorks Compute Particles + Compute Water | NVIDIA BSD-style, 2014–2015 | `src/fx/nv-bank.ts` |

Default solo slot if the user has not picked yet: Effekseer Laser01. Other remembered slots: nebula Vortex, tsParticles Fireworks, quarks Fire column, three-particles Fire, Lightning Thunderstrike, NVIDIA GPU fire.

## 4. Effekseer (47)

Sources:

- https://github.com/effekseer/Effekseer
- https://github.com/effekseer/EffekseerForWebGL (runtime 1.70e)
- https://github.com/effekseer/ResourceData (sample effects)

What was pulled, not generated: `public/fx/effekseer/effekseer.js`, `effekseer.wasm`, `runtime/Resources/*.efk` plus textures/models/audio, and `samples/**/*.efkefc` with their materials, models, and textures. License file sits beside the runtime. MIT.

How it runs: the wasm context is created on the three.js WebGL2 context (`instanceMaxCount` 4000, `squareMaxCount` 16000). `setRestorationOfStatesFlag(true)`. Effects load at scale 0.75 (their sample units are much larger than this deck). The loop calls `context.update(dt * 60)` because the runtime expects a 60fps frame count. Draw order: three.js renders, NVIDIA points draw if active, then Effekseer clears the depth buffer and draws, then `renderer.resetState()`. One-shot effects replay on a loop of about 3.2 seconds, or immediately on a floor tap.

Effekseer is not a three.js object. `settle()` does not see it. Scale is the load scale only.

Names below are the rack labels. The file path is `/fx/effekseer/` plus the sample path. Several names repeat across packs (Laser01 exists in both Runtime 1.70 and 00_Basic). Ids are unique.

### Runtime 1.70

| Rack name | Id | File |
|---|---|---|
| Laser01 | `efk-fx-effekseer-runtime-Resources-Laser01-efk` | `/fx/effekseer/runtime/Resources/Laser01.efk` |
| Laser02 | `efk-fx-effekseer-runtime-Resources-Laser02-efk` | `/fx/effekseer/runtime/Resources/Laser02.efk` |
| Simple Ribbon Parent | `efk-fx-effekseer-runtime-Resources-Simple_Ribbon_Parent-efk` | `/fx/effekseer/runtime/Resources/Simple_Ribbon_Parent.efk` |
| Simple Ribbon Sword | `efk-fx-effekseer-runtime-Resources-Simple_Ribbon_Sword-efk` | `/fx/effekseer/runtime/Resources/Simple_Ribbon_Sword.efk` |
| Simple Ring Shape1 | `efk-fx-effekseer-runtime-Resources-Simple_Ring_Shape1-efk` | `/fx/effekseer/runtime/Resources/Simple_Ring_Shape1.efk` |
| Simple Ring Shape2 | `efk-fx-effekseer-runtime-Resources-Simple_Ring_Shape2-efk` | `/fx/effekseer/runtime/Resources/Simple_Ring_Shape2.efk` |
| Simple Sprite FixedYAxis | `efk-fx-effekseer-runtime-Resources-Simple_Sprite_FixedYAxis-efk` | `/fx/effekseer/runtime/Resources/Simple_Sprite_FixedYAxis.efk` |
| Simple Track1 | `efk-fx-effekseer-runtime-Resources-Simple_Track1-efk` | `/fx/effekseer/runtime/Resources/Simple_Track1.efk` |
| block | `efk-fx-effekseer-runtime-Resources-block-efk` | `/fx/effekseer/runtime/Resources/block.efk` |

### 00_Basic

| Rack name | Id | File |
|---|---|---|
| Laser01 | `efk-fx-effekseer-samples-00_Basic-Laser01-efkefc` | `/fx/effekseer/samples/00_Basic/Laser01.efkefc` |
| Laser02 | `efk-fx-effekseer-samples-00_Basic-Laser02-efkefc` | `/fx/effekseer/samples/00_Basic/Laser02.efkefc` |
| Laser03 | `efk-fx-effekseer-samples-00_Basic-Laser03-efkefc` | `/fx/effekseer/samples/00_Basic/Laser03.efkefc` |
| Simple Distortion | `efk-fx-effekseer-samples-00_Basic-Simple_Distortion-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Distortion.efkefc` |
| Simple Model UV | `efk-fx-effekseer-samples-00_Basic-Simple_Model_UV-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Model_UV.efkefc` |
| Simple Ribbon Parent | `efk-fx-effekseer-samples-00_Basic-Simple_Ribbon_Parent-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Ribbon_Parent.efkefc` |
| Simple Ribbon Sword | `efk-fx-effekseer-samples-00_Basic-Simple_Ribbon_Sword-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Ribbon_Sword.efkefc` |
| Simple Ring Shape1 | `efk-fx-effekseer-samples-00_Basic-Simple_Ring_Shape1-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Ring_Shape1.efkefc` |
| Simple Ring Shape2 | `efk-fx-effekseer-samples-00_Basic-Simple_Ring_Shape2-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Ring_Shape2.efkefc` |
| Simple SpawnMethod1 | `efk-fx-effekseer-samples-00_Basic-Simple_SpawnMethod1-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_SpawnMethod1.efkefc` |
| Simple Sprite BillBoard | `efk-fx-effekseer-samples-00_Basic-Simple_Sprite_BillBoard-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Sprite_BillBoard.efkefc` |
| Simple Sprite Directional | `efk-fx-effekseer-samples-00_Basic-Simple_Sprite_Directional-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Sprite_Directional.efkefc` |
| Simple Sprite Fixed | `efk-fx-effekseer-samples-00_Basic-Simple_Sprite_Fixed-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Sprite_Fixed.efkefc` |
| Simple Sprite FixedYAxis | `efk-fx-effekseer-samples-00_Basic-Simple_Sprite_FixedYAxis-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Sprite_FixedYAxis.efkefc` |
| Simple Track1 | `efk-fx-effekseer-samples-00_Basic-Simple_Track1-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Track1.efkefc` |
| Simple Turbulence Fireworks | `efk-fx-effekseer-samples-00_Basic-Simple_Turbulence_Fireworks-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Turbulence_Fireworks.efkefc` |
| Simple Turbulence Particles | `efk-fx-effekseer-samples-00_Basic-Simple_Turbulence_Particles-efkefc` | `/fx/effekseer/samples/00_Basic/Simple_Turbulence_Particles.efkefc` |

### 00_MaterialBasic

| Rack name | Id | File |
|---|---|---|
| AlphaCutoff | `efk-fx-effekseer-samples-00_MaterialBasic-AlphaCutoff-efkefc` | `/fx/effekseer/samples/00_MaterialBasic/AlphaCutoff.efkefc` |
| Dissolve | `efk-fx-effekseer-samples-00_MaterialBasic-Dissolve-efkefc` | `/fx/effekseer/samples/00_MaterialBasic/Dissolve.efkefc` |
| Falloff | `efk-fx-effekseer-samples-00_MaterialBasic-Falloff-efkefc` | `/fx/effekseer/samples/00_MaterialBasic/Falloff.efkefc` |
| ImageDistortion | `efk-fx-effekseer-samples-00_MaterialBasic-ImageDistortion-efkefc` | `/fx/effekseer/samples/00_MaterialBasic/ImageDistortion.efkefc` |
| PolarCoords | `efk-fx-effekseer-samples-00_MaterialBasic-PolarCoords-efkefc` | `/fx/effekseer/samples/00_MaterialBasic/PolarCoords.efkefc` |
| RampMap | `efk-fx-effekseer-samples-00_MaterialBasic-RampMap-efkefc` | `/fx/effekseer/samples/00_MaterialBasic/RampMap.efkefc` |
| Unlit | `efk-fx-effekseer-samples-00_MaterialBasic-Unlit-efkefc` | `/fx/effekseer/samples/00_MaterialBasic/Unlit.efkefc` |
| VertexTransform | `efk-fx-effekseer-samples-00_MaterialBasic-VertexTransform-efkefc` | `/fx/effekseer/samples/00_MaterialBasic/VertexTransform.efkefc` |

### 00_Version16

| Rack name | Id | File |
|---|---|---|
| Aura01 | `efk-fx-effekseer-samples-00_Version16-Aura01-efkefc` | `/fx/effekseer/samples/00_Version16/Aura01.efkefc` |
| Aura01 HDR | `efk-fx-effekseer-samples-00_Version16-Aura01_HDR-efkefc` | `/fx/effekseer/samples/00_Version16/Aura01_HDR.efkefc` |
| Barrior01 | `efk-fx-effekseer-samples-00_Version16-Barrior01-efkefc` | `/fx/effekseer/samples/00_Version16/Barrior01.efkefc` |
| Barrior01 HDR | `efk-fx-effekseer-samples-00_Version16-Barrior01_HDR-efkefc` | `/fx/effekseer/samples/00_Version16/Barrior01_HDR.efkefc` |
| Barrior02 | `efk-fx-effekseer-samples-00_Version16-Barrior02-efkefc` | `/fx/effekseer/samples/00_Version16/Barrior02.efkefc` |
| Barrior02 HDR | `efk-fx-effekseer-samples-00_Version16-Barrior02_HDR-efkefc` | `/fx/effekseer/samples/00_Version16/Barrior02_HDR.efkefc` |
| Barrior03 | `efk-fx-effekseer-samples-00_Version16-Barrior03-efkefc` | `/fx/effekseer/samples/00_Version16/Barrior03.efkefc` |
| ForceFieldTornado | `efk-fx-effekseer-samples-00_Version16-ForceFieldTornado-efkefc` | `/fx/effekseer/samples/00_Version16/ForceFieldTornado.efkefc` |
| ProceduralPudding | `efk-fx-effekseer-samples-00_Version16-ProceduralPudding-efkefc` | `/fx/effekseer/samples/00_Version16/ProceduralPudding.efkefc` |

### 02_Tktk03

| Rack name | Id | File |
|---|---|---|
| Light | `efk-fx-effekseer-samples-02_Tktk03-Light-efkefc` | `/fx/effekseer/samples/02_Tktk03/Light.efkefc` |
| ToonHit | `efk-fx-effekseer-samples-02_Tktk03-ToonHit-efkefc` | `/fx/effekseer/samples/02_Tktk03/ToonHit.efkefc` |
| ToonWater | `efk-fx-effekseer-samples-02_Tktk03-ToonWater-efkefc` | `/fx/effekseer/samples/02_Tktk03/ToonWater.efkefc` |

### 03_Hanmado01

| Rack name | Id | File |
|---|---|---|
| hit hanmado 0409 | `efk-fx-effekseer-samples-03_Hanmado01-Effect-hit_hanmado_0409-efkefc` | `/fx/effekseer/samples/03_Hanmado01/Effect/hit_hanmado_0409.efkefc` |

## 5. three-nebula (14)

Source: https://github.com/creativelifeform/three-nebula — package `three-nebula` 13.3.0 (Helix). MIT. License text: `public/fx/nebula/LICENSE.md`.

What was pulled:

- Textures and the Suzanne glTF from the sandbox assets: `public/fx/nebula/assets/` (`circle_01.png`, `dot.png`, `snow.png`, `suzanne/`).
- Behaviour graphs from `sandbox/examples`. The code-built systems in `nebula-bank.ts` use the same initializer and behaviour types (zones, gravity, vortex, curl, radius, life). Numbers were rewritten into deck units. The original examples assume a camera hundreds of units away and velocities in the hundreds, which filled this view.
- Two JSON systems copied through: `public/fx/nebula/emitter-behaviors.json`, `public/fx/nebula/lifecycle.json`. Those still use manifest `fit` (0.08 and 0.12) because they are data, not rewritten emitters.
- Reference copies of the example sources are under `vendor-notes/nebula-examples-src/` and `vendor-notes/nebula-examples/`. Those are notes, not the runtime.

Drawing: SpriteRenderer or MeshRenderer inside the three.js scene. `presentNebula` assigns sprite maps in place and clamps sprite world size to about 0.16–0.9. Do not dispose the shared sprite geometry. Do not dispose nebula's pooled sprite materials. Do not set `material.needsUpdate` every frame.

The `fit` column is the manifest hint. Code-built systems (`file` empty) are mounted at scale 1; the fit value is historical and is not applied. JSON systems (`file` set) are mounted at `fit`.

| Rack name | Id | Group | Example it follows | Fit field |
|---|---|---|---|---:|
| Snow field | `neb-snow` | Sprite | sandbox/examples/SpriteRendererSnow | 0.012 |
| Gravity fountain | `neb-gravity` | Sprite | sandbox/examples/SpriteRendererGravity | 0.05 |
| Point ribbon | `neb-point` | Sprite | sandbox/examples/SpriteRendererPointZone | 0.04 |
| Vortex | `neb-vortex` | Sprite | sandbox/examples/Vortex | 0.05 |
| Curl noise column | `neb-curl` | Sprite | sandbox/examples/CurlNoise | 0.045 |
| Eight diagrams | `neb-eight` | Sprite | sandbox/examples/EightDiagrams | 0.09 |
| Ring zone | `neb-ring` | Zones | sandbox/examples/RingZone | 0.05 |
| Disc zone | `neb-disc` | Zones | sandbox/examples/DiscZone | 0.05 |
| Cone zone | `neb-cone` | Zones | sandbox/examples/ConeZone | 0.045 |
| Cylinder zone | `neb-cylinder` | Zones | sandbox/examples/CylinderZone | 0.045 |
| Mesh shower | `neb-mesh` | Mesh | sandbox/examples/MeshRenderer | 0.06 |
| Suzanne burst | `neb-suzanne` | Mesh | sandbox/assets/suzanne | 0.06 |
| Emitter behaviours | `neb-behaviors` | JSON | sandbox/examples/EmitterBehaviors/data.js | 0.08 |
| Lifecycle JSON | `neb-lifecycle` | JSON | sandbox/examples/LifeCycleApi/data.json | 0.12 |

Deck-scale notes a reviewer should not 'fix' by restoring the upstream numbers:

- Snow field: box zone about 6.5 wide, spawn near y=4.2, small radius and gravity.
- Gravity fountain: sphere zone, radial velocity about 3–5, not the original 500–800. The old velocities outran `settle()`.
- Vortex, curl, eight diagrams, ring, disc, cone, cylinder, mesh shower, Suzanne: zones and mesh sizes authored so the motion stays on the deck at scale 1.

## 6. tsParticles (13)

Source: https://github.com/tsparticles/tsparticles. Preset packages at ^4.6.0. MIT (`public/fx/tsparticles.LICENSE`).

These presets are Canvas2D by design. The rack does not reimplement them in WebGL. `tsparticles-bank.ts` loads the named preset into a 512×512 canvas (`id` `tsp-stage`, not fullscreen). That canvas is a `CanvasTexture` on a plane about 6.6 by 4.2 at y=1.9. The material is additive so the preset's black background does not become a black slab. The card is in the 3D scene, so 3D and 2D both see it.

Nothing was repainted. The look is the upstream preset.

| Rack name | Id | Group | Preset name | Package |
|---|---|---|---|---|
| Fireworks | `tsp-fireworks` | Bursts | `fireworks` | `@tsparticles/preset-fireworks` |
| Fire | `tsp-fire` | Bursts | `fire` | `@tsparticles/preset-fire` |
| Confetti | `tsp-confetti` | Bursts | `confetti` | `@tsparticles/preset-confetti` |
| Snow | `tsp-snow` | Ambient | `snow` | `@tsparticles/preset-snow` |
| Fountain | `tsp-fountain` | Bursts | `fountain` | `@tsparticles/preset-fountain` |
| Links | `tsp-links` | Ambient | `links` | `@tsparticles/preset-links` |
| Stars | `tsp-stars` | Ambient | `stars` | `@tsparticles/preset-stars` |
| Hyperspace | `tsp-hyperspace` | Motion | `hyperspace` | `@tsparticles/preset-hyperspace` |
| Bubbles | `tsp-bubbles` | Ambient | `bubbles` | `@tsparticles/preset-bubbles` |
| Big circles | `tsp-bigCircles` | Ambient | `bigCircles` | `@tsparticles/preset-big-circles` |
| Triangles | `tsp-triangles` | Ambient | `triangles` | `@tsparticles/preset-triangles` |
| Firefly | `tsp-firefly` | Ambient | `firefly` | `@tsparticles/preset-firefly` |
| Sea anemone | `tsp-seaAnemone` | Motion | `seaAnemone` | `@tsparticles/preset-sea-anemone` |

## 7. three.quarks (7)

Source: https://github.com/Alchemist0823/three.quarks — package `three.quarks` 0.18.0. MIT.

What was pulled:

- JSON systems: `public/fx/quarks/ps.json` (their Unity-style explosion), `AcidBoiling.json`, `subEmitter2.json`. Loaded with QuarksLoader.
- Textures from `quarks.examples/public/textures`: `public/fx/quarks/textures/` (circle, bubble, smoke, spikes, stretch, defaults).
- Muzzle flash follows `packages/quarks.examples/muzzleFlashDemo.js`, one gun, not their stress-test grid.

Built in this rack, using their batcher and their textures, not a new solver:

- Fire column: cone emitter, size, color, lift, turbulence, `textures/circle.png`.
- Water blast: same batcher, bubble map, mist.
- Sand storm: smoke map, normal blending, wind force and turbulence.

Groups are fitted with `settle()`. Cone emitters in three.quarks emit along +Z; the fire cone is rotated so it rises.

| Rack name | Id | Group | Kind | Source |
|---|---|---|---|---|
| Fire column | `qk-fire` | Fire | fire | three.quarks cone sample + textures/circle.png |
| Muzzle flash | `qk-muzzle` | Fire | muzzle | quarks.examples/muzzleFlashDemo.js |
| Unity explosion | `qk-explosion` | Explosions | json | quarks.examples/public/ps.json |
| Acid boil | `qk-acid` | Fluid | json | quarks.examples/public/AcidBoiling.json |
| Sub emitter | `qk-burst` | Bursts | json | quarks.examples/public/subEmitter2.json |
| Water blast | `qk-water` | Water | water | three.quarks cone + bubble texture |
| Sand storm | `qk-sand` | Sand | sand | three.quarks turbulence + smoke texture |

## 8. @newkrok/three-particles (23) — UI label "Fire pack"

Source: https://github.com/NewKrok/three-particles — package `@newkrok/three-particles` 3.0.0. MIT. Installed with legacy peer deps because it does not declare three 0.185. `package.json` overrides force a single `three`.

What was pulled: example presets from `examples/examples-data.js`, saved as JSON under `public/fx/nk/effects/`, plus textures under `public/fx/nk/textures/` (flame, smoke, leaf, feather, bubble, circle, vortex, raindrop, rocks, and others).

What was changed, and why: the examples were authored for a close demo camera. A tornado `startSize` of ~36–44, or a missing rotation component, either filled the view or collapsed to a speck (`degToRad(undefined)` is NaN, so every rotation axis must be set). Sizes, speeds, and orbital radii in the JSON were edited down to the deck. `nk-bank.ts` caps rendered size (about 2.4, sub-emitters 1.6). The icosahedron mesh path builds a full renderer object. `settle()` still runs as a backstop.

There is no separate 'earth fracture' asset pack. Ground breakup is three-particles rock explosion / debris plus the LightningStrike fissure in the next section.

| Rack name | Id | Group | JSON |
|---|---|---|---|
| Fire | `nk-fire` | Fire | `/fx/nk/effects/fire.json` |
| Pixel fire | `nk-pixel-fire` | Fire | `/fx/nk/effects/pixel-fire.json` |
| Flame trail | `nk-flame-trail` | Fire | `/fx/nk/effects/flame-trail.json` |
| Fire whip | `nk-fire-whip` | Fire | `/fx/nk/effects/fire-whip-trail.json` |
| Solar flare | `nk-solar-flare` | Fire | `/fx/nk/effects/solar-flare.json` |
| Explosion | `nk-explosion` | Explosions | `/fx/nk/effects/explosion.json` |
| Explosion smoke | `nk-explosion-smoke` | Explosions | `/fx/nk/effects/explosion-smoke.json` |
| Explosion with smoke | `nk-explosion-with-smoke` | Explosions | `/fx/nk/effects/explosion-with-smoke.json` |
| Fireworks | `nk-fireworks` | Bursts | `/fx/nk/effects/fireworks.json` |
| Fading sparkler | `nk-sparkler` | Bursts | `/fx/nk/effects/fading-sparkler.json` |
| Magnetic field | `nk-magnetic` | Electric | `/fx/nk/effects/magnetic-field.json` |
| Laser ribbon | `nk-laser` | Electric | `/fx/nk/effects/laser-ribbon.json` |
| Tornado | `nk-tornado` | Twister | `/fx/nk/effects/tornado.json` |
| Flying leaves | `nk-leaves` | Wind | `/fx/nk/effects/flying-leaves.json` |
| Feathers | `nk-feathers` | Wind | `/fx/nk/effects/feathers.json` |
| Falling leaves | `nk-fall-leaves` | Wind | `/fx/nk/effects/falling-leaves.json` |
| Ground fog | `nk-fog` | Wind | `/fx/nk/effects/soft-ground-fog.json` |
| Rising bubbles | `nk-bubbles` | Water | `/fx/nk/effects/rising-bubbles.json` |
| Underwater bubbles | `nk-underwater` | Water | `/fx/nk/effects/underwater-bubbles.json` |
| Bubble burst | `nk-bubble-pop` | Water | `/fx/nk/effects/bubble-surface-pop.json` |
| Rock explosion | `nk-rocks` | Earth | `/fx/nk/effects/rock-explosion.json` |
| Rock debris | `nk-debris` | Earth | `/fx/nk/effects/rock-debris-explosion.json` |
| Dust storm | `nk-sand` | Sand | `/fx/nk/effects/sand-storm.json` |

Dust storm (`nk-sand`) is the smoke preset recolored and reoriented (rotation x/y/z all set) so it reads as a horizontal blast, not a blob.

## 9. LightningStrike (4)

Source: three.js r152 `examples/jsm/geometries/LightningStrike.js`.
https://github.com/mrdoob/three.js/blob/r152/examples/jsm/geometries/LightningStrike.js

The current three.js in this app (0.185) no longer ships that file. `src/fx/vendor/LightningStrike.js` is the r152 algorithm, with an added `// @ts-nocheck` so it typechecks. MIT. Do not treat it as an original lightning model.

`strike-bank.ts` only arranges it:

| Rack name | Id | Kind | Arrangement |
|---|---|---|---|
| Thunderstrike | `stk-thunder` | thunder | One branching bolt |
| Chain arc | `stk-chain` | chain | A chain of bolts |
| Storm | `stk-storm` | storm | Several sky bolts |
| Ground fissure | `stk-fissure` | fissure | Four bolts on the deck, amber (`0xff8a3a` / `0xffd2a1`), flash `0xff9a4a` |

`LightningStrike.update(time)` must not be called with a negative time. Impact flashes use the quarks circle texture. Do not dispose `THREE.Sprite` shared geometry on release.

## 10. NVIDIA GameWorks (4)

This is the part most likely to be misread. Read the fidelity section before calling fire, smoke, or water 'the NVIDIA sample'.

### 10.1 Where the code came from

Requested collection: NVIDIA's public graphics samples.

The official `NVIDIAGameWorks/GraphicsSamples` repository was not available (HTTP 404 when this was pulled). The tree used is the public mirror:

https://github.com/hghdev/NVIDIAGameWorks-GraphicsSamples

That mirror is a fork of the GameWorks Graphics Samples. The files that were read and ported live under `samples/es3aep-kepler/`:

| Sample | Original files the port follows |
|---|---|
| Compute Particles | `particlesCS.glsl`, `renderVS.glsl`, `renderFS.glsl`, `uniforms.h`, `ParticleSystem.cpp`, `ComputeParticles.cpp` |
| Compute Water Simulation | `WaterTransformPass.glsl`, `WaterGradientsPass.glsl`, `water.vert`, `water.frag`, `waterFresnel.frag`, `WaveSim.cpp` |

License: Copyright (c) 2014–2015, NVIDIA CORPORATION. BSD-style, not MIT. Conditions and the required sentence are in `public/fx/NOTICE.txt` section 7 and in comments in `src/fx/nv-bank.ts`. The required sentence is: "This software contains source code provided by NVIDIA Corporation." The NVIDIA name is not used as an endorsement. Shader comments keep the copyright.

Not pulled, on purpose:

- NVIDIA Flow, FleX, Blast, and similar GameWorks libraries. Those are native or DirectX samples, or they are not in the public browser-runnable set. They are not in this app.
- The sample sky cubemap for water. The asset listing was not retrievable. Shading does not sample a cubemap.
- FeedbackParticles (`feedback.vert`, Bridson curl noise, moving sphere obstacles, geometry-shader billboards). It was read and skipped. WebGL2 has no geometry shaders, and the curl field is a heavier second system. Smoke in the rack is the Compute Particles integrator, not FeedbackParticles.
- `ultra-elements` and any other unrelated web particle lab. Not integrated.

### 10.2 Why it is a port

The samples update particles and the water grid with OpenGL compute shaders. WebGL2 cannot compile those. The rack runs the same math on the one WebGL2 context:

- Particles: vertex shader + transform feedback (`SEPARATE_ATTRIBS`, ping-pong `vec4` position and velocity buffers), drawn as `gl.POINTS` with the sample's gaussian falloff.
- Water: two half-float RGBA render targets. Height in R, velocity in G. `colorSpace` is `NoColorSpace` so the wave values are not gamma-encoded. One fragment pass is the transform step. A subdivided plane in the three.js scene displaces from that texture.

Particle draw order is after `renderer.render` and before Effekseer's depth clear, depth test on, depth write off, then `resetState()`. The water mesh is a normal scene object, so both cameras see it.

### 10.3 Ember swarm — the stock sample

| | |
|---|---|
| Rack name | Ember swarm |
| Id | `nv-embers` |
| Group | Fire |
| Kind | `embers` |

This is Compute Particles with the sample's attractor enabled (the sample's tweak starts with the attractor off; the rack turns it on, which is the demo the sample UI calls "Enable attractor").

Sample defaults that are kept:

- Damping 0.95
- Noise frequency 10
- Noise strength 0.001
- Attractor strength `w = 0.0002`
- Attractor orbit: `speed = 0.2`, xyz = `sin(t*speed)`, `sin(t*speed*1.3)`, `cos(t*speed)` (`ComputeParticles.cpp`)
- Softened attractor, `softeningSquared = 0.01`, force `v * invDist^3`
- fBm, 4 octaves, lacunarity 2, gain 0.5
- Color `(0.5, 0.2, 0.1)` from `renderVS.glsl`
- Fragment: `r = length(uv*2-1)*3`, `i = exp(-r*r)`, discard if `i < 0.01`, alpha = i, additive `SRC_ALPHA, ONE`
- Initial positions scattered in ±0.5, initial velocity 0 (`ParticleSystem::reset(0.5)`)
- Noise lattice 16³. The sample uses `RGBA8_SNORM` filled by their `createNoiseTexture4f3D`. This port fills 16³ `UNSIGNED_BYTE` at random and remaps `*2-1` in the shader, LINEAR, REPEAT. The bytes are not the sample's bytes. The sampling function is the same shape.

Host changes, not a new solver:

- Count is 14336, not `1<<20`. A million particles is the sample's desktop compute dispatch.
- Sprites are points, not the sample's vertex-id quads. Point size is about 5.5 pixels times pixel ratio, attenuated by view depth. The sample `spriteSize` of 0.015 only reads as a volume at a million particles.
- Alpha is 0.72 rather than a full 1 so the smaller count does not blow out to white.
- Simulation stays in the sample's unit box, then the draw multiplies by scale 3.6 and adds an anchor at y=1.85 so the box sits on this deck.
- Frame-rate: the sample does `p += v; v *= damping` once per frame with no delta time. The port uses `dtScale = clamp(dt*60, 0.2, 2)`, then `v += force * dtScale; p += v * dtScale; v *= pow(damping, dtScale)`. At 60fps, `dtScale` is 1 and the step matches the sample.

### 10.4 GPU fire and GPU smoke — same integrator, different uniforms

These are not separate NVIDIA effects. There is no "GPU fire" sample and no "GPU smoke" sample in that folder. Both call the ember integrator. A reviewer should not look for matching NVIDIA demo names.

| | GPU fire | GPU smoke |
|---|---|---|
| Id | `nv-fire` | `nv-smoke` |
| Group | Fire | Smoke |
| Count | 10240 | 8192 |
| Damping | 0.93 | 0.97 |
| Noise freq / strength | 5.5 / 0.003 | 4.5 / 0.0035 |
| Lift per step | (0, 0.0022, 0) | (0, 0.0008, 0) |
| Attractor | fixed (0, 1.35, 0), w=0.00022 | fixed (0, 1.45, 0), w=0.00035 |
| Respawn | disc, radius 0.34, when y>1.85 or too wide | disc, radius 0.58, when y>1.55 or too wide |
| Color | heat ramp, hot to dark red | gray (0.62, 0.64, 0.66), fades with height |
| Blend | additive | standard alpha |
| Point size | 9 | 30 |
| Deck scale / anchor Y | 2.6 / 0.05 | 3.3 / 0.08 |

Respawn and lift are rack additions so a finite count keeps a column. The force, noise, damping multiply, and integrate steps are still the sample's.

### 10.5 Water surface — Compute Water heightfield

| | |
|---|---|
| Rack name | Water surface |
| Id | `nv-water` |
| Group | Water |
| Kind | `water` |

The step is `WaterTransformPass.glsl`, which is the GPU form of Matthias Müller's GDC 2008 heightfield (also in `WaveSim.cpp`):

```
d = average(4 neighbors) - h
vel += d
vel *= damping
outH = h + vel
if disturbance.w > 0: outH += exp(-(3*dist/radius)^2) * strength
```

The GLES compute shader does not multiply by `dt`. The CPU `WaveSim::simulate` does. This port follows the GLES shader. Damping is 0.985. One or two steps run per frame so a slow frame does not freeze the ripples.

Differences from the sample a reviewer should flag, not 'correct' blindly:

- Grid is 128. Height and velocity share one texture. The sample used separate buffers.
- Both borders are forced to 0. The sample test `i > GridSize - 1` does not reject the last valid integer cell; this port rejects both edges so neighbor reads stay in range.
- Heights and velocities are clamped to ±1.2. That clamp is not in the sample. It keeps a bad drip from destroying the half-float field.
- No cubemap. `water.frag` mixes reflection and refraction from `skyTexCube`. Here reflection is a flat gray (0.58, 0.63, 0.68) and refraction is a dark teal. The fresnel formula is the sample's: `0.12 + 0.88 * pow(1 - abs(NdotV), 2)`. Alpha is `0.58 + 0.42 * fresnel` (the sample uses `0.5 + 0.5 * fresnel`).
- Normals come from neighbor height deltas, then a standard lighting normal. The sample stores gradients in a second pass and uses `normalize(vec3(grad.x, 1, grad.y))` without negation.
- The visible mesh is a 4.7 unit plane on the deck, displaced along local Z (which is world up after the -90° X rotation). `heightScale` is 2.15. An orbiting drip (strength about 0.05, radius about 6 cells) runs continuously. A floor tap moves the pool and adds a stronger one-frame splash. A short warm-up runs at mount so the first frame is not a flat plane.
- 2D mode looks along the pool, so the surface is a line plus the wave height. That is the camera, not a missing effect.

## 11. What 'pulled' vs 'adapted' means

| System | Assets that are the upstream files | Behaviour that was retuned for this deck |
|---|---|---|
| Effekseer | wasm, js, .efk, .efkefc, textures, models | Load scale 0.75 only |
| three-nebula | textures, glTF, two JSON files, example behaviour types | Code-built emitter numbers rewritten to deck units |
| tsParticles | upstream preset packages, unchanged configs | Drawn on a card instead of the full window |
| three.quarks | three JSON files, example textures, muzzle demo structure | Fire, water blast, and sand storm emitters written here with their batcher |
| three-particles | example JSON and textures | Sizes, speeds, and rotations edited so they fit |
| LightningStrike | r152 source, algorithm unchanged | Four arrangements, including an amber ground fissure |
| NVIDIA embers | integrator, constants, color, gaussian, attractor orbit | Count, point sprites, noise bytes, deck scale, dtScale |
| NVIDIA fire / smoke | same integrator | Lift, respawn, color, blend, count. Not a second NVIDIA sample |
| NVIDIA water | heightfield step and fresnel formula | No cubemap, shared RT, border fix, clamp, drip, deck-sized plane |

## 12. Files a reviewer should open

| Path | Role |
|---|---|
| `src/fx/manifest.json` | Catalog. Duplicate at `public/fx/manifest.json`. |
| `public/fx/NOTICE.txt` | Licenses. Section 7 is the NVIDIA notice. |
| `src/fx/types.ts` | `EngineId`, effect fields, playback slots. |
| `src/fx/stage.ts` | Cameras, fit, loop order, Effekseer, floor tap. |
| `src/fx/nebula-bank.ts` | Deck-scale nebula systems and sprite clamp. |
| `src/fx/quarks-bank.ts` | JSON loads plus fire, muzzle, water, sand. |
| `src/fx/nk-bank.ts` | Preset load, size cap, texture map. |
| `src/fx/strike-bank.ts` | Bolt arrangements. |
| `src/fx/nv-bank.ts` | NVIDIA particle transform feedback and water ping-pong. |
| `src/fx/tsparticles-bank.ts` | Preset mount onto the hidden canvas. |
| `src/components/rack-app.tsx` | Filters, search, 3D/2D, layer, about copy. |
| `public/fx/**` | Vendored effect binaries, JSON, and textures. |

Removed on purpose: an autoplay 'Reel' slideshow. Do not restore it.

## 13. Review checklist

1. Do not describe GPU fire or GPU smoke as named NVIDIA samples. Only Ember swarm and Water surface map onto sample names (Compute Particles, Compute Water Simulation).
2. Do not claim the particle noise texture is NVIDIA's exact 16³ image. The distribution and the shader match; the bytes were regenerated.
3. Do not claim water reflection is their cubemap. The fresnel number is theirs; the sky color is a stand-in.
4. Do not merge this with NVIDIA Flow / FleX. Those were not fetched.
5. Effekseer names collide across groups. Cite the id or the file, not the display name alone.
6. Nebula `fit` on code-built systems is unused at runtime. JSON nebula systems do use it.
7. Both manifest files must stay in sync if an effect is added.
8. One WebGL context is a hard rule. A second canvas for particles would break the design. The tsParticles canvas is a texture source, not a second GL context.
9. Sprite geometry from three.js and nebula pooled materials must not be disposed when an effect is swapped.
10. NVIDIA redistribution requires the copyright, the three conditions, the disclaimer, and the sentence in NOTICE.txt to travel with any derivative.

## 14. Effect counts

| Engine | Effects |
|---|---:|
| Effekseer | 47 |
| three-nebula | 14 |
| tsParticles | 13 |
| three.quarks | 7 |
| three-particles | 23 |
| LightningStrike | 4 |
| NVIDIA ports | 4 |
| **Total** | **112** |

