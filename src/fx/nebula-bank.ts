import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import System, {
  Alpha,
  Behaviour,
  Body,
  BoxZone,
  Color as Tint,
  ConeZone,
  CrossZone,
  CurlNoise,
  CylinderZone,
  DiscZone,
  Emitter,
  Force,
  Gravity,
  Life,
  Mass,
  MeshRenderer,
  Position,
  RadialVelocity,
  Radius,
  RandomDrift,
  Rate,
  RingZone,
  Rotate,
  Scale,
  ScreenZone,
  Span,
  SphereZone,
  SpriteRenderer,
  Vector3D,
  VectorVelocity,
  Vortex,
  ease,
} from "three-nebula";
import type { FxEffect } from "./types";

export interface NebulaLive {
  system: System;
  group: THREE.Group;
  frame?: (time: number) => void;
}

const DOT = "/fx/nebula/assets/dot.png";
const SNOW = "/fx/nebula/assets/snow.png";
const loader = new THREE.TextureLoader();

function sprite(url: string, color = 0xffffff, opacity = 1): THREE.Sprite {
  const map = loader.load(url);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map,
    color,
    opacity,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Sprite(material);
}

function snowSprite(): THREE.Sprite {
  const map = loader.load(SNOW);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      color: 0xffffff,
      opacity: 0.85,
      transparent: true,
      depthWrite: false,
    }),
  );
}

function spinRandom(): Rotate {
  const behaviour = new Rotate(0, 0, 0);
  behaviour.rotationType = "random";
  return behaviour;
}

interface Host {
  scene: THREE.Scene;
  camera: THREE.Camera;
  renderer: THREE.WebGLRenderer;
  /** When false, skip screen-space culling so a scaled group still reads. */
  native: boolean;
}

function adopt(scene: THREE.Scene, system: System, mesh = false): NebulaLive {
  const group = new THREE.Group();
  scene.add(group);
  const renderer = mesh
    ? new MeshRenderer(group, THREE)
    : new SpriteRenderer(group, THREE);
  system.addRenderer(renderer);
  return { system, group };
}

async function suzanneBody(): Promise<THREE.Object3D> {
  const gltf = await new GLTFLoader().loadAsync(
    "/fx/nebula/assets/suzanne/Suzanne.gltf",
  );
  let mesh: THREE.Mesh | null = null;
  gltf.scene.traverse((obj) => {
    if (!mesh && (obj as THREE.Mesh).isMesh) mesh = obj as THREE.Mesh;
  });
  if (!mesh) throw new Error("Suzanne glTF has no mesh");
  const found = mesh as THREE.Mesh;
  const body = new THREE.Mesh(
    found.geometry,
    new THREE.MeshLambertMaterial({ color: 0xff6a2a }),
  );
  body.scale.setScalar(0.42);
  return body;
}

/**
 * Ports of three-nebula sandbox/examples. Rates, zones, colours, and textures
 * match the upstream init.js files. `native` keeps their original world scale.
 */
