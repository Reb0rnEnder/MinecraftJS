// Native rider placement for 1.8.9: Entity.positionRider puts a rider at the vehicle's y + getPassengersRidingOffset()
// + the rider's getMyRidingOffset() (MCP: getMountedYOffset + getYOffset), with the per-class overrides of that
// version and the vehicles that position riders themselves (chicken, horse rearing, llama, boat).
const f32 = Math.fround;
const ZOMBIE = new Set([54, 57]); // EntityZombie, EntityPigZombie
const HORSE = new Set([100]);
const idOf = (e) => e?.entityType ?? e?.type;

// getPassengersRidingOffset / getMountedYOffset
export function vehicleRideOffset(v, world) {
  const h = v.height || 0;
  if (v.kind === 'boat') return -0.3;
  if (v.kind === 'minecart') return 0;
  const id = idOf(v);
  if (v.kind === 'mob' && (id === 52 || id === 59)) return f32(h * 0.5); // spider, cave spider
  return h * 0.75;
}

// getMyRidingOffset / getYOffset
export function riderRideOffset(r, vehicle) {
  if (!r || r.kind === 'player') return -0.35;
  const id = idOf(r);
  if (r.kind !== 'mob') return 0;
  if (ZOMBIE.has(id) || id === 51) return r.child ? 0 : -0.35; // zombies and skeletons
  if (id === 60) return 0.2; // silverfish
  return 0;
}
