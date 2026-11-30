// Section mesher: turns 16^3 block sections into vertex buffers. Runs inside a worker.
// Vertex layout (10 floats): x y z u v r g b sky block
import { nativeModelOffset, blocks, DIR_OFFSETS } from '../world/blocks.js';
import { NATIVE_AO } from './ao-1.8.9.js';

// Native per-block AO inputs by block id: [isTranslucent, getAmbientOcclusionLightValue, getLightValue]
let AO_IDS = null;
const aoOf = (id) => {
  if (!AO_IDS || AO_IDS.length !== blocks.length) AO_IDS = blocks.map((b) => (b && NATIVE_AO[b.name]) || [0, 1, 0]);
  return AO_IDS[id] || [0, 1, 0];
};
import { resolveState } from '../world/blockstates.js';
import { grassColor, foliageColor, waterColor } from '../world/biomes.js';
import { computeVisibility } from './visgraph.js';

export const BYTES_PER_VERTEX = 20;

// Block.EnumOffsetType: 1 = XZ (BlockFlower), 2 = XYZ (BlockTallGrass)
const OFFSET_TYPES = { yellow_flower: 1, red_flower: 1, tallgrass: 2 };

// MathHelper.getPositionRandom, low 32 bits (every caller only uses bits 16 - 31, and the low half of a long product
// depends only on the low halves, so int maths gives the same bits as the 64-bit original)
function positionRandom(x, y, z) {
  const i = Math.imul(x, 3129871) ^ Math.imul(z, 116129781) ^ y;
  return (Math.imul(Math.imul(i, i), 42317861) + Math.imul(i, 11)) | 0;
}
const FACE_SHADE = [0.5, 1.0, 0.8, 0.8, 0.6, 0.6];

// Packed vertex buffer (gfx FORMAT.terrain): pos unorm16 x4, uv unorm16 x2, colour unorm8 x4, light unorm8 x2 (+2 pad)
class VBuf {
  constructor() { this._alloc(1024); this.n = 0; }
  _alloc(verts) {
    const buf = new ArrayBuffer(verts * BYTES_PER_VERTEX);
    if (this.u8) new Uint8Array(buf).set(this.u8);
    this.u16 = new Uint16Array(buf);
    this.u8 = new Uint8Array(buf);
    this.cap = verts;
  }
  push10(x, y, z, u, v, r, g, b, sky, blk, animation = 0) {
    if (this.n >= this.cap) this._alloc(this.cap * 2);
    const w = this.n * 10, by = this.n * 20, U = this.u16, B = this.u8;
    U[w] = (x + 8) * 2048 + 0.5; U[w + 1] = (y + 8) * 2048 + 0.5; U[w + 2] = (z + 8) * 2048 + 0.5; U[w + 3] = animation;
    U[w + 4] = u * 65535 + 0.5; U[w + 5] = v * 65535 + 0.5;
    B[by + 12] = (r > 1 ? 1 : r) * 255 + 0.5; B[by + 13] = (g > 1 ? 1 : g) * 255 + 0.5; B[by + 14] = (b > 1 ? 1 : b) * 255 + 0.5; B[by + 15] = 255;
    B[by + 16] = sky * 17 + 0.5; B[by + 17] = blk * 17 + 0.5;
    this.n++;
  }
  result() { return this.u8.slice(0, this.n * BYTES_PER_VERTEX); }
  reset() { this.n = 0; return this; }
}

// Tangent axes per face direction for AO sampling: [e1, e2]
const AO_AXES = [
  [[1, 0, 0], [0, 0, 1]], // down
  [[1, 0, 0], [0, 0, 1]], // up
  [[1, 0, 0], [0, 1, 0]], // north
  [[1, 0, 0], [0, 1, 0]], // south
  [[0, 0, 1], [0, 1, 0]], // west
  [[0, 0, 1], [0, 1, 0]], // east
];

// Small plants left out of far (LOD) sections
// Per block id flags for the hot face test (computed once): 1 leaves, 2 hides faces against the same state
// (glass, ice, slime, portal), 4 stained glass
let FACE_FLAGS = null;
export function faceFlags() {
  if (FACE_FLAGS && FACE_FLAGS.length === blocks.length) return FACE_FLAGS;
  FACE_FLAGS = new Uint8Array(blocks.length);
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (!b) continue;
    const n = b.name;
    let f = 0;
    if (n === 'leaves' || n === 'leaves2') f |= 1;
    if (n === 'glass' || n === 'stained_glass' || n === 'ice' || n === 'slime' || n === 'portal') f |= 2;
    if (n === 'stained_glass') f |= 4;
    FACE_FLAGS[i] = f;
  }
  return FACE_FLAGS;
}

