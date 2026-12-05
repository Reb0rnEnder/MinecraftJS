// GuiSlot: vertical scrolling list with vanilla's dirt overlay, edge shading, scrollbar and optional header.
// Subclasses override size(), drawSlot(), and optionally isSelected(), clicked(), drawHeader(), headerClicked()
// and decorations().
import { platform } from '../platform/platform.js';
import { stampWidget } from './focus-navigation.js';

export class SlotList {
  constructor(screen, top, bottom, slotHeight, opts = {}) {
    stampWidget(this);
    this.screen = screen;
    this.top = top;
    this.bottom = bottom;
    this.slotHeight = slotHeight;
    this.left = 0;
    this.right = screen.width;
    this.headerPadding = opts.header || 0;
    this.showSelectionBox = opts.selectionBox !== false;
    this.scrollbarDragOnly=!!opts.scrollbarDragOnly;
    this.listWidth = opts.listWidth || 220;
    this.scrollBarOffset = opts.scrollBarOffset || 0;
    if (opts.left !== undefined) { this.left = opts.left; this.right = opts.left + opts.width; }
    if (opts.scrollBarRight) this.scrollBarX = () => this.right - 6; // GuiResourcePackList
    this.amountScrolled = 0;
    this.initialClickY = -1; // GuiSlot: -1 idle, -2 press outside the list, else the last mouse y of a drag
    this.scrollMultiplier = 1;
    this.lastClicked = -1;
    this.lastClickTime = 0;
  }

  get width() { return this.right - this.left; }
  size() { return 0; }
  isSelected() { return false; }
  clicked() { return false; }
  key(e) {
    if(!this.size())return false;
    if(e.code==='ArrowUp'||e.code==='ArrowDown') {
      this.focusedIndex=Math.max(0,Math.min(this.size()-1,(this.focusedIndex??-1)+(e.code==='ArrowUp'?-1:1)));
      const y=this.slotTop(this.focusedIndex);if(y<this.top)this.amountScrolled-=this.top-y;else if(y+this.slotHeight>this.bottom)this.amountScrolled+=y+this.slotHeight-this.bottom;this.clamp();return true;
    }
    if(['Enter','NumpadEnter','Space'].includes(e.code)&&this.focusedIndex>=0){const x=this.slotLeft(),y=this.slotTop(this.focusedIndex);this.clicked(this.focusedIndex,false,x,y,0,0,e);return true;}
    return false;
  }
  drawSlot() {}
  drawHeader() {}
  headerClicked() {}
  decorations() {}

  contentHeight() { return this.size() * this.slotHeight + this.headerPadding; }
  maxScroll() { return Math.max(0, this.contentHeight() - (this.bottom - this.top - 4)); }
  // 1.20.5+ AbstractSelectionList.getScrollbarPosition: getRealRowLeft() + getRowWidth() + 10.
  scrollBarX() { return this.left + Math.floor(this.width / 2) - Math.floor(this.listWidth / 2) + this.listWidth + 10 + this.scrollBarOffset; }
  slotLeft() { return this.left + Math.floor(this.width / 2) - Math.floor(this.listWidth / 2) + 2; }
  slotTop(i) { return this.top + 4 - Math.floor(this.amountScrolled) + i * this.slotHeight + this.headerPadding; }
  clamp() { this.amountScrolled = Math.max(0, Math.min(this.maxScroll(), this.amountScrolled)); }

  slotAt(x, y) {
    if (!this.inside(y,x)) return -1;
    const i0 = this.left + Math.floor(this.width / 2) - Math.floor(this.listWidth / 2), i1 = this.left + Math.floor(this.width / 2) + Math.floor(this.listWidth / 2);
    const k = y - this.top - this.headerPadding + Math.floor(this.amountScrolled) - 4;
    const l = Math.floor(k / this.slotHeight);
    return x < this.scrollBarX() && x >= i0 && x <= i1 && l >= 0 && k >= 0 && l < this.size() ? l : -1;
  }

  // renderListBackground: blit(menu_list_background, x, y, getRight(), getBottom() + scroll, width, height, 32, 32)
  _listBackground(gui, scroll) {
    const t=this.screen.game.assets?.texture('gui/'+(this.screen.game.inWorld?'inworld_':'')+'menu_list_background.png',{wrap:'repeat'});
    if(!t)return;
    const u=this.right/32,v=(this.bottom+scroll)/32;
    gui.quad(t,this.left,this.top,this.right,this.bottom,u,v,u+this.width/32,v+(this.bottom-this.top)/32,[1,1,1,1]);
  }

