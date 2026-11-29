// Bedrock Edition touch controls: the on-screen joystick and the jump, sneak, sprint, chat and menu
// buttons, drawn with Bedrock's own HUD textures (see bedrock-icons.js). Movement and actions are
// routed into the existing key bindings with Input.setVirtual, so no gameplay code changes.
//
// Interactions follow Bedrock's touch mode: drag the joystick to move, drag anywhere else to look,
// tap the world to use/place and hold still on it to break the block under the crosshair.
//
// Only touch mode runs this: with Touchscreen Mode off the overlay is not built, drawn or ticked,
// and keyboard/mouse play keeps the vanilla Java controls.
import { platform } from '../platform/platform.js';
import { bedrockTextures } from './bedrock-ui.js';
import { setBedrockActive, bedrockPlate } from '../gui/bedrock-gui.js';

const DEAD = 0.3;          // stick dead zone
const LOOK_SCALE = 0.7;    // canvas pixels of drag -> look pixels
const FLICK_MS = 320;      // Bedrock: two forward flicks within this window start sprinting
const HOLD_MS = 200;       // Bedrock: hold on the world to break the block at the crosshair
const TAP_MS = 250;        // a shorter touch is a tap, which uses or places
const MOVE_CANCEL = 8;     // GUI pixels of drag that turn a hold into a look

const WHITE = [1, 1, 1, 1];
const PRESSED = [0.72, 0.72, 0.72, 1];

export class TouchControls {
  constructor(game) {
    this.game = game;
    this.buttons = [];
    this.held = new Map();      // touch id -> button
    this.lookId = null;
    this.lookX = 0;
    this.lookY = 0;
    this.release = [];          // one-shot codes released on the next tick
    this.stickHeld = new Set(); // codes the stick pressed, so it never releases a controller's keys
    this.stick = { id: null, cx: 0, cy: 0, r: 0, nx: 0, ny: 0 };
    this.sprintLatch = false;   // the sprint button toggles sprint mode, like Bedrock's
    this.sprinting = false;     // a forward flick started a sprint; cleared when the stick is released
    this.forwardHeld = false;
    this.forwardTap = -1e9;
    this.touchStart = null;     // the world touch: tap uses, hold breaks (Bedrock touch)
    this.layoutKey = '';
    // Only real touch events drive this overlay: mouse and keyboard clicks never show the mobile controls
    platform().on('touch', (e) => this.onTouch(e));
  }

  get gui() { return this.game.gui; }
  get shown() {
    const g = this.game;
    // Touch controls only exist while a finger is the current input: a controller or mouse hides them
    return g.input.lastControl === 'touch' && !!g.settings.touchscreen && g.inWorld && !g.hideGui && !g.screens.current;
  }

  // ---------------------------------------------------------------- layout

