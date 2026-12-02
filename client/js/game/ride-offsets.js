// Native rider placement for 1.19.4: Entity.positionRider puts a rider at the vehicle's y + getPassengersRidingOffset()
// + the rider's getMyRidingOffset() (MCP: getMountedYOffset + getYOffset), with the per-class overrides of that
// version and the vehicles that position riders themselves (chicken, horse rearing, llama, boat, camel).
const f32 = Math.fround;
const set = (a) => new Set(a);
const ANIMAL = set(["axolotl", "bee", "camel", "cat", "chicken", "cow", "donkey", "fox", "frog", "goat", "hoglin", "horse", "llama", "mooshroom", "mule", "ocelot", "panda", "parrot", "pig", "polar_bear", "rabbit", "sheep", "skeleton_horse", "sniffer", "strider", "trader_llama", "turtle", "wolf", "zombie_horse"]);
const RAIDER = set(["evoker", "illusioner", "pillager", "ravager", "vindicator", "witch"]);
const ZOMBIE = set(["drowned", "husk", "zombie", "zombie_villager", "zombified_piglin"]);
const SKELETON = set(["skeleton", "stray", "wither_skeleton"]);
const PIGLIN = set(["piglin", "piglin_brute"]);
const CHESTED = set(["donkey", "llama", "mule", "trader_llama"]);
const HORSE = set(["camel", "donkey", "horse", "llama", "mule", "skeleton_horse", "trader_llama", "zombie_horse"]);
const MINECART = set(["chest_minecart", "command_block_minecart", "furnace_minecart", "hopper_minecart", "minecart", "spawner_minecart", "tnt_minecart"]);
const nameOf = (e) => e?.kind === 'player' ? 'player' : e?.entityName;

// getPassengersRidingOffset / getMountedYOffset
export function vehicleRideOffset(v, world) {
  const h = v.height || 0;
  if (v.kind === 'boat') return v.boatType === 8 ? 0.3 : -0.1;
  if (v.kind === 'minecart') return 0;
  const n = nameOf(v);
  if (n === 'llama' || n === 'trader_llama') return h * 0.6;
  if (n === 'spider' || n === 'cave_spider') return f32(h * 0.5);
  if (n === 'ravager') return 2.1;
  if (n === 'strider') return h - 0.19 + f32(f32(f32(0.12 * Math.cos((v.limbSwing || 0) * 1.5)) * 2) * Math.min(0.25, v.limbSwingAmount || 0));
  if (n === 'hoglin' || n === 'zoglin') return h - (v.child ? 0.2 : 0.15);
  if (n === 'piglin') return h * 0.92;
  if (n === 'phantom') return v.eyeHeight ?? h * 0.35;
  if (n === 'ender_dragon') return 3; // the body part's height
  if (n === 'camel') return (v.pose === 10 ? 2.375 - 1.43 : 2.375) * (v.child ? 0.45 : 1) - (v.child ? 0.35 : 0.6);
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
  if (n === 'zombified_piglin' || PIGLIN.has(n)) return r.child ? -0.05 : -0.45;
  if (ZOMBIE.has(n)) return r.child ? 0 : -0.45;
  if (SKELETON.has(n)) return -0.6;
  if (RAIDER.has(n)) return -0.45;
  if (n === 'endermite' || n === 'silverfish') return 0.1;
  if (n === 'vex' || n === 'allay') return 0.4;
  if (n === 'shulker' && (vehicle?.kind === 'boat' || vehicle?.entityName === 'minecart')) return 0.1875 - vehicleRideOffset(vehicle);
  if (ANIMAL.has(n)) return 0.14;
  return 0;
}
