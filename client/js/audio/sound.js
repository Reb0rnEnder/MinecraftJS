import { NATIVE_BLOCK_SOUNDS } from './block-sounds-native.js';
import {sampleAttenuation} from './sample-attenuation.js';
import {soundGain} from './sound-gain.js';
// Sound engine: vanilla sounds.json (+ resource packs), played through the platform audio interface.
import { tr } from '../gui/i18n.js';
import { blocks } from '../world/blocks.js';
import { platform } from '../platform/platform.js';

// Block.SoundType equivalents: [stepName, breakName, placeName, volume, pitch]
const SOUND_TYPES = {
  stone: ['step.stone', 'dig.stone', 'dig.stone', 1, 1],
  wood: ['step.wood', 'dig.wood', 'dig.wood', 1, 1],
  gravel: ['step.gravel', 'dig.gravel', 'dig.gravel', 1, 1],
  grass: ['step.grass', 'dig.grass', 'dig.grass', 1, 1],
  metal: ['step.stone', 'dig.stone', 'dig.stone', 1, 1.5],
  glass: ['step.stone', 'dig.glass', 'dig.stone', 1, 1],
  cloth: ['step.cloth', 'dig.cloth', 'dig.cloth', 1, 1],
  sand: ['step.sand', 'dig.sand', 'dig.sand', 1, 1],
  snow: ['step.snow', 'dig.snow', 'dig.snow', 1, 1],
  ladder: ['step.ladder', 'dig.wood', 'dig.wood', 1, 1],
  anvil: ['step.stone', 'dig.stone', 'random.anvil_land', 0.3, 1],
  slime: ['mob.slime.small', 'mob.slime.big', 'mob.slime.big', 1, 1],
};

function soundTypeOf(b) {
  if (!b) return SOUND_TYPES.stone;
  // The version's own SoundType for every block (extracted); the name rules below only cover unknown blocks
  const native = NATIVE_BLOCK_SOUNDS[b.name];
  if (native) return native;
  const n = b.name;
  if (n === 'slime') return SOUND_TYPES.slime;
  if (n === 'anvil') return SOUND_TYPES.anvil;
  if (n === 'ladder') return SOUND_TYPES.ladder;
  if (/glass|^ice$|packed_ice|glowstone|beacon|sea_lantern|redstone_lamp|portal/.test(n)) return SOUND_TYPES.glass;
  if (/wool|carpet|cactus|cake/.test(n)) return SOUND_TYPES.cloth;
  if (/^sand$|soul_sand/.test(n)) return SOUND_TYPES.sand;
  if (/snow/.test(n)) return SOUND_TYPES.snow;
  if (/gravel|^dirt$|farmland|^clay$/.test(n)) return SOUND_TYPES.gravel;
  if (/^grass$|mycelium|leaves|sapling|tallgrass|deadbush|flower|vine|reeds|waterlily|hay_block|^tnt$|sponge|double_plant|wheat|carrots|potatoes|nether_wart|stem|mushroom$|cocoa|redstone_wire|tripwire$/.test(n)) return SOUND_TYPES.grass;
  if (/iron|gold_block|diamond_block|emerald_block|lapis_block|redstone_block|rail|hopper|cauldron|piston/.test(n) && !/ore$/.test(n)) return SOUND_TYPES.metal;
  if (b.material === 'wood' || /pumpkin|melon_block|bookshelf|chest|crafting|jukebox|noteblock|sign|_door|fence|trapdoor|log|planks/.test(n)) return SOUND_TYPES.wood;
  if (b.material === 'plant' || b.material === 'leaves') return SOUND_TYPES.grass;
  if (b.material === 'dirt') return SOUND_TYPES.gravel;
  if (b.material === 'wool') return SOUND_TYPES.cloth;
  return SOUND_TYPES.stone;
}

