import { VANILLA_UI } from '../vanilla-layout.js';
import {EndPortalFill} from '../end-portal-fill.js';
import {titleFade} from '../title-fade.js';
// Title, multiplayer, connecting, disconnected and loading screens.
import { tr } from '../i18n.js';
import { Screen } from './manager.js';
import { Button, TextField } from '../widgets.js';
import { chatToLegacy } from '../chat.js';
import { platform } from '../../platform/platform.js';
import { decodeBase64 } from '../../util/base64.js';
import { decodePng } from '../../util/png.js';
import { AccountsScreen, drawFace } from './accounts.js';
import { SlotList } from '../slot-list.js';
import { ProxiesScreen, NetworkSettingsScreen } from './proxies.js';
import { parseAddress, formatAddress } from '../../net/address.js';
import { ensureTested } from '../../net/proxies.js';
import { PROTOCOL_VERSION } from '../../net/packets.js';

export class TitleScreen extends Screen {
  narrationTitle() { return tr('narrator.screen.title'); } // Screen.getNarrationMessage
  constructor(game, reason) {
    super(game);
    this.background = 'none';
    this.panorama = true;
    this.splash = null;
    this.fading = !game.titleScreenShown;
    game.titleScreenShown = true;
    this.fadeStart = null;
    this.reason = reason;
    this.minceraftRoll = Math.random(); // GuiMainMenu: rolled once per title screen
  }

  init() {
    const g = this.game;
    g.socialBlocking?.sync();
    g.updateWindowTitle?.();
    const splashes = g.assets.splashes;
    if (!this.splash && splashes && splashes.length) {
      const d = new Date();
      if (d.getMonth() === 11 && d.getDate() === 24) this.splash = 'Merry X-mas!';
      else if (d.getMonth() === 0 && d.getDate() === 1) this.splash = 'Happy new year!';
      else this.splash = splashes[Math.floor(Math.random() * splashes.length)];
    }
    const cx = Math.floor(this.width / 2);
    const y = Math.floor(this.height / 4) + 48;
    const sp = new Button(1, cx - 100, y, 200, 20, tr('menu.singleplayer'));
    sp.enabled = false;
    this.buttons.push(sp);
    this.buttons.push(new Button(2, cx - 100, y + 24, 200, 20, tr('menu.multiplayer'), () => openMultiplayer(g,this)));
    const realms = new Button(14, cx - 100, y + 48, 200, 20, tr('menu.online'));
    realms.enabled = false;
    this.buttons.push(realms);
    // TitleScreen.init adds the language button before Options and Quit (Tab order)
    const lang = new Button(5, cx - 124, y + 72 + 12, 20, 20, '', () => {
      import('./options.js').then((m) => g.screens.open(new m.LanguageScreen(g, this)));
    });
    lang.narration=()=>tr('narrator.button.language');
    lang.render = (gui, mx, my) => {gui.button(lang.x,lang.y,20,20,'',lang.focused||lang.hovered(mx,my));gui.sprite('icon/language',lang.x+3,lang.y+3,15,15);};
    this.buttons.push(lang);
    this.buttons.push(new Button(0, cx - 100, y + 72 + 12, 98, 20, tr('menu.options'), () => {
      import('./options.js').then((m) => g.screens.open(new m.OptionsScreen(g, this)));
    }));
    const quit = new Button(4, cx + 2, y + 72 + 12, 98, 20, tr('menu.quit'), () => {
      if (!platform().quit) return;
      quit.focused = false;
      Promise.resolve(platform().quit()).then((closed) => {
        if (closed !== false) return;
        quit.focused = false; // a blocked close leaves nothing to show for the click
        g.hud?.systemToast?.('quitBlocked', tr('minecraftjs.quit.blocked'), tr('minecraftjs.quit.blocked.hint'));
      });
    });
    this.buttons.push(quit);
    // GuiButtonLanguage: 20x20 globe left of Options
    const accessibility=new Button(6,cx+104,y+84,20,20,'',()=>import('./options.js').then(m=>g.screens.open(new m.AccessibilityScreen(g,this))));
    accessibility.narration=()=>tr('narrator.button.accessibility');
    accessibility.render=(gui,mx,my)=>{gui.button(accessibility.x,accessibility.y,20,20,'',accessibility.focused||accessibility.hovered(mx,my));gui.sprite('icon/accessibility',accessibility.x+3,accessibility.y+3,15,15);};
    this.buttons.push(accessibility);
    // Account manager (top right): current account's face and name
    // Both corner buttons share one width: 4px border, 10px ping icon, 4px gap, "Network Settings", 4px border
    const cornerW = Math.max(100, 17 + this.gui.textWidth(tr('minecraftjs.network.title')) + 5);
    const buttonText = (on) => (on ? VANILLA_UI.buttonText.hover : VANILLA_UI.buttonText.normal);
    const acct = new Button(20, this.width - cornerW - 4, 4, cornerW, 20, '', () => g.screens.open(new AccountsScreen(g, this)));
    acct.render = (gui, mx, my) => {
      const a = g.accounts.active();
      const hov = acct.hovered(mx, my), lit = hov || acct.focused;
      gui.button(acct.x, acct.y, acct.w, acct.h, '', lit);
      drawFace(gui, g, a, acct.x + 4, acct.y + 4, 12);
      const name = gui.font.trimToWidth(a.name, acct.w - 24);
      gui.text(name, acct.x + 18, acct.y + 6, buttonText(lit), true);
    };
    this.buttons.push(acct);
    // Proxy servers (below the account button), the selected proxy's ping bars on the left (no proxy: failed bars)
    const prox = new Button(21, this.width - cornerW - 4, 28, cornerW, 20, '', () => g.screens.open(new NetworkSettingsScreen(g, this)));
    prox.render = (gui, mx, my) => {
      const p = g.proxies.current();
      const r = p ? ensureTested(p) : { error: 'none' };
      const hov = prox.hovered(mx, my), lit = hov || prox.focused;
      gui.button(prox.x, prox.y, prox.w, prox.h, '', lit);
      gui.text(tr('minecraftjs.network.title'), prox.x + 16, prox.y + 6, buttonText(lit), true);
      let k = 0, l, hover;
      if (r.pending) {
        k = 1;
        l = Math.floor(platform().now() / 100) & 7;
        if (l > 4) l = 8 - l;
        hover = 'Pinging...';
      } else if (r.error) {
        l = 5;
        hover = p ? '(no connection)' : tr('minecraftjs.proxies.noneShort');
      } else {
        l = r.ping < 150 ? 0 : r.ping < 300 ? 1 : r.ping < 600 ? 2 : r.ping < 1000 ? 3 : 4;
        hover = r.ping + 'ms';
      }
      gui.blit('gui/icons.png', prox.x + 4, prox.y + 6, k * 10, 176 + l * 8, 10, 8);
      if (hov) this.hoverText = p ? p.name + ': ' + hover : hover;
    };
    this.buttons.push(prox);
    const label=tr('title.credits'),credits=new Button(22,this.width-this.gui.textWidth(label)-2,this.height-10,this.gui.textWidth(label),10,label,()=>import('./options.js').then(m=>g.screens.open(new m.CreditsAndAttributionScreen(g,this))));
    // PlainTextButton: hovered or focused it draws the message with the underlined style (glyph row 8, shadowed like the text)
    credits.render=(gui,mx,my)=>{gui.text((credits.hovered(mx,my)||credits.focused?'§n':'')+label,credits.x,credits.y,0xffffff,true);};
    this.buttons.push(credits);
  }

