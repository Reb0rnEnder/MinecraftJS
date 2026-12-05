import {JavaRandom} from '../util/jrandom.js';
import {sampleAttenuation} from './sample-attenuation.js';
import {soundGain} from './sound-gain.js';
import {tickBiomeSounds} from './biome-sounds.js';
import {biomeInfo} from '../world/biomes.js';
import { tr } from '../gui/i18n.js';
// Sound engine: vanilla sounds.json (+ resource packs), played through the platform audio interface.
import { getBlock, getBlockById, getStateProperties } from '../world/blocks.js';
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
  if (b.soundType) return b.soundType;
  const n = b.name;
  if (n === 'slime') return SOUND_TYPES.slime;
  if (n === 'anvil') return SOUND_TYPES.anvil;
  if (n === 'ladder') return SOUND_TYPES.ladder;
  if (/glass|^ice$|frosted_ice|packed_ice|glowstone|beacon|sea_lantern|redstone_lamp|portal|end_gateway/.test(n)) return SOUND_TYPES.glass;
  if (/wool|carpet|cactus|cake/.test(n)) return SOUND_TYPES.cloth;
  if (/^sand$|soul_sand|concrete_powder/.test(n)) return SOUND_TYPES.sand;
  if (/snow/.test(n)) return SOUND_TYPES.snow;
  if (/gravel|^dirt$|coarse_dirt|podzol|farmland|^clay$|grass_path/.test(n)) return SOUND_TYPES.gravel;
  if (/^grass$|^grass_block$|mycelium|leaves|sapling|tallgrass|deadbush|dead_bush|flower|vine|reeds|sugar_cane|waterlily|lily_pad|hay_block|^tnt$|sponge|double_plant|wheat|carrots|potatoes|beetroots|nether_wart$|stem|mushroom$|cocoa/.test(n)) return SOUND_TYPES.grass;
  if (/iron|gold_block|diamond_block|emerald_block|lapis_block|redstone_block|rail|hopper|cauldron|brewing_stand|command_block|structure_block/.test(n) && !/ore$/.test(n)) return SOUND_TYPES.metal;
  if (b.material === 'wood' || /pumpkin|melon_block|bookshelf|chest|crafting|jukebox|note_block|noteblock|sign|_door|fence|trapdoor|log|planks|chorus/.test(n)) return SOUND_TYPES.wood;
  if (b.material === 'plant' || b.material === 'leaves') return SOUND_TYPES.grass;
  if (b.material === 'dirt') return SOUND_TYPES.gravel;
  if (b.material === 'wool') return SOUND_TYPES.cloth;
  return SOUND_TYPES.stone;
}

// Canonical identities, not native wire IDs or internal renderer family numbers.
const E = (k) => [`entity.${k}.hurt`, `entity.${k}.death`];
const SOUND_ALIASES = { trader_llama: 'llama', cave_spider: 'spider', giant: 'hostile', mooshroom: 'cow', pufferfish: 'puffer_fish' };
const HOSTILE_TYPES = new Set(('elder_guardian wither_skeleton stray husk zombie_villager evoker vex vindicator illusioner '
  + 'pillager ravager creeper skeleton spider giant zombie slime ghast zombie_pigman enderman cave_spider silverfish blaze magma_cube '
  + 'ender_dragon wither witch endermite guardian shulker drowned phantom hoglin zoglin piglin piglin_brute zombified_piglin').split(' '));

// SPacketSoundEffect category ids
const CATEGORIES = ['master', 'music', 'record', 'weather', 'block', 'hostile', 'neutral', 'player', 'ambient', 'voice'];

