import { NATIVE_BLOCK_SOUNDS } from './block-sounds-native.js';
import {sampleAttenuation} from './sample-attenuation.js';
import {soundGain} from './sound-gain.js';
import { tr } from '../gui/i18n.js';
// Sound engine: vanilla sounds.json (+ resource packs), played through the platform audio interface.
import { blocks } from '../world/blocks.js';
import { platform } from '../platform/platform.js';

// SoundType (1.9+): [step, break, place, volume, pitch, hit, fall]
const T = (k, vol = 1, pitch = 1) => [`block.${k}.step`, `block.${k}.break`, `block.${k}.place`, vol, pitch, `block.${k}.hit`, `block.${k}.fall`];
const SOUND_TYPES = {
  stone: T('stone'), wood: T('wood'), gravel: T('gravel'), grass: T('grass'), metal: T('metal', 1, 1.5), glass: T('glass'),
  cloth: T('cloth'), sand: T('sand'), snow: T('snow'), ladder: T('ladder'), slime: T('slime'),
  anvil: ['block.anvil.step', 'block.anvil.break', 'block.anvil.place', 0.3, 1, 'block.anvil.hit', 'block.anvil.fall'],
};

function soundTypeOf(b) {
  if (!b) return SOUND_TYPES.stone;
  // The version's own SoundType for every block (extracted); the name rules below only cover unknown blocks
  const native = NATIVE_BLOCK_SOUNDS[b.name] || NATIVE_BLOCK_SOUNDS[b.name.replace(/^light_gray_(shulker_box|glazed_terracotta)$/, 'silver_$1')];
  if (native) return native;
  const n = b.name;
  if (n === 'slime') return SOUND_TYPES.slime;
  if (n === 'anvil') return SOUND_TYPES.anvil;
  if (n === 'ladder') return SOUND_TYPES.ladder;
  if (/glass|^ice$|frosted_ice|packed_ice|glowstone|beacon|sea_lantern|redstone_lamp|portal|end_gateway/.test(n)) return SOUND_TYPES.glass;
  if (/wool|carpet|cactus|cake/.test(n)) return SOUND_TYPES.cloth;
  if (/^sand$|soul_sand|concrete_powder/.test(n)) return SOUND_TYPES.sand;
  if (/snow/.test(n)) return SOUND_TYPES.snow;
  if (/gravel|^dirt$|farmland|^clay$|grass_path/.test(n)) return SOUND_TYPES.gravel;
  if (/^grass$|mycelium|leaves|sapling|tallgrass|deadbush|flower|vine|reeds|waterlily|hay_block|^tnt$|sponge|double_plant|wheat|carrots|potatoes|beetroots|nether_wart$|stem|mushroom$|cocoa/.test(n)) return SOUND_TYPES.grass;
  if (/iron|gold_block|diamond_block|emerald_block|lapis_block|redstone_block|rail|hopper|cauldron|brewing_stand|command_block|structure_block/.test(n) && !/ore$/.test(n)) return SOUND_TYPES.metal;
  if (b.material === 'wood' || /pumpkin|melon_block|bookshelf|chest|crafting|jukebox|noteblock|sign|_door|fence|trapdoor|log|planks|chorus/.test(n)) return SOUND_TYPES.wood;
  if (b.material === 'plant' || b.material === 'leaves') return SOUND_TYPES.grass;
  if (b.material === 'dirt') return SOUND_TYPES.gravel;
  if (b.material === 'wool') return SOUND_TYPES.cloth;
  return SOUND_TYPES.stone;
}