const MOB_SOUNDS = {
  50: ['mob.creeper.say', 'mob.creeper.death'], 51: ['mob.skeleton.hurt', 'mob.skeleton.death'], 52: ['mob.spider.say', 'mob.spider.death'],
  54: ['mob.zombie.hurt', 'mob.zombie.death'], 55: ['mob.slime.small', 'mob.slime.small'], 56: ['mob.ghast.scream', 'mob.ghast.death'],
  57: ['mob.zombiepig.zpighurt', 'mob.zombiepig.zpigdeath'], 58: ['mob.endermen.hit', 'mob.endermen.death'], 59: ['mob.spider.say', 'mob.spider.death'],
  60: ['mob.silverfish.hit', 'mob.silverfish.kill'], 61: ['mob.blaze.hit', 'mob.blaze.death'], 62: ['mob.slime.small', 'mob.slime.small'],
  64: ['mob.wither.hurt', 'mob.wither.death'], 65: ['mob.bat.hurt', 'mob.bat.death'], 66: ['mob.witch.hurt', 'mob.witch.death'],
  67: ['mob.silverfish.hit', 'mob.silverfish.kill'], 68: ['mob.guardian.hit', 'mob.guardian.death'], 90: ['mob.pig.say', 'mob.pig.death'],
  91: ['mob.sheep.say', 'mob.sheep.say'], 92: ['mob.cow.hurt', 'mob.cow.hurt'], 93: ['mob.chicken.hurt', 'mob.chicken.hurt'],
  94: [null, null], 95: ['mob.wolf.hurt', 'mob.wolf.death'], 96: ['mob.cow.hurt', 'mob.cow.hurt'], 98: ['mob.cat.hitt', 'mob.cat.hitt'],
  99: ['mob.irongolem.hit', 'mob.irongolem.death'], 100: ['mob.horse.hit', 'mob.horse.death'], 101: ['mob.rabbit.hurt', 'mob.rabbit.death'],
  120: ['mob.villager.hit', 'mob.villager.death'],
};

const CATEGORY_OF = (name) => {
  if (name.startsWith('music.')) return 'music';
  if (name.startsWith('records.')) return 'record';
  if (name.startsWith('ambient.weather')) return 'weather';
  if (name.startsWith('step.') || name.startsWith('dig.') || name.startsWith('tile.') || name.startsWith('random.door') || name.startsWith('random.chest') || name.startsWith('note.') || name.startsWith('fire.') || name.startsWith('liquid.')) return 'block';
  if (/^mob\.(zombie|skeleton|spider|creeper|blaze|ghast|endermen|slime|magmacube|silverfish|witch|wither|enderdragon|guardian|zombiepig)/.test(name)) return 'hostile';
  if (name.startsWith('mob.')) return 'neutral';
  if (name.startsWith('game.player') || name.startsWith('random.')) return 'player';
  if (name.startsWith('ambient.')) return 'ambient';
  return 'master';
};

export class SoundManager {
  constructor(game) {
    this.game = game;
    this.audio = platform().createAudio();
    this.defs = null;
    this.buffers = new Map();
    this.playing = new Set();
    this.nextSongDelay = 100; // MusicManager.STARTING_DELAY
    this.currentMusic = null;
    this.reload();
  }

  // (Re)load sound definitions, e.g. after resource packs change
  reload() {
    this.stopAll();
    this.buffers.clear();
    const generation=this.generation=(this.generation||0)+1;this.defs=null;this.ready=this.game.assets.loadSoundDefinitions().then(d=>{if(this.generation===generation)this.defs=d;}).catch(()=>{if(this.generation===generation)this.defs={};});return this.ready;
  }

  async preload(names=['ui.button.click','gui.button.press','random.click','entity.player.hurt','entity.generic.explode','block.stone.place','block.grass.place']){
    await this.ready;const files=new Set(),seen=new Set();const visit=name=>{if(seen.has(name))return;seen.add(name);for(const raw of this.defs?.[name]?.sounds||[]){const item=typeof raw==='string'?{name:raw}:raw;if(item.type==='event')visit(item.name);else if(!item.stream)files.add(item.name);}};for(const name of names)visit(name);await Promise.all([...files].slice(0,64).map(file=>this._buffer(file)));return files.size;
  }

