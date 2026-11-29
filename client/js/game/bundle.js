// Native 1.20.6 BundleItem / BundleContents. The contents live in the bundle_contents component (newest stack first),
// weights are exact fractions of a full bundle, and only shulker boxes refuse to go in
// (BlockItem.canFitInsideContainerItems). Every bundle behaviour is gated on the bundle feature flag (isItemEnabled).
import{createItemStack766}from'../net/item-components-1.20.6.js';
const BAR_COLOR=0x6666ff,FEATURE='minecraft:bundle';
const gcd=(a,b)=>{while(b){[a,b]=[b,a%b];}return Math.abs(a)||1;};
const fr=(n,d=1)=>{if(d<0){n=-n;d=-d;}const g=gcd(n,d);return[n/g,d/g];};
const add=(a,b)=>fr(a[0]*b[1]+b[0]*a[1],a[1]*b[1]),sub=(a,b)=>fr(a[0]*b[1]-b[0]*a[1],a[1]*b[1]),mul=(a,k)=>fr(a[0]*k,a[1]);
const ONE=[1,1],ZERO=[0,1],NESTED=[1,16],num=f=>f[0]/f[1];
export const isBundle=(item,items)=>!!item&&items.name(item.id)==='bundle';
export const bundleEnabled=game=>!game?.enabledFeatures||game.enabledFeatures.has(FEATURE);
const canFit=(item,items)=>!/shulker_box$/.test(items.name(item.id));
// the effective bundle_contents list, or null when the stack has no bundle_contents component
function contents(item,items){
 if(!item)return null;const c=items.components(item);if(!Object.hasOwn(c,'bundle_contents'))return null;
 const v=c.bundle_contents;return Array.isArray(v)?v:v?.contents??[];
}
const stackOf=(item,count)=>createItemStack766(item.id,count,item.componentPatch||{added:[],removed:[]});
function weightOf(item,items){
 const inner=contents(item,items);if(inner)return add(NESTED,listWeight(inner,items));
 const bees=items.component(item,'bees'),list=Array.isArray(bees)?bees:bees?.bees;
 if(list?.length)return ONE;
 return fr(1,items.maxStack(item));
}
const listWeight=(list,items)=>list.reduce((w,e)=>add(w,mul(weightOf(e,items),e.count)),ZERO);
const maxToAdd=(list,item,items)=>{const room=sub(ONE,listWeight(list,items)),w=weightOf(item,items);return Math.max(Math.trunc(room[0]*w[1]/(room[1]*w[0])),0);};
const isStackable=(item,items)=>items.maxStack(item)>1&&!(items.isDamageable(item)&&items.damage(item)>0);
// BundleContents.Mutable.tryInsert: moves up to the room left out of `item` (its count shrinks) and returns the amount
function tryInsert(list,item,items,equal){
 if(!item||item.count<=0||!canFit(item,items))return 0;
 const count=Math.min(item.count,maxToAdd(list,item,items));if(!count)return 0;
 const at=isStackable(item,items)?list.findIndex(e=>equal(e,item)):-1;
 if(at>=0){const old=list.splice(at,1)[0];list.unshift(stackOf(old,old.count+count));}else list.unshift(stackOf(item,count));
 item.count-=count;return count;
}
// ItemStack.set(BUNDLE_CONTENTS, ...): an empty list equals the default, so the patch entry is dropped
function setContents(item,list){
 const patch=item.componentPatch||{added:[],removed:[]};
 const added=patch.added.filter(c=>c.type!=='bundle_contents'),removed=patch.removed.filter(t=>t!=='bundle_contents');
 if(list.length)added.push({type:'bundle_contents',data:{contents:list}});
 const fresh=createItemStack766(item.id,item.count,{added,removed});
 delete item.nbt;delete item.nbtRaw;Object.assign(item,fresh);
}
export function bundleContents(item,items){return contents(item,items)??[];}
// fullness in 64ths (BundleItem tooltip uses Mth.mulAndTruncate(weight, 64); the "filled" predicate the float)
export function bundleContentWeight(item,items){return num(listWeight(bundleContents(item,items),items))*64;}
export function bundleWeight(item,items){return num(weightOf(item,items))*64;}
export function bundleAdd(bundle,item,items,equal){const list=[...bundleContents(bundle,items)],n=tryInsert(list,{...item},items,equal);if(n)setContents(bundle,list);return n;}
export function bundleRemove(bundle,items){const list=[...bundleContents(bundle,items)];if(!list.length)return null;const first=list.shift();setContents(bundle,list);return stackOf(first,first.count);}
export function bundleSound(game,kind){game.sound?.playAtPlayer?.('item.bundle.'+kind,.8,.8+Math.random()*.4,'player');}
// BundleItem.use / dropContents: only a non-empty bundle empties (the server drops the stacks)
export function emptyBundle(game,item){if(!bundleEnabled(game))return false;const items=game.items,list=contents(item,items);if(!list?.length)return false;setContents(item,[]);bundleSound(game,'drop_contents');return true;}
// AbstractContainerMenu.tryItemClickBehaviourOverride: the carried stack's overrideStackedOnOther, then the clicked
// stack's overrideOtherStackedOnMe. Both only react to the secondary (right) button.
export function bundleSlotClick(container,slotId,button,equal){
 if(button!==1||!bundleEnabled(container.game))return false;
 const slot=container.slots[slotId];if(!slot)return false;
 const items=container.items,inv=container.inv,cur=inv.cursor,stack=slot.item;
 const carried=isBundle(cur,items)?contents(cur,items):null;
 if(carried){
  const list=[...carried];
  if(!stack){
   bundleSound(container.game,'remove_one');
   const taken=list.shift();
   if(taken){
    // Slot.safeInsert, then whatever did not fit goes back in
    const rest=stackOf(taken,taken.count);
    if(container.isValid(slotId,rest)){const n=Math.min(rest.count,container.slotLimit(slotId,rest));if(n>0){container.put(slotId,stackOf(taken,n));rest.count-=n;}}
    if(rest.count>0)tryInsert(list,rest,items,equal);
   }
  }else if(canFit(stack,items)){
   // tryTransfer: Slot.safeTake(count, maxAmountToAdd) refuses when it cannot pick up, or when a partial take is
   // asked of a slot that does not allow modification
   const max=maxToAdd(list,stack,items),n=Math.min(stack.count,max);
   if(n>0&&container.canTake(slotId)&&(container.isValid(slotId,stack)||n>=stack.count)){
    const taken=container.decr(slotId,n);
    if(taken){const moved=tryInsert(list,{...taken},items,equal);container.onPickupFromSlot(slotId,taken);if(moved>0)bundleSound(container.game,'insert');}
   }
  }
  setContents(cur,list);return true;
 }
 const own=isBundle(stack,items)?contents(stack,items):null;
 if(own&&container.canTake(slotId)&&container.isValid(slotId,stack)){
  const list=[...own];
  if(!cur){const taken=list.shift();if(taken){bundleSound(container.game,'remove_one');inv.cursor=stackOf(taken,taken.count);}}
  else{if(tryInsert(list,cur,items,equal)>0)bundleSound(container.game,'insert');if(cur.count<=0)inv.cursor=null;}
  setContents(stack,list);container.onSlotChanged(slotId);return true;
 }
 return false;
}
export function bundleBar(item,items){const w=listWeight(bundleContents(item,items),items);return w[0]>0?{width:Math.min(1+Math.trunc(w[0]*12/w[1]),13),color:BAR_COLOR}:null;}
