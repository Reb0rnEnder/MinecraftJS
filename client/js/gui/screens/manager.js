import { navigate, changeFocus, clearFocus, setInitialFocus, inputTypeForKey, children, INPUT, setLastInputType } from '../focus-navigation.js';
// Screen stack (GuiScreen equivalent): routes input and rendering to the active screen.
import { platform } from '../../platform/platform.js';
import { bedrockPlate } from '../bedrock-gui.js';

const CLOSE_SIZE = 22; // touch close button, in GUI pixels (a 44 px tap target at GUI scale 2)

export class Screen {
  constructor(game) {
    this.game = game;
    this.buttons = [];
    this.fields = [];
    this.allowsMovement = false;
    this.pausesGame = false;
    this.background = 'world';
    this.touchClosable = true; // an in-game touch menu gets the top-right close button
  }
  get gui() { return this.game.gui; }
  get width() { return this.game.gui.width; }
  get height() { return this.game.gui.height; }
  init() {}
  // Screen.rebuildWidgets
  onResize() { clearFocus(this); this.buttons = []; this.fields = []; this.init(); setInitialFocus(this); }
  tick() { for (const f of this.fields) f.tick(); }
  render(gui, mx, my, partial) {
    if (this.background === 'world') gui.worldBackground();
    else if (this.background === 'dirt') gui.dirtBackground();
    this.renderContent(gui, mx, my, partial);
    for (const b of this.buttons) b.render(gui, mx, my);
    for (const f of this.fields) f.render(gui);
  }
  renderContent() {}
  // ContainerEventHandler.mouseClicked: the first child that takes a left click becomes the focused one
  mouseDown(mx, my, button) {
    setLastInputType(INPUT.MOUSE);
    if (button !== 0) return false;
    for (const w of children(this)) {
      if (w === this.list) continue;
      const hit = this.fields.includes(w) ? w.click(mx, my, this.gui) : w.mouseDown(mx, my, this.game);
      if (hit) { changeFocus(this, w); return true; }
    }
    return false;
  }
  mouseUp(mx, my, button) { for (const b of this.buttons) if (b.mouseUp) b.mouseUp(); }
  mouseMove() {}
  // Screen.keyPressed: Escape closes first, then the focused widget, then Tab / arrow focus navigation
  key(e) {
    setLastInputType(inputTypeForKey(e.code));
    if (e.code === 'Escape' && this.shouldCloseOnEsc()) { this.close(); return true; }
    for (const f of this.fields) if (f.key(e)) return true;
    if(this.focusedWidget&&!this.fields.includes(this.focusedWidget)&&this.focusedWidget.key?.(e,this.game))return true;
    return navigate(this, e);
  }
  shouldCloseOnEsc() { return true; }
  keyUp() {}
  char(c) { for (const f of this.fields) if (f.char(c)) return true; return false; }
  wheel() {}
  close() { this.game.screens.close(); }
  onClose() {}
}

// Screen.children() in add order for narration (widgets are stamped when constructed)
const narrationChildren=(s)=>{const all=[...(s.fields||[]),...(s.buttons||[])];return all.map((w,i)=>[w,i]).sort((a,b)=>(a[0].focusOrder??Infinity)-(b[0].focusOrder??Infinity)||a[1]-b[1]).map(p=>p[0]);};

export class ScreenManager {
  constructor(game) {
    this.game = game;
    this.current = null;
    this.ignoreUnlock = false;
    this.lastSize = '';
  }

  open(screen) {
    const g = this.game;
    platform().closeKeyboard?.();
    if (this.current) this.current.onClose();
    this.current = screen;
    if (screen) {
      screen.buttons = []; screen.fields = [];
      screen.init();
      setInitialFocus(screen);
      if (g.input.locked) { this.ignoreUnlock = true; g.input.unlock(); }
    } else if (g.inWorld) {
      g.input.lock();
    }
  }

