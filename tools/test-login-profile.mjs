import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { capePacketFromImage, skinPacketFromImage, presetPacket, DEFAULT_SKIN_PACKET } from '../client/js/game/cosmetics-packets.js';
import { parseLoginCommand, normalizeCommand, entryCommand, fallbackCommand, maskedCommand } from '../client/js/game/auto-login-command.js';
import { eaglerProfileFrames } from '../client/js/net/eagler-profile.js';

const require = createRequire(import.meta.url);
const msauth = require('../lib/msauth.js');

function capeImage() {
  const width = 64, height = 32, data = new Uint8Array(width * height * 4);
  const px = (x, y, r, g, b, a) => { const i = (y * width + x) * 4; data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a; };
  px(10, 5, 255, 0, 0, 255);      // front: red
  px(11, 5, 12, 34, 56, 0);       // transparent: must become black
  px(22, 13, 0, 255, 0, 255);     // right edge, source y=11+2
  return { width, height, data };
}

test('cape payload: type, size, RGB order and right edge', () => {
  const packet = capePacketFromImage(capeImage());
  assert.equal(packet.length, 1 + 23 * 17 * 3);
  assert.equal(packet.length, 1174);
  assert.equal(packet[0], 0x02);
  const at = (x, y) => 1 + (y * 23 + x) * 3;
  assert.deepEqual([...packet.slice(at(10, 5), at(10, 5) + 3)], [255, 0, 0]);
  assert.deepEqual([...packet.slice(at(11, 5), at(11, 5) + 3)], [0, 0, 0]);
  assert.deepEqual([...packet.slice(at(22, 8), at(22, 8) + 3)], [0, 255, 0]);
});

test('cape payload: absent image yields no packet', () => {
  assert.equal(capePacketFromImage(null), null);
});

test('skin payload: 0x02, slim flag and A,R,G,B order', () => {
  const data = new Uint8Array(64 * 64 * 4);
  data.set([1, 2, 3, 4], 0);
  const packet = skinPacketFromImage({ width: 64, height: 64, data }, true);
  assert.equal(packet.length, 2 + 64 * 64 * 4);
  assert.equal(packet.length, 16386);
  assert.equal(packet[0], 0x02);
  assert.equal(packet[1], 1);
  assert.deepEqual([...packet.slice(2, 6)], [4, 1, 2, 3]);
});

test('skin payload: HD skins sample down to the 64x64 protocol grid', () => {
  const data = new Uint8Array(128 * 128 * 4);
  data.set([9, 8, 7, 255], (64 * 128 + 64) * 4);
  const packet = skinPacketFromImage({ width: 128, height: 128, data }, false);
  assert.deepEqual([...packet.slice(2 + (32 * 64 + 32) * 4, 2 + (32 * 64 + 32) * 4 + 4)], [255, 9, 8, 7]);
});

test('preset packet and default skin', () => {
  assert.deepEqual([...presetPacket(7)], [0x01, 0, 0, 0, 7]);
  assert.deepEqual([...DEFAULT_SKIN_PACKET], [0x01, 0, 0, 0, 0]);
  assert.equal(skinPacketFromImage(null), null);
});

test('profile frames: name, length prefix and optional cape', () => {
  const skin = new Uint8Array(16386);
  const cape = new Uint8Array(1174);
  const frames = eaglerProfileFrames({ skin, cape });
  assert.equal(frames.length, 2);
  assert.equal(frames[0][0], 0x07);
  const nameLength = frames[0][1];
  assert.equal(Buffer.from(frames[0].slice(2, 2 + nameLength)).toString(), 'skin_v1');
  assert.equal((frames[0][2 + nameLength] << 8) | frames[0][3 + nameLength], skin.length);
  assert.equal(frames[0].length, 1 + 1 + 7 + 2 + skin.length);
  const capeName = frames[1][1];
  assert.equal(Buffer.from(frames[1].slice(2, 2 + capeName)).toString(), 'cape_v1');
  assert.equal(eaglerProfileFrames({ skin, cape: null }).length, 1);
  assert.equal(eaglerProfileFrames(null, DEFAULT_SKIN_PACKET).length, 1);
});

test('auto-login keeps a /register command for the register prompt', () => {
  const entry = parseLoginCommand('/register hunter2 hunter2');
  assert.equal(entry.mode, 'register');
  assert.equal(entry.command, '/register hunter2 hunter2');
  assert.equal(entry.login, '/login hunter2');
  assert.equal(normalizeCommand('/register hunter2 hunter2'), '/login hunter2');
  assert.equal(entryCommand(entry), '/login hunter2');
  assert.equal(fallbackCommand(entry), '/register hunter2 hunter2');
});

test('auto-login parses /login and rejects unrelated chat', () => {
  const entry = parseLoginCommand('  /login secret  ');
  assert.equal(entry.command, '/login secret');
  assert.equal(entry.mode, 'login');
  assert.equal(entryCommand(entry), '/login secret');
  assert.equal(fallbackCommand(entry), '/login secret');
  assert.equal(parseLoginCommand('hello /login secret'), null);
  assert.equal(normalizeCommand('/register a b'), '/login a');
  assert.equal(maskedCommand('/login secret'), '/login ******');
  assert.equal(maskedCommand('/register a b'), '/register ******');
});

test('auto-login command length follows the version chat limit', () => {
  const max = Number(process.env.MCJS_MAX_COMMAND) || 100;
  const long = '/login ' + 'x'.repeat(400);
  assert.equal(parseLoginCommand(long, max).command.length, max);
});

test('Mojang 204 responses are success, not an error', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), method: init && init.method });
    return { status: 204, ok: true, json: async () => { throw new Error('no body'); } };
  };
  try {
    assert.equal(await msauth.setCape('token', '00000000-0000-4000-8000-000000000000'), null);
    assert.equal(await msauth.resetSkin('token'), null);
    assert.equal(await msauth.hideCape('token'), null);
    assert.equal(calls.length, 3);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('Mojang profile response still validates real errors', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ status: 401, ok: false, json: async () => ({}) });
  try {
    await assert.rejects(() => msauth.setCape('token', '00000000-0000-4000-8000-000000000000'), /session expired/i);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('fixed modules are present in every tree', () => {
  const autoLogin = fs.readFileSync(new URL('../client/js/game/auto-login.js', import.meta.url), 'utf8');
  assert.match(autoLogin, /minecraftjs\.autologin\.enabled/);
  assert.match(autoLogin, /entryCommand/);
  assert.match(autoLogin, /observeServerChat/);
});
