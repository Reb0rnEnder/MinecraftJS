// World.isBlockPowered on the client (dragon-head jaw animation): native 1.12.2 power rules
import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { initBlocks, blocksByName } from '../client/js/world/blocks.js';
import { isBlockPowered, isNormalCube } from '../client/js/game/redstone-power.js';
const read = n => JSON.parse(readFileSync(new URL('../client/data/' + n + '.json', import.meta.url)));
initBlocks(read('blocks'), read('blockCollisionShapes'));
const S = (n, m = 0) => (blocksByName[n].id << 4) | m;
function world(cells) { const m = new Map(Object.entries(cells)); return { getState: (x, y, z) => m.get(`${x},${y},${z}`) ?? 0 }; }
const at = (w, tiles) => isBlockPowered(w, 0, 0, 0, tiles);
assert.equal(at(world({})), false);
assert.equal(at(world({ '1,0,0': S('redstone_block') })), true, 'redstone block next to it');
assert.equal(at(world({ '0,-1,0': S('redstone_torch', 5) })), true, 'lit torch below');
assert.equal(at(world({ '0,-1,0': S('unlit_redstone_torch', 5) })), false, 'unlit torch');
assert.equal(at(world({ '0,-1,0': S('stone'), '0,-2,0': S('redstone_torch', 5) })), true, 'torch strongly powers the block above it');
assert.equal(at(world({ '0,-1,0': S('glass'), '0,-2,0': S('redstone_torch', 5) })), false, 'glass is not a normal cube');
assert.equal(at(world({ '0,-1,0': S('slime'), '0,-2,0': S('redstone_torch', 5) })), true, 'slime conducts');
// lever on the top of the stone below (facing UP, powered) strongly powers that stone; a lever on its side does not
assert.equal(at(world({ '1,0,0': S('stone'), '1,1,0': S('lever', 5 | 8) })), true, 'lever on top (facing up) strongly powers the block it stands on');
assert.equal(at(world({ '1,0,0': S('stone'), '1,1,0': S('lever', 1 | 8) })), false, 'a wall lever above the stone does not power it');
assert.equal(at(world({ '1,0,0': S('stone'), '2,0,0': S('lever', 1 | 8) })), true, 'lever attached to the stone (facing east) strongly powers it');
assert.equal(at(world({ '1,0,0': S('lever', 1 | 8) })), true, 'powered lever is a weak source in every direction');
assert.equal(at(world({ '1,0,0': S('lever', 1) })), false);
assert.equal(at(world({ '1,0,0': S('powered_comparator', 1) })), false, 'comparator output is never synced to the client');
// repeater: facing west (meta 1) sits east of the head and points at it
assert.equal(at(world({ '1,0,0': S('powered_repeater', 3) })), true, 'repeater facing east-side query');
assert.equal(at(world({ '1,0,0': S('powered_repeater', 0) })), false, 'repeater pointing elsewhere');
// wire: a straight line passing by (north-south) does not power a block on its side; a dot powers all sides
assert.equal(at(world({ '1,0,0': S('redstone_wire', 9) })), true, 'wire dot powers sideways');
assert.equal(at(world({ '1,0,0': S('redstone_wire', 9), '1,0,-1': S('redstone_wire', 9), '1,0,1': S('redstone_wire', 9) })), false, 'wire line passes by');
assert.equal(at(world({ '0,1,0': S('redstone_wire', 1) })), true, 'wire above powers downward (getWeakPower side UP)');
assert.equal(at(world({ '1,0,0': S('trapped_chest', 2) }), () => ({ open: 1 })), true, 'open trapped chest');
assert.equal(at(world({ '1,0,0': S('trapped_chest', 2) }), () => ({ open: 0 })), false);
assert.equal(isNormalCube(S('redstone_block')), false); assert.equal(isNormalCube(S('stone')), true); assert.equal(isNormalCube(S('stone_slab')), false);
console.log('redstone power: ok');
