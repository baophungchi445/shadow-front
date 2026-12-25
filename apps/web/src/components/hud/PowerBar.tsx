import type { GameController } from '../../game/GameController';
import type { HudSnapshot } from '../../game/hudModel';
import { useT } from '../../i18n';
import { keyLabel } from '../../game/keybinds';
import { useApp } from '../../stores/appStore';
import { hex } from '../Icon';
import { POWER_ICONS } from './powerIcons';


const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Commander powers beside the console, and the countdown of every known superweapon. */
export function PowerBar({ hud, controller }: { hud: HudSnapshot; controller: GameController }) {
  const t = useT();
  const key = useApp((s) => keyLabel(s.settings.keybinds.commandTree));
  return (
    <div className="absolute right-[280px] top-14 flex flex-col items-end gap-1.5" data-testid="powers">
      <button
        onClick={() => (controller.treeOpen = !controller.treeOpen)}
        title={`${t('Command tree')} (${key})\n${t('Spend command points to unlock and improve powers')}`}
        className={`cameo pointer-events-auto relative h-9 w-12 overflow-hidden ${hud.tree.open ? 'is-on' : ''}`}
        data-testid="tree-button"
      >
        <span className={`font-display text-base font-bold ${hud.tree.points ? 'animate-pulse text-warn-400' : 'text-gray-400'}`}>★ {hud.tree.points}</span>
        <span className="absolute bottom-0 left-0 h-0.5 bg-warn-500" style={{ width: `${Math.round(hud.tree.progress * 100)}%` }} />
      </button>
      {hud.powers.map((p) => (
        <button
          key={p.id}
          disabled={!p.ready}
          onClick={() => controller.aimPower(p.id)}
          title={`${t(p.name)} (F${p.slot}) · ${t('Level {n}', { n: p.level })}\n${t(p.description)}${p.reason ? `\n${t.msg(p.reason)}` : ''}`}
          className={`cameo pointer-events-auto relative h-12 w-12 overflow-hidden ${p.active ? 'is-on' : ''} ${p.reason ? 'opacity-45' : ''}`}
        >
          <svg viewBox="0 0 24 24" className={`absolute inset-1.5 ${p.ready ? 'fill-warn-400' : 'fill-gray-400'}`}>
            <path d={POWER_ICONS[p.id]} />
          </svg>
          {!p.ready && !p.reason && (
            <>
              <span className="absolute inset-x-0 top-0 bg-black/65" style={{ height: `${Math.round((1 - p.charge) * 100)}%` }} />
              <span className="absolute inset-x-0 bottom-0 bg-black/75 text-center text-[10px] tabular-nums text-gray-100">
                {clock(p.seconds)}
              </span>
            </>
          )}
          {p.ready && <span className="absolute left-1 top-0 text-[10px] font-bold text-white">F{p.slot}</span>}
        </button>
      ))}
      {hud.superweapons.map((s) => (
        <div
          key={`${s.player}-${s.power}`}
          className="rounded border border-alert-500/60 bg-graphite-900/90 px-2 py-0.5 text-xs text-gray-200"
          title={t(s.power)}
        >
          <span className="mr-1.5 inline-block h-2 w-2 rounded-sm" style={{ background: hex(s.color) }} />
          {s.name} · {t(s.power)}{' '}
          <span className={`font-bold tabular-nums ${s.seconds ? 'text-warn-400' : 'animate-pulse text-alert-500'}`}>
            {s.seconds ? clock(s.seconds) : t('READY')}
          </span>
        </div>
      ))}
    </div>
  );
}
