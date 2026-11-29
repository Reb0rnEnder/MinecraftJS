// ModelBlockRenderer.AmbientOcclusionFace.calculate / renderModelFlat (1.19.4) in the mesher
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initBlocks, findState, getBlock } from '../client/js/world/blocks.js';
import { Mesher } from '../client/js/render/mesher.js';
const read = (n) => JSON.parse(readFileSync(new URL('../client/data/' + n + '.json', import.meta.url)));
initBlocks(read('blocks'), read('blockCollisionShapes'));
const stone = findState('stone', {}), glowstone = findState('glowstone', {}), glass = findState('glass', {});
function world(states, light = () => 0xf0) {
  return { getState: (x, y, z) => states[`${x},${y},${z}`] ?? 0, getLight: (x, y, z) => light(x, y, z) };
}
const corners = () => [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
test('an opaque emitter beside the face lights the corners (getLightColor takes the state emission)', () => {
  const w = world({ '0,0,0': stone, '1,1,0': glowstone }, (x, y, z) => (x === 1 && y === 1 ? 0 : 0x00)), m = new Mesher(w, { atlas: { uv: () => [0, 0, 1, 1] } });
  const c = m.faceCorners(0, 1, 0, 1, corners(), stone, 0, 0, 0, true);
  assert.ok(Math.max(...c.map((v) => v[2])) > 0, 'glowstone block light reaches the top face corners');
  assert.equal(getBlock(glowstone).emitLight, 15);
});
test('a side neighbour lets its diagonal through only when the block in front of it is not view-blocking', () => {
  // top face of the block at origin; the +x side at (1,1,0) is stone, the block in front of it (1,2,0) decides
  const open = world({ '0,0,0': stone, '1,1,0': stone, '0,1,1': stone, '1,1,1': glass }), m1 = new Mesher(open, { atlas: { uv: () => [0, 0, 1, 1] } });
  const a = m1.faceCorners(0, 1, 0, 1, corners(), stone, 0, 0, 0, true)[2][0];
  const closed = world({ '0,0,0': stone, '1,1,0': stone, '0,1,1': stone, '1,1,1': glass, '1,2,0': stone, '0,2,1': stone }), m2 = new Mesher(closed, { atlas: { uv: () => [0, 0, 1, 1] } });
  const b = m2.faceCorners(0, 1, 0, 1, corners(), stone, 0, 0, 0, true)[2][0];
  assert.notEqual(a, b, 'blocked sides reuse the side shade instead of the (glass) diagonal');
});
test('non-flush faces take the centre light from the open block in front', () => {
  const w = world({}, (x, y, z) => (y === 1 ? 0xf0 : 0x00)), m = new Mesher(w, { atlas: { uv: () => [0, 0, 1, 1] } });
  const slab = findState('stone_slab', { type: 'bottom' });
  const c = m.faceCorners(0, 0, 0, 1, corners(), slab, 0, 0, 0, false);
  assert.ok(c.every((v) => v[1] > 0), 'sky light from above reaches the slab top centre');
});
