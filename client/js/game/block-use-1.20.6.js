// 1.20.5+ MultiPlayerGameMode.performUseItemOn on the client: BlockState.useItemOn with the hand's stack first; only
// PASS_TO_DEFAULT_BLOCK_INTERACTION on the main hand goes on to useWithoutItem. Returns whether the block consumed the
// click (SUCCESS / CONSUME on the client), so the item is not used. Each case follows the block's 1.20.6 methods.
import { getStateProperties, blocksByName, getBlock, blockFaceSupports, staticCollisionBoxes } from '../world/blocks.js';
import { cavesBlockUse } from './block-use-1.17.1.js';

// ComposterBlock.COMPOSTABLES
const COMPOSTABLES = new Set(["jungle_leaves", "oak_leaves", "spruce_leaves", "dark_oak_leaves", "acacia_leaves", "cherry_leaves", "birch_leaves", "azalea_leaves", "mangrove_leaves", "oak_sapling", "spruce_sapling", "birch_sapling", "jungle_sapling", "acacia_sapling", "cherry_sapling", "dark_oak_sapling", "mangrove_propagule", "beetroot_seeds", "dried_kelp", "short_grass", "kelp", "melon_seeds", "pumpkin_seeds", "seagrass", "sweet_berries", "glow_berries", "wheat_seeds", "moss_carpet", "pink_petals", "small_dripleaf", "hanging_roots", "mangrove_roots", "torchflower_seeds", "pitcher_pod", "dried_kelp_block", "tall_grass", "flowering_azalea_leaves", "cactus", "sugar_cane", "vine", "nether_sprouts", "weeping_vines", "twisting_vines", "melon_slice", "glow_lichen", "sea_pickle", "lily_pad", "pumpkin", "carved_pumpkin", "melon", "apple", "beetroot", "carrot", "cocoa_beans", "potato", "wheat", "brown_mushroom", "red_mushroom", "mushroom_stem", "crimson_fungus", "warped_fungus", "nether_wart", "crimson_roots", "warped_roots", "shroomlight", "dandelion", "poppy", "blue_orchid", "allium", "azure_bluet", "red_tulip", "orange_tulip", "white_tulip", "pink_tulip", "oxeye_daisy", "cornflower", "lily_of_the_valley", "wither_rose", "fern", "sunflower", "lilac", "rose_bush", "peony", "large_fern", "spore_blossom", "azalea", "moss_block", "big_dripleaf", "hay_block", "brown_mushroom_block", "red_mushroom_block", "nether_wart_block", "warped_wart_block", "flowering_azalea", "bread", "baked_potato", "cookie", "torchflower", "pitcher_plant", "cake", "pumpkin_pie"]);
// campfire_cooking recipe inputs (vanilla data)
const CAMPFIRE_FOOD = new Set(['beef', 'chicken', 'cod', 'kelp', 'mutton', 'porkchop', 'potato', 'rabbit', 'salmon']);
const NOTE_BLOCK_TOP = new Set(['zombie_head', 'skeleton_skull', 'creeper_head', 'dragon_head', 'wither_skeleton_skull', 'piglin_head', 'player_head']);
const DYEABLE = new Set(['leather_helmet', 'leather_chestplate', 'leather_leggings', 'leather_boots', 'leather_horse_armor', 'wolf_armor']);
// useWithoutItem returns SUCCESS/CONSUME on the client whatever the state
const ALWAYS = new Set(['anvil', 'chipped_anvil', 'damaged_anvil', 'barrel', 'beacon', 'brewing_stand', 'cartography_table',
  'chest', 'trapped_chest', 'crafter', 'crafting_table', 'dispenser', 'dropper', 'dragon_egg', 'enchanting_table', 'ender_chest',
  'furnace', 'blast_furnace', 'smoker', 'grindstone', 'hopper', 'lever', 'loom', 'note_block', 'smithing_table', 'stonecutter',
  'light', 'flower_pot']);

const water = (c) => c?.potion === 'minecraft:water' || c?.potion === 'water';
const ON = (s) => s === 'true' || s === true;

