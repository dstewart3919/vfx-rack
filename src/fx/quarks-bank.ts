import * as THREE from "three";
import {
  ApplyForce,
  BatchedRenderer,
  Bezier,
  ColorOverLife,
  ConeEmitter,
  ConstantColor,
  ConstantValue,
  Gradient,
  IntervalValue,
  ParticleSystem,
  PiecewiseBezier,
  PointEmitter,
  QuarksLoader,
  QuarksUtil,
  RenderMode,
  SizeOverLife,
  TurbulenceField,
  Vector3 as QV3,
  Vector4 as QV4,
} from "three.quarks";
import type { FxEffect } from "./types";

export interface QuarksLive {
  group: THREE.Group;
  frame: (dt: number) => void;
}

const loader = new QuarksLoader();
const textures = new Map<string, THREE.Texture>();

function texture(url: string): THREE.Texture {
  const cached = textures.get(url);
  if (cached) return cached;
  const map = new THREE.TextureLoader().load(url);
  map.colorSpace = THREE.SRGBColorSpace;
  textures.set(url, map);
  return map;
}

function spriteMaterial(map: THREE.Texture): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function add(batch: BatchedRenderer, group: THREE.Group, system: ParticleSystem) {
  batch.addSystem(system);
  group.add(system.emitter);
  return system;
}

/** Fire column from the three.quarks authoring sample (cone + life gradients). */
function mountFire(batch: BatchedRenderer, group: THREE.Group) {
  const fire = new ParticleSystem({
    duration: 2,
    looping: true,
    startLife: new IntervalValue(0.55, 1.15),
    startSpeed: new IntervalValue(1.4, 3.2),
    startSize: new IntervalValue(0.45, 1.05),
    startRotation: new IntervalValue(0, Math.PI * 2),
    startColor: new ConstantColor(new QV4(1, 0.55, 0.08, 1)),
    emissionOverTime: new ConstantValue(90),
    shape: new ConeEmitter({ radius: 0.28, angle: 0.22, thickness: 1, arc: Math.PI * 2 }),
    renderMode: RenderMode.BillBoard,
    worldSpace: true,
    material: spriteMaterial(texture("/fx/quarks/textures/circle.png")),
  });
  fire.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.35, 1.1, 0.85, 0.05), 0]])));
  fire.addBehavior(
    new ColorOverLife(
      new Gradient(
        [
          [new QV3(1, 0.95, 0.75), 0],
          [new QV3(1, 0.42, 0.05), 0.35],
          [new QV3(0.35, 0.02, 0.0), 1],
        ],
        [
          [0.15, 0],
          [1, 0.08],
          [0.7, 0.45],
          [0, 1],
        ],
      ),
    ),
  );
  fire.addBehavior(new ApplyForce(new QV3(0, 1.6, 0), new ConstantValue(1)));
  fire.addBehavior(
    new TurbulenceField(new QV3(1.4, 0.6, 1.4), 2, new QV3(1.1, 0.7, 1.1), new QV3(0.15, 0.45, 0.15)),
  );
  // Cone velocity is +Z. Tip it up so the column rises off the deck.
  fire.emitter.rotation.x = -Math.PI / 2;
  fire.emitter.position.y = 0.05;
  add(batch, group, fire);

  const smoke = new ParticleSystem({
    duration: 3,
    looping: true,
    startLife: new IntervalValue(0.8, 1.6),
    startSpeed: new IntervalValue(0.4, 1.1),
    startSize: new IntervalValue(0.5, 1.2),
    startColor: new ConstantColor(new QV4(0.25, 0.22, 0.2, 0.35)),
    emissionOverTime: new ConstantValue(18),
    shape: new ConeEmitter({ radius: 0.2, angle: 0.35, thickness: 1 }),
    renderMode: RenderMode.BillBoard,
    worldSpace: true,
    material: spriteMaterial(texture("/fx/quarks/textures/cfxr smoke cloud x4.png")),
  });
  smoke.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.4, 0.8, 1.3, 1.8), 0]])));
  smoke.addBehavior(new ApplyForce(new QV3(0, 0.7, 0), new ConstantValue(1)));
  smoke.emitter.rotation.x = -Math.PI / 2;
  smoke.emitter.position.y = 1.1;
  add(batch, group, smoke);
}