  // SoundEngine.updateCategoryVolume: a slider change reaches every playing sound at once (master through the
  // listener gain); sounds whose category falls to 0 stop
  updateCategoryVolume(cat) {
    const settings = this.game.settings;
    for (const h of [...this.playing]) {
      if (cat !== 'master' && h.category !== cat) continue;
      const gain = h.gain ?? 1, level = h.category === 'master' ? 1 : (settings.soundVolumes[h.category] ?? 1);
      if (cat !== 'master' && Math.min(1, gain * level) <= 0) { h.voice?.stop(); this.playing.delete(h); continue; }
      h.voice?.setVolume?.(soundGain(gain, h.category, settings));
    }
  }

  volumeFor(cat) {
    const s = this.game.settings;
    const v = cat === 'master' ? 1 : (s.soundVolumes[cat] !== undefined ? s.soundVolumes[cat] : 1);
    return s.masterVolume * v;
  }

  _weight(name, seen = new Set()) {
    name = String(name || '').replace(/^minecraft:/, '');
    if (seen.has(name)) return 0;
    const next = new Set(seen).add(name);
    return (this.defs?.[name]?.sounds || []).reduce((sum, raw) => {
      const e = typeof raw === 'string' ? { name: raw } : raw;
      return sum + (e.type === 'event' ? this._weight(e.name, next) : e.weight ?? 1);
    }, 0);
  }

  _pick(name, seen = new Set()) {
    name = String(name || '').replace(/^minecraft:/, '');
    if (seen.has(name)) return null;
    const entries = this.defs?.[name]?.sounds;
    if (!entries?.length) return null;
    const next = new Set(seen).add(name), weighted = entries.map(raw => {
      const e = typeof raw === 'string' ? { name: raw } : raw;
      return [e, e.type === 'event' ? this._weight(e.name, next) : e.weight ?? 1];
    });
    const total = weighted.reduce((sum, [, weight]) => sum + weight, 0);
    if (!total) return null;
    let choice = Math.random() * total, pick;
    for (const [entry, weight] of weighted) { choice -= weight; if (choice < 0) { pick = entry; break; } }
    if (!pick) return null;
    if (pick.type === 'event') {
      const sound = this._pick(pick.name, next);
      return sound ? { ...sound, volume: sound.volume * (pick.volume ?? 1), pitch: sound.pitch * (pick.pitch ?? 1), stream: sound.stream || !!pick.stream } : null;
    }
    return { file: pick.name, volume: pick.volume ?? 1, pitch: pick.pitch ?? 1, stream: !!pick.stream };
  }

  async _buffer(file) {
    let b = this.buffers.get(file);
    if (b) return b;
    b = this.game.assets.readSound(file + '.ogg').then((bytes) => (bytes ? this.audio.decode(bytes) : null)).catch(() => null);
    this.buffers.set(file, b);
    return b;
  }

  // Positional sound at world coordinates
  async play(name, x, y, z, volume = 1, pitch = 1, opts = {}) {
    if (!this.audio) return null;
    const def = this._pick(name);
    if (!def) return null;
    const cat = def.category || CATEGORY_OF(name);
    // SoundEngine.play skips a sound only when its category volume is 0; master is the listener gain
    const catLevel = cat === 'master' ? 1 : (this.game.settings.soundVolumes[cat] ?? 1);
    if (Math.min(1, volume * catLevel) <= 0) return null;
    const generation = this.generation;
    const buf = await this._buffer(def.file);
    if (!buf || generation !== this.generation) return null;
    const handle = { name, category: cat, onEnd: null, gain: volume*def.volume };
    const voice = this.audio.play(buf, {
      volume: soundGain(volume*def.volume,cat,this.game.settings),
      pitch: Math.max(0.5, Math.min(2, pitch * def.pitch)),
      pos: !opts.global && x !== undefined ? [x, y, z] : null,
      maxDistance: sampleAttenuation(volume,def),
      onEnd: () => { this.playing.delete(handle); if (handle.onEnd) handle.onEnd(); },
    });
    if (!voice) return null;
    handle.voice = voice;
    this.playing.add(handle);
    return handle;
  }

  playAtPlayer(name, volume = 1, pitch = 1, category) {
    return this.play(name, 0, 0, 0, volume, pitch, category?{global:true,category}:{global:true});
  }