// 1.13.2's protocol SoundEvent registry still contains several pre-flattening
// names, while the resource-pack sounds.json uses the flattened asset names.
const SOUND_EVENT_PREFIX_ALIASES = [
  ['block.cloth.', 'block.wool.'],
  ['block.enderchest.', 'block.ender_chest.'],
  ['block.metal_pressureplate.', 'block.metal_pressure_plate.'],
  ['block.note.', 'block.note_block.'],
  ['block.slime.', 'block.slime_block.'],
  ['block.stone_pressureplate.', 'block.stone_pressure_plate.'],
  ['block.waterlily.', 'block.lily_pad.'],
  ['block.wood_button.', 'block.wooden_button.'],
  ['block.wood_pressureplate.', 'block.wooden_pressure_plate.'],
  ['entity.armorstand.', 'entity.armor_stand.'],
  ['entity.bobber.', 'entity.fishing_bobber.'],
  ['entity.enderdragon_fireball.', 'entity.dragon_fireball.'],
  ['entity.enderdragon.', 'entity.ender_dragon.'],
  ['entity.endereye.', 'entity.ender_eye.'],
  ['entity.endermen.', 'entity.enderman.'],
  ['entity.enderpearl.', 'entity.ender_pearl.'],
  ['entity.evocation_fangs.', 'entity.evoker_fangs.'],
  ['entity.evocation_illager.', 'entity.evoker.'],
  ['entity.firework.', 'entity.firework_rocket.'],
  ['entity.illusion_illager.', 'entity.illusioner.'],
  ['entity.irongolem.', 'entity.iron_golem.'],
  ['entity.itemframe.', 'entity.item_frame.'],
  ['entity.leashknot.', 'entity.leash_knot.'],
  ['entity.lightning.', 'entity.lightning_bolt.'],
  ['entity.lingeringpotion.', 'entity.lingering_potion.'],
  ['entity.magmacube.', 'entity.magma_cube.'],
  ['entity.parrot.imitate.enderdragon', 'entity.parrot.imitate.ender_dragon'],
  ['entity.parrot.imitate.evocation_illager', 'entity.parrot.imitate.evoker'],
  ['entity.parrot.imitate.illusion_illager', 'entity.parrot.imitate.illusioner'],
  ['entity.parrot.imitate.magmacube', 'entity.parrot.imitate.magma_cube'],
  ['entity.parrot.imitate.vindication_illager', 'entity.parrot.imitate.vindicator'],
  ['entity.snowman.', 'entity.snow_golem.'],
  ['entity.vindication_illager.', 'entity.vindicator.'],
  ['entity.zombie_pig.', 'entity.zombie_pigman.'],
  ['record.', 'music_disc.'],
];

const SOUND_EVENT_ALIASES = new Map([
  ['entity.polar_bear.baby_ambient', 'entity.polar_bear.ambient_baby'],
  ['entity.villager.trading', 'entity.villager.trade'],
  ['entity.zombie.attack_door_wood', 'entity.zombie.attack_wooden_door'],
  ['entity.zombie.break_door_wood', 'entity.zombie.break_wooden_door'],
]);

function soundAssetName(name) {
  let n = String(name || '').replace(/^minecraft:/, '');
  if (SOUND_EVENT_ALIASES.has(n)) return SOUND_EVENT_ALIASES.get(n);
  const small = n.match(/^entity\.(small_(?:slime|magmacube))\.(death|hurt|jump|squish)$/);
  if (small) return `entity.${small[1] === 'small_slime' ? 'slime' : 'magma_cube'}.${small[2]}_small`;
  for (const [from, to] of SOUND_EVENT_PREFIX_ALIASES) if (n.startsWith(from)) return to + n.slice(from.length);
  return n;
}

// Category for client-played sounds without one: by the event name
const CATEGORY_OF = (name) => {
  if (name.startsWith('music.')) return 'music';
  if (name.startsWith('record.')) return 'record';
  if (name.startsWith('weather.')) return 'weather';
  if (name.startsWith('block.')) return 'block';
  if (name.startsWith('entity.player.')) return 'player';
  if (/^entity\.(zombie|husk|skeleton|stray|wither|spider|creeper|blaze|ghast|enderman|endermite|slime|small_slime|magma_cube|small_magma_cube|silverfish|witch|ender_dragon|guardian|elder_guardian|shulker|vex|evoker|vindicator|illusioner|zombie_pigman|zombie_villager|hostile|phantom|drowned)/.test(name)) return 'hostile';
  if (name.startsWith('entity.')) return 'neutral';
  if (name.startsWith('ambient.')) return 'ambient';
  return 'master';
};

