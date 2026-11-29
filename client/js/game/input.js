// Keyboard/mouse input on top of the platform events. Codes: KeyboardEvent.code names or 'mouseN'.
import {FunctionKeyChords} from './function-keys.js';
import { platform } from '../platform/platform.js';

export class Input {
  constructor(settings) {
    const P = platform();
    this.settings = settings;
    this.functionKeys = new FunctionKeyChords();
    this.down = new Set();
    this.heldKeys = new Set(); // Physical keys survive pointer unlock; gameplay bindings are reset.
    this.toggled = {};
    this.pressed = []; // queued presses for the next tick: codes
    this.dx = 0;
    this.dy = 0;
    this.wheel = 0;
    this.locked = false;
    this.justLocked = false;
    this.mouseX = 0; // GUI coords set by game
    this.mouseY = 0;
    this.rawX = 0;
    this.rawY = 0;
    this.listeners = { key: [], char: [], mouse: [], wheel: [], move: [], lock: [], control: [] };
    this.virtual = new Set();   // codes held by the touch controls or a controller
    this.realDown = new Set();  // codes the keyboard/mouse itself holds (a virtual release keeps them)
    this.touch = false;         // gameplay input without pointer lock (touch screen)
    this.pad = false;           // a controller is connected and driving gameplay
    // Which input the player used last ('kbm' | 'touch' | 'pad'). The menus follow it: Bedrock chrome
    // for touch and controller, stock 1.8.9 otherwise. Every launch starts on keyboard/mouse; only an
    // actual touch or controller input swaps it for the rest of the session.
    this.lastControl = 'kbm';
    this.lastTouchAt = -1e9;
    P.on('keydown', () => this.noteControl('kbm'));
    // Browsers can send a compatibility mousedown right after a tap; that must not undo touch mode
    P.on('mousedown', () => { if (platform().now() - this.lastTouchAt > 700) this.noteControl('kbm'); });
    P.on('wheel', () => this.noteControl('kbm'));
    P.on('touch', () => { this.lastTouchAt = platform().now(); });

    P.on('pointerlock', (locked) => {
      this.locked = locked;
      if (locked) { this.justLocked = true; this.dx = 0; this.dy = 0; } else {this.down.clear();this.toggled={};}
      this.emit('lock', locked);
    });
    P.on('mousemove', (e) => {
      this.rawX = e.x; this.rawY = e.y;
      if (this.locked) {
        if (this.justLocked) this.justLocked = false; // first delta after locking can be a warp
        else {
          // Guard against recenter / boundary delta spikes
          this.dx += Math.abs(e.dx) > 300 ? 0 : e.dx;
          this.dy += Math.abs(e.dy) > 300 ? 0 : e.dy;
        }
      }
      this.emit('move', e);
    });
    P.on('mousedown', (e) => {
      const code = 'mouse' + e.button;
      this.rawX = e.x; this.rawY = e.y;
      this.realDown.add(code);
      if (this.locked) { this.down.add(code); this.pressed.push(code); }
      if (this.locked) { this.togglePress(code); this.down.add(code); this.pressed.push(code); }
      this.emit('mouse', { code, button: e.button, down: true, shift: e.shift });
    });
    P.on('mouseup', (e) => {
      const code = 'mouse' + e.button;
      this.realDown.delete(code);
      this.down.delete(code);
      this.emit('mouse', { code, button: e.button, down: false, shift: e.shift });
    });
    P.on('wheel', (d) => {
      d=(this.settings.discreteMouseScroll?Math.sign(d):d)*(this.settings.mouseWheelSensitivity??1);
      this.emit('wheel', d);
      if (this.locked){if(Math.sign(d)!==Math.sign(this.wheelCarry||0))this.wheelCarry=0;this.wheelCarry=(this.wheelCarry||0)+d;const steps=Math.trunc(this.wheelCarry);this.wheel+=steps;this.wheelCarry-=steps;}
    });
    P.on('keydown', (e) => {
      this.realDown.add(e.code);
      this.heldKeys.add(e.code);
      for(const key of this.functionKeys.keyDown(e,this.settings.functionKeyChords!==false&&this.locked&&!this.down.has('F3'))){
        this.heldKeys.add(key.code);
        if(!key.repeat){if(this.locked)this.togglePress?.(key.code);this.down.add(key.code);this.pressed.push(key.code);}
        this.emit('key',{...key,down:true});
      }
    });
    P.on('char', (text) => {
      // A key that opened a screen (e.g. T for chat) must not also type into it
      if (this.suppressNextChar) { this.suppressNextChar = false; if (text.length === 1) return; }
      const allowed=[...text].filter(ch=>ch>=' '||ch==='\n'||ch==='\r'||ch==='\t').join('');
      if(allowed)this.emit('char',allowed);
    });
    P.on('keyup', (e) => {
      this.realDown.delete(e.code);
      this.heldKeys.delete(e.code);
      for(const key of this.functionKeys.keyUp(e)){
        if(key.code!==e.code&&key.code==='KeyF')continue;
        if(key.chordReplay){this.pressed.push(key.code);this.emit('key',{...key,down:true});continue;}
        this.heldKeys.delete(key.code);this.down.delete(key.code);this.emit('key',{...key,down:false});
      }
    });
    P.on('blur', () => {this.virtual.clear();this.realDown.clear();this.heldKeys.clear();this.down.clear();this.toggled={};this.functionKeys.reset();});
  }

