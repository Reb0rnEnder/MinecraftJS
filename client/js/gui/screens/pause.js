import {ConfirmLinkScreen} from './chat.js';
import { draftReportHandled } from './reporting.js';
// GuiIngameMenu
import { tr } from '../i18n.js';
import { Screen } from './manager.js';
import { Button } from '../widgets.js';

export class PauseScreen extends Screen {
  narrationTitle() { return tr('menu.game'); } // Screen.getNarrationMessage
  constructor(game) {
    super(game);
  }

  init() {
    const g = this.game;
    const cx = this.width / 2, y = this.height / 4;
    this.buttons.push(new Button(4, cx - 100, y + 24 - 16, 200, 20, tr('menu.returnToGame'), () => this.close()));
    // 1.12: advancements replaced achievements
    this.buttons.push(new Button(5, cx - 100, y + 48 - 16, 98, 20, tr('gui.advancements'), () => g.openAdvancements(this)));
    this.buttons.push(new Button(6, cx + 2, y + 48 - 16, 98, 20, tr('gui.stats'), () => {
      import('./stats.js').then((m) => g.screens.open(new m.StatsScreen(g, this)));
    }));
    this.buttons.push(new Button(12,cx-100,y+72-16,98,20,tr('menu.sendFeedback'),()=>g.screens.open(new ConfirmLinkScreen(g,this,'https://aka.ms/javafeedback?ref=game',true))));
    this.buttons.push(new Button(13,cx+2,y+72-16,98,20,tr('menu.reportBugs'),()=>g.screens.open(new ConfirmLinkScreen(g,this,'https://aka.ms/snapshotbugs?ref=game',true))));
    this.buttons.push(new Button(0, cx - 100, y + 96 - 16, 98, 20, tr('menu.options'), () => {
      import('./options.js').then((m) => g.screens.open(new m.OptionsScreen(g, this)));
    }));
    const lan = new Button(7, cx + 2, y + 96 - 16, 98, 20, tr('menu.shareToLan'));
    lan.enabled = false;
    this.buttons.push(lan);
    // PauseScreen: disconnecting first offers to keep editing an unsent chat report draft
    this.buttons.push(new Button(1, cx - 100, y + 120 - 16, 200, 20, tr('menu.disconnect'), (b) => { b.enabled = false; draftReportHandled(g, this, () => g.disconnect(false), true); }));
    // Touch and controller players have no inventory key, so Bedrock's menu route gets one extra row.
    // Keyboard and mouse players keep the vanilla pause menu exactly as it is.
    if (g.input.touch || g.input.pad) {
      this.buttons.push(new Button(8, cx - 100, y + 144 - 16, 200, 20, tr('container.inventory'), () => {
        this.close();
        g.openInventory();
      }));
    }
  }

  renderContent(gui) {
    gui.textCentered(tr('menu.game'), this.width / 2, 40, 0xffffff);
  }
}

// F3+Escape releases input without drawing the pause menu. Remote servers keep ticking.
export class InvisiblePauseScreen extends Screen {
  constructor(game){super(game);this.background='none';}
  render(){}
}
