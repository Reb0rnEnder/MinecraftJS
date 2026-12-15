import { itemTrim, trimTextureName, armorTrimTexture } from './armor-trims-1.20.6.js';
import { armorType } from '../game/container.js';
import {horseArmor766} from './horse-armor-1.20.6.js';
import{PAWS_DATA_766}from'../game/paws-data-1.20.6.js';
import{wolfTexture766,wolfArmor766}from'./wolf-1.20.6.js';
import{wolfTailAngle766,wolfHeadRoll766,wolfBodyRoll766,wolfWetShade766}from'../game/paws-1.20.6.js';
import {updateGolemCracks} from './iron-golem-cracks.js';
import{updateGuiEquipment,guiHandPoses}from'./gui-player-equipment.js';
import{paintingTiles,paintingTileLight}from'./painting.js';
import {defaultSkin,DEFAULT_SKIN,uuidHash,profileDefaultSkin} from './default-skins.js';
import {BOAT_TYPES} from '../game/boat-types-1.19.4.js';
import {isSquid,squidTentacle,squidMatrix} from '../game/squid-animation.js';
import { scaleAgeableGroups } from './ageable-pose.js';
import { attachSpyglassHolder } from './spyglass-pose.js';
import {scaleHoglinChild,scalePiglinChild} from './nether-poses.js';
import {bedFacing} from '../game/bed-sleep.js';
import {foxAnimationArgs} from '../game/fox.js';
import {scaleFoxChild} from './fox-pose.js';
import {nameUuid} from '../util/uuid-md5.js';
import {shadowGeometry} from './shadows.js';
import { SHADOWS_766 } from './shadows-1.20.6.js';
import {PANDA_VARIANTS} from '../game/panda-variants-1.19.4.js';
import {villagerLayers} from './villager-layers.js';
import { updateRiptide } from './riptide-layer.js';
import { EntityEffects, dragonCorpseMatrix } from './entity-effects.js';
import { poseInterval } from './lod.js';
// Entity rendering (RenderManager + Render* classes) on the gfx scene graph.
import * as M from './entity-models.js';

const M_dragon = () => M.dragonParts();
import { entityMaterial, entityMesh, modelDevice } from './boxmodel.js';
import { applyTransform } from './item-renderer.js';
import { buildTextMeshes, destroyTextMeshes } from './text-mesh.js';
import { MAP_MARGIN, MAP_TEX_SIZE, mapDecorationStyle, bakeMapTexture, mapDecorationLabels } from './map-decorations.js';
import { chatToLegacy as mapChatToLegacy } from '../gui/chat.js';
const MAP_DECOR_STYLE = mapDecorationStyle('1.20.5');
const mapLabelText = (json) => { try { return mapChatToLegacy(json); } catch (e) { return String(json); } };
import { buildDisplay, renderDisplay, displayVisible, destroyDisplay } from './display-renderer.js';
import { getBlock, findState, getStateProperties } from '../world/blocks.js';
import { isPointInFluid } from '../world/fluids.js';
import { resolveState } from '../world/blockstates.js';
import { FORMAT, colorParams, EntityParams } from '../gfx/device.js';
import { mat4, D2R, aabbInFrustum } from '../gfx/math.js';
import { Node, material, drawTree, toDraw, Batcher } from '../gfx/scene.js';
import { JavaRandom } from '../util/jrandom.js';
import { decodePng } from '../util/png.js';
import { decodeBase64 } from '../util/base64.js';
import { platform } from '../platform/platform.js';
import { fetchSkin, fetchSkinProfile, fetchProfileUuid, uuidSkinProxyAvailable } from '../net/proxies.js';
import { EntityFire } from './entity-fire.js';
import { decodeUtf8 } from '../util/utf8.js';

const ARMOR_MATS = ['leather', 'chainmail', 'iron', 'diamond', 'gold', 'turtle', 'netherite'];

// Vanilla 1.8.9 MapColor base colors (r, g, b). Index 0 = NONE (transparent).
const MAP_BASE_COLORS = [
  [0, 0, 0], [127, 178, 56], [247, 233, 163], [199, 199, 199], [255, 0, 0],
  [160, 160, 255], [167, 167, 167], [0, 124, 0], [255, 255, 255], [164, 168, 184],
  [151, 109, 77], [112, 112, 112], [64, 64, 255], [143, 119, 72], [255, 252, 245],
  [216, 127, 51], [178, 76, 216], [102, 153, 216], [229, 229, 51], [127, 204, 25],
  [242, 127, 165], [76, 76, 76], [153, 153, 153], [76, 127, 153], [127, 63, 178],
  [51, 76, 178], [102, 76, 51], [102, 127, 51], [153, 51, 51], [25, 25, 25],
  [250, 238, 77], [92, 219, 213], [74, 128, 255], [0, 217, 58], [129, 86, 49],
  [112, 2, 0],
];
// Shade multipliers: variant 0 = 180/255, 1 = 220/255, 2 = 255/255, 3 = 135/255
const MAP_SHADES = [180, 220, 255, 135];
const FLEECE = [[1, 1, 1], [0.85, 0.5, 0.2], [0.7, 0.3, 0.85], [0.4, 0.6, 0.85], [0.9, 0.9, 0.2], [0.5, 0.8, 0.1], [0.95, 0.5, 0.65], [0.3, 0.3, 0.3],
  [0.6, 0.6, 0.6], [0.3, 0.5, 0.6], [0.5, 0.25, 0.7], [0.2, 0.3, 0.7], [0.4, 0.3, 0.2], [0.4, 0.5, 0.2], [0.6, 0.2, 0.2], [0.1, 0.1, 0.1]];
const VILLAGER_TEX = ['farmer', 'librarian', 'priest', 'smith', 'butcher'];
const HORSE_COLORS = ['white', 'creamy', 'chestnut', 'brown', 'black', 'gray', 'darkbrown'];
const RABBIT_TEX = ['brown', 'white', 'black', 'white_splotched', 'gold', 'salt'];
const CAT_TEX = ['ocelot', 'black', 'red', 'siamese'];
const ENTITY_DYES = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray', 'light_gray',
  'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'];
const PARROT_TEX = ['red_blue', 'blue', 'green', 'yellow_blue', 'grey'];
const LLAMA_TEX = ['creamy', 'white', 'brown', 'gray'];
const fishShape = e => ((e.fishVariant || 0) & 255) === 1 ? 1 : 0;
const fishPattern = e => Math.min(5, ((e.fishVariant || 0) >>> 8) & 255) + 1;
const yawAngle = (e, partial) => e.prevYaw + (e.yaw - e.prevYaw) * partial;
const pitchAngle = (e, partial) => e.prevPitch + (e.pitch - e.prevPitch) * partial;
const PAINTINGS = {
  Kebab: [16, 16, 0, 0], Aztec: [16, 16, 16, 0], Alban: [16, 16, 32, 0], Aztec2: [16, 16, 48, 0], Bomb: [16, 16, 64, 0], Plant: [16, 16, 80, 0],
  Wasteland: [16, 16, 96, 0], Pool: [32, 16, 0, 32], Courbet: [32, 16, 32, 32], Sea: [32, 16, 64, 32], Sunset: [32, 16, 96, 32], Creebet: [32, 16, 128, 32],
  Wanderer: [16, 32, 0, 64], Graham: [16, 32, 16, 64], Match: [32, 32, 0, 128], Bust: [32, 32, 32, 128], Stage: [32, 32, 64, 128], Void: [32, 32, 96, 128],
  SkullAndRoses: [32, 32, 128, 128], Wither: [32, 32, 160, 128], Fighters: [64, 32, 0, 96], Pointer: [64, 64, 0, 192], Pigscene: [64, 64, 64, 192],
  BurningSkull: [64, 64, 128, 192], Skeleton: [64, 48, 192, 64], DonkeyKong: [64, 48, 192, 112],
};
// EntityRenderer.getBlockLightLevel: 15 while burning; these renderers always return 15
const FULL_BLOCK_LIGHT = new Set(['allay', 'blaze', 'magma_cube', 'vex', 'wither', 'wither_skull', 'dragon_fireball', 'shulker_bullet']);
const STATE_OPAQUE = { blend: 'none' };
const CULLABLE = new Set(['player', 'mob', 'armorstand', 'item', 'xp', 'arrow', 'spectral_arrow', 'trident', 'projectile',
  'llama_spit', 'shulker_bullet', 'dragon_fireball', 'evoker_fangs', 'wind_charge', 'breeze_wind_charge', 'ominous_item_spawner', 'falling', 'tnt', 'boat', 'minecart', 'crystal']);
const STATE_ALPHA = { blend: 'alpha', depthWrite: false };
const GLINT_PARAMS = new EntityParams().setTint(0.5 * 0.75, 0.25 * 0.75, 0.8 * 0.75, 1).setFullBright(true).setNoLighting(true).setAlphaTest(0);

// Box with explicit per-face UV rectangles (in texture pixels): faces = { px, nx, py, ny, pz, nz: [u0, v0, u1, v1] }
function uvBoxMesh(w, h, d, faces, texW, texH) {
  const x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2, z0 = -d / 2, z1 = d / 2;
  const pos = [], uv = [], nor = [];
  const face = (pts, r, n) => {
    if(!r)return;
    const t = [[r[0], r[1]], [r[0], r[3]], [r[2], r[3]], [r[2], r[1]]];
    for (let i = 0; i < 4; i++) { pos.push(...pts[i]); uv.push(t[i][0] / texW, t[i][1] / texH); nor.push(...n); }
  };
  face([[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]], faces.pz, [0, 0, 1]);
  face([[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]], faces.nz, [0, 0, -1]);
  face([[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]], faces.px, [1, 0, 0]);
  face([[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], faces.nx, [-1, 0, 0]);
  face([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], faces.py, [0, 1, 0]);
  face([[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]], faces.ny, [0, -1, 0]);
  return entityMesh(pos, uv, nor, null, { quads: true });
}

// Camera facing unit quad in FORMAT.color (centred), uv rect given
function spriteMesh(device, u0, v0, u1, v1, w = 1, h = 1) {
  const x = w / 2, y = h / 2;
  const data = new Float32Array([
    -x, y, 0, u0, v0, 1, 1, 1, 1,
    -x, -y, 0, u0, v1, 1, 1, 1, 1,
    x, -y, 0, u1, v1, 1, 1, 1, 1,
    x, y, 0, u1, v0, 1, 1, 1, 1,
  ]);
  return device.createMesh(FORMAT.color, data, { quads: true });
}

// The same camera-facing quad for the lit entity shader (normal toward the camera), so ThrownItemRenderer and
// ExperienceOrbRenderer sprites take the world light like other entities
function litSpriteMesh(u0, v0, u1, v1, w = 1, h = 1) {
  const x = w / 2, y = h / 2;
  return entityMesh([-x, y, 0, -x, -y, 0, x, -y, 0, x, y, 0], [u0, v0, u0, v1, u1, v1, u1, v0], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], null, { quads: true });
}

// Name tag scale and sneaking drop for this release (1.15+: 0.025; crouching already lowers the hitbox)
const NAME_TAG = { scale: 0.025, sneakOffset: false };

function illagerArmPose(e, g) {
  const holds = (name) => [e.equipment?.[0], e.offhand].some(i => i && g.items.name(i.id) === name);
  switch (e.type) {
    case 'pillager': return e.crossbowCharging ? 'crossbow_charge' : holds('crossbow') ? 'crossbow_hold' : e.aggressive ? 'attacking' : 'neutral';
    case 'vindicator': return e.aggressive ? 'attacking' : e.celebrating ? 'celebrating' : 'crossed';
    case 'evoker': return e.spell ? 'spellcasting' : e.celebrating ? 'celebrating' : 'crossed';
    case 'illusioner': return e.spell ? 'spellcasting' : e.aggressive ? 'bow' : 'crossed';
    default: return null;
  }
}
function illagerShowsItems(e) {
  switch (e.type) {
    case 'vindicator': return !!e.aggressive;
    case 'evoker': return !!e.spell;
    case 'illusioner': return !!e.spell || !!e.aggressive;
    default: return true;
  }
}


// EntityRenderer.getShadowRadius (1.20.6): each renderer's shadowRadius; slimes and magma cubes 0.25 x size and
// pufferfish 0.1 + 0.1 x puff state (set in render); living entities x scale, mobs x age scale (babies 0.5, camel
// 0.45, armadillo 0.6, turtle 0.3), with the strider / villager (0.5) and turtle (0.83) renderers' extra baby factor
function shadowOf766(e) {
  const name = e.kind === 'player' ? 'player:WIDE' : e.kind === 'item' ? 'item' : e.kind === 'xp' ? 'experience_orb' : e.entityName;
  const native = SHADOWS_766[name];
  let radius = native ? native[0] : Math.min(e.width || 0, 2) * 0.5;
  if (name === 'slime' || name === 'magma_cube') radius = 0.25 * (e.size || 1);
  if (name === 'pufferfish') radius = 0.1 + 0.1 * (e.puffState || 0);
  if (e.kind === 'player' || e.kind === 'mob' || e.kind === 'armorstand') radius *= e.attrScale ?? 1;
  if (e.kind === 'mob' && e.child) {
    radius *= { camel: 0.45, armadillo: 0.6, turtle: 0.3 }[name] ?? 0.5;
    if (name === 'strider' || name === 'villager') radius *= 0.5;
    if (name === 'turtle') radius *= 0.83;
  }
  return [radius, native?.[1] ?? 1];
}

export class EntityRenderer {
  constructor(game) {
    this.game = game;
    this.r = game.renderer;
    this.device = game.device;
    this.group = game.renderer.entityRoot;
    this.visuals = new Map();
    this.skins = new Map(); // uuid -> { path, slim, texture?, legacy }
    this.resolve = (t) => (typeof t === 'function' ? t() : game.assets.texture(t));
    this.fire = new EntityFire(game);
    this.effects = new EntityEffects(game);
    this.meshCache = new Map();
    this.atlasTex = () => game.assets.atlasTexture;

  }

  // Drop everything (resource reload / world change)
  reset() {
    this.effects.reset();
    for (const id of [...this.visuals.keys()]) this.remove({ id });
    for (const m of this.meshCache.values()) this.device.destroyMesh(m);
    this.meshCache.clear();
    this._guiModel = null;this._guiEquipment=null;
  }

  _cachedMesh(key, make) {
    let m = this.meshCache.get(key);
    if (m === undefined) { m = make(); this.meshCache.set(key, m); }
    return m;
  }

  remove(e) {
    this.effects.remove(e.id);
    const v = this.visuals.get(e.id);
    if (!v) return;
    this.group.remove(v.root);
    if (v.line) this.group.remove(v.line);
    for (const m of v.ownMeshes || []) this.device.destroyMesh(m);
    destroyTextMeshes(this.device, v.tagMeshes);
    destroyTextMeshes(this.device, v.tagBelowMeshes);
    if (v.kind === 'display') destroyDisplay(this, v);
    this.visuals.delete(e.id);
  }

  tick() {}

  // ---------------------------------------------------------------- skins

  // The player's textures property from the tab list (null until the server sends one)
  _texturesProp(uuid) {
    const info = this.game.scoreboard.players && this.game.scoreboard.players.get(uuid);
    const prop = info && info.properties && info.properties.find((p) => p.name === 'textures');
    return prop ? prop.value : null;
  }

  // NetworkPlayerInfo / SkinManager.loadProfileTextures: skin and cape from the player's textures property. The record
  // is redone when the property arrives or changes (the model may be drawn before the tab list entry). With no textures
  // from the server, the local player falls back to its own Mojang profile when the server's UUID is the account's.
  skinFor(e) {
    const streamed=this.game.eaglerTextures?.forProfile?.(e.uuid,this.game.scoreboard?.players?.get(e.uuid)?.properties);if(streamed)return streamed;
    const value = this._texturesProp(e.uuid);
    let s = this.skins.get(e.uuid);
    if (s && (s.propValue === value || (value === null && s.propValue !== undefined && s.fromSession))) return s;
    const fresh = { ...defaultSkin(e.uuid), texture: null, propValue: value };
    if (s) this._rebuild(e.uuid);
    s = fresh;
    this.skins.set(e.uuid, s);
    if (value) this._loadTextures(s, e.uuid, value);
    else {
      if(e.uuid&&uuidSkinProxyAvailable())this._loadSkin(s,e.uuid,null);
      if(e.uuid&&e.uuid===this.game.playerUuid)this._sessionTextures(s,e.uuid);
    }
    return s;
  }

  // Player heads: the legacy SkullOwner tag (Name/Id/Properties.textures[].Value) or the 1.20.5+ ResolvableProfile
  // (item component {name, uuid, properties[]} / block entity "profile" {name, id, properties[]}). A profile without
  // textures is resolved like SkullBlockEntity.fetchGameProfile: by UUID, or by name then UUID.
  skullTexture(owner) {
    const props = Array.isArray(owner?.properties) ? owner.properties : null;
    const textures = props ? props.find((p) => p?.name === 'textures')?.value : (owner?.Properties?.textures?.[0]?.Value ?? owner?.Properties?.textures?.[0]?.value);
    const rawId = owner?.uuid ?? owner?.id ?? owner?.Id, name = owner?.name ?? owner?.Name;
    const uuid = (Array.isArray(rawId) || ArrayBuffer.isView(rawId)) && rawId.length === 4 ? Array.from(rawId, (n) => (n >>> 0).toString(16).padStart(8, '0')).join('') : typeof rawId === 'string' ? rawId.replace(/-/g, '').toLowerCase() : null;
    const fallback = () => this.game.assets.texture(profileDefaultSkin(uuid ? { id: uuid } : owner).path);
    const fromUrl = (url) => {
      const key = nameUuid(new TextEncoder().encode('EaglercraftSkinURL:' + url));
      let skin = this.game.eaglerTextures?.requestUrl(url);
      if (!skin) { skin = this.skins.get(key); if (!skin) { skin = { path: DEFAULT_SKIN, slim: false, texture: null }; this.skins.set(key, skin); this._loadSkin(skin, key, url); } }
      return skin.texture || this.game.assets.texture(skin.path);
    };
    const urlOf = (value) => { try { const url = JSON.parse(decodeUtf8(decodeBase64(value))).textures?.SKIN?.url; return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null; } catch { return null; } };
    if (textures) { const url = urlOf(textures); return url ? () => fromUrl(url) : fallback; }
    if (!uuid && !name) return fallback;
    // unresolved profile: look it up once per UUID / name
    const cacheKey = 'profile:' + (uuid || String(name).toLowerCase());
    const resolved = (this.resolvedProfiles ||= new Map());
    if (!resolved.has(cacheKey)) {
      const entry = { url: null };
      resolved.set(cacheKey, entry);
      (uuid ? Promise.resolve(uuid) : fetchProfileUuid(name)).then((id) => fetchSkinProfile(id)).then((j) => {
        const value = (j?.properties || []).find((p) => p.name === 'textures')?.value;
        entry.url = value ? urlOf(value) : null;
      }).catch(() => {});
    }
    const entry = resolved.get(cacheKey);
    return () => (entry.url ? fromUrl(entry.url) : fallback());
  }

  _sessionTextures(s, uuid) {
    const acc = this.game.accounts && this.game.accounts.active();
    if (!acc || acc.type !== 'microsoft' || !acc.uuid || acc.uuid.replace(/-/g, '') !== uuid.replace(/-/g, '')) return;
    s.fromSession = true;
    fetchSkinProfile(uuid).then((j) => {
      const prop = (j.properties || []).find((p) => p.name === 'textures');
      if (prop && this.skins.get(uuid) === s) this._loadTextures(s, uuid, prop.value);
    }).catch(() => {});
  }

  _loadSkin(s, uuid, url) {
    fetchSkin(url, uuid).then((bytes) => {
          if (this.skins.get(uuid) !== s) return;
          // ImageBufferDownload.parseUserSkin: 64x64 layout, opaque base layer
          const img = parseUserSkin(decodePng(bytes));
          s.legacy = false;
          s.image = img;
          s.texture = this.game.assets.makeTexture('skin:' + uuid, img.width, img.height, img.data);
          this._rebuild(uuid);
        }).catch(() => {});
  }

  _loadTextures(s, uuid, value) {
    try {
      const tj = JSON.parse(decodeUtf8(decodeBase64(value)));
      const skin = tj.textures && tj.textures.SKIN;
      if(!skin?.url&&uuidSkinProxyAvailable())this._loadSkin(s,uuid,null);
      if (skin && skin.url) {
        s.slim = !!(skin.metadata && skin.metadata.model === 'slim');
        this._loadSkin(s, uuid, skin.url);
      }
      // Mojang capes (LayerCape, and LayerElytra without an elytra texture) and elytra textures, used as downloaded
      for (const [type, key] of [['CAPE', 'cape'], ['ELYTRA', 'elytra']]) {
        const t = tj.textures && tj.textures[type];
        if (!t || !t.url) continue;
        fetchSkin(t.url, uuid, key).then((bytes) => {
          if (this.skins.get(uuid) !== s) return;
          const img = decodePng(bytes);
          s[key] = this.game.assets.makeTexture(key + ':' + uuid, img.width, img.height, img.data);
          this._rebuild(uuid);
        }).catch(() => {});
      }
    } catch (err) { /* bad property */ }
  }

  // Texture reference for a skin (falls back to the default skin until loaded)
  skinTex(s) { return () => s.texture || this.game.assets.texture(s.path); }

