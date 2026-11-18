import type { Container, Engine, ISourceOptions } from "@tsparticles/engine";

let enginePromise: Promise<Engine> | null = null;

async function engine(): Promise<Engine> {
  if (!enginePromise) {
    enginePromise = (async () => {
      const { tsParticles } = await import("@tsparticles/engine");
      const [
        fireworks,
        fire,
        confetti,
        snow,
        fountain,
        links,
        stars,
        hyperspace,
        bubbles,
        bigCircles,
        triangles,
        firefly,
        seaAnemone,
      ] = await Promise.all([
        import("@tsparticles/preset-fireworks"),
        import("@tsparticles/preset-fire"),
        import("@tsparticles/preset-confetti"),
        import("@tsparticles/preset-snow"),
        import("@tsparticles/preset-fountain"),
        import("@tsparticles/preset-links"),
        import("@tsparticles/preset-stars"),
        import("@tsparticles/preset-hyperspace"),
        import("@tsparticles/preset-bubbles"),
        import("@tsparticles/preset-big-circles"),
        import("@tsparticles/preset-triangles"),
        import("@tsparticles/preset-firefly"),
        import("@tsparticles/preset-sea-anemone"),
      ]);
      await Promise.all([
        fireworks.loadFireworksPreset(tsParticles),
        fire.loadFirePreset(tsParticles),
        confetti.loadConfettiPreset(tsParticles),
        snow.loadSnowPreset(tsParticles),
        fountain.loadFountainPreset(tsParticles),
        links.loadLinksPreset(tsParticles),
        stars.loadStarsPreset(tsParticles),
        hyperspace.loadHyperspacePreset(tsParticles),
        bubbles.loadBubblesPreset(tsParticles),
        bigCircles.loadBigCirclesPreset(tsParticles),
        triangles.loadTrianglesPreset(tsParticles),
        firefly.loadFireflyPreset(tsParticles),
        seaAnemone.loadSeaAnemonePreset(tsParticles),
      ]);
      return tsParticles;
    })();
  }
  return enginePromise;
}

export interface TsLive {
  destroy: () => void;
  resize: () => void;
}

/** Official preset packages. Canvas2D is how tsParticles draws; the stage stays transparent. */
export async function mountPreset(preset: string, id: string): Promise<TsLive> {
  const tsParticles = await engine();
  const options: ISourceOptions = {
    preset,
    fullScreen: { enable: false },
    background: { color: "#000000", opacity: 0 },
    detectRetina: true,
  };
  const container: Container | undefined = await tsParticles.load({ id, options });
  if (!container) throw new Error(`tsParticles preset failed: ${preset}`);
  return {
    destroy: () => {
      if (!container.destroyed) container.destroy();
    },
    resize: () => container.canvas.resize(),
  };
}
