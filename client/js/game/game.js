import { TickRateManager, clientTickMillis } from './tick-rate.js';
import { EntityOutline } from '../render/entity-outline.js';
import { EFFECT_774, createEffectBlend774, tickEffectBlend774 } from './effects-1.21.11.js';
import {bindingResolver} from './keybind-components.js';
import {setKeybindResolver} from '../gui/chat.js';
import {replaceRespawnPlayer} from './respawn-player.js';
import {PLAYER_DATA,respawnPolicy,clampMaxHealth} from './player-native.js';
import {WorldBorder774} from '../world/world-border-1.21.11.js';
import {BorderRenderer} from '../render/world-border.js';
import {applyLookAt} from './look-at.js';
import {componentTemplate} from '../gui/component-translation.js';
import {turnPlayer} from './mouse-look.js';
import {capturePerformance} from '../debug/capture-performance.js';
import {sectionKey} from '../world/section-key.js';
import {trimMeshResidency} from '../render/mesh-residency.js';
import {DirtySections} from '../render/dirty-sections.js';
import {ChatVerifier762,hasNonDefaultChatFont} from '../net/chat-verifier-1.19.4.js';
import {scrollZoom} from './zoom.js';
import {MessageSignatureCache762,filteredChat762} from '../net/chat-state-1.19.4.js';
import { SYSTEM_CHAT_TAG, chatTrustTag } from '../gui/chat-tags.js';
import { multilineToast } from '../gui/system-toast.js';
import{markHotbarPickup,tickPickupAnimations}from'./pickup-animation.js';
import{collectDynamicLights}from'../render/dynamic-lights.js';
import {handleDamage762} from './damage-1.19.4.js';
import {darkness762} from './darkness-1.19.4.js';
import { chatState774 } from '../net/packets.js';
import { decorateChat762 } from '../net/chat-state-1.19.4.js';
import { readPalette774 } from '../world/chunk-1.21.11.js';
import { Reader762 } from '../net/protocol-1.19.4.js';
import {BlockPrediction762} from './block-prediction-1.19.4.js';
import {resolveDimension762} from '../net/protocol-1.19.4.js';
import {ChunkBatchCalculator} from '../net/chunk-batch.js';
import {ENTITY_TYPES,ENTITIES_BY_NAME,FIREBALLS} from './entity-types.js';
import {registryEntries} from '../net/registry-codec.js';
import {captureNetwork} from '../debug/capture-network.js';
import {resetPlayerView} from './respawn-view.js';
import {Mesher} from '../render/mesher.js';
import {SliceWorld} from '../world/slice.js';
import {immediateChunkBuild} from '../render/chunk-build-policy.js';
import {SocialBlocking} from './social-blocking.js';
import { isScoping } from './spyglass.js';
import {ResourceLoadingScreen} from '../gui/screens/loading.js';
import {SocialInteractionsScreen} from '../gui/screens/social.js';
import {GameModeSwitcherScreen} from '../gui/screens/gamemode-switcher.js';
import {sampleBiomeFog} from '../world/biome-effects.js';
import {NbtQueries,copyInspect} from './nbt-queries.js';
import {replaceServerRecipes,resetServerRecipes} from './server-recipes.js';
import {tickPortal,portalWarp} from './portal.js';
import {EaglerTextures} from '../net/eagler-textures.js';
import {zoomFov,smoothCameraActive} from './zoom.js';
import {captureText} from '../debug/text-capture.js';
import {pushLocalPlayer} from './entity-pushing.js';
import {ShaderPackFinal} from '../render/shader-pack.js';
import {CameraEye} from '../render/camera-eye.js';
import { menuInfo774 } from './menus-1.21.11.js';
import { paintingVariantList774 } from './painting-1.21.11.js';
import { RegistryTags } from './tags.js';
import {WaypointManager26_3} from './waypoints-26.3.js';
import {DialogScreen263} from '../gui/screens/dialog-26.3.js';
import { CommandTree } from './commands.js';
import { startSleeping, stopSleeping, updateSleeping, sleepingCamera } from './bed-sleep.js';
import { jarSelectionBox } from '../world/blocks.js';
import { sectionLod, lodDistance } from '../render/lod.js';
// MinecraftJS game core: networking, world sync, ticking, input, camera.
import { buildCrashReport, showCrashScreen } from '../crash.js';
import { mat4 } from '../gfx/math.js';
import { DebugLines } from '../render/debug-lines.js';
import { Profiler } from './profiler.js';
import { celestialAngle } from '../render/sky.js';
import { tr } from '../gui/i18n.js';
import { Connection } from '../net/connection.js';
import { isEaglerAddress } from '../net/address.js';
import { C } from '../net/packets.js';
import { Reader, Writer } from '../net/buffer.js';
import { simplify } from '../net/nbt.js';
import { World } from '../world/world.js';
import { getBlock, getBlockById, getStateProperties } from '../world/blocks.js';
import { isPointInFluid } from '../world/fluids.js';
import { resolveState } from '../world/blockstates.js';
import { biomeInfo,setServerBiomes,setServerBiomeEntries } from '../world/biomes.js';
import { LocalPlayer } from './physics.js';
import { BoatController, HorseController, SteerableController } from './vehicle.js';
import { Advancements } from './advancements.js';
import { RecipeBook } from './recipebook.js';
import { Input } from './input.js';
import {StatsCounter} from './stats-counter.js';
import {STAT_TYPES_26_3,CUSTOM_STATS_26_3} from './stat-registry-26.3.js';
import { Renderer } from '../render/renderer.js';
import { Gui } from '../gui/gui.js';
import { chatToLegacy, chatComponentString, setTranslator } from '../gui/chat.js';
import { Hud } from '../gui/hud.js';
import { Narrator } from '../gui/narrator.js';
import { Tutorial } from './tutorial.js';
import { ScreenManager } from '../gui/screens/manager.js';
import { DownloadingTerrainScreen, levelLoadingReason, DisconnectedScreen, ConnectingScreen } from '../gui/screens/menus.js';
import { ChatScreen } from '../gui/screens/chat.js';
import { PauseScreen,InvisiblePauseScreen } from '../gui/screens/pause.js';
import { DeathScreen } from '../gui/screens/death.js';
import { SignEditScreen } from '../gui/screens/sign.js';
import { openContainerScreen, InventoryScreen, CreativeScreen, handleHotbarSnapshots } from '../gui/screens/containers.js';
import { BookScreen, SleepScreen } from '../gui/screens/book.js';
import { CommandBlockScreen } from '../gui/screens/commandblock.js';
import { Inventory, ContainerWindow } from './container.js';
import { Items } from './items.js';
import { EntityManager, shulkerBox } from './entities.js';
import { EntityRenderer } from '../render/entity-renderer.js';
import { ItemRenderer } from '../render/item-renderer.js';
import { HandRenderer } from '../render/hand-renderer.js';
import { Pistons } from './pistons.js';
import { ServerPacks774 as ServerPacks } from './serverpacks-1.21.11.js';
import { MenuBlur } from '../render/menu-blur.js';
import { PostEffects, entityShaderName } from '../render/post.js';
import { TileEntityRenderer } from '../render/tile-renderer.js';
import { Particles } from '../render/particles.js';
import { ExplosionTracker } from './explosion-tracker.js';
import { Weather } from '../render/weather.js';
import { SoundManager } from '../audio/sound.js';
import { Scoreboard } from './scoreboard.js';
import { Interaction } from './interaction.js';
import { Accounts } from './accounts.js';
import { Cosmetics } from './cosmetics.js';
import { scheduleAutoLogin, cancelAutoLogin, observeServerChat } from './auto-login.js';
import { platform } from '../platform/platform.js';
import { buildSlice } from '../world/slice.js';
import { setModelDevice } from '../render/boxmodel.js';
import { encodePng } from '../util/png.js';
import { DisplayPacer } from '../render/display-pacer.js';
import { MicroProfiler } from './microprofiler.js';

// IAttributeInstance.getAttributeValue: base, + op 0 amounts, x (1 + sum of op 1), x (1 + each op 2)
function attributeValue(prop) {
  let v = prop.value;
  for (const m of prop.modifiers) if (m.operation === 0) v += m.amount;
  let base = v;
  for (const m of prop.modifiers) if (m.operation === 1) v += base * m.amount;
  for (const m of prop.modifiers) if (m.operation === 2) v *= 1 + m.amount;
  return v;
}

// SPacketUpdateTileEntity action per block entity id (signs are handled by applyBlockEntity)
const BLOCK_ENTITY_ACTIONS = {
  mob_spawner: 1, command_block: 2, beacon: 3, skull: 4, flower_pot: 5, banner: 6, structure_block: 7, end_gateway: 8,
  shulker_box: 10, bed: 11, jigsaw:12, campfire:13, beehive:14, bee_nest:14, decorated_pot:'decorated_pot', brushable_block:'brushable_block',
  shelf: 'shelf',
};

const TICK_MS = 50;
// SoundCategory names (SoundCategory.getByName)
const SOUND_CATEGORIES = ['master', 'music', 'record', 'weather', 'block', 'hostile', 'neutral', 'player', 'ambient', 'voice'];

export class Game {
  constructor(assets, settings, device, {deferStart=false}={}) {
    this.assets = assets;
    this.settings = settings;
    this.device = device;
    setModelDevice(device);
    setTranslator((k, a) => assets.translate(k, a),(key,fallback)=>componentTemplate(assets.lang,key,fallback));
    setKeybindResolver(bindingResolver(settings,key=>assets.translate(key)));

    this.input = new Input(settings);
    this.gui = new Gui(device, assets);
    this.gui.guiScaleSetting = settings.guiScale;
    this.applyLanguage();
    this.gui.resize();
    this.items = new Items(assets,()=>this.player);this.items.registryTags=()=>this.tags;
    this.accounts = new Accounts(settings);
    this.socialBlocking=new SocialBlocking(this);
    this.accounts.onActiveChanged=()=>this.socialBlocking.sync();
    this.renderer = new Renderer(device, assets);
    this.renderer.renderDistance = settings.renderDistance;
    this.renderer.gamma = settings.gamma;
    this.sound = new SoundManager(this);
    this.screens = new ScreenManager(this);
    this.hud = new Hud(this);
    this.narrator = new Narrator(this);
    this.gui.narrator=this.narrator;
    this.tutorial = new Tutorial(this);
    this.itemRenderer = new ItemRenderer(this);
    this.gui.itemRenderer=this.itemRenderer;
    this.entityRenderer = new EntityRenderer(this);
    this.eaglerTextures = new EaglerTextures(this);
    this.cosmetics = new Cosmetics(this);
    this.handRenderer = new HandRenderer(this);
    this.tileRenderer = new TileEntityRenderer(this);
    this.renderer.breakContext=()=>({world:this.world,tileRenderer:this.tileRenderer,tileProps:this.tileProps,alternatives:this.settings.blockAlternatives!==false,fancy:!!this.settings.fancyGraphics,smooth:(this.settings.smoothLighting|0)>0});
    this.structureBlocks = new Map(); // "x,y,z" -> structure block tile entity data
    this.jigsawBlocks = new Map();
    this.pistons = new Pistons(this);
    this.serverPacks = new ServerPacks(this);
    this.postEffects = new PostEffects(this);
    this.menuBlur = new MenuBlur(this.device);
    this.shaderPack = new ShaderPackFinal(this);
    this.particles = new Particles(this);
    this.explosionTracker = new ExplosionTracker(this);
    this.debugLines = new DebugLines(this);
    this.borderRenderer = new BorderRenderer(this,{mode:'modern',fadeAtEntity:false});
    this.weather = new Weather(this);
    this.renderer.drawEntities = (d, camRot) => this.entityRenderer.draw(d, camRot);
    this.renderer.columnLoaded = (cx, cz) => !!this.world.getChunk(cx, cz);
    this.renderer.columnRevision = () => this.world._gen;
    this.renderer.opaqueAt = (x, y, z) => { const b = getBlock(this.world.getState(Math.floor(x), Math.floor(y), Math.floor(z))); return !!(b && b.opaque); };
    platform().on('resize', () => { this.gui.resize(); this.renderer.resize(); });
    platform().on('filesdrop', (files) => this.screens.current?.onFilesDrop?.(files));

    this.world = new World();
    this.world.selectionProvider = (state, x, y, z) => this.selectionBox(state, x, y, z);
    this.player = new LocalPlayer();
    this.cameraEye = new CameraEye();
    this.player.onPowderSnow = (...args) => this.particles.nativeParticle('snowflake', ...args);
    this.player.onStep = (x, y, z, state) => this.sound.playStep(x, y, z, state, [this.player.x, this.player.y, this.player.z]);
    this.player.onFall = (dmg, state) => this.sound.playFall(dmg, this.player.x, this.player.y, this.player.z, state);
    this.player.onWaterEnter = () => this._waterSplash();
    this.player.onSwim = (vol) => this.sound.playAtPlayer('entity.player.swim', vol, 1 + (Math.random() - Math.random()) * 0.4);
    this.entities = new EntityManager(this);
    this.waypoints = new WaypointManager26_3(this);
    this.serverLinks = [];
    this.scoreboard = new Scoreboard(this);
    this.advancements = new Advancements(this);
    this.recipeBook = new RecipeBook(this);
    this.nbtQueries=new NbtQueries(this);
    this.inventory = new Inventory(this);
    this.interaction = new Interaction(this);
    this.blockPrediction=new BlockPrediction762(this);this.world.prediction=this.blockPrediction;
    this.conn = null;
    this.reset();

    this._setupWorker();
    this._setupWorldListeners();
    this.applyGraphicsSettings(true);
    this.input.on('key', (e) => this.onKey(e));
    this.input.on('char', (c) => this.screens.onChar(c));
    this.input.on('mouse', (e) => this.onMouse(e));
    this.input.on('wheel', (d) => this.screens.onWheel(d));
    this.input.on('lock', (l) => this.onLockChange(l));
    this.input.on('move', () => this.screens.onMove());

    this.profiler = new Profiler();
    this.tickRate = new TickRateManager(); // ClientLevel.tickRateManager, replaced with each new level
    this.renderer.profiler = this.profiler;
    this.frameTimes = new Float32Array(240); // lagometer (FrameTimer)
    this.frameTimeIndex = 0;
    this.showHitboxes = false;
    this.showProfiler = false;
    this.showLagometer = false;
    platform().on('blur', () => {
      // GameSettings.pauseOnLostFocus (F3+P)
      if (this.settings.pauseOnLostFocus !== false && this.inWorld && !this.screens.current) this.screens.open(new PauseScreen(this));
    });
    this.lastFrame = platform().now();
    this.tickAccumulator = 0;
    this.partial = 0;
    this.fps = 0;
    this.frames = 0;
    this.fpsTimer = platform().now();
    if(!deferStart)platform().requestFrame((t) => this.frame(t));
  }