  // Changing the HTTP template must also discard failed/pending downloads and the local hand skin.
  reloadSkins() {
    const known = new Set(this.skins.keys());
    for (const [id,v] of this.visuals) if (known.has(v.uuid)) this.remove({id});
    this.skins.clear(); this._guiModel = null;
    this.game.handRenderer?.invalidateSkin();
  }

  _rebuild(uuid) {
    for (const [id, v] of this.visuals) if (v.uuid === uuid) { const e = this.game.entities.get(id); if (e) this.remove(e); }
    if (uuid === this.game.playerUuid) {
      this._guiModel = null;
      if (this.game.handRenderer) this.game.handRenderer.invalidateSkin();
    }
  }

  // Texture (or path) of a player's skin, for GUI drawing (tab list faces)
  // PlayerSkin.textureUrl: the SKIN url of the profile's textures property, null for default skins
  skinUrl(p) {
    try { const value = this._texturesProp(p.uuid); const url = value && JSON.parse(decodeUtf8(decodeBase64(value))).textures?.SKIN?.url; return typeof url === 'string' ? url : null; }
    catch { return null; }
  }

  skinImage(p) {
    const s = this.skinFor({ uuid: p.uuid });
    return s.texture || s.path;
  }

  // ---------------------------------------------------------------- building visuals

  _texFor(e) {
    if(e.entityName==='frog')return 'entity/frog/'+(['temperate','warm','cold'][e.frogVariant||0]||'temperate')+'_frog.png';
    if(['armadillo','allay','tadpole','warden','camel','sniffer'].includes(e.entityName))return M.WILD_MOB_TEXTURES[e.entityName];
    if (e.kind === 'player') return null;
    if (e.kind === 'armorstand') return 'entity/armorstand/wood.png';
    const t = e.type;
    switch (t) {
      case 50: return 'entity/creeper/creeper.png';
      case 51: return e.wither ? 'entity/skeleton/wither_skeleton.png' : e.stray ? 'entity/skeleton/stray.png' : e.bogged ? 'entity/skeleton/bogged.png' : 'entity/skeleton/skeleton.png';
      case 'breeze': return 'entity/breeze/breeze.png';
      case 52: return 'entity/spider/spider.png';
      // RenderZombieVillager (1.11+): textures by profession; RenderHusk
      case 53: case 54: return e.villagerZombie ? 'entity/zombie_villager/zombie_villager.png'
        : e.husk ? 'entity/zombie/husk.png' : 'entity/zombie/zombie.png';
      case 55: return 'entity/slime/slime.png';
      case 56: return e.attacking ? 'entity/ghast/ghast_shooting.png' : 'entity/ghast/ghast.png';
      case 57: return 'entity/zombie_pigman.png';
      case 58: return 'entity/enderman/enderman.png';
      case 59: return 'entity/spider/cave_spider.png';
      case 60: return 'entity/silverfish.png';
      case 61: return 'entity/blaze.png';
      case 62: return 'entity/slime/magmacube.png';
      case 64: return 'entity/wither/wither.png';
      case 65: return 'entity/bat.png';
      case 66: return 'entity/witch.png';
      case 67: return 'entity/endermite.png';
      case 68: return e.elder ? 'entity/guardian_elder.png' : 'entity/guardian.png';
      case 69: return 'entity/shulker/shulker' + (ENTITY_DYES[e.shulkerColor] ? '_' + ENTITY_DYES[e.shulkerColor] : '') + '.png';
      case 90: return 'entity/pig/pig.png';
      case 91: return 'entity/sheep/sheep.png';
      case 92: return 'entity/cow/cow.png';
      case 93: return 'entity/chicken.png';
      case 94: return 'entity/squid/squid.png';
      case 'goat': return 'entity/goat/goat.png';
      case 'axolotl': return 'entity/axolotl/axolotl_'+(['lucy','wild','gold','cyan','blue'][e.axolotlVariant]||'lucy')+'.png';
      case 'glow_squid': return 'entity/squid/glow_squid.png';
      case 95: return wolfTexture766(this.game,e);
      case 96: return 'entity/cow/'+(e.mooshroomType==='brown'?'brown':'red')+'_mooshroom.png';
      case 97: return 'entity/snow_golem.png';
      case 98: return 'entity/cat/' + (CAT_TEX[e.catType || 0] || 'ocelot') + '.png';
      case 99: return 'entity/iron_golem/iron_golem.png';
      case 100: {
        const ht = e.horseType || 0;
        if (ht === 1) return 'entity/horse/donkey.png';
        if (ht === 2) return 'entity/horse/mule.png';
        if (ht === 3) return 'entity/horse/horse_zombie.png';
        if (ht === 4) return 'entity/horse/horse_skeleton.png';
        return 'entity/horse/horse_' + (HORSE_COLORS[(e.horseVariant || 0) & 0xff] || 'white') + '.png';
      }
      case 101: return 'entity/rabbit/' + (e.rabbitType === 99 ? 'caerbannog' : (RABBIT_TEX[e.rabbitType || 0] || 'brown')) + '.png';
      case 120: return 'entity/villager/villager.png';
      case 'wandering_trader': return 'entity/wandering_trader.png';
      case 'trader_llama': return 'entity/llama/' + (LLAMA_TEX[e.llamaVariant] || LLAMA_TEX[0]) + '.png';
      case 'cat': return 'entity/cat/'+(['tabby','black','red','siamese','british_shorthair','calico','persian','ragdoll','white','jellie','all_black'][e.catType||0]||'tabby')+'.png';
      case 'fox': return 'entity/fox/'+(e.foxType===1?'snow_fox':'fox')+(e.foxSleeping?'_sleep':'')+'.png';
      case 'panda': {
        const variant=PANDA_VARIANTS[e.pandaGene||0]?.[e.pandaHiddenGene||0]||'normal';
        return 'entity/panda/'+(variant==='normal'?'':variant+'_')+'panda.png';
      }
      case 'ravager': return 'entity/illager/ravager.png';
      case 'pillager': return 'entity/illager/pillager.png';
      case 'polar_bear': return 'entity/bear/polarbear.png';
      case 'llama': return 'entity/llama/' + (LLAMA_TEX[e.llamaVariant] || LLAMA_TEX[0]) + '.png';
      case 'parrot': return 'entity/parrot/parrot_' + (PARROT_TEX[e.parrotVariant] || PARROT_TEX[0]) + '.png';
      case 'vex': return 'entity/illager/vex' + (e.charging ? '_charging' : '') + '.png';
      case 'evoker': case 'vindicator': case 'illusioner': return 'entity/illager/' + e.type + '.png';
      case 'drowned': return 'entity/zombie/drowned.png';
      case 'cod': case 'salmon': case 'pufferfish': return 'entity/fish/' + e.type + '.png';
      case 'tropical_fish': return 'entity/fish/tropical_' + (fishShape(e) ? 'b' : 'a') + '.png';
      case 'dolphin': return 'entity/dolphin.png';
      case 'turtle': return 'entity/turtle/big_sea_turtle.png';
      case 'hoglin': case 'zoglin': return 'entity/hoglin/'+e.type+'.png';
      case 'piglin': case 'piglin_brute': case 'zombified_piglin': return 'entity/piglin/'+e.type+'.png';
      case 'strider': return 'entity/strider/strider'+(e.striderCold?'_cold':'')+'.png';
      case 'bee': return 'entity/bee/' + (e.angry ? (e.hasNectar ? 'bee_angry_nectar' : 'bee_angry') : (e.hasNectar ? 'bee_nectar' : 'bee')) + '.png';
      case 'phantom': return 'entity/phantom.png';
      default: return null;
    }
  }

  _modelFor(e) {
    if(['armadillo','allay','frog','tadpole','warden','camel','sniffer'].includes(e.entityName))return M.wildMob(e.entityName);
    if (e.kind === 'player') {
      const s = this.skinFor(e);
      return M.playerModel(s.slim, 64, 64);
    }
    if (e.kind === 'armorstand') return M.armorStand();
    switch (e.type) {
      case 50: return M.creeper();
      case 51: return e.bogged ? M.bogged() : M.skeleton();
      case 'breeze': return M.breeze();
      case 52: case 59: return M.spider();
      case 53: case 54: return M.zombie(64, 64, !!e.villagerZombie);
      case 57: return M.zombie(64, 64);
      case 55: return M.slime(false);
      case 56: return M.ghast();
      case 58: return M.enderman();
      case 60: return M.silverfish();
      case 61: return M.blaze();
      case 62: return M.magmaCube();
      case 64: return M.wither();
      case 65: return M.bat();
      case 66: return M.villager(64, 128, true);
      case 67: return M.endermite();
      case 68: return M.guardian();
      case 69: return M.shulker();
      case 90: return M.pig();
      case 91: return M.sheep(false);
      case 92: case 96: return M.cow();
      case 93: return M.chicken();
      case 94: return M.squid();
      case 'glow_squid': return M.glowSquid();
      case 'goat': return M.goat();
      case 'axolotl': return M.axolotl();
      case 95: return M.wolf();
      case 97: return M.snowman();
      case 98: return M.ocelot();
      case 99: return M.ironGolem();
      case 100: return M.horse(e.horseType || 0);
      case 101: return M.rabbit();
      case 120: case 'wandering_trader': return M.villager(64, 64, false);
      case 'trader_llama': return M.llama();
      case 'cat': return M.cat();
      case 'fox': return M.fox();
      case 'panda': return M.panda();
      case 'ravager': return M.ravager();
      case 'pillager': return M.illager('pillager');
      case 'polar_bear': return M.polarBear();
      case 'llama': return M.llama();
      case 'parrot': return M.parrot(e.parrotVariant);
      case 'vex': return M.vex();
      case 'evoker': case 'vindicator': case 'illusioner': return M.illager(e.type);
      case 'drowned': return M.drowned();
      case 'cod': return M.cod();
      case 'salmon': return M.salmon();
      case 'pufferfish': return M.pufferfish(e.puffState || 0);
      case 'tropical_fish': return M.tropicalFish(fishShape(e));
      case 'dolphin': return M.dolphin();
      case 'turtle': return M.turtle();
      case 'phantom': return M.phantom(e.phantomSize || 0);
      case 'bee': return M.bee();
      case 'hoglin': case 'zoglin': return M.hoglin();
      case 'piglin': case 'piglin_brute': case 'zombified_piglin': return M.piglin(e.type==='zombified_piglin');
      case 'strider': return M.strider();
      default: return null;
    }
  }

  // Metadata can change geometry/layers without changing the base texture (puff
  // size, fish patterns, phantom size, horse markings). Don't leave stale models.
  _livingKey(e) {
    return [e.type, this._texFor(e), e.puffState || 0, e.fishVariant || 0, e.phantomSize || 0,
      e.horseVariant || 0, e.horseType || 0,!!e.foxSleeping,e.villagerType??2,e.profession??0,e.villagerLevel??1,!!e.child].join('|');
  }

  _visualKey(e) {
    if(e.kind==='painting')return ['painting',e.paintingName,e.width,e.height].join(':');
    if (e.kind === 'mob') return this._livingKey(e);
    if (e.kind === 'boat') return 'boat:' + (e.boatType || 0)+':'+!!e.chestBoat;
    if (e.kind === 'minecart') return ['cart', e.cartType, e.customDisplay, e.displayBlock, e.displayOffset, e.furnacePowered].join(':');
    if (e.kind === 'crystal') return 'crystal:' + (e.showBottom !== false);
    if (e.kind === 'projectile') return ['projectile', e.type, e.invulnerable,
      e.item ? this.game.itemRenderer.iconKey(e.item) : ''].join(':');
    return e.kind;
  }

  _makeModelObject(model, mat) {
    const g = new Node();
    if(model.nativeAgeable||model.foxAgeable||model.hoglinAgeable||model.piglinAgeable){const head=new Node(),body=new Node();g.add(head);g.add(body);model.childGroups={head,body};for(const r of model.roots)((r===model.parts.head&&!model.nativeAgeable?.bodyOnly)||model.piglinAgeable&&r===model.parts.headwear?head:body).add(r.build());}
    else for (const r of model.roots) g.add(r.build());
    for (const r of model.roots) r.setMaterial(mat);
    return g;
  }

  // MushroomCowMushroomLayer (1.15+ PoseStack form): the variant's mushroom block, two on the back and one on the head.
  // Each block is translate(-0.5,-0.5,-0.5) after scale(-1,-1,1); block meshes are centred, so that last translate is
  // already applied.
  _addMushrooms(v, model, mushroom='red_mushroom') {
    const bm = this.game.assets.modelStore.bakeVariant(mushroom, {}, 'normal', 0);
    const mesh = bm && this.game.itemRenderer.blockMesh({ baked: bm, name: mushroom });
    if (!mesh) return;
    const mat = this._mat(v, this.atlasTex, { alphaTest: 0.1 });
    const block = () => { const n = new Node(); n.addDrawable(mesh, mat); return n; };
    const chain = (ops, leaf) => {
      let root = null, cur = null;
      for (const [k, x, y, z] of ops) {
        const n = new Node();
        if (k === 't') n.position.set(x, y, z); else if (k === 's') n.scale.set(x, y, z); else n.rotation.set(0, x * D2R, 0);
        if (cur) cur.add(n); else root = n;
        cur = n;
      }
      cur.add(leaf);
      return root;
    };
    const back = new Node();
    back.position.set(0, -1.5078125 + (model.modelTranslateY || 0), 0);
    back.add(chain([['t', 0.2, -0.35, 0.5], ['r', -48], ['s', -1, -1, 1]], block()));
    back.add(chain([['t', 0.2, -0.35, 0.5], ['r', 42], ['t', 0.1, 0, -0.6], ['r', -48], ['s', -1, -1, 1]], block()));
    v.scaleGroup.add(back);
    v.mushroomBack = back;
    if (model.parts.head && model.parts.head.obj) {
      // head.translateAndRotate, then the block in block units (the head node is in 1/16 model units)
      const h = chain([['s', 16, 16, 16], ['t', 0, -0.7, -0.2], ['r', -78], ['s', -1, -1, 1]], block());
      model.parts.head.obj.add(h);
      v.mushroomHead = h;
    }
  }

  _mat(v, tex, opts) {
    const m = entityMaterial(tex, opts);
    v.materials.push(m);
    return m;
  }

  _buildLiving(e) {
    const v = { root: new Node(), materials: [], layers: [], kind: 'living', uuid: e.uuid };
    const texPath = this._texFor(e);
    const tex = e.kind === 'player' ? this.skinTex(this.skinFor(e)) : texPath;
    v.texPath = texPath;
    v.modelKey = this._livingKey(e);
    const model = this._modelFor(e);
    if (!model || !tex) throw new Error('Unsupported living entity renderer: ' + (e.entityName || e.type));
    const mat = this._mat(v, tex, { alphaTest: 0.1, cull: !(e.kind === 'player' || e.type === 68), ...model.materialOptions });
    v.mainMat = mat;
    v.model = model;
    // Entity space: rotate Y (180 - bodyYaw), scale(-1,-1,1), translate(0,-1.5078125,0), parts in 1/16 units
    v.yawGroup = new Node();
    v.scaleGroup = new Node();
    v.modelGroup = new Node();
    v.modelGroup.scale.set(1 / 16, 1 / 16, 1 / 16);
    v.root.add(v.yawGroup);
    v.yawGroup.add(v.scaleGroup);
    v.scaleGroup.add(v.modelGroup);
    const bodyObject = this._makeModelObject(model, mat);
    v.bodyDrawables = [];
    bodyObject.traverse(n => v.bodyDrawables.push(...n.drawables));
    v.modelGroup.add(bodyObject);
    // Overlay layers
    const addLayer = (m, tex2, opts = {}) => {
      const lm = this._mat(v, tex2, { alphaTest: 0.1, ...opts });
      const obj = this._makeModelObject(m, lm);
      v.modelGroup.add(obj);
      v.layers.push({ model: m, mat: lm, obj, ...opts });
      return v.layers[v.layers.length - 1];
    };
    if (e.kind === 'mob') {
      if(e.type===120||e.villagerZombie)for(const layer of villagerLayers(e,this.game.assets.villagerHats)){
        const layerModel=e.villagerZombie?M.zombie(64,64,true):M.villager();
        addLayer(layerModel,layer.texture,{hideHat:!!layer.hideHat,cull:false});
      }
      if(e.type==='trader_llama')addLayer(M.llama(true),'entity/llama/decor/trader_llama.png',{cull:false});
      // CatCollarLayer: tamed cats wear the dyed collar on a CatModel(0.01F)
      if (e.type === 'cat') v.catCollar = addLayer(M.cat(0.01), 'entity/cat/cat_collar.png');
      if(e.type===95){v.wolfCollar=addLayer(M.wolf(),'entity/wolf/wolf_collar.png',{wolfLayer:true});v.wolfArmor=addLayer(M.wolf('wolfArmor'),'entity/wolf/wolf_armor.png',{wolfLayer:true});v.wolfArmorDye=addLayer(M.wolf('wolfArmor'),'entity/wolf/wolf_armor_overlay.png',{wolfLayer:true});v.wolfArmorCracks=addLayer(M.wolf('wolfArmor'),'entity/wolf/wolf_armor_crackiness_low.png',{wolfLayer:true});}
      if (e.type === 99) v.golemCracks = addLayer(M.ironGolem(), 'entity/iron_golem/iron_golem_crackiness_low.png', { golemCracks: true });
      if (e.type === 91) v.wool = addLayer(M.sheep(true), 'entity/sheep/sheep_fur.png');
      if (e.type === 52 || e.type === 59) addLayer(M.spider(), 'entity/spider_eyes.png', { fullBright: true, transparent: true, additive: true, depthWrite: false, eyes: true });
      if (e.type === 58) addLayer(M.enderman(), 'entity/enderman/enderman_eyes.png', { fullBright: true, transparent: true, additive: true, depthWrite: false, eyes: true });
      if (e.type === 55) v.slimeOuter = addLayer(M.slime(true), 'entity/slime/slime.png', { transparent: true, depthWrite: true });
      if (e.type === 'strider') v.saddle=addLayer(M.strider(),'entity/strider/strider_saddle.png');
      if (e.type === 90) v.saddle = addLayer(M.pig(), 'entity/pig/pig_saddle.png');
      if (e.type === 50) v.charge = addLayer(M.creeper(), () => this.game.assets.texture('entity/creeper/creeper_armor.png', { wrap: 'repeat' }), { transparent: true, additive: true, fullBright: true, depthWrite: false, charge: true });
      // Wither aura (LayerWitherAura / WitherArmorLayer): the 0.5-inflated model with the scrolling armour texture
      if (e.type === 64) v.witherAura = addLayer(M.wither(0.5), () => this.game.assets.texture('entity/wither/wither_armor.png', { wrap: 'repeat' }), { transparent: true, additive: true, fullBright: true, depthWrite: false });
      if (e.type === 100) {
        const markings = ['', 'white', 'whitefield', 'whitedots', 'blackdots'][((e.horseVariant || 0) >> 8) & 0xff];
        if (markings && (e.horseType || 0) === 0) addLayer(M.horse(), 'entity/horse/horse_markings_' + markings + '.png');
        // HorseRenderer adds HorseArmorLayer (horses only; donkeys, mules and undead horses have none)
        if ((e.horseType || 0) === 0) { try { v.horseArmor = addLayer(M.horse(0, 'horseArmor'), 'entity/horse/armor/horse_armor_iron.png'); } catch { v.horseArmor = null; /* bundle built before the horse_armor layer */ } }
      }
      if (e.stray) addLayer(M.biped('strayOverlay'), 'entity/skeleton/stray_overlay.png');
      // WardenRenderer: WardenEmissiveLayers (entityTranslucentEmissive: unlit, translucent, no cull, no depth write);
      // each draws only its own parts' cubes with an alpha from WardenRenderer's functions
      if (e.entityName === 'warden') {
        const glow = { transparent: true, fullBright: true, cull: false, depthWrite: false };
        const limbs = ['head', 'left_arm', 'right_arm', 'left_leg', 'right_leg'];
        const pulse = (phase) => (age) => Math.max(0, Math.cos(age * 0.045 + phase) * 0.25);
        for (const [tex, parts, alpha] of [
          ['entity/warden/warden_bioluminescent_layer.png', limbs, () => 1],
          ['entity/warden/warden_pulsating_spots_1.png', ['body', ...limbs], pulse(0)],
          ['entity/warden/warden_pulsating_spots_2.png', ['body', ...limbs], pulse(Math.PI)],
          ['entity/warden/warden.png', ['left_tendril', 'right_tendril'], (age, ee, pt) => ((ee.tendrilAnimationO || 0) + ((ee.tendrilAnimation || 0) - (ee.tendrilAnimationO || 0)) * pt) / 10],
          ['entity/warden/warden_heart.png', ['body'], (age, ee, pt) => ((ee.heartAnimationO || 0) + ((ee.heartAnimation || 0) - (ee.heartAnimationO || 0)) * pt) / 10],
        ]) addLayer(M.wildMob('warden'), tex, { ...glow, drawOnly: parts, alpha });
      }
      // BoggedRenderer: SkeletonClothingLayer with the bogged outer layer
      if (e.bogged) addLayer(M.biped('boggedOverlay'), 'entity/skeleton/bogged_overlay.png');
      // BreezeWindLayer (breezeWind: translucent, no cull, texture scrolled by age * 0.02) and BreezeEyesLayer
      // (breezeEyes: translucent, unlit)
      if (e.type === 'breeze') {
        addLayer(M.breeze(), () => this.game.assets.texture('entity/breeze/breeze_wind.png', { wrap: 'repeat' }), { transparent: true, cull: false, breezeParts: ['wind_body'], uvScroll: 0.02 });
        addLayer(M.breeze(), 'entity/breeze/breeze_eyes.png', { transparent: true, fullBright: true, breezeParts: ['head', 'eyes'] });
      }
      if (e.type === 'drowned') addLayer(M.drowned(true), 'entity/zombie/drowned_outer_layer.png', { cull: false });
      if (e.type === 'llama') v.llamaDecor = addLayer(M.llama(true), 'entity/llama/decor/white.png', { cull: false });
      if (e.type === 'tropical_fish') {
        v.fishPattern = addLayer(M.tropicalFish(fishShape(e), true),
          'entity/fish/tropical_' + (fishShape(e) ? 'b' : 'a') + '_pattern_' + fishPattern(e) + '.png', { cull: false });
      }
      if (e.type === 'phantom') addLayer(M.phantom(e.phantomSize || 0), 'entity/phantom_eyes.png',
        { fullBright: true, transparent: true, additive: true, depthWrite: false, eyes: true, cull: false });
      if (e.type === 51 || e.type === 53 || e.type === 54 || e.type === 57 || e.type === 'drowned' || ['piglin','piglin_brute','zombified_piglin'].includes(e.type)) this._addArmorLayers(v, e);
      if (e.type === 96) v.mushroomLayer = true;
    }
    if (e.kind === 'player' || e.kind === 'armorstand') {
      this._addArmorLayers(v, e);
      // LayerElytra: translate(0, 0, 0.125) in model space
      const em = M.elytra();
      // LayerElytra: the player's own elytra texture, else their cape (while the cape part is shown), else the default
      const esk = e.kind === 'player' ? this.skinFor(e) : null;
      const emat = this._mat(v, () => {
        if (esk && esk.elytra) return esk.elytra;
        const flags = e.skinFlags !== undefined ? e.skinFlags : 0x7f;
        if (esk && esk.cape && (flags & 1)) return esk.cape;
        return this.game.assets.texture('entity/elytra.png');
      }, { alphaTest: 0.1, cull: false });
      const eobj = this._makeModelObject(em, emat);
      eobj.position.z = 2;
      v.modelGroup.add(eobj);
      v.elytra = { model: em, obj: eobj };
    }
    if (e.kind === 'player') {
      // LayerCape: ModelPlayer.bipedCape, translate(0, 0, 0.125) then the sway rotations (set each frame)
      const sk = this.skinFor(e);
      if (sk.cape && model.parts.cape) {
        const cmat = this._mat(v, () => sk.cape, { alphaTest: 0.1, cull: false });
        const holder = new Node();
        holder.position.z = 2;
        holder.add(model.parts.cape.build());
        model.parts.cape.setMaterial(cmat);
        v.modelGroup.add(holder);
        v.cape = { holder, part: model.parts.cape };
      }
    }
    v.atlasMat = this._mat(v, this.atlasTex, { alphaTest: 0.1, transparent: true }); // RenderItem blends
    if(model.foxAgeable){v.foxMouth=new Node();model.childGroups.head.add(v.foxMouth);}
    // Held item holders (LayerHeldItem: one per arm)
    v.itemHolder = null; v.leftHolder = null;
    if (model.parts && model.parts.rightArm && model.parts.rightArm.obj) {
      const h = new Node();
      h.scale.set(16, 16, 16);
      model.parts.rightArm.obj.add(h);
      v.itemHolder = h;
    }
    if (model.parts && model.parts.leftArm && model.parts.leftArm.obj) {
      const h = new Node();
      h.scale.set(16, 16, 16);
      model.parts.leftArm.obj.add(h);
      v.leftHolder = h;
    }
    // AllayModel.translateToHand: either hand sits on the body, 1/16 down and 3/16 forward, pitched with the right arm,
    // scaled 0.7 and moved 1/16 sideways (ItemInHandLayer then adds the usual per-hand offset)
    if (e.entityName === 'allay' && model.parts?.body?.obj) {
      const arm = new Node(), scale = new Node(), side = new Node();
      arm.position.set(0, 1, 3); scale.scale.set(0.7, 0.7, 0.7); side.position.set(1, 0, 0);
      model.parts.body.obj.add(arm); arm.add(scale); scale.add(side);
      for (const k of ['itemHolder', 'leftHolder']) { const h = new Node(); h.scale.set(16, 16, 16); side.add(h); v[k] = h; }
      v.allayArm = arm;
    }
    if (model.parts && model.parts.head && model.parts.head.obj && (e.kind === 'player' || e.kind === 'mob' || e.kind === 'armorstand')) {
      const h = new Node();
      h.scale.set(16, 16, 16);
      model.parts.head.obj.add(h);
      v.headHolder = h;
    }
    if (v.mushroomLayer) this._addMushrooms(v, model,e.mooshroomType==='brown'?'brown_mushroom':'red_mushroom');
    this._addShadow(v);
    return v;
  }

