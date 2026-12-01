// MusicManager / MusicTicker: native start delay, replacement rules and next-song scheduling.
import {test} from 'node:test';import assert from 'node:assert/strict';
import {SoundManager} from '../client/js/audio/sound.js';
function rig(){
  const started=[],voices=[];
  const game={inWorld:false,player:null,dimension:0,screens:{current:null},hud:{bossFlag:()=>false},entities:{boss:()=>false},world:{getBiome:()=>1}};
  const s=Object.assign(Object.create(SoundManager.prototype),{game,currentMusic:null,nextSongDelay:100,
    play:async name=>{started.push(name);const voice={ended:false,stopped:false,stop(){this.stopped=true;}};voices.push(voice);return {voice};}});
  return {s,game,started,voices};
}
const flush=()=>new Promise(r=>setTimeout(r,0));
test('the first song waits for the 100-tick starting delay',async()=>{
  const {s,started}=rig();
  for(let i=0;i<100;i++)s._musicTick();
  assert.equal(started.length,0);
  s._musicTick();await flush();
  assert.deepEqual(started,['music.menu']);
});
test('joining a world: menu music is replaced only where the game music replaces it (1.16+: never)',async()=>{
  const {s,game,started,voices}=rig();
  for(let i=0;i<101;i++)s._musicTick();await flush();
  game.inWorld=true;game.player={x:0,y:64,z:0,creative:false,allowFlying:false,eyesInWater:false};
  s._musicTick();
  const replaces=!false; // 1.14.4
  assert.equal(voices[0].stopped,replaces);
  if(replaces)assert.ok(s.nextSongDelay<=6000&&s.nextSongDelay>=-1,String(s.nextSongDelay)); // rand(0, GAME min / 2), counted down once
});
test('a finished song schedules the next one between the type delays',async()=>{
  const {s,started,voices}=rig();
  for(let i=0;i<101;i++)s._musicTick();await flush();
  s._musicTick(); // seen playing
  voices[0].ended=true;s._musicTick();
  assert.equal(s.currentMusic,null);
  assert.ok(s.nextSongDelay>=19&&s.nextSongDelay<=600,String(s.nextSongDelay)); // MENU 20-600, counted down once
});
