import { useCallback, useEffect, useState } from 'react';
import { getMission } from '@shadow-front/game-core';
import { deleteSave, listSaves, loadable, type SaveInfo } from '../game/saves';
import { useApp } from '../stores/appStore';
import { useT } from '../i18n';
import { MISSION_LABEL, matchTime } from './labels';

export function SavesPage() {
  const go = useApp((s) => s.go);
  const resumeMatch = useApp((s) => s.resumeMatch);
  const t = useT();
  const [saves, setSaves] = useState<SaveInfo[] | null>(null);
  const [error, setError] = useState('');
  /** Deleting asks once more on the same button. */
  const [asking, setAsking] = useState<string | null>(null);
  const refresh = useCallback(() => listSaves().then(setSaves), []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const load = async (id: string) => {
    if (!(await resumeMatch(id))) setError('This saved game could not be loaded.');
  };
  const remove = async (id: string) => {
    if (asking !== id) return setAsking(id);
    setAsking(null);
    try {
      await deleteSave(id);
    } catch {
      setError('This saved game could not be deleted.');
    }
    await refresh();
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,#1a2118_0%,#0b0e11_70%)] p-6">
      <div className="panel flex max-h-full w-[760px] max-w-full flex-col overflow-auto p-6">
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="font-display text-3xl font-bold tracking-widest text-gray-100">{t('Saved games')}</h2>
          <button className="btn" onClick={() => go('menu')}>
            {t('◀ Back')}
          </button>
        </div>
        {error && <div className="mb-3 text-sm text-red-300">{t(error)}</div>}
        {saves?.length === 0 && <p className="text-sm text-gray-400">{t('No saved games yet.')}</p>}
        <ul className="flex flex-col gap-2">
          {saves?.map((s) => {
            const mission = getMission(s.campaignMission ?? undefined);
            return (
              <li
                key={s.id}
                data-testid="save"
                className="flex items-center gap-3 rounded border border-graphite-600 bg-graphite-900/80 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-base font-bold tracking-wider text-gray-100">
                    {t(mission?.title ?? MISSION_LABEL[s.mission])} · {t(s.mapName)}
                  </div>
                  <div className="text-xs text-gray-400">
                    {s.auto && <span className="text-warn-400">{t('Autosave')} · </span>}
                    {t('Match time {time}', { time: matchTime(s.sec) })} ·{' '}
                    {new Date(s.savedAt).toLocaleString(t.lang === 'vi' ? 'vi-VN' : 'en-GB')}
                  </div>
                  {!loadable(s) && (
                    <div className="text-xs text-warn-400">{t('Made by another version of the game.')}</div>
                  )}
                </div>
                <button className="btn" onClick={() => void remove(s.id)}>
                  {t(asking === s.id ? 'Really delete?' : 'Delete')}
                </button>
                <button className="btn btn-primary" disabled={!loadable(s)} onClick={() => void load(s.id)}>
                  {t('Load')}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
