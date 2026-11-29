// Player heads read the 1.20.5+ ResolvableProfile (item component / block entity "profile") as well as SkullOwner
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { EntityRenderer } from '../client/js/render/entity-renderer.js';
const tex = (url) => Buffer.from(JSON.stringify({ textures: { SKIN: { url } } })).toString('base64');
function renderer() {
  const r = Object.create(EntityRenderer.prototype), loads = [];
  r.skins = new Map(); r._loadSkin = (skin, key, url) => loads.push(url);
  r.game = { assets: { texture: (p) => 'default:' + p } };
  return { r, loads };
}
test('item component profile with textures loads its skin', () => {
  const { r, loads } = renderer();
  r.skullTexture({ name: 'Steve', properties: [{ name: 'textures', value: tex('http://textures.minecraft.net/texture/abc') }] })();
  assert.deepEqual(loads, ['http://textures.minecraft.net/texture/abc']);
});
test('block entity profile (int-array id) and legacy SkullOwner both resolve', () => {
  const { r, loads } = renderer();
  r.skullTexture({ id: [1, 2, 3, 4], properties: [{ name: 'textures', value: tex('http://textures.minecraft.net/texture/def') }] })();
  r.skullTexture({ Name: 'x', Properties: { textures: [{ Value: tex('http://textures.minecraft.net/texture/ghi') }] } })();
  assert.deepEqual(loads, ['http://textures.minecraft.net/texture/def', 'http://textures.minecraft.net/texture/ghi']);
});
test('a profile without textures falls back to the default skin until resolved', () => {
  const { r } = renderer();
  const f = r.skullTexture({ uuid: '00000000-0000-0000-0000-000000000001' });
  assert.match(String(f()), /^default:/);
});