const LOD_SKIP = new Set(['tallgrass', 'double_plant', 'yellow_flower', 'red_flower', 'deadbush', 'brown_mushroom', 'red_mushroom', 'waterlily', 'web']);

const ZERO_OFFSET=Object.freeze([0,0,0]);
// Shared with damage rendering so plants keep the same per-position model offsets.
export function blockModelOffset(name,x,y,z) {
  const native=nativeModelOffset(name,x,y,z);if(native)return native;
  const type=OFFSET_TYPES[name];if(!type)return ZERO_OFFSET;
  const r=positionRandom(x,y,z);
  return [(((r>>>16)&15)/15-.5)*.5,type===2?(((r>>>20)&15)/15-1)*.2:0,(((r>>>24)&15)/15-.5)*.5];
}

export class Mesher {
  constructor(world, store) {
    const water=blocks.find(b=>b&&b.isWater);this.waterVisualState=water?.defaultState??((water?.id||0)<<4);
    this.world = world; // { getState(x,y,z), getLight(x,y,z) -> sky<<4|block, getBiome(x,z) }
    this.store = store;
    this.cache = new Map(); // resolved model per (file|props) key
    this.atlas = store.atlas;
    this.waterStill = this.atlas.uv('blocks/water_still');
    this.waterFlow = this.atlas.uv('blocks/water_flow');
    this.lavaStill = this.atlas.uv('blocks/lava_still');
    this.lavaFlow = this.atlas.uv('blocks/lava_flow');
    this.options = { fancy: true, smooth: 2, alt: true };
    this.stateModels = new Map(); // state -> model, for states whose model ignores neighbours
    this.dynamicStates = new Set(); // states whose resolution reads neighbouring blocks
    this._reads = 0;
    this._countingGet = (a, b, c) => { this._reads++; return this.world.getState(a, b, c); };
    this._neighbors = new Int32Array(6);
    this._visible = new Uint8Array(6);
    this._corners = [];
    for (let i = 0; i < 12; i++) this._corners.push([new Float32Array(3), new Float32Array(3), new Float32Array(3), new Float32Array(3)]);
    this._cornerValid = new Uint8Array(12);
    this._tintCache = [];
  }

  isLeaves(b) { return b.name === 'leaves' || b.name === 'leaves2'; }

  getModel(state, x, y, z) {
    const w = this.world;
    const hasTp = w.tileProps && w.tileProps.size && w.tileProps.has(x + ',' + y + ',' + z);
    if (!hasTp) {
      const cached = this.stateModels.get(state);
      if (cached !== undefined) return this._pick(cached, x, y, z);
    }
    this._reads = 0;
    const rs = resolveState(state, this._countingGet, x, y, z);
    const staticState = this._reads === 0 && !hasTp;
    if (!rs) { if (staticState) this.stateModels.set(state, null); return null; }
    const tp = hasTp && w.tileProps.get(x + ',' + y + ',' + z);
    if (tp) rs.props = { ...rs.props, ...tp };
    let key = rs.file + '|' + (rs.variant || '');
    for (const k in rs.props) key += k + '=' + rs.props[k] + ',';
    let m = this.cache.get(key);
    if (m === undefined) {
      const bs = this.store.blockstates[rs.file];
      if (!bs) { m = null; } else {
        const variants = bs.variants && this.store.findVariant(rs.file, rs.props, rs.variant);
        if (Array.isArray(variants)) {
          m = { multi: variants.map((v, i) => this.store.bakeVariant(rs.file, rs.props, rs.variant, i)), weights: variants.map((v) => v.weight || 1) };
        } else {
          m = this.store.bakeVariant(rs.file, rs.props, rs.variant, 0);
        }
      }
      this.cache.set(key, m);
    }
    if (staticState) this.stateModels.set(state, m);
    return this._pick(m, x, y, z);
  }

  _pick(m, x, y, z) {
    if (m && m.multi) {
      if (this.options.alt === false) return m.multi[0]; // Alternate Blocks: OFF
      // WeightedBakedModel: Math.abs((int) MathHelper.getPositionRandom(pos) >> 16) % totalWeight
      const total = m.weights.reduce((a, b) => a + b, 0);
      let r = Math.abs(positionRandom(x, y, z) >> 16) % total;
      for (let i = 0; i < m.multi.length; i++) { r -= m.weights[i]; if (r < 0) return m.multi[i]; }
      return m.multi[0];
    }
    return m;
  }

