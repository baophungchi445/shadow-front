import type { GameController } from '../../game/GameController';
import type { HudSnapshot } from '../../game/hudModel';
import { useT } from '../../i18n';
import { hex } from '../Icon';

const ICONS: Record<HudSnapshot['powers'][number]['id'], string> = {
  'recon-scan': 'M12 3a9 9 0 1 0 9 9h-2a7 7 0 1 1-7-7Zm0 4a5 5 0 1 0 5 5h-2a3 3 0 1 1-3-3Zm.7 4.3L20 4l-1.4-1.4-7.3 7.3a2 2 0 1 0 1.4 1.4Z',
  airstrike: 'M11 2h2l1 6 8 4v2l-8-2-.5 4 2.5 2v1H8v-1l2.5-2L10 12l-8 2v-2l8-4ZM5 17h2v3l-1 2-1-2Zm12 0h2v3l-1 2-1-2Z',
  'missile-strike': 'M12 1c2 2 3 5 3 8v6l3 4v2l-4-2h-4l-4 2v-2l3-4V9c0-3 1-6 3-8Zm-1.4 19h2.8L12 24Z',
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Commander powers beside the console, and the countdown of every known superweapon. */
export function PowerBar({ hud, controller }: { hud: HudSnapshot; controller: GameController }) {
  const t = useT();
  return (
    <div className="absolute right-[280px] top-14 flex flex-col items-end gap-1.5" data-testid="powers">
      {hud.powers.map((p, i) => (
        <button
          key={p.id}
          disabled={!p.ready}
          onClick={() => controller.aimPower(p.id)}
          title={`${t(p.name)} (F${i + 1})\n${t(p.description)}${p.reason ? `\n${t.msg(p.reason)}` : ''}`}
          className={`cameo pointer-events-auto relative h-12 w-12 overflow-hidden ${p.active ? 'is-on' : ''} ${p.reason ? 'opacity-45' : ''}`}
        >
          <svg viewBox="0 0 24 24" className={`absolute inset-1.5 ${p.ready ? 'fill-warn-400' : 'fill-gray-400'}`}>
            <path d={ICONS[p.id]} />
          </svg>
          {!p.ready && !p.reason && (
            <>
              <span className="absolute inset-x-0 top-0 bg-black/65" style={{ height: `${Math.round((1 - p.charge) * 100)}%` }} />
              <span className="absolute inset-x-0 bottom-0 bg-black/75 text-center text-[10px] tabular-nums text-gray-100">
                {clock(p.seconds)}
              </span>
            </>
          )}
          {p.ready && <span className="absolute left-1 top-0 text-[10px] font-bold text-white">F{i + 1}</span>}
        </button>
      ))}
      {hud.superweapons.map((s) => (
        <div
          key={s.player}
          className="rounded border border-alert-500/60 bg-graphite-900/90 px-2 py-0.5 text-xs text-gray-200"
          title={t('Ballistic Missile')}
        >
          <span className="mr-1.5 inline-block h-2 w-2 rounded-sm" style={{ background: hex(s.color) }} />
          {s.name}{' '}
          <span className={`font-bold tabular-nums ${s.seconds ? 'text-warn-400' : 'animate-pulse text-alert-500'}`}>
            {s.seconds ? clock(s.seconds) : t('READY')}
          </span>
        </div>
      ))}
    </div>
  );
}
