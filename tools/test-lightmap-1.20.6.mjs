// Native 1.20.6 LightTexture.updateLightTexture and GameRenderer.getNightVisionScale (lightmap-1.20.6.js)
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { updateLightmap766, nightVisionScale766 } from '../client/js/render/lightmap-1.20.6.js';
const cell = (d, sky, block) => Array.from(d.subarray((sky * 16 + block) * 4, (sky * 16 + block) * 4 + 3));
const map = (o) => { const d = new Uint8Array(1024); updateLightmap766(d, { skyDarken: 1, gamma: 0.5, ...o }); return d; };

test('darkness floor and full light match the native formula', () => {
  const d = map({ skyDarken: 0.2 });
  // unlit, night: 0.75 * 0.04 lift twice through gamma 0.5
  for (const c of cell(d, 0, 0)) assert.ok(c > 5 && c < 30, String(c));
  assert.deepEqual(cell(map({}), 15, 15), [252, 252, 252]); // the last lerp toward 0.75 caps at 0.99
});

test('night vision lifts dark cells to a full channel and leaves bright cells alone', () => {
  const night = map({ skyDarken: 0.2 }), nv = map({ skyDarken: 0.2, nightVision: 1 });
  assert.ok(Math.max(...cell(nv, 0, 0)) >= 250, 'dark cell lifted');
  const lit = cell(map({ skyDarken: 0.2 }), 0, 15), litNv = cell(map({ skyDarken: 0.2, nightVision: 1 }), 0, 15);
  assert.ok(litNv.every((c, i) => c >= lit[i]), 'torch-lit cell never darker');
  assert.ok(cell(nv, 15, 0)[2] >= cell(night, 15, 0)[2]);
});

test('getNightVisionScale flickers only in the last 200 ticks', () => {
  assert.equal(nightVisionScale766({ duration: 400 }, 0), 1);
  assert.equal(nightVisionScale766({ duration: -1 }, 0), 1);
  const s = nightVisionScale766({ duration: 150 }, 0.5);
  assert.ok(s >= 0.4 && s <= 1);
  assert.equal(nightVisionScale766(undefined, 0), 0);
});

test('the End forces the bright lightmap tint', () => {
  const [r, g] = cell(map({ forceBright: true }), 0, 0);
  assert.ok(g >= r, 'green channel lifted toward 1.12');
});