  presentation(now=platform().now()) {
    if(!this.fading)return {panorama:1,widgets:1,fading:false};
    this.fadeStart??=now;
    const state=titleFade(now-this.fadeStart);
    this.fading=state.fading;
    return state;
  }

  render(gui, mx, my, partial) {
    const fade=this.presentation();
    if(fade.panorama<1)gui.rect(0,0,this.width,this.height,(Math.round((1-fade.panorama)*255)<<24)>>>0);
    if(Math.ceil(fade.widgets*255)<4)return;
    gui.setAlpha(fade.widgets);
    const logo=this.minceraftRoll<1e-4?'gui/title/minceraft.png':'gui/title/minecraft.png';
    // Exact LogoRenderer virtual texture dimensions; the native PNGs are 4x.
    gui.blit(logo,Math.floor(this.width/2)-128,30,0,0,256,44,256,64);
    gui.blit('gui/title/edition.png',Math.floor(this.width/2)-64,67,0,0,128,14,128,16);
    if (this.splash && !this.game.settings.hideSplashTexts) {
      gui.pushMatrix();
      gui.translate(this.width / 2 + 90, 70);
      gui.rotate(-20 * Math.PI / 180);
      let f = 1.8 - Math.abs(Math.sin((platform().now() % 1000) / 1000 * Math.PI * 2) * 0.1);
      f = f * 100 / (gui.textWidth(this.splash) + 32);
      gui.scaleBy(f, f);
      gui.textCentered(this.splash, 0, -8, 0xffff00, true);
      gui.popMatrix();
    }
    gui.text(tr('minecraftjs.version'), 2, this.height - 10, 0xffffff, true);
    if (this.reason) gui.textCentered(this.reason, this.width / 2, this.height / 4 + 30, 0xff5555, true);
    this.hoverText = null;
    const multiplayer=this.buttons.find(b=>b.id===2);if(multiplayer){multiplayer.enabled=this.game.accountPrivileges?.multiplayerServer!==false;if(!multiplayer.enabled&&multiplayer.hovered(mx,my))this.hoverText=tr('title.multiplayer.disabled');}
    for (const b of this.buttons) b.render(gui, mx, my);
    if (this.hoverText) gui.tooltip([this.hoverText], mx, my);
    gui.resetColor();
  }

