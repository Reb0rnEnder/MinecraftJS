// Level.hasNeighborSignal on the client (animated dragon heads) against native vectors (tools/extract-redstone.mjs)
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { initBlocks, getStateInfo } from '../client/js/world/blocks.js';
import { hasNeighborSignal } from '../client/js/game/redstone-power.js';
const read = (n) => JSON.parse(readFileSync(new URL('../client/data/' + n + '.json', import.meta.url)));
initBlocks(read('blocks'), read('blockCollisionShapes'));
const fixture = JSON.parse(readFileSync(new URL('./fixtures/redstone-native.json', import.meta.url)));
assert.equal(fixture.source.version, read('blockCollisionShapes').render.source.version);
let powered = 0;
for (const [i, { c, p }] of fixture.cases.entries()) {
  const m = new Map(c.map(([x, y, z, s]) => [`${x},${y},${z}`, s]));
  assert.equal(hasNeighborSignal({ getState: (x, y, z) => m.get(`${x},${y},${z}`) ?? 0 }, 0, 0, 0, () => null), p, 'native case ' + i + ': ' + c.map(([x, y, z, s]) => `${x},${y},${z} ${getStateInfo(s).name}`).join('; ').slice(0, 300));
  powered += p;
}
assert.ok(powered > 50 && powered < fixture.cases.length - 50, 'fixture mixes powered and unpowered cases');
// an open trapped chest next to the head (viewer count from the client block entity)
const chest = fixture.cases.flatMap((k) => k.c).find(([, , , s]) => getStateInfo(s).name === 'trapped_chest')?.[3];
if (chest !== undefined) {
  const w = { getState: (x, y, z) => x === 1 && y === 0 && z === 0 ? chest : 0 };
  assert.equal(hasNeighborSignal(w, 0, 0, 0, () => ({ open: 2 })), true); assert.equal(hasNeighborSignal(w, 0, 0, 0, () => ({ open: 0 })), false);
}
console.log('redstone power: ' + fixture.cases.length + ' native cases ok');
