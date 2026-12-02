import{VisibilityCache}from'./visibility-cache.js';
import{EMPTY_DYNAMIC_LIGHTS}from'../gfx/dynamic-lighting.js';
import {Fabulous} from './fabulous.js';
import { BreakingOverlay } from './breaking.js';
import { waterFog } from './water-fog.js';
// World renderer (device-agnostic, see gfx/device.js).
import { FORMAT, terrainParams, colorParams } from '../gfx/device.js';
import { mat4, D2R, frustumPlanes, aabbInFrustum } from '../gfx/math.js';
import { Node, drawTree } from '../gfx/scene.js';
import {
  celestialAngle, sunBrightness, starBrightness, skyColor, baseFogColor, sunriseColors, cloudColor,
  updateLightmap, buildStarPositions,
} from './sky.js';
import { platform } from '../platform/platform.js';
import { updateLightmap766 } from './lightmap-1.20.6.js';
import { SectionCuller, sectionKey } from './culling.js';

const P_SOLID = terrainParams(0, 1);
// RenderType.cutout samples the unmipped block sheet (level 0) and discards alpha < 0.1; cutoutMipped samples the
// mipmapped sheet and discards alpha < 0.5
const P_CUTOUT = terrainParams(0.1, 1, undefined, -16);
const P_CUTOUT_MIPPED = terrainParams(0.5, 1);
const P_TRIPWIRE = terrainParams(0.1, 1);
const P_TRANSLUCENT = terrainParams(0.004, 1);
// far (LOD) sections sample the atlas one and a half mip levels smaller
const LOD_BIAS = 1.5;
const P_SOLID_LOD = terrainParams(0, 1, undefined, LOD_BIAS);
const P_CUTOUT_LOD = terrainParams(0.1, 1, undefined, LOD_BIAS);
const P_CUTOUT_MIPPED_LOD = terrainParams(0.5, 1, undefined, LOD_BIAS);
const P_TRANSLUCENT_LOD = terrainParams(0.004, 1, undefined, LOD_BIAS);
const P_WHITE = colorParams(1, 1, 1, 1);
const P_BREAK = colorParams(1, 1, 1, 1, 0.1);

// Builds a quad list in FORMAT.color: quads = [[x,y,z,u,v,r,g,b,a] x4, ...]
export function colorMesh(device, quads, opts = {}) {
  const data = new Float32Array(quads.length * 4 * 9);
  let o = 0;
  for (const q of quads) for (const v of q) { data.set(v, o); o += 9; }
  return device.createMesh(FORMAT.color, data, { quads: true, ...opts });
}

const NO_PROFILER = { start() {}, end() {}, endStart() {} };
const SOLID_STATE = { blend: 'none', cull: true }, TRANSLUCENT_STATE = { blend: 'alpha', cull: true, depthWrite: true };

export class Renderer {
  constructor(device, assets) {
    this.device = device;
    this.assets = assets;
    this.renderDistance = 8;
    this.visibilityCache=new VisibilityCache();this.visibilityRevision=0;
    this.sections = new Map(); // sectionKey -> { cx, sy, cz, solid, cutout, translucent, vis }
    this.culler = new SectionCuller();
    this.columnLoaded = () => true; // set by the game
    this.opaqueAt = () => false;
    this.entityRoot = new Node();
    this.lightmapData = new Uint8Array(16 * 16 * 4);
    this.lightmap = device.createTexture({ width: 16, height: 16, data: this.lightmapData, filter: 'linear' });
    this.view = mat4.create();
    this.proj = mat4.create();
    this.viewProj = mat4.create();
    this.skyView = mat4.create();
    this.skyProj = mat4.create();
    this.camPos = [0, 0, 0];
    this.fov = 70;
    this.aspect = 1;
    this.gamma = 0.5;
    this.torchFlickerX = 0;
    this.torchFlickerDX = 0;
    this.cloudTicks = 0;
    this.lightningTicks = 0;
    this.dimension = 0;
    this.fog = { color: [0.7, 0.8, 1], start: 96, end: 128, density: 0.1, mode: 0 };
    this.env = { sky: [0, 0, 0], skyVisible: true };
    this.outlineBox = null;
    this.breakState = null;
    this.breaking = new BreakingOverlay(device,assets);
    this.extraDraws = [];
    this.afterHand = []; // functions(device) drawn after the hand with depth cleared (F3 world axes) // functions(device) drawn in the world pass after entities, ordered by .order
    this._setupSky();
    this._setupOutline();
  }

  get atlasTexture() { return this.assets.atlasTexture; }

  resize() { this.aspect = platform().width / platform().height; }

  // ---------------------------------------------------------------- sections

  setSectionMesh(cx, sy, cz, data) {
    const key = sectionKey(cx, sy, cz);
    this.removeSection(key);
    if (!data || data.empty) return;
    const s = { cx, sy, cz, vis: data.vis || null, lod: !!data.lod };
    for (const layer of ['solid', 'cutoutMipped', 'cutout', 'translucent','tripwire']) {
      const arr = data[layer];
      if (arr && arr.length) s[layer] = this.device.createMesh(FORMAT.terrain, arr, { quads: true });
    }
    s.model = mat4.translate(mat4.create(), mat4.create(), cx * 16, sy * 16, cz * 16);
    this.sections.set(key, s);this.invalidateVisibility();
  }

  // key: sectionKey number or 'cx,sy,cz'
  removeSection(key) {
    if (typeof key === 'string') { const p = key.split(','); key = sectionKey(+p[0], +p[1], +p[2]); }
    const s = this.sections.get(key);
    if (!s) return;
    for (const layer of ['solid', 'cutoutMipped', 'cutout', 'translucent','tripwire']) if (s[layer]) this.device.destroyMesh(s[layer]);
    this.sections.delete(key);this.invalidateVisibility();
  }

