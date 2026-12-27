import { useEffect, useRef, useState } from 'react';
import type { FactionId } from '@shadow-front/shared-types';
import { ABILITIES, FACTIONS } from '@shadow-front/game-data';
import { FpsCounter } from '../components/hud/FpsCounter';
import { useT } from '../i18n';
import { useApp } from '../stores/appStore';
import { useThumbs } from '../stores/thumbStore';
import { Sfx } from './audio';
import { loadModels } from './render3d/models';
import { Showcase, type ShowItem, type ShowMode } from './render3d/showcase';
import { renderThumbs } from './render3d/thumbs';

/** 3D view of the unit or building selected in the army codex, still or in action; also takes the pictures of the list. */
export function CodexStage({ item, faction }: { item: ShowItem; faction: FactionId }) {
  const t = useT();
  const { graphicsQuality3d, volume, fpsCounter } = useApp((s) => s.settings);
  const host = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState<Showcase | null>(null);
  const [failed, setFailed] = useState(false);
  const [mode, setMode] = useState<ShowMode>('model');
  const sfx = useRef<Sfx | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let gone = false;
    let made: Showcase | null = null;
    const sound = (sfx.current = new Sfx());
    loadModels()
      .then(() => {
        if (gone) return;
        made = new Showcase(el, graphicsQuality3d, sound);
        setShow(made);
        if (import.meta.env.DEV) (window as unknown as { __show?: Showcase }).__show = made;
      })
      .catch((e) => {
        console.error('3D codex failed to start', e);
        if (!gone) setFailed(true);
      });
    return () => {
      gone = true;
      made?.dispose();
      sound.destroy();
      setShow(null);
    };
  }, [graphicsQuality3d]);

  useEffect(() => sfx.current?.setVolume(volume), [volume, show]);

  const { kind, id } = item;
  useEffect(() => show?.show({ kind, id } as ShowItem, faction, mode), [show, kind, id, faction, mode]);

  useEffect(() => {
    if (!show) return;
    useThumbs.getState().clear();
    const stop = renderThumbs(faction, FACTIONS[faction].color, 176);
    return () => {
      stop();
      useThumbs.getState().clear();
    };
  }, [show, faction]);

  const play = (m: ShowMode) => {
    sfx.current?.unlock();
    setMode(m);
  };

  return (
    <div className="relative h-full w-full overflow-hidden rounded border border-graphite-600 bg-black">
      <div ref={host} className="absolute inset-0" />
      {!show && (
        <div className="absolute inset-0 grid place-items-center text-sm text-gray-400">
          {t(failed ? '3D view is not available on this device' : 'Loading 3D models…')}
        </div>
      )}
      {show && (
        <>
          {fpsCounter && <FpsCounter className="right-3 top-3" />}
          <div className="absolute left-3 top-3 flex gap-2">
            <button className={`btn ${mode === 'model' ? 'btn-primary' : ''}`} onClick={() => play('model')}>
              {t('3D model')}
            </button>
            <button className={`btn ${mode === 'demo' ? 'btn-primary' : ''}`} onClick={() => play('demo')}>
              ▶ {t(item.kind === 'unit' ? 'Weapon demo' : 'In action')}
            </button>
            {mode === 'demo' && item.kind === 'unit' && (
              <button className="btn text-warn-400" onClick={() => show.ability()}>
                ★ {t(ABILITIES[item.id].name)}
              </button>
            )}
          </div>
          <div className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-white/60">{t('Drag to turn · wheel to zoom')}</div>
        </>
      )}
    </div>
  );
}
