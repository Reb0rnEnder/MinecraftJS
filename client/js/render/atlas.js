// Texture atlas built from decoded block + item textures (pure JS), with .mcmeta animation support.

// MissingTextureAtlasSprite "missingno": 16x16, magenta 0xF800F8 where (y < 8) ^ (x < 8), black elsewhere. Every
// atlas carries it and unknown sprite names resolve to it.
export const MISSING_SPRITE = 'missingno';
export function missingTextureImage() {
  const data = new Uint8Array(16 * 16 * 4);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const o = (y * 16 + x) * 4, magenta = (y < 8) !== (x < 8);
    data[o] = magenta ? 0xf8 : 0; data[o + 1] = 0; data[o + 2] = magenta ? 0xf8 : 0; data[o + 3] = 255;
  }
  return { width: 16, height: 16, data };
}

// Sprites whose frame is chosen by game state instead of time (TextureCompass, TextureClock)
const MANUAL = new Set(['item/compass', 'item/clock']);

export class Atlas {
  constructor() {
    this.size = 1024;
    this.entries = new Map(); // name -> { x, y, w, h, uv, alpha }
    this.data = null; // Uint8Array RGBA
    this.animations = [];
  }

  // textures: [{ name, image: { width, height, data } }], mcmeta: { name: json }
  build(textures, mcmeta) {
    const items = [{ name: MISSING_SPRITE, img: missingTextureImage(), w: 16, h: 16, frames: 1, meta: null }];
    for (const t of textures) {
      if (t.name === MISSING_SPRITE) continue;
      const img = t.image;
      if (!img) continue;
      const meta = mcmeta[t.name];
      const w = img.width;
      let h = img.height;
      let frames = 1;
      if (meta && meta.animation && h > w) { frames = Math.floor(h / w); h = w; }
      items.push({ name: t.name, img, w, h, frames, meta });
    }
    items.sort((a, b) => b.h - a.h || b.w - a.w || (a.name < b.name ? -1 : 1));
    let area = 0;
    for (const it of items) area += it.w * it.h;
    let size = 256;
    while (size * size < area * 1.15) size *= 2;
    // Shelf packing; grow if needed
    for (;;) {
      let x = 0, y = 0, rowH = 0, ok = true;
      for (const it of items) {
        if (x + it.w > size) { x = 0; y += rowH; rowH = 0; }
        if (y + it.h > size) { ok = false; break; }
        it.x = x; it.y = y;
        x += it.w;
        rowH = Math.max(rowH, it.h);
      }
      if (ok) break;
      size *= 2;
    }
    this.size = size;
    const data = new Uint8Array(size * size * 4);
    this.data = data;
    this.entries.clear();
    this.animations = [];
    for (const it of items) {
      const src = it.img.data, sw = it.img.width;
      let alpha = false;
      for (let yy = 0; yy < it.h; yy++) {
        const so = yy * sw * 4, d = ((it.y + yy) * size + it.x) * 4;
        data.set(src.subarray(so, so + it.w * 4), d);
        if (!alpha) for (let xx = 0; xx < it.w; xx++) if (src[so + xx * 4 + 3] < 255) { alpha = true; break; }
      }
      const eps = 0.0005 / size;
      const uv = [it.x / size + eps, it.y / size + eps, (it.x + it.w) / size - eps, (it.y + it.h) / size - eps];
      const entry = { x: it.x, y: it.y, w: it.w, h: it.h, uv, alpha };
      this.entries.set(it.name, entry);
      if (it.frames > 1) {
        const a = it.meta.animation;
        const frametime = a.frametime || 1;
        let frames = a.frames ? a.frames.map((f) => (typeof f === 'number' ? { index: f, time: frametime } : { index: f.index, time: f.time || frametime })) : null;
        if (!frames) frames = Array.from({ length: it.frames }, (_, i) => ({ index: i, time: frametime }));
        this.animations.push({ entry, full: it.img, frames, interpolate: !!a.interpolate, frame: 0, ticks: 0, manual: MANUAL.has(it.name), name: it.name });
      }
    }
    // MipmapGenerator works per sprite: mark the 16-pixel cells of sprites that have a fully transparent pixel
    const cells = size >> 4, clear = new Uint8Array(cells * cells);
    for (const it of items) {
      let any = false;
      for (let yy = 0; yy < it.h && !any; yy++) for (let xx = 0; xx < it.w; xx++) if (it.img.data[(yy * it.img.width + xx) * 4 + 3] === 0) { any = true; break; }
      if (!any) continue;
      for (let cy = it.y >> 4; cy <= (it.y + it.h - 1) >> 4; cy++) for (let cx = it.x >> 4; cx <= (it.x + it.w - 1) >> 4; cx++) clear[cy * cells + cx] = 1;
    }
    data.mipTransparent = (x, y) => clear[(y >> 4) * cells + (x >> 4)] === 1;
    this.dirty = null;
  }

