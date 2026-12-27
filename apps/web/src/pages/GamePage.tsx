import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MatchConfig } from '@shadow-front/shared-types';
import { TICK_RATE } from '@shadow-front/game-data';
import { MouseLock } from '../game/mouseLock';
import { GameController, type MatchResult, type MatchState } from '../game/GameController';
import { dropAutosave, writeSave } from '../game/saves';
import { writeReplay, type Replay } from '../game/replays';
import { snapshotHud } from '../game/hudModel';
import { useApp } from '../stores/appStore';
import { keyLabel } from '../game/keybinds';
import { useHud } from '../stores/hudStore';
import { useOnline } from '../game/online';
import { OnlineStatus } from '../components/hud/OnlineStatus';
import { MatchChat } from '../components/hud/Chat';
import { useThumbs } from '../stores/thumbStore';
import { TopBar } from '../components/hud/TopBar';
import { Sidebar } from '../components/hud/Sidebar';
import { AbilityBar } from '../components/hud/AbilityBar';
import { CommandTree } from '../components/hud/CommandTree';
import { PowerBar } from '../components/hud/PowerBar';
import { CommandPanel, SelectionPanel } from '../components/hud/BottomPanels';
import { FullscreenButton, VolumeSlider } from './InfoPages';
import { ObjectivesPanel } from '../components/hud/ObjectivesPanel';
import { FpsCounter } from '../components/hud/FpsCounter';
import { GraphicsSettings } from '../components/GraphicsSettings';
import { translate, useT } from '../i18n';

// Each renderer is a large download: only the one in use is loaded.
const PhaserGame = lazy(() => import('../game/PhaserGame').then((m) => ({ default: m.PhaserGame })));
const ThreeGame = lazy(() => import('../game/ThreeGame').then((m) => ({ default: m.ThreeGame })));

/** Match time between automatic saves. */
const AUTOSAVE_TICKS = 2 * 60 * TICK_RATE;

/** v0.32: the finished match, to be watched again. */
function replayOf(c: GameController, r: MatchResult): Replay | null {
  const log = c.recording();
  if (!log) return null;
  const playedAt = Date.now();
  return {
    info: {
      id: `replay-${playedAt}`,
      playedAt,
      mapName: r.mapName,
      mission: r.mission,
      campaignMission: r.campaignMission,
      online: r.online,
      victory: r.victory,
      sec: r.durationSec,
      seat: c.seat,
      players: c.world.players.map(({ name, faction, team, color, raider }) => ({ name, faction, team, color, raider })),
    },
    log,
  };
}

