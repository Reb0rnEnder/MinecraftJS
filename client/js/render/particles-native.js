// Native 1.16.5 particle providers (shared with the 1.19.4 port, checked against the decompiled 1.16.5 client: no
// lightning rod, cherry, sculk or caves blocks; SpellParticle keeps its alpha and has no spyglass hiding), Block.animateTick overrides and LevelRenderer.levelEvent particle cases that
// the shared particle system did not cover, ported from the 1.20.6 module and checked against the decompiled 1.19.4
// client: cherry petals are DripParticle hang/fall/land (no CherryParticle), SpellParticle fades toward alpha 1,
// BoneMealItem.addGrowthParticles is the older solid-render form, and the 1.20+ level events do not exist.
import { getBlock, getStateProperties, jarSelectionBox, blockFaceSupports, nativeModelOffset, staticCollisionBoxes } from '../world/blocks.js';
import { getFluidState } from '../world/fluids.js';

const rand = Math.random;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const gauss = () => { let u = 0, v = 0; while (u === 0) u = rand(); while (v === 0) v = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const between = (a, b) => a + rand() * (b - a); // Mth.nextDouble / nextFloat
const uniformInt = (a, b) => a + Math.floor(rand() * (b - a + 1));
const DIRS = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]]; // Direction ordinal order
const FACING = { down: 0, up: 1, north: 2, south: 3, west: 4, east: 5 };

export const NATIVE_766_PARTICLES = new Set(['dripping_cherry_leaves', 'falling_cherry_leaves', 'landing_cherry_leaves', 'sculk_charge', 'sculk_charge_pop', 'sculk_soul', 'sonic_boom', 'egg_crack',
  'happy_villager', 'composter', 'mycelium', 'falling_nectar', 'white_smoke', 'dust_plume', 'block_marker', 'dust_pillar', 'falling_dust',
  'gust', 'small_gust', 'gust_emitter_large', 'gust_emitter_small', 'infested', 'raid_omen', 'trial_omen', 'item_cobweb', 'item_snowball',
  'item_slime', 'ominous_spawning', 'vault_connection', 'trial_spawner_detection', 'trial_spawner_detection_ominous', 'dust', 'dripping_water', 'dripping_lava', 'falling_water', 'falling_lava', 'landing_lava']);

// Particle.tick: gravity is scaled by 0.04; speedUpWhenYMotionIsBlocked multiplies horizontal motion by 1.1
function particleTick(system, p, gravity = 0, friction = 0.98, speedUp = false) {
  p.my -= 0.04 * gravity;
  system.move(p, system.game.world);
  if (speedUp && p.y === p.prevY) { p.mx *= 1.1; p.mz *= 1.1; }
  p.mx *= friction; p.my *= friction; p.mz *= friction;
  if (p.onGround) { p.mx *= 0.7; p.mz *= 0.7; }
}

// SingleQuadParticle.render: the camera-facing quad turned by the particle's roll (rotateZ), or LOOKAT_Y (yaw only)
function quadGeometry(system, lookAtY = false) {
  return (q, t, x, y, z) => {
    const cr = system.game.renderer.camRot, s = 0.1 * (q.sizeFn ? q.sizeFn(q, t) : q.scale);
    let rx = cr[0], ry = cr[1], rz = cr[2], ux = cr[4], uy = cr[5], uz = cr[6];
    if (lookAtY) { const n = Math.hypot(rx, rz) || 1; rx /= n; ry = 0; rz /= n; ux = 0; uy = 1; uz = 0; }
    const roll = (q.oRoll ?? 0) + ((q.roll ?? 0) - (q.oRoll ?? 0)) * t, c = Math.cos(roll), sn = Math.sin(roll);
    return [[[-1, -1], [-1, 1], [1, 1], [1, -1]].flatMap(([u, v]) => {
      const a = (u * c - v * sn) * s, b = (u * sn + v * c) * s;
      return [x + rx * a + ux * b, y + ry * a + uy * b, z + rz * a + uz * b];
    })];
  };
}
const baseScale = () => (rand() * 0.5 + 0.5) * 2; // Particle.quadSize 0.1 * (r * 0.5 + 0.5) * 2

// DustParticleBase / DustParticle (REDSTONE is (1, 0, 0) at scale 1)
export function nativeDust(system, x, y, z, mx, my, mz, r = 1, g = 0, b = 0, scale = 1) {
  scale = clamp(scale, 0.01, 4);
  const p = system.fx(x, y, z, mx, my, mz, { sprite: 'dust', collide: true });
  p.mx *= 0.1; p.my *= 0.1; p.mz *= 0.1;
  const f = rand() * 0.4 + 0.6;
  p.r = (rand() * 0.2 + 0.8) * r * f; p.g = (rand() * 0.2 + 0.8) * g * f; p.b = (rand() * 0.2 + 0.8) * b * f;
  p.scale = baseScale() * 0.75 * scale;
  p.maxAge = Math.max(1, Math.floor(Math.floor(8 / (rand() * 0.8 + 0.2)) * scale));
  p.sizeFn = (q, t) => q.scale * clamp((q.age + t) / q.maxAge * 32, 0, 1);
  p.update = (q) => particleTick(system, q, 0, 0.96, true);
  return system.add(p);
}

// SpellParticle (Provider / InstantProvider / WitchProvider / MobEffectProvider): the base motion is randomised
// from (0.5 - r, ySpeed, 0.5 - r); the given x/z speed only decides whether horizontal motion is damped
export function nativeSpell(system, x, y, z, mx, my, mz, sprite = 'effect') {
  const p = system.fx(x, y, z, 0.5 - rand(), my, 0.5 - rand(), { sprite, collide: false });
  p.my *= 0.2;
  if (mx === 0 && mz === 0) { p.mx *= 0.1; p.mz *= 0.1; }
  p.scale = baseScale() * 0.75;
  p.maxAge = Math.floor(8 / (Math.random() * 0.8 + 0.2));
  p.originalAlpha = 1;
  const scoping = () => { const g = system.game, pl = g.player; return !!pl && g.interaction?.spyglassUsing && !g.thirdPerson && (pl.x - p.x) ** 2 + (pl.y + (typeof pl.eyeHeight === "function" ? pl.eyeHeight() : pl.eyeHeight ?? 1.62) - p.y) ** 2 + (pl.z - p.z) ** 2 <= 9; };
  p.update = (q) => particleTick(system, q, -0.1, 0.96, true); // 1.16.5: alpha unchanged, no spyglass hiding
  return system.add(p);
}

// BreakingItemParticle: a random quarter of the item sprite; with a speed (ITEM) the base motion is scaled by 0.1
function breakingItem(system, itemName, x, y, z, speed) {
  const uv = system._itemAtlas(system.game.items.byName.get(itemName)?.id);
  if (!uv) return;
  return breakingItemUv(system, uv, x, y, z, speed);
}
export function breakingItemUv(system, uv, x, y, z, speed) {
  const du = (uv[2] - uv[0]) / 4, dv = (uv[3] - uv[1]) / 4, u0 = uv[0] + rand() * 3 * du, v0 = uv[1] + rand() * 3 * dv;
  const p = system.fx(x, y, z, 0, 0, 0, { atlas: [u0, v0, u0 + du, v0 + dv], gravity: 1, scale: baseScale() / 2 });
  if (speed) { p.mx = p.mx * 0.1 + speed[0]; p.my = p.my * 0.1 + speed[1]; p.mz = p.mz * 0.1 + speed[2]; }
  return system.add(p);
}

