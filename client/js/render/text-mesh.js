// World-space text: FontRenderer glyph quads turned into FORMAT.color meshes (one per glyph texture).
// Coordinates are in font pixels with y pointing down, like the GUI; callers transform the node.
import { FORMAT } from '../gfx/device.js';

// items: [{ text, x, y, color, shadow, alpha }], rects: [{ x0, y0, x1, y1, color: [r,g,b,a] }] drawn first.
// Returns [{ mesh, tex }] where tex null means the white texture. With light = [sky, block] the meshes use
// FORMAT.lit so the text is lightmapped (display entities); otherwise FORMAT.color.
export function buildTextMeshes(device, font, items, rects = [], z = 0, light = null) {
  const groups = new Map();
  const push = (tex, x0, y0, x1, y1, u0, v0, u1, v1, c, skew, zz, origin = y0) => {
    let g = groups.get(tex);
    if (!g) { g = []; groups.set(tex, g); }
    const top = skew ? (origin + 4 - y0) * 0.25 : 0, bottom = skew ? (origin + 4 - y1) * 0.25 : 0;
    g.push(
      [x0 + top, y0, zz, u0, v0, c[0], c[1], c[2], c[3]],
      [x0 + bottom, y1, zz, u0, v1, c[0], c[1], c[2], c[3]],
      [x1 + bottom, y1, zz, u1, v1, c[0], c[1], c[2], c[3]],
      [x1 + top, y0, zz, u1, v0, c[0], c[1], c[2], c[3]],
    );
  };
  for (const r of rects) push(null, r.x0, r.y0, r.x1, r.y1, 0, 0, 1, 1, r.color, false, z + 0.01);
  for (const it of items) {
    const { quads } = font.layout(it.text, it.x, it.y, it.color === undefined ? 0xffffff : it.color, !!it.shadow, it.alpha === undefined ? 1 : it.alpha);
    if (it.outlineColor !== undefined) {
      const rgb = it.outlineColor, color = [(rgb >> 16 & 255) / 255, (rgb >> 8 & 255) / 255, (rgb & 255) / 255, 1];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        for (const q of quads) {
          color[3] = q.color[3];
          push(q.tex || null, q.x0 + dx, q.y0 + dy, q.x1 + dx, q.y1 + dy, q.u0 || 0, q.v0 || 0, q.u1 || 1, q.v1 || 1, color, q.skew, z, (q.skewOrigin ?? q.y0) + dy);
        }
      }
    }
    let i = 0;
    for (const q of quads) {
      // The glyphs sit in front (+z faces the viewer) of their shadow and 8x outline, like Font's
      // SHADOW_OFFSET and drawInBatch8xOutline's polygon offset, so neither covers the text
      const zz = z + (i++ < quads.length / 2 && it.shadow ? 0 : 0.005);
      push(q.tex || null, q.x0, q.y0, q.x1, q.y1, q.u0 || 0, q.v0 || 0, q.u1 || 1, q.v1 || 1, q.color, q.skew, zz, q.skewOrigin);
    }
  }
  const out = [], stride = light ? 11 : 9;
  for (const [tex, verts] of groups) {
    const data = new Float32Array(verts.length * stride);
    verts.forEach((v, i) => { data.set(v, i * stride); if (light) { data[i * stride + 9] = light[0]; data[i * stride + 10] = light[1]; } });
    out.push({ mesh: device.createMesh(light ? FORMAT.lit : FORMAT.color, data, { quads: true }), tex });
  }
  return out;
}

export function destroyTextMeshes(device, list) {
  if (list) for (const t of list) device.destroyMesh(t.mesh);
}
