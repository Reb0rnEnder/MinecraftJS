// MipmapGenerator: gamma 2.2 averages; sprites with a fully transparent pixel drop those texels from the sums
// (still dividing by 4) and cut alpha below 96 to 0; opaque sprites average every channel. Cutout vs cutout_mipped
// come from Block.getRenderLayer.
import {test} from 'node:test';import assert from 'node:assert/strict';
import {buildMips} from '../client/js/gfx/device.js';
import {NATIVE_RENDER_LAYERS as L} from '../client/js/render/render-layers-1.13.2.js';
const NATIVE_RENDER_LAYERS=new Proxy(L,{get:(t,k)=>t[k]||'solid'});
const img=(px)=>Uint8Array.from(px.flat());
test('transparent sprite: a faint texel among transparent ones is cut below alpha 96; one opaque texel keeps 135; colours gamma-averaged',()=>{
  assert.equal(buildMips(2,2,img([[200,100,50,100],[0,0,0,0],[0,0,0,0],[0,0,0,0]]),1)[0].data[3],0);
  assert.equal(buildMips(2,2,img([[200,100,50,255],[0,0,0,0],[0,0,0,0],[0,0,0,0]]),1)[0].data[3],135);
  const two=buildMips(2,2,img([[200,100,50,255],[200,100,50,255],[0,0,0,0],[0,0,0,0]]),1)[0].data;
  const g=v=>(Math.pow(Math.pow(v/255,2.2)*2/4,1/2.2)*255)|0;
  assert.deepEqual([...two],[g(200),g(100),g(50),g(255)]);
  assert.ok(two[3]>=96);
});
test('opaque sprite: plain gamma average including partial alpha; per-sprite lookup overrides image detection',()=>{
  const d=img([[255,255,255,128],[0,0,0,128],[255,255,255,128],[0,0,0,128]]),m=buildMips(2,2,d,1)[0].data;
  const avg=(Math.pow((2*Math.pow(1,2.2))/4,1/2.2)*255)|0;assert.deepEqual([m[0],m[3]],[avg,128]);
  const t=img([[255,255,255,255],[0,0,0,0],[0,0,0,0],[0,0,0,0]]);assert.equal(buildMips(2,2,t,1,()=>false)[0].data[3],(Math.pow(0.25,1/2.2)*255)|0);
});
test('native 1.13.2 block layers: iron bars, panes, leaves and grass are cutoutMipped; flowers and glass cutout; ice translucent',()=>{
  assert.deepEqual(['iron_bars','glass_pane','oak_leaves','grass_block','poppy','glass','ice','stone'].map(n=>NATIVE_RENDER_LAYERS[n]),['cutoutMipped','cutoutMipped','cutoutMipped','cutoutMipped','cutout','cutout','translucent','solid']);
});
