import {DYE_TEXT_COLORS} from '../../game/block-entity-data-1.14.4.js';
import{signFace766}from'../../render/sign-1.20.6.js';
// GuiEditSign
import { tr } from '../i18n.js';
import { Screen } from './manager.js';
import { Button,TextField } from '../widgets.js';
import { C } from '../../net/packets.js';
import {getBlock} from '../../world/blocks.js';
import {signWood,isHangingSign,signTextColor} from '../../game/signs-1.14.4.js';

// AbstractSignEditScreen.renderSignText: the dye's own text colour (DyeColor.getTextColor), no shadow, no glow outline
const editorTextColor=color=>DYE_TEXT_COLORS[color]??DYE_TEXT_COLORS.black;
export class SignEditScreen extends Screen {
  constructor(game,pos,front=true) {
    super(game);
    this.pos = pos;this.front=front;
    this.hanging=isHangingSign(getBlock(game.world.getState(pos.x,pos.y,pos.z)).name);this.maxWidth=this.hanging?60:90;
    this.lines=signFace766(game.tileRenderer._get(pos.x,pos.y,pos.z)?.data,front,game.settings.textFilteringEnabled).plainLines;
    this.line = 0;
    this.counter = 0;
  }

  init() {
    this.buttons.push(new Button(0, this.width / 2 - 100, this.height / 4 + 120, 200, 20, tr('gui.done'), () => this.close()));
    this.fields=this.lines.map((text,i)=>new TextField(0,76+i*11,90,9,{text,maxLength:384,background:false,shadow:false,focused:i===this.line,validate:s=>this.gui.textWidth(s)<=this.maxWidth,onChange:s=>{this.lines[i]=s;}}));
  }

  tick() { this.counter++; super.tick(); }
  mouseDown(mx,my,button) {const handled=super.mouseDown(mx,my,button);const i=this.fields.findIndex(f=>f.focused);if(i>=0)this.line=i;return handled;}

  key(e) {
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Enter' || e.code === 'NumpadEnter') {
      this.line=(this.line+(e.code==='ArrowUp'?3:1))%4;this.fields.forEach((f,i)=>{f.focused=i===this.line;});return true;
    }
    if (e.code === 'Escape') { this.close(); return true; }
    return super.key(e);
  }

  char(c) {
    return super.char(c);
  }

  onClose() {
    this.game.send(C.updateSign(this.pos.x, this.pos.y, this.pos.z,this.lines,this.front));
    this.game.tileRenderer.setSign(this.pos,this.lines.slice(),this.front);
  }

  renderContent(gui) {
    gui.textCentered(tr(this.hanging?'hanging_sign.edit':'sign.edit'), this.width / 2, 40, 0xffffff);
    // Sign board preview (vanilla renders the 3D sign; we draw the board texture)
    const cx = this.width / 2;
    const w = 104, h = 56, x0 = cx - w / 2, y0 = 70;
    const state=this.game.world.getState(this.pos.x,this.pos.y,this.pos.z),wood=signWood(getBlock(state).name);
    const tex = gui.tex('entity/signs/'+(this.hanging?'hanging/':'')+wood+'.png');
    if (tex) gui.drawImage(tex, 2 * tex.width / 64, 2 * tex.height / 32, 24 * tex.width / 64, 12 * tex.height / 32, x0, y0, w, h);
    else gui.rect(x0, y0, x0 + w, y0 + h, 0xff9c7c4c);
    for (let i = 0; i < 4; i++) {
      const f=this.fields[i];f.x=cx-gui.textWidth(f.text)/2;f.textColor=editorTextColor(signFace766(this.game.tileRenderer._get(this.pos.x,this.pos.y,this.pos.z)?.data,this.front).color);
    }
  }
}