  build() {
    const gui = this.gui, W = gui.width, H = gui.height;
    const key = W + 'x' + H;
    if (key === this.layoutKey) return;
    this.layoutKey = key;
    const k = this.game.settings.keys;
    const pad = 2, gap = 2;
    const mini = 20;                        // the small square HUD buttons
    const big = Math.max(26, Math.min(34, Math.round(H * 0.11)));
    const mid = Math.max(19, Math.round(big * 0.78));
    // Bedrock's top row sits centred: emote, chat/commands, menu
    const rowW = mini * 3 + gap * 2;
    const rowX = Math.round(W / 2) - Math.round(rowW / 2);
    // The action cluster hugs the right edge: jump with sprint to its left and sneak below
    const jumpX = W - pad - big;
    const jumpY = Math.round(H * 0.55);
    const sneakY = jumpY + big + gap;
    this.buttons = [
      { id: 'emote', x: rowX, y: pad, w: mini, h: mini, tex: 'emote', code: k.chat, tap: true },
      { id: 'chat', x: rowX + mini + gap, y: pad, w: mini, h: mini, tex: 'chat', code: k.chat, tap: true },
      { id: 'menu', x: rowX + (mini + gap) * 2, y: pad, w: mini, h: mini, tex: 'menu', code: 'Escape', tap: true },
      { id: 'jump', x: jumpX, y: jumpY, w: big, h: big, tex: 'jump', code: k.jump },
      { id: 'sprint', x: jumpX - mid - gap, y: jumpY + Math.round((big - mid) / 2), w: mid, h: mid, tex: 'sprint', action: 'sprint' },
      { id: 'sneak', x: jumpX + Math.round((big - mid) / 2), y: sneakY, w: mid, h: mid, tex: 'sneak', code: k.sneak },
      // Bedrock's interact button (use/place, held like Java's right click) sits left of sneak
      { id: 'interact', x: jumpX - mid - gap, y: sneakY, w: mid, h: mid, tex: 'interact', code: k.use },
      // Bedrock has no pick block or perspective touch button by default; they live in the free top-left corner
      { id: 'pickblock', x: pad, y: pad, w: 18, h: 18, tex: 'pickblock', code: k.pickItem, tap: true },
      { id: 'perspective', x: pad, y: pad + 20, w: 18, h: 18, tex: 'perspective', code: k.perspective, tap: true },
      // The inventory button sits at the right end of the hotbar, like Bedrock's "..." slot
      { id: 'inventory', x: Math.round(W / 2) + 93, y: H - 22, w: 20, h: 22, label: '...', code: k.inventory, tap: true },
    ];
    const r = Math.max(26, Math.min(38, Math.round(H * 0.15)));
    this.stick.cx = pad + r + 2;
    this.stick.cy = H - pad - r - 2;
    this.stick.r = r;
    this.stick.nx = 0;
    this.stick.ny = 0;
  }

  _hits(b, x, y) { return x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h; }

  _button(x, y) {
    for (const b of this.buttons) if (this._hits(b, x, y)) return b;
    return null;
  }

  _stickZone(x, y) {
    const s = this.stick;
    return Math.hypot(x - s.cx, y - s.cy) <= s.r * 1.45;
  }

  // Vanilla hotbar: 9 slots, 20 GUI pixels wide, 2 pixels above the bottom edge
  _hotbarSlot(x, y) {
    const gui = this.gui, W = gui.width, H = gui.height;
    const left = Math.floor(W / 2) - 91;
    if (y < H - 24 || y > H - 2 || x < left || x >= left + 182) return -1;
    return Math.max(0, Math.min(8, Math.floor((x - left) / 20)));
  }

  // ---------------------------------------------------------------- input

  // Bedrock's touch screen has no attack button: tapping a mob hits it. The same goes for the
  // interact button, which becomes an attack while an entity is under the crosshair.
  _targetsEntity() {
    const t = this.game.interaction && this.game.interaction.target;
    return !!(t && t.type === 'entity');
  }

  _press(b) {
    const input = this.game.input, k = this.game.settings.keys;
    if (b.action === 'sprint') {
      this.sprintLatch = !this.sprintLatch;
      this.game.sound.playUi('gui.button.press', 1);
      return;
    }
    if (b.id === 'interact' && this._targetsEntity() && k.attack) {
      input.setVirtual(k.attack, true);
      this.release.push(k.attack);
      return;
    }
    input.setVirtual(b.code, true);
    if (b.tap) this.release.push(b.code);
  }

  _release(b) {
    if (b.action) return;
    this.game.input.setVirtual(b.code, false);
  }

