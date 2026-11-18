import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import manifest from "./manifest.json";
import { mountNebula, presentNebula, releaseNebula, type NebulaLive } from "./nebula-bank";
import { mountNk, releaseNk, type NkLive } from "./nk-bank";
import { mountQuarks, releaseQuarks, type QuarksLive } from "./quarks-bank";
import { mountStrike, releaseStrike, type StrikeLive } from "./strike-bank";
import { mountNv, releaseNv, type NvLive } from "./nv-bank";
import { mountPreset, type TsLive } from "./tsparticles-bank";
import type { FxEffect, Playback } from "./types";

interface EffekseerHandle {
  readonly exists: boolean;
  setLocation: (x: number, y: number, z: number) => void;
}
interface EffekseerEffect {
  // loaded binary
}
interface EffekseerContext {
  init: (gl: WebGLRenderingContext, settings?: object) => void;
  setRestorationOfStatesFlag: (flag: boolean) => void;
  loadEffect: (
    path: string,
    scale?: number,
    onload?: () => void,
    onerror?: (reason: string, path: string) => void,
  ) => EffekseerEffect;
  play: (effect: EffekseerEffect, x: number, y: number, z: number) => EffekseerHandle;
  update: (delta?: number) => void;
  setProjectionMatrix: (matrix: Float32Array) => void;
  setCameraMatrix: (matrix: Float32Array) => void;
  draw: () => void;
  stopAll: () => void;
}
interface EffekseerApi {
  initRuntime: (path: string, onload: () => void, onerror: () => void) => void;
  createContext: () => EffekseerContext;
}

const effects = manifest.effects as FxEffect[];
const byId = new Map(effects.map((effect) => [effect.id, effect]));

const STAGE_POS = new THREE.Vector3(11, 7.5, 14);
const STAGE_TARGET = new THREE.Vector3(0, 1.2, 0);

export interface StageStats {
  fps: number;
  particles: number;
  calls: number;
  note: string;
}

export type StageView = "3d" | "2d";

export interface StageHandle {
  setPlayback: (playback: Playback) => void;
  setView: (view: StageView) => void;
  burst: (ndcX: number, ndcY: number) => void;
  getStats: () => StageStats;
  dispose: () => void;
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const prior = document.querySelector(`script[data-fx="${src}"]`);
    if (prior && "effekseer" in window) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.dataset.fx = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Effekseer runtime"));
    document.head.appendChild(script);
  });
}