  // Switching input device swaps the UI back to the style of whichever one is in use
  noteControl(type) {
    if (this.lastControl === type) return;
    this.lastControl = type;
    this.settings.lastControl = type;
    this.settings.save?.();
    this.emit('control', type);
  }

  on(ev, fn) { this.listeners[ev].push(fn); }
  emit(ev, a) { const list = this.listeners[ev]; if (!list) return; for (const fn of list) fn(a); }

  togglePress(code){
    for(const [bind,field] of [['sneak','toggleCrouch'],['sprint','toggleSprint']]){
      if(this.settings[field]&&this.settings.keys[bind]===code)this.toggled[bind]=!this.toggled[bind];
    }
  }

  isKeyHeld(code) { return this.heldKeys.has(code); }

  // Gameplay input is active with a locked pointer, or with the touch controls on (no pointer lock there)
  get active() { return this.locked || this.touch || this.pad; }

  // Touch/controller press of a bound key code. Idempotent, and a virtual release never clears a
  // code the real keyboard or mouse is still holding.
  setVirtual(code, down) {
    if (!code) return false;
    if (down) {
      if (this.virtual.has(code)) return true;
      this.virtual.add(code);
      this.heldKeys.add(code); this.down.add(code); this.pressed.push(code);
      if (!code.startsWith('mouse')) this.emit('key', { code, key: '', down: true, virtual: true });
      return true;
    }
    if (!this.virtual.delete(code)) return false;
    if (!this.realDown.has(code)) { this.heldKeys.delete(code); this.down.delete(code); }
    if (!code.startsWith('mouse')) this.emit('key', { code, key: '', down: false, virtual: true });
    return true;
  }

  clearVirtual() { for (const code of [...this.virtual]) this.setVirtual(code, false); }

  // Extra look movement (touch drag, controller stick); the frame loop consumes it like mouse motion
  addLook(dx, dy) { this.dx += dx; this.dy += dy; }

  isDown(bind) {
    const field=bind==='sneak'?'toggleCrouch':bind==='sprint'?'toggleSprint':null;
    if(field&&this.settings[field])return !!this.toggled[bind];
    if(field)delete this.toggled[bind];
    const code = this.settings.keys[bind];
    return !!code && this.down.has(code);
  }

  consumePresses() {
    const p = this.pressed;
    this.pressed = [];
    return p;
  }

  // Ends touch/controller input when the setting is switched off
  endVirtual() { this.touch = false; this.clearVirtual(); }

  isBind(bind, code) { return this.settings.keys[bind] === code; }

  lock() { if (!this.locked) platform().lockPointer(); }
  unlock() { platform().unlockPointer(); }

  takeMouseDelta() {
    const r = [this.dx, this.dy];
    this.dx = 0; this.dy = 0;
    return r;
  }
}
