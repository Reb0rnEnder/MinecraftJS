// Native rider placement for 1.12.2: Entity.positionRider puts a rider at the vehicle's y + getPassengersRidingOffset()
// + the rider's getMyRidingOffset() (MCP: getMountedYOffset + getYOffset), with the per-class overrides of that
// version and the vehicles that position riders themselves (chicken, horse rearing, llama, boat).
const f32 = Math.fround;
const ANIMAL = new Set([90, 91, 92, 93, 95, 96, 98, 100, 101, 102, 103, 105, 28, 29, 31, 32]); // EntityAnimal subclasses
const ZOMBIE = new Set([54, 23, 27, 57]); // EntityZombie, husk, zombie villager, pig zombie
const SKELETON = new Set([51, 6, 5]); // AbstractSkeleton
const CHESTED = new Set([31, 32, 103]); // donkey, mule, llama
const HORSE = new Set([100, 28, 29, 31, 32, 103]);
const idOf = (e) => e?.entityType ?? e?.type;

// getPassengersRidingOffset / getMountedYOffset
export function vehicleRideOffset(v, world) {
  const h = v.height || 0;
  if (v.kind === 'boat') return -0.1;
  if (v.kind === 'minecart') return 0;
  const id = idOf(v);
  if (v.kind === 'mob' && (id === 52 || id === 59)) return f32(h * 0.5); // spider, cave spider
  if (v.kind === 'mob' && id === 103) return h * 0.67; // llama
  let y = h * 0.75;
  if (v.kind === 'mob' && CHESTED.has(id)) y -= 0.25;
  if (v.kind === 'mob' && id === 28) y -= 0.1875; // skeleton horse
  return y;
}

// getMyRidingOffset / getYOffset
export function riderRideOffset(r, vehicle) {
  if (!r || r.kind === 'player') return -0.35;
  const id = idOf(r);
  if (r.kind === 'armorstand') return (r.armorFlags || 0) & 16 ? 0 : f32(0.1);
  if (r.kind !== 'mob') return 0;
  if (ZOMBIE.has(id)) return r.child ? 0 : -0.45;
  if (SKELETON.has(id)) return -0.6;
  if (id === 67 || id === 60) return 0.1; // endermite, silverfish
  if (ANIMAL.has(id)) return 0.14;
  return 0;
}