  render(gui, mx, my) {
    this.clamp();
    const sb = this.scrollBarX(), sbr = sb + 6;
    this._listBackground(gui, Math.floor(this.amountScrolled));
    const x = this.slotLeft(), y = this.top + 4 - Math.floor(this.amountScrolled);
    gui.scissor(this.left, this.top, this.width, this.bottom - this.top);
    if (this.headerPadding) this.drawHeader(gui, x, y, mx, my);
    const lw = this.listWidth;
    for (let i = 0; i < this.size(); i++) {
      const k1 = y + i * this.slotHeight + this.headerPadding, l1 = this.slotHeight - 4;
      if (k1 > this.bottom || k1 + l1 < this.top) continue;
      if (this.showSelectionBox && (this.isSelected(i)||this.focused&&this.focusedIndex===i)) {
        const i1 = this.left + (Math.floor(this.width / 2) - Math.floor(lw / 2)), j1 = this.left + Math.floor(this.width / 2) + Math.floor(lw / 2);
        gui.rect(i1, k1 - 2, j1, k1 + l1 + 2, this.focused ? 0xffffffff : 0xff808080);
        gui.rect(i1 + 1, k1 - 1, j1 - 1, k1 + l1 + 1, 0xff000000);
      }
      this.drawSlot(gui, i, x, k1, l1, mx, my);
    }
    gui.clearScissor();
    // 1.20.5+ lists no longer cover the header and footer; only their separators are drawn.
    const prefix='gui/'+(this.screen.game.inWorld?'inworld_':'');
    for(const [name,y] of [['header_separator.png',this.top-2],['footer_separator.png',this.bottom]]){
      const tex=this.screen.game.assets.texture(prefix+name,{wrap:'repeat'});
      if(tex)gui.quad(tex,this.left,y,this.right,y+2,0,0,this.width/32,1,[1,1,1,1]);
    }
    const max = this.maxScroll();
    if (max > 0) {
      const h = this.bottom - this.top;
      const k1 = Math.max(32, Math.min(h - 8, Math.floor(h * h / this.contentHeight())));
      const l1 = Math.max(this.top, Math.floor(Math.floor(this.amountScrolled) * (h - k1) / max) + this.top);
      gui.sprite('widget/scroller_background',sb,this.top,6,h);
      gui.sprite('widget/scroller',sb,l1,6,k1);
    }
    this.decorations(gui, mx, my);
  }

  // GuiSlot.isMouseYWithinSlotBounds (also checks x against the list's left / right)
  inside(my, mx) { return my >= this.top && my <= this.bottom && (mx === undefined || (mx >= this.left && mx <= this.right)); }

  // GuiSlot.handleMouseInput (press): click a slot or the header, then start a drag. Dragging the list moves the
  // content with the mouse; dragging the scrollbar moves the thumb with it (scrollMultiplier < 0).
  mouseDown(mx, my, button, e) {
    if (button !== 0) return false;
    if (!this.inside(my, mx)) { this.initialClickY = -2; return false; }
    const i0 = this.left + Math.floor(this.width / 2) - Math.floor(this.listWidth / 2), i1 = this.left + Math.floor(this.width / 2) + Math.floor(this.listWidth / 2);
    const k = my - this.top - this.headerPadding + Math.floor(this.amountScrolled) - 4;
    let handled = false, drag = true;
    const i = this.slotAt(mx, my);
    if (i >= 0) {
      const now = platform().now();
      const dbl = i === this.lastClicked && now - this.lastClickTime < 250;
      this.lastClicked = i;
      this.lastClickTime = now;
      // GuiListExtended: an entry that takes the click (a button) disables dragging until release
      if (this.clicked(i, dbl, mx, my, mx - this.slotLeft(), my - this.slotTop(i), e) === true) drag = false;
      handled = true;
    } else if (mx >= i0 && mx <= i1 && k < 0) {
      if (this.headerPadding) this.headerClicked(mx - i0, my - this.top + Math.floor(this.amountScrolled) - 4);
      drag = false;
      handled = true;
    }
    const sb = this.scrollBarX();
    if (mx >= sb && mx <= sb + 6) {
      const max = Math.max(1, this.maxScroll()), h = this.bottom - this.top;
      const thumb = Math.max(32, Math.min(h - 8, Math.floor(h * h / Math.max(1, this.contentHeight()))));
      this.scrollMultiplier = -1 / ((h - thumb) / max);
      handled = true;
    } else this.scrollMultiplier = 1;
    if(this.scrollbarDragOnly && !(mx>=sb && mx<=sb+6))drag=false;
    this.initialClickY = drag ? my : -2;
    return handled || this.maxScroll() > 0;
  }

  // GuiSlot.drawScreen while the button is held
  mouseMove(mx, my) {
    if (this.initialClickY < 0) return;
    this.amountScrolled -= (my - this.initialClickY) * this.scrollMultiplier;
    this.initialClickY = my;
    this.clamp();
  }
  mouseUp() { this.initialClickY = -1; }
  get dragging() { return this.initialClickY >= 0; }
  // Only the list under the mouse scrolls (GuiSlot.handleMouseInput / ContainerEventHandler.getChildAt)
  wheel(d) {
    const m = this.screen?.game?.screens?._mouse?.();
    if (m && !this.inside(m[1], m[0])) return false;
    this.amountScrolled += d * this.slotHeight / 2; this.clamp(); return true;
  }
}

// A SlotList driven by callbacks (GuiListExtended-style screens):
// { size(), draw(gui, i, x, y, h, mx, my), click(i, dbl, mx, my, rx, ry, e), selected(i), header(gui, x, y), headerClick(rx, ry) }
export class ListOf extends SlotList {
  constructor(screen, top, bottom, slotHeight, fns, opts = {}) {
    super(screen, top, bottom, slotHeight, opts);
    this.fns = fns;
  }
  size() { return this.fns.size(); }
  isSelected(i) { return this.fns.selected ? this.fns.selected(i) : false; }
  drawSlot(gui, i, x, y, h, mx, my) {
    // the mouse only counts inside the list (GuiListExtended passes it through, buttons under the dirt bars stay idle)
    const inList = this.inside(my, mx);
    this.fns.draw(gui, i, x, y, h, inList ? mx : -9999, inList ? my : -9999, mx, my);
  }
  clicked(i, dbl, mx, my, rx, ry, e) { return this.fns.click ? this.fns.click(i, dbl, mx, my, rx, ry, e) : false; }
  drawHeader(gui, x, y) { if (this.fns.header) this.fns.header(gui, x, y); }
  headerClicked(rx, ry) { if (this.fns.headerClick) this.fns.headerClick(rx, ry); }
}
