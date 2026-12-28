import { powersOf } from '@shadow-front/game-data';
import type { GameController } from './GameController';
import { actionFor, type HotkeyAction } from './keybinds';

/** In-game keyboard commands, shared by the 2D and 3D battlefield (camera keys stay with each renderer). */
export class Hotkeys {
  private lastGroupKey = { n: -1, time: 0 };

  constructor(
    private readonly ctrl: GameController,
    /** Live settings object (key bindings can change during a match). */
    private readonly settings: { keybinds: Record<HotkeyAction, string> },
  ) {}

  onKey(e: KeyboardEvent): void {
    const c = this.ctrl;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (e.repeat || tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (c.paused) return;
    const digit = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    if (digit) {
      const n = Number(digit[1]);
      if (e.ctrlKey) {
        e.preventDefault();
        c.setGroup(n);
      } else if (c.recallGroup(n)) {
        const now = performance.now();
        if (this.lastGroupKey.n === n && now - this.lastGroupKey.time < 350) {
          const u = c.selectedOwnUnits()[0];
          if (u) c.centerOn(u.x, u.y);
        }
        this.lastGroupKey = { n, time: now };
      }
      return;
    }
    const action = actionFor(this.settings.keybinds, e.code);
    // A replay is only watched.
    if (c.replay && ((action && action !== 'alert' && action !== 'selectArmy' && action !== 'selectType') || /^F\d/.test(e.code))) return;
    // While placing a building, the Retreat key (R) rotates it instead.
    if (c.placing && action === 'retreat') {
      c.rotatePlacement();
      return;
    }
    switch (action) {
      case 'attackMove':
        if (c.selectedOwnUnits().length) c.commandMode = 'attackMove';
        return;
      case 'patrol':
        if (c.selectedOwnUnits().length) c.commandMode = 'patrol';
        return;
      case 'unload':
        c.unloadSelected();
        c.deploySelected();
        return;
      case 'formation':
        c.nextFormation();
        return;
      case 'smoke':
        if (c.selectedOwnUnits().some((u) => u.def.smoke)) c.commandMode = 'smoke';
        return;
      case 'ability':
        c.nextAbility();
        return;
      case 'commandTree':
        if (!e.ctrlKey && !e.metaKey) c.treeOpen = !c.treeOpen;
        return;
      case 'stop':
        c.stopSelected();
        return;
      case 'hold':
        c.holdSelected();
        return;
      case 'retreat':
        c.retreatSelected();
        return;
      case 'selectArmy':
        if (!e.ctrlKey && !e.shiftKey) c.selectAllArmy();
        return;
      case 'selectType':
        if (!e.ctrlKey && !e.metaKey) c.selectSameType();
        return;
      case 'mark':
        c.aimMark(null);
        return;
      case 'alert':
        e.preventDefault();
        c.jumpToAlertOrBase();
        return;
      default:
        break;
    }
    const power = /^F([1-9])$/.exec(e.code);
    const aimed = power && powersOf(c.human.faction)[Number(power[1]) - 1];
    if (aimed) {
      e.preventDefault();
      c.aimPower(aimed);
      return;
    }
    switch (e.code) {
      case 'Minus':
      case 'NumpadSubtract':
        c.stepSpeed(-1);
        break;
      case 'Equal':
      case 'NumpadAdd':
        c.stepSpeed(1);
        break;
      case 'Escape':
        if (c.placing) c.cancelPlacement();
        else if (c.commandMode !== 'none') c.commandMode = 'none';
        else if (c.treeOpen) c.treeOpen = false;
        else c.setSelection([]);
        break;
    }
  }
}