  close() {
    const g = this.game;
    platform().closeKeyboard?.();
    if (this.current) this.current.onClose();
    this.current = null;
    if (g.inWorld && !g.input.touch && !g.input.pad) g.input.lock();
    else if (!g.inWorld) this.openMainMenu();
  }

  closeContainer() {
    if (this.current && this.current.isContainer) {
      this.current.onClose();
      this.current = null;
      if (this.game.inWorld) this.game.input.lock();
    }
  }

  openMainMenu(reason) {
    // Lazily imported to avoid circular deps
    import('./menus.js').then((m) => this.open(new m.TitleScreen(this.game, reason)));
  }

  _mouse() {
    const g = this.game.gui;
    const inp = this.game.input;
    return [inp.rawX / g.scale, inp.rawY / g.scale];
  }

  tick() { if (this.current) this.current.tick(); }

  // Touch players have no Escape key, so in-game menus get a close button in the corner
  get closeShown() {
    const g = this.game;
    return !!this.current && g.inWorld && this.current.touchClosable !== false && g.input.lastControl === 'touch';
  }

  closeRect() { const w = this.game.gui.width; return { x: w - CLOSE_SIZE - 2, y: 2, w: CLOSE_SIZE, h: CLOSE_SIZE }; }

  _hitClose(mx, my) {
    const r = this.closeRect();
    return mx >= r.x && my >= r.y && mx < r.x + r.w && my < r.y + r.h;
  }

  // Escape's own path through the screen, so every menu reacts exactly as it does to the key
  _touchClose() {
    this.closePressedUntil = platform().now() + 120;
    this.current?.key({ code: 'Escape', key: 'Escape', repeat: false, ctrl: false, shift: false, alt: false });
  }

  _renderClose(gui) {
    if (!this.closeShown) return;
    const r = this.closeRect();
    bedrockPlate(gui, r.x, r.y, r.w, r.h, platform().now() < (this.closePressedUntil || 0));
    const c = 0xffffffff, x0 = r.x + 7, y0 = r.y + 7, n = 8;
    for (let i = 0; i < n; i++) {
      gui.rect(x0 + i, y0 + i, x0 + i + 1, y0 + i + 1, c);
      gui.rect(x0 + (n - 1 - i), y0 + i, x0 + (n - i), y0 + i + 1, c);
    }
  }

  render(gui, partial) {
    const s = this.current;
    if (!s) return;
    const size = gui.width + 'x' + gui.height;
    if (size !== this.lastSize) { this.lastSize = size; s.onResize(); }
    const [mx, my] = this._mouse();
    s.render(gui, mx, my, partial);
    for(const field of s.fields)gui.narrator?.widget(field,false,field.label||field.narrationLabel||'', 'editBox');
    gui.narrator?.screenFrame?.(s,narrationChildren(s),this.narrationKeyboard);
    this._renderClose(gui);
  }

  // KeyboardHandler.keyPress: arrows and Tab in a screen make the keyboard the last input type
  // Screen.afterKeyboardAction (200 ms) / afterMouseMove (750 ms) narration delays
  onKey(e) { this.narrationKeyboard = true; if (!this.current) return; setLastInputType(inputTypeForKey(e.code)); this.current.key(e); }
  onKeyUp(e) { if (this.current) this.current.keyUp(e); }
  onChar(c) { if (this.current) this.current.char(c); }
  onMove() { this.narrationKeyboard = false; if (this.current && this.current.mouseMove) { const [mx, my] = this._mouse(); this.current.mouseMove(mx, my); } }
  onWheel(d) { if (this.current) this.current.wheel(d); }
  onMouse(e) {
    if (!this.current) return;
    if (e.down) setLastInputType(INPUT.MOUSE); // MouseHandler.onPress
    const [mx, my] = this._mouse();
    if (e.down && this.closeShown && this._hitClose(mx, my)) { this._touchClose(); return; }
    if (e.down) this.current.mouseDown(mx, my, e.button, e);
    else this.current.mouseUp(mx, my, e.button, e);
  }
}