// SuspendedTownParticle (happy_villager, composter, egg_crack, mycelium): no collision, motion * 0.02 then * 0.99
function suspendedTown(system, type, x, y, z, mx, my, mz) {
  const p = system.fx(x, y, z, mx, my, mz, { sprite: type, spriteMode: 'random', collide: false });
  const grey = rand() * 0.1 + 0.2;
  p.r = p.g = p.b = type === 'mycelium' ? grey : 1;
  p.scale = baseScale() * (rand() * 0.6 + 0.5);
  p.mx *= 0.02; p.my *= 0.02; p.mz *= 0.02;
  p.maxAge = type === 'composter' ? 3 + Math.floor(rand() * 5) : Math.floor(20 / (Math.random() * 0.8 + 0.2));
  p.update = (q) => { q.x += q.mx; q.y += q.my; q.z += q.mz; q.mx *= 0.99; q.my *= 0.99; q.mz *= 0.99; };
  return system.add(p);
}

// BaseAshSmokeParticle (white_smoke, dust_plume)
function ashSmoke(system, type, x, y, z, mx, my, mz) {
  const plume = type === 'dust_plume', mul = plume ? [0.7, 0.6, 0.7] : [0.1, 0.1, 0.1];
  const p = system.fx(x, y, z, 0, 0, 0, { sprite: type, collide: !plume });
  p.mx = p.mx * mul[0] + mx; p.my = p.my * mul[1] + my + (plume ? Math.fround(0.15) : 0); p.mz = p.mz * mul[2] + mz;
  if (plume) { const d = Math.random() * 0.2; p.r = 186 / 255 - d; p.g = 177 / 255 - d; p.b = 194 / 255 - d; }
  else { p.r = 0.7294118; p.g = 0.69411767; p.b = 0.7607843; }
  p.scale = baseScale() * 0.75;
  p.maxAge = Math.max(1, Math.floor((plume ? 7 : 8) / (rand() * 0.8 + 0.2)));
  p.gravityF = plume ? 0.5 : -0.1; p.friction = 0.96;
  p.sizeFn = (q, t) => q.scale * clamp((q.age + t) / q.maxAge * 32, 0, 1);
  p.update = (q) => { if (plume) { q.gravityF *= 0.88; q.friction *= 0.92; } particleTick(system, q, q.gravityF, q.friction, true); };
  return system.add(p);
}

// FallingDustParticle: FallingBlock.getDustColor, otherwise the block's map colour
const DYE_MAP = { white: 0xffffff, orange: 14188339, magenta: 11685080, light_blue: 6724056, yellow: 0xe5e533, lime: 8375321, pink: 15892389, gray: 0x4c4c4c, light_gray: 0x999999, cyan: 5013401, purple: 8339378, blue: 3361970, brown: 6704179, green: 6717235, red: 0x993333, black: 0x191919 };
function dustColor(name) {
  if (name === 'sand') return 14406560;
  if (name === 'red_sand') return 11098145;
  if (name === 'gravel') return -8356741;
  if (name === 'suspicious_sand') return 16247203;
  if (name === 'suspicious_gravel') return 0x707070;
  if (name.endsWith('anvil')) return 0xa7a7a7;
  if (name.endsWith('_concrete_powder')) return DYE_MAP[name.slice(0, -16)] ?? -1;
  if (name === 'dragon_egg') return -16777216;
  return -1;
}
function fallingDust(system, x, y, z, state) {
  const b = getBlock(state);
  if (!b || b.isAir || b.renderType === 0) return;
  const c = dustColor(b.name);
  const p = { x, y, z, sprite: 'falling_dust', mx: 0, my: 0, mz: 0, r: ((c >> 16) & 255) / 255, g: ((c >> 8) & 255) / 255, b: (c & 255) / 255, collide: true };
  p.scale = baseScale() * 0.67499995;
  p.maxAge = Math.floor(Math.max(Math.floor(32 / (Math.random() * 0.8 + 0.2)) * 0.9, 1));
  p.rotSpeed = (Math.random() - 0.5) * 0.1; p.roll = p.oRoll = Math.random() * Math.PI * 2;
  p.sizeFn = (q, t) => q.scale * clamp((q.age + t) / q.maxAge * 32, 0, 1);
  p.geometryFn = quadGeometry(system);
  p.update = (q) => {
    q.oRoll = q.roll; q.roll += Math.PI * q.rotSpeed * 2;
    if (q.onGround) q.roll = q.oRoll = 0;
    system.move(q, system.game.world);
    q.my = Math.max(q.my - Math.fround(0.003), Math.fround(-0.14));
  };
  return system.add(p);
}

// CherryParticle: one of 12 petals drifting on a fixed wind angle, spinning, removed when it lands or is blocked
function cherry(system, x, y, z) {
  const size = rand() < 0.5 ? 0.05 : 0.075;
  const p = { x, y, z, sprite: 'cherry_leaves', spriteMode: 'random', mx: 0, my: 0, mz: 0, scale: size * 10, width: size, height: size, maxAge: 300, collide: true };
  p.rotSpeed = (rand() < 0.5 ? -30 : 30) * Math.PI / 180; p.particleRandom = rand(); p.spin = (rand() < 0.5 ? -5 : 5) * Math.PI / 180;
  p.roll = p.oRoll = 0;
  p.geometryFn = quadGeometry(system);
  p.update = (q) => {
    const f = Math.min(q.age / 300, 1), a = q.particleRandom * 60 * Math.PI / 180;
    q.mx += Math.cos(a) * 2 * Math.pow(f, 1.25) * Math.fround(0.0025);
    q.mz += Math.sin(a) * 2 * Math.pow(f, 1.25) * Math.fround(0.0025);
    q.my -= Math.fround(7.5e-4);
    q.rotSpeed += q.spin / 20; q.oRoll = q.roll; q.roll += q.rotSpeed / 20;
    system.move(q, system.game.world);
    if (q.onGround || q.age > 1 && (q.mx === 0 || q.mz === 0)) return false;
  };
  return system.add(p);
}

// GustSeedParticle: an invisible emitter of three gusts every (delay + 1) ticks
function gustEmitter(system, x, y, z, scale, lifetime, delay) {
  return system.add({ x, y, z, invisible: true, collide: false, maxAge: 1e9, ticks: 0, update: (q) => {
    if (q.ticks % (delay + 1) === 0) for (let i = 0; i < 3; i++) particle766(system, 'gust', q.x + (rand() - rand()) * scale, q.y + (rand() - rand()) * scale, q.z + (rand() - rand()) * scale);
    if (q.ticks++ === lifetime) return false;
  } });
}

