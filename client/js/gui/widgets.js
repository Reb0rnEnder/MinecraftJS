import {VANILLA_UI} from './vanilla-layout.js';
// GUI widgets: Button, TextField, Slider (vanilla look & behaviour)
import { platform } from '../platform/platform.js';
import { bedrockActive, bedrockButton, bedrockSlider, bedrockField } from './bedrock-gui.js';
import { stampWidget } from './focus-navigation.js';

export class Button {
  constructor(id, x, y, w, h, label, onClick) {
    // GuiButton coordinates are ints in vanilla; fractional ones put quad edges between pixels and
    // bleed neighbouring rows of widgets.png into the button
    this.id = id; this.x = Math.floor(x); this.y = Math.floor(y); this.w = w; this.h = h;
    this.label = label; this.onClick = onClick;
    this.enabled = true; this.visible = true;
    stampWidget(this);
  }
  hovered(mx, my) { return mx >= this.x && my >= this.y && mx < this.x + this.w && my < this.y + this.h; }
  render(gui, mx, my) {
    if (!this.visible) return;
    gui.narrator?.widget(this,this.hovered(mx,my),typeof this.label==='function'?this.label():this.label);
    if (bedrockActive()) return bedrockButton(gui, this, mx, my);
    gui.button(this.x, this.y, this.w, this.h, typeof this.label === 'function' ? this.label() : this.label, this.enabled && (this.focused||this.hovered(mx, my)), this.enabled);
  }
  mouseDown(mx, my, game) {
    if (this.visible && this.enabled && this.hovered(mx, my)) {
      // Short pressed state, so the Bedrock button shows its pressed art on touch and controller taps
      this.pressed = true;
      setTimeout(() => { this.pressed = false; }, 110);
      game.sound.playUi('ui.button.click', 1);
      if (this.onClick) this.onClick(this);
      return true;
    }
    return false;
  }
  key(e,game) {
    if(this.enabled&&this.visible&&['Enter','NumpadEnter','Space'].includes(e.code)){game.sound.playUi('ui.button.click',1);this.onClick?.(this);return true;}
    return false;
  }
}

export class Slider extends Button {
  constructor(id, x, y, w, h, labelFn, value, onChange) {
    super(id, x, y, w, h, '', null);
    this.labelFn = labelFn; this.value = value; this.onChange = onChange; this.dragging = false;
  }
  render(gui, mx, my) {
    if (!this.visible) return;
    gui.narrator?.widget(this,this.hovered(mx,my),this.labelFn(this.value),'slider');
    if (bedrockActive()) return bedrockSlider(gui, this, mx, my);
    if (this.dragging) this._set(mx);
    gui.blit('gui/widgets.png', this.x, this.y, 0, 46, this.w / 2, this.h);
    gui.blit('gui/widgets.png', this.x + this.w / 2, this.y, 200 - this.w / 2, 46, this.w / 2, this.h);
    const kx = this.x + Math.floor(this.value * (this.w - 8));
    gui.blit('gui/widgets.png', kx, this.y, 0, 66, 4, 20);
    gui.blit('gui/widgets.png', kx + 4, this.y, 196, 66, 4, 20);
    gui.textCentered(this.labelFn(this.value), this.x + this.w / 2, this.y + (this.h - 8) / 2, !this.enabled?0xa0a0a0:(this.focused||this.hovered(mx,my))?VANILLA_UI.buttonText.hover:VANILLA_UI.buttonText.normal);
  }
  key(e,game) {
    if(this.enabled&&this.visible&&['ArrowLeft','ArrowRight'].includes(e.code)){
      const value=Math.max(0,Math.min(1,this.value+(e.code==='ArrowRight'?1:-1)/(this.w-8)));
      if(value!==this.value){this.value=value;this.onChange(value);}
      return true;
    }
    return false;
  }
  _set(mx) {
    let v = (mx - (this.x + 4)) / (this.w - 8);
    v = Math.min(1, Math.max(0, v));
    if (v !== this.value) { this.value = v; this.onChange(v); }
  }
  mouseDown(mx, my, game) {
    if (this.visible && this.enabled && this.hovered(mx, my)) {
      this.dragging = true;
      this._set(mx);
      game.sound.playUi('ui.button.click', 1);
      return true;
    }
    return false;
  }
  mouseUp() { this.dragging = false; }
}

export class TextField {
  constructor(x, y, w, h, opts = {}) {
    this.x = Math.floor(x); this.y = Math.floor(y); this.w = w; this.h = h;
    this.text = opts.text || '';
    this.maxLength = opts.maxLength || 32;
    this._focused = false;
    this.cursor = this.text.length;
    this.selEnd = this.cursor;
    this.scroll = 0;
    this.drawBackground = opts.background !== false;
    this.enabled = true;
    this.textColor = 0xe0e0e0;
    this.cursorCounter = 0;
    this.filter = opts.filter || null;
    this.onEnter = opts.onEnter || null;
    this.onChange = opts.onChange || null;
    this.validate = opts.validate || null;
    if (opts.canLoseFocus === false) this.canLoseFocus = false;
    stampWidget(this);
    this.focused = !!opts.focused;
  }

