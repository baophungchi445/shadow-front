import { useEffect, useRef } from 'react';
import type { GameController } from './GameController';
import { Battle3D } from './render3d/battle';
import { loadModels } from './render3d/models';
import type { SceneSettings } from './scenes/BattleScene';

interface Props {
  controller: GameController;
  settings: SceneSettings;
  /** 3D cannot start (no WebGL 2, or the models could not be downloaded). */
  onUnsupported: () => void;
}

/** Mounts the 3D battlefield for the given controller; settings changes apply live. */
export function ThreeGame({ controller, settings, onUnsupported }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<SceneSettings>({ ...settings });

  useEffect(() => {
    Object.assign(live.current, settings);
  }, [settings]);

  const unsupported = useRef(onUnsupported);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let battle: Battle3D | null = null;
    let gone = false;
    loadModels()
      .then(() => {
        if (gone) return;
        battle = new Battle3D(el, controller, live.current);
        // Development-only hook for automated browser checks.
        if (import.meta.env.DEV) (window as unknown as { __b3d?: Battle3D }).__b3d = battle;
      })
      .catch((e) => {
        console.error('3D renderer failed to start', e);
        if (!gone) unsupported.current();
      });
    return () => {
      gone = true;
      battle?.dispose();
    };
  }, [controller]);

  return <div ref={host} className="absolute inset-0 overflow-hidden" />;
}