// DripParticle: DripHangParticle (lava: CoolingDripHangParticle) -> FallAndLandParticle -> splash / DripLandParticle.
// Gravity is applied unscaled; the particle ends inside its own fluid. Only obsidian tears glow.
function drip(system, type, x, y, z) {
  if (type.endsWith('cherry_leaves')) return cherryDrip(system, type, x, y, z);
  const lava = type.endsWith('lava'), hang = type.startsWith('dripping'), land = type.startsWith('landing');
  const p = { x, y, z, sprite: type, spriteMode: 'random', mx: 0, my: 0, mz: 0, width: 0.01, height: 0.01, scale: baseScale(), maxAge: 1e9, collide: true };
  if (lava) { p.r = 1; p.g = 0.2857143; p.b = 0.083333336; } else { p.r = 0.2; p.g = 0.3; p.b = 1; }
  p.life = hang ? 40 : land ? Math.floor(16 / (Math.random() * 0.8 + 0.2)) : Math.floor(64 / (Math.random() * 0.8 + 0.2));
  const gravity = hang ? Math.fround(0.06 * Math.fround(0.02)) : Math.fround(0.06);
  p.update = (q) => {
    if (hang && lava) { q.r = 1; q.g = 16 / (40 - q.life + 16); q.b = 4 / (40 - q.life + 8); }
    if (q.life-- <= 0) { if (hang) drip(system, lava ? 'falling_lava' : 'falling_water', q.x, q.y, q.z); return false; }
    q.my -= gravity;
    system.move(q, system.game.world);
    if (hang) { q.mx *= 0.02; q.my *= 0.02; q.mz *= 0.02; }
    else if (!land && q.onGround) { if (lava) drip(system, 'landing_lava', q.x, q.y, q.z); else system.splash(q.x, q.y, q.z); return false; }
    q.mx *= 0.98; q.my *= 0.98; q.mz *= 0.98;
    const fx = Math.floor(q.x), fy = Math.floor(q.y), fz = Math.floor(q.z), fluid = getFluidState(system.game.world.getState(fx, fy, fz));
    if (fluid && !!fluid.isLava === lava && q.y < fy + fluid.height) return false;
  };
  return system.add(p);
}

// DripParticle.createCherryLeaves{Hang,Fall,Land}Particle (1.19.4): pink (0.937, 0.655, 0.804), no fluid; the hang
// lasts 40 ticks at gravity 0.06 * 0.02, the fall drops at 0.005 and lands as a 16/(r*0.8+0.2)-tick landing particle
function cherryDrip(system, type, x, y, z) {
  const hang = type.startsWith('dripping'), land = type.startsWith('landing');
  const p = { x, y, z, sprite: type, spriteMode: 'random', mx: 0, my: 0, mz: 0, width: 0.01, height: 0.01, r: 0.937, g: 0.655, b: 0.804, scale: baseScale(), maxAge: 1e9, collide: true };
  p.life = hang ? 40 : land ? Math.floor(16 / (Math.random() * 0.8 + 0.2)) : Math.floor(64 / (Math.random() * 0.8 + 0.2));
  const gravity = hang ? Math.fround(0.06 * Math.fround(0.02)) : land ? Math.fround(0.06) : Math.fround(0.005);
  p.update = (q) => {
    if (q.life-- <= 0) { if (hang) cherryDrip(system, 'falling_cherry_leaves', q.x, q.y, q.z); return false; }
    q.my -= gravity;
    system.move(q, system.game.world);
    if (hang) { q.mx *= 0.02; q.my *= 0.02; q.mz *= 0.02; }
    else if (!land && q.onGround) { cherryDrip(system, 'landing_cherry_leaves', q.x, q.y, q.z); return false; }
    q.mx *= 0.98; q.my *= 0.98; q.mz *= 0.98;
  };
  return system.add(p);
}