  uv(name) {
    const e = this.entries.get(name) || this.entries.get(MISSING_SPRITE);
    return e ? e.uv : null;
  }

  // TextureAtlasSprite.uvShrinkRatio: 4 / atlasSize, atlasSize being the sprite's pixel size over its UV span
  uvShrink(name) { return spriteShrink(this.entries.get(name) || this.entries.get(MISSING_SPRITE)); }

  has(name) { return this.entries.has(name); }
  hasAlpha(name) { const e = this.entries.get(name); return e ? e.alpha : false; }

  // Advance animations by one game tick. Returns the list of changed entries.
  tick() {
    const changed = [];
    for (const an of this.animations) {
      if (an.manual) continue;
      an.ticks++;
      const cur = an.frames[an.frame];
      let advanced = false;
      if (an.ticks >= cur.time) {
        an.ticks = 0;
        an.frame = (an.frame + 1) % an.frames.length;
        advanced = true;
      }
      if (advanced || an.interpolate) {
        this._writeFrame(an);
        changed.push(an.entry);
      }
    }
    return changed;
  }

  // Show a specific frame of a manually driven animation (compass / clock). Returns the entry if it changed.
  setFrame(name, frame) {
    const an = this.animations.find((a) => a.name === name);
    if (!an || !an.frames.length) return null;
    frame = ((frame % an.frames.length) + an.frames.length) % an.frames.length;
    if (an.frame === frame && an.written) return null;
    an.frame = frame;
    an.ticks = 0;
    an.written = true;
    this._writeFrame(an);
    return an.entry;
  }

  frameCount(name) { const an = this.animations.find((a) => a.name === name); return an ? an.frames.length : 0; }

  // RGBA pixels of a sub rectangle (for partial texture uploads): an animation's current frame without copying
  // when it has one, else read out of the atlas
  region(e) {
    if (e.upload) return e.upload;
    const out = new Uint8Array(e.w * e.h * 4);
    for (let y = 0; y < e.h; y++) {
      const s = ((e.y + y) * this.size + e.x) * 4;
      out.set(this.data.subarray(s, s + e.w * 4), y * e.w * 4);
    }
    return out;
  }

  // Put an animation's frame into the atlas pixels. Plain frames are contiguous in the source strip, so rows are
  // block copies and the upload can use the strip directly (entry.upload); interpolated frames are blended into a
  // reusable buffer once and copied from it.
  _writeFrame(an) {
    const e = an.entry;
    const w = e.w, h = e.h, row = w * 4;
    const src = an.full.data;
    const f = an.frames[an.frame];
    const srcOff = f.index * w * h * 4;
    let frame;
    if (an.interpolate && an.ticks > 0) {
      const next = an.frames[(an.frame + 1) % an.frames.length];
      const mix = an.ticks / f.time, inv = 1 - mix;
      const nextOff = next.index * w * h * 4;
      frame = an.blend || (an.blend = new Uint8Array(w * h * 4));
      for (let i = 0, n = w * h * 4; i < n; i++) frame[i] = src[srcOff + i] * inv + src[nextOff + i] * mix;
    } else frame = src.subarray(srcOff, srcOff + w * h * 4);
    const dst = this.data, size4 = this.size * 4;
    for (let yy = 0; yy < h; yy++) dst.set(frame.subarray(yy * row, yy * row + row), (e.y + yy) * size4 + e.x * 4);
    e.upload = frame;
  }

  // Serializable lookup for the mesher
  exportLookup() {
    const out = {};
    for (const [k, v] of this.entries) out[k] = { uv: v.uv, alpha: v.alpha, w: v.w, h: v.h };
    return out;
  }
}

function spriteShrink(e) {
  if (!e || !e.w || !e.h) return 0;
  return 4 / Math.max(e.w / (e.uv[2] - e.uv[0]), e.h / (e.uv[3] - e.uv[1]));
}

export class AtlasLookup {
  constructor(table) { this.table = table; }
  uv(name) { const e = this.table[name] || this.table[MISSING_SPRITE]; return e ? e.uv : null; }
  hasAlpha(name) { const e = this.table[name]; return e ? e.alpha : false; }
  uvShrink(name) { return spriteShrink(this.table[name] || this.table[MISSING_SPRITE]); }
  has(name) { return !!this.table[name]; }
}
