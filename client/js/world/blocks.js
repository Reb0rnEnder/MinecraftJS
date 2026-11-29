// Block registry for 1.8.9: physical/visual properties per block id.
// Worker-safe (no DOM). Call initBlocks(blocksJson, shapesJson) once.

import { NATIVE_RENDER_LAYERS } from '../render/render-layers-1.8.9.js';
export const DIR = { DOWN: 0, UP: 1, NORTH: 2, SOUTH: 3, WEST: 4, EAST: 5 };
export const DIR_OFFSETS = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
export const DIR_NAMES = ['down', 'up', 'north', 'south', 'west', 'east'];
export const OPPOSITE = [1, 0, 3, 2, 5, 4];

export const blocks = new Array(256).fill(null);
export const blocksByName = {};

const STAIRS = new Set(['oak_stairs', 'stone_stairs', 'brick_stairs', 'stone_brick_stairs', 'nether_brick_stairs',
  'sandstone_stairs', 'spruce_stairs', 'birch_stairs', 'jungle_stairs', 'quartz_stairs', 'acacia_stairs',
  'dark_oak_stairs', 'red_sandstone_stairs']);

// Blocks with a full "block" bounding box that are NOT opaque cubes in vanilla
const NOT_OPAQUE = new Set([
  'leaves', 'leaves2', 'glass', 'stained_glass', 'ice', 'stone_slab', 'wooden_slab', 'stone_slab2',
  'chest', 'trapped_chest', 'ender_chest', 'wooden_door', 'iron_door', 'spruce_door', 'birch_door', 'jungle_door',
  'acacia_door', 'dark_oak_door', 'fence', 'nether_brick_fence', 'spruce_fence', 'birch_fence', 'jungle_fence',
  'dark_oak_fence', 'acacia_fence', 'fence_gate', 'spruce_fence_gate', 'birch_fence_gate', 'jungle_fence_gate',
  'dark_oak_fence_gate', 'acacia_fence_gate', 'glass_pane', 'stained_glass_pane', 'iron_bars', 'cobblestone_wall',
  'slime', 'barrier', 'beacon', 'mob_spawner', 'cactus', 'cake', 'bed', 'snow_layer', 'farmland',
  'enchanting_table', 'end_portal_frame', 'brewing_stand', 'cauldron', 'hopper', 'anvil', 'daylight_detector',
  'daylight_detector_inverted', 'carpet', 'skull', 'flower_pot', 'trapdoor', 'iron_trapdoor', 'ladder', 'piston_head',
  'dragon_egg', 'cocoa', 'unpowered_repeater', 'powered_repeater', 'unpowered_comparator', 'powered_comparator',
  'waterlily', 'web', 'end_portal', 'portal', 'tripwire', 'tripwire_hook', 'vine', 'redstone_wire',
  'piston', 'sticky_piston',
  ...STAIRS,
]);

const TRANSLUCENT = new Set(['water', 'flowing_water', 'ice', 'stained_glass', 'stained_glass_pane', 'slime', 'portal']);

// Blocks without a block model (rendered by special renderers or invisible)
const NO_MODEL = new Set([
  'air', 'water', 'flowing_water', 'lava', 'flowing_lava', 'chest', 'trapped_chest', 'ender_chest',
  'standing_sign', 'wall_sign', 'skull', 'standing_banner', 'wall_banner', 'piston_extension', 'barrier', 'end_portal',
]);

const FENCES = new Set(['fence', 'nether_brick_fence', 'spruce_fence', 'birch_fence', 'jungle_fence', 'dark_oak_fence', 'acacia_fence']);
const FENCE_GATES = new Set(['fence_gate', 'spruce_fence_gate', 'birch_fence_gate', 'jungle_fence_gate', 'dark_oak_fence_gate', 'acacia_fence_gate']);
const PANES = new Set(['glass_pane', 'stained_glass_pane', 'iron_bars']);
const DOORS = new Set(['wooden_door', 'iron_door', 'spruce_door', 'birch_door', 'jungle_door', 'acacia_door', 'dark_oak_door']);

// Blocks that can be replaced by placing a block into them
const REPLACEABLE = new Set(['air', 'water', 'flowing_water', 'lava', 'flowing_lava', 'tallgrass', 'deadbush', 'vine',
  'fire', 'snow_layer', 'double_plant']);

let shapesData = null;

// minecraft-data's shape table has a few post-1.8 values; restore the 1.8.9 collision boxes
function patchShapes(s) {
  if (!s || s._patched18) return;
  s._patched18 = true;
  const add = (boxes) => { const id = 'mk' + Object.keys(s.shapes).length; s.shapes[id] = boxes; return id; };
  const f = 0.125;
  // BlockLadder: 0.125 thick (meta 2 north, 3 south, 4 west, 5 east)
  const n = add([[0, 0, 1 - f, 1, 1, 1]]), so = add([[0, 0, 0, 1, 1, f]]), w = add([[1 - f, 0, 0, 1, 1, 1]]), e = add([[0, 0, 0, f, 1, 1]]);
  s.blocks.ladder = [n, n, n, so, w, e, n, n, n, so, w, e, n, n, n, so];
  // BlockFarmland.getCollisionBoundingBox is a full cube in 1.8
  s.blocks.farmland = add([[0, 0, 0, 1, 1, 1]]);
  // BlockLilyPad: full width, 1/64 tall
  s.blocks.waterlily = add([[0, 0, 0, 1, 0.015625, 1]]);
}

