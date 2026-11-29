// BlockModelRenderer.AmbientOcclusionFace (1.13.2) with the native per-state AO table
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initBlocks, findState } from '../client/js/world/blocks.js';
import { Mesher } from '../client/js/render/mesher.js';
const read = (n) => JSON.parse(readFileSync(new URL('../client/data/' + n + '.json', import.meta.url)));
initBlocks(read('blocks'), read('blockCollisionShapes'));
const world = (states, light = () => 0) => ({ getState: (x, y, z) => states[`${x},${y},${z}`] ?? 0, getLight: (x, y, z) => light(x, y, z) });
const corners = () => [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
const mesher = (w) => new Mesher(w, { atlas: { uv: () => [0, 0, 1, 1] } });
const stone = findState('stone', {});
test('leaves shade a corner like a normal cube (AO value 0.2) and glass does not', () => {
  const open = mesher(world({ '0,0,0': stone })).faceCorners(0, 1, 0, 1, corners(), stone, 0, 0, 0, true);
  const leafy = mesher(world({ '0,0,0': stone, '1,1,0': findState('oak_leaves', { distance: '1', persistent: 'false' }) })).faceCorners(0, 1, 0, 1, corners(), stone, 0, 0, 0, true);
  const glassy = mesher(world({ '0,0,0': stone, '1,1,0': findState('glass', {}) })).faceCorners(0, 1, 0, 1, corners(), stone, 0, 0, 0, true);
  assert.ok(leafy[1][0] < open[1][0]); assert.equal(glassy[1][0], open[1][0]);
});
test('a stair beside the face reads its brightest neighbour (useNeighborBrightness)', () => {
  const stair = findState('oak_stairs', {});
  const m = mesher(world({ '1,1,0': stair }, (x, y, z) => (x === 2 && y === 1 ? 0xc0 : 0)));
  assert.equal(m.packedLight(stone, 1, 1, 0) >> 4, 12);
});
