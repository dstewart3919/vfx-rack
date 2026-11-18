// NVIDIA GameWorks Graphics Samples (Compute Particles, Compute Water Simulation).
// Copyright (c) 2014-2015, NVIDIA CORPORATION. All rights reserved.
// This software contains source code provided by NVIDIA Corporation.
// WebGL2 has no compute shaders, so the particle step runs in a vertex
// shader with transform feedback and the water step runs as a fragment pass.
// The integrator math matches the samples. See public/fx/NOTICE.txt.

import * as THREE from "three";
import type { FxEffect } from "./types";

export interface NvLive {
  frame: (dt: number, elapsed: number) => void;
  draw: (camera: THREE.Camera) => void;
  burst: (x: number, y: number, z: number) => void;
  readonly count: number;
  release: () => void;
}

const NOTICE = "This software contains source code provided by NVIDIA Corporation.";

interface ParticleTune {
  count: number;
  damping: number;
  noiseFreq: number;
  noiseStrength: number;
  scale: number;
  pointSize: number;
  color: [number, number, number];
  alpha: number;
  /** 1 heat ramp, 0 stock color, -1 smoke fade */
  heat: number;
  blend: "add" | "alpha";
  attract: "orbit" | "fixed";
  attractor: [number, number, number, number];
  lift: [number, number, number];
  spawnMode: number;
  respawnY: number;
  spawnRadius: number;
  anchorY: number;
}

const TUNES: Record<string, ParticleTune> = {
  embers: {
    count: 14336,
    damping: 0.95,
    noiseFreq: 10,
    noiseStrength: 0.001,
    scale: 3.6,
    pointSize: 5.5,
    color: [0.5, 0.2, 0.1],
    alpha: 0.72,
    heat: 0,
    blend: "add",
    attract: "orbit",
    attractor: [0, 0, 0, 0.0002],
    lift: [0, 0, 0],
    spawnMode: 0,
    respawnY: 1,
    spawnRadius: 0.5,
    anchorY: 1.85,
  },
  fire: {
    count: 10240,
    damping: 0.93,
    noiseFreq: 5.5,
    noiseStrength: 0.003,
    scale: 2.6,
    pointSize: 9,
    color: [1, 0.42, 0.06],
    alpha: 0.5,
    heat: 1,
    blend: "add",
    attract: "fixed",
    attractor: [0, 1.35, 0, 0.00022],
    lift: [0, 0.0022, 0],
    spawnMode: 1,
    respawnY: 1.85,
    spawnRadius: 0.34,
    anchorY: 0.05,
  },
  smoke: {
    count: 8192,
    damping: 0.97,
    noiseFreq: 4.5,
    noiseStrength: 0.0035,
    scale: 3.3,
    pointSize: 30,
    color: [0.62, 0.64, 0.66],
    alpha: 0.2,
    heat: -1,
    blend: "alpha",
    attract: "fixed",
    attractor: [0, 1.45, 0, 0.00035],
    lift: [0, 0.0008, 0],
    spawnMode: 1,
    respawnY: 1.55,
    spawnRadius: 0.58,
    anchorY: 0.08,
  },
};