  reset() {
    this.tags = new RegistryTags();if(this.world)this.world.registryTags=this.tags;
    this.commands = null;
    this.connected = false;
    this.inWorld = false;
    this.entityId = 0;
    this.gameMode = 0;
    this.dimension = 0;
    this.difficulty = 1;
    this.levelType = 'default';
    this.reducedDebug = false;
    this.health = 20;
    this.prevHealth = 20;
    this.food = 20;
    this.saturation = 5;
    this.xpBar = 0;
    this.xpLevel = 0;
    this.xpTotal = 0;
    this.xpDisplayStartTick = -1000;
    this.waypoints?.reset();
    this.heldSlot = 0;
    this.spawnPos = null;
    this.spawnAngle = 0;
    this.spawnPitch = 0;
    this.spawnDimension = null;
    this.doneLoadingTerrain = false;
    this.lastReported = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, sneak: false, sprint: false };
    this.positionUpdateTicks = 0;
    this.thirdPerson = 0;
    this.hideGui = false;
    this.showDebug = false;
    this.effects = new Map();
    this.dead = false;
    this.ticks = 0;
    this.worldBorder = new WorldBorder774();
    if(this.world)this.world.worldBorder=this.worldBorder;
    this.cameraEntity = null;
    this.ridingEntityId = -1;
    this.pendingTeleport = false;
    this.hurtTime = 0;
    this.lastDamageTime = 0;
    this.portalTime = 0;
    this.fovModifier = 1;
    this.prevFovModifier = 1;
    this.sleeping = false;
    this.horseJumpCounter = 0;
    this.horseJump = undefined;
    this.inventoryOpen = false;
    this.window = null;
    if (this.inventory) this.inventory.reset();
    if (this.player) {
      const p = new LocalPlayer();
      p.onStep = this.player.onStep;
      p.onPowderSnow = this.player.onPowderSnow;
      p.onWaterEnter = this.player.onWaterEnter;
      p.onFall = this.player.onFall;
      p.onSwim = this.player.onSwim;
      this.player = p;
    }
  }

  // TextureCompass.updateCompass / TextureClock.updateAnimation: needle and dial follow the world, with
  // vanilla's damped swing. Returns the atlas entries that changed.
  // ItemCompass "angle" / ItemClock "time" item model predicates (1.9+ picks compass_NN / clock_NN models by these);
  // both wobble towards their target like vanilla's held compass and clock
  _updateCompassClock() {
    const surface = this.dimension === 0;
    const cs = this._compass || (this._compass = { angle: 0, delta: 0, clock: 0, clockDelta: 0 });
    let d0 = 0;
    if (this.inWorld) {
      if (surface) {
        const sp = this.spawnPos || { x: 0, z: 0 };
        const d1 = sp.x - this.player.x, d2 = sp.z - this.player.z;
        const yaw = ((this.player.yaw % 360) + 360) % 360;
        d0 = -((yaw - 90) * Math.PI / 180 - Math.atan2(d2, d1));
      } else d0 = Math.random() * Math.PI * 2;
    }
    let d3 = d0 - cs.angle;
    while (d3 < -Math.PI) d3 += Math.PI * 2;
    while (d3 >= Math.PI) d3 -= Math.PI * 2;
    d3 = Math.max(-1, Math.min(1, d3));
    cs.delta += d3 * 0.1;
    cs.delta *= 0.8;
    cs.angle += cs.delta;
    const mod1 = (v) => ((v % 1) + 1) % 1;
    this.compassAngle = mod1(cs.angle / (Math.PI * 2) - 0.5); // compass model (frame 16) points at the target
    let t0 = 0;
    if (this.inWorld) t0 = surface ? celestialAngle(this.world.timeOfDay, 1) : Math.random();
    let t1 = t0 - cs.clock;
    while (t1 < -0.5) t1 += 1;
    while (t1 >= 0.5) t1 -= 1;
    t1 = Math.max(-1, Math.min(1, t1));
    cs.clockDelta += t1 * 0.1;
    cs.clockDelta *= 0.8;
    cs.clock += cs.clockDelta;
    this.clockTime = mod1(cs.clock);
    return [];
  }

  // Minecraft.debugFeedbackTranslated: a bold yellow "[Debug]:" then the message, as a local chat line
  debugFeedback(key, ...args) {
    const t = this.assets.translate;
    this.hud.addChat('§e§l' + t.call(this.assets, 'debug.prefix') + '§r ' + t.call(this.assets, key, args), null, true);
  }

  // F3 + key combinations (Minecraft.processKeyF3, 1.12). Returns true when the key was used.
  _debugCombo(e) {
    const s = this.settings;
    switch (e.code) {
      case 'F4':if((this.permissionLevel|0)>=2)this.screens.open(new GameModeSwitcherScreen(this));else this.debugFeedback('debug.gamemodes.error');return true;
      case 'KeyI':copyInspect(this,!!e.shift);return true;
      case 'KeyC':platform().setClipboard(`/execute in ${this.dimension===-1?'minecraft:the_nether':this.dimension===1?'minecraft:the_end':'minecraft:overworld'} run tp @s ${this.player.x.toFixed(2)} ${this.player.y.toFixed(2)} ${this.player.z.toFixed(2)} ${this.player.yaw.toFixed(2)} ${this.player.pitch.toFixed(2)}`);this.debugFeedback('debug.copy_location.message');return true;
      case 'KeyA': // RenderGlobal.loadRenderers
        for (const c of this.world.chunks.values()) for (let y = c.minSection; y < c.maxSection; y++) this._markSectionDirty(c.x,y,c.z);
        this.debugFeedback('debug.reload_chunks.message');
        return true;
      case 'KeyB':
        this.showHitboxes = !this.showHitboxes; // RenderManager.setDebugBoundingBox
        this.debugFeedback(this.showHitboxes ? 'debug.show_hitboxes.on' : 'debug.show_hitboxes.off');
        return true;
      case 'KeyD': this.hud.clearChat(); return true;
      case 'KeyF': // render distance +1 (Shift: -1)
        s.renderDistance = Math.max(2, Math.min(32, s.renderDistance + (e.shift ? -1 : 1)));
        this.renderer.renderDistance = s.renderDistance;
        s.save();
        if (this.inWorld) this.sendSettings();
        this.debugFeedback('debug.cycle_renderdistance.message', s.renderDistance);
        return true;
      case 'KeyG': // DebugRenderer.toggleChunkBorders
        this.showChunkBorders = !this.showChunkBorders;
        this.debugFeedback(this.showChunkBorders ? 'debug.chunk_boundaries.on' : 'debug.chunk_boundaries.off');
        return true;
      case 'KeyH':
        s.advancedItemTooltips = !s.advancedItemTooltips; s.save();
        this.debugFeedback(s.advancedItemTooltips ? 'debug.advanced_tooltips.on' : 'debug.advanced_tooltips.off');
        return true;
      case 'KeyN': // creative <-> spectator, needs permission level 2
        if ((this.permissionLevel | 0) < 2) this.debugFeedback('debug.creative_spectator.error');
        else this.send(C.chat('/gamemode '+(this.gameMode===3?['survival','creative','adventure','spectator'][this.previousGameMode??1]:'spectator')));
        return true;
      case 'Escape':this.screens.open(new InvisiblePauseScreen(this));return true;
      case 'KeyP':
        s.pauseOnLostFocus = s.pauseOnLostFocus === false; s.save();
        this.debugFeedback(s.pauseOnLostFocus ? 'debug.pause_focus.on' : 'debug.pause_focus.off');
        return true;
      case 'KeyQ':
        this.debugFeedback('debug.help.message');
        for (const k of ['reload_chunks', 'show_hitboxes', 'clear_chat', 'cycle_renderdistance', 'chunk_boundaries', 'advanced_tooltips',
          'creative_spectator','gamemodes', 'pause_focus', 'help', 'reload_resourcepacks']) this.hud.addChat(this.assets.translate('debug.' + k + '.help'), null, true);
        return true;
      case 'KeyT':
        this.debugFeedback('debug.reload_resourcepacks.message');
        this.reloadResources().catch((err) => console.error(err)); // refreshResources
        return true;
      default: return false;
    }
  }

  // "Super Secret Settings...": vanilla cycles post-processing shaders (and back to none). The renderer has no
  // post-processing chain, so these are the full-screen colour effects that can be done with blending.
  cycleSuperSecret() {
    this.superSecret = ((this.superSecret || 0) + 1) % 4;
  }

  _drawSuperSecret(gui) {
    const m = this.superSecret || 0;
    if (!m || this.superSecretOff) return;
    const W = gui.width, H = gui.height;
    if (m === 1) { gui.setBlend('invert'); gui.rect(0, 0, W, H, 0xffffffff); }          // invert
    else if (m === 2) { gui.setBlend('multiply'); gui.rect(0, 0, W, H, 0xff70ff70); }   // green
    else if (m === 3) { gui.rect(0, 0, W, H, 0x80808080); }                             // desaturate-ish wash
    gui.setBlend('alpha');
  }

  // Font flags for the current language (LanguageManager.isCurrentLocaleUnicode / isCurrentLanguageBidirectional)
  applyLanguage() {
    const f = this.gui.font;
    const uniform=!!this.settings.forceUnicodeFont,jp=!!this.settings.japaneseGlyphVariants,bidi=!!this.assets.langBidi;
    const unicodeChanged=f.unicode!==uniform,changed=unicodeChanged||f.bidi!==bidi||!!this.assets.fontOptions?.jp!==jp;
    this.assets.fontOptions={uniform,jp};f.unicode=uniform;f.bidi=bidi;
    // Options.forceUnicodeFont: selectMainFont then resizeDisplay, since calculateScale reads the flag.
    if(unicodeChanged)this.gui.resize?.();
    if(changed){
      f._widthBuckets=null;
      if(this.hud?.chat){this.hud.chatLines=[];for(let i=this.hud.chat.length-1;i>=0;i--)this.hud._wrapChatEntry(this.hud.chat[i]);this.hud.scrollChat(0);}
      for(const v of this.entityRenderer?.visuals?.values()||[])v.tagText=null;
      for(const t of this.tileRenderer?.tiles?.values()||[])if(t.type==='sign')this.tileRenderer._rebuild(t);
    }
  }

  // Switch language (GuiLanguage): reload the strings, update the font and tell the server
  async setLanguage(code) {
    const c = await this.assets.loadLanguage(code);
    this.settings.language = c;
    this.settings.save();
    this.applyLanguage();
    if (this.inWorld) this.sendSettings();
    return c;
  }

  // Rebuild everything that depends on resource packs (textures, models, sounds, fonts)
  async reloadResources(progress) {
    if(!progress){
      const parent=this.screens.current,loading=new ResourceLoadingScreen(this,parent);
      this.screens.open(loading);
      try{await this.reloadResources((message,pct)=>{loading.pct=pct;});await loading.finish();}
      finally{if(this.screens.current===loading){if(parent||this.inWorld)this.screens.open(parent);else this.screens.openMainMenu();}}
      return;
    }
    this.assets.preloadWorldTextures=this.settings.preloadTextures!==false;
    await this.assets.loadResources(progress);
    this.eaglerTextures?.clear();
    this.applyLanguage();
    this.itemRenderer.reset();
    this.entityRenderer.reset();
    this.handRenderer.reset();
    this.tileRenderer.clear();
    this.pistons.clear();
    this.postEffects.clear();
    this.menuBlur.destroy();
    await this.sound.reload();await this.sound.preload();
    this.worker = this.assets.worker;
    this._setupWorker();
    this._meshOptsKey = null;
    this.applyGraphicsSettings(true);
    // Rebuild every loaded section with the new models / atlas
    this.renderer.clearSections();
    if(this._meshUploads)this._meshUploads.length=0;
    for (const c of this.world.chunks.values()) {
      for (let y = c.minSection; y < c.maxSection; y++) this._markSectionDirty(c.x,y,c.z);
      this.tileRenderer.scanChunk(c);
    }
  }

  // ---------------------------------------------------------------- Worker / meshing

  _setupWorker() {
    this.worker = this.assets.worker;
    this.dirty = new DirtySections();
    this.playerAffectedSections=new Set();
    this.immediateMesher=null;
    this.inFlight = new Map();
    this.buildTokens = new Map(); this.buildSerial = 0;
    this.maxInFlight = 3 * (this.worker.size || 1) + 2;
    this._meshUploads=[];
    this.meshedChunks = new Set();
    this._chunkWaitStart = new Map();
    this.meshGen = (this.meshGen || 0) + 1;
    if (!this.tileProps) this.tileProps = new Map();
    this.worker.onmessage = (e) => {
      const m = e.data;
      if (m.type !== 'built') return;
      const key = m.x + ',' + m.y + ',' + m.z;
      if (m.gen !== this.meshGen || m.token !== this.buildTokens.get(key)) return;
      if (!this.world.getChunk(m.x,m.z) || this.dirty.has(key)){this.inFlight.delete(key);return;}
      this._meshUploads.push(m);

    };
    this.meshStats = { builds: 0, ms: 0 };
  }

  // Apply completed worker meshes within a per-frame upload budget. Keep each
  // lease until it is consumed so workers cannot flood the main thread queue.
  _uploadMeshes(){
    const start=platform().now();let applied=0;
    while(this._meshUploads?.length){
      if(applied&&platform().now()-start>=2)break;
      const m=this._meshUploads.shift(),key=m.x+','+m.y+','+m.z;
      if(m.gen!==this.meshGen||m.token!==this.buildTokens.get(key))continue;
      this.inFlight.delete(key);
      if(!this.world.getChunk(m.x,m.z)||this.dirty.has(key))continue;
      this.meshStats.builds++;this.meshStats.ms+=m.ms||0;
      this._chunkUpdatesCount=(this._chunkUpdatesCount||0)+1;
      this.renderer.setSectionMesh(m.x,m.y,m.z,m);if(m.lod||lodDistance(this.settings)!==0)this._lodKey=null;applied++;
    }
  }

  // Forget all meshing state (world change)
  _resetMeshing() {
    if(this._meshUploads)this._meshUploads.length=0;
    this.renderer.clearSections();
    this.dirty.clear();this.playerAffectedSections.clear(); this.inFlight.clear(); this.meshedChunks.clear();
    this.buildTokens.clear();
    this.tileProps.clear();
    this.meshGen++;
  }

  _markSectionDirty(cx,sy,cz) {
    const chunk=this.world.getChunk(cx,cz);
    if(!chunk)return;
    const section=chunk.getSection?chunk.getSection(sy):chunk.sections[sy],key=cx+','+sy+','+cz;
    if(section&&section.nonAir!==0){this.dirty.add(key);return;}
    // Empty sections need no worker job, even if a light packet dirties them.
    // Cancel the old lease as well, so a late worker result cannot restore geometry.
    this.dirty.delete(key);this.inFlight.delete(key);this.buildTokens.delete(key);
    this.playerAffectedSections?.delete(key);this.renderer.removeSection(key);
  }

  // Console-only diagnostics, also reachable in bundled/offline clients.
  microprofile(options) { return capturePerformance(this,options); }

  _setupWorldListeners() {
    const w = this.world;
    w.on('chunkLoaded', (c, bitMap, groundUp) => {
      this.renderer.invalidateVisibility();
      void bitMap; void groundUp;
      for (let y = c.minSection; y < c.maxSection; y++) this._markSectionDirty(c.x,y,c.z);
      this.tileRenderer.scanChunk(c);
      // Neighbours that were already meshed need their edges rebuilt
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nk = (c.x + dx) + ',' + (c.z + dz);
        if (this.meshedChunks.has(nk)) {
          const n = w.getChunk(c.x + dx, c.z + dz);
          if (n) for (let y = n.minSection; y < n.maxSection; y++) if (n.getSection(y)) this.dirty.add(n.x + ',' + y + ',' + n.z);
        }
      }
    });
    w.on('chunkUnloaded', (c) => {
      this.renderer.invalidateVisibility();
      this.renderer.removeChunk(c.x, c.z);
      this.meshedChunks.delete(c.x + ',' + c.z);
      for (let y = c.minSection; y < c.maxSection; y++) { const key=c.x+','+y+','+c.z;this.dirty.delete(key);this.inFlight.delete(key);this.buildTokens.delete(key);this.playerAffectedSections.delete(key); }
      this.tileRenderer.removeChunk(c.x, c.z);
    });
    w.on('sectionDirty', (cx, sy, cz) => {
      if (!w.getChunk(cx, cz) || sy < w.minSection || sy >= w.maxSection) return;
      this._markSectionDirty(cx,sy,cz);
    });
    // World.getCollisionBoxes' entity part (1.12): boats and live shulkers are solid to every mover
    // (getCollisionBoundingBox); a moving boat also collides with pushable entities (EntityBoat.getCollisionBox).
    // Passengers of the same vehicle never collide (isRidingSameEntity).
    w.movingCollider = (bb, out) => this.pistons.collision(bb, out);
    w.shulkerCollider = (x, y, z, state, out) => this.tileRenderer.shulkerCollision(x, y, z, state, out);
    w.entityCollider = (bb, mover) => {
      const out = [];
      const self = mover.entity || null; // the vehicle being steered, or null for the player
      const g = [bb[0] - 0.25, bb[1] - 0.25, bb[2] - 0.25, bb[3] + 0.25, bb[4] + 0.25, bb[5] + 0.25];
      for (const e of this.entities.map.values()) {
        if (e === self || e.dead) continue;
        if (self ? e.riding === self.id : e.id === this.ridingEntityId) continue;
        const solid = e.kind === 'boat' || (e.kind === 'mob' && e.type === 69);
        const pushable = self && self.kind === 'boat' && (e.kind === 'player' || e.kind === 'mob' || e.kind === 'boat' || e.kind === 'minecart') && e.riding < 0;
        if (!solid && !pushable) continue;
        const hw = (e.width || 0) / 2;
        const eb = e.kind === 'mob' && e.type === 69 ? shulkerBox(e) : [e.x - hw, e.y, e.z - hw, e.x + hw, e.y + (e.height || 0), e.z + hw];
        if (!(eb[3] > g[0] && eb[0] < g[3] && eb[4] > g[1] && eb[1] < g[4] && eb[5] > g[2] && eb[2] < g[5])) continue;
        if (eb[3] > bb[0] && eb[0] < bb[3] && eb[4] > bb[1] && eb[1] < bb[4] && eb[5] > bb[2] && eb[2] < bb[5]) out.push(eb);
      }
      return out;
    };
    w.on('blockChanged', (x, y, z, oldState, newState) => {
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++)this.playerAffectedSections.add(((x+dx)>>4)+','+((y+dy)>>4)+','+((z+dz)>>4));
      this.pistons.onBlockChanged(x, y, z);
      this.tileRenderer.onBlockChanged(x, y, z, oldState, newState);
    });
  }

  // Graphics options that affect meshing (fancy leaves, smooth lighting)
  applyGraphicsSettings(initial = false) {
    const s = this.settings;
    if(this._distantTextures===false&&s.animateDistantTextures!==false&&this.assets.atlasTexture)this.device.updateTexture(this.assets.atlasTexture,this.assets.atlas.data);
    this._distantTextures=s.animateDistantTextures!==false;
    // Minimum and Maximum smooth lighting render the same in 1.8.9 (only 'ambient occlusion on' is checked)
    const opts = { lodFastLeaves: !!s.lodFastLeaves, fancy: !!s.fancyGraphics, smooth: (s.smoothLighting | 0) > 0 ? 2 : 0, alt: s.blockAlternatives !== false, biomeBlendRadius: s.biomeBlendRadius ?? 2 };
    this.assets.setMipmapLevels(s.mipmapLevels === undefined ? 4 : s.mipmapLevels);
    platform().vsync = s.enableVsync !== false;
    const key = JSON.stringify(opts);
    if (key === this._meshOptsKey) return;
    this._meshOptsKey = key;
    this.worker.postMessage({ type: 'options', options: opts });
    this.meshingOptions=opts;if(this.immediateMesher){Object.assign(this.immediateMesher.options,opts);this.immediateMesher.stateModels.clear();}
    if (!initial) {
      for (const c of this.world.chunks.values()) for (let y = c.minSection; y < c.maxSection; y++) this._markSectionDirty(c.x,y,c.z);
    }
  }

  _lodCamera() {
    return this.renderer.camPos || [this.player.x, this.player.y, this.player.z];
  }

  _lodFor(cx, cz, sy = 0) {
    const previous = !!this.renderer.sections.get(sectionKey(cx,sy,cz))?.lod;
    return sectionLod(this.settings, this._lodCamera(), cx, sy, cz, previous);
  }

  // Recheck at block boundaries and after sections arrive, rather than chunk borders.
  _updateLod() {
    const camera = this._lodCamera(),distance=lodDistance(this.settings);
    if(distance===0&&this._lodKey==='disabled')return;
    const key = distance===0?'disabled':Math.floor(camera[0]) + ',' + Math.floor(camera[1]) + ',' + Math.floor(camera[2]) + ',' + distance + ',' + this.renderer.sections.size;
    if (key === this._lodKey) return;
    this._lodKey = key;
    for (const section of this.renderer.sections.values()) {
      if (section.lod !== sectionLod(this.settings,camera,section.cx,section.sy,section.cz,section.lod)) this.dirty.add(section.cx + ',' + section.sy + ',' + section.cz);
    }
  }

  _scheduleMeshes() {
    trimMeshResidency(this,this._lodCamera());
    if(this._meshUploads?.length)this._uploadMeshes();
    const started=platform().now();let posted=0;
    // A lost lease must become dirty again, including when the pool is full.
    for(const [key,time] of this.inFlight)if(started-time>10000){this.inFlight.delete(key);this.buildTokens.delete(key);this.dirty.add(key);}
    this._updateLod();
    if (!this.dirty.size || this.inFlight.size >= this.maxInFlight && this.settings.prioritizeChunkUpdates==='none') return;
    const camera = this._lodCamera();
    const px = camera[0] / 16, py = camera[1] / 16, pz = camera[2] / 16;
    const rd = this.settings.renderDistance + 1;
    const queue=this.dirty.prioritized(px,py,pz,rd),deferred=[];
    // Player-triggered immediate rebuilds must not wait behind the terrain backlog.
    const urgent=[];
    if(this.settings.prioritizeChunkUpdates!=='none')for(const key of this.playerAffectedSections){
      const [cx,sy,cz]=key.split(',').map(Number);
      if(this.dirty.has(key)&&Math.abs(cx-Math.floor(px))<=rd&&Math.abs(cz-Math.floor(pz))<=rd)urgent.push([key,cx,sy,cz]);
    }
    let inspected=0,urgentIndex=0;
    try { for(;;){
      if(inspected&&platform().now()-started>=2)break;
      const entry=urgentIndex<urgent.length?urgent[urgentIndex++]:queue.pop();
      if(!entry)break;
      const [key,cx,sy,cz]=entry;
      if(!this.dirty.has(key))continue;
      inspected++;
      if(this.inFlight.has(key)&&!immediateChunkBuild(this.settings.prioritizeChunkUpdates,this.playerAffectedSections.has(key),cx,sy,cz,camera)){deferred.push(entry);continue;}
      const chunk=this.world.getChunk(cx,cz),sec=chunk?.getSection(sy);
      if(!sec||sec.nonAir===0){this.dirty.delete(key);this.playerAffectedSections.delete(key);this.inFlight.delete(key);this.buildTokens.delete(key);this.renderer.removeSection(key);continue;}
      // Wait for horizontal neighbours so edge faces are culled correctly.
      let ready=true;
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])if(!this.world.getChunk(cx+dx,cz+dz)){
        const column=cx+','+cz,age=this._chunkWaitStart.get(column);
        if(age===undefined){this._chunkWaitStart.set(column,platform().now());ready=false;}
        else if(platform().now()-age<1500)ready=false;
        break;
      }
      if(!ready){deferred.push(entry);continue;}
      if(this.inFlight.size>=this.maxInFlight&&!immediateChunkBuild(this.settings.prioritizeChunkUpdates,this.playerAffectedSections.has(key),cx,sy,cz,camera)){deferred.push(entry);continue;}
      this.dirty.delete(key);
      this.inFlight.set(key, platform().now());
      this.meshedChunks.add(cx + ',' + cz);
      const slice = buildSlice(this.world, cx, sy, cz, this.tileProps, this.settings.biomeBlendRadius ?? 2);
      const token=++this.buildSerial;this.buildTokens.set(key,token);
      const immediate=immediateChunkBuild(this.settings.prioritizeChunkUpdates,this.playerAffectedSections.delete(key),cx,sy,cz,camera);
      if(immediate){if(!this.immediateMesher){this.immediateMesher=new Mesher(null,this.assets.modelStore);Object.assign(this.immediateMesher.options,this.meshingOptions);}const start=platform().now(),res=this.immediateMesher.buildSection(new SliceWorld(slice),cx,sy,cz,!!this._lodFor(cx,cz,sy));this.inFlight.delete(key);this.renderer.setSectionMesh(cx,sy,cz,res||{empty:true});this.meshStats.builds++;this.meshStats.ms+=platform().now()-start;this._chunkUpdatesCount=(this._chunkUpdatesCount||0)+1;this._lodKey=null;posted++;continue;}
      this.worker.postMessage({ type: 'build', gen: this.meshGen, token, slice, lod: this._lodFor(cx, cz, sy) }, [slice.states.buffer, slice.light.buffer, slice.biomes.buffer]);
      posted++;
    }}finally{for(const entry of deferred)if(this.dirty.has(entry[0]))queue.add(entry);}

  }

  // ---------------------------------------------------------------- Connection

  // Connect as the active account (or as an explicit offline username)
  async connect(host, port, username = null, transfer = null) {
    this.disconnect(true);
    this.serverBrand = null;
    const attempt=this.connectAttempt=(this.connectAttempt||0)+1;
    this.reset();
    this.serverAddress = { host, port };
    this.screens.open(new ConnectingScreen(this, host, port));
    let auth = transfer?.auth || null;
    if (!username && !transfer) {
      let acc = this.accounts.active();
      // MCJS WebSocket servers log in by name only (no Mojang session check)
      if (acc.type === 'microsoft' && !isEaglerAddress(host)) {
        try { acc = await this.accounts.ensureFresh(acc); } catch (e) {
          if(attempt!==this.connectAttempt)return;
          this.screens.open(new DisconnectedScreen(this, tr('disconnect.loginFailed'), e.message));
          return;
        }
        auth = { accessToken: acc.accessToken, uuid: acc.uuid };
      }
      if (acc.type === 'microsoft') { try { await this.cosmetics.prepareProfile(acc); } catch (e) { /* no skin route */ } }
      username = acc.name;
    }
    if(attempt!==this.connectAttempt)return;
    await this.socialBlocking.sync();
    if(attempt!==this.connectAttempt)return;
    if(this.accountPrivileges?.multiplayerServer===false){this.screens.open(new DisconnectedScreen(this,tr('connect.failed'),tr('title.multiplayer.disabled')));return;}
    this.username = username;
    const s = this.settings;
    const conn = this.conn = new Connection({locale:this.assets?.language || 'en_us',distance:s?.renderDistance ?? 8,
      chatVisibility:s?.chatVisibility,chatColors:s?.chatColors,skinParts:s?.skinParts,mainHand:s?.mainHand === 'left' ? 0 : 1,allowServerListing:s?.allowServerListing??true}, this);
    conn.on('control', (m) => this.onControl(m, conn));
    conn.on('packet', (p) => { if (this.conn === conn) this.handlePacket(p); });
    conn.on('close', () => { if (this.conn === conn) this.onConnectionClosed(); });
    conn.on('transfer', packet => {
      if (this.conn === conn) void this.connect(packet.host, packet.port, username, {...packet, auth});
    });
    conn.on('reconfiguration_start', () => {
      if (this.conn !== conn) return;
      if (chatState774.offset > 0) this.send(chatState774.flush());
      this.leaveWorld(true);
      this.connected = true;
      this.doneLoadingTerrain = false;
      this.screens.open(new ConnectingScreen(this, host, port));
      this.screens.current.status = tr('connect.reconfiguring');
    });
    conn.on('configuration', packet => {
      if (this.conn !== conn) return;
      if (packet.name === 'reset_chat') {
        this.hud.clearChat();
        this.hud.sentHistory = [];
      }
      // ClientConfigurationPacketListener: minecraft:brand is the server brand shown by F3
      if (packet.name === 'custom_payload') this.on_custom_payload(packet);
    });
    // 26.3 configuration sends its resource-pack push/pop as its own packets; route them
    // through the same repository (prompt, cached download, SHA-1 check) as 1.20.6.
    conn.on('resource_pack', packet => {
      if (this.conn !== conn) return;
      this.serverPacks.handle(packet.url, packet.hash, status => {
        if (this.conn === conn) conn.ws?.sendResourcePackStatus?.(packet.uuid, status);
      }, !!packet.forced, packet.prompt == null ? null : JSON.stringify(packet.prompt));
    });
    conn.on('resource_pack_remove', packet => {
      if (this.conn === conn && !packet.uuid) this.serverPacks.clear();
    });
    try {
      await conn.connect(host, port, username, auth, transfer);
    } catch (e) {
      if(this.conn!==conn)return;
      this.screens.open(new DisconnectedScreen(this, tr('connect.failed'), e.message));
    }
  }

  disconnect(silent = false, reason) {
    cancelAutoLogin();
    this.connectAttempt=(this.connectAttempt||0)+1;
    if (this.conn) {
      const c = this.conn;
      this.conn = null;
      c.close();
    }
    this.leaveWorld();
    if (!silent) this.screens.openMainMenu(reason);
  }

  // NetHandlerPlayClient.handleChangeGameState(5): a demo server's welcome screen (0) and control hints (101-103)
  onDemoMessage(value) {
    const s = this.settings, key = (k) => s.keyName(s.keys[k]);
    const say = (k, ...args) => this.hud.addChat(this.assets.translate(k, args), null, true);
    if (value === 0) import('../gui/screens/demo.js').then((m) => this.screens.open(new m.DemoScreen(this)));
    else if (value === 101) say('demo.help.movement', key('forward'), key('left'), key('back'), key('right'));
    else if (value === 102) say('demo.help.jump', key('jump'));
    else if (value === 103) say('demo.help.inventory', key('inventory'));
  }

  // EntityPlayer.canUseCommandBlock: creative and op level 2
  canUseCommandBlock() { return this.gameMode === 1 && (this.permissionLevel | 0) >= 2; }

  updateWindowTitle(){
    const base=this.assets.translate('minecraftjs.version');
    platform().setTitle?.(base+(this.inWorld?' - '+this.assets.translate('title.multiplayer.other'):''));
  }

  leaveWorld(preserveServerPacks = false) {
    setServerBiomes(null);
    this.worker?.postMessage({type:'serverBiomes',codec:null});
    resetServerRecipes(this);this.nbtQueries?.clear();
    this.structureBlocks.clear();
    this.jigsawBlocks.clear();
    if (this.tutorial) this.tutorial.stop();
    this.eaglerTextures?.clear();
    this.inWorld = false;
    this.updateWindowTitle?.();
    this.connected = false;
    this.world.clear();
    this._resetMeshing();
    this.entities.clear();
    this.tileRenderer.clear();
    this.pistons.clear();
    this.particles.clear();
    this.sound.stopAll();
    this.input.unlock();
    // Per-server state: tab list, teams, objectives/sidebar, header/footer, titles, action bar
    this.scoreboard.reset();
    this.tags = new RegistryTags();if(this.world)this.world.registryTags=this.tags; this.commands = null;
    if (this.advancements) this.advancements.clear();
    this.hud.resetServerState();
    this.statsCounter = null;
    if (this.serverPacks && !preserveServerPacks) this.serverPacks.clear();
  }

  onControl(m, conn) {
    if (this.conn !== conn) return;
    switch (m.type) {
      case 'status':
        if (this.screens.current instanceof ConnectingScreen) this.screens.current.status = m.key ? tr(m.key) : m.message;
        break;
      case 'login_success':
        this.connected = true;
        this.playerUuid = m.uuid;
        this.username = m.username;
        this.screens.open(new DownloadingTerrainScreen(this));
        break;
      case 'kicked':
        this.kickReason = chatToLegacy(m.reason);
        break;
      case 'error':
        this.lastError = m.message;
        break;
      default: break;
    }
  }

  onConnectionClosed() {
    cancelAutoLogin();
    const reason = this.kickReason || (this.lastError ? this.lastError : tr('disconnect.closed'));
    const title = this.inWorld || this.connected ? tr('disconnect.lost') : tr('connect.failed');
    this.conn = null;
    this.leaveWorld();
    this.kickReason = null;
    this.lastError = null;
    this.screens.open(new DisconnectedScreen(this, title, reason));
  }

  send(bytes) { if (this.conn) this.conn.send(bytes); }

  // ---------------------------------------------------------------- Packet handling

  // MinecraftJS extra: the MicroProfiler follows its setting (created on first use)
  ensureMicroProfiler() {
    if (!this.microprofiler && !this.settings.microprofiler) return null;
    this.microprofiler ||= new MicroProfiler(this);
    if (this.settings.microprofilerOverlay) this.microprofiler.overlay = this.settings.microprofilerOverlay;
    this.microprofiler.setEnabled(!!this.settings.microprofiler);
    return this.microprofiler;
  }

  handlePacket(p) {
    const h = this['on_' + p.name];
    if (h) {
      try { h.call(this, p); } catch (e) { console.error('Error handling', p.name, e); }
    }
  }

  on_keep_alive(p) { this.send(C.keepAlive(p.keepAliveId)); }
  on_chunk_batch_start() { (this.chunkBatch ??= new ChunkBatchCalculator(() => platform().now())).start(); }
  on_chunk_batch_finished(p) {
    this.send(C.chunkBatchReceived((this.chunkBatch ??= new ChunkBatchCalculator(() => platform().now())).finish(p.batchSize)));
  }
  on_set_projectile_power(p) {
    const entity = this.entities.get(p.id);
    if (!entity || !(FIREBALLS.has(entity.entityName) || ['wind_charge', 'breeze_wind_charge'].includes(entity.entityName))) return;
    if (p.accelerationPower !== undefined) {
      entity.accelerationPower = p.accelerationPower;
      if (Number.isFinite(entity.accelX) && Number.isFinite(entity.accelY) && Number.isFinite(entity.accelZ)) {
        if (!entity._accelDir) {
          const len = Math.hypot(entity.accelX, entity.accelY, entity.accelZ);
          if (len > 0) entity._accelDir = [entity.accelX / len, entity.accelY / len, entity.accelZ / len];
        }
        if (entity._accelDir) {
          [entity.accelX, entity.accelY, entity.accelZ] = entity._accelDir.map((n) => n * p.accelerationPower);
        }
      }
      return;
    }
    const legacyPower = p['power'];
    if (legacyPower) {
      entity.accelX = legacyPower.x; entity.accelY = legacyPower.y; entity.accelZ = legacyPower.z;
    }
  }
  // Native combat-enter/end handlers intentionally have no side effects.
  on_enter_combat_event() {}
  on_end_combat_event() {}
  on_ping_response(p) {
    const samples = this.pingSamples ??= [];
    samples.push(Math.floor(platform().now()) - Number(p.id));
    if (samples.length > 240) samples.shift();
  }
  on_debug_sample(p) {
    // RemoteDebugSampleType.TICK_TIME is the only native sample category.
    if (p.type !== 0) return;
    const samples = this.serverTickSamples ??= [];
    samples.push(p.sample.slice());
    if (samples.length > 240) samples.shift();
  }
  // ClientboundDebug*ValuePacket / ClientboundDebugEventPacket. These only arrive after a
  // debug_subscription_request; keep the values keyed by subscription so the optional update
  // can also clear one entry, and cap the event stream instead of growing without bound.
  resetDebugValues() {
    this.debugValues = {block:new Map(),chunk:new Map(),entity:new Map(),events:[]};
  }
  recordDebugValue(scope,key,p) {
    const values = (this.debugValues ??= {block:new Map(),chunk:new Map(),entity:new Map(),events:[]});
    if (scope === 'event') {
      values.events.push({subscription:p.subscription,subscriptionName:p.subscriptionName,value:p.value});
      if (values.events.length > 256) values.events.shift();
      return;
    }
    const id = p.subscription + ':' + key;
    if (p.value === null) values[scope].delete(id);
    else values[scope].set(id,{subscription:p.subscription,subscriptionName:p.subscriptionName,value:p.value});
  }
  on_debug_block_value(p) {
    this.recordDebugValue('block',p.position.x + ',' + p.position.y + ',' + p.position.z,p);
  }
  on_debug_chunk_value(p) { this.recordDebugValue('chunk',p.chunkX + ',' + p.chunkZ,p); }
  on_debug_entity_value(p) { this.recordDebugValue('entity',p.entityId,p); }
  on_debug_event(p) { this.recordDebugValue('event',null,p); }

  on_simulation_distance(p) { this.serverSimulationDistance=p.distance; }

  on_update_view_distance(p) { this.serverViewDistance=p.viewDistance; }
  on_update_view_position(p) { this.serverChunkCenter={x:p.chunkX,z:p.chunkZ}; }
  // ClientboundTickingStatePacket / ClientboundTickingStepPacket (26.3 native fields)
  on_set_ticking_state(p) {
    const rate = p.tickRate ?? p.tick_rate, frozen = !!(p.isFrozen ?? p.is_frozen);
    this.serverTickRate = rate; this.serverFrozen = frozen;
    this.tickRate.setTickRate(rate); this.tickRate.setFrozen(frozen);
  }
  on_step_tick(p) { const steps = p.tickSteps ?? p.tick_steps; this.serverStepTicks = steps; this.tickRate.setFrozenTicksToRun(steps); }

  on_chat_suggestions(p) {
    const entries=this.customChatCompletions??=new Set();
    if(p.action===2)entries.clear();
    if(p.action===0||p.action===2)for(const entry of p.entries)entries.add(entry);
    else if(p.action===1)for(const entry of p.entries)entries.delete(entry);
  }

  on_login(p) {
    this.customChatCompletions=new Set();
    this.resetDebugValues();
    this.chunkBatch = null;
    this.pingSamples = []; this.serverTickSamples = [];
    this.spawnPos = null; this.spawnAngle = 0; this.spawnPitch = 0; this.spawnDimension = null;
    this.worldBorder?.reset();
    this.serverData=null;this.enforcesSecureChat=!!p.enforcesSecureChat;this.chatSignatures=new MessageSignatureCache762();this.chatVerifier?.reset();
    this.enabledFeatures=new Set(p.enabledFeatures||['minecraft:vanilla']);this.commandTags=p.commandTags||{};
    if(p.registryTags)this.tags?.replace(p.registryTags);
    this.blockPrediction?.reset();chatState762.reset();
    this.explosionTracker?.clear();
    resetPlayerView(this);
    this.interaction?.predictedDoors?.clear();
    this.serverSimulationDistance=p.simulationDistance;
    if(p.biomeRegistrySize)this.world.biomeRegistrySize=p.biomeRegistrySize;
    else {
      const nativeBiomes=registryEntries(simplify(p.dimensionCodec),'minecraft:worldgen/biome');
      this.world.biomeRegistrySize=Math.max(1,...nativeBiomes.map(b=>b.id+1));
    }
    if(p.blockStateRegistrySize)this.world.blockStateRegistrySize=p.blockStateRegistrySize;
    if(p.airStates)this.world.airStates=p.airStates.slice();
    this.tickRate = new TickRateManager();
    // 1.20.2+: the server brand arrives during configuration and carries into play (CommonListenerCookie)
    this.serverViewDistance=p.viewDistance??this.settings.renderDistance;
    resetServerRecipes(this);this.nbtQueries?.clear();
    this.eaglerTextures?.clear();
    this.interaction?.predictedBlocks?.clear();
    // handleJoinGame always starts a new WorldClient (proxies may send another Join Game on server switch)
    if (this.inWorld) {
      this.world.clear();
      this._resetMeshing();
      this.entities.clear();
      this.tileRenderer.clear();
    this.pistons.clear();
    }
    this.cameraEye?.reset();
    this.entityId = p.entityId;
    this.selfMetadata = {};
    this.maxHealth = 20;
    this.previousGameMode=p.previousGameMode>=0?p.previousGameMode:null;
    this.gameMode = p.gameMode & 7;
    this.hardcore = p.isHardcore;
    this.dimension = p.dimension;
    this.worldName=p.worldName;this.dimensionData=p.dimensionData;this.lastDeathLocation=p.death;
    if(p.dimensionCodec){
      this.dimensionCodec=p.dimensionCodec;
      const paintEntries = registryEntries(simplify(p.dimensionCodec), 'minecraft:painting_variant');
      if (paintEntries?.length) this.paintingVariants = paintingVariantList774(paintEntries);
    }
    if(p.biomeEntries){setServerBiomeEntries(p.biomeEntries);this.worker?.postMessage({type:'serverBiomes',entries:p.biomeEntries});}
    else if(p.dimensionCodec){this.dimensionCodec=p.dimensionCodec;setServerBiomeEntries?.();setServerBiomes(simplify(p.dimensionCodec));this.worker?.postMessage({type:'serverBiomes',codec:simplify(p.dimensionCodec)});}
    if(p.difficulty!==undefined)this.difficulty = p.difficulty;
    this.maxPlayers = p.maxPlayers;
    this.levelType = p.levelType;
    this.reducedDebug = p.reducedDebugInfo;
    this.world.protocol = 774;
    this.world.setDimension(p.dimension,p.dimensionData||{});
    if(p.dimensionData)this.world.hasSky=!!p.dimensionData.has_skylight;
    this.world.setBiomeSeed?.(p.hashedSeed);
    this.applyGameMode();
    this.inWorld = true;
    this.updateWindowTitle?.();
    this.sendSettings();
    this.send(C.customPayload('minecraft:brand', new Writer().string('vanilla').build()));
    scheduleAutoLogin(this);
  }

  sendSettings() {
    const s = this.settings;
    this.send(C.settings(this.assets.language || 'en_us', s.renderDistance, s.chatVisibility, s.chatColors, s.skinParts, s.mainHand === 'left' ? 0 : 1,s.allowServerListing));
  }

  applyGameMode() {
    const gm = this.gameMode;
    const p = this.player;
    p.creative = gm === 1;
    p.spectator = gm === 3;
    p.allowFlying = gm === 1 || gm === 3;
    p.invulnerable = gm === 1 || gm === 3;
    if (gm === 3) p.flying = true;
    if (gm === 0 || gm === 2) p.flying = false;
  }

  captureNetwork(options) { return captureNetwork(this,options); }

  captureText(options) { return captureText(this,options); }

  on_custom_payload(p) {
    if(p.channel==='minecraft:brand')try{this.serverBrand=new Reader(p.data).string();}catch{}
    this.eaglerTextures?.handle(p.channel,p.data);
  }

  on_server_data(p){
    const secure=p.enforcesSecureChat===undefined?this.enforcesSecureChat:!!p.enforcesSecureChat;
    this.serverData={motd:p.motd,iconBytes:p.iconBytes??null,enforcesSecureChat:secure};
    if(p.enforcesSecureChat!==undefined)this.enforcesSecureChat=secure;
    //// Native ClientPacketListener.handleServerData: only revisions carrying the
    //// policy field may change the secure-chat warning state here.
    if(p.enforcesSecureChat!==undefined&&!secure)this.hud.addToast(multilineToast(this.gui,'unsecureServer',this.assets.translate('multiplayer.unsecureserver.toast.title'),this.assets.translate('multiplayer.unsecureserver.toast'),10000));
  }
  on_feature_flags(p){this.enabledFeatures=new Set(p.features);}
  on_system_chat(p){this.on_chat({message:p.content,position:p.isActionBar?2:1});}
  on_profileless_chat(p){this.on_chat({message:JSON.stringify(decorateChat762(simplify(this.dimensionCodec),p,JSON.parse(p.message))),position:1});}
  on_player_chat(p){
   const cache=this.chatSignatures||=new MessageSignatureCache762(),previous=(p.previousMessages||[]).map(entry=>cache.resolve(entry));
   if(previous.some(s=>s===null)){this.disconnect(false,tr('multiplayer.disconnect.invalid_packet'));return;}
   if(this.scoreboard?.players&&!this.scoreboard.players.has(p.sender)){this.disconnect(false,tr('multiplayer.disconnect.chat_validation_failed'));return;}
   const verified=(this.chatVerifier||=new ChatVerifier762()).validate(p,previous,{enforced:!!this.enforcesSecureChat});
   if(!verified.valid){this.disconnect(false,tr('multiplayer.disconnect.chat_validation_failed'));return;}
   cache.push(previous,p.signature);
   let content=p.unsignedChatContent?JSON.parse(p.unsignedChatContent):{text:p.plainMessage};
   const codec=simplify(this.dimensionCodec),decorated=decorateChat762(codec,p,content);
   let trust=verified.signed&&!verified.stale?'secure':'unverified';
   if(trust==='secure'&&(!chatComponentString(decorated).includes(p.plainMessage)||p.unsignedChatContent&&hasNonDefaultChatFont(JSON.parse(p.unsignedChatContent))))trust='modified';
   const blocked=this.hiddenPlayers?.has(p.sender)||this.socialBlocking?.isBlocked(p.sender)||this.blockedPlayers?.has(p.sender),shown=p.filterType!==1&&!blocked&&this.settings.chatVisibility===0&&!(this.settings.onlyShowSecureChat&&trust==='unverified');
   if(chatState774.process(p.signature,shown)&&chatState774.offset>64)this.send(chatState774.flush());if(!shown)return;
   if(p.filterType===2)content=filteredChat762(p.plainMessage,p.filterTypeMask);
   this.on_chat({sender:p.sender,message:JSON.stringify(p.filterType===2?decorateChat762(codec,p,content):decorated),position:0,trust,originalMessage:p.plainMessage,signature:p.signature});
  }
  on_hide_message(p){
   const signature=(this.chatSignatures||=new MessageSignatureCache762()).resolve({id:p.signatureId,signature:p.signature});
   if(!signature){this.disconnect(false,tr('multiplayer.disconnect.invalid_packet'));return;}
   chatState774.ignore(signature);this.hud.deleteChatMessage(signature);
  }
  on_player_remove(p){this.on_player_info({action:4,data:p.players.map(uuid=>({uuid}))});}
  on_hurt_animation(p){if(p.entityId===this.entityId){this.hurtTime=10;this.attackedAtYaw=p.yaw;}else{const e=this.entities.get(p.entityId);if(e){e.hurtTime=10;e.attackedAtYaw=p.yaw;}}}
  on_damage_event(p){handleDamage762(this,p,simplify(this.dimensionCodec));}
  on_chunk_biomes(p){
   const decoded=p.biomes.map(update=>{const r=new Reader(update.data),biomes=new Uint32Array(this.world.sectionCount*64);for(let i=0;i<this.world.sectionCount;i++)biomes.set(readPalette774(r,64,this.world.biomeRegistrySize,'biomes'),i*64);if(r.remaining())throw Error('Trailing 774 biome update');return{...update,biomes};});
   for(const u of decoded){const c=this.world.getChunk(u.x,u.z);if(!c)continue;c.biomes=u.biomes;c.biomes3D=true;for(let sy=this.world.minSection;sy<this.world.maxSection;sy++)for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)this.world.emit('sectionDirty',u.x+dx,sy,u.z+dz);}
  }
  on_chat(p) {
    if(this.hiddenPlayers?.has(p.sender)||(this.socialBlocking?.isBlocked(p.sender)||this.blockedPlayers?.has(p.sender)))return;
    if(this.settings.hideMatchedNames&&p.position!==0){const name=chatToLegacy(p.message).replace(/§./g,'').match(/<([^>]+)>/)?.[1],id=[...(this.scoreboard?.players||[])].find(([,player])=>player.name===name)?.[0];if(id&&(this.hiddenPlayers?.has(id)||(this.socialBlocking?.isBlocked(id)||this.blockedPlayers?.has(id))))return;}
    const text = chatToLegacy(p.message);
    observeServerChat(this, text);
    if (p.position === 2) this.hud.setActionBar(text);
    else if(p.position===0)this.hud.queueChatMessage(text,p.message,p.trust?chatTrustTag(p.trust,p.originalMessage):SYSTEM_CHAT_TAG,p.signature);
    else this.hud.addChat(text,p.message,false,p.trust?chatTrustTag(p.trust,p.originalMessage):SYSTEM_CHAT_TAG,p.signature);
    this.narrator.onChat(p.position, p.message);
  }

  on_update_time(p) {
    this.world.worldAge = Number(p.age);
    // 26.3 set_time may carry only gameTime; the day clock is updated only when present.
    if(p.time == null) return;
    const t = Number(p.time);
    this.world.doDaylightCycle = t >= 0;
    this.world.timeOfDay = Math.abs(t);
  }

  on_entity_equipment(p) { for(const equipment of p.equipments)this.entities.setEquipment(p.entityId,equipment.slot,equipment.item); }

  on_spawn_position(p) {
    this.spawnPos = p.location ?? p.globalPos?.location ?? null;
    this.spawnAngle = p.angle ?? p.yaw ?? 0;
    this.spawnPitch = p.pitch ?? 0;
    this.spawnDimension = p.dimensionName ?? p.globalPos?.dimensionName ?? null;
  }

  on_update_health(p) {
    const wasAlive = this.health > 0;
    const healthKnown = this.player.healthInitialized !== false;
    this.player.healthInitialized = true;
    if (healthKnown && p.health < this.health) {
      this.hurtTime = 10;
      this.hud.healthFlash = this.ticks + 20;
    } else if (healthKnown && p.health > this.health) this.hud.healthFlash = this.ticks + 10;
    this.prevHealth = this.health;
    this.health = p.health;
    (this.selfMetadata??={})[PLAYER_DATA.healthIndex]=p.health;
    this.food = p.food;
    this.player.food = p.food;
    this.player.health = p.health;
    this.saturation = p.foodSaturation;
    if (this.health <= 0 && wasAlive) {
      this.dead = true;
      this.deathTick = this.ticks; // EntityLivingBase.deathTime counts from here
      this.screens.open(new DeathScreen(this, this.deathMessage));
    } else if (this.health > 0) this.dead = false;
  }

  on_respawn(p) {
    this.blockPrediction?.reset();if(!p.dimensionData){p.dimensionData=resolveDimension762(this.dimensionCodec,p.worldType);p.dimension=p.dimensionData.effects==='minecraft:the_nether'?-1:p.dimensionData.effects==='minecraft:the_end'?1:0;}
    resetPlayerView(this);
    this.interaction?.predictedDoors?.clear();
    stopSleeping(this);
    if(this.screens.current instanceof SleepScreen)this.screens.close();
    this.interaction?.predictedBlocks?.clear();
    if (p.dimension !== this.dimension || p.worldName!==this.worldName || (p.dimensionData?.min_y??0)!==this.world.minY || (p.dimensionData?.height??256)!==this.world.height) {
      this.worldBorder?.reset();
      this.spawnPos = null; this.spawnAngle = 0; this.spawnPitch = 0; this.spawnDimension = null;
      this.world.clear();
      this._resetMeshing();
      this.entities.clear();
      this.tileRenderer.clear();
    this.pistons.clear();
      this.doneLoadingTerrain = false;
      this.tickRate = new TickRateManager();
      this.screens.open(new DownloadingTerrainScreen(this, levelLoadingReason(this.dead, p.worldName, this.worldName)));
    }
    this.dimension = p.dimension;
    this.worldName=p.worldName;this.dimensionData=p.dimensionData;this.lastDeathLocation=p.death;
    if(p.biomeRegistrySize)this.world.biomeRegistrySize=p.biomeRegistrySize;
    if(p.blockStateRegistrySize)this.world.blockStateRegistrySize=p.blockStateRegistrySize;
    if(p.airStates)this.world.airStates=p.airStates.slice();
    if(p.biomeEntries){setServerBiomeEntries(p.biomeEntries);this.worker?.postMessage({type:'serverBiomes',entries:p.biomeEntries});}
    else if(p.dimensionCodec){this.dimensionCodec=p.dimensionCodec;setServerBiomes(simplify(p.dimensionCodec));this.worker?.postMessage({type:'serverBiomes',codec:simplify(p.dimensionCodec)});}
    this.world.setDimension(p.dimension,p.dimensionData||{});
    if(p.dimensionData)this.world.hasSky=!!p.dimensionData.has_skylight;
    this.world.setBiomeSeed?.(p.hashedSeed);
    if(p.difficulty!==undefined)this.difficulty = p.difficulty;
    this.previousGameMode=p.previousGameMode>=0?p.previousGameMode:null;
    this.gameMode = p.gameMode;
    this.levelType = p.isFlat?'flat':'default';
    replaceRespawnPlayer(this,respawnPolicy(p));
    this.applyGameMode();
    this.dead = false;
    this.player.motionX = this.player.motionY = this.player.motionZ = 0;
    if (this.screens.current instanceof DeathScreen) this.screens.close();
  }

  on_position(p) {
    if (p.dismountVehicle && this.ridingEntityId >= 0) this._ride(this.entityId, -1);
    const pl = this.player;
    const rawFlags = typeof p.flags === 'number' ? p.flags : (p.flags?.raw ?? 0);
    const oldYaw = pl.yaw || 0, oldPitch = pl.pitch || 0;
    let x = p.x, y = p.y, z = p.z;
    let yaw = Math.fround(p.yaw || 0), pitch = Math.fround(p.pitch || 0);
    if (rawFlags & 1) x += pl.x;
    if (rawFlags & 2) y += pl.y;
    if (rawFlags & 4) z += pl.z;
    if (rawFlags & 8) yaw = Math.fround(oldYaw + yaw);
    if (rawFlags & 16) pitch = Math.fround(oldPitch + pitch);
    pitch = Math.max(-90, Math.min(90, pitch));

    let vx = pl.motionX || 0, vy = pl.motionY || 0, vz = pl.motionZ || 0;
    if (rawFlags & 256) {
      const rx = (oldPitch - pitch) * (Math.PI / 180);
      const cx = Math.cos(rx), sx = Math.sin(rx);
      const ny = vy * cx + vz * sx, nz = vz * cx - vy * sx;
      vy = ny; vz = nz;
      const ry = (oldYaw - yaw) * (Math.PI / 180);
      const cy = Math.cos(ry), sy = Math.sin(ry);
      const nx = vx * cy + vz * sy, nz2 = vz * cy - vx * sy;
      vx = nx; vz = nz2;
    }
    pl.motionX = (rawFlags & 32) ? vx + (p.dx || 0) : (p.dx || 0);
    pl.motionY = (rawFlags & 64) ? vy + (p.dy || 0) : (p.dy || 0);
    pl.motionZ = (rawFlags & 128) ? vz + (p.dz || 0) : (p.dz || 0);

    x = Math.max(-3e7, Math.min(3e7, x)); z = Math.max(-3e7, Math.min(3e7, z));
    pl.setPosition(x, y, z);
    pl.prevX = x; pl.prevY = y; pl.prevZ = z;
    pl.prevYaw = yaw; pl.prevPitch = pitch;
    pl.yaw = Math.fround(yaw % 360); pl.pitch = Math.fround(pitch % 360);
    // 26.3's acknowledgement carries the accepted position itself; sending a second
    // position packet in the same tick makes the server reject the duplicate.
    this.send(C.teleportConfirm(p.teleportId, pl.x, pl.y, pl.z, pl.yaw, pl.pitch));
    const lr = this.lastReported;
    lr.x = pl.x; lr.y = pl.y; lr.z = pl.z; lr.yaw = pl.yaw; lr.pitch = pl.pitch; lr.onGround = false;
    this.positionUpdateTicks = 0;
    // the last reported position stays: the next tick reports the new position again (onUpdateWalkingPlayer)
    if (!this.doneLoadingTerrain) {
      this.doneLoadingTerrain = true;
      // 26.3 ServerboundPlayerLoadedPacket: the terrain/chunk batch is ready.
      this.send(C.playerLoaded());
      pl.prevX = pl.x; pl.prevY = pl.y; pl.prevZ = pl.z;
      if (this.screens.current instanceof DownloadingTerrainScreen) this.screens.current.terrainReady = true;
      this.send(C.playerLoaded());
    }
  }

  on_player_rotation(p) {
    const pl = this.player;
    const yaw = Math.fround((p.relativeYaw ? (pl.yaw || 0) + p.yaw : p.yaw) % 360);
    const pitch = Math.max(-90, Math.min(90, Math.fround(p.relativePitch ? (pl.pitch || 0) + p.pitch : p.pitch)));
    pl.prevYaw = pl.yaw; pl.prevPitch = pl.pitch;
    pl.yaw = yaw; pl.pitch = pitch;
  }

  on_sync_entity_position(p) {
    if (p.entityId === this.entityId) {
      const pl = this.player;
      pl.setPosition(p.x, p.y, p.z);
      pl.motionX = p.dx; pl.motionY = p.dy; pl.motionZ = p.dz;
      pl.yaw = Math.fround(p.yaw % 360);
      pl.pitch = Math.max(-90, Math.min(90, Math.fround(p.pitch)));
      pl.onGround = !!p.onGround;
      return;
    }
    this.entities.teleport(p);
    const e = this.entities.get(p.entityId);
    if (e) { e.motionX = p.dx; e.motionY = p.dy; e.motionZ = p.dz; }
  }

  on_held_item_slot(p) {
    if (p.slot >= 0 && p.slot < 9) this.heldSlot = p.slot;
  }

  on_bed(p) {
    if (p.entityId === this.entityId) {
      startSleeping(this, p.location);
      this.screens.open(new SleepScreen(this));
      return;
    }
    this.entities.onBed(p);
  }

  on_swing_animation(p) { this.on_animation(p); }

  on_animation(p) {
    if (p.entityId === this.entityId && p.animation === 2) {
      stopSleeping(this);
      if (this.screens.current instanceof SleepScreen) this.screens.close();
      return;
    }
    this.entities.onAnimation(p);
  }

  on_named_entity_spawn(p) { this.entities.spawnPlayer(p); }

  on_collect(p) { this.entities.onCollect(p); }

  on_spawn_entity(p) {
    const canonical=p.entityTypeName?.replace(/^minecraft:/,'');
    const def=canonical?ENTITIES_BY_NAME[canonical]:ENTITY_TYPES[p.type];
    const normalized={...p,type:def?.id??-1,wireType:p.wireType??p.type,entityTypeName:canonical||def?.name};
    if(canonical==='player'){this.entities.spawnPlayer({...normalized,playerUUID:p.objectUUID,metadata:{}});return;}
    if(def?.mob||def?.name==='armor_stand'||['armadillo','bogged','breeze','camel_husk','copper_golem','creaking','happy_ghast','nautilus','parched','zombie_nautilus'].includes(canonical))this.entities.spawnMob({...normalized,entityUUID:p.objectUUID,metadata:{}});
    else this.entities.spawnObject(normalized);
  }

  on_spawn_entity_living(p) { this.entities.spawnMob(p); }

  on_spawn_entity_painting(p) { this.entities.spawnPainting(p); }

  on_spawn_entity_experience_orb(p) { this.entities.spawnXpOrb(p); }

  on_entity_velocity(p) {
    if (p.entityId === this.entityId) {
      this.player.motionX = p.velocity.x;
      this.player.motionY = p.velocity.y;
      this.player.motionZ = p.velocity.z;
    } else this.entities.setVelocity(p);
  }

  on_entity_destroy(p) { this.entities.destroy(p.entityIds); }

  on_rel_entity_move(p) { this.entities.relMove(p, true, false); }
  on_entity_look(p) { this.entities.look(p); }
  on_entity_move_look(p) { this.entities.relMove(p, true, true); }
  on_entity_teleport(p) { this.entities.teleport(p); }
  on_entity_head_rotation(p) { this.entities.headLook(p); }

  on_entity_status(p) {
    if (p.entityId === this.entityId) {
      if (p.entityStatus === 2) { this.hurtTime = 10; this.sound.playAtPlayer('entity.player.hurt', 1, 1); }
      else if(p.entityStatus===53||p.entityStatus===54)this.particles.honeyBlockEffect(this.player,p.entityStatus===53?5:10);
      else if (p.entityStatus === 9) { this.interaction.finishItemUse(); this.interaction.finishSpyglass(); this.player.usingItem = false; } // item use finished
      else if (p.entityStatus === 22) this.reducedDebug = true;
      else if (p.entityStatus === 23) this.reducedDebug = false;
      else if (p.entityStatus >= 24 && p.entityStatus <= 28) this.permissionLevel = p.entityStatus - 24; // EntityPlayer op level
    }
    this.entities.onStatus(p);
  }

  // leash (riding is set_passengers since 1.9)
  on_attach_entity(p) { this.entities.setLeash(p.entityId, p.vehicleId); }

  // SPacketSetPassengers: the full passenger list of a vehicle
  on_set_passengers(p) {
    const before = this.entities.passengersOf(p.entityId);
    const v = this.entities.get(p.entityId);
    if (v) v.passengerList = p.passengers.slice(); // the server's order: the first passenger steers
    for (const id of before) if (!p.passengers.includes(id)) this._ride(id, -1);
    for (const id of p.passengers) if (!before.includes(id)) this._ride(id, p.entityId);
  }

  _ride(entityId, vehicleId) {
    if (entityId === this.entityId) {
      this.ridingEntityId = vehicleId;
      this.player.ridingEntity = vehicleId >= 0 ? this.entities.get(vehicleId) : null;
      this.player.ridingBoat = !!(this.player.ridingEntity && this.player.ridingEntity.kind === 'boat');
      if (vehicleId < 0) this._dropVehicle();
      if (vehicleId >= 0) this.hud.setActionBar(this.assets.translate('mount.onboard', [this.settings.keyName(this.settings.keys.sneak)]));
    }
    this.entities.attach(entityId, vehicleId);
  }

  on_entity_metadata(p) {
    if (p.entityId === this.entityId) {
      this.selfMetadata = Object.assign(this.selfMetadata || {}, p.metadata);
      if (p.metadata[7] !== undefined) this.player.frozenTicks = p.metadata[7];
      const sleepChange=updateSleeping(this,p.metadata,14);
      if(sleepChange==='start')this.screens.open(new SleepScreen(this));
      else if(sleepChange==='stop' && this.screens.current instanceof SleepScreen)this.screens.close();
      if (p.metadata[8] !== undefined) {
        this.player.riptide = !!(p.metadata[8] & 4);
        if (this.player.riptide && !this.player.riptideTicks) this.player.riptideTicks = 20;
        if (!this.player.riptide) this.player.riptideTicks = 0;
      }
      if (p.metadata[0] !== undefined) this.player.elytraFlying = !!(p.metadata[0] & 0x80); // flag 7: elytra flying
    }
    this.entities.setMetadata(p.entityId, p.metadata);
  }

  on_entity_effect(p) {
    if (p.entityId === this.entityId) {
      this.effects.set(p.effectId, { amplifier: p.amplifier, duration: p.duration, hideParticles: p.hideParticles, ambient:p.ambient, showIcon:p.showIcon,factor:createEffectBlend774(p.effectId,p.duration,p.shouldBlend,this.effects.get(p.effectId)?.factor), start: this.ticks });
      this._applyEffects();
    }
    this.entities.addEffect(p);
  }

  on_remove_entity_effect(p) {
    if (p.entityId === this.entityId) { this.effects.delete(p.effectId); this._applyEffects(); }
  }

  _applyEffects() {
    const jb = this.effects.get(EFFECT_774.jump_boost);
    this.player.jumpBoost = jb ? jb.amplifier : -1;
    this.player.blind = this.effects.has(EFFECT_774.blindness);
    const lev = this.effects.get(EFFECT_774.levitation);
    this.player.levitation = lev ? lev.amplifier : -1;
  }

  on_experience(p) {
    this.xpBar = p.experienceBar; this.xpLevel = p.level; this.xpTotal = p.totalExperience;
    this.xpDisplayStartTick = this.ticks;
  }

  on_waypoint(p) { this.waypoints.accept(p); }
  on_show_dialog(p) { this.screens.open(new DialogScreen263(this, p.dialog)); }
  on_server_links(p) { this.serverLinks = p.links || []; }
  on_clear_dialog() { if (this.screens.current?.isDialog263) this.screens.close(); }

  on_update_attributes(p) {
    if (p.entityId === this.entityId) {
      for (const prop of p.properties) {
        (this.player.attributes??=new Map()).set(prop.key,structuredClone(prop));
        const bare = String(prop.key).replace(/^minecraft:/, '');
        if (bare !== prop.key) this.player.attributes.set(bare, structuredClone(prop));
        const value=attributeValue(prop);
        if (prop.key === 'generic.movementSpeed' || bare === 'movement_speed') this.player.speedAttr = { base: prop.value, modifiers: prop.modifiers };
        if (prop.key === 'generic.maxHealth' || bare === 'max_health') this.maxHealth = clampMaxHealth(value);
        if (prop.key === 'generic.attackSpeed' || bare === 'attack_speed') this.player.attackSpeed = value;
        if (prop.key === 'generic.gravity' || bare === 'gravity') this.player.gravity = value;
        if (prop.key === 'generic.jumpStrength' || bare === 'jump_strength') this.player.jumpStrength = value;
        if (prop.key === 'generic.safeFallDistance' || bare === 'safe_fall_distance') this.player.safeFallDistance = value;
        if (prop.key === 'generic.fallDamageMultiplier' || bare === 'fall_damage_multiplier') this.player.fallDamageMultiplier = value;
        if (prop.key === 'generic.stepHeight' || bare === 'step_height') this.player.stepHeight = value;
        if (prop.key === 'generic.scale' || bare === 'scale') {this.player.scale=value;this.player.updateSize?.(this.world);}
        if (prop.key === 'player.blockBreakSpeed' || bare === 'block_break_speed') this.player.blockBreakSpeed = value;
        if (prop.key === 'player.blockInteractionRange' || bare === 'block_interaction_range') this.player.blockInteractionRange = value;
        if (prop.key === 'player.entityInteractionRange' || bare === 'entity_interaction_range') this.player.entityInteractionRange = value;
      }
    }
    this.entities.setAttributes(p);
  }

  on_map_chunk(p) {
    // 26.3 chunks arrive with their sections already decoded by the native chunk reader.
    if(p.sections)this.world.loadChunk26_3(p);
    else this.world.loadChunk762(p);
    for (const nbt of p.blockEntities) this.applyBlockEntity(nbt);
  }

  on_update_light(p) { this.world.updateLight758(p); }

  on_unload_chunk(p) { this.world.unloadChunk(p.chunkX, p.chunkZ); }

  // Block entity NBT (from chunk data or the update packet): signs carry their text, the rest goes to the renderer
  // with the update action vanilla uses for that block entity
  applyBlockEntity(nbt, action) {
    const data = simplify(nbt);
    if (!data || data.x === undefined) return;
    const pos = { x: data.x, y: data.y, z: data.z };
    const id = String(data.id || '').replace(/^minecraft:/, '');
    if (id === 'sign' || id === 'hanging_sign') {
      this.tileRenderer.setTileEntity(pos,9,data,nbt);
      return;
    }
    if (id === 'structure_block') this.structureBlocks.set(pos.x + ',' + pos.y + ',' + pos.z, data); // for GuiEditStructure
    if (id === 'jigsaw') this.jigsawBlocks.set(pos.x+','+pos.y+','+pos.z,data);
    // GuiCommandBlock.updateGui once the opened block's data (action 2) arrives
    if (id === 'command_block') {
      const s = this.screens.current;
      if (s instanceof CommandBlockScreen && s.pos.x === pos.x && s.pos.y === pos.y && s.pos.z === pos.z) s.updateGui(data);
    }
    if (action === undefined) action = BLOCK_ENTITY_ACTIONS[id];
    if (action !== undefined) this.tileRenderer.setTileEntity(pos, action, data, nbt);
  }

  on_multi_block_change(p) {
    p={...p,records:p.records.filter(r=>!this.blockPrediction?.serverUpdate({x:p.chunkX*16+r.x,y:r.y,z:p.chunkZ*16+r.z},r.state))};
    // Relight all changed blocks together in one pass
    this.world.beginBatch();
    try { for (const r of p.records) this.world.setState(p.chunkX * 16 + r.x, r.y, p.chunkZ * 16 + r.z, r.state);
      for(const r of p.records)this.interaction.onBlockChange({x:p.chunkX*16+r.x,y:r.y,z:p.chunkZ*16+r.z},r.state);
    } finally { this.world.endBatch(); }
  }

  on_block_change(p) {
    if(this.blockPrediction?.serverUpdate(p.location,p.state))return;
    this.world.setState(p.location.x, p.location.y, p.location.z, p.state);
    this.interaction.onBlockChange(p.location, p.state);
  }

  on_block_action(p) {
    // BlockPistonBase.eventReceived runs on the client too: the moving blocks start sliding right away
    const n = getBlockById(p.blockId).name;
    if (n === 'piston' || n === 'sticky_piston') this.pistons.onBlockEvent(p.location, p.byte1, p.byte2, p.blockId);
    this.tileRenderer.onBlockAction(p);
    this.sound.onBlockAction(p);
  }

  on_block_break_animation(p) { this.interaction.setRemoteBreak(p.entityId, p.location, p.destroyStage); }

  // ClientPacketListener.handleExplosion in 26.3: an optional sound, one explosion particle with
  // velocity (1,0,0), the weighted block-particle tracker, and an optional player knockback.
  // The packet no longer carries destroyed-block offsets, so no blocks are cleared here.
  on_explosion(p) {
    const native=p.nativeExplosion;
    if(native?.blockParticles){
      const name=native.sound?.name?.replace(/^minecraft:/,'');
      if(native.playSound&&name)this.sound.play(name,p.x,p.y,p.z,4,(1+(Math.random()-Math.random())*.2)*.7,{category:'block'});
      if(native.particle)this.particles.at(native.particle,p.x,p.y,p.z,1,0,0);
      this.explosionTracker.track({x:p.x,y:p.y,z:p.z},p.radius,p.blockCount,native.blockParticles);
      const k=p.knockback;
      if(k&&Number.isFinite(k.x)&&Number.isFinite(k.y)&&Number.isFinite(k.z)){
        this.player.motionX+=k.x;this.player.motionY+=k.y;this.player.motionZ+=k.z;
      }
      return;
    }
    if(native){
      const name=native.soundName?.replace(/^minecraft:/,'') || this.assets.soundNames[native.soundId];
      if(name)this.sound.play(name,p.x,p.y,p.z,4,(1+(Math.random()-Math.random())*.2)*.7,{category:'block'});
    }else this.sound.playExplosion(p.x, p.y, p.z);
    if(!native || native.interaction===1 || native.interaction===2)for (const r of p.records) this.world.setState(Math.floor(p.x) + r.x, Math.floor(p.y) + r.y, Math.floor(p.z) + r.z, 0);
    this.player.motionX += p.motionX;
    this.player.motionY += p.motionY;
    this.player.motionZ += p.motionZ;
    if(native)this.particles.onPacket({...(p.radius>=2 && native.interaction!==0?native.large:native.small),
      x:p.x,y:p.y,z:p.z,particles:0,offsetX:1,offsetY:0,offsetZ:0,particleData:1});
    else this.particles.explosion(p.x, p.y, p.z, p.radius);
  }

  on_sculk_vibration_signal(p) { this.particles.vibration(p); }

  on_world_event(p) { this.sound.onWorldEvent(p); this.particles.onWorldEvent(p); }

  on_named_sound_effect(p) { this.sound.play(p.soundName.replace(/^minecraft:/, ''), p.x, p.y, p.z, p.volume, p.pitch, { category: p.soundCategory }); }

  // SoundEvent registry id (data/sounds.json)
  on_sound_effect(p) {
    const name = p.soundName?.replace(/^minecraft:/,'')||this.assets.soundNames[p.soundId];
    if (name) this.sound.play(name, p.x, p.y, p.z, p.volume, p.pitch, { category: p.soundCategory, seed:p.seed });
  }

  on_world_particles(p) { this.particles.onPacket(p); }

  on_entity_sound_effect(p) {
    const e = p.entityId === this.entityId ? this.player : this.entities.get(p.entityId);
    const name = p.soundName?.replace(/^minecraft:/,'')||this.assets.soundNames[p.soundId];
    if (e && name) this.sound.play(name,e.x,e.y,e.z,p.volume,p.pitch,{category:p.soundCategory,entity:e,seed:p.seed});
  }

  // ClientboundHorseScreenOpenPacket (1.20.5+): container id, inventory columns, entity id. The menu holds the
  // saddle and body-armour slots plus 3 rows of chest columns; the title is the animal's display name.
  on_open_horse_window(p) {
    const e=this.entities.get(p.entityId),columns=p.nbSlots|0;
    const title=e?.customName?JSON.stringify({text:e.customName}):JSON.stringify({translate:'entity.minecraft.'+(e?.entityName||'horse')});
    this.on_open_window({...p,inventoryType:'EntityHorse',slotCount:2+columns*3,windowTitle:title,horseColumns:columns});
  }

  on_open_book(p) {
    const item = this.inventory.getHand(p.hand);
    if (item && this.items.name(item.id) === 'written_book') this.screens.open(new BookScreen(this,item,false,p.hand));
  }

  on_acknowledge_player_digging(p) { this.interaction.acknowledgeDigging(p); }

  on_game_state_change(p) {
    switch (p.reason) {
      case 0: this.hud.addChat(this.assets.translate('tile.bed.notValid')); break;
      // World.setRainStrength sets the previous and current strength
      case 1: this.world.raining = true; this.world.rainStrength = this.world.prevRain = 0; break;
      case 2: this.world.raining = false; this.world.rainStrength = this.world.prevRain = 1; break;
      case 3: { const gm = Math.floor(p.value + 0.5); if (gm !== this.gameMode) this.previousGameMode = this.gameMode; this.gameMode = gm; this.applyGameMode(); break; }
      case 4: {
        const value=Math.floor(p.value+.5);
        if(value===0){this.send(C.clientCommand(0));this.screens.open(new DownloadingTerrainScreen(this,'end'));}
        else if(value===1){const conn=this.conn;import('../gui/screens/credits.js').then(m=>{if(this.conn===conn&&this.inWorld)this.screens.open(new m.CreditsScreen(this));});}
        break;
      }
      case 5: this.onDemoMessage(p.value); break;
      case 6: this.sound.playAtPlayer('entity.arrow.hit_player', 0.18, 0.45); break;
      case 7: this.world.rainStrength = p.value; this.world.prevRain = p.value; break;
      case 8: this.world.thunderStrength = p.value; break;
      case 10: this.sound.playAtPlayer('entity.elder_guardian.curse', 1, 1); this.hud.elderGuardianTime = 60; break;
      case 11: this.dead = false; if (this.screens.current instanceof DeathScreen) this.screens.close(); break;
      default: break;
    }
  }

  on_spawn_entity_weather(p) {
    this.renderer.lightningTicks = 2;
    this.entities.spawnLightning(p);
    // thunder / explosion sounds arrive from the server (EntityLightningBolt plays them through playSoundEffect)
  }

  on_open_window(p) {
    if(typeof p.inventoryType==="number"){
      const menu=menuInfo774(p.inventoryType);
      p={...p,inventoryType:menu.type,slotCount:menu.slotCount,registryMenu:menu.registryName};
    }
    const win = new ContainerWindow(this, p.windowId, p.inventoryType, chatToLegacy(p.windowTitle), p.slotCount, p.entityId);
    if (p.horseColumns !== undefined) win.horseColumns = p.horseColumns;
    this.window = win;
    openContainerScreen(this, win);
  }

  on_nbt_query_response(p) { this.nbtQueries?.handle(p); }

  on_declare_recipes(p) { replaceServerRecipes(this, p); }

  on_set_cursor_item(p) { if (this.inventory) this.inventory.cursor = p.contents; }

  on_set_player_inventory(p) { this.inventory?.setPlayerSlotByInventoryIndex?.(p.slotId, p.contents); }

  // ClientboundUpdateRecipesPacket in 26.3: recipe property sets plus the stonecutter's
  // native (ingredient, display) list. The stonecutter screen consumes this before falling
  // back to the pre-26.3 server recipe table.
  on_update_recipes(p) {
    this.recipePropertySets = p.itemSets || {};
    this.stonecutterRecipes = p.stonecutter || [];
    const screen = this.screens.current;
    if (screen?.recipesUpdated) screen.recipesUpdated();
  }

  // Native recipe-book state. The display graph is stored by its VarInt id and resolved into
  // book records by RecipeBook; the old local string-id parser is only a fallback before the
  // first native add packet.
  on_recipe_book_add(p) {
    this.nativeRecipeDisplays ??= new Map();
    if (p.replace) this.nativeRecipeDisplays.clear();
    for (const entry of p.entries || []) this.nativeRecipeDisplays.set(entry.contents.id, entry);
    this.recipeBook.onNativeAdd(p.entries || []);
  }
  on_recipe_book_remove(p) {
    this.nativeRecipeDisplays ??= new Map();
    for (const id of p.recipes || []) this.nativeRecipeDisplays.delete(id);
    this.recipeBook.onNativeRemove();
  }
  on_recipe_book_settings(p) {
    this.nativeRecipeBookSettings = p;
    this.recipeBook.onNativeSettings(p);
  }

  // Server-provided crash-report fields and the low-disk notice are client diagnostics, not
  // world state. Keep the details for the report screen and surface the warning once.
  on_custom_report_details(p) { this.customReportDetails = p.details || {}; }
  on_low_disk_space_warning() {
    if (this.lowDiskSpace) return;
    this.lowDiskSpace = true;
    console.warn('[client] server reports low disk space');
  }

  on_trade_list(p) {
    if(this.window?.id!==p.windowId)return;
    this.window.tradeData=p;
    this.screens.current?.onTradeList?.(p);
  }

  on_close_window(p) {
    if (this.window && this.window.id === p.windowId) {
      this.window = null;
      this.inventory.cursor = null;
      this.screens.closeContainer();
    }
  }

  // ClientboundSetCursorItemPacket: 26.3 sends the carried stack as its own packet instead
  // of a set_slot with window -1 / slot -1.
  on_set_cursor_item(p) { this.inventory.cursor = p.item; }

  on_set_slot(p) {
    if(p.windowId===0)this.inventory.stateId=p.stateId;
    else if(this.window?.id===p.windowId)this.window.stateId=p.stateId;
    this.tutorial.handleSetSlot(p.item);
    if (p.windowId === -1 && p.slot === -1) { this.inventory.cursor = p.item; return; }
    if (p.windowId === 0 || p.windowId === -2) {
      if (p.windowId === -2) this.inventory.setPlayerSlotByInventoryIndex(p.slot, p.item);
      else {if(p.slot>=36&&p.slot<45)markHotbarPickup(this.inventory.get(p.slot),p.item);this.inventory.setSlot(p.slot,p.item);}
      if (this.window && p.windowId === 0) return;
      return;
    }
    if (this.window && this.window.id === p.windowId) this.window.setSlot(p.slot, p.item);
  }

  on_window_items(p) {
    if(p.windowId===0)this.inventory.stateId=p.stateId;
    else if(this.window?.id===p.windowId)this.window.stateId=p.stateId;
    if(p.windowId===0||this.window?.id===p.windowId)this.inventory.cursor=p.carriedItem;
    if (p.windowId === 0) this.inventory.setAll(p.items);
    else if (this.window && this.window.id === p.windowId) this.window.setAll(p.items);
  }

  on_craft_progress_bar(p) {
    if (this.window && this.window.id === p.windowId) this.window.properties[p.property] = p.value;
  }

  on_ping(p) { this.send(C.pong(p.pingId)); }

  on_map(p) { this.items.updateMap(p); }

  // ItemCooldowns (1.21.2+: keyed by cooldownGroup string, falling back to numeric ID for legacy fixtures)
  on_set_cooldown(p) {
    if (!this.cooldowns) this.cooldowns = new Map();
    const item = p.itemID ?? p.itemId; // 766 names it itemID; the 26.3 adapter emits itemId
    if (p.cooldownTicks > 0) this.cooldowns.set(item, { start: this.ticks, end: this.ticks + p.cooldownTicks });
    else this.cooldowns.delete(item);
  }

  cooldownFraction(itemOrId, partial = 0) {
    if (!this.cooldowns || !this.cooldowns.size) return 0;
    let c = null, resolvedKey = itemOrId;
    if (typeof itemOrId === 'object' && itemOrId !== null) {
      const group = itemOrId.componentValues?.use_cooldown?.cooldown_group ?? ('minecraft:' + this.items.name(itemOrId.id));
      c = this.cooldowns.get(group) || this.cooldowns.get(itemOrId.id);
      resolvedKey = c === this.cooldowns.get(group) ? group : itemOrId.id;
    } else {
      const name = this.items?.name?.(itemOrId);
      const group = name ? 'minecraft:' + name : null;
      c = (group && this.cooldowns.get(group)) || this.cooldowns.get(itemOrId);
      resolvedKey = c && group && this.cooldowns.get(group) === c ? group : itemOrId;
    }
    if (!c) return 0;
    const t = this.ticks + partial;
    if (t >= c.end) { this.cooldowns.delete(resolvedKey); return 0; }
    return Math.max(0, Math.min(1, (c.end - t) / (c.end - c.start)));
  }

  on_tile_entity_data(p) { if (p.nbtData) this.applyBlockEntity(p.nbtData); }

  on_open_sign_entity(p) { this.screens.open(new SignEditScreen(this,p.location,p.isFrontText??true)); }

  // ClientboundAwardStatsPacket only carries changed stats; keep the running StatsCounter and hand it to screens
  on_statistics(p) {
    this.statsCounter ||= new StatsCounter(this.assets.data,{statTypes:STAT_TYPES_26_3,customStats:CUSTOM_STATS_26_3});
    this.statsCounter.apply(p.entries);
    this.screens.current?.onStats?.(this.statsCounter);
  }

  on_player_info(p) {
    this.scoreboard.onPlayerInfo(p);
    const verifier=this.chatVerifier||=new ChatVerifier762();
    for(const d of p.data||[]){
      try{if(p.action===4)verifier.remove(d.uuid);else if(p.actions&2){if(this.scoreboard.players.has(d.uuid))verifier.install(d.uuid,d.chatSession);}else if(p.actions&1)verifier.remove(d.uuid);}
      catch(error){this.disconnect(false,tr(error.key||'multiplayer.disconnect.invalid_public_key_signature'));return;}
    }
    // skins and capes follow the tab list's textures property (it can arrive after the player is first drawn)
    for (const d of p.data || []) if (d.uuid) {
      if(p.action===4)this.eaglerTextures?.drop(d.uuid);
      else if(d.properties&&!this.eaglerTextures?.active)this.entityRenderer.skinFor({uuid:d.uuid});
    }
  }

  on_abilities(p) {
    const pl = this.player;
    pl.invulnerable = !!(p.flags & 1);
    pl.flying = !!(p.flags & 2);
    pl.allowFlying = !!(p.flags & 4);
    pl.creative = !!(p.flags & 8);
    pl.flySpeed = p.flyingSpeed;
    pl.walkSpeed = p.walkingSpeed;
  }

  on_tags(p) { this.commandTags=p.registries||{};this.tags.replace(p.tags); this.screens.current?.requestSuggestions?.(); }
  on_declare_commands(p) {
    this.commands = new CommandTree(p, this);
    this.screens.current?.requestSuggestions?.();
  }

  on_tab_complete(p) { if (this.screens.current && this.screens.current.onTabComplete) this.screens.current.onTabComplete(p); }

  on_scoreboard_objective(p) { this.scoreboard.onObjective(p); }
  on_scoreboard_score(p) { this.scoreboard.onScore(p); }
  on_reset_score(p) { this.scoreboard.onScore({...p,action:1}); }
  on_scoreboard_display_objective(p) { this.scoreboard.onDisplay(p); }
  on_scoreboard_team(p) { this.scoreboard.onTeam(p); }
  on_teams(p) { this.on_scoreboard_team(p); }

  on_stop_sound(p) {
    const category = p.source === null || p.source === undefined ? null : SOUND_CATEGORIES[p.source] || null;
    this.sound.stop(p.sound || '', category);
  }

  on_kick_disconnect(p) {
    this.kickReason = chatToLegacy(p.reason);
    if (this.conn) this.conn.close();
  }

  on_difficulty(p) { this.difficulty = p.difficulty; }

  on_combat_event(p) {
    if (p.event === 2 && p.playerId === this.entityId) {
      this.deathMessage = chatToLegacy(p.message);
      if (this.screens.current instanceof DeathScreen) this.screens.current.message = this.deathMessage;
    }
  }

  on_camera(p) {
    this.cameraEntity = p.cameraId === this.entityId ? null : p.cameraId;
  }

  on_death_combat_event(p) { this.on_combat_event({event:2,playerId:p.playerId,message:p.message}); }
  on_world_border(p) { this.worldBorder.apply(p); }
  // 26.3 initializes the border with centre, both sizes and the transition timer in one packet;
  // WorldBorder.apply takes the same fields under its action-3 vocabulary.
  on_initialize_world_border(p) { this.worldBorder.apply(p); }
  on_world_border_center(p) { this.on_world_border(p); }
  on_world_border_lerp_size(p) { this.on_world_border(p); }
  on_world_border_size(p) { this.on_world_border(p); }
  on_world_border_warning_delay(p) { this.on_world_border(p); }
  on_world_border_warning_reach(p) { this.on_world_border(p); }

  on_face_player(p) { applyLookAt(this,p); }

  // ClientboundPlayerRotationPacket: absolute or relative yaw/pitch without a position change.
  on_player_rotation(p) {
    const pl = this.player;
    const yaw = Math.fround(p.relativeYaw ? pl.yaw + p.yaw : p.yaw);
    const pitch = Math.max(-90, Math.min(90, Math.fround(p.relativePitch ? pl.pitch + p.pitch : p.pitch)));
    pl.prevYaw = pl.yaw; pl.prevPitch = pl.pitch;
    pl.yaw = Math.fround(yaw % 360); pl.pitch = Math.fround(pitch % 360);
  }

  // Packet boundaries only matter to bundles; the client already dispatches each frame in order.
  on_bundle_delimiter() {}
  on_post_effects(p) { this.postEffects = p.effects || []; }
  on_game_rule_values(p) { Object.assign(this.gameRules ??= {}, p.values || {}); }

  on_title(p) { this.hud.onTitle(p); }

  on_boss_bar(p) { this.hud.onBossBar(p); }

  on_advancements(p) { this.advancements.onPacket(p); }

  on_unlock_recipes(p) { this.recipeBook.onPacket(p); }
  on_recipe_book_add(p) { this.recipeBook.onAdd(p); }
  on_recipe_book_remove(p) { this.recipeBook.onRemove(p); }
  on_recipe_book_settings(p) { this.recipeBook.onSettings(p); }

  // ClientboundPlaceGhostRecipePacket: the server could not fill the grid; show what the
  // display needs. 26.3 carries the RecipeDisplay graph, while the old path carried an id.
  on_craft_recipe_response(p) {
    const s = this.screens.current;
    const win = s && s.container;
    const id = win ? (win.windowId !== undefined ? win.windowId : win.id) : -1;
    const packetWindow = p.containerId !== undefined ? p.containerId : p.windowId;
    if (!s || !s.recipeBook || id !== packetWindow) return;
    if (p.display) s.recipeBook.setupGhostDisplay(p.display);
    else s.recipeBook.setupGhost(p.recipe);
  }
  on_select_advancement_tab(p) { this.advancements.onSelectTab(p.id); }

  openAdvancements(parent = null) {
    import('../gui/screens/advancements.js').then((m) => this.screens.open(new m.AdvancementsScreen(this, parent)));
  }

  on_set_compression() { /* handled by the proxy */ }

  on_playerlist_header(p) { this.scoreboard.header = chatToLegacy(p.header); this.scoreboard.footer = chatToLegacy(p.footer); }

  on_add_resource_pack(p) {
    const conn = this.conn;
    this.serverPacks.push(p, status => { if (this.conn === conn) conn.resourcePackStatus(p.uuid,status); });
  }

  on_remove_resource_pack(p) { this.serverPacks.pop(p.uuid); }

  on_update_entity_nbt() { /* unused by vanilla client */ }

  // ---------------------------------------------------------------- Selection boxes

  // Entity.resetHeight for the local player: splash sound scaled by speed, bubbles + splash particles
  _waterSplash() {
    const pl = this.player;
    const f = Math.min(1, Math.sqrt(pl.motionX * pl.motionX * 0.2 + pl.motionY * pl.motionY + pl.motionZ * pl.motionZ * 0.2) * 0.2);
    this.sound.playAtPlayer('entity.player.splash', f, 1 + (Math.random() - Math.random()) * 0.4);
    const y = Math.floor(pl.y) + 1, w = 0.6, n = 1 + w * 20;
    // RenderGlobal.spawnEntityFX: "decreased" drops a third of particles, "minimal" drops them all
    const show = () => { const s = this.settings.particles || 0; return s === 0 || (s === 1 && Math.random() * 3 >= 1); };
    for (let i = 0; i < n; i++) {
      if (show()) this.particles.bubble(pl.x + (Math.random() * 2 - 1) * w, y, pl.z + (Math.random() * 2 - 1) * w, pl.motionX, pl.motionY - Math.random() * 0.2, pl.motionZ);
    }
    for (let i = 0; i < n; i++) {
      if (show()) this.particles.splash(pl.x + (Math.random() * 2 - 1) * w, y, pl.z + (Math.random() * 2 - 1) * w, pl.motionX, pl.motionY, pl.motionZ);
    }
  }

  selectionBox(state, x, y, z) {
    const b = getBlock(state);
    if (!b || b.isAir) return null;
    const n = b.name;
    if (n === 'light') { const held = this.inventory.held(); return held && this.items.name(held.id) === 'light' ? [0,0,0,1,1,1] : null; }
    if (n === 'barrier') return this.player.creative ? [0, 0, 0, 1, 1, 1] : null;
    if (n === 'nether_portal' || n === 'portal' || n === 'end_portal' || n === 'moving_piston' || n === 'piston_extension') return null;
    const extracted = jarSelectionBox(state,x,y,z);
    if (extracted !== undefined) return extracted;

    if (n === 'chest' || n === 'trapped_chest' || n === 'ender_chest') return [0.0625, 0, 0.0625, 0.9375, 0.875, 0.9375];
    if (n === 'sign') return [0.25, 0, 0.25, 0.75, 1, 0.75];
    if (n === 'wall_sign') {
      switch (getStateProperties(state).facing) {
        case 'south': return [0, 0.28125, 0.875, 1, 0.78125, 1];
        case 'north': return [0, 0.28125, 0, 1, 0.78125, 0.125];
        case 'west': return [0.875, 0.28125, 0, 1, 0.78125, 1];
        default: return [0, 0.28125, 0, 0.125, 0.78125, 1];
      }
    }
    if (n.endsWith('_skull') || n.endsWith('_head')) return [0.25, 0, 0.25, 0.75, 0.5, 0.75];
    if (n.endsWith('_banner')) return [0.25, 0, 0.25, 0.75, 1, 0.75];
    if (n.endsWith('_wall_banner')) return [0, 0, 0, 1, 1, 1];
    if (n === 'barrier') return this.player.creative ? [0, 0, 0, 1, 1, 1] : null;
    if (n === 'tall_grass' || n === 'dead_bush') return [0.1, 0, 0.1, 0.9, 0.8, 0.9];
    if (n === 'nether_portal' || n === 'end_portal' || n === 'moving_piston') return null;
    // Blocks whose vanilla bounds (setBlockBoundsBasedOnState) differ from their (rotated/cross) models
    const props = getStateProperties(state);
    if (n === 'torch' || n === 'redstone_torch' || n === 'wall_torch' || n === 'redstone_wall_torch') {
      const f = 0.15;
      switch (props.facing) {
        case 'east': return [0, 0.2, 0.5 - f, f * 2, 0.8, 0.5 + f];
        case 'west': return [1 - f * 2, 0.2, 0.5 - f, 1, 0.8, 0.5 + f];
        case 'south': return [0.5 - f, 0.2, 0, 0.5 + f, 0.8, f * 2];
        case 'north': return [0.5 - f, 0.2, 1 - f * 2, 0.5 + f, 0.8, 1];
        default: return [0.4, 0, 0.4, 0.6, 0.6, 0.6];
      }
    }
    if (n === 'lever') {
      const f = 0.1875;
      switch (props.facing) {
        case 'east': return [0, 0.2, 0.5 - f, f * 2, 0.8, 0.5 + f];
        case 'west': return [1 - f * 2, 0.2, 0.5 - f, 1, 0.8, 0.5 + f];
        case 'south': return [0.5 - f, 0.2, 0, 0.5 + f, 0.8, f * 2];
        case 'north': return [0.5 - f, 0.2, 1 - f * 2, 0.5 + f, 0.8, 1];
        case 'up': return [0.25, 0, 0.25, 0.75, 0.6, 0.75];
        default: return [0.25, 0.4, 0.25, 0.75, 1, 0.75];
      }
    }
    if (/^(dandelion|poppy|blue_orchid|allium|azure_bluet|red_tulip|orange_tulip|white_tulip|pink_tulip|oxeye_daisy)$/.test(n)) return [0.3, 0, 0.3, 0.7, 0.6, 0.7];
    if (n.endsWith('_sapling')) return [0.1, 0, 0.1, 0.9, 0.8, 0.9];
    if (n === 'brown_mushroom' || n === 'red_mushroom') return [0.3, 0, 0.3, 0.7, 0.4, 0.7];
    if (n === 'wheat' || n === 'carrots' || n === 'potatoes' || n === 'nether_wart') return [0, 0, 0, 1, 0.25, 1];
    if (n === 'sugar_cane') return [0.125, 0, 0.125, 0.875, 1, 0.875];
    if (b.boundingBox === 'block' && !b.isFence && !b.isPane && !b.isWall && !b.isStairs && !b.isDoor && !b.isFenceGate) {
      // Prefer model bounds, which match vanilla selection for most blocks
    }
    const rs = resolveState(state, (a, bb, c) => this.world.getState(a, bb, c), x, y, z);
    if (!rs) return [0, 0, 0, 1, 1, 1];
    const bm = this.assets.modelStore.bakeVariant(rs.file, rs.props, rs.variant, 0);
    if (!bm || !bm.bounds) return [0, 0, 0, 1, 1, 1];
    const bb = bm.bounds;
    if (b.isFence || b.isWall) return [bb[0], 0, bb[2], bb[3], 1, bb[5]];
    return [Math.max(0, bb[0]), Math.max(0, bb[1]), Math.max(0, bb[2]), Math.min(1, bb[3]), Math.min(1, bb[4]), Math.min(1, bb[5])];
  }

  // ---------------------------------------------------------------- Input

  onLockChange(locked) {
    if (!locked && this.inWorld && !this.screens.current && !this.screens.ignoreUnlock) {
      this.screens.open(new PauseScreen(this));
    }
    this.screens.ignoreUnlock = false;
  }

  onKey(e) {
    // Minecraft.dispatchKeypresses: Ctrl+B cycles the narrator (in 1.12 even while typing: no screen is ever "focused")
    if (e.down && !e.repeat && e.ctrl && e.code === 'KeyB' && this.settings.narratorHotkey) {
      this.narrator.cycle();
      return;
    }
    if (this.screens.current) {
      if (e.down) this.screens.onKey(e);
      else this.screens.onKeyUp(e);
      return;
    }
    // F3 is a modifier: F3+H toggles advanced tooltips, F3 alone toggles the debug screen on release
    if (e.code === 'F3' && !e.down && this.inWorld) { if (!this.f3Combo) this.showDebug = !this.showDebug; this.f3Combo = false; return; }
    if (!e.down || !this.inWorld) return;
    const k = this.settings.keys;
    if (this.input.down.has('F3') && e.code !== 'F3') {
      this.f3Combo = true;
      if (this._debugCombo(e)) return;
    }
    if (e.code === 'Escape') { this.screens.open(new PauseScreen(this)); return; }
    if(e.code===k.socialInteractions){this.input.suppressNextChar=true;this.screens.open(new SocialInteractionsScreen(this));return;}
    if (e.code === k.chat) { this.input.suppressNextChar = true; this.screens.open(new ChatScreen(this, '')); return; }
    if (e.code === k.command) { this.input.suppressNextChar = true; this.screens.open(new ChatScreen(this, '/')); return; }
    if (e.code === k.inventory) { this.input.suppressNextChar = true; this.openInventory(); return; }
    if (e.code === 'F3') {
      // Shift+F3: profiler pie chart, Alt+F3: lagometer (applied when the debug screen opens)
      this.f3Combo = false;
      this.showProfiler = !!e.shift;
      this.showLagometer = !!e.alt;
      return;
    }
    if (this.showDebug && this.showProfiler && /^Digit[0-9]$/.test(e.code)) this.profiler.navigate(+e.code.slice(5));
    if (e.code === 'F4') { if (this.superSecret) this.superSecretOff = !this.superSecretOff; return; } // switchUseShader
    if (e.code === 'F1') { this.hideGui = !this.hideGui; return; } // not rebindable in 1.8.9
    if (e.code === k.smoothCamera) { this.smoothCamera = !this.smoothCamera; return; }
    if (e.code === k.perspective) { this.thirdPerson = (this.thirdPerson + 1) % 3; return; }
    if (e.code === k.screenshot) { this.takeScreenshot(); return; }
    if (e.code === k.drop) { this.interaction.dropItem(e.ctrl); return; }
    if (e.code === k.advancements) { this.openAdvancements(); return; } // GuiScreenAdvancements
    // Minecraft.processKeyBinds: swap hands (CPacketPlayerDigging SWAP_HELD_ITEMS); not in spectator mode
    if (e.code === k.swapHands && this.gameMode !== 3) { this.send(C.blockDig(6, 0, 0, 0, 0)); return; }
    if (e.code === k.fullscreen) { platform().toggleFullscreen(); return; }
    for (let i = 1; i <= 9; i++) {
      if (e.code === k['hotbar' + i]) {
        const load = this.input.isDown('loadToolbarActivator'), save = this.input.isDown('saveToolbarActivator');
        if (this.gameMode === 3) this.hud.spectatorGui.onHotbarSelected(i - 1);
        else if (this.gameMode === 1 && !this.screens.current && (load || save)) handleHotbarSnapshots(this, i - 1, load, save);
        else this.selectSlot(i - 1);
        return;
      }
    }
    if (!this.input.locked) this.input.lock();
  }

  onMouse(e) {
    if (this.screens.current) {
      this.screens.onMouse(e);
      return;
    }
    if (e.down && this.inWorld && !this.input.locked) {
      this.input.lock();
      return;
    }
    // Minecraft.runTickMouse: middle click in spectator mode goes to the spectator menu
    if (e.down && this.inWorld && this.gameMode === 3 && e.button === 1) this.hud.spectatorGui.onMiddleClick();
  }

  openInventory() {
    if (this.gameMode === 3) return;
    if (this.player.ridingEntity && (this.entities.isHorse(this.ridingEntityId) || this.player.ridingEntity.chestBoat)) {
      this.send(C.entityAction(this.entityId, 7));
      return;
    }
    this.tutorial.openInventory();
    if (this.gameMode === 1) this.screens.open(new CreativeScreen(this));
    else this.screens.open(new InventoryScreen(this));
  }

  selectSlot(i) {
    if (i === this.heldSlot) return;
    this.heldSlot = i;
    this.send(C.heldItemSlot(i));
    this.interaction.onSlotChanged();
  }

  takeScreenshot() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const name = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}.png`;
    this.device.capture().then((img) => {
      platform().saveFile(name, encodePng(img.width, img.height, img.data), 'image/png');
      this.hud.addChat('Saved screenshot as ' + name);
    }).catch((e) => this.hud.addChat('§cCouldn\'t save screenshot: ' + e.message));
  }

  // ---------------------------------------------------------------- Tick

  tick() {
    this.ticks++;
    // Minecraft.tick: the level's tick-rate manager advances unless the game is paused
    if (this.inWorld) this.tickRate.tick();
    const runs = !this.inWorld || this.tickRate.runsNormally();
    if (smoothCameraActive(this) && this._smoothCam) {
      // EntityRenderer.updateRenderer: MouseFilter.smooth(accumulated, 0.05 * f)
      const sc = this._smoothCam;
      const s = this.settings.sensitivity * 0.6 + 0.2, f = s * s * s * 8;
      const smooth = (mf, x, k) => {
        mf.target += x; x = (mf.target - mf.remaining) * k;
        mf.last += (x - mf.last) * 0.5;
        if ((x > 0 && x > mf.last) || (x < 0 && x < mf.last)) x = mf.last;
        mf.remaining += x;
        return x;
      };
      sc.mx = sc.mx || { target: 0, remaining: 0, last: 0 };
      sc.my = sc.my || { target: 0, remaining: 0, last: 0 };
      sc.fx = smooth(sc.mx, sc.yaw, 0.05 * f);
      sc.fy = smooth(sc.my, sc.pitch, 0.05 * f);
      sc.partial = 0; sc.yaw = 0; sc.pitch = 0;
    }
    this.renderer.tick();
    const A = this.assets;
    const changed = runs ? A.atlas.tick() : []; // texture animations stop while the server is frozen
    for (const e of this._updateCompassClock()) changed.push(e);
    for (const e of changed) this.device.updateTexture(A.atlasTexture, A.atlas.region(e), e.x, e.y, e.w, e.h, this.settings.animateDistantTextures===false?null:{mipmapSource:A.atlas.data});
    this.screens.tick();
    this.hud.tick();
    if (!this.inWorld || !this.doneLoadingTerrain) { this.sound.tick(); return; } // menus still run the MusicTicker
    tickPickupAnimations(this.inventory);
    const pl = this.player;
    const world = this.world;

    // No client-side weather fade: World.updateWeather only moves the strengths on the server, which sends each
    // change (game state 7 / 8). "Begin raining" alone stays at strength 0, so nothing is visible.
    if (runs) { // ClientLevel.tick: tickTime only while the game runs normally
      this.worldBorder.tick();
      if (world.doDaylightCycle) world.timeOfDay++;
      world.worldAge++;
    }

    if (this.hurtTime > 0) this.hurtTime--;

    scrollZoom(this);
    // Mouse wheel hotbar scroll
    if (this.input.wheel !== 0 && !this.screens.current) {
      let s = this.heldSlot + this.input.wheel;
      s = ((s % 9) + 9) % 9;
      if (this.gameMode === 3) {
        // Minecraft.runTickMouse: the spectator menu, else the flying speed (client side only)
        if (this.hud.spectatorGui.active) this.hud.spectatorGui.onMouseScroll(Math.sign(this.input.wheel));
        else this.player.flySpeed = Math.min(0.2, Math.max(0, Math.fround(this.player.flySpeed - Math.sign(this.input.wheel) * Math.fround(0.005))));
      }
      else this.selectSlot(s);
    }
    this.input.wheel = 0;

    const canMove = !this.screens.current || this.screens.current.allowsMovement;
    const inp = canMove && this.input.locked ? {
      forward: this.input.isDown('forward'), back: this.input.isDown('back'),
      left: this.input.isDown('left'), right: this.input.isDown('right'),
      jump: this.input.isDown('jump'), sneak: this.input.isDown('sneak'), sprint: this.input.isDown('sprint'),
    } : {};

    // Interaction (dig/use/attack) before movement like vanilla runTick
    const presses = this.input.consumePresses();
    // Minecraft.runTick: Tutorial.update, then (EntityPlayerSP.onLivingUpdate) the movement keys and the hovered block
    this.tutorial.update();
    this.tutorial.handleMovement(inp);
    this.tutorial.onMouseHover(this.interaction.target);
    if (!this.screens.current && this.input.locked && !this.dead) this.interaction.tick(presses);
    else this.interaction.tickIdle();

    const inputBits = (inp.forward ? 1 : 0) | (inp.back ? 2 : 0) | (inp.left ? 4 : 0) |
      (inp.right ? 8 : 0) | (inp.jump ? 16 : 0) | (inp.sneak ? 32 : 0) | (inp.sprint ? 64 : 0);
    if (inputBits !== this._lastInputBits) {
      this._lastInputBits = inputBits;
      this.send(C.playerInput({
        forward: !!inp.forward, backward: !!inp.back, left: !!inp.left, right: !!inp.right,
        jump: !!inp.jump, shift: !!inp.sneak, sprint: !!inp.sprint
      }));
    }

    // EntityPlayerSP.onUpdate: nothing at all happens (no movement, no packets) while the chunk under the player is
    // not loaded
    if (!world.isLoaded(Math.floor(pl.x), Math.floor(pl.z))) {
      // skip the player update
    } else if (this.player.ridingEntity) {
      this._tickRiding(inp);
    } else {
      // GameSettings.autoJump; ItemElytra.isUsable on the chest slot. Dead or sleeping: isMovementBlocked, so the
      // player still falls but takes no input
      const blocked = this.dead || !!this.sleeping;
      const tin = blocked ? {} : inp;
      const chest = this.inventory.armor[2];
      tin.autoJump = this.settings.autoJump;
      tin.elytraUsable = !!(chest && this.items.name(chest.id) === 'elytra' && this.items.damage(chest) < this.items.maxDurability(chest) - 1);
      pl.canWalkPowderSnow = !!this.inventory.armor[0] && this.items.name(this.inventory.armor[0].id) === 'leather_boots';
      pl.depthStrider=this.items.enchantLevel(this.inventory.armor[0],'depth_strider');
      pl.soulSpeed=this.items.enchantLevel(this.inventory.armor[0],'soul_speed');
      if(pl.soulSpeed&&!pl.spectator&&this.ticks%5===0&&pl.motionX!==0&&pl.motionZ!==0){
        const below=getBlock(world.getState(Math.floor(pl.x),Math.floor(pl.y-.2),Math.floor(pl.z)));
        if(below&&['soul_sand','soul_soil'].includes(below.name))this.particles.nativeParticle('soul',pl.x+(Math.random()-.5)*pl.width,pl.y+.1,pl.z+(Math.random()-.5)*pl.width,-pl.motionX*.2,.1,-pl.motionZ*.2);
      }
      pl.dolphinsGrace=this.effects.has(EFFECT_774.dolphins_grace);pl.slowFalling=this.effects.has(EFFECT_774.slow_falling);
      pl.sleeping = !!this.sleeping;
      this.particles.sprint(pl);
      const res = pl.tick(world, tin);
      if (res.abilitiesChanged) this.sendAbilities();
      if (res.startFallFlying) this.send(C.entityAction(this.entityId, 8)); // START_FALL_FLYING
      this._sendMovement();
    }

    this.entities.tick();
    pushLocalPlayer(this);
    // World.updateEntityWithOptionalForce: passengers update after their vehicle, so a server-driven vehicle
    // (minecart, pig, someone else's boat) has moved before we are put back on it (Entity.updatePassenger)
    if (this.player.ridingEntity) {
      const v = this.entities.get(this.ridingEntityId);
      if (v && !v.controlled) this.player.setPosition(...this.entities.riderPos(v, this.entityId, 'player'));
    }
    if (runs) { this.particles.tick(); this.explosionTracker.tick(); }
    this.weather.tick();
    this.sound.tick();
    this.tileRenderer.tick();
    this.pistons.tick();
    this.entityRenderer.tick();
    this.handRenderer.tick();
    this.cameraEye.tick(this.cameraEntity == null ? pl.eyeHeight() : (this.entities.get(this.cameraEntity)?.eyeHeight ?? pl.eyeHeight()));
    this.portalTick();

    // FOV modifier (AbstractClientPlayer.getFovModifier)
    let f = 1;
    if (pl.flying) f *= 1.1;
    const speed = pl.aiMoveSpeed();
    const walk = pl.walkSpeed || 0.1;
    f = f * ((speed / walk + 1) / 2);
    if (walk === 0 || !isFinite(f)) f = 1;
    if (pl.usingItem) {
      const held = this.inventory.held();
      if (held && this.items.name(held.id) === 'bow') {
        const ticks = this.interaction.useTicks;
        let f1 = ticks / 20;
        f1 = f1 > 1 ? 1 : f1 * f1;
        f *= 1 - f1 * 0.15;
      }
    }
    f = isScoping(this) ? 0.1 : 1 + (f - 1) * (this.settings.fovEffectScale ?? 1) ** 2;
    this.prevFovModifier = this.fovModifier;
    this.fovModifier += (f - this.fovModifier) * 0.5;
    if (this.fovModifier > 1.5) this.fovModifier = 1.5;
    if (this.fovModifier < 0.1) this.fovModifier = 0.1;

    for (const [id, e] of this.effects) {
      if (e.duration > 0) e.duration--;
      tickEffectBlend774(e);
    }
    this.send(C.clientTickEnd());
  }

  portalTick() { tickPortal(this); }

  // The vehicle the local player steers itself (1.9+: boats, saddled horses), or null
  _vehicleController(v) {
    const passengers = this.entities.passengersOf(v.id);
    const first = passengers.length ? passengers[0] : this.entityId;
    if (first !== this.entityId) return null; // only the first passenger steers
    const horse = v.kind === 'mob' && v.type === 100 && !!((v.horseFlags || 0) & 4);
    const steerable=v.kind==='mob'&&v.saddled&&(v.entityName==='strider'||v.entityName==='pig');
    const steeringItem=v.entityName==='strider'?'warped_fungus_on_a_stick':'carrot_on_a_stick';
    const steering=steerable&&[this.inventory.held(),this.inventory.offhand].some(item=>item&&this.items.name(item.id)===steeringItem);
    if (v.kind !== 'boat' && !horse && !steering) return null;
    if (!this.vehicle || this.vehicle.e !== v) {
      if (this.vehicle) this.vehicle.e.controlled = false;
      this.vehicle = v.kind === 'boat' ? new BoatController(this.world, v) : steering?new SteerableController(this.world,v):new HorseController(this.world, v);
      v.controlled = true;
    }
    return this.vehicle;
  }

  _dropVehicle() { if (this.vehicle) { this.vehicle.e.controlled = false; this.vehicle = null; } }

  // SPacketMoveVehicle: the server's correction of the vehicle we steer
  on_vehicle_move(p) { if (this.vehicle) this.vehicle.setFromServer(p.x, p.y, p.z, p.yaw); }

  // EntityPlayerSP while riding: the vehicle moves first (boats send their paddles), then the rider sends rotation,
  // input and, when steering, the vehicle's position. Horse jumps charge while space is held.
  _tickRiding(inp) {
    const pl = this.player;
    pl.prevX = pl.x; pl.prevY = pl.y; pl.prevZ = pl.z;
    pl.prevYaw = pl.yaw; pl.prevPitch = pl.pitch;
    const v = this.entities.get(this.ridingEntityId);
    let forward = 0, strafe = 0;
    if (inp.forward) forward++; if (inp.back) forward--;
    if (inp.left) strafe++; if (inp.right) strafe--;
    if (inp.sneak) { forward *= 0.3; strafe *= 0.3; }
    forward = Math.fround(forward * 0.98); strafe = Math.fround(strafe * 0.98);
    const jump = !!inp.jump;
    const ctl = v ? this._vehicleController(v) : null;
    if (!ctl) this._dropVehicle();
    if (v && v.kind === 'mob' && v.type === 100) {
      const was = this._rideJump;
      if (this.horseJumpCounter < 0) { this.horseJumpCounter++; if (this.horseJumpCounter === 0) this.horseJump = 0; }
      if (was && !jump) {
        this.horseJumpCounter = -10;
        const power = Math.floor(this.horseJump * 100);
        if (ctl && ctl.setJumpPower) ctl.setJumpPower(power);
        // start + stop horse jump (1.9+)
        this.send(C.entityAction(this.entityId, 5, power));
        this.send(C.entityAction(this.entityId, 6));
      } else if (!was && jump) { this.horseJumpCounter = 0; this.horseJump = 0; }
      else if (was) {
        this.horseJumpCounter++;
        this.horseJump = this.horseJumpCounter < 10 ? this.horseJumpCounter * 0.1 : 0.8 + 2 / (this.horseJumpCounter - 9) * 0.1;
      }
    } else this.horseJump = undefined;
    this._rideJump = jump;
    if (ctl) {
      if (ctl instanceof BoatController) {
        const r = ctl.tick(inp);
        this.send(C.steerBoat(r.paddles[0], r.paddles[1]));
        ctl.applyToRider(pl);
      } else {
        const a = v.attributes || {};
        const val = (k, d) => (a[k] ? attributeValue(a[k]) : d);
        const jb = this.effects.get(EFFECT_774.jump_boost);
        ctl.tick(pl, strafe, forward, { speed: val('generic.movementSpeed',v.entityName==='strider'?.175:v.entityName==='pig'?.25:.225), jumpStrength: val('horse.jumpStrength', 0.7), jumpBoost: jb ? jb.amplifier : -1 });
      }
      // the vehicle entity follows the simulation
      const b = ctl.body;
      v.prevX = v.x; v.prevY = v.y; v.prevZ = v.z; v.prevYaw = v.yaw;
      v.x = v.newX = b.x; v.y = v.newY = b.y; v.z = v.newZ = b.z; v.inc = 0;
      v.yaw = v.newYaw = ctl instanceof BoatController ? ctl.yaw : b.yaw;
    }
    if (v) {
      pl.setPosition(...this.entities.riderPos(v, this.entityId, 'player'));
    }
    this.send(C.look(pl.yaw, pl.pitch, pl.onGround, !!pl.collidedHorizontally));
    this.send(C.steerVehicle(strafe, forward, (jump ? 1 : 0) | (inp.sneak ? 2 : 0)));
    if (ctl) this.send(C.vehicleMove(v.x, v.y, v.z, v.yaw, ctl.body.pitch || 0));
  }

  sendAbilities() {
    const pl = this.player;
    let flags = 0;
    if (pl.invulnerable) flags |= 1;
    if (pl.flying) flags |= 2;
    if (pl.allowFlying) flags |= 4;
    if (pl.creative) flags |= 8;
    this.send(C.abilities(flags, pl.flySpeed, pl.walkSpeed));
  }

  // EntityPlayerSP.onUpdateWalkingPlayer
  _sendMovement() {
    const pl = this.player;
    const lr = this.lastReported;
    if (pl.sprinting !== lr.sprint) {
      this.send(C.entityAction(this.entityId, pl.sprinting ? 3 : 4));
      lr.sprint = pl.sprinting;
    }
    const sneak = pl.sneaking && !this.player.ridingEntity;
    if (pl.sneaking !== lr.sneak) {
      this.send(C.entityAction(this.entityId, pl.sneaking ? 0 : 1));
      lr.sneak = pl.sneaking;
    }
    void sneak;
    if (this.cameraEntity !== null && this.cameraEntity !== undefined) return;
    // 1.9+: counted before the check, and with nothing else to send only an on-ground change is reported
    const d0 = pl.x - lr.x, d1 = pl.y - lr.y, d2 = pl.z - lr.z;
    const d3 = pl.yaw - lr.yaw, d4 = pl.pitch - lr.pitch;
    this.positionUpdateTicks++;
    const moved = d0 * d0 + d1 * d1 + d2 * d2 > 9.0e-4 || this.positionUpdateTicks >= 20;
    const rotated = d3 !== 0 || d4 !== 0;
    if (moved && rotated) this.send(C.positionLook(pl.x, pl.y, pl.z, pl.yaw, pl.pitch, pl.onGround, !!pl.collidedHorizontally));
    else if (moved) this.send(C.position(pl.x, pl.y, pl.z, pl.onGround, !!pl.collidedHorizontally));
    else if (rotated) this.send(C.look(pl.yaw, pl.pitch, pl.onGround, !!pl.collidedHorizontally));
    else if (lr.onGround !== pl.onGround || lr.horizontalCollision !== !!pl.collidedHorizontally) this.send(C.flying(pl.onGround, !!pl.collidedHorizontally));
    if (moved) { lr.x = pl.x; lr.y = pl.y; lr.z = pl.z; this.positionUpdateTicks = 0; }
    if (rotated) { lr.yaw = pl.yaw; lr.pitch = pl.pitch; }
    lr.onGround = pl.onGround; // prevOnGround
    lr.horizontalCollision = !!pl.collidedHorizontally;
  }

  // ---------------------------------------------------------------- Frame

  // One frame of the game loop; an exception in it is a crash (crash.js), like vanilla's Minecraft.run catching
  // everything thrown by runGameLoop
  frame(t) {
    if (this.crashed) return;
    try { this._frame(t); } catch (e) { this.crash(e, 'Running the game loop'); }
  }

  crash(error, description) {
    if (this.crashed) return;
    this.crashed = true;
    let report;
    try { report = buildCrashReport(error, description, this); } catch (e) { report = String(error && error.stack || error); }
    try { if (this.conn) this.conn.close(); } catch (e) { /* already gone */ }
    try { this.sound.stopAll(); } catch (e) { /* no audio */ }
    showCrashScreen(report);
  }

  _frame(t) {
    platform().requestFrame((tt) => this.frame(tt));
    const now = platform().now();
    const P = this.profiler;
    if (!!this.settings.microprofiler !== !!this.microprofiler?.enabled) this.ensureMicroProfiler();
    P.enabled = (this.showDebug && this.showProfiler) || !!this.microprofiler?.enabled;
    P.start('root');
    let dt = now - this.lastFrame;
    this.lastFrame = now;
    this.deltaFrameTime = Math.max(0, dt / TICK_MS);
    if (dt > 1000) dt = 1000;
    this.tickAccumulator += dt;
    let n = 0;
    P.start('tick');
    const tickMs = clientTickMillis(this.tickRate, this.inWorld);
    while (this.tickAccumulator >= tickMs && n < 10) {
      this.tickAccumulator -= tickMs;
      this.tick();
      n++;
    }
    P.end();
    if (n >= 10) this.tickAccumulator = 0;
    this.partial = this.tickAccumulator / tickMs;

    // Mouse look (applied per frame like vanilla)
    const [mdx, mdy] = this.input.takeMouseDelta();
    if (this.inWorld && this.input.locked && !this.screens.current) {
      this.tutorial.handleMouse(mdx, mdy);
      const s = this.settings.sensitivity * 0.6 + 0.2;
      const f = s * s * s * (isScoping(this) && !smoothCameraActive(this) ? 1 : 8);
      let dx = mdx * f * 0.15 * (this.settings.invertMouseX ? -1 : 1), dy = mdy * f * 0.15 * (this.settings.invertMouse ? -1 : 1);
      if (smoothCameraActive(this)) {
        // EntityRenderer: accumulate input, filtered once per tick and spread over the frames of that tick
        const sc = this._smoothCam || (this._smoothCam = { yaw: 0, pitch: 0, fx: 0, fy: 0, partial: 0 });
        sc.yaw += mdx * f * (this.settings.invertMouseX ? -1 : 1); sc.pitch += mdy * f * (this.settings.invertMouse ? -1 : 1);
        const step = this.partial - sc.partial;
        sc.partial = this.partial;
        dx = sc.fx * Math.max(0, step) * 0.15; dy = sc.fy * Math.max(0, step) * 0.15;
      }
      if (this.cameraEntity === null || this.cameraEntity === undefined || true) {
        // Entity.setAngles: rotations are floats
        turnPlayer(this.player,dx,dy);
      }
    }

    P.start('chunkScheduling');
    this._scheduleMeshes();
    P.end();
    const maxFps = this.settings.maxFps;
    if (maxFps > 0 && now - (this._lastRender || 0) < 1000 / maxFps - 1) { P.end(); P.endFrame(); return; }
    // VSync off runs frames from a message loop; never queue more than ~2 frames on the GPU or the
    // browser can't present them (and input starves) - frames beyond that would never be seen anyway
    if (platform().vsync === false && this.device.busy && this.device.busy()) { P.end(); P.endFrame(); return; }
    // MinecraftJS extra: frames the display cannot show are not rendered; the rest of this frame's work already ran
    this.processedFrames = (this.processedFrames || 0) + 1;
    if (platform().vsync === false && this.settings.skipUndisplayedFrames !== false) {
      this.displayPacer ||= new DisplayPacer();
      if (this.displayPacer.shouldSkip(now)) { P.end(); P.endFrame(); return; }
    }
    // FrameTimer: time between rendered frames, for the lagometer
    if (this._lastRender) { this.frameTimes[this.frameTimeIndex] = now - this._lastRender; this.frameTimeIndex = (this.frameTimeIndex + 1) % this.frameTimes.length; }
    this._lastRender = now;
    P.start('gameRenderer');
    this.renderFrame();
    P.end();
    P.end();
    P.endFrame();

    this.frames++;
    if (now - this.fpsTimer >= 1000) {
      this.fps = this.frames;
      this.processedFps = this.processedFrames || 0; this.processedFrames = 0;
      this.frames = 0;
      this.fpsTimer = now;
      this.chunkUpdates = this._chunkUpdatesCount || 0;
      this._chunkUpdatesCount = 0;
    }
  }

  // Interpolated camera / eye position
  eyePosition(partial = this.partial) {
    const pl = this.player;
    let x = pl.prevX + (pl.x - pl.prevX) * partial;
    let y = pl.prevY + (pl.y - pl.prevY) * partial;
    let z = pl.prevZ + (pl.z - pl.prevZ) * partial;
    if (this.cameraEntity !== null && this.cameraEntity !== undefined) {
      const e = this.entities.get(this.cameraEntity);
      if (e) { const ip = this.entities.interp(e, partial); x = ip.x; y = ip.y; z = ip.z; return [x, y + e.eyeHeight, z]; }
    }
    return [x, y + pl.eyeHeight(), z]; // EntityPlayer.getEyeHeight
  }

  cameraPosition(partial=this.partial){
    const position=this.eyePosition(partial),target=this.cameraEntity==null?this.player.eyeHeight():(this.entities.get(this.cameraEntity)?.eyeHeight??this.player.eyeHeight());
    position[1]+=this.cameraEye.height(partial,target)-target;
    return position;
  }

  lookVector(partial = this.partial) {
    const pl = this.player;
    const yaw = pl.prevYaw + (pl.yaw - pl.prevYaw) * partial;
    const pitch = pl.prevPitch + (pl.pitch - pl.prevPitch) * partial;
    const f = Math.cos(-yaw * 0.017453292 - Math.PI), f1 = Math.sin(-yaw * 0.017453292 - Math.PI);
    const f2 = -Math.cos(-pitch * 0.017453292), f3 = Math.sin(-pitch * 0.017453292);
    return [f1 * f2, f3, f * f2];
  }

  renderFrame() {
    const r = this.renderer;
    const partial = this.partial;
    // LevelRenderer.renderLevel: the world (sky time, block entities, particles, weather) renders at partial 1 while
    // the server is frozen; the camera and players keep the frame's partial
    const worldPartial = this.tickRate.runsNormally() ? partial : 1;
    const gui = this.gui;
    if (!this.inWorld || !this.doneLoadingTerrain) {
      if (this.screens.current && (!this.inWorld || this.screens.current.panoramaBackground)) r.renderPanorama(platform().now(),this.settings.panoramaSpeed);
      else r.renderBlank();
      gui.begin();
      const overlay=gui.tex('gui/title/background/panorama_overlay.png');
      if(overlay)gui.drawImage(overlay,0,0,overlay.width,overlay.height,0,0,gui.width,gui.height);
      gui.end();
      if (this.screens.current?.usesMenuBackground) this.menuBlur.render(this.settings.menuBackgroundBlur);
      gui.begin();
      this.screens.render(gui, partial);
      if (!this.hideGui) this.hud.renderToast(gui); // GuiToast.drawToast: on top of every screen
      gui.end();
      this.device.endFrame();
      return;
    }
    const pl = this.player;
    let [ex, ey, ez] = this.cameraPosition(partial);
    const yaw = pl.prevYaw + (pl.yaw - pl.prevYaw) * partial;
    const pitch = pl.prevPitch + (pl.pitch - pl.prevPitch) * partial;
    let camYaw = yaw, camPitch = pitch, roll = 0;
    const sleepView = sleepingCamera(this, partial);
    if (sleepView) { ex=sleepView.x; ey=sleepView.y; ez=sleepView.z; camYaw=sleepView.yaw; camPitch=sleepView.pitch; }

    if (this.debugCam) { [ex, ey, ez] = [this.debugCam.x, this.debugCam.y, this.debugCam.z]; camYaw = this.debugCam.yaw; camPitch = this.debugCam.pitch; }
    // EntityRenderer.setupCameraTransform, view-space part before orientCamera:
    // hurtCameraEffect, setupViewBobbing, then the first-person 0.1 pull-back from orientCamera
    const pre = mat4.create();
    if (this.dead) {
      const dt = (this.ticks - (this.deathTick || this.ticks)) + partial;
      mat4.rotateZ(pre, pre, (40 - 8000 / (dt + 200)) * Math.PI / 180);
    }
    if (this.hurtTime > 0) {
      let f = (this.hurtTime - partial) / 10; // maxHurtTime; attackedAtYaw is always 0 on the client
      f = Math.sin(f * f * f * f * Math.PI);
      mat4.rotateZ(pre, pre, -f * 14 * this.settings.damageTiltStrength * Math.PI / 180);
    }
    if (this.settings.viewBobbing && !sleepView) {
      const f = pl.distanceWalked - pl.prevDistanceWalked;
      const f1 = -(pl.distanceWalked + f * partial);
      const f2 = pl.prevCameraYaw + (pl.cameraYaw - pl.prevCameraYaw) * partial;
      const f3 = pl.prevCameraPitch + (pl.cameraPitch - pl.prevCameraPitch) * partial;
      mat4.translate(pre, pre, Math.sin(f1 * Math.PI) * f2 * 0.5, -Math.abs(Math.cos(f1 * Math.PI) * f2), 0);
      mat4.rotateZ(pre, pre, Math.sin(f1 * Math.PI) * f2 * 3 * Math.PI / 180);
      mat4.rotateX(pre, pre, Math.abs(Math.cos(f1 * Math.PI - 0.2) * f2) * 5 * Math.PI / 180);
      mat4.rotateX(pre, pre, f3 * Math.PI / 180);
    }
    const look = this.lookVector(partial);
    if (this.thirdPerson > 0 && !sleepView) {
      let dist = 4;
      const dir = this.thirdPerson === 2 ? -1 : 1;
      const lx = -look[0] * dir, ly = -look[1] * dir, lz = -look[2] * dir;
      for (let i = 0; i < 8; i++) {
        const ox = ((i & 1) * 2 - 1) * 0.1, oy = (((i >> 1) & 1) * 2 - 1) * 0.1, oz = (((i >> 2) & 1) * 2 - 1) * 0.1;
        const hit = this.world.raycast(ex + ox, ey + oy, ez + oz, lx, ly, lz, dist, false, true);
        if (hit && hit.dist < dist) dist = hit.dist;
      }
      ex += lx * dist; ey += ly * dist; ez += lz * dist;
      this._thirdPersonDist = dist;
      if (this.thirdPerson === 2) { camYaw += 180; camPitch = -camPitch; }
    }
    let fov = this.settings.fov;
    fov *= this.prevFovModifier + (this.fovModifier - this.prevFovModifier) * partial;
    const underwater = isPointInFluid(this.world, ex, ey, ez);
    const inLava = isPointInFluid(this.world, ex, ey, ez, true);
    if (underwater || inLava) fov = fov * 60 / 70;
    if (this.dead) fov /= (1 - 500 / (500 + 20)) * 2 + 1;
    // Portal nausea warp
    const portal = (this.prevPortalTime||0) + ((this.portalTime||0) - (this.prevPortalTime||0)) * partial;

    fov = zoomFov(this,fov);
    r.renderDistance = this.settings.renderDistance;
    r.fabulousEnabled=!!this.settings.fabulousGraphics;
    r.setCamera(ex, ey, ez, camYaw, camPitch, roll, fov, pre,portalWarp(portal*(this.settings.screenEffectScale??1)**2,this.ticks+partial,this.effects.has(EFFECT_774.nausea)));
    const temp = biomeInfo(this.world.getBiome(Math.floor(ex),Math.floor(ez),Math.floor(ey))).temperature;
    const rain = this.world.prevRain !== undefined ? this.world.prevRain + (this.world.rainStrength - this.world.prevRain) * partial : this.world.rainStrength;
    r.updateEnvironment({
      fullBright:!!this.settings.fullBright,dynamicLights:collectDynamicLights(this,[ex,ey,ez],partial),
      hideLightningFlashes:!!this.settings.hideLightningFlashes,
      minY:this.world.minY,minSection:this.world.minSection,sectionCount:this.world.sectionCount,
      worldTime: this.world.timeOfDay, worldAge: this.world.worldAge, partial: worldPartial, rain, thunder: this.world.thunderStrength * rain, temperature: temp,biomeFog:sampleBiomeFog(this.world,ex,ey,ez),biomeSky:biomeInfo(this.world.getBiome(Math.floor(ex),Math.floor(ez),Math.floor(ey))).effects?.sky_color,fireResistance:this.effects.has(EFFECT_766.fire_resistance),
      inPowderSnow: getBlock(this.world.getState(Math.floor(ex), Math.floor(ey), Math.floor(ez))).name === 'powder_snow', spectator: pl.spectator,
      camPos: [ex, ey, ez], lookDir: look, dimension: this.dimension, underwater, inLava, biomeId:this.world.getBiome(Math.floor(ex),Math.floor(ez),Math.floor(ey)), waterVision:pl.waterVision(), conduitPower:this.effects.has(EFFECT_774.conduit_power),
      darkness:darkness762(this.effects.get(EFFECT_774.darkness),partial,this.ticks,this.settings.darknessEffectScale),
      blindness: this.effects.has(EFFECT_774.blindness), nightVision: this.effects.has(EFFECT_774.night_vision) ? 1 : 0, clouds: this.settings.clouds,
      horizon: String(this.levelType).toLowerCase() === 'flat' ? 0 : 63,
    });
    // Sky light for the world (night vision etc.) is folded into the lightmap
    this.profiler.start('culling');
    r.cull(); // frustum + occlusion + fog culling, before entities so they can use the result
    this.profiler.endStart('entities');
    this.entityRenderer.render(partial);
    this.tileRenderer.render(worldPartial);
    this.debugLines.update(partial);
    this.profiler.endStart('particles');
    this.particles.render(worldPartial, ex, ey, ez);
    this.profiler.endStart('weather');
    this.weather.render(worldPartial, ex, ey, ez);
    this.profiler.endStart('selection');
    this.interaction.renderSelection(partial);
    const hand = this.thirdPerson === 0 && !this.hideGui && this.gameMode !== 3 ? this.handRenderer.prepare(partial, fov) : null;
    this.profiler.endStart('level');
    // EntityRenderer.loadEntityShader: spectating a creeper, spider or enderman in first person
    const viewed = this.cameraEntity != null && this.thirdPerson === 0 ? this.entities.get(this.cameraEntity) : null;
    const post = viewed && this.device.createRenderTarget ? this.postEffects.get(entityShaderName(viewed)) : null;
    this.debugShaderName=post?'minecraft:shaders/post/'+entityShaderName(viewed)+'.json':null;
    const packPost = !post && this.shaderPack.active ? this.shaderPack : null;
    this.shaderPack.prepareTerrain(r.camPos,this.eyePosition(partial));
    r.render(hand, post || packPost);
    if(packPost)packPost.render();
    if (post) post.render(r.lightmap, ((this.ticks + partial) % 20) / 20);
    this.profiler.endStart('entityOutline');
    (this.entityOutline ||= new EntityOutline(this)).render(); // LevelRenderer.doEntityOutline
    this.profiler.endStart('gui');
    gui.begin();
    this._drawSuperSecret(gui);
    this.hud.render(gui,partial,{underwater,inLava,portal});
    if (this.screens.current?.usesMenuBackground) { gui.end(); this.menuBlur.render(this.settings.menuBackgroundBlur); gui.begin(); }
    this.screens.render(gui, partial);
    if (!this.hideGui) this.hud.renderToast(gui); // GuiToast.drawToast: on top of every screen
    gui.end();
    this.profiler.end();
    this.device.endFrame();
  }

}