export async function mountNebula(
  effect: FxEffect,
  host: Host,
): Promise<NebulaLive> {
  const { scene, camera, renderer, native } = host;
  const dot = () => sprite(DOT);

  switch (effect.id) {
    case "neb-snow": {
      const system = new System();
      const position = new Position(new BoxZone(6.2, 0.25, 6.2));
      const behaviours: Behaviour[] = [
        new RandomDrift(0.35, 0.06, 0.35, 0.05),
        spinRandom(),
        new Gravity(0.65),
      ];
      if (native) {
        behaviours.push(
          new CrossZone(new ScreenZone(camera, renderer, 20, "234"), "dead"),
        );
      }
      const emitter = new Emitter();
      emitter
        .setRate(new Rate(new Span(34, 48), new Span(0.2, 0.5)))
        .addInitializers([
          new Mass(1),
          new Radius(new Span(0.12, 0.28) as unknown as number),
          position,
          new Life(5, 10),
          new Body(snowSprite()),
          new RadialVelocity(0, new Vector3D(0, -1, 0), 90),
        ])
        .addBehaviours(behaviours)
        .setPosition({ y: 4.2 })
        .emit();
      system.addEmitter(emitter);
      return adopt(scene, system);
    }
    case "neb-gravity": {
      const system = new System();
      const emitter = new Emitter();
      emitter
        .setRate(new Rate(new Span(10, 15), new Span(0.05, 0.1)))
        .addInitializers([
          new Body(sprite(DOT, 0xff0000)),
          new Mass(1),
          new Life(1, 2.2),
          new Position(new SphereZone(0.28)),
          new RadialVelocity(new Span(3.2, 5.2), new Vector3D(0, 1, 0), 30),
        ])
        .addBehaviours([
          new RandomDrift(0.15, 0.15, 0.15, 0.05),
          new Scale(new Span(0.22, 0.48) as unknown as number, 0),
          new Gravity(4.5),
          new Tint("#FF0026", "#ffff00", Infinity, ease.easeOutSine),
        ])
        .setPosition({ x: 0, y: 0.15 })
        .emit();
      system.addEmitter(emitter);
      return adopt(scene, system);
    }
    case "neb-point": {
      const system = new System();
      const emitter = new Emitter();
      emitter
        .setRate(new Rate(new Span(4, 16), new Span(0.01)))
        .addInitializers([
          new Body(dot()),
          new Position(new SphereZone(0, 0, 0, 0.01)),
          new Mass(1),
          new Radius(0.08, 0.18),
          new Life(3),
          new RadialVelocity(1.7, new Vector3D(0, 1, 0), 180),
        ])
        .addBehaviours([
          new Alpha(1, 0),
          new Scale(0.3, 0.6),
          new Tint("#ff4d1a", "#3d7eff"),
        ])
        .emit();
      system.addEmitter(emitter);
      const live = adopt(scene, system);
      live.frame = (time) => {
        const tha = time * 0.7;
        const p = 1.6 * Math.sin(2 * tha);
        emitter.position.x = p * Math.cos(tha);
        emitter.position.y = p * Math.sin(tha);
        emitter.position.z = (p * Math.tan(tha)) / 2;
      };
      return live;
    }
    case "neb-vortex": {
      const system = new System();
      const emitter = new Emitter();
      emitter
        .setRate(new Rate(new Span(8, 12), new Span(0.01, 0.02)))
        .addInitializers([
          new Body(dot()),
          new Mass(1),
          new Life(2, 3),
          new Radius(0.1, 0.24),
          new Position(new SphereZone(1.15)),
        ])
        .addBehaviours([
          new Vortex(new Vector3D(0, 0, 0), new Vector3D(0, 0, 1), 3.4, 0.85),
          new Tint("#8a4dff", "#33ecff"),
          new Alpha(0.9, 0),
          new Scale(1.2, 0.2),
        ])
        .emit();
      system.addEmitter(emitter);
      return adopt(scene, system);
    }
    case "neb-curl": {
      const system = new System();
      const emitter = new Emitter();
      emitter
        .setRate(new Rate(new Span(14, 20), new Span(0.006, 0.012)))
        .addInitializers([
          new Mass(1),
          new Life(3.2, 4.4),
          new Body(dot()),
          new Radius(0.1, 0.22),
          new Position(new SphereZone(0, 0.15, 0, 0.4)),
          new VectorVelocity(new Vector3D(0, 1.5, 0), 24),
        ])
        .addBehaviours([
          new CurlNoise(0.4, 1.15, 1337),
          new Force(0, 0.35, 0),
          new Tint("#ff9d2f", "#8a1bff"),
          new Alpha(0.9, 0),
          new Scale(1, 0.35),
        ])
        .emit();
      system.addEmitter(emitter);
      return adopt(scene, system);
    }
    case "neb-eight": {
      const system = new System();
      const make = (colorA: string, colorB: string) => {
        const emitter = new Emitter();
        const behaviours: Behaviour[] = [
          new Alpha(1, 0),
          new Tint(colorA, colorB),
          new Scale(1, 0.5),
          new Force(0, 0, -0.35),
        ];
        if (native) {
          behaviours.push(new CrossZone(new ScreenZone(camera, renderer), "dead"));
        }
        return emitter
          .setRate(new Rate(new Span(5, 7), new Span(0.01, 0.02)))
          .addInitializers([
            new Mass(1),
            new Life(2),
            new Body(dot()),
            new Radius(0.22),
            new RadialVelocity(1.5, new Vector3D(0, 0, -1), 0),
          ])
          .addBehaviours(behaviours)
          .emit();
      };
      const a = make("#4F1500", "#0029FF");
      const b = make("#004CFE", "#6600FF");
      system.addEmitter(a).addEmitter(b);
      const live = adopt(scene, system);
      live.frame = (time) => {
        const tha = time * 1.4;
        const radius = 1.45;
        a.position.x = radius * Math.cos(tha);
        a.position.y = radius * Math.sin(tha);
        b.position.x = radius * Math.cos(tha + Math.PI / 2);
        b.position.y = radius * Math.sin(tha + Math.PI / 2);
      };
      return live;
    }
    case "neb-ring":
      return zoneFill(scene, new RingZone(0, 0, 0, 0.5, 1.3), "#ffe08a", "#ff8a1a", dot);
    case "neb-disc":
      return zoneFill(scene, new DiscZone(0, 0, 0, 1.45), "#bfefff", "#39a0ff", dot);
    case "neb-cone":
      return zoneFill(
        scene,
        new ConeZone(0, 0.1, 0, 0.55, 2.1),
        "#ffd27a",
        "#ff5a1a",
        dot,
      );
    case "neb-cylinder":
      return zoneFill(
        scene,
        new CylinderZone(0, 0, 0, 0.7, 2.3),
        "#bfffaf",
        "#39d060",
        dot,
      );
    case "neb-mesh": {
      const system = new System();
      const make = (
        position: { x: number; y: number },
        body: THREE.Object3D,
      ) => {
        const emitter = new Emitter();
        return emitter
          .setRate(new Rate(new Span(5, 10), new Span(0.1, 0.25)))
          .addInitializers([
            new Mass(1),
            new Radius(0.16),
            new Life(2, 4),
            new Body(body),
            new Position(new BoxZone(0.7)),
            new RadialVelocity(1.4, new Vector3D(0, 1, 1), 30),
          ])
          .addBehaviours([spinRandom(), new Scale(1, 0.1), new Gravity(3)])
          .setPosition(position)
          .emit();
      };
      system.addEmitter(
        make(
          { x: -0.9, y: 0.4 },
          new THREE.Mesh(
            new THREE.SphereGeometry(0.2, 10, 8),
            new THREE.MeshLambertMaterial({ color: 0xff4422 }),
          ),
        ),
      );
      system.addEmitter(
        make(
          { x: 0.9, y: 0.4 },
          new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.28, 0.28),
            new THREE.MeshLambertMaterial({ color: 0x22ddaa }),
          ),
        ),
      );
      return adopt(scene, system, true);
    }
    case "neb-suzanne": {
      const system = new System();
      const emitter = new Emitter();
      emitter
        .setRate(new Rate(new Span(3, 6), new Span(0.12, 0.28)))
        .addInitializers([
          new Mass(1),
          new Radius(0.16),
          new Life(2.2, 3.6),
          new Body(await suzanneBody()),
          new Position(new SphereZone(0.35)),
          new RadialVelocity(1.5, new Vector3D(0, 1, 0), 40),
        ])
        .addBehaviours([spinRandom(), new Scale(1, 0.15), new Gravity(2.4)])
        .emit();
      system.addEmitter(emitter);
      return adopt(scene, system, true);
    }
    case "neb-behaviors":
    case "neb-lifecycle": {
      const file = effect.file;
      if (!file) throw new Error("Missing nebula JSON");
      const json = (await fetch(file).then((res) => res.json())) as Parameters<
        typeof System.fromJSONAsync
      >[0];
      const system = await System.fromJSONAsync(json, THREE);
      return adopt(scene, system);
    }
    default:
      throw new Error(`Unknown nebula effect ${effect.id}`);
  }
}