export function particle766(system, type, x, y, z, mx = 0, my = 0, mz = 0, data = {}) {
  switch (type) {
    case 'dripping_water': case 'dripping_lava': case 'falling_water': case 'falling_lava': case 'landing_lava':
    case 'dripping_cherry_leaves': case 'falling_cherry_leaves': case 'landing_cherry_leaves': return drip(system, type, x, y, z);
    case 'cherry_leaves': return cherry(system, x, y, z);
    case 'dust': return nativeDust(system, x, y, z, mx, my, mz, data.red ?? 1, data.green ?? 0, data.blue ?? 0, data.scale ?? 1);
    case 'falling_dust': return fallingDust(system, x, y, z, data.blockState);
    case 'happy_villager': case 'composter': case 'egg_crack': case 'mycelium': return suspendedTown(system, type, x, y, z, mx, my, mz);
    case 'white_smoke': case 'dust_plume': return ashSmoke(system, type, x, y, z, mx, my, mz);
    case 'infested': case 'raid_omen': case 'trial_omen': return nativeSpell(system, x, y, z, mx, my, mz, type);
    case 'item_cobweb': return breakingItem(system, 'cobweb', x, y, z);
    case 'item_snowball': return breakingItem(system, 'snowball', x, y, z);
    case 'item_slime': return breakingItem(system, 'slime_ball', x, y, z);
    case 'sculk_charge': case 'sculk_charge_pop': {
      // SculkChargeParticle / SculkChargePopParticle: the given speed replaces the motion, full bright, no collision
      const pop = type === 'sculk_charge_pop', p = { x, y, z, sprite: type, mx, my, mz, collide: false, fullBright: true };
      p.scale = baseScale() * (pop ? 1 : 1.5);
      p.maxAge = pop ? 6 + Math.floor(rand() * 4) : 8 + Math.floor(rand() * 12);
      if (!pop) { p.roll = p.oRoll = data.rotation ?? 0; p.geometryFn = quadGeometry(system); }
      p.update = (q) => particleTick(system, q, 0, 0.96);
      return system.add(p);
    }
    case 'sculk_soul': {
      // SoulParticle.EmissiveProvider (RisingParticle): base motion * 0.01 + speed, jittered start, scale 1.5
      const p = system.fx(x, y, z, mx, my, mz, { sprite: type, fullBright: true, collide: true });
      p.mx = p.mx * 0.01 + mx; p.my = p.my * 0.01 + my; p.mz = p.mz * 0.01 + mz;
      p.x += (rand() - rand()) * 0.05; p.y += (rand() - rand()) * 0.05; p.z += (rand() - rand()) * 0.05;
      p.scale = baseScale() * 1.5;
      p.maxAge = Math.floor(8 / (Math.random() * 0.8 + 0.2)) + 4;
      p.update = (q) => particleTick(system, q, 0, 0.96);
      return system.add(p);
    }
    case 'sonic_boom': {
      // SonicBoomParticle (HugeExplosionParticle): 16 ticks, grey, quad size 1.5, full bright, stationary
      const c = rand() * 0.6 + 0.4;
      return system.add({ x, y, z, sprite: type, r: c, g: c, b: c, scale: 15, maxAge: 16, fullBright: true, collide: false, update: () => {} });
    }
    case 'falling_nectar': {
      // DripParticle.createNectarFallParticle (FallingParticle): gravity 0.007, removed on landing
      const p = { x, y, z, sprite: type, spriteMode: 'random', mx: 0, my: 0, mz: 0, width: 0.01, height: 0.01, r: 0.92, g: 0.782, b: 0.72, collide: true };
      p.scale = baseScale(); p.maxAge = Math.floor(16 / (Math.random() * 0.8 + 0.2));
      p.update = (q) => { q.my -= Math.fround(0.007); system.move(q, system.game.world); if (q.onGround) return false; q.mx *= 0.98; q.my *= 0.98; q.mz *= 0.98; };
      return system.add(p);
    }
    case 'block_marker': {
      // BlockMarker: the block's particle sprite, quad size 0.5, 80 ticks, stationary
      const uv = data.blockState != null ? system._blockSprite(data.blockState) : null;
      if (!uv) return;
      return system.add({ x, y, z, atlas: uv, scale: 5, maxAge: 80, collide: false, update: () => {} });
    }
    case 'dust_pillar': {
      // TerrainParticle.DustPillarProvider
      const b = getBlock(data.blockState);
      if (!b || b.isAir || b.name === 'moving_piston' || b.renderType === 0) return;
      const p = system.digging(x, y, z, mx, my, mz, data.blockState);
      if (p) { p.mx = gauss() / 30; p.my = my + gauss() / 2; p.mz = gauss() / 30; p.maxAge = 20 + Math.floor(rand() * 20); }
      return p;
    }
    case 'gust': case 'small_gust':
      return system.add({ x, y, z, sprite: 'gust', scale: type === 'gust' ? 10 : 1.5, maxAge: 12 + Math.floor(rand() * 4), fullBright: true, collide: false, update: () => {} });
    case 'gust_emitter_large': return gustEmitter(system, x, y, z, 3, 7, 0);
    case 'gust_emitter_small': return gustEmitter(system, x, y, z, 1, 3, 2);
    case 'ominous_spawning': case 'vault_connection': {
      // FlyStraightTowardsParticle.OminousSpawnProvider / FlyTowardsPositionParticle.VaultConnectionProvider
      const ominous = type === 'ominous_spawning', p = { x: x + mx, y: y + my, z: z + mz, sprite: type, spriteMode: 'random', mx, my, mz, sx: x, sy: y, sz: z, collide: false, fullBright: true };
      p.scale = (rand() * 0.5 + 0.2) * (ominous ? between(3, 5) : 1.5);
      p.maxAge = Math.floor(Math.random() * (ominous ? 5 : 10)) + (ominous ? 25 : 30);
      if (ominous) {
        const from = [0x45, 0xaf, 0xfe, 0xff], lerp = (f) => from.map((c, i) => c + (255 - c) * f);
        p.update = (q) => { const f = q.age / q.maxAge, k = 1 - f; q.x = q.sx + q.mx * k; q.y = q.sy + q.my * k; q.z = q.sz + q.mz * k; const c = lerp(f); q.r = c[0] / 255; q.g = c[1] / 255; q.b = c[2] / 255; q.a = c[3] / 255; };
        p.r = 0x45 / 255; p.g = 0xaf / 255; p.b = 0xfe / 255;
      } else {
        const c = rand() * 0.6 + 0.4; p.r = 0.9 * c; p.g = 0.9 * c; p.b = c;
        p.update = (q) => { const k = 1 - q.age / q.maxAge, f = (1 - k) ** 4; q.x = q.sx + q.mx * k; q.y = q.sy + q.my * k - f * 1.2; q.z = q.sz + q.mz * k; };
        // Particle.LifetimeAlpha(0, 0.6, 0.25, 1): fades in over the first quarter of the life
        p.alphaFn = (q, t) => 0.6 * clamp(((q.age + t) / q.maxAge - 0.25) / 0.75, 0, 1);
      }
      return system.add(p);
    }
    case 'trial_spawner_detection': case 'trial_spawner_detection_ominous': {
      // TrialSpawnerDetectionParticle: rises (gravity -0.1), LOOKAT_Y, full bright, quad size grows in
      const p = system.fx(x, y, z, 0, 0, 0, { sprite: type, collide: true, fullBright: true });
      p.mx = p.mx * 0 + mx; p.my = p.my * 0.9 + my; p.mz = p.mz * 0 + mz;
      p.scale = baseScale() * 0.75 * 1.5;
      p.maxAge = Math.max(1, Math.floor(8 / between(0.5, 1) * 1.5));
      p.sizeFn = (q, t) => q.scale * clamp((q.age + t) / q.maxAge * 32, 0, 1);
      p.geometryFn = quadGeometry(system, true);
      p.update = (q) => particleTick(system, q, -0.1, 0.96, true);
      return system.add(p);
    }
  }
}

// ---------------------------------------------------------------- Block.animateTick

const FLAMMABLE = new Set(('oak_planks spruce_planks birch_planks jungle_planks acacia_planks cherry_planks dark_oak_planks mangrove_planks bamboo_planks bamboo_mosaic oak_slab spruce_slab birch_slab jungle_slab acacia_slab cherry_slab dark_oak_slab mangrove_slab bamboo_slab bamboo_mosaic_slab oak_fence_gate spruce_fence_gate birch_fence_gate jungle_fence_gate acacia_fence_gate cherry_fence_gate dark_oak_fence_gate mangrove_fence_gate bamboo_fence_gate oak_fence spruce_fence birch_fence jungle_fence acacia_fence cherry_fence dark_oak_fence mangrove_fence bamboo_fence oak_stairs birch_stairs spruce_stairs jungle_stairs acacia_stairs cherry_stairs dark_oak_stairs mangrove_stairs bamboo_stairs bamboo_mosaic_stairs oak_log spruce_log birch_log jungle_log acacia_log cherry_log dark_oak_log mangrove_log bamboo_block stripped_oak_log stripped_spruce_log stripped_birch_log stripped_jungle_log stripped_acacia_log stripped_cherry_log stripped_dark_oak_log stripped_mangrove_log stripped_bamboo_block stripped_oak_wood stripped_spruce_wood stripped_birch_wood stripped_jungle_wood stripped_acacia_wood stripped_cherry_wood stripped_dark_oak_wood stripped_mangrove_wood oak_wood spruce_wood birch_wood jungle_wood acacia_wood cherry_wood dark_oak_wood mangrove_wood mangrove_roots oak_leaves spruce_leaves birch_leaves jungle_leaves acacia_leaves cherry_leaves dark_oak_leaves mangrove_leaves bookshelf tnt short_grass fern dead_bush sunflower lilac rose_bush peony tall_grass large_fern dandelion poppy blue_orchid allium azure_bluet red_tulip orange_tulip white_tulip pink_tulip oxeye_daisy cornflower lily_of_the_valley torchflower pitcher_plant wither_rose pink_petals white_wool orange_wool magenta_wool light_blue_wool yellow_wool lime_wool pink_wool gray_wool light_gray_wool cyan_wool purple_wool blue_wool brown_wool green_wool red_wool black_wool vine coal_block hay_block target white_carpet orange_carpet magenta_carpet light_blue_carpet yellow_carpet lime_carpet pink_carpet gray_carpet light_gray_carpet cyan_carpet purple_carpet blue_carpet brown_carpet green_carpet red_carpet black_carpet dried_kelp_block bamboo scaffolding lectern composter sweet_berry_bush beehive bee_nest azalea_leaves flowering_azalea_leaves cave_vines cave_vines_plant spore_blossom azalea flowering_azalea big_dripleaf big_dripleaf_stem small_dripleaf hanging_roots glow_lichen').split(' '));
const FALLING_BLOCKS = /^(sand|red_sand|gravel|anvil|chipped_anvil|damaged_anvil|dragon_egg|[a-z_]+_concrete_powder)$/;
// FireBlock.canBurn: ignite odds above zero and not waterlogged
const canBurn = (state) => FLAMMABLE.has(getBlock(state)?.name) && getStateProperties(state).waterlogged !== 'true';
// FallingBlock.isFree: air, fire, liquids and replaceable blocks
const isFree = (state) => { const b = getBlock(state); return !b || b.isAir || b.isLiquid || b.name === 'fire' || b.name === 'soul_fire' || b.replaceable === true || /^(short_grass|tall_grass|fern|large_fern|dead_bush|vine|glow_lichen|snow|water|lava|light|structure_void|seagrass|tall_seagrass|hanging_roots|crimson_roots|warped_roots|nether_sprouts)$/.test(b.name); };
const sturdy = (state, face) => { try { return blockFaceSupports(state, face); } catch { return !!getBlock(state)?.collisionFull; } };
const occludesSturdy = (state, face) => !!getBlock(state)?.opaque && sturdy(state, face);

