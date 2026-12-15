import { keyName } from './key-names.js';
// Game options (vanilla defaults), persisted through the platform settings store.
import { platform } from '../platform/platform.js';
import { parseAddress } from '../net/address.js';

export const DEFAULT_KEYS = {
  forward: 'KeyW', left: 'KeyA', back: 'KeyS', right: 'KeyD', jump: 'Space', sneak: 'ShiftLeft', sprint: 'ControlLeft',
  inventory: 'KeyE', drop: 'KeyQ', chat: 'KeyT', socialInteractions:'KeyP', command: 'Slash', playerlist: 'Tab', pickItem: 'mouse1',
  attack: 'mouse0', use: 'mouse2', perspective: 'F5', zoom: 'KeyC', smoothCamera: '', screenshot: 'F2', hideGui: 'F1',
  hotbar1: 'Digit1', hotbar2: 'Digit2', hotbar3: 'Digit3', hotbar4: 'Digit4', hotbar5: 'Digit5',
  hotbar6: 'Digit6', hotbar7: 'Digit7', hotbar8: 'Digit8', hotbar9: 'Digit9', fullscreen: 'F11', spectatorOutlines: '',
  swapHands: 'KeyF', advancements: 'KeyL', saveToolbarActivator: 'KeyC', loadToolbarActivator: 'KeyX', // 1.9 - 1.12
};

const DEFAULTS = {
  preloadTextures:false,microprofiler:false,microprofilerOverlay:'compact',hideBundleTutorial:false,skipUndisplayedFrames:true,functionKeyChords:false,functionKeyChordsReset:1,zoomEnabled:true,dynamicLights:true,dynamicLightsOthers:true,fullBright:false,hdrHighlights:0,logToChat:false,
  operatorItemsTab:false,onlyShowSecureChat:false,panoramaSpeed:1,notificationDisplayTime:1,darknessEffectScale:1,damageTiltStrength:1,glintSpeed:.5,glintStrength:.75,rawMouseInput:true,
  menuBackgroundBlur: .5, hideSplashTexts: false, narratorHotkey: true, allowServerListing: true,
  skipMultiplayerWarning: false,
  darkMojangStudiosBackground: false,
  hideLightningFlashes:false,
  fov: 70,
  fovEffectScale:1,screenEffectScale:1,entityDistanceScaling:1,chatLineSpacing:0,chatDelay:0,hideMatchedNames:true,
  sensitivity: 0.5,
  mouseWheelSensitivity: 1,
  discreteMouseScroll: false,
  textBackgroundOpacity: .5,
  textBackgroundOnlyChat: true,
  invertMouse: false,
  renderDistance: 8,
  simulationDistance:12,prioritizeChunkUpdates:'none',autosaveIndicator:true,
  biomeBlendRadius: 2, // 1.13.2: 0=off, 1..7 average a (2r+1)^2 biome area.
  guiScale: 0,
  gamma: 0.5,
  viewBobbing: true,
  clouds: 2, // 0 off, 1 fast, 2 fancy
  fancyGraphics: true,
  fabulousGraphics: false,
  smoothLighting: 2, // ambient occlusion: 0 off, 1 minimum, 2 maximum
  enableVsync: true,
  mipmapLevels: 4,
  blockAlternatives: true,
  useVbo: true,
  touchscreen: false,
  snooperEnabled: true,
  pauseOnLostFocus: true,
  chatHeightFocused: 1,
  chatHeightUnfocused: 0.44366196,
  particles: 0, // 0 all, 1 decreased, 2 minimal
  chatOpacity: 1,
  chatScale: 1,
  chatWidth: 1,
  chatVisibility: 0, // 0 shown, 1 commands only, 2 hidden
  chatColors: true,
  chatLinks: true,
  chatLinksPrompt: true,
  autoSuggestCommands: true,
  masterVolume: 1,
  soundVolumes: { music: 0, record: 1, weather: 1, block: 1, hostile: 1, neutral: 1, player: 1, ambient: 1, voice: 1 },
  showSubtitles: false,
  realmsNotifications: true,
  showDebugInfo: false,
  reducedDebugInfo: false,
  tutorialStep: 'movement', // Tutorial step (tutorial.js); 'none' once done
  narrator: 0, // 0 off, 1 all, 2 chat, 3 system (narrator.js)
  advancedItemTooltips: false,
  skinParts: 0x7f,
  mainHand: 'right',
  attackIndicator: 1, // 0 off, 1 crosshair, 2 hotbar (1.9)
  toggleCrouch: false,
  toggleSprint: false,
  autoJump: false,     // GameSettings.autoJump (1.11+)
  maxFps: 0,
  graphicsApi: 'webgl2', // 'webgl2' | 'webgpu' | 'software'
  superPotato: false, // lower internal resolution, single-pass menu panorama (always on with the CPU rasteriser)
  skinProxy: '', // Optional HTTP/CORS proxy template for public skin/profile URLs.
  dnsServers: ['1.1.1.1', '8.8.8.8'], // DNS over HTTPS for the _minecraft._tcp SRV lookup (Network Settings > DNS Servers)
  skinProxyHttp: false, // false: download skins over the client's own HTTP(S) through the raw TCP proxy route
  resourcePacks: [], // active pack ids, highest priority first
  entityShadows: true,
  lodFastLeaves: false, // Opt-in opaque foliage in distant simplified terrain.
  reduceDistantAnimations: true,
  animateDistantTextures: true,
  lodDistance: 128, // World blocks from the camera; 0 disables terrain and entity LOD.
  language: 'en_us',
  forceUnicodeFont: false,
  japaneseGlyphVariants: typeof navigator!=='undefined'&&/^ja(?:[-_]|$)/i.test(navigator.language||''),
  keys: { ...DEFAULT_KEYS },
  lastServer: { host: 'localhost', port: 25565 },
  username: '', // Main: --username defaults to "Player" + Util.getMillis() % 1000
  servers: [{ name: 'Local Server', host: 'localhost', port: 25565 }],
  proxies: null, // [{ name, url }]; null until first use, then filled from config.json (net/proxies.js)
  proxy: 0,      // selected proxy
};

