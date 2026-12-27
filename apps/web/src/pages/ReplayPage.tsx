import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TICK_RATE } from '@shadow-front/game-data';
import { GameController, REPLAY_SPEEDS, type MatchState, type ReplaySource } from '../game/GameController';
import { snapshotHud } from '../game/hudModel';
import type { Replay } from '../game/replays';
import { useApp } from '../stores/appStore';
import { useHud } from '../stores/hudStore';
import { useThumbs } from '../stores/thumbStore';
import { translate, useT } from '../i18n';
import { TopBar } from '../components/hud/TopBar';
import { Minimap } from '../components/hud/Minimap';
import { SelectionPanel } from '../components/hud/BottomPanels';
import { ObjectivesPanel } from '../components/hud/ObjectivesPanel';
import { FpsCounter } from '../components/hud/FpsCounter';
import { Flag } from '../components/Flag';
import { hex } from '../components/Icon';
import { matchTime } from './labels';

const PhaserGame = lazy(() => import('../game/PhaserGame').then((m) => ({ default: m.PhaserGame })));
const ThreeGame = lazy(() => import('../game/ThreeGame').then((m) => ({ default: m.ThreeGame })));

/** Buttons that jump back and forth (seconds). */
const HOPS = [-60, -10, 10, 60] as const;