// EntityLivingBase.getHurtSound / getDeathSound by entity registry id (1.12 sound event names)
const E = (k) => [`entity.${k}.hurt`, `entity.${k}.death`];
const MOB_SOUNDS = {
  4: E('elder_guardian'), 5: E('wither_skeleton'), 6: E('stray'), 23: E('husk'), 27: E('zombie_villager'),
  28: E('skeleton_horse'), 29: E('zombie_horse'), 31: E('donkey'), 32: E('mule'), 34: E('evocation_illager'), 35: E('vex'),
  36: E('vindication_illager'), 37: E('illusion_illager'), 50: E('creeper'), 51: E('skeleton'), 52: E('spider'), 53: E('hostile'),
  54: E('zombie'), 56: E('ghast'), 57: E('zombie_pig'), 58: E('endermen'), 59: E('spider'), 60: E('silverfish'), 61: E('blaze'),
  63: E('enderdragon'), 64: E('wither'), 65: E('bat'), 66: E('witch'), 67: E('endermite'), 68: E('guardian'), 69: E('shulker'),
  90: E('pig'), 91: E('sheep'), 92: E('cow'), 93: E('chicken'), 94: E('squid'), 95: E('wolf'), 96: E('cow'), 97: E('snowman'),
  98: E('cat'), 99: E('irongolem'), 100: E('horse'), 101: E('rabbit'), 102: E('polar_bear'), 103: E('llama'), 105: E('parrot'),
  120: E('villager'),
};
const HOSTILE_TYPES = new Set([4, 5, 6, 23, 27, 34, 35, 36, 37, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 66, 67, 68, 69]);

// SPacketSoundEffect category ids
const CATEGORIES = ['master', 'music', 'record', 'weather', 'block', 'hostile', 'neutral', 'player', 'ambient', 'voice'];

// Category for client-played sounds without one: by the event name
const CATEGORY_OF = (name) => {
  if (name.startsWith('music.')) return 'music';
  if (name.startsWith('record.')) return 'record';
  if (name.startsWith('weather.')) return 'weather';
  if (name.startsWith('block.')) return 'block';
  if (name.startsWith('entity.player.')) return 'player';
  if (/^entity\.(zombie|husk|skeleton|stray|wither|spider|creeper|blaze|ghast|endermen|endermite|slime|small_slime|magmacube|small_magmacube|silverfish|witch|enderdragon|guardian|elder_guardian|shulker|vex|evocation|vindication|illusion|zombie_pig|zombie_villager|hostile)/.test(name)) return 'hostile';
  if (name.startsWith('entity.')) return 'neutral';
  if (name.startsWith('ambient.')) return 'ambient';
  return 'master';
};