  key(e) { return e.code === 'Escape' ? false : super.key(e); }
}

// Native 1.20.6 SafetyScreen/WarningScreen: a centred vertical LinearLayout (spacing 8) holding
// the bold title, a bordered FocusableTextWidget (padding 12, max width = screen - 100) and a
// nested layout with the Checkbox above the Proceed/Back row.
export function openMultiplayer(game,parent){game.screens.open(game.settings.skipMultiplayerWarning?new MultiplayerScreen(game,parent):new MultiplayerSafetyScreen(game,parent));}
export function warningLayout(width,height,textWidth,lines,checkLabelWidth){
  const pad=12,box=17,textW=Math.min(width-100,Math.max(0,...lines.map(textWidth))),textH=lines.length*9;
  const checkW=box+4+checkLabelWidth,innerW=Math.max(checkW,308),innerH=box+8+20;
  const titleW=textWidth.title,layoutW=Math.max(titleW,textW+2*pad,innerW),layoutH=9+8+textH+2*pad+8+innerH;
  const x=Math.floor((width-layoutW)/2),y=Math.floor((height-layoutH)/2),centre=w=>x+Math.floor((layoutW-w)/2);
  const textY=y+9+8+pad,innerX=centre(innerW),innerY=textY+textH+pad+8,rowX=innerX+Math.floor((innerW-308)/2);
  return {title:[centre(titleW),y,titleW,9],text:[centre(textW+2*pad)+pad,textY,textW,textH],checkbox:[innerX+Math.floor((innerW-checkW)/2),innerY,checkW,box],proceed:[rowX,innerY+box+8,150,20],back:[rowX+158,innerY+box+8,150,20]};
}
export class MultiplayerSafetyScreen extends Screen {
 constructor(game,parent){super(game);this.parent=parent;this.skip=false;}
 init(){
  const gui=this.gui,title='\u00a7l'+tr('multiplayerWarning.header'),check=tr('multiplayerWarning.check');
  this.title=title;this.lines=gui.font.wrap(tr('multiplayerWarning.message'),this.width-100);
  const measure=Object.assign(s=>gui.textWidth(s),{title:gui.textWidth(title)});
  const l=this.layout=warningLayout(this.width,this.height,measure,this.lines,gui.textWidth(check));
  const checkbox=new Button(2,...l.checkbox,check,()=>{this.skip=!this.skip;});
  checkbox.render=(gui,mx,my)=>{const active=checkbox.focused||checkbox.hovered(mx,my);gui.sprite('widget/checkbox'+(this.skip?'_selected':'')+(active?'_highlighted':''),checkbox.x,checkbox.y,17,17);gui.text(check,checkbox.x+21,checkbox.y+(17>>1)-4,0xe0e0e0,true);};
  this.buttons.push(checkbox);
  this.buttons.push(new Button(0,...l.proceed,tr('gui.proceed'),()=>{if(this.skip){this.game.settings.skipMultiplayerWarning=true;this.game.settings.save();}this.game.screens.open(new MultiplayerScreen(this.game,this.parent));}));
  this.buttons.push(new Button(1,...l.back,tr('gui.back'),()=>this.close()));
 }
 renderContent(gui){
  const [tx,ty]=this.layout.title,[x,y,w,h]=this.layout.text,p=12;gui.text(this.title,tx,ty,0xffffff,true);
  // FocusableTextWidget(alwaysShowBorder): black fill offset by one pixel, then a grey outline.
  gui.rect(x-p+1,y-p,x+w+p,y+h+p,0xff000000);const o=0xffa0a0a0;gui.rect(x-p,y-p,x+w+p,y-p+1,o);gui.rect(x-p,y+h+p-1,x+w+p,y+h+p,o);gui.rect(x-p,y-p+1,x-p+1,y+h+p-1,o);gui.rect(x+w+p-1,y-p+1,x+w+p,y+h+p-1,o);
  this.lines.forEach((line,i)=>gui.text(line,x,y+i*9,0xffffff,true));
 }
 close(){this.game.screens.open(this.parent);}
}