  onTouch(e) {
    const g = this.game;
    // A real finger (touch events carry an id) makes touch the current input, so the menus take
    // Bedrock's chrome; mouse clicks leave the keyboard/mouse UI alone
    if (e.id >= 0 && e.type === 'start') g.input.noteControl('touch');
    if (e.id >= 0) {
      // Bedrock: the game enters touch mode when it receives a touch
      if (e.type === 'start' && !g.settings.touchscreen) {
        g.settings.touchscreen = true;
        g.input.touch = true;
        g.settings.save();
      }
    }
    const scale = this.gui.scale || 1;
    const x = e.x / scale, y = e.y / scale;
    if (g.screens.current) { this._screenTouch(e, x, y); return; }
    if (!g.inWorld) return;
    this.build();
    if (e.type === 'start') {
      const b = this._button(x, y);
      if (b) { this.held.set(e.id, b); this._press(b); return; }
      if (this._stickZone(x, y) && this.stick.id === null) {
        this.stick.id = e.id;
        this._stickTo(x, y);
        return;
      }
      const slot = this._hotbarSlot(x, y);
      if (slot >= 0) { g.selectSlot(slot); g.sound.playUi('gui.button.press', 1); return; }
      if (this.lookId === null) {
        this.lookId = e.id; this.lookX = e.x; this.lookY = e.y;
        // Bedrock touch: a tap uses/places, holding still breaks the block in the crosshair
        this.touchStart = { id: e.id, x, y, t: performance.now(), moved: false, mining: false };
      }
      return;
    }
    if (e.type === 'move') {
      if (this.held.has(e.id)) return;
      if (this.stick.id === e.id) { this._stickTo(x, y); return; }
      const h = this.touchStart;
      if (h && h.id === e.id && !h.moved && Math.hypot(x - h.x, y - h.y) > MOVE_CANCEL) h.moved = true;
      if (this.lookId === e.id) {
        const dx = e.x - this.lookX, dy = e.y - this.lookY;
        this.lookX = e.x; this.lookY = e.y;
        g.input.addLook(dx * LOOK_SCALE, dy * LOOK_SCALE);
      }
      return;
    }
    const b = this.held.get(e.id);
    if (b) { this.held.delete(e.id); this._release(b); }
    if (this.stick.id === e.id) { this.stick.id = null; this.stick.nx = 0; this.stick.ny = 0; }
    const h = this.touchStart;
    if (h && h.id === e.id) {
      this.touchStart = null;
      const k = g.settings.keys;
      if (h.mining) g.input.setVirtual(k.attack, false);
      else if (!h.moved && performance.now() - h.t < TAP_MS) {
        // Tapping a mob attacks it; tapping anything else uses or places (Bedrock touch)
        const code = this._targetsEntity() ? k.attack : k.use;
        g.input.setVirtual(code, true);
        g.input.setVirtual(code, false);
      }
    }
    if (this.lookId === e.id) this.lookId = null;
  }

  _stickTo(x, y) {
    const s = this.stick;
    let dx = (x - s.cx) / s.r, dy = (y - s.cy) / s.r;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    s.nx = dx; s.ny = dy;
  }

  // Menus: a touch is a mouse, so every existing screen keeps working unchanged. Dragging a finger over
  // a menu scrolls its lists, the way a finger scrolls Bedrock's menus.
  _screenTouch(e, x, y) {
    const input = this.game.input, scale = this.gui.scale || 1;
    input.rawX = x * scale;
    input.rawY = y * scale;
    if (e.type === 'move') {
      if (this.screenY === undefined) this.screenY = y;
      this.screenScroll = (this.screenScroll || 0) + (y - this.screenY);
      this.screenY = y;
      while (Math.abs(this.screenScroll) >= 12) {
        const dir = Math.sign(this.screenScroll);
        this.screenScroll -= dir * 12;
        this.game.screens.onWheel(-dir); // dragging up scrolls the list up
      }
      this.game.screens.onMove();
      return;
    }
    this.screenY = y;
    if (e.type === 'end') { this.screenScroll = 0; this.screenY = undefined; }
    this.game.screens.onMove();
    if (e.type === 'start') input.emit('mouse', { code: 'mouse0', button: 0, down: true, shift: false });
    else if (e.type === 'end') input.emit('mouse', { code: 'mouse0', button: 0, down: false, shift: false });
  }

  // ---------------------------------------------------------------- tick / render