// RenderGlobal.playEvent sounds: id -> [event, volume, pitch(rand)]
const r = Math.random;
const EVENT_SOUNDS = {
  1000: ['block.dispenser.dispense', 1, () => 1, 'block'], 1001: ['block.dispenser.fail', 1, () => 1.2, 'block'],
  1002: ['block.dispenser.launch', 1, () => 1.2, 'block'], 1003: ['entity.endereye.launch', 1, () => 1.2, 'neutral'],
  1004: ['entity.firework.shoot', 1, () => 1.2, 'neutral'],
  1005: ['block.iron_door.open', 1, () => r() * 0.1 + 0.9, 'block'], 1006: ['block.wooden_door.open', 1, () => r() * 0.1 + 0.9, 'block'],
  1007: ['block.wooden_trapdoor.open', 1, () => r() * 0.1 + 0.9, 'block'], 1008: ['block.fence_gate.open', 1, () => r() * 0.1 + 0.9, 'block'],
  1009: ['block.fire.extinguish', 0.5, () => 2.6 + (r() - r()) * 0.8, 'block'],
  1011: ['block.iron_door.close', 1, () => r() * 0.1 + 0.9, 'block'], 1012: ['block.wooden_door.close', 1, () => r() * 0.1 + 0.9, 'block'],
  1013: ['block.wooden_trapdoor.close', 1, () => r() * 0.1 + 0.9, 'block'], 1014: ['block.fence_gate.close', 1, () => r() * 0.1 + 0.9, 'block'],
  1015: ['entity.ghast.warn', 10, () => (r() - r()) * 0.2 + 1, 'hostile'], 1016: ['entity.ghast.shoot', 10, () => (r() - r()) * 0.2 + 1, 'hostile'],
  1017: ['entity.enderdragon.shoot', 10, () => (r() - r()) * 0.2 + 1, 'hostile'], 1018: ['entity.blaze.shoot', 2, () => (r() - r()) * 0.2 + 1, 'hostile'],
  1019: ['entity.zombie.attack_door_wood', 2, () => (r() - r()) * 0.2 + 1, 'hostile'], 1020: ['entity.zombie.attack_iron_door', 2, () => (r() - r()) * 0.2 + 1, 'hostile'],
  1021: ['entity.zombie.break_door_wood', 2, () => (r() - r()) * 0.2 + 1, 'hostile'], 1022: ['entity.wither.break_block', 2, () => (r() - r()) * 0.2 + 1, 'hostile'],
  1024: ['entity.wither.shoot', 2, () => (r() - r()) * 0.2 + 1, 'hostile'], 1025: ['entity.bat.takeoff', 0.05, () => (r() - r()) * 0.2 + 1, 'neutral'],
  1026: ['entity.zombie.infect', 2, () => (r() - r()) * 0.2 + 1, 'hostile'], 1027: ['entity.zombie_villager.converted', 2, () => (r() - r()) * 0.2 + 1, 'neutral'],
  1029: ['block.anvil.destroy', 1, () => r() * 0.1 + 0.9, 'block'], 1030: ['block.anvil.use', 1, () => r() * 0.1 + 0.9, 'block'],
  1031: ['block.anvil.land', 0.3, () => r() * 0.1 + 0.9, 'block'], 1033: ['block.chorus_flower.grow', 1, () => 1, 'block'],
  1034: ['block.chorus_flower.death', 1, () => 1, 'block'], 1035: ['block.brewing_stand.brew', 1, () => 1, 'block'],
  1036: ['block.iron_trapdoor.close', 1, () => r() * 0.1 + 0.9, 'block'], 1037: ['block.iron_trapdoor.open', 1, () => r() * 0.1 + 0.9, 'block'],
  3000: ['block.end_gateway.spawn', 10, () => (1 + (r() - r()) * .2) * .7, 'block'],
  3001: ['entity.enderdragon.growl', 64, () => .8 + r() * .3, 'hostile'],
  2002: ['entity.splash_potion.break', 1, () => r() * 0.1 + 0.9, 'neutral'], 2007: ['entity.splash_potion.break', 1, () => r() * 0.1 + 0.9, 'neutral'],
};
// RenderGlobal.broadcastSound (heard from anywhere)
const GLOBAL_EVENTS = { 1023: 'entity.wither.spawn', 1028: 'entity.enderdragon.death', 1038: 'block.end_portal.spawn' };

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

  // SoundHandler.playSound -> GuiSubtitleOverlay: events with a "subtitle" in sounds.json (global sounds at the player)
  _subtitle(name, x, y, z, opts) {
    const g = this.game;
    const d = this.defs && this.defs[name];
    if (!d || !d.subtitle || !g.settings.showSubtitles || !g.inWorld || !g.hud.addSubtitle) return;
    const p = g.player;
    if (opts.global || x === undefined) g.hud.addSubtitle(tr(d.subtitle), p.x, p.y, p.z);
    else g.hud.addSubtitle(tr(d.subtitle), x, y, z);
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
      return sound ? { ...sound, volume: Math.fround(sound.volume * Math.fround(pick.volume ?? 1)), pitch: Math.fround(sound.pitch * Math.fround(pick.pitch ?? 1)), stream: sound.stream || !!pick.stream } : null;
    }
    return { file: pick.name, volume: Math.fround(pick.volume ?? 1), pitch: Math.fround(pick.pitch ?? 1), stream: !!pick.stream };
  }

  async _buffer(file) {
    let b = this.buffers.get(file);
    if (b) return b;
    b = this.game.assets.readSound(file + '.ogg').then((bytes) => (bytes ? this.audio.decode(bytes) : null)).catch(() => null);
    this.buffers.set(file, b);
    return b;
  }

  // Positional sound at world coordinates. opts: { global, category (name or SPacketSoundEffect id) }
  async play(name, x, y, z, volume = 1, pitch = 1, opts = {}) {
    if (!this.audio) return null;
    const def = this._pick(name);
    if (!def) return null;
    this._subtitle(name, x, y, z, opts);
    const cat = typeof opts.category === 'number' ? CATEGORIES[opts.category] || 'master' : opts.category || CATEGORY_OF(name);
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

  playUi(name, pitch = 1) { return this.play(name, 0, 0, 0, 0.25, pitch, { global: true, category: 'master' }); }

  // SoundHandler.stop (/stopsound): sounds of one category and/or one sound event; neither stops everything
  stop(sound, category) {
    if (!category && !sound) { this.stopAll(); return; }
    const id = (s) => String(s).toLowerCase().replace(/^minecraft:/, '');
    const want = sound ? id(sound) : null;
    for (const h of [...this.playing]) {
      if (category && h.category !== category) continue;
      if (want && id(h.name) !== want) continue;
      if (h.stop) h.stop(); else h.voice.stop();
      this.playing.delete(h);
    }
  }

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
    this.play(st[0], p[0], p[1], p[2], st[3] * 0.15, st[4], { category: this._entityCategory() });
  }

  // Entity.getSoundCategory of the local player
  _entityCategory() { return 'player'; }

  // EntityLivingBase.fall (client side for the local player): fall thud, then the landing block's fall sound
  playFall(damage, x, y, z, state) {
    this.play(damage > 4 ? 'entity.player.big_fall' : 'entity.player.small_fall', x, y, z, 1, 1, { category: 'player' });
    const b = blocks[state >> 4];
    if (b && b.id !== 0) {
      const st = soundTypeOf(b);
      this.play(st[6], x, y, z, st[3] * 0.5, st[4] * 0.75, { category: 'player' });
    }
  }

  // Looping sound whose volume / position the caller updates every tick (vanilla ITickableSound)
  async playLoop(name, x, y, z, opts = {}) {
    if (!this.audio) return null;
    const def = this._pick(name);
    if (!def) return null;
    const cat = opts.category || CATEGORY_OF(name);
    const generation = this.generation;
    const buf = await this._buffer(def.file);
    if (!buf || generation !== this.generation) return null;
    const base = def.volume * this.volumeFor(cat);
    const voice = this.audio.play(buf, { volume: 0, pitch: def.pitch, pos: opts.global ? null : [x, y, z], maxDistance: sampleAttenuation(1,def), loop: true });
    if (!voice) return null;
    const handle = { name, category: cat, voice, base, gain: 0, stop: () => { voice.stop(); this.playing.delete(handle); }, setVolume: (v) => { handle.gain = v*def.volume; if (voice.setVolume) voice.setVolume(soundGain(v*def.volume,cat,this.game.settings)); }, setPosition: (p) => voice.setPosition && voice.setPosition(p), setPitch: (v) => voice.setPitch?.(Math.max(0.5, Math.min(2, v * def.pitch))) };
    this.playing.add(handle);
    return handle;
  }

  // PlayerControllerMP.onPlayerDamageBlock: the hit sound, NEUTRAL
  playBlockHit(x, y, z, state) {
    const st = soundTypeOf(blocks[state >> 4]);
    this.play(st[5], x + 0.5, y + 0.5, z + 0.5, (st[3] + 1) / 8, st[4] * 0.5, { category: 'neutral' });
  }

  playBlockBreak(x, y, z, state) {
    const block=blocks[state>>4];
    if(!block||block.id===0)return;
    const st = soundTypeOf(block);
    this.play(st[1], x + 0.5, y + 0.5, z + 0.5, (st[3] + 1) / 2, st[4] * 0.8, { category: 'block' });
  }

  // Explosion.finalizeExplosion: the explosion packet owns this client-local sound.
  playExplosion(x, y, z) {
    this.play('entity.generic.explode', x, y, z, 4, (1 + (Math.random() - Math.random()) * .2) * .7, { category: 'block' });
  }

  playBlockPlace(x, y, z, state) {
    const st = soundTypeOf(blocks[state >> 4]);
    this.play(st[2], x + 0.5, y + 0.5, z + 0.5, (st[3] + 1) / 2, st[4] * 0.8, { category: 'block' });
  }

  // EntityLiving.getHurtSound / getDeathSound (handleStatusUpdate 2 / 3)
  _mobSounds(e) {
    const t = e.entityType !== undefined ? e.entityType : e.type;
    if (t === 55 || t === 62) {
      const big = (e.size || 1) > 1;
      return E(t === 55 ? (big ? 'slime' : 'small_slime') : (big ? 'magmacube' : 'small_magmacube'));
    }
    const s = MOB_SOUNDS[t];
    if (s) return s;
    return HOSTILE_TYPES.has(t) ? E('hostile') : E('generic');
  }

  _mobCategory(e) {
    if (e.kind === 'player') return 'player';
    return HOSTILE_TYPES.has(e.entityType !== undefined ? e.entityType : e.type) ? 'hostile' : 'neutral';
  }

  playEntityHurt(e) {
    if (e.kind === 'player') { this.play('entity.player.hurt', e.x, e.y, e.z, 1, (Math.random() - Math.random()) * 0.2 + 1, { category: 'player' }); return; }
    const s = this._mobSounds(e);
    if (s && s[0]) this.play(s[0], e.x, e.y, e.z, 1, (Math.random() - Math.random()) * 0.2 + (e.child ? 1.5 : 1), { category: this._mobCategory(e) });
  }

  playEntityDeath(e) {
    if (e.kind === 'player') { this.play('entity.player.death', e.x, e.y, e.z, 1, (Math.random() - Math.random()) * 0.2 + 1, { category: 'player' }); return; }
    const s = this._mobSounds(e);
    if (s && s[1]) this.play(s[1], e.x, e.y, e.z, 1, (Math.random() - Math.random()) * 0.2 + (e.child ? 1.5 : 1), { category: this._mobCategory(e) });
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
          this.play('ambient.cave', x + 0.5, y + 0.5, z + 0.5, 0.7, 0.8 + Math.random() * 0.2, { category: 'ambient' });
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
      // BlockNote.INSTRUMENTS (1.12)
      const inst = ['harp', 'basedrum', 'snare', 'hat', 'bass', 'flute', 'bell', 'guitar', 'chime', 'xylophone'][p.byte1] || 'harp';
      const pitch = Math.pow(2, (p.byte2 - 12) / 12);
      this.play('block.note.' + inst, x + 0.5, y + 0.5, z + 0.5, 3, pitch, { category: 'record' });
      this.game.particles.note && this.game.particles.note(x, y, z, p.byte2);
    } else if (b.name === 'piston' || b.name === 'sticky_piston') {
      this.play(p.byte1 === 0 ? 'block.piston.extend' : 'block.piston.contract', x + 0.5, y + 0.5, z + 0.5, 0.5, Math.random() * 0.25 + 0.6, { category: 'block' });
    }
  }

  // RenderGlobal.playEvent / broadcastSound (1.12 event ids)
  onWorldEvent(p) {
    const { x, y, z } = p.location;
    const cx = x + 0.5, cy = y + 0.5, cz = z + 0.5;
    if (p.effectId === 1010) { this.playRecord(p.data, cx, cy, cz); return; }
    if (p.effectId === 1032) { this.play('block.portal.travel', 0, 0, 0, 0.25, Math.random() * 0.4 + 0.8, { global: true, category: 'master' }); return; }
    if (p.effectId === 2001) {
      const id = p.data & 4095, meta = (p.data >> 12) & 15;
      this.playBlockBreak(x, y, z, (id << 4) | meta);
      return;
    }
    if(p.effectId===2006){if(p.data===1)this.play('entity.enderdragon_fireball.explode',cx,cy,cz,1,r()*.1+.9,{category:'hostile'});return;}
    const gl = GLOBAL_EVENTS[p.effectId];
    if (gl) { this.play(gl, cx, cy, cz, p.effectId === 1028 ? 5 : 1, 1, { global: true }); return; }
    const e = EVENT_SOUNDS[p.effectId];
    if (e) this.play(e[0], cx, cy, cz, e[1], e[2](), { category: e[3] });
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
    const voice = await this.play('record.' + n, x, y, z, 4, 1, { category: 'record' });
    // stopped (ejected) or replaced while the song was still loading
    if (this.records.get(key) !== entry) { voice?.voice?.stop(); return; }
    entry.voice = voice;
  }

  // Minecraft.getAmbientMusicType: [event, minDelay, maxDelay]
  // Minecraft.getAmbientMusicType (1.12.2): {name, min, max, replace} for the current situation
  _musicType() {
    const g = this.game, scr = g.screens.current, music = (name, min, max, replace = true) => ({ name, min, max, replace });
    if (scr && scr.isCredits) return music('music.credits', 0, 0);
    if (!g.inWorld || !g.player) return music('music.menu', 20, 600);
    if (g.dimension === -1) return music('music.nether', 1200, 3600);
    if (g.dimension === 1) return g.hud.bossFlag(2) ? music('music.dragon', 0, 0) : music('music.end', 6000, 24000);
    if (g.player.creative && g.player.allowFlying) return music('music.creative', 1200, 3600);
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

  // MusicTicker.update (1.12.2)
  _musicTick() {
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
    this.nextSongDelay = Math.min(this.nextSongDelay, type.max);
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