// GuiMultiplayer + ServerSelectionList (GuiListExtended) + ServerListEntryNormal / ServerListEntryLanScan
export class MultiplayerScreen extends Screen {
  narrationTitle() { return tr('multiplayer.title'); } // Screen.getNarrationMessage
  constructor(game, parent) {
    super(game);
    this.parent = parent;
    this.background = 'dirt';
    this.selected = -1;
    this.pings = new Map();
    this.hoverText = null;
  }

  init() {
    const g = this.game;
    const cx = Math.floor(this.width / 2);
    this.servers = g.settings.servers;
    const prevScroll = this.list ? this.list.amountScrolled : 0;
    this.list = new ServerList(this);
    this.list.amountScrolled = prevScroll;
    this.joinBtn = new Button(1, cx - 154, this.height - 52, 100, 20, tr('selectServer.select'), () => this.join());
    this.buttons.push(this.joinBtn);
    this.buttons.push(new Button(4, cx - 50, this.height - 52, 100, 20, tr('selectServer.direct'), () => g.screens.open(new ServerEditScreen(g, this, null, true))));
    this.buttons.push(new Button(3, cx + 4 + 50, this.height - 52, 100, 20, tr('selectServer.add'), () => g.screens.open(new ServerEditScreen(g, this, null, false))));
    this.editBtn = new Button(7, cx - 154, this.height - 28, 70, 20, tr('selectServer.edit'), () => this.selected >= 0 && g.screens.open(new ServerEditScreen(g, this, this.selected, false)));
    this.buttons.push(this.editBtn);
    this.delBtn = new Button(2, cx - 74, this.height - 28, 70, 20, tr('selectServer.delete'), () => {
      const srv = this.servers[this.selected];
      if (!srv) return;
      g.screens.open(new ConfirmScreen(g, (yes) => {
        if (yes) { this.servers.splice(this.selected, 1); this.selected = -1; g.settings.save(); }
        g.screens.open(this);
      }, tr('selectServer.deleteQuestion'), "'" + srv.name + "' " + tr('selectServer.deleteWarning'), tr('selectServer.deleteButton'), tr('gui.cancel')));
    });
    this.buttons.push(this.delBtn);
    this.buttons.push(new Button(8, cx + 4, this.height - 28, 70, 20, tr('selectServer.refresh'), () => this.refresh()));
    this.buttons.push(new Button(0, cx + 4 + 76, this.height - 28, 75, 20, tr('gui.cancel'), () => g.screens.open(this.parent || null)));
  }

  refresh() { this.pings.clear(); }

  pingAll() {
    for (const srv of this.servers) {
      const key = srv.host + ':' + srv.port;
      if (this.pings.has(key)) continue;
      this.pings.set(key, { pending: true });
      import('../../net/connection.js').then(({ Connection }) => new Connection().ping(srv.host, srv.port)).then((r) => {
        this.pings.set(key, r.error ? { error: r.error } : { status: r.status });
      });
    }
  }

  select(i) {
    const changed=this.selected!==i;
    this.selected = i;
    if(changed&&this.servers[i])this.game.narrator?.saySystem(tr('narrator.select',this.servers[i].name));
  }

  join() {
    const srv = this.servers[this.selected];
    if (!srv) return;
    this.game.settings.lastServer = { host: srv.host, port: srv.port };
    this.game.settings.save();
    this.game.connect(srv.host, srv.port);
  }

  // func_175391_a / func_175393_b: swap with the neighbour (shift: with the first / last server)
  moveUp(i, shift) {
    const j = shift ? 0 : i - 1;
    this._swap(i, j);
  }
  moveDown(i, shift) {
    const j = shift ? this.servers.length - 1 : i + 1;
    this._swap(i, j);
  }
  _swap(i, j) {
    if (i === j || j < 0 || j >= this.servers.length) return;
    const s = this.servers;
    [s[i], s[j]] = [s[j], s[i]];
    if (this.selected === i) this.selected = j;
    this.game.settings.save();
  }

  render(gui, mx, my, partial) {
    this.pingAll();
    this.hoverText = null;
    const ok = this.selected >= 0 && this.selected < this.servers.length;
    this.joinBtn.enabled = this.editBtn.enabled = this.delBtn.enabled = ok;
    gui.dirtBackground();
    this.list.render(gui, mx, my);
    gui.textCentered(tr('multiplayer.title'), this.width / 2, 20, 0xffffff, true);
    for (const b of this.buttons) b.render(gui, mx, my);
    if (this.hoverText) gui.tooltip(this.hoverText.split('\n'), mx, my);
  }