function mountWater(batch: BatchedRenderer, group: THREE.Group) {
  const blast = new ParticleSystem({
    duration: 1.4,
    looping: true,
    startLife: new IntervalValue(0.28, 0.62),
    startSpeed: new IntervalValue(4.2, 7.4),
    startSize: new IntervalValue(0.18, 0.46),
    startColor: new ConstantColor(new QV4(0.75, 0.92, 1, 0.9)),
    emissionOverTime: new ConstantValue(140),
    shape: new ConeEmitter({ radius: 0.12, angle: 0.16, thickness: 0.4, arc: Math.PI * 2 }),
    renderMode: RenderMode.BillBoard,
    worldSpace: true,
    material: spriteMaterial(texture("/fx/quarks/textures/bubble_half_thick.png")),
  });
  blast.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.4, 1, 0.7, 0.05), 0]])));
  blast.addBehavior(new ApplyForce(new QV3(0, -6.5, 0), new ConstantValue(1)));
  blast.emitter.rotation.x = -Math.PI / 2;
  blast.emitter.position.y = 0.15;
  add(batch, group, blast);

  const mist = new ParticleSystem({
    duration: 1.6,
    looping: true,
    startLife: new IntervalValue(0.4, 0.8),
    startSpeed: new IntervalValue(0.4, 1.2),
    startSize: new IntervalValue(0.4, 0.9),
    startColor: new ConstantColor(new QV4(0.65, 0.82, 1, 0.28)),
    emissionOverTime: new ConstantValue(24),
    shape: new ConeEmitter({ radius: 0.25, angle: 0.45, thickness: 1 }),
    renderMode: RenderMode.BillBoard,
    worldSpace: true,
    material: spriteMaterial(texture("/fx/quarks/textures/circle.png")),
  });
  mist.emitter.rotation.x = -Math.PI / 2;
  mist.emitter.position.y = 0.2;
  add(batch, group, mist);
}

function mountSand(batch: BatchedRenderer, group: THREE.Group) {
  const dust = new THREE.MeshBasicMaterial({
    map: texture("/fx/quarks/textures/cfxr smoke cloud x4.png"),
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const storm = new ParticleSystem({
    duration: 3,
    looping: true,
    startLife: new IntervalValue(1.1, 2.2),
    startSpeed: new IntervalValue(0.8, 2.6),
    startSize: new IntervalValue(0.35, 0.95),
    startRotation: new IntervalValue(0, Math.PI * 2),
    startColor: new ConstantColor(new QV4(0.78, 0.62, 0.34, 0.55)),
    emissionOverTime: new ConstantValue(80),
    shape: new ConeEmitter({ radius: 1.1, angle: 0.55, thickness: 1, arc: Math.PI * 2 }),
    renderMode: RenderMode.BillBoard,
    worldSpace: true,
    material: dust,
  });
  storm.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(0.5, 0.9, 1.2, 1.4), 0]])));
  storm.addBehavior(new ApplyForce(new QV3(2.4, 0.25, 0.2), new ConstantValue(1)));
  storm.addBehavior(
    new TurbulenceField(new QV3(1.6, 0.4, 1.2), 2, new QV3(1.4, 0.3, 0.8), new QV3(0.2, 0.1, 0.2)),
  );
  storm.emitter.rotation.x = -Math.PI / 2;
  storm.emitter.position.y = 0.05;
  add(batch, group, storm);
}