const UPDATE_VS = `#version 300 es
// NVIDIA GameWorks Graphics Samples — Compute Particles (particlesCS.glsl)
// Copyright (c) 2014-2015, NVIDIA CORPORATION. All rights reserved.
// ${NOTICE}
precision highp float;
precision highp sampler3D;

uniform sampler3D uNoise;
uniform float uInvNoise;
uniform vec4 uAttractor;
uniform float uDamping;
uniform float uNoiseFreq;
uniform float uNoiseStrength;
uniform float uDt;
uniform vec3 uLift;
uniform float uSpawnMode;
uniform float uRespawnY;
uniform float uSpawnRadius;

in vec4 vPos;
in vec4 vVel;
out vec4 oPos;
out vec4 oVel;

vec3 noise3f(vec3 p) {
  return texture(uNoise, p * uInvNoise).xyz * 2.0 - 1.0;
}

vec3 fBm3f(vec3 p) {
  float freq = 1.0;
  float amp = 0.5;
  vec3 sum = vec3(0.0);
  sum += noise3f(p * freq) * amp;
  freq *= 2.0;
  amp *= 0.5;
  sum += noise3f(p * freq) * amp;
  freq *= 2.0;
  amp *= 0.5;
  sum += noise3f(p * freq) * amp;
  freq *= 2.0;
  amp *= 0.5;
  sum += noise3f(p * freq) * amp;
  return sum;
}

vec3 attract(vec3 p, vec3 p2) {
  const float softeningSquared = 0.01;
  vec3 v = p2 - p;
  float r2 = dot(v, v);
  r2 += softeningSquared;
  float invDist = 1.0 / sqrt(r2);
  float invDistCubed = invDist * invDist * invDist;
  return v * invDistCubed;
}

float hash11(float n) {
  return fract(sin(n) * 43758.5453123);
}

void main() {
  vec3 p = vPos.xyz;
  vec3 v = vVel.xyz;
  v += fBm3f(p * uNoiseFreq) * uNoiseStrength * uDt;
  v += attract(p, uAttractor.xyz) * uAttractor.w * uDt;
  v += uLift * uDt;
  p += v * uDt;
  v *= pow(uDamping, uDt);

  float gen = vPos.w;
  if (uSpawnMode > 0.5 && (p.y > uRespawnY || length(p.xz) > uSpawnRadius * 4.5)) {
    gen += 1.0;
    float n = float(gl_VertexID) + gen * 13.17;
    float ang = hash11(n) * 6.2831853;
    float rad = sqrt(hash11(n + 4.2)) * uSpawnRadius;
    p = vec3(cos(ang) * rad, hash11(n + 9.1) * 0.04, sin(ang) * rad);
    v = vec3(
      (hash11(n + 1.7) - 0.5) * 0.01,
      0.012 + hash11(n + 2.3) * 0.02,
      (hash11(n + 3.1) - 0.5) * 0.01
    );
  }

  oPos = vec4(p, gen);
  oVel = vec4(v, 0.0);
  gl_Position = vec4(0.0);
}
`;