// RenderGlobal.playEvent sounds: id -> [event, volume, pitch(rand)]
const r = Math.random;
const EVENT_SOUNDS = {
  1049: ['block.crafter.craft', 1, () => 1, 'block'], 1050: ['block.crafter.fail', 1, () => 1, 'block'],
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
  1039: ['entity.phantom.bite', 0.3, () => r() * 0.1 + 0.9, 'hostile'],
  1040: ['entity.zombie.converted_to_drowned', 2, () => (r() - r()) * 0.2 + 1, 'neutral'],
  1041: ['entity.husk.converted_to_zombie', 2, () => (r() - r()) * 0.2 + 1, 'neutral'],
  1042: ['block.grindstone.use', 1, () => r() * 0.1 + 0.9, 'block'],
  1043: ['item.book.page_turn', 1, () => r() * 0.1 + 0.9, 'block'],
  1044: ['block.smithing_table.use', 1, () => r() * 0.1 + 0.9, 'block'],
  // LevelRenderer.levelEvent (1.17+): pointed dripstone landing and dripping into cauldrons, skeleton turned stray
  1045: ['block.pointed_dripstone.land', 2, () => r() * 0.1 + 0.9, 'block'], 1046: ['block.pointed_dripstone.drip_lava_into_cauldron', 2, () => r() * 0.1 + 0.9, 'block'],
  1047: ['block.pointed_dripstone.drip_water_into_cauldron', 2, () => r() * 0.1 + 0.9, 'block'], 1048: ['entity.skeleton.converted_to_stray', 2, () => (r() - r()) * 0.2 + 1, 'hostile'],
  1501: ['block.lava.extinguish', .5, () => 2.6 + (r() - r()) * .8, 'block'],
  1502: ['block.redstone_torch.burnout', .5, () => 2.6 + (r() - r()) * .8, 'block'],
  1503: ['block.end_portal_frame.fill', 1, () => 1, 'block'],
  3000: ['block.end_gateway.spawn', 10, () => (1 + (r() - r()) * .2) * .7, 'block'],
  3001: ['entity.ender_dragon.growl', 64, () => .8 + r() * .3, 'hostile'],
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
    name = soundAssetName(name);
    if (seen.has(name)) return 0;
    const next = new Set(seen).add(name);
    return (this.defs?.[name]?.sounds || []).reduce((sum, raw) => {
      const e = typeof raw === 'string' ? { name: raw } : raw;
      return sum + (e.type === 'event' ? this._weight(e.name, next) : e.weight ?? 1);
    }, 0);
  }

  _pick(name, seen = new Set(), random = null) {
    name = soundAssetName(name);
    if (seen.has(name)) return null;
    const entries = this.defs?.[name]?.sounds;
    if (!entries?.length) return null;
    const next = new Set(seen).add(name), weighted = entries.map(raw => {
      const e = typeof raw === 'string' ? { name: raw } : raw;
      return [e, e.type === 'event' ? this._weight(e.name, next) : e.weight ?? 1];
    });
    const total = weighted.reduce((sum, [, weight]) => sum + weight, 0);
    if (!total) return null;
    let choice = random ? random.nextInt(total) : Math.floor(Math.random() * total), pick;
    for (const [entry, weight] of weighted) { choice -= weight; if (choice < 0) { pick = entry; break; } }
    if (!pick) return null;
    if (pick.type === 'event') {
      const sound = this._pick(pick.name, next, random);
      return sound ? { ...sound, volume: Math.fround(sound.volume * Math.fround(pick.volume ?? 1)), pitch: Math.fround(sound.pitch * Math.fround(pick.pitch ?? 1)), stream: sound.stream || !!pick.stream } : null;
    }
    return { file: pick.name, volume: Math.fround(pick.volume ?? 1), pitch: Math.fround(pick.pitch ?? 1), stream: !!pick.stream, attenuationDistance:pick.attenuation_distance??16 };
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
    const assetName = soundAssetName(name);
    const def = this._pick(assetName,new Set(),opts.seed===undefined?null:new JavaRandom(opts.seed));
    if (!def) return null;
    this._subtitle(assetName, x, y, z, opts);
    const cat = typeof opts.category === 'number' ? CATEGORIES[opts.category] || 'master' : opts.category || CATEGORY_OF(assetName);
    // SoundEngine.play skips a sound only when its category volume is 0; master is the listener gain
    const catLevel = cat === 'master' ? 1 : (this.game.settings.soundVolumes[cat] ?? 1);
    if (Math.min(1, volume * catLevel) <= 0) return null;
    const generation = this.generation;
    const buf = await this._buffer(def.file);
    if (!buf || generation !== this.generation) return null;
    const handle = { name: assetName, stream:!!def.stream, category: cat, onEnd: null, entity:opts.entity , gain: volume*def.volume };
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
    const want = sound ? id(soundAssetName(sound)) : null;
    for (const h of [...this.playing]) {
      if (category && h.category !== category) continue;
      if (want && id(soundAssetName(h.name)) !== want) continue;
      if (h.stop) h.stop(); else h.voice.stop();
      this.playing.delete(h);
    }
  }

  stopAll() {
    this.generation = (this.generation || 0) + 1;
    for (const h of this.playing) h.voice.stop();
    this.playing.clear();
    this.biomeSounds=null;
    if (this.currentMusic) this._stopMusic(this.currentMusic); // the music manager sees it inactive next tick
  }

  // Footsteps (Entity.playStepSound)
  // Entity.playStepSound: block below (snow layer on top wins), volume * 0.15, played at the entity's feet
  _blockTag(b, name) { return !!b && !!this.game.tags?.contains?.('blocks', 'minecraft:' + name, b.id); }
  // Entity.playAmethystStepSound: a chime at most once a second on crystal_sound_blocks, its intensity decaying over time
  _amethystStep(b, p) {
    if (!this._blockTag(b, 'crystal_sound_blocks')) return;
    const c = this._crystal || (this._crystal = { intensity: 0, last: -1e9 }), tick = this.game.player?.ticks ?? this.game.ticks ?? 0;
    if (tick < c.last + 20) return;
    c.intensity = Math.fround(c.intensity * Math.pow(0.997, tick - c.last));
    c.intensity = Math.min(1, Math.fround(c.intensity + 0.07));
    const pitch = 0.5 + c.intensity * Math.random() * 1.2, vol = 0.1 + c.intensity * 1.2;
    this.play('block.amethyst_block.chime', p[0], p[1], p[2], vol, pitch, { category: this._entityCategory() });
    c.last = tick;
  }
  // Player.playStepSound (1.20): a block above tagged inside_step_sound_blocks or combination_step_sound_blocks is the
  // primary step; combination blocks also play the block below muffled (0.05 volume, 0.8 pitch); then the amethyst chime
  playStep(x, y, z, state, at = null) {
    const b = getBlock(state);
    if (!b || b.id === 0) return;
    const p = at || [x + 0.5, y + 0.5, z + 0.5], cat = { category: this._entityCategory() };
    const above = getBlock(this.game.world.getState(x, y + 1, z));
    const play = (blk, vol, pitch) => { const st = soundTypeOf(blk); this.play(st[0], p[0], p[1], p[2], st[3] * vol, st[4] * pitch, cat); };
    if (this._blockTag(above, 'combination_step_sound_blocks')) { play(above, 0.15, 1); play(b, 0.05, 0.8); }
    else play(this._blockTag(above, 'inside_step_sound_blocks') ? above : b, 0.15, 1);
    this._amethystStep(b, p);
  }
  // Player.playStepSound in water: the swim sound (played by the caller) and the block below muffled
  playMuffledStep(x, y, z, state, at = null) {
    const b = getBlock(state);
    if (!b || b.id === 0) return;
    const p = at || [x + 0.5, y + 0.5, z + 0.5], st = soundTypeOf(b);
    this.play(st[0], p[0], p[1], p[2], st[3] * 0.05, st[4] * 0.8, { category: this._entityCategory() });
  }

  // Entity.getSoundCategory of the local player
  _entityCategory() { return 'player'; }

  // EntityLivingBase.fall (client side for the local player): fall thud, then the landing block's fall sound
  playFall(damage, x, y, z, state) {
    this.play(damage > 4 ? 'entity.player.big_fall' : 'entity.player.small_fall', x, y, z, 1, 1, { category: 'player' });
    const b = getBlock(state);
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
    const handle = { name, stream:!!def.stream, category: cat, voice, base, gain: 0, stop: () => { voice.stop(); this.playing.delete(handle); }, setVolume: (v) => { handle.gain = v*def.volume; if (voice.setVolume) voice.setVolume(soundGain(v*def.volume,cat,this.game.settings)); }, setPosition: (p) => voice.setPosition && voice.setPosition(p), setPitch: (v) => voice.setPitch?.(Math.max(0.5, Math.min(2, v * def.pitch))) };
    this.playing.add(handle);
    return handle;
  }

  // MultiPlayerGameMode.continueDestroyBlock: mining-hit sound, BLOCKS (1.15+).
  playBlockHit(x, y, z, state) {
    const st = soundTypeOf(getBlock(state));
    this.play(st[5], x + 0.5, y + 0.5, z + 0.5, (st[3] + 1) / 8, st[4] * 0.5, { category: 'block' });
  }

  playBlockBreak(x, y, z, state) {
    const block=getBlock(state);
    if(!block||block.isAir||block.name==='air'||block.name==='cave_air'||block.name==='void_air')return;
    const st = soundTypeOf(block);
    this.play(st[1], x + 0.5, y + 0.5, z + 0.5, (st[3] + 1) / 2, st[4] * 0.8, { category: 'block' });
  }

  // Explosion.finalizeExplosion: the explosion packet owns this client-local sound.
  playExplosion(x, y, z) {
    this.play('entity.generic.explode', x, y, z, 4, (1 + (Math.random() - Math.random()) * .2) * .7, { category: 'block' });
  }

  playBlockPlace(x, y, z, state) {
    const st = soundTypeOf(getBlock(state));
    this.play(st[2], x + 0.5, y + 0.5, z + 0.5, (st[3] + 1) / 2, st[4] * 0.8, { category: 'block' });
  }

  // EntityLiving.getHurtSound / getDeathSound (handleStatusUpdate 2 / 3)
  _mobSounds(e) {
    const name = e.entityName;
    if (name === 'goat' && e.screamingGoat) return E('goat.screaming');
    if (name === 'armor_stand') return ['entity.armor_stand.hit', 'entity.armor_stand.break'];
    if (name === 'slime' || name === 'magma_cube') return E(name).map(s => (e.size || 1) > 1 ? s : s + '_small');
    return E(SOUND_ALIASES[name] || name || 'generic');
  }

  _mobCategory(e) {
    if (e.kind === 'player') return 'player';
    return HOSTILE_TYPES.has(e.entityName) ? 'hostile' : 'neutral';
  }

  playEntityHurt(e) {
    if (e.silent) return;
    if (e.kind === 'player') { this.play('entity.player.hurt', e.x, e.y, e.z, 1, (Math.random() - Math.random()) * 0.2 + 1, { category: 'player' }); return; }
    const s = this._mobSounds(e);
    if (s && s[0]) this.play(s[0], e.x, e.y, e.z, 1, (Math.random() - Math.random()) * 0.2 + (e.child ? 1.5 : 1), { category: this._mobCategory(e) });
  }

  playEntityDeath(e) {
    if (e.silent) return;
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
      if (w.getState(x, y, z) !== 0) continue;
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
    const b = getBlockById(p.blockId);
    if (!b) return;
    const { x, y, z } = p.location;
    if (b.name === 'note_block') {
      // Since 1.13 the event is 0/0; both values belong to the synchronized block state.
      const props=getStateProperties(this.game.world.getState(x,y,z)), inst=props.instrument||'harp', note=Number(props.note||0);
      const pitch = Math.pow(2, (note - 12) / 12);
      this.play('block.note_block.' + inst, x + 0.5, y + 0.5, z + 0.5, 3, pitch, { category: 'record' });
      this.game.particles.note && this.game.particles.note(x, y, z, note);
    } else if (b.name === 'piston' || b.name === 'sticky_piston') {
      this.play(p.byte1 === 0 ? 'block.piston.extend' : 'block.piston.contract', x + 0.5, y + 0.5, z + 0.5, 0.5, Math.random() * 0.25 + 0.6, { category: 'block' });
    }
  }

  // RenderGlobal.playEvent / broadcastSound (1.12 event ids)
  onWorldEvent(p) {
    const { x, y, z } = p.location;
    const cx = x + 0.5, cy = y + 0.5, cz = z + 0.5;
    if (p.effectId === 1010) { this.playRecord(p.data, cx, cy, cz); return; }
    // 1.19.4+: LevelEvent.SOUND_STOP_JUKEBOX_SONG (ejecting or breaking the jukebox); no longer the iron door id
    if (p.effectId === 1011) { this.stopRecord(cx, cy, cz); return; }
    if (p.effectId === 1032) { this.play('block.portal.travel', 0, 0, 0, 0.25, Math.random() * 0.4 + 0.8, { global: true, category: 'master' }); return; }
    if (p.effectId === 2001) {
      this.playBlockBreak(x, y, z, p.data);
      return;
    }
    if(p.effectId===3008){
      const name=getBlock(p.data)?.name;
      if(name==='suspicious_sand'||name==='suspicious_gravel')this.play('item.brush.brushing.'+(name==='suspicious_sand'?'sand':'gravel')+'.complete',cx,cy,cz,1,1,{category:'player'});
      return;
    }
    if(p.effectId===1500){this.play(p.data>0?'block.composter.fill_success':'block.composter.fill',x,y,z,1,1,{category:'block'});return;}
    if(p.effectId===2006){if(p.data===1)this.play('entity.dragon_fireball.explode',cx,cy,cz,1,r()*.1+.9,{category:'hostile'});return;}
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
    const item=this.game.items.name(itemId),n=item.startsWith('music_disc_')?item.slice(11):null;
    if (!n) return;
    this.game.hud.setActionBar(tr('record.nowPlaying',tr('item.minecraft.music_disc_'+n+'.desc')), true);
    const key = x + ',' + y + ',' + z, entry = {};
    (this.records ||= new Map()).set(key, entry);
    const voice = await this.play('music_disc.' + n, x, y, z, 4, 1, { category: 'record' });
    // stopped (ejected) or replaced while the song was still loading
    if (this.records.get(key) !== entry) { voice?.voice?.stop(); return; }
    entry.voice = voice;
  }

  // Minecraft.getAmbientMusicType: [event, minDelay, maxDelay]
  // Minecraft.getSituationalMusic (1.20.6): {name, min, max, replace} for the current situation
  _musicType() {
    const g = this.game, scr = g.screens.current, music = (name, min, max, replace = true) => ({ name, min, max, replace });
    if (scr && scr.isCredits) return music('music.credits', 0, 0);
    if (!g.inWorld || !g.player) return music('music.menu', 20, 600);
    if (g.dimension === 1) return g.hud.bossFlag(2) ? music('music.dragon', 0, 0) : music('music.end', 6000, 24000);
    const biome = biomeInfo(g.world.getBiome(Math.floor(g.player.x), Math.floor(g.player.z), Math.floor(g.player.y)));
    // under water: keeps playing once started; starts with the eyes under water in the plays_underwater_music biome tag (oceans and rivers)
    if (this._isPlayingMusic('music.under_water') || (g.player.eyesInWater && /ocean|river/.test(biome?.name || ''))) return music('music.under_water', 12000, 24000, false);
    if (g.dimension !== -1 && g.player.creative && g.player.allowFlying) return music('music.creative', 12000, 24000, false);
    const bm = biome?.effects?.music; // Biome.getBackgroundMusic, else Musics.GAME
    if (bm) return music(String(bm.sound?.sound_id ?? bm.sound).replace(/^minecraft:/, ''), bm.min_delay, bm.max_delay, !!(bm.replace_current_music ?? false));
    return music('music.game', 12000, 24000, false);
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

  // MusicManager.tick (1.20.6)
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
    for(const h of this.playing)if(h.entity)h.voice.setPosition?.([h.entity.x,h.entity.y,h.entity.z]);
    tickBiomeSounds(this);
    // Listener follows camera
    const f = g.lookVector();
    this.audio.setListener(g.renderer.camPos, f, [0, 1, 0]);
    this._musicTick();

  }
}

export { soundAssetName, soundTypeOf };