  mouseDown(mx, my, button, e) {
    if (super.mouseDown(mx, my, button)) return true;
    return this.list.mouseDown(mx, my, button, e);
  }
  mouseUp(mx, my, button) { super.mouseUp(mx, my, button); this.list.mouseUp(); }
  mouseMove(mx, my) { this.list.mouseMove(mx, my); }
  wheel(d) { this.list.wheel(d); }

  key(e) {
    const n = this.servers.length;
    if (e.code === 'F5') { this.refresh(); return true; }
    if (this.selected >= 0) {
      const i = this.selected;
      if (e.code === 'ArrowUp') {
        if (e.shift) { if (i > 0) { this._swap(i, i - 1); this.list.amountScrolled -= this.list.slotHeight; } }
        else if (i > 0) { this.select(i - 1); this.list.amountScrolled -= this.list.slotHeight; }
        else this.select(-1);
        return true;
      }
      if (e.code === 'ArrowDown') {
        if (e.shift) { if (i < n - 1) { this._swap(i, i + 1); this.list.amountScrolled += this.list.slotHeight; } }
        else if (i < n - 1) { this.select(i + 1); this.list.amountScrolled += this.list.slotHeight; }
        else this.select(-1);
        return true;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') { this.join(); return true; }
    }
    return super.key(e);
  }

  close() { this.game.screens.open(this.parent || new TitleScreen(this.game)); }
}

class ServerList extends SlotList {
  constructor(screen) {
    super(screen, 32, screen.height - 64, 36, { listWidth: 305 });
  }
  size() { return this.screen.servers.length + 1; } // + the LAN scan row
  isSelected(i) { return i === this.screen.selected; }

  drawSlot(gui, i, x, y, h, mx, my) {
    const s = this.screen;
    if (i >= s.servers.length) { this._drawLanScan(gui, y, h); return; }
    const srv = s.servers[i];
    const key = srv.host + ':' + srv.port;
    const pr = s.pings.get(key);
    const g = s.game, lw = this.listWidth;
    let motd = '§8' + tr('minecraftjs.multiplayer.pinging');
    let population = '', playerList = null, ms = -2, version = null;
    if (pr && pr.status) {
      const st = pr.status;
      // The status response has already been JSON-decoded. A string description
      // is literal text, even if it looks like another serialized component.
      motd = chatToLegacy(st.description, { parsed: true });
      population = st.players ? `§7${st.players.online}§8/§7${st.players.max}` : '';
      if (st.players && st.players.sample && st.players.sample.length) playerList = st.players.sample.map((p) => p.name).join('\n');
      ms = st.ping;
      if (st.version && st.version.protocol !== PROTOCOL_VERSION) version = st.version;
      if (st.favicon && srv._iconSrc !== st.favicon) srv._iconSrc = st.favicon;
      if (st.iconPixels && srv._iconPx !== st.iconPixels) {
        srv._iconPx = st.iconPixels;
        srv._icon = g.assets.makeTexture('favicon:' + key, 64, 64, st.iconPixels, { filter: 'linear' });
      }
    } else if (pr && pr.error) {
      motd = '§4' + tr('minecraftjs.multiplayer.cantConnect');
      ms = -1;
    }
    gui.text(srv.name, x + 32 + 3, y + 1, 0xffffff, false);
    const lines = gui.font.wrap(motd, lw - 32 - 2);
    for (let l = 0; l < Math.min(2, lines.length); l++) gui.text(lines[l], x + 32 + 3, y + 12 + 9 * l, 0x808080, false);
    const right = version ? '§4' + (version.name || '') : population;
    const rw = gui.textWidth(right);
    gui.text(right, x + lw - rw - 15 - 2, y + 1, 0x808080, false);
    let k = 0, l, hover, hoverPlayers = null;
    if (version) {
      l = 5; hover = version.protocol > PROTOCOL_VERSION ? 'Client out of date!' : 'Server out of date!'; hoverPlayers = playerList;
    } else if (pr && !pr.pending && ms !== -2) {
      l = ms < 0 ? 5 : ms < 150 ? 0 : ms < 300 ? 1 : ms < 600 ? 2 : ms < 1000 ? 3 : 4;
      if (ms < 0) hover = '(no connection)';
      else { hover = ms + 'ms'; hoverPlayers = playerList; }
    } else {
      k = 1;
      l = (Math.floor(platform().now() / 100) + i * 2) & 7;
      if (l > 4) l = 8 - l;
      hover = 'Pinging...';
    }
    gui.blit('gui/icons.png', x + lw - 15, y, k * 10, 176 + l * 8, 10, 8);
    // server icon (favicon, decoded once per change)
    if (srv._iconSrc && srv._iconFor !== srv._iconSrc && !srv._iconPx) {
      srv._iconFor = srv._iconSrc;
      try {
        const img = decodePng(decodeBase64(srv._iconSrc.replace(/^data:image\/png;base64,/, '')));
        srv._icon = g.assets.makeTexture('favicon:' + key + ':' + srv._iconSrc.length, img.width, img.height, img.data, { filter: 'linear' });
      } catch (e) { srv._icon = null; }
    }
    if (srv._icon) gui.drawImage(srv._icon, 0, 0, srv._icon.width, srv._icon.height, x, y, 32, 32);
    else gui.blit('misc/unknown_server.png', x, y, 0, 0, 32, 32, 32, 32);
    const rx = mx - x, ry = my - y;
    if (my >= this.top && my <= this.bottom) {
      if (rx >= lw - 15 && rx <= lw - 5 && ry >= 0 && ry <= 8) s.hoverText = hover;
      else if (rx >= lw - rw - 15 - 2 && rx <= lw - 15 - 2 && ry >= 0 && ry <= 8) s.hoverText = hoverPlayers;
    }
    // Join / move arrows over the icon: GuiListExtended passes "mouse is over this entry" as isSelected
    if (g.settings.touchscreen || this.slotAt(mx, my) === i) {
      const SEL = 'gui/server_selection.png';
      gui.rect(x, y, x + 32, y + 32, 0xa0909090);
      const over = my >= this.top && my <= this.bottom;
      gui.blit(SEL, x, y, 0, over && rx < 32 && rx > 16 && ry >= 0 && ry < 32 ? 32 : 0, 32, 32);
      if (i > 0) gui.blit(SEL, x, y, 96, over && rx >= 0 && rx < 16 && ry >= 0 && ry < 16 ? 32 : 0, 32, 32);
      if (i < s.servers.length - 1) gui.blit(SEL, x, y, 64, over && rx >= 0 && rx < 16 && ry > 16 && ry < 32 ? 32 : 0, 32, 32);
    }
  }

