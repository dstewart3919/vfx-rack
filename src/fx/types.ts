export type EngineId =
  | "effekseer"
  | "nebula"
  | "tsparticles"
  | "quarks"
  | "nk"
  | "strike"
  | "nv";

export interface FxEffect {
  id: string;
  engine: EngineId;
  name: string;
  group: string;
  file?: string;
  loop?: number;
  kind?: string;
  source?: string;
  textures?: string[];
  fit?: number;
  camera?: [number, number, number];
  preset?: string;
  package?: string;
}

export interface Manifest {
  name: string;
  webgl: string;
  effects: FxEffect[];
}

export interface Playback {
  effekseerId: string | null;
  nebulaId: string | null;
  tsparticlesId: string | null;
  quarksId: string | null;
  nkId: string | null;
  strikeId: string | null;
  nvId: string | null;
}