export async function mountStage(
  host: HTMLElement,
  hooks: { onStatus: (note: string) => void },
): Promise<StageHandle> {
  const glCanvas = host.querySelector<HTMLCanvasElement>("[data-gl]")!;
  const flatCanvas = host.querySelector<HTMLCanvasElement>("[data-flat]")!;

  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x07080c, 1);

  const scene = new THREE.Scene();
  const persp = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  persp.position.copy(STAGE_POS);
  const ortho = new THREE.OrthographicCamera(-8, 8, 7, -7, 0.1, 200);
  ortho.position.set(0, 1.6, 18);
  let active: THREE.PerspectiveCamera | THREE.OrthographicCamera = persp;
  let viewMode: StageView = "3d";

  const controls = new OrbitControls<THREE.PerspectiveCamera | THREE.OrthographicCamera>(
    persp,
    glCanvas,
  );
  controls.target.copy(STAGE_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxDistance = 40;
  controls.minDistance = 3.5;
  controls.update();

  scene.add(new THREE.HemisphereLight(0xe8e6e1, 0x12141b, 0.9));
  const sun = new THREE.DirectionalLight(0xfff4ea, 1.35);
  sun.position.set(6, 10, 4);
  scene.add(sun);

  const grid = new THREE.GridHelper(40, 20, 0x8d93a3, 0x2e3444);
  grid.position.y = 0;
  scene.add(grid);
  const deck = new THREE.Mesh(
    new THREE.CircleGeometry(12, 64),
    new THREE.MeshBasicMaterial({ color: 0x12141b }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = -0.02;
  scene.add(deck);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 0.86, 64),
    new THREE.MeshBasicMaterial({
      color: 0xff6a2a,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  scene.add(ring);

  const flatTex = new THREE.CanvasTexture(flatCanvas);
  flatTex.colorSpace = THREE.SRGBColorSpace;
  const flatCard = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 4.2),
    new THREE.MeshBasicMaterial({
      map: flatTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  flatCard.position.set(0, 1.9, 0);
  flatCard.visible = false;
  scene.add(flatCard);

  const raycaster = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  const anchor = new THREE.Vector3(0, 0.15, 0);

  let context: EffekseerContext | null = null;
  const effectCache = new Map<string, Promise<EffekseerEffect>>();
  let efkEffect: EffekseerEffect | null = null;
  let efkFile = "";
  let efkHandle: EffekseerHandle | null = null;
  let efkLoop = 3.2;
  let efkAge = 0;
  let nebula: NebulaLive | null = null;
  let nebulaKey = "";
  let quarks: QuarksLive | null = null;
  let quarksKey = "";
  let nk: NkLive | null = null;
  let nkKey = "";
  let strike: StrikeLive | null = null;
  let strikeKey = "";
  let nv: NvLive | null = null;
  let nvKey = "";
  let flat: TsLive | null = null;
  let flatKey = "";
  let note = "Starting WebGL";
  let dead = false;
  let gen = 0;
  const pointer = new THREE.Vector2();

  const timer = new THREE.Timer();
  let fps = 60;
  let elapsed = 0;

  const fitJobs: Array<{ group: THREE.Group; at: number; left: number }> = [];
  function queueFit(group: THREE.Group) {
    fitJobs.push({ group, at: elapsed + 0.25, left: 10 });
  }

  function resize() {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    const aspect = width / height;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    persp.aspect = aspect;
    persp.updateProjectionMatrix();
    const half = 7.2;
    ortho.top = half;
    ortho.bottom = -half;
    ortho.left = -half * aspect;
    ortho.right = half * aspect;
    ortho.updateProjectionMatrix();
    flat?.resize();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  function setView(mode: StageView) {
    viewMode = mode;
    active = mode === "2d" ? ortho : persp;
    controls.object = active;
    controls.enableRotate = mode === "3d";
    if (mode === "2d") {
      ortho.position.set(0, 1.6, 18);
      controls.target.set(0, 1.6, 0);
    } else {
      persp.position.copy(STAGE_POS);
      controls.target.copy(STAGE_TARGET);
    }
    controls.update();
  }

  /** Shrink anything still larger than the deck. Runs a couple of times after spawn. */
  function settle(group: THREE.Group) {
    group.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(span) || span < 0.35) return;
    const maxSpan = 6.2;
    if (span > maxSpan) group.scale.multiplyScalar(maxSpan / span);
    group.updateWorldMatrix(true, true);
    const fitted = new THREE.Box3().setFromObject(group);
    const center = fitted.getCenter(new THREE.Vector3());
    group.position.x -= center.x;
    group.position.z -= center.z;
    group.position.y -= fitted.min.y;
  }

  function playEfk(x = anchor.x, y = anchor.y, z = anchor.z) {
    if (!context || !efkEffect) return null;
    const handle = context.play(efkEffect, x, y, z);
    return handle;
  }

  async function ensureEfk(file: string): Promise<EffekseerEffect> {
    const cached = effectCache.get(file);
    if (cached) return cached;
    if (!context) throw new Error("Effekseer is not ready");
    const pending = new Promise<EffekseerEffect>((resolve, reject) => {
      const effect = context!.loadEffect(
        file,
        0.75,
        () => resolve(effect),
        (reason, path) => reject(new Error(`${reason} (${path})`)),
      );
    });
    effectCache.set(file, pending);
    try {
      return await pending;
    } catch (error) {
      effectCache.delete(file);
      throw error;
    }
  }

  hooks.onStatus(note);

  const runtimeReady = (async () => {
    await loadScript("/fx/effekseer/effekseer.js");
    const api = (window as unknown as { effekseer?: EffekseerApi }).effekseer;
    if (!api) throw new Error("Effekseer runtime did not start");
    await new Promise<void>((resolve, reject) => {
      api.initRuntime(
        "/fx/effekseer/effekseer.wasm",
        () => resolve(),
        () => reject(new Error("Effekseer wasm failed")),
      );
    });
    if (dead) return;
    const ctx = api.createContext();
    ctx.init(renderer.getContext() as WebGLRenderingContext, {
      instanceMaxCount: 4000,
      squareMaxCount: 16000,
    });
    ctx.setRestorationOfStatesFlag(true);
    context = ctx;
    note = "WebGL2 + Effekseer";
    hooks.onStatus(note);
  })().catch((error: unknown) => {
    note = error instanceof Error ? error.message : "Effekseer failed";
    hooks.onStatus(note);
  });

  const proj = new Float32Array(16);
  const view = new Float32Array(16);
  let appliedKey = "";

  async function apply(next: Playback) {
    const token = ++gen;
    await runtimeReady;
    if (dead || token !== gen) return;

    const efk = next.effekseerId ? byId.get(next.effekseerId) : undefined;
    const neb = next.nebulaId ? byId.get(next.nebulaId) : undefined;
    const tsp = next.tsparticlesId ? byId.get(next.tsparticlesId) : undefined;
    const qk = next.quarksId ? byId.get(next.quarksId) : undefined;
    const nkEffect = next.nkId ? byId.get(next.nkId) : undefined;
    const bolt = next.strikeId ? byId.get(next.strikeId) : undefined;
    const gpu = next.nvId ? byId.get(next.nvId) : undefined;
    const solo =
      [efk, neb, tsp, qk, nkEffect, bolt, gpu].filter(Boolean).length <= 1;

    if (!efk) {
      context?.stopAll();
      efkEffect = null;
      efkFile = "";
      efkHandle = null;
    } else if (efk.file && efk.file !== efkFile) {
      try {
        context?.stopAll();
        const loaded = await ensureEfk(efk.file);
        if (dead || token !== gen) return;
        efkEffect = loaded;
        efkFile = efk.file;
        efkLoop = efk.loop ?? 3.2;
        efkAge = 0;
        efkHandle = playEfk();
        note = `Effekseer · ${efk.name}`;
        hooks.onStatus(note);
      } catch (error) {
        efkEffect = null;
        efkFile = "";
        note = error instanceof Error ? error.message : "Effect failed";
        hooks.onStatus(note);
      }
    }

    const nebulaWanted = neb?.id ?? "";
    if (nebulaWanted !== nebulaKey) {
      releaseNebula(nebula);
      nebula = null;
      nebulaKey = nebulaWanted;
      if (neb) {
        try {
          const live = await mountNebula(neb, {
            scene,
            camera: persp,
            renderer,
            native: false,
          });
          if (dead || token !== gen) {
            releaseNebula(live);
            return;
          }
          live.group.scale.setScalar(neb.file ? (neb.fit ?? 0.05) : 1);
          nebula = live;
          queueFit(live.group);
          if (!efk && !qk && !nkEffect && !bolt && !gpu) {
            note = `three-nebula · ${neb.name}`;
            hooks.onStatus(note);
          }
        } catch (error) {
          note = error instanceof Error ? error.message : "Nebula failed";
          hooks.onStatus(note);
        }
      }
    }

    const tspWanted = tsp?.preset ?? "";
    if (tspWanted !== flatKey) {
      flat?.destroy();
      flat = null;
      flatKey = tspWanted;
      flatCanvas.style.visibility = "hidden";
      flatCard.visible = Boolean(tsp);
      if (tsp?.preset) {
        try {
          const live = await mountPreset(tsp.preset, "tsp-stage");
          if (dead || token !== gen) {
            live.destroy();
            return;
          }
          flat = live;
          if (!efk && !neb && !qk && !nkEffect && !bolt && !gpu) {
            note = `tsParticles · ${tsp.name}`;
            hooks.onStatus(note);
          }
        } catch (error) {
          note = error instanceof Error ? error.message : "Preset failed";
          hooks.onStatus(note);
        }
      }
    }

    const qkWanted = qk?.id ?? "";
    if (qkWanted !== quarksKey) {
      releaseQuarks(quarks);
      quarks = null;
      quarksKey = qkWanted;
      if (qk) {
        try {
          const live = await mountQuarks(qk, scene);
          if (dead || token !== gen) {
            releaseQuarks(live);
            return;
          }
          quarks = live;
          queueFit(live.group);
          if (solo) {
            note = `three.quarks · ${qk.name}`;
            hooks.onStatus(note);
          }
        } catch (error) {
          note = error instanceof Error ? error.message : "Quarks failed";
          hooks.onStatus(note);
        }
      }
    }

    const nkWanted = nkEffect?.id ?? "";
    if (nkWanted !== nkKey) {
      releaseNk(nk);
      nk = null;
      nkKey = nkWanted;
      if (nkEffect) {
        try {
          const live = await mountNk(nkEffect, scene);
          if (dead || token !== gen) {
            releaseNk(live);
            return;
          }
          nk = live;
          queueFit(live.group);
          if (solo) {
            note = `three-particles · ${nkEffect.name}`;
            hooks.onStatus(note);
          }
        } catch (error) {
          note = error instanceof Error ? error.message : "three-particles failed";
          hooks.onStatus(note);
        }
      }
    }

    const strikeWanted = bolt?.id ?? "";
    if (strikeWanted !== strikeKey) {
      releaseStrike(strike);
      strike = null;
      strikeKey = strikeWanted;
      if (bolt) {
        strike = mountStrike(bolt, scene);
        queueFit(strike.group);
        if (solo) {
          note = `LightningStrike · ${bolt.name}`;
          hooks.onStatus(note);
        }
      }
    }

    const nvWanted = gpu?.id ?? "";
    if (nvWanted !== nvKey) {
      releaseNv(nv);
      nv = null;
      nvKey = nvWanted;
      if (gpu) {
        try {
          const live = mountNv(gpu, scene, renderer);
          if (dead || token !== gen) {
            releaseNv(live);
            return;
          }
          nv = live;
          if (solo) {
            note = `NVIDIA · ${gpu.name}`;
            hooks.onStatus(note);
          }
        } catch (error) {
          note = error instanceof Error ? error.message : "NVIDIA sample failed";
          hooks.onStatus(note);
        }
      }
    }
  }

  function setPlayback(next: Playback) {
    const key = `${next.effekseerId ?? ""}|${next.nebulaId ?? ""}|${next.tsparticlesId ?? ""}|${next.quarksId ?? ""}|${next.nkId ?? ""}|${next.strikeId ?? ""}|${next.nvId ?? ""}`;
    if (key === appliedKey) return;
    appliedKey = key;
    void apply(next);
  }

  function burst(ndcX: number, ndcY: number) {
    pointer.set(ndcX, ndcY);
    raycaster.setFromCamera(pointer, active);
    if (!raycaster.ray.intersectPlane(floor, hit)) return;
    anchor.copy(hit);
    anchor.y = 0.15;
    ring.position.x = hit.x;
    ring.position.z = hit.z;
    if (efkEffect) {
      efkHandle = playEfk(hit.x, 0.15, hit.z);
      efkAge = 0;
    }
    if (nebula) {
      const scale = nebula.group.scale.x || 1;
      const local = hit.clone().divideScalar(scale);
      for (const emitter of nebula.system.emitters) {
        emitter.setPosition({ x: local.x, y: local.y, z: local.z });
      }
    }
    quarks?.group.position.set(hit.x, 0, hit.z);
    nk?.group.position.set(hit.x, 0, hit.z);
    strike?.group.position.set(hit.x, 0, hit.z);
    nv?.burst(hit.x, 0.15, hit.z);
  }

  renderer.setAnimationLoop((stamp) => {
    if (dead) return;
    timer.update(stamp);
    const dt = Math.min(timer.getDelta(), 0.1);
    elapsed += dt;
    const instant = dt > 0 ? 1 / dt : 60;
    fps += (instant - fps) * 0.08;

    controls.update();
    for (let i = fitJobs.length - 1; i >= 0; i -= 1) {
      const job = fitJobs[i]!;
      if (!job.group.parent) {
        fitJobs.splice(i, 1);
        continue;
      }
      if (elapsed < job.at) continue;
      settle(job.group);
      job.left -= 1;
      job.at = elapsed + 0.5;
      if (job.left <= 0) fitJobs.splice(i, 1);
    }
    nebula?.frame?.(elapsed);
    if (nebula) {
      void nebula.system.tick(dt);
      presentNebula(nebula);
    }
    quarks?.frame(dt);
    nk?.frame(dt);
    strike?.frame(elapsed);
    nv?.frame(dt, elapsed);

    if (context && efkEffect) {
      efkAge += dt;
      if (!efkHandle || !efkHandle.exists) {
        if (efkAge >= efkLoop) {
          efkHandle = playEfk();
          efkAge = 0;
        }
      }
      context.update(dt * 60);
    }

    if (flat) flatTex.needsUpdate = true;
    renderer.render(scene, active);
    nv?.draw(active);
    if (context && efkEffect) {
      proj.set(active.projectionMatrix.elements);
      view.set(active.matrixWorldInverse.elements);
      context.setProjectionMatrix(proj);
      context.setCameraMatrix(view);
      const gl = renderer.getContext();
      gl.clear(gl.DEPTH_BUFFER_BIT);
      context.draw();
      renderer.resetState();
    }
  });

  return {
    setPlayback,
    setView,
    burst,
    getStats: () => ({
      fps: Math.round(fps),
      particles: (nebula ? nebula.system.getCount() : 0) + (nv ? nv.count : 0),
      calls: renderer.info.render.calls,
      note,
    }),
    dispose: () => {
      dead = true;
      gen += 1;
      renderer.setAnimationLoop(null);
      observer.disconnect();
      controls.dispose();
      context?.stopAll();
      releaseNebula(nebula);
      releaseQuarks(quarks);
      releaseNk(nk);
      releaseStrike(strike);
      releaseNv(nv);
      flat?.destroy();
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      renderer.dispose();
    },
  };
}