/** Muzzle flash from packages/quarks.examples/muzzleFlashDemo.js, one gun instead of the stress grid. */
function mountMuzzle(batch: BatchedRenderer, group: THREE.Group) {
  const atlas = texture("/fx/quarks/textures/texture1.png");
  const beam = new ParticleSystem({
    duration: 0.8,
    looping: false,
    startLife: new IntervalValue(0.1, 0.2),
    startSpeed: new ConstantValue(0),
    startSize: new ConstantValue(1.6),
    startColor: new ConstantColor(new QV4(1, 0.585716, 0.1691176, 1)),
    emissionOverTime: new ConstantValue(0),
    emissionBursts: [{ time: 0, count: new ConstantValue(1), cycle: 1, interval: 0.01, probability: 1 }],
    shape: new PointEmitter(),
    material: spriteMaterial(atlas),
    startTileIndex: new ConstantValue(1),
    uTileCount: 10,
    vTileCount: 10,
    renderOrder: 2,
  });
  beam.addBehavior(new SizeOverLife(new PiecewiseBezier([[new Bezier(1, 0.95, 0.75, 0), 0]])));
  beam.emitter.position.set(0, 1.2, 0);
  add(batch, group, beam);

  const flash = new ParticleSystem({
    duration: 0.8,
    looping: false,
    startLife: new IntervalValue(0.1, 0.2),
    startSpeed: new ConstantValue(0),
    startSize: new IntervalValue(0.6, 1.4),
    startRotation: new IntervalValue(-Math.PI, Math.PI),
    startColor: new ConstantColor(new QV4(1, 1, 1, 1)),
    emissionOverTime: new ConstantValue(0),
    emissionBursts: [{ time: 0, count: new ConstantValue(2), cycle: 1, interval: 0.01, probability: 1 }],
    shape: new PointEmitter(),
    material: spriteMaterial(atlas),
    startTileIndex: new ConstantValue(81),
    uTileCount: 10,
    vTileCount: 10,
    renderMode: RenderMode.BillBoard,
    renderOrder: 3,
  });
  flash.addBehavior(
    new ColorOverLife(new Gradient(
      [
        [new QV3(1, 0.95, 0.82), 0],
        [new QV3(1, 0.38, 0.12), 1],
      ],
      [
        [1, 0],
        [0, 1],
      ],
    )),
  );
  flash.emitter.position.set(0.4, 1.2, 0);
  add(batch, group, flash);
}

function loadJson(url: string): Promise<THREE.Object3D> {
  return new Promise((resolve, reject) => {
    loader.load(url, (object) => resolve(object), undefined, () => reject(new Error(`Could not load ${url}`)));
  });
}

export async function mountQuarks(effect: FxEffect, scene: THREE.Scene): Promise<QuarksLive> {
  const group = new THREE.Group();
  const batch = new BatchedRenderer();
  group.add(batch);
  scene.add(group);
  const loop = effect.loop ?? 0;
  let age = 0;
  let root: THREE.Object3D | null = null;

  if (effect.kind === "fire") mountFire(batch, group);
  else if (effect.kind === "muzzle") mountMuzzle(batch, group);
  else if (effect.kind === "water") mountWater(batch, group);
  else if (effect.kind === "sand") mountSand(batch, group);
  else if (effect.file) {
    root = await loadJson(effect.file);
    group.add(root);
    QuarksUtil.addToBatchRenderer(root, batch);
    QuarksUtil.play(root);
    if (effect.fit) root.scale.setScalar(effect.fit);
  }

  return {
    group,
    frame(dt) {
      age += dt;
      if (loop > 0 && age >= loop) {
        age = 0;
        if (root) QuarksUtil.restart(root);
        else {
          QuarksUtil.runOnAllParticleEmitters(group, (emitter) => emitter.system.restart());
        }
      }
      batch.update(dt);
    },
  };
}

export function releaseQuarks(live: QuarksLive | null) {
  if (!live) return;
  const batch = live.group.children.find((child) => child instanceof BatchedRenderer);
  if (batch instanceof BatchedRenderer) {
    QuarksUtil.runOnAllParticleEmitters(live.group, (emitter) => {
      batch.deleteSystem(emitter.system);
    });
  }
  live.group.removeFromParent();
}
