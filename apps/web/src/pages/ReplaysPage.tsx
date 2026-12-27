import { useCallback, useEffect, useState } from 'react';
import { getMission } from '@shadow-front/game-core';
import { Flag } from '../components/Flag';
import { MAX_REPLAYS, deleteReplay, listReplays, readReplay, type ReplayInfo } from '../game/replays';
import { useApp } from '../stores/appStore';
import { useT } from '../i18n';
import { MISSION_LABEL, matchTime } from './labels';

/** v0.32: the matches that can be watched again. */
export function ReplaysPage() {
  const go = useApp((s) => s.go);
  const watchReplay = useApp((s) => s.watchReplay);
  const t = useT();
  const [replays, setReplays] = useState<ReplayInfo[] | null>(null);
  const [error, setError] = useState('');
  /** Deleting asks once more on the same button. */
  const [asking, setAsking] = useState<string | null>(null);
  const refresh = useCallback(() => listReplays().then(setReplays), []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const watch = async (info: ReplayInfo) => {
    const r = await readReplay(info).catch(() => undefined);
    if (r) watchReplay(r, 'replays');
    else setError('This replay could not be loaded.');
  };
  const remove = async (id: string) => {
    if (asking !== id) return setAsking(id);
    setAsking(null);
    await deleteReplay(id).catch(() => setError('This replay could not be deleted.'));
    await refresh();
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,#1a2118_0%,#0b0e11_70%)] p-6">
      <div className="panel flex max-h-full w-[820px] max-w-full flex-col overflow-auto p-6">
        <div className="mb-1 flex items-baseline justify-between">
          <h2 className="font-display text-3xl font-bold tracking-widest text-gray-100">{t('Replays')}</h2>
          <button className="btn" onClick={() => go('menu')}>
            {t('◀ Back')}
          </button>
        </div>
        <p className="mb-5 text-sm text-gray-400">
          {t('Your last {n} finished matches. Watch them from any side, or without fog.', { n: MAX_REPLAYS })}
        </p>
        {error && <div className="mb-3 text-sm text-red-300">{t(error)}</div>}
        {replays?.length === 0 && <p className="text-sm text-gray-400">{t('No replays yet: finish a match first.')}</p>}
        <ul className="flex flex-col gap-2">
          {replays?.map((r) => (
            <li
              key={r.id}
              data-testid="replay"
              className="flex items-center gap-3 rounded border border-graphite-600 bg-graphite-900/80 px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="truncate font-display text-base font-bold tracking-wider text-gray-100">
                  <span className={r.victory ? 'text-mil-400' : 'text-alert-500'}>{t(r.victory ? 'VICTORY' : 'DEFEAT')}</span>
                  {' · '}
                  {t(getMission(r.campaignMission ?? undefined)?.title ?? MISSION_LABEL[r.mission])} · {t(r.mapName)}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 text-xs text-gray-300">
                  {r.players
                    .filter((p) => !p.raider)
                    .map((p, i) => (
                      <span key={i} className="flex items-center gap-1">
                        <Flag faction={p.faction} />
                        {p.name}
                      </span>
                    ))}
                </div>
                <div className="text-xs text-gray-400">
                  {r.online && `${t('Online')} · `}
                  {t('Match time {time}', { time: matchTime(r.sec) })} ·{' '}
                  {new Date(r.playedAt).toLocaleString(t.lang === 'vi' ? 'vi-VN' : 'en-GB')}
                </div>
              </div>
              <button className="btn" onClick={() => void remove(r.id)}>
                {t(asking === r.id ? 'Really delete?' : 'Delete')}
              </button>
              <button className="btn btn-primary" onClick={() => void watch(r)}>
                {t('▶ Watch')}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