function useItemOn(g, b, n, p, item, stack, hand, t, fy, mayBuild, place) {
  if (/_sign$/.test(n)) return true; // SignBlock: SUCCESS (applicators, waxed) or CONSUME on the client
  if (/(?:^|_)candle(?:_cake)?$/.test(n) || n === 'cave_vines' || n === 'cave_vines_plant') return null; // block-use-1.17.1.js
  switch (n) {
    case 'cauldron':
      if (['water_bucket', 'lava_bucket', 'powder_snow_bucket'].includes(item)) return true;
      if (item === 'potion' && water(g.items.component(stack, 'potion_contents'))) return true;
      return false;
    case 'water_cauldron': {
      const level = Number(p.level);
      if (['water_bucket', 'lava_bucket', 'powder_snow_bucket', 'glass_bottle'].includes(item)) return true;
      if (item === 'bucket') return level === 3;
      if (item === 'potion') return level !== 3 && water(g.items.component(stack, 'potion_contents'));
      if (DYEABLE.has(item)) return !!g.items.component(stack, 'dyed_color');
      if (/_banner$/.test(item)) return (g.items.component(stack, 'banner_patterns')?.length || 0) > 0;
      if (/_shulker_box$/.test(item)) return true;
      return false;
    }
    case 'lava_cauldron': return ['water_bucket', 'lava_bucket', 'powder_snow_bucket', 'bucket'].includes(item);
    case 'powder_snow_cauldron': return ['water_bucket', 'lava_bucket', 'powder_snow_bucket'].includes(item) || (item === 'bucket' && Number(p.level) === 3);
    case 'beehive': case 'bee_nest': return Number(p.honey_level) >= 5 && (item === 'shears' || item === 'glass_bottle') ? true : false;
    case 'cake': return /candle$/.test(item || '') && Number(p.bites) === 0 ? true : false;
    case 'campfire': case 'soul_campfire': { // getCookableRecipe is empty once all four slots hold food
      const items = g.tileRenderer?.tiles.get(t.x + ',' + t.y + ',' + t.z)?.data?.Items || [];
      return CAMPFIRE_FOOD.has(item) && items.filter((e) => e && (e.id || e.Item)).length < 4 ? true : false; // CONSUME
    }
    case 'composter': return Number(p.level) < 8 && COMPOSTABLES.has(item) ? true : false;
    case 'flower_pot': return !!item && !!blocksByName['potted_' + item] ? true : false; // planted, or CONSUME
    case 'lectern':
      if (ON(p.has_book)) return false;
      if (item === 'writable_book' || item === 'written_book') return true;
      if (!item && hand === 0) return 'skip';
      return false;
    case 'note_block': return NOTE_BLOCK_TOP.has(item) && t.face === 1 ? 'skip' : false;
    case 'pumpkin': return item === 'shears' ? true : false;
    case 'redstone_ore': case 'deepslate_redstone_ore': return place() ? 'skip' : true;
    case 'respawn_anchor':
      if (item === 'glowstone' && Number(p.charges) < 4) return true;
      if (hand === 0 && g.items.name(g.inventory.offhand?.id) === 'glowstone' && Number(p.charges) < 4) return 'skip';
      return false;
    case 'sweet_berry_bush': return Number(p.age) !== 3 && item === 'bone_meal' ? 'skip' : false;
    case 'tnt': return item === 'flint_and_steel' || item === 'fire_charge' ? true : false;
    case 'vault': return !!item && p.vault_state === 'active'; // CONSUME on the client
  }
  if (/^potted_/.test(n)) return !!item && !!blocksByName['potted_' + item]; // FlowerPotBlock: CONSUME when not empty
  if (/_fence$/.test(n)) return item === 'lead' ? true : 'skip'; // FenceBlock on the client
  return false;
}

function useWithoutItem(g, b, n, p, t, fy, mayBuild, item) {
  if (ALWAYS.has(n) || b.isDoor && n !== 'iron_door' || /_trapdoor$/.test(n) && n !== 'iron_trapdoor' || b.isFenceGate
    || /_button$/.test(n) || /_bed$/.test(n) || /(?:^|_)shulker_box$/.test(n) || /^potted_/.test(n)) return true;
  switch (n) {
    case 'cake': return g.gameMode === 1 || g.food < 20 || !item; // eats, or CONSUME with an empty main hand
    case 'comparator': case 'repeater': case 'daylight_detector': return mayBuild;
    case 'command_block': case 'chain_command_block': case 'repeating_command_block': case 'jigsaw': case 'structure_block': return g.canUseCommandBlock();
    case 'composter': return Number(p.level) === 8;
    case 'jukebox': return ON(p.has_record);
    case 'lectern': return true; // SUCCESS with a book, CONSUME without
    case 'redstone_wire': {
      if (!mayBuild) return false;
      const sides = ['north', 'south', 'east', 'west'].map((d) => p[d] || 'none');
      const dot = sides.every((s) => s === 'none'), cross = sides.every((s) => s !== 'none');
      if (!dot && !cross) return false;
      // the toggled state passes through getConnectionState and only counts when it differs from the current one
      const next = wireConnectionState(g.world, t.x, t.y, t.z, !cross);
      return next.some((s, i) => s !== sides[i]);
    }
    case 'respawn_anchor': return Number(p.charges) > 0;
    case 'sweet_berry_bush': return Number(p.age) > 1;
    case 'bell': {
      // BellBlock.isProperHit: a side face, below 0.8124, across the bell's axis as its attachment requires
      if (t.face < 2 || fy > 0.8124) return false;
      const faceAxis = t.face < 4 ? 'z' : 'x', facingAxis = p.facing === 'north' || p.facing === 'south' ? 'z' : 'x';
      return p.attachment === 'floor' ? faceAxis === facingAxis : p.attachment === 'ceiling' ? true : faceAxis !== facingAxis;
    }
  }
  return false;
}

