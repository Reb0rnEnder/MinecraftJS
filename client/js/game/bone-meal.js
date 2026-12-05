// BoneMealItem.useOn on the client (1.13+): it succeeds (the arm swings) when the clicked block is a
// BonemealableBlock whose isValidBonemealTarget holds, or when the clicked face is sturdy and the block in front of
// it is a water source (growWaterPlant). Blocks a version does not have simply never match.
import { getBlock, getStateProperties } from '../world/blocks.js';

const CROPS_MAX = { wheat: 7, carrots: 7, potatoes: 7, beetroots: 3, torchflower_crop: 1 };
const ALWAYS = /^(oak|spruce|birch|jungle|acacia|dark_oak|cherry)_sapling$|^(brown|red)_mushroom$|^(short_grass|grass|fern)$|^(sunflower|lilac|rose_bush|peony)$|^(seagrass|sea_pickle|small_dripleaf|pink_petals)$/;
const AIR_ABOVE = new Set(['grass_block', 'moss_block', 'crimson_nylium', 'warped_nylium', 'bamboo_sapling']);
const AIR_BELOW = new Set(['rooted_dirt', 'mangrove_leaves']);
// GrowingPlantHeadBlock / BodyBlock: [head, body, growth direction (+1 up / -1 down), what the head grows into]
const GROWING = [['kelp', 'kelp_plant', 1, 'water'], ['twisting_vines', 'twisting_vines_plant', 1, 'air'],
  ['weeping_vines', 'weeping_vines_plant', -1, 'air']];

export function boneMealWorks(w, t) {
  const at = (dx, dy, dz) => getBlock(w.getState(t.x + dx, t.y + dy, t.z + dz));
  const st = w.getState(t.x, t.y, t.z), b = getBlock(st);
  if (!b) return false;
  const n = b.name, props = getStateProperties(st) || {}, age = Number(props.age);
  const isAir = (blk) => !blk || blk.isAir || blk.id === 0 || /^(cave_|void_)?air$/.test(blk.name);
  const valid = (() => {
    if (n in CROPS_MAX) return age < CROPS_MAX[n];
    if (n === 'pumpkin_stem' || n === 'melon_stem') return age !== 7;
    if (n === 'cocoa') return age < 2;
    if (n === 'sweet_berry_bush') return age < 3;
    if (n === 'pitcher_crop') return age < 4;
    if (AIR_ABOVE.has(n)) return isAir(at(0, 1, 0));
    if (AIR_BELOW.has(n)) return isAir(at(0, -1, 0));
    if (n === 'azalea' || n === 'flowering_azalea') return !at(0, 1, 0)?.isLiquid; // no fluid above
    if (n === 'crimson_fungus') return at(0, -1, 0)?.name === 'crimson_nylium';
    if (n === 'warped_fungus') return at(0, -1, 0)?.name === 'warped_nylium';
    if (n === 'mangrove_propagule') return props.hanging !== 'true' || Number(props.age) !== 4;
    if (n === 'cave_vines' || n === 'cave_vines_plant') return props.berries !== 'true'; // CaveVines: only without berries
    if (n === 'big_dripleaf') { const up = at(0, 1, 0); return isAir(up) || up?.name === 'water'; }
    if (n === 'netherrack') {
      if (at(0, 1, 0)?.opaque) return false;
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (/_nylium$/.test(at(x, y, z)?.name || '')) return true;
      return false;
    }
    if (n === 'bamboo') { let h = 0; while (h < 16 && at(0, h + 1, 0)?.name === 'bamboo') h++; let d = 0; while (d < 16 && at(0, -d - 1, 0)?.name === 'bamboo') d++; return h + d + 1 < 16 && Number(getStateProperties(w.getState(t.x, t.y + h, t.z))?.stage) !== 1; }
    for (const [head, body, dir, into] of GROWING) {
      if (n !== head && n !== body) continue;
      let k = 0; while (k < 64 && at(0, k * dir, 0)?.name === body) k++;
      if (at(0, k * dir, 0)?.name !== head) return false;
      const next = at(0, (k + 1) * dir, 0);
      return into === 'water' ? next?.name === 'water' : isAir(next);
    }
    if (n === 'glow_lichen') return true;
    return ALWAYS.test(n) || /_sapling$/.test(n) && n !== 'bamboo_sapling';
  })();
  if (valid) return true;
  // growWaterPlant: a sturdy clicked face with a water source in front of it
  const d = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]][t.face] || [0, 1, 0];
  const front = w.getState(t.x + d[0], t.y + d[1], t.z + d[2]), fb = getBlock(front);
  return !!(b.opaque && fb?.name === 'water' && Number(getStateProperties(front)?.level ?? 0) === 0);
}
