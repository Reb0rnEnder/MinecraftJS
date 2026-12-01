import {test} from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../client/js/game/game.js';import {EntityManager} from '../client/js/game/entities.js';import {C} from '../client/js/net/packets.js';
test('inventory key requests server-owned chest boat inventory instead of opening player UI',()=>{
 const packets=[],g={gameMode:0,entityId:42,ridingEntityId:9,player:{ridingEntity:{kind:'boat',chestBoat:true}},entities:{isHorse:()=>false},send:p=>packets.push(p),screens:{open(){throw Error('must wait for server container');}},tutorial:{openInventory(){throw Error('not a player inventory');}}};
 Game.prototype.openInventory.call(g);assert.deepEqual(packets,[C.entityAction(42,7)]);
 g.gameMode=3;Game.prototype.openInventory.call(g);assert.equal(packets.length,1);
});
test('chest boat single passenger uses the native 0.15 forward offset; ordinary boat stays centered (1.20.6 attachments)',()=>{
 const v={id:9,x:10,y:64,z:10,yaw:0,kind:'boat',entityName:'chest_boat',chestBoat:true,height:0.5625},manager=Object.assign(Object.create(EntityManager.prototype),{game:{entityId:42,player:{scale:1}},passengersOf:()=>[42],map:new Map()});
 // Boat.getPassengerAttachmentPoint: height / 3 = 0.1875 up; the player's vehicle attachment is 0.6
 const p=manager.riderPos(v,42,'player');assert.ok(Math.abs(p[0]-10)<1e-6);assert.ok(Math.abs(p[2]-(10+Math.fround(.15)))<1e-6);assert.ok(Math.abs(p[1]-(64+0.1875-0.6))<1e-6);
 v.chestBoat=false;v.entityName='boat';const q=manager.riderPos(v,42,'player');assert.ok(Math.abs(q[0]-10)<1e-9&&Math.abs(q[2]-10)<1e-9);assert.ok(Math.abs(q[1]-(64+0.1875-0.6))<1e-6);
 v.boatType=8;assert.ok(Math.abs(manager.riderPos(v,42,'player')[1]-(64+Math.fround(0.5625*Math.fround(0.8888889))-0.6))<1e-6);
});


