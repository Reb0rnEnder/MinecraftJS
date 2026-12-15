import { vehicleRideOffset, riderRideOffset } from './ride-offsets.js';
import { tickProjectile766, OBJECT_NAMES } from './projectile-physics.js';
import {playPickupSound} from '../audio/client-sound-triggers.js';
import { tickDroppedItem } from './dropped-item.js';
import{pickupVisual,pickupPosition,tickPickupVisuals}from'./item-pickup.js';
import {isSquid,initSquid,tickSquid,squidInWater} from './squid-animation.js';
import {detachRemovedEntities} from './riding-lifecycle.js';
import {placeLeashKnot} from './leash-knot.js';
import { tickFallingBlock } from './falling-block.js';
import { tickEntityEffects, tickDragonDeath, isDragon } from '../render/entity-effects.js';
// Client-side entity tracking (positions, interpolation, metadata, animation state).
import { simplify } from '../net/nbt.js';
import { blocks } from '../world/blocks.js';
import { tickWolfShake, wolfShakeEvent } from './wolf-shake.js';
import { biomeRainType } from '../world/biomes.js';
import { mcSin, mcCos } from './physics.js';

// EntityAnimal subclasses by entity type id (pig, sheep, cow, chicken, wolf, mooshroom, ocelot, horses, rabbit, polar
// bear, llamas, parrot)
// Random.nextGaussian (Box-Muller)
function gauss() { let u = 0; while (u === 0) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); }

const ANIMALS = new Set([90, 91, 92, 93, 95, 96, 98, 100, 101, 102, 103, 105, 28, 29, 31, 32]);

const MOB_SIZES = {
  50: [0.6, 1.8, 1.62], 51: [0.6, 1.95, 1.74], 52: [1.4, 0.9, 0.65], 53: [3.6, 10.8, 10.44], 54: [0.6, 1.95, 1.74], 55: [0.51, 0.51, 0.31],
  56: [4, 4, 2.6], 57: [0.6, 1.95, 1.74], 58: [0.6, 2.9, 2.55], 59: [0.7, 0.5, 0.45], 60: [0.4, 0.3, 0.1], 61: [0.6, 1.8, 1.62],
  62: [0.51, 0.51, 0.31], 63: [16, 8, 6.8], 64: [0.9, 3.5, 3.15], 65: [0.5, 0.9, 0.81], 66: [0.6, 1.95, 1.62], 67: [0.4, 0.3, 0.1],
  68: [0.85, 0.85, 0.425], 90: [0.9, 0.9, 0.765], 91: [0.9, 1.3, 1.105], 92: [0.9, 1.3, 1.105], 93: [0.4, 0.7, 0.595],
  94: [0.95, 0.95, 0.475], 95: [0.6, 0.8, 0.68], 96: [0.9, 1.3, 1.105], 97: [0.7, 1.9, 1.7], 98: [0.6, 0.7, 0.595],
  99: [1.4, 2.9, 2.465], 100: [1.4, 1.6, 1.36], 101: [0.6, 0.7, 0.595], 120: [0.6, 1.95, 1.62],
};
// 1.9+ mobs by registry id (setSize): wither skeleton, illagers, vex, shulker (eye 0.5), polar bear, llama, parrot
const MOB_SIZES_BY_ID = {
  5: [0.7, 2.4, 2.04], 34: [0.6, 1.95, 1.62], 35: [0.4, 0.8, 0.68], 36: [0.6, 1.95, 1.62], 37: [0.6, 1.95, 1.62],
  69: [1, 1, 0.5], 102: [1.3, 1.4, 1.19], 103: [0.9, 1.87, 1.59], 105: [0.5, 0.9, 0.77],
};

// EntityShulker's box: 1 x 1 at its position, grown towards the opening by 0.5 - sin((0.5 + peek) * PI) * 0.5
// (attach face: 0 down .. 5 east; the shell opens away from it). Returns [minX, minY, minZ, maxX, maxY, maxZ].
export function shulkerBox(e, peek = e.peek || 0) {
  const d = 0.5 - Math.sin((0.5 + peek) * Math.PI) * 0.5;
  const b = [e.x - 0.5, e.y, e.z - 0.5, e.x + 0.5, e.y + 1, e.z + 0.5];
  switch (e.attachFace || 0) {
    case 0: b[4] += d; break;
    case 1: b[1] -= d; break;
    case 2: b[5] += d; break;
    case 3: b[2] -= d; break;
    case 4: b[3] += d; break;
    case 5: b[0] -= d; break;
    default: break;
  }
  return b;
}
// the direction a shulker's growing box pushes things (EntityShulker.onUpdate, MoverType.SHULKER)
const SHULKER_PUSH = [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0]];

const MOB_NAMES = {
  50: 'Creeper', 51: 'Skeleton', 52: 'Spider', 53: 'Giant', 54: 'Zombie', 55: 'Slime', 56: 'Ghast', 57: 'PigZombie', 58: 'Enderman',
  59: 'CaveSpider', 60: 'Silverfish', 61: 'Blaze', 62: 'LavaSlime', 63: 'EnderDragon', 64: 'WitherBoss', 65: 'Bat', 66: 'Witch',
  67: 'Endermite', 68: 'Guardian', 90: 'Pig', 91: 'Sheep', 92: 'Cow', 93: 'Chicken', 94: 'Squid', 95: 'Wolf', 96: 'MushroomCow',
  97: 'SnowMan', 98: 'Ozelot', 99: 'VillagerGolem', 100: 'EntityHorse', 101: 'Rabbit', 120: 'Villager',
};
// 1.11 split some mobs into their own types: the family our models draw, plus the variant
// (horse kind: 0 horse, 1 donkey, 2 mule, 3 zombie, 4 skeleton)
const MOB_FAMILY = {
  4: [68, { elder: true }], 5: [51, { wither: true }], 6: [51, { stray: true }], 23: [54, { husk: true }],
  27: [54, { villagerZombie: true }], 28: [100, { horseType: 4 }], 29: [100, { horseType: 3 }],
  31: [100, { horseType: 1 }], 32: [100, { horseType: 2 }], 100: [100, { horseType: 0 }],
  // 1.11 / 1.12 mobs keep their own renderers (named like the 1.13 port)
  34: ['evoker', {}], 35: ['vex', {}], 36: ['vindicator', {}], 37: ['illusioner', {}],
  102: ['polar_bear', {}], 103: ['llama', {}], 105: ['parrot', {}],
};
const OBJECT_SIZES = {
  1: [1.375, 0.5625], 2: [0.25, 0.25], // EntityBoat 1.9+ 10: [0.98, 0.7], 50: [0.98, 0.98], 51: [2, 2], 60: [0.5, 0.5], 61: [0.25, 0.25], 62: [0.25, 0.25],
  63: [1, 1], 64: [0.3125, 0.3125], 65: [0.25, 0.25], 66: [0.3125, 0.3125], 70: [0.98, 0.98], 71: [0.5, 0.5], 72: [0.25, 0.25],
  73: [0.25, 0.25], 75: [0.25, 0.25], 76: [0.25, 0.25], 77: [0.375, 0.5], 78: [0.5, 1.975], 90: [0.25, 0.25],
  67: [0.3125, 0.3125], 68: [0.25, 0.25], 79: [0.5, 0.8], 91: [0.5, 0.5], 93: [1, 1],
};

const wrap = (a) => { a %= 360; if (a >= 180) a -= 360; if (a < -180) a += 360; return a; };

// EntityHanging.updateBoundingBox: hanging block centre pushed 0.46875 towards the wall, shifted half a
// block for even sizes, 1 pixel thick. facing: horizontal index (0 south, 1 west, 2 north, 3 east).
export function hangingBox(hx, hy, hz, facing, wPx, hPx) {
  const front = [[0, 1], [-1, 0], [0, -1], [1, 0]][facing] || [0, 1];
  const ccw = [[1, 0], [0, 1], [-1, 0], [0, -1]][facing] || [1, 0];
  const off = (px) => (px % 32 === 0 ? 0.5 : 0);
  const cx = hx + 0.5 - front[0] * 0.46875 + off(wPx) * ccw[0];
  const cy = hy + 0.5 + off(hPx);
  const cz = hz + 0.5 - front[1] * 0.46875 + off(wPx) * ccw[1];
  const alongZ = front[0] === 0; // facing north/south: the picture spans X
  const hx2 = (alongZ ? wPx : 1) / 32, hy2 = hPx / 32, hz2 = (alongZ ? 1 : wPx) / 32;
  return [cx - hx2, cy - hy2, cz - hz2, cx + hx2, cy + hy2, cz + hz2];
}