function zoneFill(
  scene: THREE.Scene,
  zone: Position["zones"][number],
  colorA: string,
  colorB: string,
  dot: () => THREE.Sprite,
): NebulaLive {
  const system = new System();
  const emitter = new Emitter();
  emitter
    .setRate(new Rate(new Span(22, 32), new Span(0.004, 0.008)))
    .addInitializers([
      new Body(dot()),
      new Mass(1),
      new Life(1.5, 2.5),
      new Radius(0.08, 0.16),
      new Position(zone),
    ])
    .addBehaviours([new Tint(colorA, colorB), new Alpha(0.9, 0), new Scale(1, 0.6)])
    .emit();
  system.addEmitter(emitter);
  return adopt(scene, system);
}

export function releaseNebula(live: NebulaLive | null) {
  if (!live) return;
  for (const emitter of live.system.emitters) {
    emitter.stopEmit();
    emitter.removeAllParticles();
  }
  // destroy() leaves live sprites in the group, so the next system looks frozen.
  void live.system.update(0.016);
  live.system.destroy();
  live.group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    // Sprite geometry is shared by every THREE.Sprite. Sprite materials are pooled
    // by three-nebula; disposing them makes the next effect draw with a dead material.
    if ((mesh as THREE.Object3D).type === "Sprite") return;
    mesh.geometry?.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((item) => item.dispose());
    else material?.dispose();
  });
  live.group.clear();
  live.group.removeFromParent();
}

/** SpriteRenderer clones a material and drops the body texture, so quads draw blank. */
export function presentNebula(live: NebulaLive) {
  for (const emitter of live.system.emitters) {
    for (const particle of emitter.particles) {
      const record = particle as unknown as {
        body?: THREE.Sprite;
        target?: THREE.Sprite;
      };
      const target = record.target;
      const body = record.body;
      if (!target?.isSprite || !body?.isSprite) continue;
      const material = target.material as THREE.SpriteMaterial;
      const map = body.material.map;
      if (material.map !== map || material.blending !== THREE.AdditiveBlending) {
        material.map = map;
        material.transparent = true;
        material.blending = THREE.AdditiveBlending;
        material.depthWrite = false;
        material.needsUpdate = true;
      }
      const parent = Math.abs(live.group.scale.x) || 1;
      const world = Math.abs(target.scale.x) * parent;
      if (world > 0.0001 && (world < 0.16 || world > 0.9)) {
        const goal = Math.min(0.9, Math.max(0.16, world));
        target.scale.multiplyScalar(goal / world);
      }
    }
  }
}