  // SoundHandler.getRandomSoundFromCategories: any sound event of those categories
  randomEvent(categories) {
    const names = Object.keys(this.defs || {}).filter((n) => categories.includes(this.defs[n].category));
    return names.length ? names[Math.floor(Math.random() * names.length)] : null;
  }

  playUi(name, pitch = 1) { return this.play(name, 0, 0, 0, 0.25, pitch, { global: true }); }

  stopAll() {
    this.generation = (this.generation || 0) + 1;
    for (const h of this.playing) h.voice.stop();
    this.playing.clear();
    if (this.currentMusic) this._stopMusic(this.currentMusic); // the music manager sees it inactive next tick
  }

  // Footsteps (Entity.playStepSound)
  // Entity.playStepSound: block below (snow layer on top wins), volume * 0.15, played at the entity's feet
  playStep(x, y, z, state, at = null) {
    let b = blocks[state >> 4];
    const above = blocks[this.game.world.getState(x, y + 1, z) >> 4];
    if (above && (above.name === 'snow_layer')) b = above;
    if (!b || b.id === 0 || b.isLiquid) return;
    const st = soundTypeOf(b);
    const p = at || [x + 0.5, y + 0.5, z + 0.5];
    this.play(st[0], p[0], p[1], p[2], st[3] * 0.15, st[4]);
  }

  // EntityLivingBase.fall (client side for the local player): fall thud, then the landing block's step sound
  playFall(damage, x, y, z, state) {
    this.play(damage > 4 ? 'game.player.hurt.fall.big' : 'game.player.hurt.fall.small', x, y, z, 1, 1);
    const b = blocks[state >> 4];
    if (b && b.id !== 0) {
      const st = soundTypeOf(b);
      this.play(st[0], x, y, z, st[3] * 0.5, st[4] * 0.75);
    }
  }

  // Looping sound whose volume / position the caller updates every tick (vanilla ITickableSound)
  async playLoop(name, x, y, z, opts = {}) {
    if (!this.audio) return null;
    const def = this._pick(name);
    if (!def) return null;
    const cat = def.category || CATEGORY_OF(name);
    const generation = this.generation;
    const buf = await this._buffer(def.file);
    if (!buf || generation !== this.generation) return null;
    const base = def.volume * this.volumeFor(cat);
    const voice = this.audio.play(buf, { volume: 0, pitch: def.pitch, pos: opts.global ? null : [x, y, z], maxDistance: sampleAttenuation(1,def), loop: true });
    if (!voice) return null;
    const handle = { category: cat, voice, base, gain: 0, stop: () => { voice.stop(); this.playing.delete(handle); }, setVolume: (v) => { handle.gain = v*def.volume; if (voice.setVolume) voice.setVolume(soundGain(v*def.volume,cat,this.game.settings)); }, setPosition: (p) => voice.setPosition && voice.setPosition(p), setPitch: (v) => voice.setPitch?.(Math.max(0.5, Math.min(2, v * def.pitch))) };
    this.playing.add(handle);
    return handle;
  }

  playBlockHit(x, y, z, state) {
    const st = soundTypeOf(blocks[state >> 4]);
    this.play(st[0], x + 0.5, y + 0.5, z + 0.5, (st[3] + 1) / 8, st[4] * 0.5);
  }

  playBlockBreak(x, y, z, state) {
    const block=blocks[state>>4];
    if(!block||block.id===0)return;
    const st = soundTypeOf(block);
    this.play(st[1], x + 0.5, y + 0.5, z + 0.5, (st[3] + 1) / 2, st[4] * 0.8);
  }

  // Explosion.finalizeExplosion: the explosion packet owns this client-local sound.
  playExplosion(x, y, z) {
    this.play('random.explode', x, y, z, 4, (1 + (Math.random() - Math.random()) * .2) * .7, { category: 'block' });
  }

  playBlockPlace(x, y, z, state) {
    const st = soundTypeOf(blocks[state >> 4]);
    this.play(st[2], x + 0.5, y + 0.5, z + 0.5, (st[3] + 1) / 2, st[4] * 0.8);
  }