function belowParticle(system, type, x, y, z, data) { particle766Or(system, type, x + rand(), y - 0.05, z + rand(), 0, 0, 0, data); }
function particle766Or(system, type, x, y, z, mx, my, mz, data) {
  if (NATIVE_766_PARTICLES.has(type)) return particle766(system, type, x, y, z, mx, my, mz, data);
  return system.nativeParticle(type, x, y, z, mx, my, mz, data);
}

// The ticks the shared randomDisplayTick does not cover. Returns true when the shared fire handling is replaced.
export function animateTick766(system, x, y, z, state) {
  const b = getBlock(state);
  if (!b) return false;
  const n = b.name, props = getStateProperties(state), world = system.game.world, at = (dx, dy, dz) => world.getState(x + dx, y + dy, z + dz);
  const sound = (name, v, p) => system.game.sound?.play(name, x + 0.5, y + 0.5, z + 0.5, v, p, { category: 'block' });
  if (n === 'fire' || n === 'soul_fire') {
    // BaseFireBlock.animateTick: soul fire always burns its base; normal fire on a non-burning base smokes at burnable sides
    if (Math.floor(rand() * 24) === 0) sound('block.fire.ambient', 1 + rand(), rand() * 0.7 + 0.3);
    const below = at(0, -1, 0);
    if (n === 'soul_fire' || canBurn(below) || sturdy(below, 1)) { for (let i = 0; i < 3; i++) system.smoke(x + rand(), y + rand() * 0.5 + 0.5, z + rand(), 0, 0, 0, 2.5); return true; }
    const side = (dx, dy, dz, fn) => { if (canBurn(at(dx, dy, dz))) for (let i = 0; i < 2; i++) system.smoke(...fn(), 0, 0, 0, 2.5); };
    const k = Math.fround(0.1);
    side(-1, 0, 0, () => [x + rand() * k, y + rand(), z + rand()]);
    side(1, 0, 0, () => [x + 1 - rand() * k, y + rand(), z + rand()]);
    side(0, 0, -1, () => [x + rand(), y + rand(), z + rand() * k]);
    side(0, 0, 1, () => [x + rand(), y + rand(), z + 1 - rand() * k]);
    side(0, 1, 0, () => [x + rand(), y + 1 - rand() * k, z + rand()]);
    return true;
  }
  if (n === 'brewing_stand') system.smoke(x + 0.4 + rand() * 0.2, y + 0.7 + rand() * 0.3, z + 0.4 + rand() * 0.2, 0, 0, 0);
  else if (n === 'suspicious_sand' || n === 'suspicious_gravel' || FALLING_BLOCKS.test(n)) {
    if (Math.floor(rand() * 16) === 0 && isFree(at(0, -1, 0))) belowParticle(system, 'falling_dust', x, y, z, { blockState: state });
  } else if (n === 'bubble_column') {
    if (props.drag === 'true') {
      system.nativeParticle('current_down', x + 0.5, y + 0.8, z);
      if (Math.floor(rand() * 200) === 0) system.game.sound?.play('block.bubble_column.whirlpool_ambient', x, y, z, 0.2 + rand() * 0.2, 0.9 + rand() * 0.15, { category: 'block' });
    } else {
      system.nativeParticle('bubble_column_up', x + 0.5, y, z + 0.5, 0, 0.04, 0);
      system.nativeParticle('bubble_column_up', x + rand(), y + rand(), z + rand(), 0, 0.04, 0);
      if (Math.floor(rand() * 200) === 0) system.game.sound?.play('block.bubble_column.upwards_ambient', x, y, z, 0.2 + rand() * 0.2, 0.9 + rand() * 0.15, { category: 'block' });
    }
  } else if (n === 'cherry_leaves') {
    // CherryLeavesBlock (1.19.4): after the leaves drip, one tick in fifteen a dripping petal under a bottom that is not
    // occluding and sturdy
    if (Math.floor(rand() * 15) === 0 && !occludesSturdy(at(0, -1, 0), 1)) belowParticle(system, 'dripping_cherry_leaves', x, y, z);
  } else if (n === 'end_gateway') {
    // TheEndGatewayBlockEntity.getParticleAmount: one portal particle per visible face
    let faces = 0;
    for (const d of DIRS) { const nb = getBlock(at(...d)); if (!(nb && nb.opaque) && nb?.name !== 'end_gateway') faces++; }
    for (let i = 0; i < faces; i++) {
      let px = x + rand(), py = y + rand(), pz = z + rand(), vx = (rand() - 0.5) * 0.5, vy = (rand() - 0.5) * 0.5, vz = (rand() - 0.5) * 0.5;
      const j = Math.floor(rand() * 2) * 2 - 1;
      if (rand() < 0.5) { pz = z + 0.5 + 0.25 * j; vz = rand() * 2 * j; } else { px = x + 0.5 + 0.25 * j; vx = rand() * 2 * j; }
      system.portal(px, py, pz, vx, vy, vz);
    }
  } else if (n === 'end_portal') system.smoke(x + rand(), y + 0.8, z + rand(), 0, 0, 0);
  else if (n === 'end_rod') {
    const d = DIRS[FACING[props.facing] ?? 1], k = Math.fround(0.1), bx = x + 0.55 - rand() * k, by = y + 0.55 - rand() * k, bz = z + 0.55 - rand() * k, off = Math.fround(0.4) - (rand() + rand()) * Math.fround(0.4);
    if (Math.floor(rand() * 5) === 0) system.nativeParticle('end_rod', bx + d[0] * off, by + d[1] * off, bz + d[2] * off, gauss() * 0.005, gauss() * 0.005, gauss() * 0.005);
  } else if (n === 'ender_chest') {
    for (let i = 0; i < 3; i++) {
      const j = Math.floor(rand() * 2) * 2 - 1, k = Math.floor(rand() * 2) * 2 - 1;
      system.portal(x + 0.5 + 0.25 * j, y + rand(), z + 0.5 + 0.25 * k, rand() * j, (rand() - 0.5) * 0.125, rand() * k);
    }
  } else if (n === 'lever') {
    // LeverBlock.makeParticle(state, level, pos, 0.5): REDSTONE dust of scale 0.5 at the lever's tip
    if (props.powered === 'true' && rand() < 0.25) {
      const f = DIRS[FACING[props.facing] ?? 2], opposite = [-f[0], -f[1], -f[2]], connected = props.face === 'ceiling' ? [0, 1, 0] : props.face === 'floor' ? [0, -1, 0] : opposite;
      nativeDust(system, x + 0.5 + 0.1 * opposite[0] + 0.2 * connected[0], y + 0.5 + 0.1 * opposite[1] + 0.2 * connected[1], z + 0.5 + 0.1 * opposite[2] + 0.2 * connected[2], 0, 0, 0, 1, 0, 0, 0.5);
    }
  } else if (n === 'lightning_rod') {
    // only the topmost block (WORLD_SURFACE heightmap - 1) during a thunderstorm, on a game-time ramp
    if (!world.hasSky || !(world.thunderStrength > 0.9) || Math.floor(rand() * 200) > (Number(world.worldAge) || 0) % 200) return false;
    for (let yy = y + 1; yy < world.maxY; yy++) if (!getBlock(world.getState(x, yy, z))?.isAir) return false;
    const axis = { down: 1, up: 1, north: 2, south: 2, west: 0, east: 0 }[props.facing] ?? 1;
    for (let c = uniformInt(1, 2), i = 0; i < c; i++) {
      const pos = [x, y, z].map((v, a) => v + 0.5 + between(-1, 1) * (a === axis ? 0.5 : 0.125)), vel = [0, 1, 2].map((a) => (a === axis ? between(-1, 1) : 0));
      system.nativeParticle('electric_spark', ...pos, ...vel);
    }
  } else if (n === 'repeater') {
    if (props.powered !== 'true') return false;
    const d = DIRS[FACING[props.facing] ?? 2];
    let f = -5;
    if (rand() < 0.5) f = Number(props.delay || 1) * 2 - 1;
    f /= 16;
    nativeDust(system, x + 0.5 + (rand() - 0.5) * 0.2 + f * d[0], y + 0.4 + (rand() - 0.5) * 0.2, z + 0.5 + (rand() - 0.5) * 0.2 + f * d[2], 0, 0, 0);
  } else if (n === 'respawn_anchor') {
    if (Number(props.charges || 0) === 0) return false;
    if (Math.floor(rand() * 100) === 0) sound('block.respawn_anchor.ambient', 1, 1);
    system.nativeParticle('reverse_portal', x + 0.5 + (0.5 - rand()), y + 1, z + 0.5 + (0.5 - rand()), 0, rand() * 0.04, 0);
  } else if (n === 'wet_sponge') {
    const dir = Math.floor(rand() * 6);
    if (dir === 1) return false;
    const d = DIRS[dir];
    if (b.opaque && sturdy(at(...d), dir ^ 1)) return false;
    let px = x, py = y, pz = z;
    if (dir === 0) { py -= 0.05; px += rand(); pz += rand(); }
    else {
      py += rand() * 0.8;
      if (d[0]) { pz += rand(); px += dir === 5 ? 1.1 : 0.05; } else { px += rand(); pz += dir === 3 ? 1.1 : 0.05; }
    }
    drip(system, 'dripping_water', px, py, pz);
  } else if (n === 'wither_rose') {
    // the shape centre includes the flower's random XZ offset
    const box = jarSelectionBox(state, x, y, z), off = nativeModelOffset(n, x, y, z) || [0, 0, 0];
    const cx = box ? (box[0] + box[3]) / 2 : 0.5 + off[0], cz = box ? (box[2] + box[5]) / 2 : 0.5 + off[2];
    for (let i = 0; i < 3; i++) if (rand() < 0.5) system.smoke(x + cx + rand() / 5, y + (0.5 - rand()), z + cz + rand() / 5, 0, 0, 0);
  }
  return false;
}