  // RenderDragon + ModelDragon: one node tree, rendered with the dragon texture and the glowing eyes layer
  _buildDragon(e) {
    const v = { root: new Node(), materials: [], kind: 'dragon', uuid: e.uuid };
    const mat = this._mat(v, 'entity/enderdragon/dragon.png', { alphaTest: 0.1 });
    const eyes = this._mat(v, 'entity/enderdragon/dragon_eyes.png', { fullBright: true, transparent: true, additive: true, depthWrite: false });
    const M = M_dragon();
    const unit = new Node();
    unit.scale.set(1 / 16, 1 / 16, 1 / 16);
    const add = (part, parent) => { parent.add(part.build()); part.setMaterial(mat); return part; };
    v.neck = []; v.tail = [];
    for (let i = 0; i < 5; i++) v.neck.push(add(M.spine(), unit));
    v.head = add(M.head, unit);
    v.jaw = M.jaw;
    v.bodyFrame = new Node();
    unit.add(v.bodyFrame);
    add(M.body, v.bodyFrame);
    v.sides = [];
    const mirror = new Node();
    mirror.scale.set(-1, 1, 1);
    for (const holder of [v.bodyFrame, mirror]) {
      const L = M.limbs();
      for (const k of ['wing', 'frontLeg', 'rearLeg']) add(L[k], holder);
      v.sides.push(L);
    }
    v.bodyFrame.add(mirror);
    for (let i = 0; i < 12; i++) v.tail.push(add(M.spine(), unit));
    v.dragonMask = this._mat(v, 'entity/enderdragon/dragon_exploding.png', { colorWrite: false, cull: false });
    v.dragonSkin = mat; v.dragonEyes = eyes; v.dragonMaskDraws = [];
    unit.traverse(n => { for (const d of [...n.drawables]) {
      const mask = { ...d, mat: v.dragonMask, order: -1, visible: false };
      n.drawables.push(mask); v.dragonMaskDraws.push(mask);
    }});
    // LayerEnderDragonEyes: the same geometry again with the eyes texture
    unit.traverse((n) => { for (const d of [...n.drawables]) if (d.mat === mat) n.drawables.push({ ...d, mat: eyes, order: 2 }); });
    for (const m of v.materials) m.state = { ...m.state, cull: false };
    v.corpse = new Node();
    v.offset = new Node();
    v.root.add(v.corpse);
    v.corpse.add(v.offset);
    v.offset.add(unit);
    v.all = [M.head, ...v.neck, ...v.tail, M.body, ...v.sides.flatMap((L) => [L.wing, L.frontLeg, L.rearLeg])];
    return v;
  }

  _renderDragon(e, v, partial) {
    const wrap = (a) => { a %= 360; if (a >= 180) a -= 360; if (a < -180) a += 360; return a; };
    // EntityDragon.getMovementOffsets
    const off = (i) => {
      const pt = e.dead ? 0 : 1 - partial;
      const j = (e.ringIdx - i) & 63, k = (e.ringIdx - i - 1) & 63;
      const a = e.ring[j], b = e.ring[k];
      return [a[0] + wrap(b[0] - a[0]) * pt, a[1] + (b[1] - a[1]) * pt];
    };
    if (!e.ring) return;
    // RenderDragon.rotateCorpse, then RendererLivingEntity's scale(-1,-1,1) / translate(0,-1.5078125,0)
    const cm = dragonCorpseMatrix(e, partial);
    v.corpse.matrix = cm;
    const dying = e.deathTime > 0;
    for (const d of v.dragonMaskDraws) d.visible = dying;
    v.dragonMask.params.setAlphaTest((e.deathTime || 0) / 200 + 1e-6);
    v.dragonSkin.state.depthFunc = dying ? 'equal' : undefined;
    v.dragonEyes.state.depthFunc = dying ? 'equal' : undefined;
    // ModelDragon.render
    const f = e.prevAnimTime + (e.animTime - e.prevAnimTime) * partial;
    const TAU = Math.PI * 2;
    v.jaw.rx = (Math.sin(f * TAU) + 1) * 0.2;
    let f1 = Math.sin(f * TAU - 1) + 1;
    f1 = (f1 * f1 + f1 * 2) * 0.05;
    const om = mat4.create();
    mat4.translate(om, om, 0, f1 - 2, -3);
    mat4.rotateX(om, om, f1 * 2 * D2R);
    v.offset.matrix = om;
    const f5 = 1.5;
    const a6 = off(6);
    const f6 = wrap(off(5)[0] - off(10)[0]);
    const f7 = wrap(off(5)[0] + f6 / 2);
    const f8 = f * TAU;
    let y = 20, z = -12, x = 0;
    for (let i = 0; i < 5; i++) {
      const a = off(5 - i), s = v.neck[i];
      s.ry = wrap(a[0] - a6[0]) * D2R * f5;
      s.rx = Math.cos(i * 0.45 + f8) * 0.15 + (a[1] - a6[1]) * D2R * f5 * 5;
      s.rz = -wrap(a[0] - f7) * D2R * f5;
      s.px = x; s.py = y; s.pz = z;
      y += Math.sin(s.rx) * 10; z -= Math.cos(s.ry) * Math.cos(s.rx) * 10; x -= Math.sin(s.ry) * Math.cos(s.rx) * 10;
    }
    const a0 = off(0), H = v.head;
    H.px = x; H.py = y; H.pz = z;
    H.ry = wrap(a0[0] - a6[0]) * D2R;
    H.rz = -wrap(a0[0] - f7) * D2R;
    const bm = mat4.create();
    mat4.translate(bm, bm, 0, 16, 0);
    mat4.rotateZ(bm, bm, -f6 * f5 * D2R);
    mat4.translate(bm, bm, 0, -16, 0);
    v.bodyFrame.matrix = bm;
    for (const L of v.sides) {
      L.wing.rx = 0.125 - Math.cos(f8) * 0.2; L.wing.ry = 0.25; L.wing.rz = (Math.sin(f8) + 0.125) * 0.8;
      L.wingTip.rz = -(Math.sin(f8 + 2) + 0.5) * 0.75;
      L.rearLeg.rx = 1 + f1 * 0.1; L.rearLegTip.rx = 0.5 + f1 * 0.1; L.rearFoot.rx = 0.75 + f1 * 0.1;
      L.frontLeg.rx = 1.3 + f1 * 0.1; L.frontLegTip.rx = -0.5 - f1 * 0.1; L.frontFoot.rx = 0.75 + f1 * 0.1;
    }
    let f10 = 0;
    y = 10; z = 60; x = 0;
    const a11 = off(11);
    for (let k = 0; k < 12; k++) {
      const a = off(12 + k), s = v.tail[k];
      f10 += Math.sin(k * 0.45 + f8) * 0.05;
      s.ry = (wrap(a[0] - a11[0]) * f5 + 180) * D2R;
      s.rx = f10 + (a[1] - a11[1]) * D2R * f5 * 5;
      s.rz = wrap(a[0] - f7) * D2R * f5;
      s.px = x; s.py = y; s.pz = z;
      y += Math.sin(s.rx) * 10; z -= Math.cos(s.ry) * Math.cos(s.rx) * 10; x -= Math.sin(s.ry) * Math.cos(s.rx) * 10;
    }
    for (const part of v.all) part.sync();
    // hurt flash (RendererLivingEntity)
    const overlay = e.hurtTime > 0 ? 0.3 : 0;
    for (const m of v.materials) m.params.setOverlay(1, 0, 0, overlay);
  }

  _addArmorLayers(v, e) {
    v.armor = [];
    const piglin=['piglin','piglin_brute','zombified_piglin'].includes(e.type);
    for (let slot = 1; slot <= 4; slot++) {
      const inner = slot === 2;
      const m = piglin&&!inner?M.biped('piglinArmorOuter'):M.armorModel(inner ? 0.5 : 1.0);m.piglinAgeable=piglin;
      const mat = this._mat(v, 'models/armor/iron_layer_1.png', { alphaTest: 0.1 });
      const obj = this._makeModelObject(m, mat);
      obj.visible = false;
      v.modelGroup.add(obj);
      const overlayMat = this._mat(v, 'models/armor/leather_layer_1_overlay.png', { alphaTest: 0.1 });
      const m2 = piglin&&!inner?M.biped('piglinArmorOuter'):M.armorModel(inner ? 0.5 : 1.0);m2.piglinAgeable=piglin;
      const obj2 = this._makeModelObject(m2, overlayMat);
      obj2.visible = false;
      v.modelGroup.add(obj2);
      // HumanoidArmorLayer.renderTrim: the same model again with the armor_trims sprite, untinted
      const trimMat = this._mat(v, 'models/armor/iron_layer_1.png', { alphaTest: 0.1 });
      const m3 = piglin&&!inner?M.biped('piglinArmorOuter'):M.armorModel(inner ? 0.5 : 1.0);m3.piglinAgeable=piglin;
      const obj3 = this._makeModelObject(m3, trimMat);
      obj3.visible = false;
      v.modelGroup.add(obj3);
      v.armor[slot] = { model: m, obj, mat, slot, inner, overlay: { model: m2, obj: obj2, mat: overlayMat }, trim: { model: m3, obj: obj3, mat: trimMat }, key: null };
    }
    void e;
  }

  _addShadow(v) {
    const n = new Node();
    v.shadowParams = colorParams(1, 1, 1, 0.5, 0, 1);
    v.shadowMesh=this.device.createMesh(FORMAT.color,new Float32Array(0),{quads:true,dynamic:true});
    (v.ownMeshes ||= []).push(v.shadowMesh);
    n.addDrawable(v.shadowMesh, material('color', 'misc/shadow.png', v.shadowParams, { blend: 'alpha', depthWrite: false, polygonOffset: true }), { order: 3 });
    v.shadow = n;
    v.root.add(n);
  }

  _blockObject(state, mat) {
    const g = this.game;
    const def = getBlock(state);
    if (def && !def.hasModel) {
      const item = g.items?.byName.get(def.name);
      return item ? this._itemObject({ id: item.id, count: 1, damage: 0 }, mat)?.obj || null : null;
    }
    const rs = resolveState(state, () => 0, 0, 0, 0);
    if (!rs) return null;
    const bm = g.assets.modelStore.bakeVariant(rs.file, rs.props, rs.variant, 0);
    if (!bm) return null;
    const mesh = g.itemRenderer.blockMesh({ baked: bm, name: rs.file + '#' + state });
    if (!mesh) return null;
    return new Node().addDrawable(mesh, mat);
  }

  // Built-in item models (beds, chests, banners, shields, skulls...) bring their own materials; give this visual
  // its own copies of the lit ones so ItemEntityRenderer's packed light reaches them (full-bright and unlit ones,
  // like the glint, are left as they are)
  _ownLitMaterials(v, root, tag = 'item') {
    v.materials = v.materials.filter((m) => m.ownedCopy !== tag);
    const copies = new Map();
    root.traverse((n) => {
      for (const d of n.drawables) {
        const m = d.mat, params = m?.params;
        if (!params?.p || !params.setLight || params.p[10] === 1 || params.p[11] === 1 || v.materials.includes(m)) continue;
        let copy = copies.get(m);
        if (!copy) {
          const own = new EntityParams(); own.p.set(params.p);
          copy = { ...m, params: own, ownedCopy: tag };
          copies.set(m, copy); v.materials.push(copy);
        }
        d.mat = copy;
      }
    });
  }

  _itemObject(item, mat) {
    return this.game.itemRenderer.objectFor(item, mat);
  }