  // EntityLiving.getHurtSound / getDeathSound (handleStatusUpdate 2 / 3)
  _mobSounds(e) {
    const t = e.type;
    if (t === 55 || t === 62) { const big = (e.size || 1) > 1 ? 'big' : 'small'; return ['mob.slime.' + big, 'mob.slime.' + big]; }
    if (t === 100) {
      const ht = (e.metadata && e.metadata[19]) || 0; // 0 horse, 1 donkey, 2 mule, 3 zombie, 4 skeleton
      const k = ht === 3 ? 'zombie.' : ht === 4 ? 'skeleton.' : ht === 1 || ht === 2 ? 'donkey.' : '';
      return ['mob.horse.' + k + 'hit', 'mob.horse.' + k + 'death'];
    }
    if (t === 68 && e.elder) return ['mob.guardian.elder.hit', 'mob.guardian.elder.death'];
    if (t === 63) return ['mob.enderdragon.hit', 'mob.enderdragon.end'];
    const s = MOB_SOUNDS[t];
    if (s) return s;
    const hostile = [53, 63, 64].includes(t) || (t >= 50 && t <= 68);
    return hostile ? ['game.hostile.hurt', 'game.hostile.die'] : ['game.neutral.hurt', 'game.neutral.die'];
  }

  playEntityHurt(e) {
    if (e.kind === 'player') { this.play('game.player.hurt', e.x, e.y, e.z, 1, (Math.random() - Math.random()) * 0.2 + 1); return; }
    const s = this._mobSounds(e);
    if (s && s[0]) this.play(s[0], e.x, e.y, e.z, 1, (Math.random() - Math.random()) * 0.2 + (e.child ? 1.5 : 1));
  }

  playEntityDeath(e) {
    if (e.kind === 'player') { this.play('game.player.die', e.x, e.y, e.z, 1, (Math.random() - Math.random()) * 0.2 + 1); return; }
    const s = this._mobSounds(e);
    if (s && s[1]) this.play(s[1], e.x, e.y, e.z, 1, (Math.random() - Math.random()) * 0.2 + (e.child ? 1.5 : 1));
  }

  // WorldClient.playMoodSoundAndCheckLight: now and then a cave sound in a dark, sky-less air block nearby
  _moodTick() {
    const g = this.game, w = g.world;
    if (!g.inWorld) return;
    if (this.ambientCountdown === undefined) this.ambientCountdown = Math.floor(Math.random() * 12000);
    if (this.ambientCountdown > 0) { this.ambientCountdown--; return; }
    const rd = Math.min(g.settings.renderDistance, 7);
    const pcx = Math.floor(g.player.x) >> 4, pcz = Math.floor(g.player.z) >> 4;
    this.lcg = this.lcg === undefined ? (Math.random() * 0x7fffffff) | 0 : this.lcg;
    for (let n = 0; n < 10; n++) {
      const cx = pcx + Math.floor(Math.random() * (rd * 2 + 1)) - rd, cz = pcz + Math.floor(Math.random() * (rd * 2 + 1)) - rd;
      if (!w.isLoaded(cx << 4, cz << 4)) continue;
      this.lcg = (Math.imul(this.lcg, 3) + 1013904223) | 0;
      const i = this.lcg >> 2;
      const x = (cx << 4) + (i & 15), z = (cz << 4) + ((i >> 8) & 15), y = (i >> 16) & 255;
      if (w.getState(x, y, z) >> 4) continue;
      const light = Math.max(w.getSkyLight(x, y, z), w.getBlockLight(x, y, z));
      if (light <= Math.floor(Math.random() * 8) && w.getSkyLight(x, y, z) <= 0) {
        const dx = g.player.x - x - 0.5, dy = g.player.y - y - 0.5, dz = g.player.z - z - 0.5;
        if (dx * dx + dy * dy + dz * dz > 4) {
          this.play('ambient.cave.cave', x + 0.5, y + 0.5, z + 0.5, 0.7, 0.8 + Math.random() * 0.2);
          this.ambientCountdown = Math.floor(Math.random() * 12000) + 6000;
          return;
        }
      }
    }
  }