  _drawLanScan(gui, y, h) {
    const s = this.screen;
    const ty = y + h / 2 - 9 / 2;
    const t = tr('lanServer.scanning');
    gui.text(t, s.width / 2 - gui.textWidth(t) / 2, ty, 0xffffff, false);
    const dots = ['O o o', 'o O o', 'o o O', 'o O o'][Math.floor(platform().now() / 300) % 4];
    gui.text(dots, s.width / 2 - gui.textWidth(dots) / 2, ty + 9, 0x808080, false);
  }

  // ServerListEntryNormal.mousePressed
  clicked(i, dbl, mx, my, rx, ry, e) {
    const s = this.screen;
    if (i >= s.servers.length) { s.select(-1); return; }
    const shift = !!(e && e.shift);
    if (rx <= 32) {
      if (rx < 32 && rx > 16) { s.select(i); s.join(); return; }
      if (rx < 16 && ry < 16 && i > 0) { s.moveUp(i, shift); return; }
      if (rx < 16 && ry > 16 && i < s.servers.length - 1) { s.moveDown(i, shift); return; }
    }
    s.select(i);
    if (dbl) s.join();
  }
}

// GuiYesNo
export class ConfirmScreen extends Screen {
  narrationTitle() { return [this.line1,this.line2].filter(Boolean).join('. '); } // Screen.getNarrationMessage
  constructor(game, callback, line1, line2, yes = tr('gui.yes'), no = tr('gui.no')) {
    super(game);
    this.background = game.inWorld ? 'world' : 'dirt';
    this.callback = callback;
    this.line1 = line1; this.line2 = line2; this.yes = yes; this.no = no;
  }
  init() {
    this.buttons.push(new Button(0, this.width / 2 - 155, this.height / 6 + 96, 150, 20, this.yes, () => this.callback(true)));
    this.buttons.push(new Button(1, this.width / 2 - 155 + 160, this.height / 6 + 96, 150, 20, this.no, () => this.callback(false)));
  }
  renderContent(gui) {
    gui.textCentered(this.line1, this.width / 2, 70, 0xffffff, true);
    let y = 90;
    for (const l of gui.font.wrap(this.line2 || '', this.width - 50)) { gui.textCentered(l, this.width / 2, y, 0xffffff, true); y += 9; }
  }
  close() { this.callback(false); }
}

// AlertScreen: title at y 70, the message wrapped to width - 50 from y 90, one 150-wide button (Back by default)
// placed under the message, clamped to [height / 6 + 96, height - 24]
export class AlertScreen extends Screen {
  narrationTitle() { return [this.title,this.message].filter(Boolean).join('. '); } // Screen.getNarrationMessage
  constructor(game, callback, title, message, button = tr('gui.back'), closeOnEsc = true) {
    super(game);
    this.background = game.inWorld ? 'world' : 'dirt';
    this.callback = callback; this.title = title; this.message = message; this.okLabel = button; this.closeOnEsc = closeOnEsc;
  }
  init() {
    this.lines = this.gui.font.wrap(this.message || '', this.width - 50);
    const y = Math.min(Math.max(90 + this.lines.length * 9 + 12, Math.floor(this.height / 6) + 96), this.height - 24);
    this.buttons.push(new Button(0, Math.floor((this.width - 150) / 2), y, 150, 20, this.okLabel, () => this.callback()));
  }
  renderContent(gui) {
    gui.textCentered(this.title, this.width / 2, 70, 0xffffff, true);
    let y = 90;
    for (const l of this.lines || []) { gui.textCentered(l, this.width / 2, y, 0xffffff, true); y += 9; }
  }
  shouldCloseOnEsc() { return this.closeOnEsc; }
}

export class ServerEditScreen extends Screen {
  constructor(game, parent, index, direct) {
    super(game);
    this.parent = parent;
    this.index = index;
    this.direct = direct;
    this.background = 'dirt';
  }

