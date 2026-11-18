import * as THREE from "three";
import { LightningStrike } from "./vendor/LightningStrike.js";
import type { FxEffect } from "./types";

export interface StrikeLive {
  group: THREE.Group;
  frame: (time: number) => void;
}

interface BoltSpec {
  source: [number, number, number];
  dest: [number, number, number];
  radius0: number;
  radius1: number;
  ramification: number;
  straightness: number;
}

function boltMaterial(color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function addBolt(group: THREE.Group, spec: BoltSpec, color: number): InstanceType<typeof LightningStrike> {
  const ray = new LightningStrike({
    sourceOffset: new THREE.Vector3(...spec.source),
    destOffset: new THREE.Vector3(...spec.dest),
    radius0: spec.radius0,
    radius1: spec.radius1,
    radius0Factor: 0.55,
    radius1Factor: 0.18,
    minRadius: 0.03,
    maxIterations: 6,
    isEternal: true,
    timeScale: 0.7,
    propagationTimeFactor: 0.05,
    vanishingTimeFactor: 0.92,
    subrayPeriod: 1.15,
    subrayDutyCycle: 0.6,
    maxSubrayRecursion: 3,
    ramification: spec.ramification,
    recursionProbability: 0.62,
    roughness: 0.88,
    straightness: spec.straightness,
  });
  const mesh = new THREE.Mesh(ray, boltMaterial(color));
  mesh.frustumCulled = false;
  group.add(mesh);
  return ray;
}

const PRESETS: Record<string, BoltSpec[]> = {
  thunder: [
    {
      source: [0.2, 7.2, -0.4],
      dest: [0, 0.05, 0],
      radius0: 0.22,
      radius1: 0.04,
      ramification: 7,
      straightness: 0.58,
    },
  ],
  chain: [
    { source: [-2.4, 3.2, 0.4], dest: [-0.2, 1.7, 0.1], radius0: 0.12, radius1: 0.04, ramification: 4, straightness: 0.72 },
    { source: [-0.2, 1.7, 0.1], dest: [1.5, 2.4, -0.3], radius0: 0.1, radius1: 0.035, ramification: 4, straightness: 0.7 },
    { source: [1.5, 2.4, -0.3], dest: [0.4, 0.15, 0.6], radius0: 0.1, radius1: 0.03, ramification: 5, straightness: 0.66 },
  ],
  storm: [
    { source: [-3.2, 7.4, -1], dest: [-2.2, 0.05, 0.4], radius0: 0.16, radius1: 0.03, ramification: 5, straightness: 0.6 },
    { source: [-0.4, 7.8, 0.6], dest: [0.2, 0.05, -0.2], radius0: 0.2, radius1: 0.04, ramification: 7, straightness: 0.55 },
    { source: [2.6, 7.1, -0.8], dest: [1.8, 0.05, 0.5], radius0: 0.14, radius1: 0.03, ramification: 5, straightness: 0.62 },
    { source: [0.8, 6.6, 2.2], dest: [-0.6, 0.05, 1.4], radius0: 0.12, radius1: 0.025, ramification: 4, straightness: 0.64 },
  ],
  fissure: [
    { source: [-2.4, 0.08, -0.15], dest: [2.5, 0.08, 0.25], radius0: 0.08, radius1: 0.02, ramification: 6, straightness: 0.42 },
    { source: [-0.3, 0.08, -1.7], dest: [0.5, 0.08, 1.9], radius0: 0.07, radius1: 0.018, ramification: 5, straightness: 0.4 },
    { source: [-1.5, 0.08, 1.2], dest: [1.6, 0.1, -1.3], radius0: 0.06, radius1: 0.016, ramification: 5, straightness: 0.38 },
    { source: [-2.1, 0.08, 0.9], dest: [0.2, 0.08, -0.4], radius0: 0.05, radius1: 0.014, ramification: 4, straightness: 0.45 },
  ],
};

export function mountStrike(effect: FxEffect, scene: THREE.Scene): StrikeLive {
  const group = new THREE.Group();
  const specs = PRESETS[effect.kind ?? "thunder"] ?? PRESETS.thunder!;
  const earth = effect.kind === "fissure";
  const rays = specs.map((spec, index) =>
    addBolt(group, spec, earth ? (index % 2 === 0 ? 0xff8a3a : 0xffd2a1) : index % 2 === 0 ? 0xd6e6ff : 0x7aa2ff),
  );
  const flashMap = new THREE.TextureLoader().load("/fx/quarks/textures/circle.png");
  flashMap.colorSpace = THREE.SRGBColorSpace;
  for (const spec of specs) {
    const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flashMap,
        color: earth ? 0xff9a4a : 0xd6e6ff,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    flash.position.set(spec.dest[0], 0.15, spec.dest[2]);
    flash.scale.setScalar(1.6);
    flash.userData.base = 1.4 + spec.radius0;
    group.add(flash);
  }
  scene.add(group);
  return {
    group,
    frame(time) {
      for (const ray of rays) ray.update(time);
      group.traverse((obj) => {
        if (obj.type !== "Sprite") return;
        const sprite = obj as THREE.Sprite;
        const base = Number(sprite.userData.base) || 1.4;
        const pulse = 0.65 + 0.35 * Math.abs(Math.sin(time * 17 + sprite.position.x));
        sprite.scale.setScalar(base * pulse);
        (sprite.material as THREE.SpriteMaterial).opacity = 0.35 + 0.65 * pulse;
      });
    },
  };
}

export function releaseStrike(live: StrikeLive | null) {
  if (!live) return;
  live.group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.type === "Sprite") return;
    mesh.geometry?.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((item) => item.dispose());
    else material?.dispose();
  });
  live.group.clear();
  live.group.removeFromParent();
}
