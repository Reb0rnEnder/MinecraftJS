// Block.use / onBlockActivated on the client (1.13-1.19): whether right-clicking the block with this hand's stack
// consumes the click (true / SUCCESS / CONSUME), so the item is not used. Every hand asks the block (the off hand only
// after the main hand passed). Each case follows the version's native method; VERSION is this branch's release.
import { getStateProperties, blocksByName } from '../world/blocks.js';
const VERSION = '1.17.1';
const V = VERSION.split('.').map(Number), at = (a, b = 0) => V[1] > a || V[1] === a && V[2] >= b;

// ComposterBlock.COMPOSTABLES (items a version lacks are never held)
const COMPOSTABLES = new Set(["jungle_leaves", "oak_leaves", "spruce_leaves", "dark_oak_leaves", "acacia_leaves", "cherry_leaves", "birch_leaves", "azalea_leaves", "mangrove_leaves", "oak_sapling", "spruce_sapling", "birch_sapling", "jungle_sapling", "acacia_sapling", "cherry_sapling", "dark_oak_sapling", "mangrove_propagule", "beetroot_seeds", "dried_kelp", "short_grass", "kelp", "melon_seeds", "pumpkin_seeds", "seagrass", "sweet_berries", "glow_berries", "wheat_seeds", "moss_carpet", "pink_petals", "small_dripleaf", "hanging_roots", "mangrove_roots", "torchflower_seeds", "pitcher_pod", "dried_kelp_block", "tall_grass", "flowering_azalea_leaves", "cactus", "sugar_cane", "vine", "nether_sprouts", "weeping_vines", "twisting_vines", "melon_slice", "glow_lichen", "sea_pickle", "lily_pad", "pumpkin", "carved_pumpkin", "melon", "apple", "beetroot", "carrot", "cocoa_beans", "potato", "wheat", "brown_mushroom", "red_mushroom", "mushroom_stem", "crimson_fungus", "warped_fungus", "nether_wart", "crimson_roots", "warped_roots", "shroomlight", "dandelion", "poppy", "blue_orchid", "allium", "azure_bluet", "red_tulip", "orange_tulip", "white_tulip", "pink_tulip", "oxeye_daisy", "cornflower", "lily_of_the_valley", "wither_rose", "fern", "sunflower", "lilac", "rose_bush", "peony", "large_fern", "spore_blossom", "azalea", "moss_block", "big_dripleaf", "hay_block", "brown_mushroom_block", "red_mushroom_block", "nether_wart_block", "warped_wart_block", "flowering_azalea", "bread", "baked_potato", "cookie", "torchflower", "pitcher_plant", "cake", "pumpkin_pie"]);
const CAMPFIRE_FOOD = new Set(['beef', 'chicken', 'cod', 'kelp', 'mutton', 'porkchop', 'potato', 'rabbit', 'salmon']);
const DYEABLE = new Set(['leather_helmet', 'leather_chestplate', 'leather_leggings', 'leather_boots', 'leather_horse_armor']);
const ALWAYS = new Set(['anvil', 'chipped_anvil', 'damaged_anvil', 'beacon', 'brewing_stand', 'chest', 'trapped_chest', 'crafting_table',
  'dispenser', 'dropper', 'dragon_egg', 'enchanting_table', 'ender_chest', 'furnace', 'hopper', 'lever', 'note_block', 'flower_pot',
  'barrel', 'blast_furnace', 'smoker', 'cartography_table', 'grindstone', 'loom', 'stonecutter', 'light',
  'command_block', 'chain_command_block', 'repeating_command_block', 'structure_block', 'jigsaw']);

const ON = (s) => s === 'true' || s === true;
const water = (nbt) => /(^|:)water$/.test(String(nbt?.Potion ?? ''));