  _build(e) {
    let v;
    const atlasOnly = (kind) => {
      const vv = { root: new Node(), kind, materials: [] };
      vv.atlasMat = this._mat(vv, this.atlasTex, { alphaTest: 0.1, transparent: true });
      return vv;
    };
    switch (e.kind) {
      case 'player': case 'mob': case 'armorstand': v = e.kind === 'mob' && e.type === 63 ? this._buildDragon(e) : this._buildLiving(e); break;
      case 'item': {
        v = atlasOnly('item');
        v.itemKey = null;
        this._addShadow(v);
        break;
      }
      case 'ominous_item_spawner': {
        // OminousItemSpawnerRenderer: the item at full brightness, no shadow
        v = { root: new Node(), kind: 'item', materials: [], ominous: true };
        v.atlasMat = this._mat(v, this.atlasTex, { alphaTest: 0.1, transparent: true, fullBright: true });
        v.itemKey = null;
        break;
      }
      case 'xp': {
        const size = e.count >= 2477 ? 10 : e.count >= 1237 ? 9 : e.count >= 617 ? 8 : e.count >= 307 ? 7 : e.count >= 149 ? 6 : e.count >= 73 ? 5 : e.count >= 37 ? 4 : e.count >= 17 ? 3 : e.count >= 7 ? 2 : e.count >= 3 ? 1 : 0;
        const u0 = (size % 4) * 16 / 64, v0 = Math.floor(size / 4) * 16 / 64;
        const mesh = this._cachedMesh('litxp' + size, () => litSpriteMesh(u0, v0, u0 + 0.25, v0 + 0.25));
        v = { root: new Node(), kind: 'xp', materials: [] };
        // ExperienceOrbRenderer: itemEntityTranslucentCull, alpha 128, lit by the world with block light + 7
        v.orbMat = this._mat(v, 'entity/experience_orb.png', { alphaTest: 0.01, transparent: true, cull: true });
        const sp = new Node();
        sp.billboard = true;
        sp.scale.setScalar(0.3);
        sp.addDrawable(mesh, v.orbMat, { order: 4 });
        v.sprite = sp;
        v.root.add(sp);
        break;
      }
      case 'arrow': case 'spectral_arrow': {
        v = { root: new Node(), kind: 'arrow', materials: [] };
        const mat = this._mat(v, 'entity/projectiles/' + (e.kind === 'spectral_arrow' ? 'spectral_arrow' : 'arrow') + '.png', { alphaTest: 0.1 });
        v.inner = new Node();
        v.inner.addDrawable(this._cachedMesh('arrow', arrowMesh), mat);
        v.root.add(v.inner);
        break;
      }
      case 'projectile': {
        // Object IDs became unified registry IDs in 1.14; use the decoded identity.
        const name = e.entityName;
        const itemName = { snowball: 'snowball', egg: 'egg', ender_pearl: 'ender_pearl', eye_of_ender: 'ender_eye',
          potion: 'splash_potion', experience_bottle: 'experience_bottle', small_fireball: 'fire_charge',
          fireball: 'fire_charge', firework_rocket: 'firework_rocket' }[name];
        const itemId = this.game.items.byName.get(itemName)?.id;
        v = { root: new Node(), kind: 'projectile', materials: [] };
        if (itemId) {
          const ir = this.game.itemRenderer;
          // EntityPotion carries its ItemStack (splash or lingering potion) in metadata
          const item = name === 'potion' && e.item ? e.item : { id: itemId, damage: 0, count: 1 };
          const m = ir.modelFor(item);
          const layer = m.layers && m.layers[m.layers.length > 1 ? 1 : 0];
          const entry = layer ? this.game.assets.atlas.entries.get(layer) : null;
          if (entry) {
            const mesh = this._cachedMesh('litsprite:' + layer, () => litSpriteMesh(entry.uv[0], entry.uv[1], entry.uv[2], entry.uv[3]));
            // ThrownItemRenderer: lit by the world; fireballs are registered full bright
            const fullBright = name === 'fireball' || name === 'small_fireball';
            const n = new Node();
            n.billboard = true;
            const s = name === 'fireball' ? 2 : 0.5;
            n.scale.setScalar(s);
            n.addDrawable(mesh, this._mat(v, this.atlasTex, { alphaTest: 0.1, fullBright }));
            v.billboard = n;
            v.root.add(n);
            // RenderSnowball draws the whole item: the potion's liquid layer tinted with PotionUtils.getColor
            const over = name === 'potion' && m.layers.length > 1 ? this.game.assets.atlas.entries.get(m.layers[0]) : null;
            if (over) {
              const c = this.game.items.potionColor(item);
              const om = this._cachedMesh('litsprite:' + m.layers[0], () => litSpriteMesh(over.uv[0], over.uv[1], over.uv[2], over.uv[3]));
              const tinted = this._mat(v, this.atlasTex, { alphaTest: 0.1 });
              tinted.params.setTint(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, 1);
              n.addDrawable(om, tinted);
            }
          }
        } else if (name === 'wither_skull') {
          // wither skull
          const mat = this._mat(v, e.invulnerable ? 'entity/wither/wither_invulnerable.png' : 'entity/wither/wither.png');
          const { head } = M.blockModel('witherSkull', ['head']); // RenderWitherSkull's ModelSkeletonHead
          const g = new Node(); g.add(head.build()); head.setMaterial(mat);
          g.scale.set(-1 / 16, -1 / 16, 1 / 16);
          v.inner = g; v.root.add(g);
        }
        break;
      }
      case 'trident': case 'llama_spit': case 'shulker_bullet': case 'evoker_fangs': case 'wind_charge': case 'breeze_wind_charge': {
        const wind = e.kind === 'wind_charge' || e.kind === 'breeze_wind_charge';
        const model = wind ? M.windCharge() : { trident: M.trident, llama_spit: M.llamaSpit, shulker_bullet: M.shulkerBullet, evoker_fangs: M.evokerFangs }[e.kind]();
        v = { root: new Node(), kind: 'jar_projectile', materials: [], model };
        // WindChargeRenderer: breezeWind render type (translucent, no cull) scrolled by age * 0.03
        const mat = wind ? this._mat(v, () => this.game.assets.texture(model.texture, { wrap: 'repeat' }), { transparent: true, cull: false })
          : this._mat(v, model.texture, { alphaTest: 0.1, ...model.materialOptions, fullBright: e.kind === 'shulker_bullet' });
        v.mat = mat;
        v.inner = new Node();
        v.inner.add(this._makeModelObject(model, mat));
        v.root.add(v.inner);
        break;
      }
      case 'dragon_fireball': {
        v = { root: new Node(), kind: 'dragon_fireball', materials: [] };
        const sp = new Node(); sp.billboard = true;
        sp.addDrawable(this._cachedMesh('dragon_fireball', () => spriteMesh(this.device, 0, 0, 1, 1, 2, 2)),
          material('color', 'entity/enderdragon/dragon_fireball.png', colorParams(1, 1, 1, 1, 0.1, 1), { blend: 'none' }));
        v.root.add(sp);
        break;
      }
      case 'display':
        v = buildDisplay(this, e);
        break;
      case 'area_effect_cloud':
        // The vanilla cloud is particle-only; do not invent a solid entity model.
        v = { root: new Node(), kind: 'area_effect_cloud', materials: [] };
        break;
      case 'falling': case 'tnt': {
        v = atlasOnly(e.kind);
        const st = e.kind === 'tnt' ? findState('tnt', { unstable: false }) : e.blockState;
        const o = this._blockObject(st, v.atlasMat);
        if (o) { v.inner = new Node(); v.inner.add(o); v.root.add(v.inner); }
        if (e.kind === 'tnt') {
          // white flash overlay while the fuse runs (RenderTNTPrimed)
          v.flashMat = this._mat(v, this.atlasTex, { alphaTest: 0.1, transparent: true, depthWrite: false });
          v.flashMat.params.setOverlay(1, 1, 1, 1);
          v.flash = this._blockObject(st, v.flashMat);
          if (v.flash && v.inner) v.inner.add(v.flash);
        }
        break;
      }
      case 'boat': case 'minecart': {
        v = atlasOnly(e.kind);
        const model = e.kind === 'boat' ? M.boat(BOAT_TYPES[e.boatType||0]||'oak',!!e.chestBoat) : M.minecart();
        // EntityBoat.Type: 1.13 uses the wood name directly, including dark_oak.
        const mat = this._mat(v, e.kind === 'boat' ? 'entity/'+(e.chestBoat?'chest_boat/':'boat/') + (BOAT_TYPES[e.boatType || 0] || 'oak') + '.png' : 'entity/minecart.png');
        v.inner = new Node();
        const mg = new Node();
        mg.scale.set(-1 / 16, -1 / 16, 1 / 16);
        if (e.kind === 'boat') {
          // ModelBoat.render: rotate(90, Y) inside the scaled space; renderMultipass draws noWater depth only
          const r = new Node();
          r.rotation.set(0, Math.PI / 2, 0);
          r.add(this._makeModelObject(model, mat));
          const mask = this._mat(v, mat.tex, { colorWrite: false });
          if(model.noWater)r.add(this._makeModelObject({ roots: [model.noWater] }, mask));
          mg.add(r);
          v.boatModel = model;
        } else mg.add(this._makeModelObject(model, mat));
        v.inner.add(mg);
        v.root.add(v.inner);
        if (e.kind === 'minecart') {
          const displayName = { 1: 'chest', 2: 'furnace', 3: 'tnt', 4: 'spawner', 5: 'hopper', 6: 'command_block' }[e.cartType];
          const disp = e.customDisplay ? e.displayBlock : displayName ? findState(displayName,
            displayName === 'furnace' ? { facing: 'north', lit: !!e.furnacePowered } : {}) : 0;
          if (disp) {
            const bo = this._blockObject(disp, v.atlasMat);
            if (bo) { bo.scale.set(0.75, 0.75, 0.75); bo.position.set(0, (e.displayOffset !== undefined ? e.displayOffset : 6) / 16 + 0.375 * 0.75 - 0.375 + 0.0625, 0); v.inner.add(bo); }
          }
        }
        this._addShadow(v);
        break;
      }
      case 'painting': {
        v={root:new Node(),kind:'painting',materials:[],tiles:[]};
        const art = e.paintingName?[e.width*16,e.height*16]:PAINTINGS[e.title] || PAINTINGS.Kebab;
        const tiles=paintingTiles(art[0],art[1]);const frontTexture='painting/'+(e.paintingName||'kebab')+'.png',backTexture='painting/back.png';
        tiles.forEach((tile,index)=>{const front=this._mat(v,frontTexture,{alphaTest:.1}),back=this._mat(v,backTexture,{alphaTest:.1}),prefix='painting:'+(e.title||e.paintingName)+':'+art[0]+':'+art[1]+':'+index+':';
          const frontMesh=this._cachedMesh(prefix+'front',()=>this.device.createMesh(FORMAT.entity,tile.front,{quads:true})),backMesh=this._cachedMesh(prefix+'back',()=>this.device.createMesh(FORMAT.entity,tile.back,{quads:true}));
          v.root.add(new Node().addDrawable(frontMesh,front).addDrawable(backMesh,back));v.tiles.push({...tile,front,back});
        });
        e.width=art[0]/16;e.height=art[1]/16;break;
      }
      case 'itemframe': {
        v = atlasOnly('itemframe');
        const bm = this.game.assets.modelStore.bakeVariant(e.entityName==='glow_item_frame'?'glow_item_frame':'item_frame', { map: 'false' }, null, 0);
        if (bm) {
          const mesh = this.game.itemRenderer.blockMesh({ baked: bm, name:e.entityName==='glow_item_frame'?'glow_item_frame':'item_frame' });
          if (mesh) { v.frame = new Node().addDrawable(mesh, v.atlasMat); v.root.add(v.frame); }
        }
        v.itemGroup = new Node();
        v.root.add(v.itemGroup);
        break;
      }
      case 'crystal': {
        v = { root: new Node(), kind: 'crystal', materials: [] };
        const mat = this._mat(v, 'entity/end_crystal/end_crystal.png', { fullBright: true });
        // ModelEnderCrystal (RenderEnderCrystal builds it with the base): base scaled 2, then glass, glass and cube
        const cm = M.blockModel(e.showBottom === false ? 'enderCrystalNoBase' : 'enderCrystal', ['cube', 'glass', 'base']);
        if (cm.base) {
          const bg = new Node(); bg.add(cm.base.build()); cm.base.setMaterial(mat);
          bg.scale.set(2 / 16, 2 / 16, 2 / 16); bg.position.set(0, -1, 0);
          v.root.add(bg);
        }
        v.cubes = [];
        for (const pp of [cm.glass, M.blockModel('enderCrystal', ['cube', 'glass']).glass, cm.cube]) {
          const o = pp.build(); pp.setMaterial(mat);
          const g = new Node(); g.add(o); v.cubes.push(g); v.root.add(g);
        }
        break;
      }
      case 'lightning': {
        v = { root: new Node(), kind: 'lightning', materials: [], ownMeshes: [] };
        break;
      }
      case 'fishhook': {
        v = { root: new Node(), kind: 'fishhook', materials: [], ownMeshes: [] };
        const mesh = this._cachedMesh('fishhook', () => spriteMesh(this.device, 8 / 128, 16 / 128, 16 / 128, 24 / 128));
        const sp = new Node();
        sp.billboard = true;
        sp.scale.setScalar(0.5);
        sp.addDrawable(mesh, material('color', 'particle/particles.png', colorParams(1, 1, 1, 1, 0.1, 1), { blend: 'none' }));
        v.root.add(sp);
        const lineMesh = this.device.createMesh(FORMAT.color, new Float32Array(32 * 9), { dynamic: true });
        v.ownMeshes.push(lineMesh);
        v.lineMesh = lineMesh;
        v.line = new Node().addDrawable(lineMesh, material('color', null, colorParams(0, 0, 0, 1, 0, 1), { blend: 'none' }), { primitive: 'lines' });
        this.group.add(v.line);
        this.game.entities.fishingCast = e.owner === this.game.entityId;
        break;
      }
      case 'leash': {
        v = { root: new Node(), kind: 'leash', materials: [] };
        const mat = this._mat(v, 'entity/lead_knot.png');
        const p = M.blockModel('leash', ['knot']).knot; // ModelLeashKnot
        const g = new Node(); g.add(p.build()); p.setMaterial(mat); g.scale.set(-1 / 16, -1 / 16, 1 / 16); // Native knot is centred at the entity position.
        v.root.add(g);
        break;
      }
      default: return null; // Unsupported identities never borrow an unrelated entity model.
    }
    v.visualKey = this._visualKey(e);
    this.group.add(v.root);
    this.visuals.set(e.id, v);
    return v;
  }

  // ---------------------------------------------------------------- per-frame

