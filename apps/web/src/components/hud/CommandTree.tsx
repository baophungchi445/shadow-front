import type { GameController } from '../../game/GameController';
import type { HudSnapshot } from '../../game/hudModel';
import { useT } from '../../i18n';
import { POWER_ICONS } from './powerIcons';

const BRANCHES = [
  ['recon', 'Reconnaissance and drones'],
  ['air', 'Air force'],
  ['strategic', 'Strategic weapons'],
  ['nation', 'Weapon of your nation'],
] as const;

/** Command tree: points earned in battle unlock and improve the commander powers. The battle goes on behind it. */
export function CommandTree({ hud, controller }: { hud: HudSnapshot; controller: GameController }) {
  const t = useT();
  if (!hud.tree.open) return null;
  const branches = BRANCHES.filter(([b]) => hud.tree.powers.some((p) => p.branch === b));
  return (
    <div
      className="panel pointer-events-auto absolute left-[calc(50%-140px)] top-16 z-20 w-[900px] max-w-[calc(100%-300px)] -translate-x-1/2 p-3"
      data-testid="command-tree"
    >
      <div className="mb-2 flex items-center gap-3">
        <span className="panel-title">{t('Command tree')}</span>
        <span className={`font-display text-lg font-bold tabular-nums ${hud.tree.points ? 'text-warn-400' : 'text-gray-400'}`}>★ {hud.tree.points}</span>
        <span className="h-1.5 flex-1 overflow-hidden rounded bg-black/60" title={t('Experience toward the next point: destroy enemies, or wait')}>
          <span className="block h-full bg-warn-500" style={{ width: `${Math.round(hud.tree.progress * 100)}%` }} />
        </span>
        <button className="btn px-2 py-0.5 text-xs" onClick={() => (controller.treeOpen = false)}>
          {t('Close')}
        </button>
      </div>
      <div className={`grid gap-2 ${branches.length > 3 ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {branches.map(([branch, label]) => (
          <div key={branch} className="flex flex-col gap-2">
            <div className="text-center text-xs font-semibold text-mil-300">{t(label)}</div>
            {hud.tree.powers
              .filter((p) => p.branch === branch)
              .map((p) => (
                <div key={p.id} className={`rounded border p-2 ${p.level ? 'border-warn-500/50 bg-graphite-850' : 'border-graphite-700 bg-graphite-900'}`}>
                  <div className="flex items-center gap-2" title={t(p.description)}>
                    <svg viewBox="0 0 24 24" className={`h-7 w-7 shrink-0 ${p.level ? 'fill-warn-400' : 'fill-gray-500'}`} aria-hidden="true">
                      <path d={POWER_ICONS[p.id]} />
                    </svg>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-semibold leading-tight text-gray-100">{t(p.name)}</div>
                      <div className="text-[10px] text-gray-400">{t('needs {name}', { name: t(p.requires) })}</div>
                    </div>
                  </div>
                  <ul className="my-1.5 space-y-0.5 text-[11px] leading-tight">
                    {p.levels.map((l, i) => (
                      <li key={i} className={i < p.level ? 'text-mil-300' : i === p.level ? 'text-gray-200' : 'text-gray-500'}>
                        {i < p.level ? '✔' : `${i + 1}.`} {t(l.note)}
                      </li>
                    ))}
                  </ul>
                  {p.level < p.levels.length && (
                    <button
                      className="btn w-full px-2 py-0.5 text-xs"
                      disabled={!!p.error}
                      onClick={() => controller.learn(p.id)}
                      data-testid={`learn-${p.id}`}
                    >
                      {t(p.level ? 'Upgrade' : 'Unlock')} · ★ {p.levels[p.level].cost}
                    </button>
                  )}
                  {p.error && p.level < p.levels.length && <div className="mt-0.5 text-center text-[10px] text-gray-500">{t.msg(p.error)}</div>}
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}