// ClientLevel.doAnimateTick fluid part: FluidState.animateTick (water: ambient sound when flowing, else
// underwater particles one tick in ten) and trySpawnDripParticles under a fluid one tick in ten
const IMPERMEABLE = /^(glass|tinted_glass|[a-z_]+_stained_glass)$/;
export function fluidTick766(system, x, y, z, state) {
  const fluid = getFluidState(state);
  if (!fluid) return;
  const world = system.game.world, b = getBlock(state), level = Number(getStateProperties(state).level || 0);
  if (!fluid.isLava) {
    if (b.isLiquid && level > 0 && level < 8) { if (Math.floor(rand() * 64) === 0) system.game.sound?.play('block.water.ambient', x + 0.5, y + 0.5, z + 0.5, rand() * 0.25 + 0.75, rand() + 0.5, { category: 'block' }); }
    else if (Math.floor(rand() * 10) === 0) system.nativeParticle('underwater', x + rand(), y + rand(), z + rand());
  }
  if (Math.floor(rand() * 10) !== 0) return;
  const type = fluid.isLava ? 'dripping_lava' : 'dripping_water', downSolid = sturdy(state, 0), below = world.getState(x, y - 1, z);
  if (getFluidState(below)) return;
  const boxes = staticCollisionBoxes(below), maxY = boxes.length ? Math.max(...boxes.map((v) => v[4])) : -Infinity;
  const inShape = (py) => { const x0 = Math.min(...boxes.map((v) => v[0])), x1 = Math.max(...boxes.map((v) => v[3])), z0 = Math.min(...boxes.map((v) => v[2])), z1 = Math.max(...boxes.map((v) => v[5])); drip(system, type, x + x0 + rand() * (x1 - x0), py, z + z0 + rand() * (z1 - z0)); };
  if (maxY < 1) { if (downSolid) drip(system, type, x + rand(), y - 1 + 1 - 0.05, z + rand()); return; }
  if (IMPERMEABLE.test(getBlock(below)?.name)) return;
  const minY = Math.min(...boxes.map((v) => v[1]));
  if (minY > 0) { inShape(y - 1 + minY - 0.05); return; }
  const under = world.getState(x, y - 2, z), ub = staticCollisionBoxes(under), uMax = ub.length ? Math.max(...ub.map((v) => v[4])) : -Infinity;
  if (uMax < 1 && !getFluidState(under)) inShape(y - 1 - 0.05);
}

// LeavesBlock.animateTick (1.20.6): in rain, one tick in fifteen, under a bottom not occluding and sturdy
export function leavesDrip766(system, x, y, z) {
  const world = system.game.world;
  if (!world.isRainingAt(x, y + 1, z) || Math.floor(rand() * 15) !== 1) return;
  if (occludesSturdy(world.getState(x, y - 1, z), 1)) return;
  drip(system, 'dripping_water', x + rand(), y - 0.05, z + rand());
}

