// 1.8.9 randomDisplayTick overrides added from the MCP-named 1.8.9 client
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initBlocks, blocks } from '../client/js/world/blocks.js';
import { Particles } from '../client/js/render/particles.js';
const read = (n) => JSON.parse(readFileSync(new URL('../client/data/' + n + '.json', import.meta.url)));
initBlocks(read('blocks'), read('blockCollisionShapes'));
const id = (name) => blocks.findIndex((b) => b && b.name === name);
function system() {
  const p = Object.create(Particles.prototype);
  p.list = []; p.game = { settings: { particles: 0 }, sound: { play() {} }, player: { creative: false }, inventory: { held: () => null }, world: { getState: () => 0, getCollisions: () => [], getBlockId: () => 0, getSkyLight: () => 15, getBlockLight: () => 0 } };
  return p;
}
test('brewing stand smoke, ender chest portal, powered repeater dust, end portal smoke, wet sponge drips', () => {
  for (const [name, meta, min] of [['brewing_stand', 0, 1], ['ender_chest', 2, 3], ['powered_repeater', 0, 1], ['end_portal', 0, 1]]) {
    const s = system(); s.randomDisplayTick(0, 64, 0, (id(name) << 4) | meta);
    assert.ok(s.list.length >= min, name);
  }
  const s = system(); for (let i = 0; i < 60; i++) s.randomDisplayTick(0, 64, 0, (id('sponge') << 4) | 1);
  assert.ok(s.list.length > 0, 'wet sponge');
  const dry = system(); for (let i = 0; i < 60; i++) dry.randomDisplayTick(0, 64, 0, id('sponge') << 4);
  assert.equal(dry.list.length, 0, 'dry sponge');
});
