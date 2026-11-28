// Built-in item models (beds, chests, banners, skulls...) share cached materials; every holder (dropped item,
// held item, frame, head) takes private copies so its own packed light reaches them, like the native renderers.
import {test} from 'node:test';import assert from 'node:assert/strict';
import {EntityRenderer} from '../client/js/render/entity-renderer.js';
import {Node} from '../client/js/gfx/scene.js';
import {EntityParams} from '../client/js/gfx/device.js';
test('holders own lit copies of shared built-in materials; full-bright ones (glint) stay shared',()=>{
  const r=Object.create(EntityRenderer.prototype),shared={pipeline:'entity',params:new EntityParams()},glint={pipeline:'entity',params:new EntityParams().setFullBright(true)};
  const tree=()=>{const n=new Node(),c=new Node();c.addDrawable({},shared);c.addDrawable({},glint);n.add(c);return n;};
  const a={materials:[]},b={materials:[]},ta=tree(),tb=tree();
  r._ownLitMaterials(a,ta);r._ownLitMaterials(b,tb);
  const ma=ta.children[0].drawables[0].mat,mb=tb.children[0].drawables[0].mat;
  assert.notEqual(ma,shared);assert.notEqual(ma.params,mb.params);assert.equal(ta.children[0].drawables[1].mat,glint);
  for(const m of a.materials)m.params.setLight(0,0);for(const m of b.materials)m.params.setLight(15,15);
  assert.deepEqual([ma.params.p[8],ma.params.p[9],mb.params.p[8],mb.params.p[9]],[0,0,15,15]);
  r._ownLitMaterials(a,ta);assert.equal(a.materials.length,1); // a rebuild replaces this holder's copies
});
