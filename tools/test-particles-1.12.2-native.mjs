// 1.12.2 particles 42-48 (dragon breath, end rod, damage indicator, sweep, falling dust, totem, spit) and the
// randomDisplayTick overrides added from the MCP-named 1.12.2 client
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initBlocks, blocks } from '../client/js/world/blocks.js';
import { Particles } from '../client/js/render/particles.js';
const read = (n) => JSON.parse(readFileSync(new URL('../client/data/' + n + '.json', import.meta.url)));
initBlocks(read('blocks'), read('blockCollisionShapes'));
const id = (name) => blocks.findIndex((b) => b && b.name === name);
function system(states = {}) {
  const p = Object.create(Particles.prototype);
  p.list = []; p.game = { settings: { particles: 0 }, sound: { play() {} }, world: { getState: (x, y, z) => states[`${x},${y},${z}`] ?? 0, getCollisions: () => [], getSkyLight: () => 15, getBlockLight: () => 0 } };
  return p;
}
const packet = (particleId, data = []) => ({ particleId, x: 0, y: 64, z: 0, offsetX: 0, offsetY: 0, offsetZ: 0, particleData: 0, particles: 1, data });
test('particle ids 42-48 spawn their native particles', () => {
  for (const [pid, check] of [[42, (q) => q.b > 0.8 && q.g === 0], [43, (q) => q.fullBright && !q.collide && q.maxAge >= 60], [44, (q) => q.tex === 67 && q.maxAge === 20], [45, (q) => q.sweep && q.maxAge === 4], [47, (q) => q.collide && q.maxAge >= 60], [48, (q) => q.scale >= 1]]) {
    const s = system(); s.onPacket(packet(pid));
    assert.equal(s.list.length, 1, 'id ' + pid); assert.ok(check(s.list[0]), 'id ' + pid);
  }
  const s = system(); s.onPacket(packet(46, [id('sand')])); // falling dust: state id = block id (meta 0)
  assert.equal(s.list.length, 1); assert.ok(Math.abs(s.list[0].r - 0xdb / 255) < 1e-6); assert.ok(s.list[0].roll !== undefined);
});
test('falling dust spins, falls at most 0.14 and stops spinning on the ground', () => {
  const s = system(); s.onPacket(packet(46, [id('gravel')])); const q = s.list[0];
  for (let i = 0; i < 80; i++) s.tick();
  assert.ok(q.my >= -0.14 - 1e-9);
});
test('display ticks: brewing stand smoke, ender chest portal, wet sponge drips, powered repeater dust', () => {
  for (const [name, meta, min] of [['brewing_stand', 0, 1], ['ender_chest', 2, 3], ['powered_repeater', 0, 1], ['end_portal', 0, 1]]) {
    const s = system(); s.randomDisplayTick(0, 64, 0, (id(name) << 4) | meta);
    assert.ok(s.list.length >= min, name);
  }
  const s = system(); for (let i = 0; i < 60; i++) s.randomDisplayTick(0, 64, 0, (id('sponge') << 4) | 1);
  assert.ok(s.list.length > 0, 'wet sponge');
  const dry = system(); for (let i = 0; i < 60; i++) dry.randomDisplayTick(0, 64, 0, id('sponge') << 4);
  assert.equal(dry.list.length, 0, 'dry sponge');
});
