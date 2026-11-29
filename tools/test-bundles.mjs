// Native 1.20.6 BundleItem / BundleContents behaviour on component stacks (bundle_contents), checked against the
// decompiled 1.20.6 client: exact fraction weights, shulker boxes refused, unstackables never merge, the
// bundle feature flag, and wire round trips of the predicted contents.
import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';
import{Items}from'../client/js/game/items.js';import{Inventory,stackable}from'../client/js/game/container.js';
import{Interaction}from'../client/js/game/interaction.js';
import{bundleAdd,bundleRemove,bundleContents,bundleWeight,bundleContentWeight,bundleBar,emptyBundle}from'../client/js/game/bundle.js';
import{bundleTooltipLayout,drawBundleTooltip}from'../client/js/gui/bundle-tooltip.js';
import{createItemStack766,readSlot766,writeSlot766}from'../client/js/net/item-components-1.20.6.js';
import{Reader766,Writer766}from'../client/js/net/configuration-1.20.6.js';

const read=n=>JSON.parse(readFileSync(new URL('../client/data/'+n+'.json',import.meta.url))),data=Object.fromEntries(['items','blocks','creative','enchantments'].map(n=>[n,read(n)]));
function fixture(features=['minecraft:vanilla','minecraft:bundle']){
  const sounds=[],packets=[],g={assets:{data,translate:(k,a=[])=>k+':'+a.join(',')},heldSlot:0,gameMode:0,player:{creative:false},sound:{playAtPlayer:(...a)=>sounds.push(a)},send:p=>packets.push(p),cooldownFraction:()=>0,enabledFeatures:new Set(features)};
  g.items=new Items(g.assets);g.inventory=new Inventory(g);g.interaction=new Interaction(g);
  const item=(name,count=1,added=[])=>createItemStack766(g.items.byName.get(name).id,count,{added,removed:[]});
  return{g,item,sounds,packets};
}
const roundTrip=item=>{const w=new Writer766();writeSlot766(w,item);return readSlot766(new Reader766(w.build()));};

test('weights are exact BundleContents fractions, nested bundles add 1/16, max_stack_size 99 is not rounded',()=>{
  const{g,item}=fixture(),b=item('bundle');
  assert.equal(bundleWeight(item('stone'),g.items),1);
  assert.equal(bundleWeight(item('ender_pearl'),g.items),4);
  assert.equal(bundleWeight(item('diamond_sword'),g.items),64);
  assert.equal(bundleWeight(b,g.items),4);
  assert.equal(bundleAdd(b,item('stone',12),g.items,stackable),12);
  assert.equal(bundleWeight(b,g.items),16);
  // 99 stacks of 1/99 each fill exactly one bundle
  const big=b=>bundleAdd(b,item('stone',99,[{type:'max_stack_size',data:99}]),g.items,stackable);
  const c=item('bundle');assert.equal(big(c),99);assert.equal(bundleContentWeight(c,g.items),64);
});

test('server-sent bundle_contents is read, and predicted contents encode back onto the wire',()=>{
  const{g,item}=fixture(),wire=roundTrip(item('bundle',1,[{type:'bundle_contents',data:{contents:[item('stone',5),item('ender_pearl',2)]}}]));
  const list=bundleContents(wire,g.items);
  assert.deepEqual(list.map(e=>[g.items.name(e.id),e.count]),[['stone',5],['ender_pearl',2]]);
  assert.equal(bundleContentWeight(wire,g.items),13);
  assert.ok(g.items.tooltip(wire).some(s=>s.includes('item.minecraft.bundle.fullness:13,64')));
  bundleAdd(wire,item('dirt',3),g.items,stackable);
  const back=roundTrip(wire);
  assert.deepEqual(bundleContents(back,g.items).map(e=>[g.items.name(e.id),e.count]),[['dirt',3],['stone',5],['ender_pearl',2]]);
  // emptied: the patch entry goes away (the default is an empty bundle_contents)
  while(bundleRemove(back,g.items));
  assert.equal(back.componentPatch.added.length,0);
  assert.ok(stackable(back,item('bundle')));
});