const UPDATE_FS = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() { fragColor = vec4(0.0); }
`;

const DRAW_VS = `#version 300 es
// NVIDIA GameWorks Graphics Samples — Compute Particles (renderVS.glsl)
// Copyright (c) 2014-2015, NVIDIA CORPORATION. All rights reserved.
// ${NOTICE}
precision highp float;
uniform mat4 uView;
uniform mat4 uProj;
uniform vec3 uAnchor;
uniform float uScale;
uniform float uPointSize;
in vec4 vPos;
out float vH;
void main() {
  vH = vPos.y;
  vec3 world = vPos.xyz * uScale + uAnchor;
  vec4 eye = uView * vec4(world, 1.0);
  gl_Position = uProj * eye;
  float depth = max(abs(eye.z), 1.0);
  gl_PointSize = clamp(uPointSize * (18.0 / depth), 1.0, 64.0);
}
`;

const DRAW_FS = `#version 300 es
// NVIDIA GameWorks Graphics Samples — Compute Particles (renderFS.glsl)
// Copyright (c) 2014-2015, NVIDIA CORPORATION. All rights reserved.
// ${NOTICE}
precision highp float;
uniform vec3 uColor;
uniform float uAlpha;
uniform float uHeat;
uniform float uRespawnY;
in float vH;
out vec4 fragColor;
void main() {
  vec3 rgb = uColor;
  float fade = 1.0;
  float h = clamp(vH / max(uRespawnY, 0.001), 0.0, 1.0);
  if (uHeat > 0.5) {
    vec3 hot = vec3(1.0, 0.62, 0.16);
    vec3 mid = vec3(0.92, 0.24, 0.02);
    vec3 cool = vec3(0.18, 0.015, 0.0);
    rgb = mix(hot, mid, smoothstep(0.0, 0.42, h));
    rgb = mix(rgb, cool, smoothstep(0.38, 1.0, h));
  } else if (uHeat < -0.5) {
    rgb = mix(vec3(0.32, 0.33, 0.35), uColor, smoothstep(0.0, 0.4, h));
    fade = smoothstep(1.0, 0.18, h);
  }
  float r = length(gl_PointCoord * 2.0 - 1.0) * 3.0;
  float i = exp(-r * r);
  if (i < 0.01) discard;
  fragColor = vec4(rgb, i * uAlpha * fade);
}
`;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("NVIDIA shader create failed");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || "compile failed";
    gl.deleteShader(shader);
    throw new Error(log.slice(0, 240));
  }
  return shader;
}

function link(
  gl: WebGL2RenderingContext,
  vsSrc: string,
  fsSrc: string,
  varyings?: string[],
): WebGLProgram {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  const program = gl.createProgram();
  if (!program) throw new Error("NVIDIA program create failed");
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, "vPos");
  gl.bindAttribLocation(program, 1, "vVel");
  if (varyings) gl.transformFeedbackVaryings(program, varyings, gl.SEPARATE_ATTRIBS);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) || "link failed";
    gl.deleteProgram(program);
    throw new Error(log.slice(0, 240));
  }
  return program;
}

function makeNoise(gl: WebGL2RenderingContext): WebGLTexture {
  const size = 16;
  const data = new Uint8Array(size * size * size * 4);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 256) | 0;
  const tex = gl.createTexture();
  if (!tex) throw new Error("NVIDIA noise texture failed");
  gl.bindTexture(gl.TEXTURE_3D, tex);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, size, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.bindTexture(gl.TEXTURE_3D, null);
  return tex;
}

function seed(tune: ParticleTune): { pos: Float32Array; vel: Float32Array } {
  const pos = new Float32Array(tune.count * 4);
  const vel = new Float32Array(tune.count * 4);
  for (let i = 0; i < tune.count; i += 1) {
    const o = i * 4;
    if (tune.spawnMode === 0) {
      pos[o] = (Math.random() * 2 - 1) * 0.5;
      pos[o + 1] = (Math.random() * 2 - 1) * 0.5;
      pos[o + 2] = (Math.random() * 2 - 1) * 0.5;
      pos[o + 3] = 1;
    } else {
      const t = Math.random();
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.sqrt(Math.random()) * tune.spawnRadius * (1 - t * 0.35);
      pos[o] = Math.cos(ang) * rad;
      pos[o + 1] = t * tune.respawnY * 0.88;
      pos[o + 2] = Math.sin(ang) * rad;
      pos[o + 3] = 1;
      vel[o] = (Math.random() - 0.5) * 0.006;
      vel[o + 1] = 0.01 + Math.random() * 0.02;
      vel[o + 2] = (Math.random() - 0.5) * 0.006;
    }
  }
  return { pos, vel };
}

function mountParticles(
  tune: ParticleTune,
  renderer: THREE.WebGLRenderer,
): NvLive {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  gl.bindVertexArray(null);
  const { pos, vel } = seed(tune);
  const posBuf = [gl.createBuffer(), gl.createBuffer()];
  const velBuf = [gl.createBuffer(), gl.createBuffer()];
  if (posBuf.some((b) => !b) || velBuf.some((b) => !b)) {
    throw new Error("NVIDIA particle buffers failed");
  }
  for (let i = 0; i < 2; i += 1) {
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf[i]);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_COPY);
    gl.bindBuffer(gl.ARRAY_BUFFER, velBuf[i]);
    gl.bufferData(gl.ARRAY_BUFFER, vel, gl.DYNAMIC_COPY);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  const vaos = [gl.createVertexArray(), gl.createVertexArray()];
  if (vaos.some((v) => !v)) throw new Error("NVIDIA VAO failed");
  for (let i = 0; i < 2; i += 1) {
    gl.bindVertexArray(vaos[i]);
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf[i]);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, velBuf[i]);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
  }
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  const updateProg = link(gl, UPDATE_VS, UPDATE_FS, ["oPos", "oVel"]);
  const drawProg = link(gl, DRAW_VS, DRAW_FS);
  const tf = gl.createTransformFeedback();
  if (!tf) throw new Error("NVIDIA transform feedback failed");
  const noise = makeNoise(gl);
  const uUpdate = {
    noise: gl.getUniformLocation(updateProg, "uNoise"),
    inv: gl.getUniformLocation(updateProg, "uInvNoise"),
    attractor: gl.getUniformLocation(updateProg, "uAttractor"),
    damping: gl.getUniformLocation(updateProg, "uDamping"),
    freq: gl.getUniformLocation(updateProg, "uNoiseFreq"),
    strength: gl.getUniformLocation(updateProg, "uNoiseStrength"),
    dt: gl.getUniformLocation(updateProg, "uDt"),
    lift: gl.getUniformLocation(updateProg, "uLift"),
    spawn: gl.getUniformLocation(updateProg, "uSpawnMode"),
    respawnY: gl.getUniformLocation(updateProg, "uRespawnY"),
    radius: gl.getUniformLocation(updateProg, "uSpawnRadius"),
  };
  const uDraw = {
    view: gl.getUniformLocation(drawProg, "uView"),
    proj: gl.getUniformLocation(drawProg, "uProj"),
    anchor: gl.getUniformLocation(drawProg, "uAnchor"),
    scale: gl.getUniformLocation(drawProg, "uScale"),
    point: gl.getUniformLocation(drawProg, "uPointSize"),
    color: gl.getUniformLocation(drawProg, "uColor"),
    alpha: gl.getUniformLocation(drawProg, "uAlpha"),
    heat: gl.getUniformLocation(drawProg, "uHeat"),
    respawnY: gl.getUniformLocation(drawProg, "uRespawnY"),
  };

  let ping = 0;
  let dead = false;
  const anchor = new THREE.Vector3(0, tune.anchorY, 0);
  const attractor = new THREE.Vector4(...tune.attractor);

  function frame(dt: number, elapsed: number) {
    if (dead) return;
    const dtScale = Math.min(2, Math.max(0.2, dt * 60));
    if (tune.attract === "orbit") {
      const speed = 0.2;
      attractor.set(
        Math.sin(elapsed * speed),
        Math.sin(elapsed * speed * 1.3),
        Math.cos(elapsed * speed),
        0.0002,
      );
    }
    const src = ping;
    const dst = 1 - ping;
    gl.bindVertexArray(null);
    gl.useProgram(updateProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, noise);
    gl.uniform1i(uUpdate.noise, 0);
    gl.uniform1f(uUpdate.inv, 1 / 16);
    gl.uniform4f(uUpdate.attractor, attractor.x, attractor.y, attractor.z, attractor.w);
    gl.uniform1f(uUpdate.damping, tune.damping);
    gl.uniform1f(uUpdate.freq, tune.noiseFreq);
    gl.uniform1f(uUpdate.strength, tune.noiseStrength);
    gl.uniform1f(uUpdate.dt, dtScale);
    gl.uniform3f(uUpdate.lift, tune.lift[0], tune.lift[1], tune.lift[2]);
    gl.uniform1f(uUpdate.spawn, tune.spawnMode);
    gl.uniform1f(uUpdate.respawnY, tune.respawnY);
    gl.uniform1f(uUpdate.radius, tune.spawnRadius);
    gl.bindVertexArray(vaos[src]);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, posBuf[dst]);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, velBuf[dst]);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, tune.count);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_3D, null);
    ping = dst;
  }

  function draw(camera: THREE.Camera) {
    if (dead) return;
    camera.updateMatrixWorld();
    gl.bindVertexArray(null);
    gl.useProgram(drawProg);
    gl.uniformMatrix4fv(uDraw.view, false, camera.matrixWorldInverse.elements);
    gl.uniformMatrix4fv(uDraw.proj, false, camera.projectionMatrix.elements);
    gl.uniform3f(uDraw.anchor, anchor.x, anchor.y, anchor.z);
    gl.uniform1f(uDraw.scale, tune.scale);
    gl.uniform1f(uDraw.point, tune.pointSize * renderer.getPixelRatio());
    gl.uniform3f(uDraw.color, tune.color[0], tune.color[1], tune.color[2]);
    gl.uniform1f(uDraw.alpha, tune.alpha);
    gl.uniform1f(uDraw.heat, tune.heat);
    gl.uniform1f(uDraw.respawnY, tune.respawnY);
    gl.bindVertexArray(vaos[ping]);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    if (tune.blend === "add") gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, tune.count);
    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    renderer.resetState();
  }

  function burst(x: number, _y: number, z: number) {
    anchor.set(x, tune.anchorY, z);
  }

  function release() {
    if (dead) return;
    dead = true;
    gl.bindVertexArray(null);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    for (const buf of [...posBuf, ...velBuf]) gl.deleteBuffer(buf);
    for (const vao of vaos) gl.deleteVertexArray(vao);
    gl.deleteTransformFeedback(tf);
    gl.deleteProgram(updateProg);
    gl.deleteProgram(drawProg);
    gl.deleteTexture(noise);
    renderer.resetState();
  }

  return { frame, draw, burst, count: tune.count, release };
}

const GRID = 128;
const POOL = 4.7;

const SIM_VS = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SIM_FS = `
// NVIDIA GameWorks Graphics Samples — Compute Water Simulation (WaterTransformPass.glsl)
// Copyright (c) 2014-2015, NVIDIA CORPORATION. All rights reserved.
// ${NOTICE}
uniform sampler2D srcTex;
uniform vec4 disturbance;
uniform float damping;
uniform float gridSize;
varying vec2 vUv;