// config.json "servers": [{ name, address }] (or { name, host, port }) -> settings entries
function configServers(list) {
  const out = [];
  for (const s of list) {
    if (!s) continue;
    const text = s.address || (s.host ? (s.port ? `${s.host}:${s.port}` : s.host) : '');
    const a = parseAddress(text);
    if (!a) { console.warn('config.json: bad server address', text); continue; }
    out.push(a.kind === 'eagler' ? { name: String(s.name || text), host: String(text).trim(), port: 0 } : { name: String(s.name || text), host: a.host, port: a.port });
  }
  return out;
}

// Main.main: OptionParser "username" defaults to "Player" + Util.getMillis() % 1000
export function defaultUsername() { return 'Player' + (Date.now() % 1000); }

export class Settings {
  // config: site configuration (config.json); its servers and proxies are the defaults for new players
  constructor(config = {}) {
    this.config = config;
    let saved = {};
    try { saved = JSON.parse((platform().loadSetting('minecraftjs.settings') || platform().loadSetting('minekampf.settings')) || '{}'); } catch (e) { saved = {}; }
    const defaults = JSON.parse(JSON.stringify(DEFAULTS));
    defaults.touchscreen = platform().hasTouchscreen === true;
    if (Array.isArray(config.servers)) defaults.servers = configServers(config.servers);
    if (typeof config.skinProxy === 'string') defaults.skinProxy = config.skinProxy.trim();
    if (typeof config.skinProxyHttp === 'boolean') defaults.skinProxyHttp = config.skinProxyHttp;
    if (Array.isArray(config.dnsServers) && config.dnsServers.length) defaults.dnsServers = config.dnsServers.map(String);
    Object.assign(this, defaults, saved);
    // native default name ("Player" and the launch time's milliseconds mod 1000); the old fixed default counts as unset
    if (!this.username || this.username === 'WebPlayer') this.username = defaultUsername();
    // Function-key chords used to be on by default and held every F press until release (no instant or repeated
    // swap-hands, as native F does); settings saved before then start with them off once
    if (!saved.functionKeyChordsReset) { this.functionKeyChords = false; this.functionKeyChordsReset = 1; }
    this.skinProxy = typeof this.skinProxy === 'string' ? this.skinProxy.trim() : '';
    if (!Array.isArray(this.dnsServers) || !this.dnsServers.length) this.dnsServers = defaults.dnsServers.slice();
    if (!Object.prototype.hasOwnProperty.call(saved, 'lodDistance') && Number.isFinite(saved.lodChunks)) this.lodDistance = Math.max(0, saved.lodChunks * 16);
    if (!Number.isFinite(this.lodDistance) || this.lodDistance < 0) this.lodDistance = 128;
    delete this.lodChunks;
    this.biomeBlendRadius = Number.isFinite(this.biomeBlendRadius) ? Math.max(0, Math.min(7, Math.round(this.biomeBlendRadius))) : 2;
    this.keys = { ...DEFAULT_KEYS, ...(saved.keys || {}) };
    this.soundVolumes = { ...DEFAULTS.soundVolumes, ...(saved.soundVolumes || {}) };
    if (Array.isArray(this.servers)) {
      for (const s of this.servers) delete s._icon;
    }
    // language codes are lowercase since 1.11 (older saves: en_US)
    if (typeof this.language === 'string') this.language = this.language.toLowerCase();
    // older saves stored these as booleans
    if (typeof this.clouds === 'boolean') this.clouds = this.clouds ? 2 : 0;
    if (typeof this.smoothLighting === 'boolean') this.smoothLighting = this.smoothLighting ? 2 : 0;
  }

  save() {
    const out = {};
    for (const k of Object.keys(DEFAULTS)) out[k] = this[k];
    if (Array.isArray(this.servers)) {
      out.servers = this.servers.map((s) => ({ name: s.name, host: s.host, port: s.port, ...(s._iconSrc ? { _iconSrc: s._iconSrc } : {}) }));
    }
    platform().saveSetting('minecraftjs.settings', JSON.stringify(out));
  }

  keyName(code) { return keyName(code); }
}