// RedStoneWireBlock.getConnectionState for the toggled state (fromDot: the toggled state is the dot)
const SIGNAL_SOURCE = /_button$|_pressure_plate$|^(redstone_torch|redstone_wall_torch|lever|tripwire_hook|trapped_chest|daylight_detector|comparator|redstone_block|target|detector_rail|lectern|sculk_sensor|calibrated_sculk_sensor|lightning_rod)$/;
const NEVER_CONDUCTOR = /leaves$|glass$|copper_grate$|copper_bulb$|^(moving_piston|piston|sticky_piston|tnt|ice|frosted_ice|glowstone|beacon|redstone_block|sea_lantern|chorus_flower|observer|bamboo|scaffolding|powder_snow|pointed_dripstone)$/;
function conductor(st) {
  const n = getBlock(st)?.name || '';
  if (n === 'soul_sand' || n === 'mud') return true;
  if (NEVER_CONDUCTOR.test(n)) return false;
  const boxes = staticCollisionBoxes(st); // isCollisionShapeFullBlock
  return boxes.length === 1 && boxes[0].every((v, i) => v === (i < 3 ? 0 : 1));
}
function connects(st, dir) { // shouldConnectTo; dir: north/south/east/west or null
  const b = getBlock(st), n = b?.name, p = getStateProperties(st) || {};
  if (n === 'redstone_wire') return true;
  if (n === 'repeater') return !!dir && (p.facing === dir || p.facing === OPP[dir]);
  if (n === 'observer') return p.facing === dir;
  return !!dir && SIGNAL_SOURCE.test(n || '');
}
const OPP = { north: 'south', south: 'north', east: 'west', west: 'east' };
const H = { north: [0, -1, 2], south: [0, 1, 3], east: [1, 0, 5], west: [-1, 0, 4] };
export function wireConnectionState(w, x, y, z, fromDot) {
  const at = (dx, dy, dz) => w.getState(x + dx, y + dy, z + dz);
  const openAbove = !conductor(at(0, 1, 0));
  const side = (d) => {
    const [dx, dz, face] = H[d], rel = at(dx, 0, dz), relB = getBlock(rel);
    if (openAbove && (/_trapdoor$/.test(relB?.name || '') || blockFaceSupports(rel, 1) || relB?.name === 'hopper') && connects(at(dx, 1, dz), null))
      return blockFaceSupports(rel, face ^ 1) ? 'up' : 'side';
    return connects(rel, d) || !conductor(rel) && connects(at(dx, -1, dz), null) ? 'side' : 'none';
  };
  const s = ['north', 'south', 'east', 'west'].map(side);
  if (fromDot && s.every((v) => v === 'none')) return s;
  const [n, so, e, wv] = s.map((v) => v !== 'none'), ns = !n && !so, ew = !e && !wv;
  if (!wv && ns) s[3] = 'side';
  if (!e && ns) s[2] = 'side';
  if (!n && ew) s[0] = 'side';
  if (!so && ew) s[1] = 'side';
  return s;
}

// held: the stack in this hand (or null); place(): whether a held block item could be placed here (BlockPlaceContext.canPlace)
export function blockUse766(g, t, b, st, held, hand, fy, place) {
  const n = b.name, p = getStateProperties(st) || {}, item = held ? g.items.name(held.id) : null;
  const mayBuild = g.gameMode === 0 || g.gameMode === 1;
  const r = useItemOn(g, b, n, p, item, held, hand, t, fy, mayBuild, place);
  if (r === null) return cavesBlockUse(n, p, item, mayBuild, g.gameMode === 1 || g.food < 20, fy);
  if (r === true) return true;
  if (r === 'skip' || hand !== 0) return false;
  return useWithoutItem(g, b, n, p, t, fy, mayBuild, item);
}