  init() {
    const g = this.game;
    const cx = Math.floor(this.width / 2);
    const srv = this.index !== null ? g.settings.servers[this.index] : null;
    const last = g.settings.lastServer;
    if (!this.direct) {
      this.nameField = new TextField(cx - 100, 66, 200, 20, { text: srv ? srv.name : tr('selectServer.defaultName'), maxLength: 32, focused: true });
      this.fields.push(this.nameField);
    }
    const addr = srv ? formatAddress(srv.host, srv.port) : (this.direct && last ? formatAddress(last.host, last.port) : '');
    this.addrField = new TextField(cx - 100, this.direct ? 116 : 106, 200, 20, { text: addr, maxLength: 256, focused: this.direct, onEnter: () => this.done() });
    this.fields.push(this.addrField);
    // GuiScreenAddServer: "Server Resource Packs: Enabled / Disabled / Prompt" (ServerData.ServerResourceMode order)
    if (!this.direct) {
      if (!this.resourceMode) this.resourceMode = (srv && srv.resourceMode) || 'prompt';
      this.buttons.push(new Button(2, cx - 100, this.height / 4 + 72, 200, 20, () => tr('addServer.resourcePack') + ': ' + tr('addServer.resourcePack.' + this.resourceMode), () => {
        const modes = ['enabled', 'disabled', 'prompt'];
        this.resourceMode = modes[(modes.indexOf(this.resourceMode) + 1) % modes.length];
      }));
    }
    this.doneBtn = new Button(0, cx - 100, this.height / 4 + 96 + (this.direct ? 12 : 18), 200, 20, this.direct ? tr('selectServer.select') : tr('addServer.add'), () => this.done());
    this.buttons.push(this.doneBtn);
    this.buttons.push(new Button(1, cx - 100, this.height / 4 + 120 + (this.direct ? 12 : 18), 200, 20, tr('gui.cancel'), () => g.screens.open(this.parent)));
  }

  // Vanilla "host[:port]", or an Eaglercraft ws:// / wss:// address (stored as typed, port 0)
  parse() {
    const a = parseAddress(this.addrField.text);
    if (!a) return null;
    return a.kind === 'eagler' ? { host: this.addrField.text.trim(), port: 0 } : { host: a.host, port: a.port };
  }

  done() {
    const a = this.parse();
    if (!a) return;
    const g = this.game;
    if (this.direct) {
      g.settings.lastServer = a;
      g.settings.save();
      g.connect(a.host, a.port);
      return;
    }
    const entry = { name: this.nameField.text || tr('selectServer.defaultName'), host: a.host, port: a.port, resourceMode: this.resourceMode };
    if (this.index !== null) g.settings.servers[this.index] = entry; else g.settings.servers.push(entry);
    g.settings.save();
    this.parent.pings.clear();
    g.screens.open(this.parent);
  }