export function initBlocks(blocksJson, shapesJson) {
  patchShapes(shapesJson);
  shapesData = shapesJson;
  if(shapesJson?.modelOffsets&&shapesJson.modelOffsets.source.blockCount!==blocksJson.length)throw Error("Incomplete native model offset data");
  for (const b of blocksJson) {
    const name = b.name;
    const def = {
      id: b.id,
      name,
      displayName: b.displayName,
      hardness: b.hardness === null || b.hardness === undefined ? -1 : b.hardness,
      material: b.material || null,
      harvestTools: b.harvestTools || null,
      variations: b.variations || null,
      emitLight: b.emitLight || 0,
      filterLight: b.filterLight === undefined ? 15 : b.filterLight,
      boundingBox: b.boundingBox,
      opaque: b.boundingBox === 'block' && !NOT_OPAQUE.has(name) && b.id !== 0,
      renderLayer: NATIVE_RENDER_LAYERS[name] || 'solid', // EnumWorldBlockLayer / BlockRenderLayer
      translucent: TRANSLUCENT.has(name),
      hasModel: !NO_MODEL.has(name),
      isStairs: STAIRS.has(name),
      isFence: FENCES.has(name),
      isFenceGate: FENCE_GATES.has(name),
      isPane: PANES.has(name),
      isWall: name === 'cobblestone_wall',
      isDoor: DOORS.has(name),
      isLiquid: name === 'water' || name === 'flowing_water' || name === 'lava' || name === 'flowing_lava',
      isWater: name === 'water' || name === 'flowing_water',
      isLava: name === 'lava' || name === 'flowing_lava',
      replaceable: REPLACEABLE.has(name) || (b.material === 'plant' && b.boundingBox === 'empty' && name !== 'reeds' && name !== 'cactus' && name !== 'waterlily' && !/sapling|wheat|carrots|potatoes|stem|wart|flower|mushroom/.test(name)),
      slipperiness: name === 'ice' || name === 'packed_ice' ? 0.98 : name === 'slime' ? 0.8 : 0.6,
      modelOffset:shapesJson?.modelOffsets?.blocks[name],
      shapes: shapesJson ? shapesJson.blocks[name] : null,
      // AO: opaque full cubes darken neighbours
      aoLight: 0,
    };
    def.aoLight = def.opaque ? 0.2 : 1.0;
    // Vanilla: light-blocking blocks that aren't full cubes still count as "normal cube" for AO
    blocks[b.id] = def;
    blocksByName[name] = def;
  }
  // Light opacity as in vanilla 1.8 (the data file disagrees for several blocks)
  for (const def of Object.values(blocksByName)) {
    // Non-solid plants, crops, portals, piston heads...: Block default opacity is 0 unless it is an opaque cube
    if (!def.opaque && def.boundingBox === 'empty' && !def.isLiquid) def.filterLight = 0;
  }
  for (const n of ['leaves', 'leaves2', 'web']) if (blocksByName[n]) blocksByName[n].filterLight = 1;
  for (const n of ['water', 'flowing_water', 'ice']) if (blocksByName[n]) blocksByName[n].filterLight = 3;
  // Slabs, stairs and farmland block light completely in 1.8 but render with their neighbours' brightness
  for (const n of ['stone_slab', 'wooden_slab', 'stone_slab2', 'farmland', ...STAIRS]) {
    if (blocksByName[n]) { blocksByName[n].filterLight = 15; blocksByName[n].useNeighborBrightness = true; }
  }
  if(blocksByName.grass_path)blocksByName.grass_path.useNeighborBrightness=true;
}

export function getBlock(id) { return blocks[id] || blocks[0]; }

// Static collision boxes (relative 0..1) for a state, ignoring neighbour-dependent shapes.
export function staticCollisionBoxes(id, meta) {
  const b = blocks[id];
  if (!b || !b.shapes && b.shapes !== 0) return [];
  let shapeId = b.shapes;
  if (Array.isArray(shapeId)) shapeId = shapeId[meta] !== undefined ? shapeId[meta] : shapeId[0];
  return shapesData.shapes[shapeId] || [];
}

export function isFullOpaque(state) {
  const b = blocks[state >> 4];
  return !!(b && b.opaque);
}

// Undefined means the shape needs the live-neighbour resolver; null means no selectable volume.
export function jarSelectionBox(state,x=0,y=0,z=0) {
  const selection = shapesData?.selection, index = selection?.states[state];
  const box=typeof index==='number'?selection.boxes[index]:undefined,delta=shapeOffsetDelta(blocks[state>>4],'selection',x,y,z);
  return box&&delta?box.map((v,i)=>v+delta[i%3]):box;
}

const NO_MODEL_OFFSET=Object.freeze([0,0,0]);
// Native Block/BlockBehaviour offsets. null retains the older renderer fallback
// only when a target has no extracted policy at all.
export function nativeModelOffset(name,x,y,z){
 if(!shapesData?.modelOffsets)return null;
 const policy=blocksByName[name]?.modelOffset;if(!policy)return NO_MODEL_OFFSET;
 const seed=Math.imul(x,3129871)^Math.imul(z,116129781)^(shapesData.modelOffsets.source.seedY?y:0),r=(Math.imul(Math.imul(seed,seed),42317861)+Math.imul(seed,11))|0,h=policy.horizontal;
 return [Math.max(-h,Math.min(h,(Math.fround(((r>>>16)&15)/15)-.5)*.5)),policy.type===2?(Math.fround(((r>>>20)&15)/15)-1)*policy.vertical:0,Math.max(-h,Math.min(h,(Math.fround(((r>>>24)&15)/15)-.5)*.5))];
}
function shapeOffsetDelta(block,kind,x,y,z){
 const policy=block?.modelOffset;if(!policy?.[kind])return null;
 const offset=nativeModelOffset(block.name,x,y,z),delta=offset.map((v,i)=>v-policy.origin[i]);
 return delta.some(v=>v!==0)?delta:null;
}
