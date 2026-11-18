import { useEffect, useMemo, useRef, useState } from "react";
import { Info, Layers, Search, X } from "lucide-react";
import manifest from "@/fx/manifest.json";
import type { EngineId, FxEffect, Playback } from "@/fx/types";
import type { StageHandle, StageStats, StageView } from "@/fx/stage";

const effects = manifest.effects as FxEffect[];

const LASER = "efk-fx-effekseer-runtime-Resources-Laser01-efk";

const ENGINE_LABEL: Record<EngineId, string> = {
  effekseer: "Effekseer",
  nebula: "Nebula",
  tsparticles: "tsParticles",
  quarks: "Quarks",
  nk: "three-particles",
  strike: "Lightning",
  nv: "NVIDIA",
};

const FILTERS: Array<{ id: "all" | EngineId; label: string }> = [
  { id: "all", label: "All" },
  { id: "effekseer", label: "Effekseer" },
  { id: "quarks", label: "Quarks" },
  { id: "nk", label: "Fire pack" },
  { id: "strike", label: "Lightning" },
  { id: "nv", label: "NVIDIA" },
  { id: "nebula", label: "Nebula" },
  { id: "tsparticles", label: "tsParticles" },
];

function findEffect(id: string | null): FxEffect | undefined {
  return effects.find((effect) => effect.id === id);
}