void main() {
  float i = gl_FragCoord.y - 0.5;
  float j = gl_FragCoord.x - 0.5;
  if (i < 1.0 || j < 1.0 || i > gridSize - 2.0 || j > gridSize - 2.0) {
    gl_FragColor = vec4(0.0);
    return;
  }
  vec2 texel = vec2(1.0 / gridSize);
  vec4 s = texture2D(srcTex, vUv);
  float h = s.r;
  float vel = s.g;
  float h0 = texture2D(srcTex, vUv + vec2(0.0, texel.y)).r;
  float h1 = texture2D(srcTex, vUv - vec2(0.0, texel.y)).r;
  float h2 = texture2D(srcTex, vUv + vec2(texel.x, 0.0)).r;
  float h3 = texture2D(srcTex, vUv - vec2(texel.x, 0.0)).r;
  float d = ((h0 + h1 + h2 + h3) * 0.25 - h);
  vel += d;
  vel *= damping;
  float outH = h + vel;
  if (disturbance.w > 0.0) {
    float dx = disturbance.x - j;
    float dy = disturbance.y - i;
    float dist = length(vec2(dx, dy));
    dist = (dist / max(disturbance.z, 0.001)) * 3.0;
    outH += exp(-dist * dist) * disturbance.w;
  }
  outH = clamp(outH, -1.2, 1.2);
  vel = clamp(vel, -1.2, 1.2);
  gl_FragColor = vec4(outH, vel, 0.0, 1.0);
}
`;

const WATER_VS = `
uniform sampler2D heightMap;
uniform float heightScale;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = uv;
  float h = texture2D(heightMap, uv).r;
  vec3 displaced = position + vec3(0.0, 0.0, h * heightScale);
  vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
  vWorld = worldPos.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const WATER_FS = `
// NVIDIA GameWorks Graphics Samples — water.frag fresnel, no sky cubemap.
// Copyright (c) 2014-2015, NVIDIA CORPORATION. All rights reserved.
// fresnel = 0.12 + 0.88 * pow(1.0 - abs(NdotV), 2.0)
// ${NOTICE}
uniform sampler2D heightMap;
uniform float heightScale;
uniform float planeSize;
uniform float gridSize;
uniform vec3 waterColor;
uniform mat3 normalMatrix;
varying vec2 vUv;
varying vec3 vWorld;

void main() {
  float texel = 1.0 / gridSize;
  float hR = texture2D(heightMap, vUv + vec2(texel, 0.0)).r;
  float hL = texture2D(heightMap, vUv - vec2(texel, 0.0)).r;
  float hU = texture2D(heightMap, vUv + vec2(0.0, texel)).r;
  float hD = texture2D(heightMap, vUv - vec2(0.0, texel)).r;
  vec2 grad = vec2(hR - hL, hU - hD);
  float cell = planeSize / gridSize;
  vec3 nLocal = normalize(vec3(-grad.x * heightScale, -grad.y * heightScale, cell));
  vec3 n = normalize(normalMatrix * nLocal);
  vec3 viewVec = normalize(cameraPosition - vWorld);
  float fresnel = 0.12 + 0.88 * pow(1.0 - abs(dot(n, viewVec)), 2.0);
  vec3 refraction = vec3(0.012, 0.04, 0.05);
  vec3 reflection = vec3(0.58, 0.63, 0.68);
  vec3 color = (waterColor * 0.10) + ((reflection * fresnel) + refraction * (1.0 - fresnel)) * 0.9;
  vec3 lightDir = normalize(vec3(6.0, 10.0, 4.0));
  float spec = pow(max(dot(reflect(-lightDir, n), viewVec), 0.0), 70.0);
  color += vec3(1.0, 0.95, 0.88) * spec * fresnel;
  float alpha = 0.58 + 0.42 * fresnel;
  gl_FragColor = linearToOutputTexel(vec4(color, alpha));
}
`;