test('right-clicking items into a carried bundle respects capacity, merges stackables and keeps components',()=>{
  const{g,item}=fixture(),inv=g.inventory,bundle=item('bundle');
  inv.cursor=bundle;inv.setSlot(36,item('ender_pearl',20));inv.slotClick(36,1,0);
  assert.equal(bundleContentWeight(inv.cursor,g.items),64);assert.equal(inv.get(36).count,4);
  assert.equal(bundleContents(inv.cursor,g.items)[0].count,16);
  const bar=bundleBar(inv.cursor,g.items);assert.equal(bar.width,13);assert.equal(bar.color,0x6666ff);
  inv.slotClick(37,1,0);assert.equal(inv.get(37).count,16);assert.equal(bundleContentWeight(inv.cursor,g.items),0);
  const named=item('stone',5,[{type:'custom_model_data',data:12}]);
  inv.setSlot(36,named);inv.slotClick(36,1,0);assert.equal(inv.get(36),null);
  inv.setSlot(36,item('stone',3,[{type:'custom_model_data',data:12}]));inv.slotClick(36,1,0);
  assert.equal(bundleContents(inv.cursor,g.items).length,1,'stackable equal stacks merge');
  const out=bundleRemove(inv.cursor,g.items);assert.ok(stackable(out,named));assert.equal(out.count,8);
  // unstackable items never merge (findStackIndex requires isStackable)
  const b2=item('bundle');bundleAdd(b2,item('wooden_shovel'),g.items,stackable);
  assert.equal(bundleAdd(b2,item('wooden_shovel'),g.items,stackable),0,'a tool fills the bundle');
  const b3=item('bundle');bundleAdd(b3,item('ender_pearl',1),g.items,stackable);bundleAdd(b3,item('snowball',1),g.items,stackable);bundleAdd(b3,item('ender_pearl',1),g.items,stackable);
  assert.deepEqual(bundleContents(b3,g.items).map(e=>[g.items.name(e.id),e.count]),[['ender_pearl',2],['snowball',1]]);
});

test('a bundle in a slot takes and returns the cursor; shulker boxes are refused but stained glass panes are not',()=>{
  const{g,item}=fixture(),inv=g.inventory,b=item('bundle');
  inv.setSlot(36,b);inv.cursor=item('stone',40);inv.slotClick(36,1,0);
  assert.equal(inv.cursor,null);assert.equal(bundleContentWeight(inv.get(36),g.items),40);
  inv.slotClick(36,1,0);assert.equal(inv.cursor.count,40);assert.equal(bundleContentWeight(inv.get(36),g.items),0);
  const c=item('bundle');
  assert.equal(bundleAdd(c,item('shulker_box'),g.items,stackable),0);
  assert.equal(bundleAdd(c,item('purple_shulker_box'),g.items,stackable),0);
  assert.equal(bundleAdd(c,item('blue_stained_glass_pane',4),g.items,stackable),4);
});

test('placing a filled carried bundle into a slot keeps its contents',()=>{
  const{g,item}=fixture(),inv=g.inventory;
  inv.cursor=item('bundle');inv.setSlot(36,item('dirt',10));inv.slotClick(36,1,0);
  inv.slotClick(38,0,0);
  assert.equal(inv.cursor,null);
  assert.deepEqual(bundleContents(inv.get(38),g.items).map(e=>[g.items.name(e.id),e.count]),[['dirt',10]]);
});

test('without the bundle feature flag the bundle is an ordinary item',()=>{
  const{g,item}=fixture(['minecraft:vanilla']),inv=g.inventory;
  inv.cursor=item('bundle');inv.setSlot(36,item('dirt',10));inv.slotClick(36,1,0);
  assert.equal(inv.get(36)&&g.items.name(inv.get(36).id),'bundle','right click swaps the stacks');
  assert.equal(emptyBundle(g,item('bundle',1,[{type:'bundle_contents',data:{contents:[item('dirt')]}}])),false);
});

test('using a bundle empties it; the tooltip draws the native grid and fullness line',()=>{
  const{g,item,packets,sounds}=fixture(),b=item('bundle');
  g.inventory.main[0]=b;bundleAdd(b,item('stone',12),g.items,stackable);
  const lines=g.items.tooltip(b);
  assert.ok(lines.some(s=>s.includes('item.minecraft.bundle.fullness:12,64')));
  assert.equal(lines.bundleTooltip.items.length,1);
  assert.deepEqual(bundleTooltipLayout(lines.bundleTooltip),{columns:2,rows:1,width:38,height:26});
  const sprites=[],icons=[];
  drawBundleTooltip({sprite:(...a)=>sprites.push(a),blit:()=>assert.fail('1.20.6 has no bundle sheet'),rect(){},itemRenderer:{drawItem:(...a)=>icons.push(a)}},lines.bundleTooltip,0,0);
  assert.equal(icons.length,1);
  assert.deepEqual(sprites.map(s=>s[0]),['container/bundle/background','container/bundle/slot','container/bundle/slot']);
  assert.equal(g.interaction.sendUseItem(b),true);assert.equal(packets.length,1);
  assert.equal(bundleContentWeight(b,g.items),0);assert.equal(emptyBundle(g,b),false);
  assert.ok(sounds.some(s=>s[0]==='item.bundle.drop_contents'));
});