  render(framePartial) {
    const partial = framePartial;
    const g = this.game;
    const camPos = this.r.camPos;
    const rate = g.tickRate, frozenWorld = !!rate && !rate.runsNormally();
    const list = [...g.entities.all()];
    const self = g.entities.self;
    if (self) {
      if ((g.thirdPerson > 0 || g.sleeping) && g.cameraEntity == null) list.push(self);
      else { const sv = this.visuals.get(-1); if (sv) sv.root.visible = false; }
    }
    this.glints = [];
    this.frame = (this.frame || 0) + 1;
    const viewScale=Math.max(1,Math.min(2.5,g.settings.renderDistance/8))*(g.settings.entityDistanceScaling??1);
    this.stats = { total: list.length-(g.entities.pickups?.length||0), culled: 0, lod: 0 };
    const burning = [];
    for (const e of list) {
      // LevelRenderer.renderLevel: entities frozen by the server render at partial tick 1
      const partial = frozenWorld && rate.isEntityFrozen(e, g.entities.carriesPlayer(e)) ? 1 : framePartial;
      let v = this.visuals.get(e.id);
      if (v && this._visualKey(e) !== v.visualKey) { this.remove(e); v = null; }
      const p = g.entities.interp(e, partial);
      const dx = p.x - camPos[0], dy = p.y - camPos[1], dz = p.z - camPos[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      // RenderArmorStand.canRenderName ignores invisibility: invisible stands with a visible custom name are
      // how servers float text. Equipped items remain visible independently of the body.
      const floatingTag = e.kind === 'armorstand' && e.customName && e.nameVisible;
      const living = e.kind === 'mob' && e.type !== 63 || e.kind === 'player' || e.kind === 'armorstand';
      const size=((e.width||.6)*2+(e.height||1.8))/3,far=(size*64*viewScale*(['arrow','spectral_arrow','trident'].includes(e.kind)?10:1))**2;
      if (e.kind === 'display') {
        // Display entities have their own view range and culling box, and draw only once they have a render state
        if (!displayVisible(this, e, p, d2, viewScale)) { if (v) v.root.visible = false; continue; }
      } else if (d2 > far || (e.invisible && !living)) { if (v) v.root.visible = false; continue; }
      // Entity culling: frustum + sections hidden behind terrain (never the camera's own entity)
      let tagOnly = false;
      if (CULLABLE.has(e.kind) && e.id !== -1 && !e.pickupVisual) {
        const hw = (e.width || 0.6) / 2 + 0.5, h = (e.height || 1.8) * (e.type === 56 ? 4.5 : 1) + 0.5;
        // Native entity culling is frustum-only; keep glowing entities (their outlines show through walls)
        const visible = e.glowing ? aabbInFrustum(this.r.frustum, p.x - hw, p.y - 0.5, p.z - hw, p.x + hw, p.y + h, p.z + hw) : this.r.boxVisible(p.x - hw, p.y - 0.5, p.z - hw, p.x + hw, p.y + h, p.z + hw);
        if (!visible) {
          // Vanilla draws player name tags through walls; keep those when only occluded
          const inFrustum = aabbInFrustum(this.r.frustum, p.x - hw, p.y, p.z - hw, p.x + hw, p.y + h + 0.6, p.z + hw);
          if (inFrustum && (e.kind === 'player' || floatingTag) && !e.sneaking && d2 < 64 * 64) tagOnly = true;
          else { if (v) v.root.visible = false; this.stats.culled++; continue; }
        }
      }
      if (!v) v = this._build(e);
      if (!v) continue;
      v.root.visible = true;
      if (v.yawGroup) v.yawGroup.visible = !tagOnly;
      if (tagOnly) {
        v.root.position.set(p.x, p.y, p.z);
        if (v.shadow) v.shadow.visible = false;
        this._updateNameTag(e, v, p);
        continue;
      }
      const interval = v.kind === 'living' && e.id !== -1 ? poseInterval(g.settings, d2) : 1;
      v.lodSkip = interval > 1 && (this.frame + e.id) % interval !== 0;
      if (v.lodSkip) this.stats.lod++;
      v.root.position.set(p.x, p.y, p.z);
      if (e.onFire) burning.push({ e, p });
      const light = this._light(p.x, p.y + (e.eyeHeight || 0.5), p.z);
      const emitted=e.entityName==='glow_squid'?Math.floor(15*(1-Math.min(1,(e.darkTicks||0)/10))):e.entityName==='glow_item_frame'?15:0;
      const forced = e.onFire || FULL_BLOCK_LIGHT.has(e.entityName) ? 15 : emitted;
      for (const m of v.materials) m.params.setLight(light[0], Math.max(light[1],forced));
      try {
        switch (v.kind) {
          case 'living': this._renderLiving(e, v, p, partial); updateRiptide(e, v, partial); break;
          case 'dragon': this._renderDragon(e, v, partial); break;
          case 'item': this._renderItem(e, v, p, partial); break;
          case 'xp': this._renderXp(e, v, partial); break;
          case 'arrow': this._renderArrow(e, v, partial); break;
          case 'jar_projectile': this._renderJarProjectile(e, v, partial); break;
          case 'projectile': if (v.inner) v.inner.rotation.set(pitchAngle(e, partial) * D2R, yawAngle(e, partial) * D2R, 0); break;
          case 'area_effect_cloud': this._renderCloud(e, v, p); break;
          case 'display': renderDisplay(this, e, v, p, partial); break;
          case 'falling': if (v.inner) { v.inner.position.set(0, 0.5, 0);v.inner.visible=g.world.getState(Math.floor(e.x),Math.floor(e.y),Math.floor(e.z))!==e.blockState; } break;
          case 'tnt': this._renderTnt(e, v, partial); break;
          case 'boat': case 'minecart': this._renderVehicle(e, v, p, partial); break;
          case 'painting': this._renderPainting(e, v); break;
          case 'itemframe': this._renderFrame(e, v); break;
          case 'crystal': this._renderCrystal(e, v, partial); break;
          case 'lightning': this._renderLightning(e, v); break;
          case 'fishhook': this._renderFishhook(e, v, p, partial); break;
          default: break;
        }
      } catch (err) { console.warn('entity render', e.kind, err); }
      if (v.shadow && v.kind !== 'display') this._updateShadow(e, v, p); // displays size their own shadow
    }
    // RenderManager.playerViewY: the camera's yaw (front view looks back)
    let viewYaw = g.player.prevYaw + (g.player.yaw - g.player.prevYaw) * partial;
    if (g.debugCam) viewYaw = g.debugCam.yaw;
    else if (g.thirdPerson === 2) viewYaw += 180;
    this.fire.update(burning, viewYaw);
    this.effects.update(partial);
  }

  // SpawnerRenderer: the display mob at (0.5, 0.4, 0.5), spun by lerp(oSpin, spin) * 10, -0.2 down, tilted -30 deg
  // and scaled 0.53125 (divided by its larger bounding size above 1), lit with the spawner's packed light
  spawnerMob(t, partial) {
    const g = this.game, s = t.spawner;
    if (t.mob && (t.mob.name !== s.id || !this.visuals.has(t.mob.e.id) || s.cached !== t.mob)) this.dropSpawnerMob(t);
    if (!t.mob) {
      if (!s.id || s.failed === s.id) return;
      const e = g.entities.displayMob(s.id, -1000 - (this.spawnerIds = (this.spawnerIds || 0) + 1));
      const v = e && this._build(e);
      if (!v) { s.failed = s.id; return; }
      this.group.remove(v.root);
      const outer = new Node(), spin = new Node(), tilt = new Node();
      outer.add(spin); spin.add(tilt); tilt.add(v.root);
      spin.position.set(0, 0.4, 0); tilt.position.set(0, -0.2, 0); tilt.rotation.set(-30 * D2R, 0, 0);
      let f = 0.53125; const m = Math.max(e.width, e.height); if (m > 1) f /= m;
      tilt.scale.setScalar(f);
      this.group.add(outer);
      s.cached = t.mob = { name: s.id, e, v, outer, spin };
    }
    const { e, v, outer, spin } = t.mob;
    outer.visible = true; outer.position.set(t.x + 0.5, t.y, t.z + 0.5);
    spin.rotation.set(0, Math.fround((s.prevRot + (s.rot - s.prevRot) * partial) * 10) * D2R, 0);
    v.root.visible = true; v.root.position.set(0, 0, 0);
    const sky = g.world.getSkyLight(t.x, t.y, t.z), blk = g.world.getBlockLight(t.x, t.y, t.z);
    for (const mat of v.materials) mat.params.setLight(sky, blk);
    try { if (v.kind === 'living') this._renderLiving(e, v, { x: 0, y: 0, z: 0 }, partial); } catch (err) { console.warn('spawner mob', err); }
    if (v.shadow) v.shadow.visible = false; // the display entity's shadow lands around its own (unset) position, not here
  }

  dropSpawnerMob(t) {
    if (!t.mob) return;
    this.remove(t.mob.e);
    this.group.remove(t.mob.outer);
    t.mob = null;
  }

  // Draw the entity tree (called by the world renderer)
  draw(device, camRot) {
    // model parts sharing a material go out as one draw (scene.js Batcher)
    if (!this.batcher) this.batcher = new Batcher(device, FORMAT.entity);
    drawTree(device, this.group, { camRot, resolve: this.resolve, batcher: this.noBatch ? null : this.batcher });
    for (const node of this.glints || []) this.drawGlint(device, node, null);
  }

  // Enchantment glint (RenderItem.renderEffect): redraw the item meshes with the scrolling glint texture,
  // additive and depth-equal. node must have up-to-date world matrices.
  drawGlint(device, node) {
    const tex = this.game.assets.texture('misc/enchanted_glint_item.png', { wrap: 'repeat' });
    if (!tex) return;
    const t = platform().now()*(this.game.settings.glintSpeed??.5)*2;
    const strength=(this.game.settings.glintStrength??.75)/.75;const p1 = new EntityParams().setTint(0.5 * 0.75*strength, 0.25 * 0.75*strength, 0.8 * 0.75*strength, 1).setFullBright(true).setNoLighting(true).setAlphaTest(0);
    const state = { blend: 'add', depthWrite: false, depthFunc: 'equal' };
    const meshes = [];
    node.traverse((n) => { if (n.visible) for (const d of n.drawables) if (d.mesh && n.userData.glint) meshes.push({ mesh: d.mesh, world: n.world,outputTarget:d.outputTarget||d.mat?.outputTarget }); });
    // RenderItem.renderEffect: uv * 8 scrolled by one texture width per period (second pass the other way)
    for (const [period, dir] of [[3000, 1], [4873, -1]]) {
      p1.setUvTransform(dir * (t % period) / period, 0, 8);
      for (const m of meshes) device.draw({ mesh: m.mesh, pipeline: 'entity', textures: [tex], params: new Float32Array(p1.p), model: m.world, state,outputTarget:m.outputTarget });
    }
    void GLINT_PARAMS;
  }

  _light(x, y, z) {
    const w = this.game.world;
    const bx = Math.floor(x), by = Math.floor(y), bz = Math.floor(z);
    return [w.getSkyLight(bx, by, bz), w.getBlockLight(bx, by, bz)];
  }

  _renderLiving(e, v, p, partial) {
    const g = this.game;
    // LivingEntityRenderer.render: poseStack.scale(getScale()) before the body rotations
    if (v.yawGroup) v.yawGroup.scale.setScalar(e.attrScale ?? 1);
    const lerpAngle = (a, b) => { let d = b - a; while (d < -180) d += 360; while (d >= 180) d -= 360; return a + d * partial; };
    let body = e.kind === 'mob' && e.type === 69 ? 180 : lerpAngle(e.prevBodyYaw, e.bodyYaw); // EntityShulker keeps its body at 180
    const head = lerpAngle(e.prevHeadYaw, e.headYaw);
    // RenderLivingBase.doRender: riding a living mount, the body follows the mount (head within 85 degrees of it)
    const mount = e.riding >= 0 ? g.entities.get(e.riding) : null;
    if (mount && (mount.kind === 'mob' || mount.kind === 'player')) {
      body = lerpAngle(mount.prevBodyYaw, mount.bodyYaw);
      let d = head - body;
      d = ((d % 360) + 540) % 360 - 180;
      d = Math.max(-85, Math.min(85, d));
      body = head - d;
      if (d * d > 2500) body += d * 0.2;
    }
    const pitch = e.prevPitch + (e.pitch - e.prevPitch) * partial;
    const age = e.ticks + partial;
    // riders get no limb swing; children swing three times as fast
    let ls = 0, lsa = 0;
    if (e.riding < 0 && !e.sleeping) {
      lsa = Math.min(1, e.prevLimbSwingAmount + (e.limbSwingAmount - e.prevLimbSwingAmount) * partial);
      ls = e.limbSwing - e.limbSwingAmount * (1 - partial);
      if (e.child) ls *= 3;
    }
    let sd = e.swingProgress - e.prevSwingProgress;
    if (sd < 0) sd += 1; // getSwingProgress
    const swing = e.prevSwingProgress + sd * partial;
    // Death rotation (RendererLivingEntity.rotateCorpse)
    let deathRot = 0;
    if (e.deathTime > 0) {
      let f = ((e.deathTime + partial - 1) / 20) * 1.6;
      f = Math.sqrt(f);
      if (f > 1) f = 1;
      deathRot = f * 90;
    }
    const shaking=e.striderCold||e.converting;
    v.yawGroup.rotation.set(0,(180-body+(shaking?Math.cos((e.ticks+partial)*3.25)*Math.PI*.4:0))*D2R,0);
    v.yawGroup.position.set(0, 0, 0);
    v.yawGroup.matrix = null;
    if (e.kind === 'mob' && e.type === 69 && e.attachFace) {
      // RenderShulker.applyRotations: turn the body onto the face it is attached to
      const m = mat4.create();
      mat4.rotateY(m, m, (180 - body) * D2R);
      const R = (a, x, y, z) => mat4.rotate(m, m, a * D2R, x, y, z);
      switch (e.attachFace) {
        case 5: mat4.translate(m, m, 0.5, 0.5, 0); R(90, 1, 0, 0); R(90, 0, 0, 1); break;
        case 4: mat4.translate(m, m, -0.5, 0.5, 0); R(90, 1, 0, 0); R(-90, 0, 0, 1); break;
        case 2: mat4.translate(m, m, 0, 0.5, -0.5); R(90, 1, 0, 0); break;
        case 3: mat4.translate(m, m, 0, 0.5, 0.5); R(90, 1, 0, 0); R(180, 0, 0, 1); break;
        case 1: mat4.translate(m, m, 0, 1, 0); R(180, 1, 0, 0); break;
        default: break;
      }
      v.yawGroup.matrix = m;
    }
    if (e.kind === 'player' && e.elytraFlying) {
      // RenderPlayer.applyRotations: pitch into the glide, then turn towards the direction of travel
      const m = mat4.create();
      mat4.rotateY(m, m, (180 - body) * D2R);
      const ft = (e.elytraTicks || 0) + partial;
      const f1 = Math.max(0, Math.min(1, ft * ft / 100));
      mat4.rotateX(m, m, f1 * (-90 - pitch) * D2R);
      // EntityLivingBase.getLook: getVectorForRotation(pitch, head yaw)
      const ly = (e.prevHeadYaw + (e.headYaw - e.prevHeadYaw) * partial) * D2R, lp = pitch * D2R;
      const f2 = -Math.cos(-lp);
      const lx = Math.sin(-ly - Math.PI) * f2, lz = Math.cos(-ly - Math.PI) * f2;
      const mx = e.motionX || 0, mz = e.motionZ || 0;
      const d0 = mx * mx + mz * mz, d1 = lx * lx + lz * lz;
      if (d0 > 0 && d1 > 0) {
        const d2 = Math.max(-1, Math.min(1, (mx * lx + mz * lz) / (Math.sqrt(d0) * Math.sqrt(d1))));
        const d3 = mx * lz - mz * lx;
        mat4.rotateY(m, m, Math.sign(d3) * Math.acos(d2));
      }
      v.yawGroup.matrix = m;
    }
    const swimAmount = (e.prevSwimAmount ?? e.swimAmount ?? 0) + ((e.swimAmount ?? (e.swimming ? 1 : 0)) - (e.prevSwimAmount ?? e.swimAmount ?? 0)) * partial;
    if ((e.kind === 'player' || e.kind === 'mob') && swimAmount > 0.001 && !e.elytraFlying && !e.riptide) {
      // PlayerRenderer.setupRotations: land crawling stays horizontal; water
      // swimming follows look pitch. Translation follows pose, not sprint flags.
      const m = mat4.create();
      mat4.rotateY(m, m, (180 - body) * D2R);
      const inWater=e.inWater??isPointInFluid(g.world,e.x,e.y+e.height/2,e.z);
      const angle = (-90 - (inWater ? pitch : 0)) * swimAmount;
      mat4.rotateX(m, m, angle * D2R);
      if (e.visuallySwimming ?? e.swimming) mat4.translate(m, m, 0, -1, 0.3);
      v.yawGroup.matrix = m;
    }
    if (e.riptide && (e.kind === 'player' || e.kind === 'mob')) {
      const m = mat4.create();
      mat4.rotateY(m, m, (180 - body) * D2R);
      mat4.rotateX(m, m, (-90 - pitch) * D2R);
      mat4.rotateY(m, m, -75 * ((e.ticks || 0) + partial) * D2R);
      v.yawGroup.matrix = m;
    }
    // LivingEntityRenderer.setupRotations: translate along the bed before
    // rotating the model onto its side. Fox curled sleep is a separate pose.
    if(e.sleeping){
      const facing=bedFacing(g,e.bedPos || e.sleepingPosition);
      const dirs={south:[0,1,90],west:[-1,0,0],north:[0,-1,270],east:[1,0,180]};
      const d=dirs[facing],m=mat4.create();
      if(d){const offset=(e.kind==='player'?1.62:(e.eyeHeight ?? e.height*.85))-.1;mat4.translate(m,m,-d[0]*offset,0,-d[1]*offset);}
      mat4.rotateY(m,m,(d?d[2]:body)*D2R);
      mat4.rotateZ(m,m,90*D2R);mat4.rotateY(m,m,270*D2R);
      v.yawGroup.matrix=m;
    }
    if(isSquid(e))v.yawGroup.matrix=squidMatrix(e,body,partial);
    let yOffset = 0;
    if (e.kind === 'player' && e.sneaking && !e.sleeping) yOffset = -0.125;
    v.root.position.y += yOffset;
    v.scaleGroup.rotation.set(0, 0, -deathRot * D2R * (e.kind === 'mob' && (e.type === 52 || e.type === 59) ? 2 : 1));
    // Pre-render scaling
    const model = v.model;
    let sx = model.modelScale || 1, sy = sx, sz = sx;
    v.flash = 0;
    if (e.kind === 'mob') {
      switch (e.type) {
        case 53: sx = sy = sz = 6; break;
        case 59: sx = sy = sz = 0.7; break;
        case 56: sx = sy = sz = 4.5; break;
        case 64: {
          // RenderWither: shrinks while charging (2 - (invul - partial) / 220 * 0.5) and shows the invulnerable
          // texture, blinking every 5 ticks once 80 or fewer remain
          const inv = e.invulTime || 0;
          sx = sy = sz = inv > 0 ? 2 - (inv - partial) / 220 * 0.5 : 2;
          v.mainMat.tex = inv > 0 && (inv > 80 || Math.floor(inv / 5) % 2 !== 1) ? 'entity/wither/wither_invulnerable.png' : 'entity/wither/wither.png';
          break;
        }
        // 1.20.3 BatRenderer uses the model at its native size.
        case 55: case 62: { const s = e.size || 1; sx = sy = sz = s; break; }
        case 50: {
          // Creeper swell (RenderCreeper.preRenderCallback / getColorMultiplier)
          const st = e.creeperState || -1;
          e.swell = Math.max(0, Math.min(30, (e.swell || 0) + (st > 0 ? 1 : -1) * 0.5));
          let f = e.swell / 28;
          const f1 = 1 + Math.sin(f * 100) * f * 0.01;
          f = Math.min(1, Math.max(0, f)); f *= f; f *= f;
          sx = sz = (1 + f * 0.4) * f1; sy = (1 + f * 0.1) / f1;
          const ff = e.swell / 28;
          v.flash = (Math.floor(ff * 10) & 1) === 0 ? 0 : Math.min(1, Math.max(0, ff * 0.2 + 0.0)) * 2.5;
          if (v.flash > 0.6) v.flash = 0.6;
          break;
        }
        case 66: sx = sy = sz = 0.9375; break;
        case 120: case 'wandering_trader': sx = sy = sz = 0.9375; break;
        case 68: if (e.elder) sx = sy = sz = 2.35; break;
        case 69: sx = sy = sz = 0.999; break;
        case 100: if (e.horseType === 1 || e.horseType === 2) { sx = sz = sy = e.horseType === 1 ? 0.87 : 0.92; } break;
        default: break;
      }
    }
    v.scaleGroup.scale.set(-sx, -sy, sz);
    if(e.entityName==='fox'){v.yawGroup.rotation.order='YXZ';if(e.foxPouncing||e.foxFaceplanted)v.yawGroup.rotation.x=-pitch*D2R;}
    v.scaleGroup.position.set(0, 0, 0);
    v.modelGroup.position.set(0, -1.5078125 + (model.modelTranslateY || 0), model.modelTranslateZ || 0);
    if(model.nativeAgeable)scaleAgeableGroups(model.childGroups,!!e.child,model.nativeAgeable);
    else if(model.foxAgeable)scaleFoxChild(model.childGroups,!!e.child);
    else if(model.piglinAgeable)scalePiglinChild(model.childGroups,!!e.child);
    else if(model.hoglinAgeable)scaleHoglinChild(model.childGroups,!!e.child);
    else if (e.child) v.scaleGroup.scale.multiplyScalar(model.childScale || 0.5);
    // Animate
    const held = e.equipment[0];
    // RenderPlayer.setModelVisibilities / RenderBiped: arm poses from both hands (main hand on the primary side)
    const primaryRight = e.kind === 'player' ? e.mainHand !== 0 : !e.leftHanded;
    const poseOf = (stack, hand) => {
      if (!stack) return 'empty';
      if (e.usingItem && (e.activeHand || 0) === hand) {
        const name = g.items.name(stack.id);
        if (name === 'shield') return 'block';
        if (name === 'bow') return 'bow';
        if (name === 'trident') return 'spear';
        if (name === 'spyglass') return 'spyglass';
        if (name === 'crossbow') return 'crossbow_charge';
        if(name==='brush')return 'brush';
      }
      if(g.items.name(stack.id)==='crossbow'&&g.items.crossbowCharged(stack))return 'crossbow_hold';
      return 'item';
    };
    const mainPose = poseOf(held, 0), offPose = poseOf(e.offhand, 1);
    const skeletonAim = (e.kind === 'mob' && e.type === 51 && e.armsRaised && held && g.items.name(held.id) === 'bow');
    const speedSq = (e.motionX || 0) ** 2 + (e.motionY || 0) ** 2 + (e.motionZ || 0) ** 2;
    const args = {
      entity:e,
      ...foxAnimationArgs(e,partial),ls, lsa, age, yaw: head - body, pitch, swing: swing > 0 ? swing : -9999, partial, ravager: e.entityName === 'ravager' ? { attack: e.ravagerAttack | 0, stun: e.ravagerStun | 0, roar: e.ravagerRoar | 0 } : null,
      sneak: !e.sleeping && !!e.sneaking, riding: e.riding >= 0,
      useTicks:e.useTicks||0,crossbowChargeDuration:held&&g.items.name(held.id)==='crossbow'?g.items.crossbowChargeDuration(held):25,
      rightPose: skeletonAim ? 'bow' : primaryRight ? mainPose : offPose, leftPose: primaryRight ? offPose : mainPose,
      swingSide: ((e.swingHand || 0) === 0) === primaryRight ? 1 : -1,
      elytra: (e.elytraTicks || 0) > 4, speedSq,
      onGround: e.onGround, eatingGrass: e.eatingGrass || 0, sitting: e.sitting, sprinting: !!e.sprinting, lieDown: (e.catLieO || 0) + ((e.catLie || 0) - (e.catLieO || 0)) * partial, lieDownTail: (e.catLieTailO || 0) + ((e.catLieTail || 0) - (e.catLieTailO || 0)) * partial, relax: (e.catRelaxO || 0) + ((e.catRelax || 0) - (e.catRelaxO || 0)) * partial, angry: e.angry, hanging: e.hanging,
      carrying: !!e.carried, screaming: e.screaming, horseType: e.horseType, saddled: !!(e.horseFlags & 4) || e.saddled,
      tailRotation: wolfTailAngle766(e),
      // WolfModel.prepareMobModel: begging head tilt plus the wet shake rolling head, upper body, body and tail
      headRoll: e.entityName === 'wolf' ? wolfHeadRoll766(e, partial) + wolfBodyRoll766(e, partial, 0) : undefined,
      maneRoll: e.entityName === 'wolf' ? wolfBodyRoll766(e, partial, -0.08) : undefined,
      bodyRoll: e.entityName === 'wolf' ? wolfBodyRoll766(e, partial, -0.16) : undefined,
      tailRoll: e.entityName === 'wolf' ? wolfBodyRoll766(e, partial, -0.2) : undefined,
      witchDrinking: e.kind === 'mob' && e.type === 66 && e.usingItem, witchHolding: !!held, entityTicks: e.ticks || 0,
      squish: 0, tentacleAngle:isSquid(e)?squidTentacle(e,partial):undefined,
      peek: e.type === 69 ? (e.prevPeek || 0) + ((e.peek || 0) - (e.prevPeek || 0)) * partial : 0,
      attackTicks:e.attackTicks||0,aggressive:!!e.aggressive,piglinPose:e.dancing?'dancing':(e.offhand&&(g.tags?.registries.items.get('minecraft:piglin_loved')||[]).includes(e.offhand.id))?'admiring':e.crossbowCharging?'crossbow_charge':e.aggressive&&held&&g.items.name(held.id)==='crossbow'?'crossbow_hold':e.aggressive?'attacking':'default',
      playingDead: !!e.playingDead, rammingHeadRotation: (e.goatRammingTicks || 0) / 20 * 30 * D2R,
      moving: speedSq > 1e-7 || e.x !== e.prevX || e.z !== e.prevZ || e.yaw !== e.prevYaw || e.pitch !== e.prevPitch,
      axolotlRotations: e.entityName === 'axolotl' ? (e.axolotlRotations ||= {}) : undefined,
      entityId: e.id, child: !!e.child, leftHanded: !!e.leftHanded,
      inWater: isPointInFluid(g.world, e.x, e.y + e.height / 2, e.z),
      swimming: !e.sleeping && !!e.swimming, swimAmount: e.sleeping ? 0 : swimAmount, armsRaised: !!e.armsRaised,
      // AbstractHorse.getStandAnim / getEatAnim / getMouthAnim(partialTick)
      rearing: e.type === 'polar_bear' ? ((e.standO ?? 0) + ((e.standT ?? 0) - (e.standO ?? 0)) * partial) / 6 : (e.standAnimO ?? 0) + ((e.standAnim ?? 0) - (e.standAnimO ?? 0)) * partial,
      grazing: (e.eatAnimO ?? 0) + ((e.eatAnim ?? 0) - (e.eatAnimO ?? 0)) * partial,
      mouthOpen: (e.mouthAnimO ?? 0) + ((e.mouthAnim ?? 0) - (e.mouthAnimO ?? 0)) * partial,
      chested: !!e.horseChest, hasRider: e.passenger >= 0, tailWag: !!e.tailWag,
      charging: !!e.charging, attacking: !!e.armsRaised, spellcasting: !!e.spell,
      aimedBow: e.type === 'illusioner' && !!e.armsRaised,
      throwing: e.type === 'drowned' && !!e.armsRaised && !!held && g.items.name(held.id) === 'trident',
      hasEgg: !!e.hasEgg, layingEgg: !!e.layingEgg, hasNectar: !!e.hasNectar, hasStung: !!e.hasStung,beeRoll:(e.prevBeeRoll||0)+((e.beeRoll||0)-(e.prevBeeRoll||0))*partial,
    };
    // AbstractIllager.getArmPose per type (Pillager, Vindicator, SpellcasterIllager/Evoker, Illusioner)
    const illagerPose = illagerArmPose(e, g);
    if (illagerPose) { args.illagerPose = illagerPose; args.mainHandEmpty = !held; }
    if (e.kind === 'armorstand') {
      args.poses = Object.fromEntries(Object.entries(e.poses||{}).map(([key,r])=>[key,[r.pitch,r.yaw,r.roll]]));
      args.showArms = !!e.showArms; args.noBasePlate = !!e.noBasePlate;
      if (e.small) v.scaleGroup.scale.multiplyScalar(0.5);
    }
    // Health and invisibility changes must apply even when distant poses are throttled.
    if (v.golemCracks) updateGolemCracks(e, v.golemCracks);
    if(v.horseArmor){const armor=horseArmor766(g.items,e.bodyEquipment);v.horseArmor.obj.visible=!!armor&&!e.invisible;if(armor){v.horseArmor.mat.tex=armor.texture;v.horseArmor.mat.params.setTint(...armor.color,1);}}
    if(v.wolfCollar){const armor=wolfArmor766(g.items,e.bodyEquipment),color=PAWS_DATA_766.dyes[e.collar??14]??PAWS_DATA_766.dyes[14];v.wolfCollar.obj.visible=!!e.tamed&&!armor&&!e.invisible;v.wolfCollar.mat.params.setTint(...color,1);v.wolfArmor.obj.visible=!!armor;v.wolfArmorDye.obj.visible=!!armor?.color;v.wolfArmorCracks.obj.visible=!!armor?.crack;if(armor?.color)v.wolfArmorDye.mat.params.setTint(...armor.color,1);if(armor?.crack)v.wolfArmorCracks.mat.tex='entity/wolf/wolf_armor_crackiness_'+armor.crack+'.png';}
    // WolfRenderer: a wet wolf's model (and the layers drawn through it) is darkened by getWetShade
    if(v.wolfCollar){const shade=wolfWetShade766(e,partial),dye=PAWS_DATA_766.dyes[e.collar??14]??PAWS_DATA_766.dyes[14];v.mainMat.params.setTint(shade,shade,shade,1);v.wolfCollar.mat.params.setTint(dye[0]*shade,dye[1]*shade,dye[2]*shade,1);}
    if (v.lodSkip && v.posed && v.wasInvisible === !!e.invisible) {
      // Keep the previous pose; only the transforms above were updated
      this._updateHeld(e, v, held, args);
      this._updateNameTag(e, v, p);
      return;
    }
    v.posed = true;
    v.wasInvisible = !!e.invisible;
    model.animate(model, args);
    v.modelGroup.position.set(0, -1.5078125 + (model.modelTranslateY || 0), model.modelTranslateZ || 0);
    for (const r of model.roots) r.sync();
    // Invisibility hides the body, not equipped armor/items. Keep arm/head nodes
    // alive for attached equipment, and keep hologram-only stands bodyless.
    for (const draw of v.bodyDrawables) draw.visible = !e.invisible&&!draw.modelPart?.skipDraw;
    // Player-specific visibility
    if (e.kind === 'player') {
      const pp = model.parts;
      const flags = e.skinFlags !== undefined ? e.skinFlags : 0x7f;
      if (pp.headwear) pp.headwear.obj.visible = !!(flags & 0x40);
      if (pp.bodywear) pp.bodywear.obj.visible = !!(flags & 0x02);
      if (pp.leftArmwear) pp.leftArmwear.obj.visible = !!(flags & 0x04);
      if (pp.rightArmwear) pp.rightArmwear.obj.visible = !!(flags & 0x08);
      if (pp.leftLegwear) pp.leftLegwear.obj.visible = !!(flags & 0x10);
      if (pp.rightLegwear) pp.rightLegwear.obj.visible = !!(flags & 0x20);
    }
    // Layers follow the main pose
    if (v.elytra) {
      const chest = e.equipment[3];
      const show = !!chest && g.items.name(chest.id) === 'elytra';
      v.elytra.obj.visible = show;
      if (show) {
        const t = M.elytraAngles(!!e.elytraFlying, !!e.sneaking, [e.motionX || 0, e.motionY || 0, e.motionZ || 0]);
        // AbstractClientPlayer.rotateElytraX/Y/Z ease 10% towards the target each render; armor stands snap
        if (e.kind === 'player') {
          const r = e.rotElytra || (e.rotElytra = [t[0], t[1], t[2]]);
          r[0] += (t[0] - r[0]) * 0.1; r[1] += (t[1] - r[1]) * 0.1; r[2] += (t[2] - r[2]) * 0.1;
          v.elytra.model.animate(v.elytra.model, { rot: r, py: t[3] });
        } else v.elytra.model.animate(v.elytra.model, { rot: [t[0], t[1], t[2]], py: t[3] });
        for (const r of v.elytra.model.roots) r.sync();
      }
    }
    if (v.cape) this._poseCape(e, v, partial);
    for (const L of v.layers) {
      if (L.golemCracks && !L.obj.visible) continue;
      if (!L.golemCracks) L.model.animate(L.model, args);
      copyPose(model, L.model);
      if(L.model.nativeAgeable)scaleAgeableGroups(L.model.childGroups,!!e.child,L.model.nativeAgeable);
      if(L.hideHat){for(const key of ['head','hat','hatRim','headwear'])if(L.model.parts[key])L.model.parts[key].visible=false;}
      if(L.breezeParts)for(const key of ['head','eyes','rods','wind_body'])L.model.parts[key].visible=L.breezeParts.includes(key);
      if(L.drawOnly){for(const [key,part] of Object.entries(L.model.parts))if(part&&!Array.isArray(part))part.skipDraw=!L.drawOnly.includes(key);L.mat.params.setTint(1,1,1,Math.max(0,Math.min(1,L.alpha(e.ticks+partial,e,partial))));}
      if(L.uvScroll)L.mat.params.setUvTransform(((e.ticks+partial)*L.uvScroll)%1,0,0);
      for (const r of L.model.roots) r.sync();
      if(!L.wolfLayer)L.obj.visible = !e.invisible;
    }
    if (v.wool) v.wool.obj.visible = !e.sheared && !e.invisible;
    if (v.wool) { const c = FLEECE[e.fleece || 0]; v.wool.mat.params.setTint(c[0], c[1], c[2], 1); }
    if (v.saddle) v.saddle.obj.visible = !!e.saddled && !e.invisible;
    if (v.llamaDecor) {
      v.llamaDecor.obj.visible = !e.invisible && e.llamaCarpet >= 0 && e.llamaCarpet < ENTITY_DYES.length;
      v.llamaDecor.mat.tex = 'entity/llama/decor/' + (ENTITY_DYES[e.llamaCarpet] || 'white') + '.png';
    }
    if (v.fishPattern) {
      const base = FLEECE[((e.fishVariant || 0) >>> 16) & 15];
      const pattern = FLEECE[((e.fishVariant || 0) >>> 24) & 15];
      v.mainMat.params.setTint(base[0], base[1], base[2], 1);
      v.fishPattern.mat.params.setTint(pattern[0], pattern[1], pattern[2], 1);
    }
    if (v.mushroomBack) { const vis = !e.child && !e.invisible; v.mushroomBack.visible = vis; if (v.mushroomHead) v.mushroomHead.visible = vis; }
    if(v.catCollar){const dye=PAWS_DATA_766.dyes[e.collar??14]??PAWS_DATA_766.dyes[14];v.catCollar.obj.visible=!!e.tamed&&!e.invisible;v.catCollar.mat.params.setTint(dye[0],dye[1],dye[2],1);}
    if (v.witherAura) {
      // shown while the wither is at or below half health; texture offset cos(t * 0.02) * 3, t * 0.01, tinted 0.5
      const powered = !e.invisible && (e.health ?? 300) <= (e.maxHealth || 300) / 2, t = e.ticks + partial;
      v.witherAura.obj.visible = powered;
      if (powered) { v.witherAura.mat.params.setUvTransform((Math.cos(t * 0.02) * 3) % 1, (t * 0.01) % 1, 0); v.witherAura.mat.params.setTint(0.5, 0.5, 0.5, 1); }
    }
    if (v.charge) {
      v.charge.obj.visible = !!e.powered && !e.invisible;
      if (e.powered) {
        const t = (e.ticks + partial) * 0.01;
        v.charge.mat.params.setUvTransform(t, t, 0);
        v.charge.mat.params.setTint(0.5, 0.5, 0.5, 1);
      }
    }
    if (v.armor) this._updateArmor(e, v, model, args);
    // Hurt / death red overlay, creeper flash
    const overlay = e.hurtTime > 0 || e.deathTime > 0 ? 0.3 : 0;
    for (const m of v.materials) {
      if (m === v.atlasMat) continue;
      if (v.flash > 0) m.params.setOverlay(1, 1, 1, v.flash);
      else m.params.setOverlay(1, 0, 0, overlay);
    }
    v.mainMat.params.p[3] = 1;
    v.mainMat.state = { ...STATE_OPAQUE, cull: v.mainMat.state.cull };
    // Held item
    this._updateHeld(e, v, held, args);
    this._updateHeadItem(e, v);
    if (e.type === 58) this._updateCarriedBlock(e, v);
    // Name tag
    this._updateNameTag(e, v, p);
  }

  _updateArmor(e, v, model, args) {
    for (let slot = 1; slot <= 4; slot++) {
      const A = v.armor[slot];
      const item = e.equipment[slot];
      const idx = item ? armorMaterialIndex(this.game.items.name(item.id)) : -1;
      const visible = idx >= 0;
      A.obj.visible = visible;
      A.overlay.obj.visible = visible && idx === 0;
      if (A.trim) A.trim.obj.visible = false;
      if (!visible) continue;
      const key = idx + ':' + slot;
      if (A.key !== key) {
        A.key = key;
        const layer = slot === 2 ? 2 : 1;
        A.mat.tex = `models/armor/${ARMOR_MATS[idx]}_layer_${layer}.png`;
        A.overlay.mat.tex = `models/armor/leather_layer_${layer}_overlay.png`;
      }
      if (idx === 0) {
        // DyedItemColor.getOrDefault(stack, 0xA06540)
        const dye = this.game.items.component?.(item, 'dyed_color'), c = dye ? (dye.rgb ?? dye.color ?? 0) >>> 0 : 10511680;
        A.mat.params.setTint(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, 1);
      } else A.mat.params.setTint(1, 1, 1, 1);
      // the trim layer, once its sprite has been generated
      const trimName = trimTextureName(this.game, item, A.inner), trimTex = trimName ? armorTrimTexture(this.game, trimName) : null;
      A.trim.obj.visible = !!trimTex;
      if (trimTex) { A.trim.mat.tex = trimTex; A.trim.mat.state = { ...A.trim.mat.state, polygonOffset: !!itemTrim(this.game, item)?.pattern.decal }; }
      for (const M2 of [A.model, ...(idx === 0 ? [A.overlay.model] : []), ...(trimTex ? [A.trim.model] : [])]) {
        if(M2.piglinAgeable)scalePiglinChild(M2.childGroups,!!e.child);
        M2.animate(M2, args);
        copyPose(model, M2);
        const pp = M2.parts;
        pp.head.visible = slot === 4; pp.headwear.visible = slot === 4;
        pp.body.visible = slot === 3 || slot === 2;
        pp.rightArm.visible = pp.leftArm.visible = slot === 3;
        pp.rightLeg.visible = pp.leftLeg.visible = slot === 2 || slot === 1;
        for (const r of M2.roots) r.sync();
      }
    }
  }

  // LayerHeldItem (1.9+): main hand item in the primary arm, off hand item in the other
  _updateHeld(e, v, held, args) {
    if(v.foxMouth){this._foxHeld(e,v,held,args);return;}
    if (v.allayArm) v.allayArm.rotation.set(v.model.parts.right_arm?.rx || 0, 0, 0, 'ZYX');
    // Vindicator/Evoker/IllusionerRenderer only draw ItemInHandLayer while attacking or casting; Pillager always
    if (!illagerShowsItems(e)) { this._heldIn(v, 'r', v.itemHolder, null, false, args, e); this._heldIn(v, 'l', v.leftHolder, null, true, args, e); return; }
    const primaryRight = e.kind === 'player' ? e.mainHand !== 0 : !e.leftHanded;
    const right = primaryRight ? held : e.offhand, left = primaryRight ? e.offhand : held;
    this._heldIn(v, 'r', v.itemHolder, right, false, args, e);
    this._heldIn(v, 'l', v.leftHolder, left, true, args, e);
  }

  // FoxHeldItemLayer: follow the head pivot and carry the stack in the mouth.
  _foxHeld(e,v,stack,args){
    const holder=v.foxMouth,key=stack?this.game.itemRenderer.iconKey(stack,true,e)+':'+stack.id:null;
    if(v.foxHeldKey!==key){
      holder.clear();v.foxHeldKey=key;v.foxHeldOffset=null;v.foxHeldGlint=null;
      if(stack){const io=this.game.itemRenderer.objectFor(stack,v.atlasMat,true,e);if(io){
        const offset=new Node(),turn=new Node(),display=new Node();turn.add(display);offset.add(turn);holder.add(offset);
        applyTransform(display,(io.model.display||{}).ground);display.add(io.obj);v.foxHeldOffset=offset;v.foxHeldTurn=turn;this._ownLitMaterials(v,offset,'fox');
        if(io.obj.userData.glint)v.foxHeldGlint=io.obj;
      }else v.foxHeldKey=undefined;}
    }
    const head=v.model.parts.head;holder.position.set(head.px,head.py,head.pz);holder.scale.set(16,16,16);
    holder.rotation.set(args.pitch*D2R,args.yaw*D2R,args.foxHeadRoll||0,'ZYX');
    if(v.foxHeldOffset){
      const asleep=e.foxSleeping,child=e.child;
      v.foxHeldOffset.position.set(asleep?(child?.4:.46):.06,child||asleep?.26:.27,asleep?(child?.15:.22):-.5);
      v.foxHeldTurn.rotation.set(Math.PI/2,0,asleep?Math.PI/2:0,'XYZ');
    }
    if(v.foxHeldGlint)this.glints.push(v.foxHeldGlint);
  }

  // renderHeldItem: (sneaking: +0.2 y) arm transform, rotate -90 X and 180 Y, translate (+-1/16, 0.125, -0.625),
  // then the THIRD_PERSON_RIGHT_HAND / LEFT_HAND transform (mirrored for the left hand)
  _heldIn(v, k, holder, stack, leftHand, args, entity) {
    if (!holder) return;
    const eye = entity.kind === 'player' && stack && this.game.items.name(stack.id) === 'spyglass' && (leftHand ? args.leftPose : args.rightPose) === 'spyglass' && args.swing <= 0;
    attachSpyglassHolder(holder, v.model.parts.head, eye);
    const key = stack ? stack.id + ':' + stack.damage + ':' + this.game.itemRenderer.iconKey(stack, true, entity) + ':' + eye : null;
    const st = v['held' + k] || (v['held' + k] = { key: undefined, root: null, glint: null });
    if (key !== st.key) {
      st.key = key;
      holder.clear();
      st.root = null; st.glint = null;
      if (stack) {
        const io = this.game.itemRenderer.objectFor(stack, v.atlasMat, true, entity);
        if (io) {
          const root = new Node();
          const turn = new Node();
          if (eye) { turn.position.y = -.25; turn.rotation.y = Math.PI; turn.scale.set(.625, -.625, -.625); }
          else turn.rotation.set(-Math.PI / 2, Math.PI, 0, 'XYZ');
          const off = new Node();
          if (eye) off.position.set((leftHand ? -2.5 : 2.5) / 16, -.0625, 0);
          else off.position.set((leftHand ? -1 : 1) / 16, 0.125, -0.625);
          const t = new Node();
          const d = io.model.display || {};
          applyTransform(t, eye ? d.head : leftHand ? d.thirdperson_lefthand || d.thirdperson_righthand : d.thirdperson_righthand, eye ? false : leftHand);
          t.add(io.obj); off.add(t); turn.add(off); root.add(turn);
          this._ownLitMaterials(v, root, 'held:' + (leftHand ? 'left' : 'right') + (eye ? ':head' : ''));
          holder.add(root);
          st.root = root;
          st.glint = io.obj.userData.glint ? io.obj : null;
        } else st.key = undefined;
      }
    }
    if (st.root) st.root.position.y = !eye && args.sneak ? 0.2 : 0;
    if (st.glint) this.glints.push(st.glint);
  }

  _updateHeadItem(e, v) {
    if (!v.headHolder) return;
    if (e.kind === 'mob' && e.type === 97) {
      v.headHolder.visible = e.hasPumpkin !== false && !e.invisible;
      if (v.headKey === 'pumpkin') return;
      v.headKey = 'pumpkin';
      const io = this._itemObject({ id: this.game.items.byName.get('carved_pumpkin').id, damage: 0, count: 1 }, v.atlasMat);
      if (!io) return;
      // LayerSnowmanHead: translate(0,-0.34375,0), rotate 180 Y, scale(0.625,-0.625,-0.625)
      const t = new Node();
      t.position.set(0, -0.34375, 0);
      t.rotation.y = Math.PI;
      t.scale.set(0.625, -0.625, -0.625);
      const h = new Node(); applyTransform(h, (io.model.display || {}).head); // renderItem(HEAD)
      h.add(io.obj); t.add(h);
      v.headHolder.add(t);
      return;
    }
    const helm = e.equipment[4];
    const isBlockHead = helm && this.game.items.isBlockItem(helm.id) && armorMaterialIndex(this.game.items.name(helm.id)) < 0;
    const key = isBlockHead ? this.game.itemRenderer.iconKey(helm) : null;
    if (key === v.headKey) return;
    v.headKey = key;
    v.headHolder.clear();
    if (!isBlockHead) return;
    const io = this._itemObject(helm, v.atlasMat);
    if (!io) return;
    // LayerCustomHead: translate(0,-0.25,0), rotate 180 Y, scale(0.625,-0.625,-0.625)
    const t = new Node();
    t.position.set(0, -0.25, 0);
    t.rotation.y = Math.PI;
    t.scale.set(0.625, -0.625, -0.625);
    const h = new Node(); applyTransform(h, (io.model.display || {}).head); // renderItem(HEAD)
    h.add(io.obj); t.add(h);
    v.headHolder.add(t);
    this._ownLitMaterials(v, t, 'head');
  }

  _updateCarriedBlock(e, v) {
    const state = e.carriedBlockState || 0;
    if (v.carriedState === state) return;
    v.carriedState = state;
    if (v.carriedBlock) v.modelGroup.remove(v.carriedBlock);
    v.carriedBlock = null;
    if (!state) return;
    const block = this._blockObject(state, v.atlasMat);
    if (!block) return;
    const holder = new Node(); holder.position.set(0, 11, -12);
    holder.rotation.set(20 * D2R, 45 * D2R, 0);
    holder.scale.set(-8, -8, 8); holder.add(block);
    v.modelGroup.add(holder); v.carriedBlock = holder;
  }

  _updateNameTag(e, v, p) {
    const g = this.game;
    let name = null;
    if (e.kind === 'player') {
      // EntityPlayer.getDisplayName: team-formatted profile name; a custom name tag on a player is never shown
      if (e.invisible) name = null;
      else name = g.scoreboard.displayName ? g.scoreboard.displayName(e.uuid, e.name) : e.name;
    } else if (e.kind === 'armorstand') name = e.customName && e.nameVisible ? e.customName : null; // RenderArmorStand
    else if (!e.invisible && e.customName && (e.nameVisible || (g.interaction.target && g.interaction.target.entity === e))) name = e.customName;
    // RendererLivingEntity.canRenderName: never the camera entity (own name in F5), not with F1, not when ridden
    if (e.id === -1 || e.id === g.entityId || g.hideGui || (e.kind !== 'armorstand' && e.passenger !== undefined && e.passenger >= 0)) name = null;
    const cam = this.r.camPos;
    const dist = Math.hypot(cam[0] - p.x, cam[1] - p.y, cam[2] - p.z);
    if (!name || dist >= 64) { if (v.tag) v.tag.visible = false; if (v.tagBelow) v.tagBelow.visible = false; return; }
    const sneak = !!e.sneaking;
    // PlayerRenderer.renderNameTag: within 10 blocks the below-name objective's "<score> <objective>" label takes the
    // tag position and the name moves up by 9 * 1.15 font pixels
    const below = e.kind === 'player' && dist < 10 ? this._belowNameText(e) : null;
    if (below !== null) {
      if (!v.tagBelow || v.tagBelowText !== below || v.tagBelowSneak !== sneak) {
        if (v.tagBelow) v.root.remove(v.tagBelow);
        destroyTextMeshes(this.device, v.tagBelowMeshes);
        const { node, meshes } = this.makeLabel(below, sneak);
        v.tagBelow = node; v.tagBelowMeshes = meshes; v.tagBelowText = below; v.tagBelowSneak = sneak;
        v.root.add(node);
      }
      v.tagBelow.visible = true;
    } else if (v.tagBelow) v.tagBelow.visible = false;
    if (!v.tag || v.tagText !== name || v.tagSneak !== sneak) {
      if (v.tag) v.root.remove(v.tag);
      destroyTextMeshes(this.device, v.tagMeshes);
      const { node, meshes } = this.makeLabel(name, sneak);
      v.tag = node; v.tagMeshes = meshes;
      v.tagText = name; v.tagSneak = sneak;
      v.root.add(v.tag);
    }
    v.tag.visible = true;
    // EntityAttachment.NAME_TAG (1.20.5+): the top of the box for every type except the sniffer (2.05 over a 1.75 box)
    const tagY = e.entityName === 'sniffer' ? e.height * (2.05 / 1.75) : e.height;
    const base = tagY + 0.5 - (NAME_TAG.sneakOffset && sneak ? 0.25 : 0) - (v.root.position.y - p.y);
    if (below !== null) v.tagBelow.position.set(0, base, 0);
    v.tag.position.set(0, base + (below !== null ? 9 * 1.15 * NAME_TAG.scale : 0), 0);
  }

  _belowNameText(e) {
    const sb = this.game.scoreboard, objective = sb?.belowName ? sb.objectives.get(sb.belowName) : null;
    if (!objective) return null;
    return sb.scoreText(objective, e.name, 'below_name') + ' ' + (objective.displayName ?? '');
  }

  // Render.renderLivingLabel: billboard text with a translucent background; non-sneaking labels are also
  // drawn faintly through walls
  makeLabel(text, sneak) {
    const font = this.game.gui.font;
    const w = font.width(text);
    const half = w / 2;
    // "deadmau5" is drawn 10 pixels higher
    const dy = text === 'deadmau5' ? -10 : 0;
    const bg = { x0: -half - 1, y0: -1 + dy, x1: half + 1, y1: 8 + dy, color: [0, 0, 0, 0.25] };
    const meshes = buildTextMeshes(this.device, font, [{ text, x: -half, y: dy, color: 0xffffff }], [bg]);
    const node = new Node();
    node.billboard = true;
    const s = NAME_TAG.scale;
    node.scale.set(s, -s, s);
    const white = this.game.gui.white;
    for (const m of meshes) {
      const isBg = m.tex === null;
      const tex = m.tex || white;
      // pass 1: through walls (no depth), faint
      node.addDrawable(m.mesh, material('color', tex, colorParams(1, 1, 1, isBg || sneak ? 1 : 0.125, 0.004, 0), { blend: 'alpha', depthTest: false, depthWrite: false }), { order: 20 });
      // pass 2: normal depth tested text
      if (!isBg && !sneak) node.addDrawable(m.mesh, material('color', tex, colorParams(1, 1, 1, 1, 0.004, 0), { blend: 'alpha', depthWrite: true }), { order: 21 });
    }
    if (sneak) for (const d of node.drawables) d.mat.state = { blend: 'alpha', depthWrite: false };
    return { node, meshes };
  }

  _updateShadow(e, v, p) {
    const w = this.game.world;
    const [size, strength] = shadowOf766(e);
    const camera=this.r.camPos||[p.x,p.y,p.z],distance=(p.x-camera[0])**2+(p.y-camera[1])**2+(p.z-camera[2])**2;
    if(e.invisible||e.deathTime>0||!this.game.settings.entityShadows||distance>=256){v.shadow.visible=false;return;}
    // EntityRenderDispatcher: strength (1 - d / 256) * shadowStrength, radius capped at 32
    const vertices=shadowGeometry(w,p,Math.min(size,32),(1-distance/256)*strength);
    v.shadow.visible=vertices.length>0;if(!vertices.length)return;
    v.shadowParams[3]=1;v.shadow.scale.set(1,1,1);
    v.shadow.position.set(p.x-v.root.position.x,p.y-v.root.position.y,p.z-v.root.position.z);
    this.device.updateMesh(v.shadowMesh,vertices,{quads:true});
  }

  _renderItem(e, v, p, partial) {
    const it = e.item;
    const copiesFor = count => count > 48 ? 5 : count > 32 ? 4 : count > 16 ? 3 : count > 1 ? 2 : 1;
    const key = it ? this.game.itemRenderer.iconKey(it) + ':' + copiesFor(it.count) + ':' + (this.game.items.hasEffect(it) ? 1 : 0) : null;
    if (key !== v.itemKey) {
      v.itemKey = key;
      if (v.inner) v.root.remove(v.inner);
      v.inner = null;
      v.glintNode = null;
      if (it) {
        const io = this._itemObject(it, v.atlasMat);
        if (io) {
          // RenderEntityItem.getModelCount / doRender (1.9+): each copy gets the GROUND transform; 3D items jitter,
          // flat ones stack along z
          const copies = it.count > 48 ? 5 : it.count > 32 ? 4 : it.count > 16 ? 3 : it.count > 1 ? 2 : 1;
          const ground = (io.model.display || {}).ground;
          const gs = (ground && ground.scale) || [1, 1, 1];
          v.groundScaleY = gs[1];
          v.inner = new Node();
          let z = 0;
          for (let i = 0; i < copies; i++) {
            const c = i === 0 ? io.obj : io.obj.clone();
            const holder = new Node();
            const j = io.gui3d ? 0.15 : 0.15 * 0.5;
            if (i > 0) holder.position.set((Math.random() * 2 - 1) * j, (Math.random() * 2 - 1) * j, (Math.random() * 2 - 1) * j);
            if (!io.gui3d) { holder.position.z += z; z += 0.09375 * gs[2]; }
            const t = new Node();
            applyTransform(t, ground);
            t.add(c);
            holder.add(t);
            v.inner.add(holder);
          }
          v.gui3d = io.gui3d;
          v.root.add(v.inner);
          if (io.obj.userData.glint) v.glintNode = v.inner;
          this._ownLitMaterials(v, v.inner);
        } else v.itemKey = null; // retry next frame (textures still loading)
      }
    }
    if (!v.inner) return;
    const age = e.ticks + partial;
    if (v.ominous) {
      // OminousItemSpawnerRenderer: grows over the first 50 ticks and turns 40 degrees per game tick
      // (rotLerp of wrapDegrees(gameTime - 1) * 40 and wrapDegrees(gameTime) * 40), with no bob or lift
      const s = e.ticks <= 50 ? Math.min(age, 50) / 50 : 1, time = Number(this.game.world.worldAge) || 0;
      const wrap = (d) => { d %= 360; if (d >= 180) d -= 360; if (d < -180) d += 360; return d; };
      const a0 = wrap(time - 1) * 40, a1 = wrap(time) * 40, rot = a0 + partial * wrap(a1 - a0);
      v.inner.scale.setScalar(s); v.inner.position.set(0, 0, 0); v.inner.rotation.set(0, rot * D2R, 0);
    } else {
      const bob = Math.sin(age / 10 + e.hoverStart) * 0.1 + 0.1;
      v.inner.position.set(0, bob + 0.25 * (v.groundScaleY || 1), 0);
      v.inner.rotation.set(0, (age / 20 + e.hoverStart), 0);
    }
    if (v.glintNode) this.glints.push(v.glintNode);
    void p;
  }

  _renderXp(e, v, partial) {
    const t = (e.ticks + partial) / 2;
    const r = (Math.sin(t) + 1) * 0.5;
    const params = v.orbMat.params;
    params.setTint(Math.floor(r * 255) / 255, 1, Math.floor((Math.sin(t + 4.1887903) + 1) * 0.1 * 255) / 255, 128 / 255);
    params.setLight(params.p[8], Math.min(15, params.p[9] + 7)); // getBlockLightLevel + 7
    v.sprite.position.y = 0.1;
  }

  _renderArrow(e, v, partial) {
    const yaw = e.prevYaw + (e.yaw - e.prevYaw) * partial;
    const pitch = e.prevPitch + (e.pitch - e.prevPitch) * partial;
    v.inner.rotation.set(Math.PI / 4, (yaw - 90) * D2R, pitch * D2R, 'YZX');
    v.inner.scale.setScalar(0.05625);
  }

  _renderJarProjectile(e, v, partial) {
    const model = v.model, yaw = yawAngle(e, partial), pitch = pitchAngle(e, partial);
    const progress = (e.prevFangsProgress || 0) + ((e.fangsProgress || 0) - (e.prevFangsProgress || 0)) * partial;
    model.animate(model, { age: e.ticks + partial, yaw, pitch, progress });
    for (const part of model.roots) part.sync();
    const scale = (model.modelScale ?? 1) / 16;
    v.inner.scale.setScalar(scale);
    v.inner.position.set(0, 0, 0);
    if (e.kind === 'trident' || e.kind === 'llama_spit') {
      v.inner.rotation.set(0, (yaw - 90) * D2R, (pitch + (e.kind === 'trident' ? 90 : 0)) * D2R, 'YZX');
    } else if (e.kind === 'shulker_bullet') {
      const age = e.ticks + partial;
      v.inner.scale.set(-scale, -scale, scale);
      v.inner.position.y = 0.15;
      v.inner.rotation.set(Math.cos(age * 0.1) * Math.PI, Math.sin(age * 0.1) * Math.PI, Math.sin(age * 0.15) * Math.PI * 2);
    } else if (e.kind === 'wind_charge' || e.kind === 'breeze_wind_charge') {
      v.inner.rotation.set(0, 0, 0);
      v.mat.params.setUvTransform(((e.ticks + partial) * 0.03) % 1, 0, 0);
    } else if (e.kind === 'evoker_fangs') {
      v.inner.visible = !!e.fangsActive && progress < 1;
      v.inner.scale.set(-scale, -scale, scale);
      v.inner.position.y = -(model.modelTranslateY || 0) * (model.modelScale ?? 1);
      v.inner.rotation.set(0, (90 - yaw) * D2R, 0);
    }
  }

  _renderCloud(e, v, p) {
    if (v.particleTick === e.ticks) return; // Particles follow game ticks, not uncapped FPS.
    v.particleTick = e.ticks;
    const radius = Math.max(0, e.radius ?? 3), n = e.singlePoint ? 2 : Math.min(256, Math.ceil(Math.PI * radius * radius));
    const color = e.cloudColor || 0;
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2, distance = e.singlePoint ? 0.2 : Math.sqrt(Math.random()) * radius;
      this.game.particles.spell(p.x + Math.cos(angle) * distance, p.y, p.z + Math.sin(angle) * distance,
        0, 0, 0, ((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255);
    }
  }

  _renderTnt(e, v, partial) {
    if (!v.inner) return;
    const fuse = e.fuse - partial + 1;
    let s = 1;
    if (fuse < 10) { let f = 1 - fuse / 10; f = Math.min(1, Math.max(0, f)); f *= f; f *= f; s = 1 + f * 0.3; }
    v.inner.scale.setScalar(s);
    v.inner.position.set(0, 0.5, 0);
    if (v.flashMat) {
      const on = Math.floor(e.fuse / 5) % 2 === 0;
      v.flash.visible = on;
      v.flashMat.params.p[3] = on ? Math.min(1, Math.max(0, (1 - (e.fuse - partial + 1) / 100) * 0.8)) : 0; // GL clamps colour
    }
  }

  _renderVehicle(e, v, p, partial) {
    const yaw = e.prevYaw + (e.yaw - e.prevYaw) * partial;
    v.inner.position.set(0, 0.375, 0);
    if (e.kind === 'boat') {
      // RenderBoat.setupRotation: hurt wobble around X, then ModelBoat paddles from EntityBoat.getRowingTime
      const f = (e.timeSinceHit || 0) - partial;
      const f1 = Math.max(0, (e.damageTaken || 0) - partial);
      const wob = f > 0 ? Math.sin(f) * f * f1 / 10 * (e.forwardDirection || 1) : 0;
      v.inner.rotation.set(wob * D2R, (180 - yaw) * D2R, 0, 'YXZ');
      if (v.boatModel) {
        const pos = e.paddlePositions || [0, 0], st = e.paddleState || [false, false];
        const rt = (i) => (st[i] ? pos[i] - 0.39269909262657166 + 0.39269909262657166 * Math.min(1, Math.max(0, partial)) : 0);
        v.boatModel.animate(v.boatModel, { rowing: [rt(0), rt(1)] });
        for (const r of v.boatModel.roots) r.sync();
      }
    } else this._renderMinecart(e, v, p, partial, yaw);
  }

  // LayerCape.doRenderLayer: hidden with an elytra, while invisible or with the cape skin part off; swings back with
  // the distance to the trailing chasing point, sideways with turning, and bobs while walking
  _poseCape(e, v, partial) {
    const chest = e.equipment[3];
    const flags = e.skinFlags !== undefined ? e.skinFlags : 0x7f;
    const show = !e.invisible && !!(flags & 1) && !(chest && this.game.items.name(chest.id) === 'elytra');
    v.cape.holder.visible = show;
    if (!show) return;
    const L = (a, b) => a + (b - a) * partial;
    const d0 = L(e.prevChasingX, e.chasingX) - L(e.prevX, e.x);
    const d1 = L(e.prevChasingY, e.chasingY) - L(e.prevY, e.y);
    const d2 = L(e.prevChasingZ, e.chasingZ) - L(e.prevZ, e.z);
    const f = L(e.prevBodyYaw, e.bodyYaw) * D2R;
    const d3 = Math.sin(f), d4 = -Math.cos(f);
    let f1 = Math.max(-6, Math.min(32, d1 * 10));
    const f2 = Math.max(0, (d0 * d3 + d2 * d4) * 100);
    const f3 = (d0 * d4 - d2 * d3) * 100;
    const f4 = L(e.prevCameraYaw || 0, e.cameraYaw || 0);
    f1 += Math.sin(L(e.prevDistanceWalked || 0, e.distanceWalked || 0) * 6) * 32 * f4;
    if (e.sneaking) f1 += 25;
    // rotate(6 + f2 / 2 + f1, X), rotate(f3 / 2, Z), rotate(-f3 / 2, Y), rotate(180, Y)
    v.cape.holder.rotation.set((6 + f2 / 2 + f1) * D2R, (180 - f3 / 2) * D2R, f3 / 2 * D2R, 'XZY');
    v.cape.part.py = e.sneaking ? 2 : 0; // ModelPlayer.setRotationAngles
    v.cape.part.sync();
  }

  // RenderMinecart: snapped onto the rail (EntityMinecart.getPos / getPosOffset 0.3 blocks ahead and behind), yaw and
  // pitch from the track, a tiny per-cart offset, and the hurt wobble
  _renderMinecart(e, v, p, partial, yaw) {
    const w = this.game.world;
    let pitch = e.prevPitch + (e.pitch - e.prevPitch) * partial;
    let ox = 0, oy = 0, oz = 0;
    const pos = railPos(w, p.x, p.y, p.z);
    if (pos) {
      const a = railPosOffset(w, p.x, p.y, p.z, 0.3) || pos, b = railPosOffset(w, p.x, p.y, p.z, -0.3) || pos;
      ox = pos[0] - p.x; oy = (a[1] + b[1]) / 2 - p.y; oz = pos[2] - p.z;
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const len = Math.hypot(dx, dy, dz);
      if (len !== 0) {
        yaw = Math.atan2(dz / len, dx / len) * 180 / Math.PI;
        pitch = Math.atan(dy / len) * 73;
      }
    }
    // long i = id * 493286711L; i = i * i * 4392167121L + i * 98761L
    if (v.jitter === undefined) {
      let i = BigInt.asIntN(64, BigInt(e.id) * 493286711n);
      i = BigInt.asIntN(64, i * i * 4392167121n + i * 98761n);
      const f = (sh) => ((Number((i >> BigInt(sh)) & 7n) + 0.5) / 8 - 0.5) * 0.004;
      v.jitter = [f(16), f(20), f(24)];
    }
    v.inner.position.set(ox + v.jitter[0], oy + 0.375 + v.jitter[1], oz + v.jitter[2]);
    const f5 = (e.rollingAmplitude || 0) - partial;
    const f6 = Math.max(0, (e.cartDamage || 0) - partial);
    const roll = f5 > 0 ? Math.sin(f5) * f5 * f6 / 10 * (e.rollingDirection || 1) : 0;
    // rotate(180 - yaw, Y), rotate(-pitch, Z), rotate(roll, X)
    v.inner.rotation.set(roll * D2R, (180 - yaw) * D2R, -pitch * D2R, 'YZX');
  }

  _renderPainting(e, v) {
    const art = e.paintingName?[e.width*16,e.height*16]:PAINTINGS[e.title] || PAINTINGS.Kebab;
    const f = e.facing;
    const bp = e.blockPos;
    // EntityHanging position: block center pushed against the wall, offset for even sizes
    const dirs = [[0, 1], [-1, 0], [0, -1], [1, 0]]; // south, west, north, east
    const [fx, fz] = dirs[f] || [0, 1];
    let x = bp.x + 0.5 - fx * 0.46875, z = bp.z + 0.5 - fz * 0.46875;
    let y = bp.y + 0.5;
    const off = (sz) => (sz % 32 === 0 ? 0.5 : 0);
    const ccw = [[1, 0], [0, 1], [-1, 0], [0, -1]][f];
    x += ccw[0] * off(art[0]); z += ccw[1] * off(art[0]); // EntityHanging.updateBoundingBox: + d4 * rotateYCCW
    y += off(art[1]);
    v.root.position.set(x, y, z);
    v.root.rotation.set(0, [0, -Math.PI / 2, Math.PI, Math.PI / 2][f] || 0, 0);
    if (!e.box) { // picking box (EntityHanging.updateBoundingBox)
      const alongZ = fx === 0, hw = art[0] / 32, hh = art[1] / 32;
      e.box = [x - (alongZ ? hw : 1 / 32), y - hh, z - (alongZ ? 1 / 32 : hw), x + (alongZ ? hw : 1 / 32), y + hh, z + (alongZ ? 1 / 32 : hw)];
    }
    for(const tile of v.tiles){const light=paintingTileLight((a,b,c)=>this._light(a,b,c),x,y,z,f,tile);tile.front.params.setLight(...light);tile.back.params.setLight(...light);}
  }

  _renderFrame(e, v) {
    const f = e.facing;
    const bx = Math.floor(e.x), by = Math.floor(e.y), bz = Math.floor(e.z);
    v.root.position.set(bx + 0.5, by + 0.5, bz + 0.5);
    // The model's back is at local +Z. Face indices are down/up/north/south/west/east.
    v.root.rotation.set(f === 0 ? -Math.PI / 2 : f === 1 ? Math.PI / 2 : 0,
      [0, 0, 0, Math.PI, Math.PI / 2, -Math.PI / 2][f] || 0, 0);
    const isMap = e.item && this.game.items.name(e.item.id) === 'filled_map';
    const mapId = isMap ? this.game.items.mapId(e.item) : -1;
    const mapObj = isMap ? this.game.items.maps.get(mapId) : null;
    const mapVer = mapObj ? mapObj.version : -1;
    const key = e.item ? this.game.itemRenderer.iconKey(e.item) + ':' + (e.rotation || 0) + ':' + mapId + ':' + mapVer : null;
    // ItemFrame model: the "map" variant has a full-size back so the map covers the whole face
    const frameModel = isMap ? 'true' : 'false';
    if (v.frameModel !== frameModel && v.frame) {
      const bm = this.game.assets.modelStore.bakeVariant('item_frame', { map: frameModel }, null, 0);
      const mesh = bm && this.game.itemRenderer.blockMesh({ baked: bm, name: 'item_frame_' + frameModel });
      if (mesh) { v.frame.drawables = []; v.frame.addDrawable(mesh, v.atlasMat); v.frameModel = frameModel; }
    }
    if (key !== v.itemKey) {
      v.itemKey = key;
      v.itemGroup.clear();
      if (isMap && mapObj) {
        // RenderItemFrame: translate 0.4375, rotate (rotation % 4) * 90, rotate 180 around Z, scale 1/128,
        // translate (-64, -64, -1), then MapItemRenderer draws the 128x128 map (no background in frames)
        const h = new Node();
        h.position.set(0, 0, 0.4375);
        h.rotation.set(0, 0, ((e.rotation || 0) % 4) * 2 * Math.PI / 4 + Math.PI);
        h.scale.set(1 / 128, 1 / 128, 1 / 128);
        h.addDrawable(this.mapQuadMesh(), material('color', () => this.mapTexture(mapId, true), colorParams(1, 1, 1, 1, 0.01, 0), { blend: 'alpha', polygonOffset: true, cull: false }));
        const labels = this.mapLabelNode(mapId, true, -64, -64, -1.03);
        if (labels) h.add(labels);
        v.itemGroup.add(h);
      } else if (e.item) {
        const io = this._itemObject(e.item, v.atlasMat);
        if (io) {
          // RenderItemFrame.renderItem (1.9+): translate 0.4375, rotate(rotation * 45, Z), scale 0.5, FIXED transform
          const h = new Node();
          h.position.set(0, 0, 0.4375);
          h.scale.setScalar(0.5);
          h.rotation.set(0, 0, (e.rotation || 0) * Math.PI / 4);
          const inner = new Node();
          applyTransform(inner, (io.model.display || {}).fixed);
          inner.add(io.obj);
          h.add(inner);
          v.itemGroup.add(h);
          this._ownLitMaterials(v, h, 'frame');
        }
      }
    }
  }

  // MapItemRenderer: one 128x128 texture per map id, refreshed when new map data arrives
  // frame: item frames and the cartography preview, which skip decorations that are not renderOnFrame
  mapTexture(mapId, frame = false) {
    const m = this.game.items.maps.get(mapId);
    if (!m) return null;
    this.mapTextures = this.mapTextures || new Map();
    const key = frame ? mapId + ':frame' : mapId;
    let t = this.mapTextures.get(key);
    if (!t) { t = { tex: this.device.createTexture({ width: MAP_TEX_SIZE, height: MAP_TEX_SIZE, data: new Uint8Array(MAP_TEX_SIZE * MAP_TEX_SIZE * 4), filter: 'nearest' }), ver: -1 }; this.mapTextures.set(key, t); }
    if (t.ver !== m.version) {
      const rgba = new Uint8Array(128 * 128 * 4);
      for (let i = 0; i < 128 * 128; i++) {
        const c = m.colors[i];
        const base = c >> 2;
        if (base === 0) { rgba[i * 4 + 3] = ((i + (i >> 7)) & 1) * 8 + 16; continue; } // MapColor.airColor: faint checker
        const col = MAP_BASE_COLORS[base] || [0, 0, 0];
        const mul = MAP_SHADES[c & 3];
        rgba[i * 4] = (col[0] * mul / 255) | 0;
        rgba[i * 4 + 1] = (col[1] * mul / 255) | 0;
        rgba[i * 4 + 2] = (col[2] * mul / 255) | 0;
        rgba[i * 4 + 3] = 255;
      }
      // MapRenderer decorations on top (retried until their icon textures have loaded)
      const baked = bakeMapTexture(rgba, m.icons, frame, MAP_DECOR_STYLE, this.game.assets);
      t.ver = baked.ready ? m.version : -1;
      this.device.updateTexture(t.tex, baked.data);
    }
    return t.tex;
  }

  // MapRenderer decoration names (1.13+): text nodes in map pixels (ox/oy shift the 0..128 map origin), in front
  // of the map at z (negative is towards the viewer in the map's space); null when there are none
  mapLabels(mapId, frame = false) {
    const m = this.game.items.maps.get(mapId);
    return m ? mapDecorationLabels(m.icons, frame, MAP_DECOR_STYLE, this.game.gui.font, mapLabelText) : [];
  }
  mapLabelKey(mapId, frame = false) {
    const m = this.game.items.maps.get(mapId);
    return m ? mapDecorationLabels(m.icons, frame, MAP_DECOR_STYLE, this.game.gui.font, mapLabelText).map((l) => l.text + '@' + l.x + ',' + l.y).join('|') : '';
  }
  mapLabelNode(mapId, frame = false, ox = 0, oy = 0, z = -0.03) {
    const m = this.game.items.maps.get(mapId);
    if (!m) return null;
    const font = this.game.gui.font, white = this.game.gui.white;
    const labels = mapDecorationLabels(m.icons, frame, MAP_DECOR_STYLE, font, mapLabelText);
    if (!labels.length) return null;
    this._mapLabelMeshes = this._mapLabelMeshes || new Map();
    const node = new Node();
    for (const l of labels) {
      const key = l.text + '|' + l.bottom;
      let ms = this._mapLabelMeshes.get(key);
      if (!ms) {
        ms = { bg: buildTextMeshes(this.device, font, [], [{ x0: -1, y0: -1, x1: l.width, y1: l.bottom, color: [0, 0, 0, 0.5] }]), fg: buildTextMeshes(this.device, font, [{ text: l.text, x: 0, y: 0, color: 0xffffff }]) };
        this._mapLabelMeshes.set(key, ms);
      }
      const n = new Node();
      n.position.set(l.x + ox, l.y + oy, z);
      n.scale.set(l.k, l.k, 1);
      for (const mm of ms.bg) n.addDrawable(mm.mesh, material('color', white, colorParams(1, 1, 1, 1, 0, 0), { blend: 'alpha', depthWrite: false, cull: false }), { order: 2 });
      for (const mm of ms.fg) n.addDrawable(mm.mesh, material('color', mm.tex || white, colorParams(1, 1, 1, 1, 0.004, 0), { blend: 'alpha', depthWrite: false, cull: false }), { order: 3 });
      node.add(n);
    }
    return node;
  }

  // The map quad in MapItemRenderer space (0..128 pixels, translated by -64 and z -1)
  mapQuadMesh() {
    if (!this._mapQuad) {
      this._mapQuad = this.device.createMesh(FORMAT.color, new Float32Array([
        // the map texture includes MAP_MARGIN pixels around the map for decorations past its edge
        -64 - MAP_MARGIN, 64 + MAP_MARGIN, -1, 0, 1, 1, 1, 1, 1,
        64 + MAP_MARGIN, 64 + MAP_MARGIN, -1, 1, 1, 1, 1, 1, 1,
        64 + MAP_MARGIN, -64 - MAP_MARGIN, -1, 1, 0, 1, 1, 1, 1,
        -64 - MAP_MARGIN, -64 - MAP_MARGIN, -1, 0, 0, 1, 1, 1, 1,
      ]), { quads: true });
    }
    return this._mapQuad;
  }

  _renderCrystal(e, v, partial) {
    const t = e.ticks + partial;
    const f1 = Math.sin(t * 0.2) / 2 + 0.5;
    const y = f1 * f1 + f1;
    v.cubes.forEach((c, i) => {
      c.position.set(0, y + 0.5, 0);
      c.rotation.set(Math.PI / 3 * (i + 1) * 0.3, t * 3 * D2R * (i + 1), Math.PI / 4);
      c.scale.setScalar(2 / 16 * (1 - i * 0.125));
    });
  }

  // RenderLightningBolt: 4 layers x 3 branches of jagged additive triangle strips
  _renderLightning(e, v) {
    if (v.boltSeed === e.boltVertex && v.boltNode) { v.boltNode.visible = e.lightningState >= 0; return; }
    v.boltSeed = e.boltVertex;
    for (const m of v.ownMeshes) this.device.destroyMesh(m);
    v.ownMeshes = [];
    v.root.clear();
    const seed = BigInt.asIntN(64, BigInt(e.boltVertex || 0));
    const xs = new Array(8), zs = new Array(8);
    let d0 = 0, d1 = 0;
    const random = new JavaRandom(seed);
    for (let i = 7; i >= 0; i--) { xs[i] = d0; zs[i] = d1; d0 += random.nextInt(11) - 5; d1 += random.nextInt(11) - 5; }
    const tris = [];
    const col = [0.45, 0.45, 0.5, 0.3];
    for (let k1 = 0; k1 < 4; k1++) {
      const random1 = new JavaRandom(seed);
      for (let j = 0; j < 3; j++) {
        let k = 7, l = 0;
        if (j > 0) { k = 7 - j; l = k - 2; }
        let d2 = xs[k] - d0, d3 = zs[k] - d1;
        for (let i1 = k; i1 >= l; i1--) {
          const d4 = d2, d5 = d3;
          if (j === 0) { d2 += random1.nextInt(11) - 5; d3 += random1.nextInt(11) - 5; }
          else { d2 += random1.nextInt(31) - 15; d3 += random1.nextInt(31) - 15; }
          let d6 = 0.1 + k1 * 0.2;
          if (j === 0) d6 *= i1 * 0.1 + 1;
          let d7 = 0.1 + k1 * 0.2;
          if (j === 0) d7 *= (i1 - 1) * 0.1 + 1;
          const strip = [];
          for (let j1 = 0; j1 < 5; j1++) {
            let d8 = 0.5 - d6, d9 = 0.5 - d6;
            if (j1 === 1 || j1 === 2) d8 += d6 * 2;
            if (j1 === 2 || j1 === 3) d9 += d6 * 2;
            let d10 = 0.5 - d7, d11 = 0.5 - d7;
            if (j1 === 1 || j1 === 2) d10 += d7 * 2;
            if (j1 === 2 || j1 === 3) d11 += d7 * 2;
            strip.push([d10 + d2, i1 * 16, d11 + d3], [d8 + d4, (i1 + 1) * 16, d9 + d5]);
          }
          for (let s = 0; s + 2 < strip.length; s++) tris.push(strip[s], strip[s + 1], strip[s + 2]);
        }
      }
    }
    const data = new Float32Array(tris.length * 9);
    tris.forEach((p, i) => data.set([p[0] - 0.5, p[1], p[2] - 0.5, 0, 0, col[0], col[1], col[2], col[3]], i * 9));
    const mesh = this.device.createMesh(FORMAT.color, data);
    v.ownMeshes.push(mesh);
    v.boltNode = new Node().addDrawable(mesh, material('color', null, colorParams(1, 1, 1, 1, 0, 0), { blend: 'add', depthWrite: false }), { order: 5 });
    v.boltNode.visible = e.lightningState >= 0;
    v.root.add(v.boltNode);
  }

  _renderFishhook(e, v, p, partial) {
    const g = this.game;
    let ox, oy, oz;
    if (e.owner === g.entityId) {
      const eye = g.eyePosition(partial);
      const look = g.lookVector(partial);
      ox = eye[0] + look[0] * 0.5 - look[2] * 0.35; oy = eye[1] - 0.45; oz = eye[2] + look[2] * 0.5 + look[0] * 0.35;
    } else {
      const o = g.entities.get(e.owner);
      if (!o) return;
      const op = g.entities.interp(o, partial);
      ox = op.x; oy = op.y + 1.2; oz = op.z;
    }
    const data = new Float32Array(32 * 9);
    let prev = null, o = 0;
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const pt = [p.x + (ox - p.x) * t, p.y + 0.25 + (oy - p.y - 0.25) * (t * t + t) * 0.5, p.z + (oz - p.z) * t];
      if (prev) {
        data.set([prev[0], prev[1], prev[2], 0, 0, 1, 1, 1, 1], o); o += 9;
        data.set([pt[0], pt[1], pt[2], 0, 0, 1, 1, 1, 1], o); o += 9;
      }
      prev = pt;
    }
    this.device.updateMesh(v.lineMesh, data);
  }

  // ---------------------------------------------------------------- GUI player preview (GuiInventory.drawEntityOnScreen)

  // InventoryScreen.renderEntityInInventoryFollowsMouse for a mob that already has a world visual: the box
  // (x1, y1)-(x2, y2), the scale, the yOffset and the mouse decide the pose. The live model is re-posed for this
  // GUI pass only; the next world frame sets its position, yaw and light again.
  drawMobInGui(gui, e, x1, y1, x2, y2, scale, yOffset, mx, my) {
    const v = e && this.visuals.get(e.id);
    if (!v || !v.yawGroup || !v.root) return false;
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, f = Math.atan((cx - mx) / 40), f1 = Math.atan((cy - my) / 40);
    const body = 180 + f * 20, entityScale = e.scale || (e.baby ? 0.5 : 1), s = scale / entityScale;
    const saved = { pos: [v.root.position.x, v.root.position.y, v.root.position.z], yaw: v.yawGroup.rotation.y, shadow: v.shadow?.visible, tag: v.tag?.visible };
    v.root.position.set(0, 0, 0); v.yawGroup.rotation.y = (180 - body) * D2R;
    if (v.shadow) v.shadow.visible = false; if (v.tag) v.tag.visible = false;
    for (const m of v.materials || []) m.params.setLight(15, 15); // LightTexture.FULL_BRIGHT
    const mm = mat4.create();
    mat4.translate(mm, mm, cx, cy, 50);
    mat4.scale(mm, mm, s, s, -s);
    mat4.translate(mm, mm, 0, (e.height || 0) / 2 + yOffset * entityScale, 0);
    mat4.rotateZ(mm, mm, Math.PI);
    mat4.rotateX(mm, mm, f1 * 20 * D2R);
    gui.scissor(x1, y1, x2 - x1, y2 - y1);
    gui.drawNode(v.root, mm);
    gui.clearScissor();
    v.root.position.set(...saved.pos); v.yawGroup.rotation.y = saved.yaw;
    if (v.shadow) v.shadow.visible = saved.shadow; if (v.tag) v.tag.visible = saved.tag;
    return true;
  }

  // PlayerSkinWidget (skin report): the reported player's model with that player's skin, origin at the widget's
  // bottom centre, scale height / 2.125, raised 1/16, turned by rotationX around (0, -1.0625, 0) then rotationY
  drawPlayerSkinPreview(gui, x, y, w, h, rotX, rotY, skin, partial = 0) {
    const g = this.game, uuid = skin?.player?.uuid;
    if (!uuid) return false;
    if (this._skinPreview?.e.uuid !== uuid) {
      if (this._skinPreview) this._skinPreview = null;
      const e = g.entities._base(-1002, 0, 0, 0, 0, 0);
      Object.assign(e, { kind: 'player', entityName: 'player', typeName: 'Player', uuid, name: skin.player.name, width: 0.6, height: 1.8,
        bodyYaw: 0, prevBodyYaw: 0, headYaw: 0, prevHeadYaw: 0, pitch: 0, prevPitch: 0, equipment: [null, null, null, null, null], offhand: null });
      const v = this._build(e);
      if (!v) return false;
      this.group.remove(v.root); this.visuals.delete(e.id);
      this._skinPreview = { e, v };
    }
    const { e, v } = this._skinPreview;
    this._renderLiving(e, v, { x: 0, y: 0, z: 0 }, partial);
    v.root.position.set(0, 0, 0); v.yawGroup.rotation.y = 0;
    if (v.shadow) v.shadow.visible = false;
    if (v.tag) v.tag.visible = false;
    for (const m of v.materials || []) m.params.setLight(15, 15);
    const f = h / 2.125, k = 1 / (v.model?.modelScale || 1), mm = mat4.create();
    mat4.translate(mm, mm, x + w / 2, y + h, 100);
    mat4.scale(mm, mm, f, f, f);
    mat4.translate(mm, mm, 0, -0.0625 - 1.0625, 0);
    mat4.rotateX(mm, mm, rotX * D2R);
    mat4.translate(mm, mm, 0, 1.0625, 0);
    mat4.rotateY(mm, mm, rotY * D2R);
    // PlayerSkinWidget.Model: scale(1, 1, -1) on the raw model, whose y runs down from the head
    mat4.scale(mm, mm, k, k, -k);
    mat4.rotateZ(mm, mm, Math.PI);
    gui.drawNode(v.root, mm);
    return true;
  }

  // SmithingScreen's armor stand (1.20+): arms shown, no base plate, body yaw 210, pitch 25, wearing the result
  // (armor in its slot, anything else in the off hand), drawn by InventoryScreen.renderEntityInInventory at
  // (x, y) with scale 25 and rotationXYZ(25 degrees, 0, 180 degrees)
  drawArmorStandPreview(gui, x, y, scale, item, partial = 0) {
    const g = this.game;
    if (!this._smithingStand) {
      const e = g.entities._base(-1001, 0, 0, 0, 0, 25);
      Object.assign(e, { kind: 'armorstand', entityName: 'armor_stand', typeName: 'armor_stand', showArms: true, noBasePlate: true, armorFlags: 4 | 8,
        width: 0.5, height: 1.975, bodyYaw: 210, prevBodyYaw: 210, headYaw: 0, prevHeadYaw: 0, pitch: 25, prevPitch: 25 });
      const v = this._build(e);
      if (!v) return false;
      this.group.remove(v.root); this.visuals.delete(e.id);
      this._smithingStand = { e, v };
    }
    const { e, v } = this._smithingStand;
    e.equipment = [null, null, null, null, null]; e.offhand = null;
    if (item && item.id) {
      const slot = armorType(item, g.items);
      if (slot >= 0 && slot <= 3) e.equipment[4 - slot] = item; else e.offhand = item;
    }
    this._renderLiving(e, v, { x: 0, y: 0, z: 0 }, partial);
    v.root.position.set(0, 0, 0);
    if (v.shadow) v.shadow.visible = false;
    if (v.tag) v.tag.visible = false;
    for (const m of v.materials || []) m.params.setLight(15, 15);
    const mm = mat4.create();
    mat4.translate(mm, mm, x, y, 50);
    mat4.scale(mm, mm, scale, scale, -scale);
    mat4.rotateX(mm, mm, 0.43633232);
    mat4.rotateZ(mm, mm, Math.PI);
    gui.drawNode(v.root, mm);
    return true;
  }

  drawPlayerInGui(gui, x, y, scale, mouseDX, mouseDY) {
    const g = this.game;
    if (!this._guiModel) {
      const s = this.skinFor({ uuid: g.playerUuid || '00000000-0000-0000-0000-000000000000' });
      this._guiModel = M.playerModel(s.slim, 64, 64);
      this._guiMat = entityMaterial(this.skinTex(s), { alphaTest: 0.1, fullBright: true, inventoryLighting: true });
      const root = new Node();
      for (const r of this._guiModel.roots) root.add(r.build());
      for (const r of this._guiModel.roots) r.setMaterial(this._guiMat);
      this._guiRoot = root;
    }
    const pl = g.player;
    const body = Math.atan(mouseDX / 40) * 20;
    const yaw = Math.atan(mouseDX / 40) * 40;
    const pitch = -Math.atan(mouseDY / 40) * 20;
    const m = this._guiModel;
    const args={ls:0,lsa:0,age:g.ticks,yaw:yaw-body,pitch,swing:-9999,sneak:pl.sneaking,...guiHandPoses(g)};
    m.animate(m,args);
    for (const r of m.roots) r.sync();
    updateGuiEquipment(this,m,this._guiRoot,args);
    // translate(x, y, 50), scale(-s, s, s), rotate 180 Z, rotate X (-atan(my/40)*20), then the living renderer
    const mm = mat4.create();
    mat4.translate(mm, mm, x, y, 50);
    mat4.scale(mm, mm, -scale, scale, scale);
    mat4.rotateZ(mm, mm, Math.PI);
    mat4.rotateX(mm, mm, -Math.atan(mouseDY / 40) * 20 * D2R);
    mat4.rotateY(mm, mm, (180 - body) * D2R);
    mat4.scale(mm, mm, -1, -1, 1);
    mat4.translate(mm, mm, 0, -1.5078125 + (pl.sneaking ? 0.125 : 0), 0);
    mat4.scale(mm, mm, 1 / 16, 1 / 16, 1 / 16);
    gui.drawNode(this._guiRoot, mm);
  }
}

function copyPose(from, to) {
  for (const k of Object.keys(to.parts || {})) {
    const a = from.parts[k], b = to.parts[k];
    if (a && b && a instanceof Object && 'rx' in a && 'rx' in b) b.copyAngles(a);
  }
}

function armorMaterialIndex(name) {
  const match = /^(leather|chainmail|iron|diamond|golden|turtle|netherite)_(helmet|chestplate|leggings|boots)$/.exec(name);
  return match ? ['leather', 'chainmail', 'iron', 'diamond', 'golden', 'turtle', 'netherite'].indexOf(match[1]) : -1;
}

// RenderArrow geometry (in arrow pixel units; scaled by 0.05625 and offset -4 on x)
function arrowMesh() {
  const pos = [], uv = [], nor = [];
  const quad = (pts, uvs, n) => { for (let i = 0; i < 4; i++) { pos.push(pts[i][0] - 4, pts[i][1], pts[i][2]); uv.push(uvs[i][0], uvs[i][1]); nor.push(n[0], n[1], n[2]); } };
  const f = 0, f1 = 0.5, f2 = 0, f3 = 5 / 32, f4 = 0, f5 = 0.15625, f6 = 5 / 32, f7 = 10 / 32;
  quad([[-7, -2, -2], [-7, -2, 2], [-7, 2, 2], [-7, 2, -2]], [[f4, f6], [f5, f6], [f5, f7], [f4, f7]], [1, 0, 0]);
  quad([[-7, 2, -2], [-7, 2, 2], [-7, -2, 2], [-7, -2, -2]], [[f4, f6], [f5, f6], [f5, f7], [f4, f7]], [-1, 0, 0]);
  for (let j = 0; j < 4; j++) {
    const a = (j + 1) * Math.PI / 2;
    const c = Math.cos(a), s = Math.sin(a);
    const rot = (p) => [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
    quad([rot([-8, -2, 0]), rot([8, -2, 0]), rot([8, 2, 0]), rot([-8, 2, 0])], [[f, f2], [f1, f2], [f1, f3], [f, f3]], rot([0, 0, 1]));
  }
  return entityMesh(pos, uv, nor, null, { quads: true });
}

export { uuidHash, modelDevice, toDraw };

// EntityMinecart.MATRIX: the two exits of each named rail shape.
const RAIL_EXITS = [[[0, 0, -1], [0, 0, 1]], [[-1, 0, 0], [1, 0, 0]], [[-1, -1, 0], [1, 0, 0]], [[-1, 0, 0], [1, -1, 0]], [[0, 0, -1], [0, -1, 1]],
  [[0, -1, -1], [0, 0, 1]], [[0, 0, 1], [1, 0, 0]], [[0, 0, 1], [-1, 0, 0]], [[0, 0, -1], [-1, 0, 0]], [[0, 0, -1], [1, 0, 0]]];
const RAILS = new Set(['rail', 'powered_rail', 'detector_rail', 'activator_rail']);
const RAIL_SHAPES = ['north_south', 'east_west', 'ascending_east', 'ascending_west', 'ascending_north', 'ascending_south',
  'south_east', 'south_west', 'north_west', 'north_east'];
// Flattened state IDs do not contain a rail-shape metadata nibble.
function railShape(w, x, y, z) {
  const st = w.getState(x, y, z), b = getBlock(st);
  if (!b || !RAILS.has(b.name)) return null;
  const shape = RAIL_SHAPES.indexOf(getStateProperties(st).shape);
  return shape < 0 ? null : shape;
}

// EntityMinecart.getPos: the point on the rail nearest to the position
function railPos(w, x, y, z) {
  const i = Math.floor(x), k = Math.floor(z);
  let j = Math.floor(y);
  if (railShape(w, i, j - 1, k) !== null) j--;
  const dir = railShape(w, i, j, k);
  if (dir === null) return null;
  const a = RAIL_EXITS[dir];
  const d0 = i + 0.5 + a[0][0] * 0.5, d1 = j + 0.0625 + a[0][1] * 0.5, d2 = k + 0.5 + a[0][2] * 0.5;
  const d3 = i + 0.5 + a[1][0] * 0.5, d4 = j + 0.0625 + a[1][1] * 0.5, d5 = k + 0.5 + a[1][2] * 0.5;
  const d6 = d3 - d0, d7 = (d4 - d1) * 2, d8 = d5 - d2;
  let d9;
  if (d6 === 0) d9 = z - k;
  else if (d8 === 0) d9 = x - i;
  else d9 = ((x - d0) * d6 + (z - d2) * d8) * 2;
  let ry = d1 + d7 * d9;
  if (d7 < 0) ry += 1;
  if (d7 > 0) ry += 0.5;
  return [d0 + d6 * d9, ry, d2 + d8 * d9];
}

// EntityMinecart.getPosOffset: getPos `offset` blocks along the rail
function railPosOffset(w, x, y, z, offset) {
  const i = Math.floor(x), k = Math.floor(z);
  let j = Math.floor(y);
  if (railShape(w, i, j - 1, k) !== null) j--;
  const dir = railShape(w, i, j, k);
  if (dir === null) return null;
  y = j;
  if (dir >= 2 && dir <= 5) y = j + 1; // ascending shapes
  const a = RAIL_EXITS[dir];
  let d0 = a[1][0] - a[0][0], d1 = a[1][2] - a[0][2];
  const d2 = Math.sqrt(d0 * d0 + d1 * d1);
  d0 /= d2; d1 /= d2;
  x += d0 * offset; z += d1 * offset;
  if (a[0][1] !== 0 && Math.floor(x) - i === a[0][0] && Math.floor(z) - k === a[0][2]) y += a[0][1];
  else if (a[1][1] !== 0 && Math.floor(x) - i === a[1][0] && Math.floor(z) - k === a[1][2]) y += a[1][1];
  return railPos(w, x, y, z);
}

// ImageBufferDownload.parseUserSkin (1.8+): skins become 64x64 (times the HD factor). Legacy 64x32 skins get their
// limbs copied (mirrored) into the separate left-limb areas. The base layer is made opaque everywhere, and the hat layer
// cleared unless it already has transparency (old skins painted it solid).
export function parseUserSkin(img) {
  let W = 64, H = 64, k = 1;
  while (W < img.width || H < img.height) { W *= 2; H *= 2; k *= 2; }
  const d = new Uint8Array(W * H * 4);
  for (let y = 0; y < Math.min(img.height, H); y++) d.set(img.data.subarray(y * img.width * 4, y * img.width * 4 + Math.min(img.width, W) * 4), y * W * 4);
  if (img.height === 32 * k) {
    // Graphics.drawImage(src, dx1, dy1, dx2, dy2, sx1, sy1, sx2, sy2): dx1 > dx2 mirrors horizontally
    const draw = (dx1, dy1, dx2, dy2, sx1, sy1, sx2, sy2) => {
      const w = Math.abs(dx2 - dx1), h = dy2 - dy1, flip = dx1 > dx2, x0 = Math.min(dx1, dx2);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const sx = sx1 + (flip ? w - 1 - x : x), sy = sy1 + y;
        const si = (sy * W + sx) * 4, di = ((dy1 + y) * W + x0 + x) * 4;
        d[di] = d[si]; d[di + 1] = d[si + 1]; d[di + 2] = d[si + 2]; d[di + 3] = d[si + 3];
      }
    };
    for (const r of [[24, 48, 20, 52, 4, 16, 8, 20], [28, 48, 24, 52, 8, 16, 12, 20], [20, 52, 16, 64, 8, 20, 12, 32], [24, 52, 20, 64, 4, 20, 8, 32],
      [28, 52, 24, 64, 0, 20, 4, 32], [32, 52, 28, 64, 12, 20, 16, 32], [40, 48, 36, 52, 44, 16, 48, 20], [44, 48, 40, 52, 48, 16, 52, 20],
      [36, 52, 32, 64, 48, 20, 52, 32], [40, 52, 36, 64, 44, 20, 48, 32], [44, 52, 40, 64, 40, 20, 44, 32], [48, 52, 44, 64, 52, 20, 56, 32]]) {
      draw(...r.map((v) => v * k));
    }
  }
  const opaque = (x1, y1, x2, y2) => { for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) d[(y * W + x) * 4 + 3] = 255; };
  const transparent = (x1, y1, x2, y2) => {
    for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) if (d[(y * W + x) * 4 + 3] < 128) return;
    for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) d[(y * W + x) * 4 + 3] = 0;
  };
  opaque(0, 0, 32 * k, 16 * k);
  transparent(32 * k, 0, 64 * k, 32 * k);
  opaque(0, 16 * k, 64 * k, 32 * k);
  opaque(16 * k, 48 * k, 48 * k, 64 * k);
  return { width: W, height: H, data: d };
}
