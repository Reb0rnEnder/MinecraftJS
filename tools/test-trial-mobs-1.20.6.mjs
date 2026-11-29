// Native 1.20.6 update_1_21 experiment presentation: BoggedModel/SkeletonClothingLayer, BreezeModel with its
// BreezeRenderer.enable part sets and pose-driven keyframe clips, and WindChargeModel spin.
import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as M from '../client/js/render/entity-models.js';
import {BREEZE_ANIMATIONS_766} from '../client/js/render/animations-breeze-1.20.6.js';
M.setJarModels(JSON.parse(readFileSync(new URL('../client/assets/bundles/entity-models.json',import.meta.url))));
const shown=(m,keys)=>Object.fromEntries(keys.map(k=>[k,m.parts[k].visible]));
test('bogged hides its head mushrooms once sheared and keeps the clothing layer',()=>{
  const m=M.bogged();m.animate(m,{age:1,ls:0,lsa:0,yaw:0,pitch:0,entity:{}});assert.equal(m.parts.mushrooms.visible,true);
  m.animate(m,{age:1,ls:0,lsa:0,yaw:0,pitch:0,entity:{boggedSheared:true}});assert.equal(m.parts.mushrooms.visible,false);
  assert.ok(M.biped('boggedOverlay').parts.head);
});
test('breeze main pass draws head and rods; wind and eyes layers draw their own parts',()=>{
  const m=M.breeze(),keys=['head','eyes','rods','wind_body'];
  m.animate(m,{age:3,entity:{}});assert.deepEqual(shown(m,keys),{head:true,eyes:false,rods:true,wind_body:false});
  m.animate(m,{age:3,entity:{},breezeParts:['wind_body']});assert.deepEqual(shown(m,keys),{head:false,eyes:false,rods:false,wind_body:true});
});
test('breeze procedural pose and native clips',()=>{
  assert.deepEqual(Object.keys(BREEZE_ANIMATIONS_766).sort(),['JUMP','SHOOT','SLIDE','SLIDE_BACK']);
  const m=M.breeze();m.animate(m,{age:0,entity:{}});
  assert.equal(m.parts.head.py,4.25);assert.equal(m.parts.rods.ry,0);
  const idle=m.parts.body.rx;m.animate(m,{age:10,entity:{breezeShoot:0}});
  // SHOOT moves bones away from the idle pose part way through the clip
  assert.notEqual(JSON.stringify([m.parts.head.px,m.parts.head.py,m.parts.head.pz,m.parts.body.rx]),JSON.stringify([0,4+Math.cos(10*Math.PI*-0.1)/4,0,idle]));
});
test('wind charge parts counter-rotate 16 degrees per tick',()=>{
  const m=M.windCharge();m.animate(m,{age:2});
  assert.ok(Math.abs(m.parts.wind.ry-32*Math.PI/180)<1e-9);assert.ok(Math.abs(m.parts.wind_charge.ry+32*Math.PI/180)<1e-9);
});