  // Taking focus hands typing to the device's keyboard when Touchscreen Mode or a controller is in use
  get focused() { return this._focused; }
  set focused(v) {
    v = !!v;
    if (v === this._focused) return;
    this._focused = v;
    if (v) this.openSoftKeyboard(); else this.closeSoftKeyboard();
  }

  openSoftKeyboard() {
    const p = platform();
    if (!p.openKeyboard) return;
    this.softOpen = p.openKeyboard(this.text, {
      input: (v) => this.setTextFromKeyboard(v),
      done: () => { p.closeKeyboard(); this.emitKey('Enter'); },
      cancel: () => { p.closeKeyboard(); this.emitKey('Escape'); },
      blur: () => { this.softOpen = false; },
    });
  }

  closeSoftKeyboard() {
    this.softOpen = false;
    const p = platform();
    if (p.closeKeyboard) p.closeKeyboard();
  }

  // Enter/Escape from the on-screen keyboard go through the normal screen key path
  emitKey(code) {
    const p = platform();
    const e = { code, key: code, repeat: false, ctrl: false, shift: false, alt: false };
    p.emit('keydown', e);
    p.emit('keyup', { code, key: code });
  }

  // The textbox carries the whole value, so edits and deletions arrive as one string
  setTextFromKeyboard(v) {
    let s = '';
    for (const ch of String(v)) if (ch >= ' ' && ch !== '\u007f' && ch !== '§') s += ch;
    if (this.filter) s = [...s].filter(this.filter).join('');
    s = s.slice(0, this.maxLength);
    if (s === this.text) return;
    this.text = s;
    this.cursor = this.selEnd = s.length;
    this.scroll = 0;
    if (this.onChange) this.onChange(s);
  }

  setText(t) {
    this.text = t.slice(0, this.maxLength);
    this.cursor = this.selEnd = this.text.length;
    if (this.onChange) this.onChange(this.text);
  }

  tick() { this.cursorCounter++; }

  selection() { return [Math.min(this.cursor, this.selEnd), Math.max(this.cursor, this.selEnd)]; }

  insert(str) {
    let s = '';
    for (const ch of str) if (ch >= ' ' && ch !== '\u007f' && ch !== '§') s += ch;
    if (this.filter) s = [...s].filter(this.filter).join('');
    const [a, b] = this.selection();
    const room = this.maxLength - this.text.length + (b - a);
    s = s.slice(0, Math.max(0, room));
    const next = this.text.slice(0, a) + s + this.text.slice(b);
    if(this.validate&&!this.validate(next))return;
    this.text = next;
    this.cursor = this.selEnd = a + s.length;
    if (this.onChange) this.onChange(this.text);
  }

  deleteChars(n) {
    if (!this.text.length) return;
    const [a, b] = this.selection();
    if (a !== b) { this.insert(''); return; }
    const from = n < 0 ? Math.max(0, this.cursor + n) : this.cursor;
    const to = n < 0 ? this.cursor : Math.min(this.text.length, this.cursor + n);
    this.text = this.text.slice(0, from) + this.text.slice(to);
    this.cursor = this.selEnd = from;
    if (this.onChange) this.onChange(this.text);
  }

  wordBoundary(dir) {
    let i = this.cursor;
    if (dir < 0) {
      while (i > 0 && this.text[i - 1] === ' ') i--;
      while (i > 0 && this.text[i - 1] !== ' ') i--;
    } else {
      while (i < this.text.length && this.text[i] === ' ') i++;
      while (i < this.text.length && this.text[i] !== ' ') i++;
    }
    return i;
  }

  key(e) {
    if (!this.focused) return false;
    const shift = e.shift;
    const move = (pos) => { this.cursor = pos; if (!shift) this.selEnd = pos; };
    if (e.ctrl && e.code === 'KeyA') { this.cursor = this.text.length; this.selEnd = 0; return true; }
    if (e.ctrl && e.code === 'KeyC') { const [a, b] = this.selection(); platform().setClipboard(this.text.slice(a, b)); return true; }
    if (e.ctrl && e.code === 'KeyX') { const [a, b] = this.selection(); platform().setClipboard(this.text.slice(a, b)); if(this.enabled)this.insert(''); return true; }
    if (e.ctrl && e.code === 'KeyV') { return true; } // handled by paste event -> char
    switch (e.code) {
      case 'Backspace': if(!this.enabled)return true; if (e.ctrl) this.deleteChars(this.wordBoundary(-1) - this.cursor); else this.deleteChars(-1); return true;
      case 'Delete': if(!this.enabled)return true; if (e.ctrl) this.deleteChars(this.wordBoundary(1) - this.cursor); else this.deleteChars(1); return true;
      case 'Home': move(0); return true;
      case 'End': move(this.text.length); return true;
      case 'ArrowLeft': move(e.ctrl ? this.wordBoundary(-1) : Math.max(0, this.cursor - 1)); return true;
      case 'ArrowRight': move(e.ctrl ? this.wordBoundary(1) : Math.min(this.text.length, this.cursor + 1)); return true;
      case 'Enter': case 'NumpadEnter': if (this.onEnter) this.onEnter(this.text); return true;
      default: return false;
    }
  }