  tick() {
    const g = this.game, input = g.input, k = g.settings.keys;
    // Touch play is only active while touch is the input in use: a keyboard or mouse click hands back
    input.touch = !!g.settings.touchscreen && input.lastControl === 'touch';
    // Menus follow the input the player used last: Bedrock chrome for touch and controller, 1.8.9 for keyboard/mouse
    setBedrockActive(input.lastControl === 'touch' || input.lastControl === 'pad');
    if (g.gui.width + 'x' + g.gui.height !== this.layoutKey) this.build();
    // one-shot buttons (chat, menu)
    if (this.release.length) { for (const code of this.release) input.setVirtual(code, false); this.release.length = 0; }
    if (!input.touch) { this._applyStick([]); this.touchStart = null; return; }
    const s = this.stick, forward = s.ny < -DEAD;
    // Bedrock: flick the stick forward twice to sprint; holding it forward never sprints
    if (forward && !this.forwardHeld) {
      const now = performance.now();
      if (now - this.forwardTap < FLICK_MS) this.sprinting = true;
      this.forwardTap = now;
    }
    this.forwardHeld = forward;
    if (!forward) this.sprinting = false;
    this._applyStick([
      [k.forward, forward], [k.back, s.ny > DEAD],
      [k.left, s.nx < -DEAD], [k.right, s.nx > DEAD],
      [k.sprint, forward && (this.sprintLatch || this.sprinting)],
    ]);
    // Bedrock touch: hold on the world to break the block under the crosshair
    const h = this.touchStart;
    if (h && (g.screens.current || !g.inWorld)) {
      this.touchStart = null;
      if (h.mining) input.setVirtual(k.attack, false);
    } else if (h && !h.moved && !h.mining && performance.now() - h.t > HOLD_MS) {
      h.mining = true;
      input.setVirtual(k.attack, true);
    }
  }

  // The stick presses its key codes, but releases only codes it pressed itself: a controller maps onto the
  // same codes and would otherwise have its movement cancelled every tick by the centred touch stick.
  _applyStick(pairs) {
    const input = this.game.input;
    for (const [code, down] of pairs) {
      if (!code) continue;
      if (down) { input.setVirtual(code, true); this.stickHeld.add(code); }
      else if (this.stickHeld.delete(code)) input.setVirtual(code, false);
    }
    for (const code of [...this.stickHeld]) {
      if (!pairs.some(([c]) => c === code)) { input.setVirtual(code, false); this.stickHeld.delete(code); }
    }
  }

  render(gui) {
    if (!this.shown) return;
    this.build();
    const tex = bedrockTextures(gui.device);
    const s = this.stick;
    if (tex.joystickBase) {
      // Base frame and knob are separate images, not the same picture drawn twice
      gui.quad(tex.joystickBase, s.cx - s.r, s.cy - s.r, s.cx + s.r, s.cy + s.r, 0, 0, 1, 1, WHITE);
      const kr = Math.round(s.r * 0.5);
      const kx = Math.round(s.cx + s.nx * s.r * 0.5), ky = Math.round(s.cy + s.ny * s.r * 0.5);
      const tint = s.id === null ? [1, 1, 1, 0.9] : WHITE;
      gui.quad(tex.joystickKnob, kx - kr, ky - kr, kx + kr, ky + kr, 0, 0, 1, 1, tint);
    }
    for (const b of this.buttons) {
      const pressed = [...this.held.values()].includes(b);
      const latched = b.action === 'sprint' && this.sprintLatch;
      const t = b.tex && tex[b.tex];
      if (t) {
        // The 80% opacity is baked into the textures (see bedrock-ui.js), so draw them untinted
        gui.quad(t, b.x, b.y, b.x + b.w, b.y + b.h, 0, 0, 1, 1, pressed || latched ? PRESSED : WHITE);
        continue;
      }
      // Texture-less buttons (the inventory slot) use Ore UI's own button plate
      bedrockPlate(gui, b.x, b.y, b.w, b.h, pressed);
      gui.textCentered(b.label || '', b.x + b.w / 2, b.y + (b.h - 8) / 2, 0xffffff, true);
    }
  }
}
