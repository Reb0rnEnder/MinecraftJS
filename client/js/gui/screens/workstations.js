import { MAP_MARGIN } from '../../render/map-decorations.js';
import { stackable } from '../../game/container.js';
import {createSmithingScreen766} from './smithing-1.20.6.js';
import{itemBannerLayers766,bannerLayers766,loomPatterns766}from'../../render/banner-1.20.6.js';
import {WORKSTATIONS_754} from '../../game/workstations-1.16.5.js';
import {stonecutterRecipes,tradeCost} from '../../game/workstations-1.14.4.js';
import {C} from '../../net/packets.js';
import {BookScreen} from './book.js';
import {Button} from '../widgets.js';
import {composeBanner} from '../../render/banner.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const inside=(x,y,a,b,w,h)=>x>=a&&y>=b&&x<a+w&&y<b+h;

// Base classes are supplied by the container router to avoid an inheritance import cycle.
export function createWorkstationScreen(game,win,SimpleScreen,ContainerScreen) {
  const definition=WORKSTATIONS_754[win.type];
  if(win.type==='minecraft:lectern')return new LecternScreen(game,win);
  if(win.type==='minecraft:villager')return createMerchantScreen(game,win);
  if(win.type==='minecraft:smithing')return createSmithingScreen766(game,win,SimpleScreen); // 1.20 template/base/addition layout
  if(!definition)return null;
  class WorkstationScreen extends SimpleScreen {
    constructor(){
      super(game,win,'gui/container/'+definition.texture+'.png',definition.slots,{titleX:definition.titleX??8,titleY:definition.titleY});
      this.row=0;this.scrolling=false;this.inputId=null;
    }
    recipes(){
      const input=win.get(0);
      if(this.inputId!==input?.id){this.row=0;this.inputId=input?.id;}
      return stonecutterRecipes(game,input);
    }
    patterns(){
      return loomPatterns766(game,win.get(0),win.get(1),win.get(2));
    }
    grid(){
      const stone=win.type==='minecraft:stonecutter';
      const entries=stone?this.recipes():this.patterns();
      return {stone,entries,x:stone?52:60,y:stone?14:13,w:stone?16:14,h:stone?18:14,rows:stone?3:4};
    }
    icon(gui,id,x,y,width=5,height=10,layers=null){
      const key='loom/'+game.assets.version+'/'+(layers?JSON.stringify(layers):id);
      let tex=game.assets.textures.get(key);
      if(!tex){const image=composeBanner(game.assets,layers||bannerLayers766(game,7,[{pattern:{patternId:id},colorId:15}]));if(!image)return;tex=game.assets.makeTexture(key,image.width,image.height,image.data);}
      gui.blit(tex,x,y,1,1,20,40,tex.width,tex.height,width,height);
    }
    drawBackground(gui,mx,my){
      super.drawBackground(gui);
      const x=this.guiLeft,y=this.guiTop;
      if(win.type==='minecraft:grindstone'){
        if((win.get(0)||win.get(1))&&!win.get(2))gui.blit(this.tex,x+92,y+31,176,0,28,21);
      }else if(win.type==='minecraft:cartography'){
        const second=win.get(1),name=second?game.items.name(second.id):'',input=win.get(0);
        const map=input?game.items.mapId(input):undefined,texture=game.entityRenderer.mapTexture(map,true);
        const locked=game.items.maps.get(map)?.locked;
        const invalid=locked&&['paper','glass_pane'].includes(name)||name==='paper'&&game.items.maps.get(map)?.scale>=4;
        if(invalid)gui.blit(this.tex,x+35,y+31,226,132,28,21);
        // CartographyTableScreen.renderMap: MapRenderer in item-frame mode at the preview scale; the texture
        // carries MAP_MARGIN pixels around the map for edge decorations, and names are drawn over it
        const drawMap=(dx,dy,size)=>{if(!texture)return;const s=size/128,m=MAP_MARGIN*s;gui.blit(texture,x+dx-m,y+dy-m,0,0,128,128,128,128,size+2*m,size+2*m);
          for(const l of game.entityRenderer.mapLabels?.(map,true)||[]){gui.pushMatrix();gui.translate(x+dx+l.x*s,y+dy+l.y*s);gui.scaleBy(l.k*s,l.k*s);gui.rect(-1,-1,l.width,l.bottom,0x80000000);gui.text(l.text,0,0,0xffffff,false);gui.popMatrix();}};
        if(name==='paper'&&!invalid){gui.blit(this.tex,x+67,y+13,176,66,66,66);drawMap(85,31,128*.226);}
        else if(name==='map'){
          gui.blit(this.tex,x+83,y+13,176,132,50,66);drawMap(86,16,128*.34);
          gui.blit(this.tex,x+67,y+29,176,132,50,66);drawMap(70,32,128*.34);
        }else{
          gui.blit(this.tex,x+67,y+13,176,0,66,66);drawMap(71,17,128*.45);
          if(name==='glass_pane')gui.sprite('container/cartography_table/locked',x+118,y+60,10,14); // 1.20.2+ lock icon
        }
      }else{
        const grid=this.grid(),{stone,entries,w,h,rows}=grid;
        const max=Math.max(0,Math.ceil(entries.length/4)-rows);this.row=clamp(this.row,0,max);
        const scroll=max?this.row/max:0;
        gui.blit(this.tex,x+119,y+(stone?15:13)+Math.floor(41*scroll),stone?(max?176:188):(entries.length?232:244),0,12,15);
        if(!stone){
          for(const [slot,sx,sy] of definition.slots.slice(0,3))if(!win.get(slot))gui.blit(this.tex,x+sx,y+sy,176+slot*16,0,16,16);
          const output=win.get(3);if(output){
            const layers=itemBannerLayers766(game,output);
            this.icon(gui,0,x+141,y+8,20,40,layers);
          }
        }
        for(let j=0;j<rows*4;j++){
          const index=this.row*4+j;if(index>=entries.length)break;
          const gx=x+grid.x+j%4*w,gy=y+grid.y+Math.floor(j/4)*h;
          const selected=win.properties[0]===index;
          const hovered=inside(mx,my,gx,gy,w,h);
          gui.blit(this.tex,gx,gy,0,166+(selected?h:hovered?h*2:0),w,h);
          if(stone)game.itemRenderer.drawItem(gui,entries[index].data.result,gx,gy+2,false);
          else this.icon(gui,entries[index],gx+4,gy+2);
        }
      }
    }
    extraMouseDown(mx,my,button){
      if(button!==0||!['minecraft:stonecutter','minecraft:loom'].includes(win.type))return false;
      const grid=this.grid(),{entries,w,h,rows}=grid,x=mx-this.guiLeft,y=my-this.guiTop;
      if(inside(x,y,grid.x,grid.y,w*4,h*rows)){
        const index=this.row*4+Math.floor((x-grid.x)/w)+Math.floor((y-grid.y)/h)*4;
        if(index<entries.length){game.send(C.menuButton(win.id,index));game.sound.playUi(grid.stone?'ui.stonecutter.select_recipe':'ui.loom.select_pattern',1);}
        return true;
      }
      if(inside(x,y,119,9,12,56)){this.scrolling=true;this.mouseMove(mx,my);return true;}
      return false;
    }
    mouseMove(mx,my){
      if(this.scrolling){const g=this.grid(),max=Math.max(0,Math.ceil(g.entries.length/4)-g.rows);this.row=Math.round(clamp((my-this.guiTop-g.y-7.5)/41,0,1)*max);return;}
      super.mouseMove(mx,my);
    }
    mouseUp(...args){this.scrolling=false;super.mouseUp(...args);}
    wheel(delta){if(['minecraft:stonecutter','minecraft:loom'].includes(win.type)){const g=this.grid();this.row=clamp(this.row+delta,0,Math.max(0,Math.ceil(g.entries.length/4)-g.rows));}}
    renderExtraTooltip(gui,mx,my){
      if(win.type!=='minecraft:stonecutter'||game.inventory.cursor)return;
      const g=this.grid(),x=mx-this.guiLeft-g.x,y=my-this.guiTop-g.y;
      if(x<0||y<0||x>=64||y>=54)return;
      const recipe=g.entries[this.row*4+Math.floor(x/16)+Math.floor(y/18)*4];
      if(recipe)gui.tooltip(game.items.tooltip(recipe.data.result,game.settings.advancedItemTooltips),mx,my);
    }
  }
  return new WorkstationScreen();

  function createMerchantScreen(game,win){
    class NativeMerchantScreen extends ContainerScreen {
      constructor(){super(game,win);this.xSize=276;this.index=0;this.row=0;this.scrolling=false;this.slotPos=[[0,136,37],[1,162,37],[2,220,37]];
        for(let i=0;i<27;i++)this.slotPos.push([3+i,108+i%9*18,84+Math.floor(i/9)*18]);
        for(let i=0;i<9;i++)this.slotPos.push([30+i,108+i*18,142]);}
      // MerchantMenu.tryMoveItems (postButtonClick, client side too): payment items go back to the inventory, then
      // matching stacks are pulled from the inventory (slots 3-38) into empty payment slots, up to a full stack
      tryMoveItems(i){
        const trades=win.tradeData?.trades||[];if(i<0||i>=trades.length)return;
        for(const slot of [0,1]){const it=win.get(slot);if(!it)continue;if(!win.mergeItemStack(it,3,39,true))return;win.put(slot,it.count>0?it:null);}
        if(win.get(0)||win.get(1))return;
        const t=trades[i],matches=(cost,it)=>it.id===cost.id&&(!(cost.nbt||cost.components)||stackable(cost,it));
        const fill=(slot,cost)=>{
          for(let j=3;j<39;j++){
            const it=win.get(j);if(!it||!matches(cost,it))continue;const cur=win.get(slot);if(cur&&!stackable(it,cur))continue;
            const max=win.maxStack(it),n=Math.min(max-(cur?cur.count:0),it.count),out={...it,count:(cur?cur.count:0)+n};
            it.count-=n;win.put(j,it.count>0?it:null);win.put(slot,out);if(out.count>=max)break;
          }
        };
        fill(0,t.a);if(t.b)fill(1,t.b);
      }
      // MerchantContainer.getFutureXp: the XP of the offer the payment slots currently satisfy (0 without a result)
      futureXp(trades){
        if(!win.get?.(2))return 0;const a=win.get(0),b=win.get(1),ok=(cost,have)=>!cost?!have||true:have&&have.id===cost.id&&have.count>=cost.count;
        const sel=trades[this.index];if(sel&&!sel.disabled&&ok(tradeCost(sel,game.items.maxStack(sel.a)),a)&&(!sel.b||ok(sel.b,b)))return sel.xp||0;
        const any=trades.find(t=>!t.disabled&&ok(tradeCost(t,game.items.maxStack(t.a)),a)&&(!t.b||ok(t.b,b)));return any?.xp||0;
      }
      onTradeList(data){this.index=clamp(this.index,0,Math.max(0,data.trades.length-1));win.selectedTrade=this.index;this.row=clamp(this.row,0,Math.max(0,data.trades.length-7));}
      // Native 1.20.6 MerchantScreen: villager.png background plus container/villager/* sprites
      drawBackground(gui,mx,my){
        const x=this.guiLeft,y=this.guiTop,data=win.tradeData,trades=data?.trades||[];
        gui.blit('gui/container/villager.png',x,y,0,0,276,166,512,256);
        if(trades[this.index]?.disabled)gui.sprite('container/villager/out_of_stock',x+83+99,y+35,28,21);
        if(!trades.length)return;
        // renderScroller: integer step math, the last page pinned to the bottom
        const steps=trades.length+1-7;
        if(steps>1){const rest=139-(27+(steps-1)*139/steps|0),step=1+(rest/steps|0)+(139/steps|0);this.row=clamp(this.row,0,steps-1);const off=this.row===steps-1?113:Math.min(113,this.row*step);gui.sprite('container/villager/scroller',x+94,y+18+off,6,27);}
        else{this.row=0;gui.sprite('container/villager/scroller_disabled',x+94,y+18,6,27);}
        for(let j=0;j<7;j++){
          const t=trades[this.row+j];if(!t)break;
          const by=y+18+j*20,iy=y+17+j*20+2;
          gui.button(x+5,by,88,20,'',inside(mx,my,x+5,by,88,20),true);
          const cost=tradeCost(t,game.items.maxStack(t.a));
          // renderAndDecorateCostA: the discounted cost, or the struck-through base count beside it
          game.itemRenderer.drawItem(gui,cost,x+10,iy,false);
          if(cost.count===t.a.count)game.itemRenderer.drawOverlay(gui,cost,x+10,iy);
          else{game.itemRenderer.drawOverlay(gui,t.a,x+10,iy,t.a.count===1?'1':null);game.itemRenderer.drawOverlay(gui,cost,x+24,iy,cost.count===1?'1':null);gui.sprite('container/villager/discount_strikethrough',x+17,iy+12,9,2);}
          if(t.b)game.itemRenderer.drawItem(gui,t.b,x+40,iy);
          gui.sprite(t.disabled?'container/villager/trade_arrow_out_of_stock':'container/villager/trade_arrow',x+60,iy+3,10,9);
          game.itemRenderer.drawItem(gui,t.out,x+73,iy);
        }
        // renderProgressBar (VillagerData thresholds 0/10/70/150/250)
        const level=data?.villagerLevel||0;
        if(data?.isRegularVillager&&level<5){
          gui.sprite('container/villager/experience_bar_background',x+136,y+16,102,5);
          const thresholds=[0,10,70,150,250],lo=level>=1?thresholds[level-1]:0,hi=thresholds[Math.max(1,level)]??250;
          if(level>=1&&data.experience>=lo){
            const per=102/(hi-lo),cur=Math.min(Math.floor(per*(data.experience-lo)),102);
            gui.spriteRegion('container/villager/experience_bar_current',102,5,0,0,x+136,y+16,cur,5);
            const xp=this.futureXp(trades);
            if(xp>0){const add=Math.min(Math.floor(xp*per),102-cur);gui.spriteRegion('container/villager/experience_bar_result',102,5,cur,0,x+136+cur,y+16,add,5);}
          }
        }
      }
      drawForeground(gui){
        // renderLabels: merchant.title ("%s - %s") with the level name while 0 < level <= 5 and the bar shows
        const data=win.tradeData,level=data?.villagerLevel,title=data?.isRegularVillager&&level>0&&level<=5?game.assets.translate('merchant.title',[win.title,game.assets.translate('merchant.level.'+level)]):win.title;
        this.title(gui,title,187-Math.floor(gui.textWidth(title)/2),6);
        const label=game.assets.translate('merchant.trades');this.title(gui,label,53-Math.floor(gui.textWidth(label)/2),6);
        this.title(gui,game.assets.translate('container.inventory'),107,72);
      }
      extraMouseDown(mx,my,button){
        if(button!==0)return false;
        const x=mx-this.guiLeft,y=my-this.guiTop,trades=win.tradeData?.trades||[];
        // TradeOfferButton (a Button: click sound) -> postButtonClick
        if(inside(x,y,5,18,88,140)){const index=this.row+Math.floor((y-18)/20);if(Math.floor((y-18)/20)<trades.length&&index<trades.length){game.sound.playUi('ui.button.click',1);this.index=index;win.selectedTrade=index;this.tryMoveItems(index);game.send(C.selectTrade(index));}return true;}
        if(inside(x,y,94,18,6,139)&&trades.length>7){this.scrolling=true;this.mouseMove(mx,my);return true;}return false;
      }
      // mouseDragged: (int)(((y - top - 18 - 13.5) / 112) * max + 0.5), clamped after
      mouseMove(mx,my){if(this.scrolling){const max=Math.max(0,(win.tradeData?.trades.length||0)-7);this.row=clamp(Math.trunc((my-this.guiTop-18-13.5)/112*max+0.5),0,max);return;}super.mouseMove(mx,my);}
      mouseUp(...args){this.scrolling=false;super.mouseUp(...args);}
      wheel(delta){this.row=clamp(this.row+delta,0,Math.max(0,(win.tradeData?.trades.length||0)-7));}
      renderExtraTooltip(gui,mx,my){
        if(game.inventory.cursor)return;
        const x=mx-this.guiLeft,y=my-this.guiTop,data=win.tradeData,trades=data?.trades||[];
        // MerchantScreen.render: an out-of-stock trade that can restock explains itself over the result arrow
        if(trades[this.index]?.disabled&&data?.canRestock&&inside(x,y,186,35,22,21)){gui.tooltip([game.assets.translate('merchant.deprecated')],mx,my);return;}
        if(!inside(x,y,5,18,88,140))return;
        const t=trades[this.row+Math.floor((y-18)/20)];if(!t)return;
        // TradeOfferButton.renderToolTip: cost A left of x+20, cost B between x+30 and x+50, the result right of x+65
        const bx=x-5,item=bx<20?tradeCost(t,game.items.maxStack(t.a)):bx>30&&bx<50?t.b:bx>65?t.out:null;
        if(item)gui.tooltip(game.items.tooltip(item,game.settings.advancedItemTooltips),mx,my);
      }
    }
    return new NativeMerchantScreen();
  }
}

