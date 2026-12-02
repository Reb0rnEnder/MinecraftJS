// Native rider placement for 1.15.2: Entity.positionRider puts a rider at the vehicle's y + getPassengersRidingOffset()
// + the rider's getMyRidingOffset() (MCP: getMountedYOffset + getYOffset), with the per-class overrides of that
// version and the vehicles that position riders themselves (chicken, horse rearing, llama, boat).
const f32 = Math.fround;
const set = (a) => new Set(a);
const ANIMAL = set(["bee", "cat", "chicken", "cow", "donkey", "fox", "horse", "llama", "mooshroom", "mule", "ocelot", "panda", "parrot", "pig", "polar_bear", "rabbit", "sheep", "skeleton_horse", "trader_llama", "turtle", "wolf", "zombie_horse"]);
const RAIDER = set(["evoker", "illusioner", "pillager", "ravager", "vindicator", "witch"]);
const ZOMBIE = set(["drowned", "husk", "zombie", "zombie_pigman", "zombie_villager"]);
const SKELETON = set(["skeleton", "stray", "wither_skeleton"]);
const PIGLIN = set([]);
const CHESTED = set(["donkey", "llama", "mule", "trader_llama"]);
const HORSE = set(["donkey", "horse", "llama", "mule", "skeleton_horse", "trader_llama", "zombie_horse"]);
const MINECART = set(["chest_minecart", "command_block_minecart", "furnace_minecart", "hopper_minecart", "minecart", "spawner_minecart", "tnt_minecart"]);
const nameOf = (e) => e?.kind === 'player' ? 'player' : e?.entityName;

// getPassengersRidingOffset / getMountedYOffset
export function vehicleRideOffset(v, world) {
  const h = v.height || 0;
  if (v.kind === 'boat') return -0.1;
  if (v.kind === 'minecart') return 0;
  const n = nameOf(v);
  if (n === 'llama' || n === 'trader_llama') return h * 0.67;
  if (n === 'spider' || n === 'cave_spider') return f32(h * 0.5);
  if (n === 'ravager') return 2.1;
  let y = h * 0.75;
  if (CHESTED.has(n)) y -= 0.25;
  if (n === 'skeleton_horse') y -= 0.1875;
  return y;
}

// getMyRidingOffset / getYOffset
export function riderRideOffset(r, vehicle) {
  if (!r || r.kind === 'player') return -0.35;
  const n = nameOf(r);
  if (r.kind === 'armorstand' || n === 'armor_stand') return (r.armorFlags || 0) & 16 ? 0 : f32(0.1);
  if (ZOMBIE.has(n)) return r.child ? 0 : -0.45;
  if (SKELETON.has(n)) return -0.6;
  if (RAIDER.has(n)) return -0.45;
  if (n === 'endermite' || n === 'silverfish') return 0.1;
  if (ANIMAL.has(n)) return 0.14;
  return 0;
}
