// BlockModelRenderer.AmbientOcclusionFace (1.8.9) and Block.getMixedBrightnessForBlock in the mesher
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initBlocks, blocks } from '../client/js/world/blocks.js';
import { Mesher } from '../client/js/render/mesher.js';
const read = (n) => JSON.parse(readFileSync(new URL('../client/data/' + n + '.json', import.meta.url)));
initBlocks(read('blocks'), read('blockCollisionShapes'));
const id = (n) => blocks.findIndex((b) => b && b.name === n) << 4;
const world = (states, light = () => 0) => ({ getState: (x, y, z) => states[`${x},${y},${z}`] ?? 0, getLight: (x, y, z) => light(x, y, z) });
const corners = () => [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
const mesher = (w) => new Mesher(w, { atlas: { uv: () => [0, 0, 1, 1] } });
test('glowstone beside the face lights the corners (getMixedBrightnessForBlock takes its light value)', () => {
  const c = mesher(world({ '0,0,0': id('stone'), '1,1,0': id('glowstone') })).faceCorners(0, 1, 0, 1, corners(), 0, 0, 0, true);
  assert.ok(Math.max(...c.map((v) => v[2])) > 0);
});
test('leaves shade a corner like any normal cube (getAmbientOcclusionLightValue 0.2)', () => {
  const open = mesher(world({ '0,0,0': id('stone') })).faceCorners(0, 1, 0, 1, corners(), 0, 0, 0, true);
  const leafy = mesher(world({ '0,0,0': id('stone'), '1,1,0': id('leaves') })).faceCorners(0, 1, 0, 1, corners(), 0, 0, 0, true);
  assert.ok(leafy[1][0] < open[1][0] && leafy[2][0] < open[2][0]);
});
test('a slab reading no light takes the block below', () => {
  const m = mesher(world({ '0,5,0': id('stone_slab') }, (x, y, z) => (y === 4 ? 0x70 : 0)));
  assert.equal(m.mixedLight(0, 5, 0), 0x70);
});
