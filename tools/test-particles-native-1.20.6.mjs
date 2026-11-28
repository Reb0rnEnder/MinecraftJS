// Native 1.20.6 particle providers, animateTick additions and levelEvent particle cases (particles-1.20.6.js)
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initBlocks, findState } from '../client/js/world/blocks.js';
import { Particles } from '../client/js/render/particles.js';
import { particle766, animateTick766, worldEvent766, NATIVE_766_PARTICLES } from '../client/js/render/particles-1.20.6.js';
import { gunzipSync } from 'node:zlib';

const read = (p) => { const b = readFileSync(p); return JSON.parse((p.endsWith('.gz') ? gunzipSync(b) : b).toString()); };
let blocksJson, shapesJson;
try { blocksJson = read('client/data/blocks.json'); shapesJson = read('client/data/blockCollisionShapes.json'); } catch { /* resolved below */ }
function loadBlocks() {
  if (blocksJson) { initBlocks(blocksJson, shapesJson); return true; }
  return false;
}
function system(states = {}, extra = {}) {
  const p = Object.create(Particles.prototype);
  p.list = []; p.game = { settings: { particles: 0 }, sound: { played: [], play(...a) { this.played.push(a[0]); } }, renderer: { camRot: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
    world: { hasSky: true, thunderStrength: 0, worldAge: 0, maxY: 320, getState: (x, y, z) => states[`${x},${y},${z}`] ?? 0, getCollisions: () => [], isRainingAt: () => false, getSkyLight: () => 15, getBlockLight: () => 0 },
    items: { byName: new Map([['cobweb', { id: 1 }]]) }, ...extra };
  p._itemAtlas = () => [0, 0, 1, 1];
  return p;
}
const ticks = (s, n) => { for (let i = 0; i < n; i++) s.tick(); };

test('the missing 1.20.6 particle types have providers', () => {
  for (const t of ['cherry_leaves', 'sculk_charge', 'sculk_charge_pop', 'sculk_soul', 'sonic_boom', 'egg_crack', 'falling_nectar', 'white_smoke', 'dust_plume', 'block_marker', 'dust_pillar', 'gust', 'small_gust', 'gust_emitter_large', 'gust_emitter_small', 'infested', 'raid_omen', 'trial_omen', 'item_cobweb', 'ominous_spawning', 'vault_connection', 'trial_spawner_detection', 'trial_spawner_detection_ominous'])
    assert.ok(NATIVE_766_PARTICLES.has(t), t);
});

test('CherryParticle: 300-tick petal with 0.05/0.075 quad, falls at 7.5e-4 per tick and drifts on its wind angle', () => {
  const s = system(), p = particle766(s, 'cherry_leaves', 0, 100, 0);
  assert.equal(p.maxAge, 300); assert.ok(p.scale === 0.5 || p.scale === 0.75); assert.equal(p.spriteMode, 'random');
  ticks(s, 3);
  assert.ok(p.my < 0 && p.my > -0.003); assert.ok(Math.hypot(p.mx, p.mz) > 0);
  assert.ok(p.roll !== 0, 'spins');
  assert.equal(p.geometryFn(p, 0, 0, 0, 0).length, 1);
});

test('sculk charge keeps its roll and given speed; sonic boom is a 16-tick stationary flash', () => {
  const s = system(), c = particle766(s, 'sculk_charge', 0, 0, 0, 0.001, 0, 0, { rotation: Math.PI });
  assert.equal(c.mx, 0.001); assert.equal(c.roll, Math.PI); assert.ok(c.maxAge >= 8 && c.maxAge < 20); assert.ok(c.fullBright);
  const b = particle766(s, 'sonic_boom', 0, 0, 0);
  assert.equal(b.maxAge, 16); assert.equal(b.scale, 15); ticks(s, 2); assert.equal(b.x, 0);
});

test('drips: water hang lasts 40 ticks then falls; lava drips are not full bright in 1.20.6', () => {
  const s = system(), hang = particle766(s, 'dripping_water', 0.5, 70, 0.5);
  assert.ok(!hang.fullBright);
  ticks(s, 41);
  assert.ok(!s.list.includes(hang)); assert.ok(s.list.some((q) => q.sprite === 'falling_water'));
  assert.ok(!particle766(s, 'dripping_lava', 0, 0, 0).fullBright);
});

test('gust emitter spawns three gusts on each emitting tick for its lifetime', () => {
  const s = system(); particle766(s, 'gust_emitter_large', 0, 0, 0);
  ticks(s, 10);
  assert.equal(s.list.filter((q) => q.sprite === 'gust').length > 0, true);
  assert.ok(!s.list.some((q) => q.invisible));
});

test('sniffer egg crack, sculk pop, bonemeal and trial spawner world events spawn their particles', { skip: !loadBlocks() && 'block data not built' }, () => {
  const s = system();
  assert.equal(worldEvent766(s, { effectId: 3009, location: { x: 0, y: 64, z: 0 }, data: 0 }), true);
  assert.ok(s.list.filter((q) => q.sprite === 'egg_crack').length >= 18);
  s.list.length = 0; worldEvent766(s, { effectId: 3006, location: { x: 0, y: 64, z: 0 }, data: 0 });
  assert.equal(s.list.filter((q) => q.sprite === 'sculk_charge_pop').length, 20); assert.ok(s.game.sound.played.includes('block.sculk.charge'));
  s.list.length = 0; worldEvent766(s, { effectId: 3013, location: { x: 0, y: 64, z: 0 }, data: 2 });
  assert.equal(s.list.filter((q) => q.sprite === 'trial_spawner_detection').length, 40);
  assert.equal(worldEvent766(s, { effectId: 1010, location: { x: 0, y: 0, z: 0 }, data: 0 }), false);
});

test('animateTick: cherry leaves drop petals, wet sponge and brewing stand particles', { skip: !loadBlocks() && 'block data not built' }, () => {
  const cherryLeaves = findState('cherry_leaves', { distance: '1', persistent: 'false', waterlogged: 'false' });
  const s = system();
  for (let i = 0; i < 400; i++) animateTick766(s, 0, 64, 0, cherryLeaves);
  assert.ok(s.list.some((q) => q.sprite === 'cherry_leaves'));
  s.list.length = 0; for (let i = 0; i < 50; i++) animateTick766(s, 0, 64, 0, findState('brewing_stand', {}));
  assert.ok(s.list.length > 0);
  s.list.length = 0; for (let i = 0; i < 50; i++) animateTick766(s, 0, 64, 0, findState('wet_sponge', {}));
  assert.ok(s.list.some((q) => q.sprite === 'dripping_water'));
});

test('ParticleEngine evicts the oldest past 16384 and caps spore blossom air at 1000', () => {
  const s = system(), first = s.add({ x: 0, y: 0, z: 0, maxAge: 1e9, collide: false, update: () => {} });
  for (let i = 0; i < 16384; i++) s.add({ x: 0, y: 0, z: 0, maxAge: 1e9, collide: false, update: () => {} });
  s.tick();
  assert.equal(s.list.length, 16384); assert.ok(!s.list.includes(first));
  const t = system();
  for (let i = 0; i < 1200; i++) t.add({ x: 0, y: 0, z: 0, sprite: 'spore_blossom_air', maxAge: 2, collide: false, update: () => {} });
  assert.equal(t.list.length, 1000);
  ticks(t, 3); assert.equal(t.list.length, 0); assert.equal(t.sporeCount, 0);
  assert.ok(t.add({ x: 0, y: 0, z: 0, sprite: 'spore_blossom_air', collide: false }));
});