  tintFor(state, tint, x, y, z) {
    if (tint < 0) return 0xffffff;
    const b = blocks[state >> 4];
    const n = b.name;
    const meta = state & 15;
    switch (n) {
      case 'grass': case 'tallgrass': case 'reeds': case 'double_plant':
        return this.biomeBlend(x, y, z, grassColor);
      case 'leaves': {
        const t = meta & 3;
        if (t === 1) return 0x619961;
        if (t === 2) return 0x80a755;
        return this.biomeBlend(x, y, z, foliageColor);
      }
      case 'leaves2': case 'vine':
        return this.biomeBlend(x, y, z, foliageColor);
      case 'waterlily': return 0x208030;
      case 'pumpkin_stem': case 'melon_stem': {
        const age = meta & 7;
        return ((age * 32) << 16) | ((255 - age * 8) << 8) | (age * 4);
      }
      case 'redstone_wire': {
        const f = meta / 15;
        let r = f * 0.6 + 0.4;
        if (meta === 0) r = 0.3;
        const g = Math.max(0, f * f * 0.7 - 0.5);
        const bl = Math.max(0, f * f * 0.6 - 0.7);
        return ((r * 255) << 16) | ((g * 255) << 8) | (bl * 255);
      }
      default: return 0xffffff;
    }
  }

