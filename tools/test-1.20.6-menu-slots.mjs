// MENU-01: every 1.20.6 menu type opened through the real window/screen path matches the native MenuType slot list:
// pixel position of each slot and which container / container index it addresses.
import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {openContainerScreen} from '../client/js/gui/screens/containers.js';
import {ContainerWindow,Inventory} from '../client/js/game/container.js';
import {MENUS_766,menuInfo766} from '../client/js/game/menus-1.20.6.js';
import {Items} from '../client/js/game/items.js';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/menus-1.20.6.json',import.meta.url))).menus;
const read=n=>JSON.parse(readFileSync(new URL('../client/data/'+n+'.json',import.meta.url)));
const data=Object.fromEntries(['items','blocks','creative','enchantments'].map(n=>[n,read(n)]));
const any=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='then'?undefined:any,apply:()=>any});
function open(name,id){
  const g={assets:{data,translate:k=>k,texture:()=>null},settings:{},heldSlot:0,player:{},sound:any,gui:any,send(){},enabledFeatures:new Set(['minecraft:vanilla'])};
  g.items=new Items(g.assets);g.assets.itemsByName=g.items.byName;g.recipeBook={stateFor:()=>({open:false,filtering:false}),recipes:[],known:new Set()};
  g.inventory=new Inventory(g);let screen=null;g.screens={open:s=>{screen=s;},current:null,closeContainer(){}};
  const m=menuInfo766(Number(id)),win=new ContainerWindow(g,1,m.type,'t',m.slotCount);g.window=win;openContainerScreen(g,win);return {win,screen};
}
test('every registered menu type has a native fixture',()=>assert.deepEqual(Object.values(MENUS_766).filter(n=>!fixture[n]),[]));
for(const [id,name] of Object.entries(MENUS_766))test('native slots: '+name,()=>{
  const native=fixture[name].slots,{win,screen}=open(name,id);
  assert.equal(win.slots.length,native.length,'slot count');
  native.forEach(([x,y,kind,index],i)=>{
    const slot=win.slots[i];
    if(kind==='player')assert.equal(slot.playerIndex,index,'slot '+i+' player index');
    else assert.equal(slot.playerIndex,undefined,'slot '+i+' belongs to the menu');
  });
  // LecternScreen is BookViewScreen: its one menu slot (the book) is never drawn
  if(name==='minecraft:lectern')return;
  const pos=new Map(screen.slotPos.map(([i,x,y])=>[i,[x,y]]));
  native.forEach(([x,y],i)=>assert.deepEqual(pos.get(i),[x,y],'slot '+i+' position'));
});
