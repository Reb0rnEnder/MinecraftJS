// World.isBlockPowered on the client (1.12.2), from the native block states the client already has:
// getRedstonePower(pos + f, f) = normal cube ? its strongest strong power : the block's weak power towards f.
// Ported from World, BlockRedstoneWire, BlockLever, BlockButton, BlockBasePressurePlate, BlockRedstoneTorch,
// BlockRedstoneDiode/Comparator, BlockCompressedPowered, BlockObserver, BlockDaylightDetector, BlockTripWireHook,
// BlockRailDetector and BlockChest. The comparator's output lives in its tile entity, which the server never syncs
// (its update tag only has id/x/y/z), so on a native client a comparator powers nothing; the same here.
import { getBlock, DIR_OFFSETS } from '../world/blocks.js';

// Block.isNormalCube per state, executed from the native 1.12.2 jar (material opaque, full cube, no power source)
const NORMAL_CUBE = new Set(["stone","grass","dirt","cobblestone","planks","bedrock","sand","gravel","gold_ore","iron_ore","coal_ore","log","sponge","lapis_ore","lapis_block","dispenser","sandstone","noteblock","wool","gold_block","iron_block","double_stone_slab","brick_block","bookshelf","mossy_cobblestone","obsidian","mob_spawner","diamond_ore","diamond_block","crafting_table","furnace","lit_furnace","redstone_ore","lit_redstone_ore","snow","clay","jukebox","pumpkin","netherrack","soul_sand","lit_pumpkin","monster_egg","stonebrick","brown_mushroom_block","red_mushroom_block","melon_block","mycelium","nether_brick","end_stone","redstone_lamp","lit_redstone_lamp","double_wooden_slab","emerald_ore","emerald_block","command_block","quartz_ore","quartz_block","dropper","stained_hardened_clay","slime","barrier","prismarine","hay_block","hardened_clay","coal_block","packed_ice","red_sandstone","double_stone_slab2","purpur_block","purpur_pillar","purpur_double_slab","end_bricks","repeating_command_block","chain_command_block","magma","nether_wart_block","red_nether_brick","bone_block","white_glazed_terracotta","orange_glazed_terracotta","magenta_glazed_terracotta","light_blue_glazed_terracotta","yellow_glazed_terracotta","lime_glazed_terracotta","pink_glazed_terracotta","gray_glazed_terracotta","silver_glazed_terracotta","cyan_glazed_terracotta","purple_glazed_terracotta","blue_glazed_terracotta","brown_glazed_terracotta","green_glazed_terracotta","red_glazed_terracotta","black_glazed_terracotta","concrete","concrete_powder","structure_block"]);
const NORMAL_CUBE_META = {"log2":13107};

const DOWN = 0, UP = 1, NORTH = 2, SOUTH = 3, WEST = 4, EAST = 5;
const HORIZONTAL = [SOUTH, WEST, NORTH, EAST]; // EnumFacing.getHorizontal
const ROTATE_Y = [DOWN, UP, EAST, WEST, NORTH, SOUTH], ROTATE_Y_CCW = [DOWN, UP, WEST, EAST, SOUTH, NORTH];
const LEVER_FACING = [DOWN, EAST, WEST, SOUTH, NORTH, UP, UP, DOWN]; // BlockLever.EnumOrientation.getFacing
const BUTTON_FACING = [DOWN, EAST, WEST, SOUTH, NORTH, UP, UP, UP]; // getStateFromMeta: 6 and 7 fall to UP
const TORCH_FACING = [UP, EAST, WEST, SOUTH, NORTH, UP];

const nameOf = (state) => getBlock(state >> 4).name;
export function isNormalCube(state) { const n = nameOf(state); return NORMAL_CUBE.has(n) || !!(NORMAL_CUBE_META[n] >> (state & 15) & 1); }

function canProvidePower(name) {
  switch (name) {
    case 'redstone_wire': case 'lever': case 'stone_button': case 'wooden_button': case 'stone_pressure_plate': case 'wooden_pressure_plate':
    case 'light_weighted_pressure_plate': case 'heavy_weighted_pressure_plate': case 'redstone_torch': case 'unlit_redstone_torch':
    case 'unpowered_repeater': case 'powered_repeater': case 'unpowered_comparator': case 'powered_comparator': case 'tripwire_hook':
    case 'trapped_chest': case 'daylight_detector': case 'daylight_detector_inverted': case 'redstone_block': case 'observer': case 'detector_rail': return true;
  }
  return false;
}

// BlockRedstoneWire.canConnectTo (facing null for canConnectUpwardsTo)
function wireConnects(state, f) {
  const n = nameOf(state);
  if (n === 'redstone_wire') return true;
  if (n === 'unpowered_repeater' || n === 'powered_repeater') { const r = HORIZONTAL[state & 3]; return f !== null && (r === f || (r ^ 1) === f); }
  if (n === 'observer') return f === (state & 7);
  return canProvidePower(n) && f !== null;
}