/** v0.32: a finished match, played again from its orders. */
export function ReplayPage({ replay }: { replay: Replay }) {
  const t = useT();
  const settings = useApp((s) => s.settings);
  const back = useApp((s) => s.replayBack);
  const go = useApp((s) => s.go);
  const { hud, toasts, setHud, pushToast, reset } = useHud();
  const source = useMemo<ReplaySource>(() => ({ log: replay.log, snapshots: new Map() }), [replay]);
  /** Where the match shown was started: at its beginning, or at a snapshot after a jump back. */
  const [from, setFrom] = useState<MatchState | null>(null);
  const [round, setRound] = useState(0);
  const last = useRef<GameController | null>(null);
  const controller = useMemo(() => {
    void round;
    return new GameController(replay.log.config, from, null, source);
  }, [replay, source, from, round]);

  const { end } = replay.log;
  const tick = controller.world.tick;

  const jump = useCallback(
    (to: number) => {
      const target = Math.max(0, Math.min(end, Math.round(to)));
      const now = controller.world.tick;
      let near = -1;
      for (const at of source.snapshots.keys()) if (at <= target && at > near) near = at;
      if (target >= now && near <= now + 2 * 60 * TICK_RATE) {
        controller.seekTo = target > now ? target : null;
        return;
      }
      last.current = controller;
      wanted.current = target;
      setFrom(near < 0 ? null : source.snapshots.get(near)!);
      setRound((n) => n + 1);
    },
    [controller, source, end],
  );
  const wanted = useRef<number | null>(null);

  useEffect(() => {
    // After a jump: the same camera, side and speed as before.
    const old = last.current;
    last.current = null;
    if (old) {
      controller.cameraAt = old.cameraAt;
      controller.speed = old.speed;
      controller.paused = old.paused;
      controller.setView(old.view);
    } else {
      reset();
      useThumbs.getState().clear();
    }
    if (wanted.current !== null && wanted.current > controller.world.tick) controller.seekTo = wanted.current;
    wanted.current = null;
    const offMsg = controller.events.on('message', (m) => pushToast(m));
    const timer = setInterval(() => setHud(snapshotHud(controller)), 100);
    if (import.meta.env.DEV) (window as unknown as { __sf?: GameController }).__sf = controller;
    setHud(snapshotHud(controller));
    return () => {
      clearInterval(timer);
      offMsg();
      controller.destroy();
    };
  }, [controller, pushToast, reset, setHud]);

  useEffect(() => controller.sfx.setVolume(settings.volume), [controller, settings.volume]);
  useEffect(() => {
    const v = controller.voices;
    v.volume = settings.voiceVolume;
    v.language = settings.language;
    v.translate = (s) => translate(settings.language, s);
    v.onRadio = (on) => controller.sfx.play(on ? 'radioOn' : 'radioOff');
  }, [controller, settings.voiceVolume, settings.language]);

  const toggle = useCallback(() => {
    if (controller.ended) return jump(0);
    controller.paused = !controller.paused;
    setHud(snapshotHud(controller));
  }, [controller, jump, setHud]);

  const pauseKey = settings.keybinds.pause;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || (e.code !== 'F10' && e.code !== pauseKey)) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, pauseKey]);

  const sides = replay.info.players.map((p, id) => ({ ...p, id })).filter((p) => !p.raider);
  const world = controller.world;
  const differs = controller.playback?.differs ?? null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-graphite-950">
      <Suspense fallback={null}>
        {settings.renderer === '3d' ? (
          <ThreeGame
            controller={controller}
            settings={settings}
            onUnsupported={() => useApp.getState().updateSettings({ renderer: '2d' })}
          />
        ) : (
          <PhaserGame controller={controller} settings={settings} />
        )}
      </Suspense>
      {settings.fpsCounter && <FpsCounter />}

      {hud && (
        <div className="pointer-events-none absolute inset-0">
          <TopBar hud={hud} />

          <aside
            className="console pointer-events-auto absolute inset-y-0 right-0 flex w-[272px] flex-col gap-2 overflow-y-auto p-2"
            data-testid="replay-side"
          >
            <div className="console-well p-1.5">
              <div className="panel-title mb-0.5 truncate">{t(hud.mapName)}</div>
              <Minimap controller={controller} size={240} />
            </div>
            <div className="panel-title mt-1">{t('Watch from the side of')}</div>
            <button
              className={`console-key px-2 py-1.5 text-left text-sm ${controller.view === null ? 'is-on' : ''}`}
              onClick={() => controller.setView(null)}
              data-testid="view-all"
            >
              👁 {t('Everything (no fog)')}
            </button>
            {sides.map((p) => {
              const me = world.players[p.id];
              return (
                <button
                  key={p.id}
                  className={`console-key px-2 py-1.5 text-left ${controller.view === p.id ? 'is-on' : ''}`}
                  onClick={() => {
                    controller.setView(p.id);
                    controller.centerOnBase();
                  }}
                  data-testid={`view-${p.id}`}
                >
                  <div className="flex items-center gap-1.5 text-sm">
                    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: hex(p.color) }} />
                    <Flag faction={p.faction} />
                    <span className={`truncate ${me.defeated ? 'line-through opacity-60' : ''}`}>{p.name}</span>
                    <span className="ml-auto text-xs text-gray-500">{t('Team {n}', { n: p.team + 1 })}</span>
                  </div>
                  <div className="mt-1 grid grid-cols-4 gap-1 text-center text-[11px] tabular-nums text-gray-300">
                    <span title={t('Credits')}>◆ {Math.floor(me.credits).toLocaleString()}</span>
                    <span title={t('Units')}>👥 {world.playerUnits(p.id).length}</span>
                    <span title={t('Buildings')}>🏠 {world.playerBuildings(p.id).length}</span>
                    <span title={t('Kills')}>⚔ {me.stats.kills}</span>
                  </div>
                </button>
              );
            })}
            <button className="btn mt-auto" onClick={() => go(back)} data-testid="replay-exit">
              {t('Close the replay')}
            </button>
          </aside>

          {hud.objectives && (
            <div className="absolute left-2 top-14">
              <ObjectivesPanel objectives={hud.objectives} />
            </div>
          )}

          <div className="absolute left-[calc(50%-136px)] top-16 flex -translate-x-1/2 flex-col items-center gap-1.5">
            {differs !== null && (
              <div className="rounded border border-warn-500/60 bg-graphite-900/90 px-3 py-1 text-xs text-warn-400" data-testid="replay-differs">
                {t('This match was played with another version of the game: from {time} on the replay may show a different battle.', {
                  time: matchTime(Math.floor(differs / TICK_RATE)),
                })}
              </div>
            )}
            {toasts.map((m) => (
              <div
                key={m.id}
                className={`toast-in rounded border bg-graphite-900/90 px-3 py-1 font-display text-sm font-semibold tracking-wide shadow-lg ${
                  m.tone === 'info' ? 'border-mil-600/60 text-mil-300' : 'border-warn-500/60 text-warn-400'
                }`}
              >
                {t.msg(m.text)}
              </div>
            ))}
          </div>

          {hud.selection.kind !== 'none' && (
            <div className="absolute bottom-[92px] left-2 h-[148px]">
              <SelectionPanel sel={hud.selection} controller={controller} />
            </div>
          )}

          <div className="console-panel pointer-events-auto absolute bottom-2 left-2 right-[280px] px-3 py-2" data-testid="replay-bar">
            <Timeline end={end} tick={tick} target={controller.seekTo} onJump={jump} />
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <button className="btn btn-primary w-28 px-2 py-1 text-sm" onClick={toggle} data-testid="replay-play">
                {t(controller.ended ? '↺ From the start' : controller.paused ? '▶ Play' : '❚❚ Pause')}
              </button>
              {HOPS.map((s) => (
                <button key={s} className="console-key px-2 py-1 text-xs" onClick={() => jump(tick + s * TICK_RATE)}>
                  {s > 0 ? `+${s}s` : `−${-s}s`}
                </button>
              ))}
              <span className="ml-2 text-xs text-gray-400">{t('Speed')}</span>
              {REPLAY_SPEEDS.map((s) => (
                <button
                  key={s}
                  className={`console-key px-2 py-1 text-xs ${hud.speed === s ? 'is-on' : ''}`}
                  onClick={() => controller.setSpeed(s)}
                >
                  ×{s}
                </button>
              ))}
              <span className="ml-auto font-display text-sm tabular-nums text-gray-200" data-testid="replay-time">
                {controller.seekTo !== null && (
                  <span className="mr-3 text-xs text-warn-400">
                    {t('Going to {time}…', { time: matchTime(Math.floor(controller.seekTo / TICK_RATE)) })}
                  </span>
                )}
                {controller.ended && <span className="mr-3 text-xs text-warn-400">{t('End of the replay')}</span>}
                {matchTime(Math.floor(tick / TICK_RATE))} / {matchTime(Math.floor(end / TICK_RATE))}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The whole match as a bar; the jump happens when the handle is let go. */
function Timeline({ end, tick, target, onJump }: { end: number; tick: number; target: number | null; onJump: (to: number) => void }) {
  const t = useT();
  const [held, setHeld] = useState<number | null>(null);
  const release = () => {
    if (held !== null) onJump(held);
    setHeld(null);
  };
  return (
    <input
      type="range"
      className="block w-full cursor-pointer accent-lime-500"
      min={0}
      max={end}
      value={held ?? target ?? tick}
      aria-label={t('Time in the match')}
      onChange={(e) => setHeld(Number(e.target.value))}
      onPointerUp={release}
      onKeyUp={release}
      onBlur={release}
    />
  );
}
