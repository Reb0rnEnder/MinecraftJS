import { tickProjectile766 } from './projectile-physics-1.20.6.js';
import { DEFAULT_MAX_HEALTH_766 } from './default-max-health-1.20.6.js';
import{tickBat766}from'../render/bat-1.20.6.js';
import {applyPawsMetadata,tickArmadillo766,tickWolf766,wolfEvent766} from './paws-1.20.6.js';
import {EFFECT_766} from './effects-1.20.6.js';
import {encodeEntityPosition,relativeEntityPosition} from './entity-position.js';
import {playPickupSound} from '../audio/client-sound-triggers.js';
import { tickDroppedItem } from './dropped-item.js';
import{pickupVisual,pickupPosition,tickPickupVisuals}from'./item-pickup.js';
import{paintingFacing762,configurePainting762,PAINTING_VARIANT_INDEX_762}from'./painting-1.19.4.js';
import {isSquid,initSquid,tickSquid,squidInWater} from './squid-animation.js';
import {detachRemovedEntities} from './riding-lifecycle.js';
import {applyNetherMetadata} from './nether-metadata.js';
import {applyFoxFlags,tickFox} from './fox.js';
import {tickBeeSound,stopBeeSound} from './bee-sound.js';
import {NATIVE_METADATA as WIRE_METADATA} from './entity-metadata-1.20.6.js';
import {placeLeashKnot} from './leash-knot.js';
import {NATIVE_METADATA} from './entity-metadata-1.14.4.js';
import {playerPoseDimensions} from './player-poses-1.19.4.js';
import { tickFallingBlock } from './falling-block.js';
import { tickEntityEffects, tickDragonDeath, isDragon } from '../render/entity-effects.js';
// Client-side entity tracking (positions, interpolation, metadata, animation state).
import { simplify } from '../net/nbt.js';
import { getBlock } from '../world/blocks.js';
import { isPointInFluid } from '../world/fluids.js';
import { mcSin, mcCos } from './physics.js';
import { chatToLegacy } from '../gui/chat.js';
import { initDisplay, applyDisplayMeta, tickDisplay } from './display-entity.js';
import { applyEntityScale, setScaleAttribute } from './entity-scale.js';
import { ATTACHMENTS_766 } from './attachments-1.20.6.js';
import { ENTITY_TYPES, ENTITIES_BY_NAME, MOB_FAMILIES, OBJECT_TYPES, MINECART_NAMES, PAINTINGS,
  ANIMALS, AGEABLE, HORSES, ZOMBIES, FISH, ARROWS, FIREBALLS } from './entity-types.js';

// Random.nextGaussian (Box-Muller)
function gauss() { let u = 0; while (u === 0) u = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random()); }

const SNAP_KINDS = new Set(['item', 'xp', 'arrow', 'projectile', 'falling', 'tnt', 'fishhook',
  'trident', 'spectral_arrow', 'dragon_fireball', 'shulker_bullet', 'llama_spit']);

// EntityShulker's box: 1 x 1 at its position, grown towards the opening by 0.5 - sin((0.5 + peek) * PI) * 0.5
// (attach face: 0 down .. 5 east; the shell opens away from it). Returns [minX, minY, minZ, maxX, maxY, maxZ].
const CARPET_DYES=['white','orange','magenta','light_blue','yellow','lime','pink','gray','light_gray','cyan','purple','blue','brown','green','red','black'];
// An entity_effect ParticleOptions' RGB, or null for other particles
// LivingEntity.tickEffects (1.20.5+): one of the effect particles, 1 in (invisible ? 15 : 4) * (ambient ? 5 : 1),
// at getRandomX(0.5), getRandomY(), getRandomZ(0.5) with speed (1, 1, 1)
function tickEffectParticles(g, e, list, ambient) {
  if (!Array.isArray(list) || !list.length || Math.floor(Math.random() * (e.invisible ? 15 : 4) * (ambient ? 5 : 1)) !== 0) return;
  const particle = list[Math.floor(Math.random() * list.length)], type = String(particle?.type ?? '').replace(/^minecraft:/, '');
  const x = e.x + (2 * Math.random() - 1) * 0.5 * (e.width || 0.6), y = e.y + Math.random() * (e.height || 1.8), z = e.z + (2 * Math.random() - 1) * 0.5 * (e.width || 0.6);
  if (type === 'entity_effect' && Number.isFinite(particle.data)) g.particles.potionSwirl?.(e, particle.data >>> 0, ambient, [x, y, z]);
  else if (type) g.particles.nativeParticle?.(type, x, y, z, 1, 1, 1, particle.data && typeof particle.data === 'object' ? particle.data : {});
}
export function effectParticleColor(p){const type=String(p?.type??'').replace(/^minecraft:/,'');return type==='entity_effect'&&Number.isFinite(p.data)?p.data&0xffffff:null;}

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

// Resolve wire identities from the target registry; retain its special eye heights.
export function nativeEntityDefinition(game, id) {
  const definition=ENTITY_TYPES[id],supplied=game?.assets?.data?.entities?.find(e=>e.id===id);
  if(supplied&&definition&&supplied.name!==definition.name)throw Error('Entity registry does not match runtime: '+id);
  return definition;
}

export function nativeEntityDefinitionByName(game,name){
  const canonical=String(name||"").replace(/^minecraft:/,"");
  const renderer=ENTITIES_BY_NAME[canonical];
  const supplied=game?.assets?.data?.entities?.find(e=>e.name===canonical);
  if(!renderer&&!supplied)return null;
  const height=supplied?.height??renderer?.height??0;
  return{
    ...renderer,
    ...supplied,
    name:canonical,
    eyeHeight:renderer?.eyeHeight??height*0.85,
    mob:renderer?.mob??false
  };
}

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