  char(c) {
    if (!this.focused || !this.enabled) return false;
    this.insert(c);
    return true;
  }

  mouseDown(mx, my, gui) {
    const inside = this.click(mx, my, gui);
    if (inside || this.canLoseFocus !== false) this.focused = inside;
    // Tapping a field that is already focused raises the keyboard again
    if (inside && this.softOpen) this.openSoftKeyboard();
    return inside;
  }

  // EditBox.mouseClicked / onClick: inside the box moves the cursor; focus is the screen's decision
  click(mx, my, gui) {
    const inside = this.enabled !== false && mx >= this.x && mx < this.x + this.w && my >= this.y && my < this.y + this.h;
    if (inside) {
      let rel = mx - this.x - (this.drawBackground ? 4 : 0);
      const visible = this.text.slice(this.scroll);
      const t = gui.font.trimToWidth(visible, rel);
      this.cursor = this.selEnd = this.scroll + t.length;
    }
    return inside;
  }

  // EditBox.renderWidget: a white (focused) or 0xffa0a0a0 border round black, text split at the cursor (shadowed), a bar cursor inside the text or
  // "_" past its end, the hint while empty and unfocused, and the selection drawn with OR_REVERSE blue
  render(gui) {
    if (this.visible === false) return;
    if (this.drawBackground) {
      // Bedrock draws its text boxes as dark rounded plates
      if (bedrockActive()) bedrockField(gui, this);
      else {
        gui.rect(this.x - 1, this.y - 1, this.x + this.w + 1, this.y + this.h + 1, this.focused ? 0xffffffff : 0xffa0a0a0);
        gui.rect(this.x, this.y, this.x + this.w, this.y + this.h, 0xff000000);
      }
    }
    const innerW = this.drawBackground ? this.w - 8 : this.w;
    if (this.cursor < this.scroll) this.scroll = this.cursor;
    while (gui.font.width(this.text.slice(this.scroll, this.cursor)) > innerW && this.scroll < this.cursor) this.scroll++;
    const visible = gui.font.trimToWidth(this.text.slice(this.scroll), innerW);
    const color = this.enabled !== false ? this.textColor : (this.textColorUneditable ?? 0x707070);
    const cpos = this.cursor - this.scroll, inView = cpos >= 0 && cpos <= visible.length;
    const blink = this.focused && Math.floor(this.cursorCounter / 6) % 2 === 0 && inView;
    const tx = this.drawBackground ? this.x + 4 : this.x;
    const ty = this.drawBackground ? this.y + Math.trunc((this.h - 8) / 2) : this.y;
    const fmt = (str, offset) => (this.formatter ? this.formatter(str, offset) : str);
    let end = tx;
    if (visible) {
      const before = inView ? visible.slice(0, cpos) : visible;
      gui.text(fmt(before, this.scroll), tx, ty, color, true);
      end = tx + gui.font.width(before) + 1; // Font.drawInBatch returns the next x, one past a shadow
    }
    const bar = this.cursor < this.text.length || this.text.length >= this.maxLength;
    let cx = end;
    if (!inView) cx = cpos > 0 ? tx + this.w : tx;
    else if (bar) { cx--; end--; }
    if (visible && inView && cpos < visible.length) gui.text(fmt(visible.slice(cpos), this.cursor), end, ty, color, true);
    if (this.hint && !visible && !this.focused) gui.text(this.hint, end, ty, color, true);
    if (blink) {
      if (bar) gui.rect(cx, ty - 1, cx + 1, ty + 1 + 9, 0xffd0d0d0);
      else gui.text('_', cx, ty, color, true);
    }
    const hl = Math.max(0, Math.min(this.selEnd - this.scroll, visible.length));
    if (hl !== cpos) {
      let x0 = cx, x1 = tx + gui.font.width(visible.slice(0, hl)) - 1, y0 = ty - 1, y1 = ty + 1 + 9;
      if (x0 < x1) [x0, x1] = [x1, x0];
      x1 = Math.min(x1, this.x + this.w); x0 = Math.min(x0, this.x + this.w);
      // RenderType.guiTextHighlight: 0xff0000ff with LogicOp.OR_REVERSE = (~r, ~g, 255): invert, then saturate blue
      gui.setBlend('invert'); gui.rect(x1, y0, x0, y1, 0xffffffff);
      gui.setBlend('add'); gui.rect(x1, y0, x0, y1, 0xff0000ff);
      gui.setBlend('alpha');
    }
  }
}
