import * as THREE from "three";
import {
  createParticleSystem,
  type ParticleSystem,
  type ParticleSystemConfig,
} from "@newkrok/three-particles";
import type { FxEffect } from "./types";

export interface NkLive {
  group: THREE.Group;
  frame: (dt: number) => void;
  dispose: () => void;
}

const TEXTURE: Record<string, string> = {
  FLAME: "/fx/nk/textures/flame.webp",
  CLOUD: "/fx/nk/textures/cloud.webp",
  SOFT_SMOKE: "/fx/nk/textures/soft-smoke.webp",
  STARBURST: "/fx/nk/textures/starbust.webp",
  SQUARE: "/fx/nk/textures/square.webp",
  GRADIENT_POINT: "/fx/nk/textures/gradient-point.webp",
  ROCKS: "/fx/nk/textures/rocks.webp",
  POINT: "/fx/nk/textures/point.webp",
  LIGHT_STREAK: "/fx/nk/textures/light-streak.webp",
  MAGIC_EXPLOSION: "/fx/nk/textures/magic-explosion.webp",
  LEAF_TOON: "/fx/nk/textures/leaf-toon.webp",
  FEATHER: "/fx/nk/textures/feather.webp",
  BUBBLES: "/fx/nk/textures/bubbles.webp",
  CIRCLE: "/fx/nk/textures/circle.webp",
  VORTEX: "/fx/nk/textures/vortex.webp",
  RAINDROP: "/fx/nk/textures/raindrop.webp",
};

const cache = new Map<string, THREE.Texture>();

function texture(id: string | null | undefined): THREE.Texture | null {
  if (!id || !TEXTURE[id]) return null;
  const cached = cache.get(id);
  if (cached) return cached;
  const map = new THREE.TextureLoader().load(TEXTURE[id]);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  cache.set(id, map);
  return map;
}

function blending(value: unknown): THREE.Blending | undefined {
  if (value === "THREE.AdditiveBlending") return THREE.AdditiveBlending;
  if (value === "THREE.NormalBlending") return THREE.NormalBlending;
  if (typeof value === "number") return value as THREE.Blending;
  return undefined;
}

interface NkDoc {
  textureId?: string | null;
  meshType?: string | null;
  config: ParticleSystemConfig & {
    subEmitters?: Array<{ textureId?: string; config?: ParticleSystemConfig }>;
  };
}

/** Preset sizes are authored for a tight demo camera. Cap them so they sit on this deck. */
function capSize<T>(size: T, max = 2.4): T {
  if (typeof size === "number") return Math.min(size, max) as T;
  if (size && typeof size === "object" && "min" in size && "max" in size) {
    const range = size as { min: number; max: number };
    const peak = Math.max(range.min, range.max);
    if (peak > max) {
      const factor = max / peak;
      range.min *= factor;
      range.max *= factor;
    }
  }
  return size;
}

function prepare(doc: NkDoc): ParticleSystemConfig {
  const config = doc.config;
  const mode = blending(config.renderer?.blending);
  if (config.renderer && mode !== undefined) config.renderer.blending = mode;
  const map = texture(doc.textureId);
  if (map) config.map = map;
  config.startSize = capSize(config.startSize);
  if (doc.meshType === "ICOSAHEDRON") {
    const renderer: NonNullable<ParticleSystemConfig["renderer"]> = config.renderer ?? {
      blending: THREE.NormalBlending,
      discardBackgroundColor: false,
      backgroundColorTolerance: 0,
      backgroundColor: { r: 0, g: 0, b: 0 },
      transparent: true,
      depthTest: true,
      depthWrite: true,
    };
    renderer.mesh = { geometry: new THREE.IcosahedronGeometry(0.28, 0) };
    config.renderer = renderer;
  }
  for (const sub of config.subEmitters ?? []) {
    const subMode = blending(sub.config?.renderer?.blending);
    if (sub.config?.renderer && subMode !== undefined) sub.config.renderer.blending = subMode;
    const subMap = texture(sub.textureId);
    if (subMap && sub.config) sub.config.map = subMap;
    if (sub.config) sub.config.startSize = capSize(sub.config.startSize, 1.6);
  }
  return config;
}

export async function mountNk(effect: FxEffect, scene: THREE.Scene): Promise<NkLive> {
  if (!effect.file) throw new Error("Missing three-particles preset");
  const doc = (await fetch(effect.file).then((res) => {
    if (!res.ok) throw new Error(`Could not load ${effect.file}`);
    return res.json();
  })) as NkDoc;
  const system: ParticleSystem = createParticleSystem(prepare(doc));
  const group = new THREE.Group();
  group.add(system.instance);
  if (effect.fit) group.scale.setScalar(effect.fit);
  scene.add(group);
  let elapsed = 0;
  return {
    group,
    frame(dt) {
      elapsed += dt;
      system.update({ now: performance.now(), delta: dt, elapsed });
    },
    dispose() {
      system.dispose();
      group.removeFromParent();
    },
  };
}

export function releaseNk(live: NkLive | null) {
  live?.dispose();
}