  removeChunk(cx, cz) { for (const [key,section] of this.sections) if(section.cx===cx&&section.cz===cz)this.removeSection(key); }
  clearSections() { for (const k of [...this.sections.keys()]) this.removeSection(k); this.breaking.clear(); for (const overlay of this.breakOverlays?.values() || []) overlay.clear(); this.breakOverlays?.clear(); this.breakStates=[]; this.breakState=null; }

  // ---------------------------------------------------------------- sky geometry

  _setupSky() {
    const d = this.device;
    // Flat grid planes (sky above, void below), 768 wide
    const plane = (y, flip) => {
      const q = [];
      const n = 16, size = 768, step = size / n, h = size / 2;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x0 = -h + i * step, z0 = -h + j * step, x1 = x0 + step, z1 = z0 + step;
        const v = (x, z) => [x, y, z, 0, 0, 1, 1, 1, 1];
        q.push(flip ? [v(x0, z0), v(x1, z0), v(x1, z1), v(x0, z1)] : [v(x0, z0), v(x0, z1), v(x1, z1), v(x1, z0)]);
      }
      return colorMesh(d, q);
    };
    // RenderGlobal.renderSkyEnd: the same bottom quad rotated onto six faces.
    // UVs repeat the jar's end_sky texture sixteen times across each face.
    const endFace = [[-100,-100,-100,0,0],[-100,-100,100,0,16],[100,-100,100,16,16],[100,-100,-100,16,0]];
    const rotations = [(x,y,z)=>[x,y,z],(x,y,z)=>[x,-z,y],(x,y,z)=>[x,z,-y],
      (x,y,z)=>[x,-y,-z],(x,y,z)=>[-y,x,z],(x,y,z)=>[y,-x,z]];
    this.endSky = colorMesh(d, rotations.map(rotate => endFace.map(([x,y,z,u,v]) => [...rotate(x,y,z),u,v,1,1,1,1])));
    this.skyPlane = plane(0, false);
    this.voidPlane = plane(0, true);
    // Sunrise fan as triangles (centre + ring), vertex alpha fades towards the ring
    const fan = [];
    for (let j = 0; j < 16; j++) {
      const a0 = j * Math.PI * 2 / 16, a1 = (j + 1) * Math.PI * 2 / 16;
      fan.push(0, 100, 0, 0, 0, 1, 1, 1, 1);
      fan.push(Math.sin(a0) * 120, Math.cos(a0) * 120, -Math.cos(a0) * 40, 0, 0, 1, 1, 1, 0);
      fan.push(Math.sin(a1) * 120, Math.cos(a1) * 120, -Math.cos(a1) * 40, 0, 0, 1, 1, 1, 0);
    }
    this.sunriseMesh = d.createMesh(FORMAT.color, new Float32Array(fan));
    // Stars
    const stars = buildStarPositions();
    const sdata = new Float32Array(stars.length / 3 * 9);
    for (let i = 0, o = 0; i < stars.length; i += 3, o += 9) sdata.set([stars[i], stars[i + 1], stars[i + 2], 0, 0, 1, 1, 1, 1], o);
    this.starMesh = d.createMesh(FORMAT.color, sdata);
    // Sun (30 wide at 100 up) and moon (20 wide at 100 down)
    const sq = (s, y, flipU) => {
      const v = (x, z, u, vv) => [x, y, z, u, vv, 1, 1, 1, 1];
      return y > 0 ? [v(-s, -s, flipU ? 1 : 0, 0), v(s, -s, flipU ? 0 : 1, 0), v(s, s, flipU ? 0 : 1, 1), v(-s, s, flipU ? 1 : 0, 1)]
        : [v(-s, -s, 0, 0), v(-s, s, 0, 1), v(s, s, 1, 1), v(s, -s, 1, 0)];
    };
    this.sunMesh = colorMesh(d, [sq(30, 100)]);
    this.moonMesh = colorMesh(d, [sq(20, -100)], { dynamic: true });
    this.moonPhase = -1;
    // Clouds: a single quad whose UVs scroll
    this.cloudMesh = colorMesh(d, [[[0, 0, 0, 0, 0, 1, 1, 1, 1], [0, 0, 1, 0, 1, 1, 1, 1, 1], [1, 0, 1, 1, 1, 1, 1, 1, 1], [1, 0, 0, 1, 0, 1, 1, 1, 1]]], { dynamic: true });

  }

  _setupOutline() {
    this.outlineMesh = this.device.createMesh(FORMAT.color, new Float32Array(24 * 9), { dynamic: true });
  }

  // box: one AABB (12 edges); edges: a shape's native forAllEdges lines in world space (key identifies them)
  setOutline(box, edges = null, edgeKey = null) {
    const key = edges ? 'e' + edgeKey : box ? box.join(',') : null;
    if (key === this._outlineKey) return;
    this._outlineKey = key;
    this.outlineBox = box || (edges ? edges.reduce((m, l) => [Math.min(m[0], l[0], l[3]), Math.min(m[1], l[1], l[4]), Math.min(m[2], l[2], l[5]), Math.max(m[3], l[0], l[3]), Math.max(m[4], l[1], l[4]), Math.max(m[5], l[2], l[5])], [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]) : null);
    if (!box && !edges) return;
    if (edges) { this._outlineLines = edges; this._outlineCam = null; return; }
    this._outlineLines = null;
    let lines;
    {
    const e = 0.002;
    const [x0, y0, z0, x1, y1, z1] = [box[0] - e, box[1] - e, box[2] - e, box[3] + e, box[4] + e, box[5] + e];
    lines = [
      [x0, y0, z0, x1, y0, z0], [x1, y0, z0, x1, y0, z1], [x1, y0, z1, x0, y0, z1], [x0, y0, z1, x0, y0, z0],
      [x0, y1, z0, x1, y1, z0], [x1, y1, z0, x1, y1, z1], [x1, y1, z1, x0, y1, z1], [x0, y1, z1, x0, y1, z0],
      [x0, y0, z0, x0, y1, z0], [x1, y0, z0, x1, y1, z0], [x1, y0, z1, x1, y1, z1], [x0, y0, z1, x0, y1, z1],
    ];
    }
    const data = new Float32Array(lines.length * 2 * 9);
    let o = 0;
    for (const l of lines) {
      data.set([l[0], l[1], l[2], 0, 0, 0, 0, 0, 0.4], o); o += 9;
      data.set([l[3], l[4], l[5], 0, 0, 0, 0, 0, 0.4], o); o += 9;
    }
    this.device.updateMesh(this.outlineMesh, data);
  }

  setBreakTextures(paths) { this.breakTextures = paths; }

  // Damage uses rendered geometry; the selection outline remains independent.
  setBreakProgress(pos,stage,state,light={sky:15,block:15}) {
    this.setBreakProgresses(pos && stage >= 0 ? [{pos,stage,state,light}] : []);
  }

  setBreakProgresses(entries) {
    this.breakOverlays ||= new Map();
    const used = new Set(), states = [];
    for (const {pos,stage,state,light} of entries) {
      if (stage < 0) continue;
      const key = `${pos.x},${pos.y},${pos.z}`;
      used.add(key);
      let overlay = this.breakOverlays.get(key);
      if (!overlay) {
        overlay = this.breakOverlays.size === 0 ? this.breaking : new BreakingOverlay(this.breaking.device,this.breaking.assets);
        this.breakOverlays.set(key,overlay);
      }
      const geometry = overlay.update(this.breakContext?.(),pos,state);
      if (geometry) states.push({...geometry,tex:`block/destroy_stage_${Math.min(9,stage)}.png`,light:light||{sky:15,block:15}});
    }
    for (const [key,overlay] of this.breakOverlays) if (!used.has(key)) { overlay.clear(); this.breakOverlays.delete(key); }
    this.breakStates = states;
    this.breakState = states[0] || null;
  }

  // ---------------------------------------------------------------- per tick / frame

  tick() {
    // EntityRenderer.updateTorchFlicker
    this.torchFlickerDX += (Math.random() - Math.random()) * Math.random() * Math.random();
    this.torchFlickerDX *= 0.9;
    this.torchFlickerX += this.torchFlickerDX - this.torchFlickerX;
    this.cloudTicks++;
    if (this.lightningTicks > 0) this.lightningTicks--;
  }

  updateEnvironment(state) {
    this.dynamicLights=state.dynamicLights||EMPTY_DYNAMIC_LIGHTS;
    this.fullBright=!!state.fullBright;
    const { worldTime, partial, rain, thunder, temperature, dimension } = state;
    this.dimension = dimension;
    const angle = celestialAngle(worldTime, partial);
    const sun = sunBrightness(angle, rain, thunder);
    // LightTexture (1.20.6): ClientLevel.getSkyDarken(1) uses the dimension's fixed time (nether 18000, end 6000)
    const fixedTime = dimension === -1 ? 18000 : dimension === 1 ? 6000 : null;
    const skyDarken = fixedTime === null ? sunBrightness(celestialAngle(worldTime, 1), rain, thunder) : sunBrightness(celestialAngle(fixedTime, 0), 0, 0);
    const lightning = state.hideLightningFlashes ? 0 : this.lightningTicks;
    updateLightmap766(this.lightmapData, {
      skyDarken, flash: lightning > 0, ambient: dimension === -1 ? 0.1 : 0, forceBright: dimension === 1, flicker: this.torchFlickerX * 0.1, gamma: this.gamma,
      darknessGamma: state.darkness?.gamma || 0, darknessPulse: state.darkness?.pulse || 0, darkenWorld: state.darkenWorld || 0,
      nightVision: state.nightVision || (state.conduitPower ? state.waterVision || 0 : 0),
    });
    void updateLightmap;
    if(this.fullBright)this.lightmapData.fill(255);
    this.device.updateTexture(this.lightmap, this.lightmapData);

    this.verticalBounds={minSection:state.minSection??0,sectionCount:state.sectionCount??16};
    const renderDistBlocks = this.renderDistance * 16;
    let fogR, fogG, fogB;
    let sky = [0, 0, 0];
    if (dimension === 0) {
      sky = skyColor(angle, temperature, rain, thunder,state.biomeSky);
      [fogR, fogG, fogB] = baseFogColor(angle);
      if(state.biomeFog){const light=Math.max(0,Math.min(1,Math.cos(angle*Math.PI*2)*2+.5));[fogR,fogG,fogB]=state.biomeFog.map((v,i)=>v*(i===2?light*.91+.09:light*.94+.06));}
      if (this.renderDistance >= 4) {
        const sunDir = Math.sin(angle * Math.PI * 2) > 0 ? -1 : 1;
        let f5 = state.lookDir[0] * sunDir;
        if (f5 < 0) f5 = 0;
        if (f5 > 0) {
          const sr = sunriseColors(angle);
          if (sr) { f5 *= sr[3]; fogR = fogR * (1 - f5) + sr[0] * f5; fogG = fogG * (1 - f5) + sr[1] * f5; fogB = fogB * (1 - f5) + sr[2] * f5; }
        }
      }
      let f = 0.25 + 0.75 * this.renderDistance / 32;
      f = 1 - Math.pow(f, 0.25);
      fogR += (sky[0] - fogR) * f; fogG += (sky[1] - fogG) * f; fogB += (sky[2] - fogB) * f;
      if (rain > 0) { const f4 = 1 - rain * 0.5, f10 = 1 - rain * 0.4; fogR *= f4; fogG *= f4; fogB *= f10; }
      if (thunder > 0) { const f11 = 1 - thunder * 0.5; fogR *= f11; fogG *= f11; fogB *= f11; }
    } else if (dimension === -1) {
      [fogR,fogG,fogB]=state.biomeFog||[.2,.03,.03];
    } else {
      fogR = 0.627 * 0.15; fogG = 0.5 * 0.15; fogB = 0.627 * 0.15;
    }
    let fogMode = 0, fogStart = renderDistBlocks * 0.75, fogEnd = renderDistBlocks, fogDensity = 0.1;
    if (state.underwater) {
      const water=waterFog(state,this.waterFogState,platform().now());this.waterFogState=water.transition;
      [fogR,fogG,fogB]=water.color;fogMode=3;fogDensity=water.density;
    }
    else if (state.inLava) { fogR = 0.6; fogG = 0.1; fogB = 0; fogMode = 0; fogStart=state.fireResistance?0:.25;fogEnd=state.fireResistance?3:1; }
    else if (state.inPowderSnow) { fogR = .623; fogG = .734; fogB = .785; fogMode = 0; fogStart = state.spectator ? -8 : 0; fogEnd = state.spectator ? renderDistBlocks * .5 : 2; }
    else if (dimension === -1) { fogStart = 0; fogEnd = renderDistBlocks * 0.5; }
    if(!state.underwater)this.waterFogState=null;
    if(state.darkness?.factor>0&&!state.spectator){fogMode=0;fogEnd=fogEnd+(15-fogEnd)*state.darkness.factor;fogStart=fogEnd*.75;}
    if (state.blindness) { fogMode = 0; fogStart = 0; fogEnd = 5; fogR *= 0.1; fogG *= 0.1; fogB *= 0.1; }
    // WorldProvider.getVoidFogYFactor: 1.0 on superflat worlds, 1/32 otherwise
    const voidFactor = (state.flatWorld ?? state.horizon === 0) ? 1 : 0.03125;
    if (dimension === 0 && (state.camPos[1] - (state.minY??0)) * voidFactor < 1) {
      let d1 = (state.camPos[1] - (state.minY??0)) * voidFactor;
      if (d1 < 1) { if (d1 < 0) d1 = 0; d1 *= d1; fogR *= d1; fogG *= d1; fogB *= d1; }
    }
    // FogRenderer.setupColor: water vision under water, otherwise night vision (not with Darkness)
    {
      const vision = state.underwater ? state.waterVision || 0 : state.darkness?.factor > 0 ? 0 : state.nightVision || 0;
      if (fogR !== 0 && fogG !== 0 && fogB !== 0 && vision > 0) { const k = Math.min(1 / fogR, 1 / fogG, 1 / fogB); fogR = fogR * (1 - vision) + fogR * k * vision; fogG = fogG * (1 - vision) + fogG * k * vision; fogB = fogB * (1 - vision) + fogB * k * vision; }
    }
    this.fog = { color: [fogR, fogG, fogB], start: fogStart, end: fogEnd, density: fogDensity, mode: fogMode };

    const env = this.env;
    env.endSkyVisible = dimension === 1;
    env.skyVisible = dimension === 0 && !state.underwater && !state.inLava;
    env.sky = sky;
    env.angle = angle;
    env.rain = rain;
    env.horizon = state.horizon !== undefined ? state.horizon : 63;
    env.camPos = state.camPos;
    env.sunrise = sunriseColors(angle);
    env.starBrightness = starBrightness(angle) * (1 - rain);
    const phase = Number((BigInt(Math.floor(worldTime)) / 24000n) % 8n);
    if (phase !== this.moonPhase) this._setMoonPhase(phase);
    env.cloudColor = cloudColor(angle, rain, thunder);
    // GameSettings.shouldRenderClouds: 0 off, 1 fast, 2 fancy (only with render distance >= 4)
    const cloudMode = state.clouds === true ? 2 : state.clouds === false ? 0 : (state.clouds | 0);
    env.cloudMode = this.renderDistance >= 4 ? cloudMode : 0;
    env.cloudsVisible = dimension === 0 && env.cloudMode > 0;
    if (env.cloudMode === 2) this._updateFancyClouds(state.camPos, partial);
    // Fast clouds follow the camera; UVs scroll with time
    if(env.cloudMode!==1)return;
    const size = renderDistBlocks * 4;
    const cam = state.camPos;
    const scrollX = (this.cloudTicks + partial) * 0.03;
    const u = (cam[0] + scrollX) / 12 / 256, v = cam[2] / 12 / 256, rep = size / 12 / 256;
    const h = size / 2;
    const cy = 128.33;
    const cv = (x, z, uu, vv) => [cam[0] + x, cy, cam[2] + z, uu, vv, 1, 1, 1, 1];
    const cd = new Float32Array(36);
    [cv(-h, -h, u - rep / 2, v - rep / 2), cv(-h, h, u - rep / 2, v + rep / 2), cv(h, h, u + rep / 2, v + rep / 2), cv(h, -h, u + rep / 2, v - rep / 2)].forEach((p, i) => cd.set(p, i * 9));
    this.device.updateMesh(this.cloudMesh, cd, { quads: true });
  }

  // RenderGlobal.renderCloudsFancy: 16x16 tiles of 8x8 cloud cells (12 blocks wide, 4 high) around the camera.
  // Tops/bottoms are whole textured tiles, sides are one strip per cell column; the cloud texture's alpha
  // cuts out the shapes. The mesh is rebuilt only when the camera crosses a cell or the cloud layer.
  _updateFancyClouds(cam, partial) {
    const d0 = this.cloudTicks + partial;
    const d1 = (cam[0] + d0 * 0.03) / 12, d2 = cam[2] / 12 + 0.33;
    const cellX = Math.floor(d1), cellZ = Math.floor(d2);
    const f3 = 128.33 - cam[1]; // cloud layer relative to the eye
    const band = f3 > 5 ? 1 : f3 <= -5 ? -1 : 0;
    const key = cellX + ',' + cellZ + ',' + band;
    let fc = this.fancyClouds;
    if (!fc || fc.key !== key) {
      const f4 = 1 / 256, f17 = (((cellX % 256) + 256) % 256) * f4, f18 = (((cellZ % 256) + 256) % 256) * f4;
      const quads = [];
      const q = (pts, c) => quads.push(pts.map((p) => [p[0] * 12, p[1], p[2] * 12, p[3], p[4], c, c, c, 1]));
      const E = 9.765625e-4;
      for (let i1 = -7; i1 <= 8; i1++) for (let j1 = -7; j1 <= 8; j1++) {
        const fx = i1 * 8, fz = j1 * 8;
        const U = (x) => (fx + x) * f4 + f17, V = (z) => (fz + z) * f4 + f18;
        if (band >= 0) q([[fx, 0, fz + 8, U(0), V(8)], [fx + 8, 0, fz + 8, U(8), V(8)], [fx + 8, 0, fz, U(8), V(0)], [fx, 0, fz, U(0), V(0)]], 0.7);
        if (band <= 0) q([[fx, 4 - E, fz + 8, U(0), V(8)], [fx + 8, 4 - E, fz + 8, U(8), V(8)], [fx + 8, 4 - E, fz, U(8), V(0)], [fx, 4 - E, fz, U(0), V(0)]], 1);
        for (let k = 0; k < 8; k++) {
          if (i1 > -1) q([[fx + k, 0, fz + 8, U(k + 0.5), V(8)], [fx + k, 4, fz + 8, U(k + 0.5), V(8)], [fx + k, 4, fz, U(k + 0.5), V(0)], [fx + k, 0, fz, U(k + 0.5), V(0)]], 0.9);
          if (i1 <= 1) q([[fx + k + 1 - E, 0, fz + 8, U(k + 0.5), V(8)], [fx + k + 1 - E, 4, fz + 8, U(k + 0.5), V(8)], [fx + k + 1 - E, 4, fz, U(k + 0.5), V(0)], [fx + k + 1 - E, 0, fz, U(k + 0.5), V(0)]], 0.9);
          if (j1 > -1) q([[fx, 4, fz + k, U(0), V(k + 0.5)], [fx + 8, 4, fz + k, U(8), V(k + 0.5)], [fx + 8, 0, fz + k, U(8), V(k + 0.5)], [fx, 0, fz + k, U(0), V(k + 0.5)]], 0.8);
          if (j1 <= 1) q([[fx, 4, fz + k + 1 - E, U(0), V(k + 0.5)], [fx + 8, 4, fz + k + 1 - E, U(8), V(k + 0.5)], [fx + 8, 0, fz + k + 1 - E, U(8), V(k + 0.5)], [fx, 0, fz + k + 1 - E, U(0), V(k + 0.5)]], 0.8);
        }
      }
      if (fc) this.device.destroyMesh(fc.mesh);
      fc = this.fancyClouds = { key, mesh: colorMesh(this.device, quads), model: mat4.create() };
    }
    // world position: cell grid anchored at cellX/cellZ, sliding with the cloud drift
    mat4.identity(fc.model);
    mat4.translate(fc.model, fc.model, cellX * 12 - d0 * 0.03, 128.33, (cellZ - 0.33) * 12);
  }

  _setMoonPhase(phase) {
    this.moonPhase = phase;
    const i = phase % 4, j = Math.floor(phase / 4) % 2;
    const u0 = i / 4, u1 = (i + 1) / 4, v0 = j / 2, v1 = (j + 1) / 2;
    const s = 20, y = -100;
    const v = (x, z, uu, vv) => [x, y, z, uu, vv, 1, 1, 1, 1];
    const data = new Float32Array(36);
    [v(-s, -s, u1, v1), v(-s, s, u1, v0), v(s, s, u0, v0), v(s, -s, u0, v1)].forEach((p, k) => data.set(p, k * 9));
    this.device.updateMesh(this.moonMesh, data, { quads: true });
  }

  // pre: optional view-space transform applied before orienting the camera (vanilla's hurt shake / view
  // bobbing, which are GL ops issued before orientCamera)
  setCamera(x, y, z, yawDeg, pitchDeg, rollDeg, fov, pre = null, projectionWarp = null) {
    this.camPos = [x, y, z];
    this.camYaw = yawDeg; this.camPitch = pitchDeg; // Camera.getYRot / getXRot (display billboards)
    this.fov = fov;
    this.aspect = platform().width / platform().height;
    // view = Rz(-roll) * Rx(pitch) * Ry(yaw - 180) * T(-pos)
    const r = pre ? mat4.copy(mat4.create(), pre) : mat4.create();
    if (rollDeg) mat4.rotateZ(r, r, -rollDeg * D2R);
    mat4.rotateX(r, r, pitchDeg * D2R);
    mat4.rotateY(r, r, (yawDeg - 180) * D2R);
    this.skyView.set(r);
    this.camRot = mat4.invert(this.camRot || mat4.create(), r);
    mat4.translate(this.view, r, -x, -y, -z);
    const far = Math.max(256, this.renderDistance * 16 * 2);
    mat4.perspective(this.proj, fov * D2R, this.aspect, 0.05, far);
    mat4.perspective(this.skyProj, fov * D2R, this.aspect, 0.05, 1000);
    if(projectionWarp){mat4.multiply(this.proj,this.proj,projectionWarp);mat4.multiply(this.skyProj,this.skyProj,projectionWarp);}
    mat4.multiply(this.viewProj, this.proj, this.view);
    this.frustum = frustumPlanes(this.viewProj);
  }

  // ---------------------------------------------------------------- drawing

  _globals(view, proj) {
    const f = this.fog;
    this.device.setGlobals({ view, proj, fogColor: f.color, fogStart: f.start, fogEnd: f.end, fogDensity: f.density, fogMode: f.mode, lightmap: this.lightmap,dynamicLights:this.dynamicLights||EMPTY_DYNAMIC_LIGHTS });
  }

  _drawSky() {
    const d = this.device;
    const env = this.env;
    if (env.endSkyVisible) {
      const texture = this.assets.texture('environment/end_sky.png', { wrap: 'repeat' });
      if (texture) {
        this._globals(this.skyView, this.skyProj);
        d.draw({ mesh: this.endSky, pipeline: 'color', textures: [texture],
          params: colorParams(40 / 255, 40 / 255, 40 / 255, 1), model: mat4.create(),
          state: { blend: 'none', depthTest: false, depthWrite: false } });
      }
      return;
    }
    if (!env.skyVisible) return;
    this._globals(this.skyView, this.skyProj);
    const sky = env.sky;
    const noDepth = { blend: 'none', depthTest: false, depthWrite: false };
    const m = mat4.create();
    mat4.translate(m, m, 0, 16, 0);
    d.draw({ mesh: this.skyPlane, pipeline: 'color', params: colorParams(sky[0], sky[1], sky[2], 1, 0, 1), model: m, state: noDepth });
    const vm = mat4.translate(mat4.create(), mat4.create(), 0, env.horizon - env.camPos[1], 0);
    d.draw({ mesh: this.voidPlane, pipeline: 'color', params: colorParams(sky[0] * 0.2 + 0.04, sky[1] * 0.2 + 0.04, sky[2] * 0.6 + 0.1, 1, 0, 1), model: vm, state: noDepth });
    if (env.sunrise) {
      const sr = env.sunrise;
      // vanilla: rotate X 90, rotate Z (sin(angle) < 0 ? 180 : 0), rotate Z 90
      const fm = mat4.create();
      mat4.rotateX(fm, fm, Math.PI / 2);
      mat4.rotateZ(fm, fm, Math.sin(env.angle * Math.PI * 2) < 0 ? Math.PI : 0);
      mat4.rotateZ(fm, fm, Math.PI / 2);
      d.draw({ mesh: this.sunriseMesh, pipeline: 'color', params: colorParams(sr[0], sr[1], sr[2], sr[3]), model: fm, state: { blend: 'alpha', depthTest: false, depthWrite: false } });
    }
    const cm = mat4.create();
    mat4.rotateZ(cm, cm, env.angle * Math.PI * 2);
    const alpha = 1 - env.rain;
    const add = { blend: 'add', depthTest: false, depthWrite: false };
    if (env.starBrightness > 0) d.draw({ mesh: this.starMesh, pipeline: 'color', params: colorParams(1, 1, 1, env.starBrightness), model: cm, state: { blend: 'alpha', depthTest: false, depthWrite: false } });
    const sunT = this.assets.texture('environment/sun.png');
    const moonT = this.assets.texture('environment/moon_phases.png');
    if (sunT) d.draw({ mesh: this.sunMesh, pipeline: 'color', textures: [sunT], params: colorParams(alpha, alpha, alpha, alpha), model: cm, state: add });
    if (moonT) d.draw({ mesh: this.moonMesh, pipeline: 'color', textures: [moonT], params: colorParams(alpha, alpha, alpha, alpha), model: cm, state: add });
  }

  // Frustum + occlusion culling (graph walk from the camera section). Call after setCamera.
  invalidateVisibility(){this.visibilityRevision++;this.visibilityCache.invalidate();}

  cull() {
    const c = this.camPos;
    const f = this.fog;
    const fogEnd = f.mode === 0 ? f.end : f.mode === 1 ? 4.6 / Math.max(0.001, f.density) : f.mode === 3 ? Math.sqrt(4.6) / Math.max(0.001,f.density) : Infinity; // exp fog: 99% at 4.6/density
    const opaque=this.opaqueAt(c[0],c[1],c[2]),bounds=this.verticalBounds||{};
    const inputs=[...c,...this.frustum.flat(),this.renderDistance,opaque?1:0,this.culler.enabled?1:0,fogEnd,bounds.minSection??0,bounds.sectionCount??16,this.columnRevision?.()??0];
    this.visibleList=this.visibilityCache.get(inputs,this.visibilityRevision,()=>{const list=this.culler.update(this.sections,this.frustum,c,this.renderDistance,this.columnLoaded,opaque,this.culler.enabled?fogEnd:Infinity,this.verticalBounds,this.columnRevision?.());for(const section of list){const dx=section.cx*16+8-c[0],dy=section.sy*16+8-c[1],dz=section.cz*16+8-c[2];section.dist=dx*dx+dy*dy+dz*dz;}list.sort((a,b)=>a.dist-b.dist);return list;});
    return this.visibleList;
  }

  // Can anything at this point be seen? (frustum + occlusion, for entities and block entities)
  boxVisible(x0, y0, z0, x1, y1, z1) {
    if (!aabbInFrustum(this.frustum, x0, y0, z0, x1, y1, z1)) return false;
    const c = this.culler;
    return c.isVisible(x0, y0, z0) || c.isVisible(x1, y1, z1) || c.isVisible((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  }

  // Draw the world. hand: { draw(device) } optional, run after clearing depth with its own camera. post: a PostChain
  // (post.js) to draw into instead of the screen; the caller runs it afterwards
  render(hand, post = null) {
    const d = this.device;
    // Profiler sections per pass (no-ops unless the F3 pie chart or MicroProfiler is on)
    const P = this.profiler || NO_PROFILER;
    P.start('sky');
    d.beginFrame(this.fog.color);
    if (post) post.begin(this.fog.color);
    const fabulous=this.fabulousEnabled?(this.fabulous||=new Fabulous(d)):null;
    if(!fabulous&&this.fabulous){this.fabulous.destroy();this.fabulous=null;}
    if(fabulous)fabulous.begin(this.fog.color);
    this._drawSky();
    P.endStart('terrain');
    d.clearDepth();
    this._globals(this.view, this.proj);
    const atlas = [this.atlasTexture];
    // Visible sections, sorted near to far
    const cx = this.camPos[0], cy = this.camPos[1], cz = this.camPos[2];
    const vis = this.visibleList || this.cull();
    this.visibleList = null;
    this.visibleSections = vis.length;
    const solidState = SOLID_STATE;
    P.start('solid');
    this._drawLayer(d, vis, 'solid', P_SOLID, P_SOLID_LOD, solidState, atlas, false);
    const cutState = SOLID_STATE;
    P.endStart('cutout');
    // LevelRenderer: solid, cutoutMipped, cutout
    this._drawLayer(d, vis, 'cutoutMipped', P_CUTOUT_MIPPED, P_CUTOUT_MIPPED_LOD, cutState, atlas, false);
    this._drawLayer(d, vis, 'cutout', P_CUTOUT, P_CUTOUT_LOD, cutState, atlas, false);
    P.end();
    P.endStart('entities');
    // Entities + tile entities
    if (this.drawEntities) this.drawEntities(fabulous?fabulous.entityDevice:d, this.camRot);
    else drawTree(d, this.entityRoot, { camRot: this.camRot });
    // Selection outline + break progress
    P.endStart('outline');
    // RenderType.lines with VIEW_OFFSET_Z_LAYERING: shape edges scaled 0.99975 toward the camera, rebuilt as it moves
    if (this._outlineLines && this.outlineBox) {
      const c = this.camPos, k = c.join(',');
      if (k !== this._outlineCam) {
        this._outlineCam = k;
        const data = new Float32Array(this._outlineLines.length * 2 * 9);let o = 0;
        for (const l of this._outlineLines) for (const j of [0, 3]) { data.set([c[0] + (l[j] - c[0]) * 0.99975, c[1] + (l[j + 1] - c[1]) * 0.99975, c[2] + (l[j + 2] - c[2]) * 0.99975, 0, 0, 0, 0, 0, 0.4], o); o += 9; }
        this.device.updateMesh(this.outlineMesh, data);
      }
    }
    if (this.outlineBox) d.draw({ mesh: this.outlineMesh, pipeline: 'color', params: P_WHITE, primitive: 'lines', state: { blend: 'alpha', depthWrite: false } });
    for (const breaking of this.breakStates || []) {
      const t = this.assets.texture(breaking.tex,{wrap:'repeat'});
      if (t) {
        // RenderGlobal.preRenderDamagedBlocks: blendFunc(DST_COLOR, SRC_COLOR), alpha test 0.1
        // Native RenderType.crumbling disables lightmaps and diffuse lighting.
        colorParams(1,1,1,1,.1,0,P_BREAK);
        d.draw({ mesh: breaking.mesh, pipeline: 'color', textures: [t], params: P_BREAK, model: breaking.model, state: { blend: 'multiply', depthWrite: false, polygonOffset: true } });
      }
    }
    P.end();
    const extras = this._sortedExtras();
    for (const e of extras) if ((e.order || 0) < 10) { P.start(e.profileName || 'extra'); e(d); P.end(); }
    P.start('translucent');
    post?.captureOpaque?.(this.proj,this.env.skyColor||this.fog.color.slice(0,3));
    if(fabulous){fabulous.prepare();d.setRenderTarget(fabulous.targets.translucent);}
    // Translucent terrain, far to near
    const transState = TRANSLUCENT_STATE;
    this._drawLayer(d, vis, 'translucent', P_TRANSLUCENT, P_TRANSLUCENT_LOD, transState, atlas, true);
    // RenderType.tripwire targets weather in Fabulous and main otherwise.
    P.endStart('tripwire');
    if(fabulous)d.setRenderTarget(fabulous.targets.weather);
    this._drawLayer(d, vis, 'tripwire', P_TRIPWIRE, P_TRIPWIRE, transState, atlas, true);
    P.endStart('clouds');
    if(fabulous)d.setRenderTarget(fabulous.targets.clouds);
    // Clouds
    if (this.env.cloudsVisible) {
      const ct = this.assets.texture('environment/clouds.png', { wrap: 'repeat' });
      const cc = this.env.cloudColor;
      if (ct && this.env.cloudMode === 2 && this.fancyClouds) {
        // two passes like vanilla: depth only, then colour where the clouds are frontmost
        const fc = this.fancyClouds, p = colorParams(cc[0], cc[1], cc[2], 0.8, 0.1, 1);
        d.draw({ mesh: fc.mesh, pipeline: 'color', textures: [ct], params: p, model: fc.model, state: { blend: 'none', colorWrite: false, cull: false } });
        d.draw({ mesh: fc.mesh, pipeline: 'color', textures: [ct], params: p, model: fc.model, state: { blend: 'alpha', depthWrite: false, cull: false } });
      } else if (ct) d.draw({ mesh: this.cloudMesh, pipeline: 'color', textures: [ct], params: colorParams(cc[0], cc[1], cc[2], 0.8, 0.004, 1), state: { blend: 'alpha', depthWrite: !!fabulous } });
    }
    P.end();
    for (const e of extras) if ((e.order || 0) >= 10 && (e.order||0)<20) {
      P.start(e.profileName || 'extra');
      if(fabulous)fabulous.layer(e.order===11?'particles':e.order===12?'weather':'main',e,true);else e(d);
      P.end();
    }
    if(fabulous)d.setRenderTarget(fabulous.targets.main);
    for(const e of extras)if((e.order||0)>=20){P.start(e.profileName||'extra');e(d);P.end();}
    P.start('composite');
    if(fabulous)fabulous.finish();
    post?.captureDepth?.(fabulous?.targets.translucent);
    P.endStart('hand');
    // EntityRenderer.renderWorldPass: clear depth, renderHand, then renderWorldDirections
    if (hand || this.afterHand.some((f) => f.active && f.active())) {
      d.clearDepth();
      if (hand) hand.draw(d);
      for (const f of this.afterHand) if (!f.active || f.active()) f(d);
    }
    P.end();
  }

  // One terrain layer over the visible sections (near to far, or far to near for blended layers)
  _drawLayer(d, vis, layer, params, lodParams, state, atlas, reverse) {
    if (d.drawSections) { d.drawSections(vis, layer, params, lodParams, state, atlas, reverse); return; }
    for (let k = 0, n = vis.length; k < n; k++) {
      const s = vis[reverse ? n - 1 - k : k], m = s[layer];
      if (m) d.draw({ mesh: m, pipeline: 'terrain', textures: atlas, params: s.lod ? lodParams : params, model: s.model, state });
    }
  }

  // extraDraws sorted by order; re-sorted only when the list changes
  _sortedExtras() {
    const list = this.extraDraws, c = this._extrasCache;
    if (c && c.length === list.length && c.source === list && list.every((e, i) => c.input[i] === e)) return c.sorted;
    const sorted = [...list].sort((a, b) => (a.order || 0) - (b.order || 0));
    this._extrasCache = { source: list, length: list.length, input: list.slice(), sorted };
    return sorted;
  }

  // Native 1.14 CubeMap/PanoramaRenderer: full-resolution cube, four jitter
  // passes, 85-degree FOV. No legacy 256px framebuffer or blur chain.
  renderPanorama(timeMs,speed=1) {
    const d=this.device;
    if(!this.panoMeshes){
      const corners=[
        [[-1,-1,1],[-1,1,1],[1,1,1],[1,-1,1]],
        [[1,-1,1],[1,1,1],[1,1,-1],[1,-1,-1]],
        [[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,-1]],
        [[-1,-1,-1],[-1,1,-1],[-1,1,1],[-1,-1,1]],
        [[-1,-1,-1],[-1,-1,1],[1,-1,1],[1,-1,-1]],
        [[-1,1,1],[-1,1,-1],[1,1,-1],[1,1,1]],
      ],uv=[[0,0],[0,1],[1,1],[1,0]];
      this.panoMeshes=corners.map(c=>colorMesh(d,[c.map((p,i)=>[...p,...uv[i],1,1,1,1])]));
    }
    this.panoStart ??= timeMs;
    const delta=Math.max(0,(timeMs-(this.panoLast??timeMs))/50);this.panoLast=timeMs;
    this.panoYaw=((this.panoYaw??0)+(delta>7?.5:delta)*speed*.1)%360;
    const pitch=10,yaw=-this.panoYaw;
    this.aspect=platform().width/platform().height;
    const proj=mat4.perspective(mat4.create(),85*D2R,this.aspect,.05,10);
    const textures=Array.from({length:6},(_,i)=>this.assets.texture('gui/title/background/panorama_'+i+'.png',{filter:'linear'}));
    d.beginFrame([0,0,0]);
    const state={blend:'alpha',depthTest:false,depthWrite:false,cull:false},passes=platform().potato?1:4;
    for(let pass=0;pass<passes;pass++){
      const view=mat4.create();mat4.rotateX(view,view,180*D2R);
      mat4.translate(view,view,((pass%2)/2-.5)/256,(Math.floor(pass/2)/2-.5)/256,0);
      mat4.rotateX(view,view,pitch*D2R);mat4.rotateY(view,view,yaw*D2R);
      d.setGlobals({view,proj,fogMode:2});
      const params=colorParams(1,1,1,Math.floor(255/(pass+1))/255);
      for(let face=0;face<6;face++)if(textures[face])d.draw({mesh:this.panoMeshes[face],pipeline:'color',textures:[textures[face]],params,state});
    }
  }

  // Plain clear (menus without panorama)
  renderBlank() { this.device.beginFrame([0, 0, 0]); }
}
