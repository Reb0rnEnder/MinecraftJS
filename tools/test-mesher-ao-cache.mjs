// The per-build AO cell cache must give byte-identical meshes to the direct lookups
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initBlocks, blocks } from '../client/js/world/blocks.js';
import { Mesher } from '../client/js/render/mesher.js';
const read = (n) => JSON.parse(readFileSync(new URL('../client/data/' + n + '.json', import.meta.url)));
initBlocks(read('blocks'), read('blockCollisionShapes'));
test('cached and direct ambient occlusion produce identical vertex data', () => {
  const pool = ['stone', 'dirt', 'glass', 'glowstone', 'leaves', 'stone_slab', 'torch', 'oak_stairs'].map((n) => blocks.findIndex((b) => b && b.name === n) << 4);
  const N = 20, ox = -2, oy = -2, oz = -2;
  let seed = 3; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const P = [[0,0,0, 1,0,0, 1,0,1, 0,0,1],[0,1,0, 0,1,1, 1,1,1, 1,1,0],[0,0,0, 0,1,0, 1,1,0, 1,0,0],[0,0,1, 1,0,1, 1,1,1, 0,1,1],[0,0,0, 0,0,1, 0,1,1, 0,1,0],[1,0,0, 1,1,0, 1,1,1, 1,0,1]];
  const half = P.map((p) => p.map((v, i) => (i % 3 === 1 ? v * 0.5 : v)));
  for (let trial = 0; trial < 12; trial++) {
    const states = new Uint16Array(N * N * N), light = new Uint8Array(N * N * N);
    for (let i = 0; i < states.length; i++) { states[i] = rnd() < 0.45 ? pool[Math.floor(rnd() * pool.length)] : 0; light[i] = Math.floor(rnd() * 256); }
    const world = { ox, oy, oz, getState(x, y, z) { const lx = x - ox, ly = y - oy, lz = z - oz; if (lx < 0 || ly < 0 || lz < 0 || lx >= N || ly >= N || lz >= N) return 0; return states[ly * N * N + lz * N + lx]; },
      getLight(x, y, z) { const lx = Math.min(N - 1, Math.max(0, x - ox)), ly = Math.min(N - 1, Math.max(0, y - oy)), lz = Math.min(N - 1, Math.max(0, z - oz)); return light[ly * N * N + lz * N + lx]; },
      getBiome: () => 1, getSectionBlocks() { const out = new Uint16Array(4096); for (let i = 0; i < 4096; i++) out[i] = this.getState(i & 15, i >> 8, (i >> 4) & 15); return out; } };
    const quads = (h) => (h ? half : P).map((p, d) => ({ pos: p, uv: [0,0,0,1,1,1,1,0], dir: d, cull: h && d === 1 ? -1 : d, tint: -1, shade: true, alpha: false }));
    const build = (cached) => { const m = new Mesher(world, { atlas: { uv: () => [0, 0, 1, 1] } }); m.getModel = (st, x, y, z) => ({ quads: quads((x + z) % 3 === 0), ao: true }); if (!cached) m._aoCells = () => null; return m.buildSection(world, 0, 0, 0); };
    const a = build(true), b = build(false);
    for (const layer of ['solid', 'cutout', 'cutoutMipped', 'translucent']) assert.deepEqual(a[layer], b[layer], layer + ' trial ' + trial);
  }
});
