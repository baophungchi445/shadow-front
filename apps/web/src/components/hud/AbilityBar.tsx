import type { GameController } from '../../game/GameController';
import type { HudSnapshot } from '../../game/hudModel';
import { keyLabel } from '../../game/keybinds';
import { useApp } from '../../stores/appStore';
import { useT } from '../../i18n';
import { Icon } from '../Icon';

/** Special abilities of the selected unit types, above the command panel. */
export function AbilityBar({ hud, controller }: { hud: HudSnapshot; controller: GameController }) {
  const t = useT();
  const key = useApp((s) => keyLabel(s.settings.keybinds.ability));
  if (!hud.abilities.length) return null;
  return (
    <div className="absolute bottom-[162px] left-[304px] right-[290px] flex flex-wrap gap-1.5" data-testid="abilities">
      {hud.abilities.map((a) => (
        <button
          key={a.unit}
          disabled={!a.ready}
          onClick={() => controller.startAbility(a.unit)}
          title={`${t(a.name)}${a.next ? ` (${key})` : ''}\n${t(a.description)}`}
          className={`cameo pointer-events-auto relative flex h-9 items-center gap-1.5 overflow-hidden pl-1 pr-2 ${a.active ? 'is-on' : ''}`}
        >
          <Icon id={a.unit} className="h-8 w-8 shrink-0" />
          <span className={`text-xs font-semibold ${a.lasting ? 'text-mil-400' : a.ready ? 'text-warn-400' : 'text-gray-400'}`}>
            {t(a.name)}
          </span>
          {a.count > 1 && (
            <span className="text-[10px] tabular-nums text-gray-300">
              {a.ready}/{a.count}
            </span>
          )}
          {!a.ready && <span className="text-xs tabular-nums text-gray-200">{a.seconds}s</span>}
          {a.next && <kbd className="rounded bg-graphite-950 px-1 text-[10px] text-gray-300">{key}</kbd>}
          {!a.ready && (
            <span className="absolute bottom-0 left-0 h-0.5 bg-warn-500" style={{ width: `${Math.round(a.charge * 100)}%` }} />
          )}
        </button>
      ))}
    </div>
  );
}