function cauldron(g, n, p, item, stack) {
  const nbt = stack ? g.items.nbt?.(stack) : null;
  if (!at(17)) { // CauldronBlock.use
    if (!item) return !at(15); // 1.13/1.14: true with an empty hand, 1.15+: PASS
    const level = Number(p.level);
    if (item === 'water_bucket' || item === 'bucket' || item === 'glass_bottle') return true;
    if (item === 'potion' && water(nbt)) return true;
    if (level > 0 && DYEABLE.has(item)) return false; // cleared on the server only
    if (level > 0 && (/_banner$/.test(item) || g.items.isBlockItem?.(stack.id))) return true; // banners, any block item
    return false;
  }
  // 1.17+ CauldronInteraction maps (default PASS)
  if (['water_bucket', 'lava_bucket', 'powder_snow_bucket'].includes(item)) return true;
  if (n === 'cauldron') return item === 'potion' && water(nbt);
  const level = Number(p.level);
  if (n === 'water_cauldron') {
    if (item === 'bucket') return level === 3;
    if (item === 'glass_bottle') return true;
    if (item === 'potion') return level !== 3 && water(nbt);
    if (DYEABLE.has(item)) return nbt?.display?.color != null;
    if (/_banner$/.test(item)) return (nbt?.BlockEntityTag?.Patterns?.length || 0) > 0;
    return /_shulker_box$/.test(item);
  }
  if (n === 'lava_cauldron') return item === 'bucket';
  if (n === 'powder_snow_cauldron') return item === 'bucket' && level === 3;
  return false;
}

// place(): a held block item could be placed here (BlockPlaceContext.canPlace)
export function blockUseLegacy(g, t, b, st, held, hand, fy, place) {
  const n = b.name, p = getStateProperties(st) || {}, item = held ? g.items.name(held.id) : null;
  const mayBuild = g.gameMode === 0 || g.gameMode === 1;
  if (ALWAYS.has(n) || b.isDoor && n !== 'iron_door' || /_trapdoor$/.test(n) && n !== 'iron_trapdoor' || b.isFenceGate
    || /_button$/.test(n) || /_bed$/.test(n) || /(?:^|_)shulker_box$/.test(n) || /_sign$/.test(n) || /^potted_/.test(n)) return true;
  if (/cauldron$/.test(n)) return cauldron(g, n, p, item, held);
  if (/_fence$/.test(n)) return item === 'lead' || !at(15) && !item; // 1.13/1.14 also take an empty hand
  switch (n) {
    case 'smithing_table': return at(16);
    case 'comparator': case 'repeater': case 'daylight_detector': return mayBuild;
    case 'cake': return at(17) && /candle$/.test(item || '') && Number(p.bites) === 0 || g.gameMode === 1 || g.food < 20 || !item;
    case 'jukebox': return ON(p.has_record);
    case 'pumpkin': return item === 'shears';
    case 'tnt': return item === 'flint_and_steel' || item === 'fire_charge';
    case 'redstone_ore': case 'deepslate_redstone_ore': return at(16) ? !place() : at(15);
    case 'lectern': return ON(p.has_book) || !!item && item !== 'writable_book' && item !== 'written_book';
    case 'composter': return Number(p.level) < 8 && COMPOSTABLES.has(item) || Number(p.level) === 8;
    case 'campfire': case 'soul_campfire': return CAMPFIRE_FOOD.has(item);
    case 'sweet_berry_bush': return !(Number(p.age) !== 3 && item === 'bone_meal') && Number(p.age) > 1;
    case 'beehive': case 'bee_nest': return Number(p.honey_level) >= 5 && (item === 'shears' || item === 'glass_bottle');
    case 'respawn_anchor': {
      const fuel = item === 'glowstone', charges = Number(p.charges);
      if (hand === 0 && !fuel && g.items.name(g.inventory.offhand?.id) === 'glowstone') return false;
      if (fuel && charges < 4) return true;
      return charges > 0;
    }
    case 'redstone_wire': {
      if (!at(16) || !mayBuild) return false;
      const sides = ['north', 'south', 'east', 'west'].map((d) => p[d] || 'none');
      return sides.every((s) => s === 'none') || sides.every((s) => s !== 'none');
    }
    case 'bell': {
      if (t.face < 2 || fy > 0.8124) return false;
      const faceAxis = t.face < 4 ? 'z' : 'x', facingAxis = p.facing === 'north' || p.facing === 'south' ? 'z' : 'x';
      return p.attachment === 'floor' ? faceAxis === facingAxis : p.attachment === 'ceiling' ? true : faceAxis !== facingAxis;
    }
  }
  return false;
}
