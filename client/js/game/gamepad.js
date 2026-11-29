// Controller support (Gamepad API), following Bedrock Edition's default controller layout:
// left stick move, right stick look, A jump, B sneak, X craft, Y inventory, LT use, RT attack,
// LB/RB cycle the hotbar, D-pad up perspective, down drop, right chat, View player list, Menu pause,
// left stick click sprint, and two forward flicks on the left stick also start a sprint.
// Sticks and buttons are translated into the settings' key bindings, so rebinding a key also rebinds
// the controller's action; while a screen is open the controller drives a virtual cursor.

import { bedrockCursor } from '../gui/bedrock-gui.js';

const DEAD = 0.32;
const LOOK = 9;          // canvas pixels of look per frame at full stick deflection
const CURSOR = 5;        // GUI pixels the cursor moves per frame at full deflection
const FLICK_MS = 320;    // Bedrock: two forward flicks within this window start a sprint

export class GamepadControls {
  constructor(game) {
    this.game = game;
    this.prev = [];
    this.cursor = { x: null, y: null };
    this.last = null;
    this.sprinting = false;
    this.forwardHeld = false;
    this.forwardTap = -1e9;
  }

  pad() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    let pads;
    try { pads = navigator.getGamepads(); } catch (e) { return null; }
    for (const p of pads) if (p && p.connected && p.buttons && p.axes) return p;
    return null;
  }

  down(pad, i) { const b = pad.buttons[i]; return !!b && (b.pressed || b.value > 0.5); }

  // Any real controller activity: a button held or a stick pushed past the idle drift
  wasUsed(pad) {
    for (const b of pad.buttons) if (b && (b.pressed || b.value > 0.2)) return true;
    for (const a of pad.axes) if (Math.abs(a || 0) > 0.2) return true;
    return false;
  }

  pressed(pad, i) {
    const now = this.down(pad, i);
    const was = !!this.prev[i];
    this.prev[i] = now;
    return now && !was;
  }

  tap(code) {
    if (!code) return;
    const input = this.game.input;
    input.setVirtual(code, true);
    input.setVirtual(code, false);
  }

  // Holds that only make sense while playing (released when a screen opens or the pad goes away)
  releasePlay() {
    const input = this.game.input, k = this.game.settings.keys;
    this.sprinting = false;
    for (const bind of ['forward', 'back', 'left', 'right', 'jump', 'sneak', 'sprint', 'use', 'attack']) {
      if (k[bind]) input.setVirtual(k[bind], false);
    }
  }

  release() {
    this.releasePlay();
    this.prev = [];
    this.last = null;
    this.sprinting = false;
    this.forwardHeld = false;
  }

  // Called once per rendered frame (before the mouse look is applied)
  tick() {
    const g = this.game, input = g.input;
    if (g.settings.gamepad === false) { input.pad = false; this.release(); return; }
    const pad = this.pad();
    if (!pad) { input.pad = false; this.release(); return; }
    // Touching the controller makes it the current input, so the menus switch to Bedrock chrome. A pad
    // that is merely plugged in never counts: keyboard and mouse play stays exactly as it was.
    if (this.wasUsed(pad)) input.noteControl('pad');
    input.pad = input.lastControl === 'pad';
    if (g.screens.current) this.screenMode(pad);
    else if (g.inWorld) this.playMode(pad);
    else this.releasePlay();
    this.last = pad;
  }

  playMode(pad) {
    const g = this.game, input = g.input, k = g.settings.keys;
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    const forward = ay < -DEAD;
    input.setVirtual(k.forward, forward);
    input.setVirtual(k.back, ay > DEAD);
    input.setVirtual(k.left, ax < -DEAD);
    input.setVirtual(k.right, ax > DEAD);
    // Bedrock: sprint starts from a forward flick or the left stick click (L3). Holding the stick
    // forward on its own never sprints.
    if (forward && !this.forwardHeld) {
      const now = performance.now();
      if (now - this.forwardTap < FLICK_MS) this.sprinting = true;
      this.forwardTap = now;
    }
    this.forwardHeld = forward;
    if (this.pressed(pad, 10)) this.sprinting = true; // L3
    if (!forward) this.sprinting = false;
    input.setVirtual(k.sprint, this.sprinting && forward);
    // Bedrock layout: A jump, B sneak, LT use, RT attack
    input.setVirtual(k.jump, this.down(pad, 0));
    input.setVirtual(k.sneak, this.down(pad, 1));
    input.setVirtual(k.use, this.down(pad, 6));
    input.setVirtual(k.attack, this.down(pad, 7));
    // Right stick looks around
    const rx = pad.axes[2] || 0, ry = pad.axes[3] || 0;
    if (Math.abs(rx) > 0.12 || Math.abs(ry) > 0.12) input.addLook(rx * LOOK, ry * LOOK);
    // Bedrock taps: X craft, Y inventory, View player list, D-pad up perspective, down drop, right chat
    if (this.pressed(pad, 2)) this.tap(k.inventory);    // X: crafting lives in the inventory screen
    if (this.pressed(pad, 3)) this.tap(k.inventory);    // Y
    if (this.pressed(pad, 8)) this.tap(k.playerlist);  // View
    if (this.pressed(pad, 12)) this.tap(k.perspective); // D-pad up
    if (this.pressed(pad, 13)) this.tap(k.drop);       // D-pad down
    if (this.pressed(pad, 15)) this.tap(k.chat);       // D-pad right
    if (this.pressed(pad, 14)) this.tap(k.chat);       // D-pad left: Bedrock's emote menu; chat is the nearest
    if (this.pressed(pad, 11)) this.tap(k.pickItem);   // R3: Bedrock's pick block
    if (this.pressed(pad, 9)) this.tap('Escape');      // Menu -> pause menu
    // Bumpers cycle the hotbar
    if (this.pressed(pad, 4)) g.selectSlot((g.heldSlot + 8) % 9);
    if (this.pressed(pad, 5)) g.selectSlot((g.heldSlot + 1) % 9);
  }

  screenMode(pad) {
    const g = this.game, input = g.input, gui = g.gui;
    this.releasePlay(); // never keep walking behind an open menu
    if (this.cursor.x === null) { this.cursor.x = gui.width / 2; this.cursor.y = gui.height / 2; }
    const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
    let mx = Math.abs(ax) > 0.15 ? ax : 0, my = Math.abs(ay) > 0.15 ? ay : 0;
    if (this.down(pad, 14)) mx = -1;
    if (this.down(pad, 15)) mx = 1;
    if (this.down(pad, 12)) my = -1;
    if (this.down(pad, 13)) my = 1;
    const speed = CURSOR * (this.down(pad, 10) ? 2.5 : 1);
    this.cursor.x = Math.max(1, Math.min(gui.width - 1, this.cursor.x + mx * speed));
    this.cursor.y = Math.max(1, Math.min(gui.height - 1, this.cursor.y + my * speed));
    // Right stick scrolls the lists, like Bedrock's menus; the left stick and D-pad move the cursor
    const sy = pad.axes[3] || 0;
    if (Math.abs(sy) > 0.55) {
      const now = performance.now();
      if (now - (this.scrollAt || 0) > 120) { this.scrollAt = now; g.screens.onWheel(Math.sign(sy)); }
    }
    const scale = gui.scale || 1;
    input.rawX = this.cursor.x * scale;
    input.rawY = this.cursor.y * scale;
    g.screens.onMove();
    if (this.pressed(pad, 0)) { // A clicks
      input.emit('mouse', { code: 'mouse0', button: 0, down: true, shift: false });
      input.emit('mouse', { code: 'mouse0', button: 0, down: false, shift: false });
    }
    if (this.pressed(pad, 1) || this.pressed(pad, 9)) this.tap('Escape'); // B / Start back
    if (this.pressed(pad, 3)) this.tap('Tab'); // Y: next field
  }

  // Virtual cursor, drawn over the screen it is clicking
  render(gui) {
    // The cursor belongs to the controller: it is not drawn for touch or keyboard and mouse
    if (!this.last || this.game.input.lastControl !== 'pad' || !this.game.screens.current || this.cursor.x === null) return;
    bedrockCursor(gui, Math.round(this.cursor.x), Math.round(this.cursor.y));
  }
}
