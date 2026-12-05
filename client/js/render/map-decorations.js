// Native MapRenderer (MapItemRenderer before 1.15) decorations.
// Each decoration is an 8x8 icon quad: translate(x/2 + 64, y/2 + 64), rotate(rot * 360 / 16) about Z,
// scale(4), translate(-0.125, 0.125), quad -1..1 with the texture flipped vertically, later ones on top.
// The icons are baked into the map texture, which covers the 128x128 map plus MAP_MARGIN map pixels on
// every side (icons past the edge, like player_off_map, are drawn outside the map as in the native quads),
// at MAP_TEX_SCALE texels per map pixel so rotated icons keep their shape.
// Item frames (and the cartography preview) skip types whose renderOnFrame flag is false.
export const MAP_MARGIN = 8, MAP_TEX_SCALE = 4, MAP_TEX_SIZE = (128 + 2 * MAP_MARGIN) * MAP_TEX_SCALE;

// 1.20.5+ BuiltInRegistries.MAP_DECORATION_TYPE in registration order (network id = index): asset names
const SPRITES_766 = ['player', 'frame', 'red_marker', 'blue_marker', 'target_x', 'target_point', 'player_off_map',
  'player_off_limits', 'woodland_mansion', 'ocean_monument', 'white_banner', 'orange_banner', 'magenta_banner',
  'light_blue_banner', 'yellow_banner', 'lime_banner', 'pink_banner', 'gray_banner', 'light_gray_banner', 'cyan_banner',
  'purple_banner', 'blue_banner', 'brown_banner', 'green_banner', 'red_banner', 'black_banner', 'red_x',
  'desert_village', 'plains_village', 'savanna_village', 'snowy_village', 'taiga_village', 'jungle_temple',
  'swamp_hut', 'trial_chambers'];
// MapDecoration.Type (1.12+): player, red/blue marker and the two off-map player icons are not drawn in frames
const HIDDEN_ON_FRAME = new Set([0, 2, 3, 6, 7]);

// kind: '1.8' (Vec4b icons: only the frame icon shows in frames, 4x4 sheet), '1.12' (4x4 sheet),
// '1.13' (16x16 sheet, names on a -1..8 background), '1.15' (16x16 sheet, names via drawInBatch: -1..9),
// '1.20.5' (one sprite per registered type)
export function mapDecorationStyle(kind) {
  const onFrame = kind === '1.8' ? (t) => t === 1 : (t) => !HIDDEN_ON_FRAME.has(t);
  const icon = kind === '1.20.5'
    ? (assets, t) => { const name = SPRITES_766[t]; const img = name && assets.image('map/decorations/' + name + '.png'); return img ? { img, u: 0, v: 0, w: img.width, h: img.height } : name ? null : false; }
    : (assets, t) => {
      const grid = kind === '1.8' || kind === '1.12' ? 4 : 16, img = assets.image('map/map_icons.png');
      if (!img) return null;
      const cw = img.width / grid, ch = img.height / grid;
      return { img, u: (t % grid) * cw, v: Math.floor(t / grid) * ch, w: cw, h: ch };
    };
  return { onFrame, icon, names: kind !== '1.8' && kind !== '1.12', labelBottom: kind === '1.13' ? 8 : 9 };
}

// rgba128: the 128x128 map colours. Returns { data, ready } (ready false while an icon image is still loading).
export function bakeMapTexture(rgba128, icons, frame, style, assets) {
  const S = MAP_TEX_SCALE, N = MAP_TEX_SIZE, out = new Uint8Array(N * N * 4), off = MAP_MARGIN * S;
  for (let y = 0; y < 128 * S; y++) {
    const row = ((y / S) | 0) * 128, dst = ((y + off) * N + off) * 4;
    for (let x = 0; x < 128 * S; x++) {
      const s = (row + ((x / S) | 0)) * 4, d = dst + x * 4;
      out[d] = rgba128[s]; out[d + 1] = rgba128[s + 1]; out[d + 2] = rgba128[s + 2]; out[d + 3] = rgba128[s + 3];
    }
  }
  let ready = true;
  for (const dec of icons || []) {
    if (frame && !style.onFrame(dec.type)) continue;
    const ic = style.icon(assets, dec.type);
    if (ic === null) { ready = false; continue; }
    if (!ic) continue;
    const cx = dec.x / 2 + 64 + MAP_MARGIN, cy = (dec.z ?? dec.y) / 2 + 64 + MAP_MARGIN;
    const a = (dec.direction ?? dec.rot ?? 0) * Math.PI * 2 / 16, cos = Math.cos(a), sin = Math.sin(a);
    // the rotated 8x8 quad (offset by -0.5, +0.5) stays within 6.5 map pixels of the centre
    const x0 = Math.max(0, Math.floor((cx - 6.5) * S)), x1 = Math.min(N, Math.ceil((cx + 6.5) * S));
    const y0 = Math.max(0, Math.floor((cy - 6.5) * S)), y1 = Math.min(N, Math.ceil((cy + 6.5) * S));
    const { img, u, v, w, h } = ic;
    for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) {
      const dx = (px + 0.5) / S - cx, dy = (py + 0.5) / S - cy;
      // undo the rotation, the scale(4) and the translate(-0.125, 0.125)
      const qx = (cos * dx + sin * dy) / 4 + 0.125, qy = (-sin * dx + cos * dy) / 4 - 0.125;
      if (qx < -1 || qx >= 1 || qy <= -1 || qy > 1) continue;
      const tx = Math.min(w - 1, Math.floor((qx + 1) / 2 * w)), ty = Math.min(h - 1, Math.floor((1 - qy) / 2 * h));
      const s = ((v + ty) * img.width + u + tx) * 4, al = img.data[s + 3] / 255;
      if (!al) continue;
      const d = (py * N + px) * 4, da = out[d + 3] / 255, oa = al + da * (1 - al);
      for (let k = 0; k < 3; k++) out[d + k] = Math.round((img.data[s + k] * al + out[d + k] * da * (1 - al)) / oa);
      out[d + 3] = Math.round(oa * 255);
    }
  }
  return { data: out, ready };
}

// Named decorations: the label is scaled by clamp(25 / width, 0, 6 / 9), centred under the icon 4 pixels down,
// white without shadow over a half-transparent black background. Positions are in map pixels (0..128).
export function mapDecorationLabels(icons, frame, style, font, nameOf) {
  if (!style.names) return [];
  const out = [];
  for (const dec of icons || []) {
    if (frame && !style.onFrame(dec.type)) continue;
    const text = dec.displayName != null ? nameOf(dec.displayName) : null;
    if (!text) continue;
    const width = font.width(text), k = Math.min(Math.max(25 / width, 0), 6 / 9);
    out.push({ text, width, k, x: dec.x / 2 + 64 - width * k / 2, y: (dec.z ?? dec.y) / 2 + 64 + 4, bottom: style.labelBottom });
  }
  return out;
}