export class EntityManager {
  constructor(game) {
    this.game = game;
    this.map = new Map();this.pickups=[];this.nextPickupId=-2147483649;
    this.fishingCast = false;
  }

  clear() {
    for (const e of this.map.values()) {
      this.game.entityRenderer.remove(e);
      if (e.rollSound) e.rollSound.stop();
      if (e.insideSound) e.insideSound.stop();
    }
    for(const e of this.pickups||[])this.game.entityRenderer.remove(e);this.pickups=[];
    this.map.clear();
    if (this.self) { this.game.entityRenderer.remove(this.self); this.self = null; }
  }

  get(id) { return this.map.get(id); }
  all() { return this.pickups?.length?this._allWithPickups():this.map.values(); }
  *_allWithPickups(){yield* this.map.values();yield* this.pickups;}
  count() { return this.map.size; }

  _base(id, x, y, z, yaw = 0, pitch = 0) {
    return {
      id, x, y, z, prevX: x, prevY: y, prevZ: z, lastTickX: x, lastTickY: y, lastTickZ: z,
      // EntityTracker server position, in 1/4096 block (1.9+)
      serverX: Math.round(x * 4096), serverY: Math.round(y * 4096), serverZ: Math.round(z * 4096),
      newX: x, newY: y, newZ: z, newYaw: yaw, newPitch: pitch, inc: 0,
      yaw, pitch, prevYaw: yaw, prevPitch: pitch, headYaw: yaw, prevHeadYaw: yaw, bodyYaw: yaw, prevBodyYaw: yaw,
      limbSwing: 0, limbSwingAmount: 0, prevLimbSwingAmount: 0, swingProgress: 0, prevSwingProgress: 0, swingTicks: 0, swinging: false,
      onGround: false, metadata: {}, equipment: [null, null, null, null, null], ticks: 0, hurtTime: 0, deathTime: 0,
      motionX: 0, motionY: 0, motionZ: 0, pickable: true, width: 0.6, height: 1.8, eyeHeight: 1.62, riding: -1, passenger: -1,
      health: 20, maxHealth: 20, effects: new Map(), dead: false,
    };
  }

  add(e) {
    if(isSquid(e))initSquid(e);
    if(e.kind==='leash')placeLeashKnot(e);
    const old = this.map.get(e.id);
    if (old) this.game.entityRenderer.remove(old);
    this.map.set(e.id, e);
  }

  spawnPlayer(p) {
    const e = this._base(p.entityId, p.x, p.y, p.z, p.yaw, p.pitch);
    e.kind = 'player';
    e.typeName = 'Player';
    e.uuid = p.playerUUID;
    const info = this.game.scoreboard.players ? this.game.scoreboard.players.get(p.playerUUID) : null;
    e.name = info ? info.name : '';
    // the held item arrives as entity equipment (1.9+)
    e.width = 0.6; e.height = 1.8; e.eyeHeight = 1.62;
    e.metadata = p.metadata;
    this._applyMeta(e);
    this.add(e);
  }

  spawnMob(p) {
    const e = this._base(p.entityId, p.x, p.y, p.z, p.yaw, p.pitch);
    e.kind = 'mob';
    e.entityType = p.type; // registry id
    const fam = MOB_FAMILY[p.type];
    e.type = fam ? fam[0] : p.type;
    if (fam) Object.assign(e, fam[1]);
    e.typeName = MOB_NAMES[e.type] || 'Mob';
    e.headYaw = e.prevHeadYaw = p.headPitch; // packet's "headPitch" is the head yaw
    const s = MOB_SIZES_BY_ID[p.type] || MOB_SIZES[e.type] || [0.6, 1.8, 1.62];
    e.width = s[0]; e.height = s[1]; e.eyeHeight = s[2];
    e.motionX = p.velocity.x / 8000; e.motionY = p.velocity.y / 8000; e.motionZ = p.velocity.z / 8000;
    // EntityList id 30: handleSpawnMob creates a real armor stand (ViaRewind sends hologram stands this way)
    if (p.type === 30) { e.kind = 'armorstand'; e.typeName = 'ArmorStand'; e.width = 0.5; e.height = 1.975; e.eyeHeight = 1.975 * 0.85; }
    if (e.elder) { e.width = e.height = 1.9975; }
    e.metadata = p.metadata;
    this._applyMeta(e);
    this.add(e);
  }

  // MobSpawnerBaseLogic.getCachedEntity: the spawner's SpawnData mob, built like a spawned mob but never added to the
  // world (no ticks: ticksExisted stays 0, yaw/pitch 0)
  displayMob(registryId, id) {
    const e = this._base(id, 0, 0, 0, 0, 0);
    e.kind = 'mob';
    e.entityType = registryId;
    const fam = MOB_FAMILY[registryId];
    e.type = fam ? fam[0] : registryId;
    if (fam) Object.assign(e, fam[1]);
    e.typeName = MOB_NAMES[e.type] || 'Mob';
    const s = MOB_SIZES_BY_ID[registryId] || MOB_SIZES[e.type] || [0.6, 1.8, 1.62];
    e.width = s[0]; e.height = s[1]; e.eyeHeight = s[2];
    if (registryId === 30) { e.kind = 'armorstand'; e.typeName = 'ArmorStand'; e.width = 0.5; e.height = 1.975; e.eyeHeight = 1.975 * 0.85; }
    if (e.elder) { e.width = e.height = 1.9975; }
    this._applyMeta(e);
    return e;
  }

