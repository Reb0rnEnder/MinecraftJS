// 1.13.2 particle types the client ignored and the missing animateTick overrides (MCP-named 1.13.2 client)
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initBlocks, findState } from '../client/js/world/blocks.js';
import { Particles } from '../client/js/render/particles.js';
const read = (n) => JSON.parse(readFileSync(new URL('../client/data/' + n + '.json', import.meta.url)));
initBlocks(read('blocks'), read('blockCollisionShapes'));
const particles = read('particles');
const water = findState('water', { level: '0' });
function system(fill = 0) {
  const p = Object.create(Particles.prototype);
  p.list = []; p.game = { settings: { particles: 0 }, sound: { play() {} }, player: { creative: false }, inventory: { held: () => null }, assets: { data: { particles } }, world: { getState: () => fill, getCollisions: () => [], getBlockId: () => 0, isRainingAt: () => false, getSkyLight: () => 15, getBlockLight: () => 0 } };
  return p;
}
const packet = (name, data = {}) => ({ particleId: particles.findIndex((p) => p.name === name), x: 0, y: 64, z: 0, offsetX: 0, offsetY: 0, offsetZ: 0, particleData: 0, particles: 1, data });
test('every 1.13.2 particle type the client ignored now spawns', () => {
  for (const name of ['damage_indicator', 'dragon_breath', 'end_rod', 'spit', 'squid_ink', 'sweep_attack', 'totem_of_undying', 'bubble_pop', 'current_down', 'bubble_column_up', 'nautilus', 'dolphin']) {
    const s = system(water); s.onPacket(packet(name)); assert.equal(s.list.length, 1, name);
  }
  const s = system(); s.onPacket(packet('falling_dust', { blockState: findState('sand', {}) }));
  assert.ok(Math.abs(s.list[0].r - 0xdb / 255) < 1e-6); assert.ok(s.list[0].roll !== undefined);
});
test('bubbles end outside water', () => {
  const s = system(0); s.onPacket(packet('bubble_column_up')); s.tick(); assert.equal(s.list.length, 0);
});
test('display ticks: brewing stand, ender chest, powered repeater, powered lever, wet sponge, bubble column, end portal', () => {
  for (const [name, props, tries] of [['brewing_stand', {}, 1], ['ender_chest', {}, 1], ['repeater', { powered: 'true' }, 1], ['lever', { powered: 'true' }, 60], ['wet_sponge', {}, 60], ['bubble_column', { drag: 'false' }, 1], ['end_portal', {}, 1]]) {
    const s = system(name === 'bubble_column' ? water : 0), st = findState(name, props);
    for (let i = 0; i < tries; i++) s.randomDisplayTick(0, 64, 0, st);
    assert.ok(s.list.length > 0, name);
  }
});