export function GamePage({ match, saved }: { match: MatchConfig; saved: MatchState | null }) {
  const [net] = useState(() => useOnline.getState().match);
  const controller = useMemo(() => new GameController(match, saved, net), [match, saved, net]);
  /** Tick of the last save, by hand or automatic. */
  const savedTick = useRef(0);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const settings = useApp((s) => s.settings);
  const tr = useT();
  const finishMatch = useApp((s) => s.finishMatch);
  const go = useApp((s) => s.go);
  const { hud, toasts, menuOpen, setHud, pushToast, setMenuOpen, reset } = useHud();

  const save = useCallback(
    async (auto: boolean): Promise<boolean> => {
      const before = savedTick.current;
      savedTick.current = controller.world.tick;
      try {
        await writeSave(auto, () => ({
          info: {
            mapName: controller.world.map.name,
            mission: controller.config.mission,
            campaignMission: controller.config.campaignMission ?? null,
            sec: Math.floor(controller.world.tick / TICK_RATE),
            seed: controller.config.seed,
          },
          match: { config: controller.config, state: controller.save() },
        }));
        return true;
      } catch (e) {
        console.warn('Saving failed', e);
        // Automatic saves try again after the usual time, not every second.
        if (!auto) savedTick.current = before;
        return false;
      }
    },
    [controller],
  );

  // v0.30: a hidden tab draws no frames, but its army fights on: it plays when the orders arrive.
  useEffect(() => {
    if (!net) return;
    let last = performance.now();
    net.onTurn = () => {
      const now = performance.now();
      if (document.hidden) controller.update(now - last);
      last = now;
    };
    net.onMark = (m) => controller.showMark(m);
    return () => {
      net.onTurn = null;
      net.onMark = null;
    };
  }, [controller, net]);

  // Automatic saves: every two minutes of play, and when the player looks away or closes the tab.
  useEffect(() => {
    savedTick.current = controller.world.tick;
    const due = (ticks: number) => {
      if (controller.saveable && controller.world.tick - savedTick.current >= ticks) void save(true);
    };
    const timer = setInterval(() => due(AUTOSAVE_TICKS), 1000);
    const onHide = () => {
      if (document.visibilityState === 'hidden') due(5 * TICK_RATE);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [controller, save]);

  useEffect(() => {
    reset();
    // Pictures of the last match may show another faction or colour.
    useThumbs.getState().clear();
    const offMsg = controller.events.on('message', (m) => pushToast(m));
    const offOver = controller.events.on('gameOver', (r) => {
      dropAutosave(controller.config.seed).catch(() => {});
      const replay = replayOf(controller, r);
      if (replay) writeReplay(replay).catch((e) => console.warn('The replay could not be kept', e));
      // Let the final explosions play before switching screens.
      setTimeout(() => finishMatch(r, replay), 2500);
      pushToast({ text: r.victory ? 'VICTORY' : 'DEFEAT', tone: r.victory ? 'info' : 'alert' });
    });
    const timer = setInterval(() => setHud(snapshotHud(controller)), 100);
    // Development-only hook for automated browser smoke tests.
    if (import.meta.env.DEV) (window as unknown as { __sf?: GameController }).__sf = controller;
    setHud(snapshotHud(controller));
    pushToast({
      text: saved
        ? 'Welcome back, Commander.'
        : controller.config.campaignMission && controller.config.mission !== 'tutorial'
          ? `Mission: ${controller.objectivesTitle}. Objectives are on the left.`
          : controller.config.mission === 'survival'
            ? `Hold out against ${controller.config.survival?.waves ?? 10} enemy waves. The first wave arrives in 3 minutes.`
            : controller.config.mission === 'tutorial'
              ? 'Welcome, Commander. Follow the objectives on the left.'
              : 'Commander, establish your base. Build a Power Plant first.',
      tone: 'info',
    });
    return () => {
      clearInterval(timer);
      offMsg();
      offOver();
      controller.destroy();
    };
  }, [controller, saved, finishMatch, pushToast, reset, setHud]);

  useEffect(() => {
    controller.sfx.setVolume(settings.volume);
  }, [controller, settings.volume]);

  useEffect(() => {
    const v = controller.voices;
    v.volume = settings.voiceVolume;
    v.language = settings.language;
    v.translate = (s) => translate(settings.language, s);
    v.onRadio = (on) => controller.sfx.play(on ? 'radioOn' : 'radioOff');
  }, [controller, settings.voiceVolume, settings.language]);

  useEffect(() => {
    controller.formation = settings.formation;
    controller.onFormation = (f) => useApp.getState().updateSettings({ formation: f });
    return () => {
      controller.onFormation = null;
    };
  }, [controller, settings.formation]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'F10' || e.code === useApp.getState().settings.keybinds.pause) {
        e.preventDefault();
        const open = !useHud.getState().menuOpen;
        controller.paused = open;
        setMenuOpen(open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [controller, setMenuOpen]);

  // The mouse stays in the match, except while the menu is open.
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!settings.lockMouse || menuOpen || !root.current) return;
    const lock = new MouseLock(root.current, (seen) => {
      // Esc frees the mouse and the browser may keep the key press to itself: do what the key does in the game.
      if (useHud.getState().chatOpen) return useHud.getState().setChatOpen(false);
      const busy = controller.placing || controller.commandMode !== 'none' || controller.treeOpen || controller.selection.size > 0;
      if (busy || seen) {
        if (!seen) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
        pushToast({ text: 'Mouse released: click the battlefield to continue', tone: 'info' });
        return;
      }
      controller.paused = true;
      setMenuOpen(true);
    });
    return () => lock.dispose();
  }, [controller, settings.lockMouse, menuOpen, pushToast, setMenuOpen]);

  const openMenu = (open: boolean) => {
    controller.paused = open;
    setMenuOpen(open);
  };

  const saveByHand = async () => {
    setSaving(true);
    const ok = await save(false);
    setSaving(false);
    setSaveFailed(!ok);
    if (ok) pushToast({ text: 'Game saved', tone: 'info' });
  };

  /** Leaves the match with an autosave; if that fails, the player decides whether to leave anyway. */
  const quit = async () => {
    if (net) {
      go('menu');
      useOnline.getState().quit();
      return;
    }
    if (!saveFailed && controller.saveable) {
      setSaving(true);
      const ok = await save(true);
      setSaving(false);
      if (!ok) return setSaveFailed(true);
    }
    go('menu');
  };

  return (
    <div ref={root} className="relative h-full w-full overflow-hidden bg-graphite-950">
      <Suspense fallback={null}>
        {settings.renderer === '3d' ? (
          <ThreeGame
            controller={controller}
            settings={settings}
            onUnsupported={() => {
              useApp.getState().updateSettings({ renderer: '2d' });
              pushToast({ text: '3D graphics are not available on this device: using 2D', tone: 'warn' });
            }}
          />
        ) : (
          <PhaserGame controller={controller} settings={settings} />
        )}
      </Suspense>
      {settings.fpsCounter && <FpsCounter />}
      {net && <OnlineStatus net={net} behind={controller.behind} tick={controller.world.tick} onLeave={() => void quit()} />}

      {hud && (
        <div className="pointer-events-none absolute inset-0">
          <TopBar hud={hud} />
          <Sidebar hud={hud} controller={controller} onMenu={() => openMenu(true)} />
          <PowerBar hud={hud} controller={controller} />
          <AbilityBar hud={hud} controller={controller} />
          <CommandTree hud={hud} controller={controller} />
          {net && <MatchChat hud={hud} controller={controller} />}

          {hud.objectives && (
            <div className="absolute left-2 top-14">
              <ObjectivesPanel objectives={hud.objectives} />
            </div>
          )}

          <div className="absolute left-[calc(50%-136px)] top-16 flex -translate-x-1/2 flex-col items-center gap-1.5">
            {toasts.map((t) => (
              <div
                key={t.id}
                className={`toast-in rounded border px-3 py-1 font-display text-sm font-semibold tracking-wide shadow-lg ${
                  t.tone === 'alert'
                    ? 'border-alert-500/70 bg-alert-500/20 text-red-200'
                    : t.tone === 'warn'
                      ? 'border-warn-500/60 bg-graphite-900/90 text-warn-400'
                      : 'border-mil-600/60 bg-graphite-900/90 text-mil-300'
                }`}
              >
                {tr.msg(t.text)}
              </div>
            ))}
          </div>

          <div className="absolute bottom-2 left-2 right-[280px] flex h-[148px] items-end gap-2">
            <SelectionPanel sel={hud.selection} controller={controller} />
            <CommandPanel sel={hud.selection} controller={controller} mode={hud.commandMode} />
          </div>
        </div>
      )}

      {menuOpen && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60">
          <div className="panel w-96 p-5">
            <div className="mb-1 font-display text-2xl font-bold tracking-widest text-gray-100">{tr(net ? 'MENU' : 'PAUSED')}</div>
            <div className="mb-4 text-xs text-gray-400">
              {net
                ? tr('An online match cannot be paused: the battle goes on.')
                : tr('Simulation is paused. Press {key} / F10 to resume.', { key: keyLabel(settings.keybinds.pause) })}
            </div>
            <div className="mb-4 space-y-3 text-sm">
              <VolumeSlider />
              <GraphicsSettings />
            </div>
            <div className="flex flex-col gap-2">
              <button className="btn btn-primary" onClick={() => openMenu(false)}>
                {tr('Resume')}
              </button>
              {!net && (
                <button className="btn" disabled={saving || !controller.saveable} onClick={() => void saveByHand()}>
                  {tr('Save game')}
                </button>
              )}
              {saveFailed && (
                <div className="text-xs text-red-300">{tr('The game could not be saved in this browser.')}</div>
              )}
              <FullscreenButton />
              <button
                className="btn"
                onClick={() => {
                  openMenu(false);
                  controller.surrender();
                }}
              >
                {tr('Surrender')}
              </button>
              <button className="btn" disabled={saving} onClick={() => void quit()}>
                {tr(net ? 'Leave the match (the computer takes over)' : saveFailed ? 'Quit without saving' : 'Save and quit to main menu')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