class LecternScreen extends BookScreen {
  constructor(game,win){
    super(game,{id:game.assets.itemsByName.get('written_book')?.id||0,count:1},false);
    this.container=win;this.isContainer=true;this.book=null;
  }
  init(){super.init();this.buttons=this.buttons.filter(b=>b!==this.nextBtn&&b!==this.prevBtn);
    this.buttons[0].w=98;this.buttons[0].x=this.width/2-100;
    if(this.game.gameMode!==2&&this.game.gameMode!==3)this.buttons.push(new Button(3,this.width/2+2,196,98,20,this.game.assets.translate('lectern.take_book'),()=>this.game.send(C.menuButton(this.container.id,3))));
    if(this.game.gameMode===2||this.game.gameMode===3)this.buttons[0].w=200;
    this.buttons.push(this.nextBtn,this.prevBtn);
    this.prevBtn.onClick=()=>this.game.send(C.menuButton(this.container.id,1));
    this.nextBtn.onClick=()=>this.game.send(C.menuButton(this.container.id,2));
  }
  render(gui,mx,my){
    const book=this.container.get(0);
    if(book!==this.book){
      this.book=book;
      this.pages=book?new BookScreen(this.game,book,false).pages:[''];
    }
    this.page=clamp(this.container.properties[0]||0,0,Math.max(0,this.pages.length-1));this.updateButtons();super.render(gui,mx,my);
  }
  close(){ContainerClose(this);}
}
function ContainerClose(screen){
  const g=screen.game;g.send(C.closeWindow(screen.container.id));g.window=null;g.inventory.cursor=null;g.screens.open(null);
}
