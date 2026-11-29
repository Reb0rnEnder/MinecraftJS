// Touch/controller chrome for the Java menus: flat dark plates with a thin light outline and white
// labels. It is deliberately quiet over the world and never touches the 1.8.9 widgets.png art.
// Keyboard/mouse play never reaches this file's drawing: touch.tick() sets the active flag from the
// input actually in use, and widgets fall back to gui.button/gui.slider/gui.blit for everything else.

const FILL = 0xff3a3a3a;
const FILL_HOVER = 0xff5c5c5c;
const FILL_PRESS = 0xff2e2e2e;
const FILL_OFF = 0xff232323;
const EDGE = 0xff8c8c8c;
const EDGE_HOVER = 0xffeeeeee;
const EDGE_OFF = 0xff444444;
const TEXT = 0xffffff;
const TEXT_OFF = 0xa0a0a0;

let active = false;
export function setBedrockActive(v) { active = !!v; }
export function bedrockActive() { return active; }

// Rounded rectangle with circular corners, drawn as one-pixel rows so it stays crisp at any GUI scale
function roundRect(gui, x, y, w, h, r, color) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w <= 0 || h <= 0) return;
  const rr = Math.max(0, Math.min(r, Math.floor(Math.min(w, h) / 2)));
  for (let i = 0; i < h; i++) {
    const corner = i < rr ? rr - i - 0.5 : i >= h - rr ? i - (h - rr) + 0.5 : -1;
    let inset = 0;
    if (corner >= 0) inset = Math.round(rr - Math.sqrt(Math.max(0, rr * rr - corner * corner)));
    if (inset * 2 >= w) continue;
    gui.rect(x + inset, y + i, x + w - inset, y + i + 1, color);
  }
}

function outline(gui, x, y, w, h, r, color) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w <= 1 || h <= 1) return;
  const rr = Math.max(0, Math.min(r, Math.floor(Math.min(w, h) / 2)));
  const line = (x0, y0, x1, y1) => { if (x1 > x0 && y1 > y0) gui.rect(x0, y0, x1, y1, color); };
  line(x + rr, y, x + w - rr, y + 1);
  line(x + rr, y + h - 1, x + w - rr, y + h);
  line(x, y + rr, x + 1, y + h - rr);
  line(x + w - 1, y + rr, x + w, y + h - rr);
  for (let i = 1; i <= rr; i++) {
    line(x + rr - i, y + i, x + rr - i + 1, y + i + 1);
    line(x + w - rr + i - 1, y + i, x + w - rr + i, y + i + 1);
    line(x + rr - i, y + h - i - 1, x + rr - i + 1, y + h - i);
    line(x + w - rr + i - 1, y + h - i - 1, x + w - rr + i, y + h - i);
  }
}

// One shared surface for buttons and sliders
function surface(gui, x, y, w, h, hovered, enabled, pressed) {
  const fill = !enabled ? FILL_OFF : pressed ? FILL_PRESS : hovered ? FILL_HOVER : FILL;
  const edge = !enabled ? EDGE_OFF : pressed ? EDGE_HOVER : hovered ? EDGE_HOVER : EDGE;
  roundRect(gui, x, y, w, h, 2, fill);
  outline(gui, x, y, w, h, 2, edge);
  if (enabled && hovered) gui.rect(x + 2, y + 1, x + w - 2, y + 2, 0x33ffffff);
}

// Background for the title screen's custom icon buttons (account, network, language), so they follow
// the same mode as every other widget. Returns true when the dim plate was drawn.
export function buttonFace(gui, b, mx, my, lit) {
  const on = lit ?? (b.enabled !== false && b.hovered(mx, my));
  if (!active) { gui.button(b.x, b.y, b.w, b.h, '', on, b.enabled !== false); return false; }
  surface(gui, b.x, b.y, b.w, b.h, on, b.enabled !== false, b.pressed);
  return true;
}

export function bedrockButton(gui, b, mx, my) {
  if (!b.visible) return;
  const hot = b.enabled && b.hovered(mx, my);
  surface(gui, b.x, b.y, b.w, b.h, hot, b.enabled, b.pressed);
  const label = typeof b.label === 'function' ? b.label() : b.label;
  if (label) gui.textCentered(String(label), b.x + b.w / 2, b.y + (b.h - 8) / 2, b.enabled ? TEXT : TEXT_OFF, true);
}

export function bedrockSlider(gui, s, mx, my) {
  if (!s.visible) return;
  if (s.dragging) s._set(mx);
  const hot = s.focused || s.hovered(mx, my);
  roundRect(gui, s.x, s.y, s.w, s.h, 2, s.enabled ? 0xff1c1c1c : FILL_OFF);
  outline(gui, s.x, s.y, s.w, s.h, 2, !s.enabled ? EDGE_OFF : hot ? EDGE_HOVER : EDGE);
  const kx = s.x + Math.floor(s.value * (s.w - 8));
  const knob = !s.enabled ? 0xff6c6c6c : hot ? 0xffffffff : 0xffc8c8c8;
  roundRect(gui, kx, s.y, 8, s.h, 2, knob);
  outline(gui, kx, s.y, 8, s.h, 2, 0xff555555);
  gui.textCentered(s.labelFn(s.value), s.x + s.w / 2, s.y + (s.h - 8) / 2, s.enabled ? TEXT : TEXT_OFF, true);
}

export function bedrockField(gui, f) {
  if (!f.drawBackground) return;
  const edge = f.enabled === false ? EDGE_OFF : f.focused ? EDGE_HOVER : EDGE;
  roundRect(gui, f.x - 1, f.y - 1, f.w + 2, f.h + 2, 2, f.enabled === false ? FILL_OFF : 0xff1c1c1c);
  outline(gui, f.x - 1, f.y - 1, f.w + 2, f.h + 2, 2, edge);
}

// The controller's cursor over a menu: a small round pointer with a white ring
export function bedrockCursor(gui, x, y) {
  roundRect(gui, x - 5, y - 5, 11, 11, 5, 0xccffffff);
  roundRect(gui, x - 4, y - 4, 9, 9, 4, 0xcc101010);
  roundRect(gui, x - 1, y - 1, 3, 3, 1, 0xffffffff);
}

// Dark plate for texture-less HUD buttons (the inventory slot), matching the menu widgets
export function bedrockPlate(gui, x, y, w, h, pressed) {
  roundRect(gui, x, y, w, h, 2, pressed ? 0xcc2e2e2e : 0xcc3a3a3a);
  outline(gui, x, y, w, h, 2, pressed ? 0xddddddff : 0xcc8c8c8c);
}