  spawnObject(p) {
    const e = this._base(p.entityId, p.x, p.y, p.z, p.yaw, p.pitch);
    e.kind = 'object';
    e.type = p.type;
    e.objectData = p.objectData;
    const s = OBJECT_SIZES[p.type] || [0.5, 0.5];
    e.width = s[0]; e.height = s[1]; e.eyeHeight = s[1] * 0.85;
    // handleSpawnObject: the velocity applies only when the object data is positive
    if (p.velocity && p.objectData > 0) { e.motionX = p.velocity.x / 8000; e.motionY = p.velocity.y / 8000; e.motionZ = p.velocity.z / 8000; }
    switch (p.type) {
      case 1: e.kind = 'boat'; e.typeName = 'Boat'; break;
      case 2: e.kind = 'item'; e.typeName = 'Item'; e.pickable = false; e.hoverStart = Math.random() * Math.PI * 2; break;
      case 10: e.kind = 'minecart'; e.typeName = 'Minecart'; e.cartType = p.objectData; break;
      case 50: e.kind = 'tnt'; e.typeName = 'PrimedTnt'; e.pickable = false; e.fuse = 80; break;
      case 51: e.kind = 'crystal'; e.typeName = 'EnderCrystal'; break;
      case 60: e.kind = 'arrow'; e.typeName = 'Arrow'; e.pickable = false; break;
      case 61: case 62: case 65: case 72: case 73: case 75: case 64: case 63: case 66: case 76:
        e.kind = 'projectile'; e.typeName = 'Projectile'; e.pickable = false; break;
      case 70: {
        e.kind = 'falling'; e.typeName = 'FallingSand'; e.pickable = false;
        const id = p.objectData & 0xfff, meta = (p.objectData >> 12) & 15;
        e.blockState = (id << 4) | meta;
        break;
      }
      case 71: {
        e.kind = 'itemframe'; e.typeName = 'ItemFrame';
        e.facing = p.objectData; // 0 south, 1 west, 2 north, 3 east
        e.x = e.prevX = e.newX = p.x; e.z = e.prevZ = e.newZ = p.z; e.y = e.prevY = e.newY = p.y;
        e.box = hangingBox(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z), e.facing, 12, 12);
        break;
      }
      case 77: e.kind = 'leash'; e.typeName = 'LeashKnot'; break;
      case 78: e.kind = 'armorstand'; e.typeName = 'ArmorStand'; break;
      case 90: e.kind = 'fishhook'; e.typeName = 'Fishing Float'; e.pickable = false; e.owner = p.objectData; break;
      default: e.kind = 'projectile'; break;
    }
    if(e.kind==='projectile'&&p.type===63)e.pickable=true; // Native large fireballs can be punched back.
    e.entityName = OBJECT_NAMES[p.type];
    // handleSpawnObject builds fireballs from the speed as acceleration (normalized to 0.1) and drops the data,
    // so they start without motion
    if ([63, 64, 66, 93].includes(p.type) && p.velocity) {
      const ax = p.velocity.x / 8000, ay = p.velocity.y / 8000, az = p.velocity.z / 8000, len = Math.sqrt(ax * ax + ay * ay + az * az);
      if (len) { e.accelX = ax / len * 0.1; e.accelY = ay / len * 0.1; e.accelZ = az / len * 0.1; }
      e.motionX = e.motionY = e.motionZ = 0;
    }
    this.add(e);
  }

  spawnPainting(p) {
    const e = this._base(p.entityId, p.location.x + 0.5, p.location.y + 0.5, p.location.z + 0.5);
    e.kind = 'painting';
    e.typeName = 'Painting';
    e.title = p.title;
    e.facing = p.direction; // horizontal index: 0 south, 1 west, 2 north, 3 east
    e.blockPos = p.location;
    e.width = 0.5; e.height = 0.5;
    this.add(e);
  }

  spawnXpOrb(p) {
    const e = this._base(p.entityId, p.x, p.y, p.z);
    e.kind = 'xp';
    e.typeName = 'XPOrb';
    e.count = p.count;
    e.pickable = false;
    e.width = 0.5; e.height = 0.5;
    this.add(e);
  }

  spawnLightning(p) {
    const e = this._base(p.entityId, p.x, p.y, p.z);
    e.kind = 'lightning';
    e.pickable = false;
    e.lightningState = 2;
    e.boltVertex = Math.floor(Math.random() * 1e9);
    e.flashes = Math.floor(Math.random() * 3) + 1;
    this.add(e);
  }

  destroy(ids) {
    detachRemovedEntities(this, ids);
    for (const id of ids) {
      const e = this.map.get(id);
      if (!e) continue;
      this.game.entityRenderer.remove(e);
      this.map.delete(id);
      if (e.rollSound) e.rollSound.stop();
      if (e.insideSound) e.insideSound.stop();
      if (e.kind === 'fishhook') this.fishingCast = false;
    }
  }

  setVelocity(p) {
    const e = this.map.get(p.entityId);
    if (!e) return;
    e.motionX = p.velocity.x / 8000; e.motionY = p.velocity.y / 8000; e.motionZ = p.velocity.z / 8000;
  }

  _setTarget(e, x, y, z, yaw, pitch, inc = 3) {
    if (e.kind === 'painting') return;
    if(e.kind==='leash'){placeLeashKnot(e,x,y,z);return;}
    e.newX = x; e.newY = y; e.newZ = z;
    e.newYaw = yaw; e.newPitch = pitch;
    e.inc = inc;
    // EntityBoat.setPositionAndRotationDirect: lerpSteps = 10; EntityMinecart: turnProgress = increments + 2
    if (e.kind === 'boat') e.inc = 10;
    else if (e.kind === 'minecart') e.inc = inc + 2;
    if (e.kind === 'item' || e.kind === 'xp' || e.kind === 'arrow' || e.kind === 'projectile' || e.kind === 'falling' || e.kind === 'tnt') {
      // Entity.setPositionAndRotation2 for non-living entities: setPosition + setRotation at once (the previous-
      // tick position stays, so the frame interpolates into the correction); the next tick still simulates
      e.x = x; e.y = y; e.z = z; e.yaw = yaw; e.pitch = pitch; e.inc = 0;
    } else if (e.kind === 'fishhook') e.inc = 1;
  }

  relMove(p, move, look) {
    const e = this.map.get(p.entityId);
    if (!e) return;
    e.serverX += Math.round(p.dX * 4096);
    e.serverY += Math.round(p.dY * 4096);
    e.serverZ += Math.round(p.dZ * 4096);
    if (e.controlled) return; // NetHandlerPlayClient: !entity.canPassengerSteer()
    const yaw = look ? p.yaw : (e.inc > 0 ? e.newYaw : e.yaw);
    const pitch = look ? p.pitch : (e.inc > 0 ? e.newPitch : e.pitch);
    this._setTarget(e, e.serverX / 4096, e.serverY / 4096, e.serverZ / 4096, yaw, pitch);
    e.onGround = p.onGround;
  }

  look(p) {
    const e = this.map.get(p.entityId);
    if (!e || e.controlled) return;
    this._setTarget(e, e.inc > 0 ? e.newX : e.x, e.inc > 0 ? e.newY : e.y, e.inc > 0 ? e.newZ : e.z, p.yaw, p.pitch);
    e.onGround = p.onGround;
  }

  teleport(p) {
    const e = this.map.get(p.entityId);
    if (!e) return;
    e.serverX = Math.round(p.x * 4096); e.serverY = Math.round(p.y * 4096); e.serverZ = Math.round(p.z * 4096);
    if (e.controlled) return;
    // handleEntityTeleport (1.9+): close to the current position only the rotation changes
    if (Math.abs(e.x - p.x) < 0.03125 && Math.abs(e.y - p.y) < 0.015625 && Math.abs(e.z - p.z) < 0.03125) this._setTarget(e, e.x, e.y, e.z, p.yaw, p.pitch);
    else this._setTarget(e, p.x, p.y, p.z, p.yaw, p.pitch);
    e.onGround = p.onGround;
  }

  headLook(p) {
    const e = this.map.get(p.entityId);
    if (e && !e.controlled) e.headYaw = p.headYaw;
  }

  // slot: 0 main hand, 1 off hand, 2 feet, 3 legs, 4 chest, 5 head; equipment[] is [held, feet, legs, chest, head]
  setEquipment(id, slot, item) {
    const e = this.map.get(id);
    if (!e) return;
    if (slot === 0) e.equipment[0] = item;
    else if (slot === 1) e.offhand = item;
    else if (slot >= 2 && slot <= 5) e.equipment[slot - 1] = item;
  }

  setMetadata(id, meta) {
    const e = this.map.get(id);
    if (!e) return;
    Object.assign(e.metadata, meta);
    this._applyMeta(e);
  }

  // 1.12 entity metadata indices (Entity 0-5, EntityLivingBase 6-10, EntityLiving 11, then per class)
  _applyMeta(e) {
    const m = e.metadata;
    if (m[0] !== undefined) {
      e.onFire = !!(m[0] & 1);
      e.sneaking = !!(m[0] & 2);
      e.sprinting = !!(m[0] & 8);
      e.invisible = !!(m[0] & 32);
      e.glowing = !!(m[0] & 64);
      e.elytraFlying = !!(m[0] & 128);
    }
    if (m[2] !== undefined) e.customName = m[2];
    if (m[3] !== undefined) e.nameVisible = !!m[3];
    if (m[4] !== undefined) e.silent = !!m[4];
    if (m[5] !== undefined) e.noGravity = !!m[5];
    const living = e.kind === 'mob' || e.kind === 'player' || e.kind === 'armorstand';
    if (living) {
      if (m[6] !== undefined) { e.usingItem = !!(m[6] & 1); e.activeHand = m[6] & 2 ? 1 : 0; }
      if (m[7] !== undefined && e.kind !== 'armorstand') {
        const prev = e.health;
        e.health = m[7];
        if (e.health <= 0 && prev > 0) e.dead = true;
      }
    }
    if (e.kind === 'item' && m[6]) e.item = m[6];
    if (e.kind === 'itemframe') { e.item = m[6] || null; e.rotation = m[7] || 0; }
    if (e.kind === 'armorstand' && m[11] !== undefined) {
      // EntityArmorStand.setSize: small = half size, marker = no box (name tag sits right at its feet + 0.5)
      e.armorFlags = m[11];
      const small = !!(m[11] & 1), marker = !!(m[11] & 16);
      if (marker) { e.width = 0; e.height = 0; } else if (small) { e.width = 0.25; e.height = 0.9875; } else { e.width = 0.5; e.height = 1.975; }
    }
    // EntityPotion.ITEM: the thrown splash / lingering potion stack (its colour and model)
    if (e.kind === 'projectile' && e.type === 73 && m[6]) e.item = m[6];
    if (e.kind === 'projectile' && e.type === 76) {
      if (m[6]) e.item = m[6];
      if (m[7] !== undefined) e.boostedId = m[7]; // EntityFireworkRocket.BOOSTED_ENTITY_ID (elytra boost)
    }
    if (e.kind === 'arrow' && m[6] !== undefined) e.critical = !!(m[6] & 1);
    if (e.kind === 'crystal' && m[6] !== undefined) e.beamTarget = m[6];
    if (e.kind === 'crystal' && m[7] !== undefined) e.showBottom = !!m[7]; // EntityEnderCrystal.SHOW_BOTTOM
    if (e.kind === 'boat') {
      if (m[6] !== undefined) e.timeSinceHit = m[6];
      if (m[7] !== undefined) e.forwardDirection = m[7];
      if (m[8] !== undefined) e.damageTaken = m[8];
      if (m[9] !== undefined) e.boatType = m[9];
      if (m[10] !== undefined) e.paddleLeft = !!m[10];
      if (m[11] !== undefined) e.paddleRight = !!m[11];
    }
    if (e.kind === 'minecart') {
      // EntityMinecart: rolling amplitude / direction and damage drive the hurt wobble
      if (m[6] !== undefined) e.rollingAmplitude = m[6];
      if (m[7] !== undefined) e.rollingDirection = m[7];
      if (m[8] !== undefined) e.cartDamage = m[8];
      if (m[9] !== undefined) e.displayBlock = m[9];
      if (m[10] !== undefined) e.displayOffset = m[10];
      if (m[11] !== undefined) e.customDisplay = !!m[11];
    }
    if (e.kind === 'mob') {
      if (m[11] !== undefined) e.leftHanded = !!(m[11] & 2);
      switch (e.entityType) {
        case 4: case 68: if (m[13] !== undefined && e.guardianTarget !== m[13]) { e.guardianTarget = m[13]; e.guardianBeamTicks = 0; } break;
        case 65: if (m[12] !== undefined) e.hanging = !!(m[12] & 1); break; // bat
        case 69: // EntityShulker: attached face, peek tick, colour
          if (m[12] !== undefined) e.attachFace = m[12];
          if (m[14] !== undefined) e.peekTick = m[14];
          if (m[15] !== undefined) e.shulkerColor = m[15];
          break;
        case 50: if (m[12] !== undefined) e.creeperState = m[12]; if (m[13] !== undefined) e.powered = !!m[13]; break;
        case 51: case 5: case 6: if (m[12] !== undefined) e.armsRaised = !!m[12]; break; // AbstractSkeleton: swinging arms
        case 54: case 23: case 27: case 57: // EntityZombie: 12 child, 14 arms raised (ModelZombie.isArmsRaised)
          if (m[12] !== undefined) e.child = !!m[12];
          if (m[14] !== undefined) e.armsRaised = !!m[14];
          if (e.entityType === 27 && m[16] !== undefined) e.villagerProfession = m[16];
          break;
        case 55: case 62: if (m[12] !== undefined) { e.size = m[12]; e.width = e.height = 0.51000005 * e.size; } break;
        case 58: if (m[12] !== undefined) { e.carried = m[12] >> 4; e.carriedMeta = m[12] & 15; } if (m[13] !== undefined) e.screaming = !!m[13]; break;
        case 61: if (m[12] !== undefined) e.blazeOnFire = !!(m[12] & 1); break;
        case 64: if (m[15] !== undefined) e.invulTime = m[15]; break;
        case 66: if (m[12] !== undefined) e.witchAggressive = !!m[12]; break;
        // AbstractIllager flags (1 = aggressive), SpellcasterIllager spell id; EntityVex flags (1 = charging)
        case 34: case 37: if (m[13] !== undefined) e.spell = m[13]; // falls through
        case 36: if (m[12] !== undefined) e.armsRaised = !!(m[12] & 1); break;
        case 35: if (m[12] !== undefined) e.charging = !!(m[12] & 1); break;
        default:
          // EntityAgeable (animals, villagers): 12 = baby
          if (m[12] !== undefined && typeof m[12] === 'boolean') e.child = m[12];
          break;
      }
      switch (e.entityType) {
        case 90: if (m[13] !== undefined) e.saddled = !!m[13]; break;
        case 91: if (m[13] !== undefined) { e.fleece = m[13] & 15; e.sheared = !!(m[13] & 16); } break;
        case 95:
          if (m[13] !== undefined) { e.sitting = !!(m[13] & 1); e.angry = !!(m[13] & 2); e.tamed = !!(m[13] & 4); }
          if (m[15] !== undefined) e.wolfHealth = m[15];
          if (m[16] !== undefined) e.begging = !!m[16];
          if (m[17] !== undefined) e.collar = m[17]; // dye damage
          break;
        case 98: if (m[13] !== undefined) { e.sitting = !!(m[13] & 1); e.tamed = !!(m[13] & 4); } if (m[15] !== undefined) e.catType = m[15]; break;
        case 101: if (m[13] !== undefined) e.rabbitType = m[13]; break;
        case 102: if (m[13] !== undefined) e.standing = !!m[13]; break; // EntityPolarBear IS_STANDING
        case 105: // EntityTameable flags, EntityParrot VARIANT
          if (m[13] !== undefined) { e.sitting = !!(m[13] & 1); e.tamed = !!(m[13] & 4); }
          if (m[15] !== undefined) e.parrotVariant = m[15];
          break;
        case 103: // AbstractHorse flags, AbstractChestHorse chest, EntityLlama strength / carpet / variant
          if (m[13] !== undefined) { const f = m[13]; e.horseFlags = (f & 2) | (f & 4) | (e.horseChest ? 8 : 0) | (f & 16 ? 32 : 0) | (f & 32 ? 64 : 0) | (f & 64 ? 128 : 0); }
          if (m[15] !== undefined) { e.horseChest = !!m[15]; e.horseFlags = ((e.horseFlags || 0) & ~8) | (e.horseChest ? 8 : 0); }
          if (m[16] !== undefined) e.llamaStrength = m[16];
          if (m[17] !== undefined) e.llamaCarpet = m[17];
          if (m[18] !== undefined) e.llamaVariant = m[18];
          break;
        case 120: if (m[13] !== undefined) e.profession = m[13]; break;
        case 100: case 28: case 29: case 31: case 32:
          // AbstractHorse flags: 2 tame, 4 saddled, 8 bred, 16 eating, 32 rearing, 64 mouth open
          if (m[13] !== undefined) {
            const f = m[13];
            e.horseFlags = (f & 2) | (f & 4) | (e.horseChest ? 8 : 0) | (f & 16 ? 32 : 0) | (f & 32 ? 64 : 0) | (f & 64 ? 128 : 0);
          }
          if (e.entityType === 100) { if (m[15] !== undefined) e.horseVariant = m[15]; if (m[16] !== undefined) e.horseArmor = m[16]; }
          if ((e.entityType === 31 || e.entityType === 32) && m[15] !== undefined) { e.horseChest = !!m[15]; e.horseFlags = ((e.horseFlags || 0) & ~8) | (e.horseChest ? 8 : 0); }
          break;
        default: break;
      }
    }
    if (e.kind === 'player') {
      if (m[13] !== undefined) e.skinFlags = m[13];
      if (m[14] !== undefined) e.mainHand = m[14];
    }
  }

  setAttributes(p) {
    const e = this.map.get(p.entityId);
    if (!e) return;
    e.attributes = e.attributes || {};
    for (const prop of p.properties) {
      if (prop.key === 'generic.maxHealth') e.maxHealth = prop.value;
      e.attributes[prop.key] = prop; // movement speed and jump strength drive a ridden horse
    }
  }

  addEffect(p) {
    const e = this.map.get(p.entityId);
    if (e) e.effects.set(p.effectId, p);
  }

  onAnimation(p) {
    const e = this.map.get(p.entityId);
    const g = this.game;
    if (p.entityId === g.entityId) { if (p.animation === 0) g.interaction.swing && (g.interaction.swinging = true, g.interaction.swingTicks = -1); return; }
    if (!e) return;
    switch (p.animation) {
      case 0: case 3: // swing main hand / off hand
        if (!e.swinging || e.swingTicks >= 3 || e.swingTicks < 0) { e.swingTicks = -1; e.swinging = true; e.swingHand = p.animation === 3 ? 1 : 0; }
        break;
      case 1: e.hurtTime = 10; break;
      case 2: e.sleeping = false; break;
      case 4: g.particles.crit(e); break;
      case 5: g.particles.magicCrit(e); break;
      default: break;
    }
  }

  // EntityWolf.isWet: Entity.isWet for a remote wolf, water as World.handleMaterialAcceleration finds it in the
  // box shrunk by 0.4 vertically, or World.canLightningStrike at its feet or head
  _wolfWet(e) {
    const w = this.game.world, f32 = Math.fround, hw = (e.width || 0.6) / 2, h = e.height || 0.85;
    const lo = [e.x - hw + 0.001, e.y + 0.4000000059604645 + 0.001, e.z - hw + 0.001], top = [e.x + hw - 0.001, e.y + h - 0.4000000059604645 - 0.001, e.z + hw - 0.001];
    const end = (v) => Math.ceil(v);
    const x0 = Math.floor(lo[0]), x1 = end(top[0]), y0 = Math.floor(lo[1]), y1 = end(top[1]), z0 = Math.floor(lo[2]), z1 = end(top[2]);
    let loaded = true;
    for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) if (!w.isLoaded(x, z)) loaded = false;
    if (loaded) for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) {
      const s = w.getState(x, y, z), b = blocks[s >> 4];
      if (!b || !b.isWater) continue;
      const lvl = s & 15;
      if (y1 >= f32(f32(y + 1) - f32(((lvl >= 8 ? 0 : lvl) + 1) / 9))) return true;
    }
    return this._lightningCanStrike(e.x, e.y, e.z) || this._lightningCanStrike(e.x, e.y + h, e.z);
  }

  // World.canLightningStrike: raining, open to the sky and the precipitation height, in a biome where it rains
  _lightningCanStrike(x, y, z) {
    const w = this.game.world;
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    if (!w.hasSky || !(w.rainStrength > 0.2) || !w.isLoaded(x, z)) return false;
    for (let above = Math.max(0, y); above < 256; above++) {
      const b = blocks[w.getState(x, above, z) >> 4];
      if (b && b.id !== 0 && (b.filterLight > 0 || b.boundingBox !== 'empty' || b.isLiquid)) return false;
    }
    return biomeRainType(w.getBiome(x, z), y, x, z) === 'rain';
  }

  onStatus(p) {
    const e = this.map.get(p.entityId);
    const g = this.game;
    if (!e) return;
    if (e.type === 95 && e.kind === 'mob' && wolfShakeEvent(e, p.entityStatus)) return;
    // EntityEvokerFangs.handleStatusUpdate(4): the bite starts, with its sound unless silent
    if (e.entityName === 'evoker_fangs' && p.entityStatus === 4) {
      e.fangsActive = true; e.fangsLife = 22; e.fangsProgress = e.prevFangsProgress = 0;
      if (!e.silent) g.sound?.play?.('entity.evocation_fangs.attack', e.x, e.y, e.z, 1, Math.random() * 0.2 + 0.85, { category: 'hostile' });
      return;
    }
    switch (p.entityStatus) {
      case 19: if(isSquid(e)){if(!e.squid)initSquid(e);e.squid.phase=0;}break;
      // the hurt / death sounds of other entities arrive as server sound packets; the client-side playSound in
      // handleStatusUpdate / handleEntityEvent is silent for them (only the local player hears its own locally)
      case 2: e.hurtTime = 10; break;
      case 3: e.dead = true; e.health = 0; break;
      case 6: g.particles.entityEffect(e, 'smoke'); break;
      case 7: g.particles.entityEffect(e, 'heart'); break;
      case 10: e.eatingGrass = 40; break;
      case 12: case 18: g.particles.entityEffect(e, 'heart'); break;
      case 13: g.particles.entityEffect(e, 'angryVillager'); break;
      case 14: g.particles.entityEffect(e, 'happyVillager'); break;
      case 15: g.particles.entityEffect(e, 'witchMagic'); break;
      case 17: g.particles.fireworkExplode && g.particles.fireworkExplode(e); break;
      default: break;
    }
  }

  onBed(p) {
    const e = this.map.get(p.entityId);
    if (p.entityId === this.game.entityId) { this.game.sleeping = true; return; }
    if (e) { e.sleeping = true; e.bedPos = p.location; }
  }

  onCollect(p) {
    const e = this.map.get(p.collectedEntityId);
    const collector = p.collectorEntityId === this.game.entityId ? null : this.map.get(p.collectorEntityId);
    if (!e) return;
    playPickupSound(this.game,e);
    // The pickup survives removal or metadata changes of the real server entity.
    (this.pickups||=[]).push(pickupVisual(e,collector,this.nextPickupId--));

  }

  attach(id, vehicleId) {
    const e = this.map.get(id);
    if (e) {
      if (e.riding >= 0) { const v = this.map.get(e.riding); if (v) v.passenger = -1; }
      e.riding = vehicleId;
    }
    if (vehicleId >= 0) { const v = this.map.get(vehicleId); if (v) v.passenger = id; }
    if (id === this.game.entityId && vehicleId < 0) {
      // Dismounted: vanilla keeps position; nothing else to do
    }
  }

  // The vehicle's passengers in the server's order (SPacketSetPassengers; the first one steers)
  passengersOf(vehicleId) {
    const v = this.map.get(vehicleId);
    if (v && v.passengerList) return v.passengerList.slice();
    const out = [];
    for (const e of this.map.values()) if (e.riding === vehicleId) out.push(e.id);
    if (this.game.ridingEntityId === vehicleId && !out.includes(this.game.entityId)) out.push(this.game.entityId);
    return out;
  }

  setLeash(id, holder) {
    const e = this.map.get(id);
    if (e) e.leashHolder = holder;
  }

  isHorse(id) { const e = this.map.get(id); return !!e && e.kind === 'mob' && e.type === 100; }
  isLiving(id) { const e = this.map.get(id); return !!e && e.kind === 'mob'; }

  // Height offsets for riding (Entity.getMountedYOffset / getYOffset)
  // Entity.updatePassenger: on the vehicle at getMountedYOffset + the rider's getYOffset (players -0.35). Boats
  // (EntityBoat.updatePassenger) seat two riders apart: the first 0.2 forward, the second 0.6 back (animals 0.2 further
  // forward), along Vec3d(f, 0, 0).rotateYaw(-yaw - 90 degrees)
  riderPos(v, riderId, riderKind) {
    const rider = riderId === this.game?.entityId ? null : this.map.get(riderId);
    // Entity.positionRider / updatePassenger (1.12.2): the vehicle's riding offset plus the rider's own
    const off = riderRideOffset(rider ?? (riderKind === 'player' ? null : { kind: riderKind }), v);
    if (v.kind === 'mob') {
      const by = ((v.bodyYaw ?? v.yaw) || 0) * Math.PI / 180, sin = Math.sin(by), cos = Math.cos(by);
      // Chicken: 0.1 forward, at half its height
      if ((v.entityType ?? v.type) === 93) return [v.x + 0.1 * sin, v.y + (v.height || 0) * 0.5 + off, v.z - 0.1 * cos];
      // Llama: 0.3 forward
      if ((v.entityType ?? v.type) === 103) return [v.x + 0.3 * sin, v.y + vehicleRideOffset(v) + off, v.z - 0.3 * cos];
      // AbstractHorse: a rearing horse lifts its rider 0.15 and moves it 0.7 forward (prevRearingAmount / standAnimO)
      const st = [100, 28, 29, 31, 32].includes((v.entityType ?? v.type)) ? (v.standAnimO || 0) : 0;
      if (st > 0) return [v.x + 0.7 * st * sin, v.y + vehicleRideOffset(v) + off + 0.15 * st, v.z - 0.7 * st * cos];
    }
    const y = v.y + vehicleRideOffset(v) + off;
    if (v.kind === 'boat') {
      const list = this.passengersOf(v.id);
      if (list.length < 2) return [v.x, y, v.z];
      let f = list.indexOf(riderId) === 0 ? Math.fround(0.2) : Math.fround(-0.6);
      const r = this.map.get(riderId);
      if (r && r.kind === 'mob' && ANIMALS.has(r.entityType)) f = Math.fround(f + 0.2);
      const a = Math.fround(Math.fround(-v.yaw * Math.fround(Math.PI / 180)) - Math.fround(Math.PI / 2));
      return [v.x + f * mcCos(a), y, v.z - f * mcSin(a)];
    }
    return [v.x, y, v.z];
  }

  mountedOffset(v) { return vehicleRideOffset(v); }

  isInteractive(e, held) {
    if (e.kind === 'mob') {
      if (e.type === 120 || e.type === 100) return true;
      if (held && (e.type === 92 || e.type === 96) && held.id === 325) return true;
      if (held && e.type === 91 && held.id === 359) return true;
      if (held && held.id === 421) return true;
      if (held && held.id === 420) return true;
      if (e.type === 95 || e.type === 98) return !!e.tamed;
      if (e.type === 90 && e.saddled) return true;
    }
    if (e.kind === 'itemframe' || e.kind === 'armorstand' || e.kind === 'minecart' || e.kind === 'boat') return true;
    return false;
  }

  // Interpolated render position
  interp(e, partial) {
    if(e.pickupVisual)return pickupPosition(e,this.game.player,partial);
    return {
      x: e.prevX + (e.x - e.prevX) * partial,
      y: e.prevY + (e.y - e.prevY) * partial,
      z: e.prevZ + (e.z - e.prevZ) * partial,
    };
  }

  // Pseudo-entity mirroring the local player (rendered in third person)
  updateSelf() {
    const g = this.game;
    const pl = g.player;
    let s = this.self;
    if (!s) {
      s = this.self = this._base(-1, pl.x, pl.y, pl.z, pl.yaw, pl.pitch);
      s.kind = 'player'; s.typeName = 'Player'; s.pickable = false;
    }
    s.uuid = g.playerUuid || s.uuid; s.name = g.username;
    s.prevX = s.x; s.prevY = s.y; s.prevZ = s.z;
    s.prevYaw = s.yaw; s.prevPitch = s.pitch; s.prevHeadYaw = s.headYaw; s.prevBodyYaw = s.bodyYaw;
    s.prevLimbSwingAmount = s.limbSwingAmount;
    s.x = pl.x; s.y = pl.y; s.z = pl.z;
    s.sleeping=!!pl.sleeping;s.bedPos=g.bedPos;s.width=pl.width;s.height=pl.height;s.eyeHeight=pl.eyeHeight();
    s.yaw = pl.yaw; s.pitch = pl.pitch; s.headYaw = pl.yaw;
    s.sneaking = pl.sneaking && !pl.flying; s.onGround = pl.onGround;
    s.usingItem = pl.usingItem;
    s.riding = g.ridingEntityId;
    s.ticks++;
    const it = g.interaction;
    s.prevSwingProgress = it.prevSwingProgress; s.swingProgress = it.swingProgress;
    s.equipment = [g.inventory.held(), g.inventory.armor[0], g.inventory.armor[1], g.inventory.armor[2], g.inventory.armor[3]];
    s.offhand = g.inventory.offhand;
    s.activeHand = it.activeHand || 0; s.swingHand = it.swingHand || 0;
    s.mainHand = g.settings.mainHand === 'left' ? 0 : 1;
    s.elytraFlying = !!pl.elytraFlying;
    s.motionX = pl.motionX; s.motionY = pl.motionY; s.motionZ = pl.motionZ;
    s.hurtTime = g.hurtTime; s.deathTime = g.dead ? Math.min(20, (s.deathTime || 0) + 1) : 0;
    s.metadata = g.selfMetadata || s.metadata;
    if (s.metadata && s.metadata[13] !== undefined) s.skinFlags = s.metadata[13]; else s.skinFlags = g.settings.skinParts;
    s.invisible = !!(g.selfMetadata && (g.selfMetadata[0] & 32)) || g.effects.has(14);
    s.onFire = g.selfMetadata ? !!(g.selfMetadata[0] & 1) : false;
    // LayerCape's sway from the view bobbing of the local player
    s.prevCameraYaw = pl.prevCameraYaw; s.cameraYaw = pl.cameraYaw;
    s.prevDistanceWalked = pl.prevDistanceWalked; s.distanceWalked = pl.distanceWalked;
    this._livingUpdate(s);
    this._updateCape(s);
  }

  // EntityPlayer.updateCape: a point trailing the player (snaps when more than 10 blocks behind), for LayerCape
  _updateCape(e) {
    if (e.chasingX === undefined) { e.chasingX = e.prevChasingX = e.x; e.chasingY = e.prevChasingY = e.y; e.chasingZ = e.prevChasingZ = e.z; }
    e.prevChasingX = e.chasingX; e.prevChasingY = e.chasingY; e.prevChasingZ = e.chasingZ;
    for (const [c, p] of [['chasingX', 'x'], ['chasingY', 'y'], ['chasingZ', 'z']]) {
      const d = e[p] - e[c];
      if (d > 10 || d < -10) { e[c] = e[p]; e['prev' + c[0].toUpperCase() + c.slice(1)] = e[c]; }
    }
    e.chasingX += (e.x - e.chasingX) * 0.25; e.chasingY += (e.y - e.chasingY) * 0.25; e.chasingZ += (e.z - e.chasingZ) * 0.25;
  }

  // EntityDragon.onLivingUpdate (client part): wing animation clock and the 64-tick (yaw, y) ring buffer
  // that drives the neck and tail
  // EntityBoat.onUpdate: hurt wobble countdown and paddle positions (the steered boat uses our own paddle input)
  _boatTick(e) {
    if (e.timeSinceHit > 0) e.timeSinceHit--;
    if (e.damageTaken > 0) e.damageTaken--;
    if (!e.paddlePositions) e.paddlePositions = [0, 0];
    const st = e.controlled && this.game.vehicle && this.game.vehicle.e === e ? this.game.vehicle.paddles : [e.paddleLeft, e.paddleRight];
    e.paddleState = [!!st[0], !!st[1]];
    for (let i = 0; i < 2; i++) {
      if (e.paddleState[i]) {
        const pp = e.paddlePositions[i];
        // Boat.tick plays the paddle sound with level.playSound(null, ...): silent on the client, the server sends it
        e.paddlePositions[i] = Math.fround(pp + 0.39269909262657166);
      } else e.paddlePositions[i] = 0;
    }
  }

  _dragonUpdate(e) {
    if (!e.ring) {
      e.ring = Array.from({ length: 64 }, () => [e.yaw, e.y]);
      e.ringIdx = 0; e.animTime = 0; e.prevAnimTime = 0;
    }
    e.prevAnimTime = e.animTime;
    if (!e.dead) {
      const dx = e.x - e.prevX, dz = e.z - e.prevZ, dy = e.y - e.prevY;
      e.animTime += 0.2 / (Math.sqrt(dx * dx + dz * dz) * 10 + 1) * Math.pow(2, dy);
    }
    if (e.dead) { this._dragonParts(e); return; }
    e.ringIdx = (e.ringIdx + 1) & 63;
    e.ring[e.ringIdx] = [e.yaw, e.y];
    this._dragonParts(e);
  }

  // EntityDragon's EntityDragonPart hitboxes (the dragon itself cannot be hit). Entity ids follow the
  // dragon's: head +1, body +2, tail1..3 +3..+5, wing1 +6, wing2 +7 (order of creation in the constructor).
  _dragonParts(e) {
    if (!e.parts) {
      e.parts = ['head', 'body', 'tail1', 'tail2', 'tail3', 'wing1', 'wing2'].map((name, i) => ({
        id: e.id + 1 + i, kind: 'dragonPart', name, parent: e, pickable: true, metadata: {},
        x: e.x, y: e.y, z: e.z, prevX: e.x, prevY: e.y, prevZ: e.z, width: 0, height: 0,
      }));
    }
    const [head, body, tail1, tail2, tail3, wing1, wing2] = e.parts;
    const off = (i) => e.ring[(e.ringIdx - i) & 63]; // getMovementOffsets(i, 1.0F)
    const wrap = (a) => { a %= 360; if (a >= 180) a -= 360; if (a < -180) a += 360; return a; };
    const set = (p, x, y, z, w, h) => { p.prevX = p.x; p.prevY = p.y; p.prevZ = p.z; p.x = x; p.y = y; p.z = z; p.width = w; p.height = h; };
    const f1 = (off(5)[1] - off(10)[1]) * 10 / 180 * Math.PI;
    const f2 = Math.cos(f1), f11 = -Math.sin(f1);
    const f12 = e.yaw * Math.PI / 180, f13 = Math.sin(f12), f14 = Math.cos(f12);
    set(body, e.x + f13 * 0.5, e.y, e.z - f14 * 0.5, 5, 3);
    set(wing1, e.x + f14 * 4.5, e.y + 2, e.z + f13 * 4.5, 4, 2);
    set(wing2, e.x - f14 * 4.5, e.y + 2, e.z - f13 * 4.5, 4, 2);
    const a5 = off(5), a0 = off(0);
    set(head, e.x + f13 * 5.5 * f2, e.y + (a0[1] - a5[1]) + f11 * 5.5, e.z - f14 * 5.5 * f2, 3, 3);
    [tail1, tail2, tail3].forEach((p, j) => {
      const a = off(12 + j * 2);
      const r = f12 + wrap(a[0] - a5[0]) * Math.PI / 180;
      const f15 = Math.sin(r), f16 = Math.cos(r), f17 = 1.5, f18 = (j + 1) * 2;
      set(p, e.x - (f13 * f17 + f15 * f18) * f2, e.y + (a[1] - a5[1]) - (f18 + f17) * f11 + 1.5, e.z + (f14 * f17 + f16 * f18) * f2, 2, 2);
    });
  }

  // Every hittable box: normal entities plus dragon parts (instead of the dragon itself)
  *pickable() {
    for (const e of this.map.values()) {
      if (e.kind === 'mob' && e.type === 63) { if (e.parts) yield* e.parts; continue; }
      yield e;
    }
  }

  // MovingSoundMinecart (every cart) + MovingSoundMinecartRiding (the cart we sit in): looping rolling sounds
  // whose volume follows the cart's speed
  _minecartSounds() {
    const g = this.game;
    for (const e of this.map.values()) {
      if (e.kind !== 'minecart') continue;
      const f = Math.hypot(e.x - e.prevX, e.z - e.prevZ);
      if (!e.rollSound && !e.rollSoundPending) {
        e.rollSoundPending = true;
        g.sound.playLoop('entity.minecart.riding', e.x, e.y, e.z, { category: 'neutral' }).then((h) => { e.rollSound = h; if (!this.map.has(e.id) && h) h.stop(); });
      }
      if (e.rollSound) { e.rollSound.setPosition([e.x, e.y, e.z]); e.rollSound.setVolume(f >= 0.01 ? Math.min(f, 0.5) * 0.7 : 0); }
      const riding = g.ridingEntityId === e.id;
      if (riding && !e.insideSound && !e.insideSoundPending) {
        e.insideSoundPending = true;
        g.sound.playLoop('entity.minecart.inside', 0, 0, 0, { global: true, category: 'neutral' }).then((h) => { e.insideSound = h; });
      }
      if (e.insideSound) {
        if (!riding) { e.insideSound.stop(); e.insideSound = null; e.insideSoundPending = false; }
        else e.insideSound.setVolume(f >= 0.01 ? Math.min(f, 1) * 0.75 : 0);
      }
    }
  }

  // EntityFireworkRocket.onUpdate, client side: a rocket attached to the gliding local player pushes it along its look
  // EntityFireworkRocket.onUpdate (client): attached to a gliding entity it sits on it, else it speeds up (x / z * 1.15,
  // y + 0.04); a spark every tick at y - 0.3
  _fireworkTick(e) {
    const g = this.game;
    if (e.boostedId) {
      const b = e.boostedId === g.entityId ? g.player : this.map.get(e.boostedId);
      if (b) {
        e.x = b.x; e.y = b.y; e.z = b.z; e.inc = 0;
        e.motionX = b.motionX || 0; e.motionY = b.motionY || 0; e.motionZ = b.motionZ || 0;
      }
    } else if (!(e.inc > 0)) {
      e.motionX = (e.motionX || 0) * 1.15; e.motionZ = (e.motionZ || 0) * 1.15; e.motionY = (e.motionY || 0) + 0.04;
      e.x += e.motionX; e.y += e.motionY; e.z += e.motionZ;
    }
    g.particles.spark(e.x, e.y - 0.3, e.z, gauss() * 0.05, -(e.motionY || 0) * 0.5, gauss() * 0.05);
  }

  _fireworkBoost(e) {
    const pl = this.game.player;
    if (!pl.elytraFlying) return;
    const yaw = pl.yaw, pitch = pl.pitch;
    const fr = Math.fround, f = fr(0.017453292), PI = fr(Math.PI);
    const c1 = mcCos(fr(fr(-yaw * f) - PI)), s1 = mcSin(fr(fr(-yaw * f) - PI));
    const c2 = -mcCos(fr(-pitch * f)), s2 = mcSin(fr(-pitch * f));
    const lx = s1 * c2, ly = s2, lz = c1 * c2;
    pl.motionX += lx * 0.1 + (lx * 1.5 - pl.motionX) * 0.5;
    pl.motionY += ly * 0.1 + (ly * 1.5 - pl.motionY) * 0.5;
    pl.motionZ += lz * 0.1 + (lz * 1.5 - pl.motionZ) * 0.5;
  }

  tick() {
    const g = this.game;
    this.updateSelf();
    this._minecartSounds();
    tickPickupVisuals(this);
    for (const e of [...this.map.values()]) {
      // the vehicle we steer was already moved this tick (Game._tickRiding set its previous position)
      if (!e.controlled) {
        e.prevX = e.x; e.prevY = e.y; e.prevZ = e.z;
        e.prevYaw = e.yaw;
      }
      e.prevPitch = e.pitch;
      e.prevHeadYaw = e.headYaw;
      e.prevBodyYaw = e.bodyYaw;
      e.prevLimbSwingAmount = e.limbSwingAmount;
      e.prevSwingProgress = e.swingProgress;
      e.ticks++;
      // PolarBear.tick (client): the stand animation steps one tick toward 6 while standing, back toward 0 otherwise
      if (e.type === 'polar_bear') { e.standO = e.standT || 0; e.standT = Math.max(0, Math.min(6, e.standO + (e.standing ? 1 : -1))); }
      // AbstractHorse: a random 1-in-200 tail swish (moveTail) lasts 8 ticks (tailCounter)
      if (e.horseFlags !== undefined) {
        if (Math.random() * 200 < 1) e.tailCounter = 1;
        if (e.tailCounter > 0 && ++e.tailCounter > 8) e.tailCounter = 0;
        e.tailWag = (e.tailCounter || 0) !== 0;
        // onUpdate: eating (headLean), rearing and open-mouth amounts ease toward their flags
        const f = e.horseFlags || 0, F = Math.fround;
        e.eatAnimO = e.eatAnim || 0; e.eatAnim = e.eatAnimO;
        e.eatAnim = f & 32 ? Math.min(1, F(e.eatAnim + F(F((1 - e.eatAnim) * F(0.4)) + F(0.05)))) : Math.max(0, F(e.eatAnim + F(F((0 - e.eatAnim) * F(0.4)) - F(0.05))));
        e.standAnimO = e.standAnim || 0; e.standAnim = e.standAnimO;
        if (f & 64) { e.eatAnimO = e.eatAnim = 0; e.standAnim = Math.min(1, F(e.standAnim + F(F((1 - e.standAnim) * F(0.4)) + F(0.05)))); }
        else e.standAnim = Math.max(0, F(e.standAnim + F(F(F(F(F(F(0.8) * e.standAnim) * e.standAnim) * e.standAnim) - e.standAnim) * F(0.6)) - F(0.05)));
        e.mouthAnimO = e.mouthAnim || 0; e.mouthAnim = e.mouthAnimO;
        e.mouthAnim = f & 128 ? Math.min(1, F(e.mouthAnim + F(F((1 - e.mouthAnim) * F(0.7)) + F(0.05)))) : Math.max(0, F(e.mouthAnim + F(F((0 - e.mouthAnim) * F(0.7)) - F(0.05))));
      }
      if (e.id !== g.entityId) g.particles?.sprint?.(e);
      if (e.boostedId && e.boostedId === g.entityId) this._fireworkBoost(e);
      if (e.kind === 'projectile' && e.type === 76) this._fireworkTick(e);
      if (e.kind === 'lightning') {
        e.lightningState--;
        if (e.lightningState < 0) {
          if (e.flashes === 0) { this.map.delete(e.id); this.game.entityRenderer.remove(e); continue; }
          if (e.lightningState < -Math.floor(Math.random() * 10)) { e.flashes--; e.lightningState = 1; e.boltVertex = Math.floor(Math.random() * 1e9); g.renderer.lightningTicks = 2; }
        }
        continue;
      }
      // Riding: placed on the vehicle after every vehicle has moved (second pass below)
      if (e.riding >= 0 && this.map.get(e.riding)) {
        e.inc = 0;
      } else if (e.inc > 0) {
        e.x += (e.newX - e.x) / e.inc;
        e.y += (e.newY - e.y) / e.inc;
        e.z += (e.newZ - e.z) / e.inc;
        e.yaw += wrap(e.newYaw - e.yaw) / e.inc;
        e.pitch += (e.newPitch - e.pitch) / e.inc;
        e.inc--;
      } else if(e.kind==='item'){
        tickDroppedItem(e,g.world);
      } else if(e.kind==='falling'){
        tickFallingBlock(e,g.world);
      } else if ((e.kind === 'item' || e.kind === 'xp' || e.kind === 'arrow' || e.kind === 'projectile' || e.kind === 'falling' || e.kind === 'tnt') && !(e.kind === 'projectile' && e.type === 76)) {
        // Client-side motion between server updates: each type's native tick (projectile-physics.js); others
        // (eye of ender) just move by their motion
        if (!tickProjectile766(e, g.world, e.kind === 'xp' ? [g.player, ...[...this.map.values()].filter(o => o.kind === 'player')].filter(Boolean) : [])) { e.x += e.motionX; e.y += e.motionY; e.z += e.motionZ; }
      }
      tickEntityEffects(e, this);
      if (e.kind === 'mob' && e.type === 63) this._dragonUpdate(e);
      if (e.kind === 'tnt') e.fuse = Math.max(0, (e.fuse || 80) - 1);
      if (e.entityName === 'evoker_fangs' && e.fangsActive) {
        // EntityEvokerFangs.onUpdate (client): a 22-tick life, the bite animation lasts 20
        e.prevFangsProgress = e.fangsProgress; e.fangsLife--; e.fangsProgress = Math.min(1, (22 - e.fangsLife) / 20);
      }
      if (e.kind === 'boat') this._boatTick(e);
      if (e.kind === 'minecart') { // EntityMinecart.onUpdate: both count down on the client too
        if (e.rollingAmplitude > 0) e.rollingAmplitude--;
        if (e.cartDamage > 0) e.cartDamage = Math.max(0, e.cartDamage - 1);
      }
      if (e.kind === 'mob' && e.type === 69) {
        // EntityShulker.onUpdate (client): peek amount follows the peek tick by 0.05, body fixed at 180
        const f1 = (e.peekTick || 0) * 0.01;
        e.prevPeek = e.peek || 0;
        if (e.prevPeek > f1) e.peek = Math.max(f1, Math.min(1, e.prevPeek - 0.05));
        else if (e.prevPeek < f1) e.peek = Math.max(0, Math.min(f1, e.prevPeek + 0.05));
        // opening pushes whatever its box now overlaps (the local player is ours to move)
        const grow = (0.5 - Math.sin((0.5 + e.peek) * Math.PI) * 0.5) - (0.5 - Math.sin((0.5 + e.prevPeek) * Math.PI) * 0.5);
        const pl = g.player;
        if (grow > 0 && pl && !pl.spectator && !pl.noClip) {
          const b = shulkerBox(e), pb = pl.bb();
          if (b[3] > pb[0] && b[0] < pb[3] && b[4] > pb[1] && b[1] < pb[4] && b[5] > pb[2] && b[2] < pb[5]) {
            const d = SHULKER_PUSH[e.attachFace || 0];
            pl.moveEntity(g.world, d[0] * grow, d[1] * grow, d[2] * grow);
          }
        }
        e.bodyYaw = e.prevBodyYaw = 180;
      }
      if (e.type === 95 && e.kind === 'mob') tickWolfShake(e, this._wolfWet(e), (dx, dz) => this.game.particles?.splash?.(e.x + dx, e.y + 0.8, e.z + dz, e.motionX || 0, e.motionY || 0, e.motionZ || 0));
      if (e.hurtTime > 0) e.hurtTime--;
      if (e.dead) {
        e.deathTime++;
        // EntityLivingBase.onDeathUpdate: at 20 ticks the body is gone in a puff of smoke
        if (isDragon(e)) { tickDragonDeath(e, g); this._dragonParts(e); }
        else if (e.deathTime === 20 && (e.kind === 'mob' || e.kind === 'player')) g.particles.deathPoof(e);
      }
      if (e.eatingGrass > 0) e.eatingGrass--;
      // Swing progress
      if (e.swinging) {
        e.swingTicks++;
        if (e.swingTicks >= 6) { e.swingTicks = 0; e.swinging = false; }
      } else e.swingTicks = 0;
      e.swingProgress = e.swingTicks / 6;
      if (e.kind === 'player' || e.kind === 'mob' || e.kind === 'armorstand') this._livingUpdate(e);
      if(isSquid(e))tickSquid(e,squidInWater(e,g.world));
      if (e.kind === 'player') this._updateCape(e);
      if (e.onFire && Math.random() < 0.3) g.particles.entityFire && g.particles.entityFire(e);
      // EntityLivingBase.updatePotionEffects (1.9+): colour in metadata 8, "ambient" (beacon) in 9
      const living = e.kind === 'player' || e.kind === 'mob' || e.kind === 'armorstand';
      const color = living ? e.metadata[8] | 0 : 0;
      if (color > 0) {
        const ambient = !!e.metadata[9];
        let spawn = e.invisible ? Math.random() < 1 / 15 : Math.random() < 0.5;
        if (ambient) spawn = spawn && Math.random() < 0.2;
        if (spawn) g.particles.potionSwirl && g.particles.potionSwirl(e, color, ambient);
      }
    }
    // Entity.updatePassenger: riders sit on their vehicle's new position (getMountedYOffset + the rider's getYOffset)
    for (const e of this.map.values()) {
      if (e.riding < 0) continue;
      const v = this.map.get(e.riding);
      if (!v) continue;
      [e.x, e.y, e.z] = this.riderPos(v, e.id, e.kind);
      // Chicken (and a rearing horse) turn their rider's body with their own
      if (e.kind !== 'boat' && e.kind !== 'minecart' && ((v.entityType ?? v.type) === 93 || (v.standAnimO || 0) > 0)) e.bodyYaw = v.bodyYaw;
    }
  }

  // EntityLivingBase.onUpdate: body yaw + limb swing
  _livingUpdate(e) {
    // EntityHorse.travel: a mount we steer faces the rider's yaw (renderYawOffset = rotationYawHead = rotationYaw)
    if (e.controlled && e.kind === 'mob') e.bodyYaw = e.headYaw = e.yaw;
    e.elytraTicks = e.elytraFlying ? (e.elytraTicks || 0) + 1 : 0; // EntityLivingBase.ticksElytraFlying
    const d0 = e.x - e.prevX, d1 = e.z - e.prevZ;
    const f = d0 * d0 + d1 * d1;
    let f1 = e.bodyYaw;
    let f2 = 0;
    if (f > 0.0025000002) {
      f2 = Math.sqrt(f) * 3;
      f1 = Math.atan2(d1, d0) * 180 / Math.PI - 90;
    }
    if (e.swingProgress > 0) f1 = e.yaw;
    // func_110146_f
    const yawRef = e.kind === 'mob' ? e.headYaw : e.yaw;
    let df = wrap(f1 - e.bodyYaw);
    e.bodyYaw += df * 0.3;
    let f3 = wrap(yawRef - e.bodyYaw);
    if (f3 < -75) f3 = -75;
    if (f3 >= 75) f3 = 75;
    e.bodyYaw = yawRef - f3;
    if (f3 * f3 > 2500) e.bodyYaw += f3 * 0.2;
    if (e.kind === 'player') e.headYaw = e.yaw;
    // Limb swing
    const dy = e.kind === 'mob' && (e.type === 65 || e.type === 56 || e.type === 61) ? e.y - e.prevY : 0;
    let f4 = Math.sqrt(d0 * d0 + d1 * d1 + dy * dy) * 4;
    if (f4 > 1) f4 = 1;
    // riding: Entity.updateRidden moves the rider after its own update, so it sees no movement and the limbs settle
    if (e.riding >= 0) f4 = 0;
    e.limbSwingAmount += (f4 - e.limbSwingAmount) * 0.4;
    e.limbSwing += e.limbSwingAmount;
    void simplify;
  }
}

export { MOB_NAMES };