  onBlockAction(p) {
    const b = blocks[p.blockId];
    if (!b) return;
    const { x, y, z } = p.location;
    if (b.name === 'noteblock') {
      const inst = ['harp', 'bd', 'snare', 'hat', 'bassattack'][p.byte1] || 'harp';
      const pitch = Math.pow(2, (p.byte2 - 12) / 12);
      this.play('note.' + inst, x + 0.5, y + 0.5, z + 0.5, 3, pitch);
      this.game.particles.note && this.game.particles.note(x, y, z, p.byte2);
    } else if (b.name === 'piston' || b.name === 'sticky_piston') {
      this.play(p.byte1 === 0 ? 'tile.piston.out' : 'tile.piston.in', x + 0.5, y + 0.5, z + 0.5, 0.5, Math.random() * 0.25 + 0.6);
    }
  }

  onWorldEvent(p) {
    const { x, y, z } = p.location;
    const cx = x + 0.5, cy = y + 0.5, cz = z + 0.5;
    const r = () => Math.random();
    switch (p.effectId) {
      case 1000: this.play('random.click', cx, cy, cz, 1, 1); break;
      case 1001: this.play('random.click', cx, cy, cz, 1, 1.2); break;
      case 1002: this.play('random.bow', cx, cy, cz, 1, 1.2); break;
      case 1003: this.play('random.door_open', cx, cy, cz, 1, r() * 0.1 + 0.9); break;
      case 1004: this.play('random.fizz', cx, cy, cz, 0.5, 2.6 + (r() - r()) * 0.8); break;
      case 1005: this.playRecord(p.data, cx, cy, cz); break;
      case 1006: this.play('random.door_close', cx, cy, cz, 1, r() * 0.1 + 0.9); break;
      case 1007: this.play('mob.ghast.charge', cx, cy, cz, 10, (r() - r()) * 0.2 + 1); break;
      case 1008: this.play('mob.ghast.fireball', cx, cy, cz, 10, (r() - r()) * 0.2 + 1); break;
      case 1009: this.play('mob.ghast.fireball', cx, cy, cz, 2, (r() - r()) * 0.2 + 1); break;
      case 1010: this.play('mob.zombie.wood', cx, cy, cz, 2, (r() - r()) * 0.2 + 1); break;
      case 1011: this.play('mob.zombie.metal', cx, cy, cz, 2, (r() - r()) * 0.2 + 1); break;
      case 1012: this.play('mob.zombie.woodbreak', cx, cy, cz, 2, (r() - r()) * 0.2 + 1); break;
      case 1013: this.play('mob.wither.spawn', cx, cy, cz, 1, 1, { global: true }); break;
      case 1014: this.play('mob.wither.shoot', cx, cy, cz, 2, (r() - r()) * 0.2 + 1); break;
      case 1015: this.play('mob.bat.takeoff', cx, cy, cz, 0.05, (r() - r()) * 0.2 + 1); break;
      case 1016: this.play('mob.zombie.infect', cx, cy, cz, 2, (r() - r()) * 0.2 + 1); break;
      case 1017: this.play('mob.zombie.unfect', cx, cy, cz, 2, (r() - r()) * 0.2 + 1); break;
      case 1018: this.play('mob.enderdragon.end', cx, cy, cz, 5, 1, { global: true }); break;
      case 1020: this.play('random.anvil_break', cx, cy, cz, 1, r() * 0.1 + 0.9); break;
      case 1021: this.play('random.anvil_use', cx, cy, cz, 1, r() * 0.1 + 0.9); break;
      case 1022: this.play('random.anvil_land', cx, cy, cz, 0.3, r() * 0.1 + 0.9); break;
      case 2001: {
        const id = p.data & 4095, meta = (p.data >> 12) & 15;
        this.playBlockBreak(x, y, z, (id << 4) | meta);
        break;
      }
      case 2002: this.play('game.potion.smash', cx, cy, cz, 1, r() * 0.1 + 0.9); break;
      default: break;
    }
  }

  // Jukebox songs are kept per block position (LevelRenderer.playingJukeboxSongs / RenderGlobal.mapSoundPositions):
  // a new song or a stop at that jukebox replaces only its own
  stopRecord(x, y, z) {
    const key = x + ',' + y + ',' + z, entry = this.records?.get(key);
    if (!entry) return;
    this.records.delete(key);
    entry.voice?.voice?.stop();
  }