function makeTarget(): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(GRID, GRID, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  });
  target.texture.colorSpace = THREE.NoColorSpace;
  return target;
}

function mountWater(scene: THREE.Scene, renderer: THREE.WebGLRenderer): NvLive {
  const targets = [makeTarget(), makeTarget()];
  const simScene = new THREE.Scene();
  const simCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  simCam.position.z = 1;
  const disturbance = new THREE.Vector4(GRID * 0.5, GRID * 0.5, 6, 0);
  const simMat = new THREE.ShaderMaterial({
    uniforms: {
      srcTex: { value: targets[0].texture },
      disturbance: { value: disturbance },
      damping: { value: 0.985 },
      gridSize: { value: GRID },
    },
    vertexShader: SIM_VS,
    fragmentShader: SIM_FS,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const simQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), simMat);
  simQuad.frustumCulled = false;
  simScene.add(simQuad);

  const heightScale = 2.15;
  const displayMat = new THREE.ShaderMaterial({
    uniforms: {
      heightMap: { value: targets[0].texture },
      heightScale: { value: heightScale },
      planeSize: { value: POOL },
      gridSize: { value: GRID },
      waterColor: { value: new THREE.Color(0.04, 0.22, 0.28) },
    },
    vertexShader: WATER_VS,
    fragmentShader: WATER_FS,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(POOL, POOL, 96, 96), displayMat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.045;
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.add(mesh);
  scene.add(group);

  let read = 0;
  let dead = false;
  let splash: THREE.Vector4 | null = null;
  const clear = new THREE.Color();

  function step(elapsed: number, impulse: boolean) {
    const ang = elapsed * 0.85;
    const rad = GRID * 0.2;
    if (splash) {
      disturbance.copy(splash);
      splash = null;
    } else {
      disturbance.set(
        GRID * 0.5 + Math.cos(ang) * rad,
        GRID * 0.5 + Math.sin(ang * 1.17) * rad * 0.85,
        5.2,
        impulse ? 0.07 : 0,
      );
    }
    const write = 1 - read;
    simMat.uniforms.srcTex!.value = targets[read]!.texture;
    const prevA = renderer.getClearAlpha();
    renderer.getClearColor(clear);
    renderer.setRenderTarget(targets[write]!);
    renderer.render(simScene, simCam);
    renderer.setRenderTarget(null);
    renderer.setClearColor(clear, prevA);
    read = write;
    displayMat.uniforms.heightMap!.value = targets[read]!.texture;
    disturbance.w = 0;
  }

  for (let i = 0; i < 36; i += 1) step(i / 60, true);

  function frame(dt: number, elapsed: number) {
    if (dead) return;
    const steps = Math.max(1, Math.min(2, Math.round(dt * 60)));
    for (let i = 0; i < steps; i += 1) step(elapsed, i === 0);
  }

  function burst(x: number, _y: number, z: number) {
    group.position.set(x, 0, z);
    splash = new THREE.Vector4(GRID * 0.5, GRID * 0.5, 7.5, 0.34);
  }

  function release() {
    if (dead) return;
    dead = true;
    scene.remove(group);
    mesh.geometry.dispose();
    displayMat.dispose();
    simQuad.geometry.dispose();
    simMat.dispose();
    targets[0]!.dispose();
    targets[1]!.dispose();
  }

  return {
    frame,
    draw: () => {},
    burst,
    count: 0,
    release,
  };
}

export function mountNv(
  effect: FxEffect,
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
): NvLive {
  const gl = renderer.getContext();
  if (!(gl instanceof WebGL2RenderingContext)) {
    throw new Error("NVIDIA samples need WebGL2");
  }
  if (effect.kind === "water") return mountWater(scene, renderer);
  const tune = effect.kind ? TUNES[effect.kind] : undefined;
  if (!tune) throw new Error(`Unknown NVIDIA sample ${effect.kind ?? effect.id}`);
  return mountParticles(tune, renderer);
}

export function releaseNv(live: NvLive | null) {
  live?.release();
}