// BlockRedstoneWire.isPowerSourceAt
function wireSourceAt(w, x, y, z, f) {
  const o = DIR_OFFSETS[f], nx = x + o[0], nz = z + o[2], s2 = w.getState(nx, y, nz), cube = isNormalCube(s2);
  if (!isNormalCube(w.getState(x, y + 1, z)) && cube && wireConnects(w.getState(nx, y + 1, nz), null)) return true;
  if (wireConnects(s2, f)) return true;
  if (nameOf(s2) === 'powered_repeater' && HORIZONTAL[s2 & 3] === f) return true;
  return !cube && wireConnects(w.getState(nx, y - 1, nz), null);
}

// IBlockState.getWeakPower(world, pos, side)
function weakPower(w, tiles, x, y, z, state, side) {
  const m = state & 15;
  switch (nameOf(state)) {
    case 'redstone_wire': {
      if (!m) return 0;
      if (side === UP) return m;
      let set = 0;
      for (const f of [NORTH, EAST, SOUTH, WEST]) if (wireSourceAt(w, x, y, z, f)) set |= 1 << f;
      if (side !== DOWN && !set) return m;
      return set >> side & 1 && !(set >> ROTATE_Y_CCW[side] & 1) && !(set >> ROTATE_Y[side] & 1) ? m : 0;
    }
    case 'lever': case 'stone_button': case 'wooden_button': case 'tripwire_hook': case 'detector_rail': return m & 8 ? 15 : 0;
    case 'stone_pressure_plate': case 'wooden_pressure_plate': return m === 1 ? 15 : 0;
    case 'light_weighted_pressure_plate': case 'heavy_weighted_pressure_plate': case 'daylight_detector': case 'daylight_detector_inverted': return m;
    case 'redstone_torch': return TORCH_FACING[m] !== side ? 15 : 0;
    case 'powered_repeater': return HORIZONTAL[m & 3] === side ? 15 : 0;
    case 'redstone_block': return 15;
    case 'observer': return m & 8 && (m & 7) === side ? 15 : 0;
    case 'trapped_chest': { const t = tiles?.(x, y, z); return Math.max(0, Math.min(15, t?.open | 0)); }
  }
  return 0; // unpowered diodes, comparators (unsynced output), unlit torches, everything else
}

// IBlockState.getStrongPower(world, pos, side)
function strongPower(w, tiles, x, y, z, state, side) {
  const m = state & 15;
  switch (nameOf(state)) {
    case 'redstone_wire': case 'powered_repeater': case 'observer': return weakPower(w, tiles, x, y, z, state, side);
    case 'lever': return m & 8 && LEVER_FACING[m & 7] === side ? 15 : 0;
    case 'stone_button': case 'wooden_button': return m & 8 && BUTTON_FACING[m & 7] === side ? 15 : 0;
    case 'tripwire_hook': return m & 8 && HORIZONTAL[m & 3] === side ? 15 : 0;
    case 'detector_rail': return m & 8 && side === UP ? 15 : 0;
    case 'stone_pressure_plate': case 'wooden_pressure_plate': case 'light_weighted_pressure_plate': case 'heavy_weighted_pressure_plate': case 'trapped_chest':
      return side === UP ? weakPower(w, tiles, x, y, z, state, side) : 0;
    case 'redstone_torch': return side === DOWN ? weakPower(w, tiles, x, y, z, state, side) : 0;
  }
  return 0;
}

// World.getStrongPower(pos): strongest strong power from the six neighbours
function strongestStrong(w, tiles, x, y, z) {
  let n = 0;
  for (let f = 0; f < 6; f++) {
    const o = DIR_OFFSETS[f], ax = x + o[0], ay = y + o[1], az = z + o[2];
    n = Math.max(n, strongPower(w, tiles, ax, ay, az, w.getState(ax, ay, az), f));
    if (n >= 15) return n;
  }
  return n;
}

// World.getRedstonePower(pos, facing)
export function redstonePower(w, tiles, x, y, z, f) {
  const s = w.getState(x, y, z);
  return isNormalCube(s) ? strongestStrong(w, tiles, x, y, z) : weakPower(w, tiles, x, y, z, s, f);
}

// World.isBlockPowered(pos); tiles(x, y, z) gives the client tile entity (trapped chest player count)
export function isBlockPowered(w, x, y, z, tiles) {
  for (let f = 0; f < 6; f++) { const o = DIR_OFFSETS[f]; if (redstonePower(w, tiles, x + o[0], y + o[1], z + o[2], f) > 0) return true; }
  return false;
}