// ---------------------------------------------------------------- LevelRenderer.levelEvent

// ParticleUtils.spawnParticles
function spawnParticles(system, type, x, y, z, count, xzSpread, ySpread, allowInAir) {
  const world = system.game.world;
  for (let i = 0; i < count; i++) {
    const vx = gauss() * 0.02, vy = gauss() * 0.02, vz = gauss() * 0.02, o = 0.5 - xzSpread;
    const px = x + o + rand() * xzSpread * 2, py = y + rand() * ySpread, pz = z + o + rand() * xzSpread * 2;
    if (!allowInAir && getBlock(world.getState(Math.floor(px), Math.floor(py) - 1, Math.floor(pz)))?.isAir) continue;
    particle766Or(system, type, px, py, pz, vx, vy, vz);
  }
}
// ParticleUtils.spawnParticleOnFace / spawnParticlesOnBlockFaces
function onFace(system, type, x, y, z, d, speed, distance, data) {
  const px = x + 0.5 + (d[0] === 0 ? between(-0.5, 0.5) : d[0] * distance), py = y + 0.5 + (d[1] === 0 ? between(-0.5, 0.5) : d[1] * distance), pz = z + 0.5 + (d[2] === 0 ? between(-0.5, 0.5) : d[2] * distance);
  particle766Or(system, type, px, py, pz, d[0] === 0 ? speed[0] : 0, d[1] === 0 ? speed[1] : 0, d[2] === 0 ? speed[2] : 0, data);
}
const sound = (system, name, x, y, z, volume, pitch, category = 'block') => system.game.sound?.play(name, x + 0.5, y + 0.5, z + 0.5, volume, pitch, { category });
const varied = () => (rand() - rand()) * 0.2 + 1;