export function RackApp() {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<StageHandle | null>(null);
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [query, setQuery] = useState("");
  const [layered, setLayered] = useState(false);
  const [view, setView] = useState<StageView>("3d");
  const [about, setAbout] = useState(false);
  const [focus, setFocus] = useState<EngineId>("effekseer");
  const [slots, setSlots] = useState<Record<EngineId, string>>({
    effekseer: LASER,
    nebula: "neb-vortex",
    tsparticles: "tsp-fireworks",
    quarks: "qk-fire",
    nk: "nk-fire",
    strike: "stk-thunder",
    nv: "nv-fire",
  });
  const [note, setNote] = useState("Bringing up the WebGL stage");
  const [stats, setStats] = useState<StageStats>({
    fps: 0,
    particles: 0,
    calls: 0,
    note: "",
  });

  const playback: Playback = useMemo(() => {
    if (layered) {
      return {
        effekseerId: slots.effekseer,
        nebulaId: slots.nebula,
        tsparticlesId: slots.tsparticles,
        quarksId: slots.quarks,
        nkId: slots.nk,
        strikeId: slots.strike,
        nvId: slots.nv,
      };
    }
    return {
      effekseerId: focus === "effekseer" ? slots.effekseer : null,
      nebulaId: focus === "nebula" ? slots.nebula : null,
      tsparticlesId: focus === "tsparticles" ? slots.tsparticles : null,
      quarksId: focus === "quarks" ? slots.quarks : null,
      nkId: focus === "nk" ? slots.nk : null,
      strikeId: focus === "strike" ? slots.strike : null,
      nvId: focus === "nv" ? slots.nv : null,
    };
  }, [focus, layered, slots]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let dead = false;
    let handle: StageHandle | null = null;
    void import("@/fx/stage")
      .then(async ({ mountStage }) => {
        if (dead) return;
        try {
          handle = await mountStage(host, { onStatus: setNote });
        } catch (error) {
          if (!dead) {
            setNote(error instanceof Error ? error.message : "Stage failed to start");
          }
          return;
        }
        if (dead) {
          handle.dispose();
          return;
        }
        stageRef.current = handle;
        setReady(true);
      })
      .catch((error: unknown) => {
        if (!dead) {
          setNote(error instanceof Error ? error.message : "Stage module failed");
        }
      });
    return () => {
      dead = true;
      handle?.dispose();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    stageRef.current?.setPlayback(playback);
  }, [playback, ready]);

  useEffect(() => {
    if (!ready) return;
    stageRef.current?.setView(view);
  }, [view, ready]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = stageRef.current?.getStats();
      if (next) setStats(next);
    }, 400);
    return () => window.clearInterval(id);
  }, [ready]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return effects.filter((effect) => {
      if (filter !== "all" && effect.engine !== filter) return false;
      if (!q) return true;
      return (
        effect.name.toLowerCase().includes(q) ||
        effect.group.toLowerCase().includes(q) ||
        effect.id.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  const focused = findEffect(layered ? slots[focus] : playbackForFocus(playback, focus));

  function choose(effect: FxEffect) {
    setFocus(effect.engine);
    setSlots((current) => ({ ...current, [effect.engine]: effect.id }));
  }

  return (
    <main className="flex h-dvh flex-col bg-bg text-fg">
      <header className="flex items-center gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-lg font-extrabold tracking-tight">VFX Rack</h1>
          <p className="truncate text-sm text-muted">
            {effects.length} pulled effects · one WebGL stage
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLayered((value) => !value)}
          aria-pressed={layered}
          className={`inline-flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm font-medium ${
            layered
              ? "border-accent bg-accent text-bg"
              : "border-border bg-surface text-fg"
          }`}
        >
          <Layers className="size-4" aria-hidden />
          Layer
        </button>
        <div className="inline-flex overflow-hidden rounded-md border border-border">
          {(["3d", "2d"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setView(mode)}
              aria-pressed={view === mode}
              className={`min-h-11 min-w-11 px-3 text-sm font-medium ${
                view === mode ? "bg-accent text-bg" : "bg-surface text-fg"
              }`}
            >
              {mode.toUpperCase()}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setAbout(true)}
          className="inline-flex size-11 items-center justify-center rounded-md border border-border bg-surface text-fg"
          aria-label="How these engines were built"
        >
          <Info className="size-4" aria-hidden />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div
          ref={hostRef}
          className="relative min-h-0 flex-1 touch-none overflow-hidden"
          onPointerDown={(event) => {
            hostRef.current?.setAttribute("data-x", String(event.clientX));
            hostRef.current?.setAttribute("data-y", String(event.clientY));
          }}
          onPointerUp={(event) => {
            const host = hostRef.current;
            if (!host) return;
            const x0 = Number(host.getAttribute("data-x"));
            const y0 = Number(host.getAttribute("data-y"));
            if (Math.hypot(event.clientX - x0, event.clientY - y0) > 8) return;
            const rect = host.getBoundingClientRect();
            const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            const ndcY = -((event.clientY - rect.top) / rect.height) * 2 + 1;
            stageRef.current?.burst(ndcX, ndcY);
          }}
        >
          <canvas data-gl="" className="absolute inset-0 h-full w-full" />
          <canvas
            id="tsp-stage"
            data-flat=""
            className="pointer-events-none absolute top-0 left-0 h-[512px] w-[512px] opacity-0"
          />
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3">
            <p className="max-w-sm rounded-md bg-surface/90 px-3 py-2 text-xs text-muted">
              <span className="font-medium text-fg">{stats.fps || "–"} fps</span>
              {" · "}
              {stats.particles} particles
              {" · "}
              {stats.calls} draws
              <span className="mt-1 block text-fg">{note}</span>
            </p>
          </div>
          <p className="pointer-events-none absolute inset-x-3 bottom-3 text-sm text-muted">
            {view === "3d"
              ? "Drag to orbit. Tap the floor to drop another burst."
              : "Flat front view. Scroll to zoom. Tap the floor to drop another burst."}
          </p>
        </div>

        <aside className="flex min-h-0 w-full flex-1 flex-col border-t border-border md:w-96 md:flex-none md:border-t-0 md:border-l">
          <div className="flex gap-2 overflow-x-auto px-3 pt-3">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`min-h-11 shrink-0 rounded-full border px-3 text-sm ${
                  filter === item.id
                    ? "border-accent bg-accent text-bg"
                    : "border-border bg-surface text-fg"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <label className="relative mx-3 mt-3 block">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search fire, smoke, water, tornado"
              className="min-h-11 w-full rounded-md border border-border bg-surface pr-3 pl-9 text-sm text-fg outline-none placeholder:text-muted"
            />
          </label>
          {focused ? (
            <div className="mx-3 mt-3 rounded-md border border-border bg-surface px-3 py-2">
              <p className="text-xs tracking-wide text-accent uppercase">
                {ENGINE_LABEL[focused.engine]} · {focused.group}
              </p>
              <p className="font-medium">{focused.name}</p>
              <p className="truncate font-mono text-xs text-muted">
                {focused.file || focused.source || focused.package}
              </p>
            </div>
          ) : null}
          <ul className="mt-2 min-h-0 flex-1 overflow-y-auto px-2 pb-4">
            {shown.map((effect, index) => {
              const previous = shown[index - 1];
              const header =
                !previous ||
                previous.engine !== effect.engine ||
                previous.group !== effect.group;
              const active =
                slots[effect.engine] === effect.id &&
                (layered || focus === effect.engine);
              return (
                <li key={effect.id}>
                  {header ? (
                    <p className="px-2 pt-3 pb-1 text-xs tracking-wide text-muted uppercase">
                      {ENGINE_LABEL[effect.engine]} · {effect.group}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => choose(effect)}
                    className={`flex min-h-11 w-full items-center rounded-md border-l-2 px-3 text-left text-sm ${
                      active
                        ? "border-accent bg-surface text-fg"
                        : "border-transparent text-muted"
                    }`}
                  >
                    {effect.name}
                  </button>
                </li>
              );
            })}
            {shown.length === 0 ? (
              <li className="px-3 py-6 text-sm text-muted">Nothing matches that search.</li>
            ) : null}
          </ul>
        </aside>
      </div>

      {about ? (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-bg/70 p-3 sm:items-center">
          <article
            role="dialog"
            aria-labelledby="about-title"
            className="max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-lg border border-border bg-surface p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="about-title" className="font-display text-xl font-extrabold">
                How the engines were built
              </h2>
              <button
                type="button"
                onClick={() => setAbout(false)}
                className="inline-flex size-11 items-center justify-center rounded-md border border-border"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-4 space-y-4 text-sm leading-relaxed text-muted">
              <p>
                One three.js WebGL2 stage holds every engine. 3D is a perspective orbit.
                2D is the same world from the front, orthographic, so nothing becomes a
                fullscreen overlay. Effects are fitted to the deck: huge sandbox systems
                shrink to the grid, and the old screen-sized presets sit on a card in the
                scene instead of covering the view.
              </p>
              <section>
                <h3 className="font-medium text-fg">Effekseer (MIT)</h3>
                <p className="mt-1">
                  A C++ effect editor used in commercial games. Artists build sprites,
                  ribbons, tracks, rings, models, distortion, and force fields, then export
                  <span className="text-fg"> .efk / .efkefc </span>
                  plus textures. The web runtime is that C++ core compiled to WebAssembly
                  with Emscripten (EffekseerForWebGL 1.70e). This rack vendors the wasm,
                  the runtime sample .efk pack, and the ResourceData sample library.
                </p>
              </section>
              <section>
                <h3 className="font-medium text-fg">three-nebula (MIT)</h3>
                <p className="mt-1">
                  A behaviour engine on three.js, descended from Proton. An emitter has
                  initializers (life, body, zone, velocity) and behaviours (gravity, vortex,
                  curl noise, color, scale). Simulation is on the CPU. Drawing is
                  SpriteRenderer or MeshRenderer inside the same scene, so it shares the
                  WebGL context. Textures, the Suzanne glTF, and the JSON systems are the
                  sandbox assets. Behaviours match their example files. The group is
                  scaled onto the deck, and sprite size is clamped so a snowfield does not
                  turn into dust or fill the camera.
                </p>
              </section>
              <section>
                <h3 className="font-medium text-fg">tsParticles (MIT)</h3>
                <p className="mt-1">
                  A plugin engine: shapes, updaters, interactions, emitters. Presets are
                  separate npm packages that register a named config (fireworks, links,
                  hyperspace, and the rest). They still draw with Canvas2D, which is how
                  that project is built. The bitmap is textured onto a card in the 3D
                  scene, so the same preset reads in both view modes.
                </p>
              </section>
              <section>
                <h3 className="font-medium text-fg">three.quarks (MIT)</h3>
                <p className="mt-1">
                  A batched GPU particle engine for three.js. The explosion, acid boil, and
                  sub-emitter are JSON from the quarks examples, loaded with QuarksLoader.
                  Muzzle flash is their example emitter, one gun instead of the stress grid.
                  Fire is a cone emitter with size, color, lift, and turbulence. Water blast
                  and the sand storm use the same batcher with their bubble and smoke maps.
                </p>
              </section>
              <section>
                <h3 className="font-medium text-fg">three-particles (MIT)</h3>
                <p className="mt-1">
                  @newkrok/three-particles. Fire, pixel fire, the fire whip, tornado, wind
                  (leaves, feathers, ground fog), water bubbles, rock debris, the dust
                  storm, and the laser ribbon are that repo's example presets, with the
                  flame, smoke, leaf, and bubble textures pulled alongside them. Sizes are
                  capped so a preset authored for a close demo camera still sits on the deck.
                </p>
              </section>
              <section>
                <h3 className="font-medium text-fg">LightningStrike (MIT, three.js r152)</h3>
                <p className="mt-1">
                  The bolt is LightningStrike from the three.js examples: a branched ribbon
                  that propagates over time. This three build no longer ships that file, so
                  the rack vendors the r152 source unchanged. Thunderstrike, chain arc, and
                  storm are three arrangements of it. Ground fissure lays the same bolt on
                  the deck in amber. Impact flashes use the quarks circle texture.
                </p>
              </section>
              <section>
                <h3 className="font-medium text-fg">NVIDIA GameWorks samples</h3>
                <p className="mt-1">
                  Ember swarm is Compute Particles from the NVIDIA GameWorks graphics
                  samples: a noise field plus a moving attractor, brown additive sprites,
                  the same step as that example. GPU fire and GPU smoke keep that
                  integrator and only change lift, respawn, color, and blend. Water surface
                  is their Compute Water heightfield, the Müller wave step, with the sample
                  fresnel shade. Drips run on their own. Tap the floor to move the pool and
                  splash it. The originals are desktop compute shaders. This stage runs
                  those algorithms in the same WebGL2 context as the other engines. This
                  software contains source code provided by NVIDIA Corporation.
                </p>
              </section>
              <p>
                Other games can read <span className="text-fg">/fx/manifest.json</span> for
                every id, file path, and package. Licenses sit beside the assets.
              </p>
            </div>
          </article>
        </div>
      ) : null}
    </main>
  );
}

function playbackForFocus(playback: Playback, focus: EngineId): string | null {
  if (focus === "effekseer") return playback.effekseerId;
  if (focus === "nebula") return playback.nebulaId;
  if (focus === "tsparticles") return playback.tsparticlesId;
  if (focus === "quarks") return playback.quarksId;
  if (focus === "nk") return playback.nkId;
  if (focus === "nv") return playback.nvId;
  return playback.strikeId;
}