  async playRecord(itemId, x, y, z) {
    this.stopRecord(x, y, z);
    if (!itemId) return;
    const names = { 2256: '13', 2257: 'cat', 2258: 'blocks', 2259: 'chirp', 2260: 'far', 2261: 'mall', 2262: 'mellohi', 2263: 'stal', 2264: 'strad', 2265: 'ward', 2266: '11', 2267: 'wait' };
    const n = names[itemId];
    if (!n) return;
    this.game.hud.setActionBar(tr('record.nowPlaying', tr('item.record.' + n + '.desc')), true);
    const key = x + ',' + y + ',' + z, entry = {};
    (this.records ||= new Map()).set(key, entry);
    const voice = await this.play('records.' + n, x, y, z, 4, 1);
    // stopped (ejected) or replaced while the song was still loading
    if (this.records.get(key) !== entry) { voice?.voice?.stop(); return; }
    entry.voice = voice;
  }

  // Minecraft.getAmbientMusicType: [event, minDelay, maxDelay]
  // Minecraft.getAmbientMusicType (1.8.9): {name, min, max, replace} for the current situation
  _musicType() {
    const g = this.game, scr = g.screens.current, music = (name, min, max, replace = true) => ({ name, min, max, replace });
    if (!g.inWorld || !g.player) return music('music.menu', 20, 600);
    if (g.dimension === -1) return music('music.game.nether', 1200, 3600);
    if (g.dimension === 1) return g.entities.boss && g.entities.boss() ? music('music.game.end.dragon', 0, 0) : music('music.game.end', 6000, 24000);
    if (g.player.creative && g.player.allowFlying) return music('music.game.creative', 1200, 3600);
    return music('music.game', 12000, 24000);
  }

  _isPlayingMusic(name) { return !!this.currentMusic && this.currentMusic.name === name; }

  // SoundManager.isActive: a started song counts while it loads, until it ends or is stopped
  _musicActive(m) { return !m.stopped && (m.pending || !!(m.handle && !m.handle.voice.ended)); }

  _startMusic(type) {
    const m = { name: type.name, pending: true, handle: null, stopped: false };
    this.currentMusic = m; this.nextSongDelay = 2147483647;
    this.play(type.name, 0, 0, 0, 1, 1, { global: true }).then((h) => { m.pending = false; m.handle = h; if (m.stopped) h?.voice.stop(); });
  }

  _stopMusic(m) { m.stopped = true; m.handle?.voice.stop(); }

  // MusicTicker.update (1.8.9)
  _musicTick() {
    // GuiWinGame.updateScreen (1.8.9): the credits screen stops the music and starts the credits song itself, then the
    // same tick's update replaces it with the situation's type (which never includes credits in 1.8.9)
    const scr = this.game.screens.current;
    if (scr && scr.isCredits && !scr.musicStarted) { scr.musicStarted = true; if (this.currentMusic) { this._stopMusic(this.currentMusic); this.currentMusic = null; this.nextSongDelay = 0; } this._startMusic({ name: 'music.game.end.credits', min: 2147483647, max: 2147483647 }); }
    const type = this._musicType(), cur = this.currentMusic;
    const rand = (a, b) => (a >= b ? a : a + Math.floor(Math.random() * (b - a + 1)));
    if (cur) {
      if (cur.name !== type.name && type.replace) {
        this._stopMusic(cur);
        this.nextSongDelay = rand(0, Math.floor(type.min / 2));
      }
      if (!this._musicActive(cur)) {
        this.currentMusic = null;
        this.nextSongDelay = Math.min(this.nextSongDelay, rand(type.min, type.max));
      }
    }
    if (!this.currentMusic && this.nextSongDelay-- <= 0) this._startMusic(type);
  }

  tick() {
    const g = this.game;
    if (!this.audio) return;
    this._moodTick();
    // Listener follows camera
    const f = g.lookVector();
    this.audio.setListener(g.renderer.camPos, f, [0, 1, 0]);
    this._musicTick();

  }
}

export { soundTypeOf };