export function worldEvent766(system, packet) {
  const HANDLED = [2004, 2005, 2008, 1500, 1501, 1502, 1503, 2006, 2009]; // the 1.16.5 LevelRenderer cases
  if (!HANDLED.includes(packet.effectId)) return false;
  const { x, y, z } = packet.location, data = packet.data, world = system.game.world, state = world.getState(x, y, z), b = getBlock(state);
  switch (packet.effectId) {
    case 2010: { // shootParticles(WHITE_SMOKE)
      const d = DIRS[((data % 6) + 6) % 6], cx = x + d[0] * 0.6 + 0.5, cy = y + d[1] * 0.6 + 0.5, cz = z + d[2] * 0.6 + 0.5;
      for (let i = 0; i < 10; i++) {
        const s = rand() * 0.2 + 0.01;
        particle766(system, 'white_smoke', cx + d[0] * 0.01 + (rand() - 0.5) * d[2] * 0.5, cy + d[1] * 0.01 + (rand() - 0.5) * d[1] * 0.5, cz + d[2] * 0.01 + (rand() - 0.5) * d[0] * 0.5, d[0] * s + gauss() * 0.01, d[1] * s + gauss() * 0.01, d[2] * s + gauss() * 0.01);
      }
      return true;
    }
    case 2004: // spawner spawn: smoke and flame at the same point
      for (let i = 0; i < 20; i++) { const px = x + 0.5 + (rand() - 0.5) * 2, py = y + 0.5 + (rand() - 0.5) * 2, pz = z + 0.5 + (rand() - 0.5) * 2; system.smoke(px, py, pz, 0, 0, 0); system.flame(px, py, pz); }
      return true;
    case 3011: case 3012: case 3021: { // TrialSpawner.addSpawnParticles
      if (packet.effectId === 3012) sound(system, 'block.trial_spawner.spawn_mob', x, y, z, 1, varied());
      if (packet.effectId === 3021) sound(system, 'block.trial_spawner.spawn_item', x, y, z, 1, varied());
      const flame = data === 1 ? 'soul_fire_flame' : 'flame';
      for (let i = 0; i < 20; i++) { const px = x + 0.5 + (rand() - 0.5) * 2, py = y + 0.5 + (rand() - 0.5) * 2, pz = z + 0.5 + (rand() - 0.5) * 2; system.smoke(px, py, pz, 0, 0, 0); if (flame === 'flame') system.flame(px, py, pz); else system.nativeParticle(flame, px, py, pz); }
      return true;
    }
    case 3013: case 3019: case 3020: { // TrialSpawner.addDetectPlayerParticles (and addBecomeOminousParticles)
      sound(system, packet.effectId === 3020 ? 'block.trial_spawner.charge_activate' : 'block.trial_spawner.detect_player', x, y, z, packet.effectId === 3020 && data === 0 ? 0.3 : 1, varied());
      const type = packet.effectId === 3013 ? 'trial_spawner_detection' : 'trial_spawner_detection_ominous', players = packet.effectId === 3020 ? 0 : data;
      for (let i = 0; i < 30 + Math.min(players, 10) * 5; i++) particle766(system, type, x + 0.5 + (2 * rand() - 1) * 0.65, y + 0.1 + rand() * 0.8, z + 0.5 + (2 * rand() - 1) * 0.65);
      if (packet.effectId === 3020) for (let i = 0; i < 20; i++) {
        const px = x + 0.5 + (rand() - 0.5) * 2, py = y + 0.5 + (rand() - 0.5) * 2, pz = z + 0.5 + (rand() - 0.5) * 2, v = [gauss() * 0.02, gauss() * 0.02, gauss() * 0.02];
        particle766(system, 'trial_omen', px, py, pz, ...v); system.nativeParticle('soul_fire_flame', px, py, pz, ...v);
      }
      return true;
    }
    case 3014: case 3017: { // TrialSpawner.addEjectItemParticles
      if (packet.effectId === 3014) sound(system, 'block.trial_spawner.eject_item', x, y, z, 1, varied());
      for (let i = 0; i < 20; i++) {
        const px = x + 0.4 + rand() * 0.2, py = y + 0.4 + rand() * 0.2, pz = z + 0.4 + rand() * 0.2, v = [gauss() * 0.02, gauss() * 0.02, gauss() * 0.02];
        system.nativeParticle('small_flame', px, py, pz, v[0], v[1], v[2] * 0.25); system.smoke(px, py, pz, ...v);
      }
      return true;
    }
    case 3015: case 3016: { // VaultBlockEntity.Client.emitActivationParticles / emitDeactivationParticles
      const flame = data === 0 ? 'small_flame' : 'soul_fire_flame';
      for (let i = 0; i < 20; i++) {
        if (packet.effectId === 3015) { const px = x + between(0.1, 0.9), py = y + between(0.25, 0.75), pz = z + between(0.1, 0.9); system.smoke(px, py, pz, 0, 0, 0); system.nativeParticle(flame, px, py, pz); }
        else system.nativeParticle(flame, x + between(0.4, 0.6), y + between(0.4, 0.6), z + between(0.4, 0.6), gauss() * 0.02, gauss() * 0.02, gauss() * 0.02);
      }
      sound(system, packet.effectId === 3015 ? 'block.vault.activate' : 'block.vault.deactivate', x, y, z, 1, varied());
      return true;
    }
    case 3018: // cobweb placed by a weaving death
      for (let i = 0; i < 10; i++) system.poof(x + rand(), y + rand(), z + rand(), gauss() * 0.02, gauss() * 0.02, gauss() * 0.02);
      sound(system, 'block.cobweb.place', x, y, z, 1, varied());
      return true;
    case 1505: case 2005: { // BoneMealItem.addGrowthParticles (1.19.4): water and solid-render blocks spread wide
      let count = data || 15, py = y, xz = 0.5, ySpread;
      if (!b || b.isAir) return true;
      if (b.name === 'water') { count *= 3; ySpread = 1; xz = 3; }
      else if (b.opaque && b.collisionFull) { py = y + 1; count *= 3; xz = 3; ySpread = 1; }
      else { const box = jarSelectionBox(state, 0, 0, 0); ySpread = box ? box[4] : 1; }
      particle766Or(system, 'happy_villager', x + 0.5, py + 0.5, z + 0.5, 0, 0, 0);
      spawnParticles(system, 'happy_villager', x, py, z, count, xz, ySpread, false);
      if (packet.effectId === 1505) sound(system, 'item.bone_meal.use', x, y, z, 1, 1);
      return true;
    }
    case 2011: case 2012: { // ParticleUtils.spawnParticleInBlock(HAPPY_VILLAGER)
      const box = jarSelectionBox(state, 0, 0, 0);
      spawnParticles(system, 'happy_villager', x, y, z, data, 0.5, b?.isAir ? 1 : box ? box[4] : 1, true);
      return true;
    }
    case 3009: // sniffer egg crack
      for (const d of DIRS) for (let c = uniformInt(3, 6), i = 0; i < c; i++) onFace(system, 'egg_crack', x, y, z, d, [between(-0.5, 0.5), between(-0.5, 0.5), between(-0.5, 0.5)], 0.55);
      return true;
    case 2013: { // ParticleUtils.spawnSmashAttackParticles (mace)
      const cx = x + 0.5, cy = y + 1, cz = z + 0.5, opt = { blockState: state };
      for (let i = 0; i < data / 3; i++) particle766(system, 'dust_pillar', cx + gauss() / 2, cy, cz + gauss() / 2, gauss() * Math.fround(0.2), gauss() * Math.fround(0.2), gauss() * Math.fround(0.2), opt);
      for (let i = 0; i < data / 1.5; i++) particle766(system, 'dust_pillar', cx + 3.5 * Math.cos(i) + gauss() / 2, cy, cz + 3.5 * Math.sin(i) + gauss() / 2, gauss() * Math.fround(0.05), gauss() * Math.fround(0.05), gauss() * Math.fround(0.05), opt);
      return true;
    }
    case 3006: { // sculk charge spread
      const charge = data >> 6;
      if (charge > 0) {
        if (rand() < 0.3 + charge * 0.1) sound(system, 'block.sculk.charge', x, y, z, 0.15 + 0.02 * charge * charge * rand(), 0.4 + 0.3 * charge * rand());
        const faces = data & 0x3f, speed = () => [between(-0.005, 0.005), between(-0.005, 0.005), between(-0.005, 0.005)];
        DIRS.forEach((d, i) => {
          if (faces !== 0 && !(faces & (1 << i))) return;
          const roll = faces === 0 ? (i === 0 ? Math.PI : 0) : (i === 1 ? Math.PI : 0), distance = faces === 0 ? (d[1] ? 0.65 : 0.57) : 0.35;
          for (let c = uniformInt(0, charge), j = 0; j < c; j++) onFace(system, 'sculk_charge', x, y, z, d, speed(), distance, { rotation: roll });
        });
      } else {
        sound(system, 'block.sculk.charge', x, y, z, 1, 1);
        const full = !!b?.collisionFull, count = full ? 40 : 20, spread = full ? 0.45 : 0.25;
        for (let i = 0; i < count; i++) {
          const a = 2 * rand() - 1, c = 2 * rand() - 1, e = 2 * rand() - 1;
          particle766(system, 'sculk_charge_pop', x + 0.5 + a * spread, y + 0.5 + c * spread, z + 0.5 + e * spread, a * Math.fround(0.07), c * Math.fround(0.07), e * Math.fround(0.07));
        }
      }
      return true;
    }
    case 2008: system.largeExplode(x + 0.5, y + 0.5, z + 0.5, 1); return true;
    case 1500: { // ComposterBlock.handleFill (sound in the sound handler)
      const box = jarSelectionBox(state, 0, 0, 0), h = (box ? box[4] : 0.125) + 0.03125;
      for (let i = 0; i < 10; i++) particle766(system, 'composter', x + Math.fround(0.13125) + Math.fround(0.7375) * rand(), y + h + rand() * (1 - h), z + Math.fround(0.13125) + Math.fround(0.7375) * rand(), gauss() * 0.02, gauss() * 0.02, gauss() * 0.02);
      return true;
    }
    case 1504: { // PointedDripstoneBlock.spawnDripParticle: the fluid two blocks above the stalactite root
      if (b?.name !== 'pointed_dripstone') return true;
      let root = y + 1;
      while (getBlock(world.getState(x, root, z))?.name === 'pointed_dripstone' && getStateProperties(world.getState(x, root, z)).vertical_direction === 'down') root++;
      const above = getBlock(world.getState(x, root + 1, z)), lava = !!above?.isLava || above?.name === 'lava';
      const off = nativeModelOffset('pointed_dripstone', x, y, z) || [0, 0, 0];
      system.nativeParticle(lava ? 'dripping_dripstone_lava' : 'dripping_dripstone_water', x + 0.5 + off[0], (y + 1) - Math.fround(0.6875) - 0.0625, z + 0.5 + off[2]);
      return true;
    }
    case 1501: for (let i = 0; i < 8; i++) system.smoke(x + rand(), y + 1.2, z + rand(), 0, 0, 0, 2.5); return true;
    case 1502: for (let i = 0; i < 5; i++) system.smoke(x + rand() * 0.6 + 0.2, y + rand() * 0.6 + 0.2, z + rand() * 0.6 + 0.2, 0, 0, 0); return true;
    case 1503: for (let i = 0; i < 16; i++) system.smoke(x + (5 + rand() * 6) / 16, y + 0.8125, z + (5 + rand() * 6) / 16, 0, 0, 0); return true;
    case 2006: // dragon breath cloud (sound in the sound handler)
      for (let i = 0; i < 200; i++) {
        const dist = rand() * 4, a = rand() * Math.PI * 2, vx = Math.cos(a) * dist, vy = 0.01 + rand() * 0.5, vz = Math.sin(a) * dist;
        const p = system.nativeParticle('dragon_breath', x + vx * 0.1, y + 0.3, z + vz * 0.1, vx, vy, vz);
        if (p) { p.mx *= dist; p.my = (p.my - 0.1) * dist + 0.1; p.mz *= dist; } // Particle.setPower
      }
      return true;
    case 2009: for (let i = 0; i < 8; i++) { const s = system.smoke(x + rand(), y + 1.2, z + rand(), 0, 0, 0, 2.5); if (s) { s.sprite = 'cloud'; s.r = s.g = s.b = 1 - rand() * 0.3; } } return true;
  }
  return false;
}