  renderContent(gui) {
    this.doneBtn.enabled = !!this.parse();
    gui.textCentered(this.direct ? tr('selectServer.direct') : tr('addServer.title'), this.width / 2, this.direct ? 20 : 17, 0xffffff);
    if (!this.direct) gui.text(tr('addServer.enterName'), this.width / 2 - 100, 53, 0xa0a0a0);
    gui.text(tr('addServer.enterIp'), this.width / 2 - 100, this.direct ? 100 : 94, 0xa0a0a0);
    const a = parseAddress(this.addrField.text);
    if (a && a.kind === 'eagler') gui.text('§8' + gui.font.trimToWidth(tr('minecraftjs.multiplayer.eagler') + ' ' + a.url, 200), this.width / 2 - 100, (this.direct ? 116 : 106) + 24, 0x808080, false);
  }

  close() { this.game.screens.open(this.parent); }
}

export class ConnectingScreen extends Screen {
  constructor(game, host, port) {
    super(game);
    this.background = 'dirt';
    this.status = tr('connect.connecting');
    this.host = host; this.port = port;
  }
  init() {
    this.buttons.push(new Button(0, this.width / 2 - 100, this.height / 4 + 120 + 12, 200, 20, tr('gui.cancel'), () => this.game.disconnect()));
  }
  renderContent(gui) {
    gui.textCentered(this.status, this.width / 2, this.height / 2 - 50, 0xffffff);
  }
  key(e) { if (e.code === 'Escape') this.game.disconnect(); return true; }
}

export class DisconnectedScreen extends Screen {
  constructor(game, title, reason) {
    super(game);
    this.background = 'dirt';
    this.title = title;
    this.reason = reason || '';
  }
  init() {
    this.lines = this.gui.font.wrap(this.reason, this.width - 50);
    const h = this.lines.length * 9;
    this.buttons.push(new Button(0, this.width / 2 - 100, this.height / 2 + h / 2 + 9, 200, 20, tr('gui.toMenu'), () => {
      this.game.screens.open(new MultiplayerScreen(this.game, new TitleScreen(this.game)));
    }));
  }
  renderContent(gui) {
    const h = this.lines.length * 9;
    gui.textCentered(this.title, this.width / 2, this.height / 2 - h / 2 - 9 * 2, 0xaaaaaa);
    let y = this.height / 2 - h / 2;
    for (const l of this.lines) { gui.textCentered(l, this.width / 2, y, 0xffffff); y += 9; }
  }
  key(e) { return true; }
}

// ReceivingLevelScreen (1.20.5+): the background follows the reason the level is loading - the nether portal
// sprite stretched over the screen, the end portal shader, or the panorama with blur and the menu background.
// Closes once the level is ready or after 30 seconds; Escape does nothing.
// ClientPacketListener.determineLevelLoadingReason: alive players moving to or from the Nether or the End
export function levelLoadingReason(dead, newLevel, oldLevel) {
  if (dead) return 'other';
  if (newLevel === 'minecraft:the_nether' || oldLevel === 'minecraft:the_nether') return 'nether';
  if (newLevel === 'minecraft:the_end' || oldLevel === 'minecraft:the_end') return 'end';
  return 'other';
}

export class DownloadingTerrainScreen extends Screen {
  constructor(game, reason = 'other') {
    super(game);
    this.reason = reason;
    this.background = reason === 'other' ? 'world' : 'none';
    this.panoramaBackground = reason === 'other';
    this.terrainReady = false;
    this.ticks = 0;
  }
  tick() {
    this.ticks++;
    const g = this.game;
    if (this.terrainReady) {
      // Wait until the chunk the player stands in exists (vanilla closes as soon as position is received)
      const loaded = g.world.isLoaded(Math.floor(g.player.x), Math.floor(g.player.z));
      if (loaded) { g.screens.close(); return; }
    }
    if (this.ticks > 600) g.screens.close();
  }
  renderContent(gui, mx, my, partial) {
    if (this.reason === 'nether') {
      const A = this.game.assets, e = A.atlas?.entries.get('block/nether_portal');
      // blitted without blending: the translucent sprite covers everything drawn before it
      if (e) { gui.setBlend('none'); gui.quad(A.atlasTexture, 0, 0, gui.width, gui.height, e.uv[0], e.uv[1], e.uv[2], e.uv[3], [1, 1, 1, 1]); gui.setBlend('alpha'); }
    } else if (this.reason === 'end') (this.portalFill ||= new EndPortalFill(this.game)).draw(gui, 0, 0, this.width, this.height, partial);
    gui.textCentered(tr('multiplayer.downloadingTerrain'), this.width / 2, this.height / 2 - 50, 0xffffff);
  }
  onClose() { this.portalFill?.destroy(); }
  key(e) { return true; }
}