  biomeBlend(x, y, z, fn) {
    let r = 0, g = 0, b = 0;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const c = fn(this.world.getBiome(x + dx, z + dz), y, x + dx, z + dz);
        r += (c >> 16) & 255; g += (c >> 8) & 255; b += c & 255;
      }
    }
    return (((r / 9) | 0) << 16) | (((g / 9) | 0) << 8) | ((b / 9) | 0);
  }

  // Combined light used for AO sampling: returns [sky, block] or null if position is opaque
  lightAt(x, y, z) {
    const s = this.world.getState(x, y, z);
    const b = blocks[s >> 4];
    if (b && b.opaque) return null;
    const l = this.world.getLight(x, y, z);
    if (b && b.useNeighborBrightness) {
      // Slabs/stairs: take the brightest neighbour
      let best = l;
      for (const o of DIR_OFFSETS) {
        const nl = this.world.getLight(x + o[0], y + o[1], z + o[2]);
        if ((nl >> 4) > (best >> 4)) best = (nl & 0xf0) | (best & 15);
        if ((nl & 15) > (best & 15)) best = (best & 0xf0) | (nl & 15);
      }
      return best;
    }
    return l;
  }

  aoValue(x, y, z) {
    const b = blocks[this.world.getState(x, y, z) >> 4];
    return b ? b.aoLight : 1;
  }

  isTranslucentForAO(x, y, z) {
    const b = blocks[this.world.getState(x, y, z) >> 4];
    return !b || !b.opaque;
  }

  // Block.getMixedBrightnessForBlock (1.8.9): the block at the position's light value raises its block light,
  // slabs/stairs/farmland read their brightest neighbour per channel (ChunkCache.getLightForExt), and a slab that
  // comes out 0 reads the block below. Packed as sky << 4 | block.
  mixedLight(x, y, z) {
    const st = this.world.getState(x, y, z), id = st >> 4, b = blocks[id];
    let l = b && b.useNeighborBrightness ? this.lightAt(x, y, z) : this.world.getLight(x, y, z);
    const e = aoOf(id)[2];
    if ((l & 15) < e) l = (l & 0xf0) | e;
    if (l === 0 && b && /(^|_)slab2?$/.test(b.name)) {
      const below = this.world.getState(x, y - 1, z) >> 4, eb = aoOf(below)[2];
      let lb = blocks[below]?.useNeighborBrightness ? this.lightAt(x, y - 1, z) : this.world.getLight(x, y - 1, z);
      if ((lb & 15) < eb) lb = (lb & 0xf0) | eb;
      return lb;
    }
    return l;
  }

  // BlockModelRenderer.AmbientOcclusionFace.updateVertexBrightness (1.8.9). (px,py,pz) is the sampled layer (the block
  // in front when the face is flush with the block edge); a side lets its diagonal through when the block in front
  // of it isTranslucent; the centre takes the light in front when flush or when that block is not an opaque cube.
  // Per-build cache of each slice cell's AO inputs (shade, mixed light, translucent, opaque), filled once per section
  // instead of re-resolving blocks for every face corner; worlds without slice bounds read directly
  _aoCells(w) {
    if (!Number.isInteger(w.ox) || !Number.isInteger(w.oy) || !Number.isInteger(w.oz)) return null;
    const n = 20, len = n * n * n;
    let c = this._aoCache;
    if (!c) c = this._aoCache = { n, shade: new Float32Array(len), light: new Uint8Array(len), open: new Uint8Array(len), opaque: new Uint8Array(len) };
    c.ox = w.ox; c.oy = w.oy; c.oz = w.oz;
    let i = 0;
    for (let ly = 0; ly < n; ly++) for (let lz = 0; lz < n; lz++) for (let lx = 0; lx < n; lx++, i++) {
      const x = w.ox + lx, y = w.oy + ly, z = w.oz + lz, st = w.getState(x, y, z), a = aoOf(st >> 4), b = blocks[st >> 4];
      c.shade[i] = a[1]; c.open[i] = a[0] === 1 ? 1 : 0; c.opaque[i] = b && b.opaque ? 1 : 0;
      c.light[i] = this.mixedLight(x, y, z);
    }
    return c;
  }
  _cellIndex(C, cx, cy, cz) {
    const lx = cx - C.ox, ly = cy - C.oy, lz = cz - C.oz, n = C.n;
    return lx < 0 || ly < 0 || lz < 0 || lx >= n || ly >= n || lz >= n ? -1 : (ly * n + lz) * n + lx;
  }

  faceCorners(px, py, pz, dir, out, x = px, y = py, z = pz, flush = true) {
    const C = this._cells;
    if (C) return this._faceCornersCached(C, px, py, pz, dir, out, x, y, z, flush);
    const [e1, e2] = AO_AXES[dir], d = DIR_OFFSETS[dir];
    const w = this.world;
    const shadeAt = (sx, sy, sz) => aoOf(w.getState(sx, sy, sz) >> 4)[1];
    const lets = (sx, sy, sz) => aoOf(w.getState(sx + d[0], sy + d[1], sz + d[2]) >> 4)[0] === 1;
    const front = blocks[w.getState(x + d[0], y + d[1], z + d[2]) >> 4];
    const center = flush || !(front && front.opaque) ? this.mixedLight(x + d[0], y + d[1], z + d[2]) : this.mixedLight(x, y, z);
    const cAO = flush ? shadeAt(px, py, pz) : shadeAt(x, y, z);
    const cSky = center >> 4, cBlk = center & 15;
    for (let k = 0; k < 4; k++) {
      const s1 = k === 0 || k === 3 ? -1 : 1; // along e1
      const s2 = k < 2 ? -1 : 1; // along e2
      const ax = px + e1[0] * s1, ay = py + e1[1] * s1, az = pz + e1[2] * s1;
      const bx = px + e2[0] * s2, by = py + e2[1] * s2, bz = pz + e2[2] * s2;
      const aoA = shadeAt(ax, ay, az), aoB = shadeAt(bx, by, bz);
      const lA = this.mixedLight(ax, ay, az), lB = this.mixedLight(bx, by, bz);
      let aoC, lC;
      if (lets(ax, ay, az) || lets(bx, by, bz)) { const cx = ax + e2[0] * s2, cy = ay + e2[1] * s2, cz = az + e2[2] * s2; aoC = shadeAt(cx, cy, cz); lC = this.mixedLight(cx, cy, cz); }
      else { aoC = aoA; lC = lA; }
      const c = out[k];
      c[0] = (aoA + aoB + aoC + cAO) * 0.25;
      // getAoBrightness: zero entries take the centre's
      c[1] = ((lA === 0 ? cSky : lA >> 4) + (lB === 0 ? cSky : lB >> 4) + (lC === 0 ? cSky : lC >> 4) + cSky) / 4;
      c[2] = ((lA === 0 ? cBlk : lA & 15) + (lB === 0 ? cBlk : lB & 15) + (lC === 0 ? cBlk : lC & 15) + cBlk) / 4;
    }
    return out;
  }

  // faceCorners over the per-build cell cache (same rules)
  _faceCornersCached(C, px, py, pz, dir, out, x, y, z, flush) {
    const A = AO_AXES[dir], e1 = A[0], e2 = A[1], d = DIR_OFFSETS[dir], dx = d[0], dy = d[1], dz = d[2];
    const L = (i, cx, cy, cz) => (i < 0 ? this.mixedLight(cx, cy, cz) : C.light[i]);
    const iF = this._cellIndex(C, x + dx, y + dy, z + dz), frontOpaque = iF < 0 ? !!blocks[this.world.getState(x + dx, y + dy, z + dz) >> 4]?.opaque : C.opaque[iF] === 1;
    const center = flush || !frontOpaque ? L(iF, x + dx, y + dy, z + dz) : L(this._cellIndex(C, x, y, z), x, y, z);
    const iS = flush ? this._cellIndex(C, px, py, pz) : this._cellIndex(C, x, y, z);
    const cAO = iS < 0 ? 1 : C.shade[iS], cSky = center >> 4, cBlk = center & 15, shade = C.shade, open = C.open;
    for (let k = 0; k < 4; k++) {
      const s1 = k === 0 || k === 3 ? -1 : 1, s2 = k < 2 ? -1 : 1;
      const ax = px + e1[0] * s1, ay = py + e1[1] * s1, az = pz + e1[2] * s1;
      const bx = px + e2[0] * s2, by = py + e2[1] * s2, bz = pz + e2[2] * s2;
      const iA = this._cellIndex(C, ax, ay, az), iB = this._cellIndex(C, bx, by, bz);
      const aoA = iA < 0 ? 1 : shade[iA], aoB = iB < 0 ? 1 : shade[iB], lA = L(iA, ax, ay, az), lB = L(iB, bx, by, bz);
      const jA = this._cellIndex(C, ax + dx, ay + dy, az + dz), jB = this._cellIndex(C, bx + dx, by + dy, bz + dz);
      let aoC, lC;
      const opens = (j, qx, qy, qz) => (j >= 0 ? open[j] === 1 : aoOf(this.world.getState(qx, qy, qz) >> 4)[0] === 1);
      if (opens(jA, ax + dx, ay + dy, az + dz) || opens(jB, bx + dx, by + dy, bz + dz)) {
        const cx = ax + e2[0] * s2, cy = ay + e2[1] * s2, cz = az + e2[2] * s2, iC = this._cellIndex(C, cx, cy, cz);
        aoC = iC < 0 ? 1 : shade[iC]; lC = L(iC, cx, cy, cz);
      } else { aoC = aoA; lC = lA; }
      const c = out[k];
      c[0] = (aoA + aoB + aoC + cAO) * 0.25;
      c[1] = ((lA === 0 ? cSky : lA >> 4) + (lB === 0 ? cSky : lB >> 4) + (lC === 0 ? cSky : lC >> 4) + cSky) / 4;
      c[2] = ((lA === 0 ? cBlk : lA & 15) + (lB === 0 ? cBlk : lB & 15) + (lC === 0 ? cBlk : lC & 15) + cBlk) / 4;
    }
    return out;
  }

  shouldRenderFace(state, nState, dir) {
    const nid = nState >> 4;
    const nb = blocks[nid];
    if (!nb || nb.id === 0) return true;
    if (nb.opaque) return false;
    const F = this._flags;
    // Fast graphics: leaves are opaque cubes
    if (!this.options.fancy && (F[nid] & 1)) return false;
    // Glass/ice/stained glass don't render faces between same blocks
    const f = F[state >> 4];
    if (nState === state && (f & 2)) return false;
    if ((f & 4) && (F[nid] & 4) && (state & 15) === (nState & 15)) return false;
    return true;
  }

  // world: a SliceWorld around the section
  // lod (MinecraftJS level of detail, far sections): flat lighting, optional fast leaves, no small plants
  buildSection(world, cx, sy, cz, lod = false) {
    if (lod) {
      const saved = this.options;
      this.options = { ...saved, fancy: saved.lodFastLeaves ? false : saved.fancy, smooth: 0, lod: true };
      try { return this.buildSection(world, cx, sy, cz, false); } finally { this.options = saved; }
    }
    this.world = world;
    this._cells = this.options.smooth ? this._aoCells(world) : null;
    this._flags = faceFlags();
    // the buffers stay allocated between builds (result() copies the used part out)
    const bufs = this._bufs || (this._bufs = [new VBuf(), new VBuf(), new VBuf(), new VBuf()]);
    const solid = bufs[0].reset(), cutout = bufs[1].reset(), trans = bufs[2].reset(), cutoutMipped = bufs[3].reset();
    const w = world;
    const bx0 = cx * 16, by0 = sy * 16, bz0 = cz * 16;
    const blocksArr = w.getSectionBlocks();
    if (!blocksArr) return null;
    for (let i = 0; i < 4096; i++) {
      const state = blocksArr[i];
      const id = state >> 4;
      if (id === 0) continue;
      const lx = i & 15, lz = (i >> 4) & 15, ly = i >> 8;
      const x = bx0 + lx, y = by0 + ly, z = bz0 + lz;
      const b = blocks[id];
      if (!b) continue;
      // lava is drawn in the solid layer, water in the translucent one (BlockLiquid render layers)
      if (b.isLiquid) { this.renderFluid(state, b, x, y, z, b.isLava ? solid : trans, lx, ly, lz); continue; }
      if (!b.hasModel) continue;
      if (this.options.lod && LOD_SKIP.has(b.name)) continue;
      const model = this.getModel(state, x, y, z);
      if (!model || !model.quads.length) continue;
      // Block.getOffsetType: flowers are nudged randomly in XZ, tall grass in XYZ (BlockModelRenderer)
      let ox=0,oy=0,oz=0;
      if(b.modelOffset||OFFSET_TYPES[b.name])[ox,oy,oz]=blockModelOffset(b.name,x,y,z);
      const useAO = this.options.smooth && model.ao && b.emitLight === 0;
      const fastLeaves = !this.options.fancy && this.isLeaves(b);
      const visible = this._visible;
      for (let d = 0; d < 6; d++) {
        const o = DIR_OFFSETS[d];
        visible[d] = this.shouldRenderFace(state, w.getState(x + o[0], y + o[1], z + o[2]), d) ? 1 : 0;
      }
      this._cornerValid.fill(0);
      const ownLight = this.mixedLight(x, y, z);
      const tintCache = this._tintCache; tintCache.length = 0; // tint per tint index for this block
      for (const q of model.quads) {
        if (q.cull >= 0 && !visible[q.cull]) continue;
        let buf;
        if (b.translucent) buf = trans; else if (q.alpha && !fastLeaves) buf = b.renderLayer==='cutout_mipped'||b.renderLayer==='cutoutMipped'||this.isLeaves(b) ? cutoutMipped : cutout; else buf = solid; // RenderTypeLookup
        let tint = q.tint < 0 ? 0xffffff : tintCache[q.tint];
        if (tint === undefined) tint = tintCache[q.tint] = this.tintFor(state, q.tint, x, y, z);
        const tr = ((tint >> 16) & 255) / 255, tg = ((tint >> 8) & 255) / 255, tb = (tint & 255) / 255;
        const shade = q.shade ? FACE_SHADE[q.dir] : 1;
        const p = q.pos, uv = q.uv;
        const middleV=(Math.min(uv[1],uv[3],uv[5],uv[7])+Math.max(uv[1],uv[3],uv[5],uv[7]))*.5;
        // Is this quad axis-aligned to its face dir?
        const axis = q.dir >> 1; // 0:y 1:z 2:x
        const ci = axis === 0 ? 1 : axis === 1 ? 2 : 0;
        const planeVal = p[ci];
        const aligned = Math.abs(p[3 + ci] - planeVal) < 1e-4 && Math.abs(p[6 + ci] - planeVal) < 1e-4 && Math.abs(p[9 + ci] - planeVal) < 1e-4;
        if (useAO && aligned) {
          const flush = (q.dir & 1) ? planeVal > 0.9999 : planeVal < 0.0001;
          const o = DIR_OFFSETS[q.dir];
          const px = flush ? x + o[0] : x, py = flush ? y + o[1] : y, pz = flush ? z + o[2] : z;
          const ck = q.dir * 2 + (flush ? 1 : 0);
          const corners = this._corners[ck];
          if (!this._cornerValid[ck]) { this.faceCorners(px, py, pz, q.dir, corners, x, y, z, flush); this._cornerValid[ck] = 1; }
          const [e1, e2] = AO_AXES[q.dir];
          for (let v = 0; v < 4; v++) {
            const vx = p[v * 3], vy = p[v * 3 + 1], vz = p[v * 3 + 2];
            const t1 = vx * e1[0] + vy * e1[1] + vz * e1[2];
            const t2 = vx * e2[0] + vy * e2[1] + vz * e2[2];
            // bilinear over corners (-,-)=0, (+,-)=1, (+,+)=2, (-,+)=3
            const w0 = (1 - t1) * (1 - t2), w1 = t1 * (1 - t2), w2 = t1 * t2, w3 = (1 - t1) * t2;
            const ao = corners[0][0] * w0 + corners[1][0] * w1 + corners[2][0] * w2 + corners[3][0] * w3;
            const sky = corners[0][1] * w0 + corners[1][1] * w1 + corners[2][1] * w2 + corners[3][1] * w3;
            const blk = corners[0][2] * w0 + corners[1][2] * w1 + corners[2][2] * w2 + corners[3][2] * w3;
            const f = shade * ao;
            buf.push10(lx + vx + ox, ly + vy + oy, lz + vz + oz, uv[v * 2], uv[v * 2 + 1], tr * f, tg * f, tb * f, sky, blk, state | (uv[v*2+1]<middleV?32768:0));
          }
        } else {
          // renderModelStandard: culled quads take the light in front of their cull face, the rest the light in front
          // when flush with the block edge, else the block's own (getMixedBrightnessForBlock)
          let l;
          const ld = q.cull >= 0 ? q.cull : aligned && ((q.dir & 1) ? planeVal > 0.9999 : planeVal < 0.0001) ? q.dir : -1;
          if (ld >= 0) { const o = DIR_OFFSETS[ld]; l = this.mixedLight(x + o[0], y + o[1], z + o[2]); }
          else l = ownLight;
          const sky = l >> 4, blk = l & 15;
          for (let v = 0; v < 4; v++) {
            buf.push10(lx + p[v * 3] + ox, ly + p[v * 3 + 1] + oy, lz + p[v * 3 + 2] + oz, uv[v * 2], uv[v * 2 + 1], tr * shade, tg * shade, tb * shade, sky, blk, state | (uv[v*2+1]<middleV?32768:0));
          }
        }
      }
    }
    return { solid: solid.result(), cutoutMipped: cutoutMipped.result(), cutout: cutout.result(), translucent: trans.result(), vis: computeVisibility(blocksArr, this.options.fancy), lod: !!this.options.lod };
  }

  // ---- Fluids (port of BlockFluidRenderer) ----

  fluidMatches(state, lava) {
    const b = blocks[state >> 4];
    return b && b.isLiquid && b.isLava === lava;
  }

  fluidHeight(x, y, z, lava) {
    let count = 0;
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      const bx = x - (j & 1), bz = z - ((j >> 1) & 1);
      if (this.fluidMatches(this.world.getState(bx, y + 1, bz), lava)) return 1;
      const s = this.world.getState(bx, y, bz);
      if (!this.fluidMatches(s, lava)) {
        const b = blocks[s >> 4];
        const solid = b && b.boundingBox === 'block' && b.id !== 0;
        if (!solid) { sum += 1; count++; }
      } else {
        const k = s & 15;
        const pct = ((k >= 8 ? 0 : k) + 1) / 9;
        if (k >= 8 || k === 0) { sum += pct * 10; count += 10; }
        sum += pct;
        count++;
      }
    }
    return 1 - sum / count;
  }

  flowDecay(x, y, z, lava) {
    const s = this.world.getState(x, y, z);
    if (!this.fluidMatches(s, lava)) return -1;
    const l = s & 15;
    return l >= 8 ? 0 : l;
  }

  flowDirection(x, y, z, lava) {
    let vx = 0, vz = 0;
    const i = this.flowDecay(x, y, z, lava);
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      let j = this.flowDecay(x + dx, y, z + dz, lava);
      if (j < 0) {
        const s = this.world.getState(x + dx, y, z + dz);
        const b = blocks[s >> 4];
        const blocksMovement = b && b.boundingBox === 'block' && b.id !== 0;
        if (!blocksMovement) {
          j = this.flowDecay(x + dx, y - 1, z + dz, lava);
          if (j >= 0) { const k = j - (i - 8); vx += dx * k; vz += dz * k; }
        }
      } else {
        const k = j - i; vx += dx * k; vz += dz * k;
      }
    }
    if (vx === 0 && vz === 0) return -1000;
    return Math.atan2(vz, vx) - Math.PI / 2;
  }

  renderFluid(state, b, x, y, z, buf, lx, ly, lz) {
    const lava = b.isLava;
    const w = this.world;
    const still = lava ? this.lavaStill : this.waterStill;
    const flow = lava ? this.lavaFlow : this.waterFlow;
    if (!still || !flow) return;
    const col = lava ? 0xffffff : this.biomeBlend(x, y, z, (bio) => waterColor(bio));
    const cr = ((col >> 16) & 255) / 255, cg = ((col >> 8) & 255) / 255, cb = (col & 255) / 255;
    const up = w.getState(x, y + 1, z);
    const renderTop = !this.fluidMatches(up, lava);
    const down = w.getState(x, y - 1, z);
    const renderBottom = !this.fluidMatches(down, lava) && !(blocks[down >> 4] && blocks[down >> 4].opaque);
    const sideStates = [w.getState(x, y, z - 1), w.getState(x, y, z + 1), w.getState(x - 1, y, z), w.getState(x + 1, y, z)];
    const sides = sideStates.map((s) => !this.fluidMatches(s, lava) && !(blocks[s >> 4] && blocks[s >> 4].opaque));
    if (!renderTop && !renderBottom && !sides.some((v) => v)) return;

    let h00 = this.fluidHeight(x, y, z, lava);
    let h01 = this.fluidHeight(x, y, z + 1, lava);
    let h11 = this.fluidHeight(x + 1, y, z + 1, lava);
    let h10 = this.fluidHeight(x + 1, y, z, lava);
    const U = (uv, t) => uv[0] + (uv[2] - uv[0]) * t / 16;
    const V = (uv, t) => uv[1] + (uv[3] - uv[1]) * t / 16;
    // Native fluid light: per channel the max of getCombinedLight(pos, 0) (slabs and stairs take their brightest neighbour) at the position and the position above. The top uses
    // the fluid's own position, the bottom the block below, every side the neighbouring position on that side.
    const baseLight = (gx, gy, gz) => this.lightAt(gx, gy, gz) ?? w.getLight(gx, gy, gz);
    const fluidLight = (fx, fy, fz) => {
      const a = baseLight(fx, fy, fz), b = baseLight(fx, fy + 1, fz);
      return (Math.max(a >> 4, b >> 4) << 4) | Math.max(a & 15, b & 15);
    };
    const own = fluidLight(x, y, z), lt = own >> 4, lb = own & 15;
    const emitL = lava ? 15 : 0;

    const visualState=lava?state:this.waterVisualState;
    const material=v=>visualState|(!lava&&renderTop&&v[1]>.001?32768:0);
    const quad = (verts, shade, sky, blk) => {
      // verts: [[x,y,z,u,v] x4]
      for (const v of verts) buf.push10(lx + v[0], ly + v[1], lz + v[2], v[3], v[4], cr * shade, cg * shade, cb * shade, sky, Math.max(blk, emitL),material(v));
      for (let k = 3; k >= 0; k--) { const v = verts[k]; buf.push10(lx + v[0], ly + v[1], lz + v[2], v[3], v[4], cr * shade, cg * shade, cb * shade, sky, Math.max(blk, emitL),material(v)); }
    };

    if (renderTop) {
      h00 -= 0.001; h01 -= 0.001; h11 -= 0.001; h10 -= 0.001;
      const dirA = this.flowDirection(x, y, z, lava);
      let uvs;
      if (dirA < -999) {
        uvs = [[U(still, 0), V(still, 0)], [U(still, 0), V(still, 16)], [U(still, 16), V(still, 16)], [U(still, 16), V(still, 0)]];
      } else {
        const s = Math.sin(dirA) * 0.25, c = Math.cos(dirA) * 0.25;
        uvs = [
          [U(flow, 8 + (-c - s) * 16), V(flow, 8 + (-c + s) * 16)],
          [U(flow, 8 + (-c + s) * 16), V(flow, 8 + (c + s) * 16)],
          [U(flow, 8 + (c + s) * 16), V(flow, 8 + (c - s) * 16)],
          [U(flow, 8 + (c - s) * 16), V(flow, 8 + (-c - s) * 16)],
        ];
      }
      quad([
        [0, h00, 0, uvs[0][0], uvs[0][1]],
        [0, h01, 1, uvs[1][0], uvs[1][1]],
        [1, h11, 1, uvs[2][0], uvs[2][1]],
        [1, h10, 0, uvs[3][0], uvs[3][1]],
      ], 1.0, lt, lb);
    }
    if (renderBottom) {
      const l = fluidLight(x, y - 1, z);
      quad([
        [0, 0, 1, U(still, 0), V(still, 16)],
        [0, 0, 0, U(still, 0), V(still, 0)],
        [1, 0, 0, U(still, 16), V(still, 0)],
        [1, 0, 1, U(still, 16), V(still, 16)],
      ], 0.5, l >> 4, l & 15);
    }
    const sideDefs = [
      [h00, h10, 0, 1, 0.001, 0.001, [0, 0, -1]],
      [h11, h01, 1, 0, 0.999, 0.999, [0, 0, 1]],
      [h01, h00, 0.001, 0.001, 1, 0, [-1, 0, 0]],
      [h10, h11, 0.999, 0.999, 0, 1, [1, 0, 0]],
    ];
    for (let j = 0; j < 4; j++) {
      if (!sides[j]) continue;
      const [f20, f21, d3, d4, d5, d6, o] = sideDefs[j];
      const u0 = U(flow, 0), u1 = U(flow, 8);
      const v0 = V(flow, (1 - f20) * 16 * 0.5), v1 = V(flow, (1 - f21) * 16 * 0.5), v2 = V(flow, 8);
      const l = fluidLight(x + o[0], y, z + o[2]);
      const shade = j < 2 ? 0.8 : 0.6;
      quad([
        [d3, f20, d5, u0, v0],
        [d4, f21, d6, u1, v1],
        [d4, 0, d6, u1, v2],
        [d3, 0, d5, u0, v2],
      ], shade, l >> 4, l & 15);
    }
  }
}