// 1.13 item frames can also face up/down. Unlike paintings their spawn data is
// EnumFacing's six-direction index: down, up, north, south, west, east.
export function itemFrameBox(x, y, z, face) {
  const d = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]][face] || [0, 0, 1];
  const c = [Math.floor(x) + 0.5, Math.floor(y) + 0.5, Math.floor(z) + 0.5].map((v, i) => v - d[i] * 0.46875);
  const h = d.map(v => v ? 1 / 32 : 12 / 32);
  return [...c.map((v, i) => v - h[i]), ...c.map((v, i) => v + h[i])];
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
      stopBeeSound(e);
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
      serverX: encodeEntityPosition(x), serverY: encodeEntityPosition(y), serverZ: encodeEntityPosition(z),
      packetX:x,packetY:y,packetZ:z,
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
    if (old) { stopBeeSound(old); this.game.entityRenderer.remove(old); }
    this.map.set(e.id, e);
  }

  spawnPlayer(p) {
    const e = this._base(p.entityId, p.x, p.y, p.z, p.yaw, p.pitch);
    e.kind = 'player';
    e.entityName = 'player';
    e.typeName = 'Player';
    e.uuid = p.playerUUID;
    const info = this.game.scoreboard.players ? this.game.scoreboard.players.get(p.playerUUID) : null;
    e.name = info ? info.name : '';
    // the held item arrives as entity equipment (1.9+)
    e.width = 0.6; e.height = 1.8; e.eyeHeight = 1.62;
    e.metadata = p.metadata;
    if(p.headPitch!==undefined)e.headYaw=e.prevHeadYaw=p.headPitch;
    this._applyMeta(e);
    this.add(e);
  }

  spawnMob(p) {
    this.add(this._mob(p));
  }

  // BaseSpawner.getOrCreateDisplayEntity: the spawn data's mob, built like a spawned one but never added to the world
  // (no ticks, yaw/pitch 0). Only living mobs and armor stands; other entity types are not drawn in the cage here.
  displayMob(name, id) {
    const type = Object.keys(ENTITY_TYPES).find((k) => ENTITY_TYPES[k]?.name === name);
    if (type === undefined || !(ENTITY_TYPES[type].mob || name === 'armor_stand')) return null;
    return this._mob({ entityTypeName: name, entityId: id, type: Number(type), x: 0, y: 0, z: 0, yaw: 0, pitch: 0, headPitch: 0, velocity: { x: 0, y: 0, z: 0 }, metadata: [], entityUUID: null });
  }

  _mob(p) {
    const e = this._base(p.entityId, p.x, p.y, p.z, p.yaw, p.pitch);
    const def = p.entityTypeName
      ? nativeEntityDefinitionByName(this.game,p.entityTypeName)
      : nativeEntityDefinition(this.game,p.type);
    e.entityType = p.wireType ?? p.type; //// retain the target wire ID, never an internal family
    e.entityNamespace = 'entity';
    e.entityName = def ? def.name : null;
    e.uuid = p.entityUUID;
    const fam = MOB_FAMILIES[e.entityName];
    e.type = fam ? fam[0] : e.entityName || `unknown:${p.type}`;
    if (fam && fam[1]) Object.assign(e, fam[1]);
    // DefaultAttributes: each type's built-in max health; the server only re-sends attributes that changed
    { const base = DEFAULT_MAX_HEALTH_766[e.entityName]; if (base !== undefined) e.health = e.maxHealth = base; }
    e.kind = e.entityName === 'armor_stand' ? 'armorstand' : def && def.mob ? 'mob' : 'unknown_mob';
    e.typeName = MOB_NAMES[e.type] || e.entityName || 'Unknown entity';
    e.headYaw = e.prevHeadYaw = p.headPitch; // packet's "headPitch" is the head yaw
    e.width = def ? def.width : 0; e.height = def ? def.height : 0; e.eyeHeight = def ? def.eyeHeight : 0;
    if (e.kind === 'unknown_mob') e.pickable = false;
    if (e.entityName === 'shulker') e.shulkerColor = 16;
    if (e.entityName === 'snow_golem') e.hasPumpkin = true;
    if (e.kind === 'armorstand') e.armorFlags = 0;
    e.motionX = p.velocity.x / 8000; e.motionY = p.velocity.y / 8000; e.motionZ = p.velocity.z / 8000;
    e.metadata = p.metadata;
    this._applyMeta(e);
    return e;
  }

  spawnObject(p) {
    const e = this._base(p.entityId, p.x, p.y, p.z, p.yaw, p.pitch);
    const nativeDef=p.entityTypeName?nativeEntityDefinitionByName(this.game,p.entityTypeName):null;
    const def = nativeDef ? {...nativeDef,kind:OBJECT_TYPES[p.type]?.kind||nativeDef.name} : OBJECT_TYPES[p.type];
    e.kind = def ? def.kind : 'unknown_object';
    e.entityType = p.wireType ?? p.type;
    e.entityNamespace = 'object';
    e.entityName = def ? def.name : (p.entityTypeName || null);
    e.uuid = p.objectUUID;
    // Existing object renderers still select by object ID, in their own namespace.
    e.type = p.type;
    e.typeName = e.entityName || 'Unknown object';
    e.objectData = p.objectData;
    if(e.entityName==='chest_boat')e.chestBoat=true;
    if(e.kind==='minecart')e.cartType=Math.max(0,MINECART_NAMES.indexOf(e.entityName));
    e.width = def ? def.width : 0; e.height = def ? def.height : 0; e.eyeHeight = def ? def.eyeHeight : 0;
    e.pickable = ['boat', 'minecart', 'crystal', 'itemframe', 'leash', 'armorstand', 'shulker_bullet'].includes(e.kind) || e.entityName === 'fireball';
    // Interaction defines its own dimensions, independent of EntityType's zero
    // registration size. Native bfs defaults to 1x1 and is always pickable.
    if (e.kind === 'display') { initDisplay(e, WIRE_METADATA[e.entityName]); e.noPhysics = true; }
    if (e.kind === 'interaction') {
      // Interaction changes its AABB without refreshing the zero registered eye height.
      e.width = e.height = 1; e.eyeHeight = 0;
      e.pickable = true; e.pickRadius = 0; e.noPhysics = true; e.response = false;
    }
    // crd.a(iz) consumes velocity in constructors for spit/bullets and acceleration
    // for fireballs, then clears data for these and several immobile objects.
    const ignoresVelocity = ['fishing_bobber', 'glow_item_frame', 'item_frame', 'leash_knot', 'potion', 'experience_bottle', 'falling_block'];
    if (p.velocity) {
      const v = [p.velocity.x / 8000, p.velocity.y / 8000, p.velocity.z / 8000];
      if (FIREBALLS.has(e.entityName)) {
        const length = Math.hypot(...v);
        [e.accelX, e.accelY, e.accelZ] = v.map(n => length ? n / length * 0.1 : 0);
      } else if (e.entityName === 'llama_spit' || e.entityName === 'shulker_bullet' || (p.objectData > 0 && !ignoresVelocity.includes(e.entityName))) {
        [e.motionX, e.motionY, e.motionZ] = v;
      }
    }
    if (ARROWS.has(e.entityName)) e.owner = p.objectData > 0 ? p.objectData - 1 : -1;
    switch (e.entityName) {
      case 'item': e.hoverStart = Math.random() * Math.PI * 2; break;
      case 'minecart': e.cartType = p.objectData; e.entityName = MINECART_NAMES[p.objectData] || 'minecart'; break;
      case 'tnt': e.fuse = 80; break;
      case 'end_crystal': e.showBottom = true; break;
      case 'falling_block': e.blockState = p.objectData; break; // flattened direct state, not id/meta
      case 'glow_item_frame': case 'item_frame':
        e.facing = p.objectData;
        e.blockPos = { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) };
        e.box = itemFrameBox(p.x, p.y, p.z, e.facing);
        break;
      case 'painting':e.blockPos={x:Math.floor(p.x),y:Math.floor(p.y),z:Math.floor(p.z)};e.facing=paintingFacing762(p.objectData);configurePainting762(e,0);break;
      case 'armor_stand': e.armorFlags = 0; break;
      case 'fishing_bobber': e.owner = p.objectData; break;
      case 'area_effect_cloud': e.radius = 3; break;
      case 'evoker_fangs': e.fangsLife = 22; e.fangsActive = false; e.fangsProgress = e.prevFangsProgress = 0; break;
      default: break;
    }
    this.add(e);
  }

  spawnPainting(p) {
    const e = this._base(p.entityId, p.location.x + 0.5, p.location.y + 0.5, p.location.z + 0.5);
    e.kind = 'painting';
    e.entityName = 'painting';
    e.uuid = p.entityUUID;
    e.typeName = 'Painting';
    e.paintingId = p.title;
    const art = PAINTINGS[p.title];
    e.paintingName = art ? art[0] : null;
    e.title = art ? art[1] : null;
    e.facing = p.direction; // horizontal index: 0 south, 1 west, 2 north, 3 east
    e.blockPos = p.location;
    e.width = art ? art[2] / 16 : 0; e.height = art ? art[3] / 16 : 0;
    if (art) e.box = hangingBox(p.location.x, p.location.y, p.location.z, e.facing, art[2], art[3]);
    this.add(e);
  }

  spawnXpOrb(p) {
    const e = this._base(p.entityId, p.x, p.y, p.z);
    e.kind = 'xp';
    e.entityName = 'experience_orb';
    e.typeName = 'XPOrb';
    e.count = p.count;
    e.pickable = false;
    e.width = 0.5; e.height = 0.5;
    this.add(e);
  }

  spawnLightning(p) {
    const e = this._base(p.entityId, p.x, p.y, p.z);
    e.kind = 'lightning';
    e.entityName = 'lightning_bolt';
    e.entityType = p.type;
    e.entityNamespace = 'weather';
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
      stopBeeSound(e);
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
    if(e.kind==='painting'){e.blockPos={x:Math.floor(x),y:Math.floor(y),z:Math.floor(z)};configurePainting762(e);return;}
    if(e.kind==='leash'){placeLeashKnot(e,x,y,z);return;}
    e.newX = x; e.newY = y; e.newZ = z;
    e.newYaw = yaw; e.newPitch = pitch;
    e.inc = inc;
    // EntityBoat.setPositionAndRotationDirect: lerpSteps = 10; EntityMinecart: turnProgress = increments + 2
    if (e.kind === 'boat') e.inc = 10;
    else if (e.kind === 'minecart') e.inc = inc + 2;
    // Display.lerpTo: posRotInterpolationDuration steps (0 applies on the next tick)
    else if (e.kind === 'display') { e.inc = Math.max(1, e.display?.posRotDuration || 0); return; }
    if (SNAP_KINDS.has(e.kind) && e.kind !== 'fishhook') {
      // Entity.lerpTo for non-living entities: setPos + setRot at once (the previous-tick position stays, so the
      // frame interpolates into the correction); the next tick still simulates
      e.x = x; e.y = y; e.z = z; e.yaw = yaw; e.pitch = pitch; e.inc = 0;
    } else if (e.kind === 'fishhook') e.inc = 1;
  }

  relMove(p, move, look) {
    const e = this.map.get(p.entityId);
    if (!e) return;
    if(e.controlled)return; // native ignores relative movement for a locally steered vehicle
    e.packetX=relativeEntityPosition(e.packetX??e.serverX/4096,p.dX);
    e.packetY=relativeEntityPosition(e.packetY??e.serverY/4096,p.dY);
    e.packetZ=relativeEntityPosition(e.packetZ??e.serverZ/4096,p.dZ);
    e.serverX=encodeEntityPosition(e.packetX);e.serverY=encodeEntityPosition(e.packetY);e.serverZ=encodeEntityPosition(e.packetZ);
    this._setTarget(e,e.packetX,e.packetY,e.packetZ,look?p.yaw:e.yaw,look?p.pitch:e.pitch);
    e.onGround = p.onGround;
  }

  look(p) {
    const e = this.map.get(p.entityId);
    if (!e || e.controlled) return;
    this._setTarget(e,e.x,e.y,e.z,p.yaw,p.pitch);
    e.onGround = p.onGround;
  }

  teleport(p) {
    const e = this.map.get(p.entityId);
    if (!e) return;
    e.packetX=p.x;e.packetY=p.y;e.packetZ=p.z;
    e.serverX=encodeEntityPosition(p.x);e.serverY=encodeEntityPosition(p.y);e.serverZ=encodeEntityPosition(p.z);
    if(e.controlled)return;
    // Since 1.16, absolute teleports always supply their exact coordinates to lerpTo.
    this._setTarget(e,p.x,p.y,p.z,p.yaw,p.pitch);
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
    else if(slot===6){
      e.bodyEquipment=item;
      // Llamas wear their carpet in the body slot since 1.20.5
      if(e.entityName==='llama'||e.entityName==='trader_llama'){const n=item?.id?this.game.items?.def?.(item.id)?.name:null,dye=n?.endsWith('_carpet')?n.slice(0,-7):null;e.llamaCarpet=dye?CARPET_DYES.indexOf(dye):-1;}
    }
  }

  setMetadata(id, meta) {
    const e = this.map.get(id);
    if (!e) return;
    Object.assign(e.metadata, meta);
    this._applyMeta(e, meta);
    applyEntityScale(e);
  }

  // 1.13.2 data parameters, audited through each class's superclass chain in the
  // client jar. Dispatch ONLY by canonical identity; e.type is a renderer selector.
  // Apply deltas, not the accumulated snapshot (e.g. an unrelated update must not
  // restart a TNT fuse). The complete wire values remain available in e.metadata.
  _applyMeta(e, m = e.metadata) {
    // Preserve native metadata on e.metadata. Adapt the unchanged consumers below
    // around 1.14's base pose and living sleeping-position insertions.
    const wire=m,compat=Object.fromEntries(Object.entries(wire).filter(([i])=>Number(i)!==7).map(([i,v])=>[Number(i)>7?Number(i)-1:Number(i),v])),living498=e.kind==='mob'||e.kind==='player'||e.kind==='armorstand';
    const native=living498?Object.fromEntries(Object.entries(compat).filter(([i])=>Number(i)!==12).map(([i,v])=>[Number(i)>12?Number(i)-1:Number(i),v])):compat;
    if(living498&&compat[12]!==undefined)e.stingerCount=compat[12];
    if(wire[7]!==undefined)e.frozenTicks=wire[7];
    if(native[6]!==undefined){
      if(e.pose!==native[6])e.wildAnimationStart=e.ticks;
      // Breeze.onSyncedDataUpdated(DATA_POSE): resetAnimations stops shoot/idle/inhale/longJump, then SHOOTING starts
      // shoot, INHALING starts longJump and SLIDING starts slide (startIfStopped). Leaving SLIDING (Breeze.tick)
      // starts slideBack.
      if(e.entityName==='breeze'){
        const pose=native[6];delete e.breezeShoot;delete e.breezeJump;
        if(pose===16)e.breezeShoot=e.ticks;else if(pose===17)e.breezeJump=e.ticks;else if(pose===15)e.breezeSlide??=e.ticks;
        if(pose!==15&&e.breezeSlide!==undefined){e.breezeSlideBack=e.ticks;delete e.breezeSlide;}
      }
      e.pose=native[6];
      if(e.kind==='player'){
        const pose=['standing','fall_flying','sleeping','swimming','spin_attack','sneaking','long_jumping','dying'][e.pose];
        const size=playerPoseDimensions(pose);
        if(size){e.width=Math.fround(size[0]);e.height=Math.fround(size[1]);}
        e.visuallySwimming=pose==='swimming';
        e.eyeHeight=pose==='sneaking'?1.27:['swimming','fall_flying','spin_attack'].includes(pose)?.4:pose==='sleeping'?.2:1.62;
      }
    }
    const villagerData=Object.values(native).find(v=>v&&typeof v==='object'&&Number.isInteger(v.villagerProfession));
    if(villagerData){e.villagerData=villagerData;e.profession=villagerData.villagerProfession;e.villagerProfession=e.profession;e.villagerType=villagerData.villagerType;e.villagerLevel=villagerData.level;}
    if(living498&&Object.hasOwn(native,12)){
      e.sleepingPosition=native[12];e.bedPos=native[12];e.sleeping=!!native[12];
    } else if(native[6]!==undefined&&native[6]!==2){e.sleeping=false;e.bedPos=null;e.sleepingPosition=null;}
    m={};for(const [key,value] of Object.entries(native)){const i=Number(key);if(i===6||living498&&i===12)continue;m[i-(i>=7?living498&&i>=13?2:1:0)]=value;}
    const name = e.entityName;
    if(name==='painting'&&wire[PAINTING_VARIANT_INDEX_762]!==undefined)configurePainting762(e,wire[PAINTING_VARIANT_INDEX_762]);
    const own=WIRE_METADATA[name]||{},assign=(symbol,key)=>{const id=own[symbol];if(id!==undefined&&wire[id]!==undefined){if(['snifferState','dashing'].includes(key)&&e[key]!==wire[id])e.wildAnimationStart=e.ticks;e[key]=wire[id];}};
    if (e.kind === 'display') applyDisplayMeta(e, wire, own);
    if (name === 'interaction') {
      assign('DATA_WIDTH_ID', 'width'); assign('DATA_HEIGHT_ID', 'height');
      assign('DATA_RESPONSE_ID', 'response');
    }
    if(name==='frog'){assign('DATA_VARIANT_ID','frogVariant');assign('DATA_TONGUE_TARGET_ID','tongueTarget');}
    if(name==='allay'){assign('DATA_DANCING','dancing');assign('DATA_CAN_DUPLICATE','canDuplicate');}
    if(name==='warden')assign('CLIENT_ANGER_LEVEL','angerLevel');
    if(name==='sniffer')assign('DATA_STATE','snifferState');
    if(name==='camel'){assign('DASH','dashing');assign('LAST_POSE_CHANGE_TICK','lastPoseChangeTick');assign('DATA_ID_FLAGS','horseFlags');}
    if(name==='goat'){assign('DATA_HAS_LEFT_HORN','hasLeftHorn');assign('DATA_HAS_RIGHT_HORN','hasRightHorn');}
    if(name==='cat'){assign('DATA_VARIANT_ID','catType');assign('IS_LYING','catLying');assign('RELAX_STATE_ONE','catRelaxing');assign('DATA_COLLAR_COLOR','collar');}

    applyNetherMetadata(e,wire);
    const ids=NATIVE_METADATA[name];
    if(ids){
      const assignments={cat:{DATA_TYPE_ID:'catType',IS_LYING:'catLying',RELAX_STATE_ONE:'catRelaxing',DATA_COLLAR_COLOR:'collar'},fox:{DATA_TYPE_ID:'foxType'},panda:{MAIN_GENE_ID:'pandaGene',HIDDEN_GENE_ID:'pandaHiddenGene'},villager:{DATA_UNHAPPY_COUNTER:'unhappyCounter'}}[name]||{};
      for(const [field,key] of Object.entries(assignments))if(native[ids[field]]!==undefined)e[key]=native[ids[field]];
    }
    if(name==='fox'&&wire[WIRE_METADATA.fox.DATA_FLAGS_ID]!==undefined)applyFoxFlags(e,wire[WIRE_METADATA.fox.DATA_FLAGS_ID]);
    if(name==='mooshroom')e.mooshroomType=Object.values(native).find(v=>v==='brown'||v==='red')||e.mooshroomType||'red';
    if(name==='bee'){
      // Bee's own 1.15.2 accessors are the byte at 16 and anger-time int at
      // 17. Read the native snapshot; `m` below is the compatibility view
      // with the inherited 1.14.4 living-index shift applied.
      const flags=wire[WIRE_METADATA.bee.DATA_FLAGS_ID];
      if(flags!==undefined){e.hasNectar=!!(flags&8);e.hasStung=!!(flags&4);e.beeRolling=!!(flags&2);}
      if(wire[WIRE_METADATA.bee.DATA_REMAINING_ANGER_TIME]!==undefined){e.angerTime=wire[WIRE_METADATA.bee.DATA_REMAINING_ANGER_TIME];e.angry=e.angerTime>0;}
    }
    const set = (index, key) => { if (m[index] !== undefined) e[key] = m[index]; };
    const bit = (index, mask, key) => { if (m[index] !== undefined) e[key] = !!(m[index] & mask); };
    if (m[0] !== undefined) {
      e.prevSwimming = !!e.swimming;
      e.onFire = !!(m[0] & 1);
      e.sneaking = !!(m[0] & 2);
      e.sprinting = !!(m[0] & 8);
      e.swimming = !!(m[0] & 16);
      e.invisible = !!(m[0] & 32);
      e.glowing = !!(m[0] & 64);
      e.elytraFlying = !!(m[0] & 128);
    }
    // 1.13 index 2 is optional chat (metadata type 5), including null to clear.
    // Keep metadata raw; renderers consume only the converted display property.
    if (m[2] !== undefined) e.customName = chatToLegacy(m[2]);
    if (m[3] !== undefined) e.nameVisible = !!m[3];
    if (m[4] !== undefined) e.silent = !!m[4];
    if (m[5] !== undefined) e.noGravity = !!m[5];
    set(1, 'air');
    const living = e.kind === 'mob' || e.kind === 'player' || e.kind === 'armorstand';
    if (living) {
      if (m[6] !== undefined) {
        e.usingItem = !!(m[6] & 1); e.activeHand = m[6] & 2 ? 1 : 0; e.riptide = !!(m[6] & 4);
      }
      if (m[7] !== undefined) {
        const prev = e.health;
        e.health = m[7];
        if (e.health <= 0 && prev > 0) e.dead = true;
      }
      // LivingEntity.DATA_EFFECT_PARTICLES (1.20.5+): the particle options of the active effects, not a colour
      { const id=WIRE_METADATA[name]?.DATA_EFFECT_PARTICLES; if(id!==undefined&&wire[id]!==undefined)e.effectParticles=Array.isArray(wire[id])?wire[id]:[]; }
      set(9, 'potionAmbient'); set(10, 'arrowCount');
    }
    if (name === 'player' || e.kind === 'player') {
      set(11, 'absorption'); set(12, 'score'); set(13, 'skinFlags'); set(14, 'mainHand');
      set(15, 'leftShoulder'); set(16, 'rightShoulder'); // NBT, not optional block states
    }
    if (name === 'armor_stand' || e.kind === 'armorstand') {
      if (m[11] !== undefined) {
        e.armorFlags = m[11];
        e.small = !!(m[11] & 1); e.showArms = !!(m[11] & 4); e.noBasePlate = !!(m[11] & 8); e.marker = !!(m[11] & 16);
        const scale = e.marker ? 0 : e.small ? 0.5 : 1;
        e.width = 0.5 * scale; e.height = 1.975 * scale;
        e.eyeHeight = e.small ? e.height * 0.5 : e.height * 0.9;
        e.pickable = !e.marker;
      }
      for (const [i, part] of ['head', 'body', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'].entries()) {
        if (m[i + 12] !== undefined) (e.poses || (e.poses = {}))[part] = m[i + 12];
      }
    }
    if (ARROWS.has(name)) {
      bit(6, 1, 'critical'); set(7, 'ownerUuid');
      if (name === 'arrow') set(8, 'arrowColor');
      if (name === 'trident') set(8, 'loyalty');
    }
    if (e.kind === 'minecart') {
      set(6, 'rollingAmplitude'); set(7, 'rollingDirection'); set(8, 'cartDamage');
      set(9, 'displayBlock'); set(10, 'displayOffset'); set(11, 'customDisplay'); // direct block state
    }
    switch (name) {
      case 'item': case 'potion': case 'ominous_item_spawner': set(6, 'item'); break;
      case 'glow_item_frame': case 'item_frame': set(6, 'item'); set(7, 'rotation'); break;
      case 'firework_rocket': set(6, 'item'); set(7, 'boostedId'); break;
      case 'fishing_bobber': if (m[6] !== undefined) e.hookedEntityId = m[6] - 1; break;
      case 'falling_block': set(6, 'origin'); break;
      case 'tnt': set(6, 'fuse'); break;
      case 'wither_skull': set(6, 'invulnerable'); break;
      case 'end_crystal': set(6, 'beamTarget'); set(7, 'showBottom'); break;
      case 'boat':
        set(6, 'timeSinceHit'); set(7, 'forwardDirection'); set(8, 'damageTaken'); set(9, 'boatType');
        set(10, 'paddleLeft'); set(11, 'paddleRight'); set(12, 'bubbleTime'); break;
      case 'furnace_minecart': set(12, 'furnacePowered'); break;
      case 'command_block_minecart': set(12, 'command'); set(13, 'lastOutput'); break;
      // AreaEffectCloud (1.20.5+): radius, waiting, particle; the colour rides inside an entity_effect particle
      case 'area_effect_cloud': {
        const own=WIRE_METADATA.area_effect_cloud;
        if (wire[own.DATA_RADIUS] !== undefined) { e.radius = wire[own.DATA_RADIUS]; e.width = e.radius * 2; e.height = 0.5; }
        if (wire[own.DATA_WAITING] !== undefined) e.singlePoint = !!wire[own.DATA_WAITING];
        if (wire[own.DATA_PARTICLE] !== undefined) { e.cloudParticle = wire[own.DATA_PARTICLE]; e.cloudColor = effectParticleColor(e.cloudParticle) ?? 0; }
        break;
      }
      default: break; // no additional data parameters for other object classes
    }
    if (e.kind === 'mob') {
      bit(11, 1, 'noAI'); bit(11, 2, 'leftHanded'); bit(11, 4, 'aggressive'); // Mob.DATA_MOB_FLAGS_ID
      if ((AGEABLE.has(name) || ZOMBIES.has(name)) && m[12] !== undefined) {
        e.child = !!m[12];
        const def = ENTITIES_BY_NAME[name], scale = e.child ? 0.5 : 1;
        e.width = def.width * scale; e.height = def.height * scale; e.eyeHeight = def.eyeHeight * scale;
        if (ZOMBIES.has(name) && e.child) e.eyeHeight = 0.93;
        if ((name === 'cow' || name === 'mooshroom') && e.child) e.eyeHeight = e.height;
        if (name === 'turtle' && e.child) { e.width = 0.36; e.height = 0.12; e.eyeHeight = 0.102; }
      }
      if (ZOMBIES.has(name)) {
        // Zombie (1.14+): arms follow Mob.isAggressive; DATA_DROWNED_CONVERSION_ID / DATA_CONVERTING_ID shake the model
        set(13, 'zombieSpecialType'); e.armsRaised = !!e.aggressive;
        assign('DATA_DROWNED_CONVERSION_ID', 'convertingToDrowned');
        if (name === 'zombie_villager') assign('DATA_CONVERTING_ID', 'curing');
        e.converting = !!(e.convertingToDrowned || e.curing);
      }
      if (FISH.has(name)) set(12, 'fromBucket'); // NOT EntityAgeable's baby flag
      if (name === 'wolf' || name === 'ocelot' || name === 'cat' || name === 'parrot') {
        bit(13, 1, 'sitting'); bit(13, 4, 'tamed'); set(14, 'ownerUuid');
      }
      if (HORSES.has(name)) {
        bit(13, 2, 'tamed'); bit(13, 4, 'saddled'); bit(13, 8, 'horseBred');
        // 1.19.4+ AbstractHorse has no owner field; chested horses keep DATA_ID_CHEST
        if (name === 'donkey' || name === 'mule' || name === 'llama' || name === 'trader_llama') assign('DATA_ID_CHEST', 'horseChest');
        if (m[13] !== undefined || m[15] !== undefined) {
          const f = native[15] || 0;
          // Preserve the existing renderer's horse flag layout at this boundary.
          e.horseFlags = (f & 2) | (f & 4) | (e.horseChest ? 8 : 0) | (f & 16 ? 32 : 0) | (f & 32 ? 64 : 0) | (f & 64 ? 128 : 0);
        }
      }
      switch (name) {
        case 'bat': bit(12, 1, 'hanging'); break;
        case 'blaze': bit(12, 1, 'blazeOnFire'); break;
        case 'creeper': set(12, 'creeperState'); set(13, 'powered'); set(14, 'ignited'); break;
        // AbstractSkeleton: the aim pose follows Mob.isAggressive; Skeleton.DATA_STRAY_CONVERSION_ID shakes the model
        case 'bogged': assign('DATA_SHEARED', 'boggedSheared'); // falls through: AbstractSkeleton
        case 'skeleton': case 'wither_skeleton': case 'stray': e.armsRaised = !!e.aggressive; assign('DATA_STRAY_CONVERSION_ID', 'strayConverting'); e.converting = !!e.strayConverting; break;
        case 'spider': case 'cave_spider': bit(12, 1, 'climbing'); break;
        case 'slime': case 'magma_cube':
          if (m[12] !== undefined) {
            e.size = m[12]; e.width = e.height = Math.fround(0.52 * e.size); e.eyeHeight = Math.fround(0.325 * e.size); // EntityType 0.52 x 0.52, eye 0.325, scaled by size
          }
          break;
        case 'enderman':
          set(12, 'carriedBlockState'); set(12, 'carried'); set(13, 'screaming'); break;
        case 'ender_dragon': set(12, 'dragonPhase'); break;
        case 'ghast': set(12, 'attacking'); break;
        case 'guardian': case 'elder_guardian': set(12, 'guardianMoving'); if (m[13] !== undefined && e.guardianTarget !== m[13]) { e.guardianTarget = m[13]; e.guardianBeamTicks = 0; } break;
        case 'shulker':
          assign('DATA_ATTACH_FACE_ID', 'attachFace'); assign('DATA_PEEK_ID', 'peekTick'); assign('DATA_COLOR_ID', 'shulkerColor'); break;
        case 'wither':
          if ([12, 13, 14].some(i => m[i] !== undefined)) e.witherTargets = [14, 15, 16].map(i => e.metadata[i] || 0);
          set(15, 'invulTime'); break;
        case 'witch': assign('DATA_USING_ITEM', 'witchAggressive'); break; // Witch.isDrinkingPotion
        // Raider.IS_CELEBRATING, SpellcasterIllager.DATA_SPELL_CASTING_ID, Pillager.IS_CHARGING_CROSSBOW (by native symbol)
        case 'evoker': case 'illusioner': assign('DATA_SPELL_CASTING_ID', 'spell'); assign('IS_CELEBRATING', 'celebrating'); break;
        case 'vindicator': case 'ravager': assign('IS_CELEBRATING', 'celebrating'); break;
        case 'pillager': assign('IS_CELEBRATING', 'celebrating'); assign('IS_CHARGING_CROSSBOW', 'crossbowCharging'); break;
        case 'vex': bit(12, 1, 'charging'); break;
        case 'pig': set(13, 'saddled');if(m[14]!==undefined){e.boostDuration=m[14];e.boostTicks=0;e.boosting=m[14]>0;}break;
        case 'sheep': if (m[13] !== undefined) { e.fleece = m[13] & 15; e.sheared = !!(m[13] & 16); } break;
        case 'wolf': break; // Native 1.20.6 accessors are consumed by applyPawsMetadata below.
        case 'ocelot': set(15, 'catType'); break;
        case 'parrot': set(15, 'parrotVariant'); break;
        case 'rabbit': set(13, 'rabbitType'); break;
        case 'villager': if(!e.villagerData)set(13, 'profession'); break;
        case 'horse': assign('DATA_ID_TYPE_VARIANT', 'horseVariant'); break; // armour is BODY equipment since 1.20.5
        // by native symbol: 1.20.5 removed DATA_SWAG_ID (the carpet is body equipment now)
        case 'llama': case 'trader_llama': assign('DATA_ID_CHEST','horseChest'); assign('DATA_STRENGTH_ID','llamaStrength'); assign('DATA_VARIANT_ID','llamaVariant'); break;
        case 'polar_bear': set(13, 'standing'); break;
        case 'snow_golem': bit(12, 16, 'hasPumpkin'); break;
        case 'iron_golem': bit(12, 1, 'playerCreated'); break;
        case 'dolphin': set(12, 'treasurePosition'); set(13, 'gotFish'); set(14, 'moistness'); break;
        case 'turtle':
          set(13, 'homePosition'); set(14, 'hasEgg'); set(15, 'layingEgg'); set(16, 'travelPosition');
          set(17, 'goingHome'); set(18, 'travelling'); break;
        case 'pufferfish':
          if (m[13] !== undefined) {
            e.puffState = m[13]; e.width = e.height = 0.7 * (e.puffState === 0 ? 0.5 : e.puffState === 1 ? 0.7 : 1);
            e.eyeHeight = e.height * 0.65;
          }
          break;
        case 'tropical_fish': set(13, 'fishVariant'); break;
        case 'phantom':
          if (m[12] !== undefined) {
            e.phantomSize = m[12]; e.width = 0.9 + 0.2 * e.phantomSize; e.height = 0.5 + 0.1 * e.phantomSize;
            e.eyeHeight = e.height * 0.35;
          }
          break;
        // Chicken, cow, mooshroom, horses without subclass fields, squid,
        // silverfish, endermite, cod, salmon, giant: inherited parameters only.
        default: break;
      }
    }
    applyPawsMetadata(e,wire);
  }

  setAttributes(p) {
    const e = this.map.get(p.entityId);
    if (!e) return;
    e.attributes = e.attributes || {};
    for (const prop of p.properties) {
      if (prop.key === 'generic.maxHealth') e.maxHealth = prop.value;
      if (prop.key === 'generic.scale') setScaleAttribute(e, prop);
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

  onStatus(p) {
    const e = this.map.get(p.entityId);
    const g = this.game;
    if (!e) return;
    if(e.entityName==='warden'){if(p.entityStatus===4)e.wildAttackStart=e.ticks;if(p.entityStatus===62)e.sonicBoomStart=e.ticks;if(p.entityStatus===61){e.tendrilStart=e.ticks;e.tendrilAnimation=10;}}
    if(e.entityName==='wolf'&&wolfEvent766(e,p.entityStatus))return;
    if(e.entityName==='armadillo'&&p.entityStatus===64){e.armadilloPeekReceived=true;g.sound.play('entity.armadillo.peek',e.x,e.y,e.z,1,1,{category:'neutral'});}
    switch (p.entityStatus) {
      // the hurt / death sounds of other entities arrive as server sound packets; the client-side playSound in
      // handleStatusUpdate / handleEntityEvent is silent for them (only the local player hears its own locally)
      case 2: e.hurtTime = 10; break;
      case 3: e.dead = true; e.health = 0; break;
      case 4: if (e.entityName === 'ravager') e.ravagerAttack = 10; // Ravager.handleEntityEvent (its attack sound is a server packet)
        if (e.entityName === 'evoker_fangs') e.fangsActive = true;
        else if(['hoglin','zoglin'].includes(e.entityName))e.attackTicks=10;break; // the attack sound is a server packet
      case 39: if (e.entityName === 'ravager') e.ravagerStun = 40; break;
      case 6: g.particles.entityEffect(e, 'smoke'); break;
      case 7: g.particles.entityEffect(e, 'heart'); break;
      case 10: e.eatingGrass = 40; break;
      case 12: case 18:
        // Allay.handleEntityEvent(18): three hearts from duplication
        if (e.entityName === 'allay' && p.entityStatus === 18) {
          for (let i = 0; i < 3; i++) g.particles.simpleRising?.(e.x + e.width * (2 * Math.random() - 1), e.y + e.height * Math.random() + 0.5, e.z + e.width * (2 * Math.random() - 1), 80, { my: 0.1 });
        } else g.particles.entityEffect(e, 'heart');
        break;
      case 13: g.particles.entityEffect(e, 'angryVillager'); break;
      case 14: g.particles.entityEffect(e, 'happyVillager'); break;
      case 15: g.particles.entityEffect(e, 'witchMagic'); break;
      case 58: case 59: if (e.entityName === 'goat') e.goatRamming = p.entityStatus === 58; break;
      case 53:case 54:g.particles.honeyBlockEffect(e,p.entityStatus===53?5:10);break;
      case 19: if(isSquid(e)){if(!e.squid)initSquid(e);e.squid.phase=0;}break;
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

  // Entity.isInWaterRainOrBubble for a remote entity: fluid at its feet or middle, or rain at its feet or head
  _wetAt(e) {
    const w = this.game.world;
    if (isPointInFluid(w, e.x, e.y, e.z) || isPointInFluid(w, e.x, e.y + (e.height || 0) / 2, e.z)) return true;
    const b = getBlock(w.getState(Math.floor(e.x), Math.floor(e.y), Math.floor(e.z)));
    if (b?.name === 'bubble_column') return true;
    return !!(w.isRainingAt?.(e.x, e.y, e.z) || w.isRainingAt?.(e.x, e.y + (e.height || 0), e.z));
  }

  // Entity.countPlayerPassengers > 0: a player anywhere among the (indirect) passengers
  carriesPlayer(e, depth = 0) {
    if (depth > 8) return false;
    for (const id of this.passengersOf(e.id)) {
      if (id === this.game.entityId) return true;
      const p = this.map.get(id);
      if (p && (p.kind === 'player' || this.carriesPlayer(p, depth + 1))) return true;
    }
    return false;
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
  // Entity.positionRider (1.20.5+): the vehicle's passenger attachment point (getPassengerRidingPosition) minus the
  // rider's own vehicle attachment point (getVehicleAttachmentPoint), from each type's native EntityAttachments
  riderPos(v, riderId, riderKind) {
    const self = riderId === this.game?.entityId, rider = self ? null : this.map.get(riderId);
    const riderName = self || riderKind === 'player' || rider?.kind === 'player' ? 'player' : rider?.entityName;
    const p = this.passengerPoint(v, riderId, rider);
    return [v.x + p[0], v.y + p[1] - this.vehiclePoint(rider ?? (self ? { attrScale: this.game?.player?.scale || 1 } : null), riderName, v), v.z + p[2]];
  }

  // Vec3.yRot(-yRot): attachment points turn with the vehicle
  _attachRot(x, y, z, yaw) {
    const a = -yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [x * c + z * s, y, z * c - x * s];
  }

  // LivingEntity.getScale * getAgeScale (babies 0.5, the camel 0.45)
  _livingScale(e) {
    return (e?.attrScale ?? 1) * (e?.child ? (e.entityName === 'camel' ? 0.45 : 0.5) : 1);
  }

  passengerPoint(v, riderId, rider) {
    const name = v.kind === 'player' ? 'player' : v.entityName;
    const living = v.kind === 'mob' || v.kind === 'player' || v.kind === 'armorstand';
    const scale = living ? this._livingScale(v) : 1, yaw = v.yaw || 0;
    const list = this.passengersOf(v.id), index = Math.max(list.indexOf(riderId), 0);
    const base = ATTACHMENTS_766[name] || [0, v.height || 0, 0, 0];
    if (v.kind === 'boat') {
      // Boat: height / 3 (the bamboo raft 8/9 of it), 0.15 forward in a chest boat, 0.2 / -0.6 for two riders
      let off = v.chestBoat ? 0.15 : 0;
      if (list.length > 1) { off = index === 0 ? 0.2 : -0.6; if (rider?.kind === 'mob' && ANIMALS.has(rider.entityName)) off += 0.2; }
      const h = base[1];
      return this._attachRot(0, v.boatType === 8 ? Math.fround(h * Math.fround(0.8888889)) : Math.fround(h / 3), Math.fround(off), yaw);
    }
    if (v.kind === 'minecart' && (rider?.entityName === 'villager' || rider?.entityName === 'wandering_trader')) return [0, 0, 0];
    if (name === 'camel') {
      // Camel.getBodyAnchorAnimationYOffset: the seat follows the sit-down / stand-up animation; 0.5 forward for the
      // first rider (-0.7 for the second, +0.2 for animals)
      const first = index === 0, sitting = Number(v.lastPoseChangeTick ?? 0) < 0;
      const poseTime = (this.game?.world?.worldAge ?? 0) - Math.abs(Number(v.lastPoseChangeTick ?? 0));
      const height = (v.pose === 10 ? 2.375 - 1.43 : 2.375) * scale;
      let y = height - 0.375 * scale;
      const a = scale * 1.43, b = a - scale * 0.2, c = a - b, total = sitting ? 40 : 52;
      const transition = poseTime < total;
      if (transition) {
        const split = sitting ? 28 : (first ? 24 : 32), k = sitting ? (first ? 0.5 : 0.1) : (first ? 0.6 : 0.35);
        const t = Math.min(total, Math.max(0, poseTime)), early = t < split;
        const f = early ? t / split : (t - split) / (total - split), m = a - k * b, lerp = (x, y0, y1) => y0 + x * (y1 - y0);
        y += sitting ? lerp(f, early ? a : m, early ? m : c) : lerp(f, early ? c - a : c - m, early ? c - m : 0);
      }
      if (sitting && !transition) y += c;
      let off = 0.5;
      if (list.length > 1) { if (!first) off = -0.7; if (rider?.kind === 'mob' && ANIMALS.has(rider.entityName)) off += 0.2; }
      return this._attachRot(0, y, off * scale, yaw);
    }
    let x = base[0] * scale, y = base[1] * scale, z = base[2] * scale;
    if (name === 'slime' || name === 'magma_cube') y = (v.height || 0) - 0.015625 * (v.size || 1) * scale;
    if (name === 'strider') y += Math.fround(0.12 * Math.cos((v.limbSwing || 0) * 1.5) * 2 * Math.min(0.25, v.limbSwingAmount || 0)) * scale;
    const point = this._attachRot(x, y, z, yaw);
    if (HORSES.has(name) && name !== 'llama' && name !== 'trader_llama') {
      // AbstractHorse: a rearing horse lifts its rider and moves it back (standAnimO)
      const st = v.standAnimO || 0, r = this._attachRot(0, 0.15 * st * scale, -0.7 * st * scale, yaw);
      point[0] += r[0]; point[1] += r[1]; point[2] += r[2];
    }
    return point;
  }

  vehiclePoint(rider, riderName, v) {
    const scale = this._livingScale(rider);
    // Spider / CaveSpider sit lower on a vehicle no wider than themselves
    if ((riderName === 'spider' || riderName === 'cave_spider') && (v.width || 0) <= (rider?.width || 0)) return (riderName === 'spider' ? 0.3125 : 0.21875) * (rider?.attrScale ?? 1);
    return (ATTACHMENTS_766[riderName]?.[3] ?? 0) * scale;
  }

  isInteractive(e, held) {
    if (e.kind === 'mob') {
      const itemName = held ? this.game.items.name(held.id) : null;
      if (e.entityName === 'villager' || HORSES.has(e.entityName)) return true;
      if ((e.entityName === 'cow' || e.entityName === 'mooshroom') && itemName === 'bucket') return true;
      if (e.entityName === 'sheep' && itemName === 'shears') return true;
      if (itemName === 'name_tag' || itemName === 'lead') return true;
      if (e.type === 95 || e.type === 98) return !!e.tamed;
      if ((e.type === 90 || e.entityName==='strider') && (e.saddled||itemName==='saddle')) return true;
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
      s.kind = 'player'; s.entityName = 'player'; s.typeName = 'Player'; s.pickable = false;
    }
    s.uuid = g.playerUuid || s.uuid; s.name = g.username;
    s.prevX = s.x; s.prevY = s.y; s.prevZ = s.z;
    s.prevYaw = s.yaw; s.prevPitch = s.pitch; s.prevHeadYaw = s.headYaw; s.prevBodyYaw = s.bodyYaw;
    s.prevLimbSwingAmount = s.limbSwingAmount;
    s.x = pl.x; s.y = pl.y; s.z = pl.z;
    s.yaw = pl.yaw; s.pitch = pl.pitch; s.headYaw = pl.yaw;
    s.sleeping=!!pl.sleeping;s.bedPos=g.bedPos;s.sleepingPosition=g.bedPos;
    s.width=pl.width;s.height=pl.height;s.eyeHeight=pl.eyeHeight();s.attrScale=pl.scale||1; // the local player already applies generic.scale to its own size
    s.sneaking = !!pl.crouching; s.swimming = pl.swimming; s.visuallySwimming = pl.pose === 'swimming'; s.pose = pl.pose;
    s.inWater = !!pl.inWater; s.onGround = pl.onGround;
    s.usingItem = pl.usingItem; s.riptide = !!pl.riptide;
    s.useTicks=g.interaction.useTicks;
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
    if (s.metadata && s.metadata[WIRE_METADATA.player.DATA_PLAYER_MODE_CUSTOMISATION] !== undefined) s.skinFlags = s.metadata[WIRE_METADATA.player.DATA_PLAYER_MODE_CUSTOMISATION]; else s.skinFlags = g.settings.skinParts;
    s.invisible = !!(g.selfMetadata && (g.selfMetadata[0] & 32)) || g.effects.has(EFFECT_766.invisibility);
    s.onFire = g.selfMetadata ? !!(g.selfMetadata[0] & 1) : false;
    // LayerCape's sway from the view bobbing of the local player
    s.prevCameraYaw = pl.prevCameraYaw; s.cameraYaw = pl.cameraYaw;
    s.prevDistanceWalked = pl.prevDistanceWalked; s.distanceWalked = pl.distanceWalked;
    this._livingUpdate(s);
    this._updateCape(s);
    // the local player's own LivingEntity.tickEffects, from its raw entity data
    const own = WIRE_METADATA.player, meta = g.selfMetadata || {};
    tickEffectParticles(g, s, meta[own.DATA_EFFECT_PARTICLES], !!meta[own.DATA_EFFECT_AMBIENCE_ID]);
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
      if (e.entityName === 'ender_dragon') { if (e.parts) yield* e.parts; continue; }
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
    const rate = g.tickRate;
    for (const e of [...this.map.values()]) {
      // ClientLevel.tickEntities: a frozen server leaves everything but players and their mounts untouched
      if (rate && !rate.runsNormally() && rate.isEntityFrozen(e, this.carriesPlayer(e))) continue;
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
      }
      // Cat.handleLieDown / updateRelaxStateOneAmount: lying beside the owner and the relaxed head ease in and out
      if (e.entityName === 'cat') {
        e.catLieO = e.catLie || 0; e.catLieTailO = e.catLieTail || 0; e.catRelaxO = e.catRelax || 0;
        e.catLie = e.catLying ? Math.min(1, e.catLieO + 0.15) : Math.max(0, e.catLieO - 0.22);
        e.catLieTail = e.catLying ? Math.min(1, e.catLieTailO + 0.08) : Math.max(0, e.catLieTailO - 0.13);
        e.catRelax = e.catRelaxing ? Math.min(1, e.catRelaxO + 0.1) : Math.max(0, e.catRelaxO - 0.13);
      }
      if (e.display) tickDisplay(e);
      if (e.id !== g.entityId) g.particles?.sprint?.(e);
      if(e.entityName==='goat') e.goatRammingTicks = Math.max(0, Math.min(20, (e.goatRammingTicks || 0) + (e.goatRamming ? 1 : -2)));
      if(e.entityName==='glow_squid'&&e.darkTicks>0)e.darkTicks--;
      if(e.entityName==='armadillo')tickArmadillo766(e);
      if(e.entityName==='wolf')tickWolf766(e,this._wetAt(e),(dx,dz)=>g.particles?.splash?.(e.x+dx,e.y+0.8,e.z+dz,e.motionX||0,e.motionY||0,e.motionZ||0));
      if(e.entityName==='bat')tickBat766(e);
      // Camel.setupAnimationStates (client): idle restarts every 80-119 ticks; sitting down, the sit pose, standing up and
      // the dash run from the tick they start, decided by LAST_POSE_CHANGE_TICK against the level's game time
      if (e.entityName === 'camel') {
        const st = e.camelAnim ||= { idle: null, sit: null, sitPose: null, sitUp: null, dash: null }, t = e.ticks;
        if ((e.camelIdleTimeout ?? 0) <= 0) { e.camelIdleTimeout = Math.floor(Math.random() * 40) + 80; st.idle = t; } else e.camelIdleTimeout--;
        const last = Number(e.lastPoseChangeTick ?? 0), sitting = last < 0, poseTime = (g.world?.worldAge ?? 0) - Math.abs(last);
        const transition = poseTime < (sitting ? 40 : 52);
        if ((poseTime < 0) !== sitting) {
          st.sitUp = st.dash = null;
          if (sitting && poseTime < 40 && poseTime >= 0) { st.sit ??= t; st.sitPose = null; } else { st.sit = null; st.sitPose ??= t; }
        } else {
          st.sit = st.sitPose = null;
          st.dash = e.dashing ? (st.dash ?? t) : null;
          st.sitUp = transition && poseTime >= 0 ? (st.sitUp ?? t) : null;
        }
      }
      // Allay.tick (client): holding-item and dance-spin animation counters
      if (e.entityName === 'allay') {
        e.allayHoldO = e.allayHold || 0; e.allayHold = Math.min(5, Math.max(0, e.allayHoldO + (e.equipment?.[0] ? 1 : -1)));
        if (e.dancing) {
          e.allayDance = (e.allayDance || 0) + 1; e.allaySpinO = e.allaySpin || 0;
          e.allaySpin = Math.min(15, Math.max(0, e.allaySpinO + (e.allayDance % 55 < 15 ? 1 : -1)));
        } else e.allayDance = e.allaySpin = e.allaySpinO = 0;
      }
      // AbstractHorse.aiStep: eating, standing (rearing) and open-mouth animations ease toward their flags
      if (HORSES.has(e.entityName) || e.entityName === 'camel') {
        const f = e.horseFlags || 0, F = Math.fround;
        e.eatAnimO = e.eatAnim || 0; e.eatAnim = e.eatAnimO;
        e.eatAnim = f & 32 ? Math.min(1, F(e.eatAnim + F(F((1 - e.eatAnim) * F(0.4)) + F(0.05)))) : Math.max(0, F(e.eatAnim + F(F((0 - e.eatAnim) * F(0.4)) - F(0.05))));
        e.standAnimO = e.standAnim || 0; e.standAnim = e.standAnimO;
        if (f & 64) { e.eatAnimO = e.eatAnim = 0; e.standAnim = Math.min(1, F(e.standAnim + F(F((1 - e.standAnim) * F(0.4)) + F(0.05)))); }
        else e.standAnim = Math.max(0, F(e.standAnim + F(F(F(F(F(F(0.8) * e.standAnim) * e.standAnim) * e.standAnim) - e.standAnim) * F(0.6)) - F(0.05)));
        e.mouthAnimO = e.mouthAnim || 0; e.mouthAnim = e.mouthAnimO;
        e.mouthAnim = f & 128 ? Math.min(1, F(e.mouthAnim + F(F((1 - e.mouthAnim) * F(0.7)) + F(0.05)))) : Math.max(0, F(e.mouthAnim + F(F((0 - e.mouthAnim) * F(0.7)) - F(0.05))));
      }
      // Warden.tick (client): a heartbeat every 40 - floor(clamp(anger / 80) * 30) ticks restarts the heart glow and
      // plays the local heartbeat; the heart and tendril glows decay by one per tick
      if(e.entityName==='warden'){
        const delay=40-Math.floor(Math.min(1,Math.max(0,(e.angerLevel||0)/80))*30);
        if(e.ticks%delay===0){e.heartAnimation=10;if(!e.silent)g.sound?.play?.('entity.warden.heartbeat',e.x,e.y,e.z,5,(Math.random()-Math.random())*0.2+1,{category:'hostile'});}
        e.tendrilAnimationO=e.tendrilAnimation||0;if(e.tendrilAnimation>0)e.tendrilAnimation--;
        e.heartAnimationO=e.heartAnimation||0;if(e.heartAnimation>0)e.heartAnimation--;
      }
      if(e.entityName==='fox')tickFox(e);
      if(e.entityName==='bee'){tickBeeSound(this,e);e.prevBeeRoll=e.beeRoll||0;e.beeRoll=Math.fround(e.beeRolling?Math.min(1,Math.fround(e.prevBeeRoll+Math.fround(.2))):Math.max(0,Math.fround(e.prevBeeRoll-Math.fround(.24))));}
      if (e.boostedId && e.boostedId === g.entityId) this._fireworkBoost(e);
      if (e.entityName === 'firework_rocket') this._fireworkTick(e);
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
      } else if (SNAP_KINDS.has(e.kind) && e.kind !== 'fishhook' && e.entityName !== 'firework_rocket') {
        // Client-side motion between server updates: each type's native tick (projectile-physics-1.20.6.js)
        tickProjectile766(e, g.world, e.kind === 'xp' ? [g.player, ...[...this.map.values()].filter(o => o.kind === 'player')].filter(Boolean) : []);
      }
      tickEntityEffects(e, this);
      if (e.entityName === 'ender_dragon') this._dragonUpdate(e);
      if (e.kind === 'tnt') e.fuse = Math.max(0, (e.fuse ?? 80) - 1);
      if (e.entityName === 'evoker_fangs' && e.fangsActive) {
        // EntityEvokerFangs aoo: status 4 starts its 22-tick life; animation lasts 20.
        e.prevFangsProgress = e.fangsProgress;
        e.fangsLife--;
        e.fangsProgress = Math.min(1, (22 - e.fangsLife) / 20);
      }
      if (e.kind === 'boat') this._boatTick(e);
      if (e.kind === 'minecart') { // EntityMinecart.onUpdate: both count down on the client too
        if (e.rollingAmplitude > 0) e.rollingAmplitude--;
        if (e.cartDamage > 0) e.cartDamage = Math.max(0, e.cartDamage - 1);
      }
      if (e.entityName === 'shulker') {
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
      if(e.attackTicks>0)e.attackTicks--;
      if(e.boosting&&++e.boostTicks>e.boostDuration)e.boosting=false;
      if (e.entityName === 'ravager' && !e.dead) tickRavager(g, e);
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
      if(e.entityName==='glow_squid')g.particles.nativeParticle('glow',e.x+(Math.random()-.5)*e.width*.6,e.y+Math.random()*e.height,e.z+(Math.random()-.5)*e.width*.6);
      if (e.kind === 'player') this._updateCape(e);
      if (e.onFire && Math.random() < 0.3) g.particles.entityFire && g.particles.entityFire(e);
      // LivingEntity.tickEffects (1.20.5+): one of the effect particles, 1 in (invisible ? 15 : 4) * (ambient ? 5 : 1)
      const living = e.kind === 'player' || e.kind === 'mob' || e.kind === 'armorstand';
      if (living) tickEffectParticles(g, e, e.effectParticles, !!e.potionAmbient);
    }
    // Entity.updatePassenger: riders sit on their vehicle's new position (getMountedYOffset + the rider's getYOffset)
    for (const e of this.map.values()) {
      if (e.riding < 0) continue;
      const v = this.map.get(e.riding);
      if (!v) continue;
      [e.x, e.y, e.z] = this.riderPos(v, e.id, e.kind);
      // AbstractHorse / Chicken.positionRider: a living rider's body turns with its mount
      if ((HORSES.has(v.entityName) || v.entityName === 'camel' || v.entityName === 'chicken') && e.kind !== 'boat' && e.kind !== 'minecart') e.bodyYaw = v.bodyYaw;
    }
  }

  // EntityLivingBase.onUpdate: body yaw + limb swing
  _livingUpdate(e) {
    // AbstractHorse.tickRidden: a mount we steer faces the rider's yaw (yBodyRot = yHeadRot = yRot)
    if (e.controlled && e.kind === 'mob') e.bodyYaw = e.headYaw = e.yaw;
    e.useTicks=e.usingItem?(e.useTicks||0)+1:0;
    e.elytraTicks = e.elytraFlying ? (e.elytraTicks || 0) + 1 : 0; // EntityLivingBase.ticksElytraFlying
    e.prevSwimAmount = e.swimAmount ?? 0;
    e.swimAmount = Math.max(0, Math.min(1, e.prevSwimAmount + ((e.visuallySwimming ?? e.swimming) ? 0.09 : -0.09)));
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

// Ravager.aiStep (client side too): roar countdown with its poof burst, attack countdown, stun shake with particles and
// the roar that follows it
function tickRavager(g, e) {
  if (e.ravagerRoar > 0 && --e.ravagerRoar === 10) {
    // roar(): 40 poofs from the bounding box centre
    const cy = e.y + (e.height || 2.2) / 2, gauss = () => { let u = 0, w = 0; while (!u) u = Math.random(); w = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * w); };
    for (let i = 0; i < 40; i++) g.particles?.poof?.(e.x, cy, e.z, gauss() * 0.2, gauss() * 0.2, gauss() * 0.2);
  }
  if (e.ravagerAttack > 0) e.ravagerAttack--;
  if (e.ravagerStun > 0) {
    e.ravagerStun--;
    if (Math.floor(Math.random() * 6) === 0) {
      // stunEffect: behind the head, at the top of the box
      const w = e.width || 1.95, body = (e.bodyYaw ?? e.yaw ?? 0) * Math.PI / 180;
      g.particles?.spell?.(e.x - w * Math.sin(body) + (Math.random() * 0.6 - 0.3), e.y + (e.height || 2.2) - 0.3, e.z + w * Math.cos(body) + (Math.random() * 0.6 - 0.3), 0, 0, 0, 0.49803922, 0.5137255, 0.57254905);
    }
    if (e.ravagerStun === 0) e.ravagerRoar = 20; // the roar sound itself comes from the server
  }
}
