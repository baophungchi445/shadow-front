import { useEffect, useState } from 'react';
import { GraphicsSettings } from '../components/GraphicsSettings';
import MODEL_CREDITS from '../game/render3d/assets/credits.json';
import type { PlayStyle } from '@shadow-front/shared-types';
import { rememberedStyles } from '@shadow-front/game-ai';
import { useApp } from '../stores/appStore';
import {
  ACTION_LABELS,
  DEFAULT_KEYS,
  HOTKEY_ACTIONS,
  keyLabel,
  rebind,
  type HotkeyAction,
} from '../game/keybinds';
import { LANGUAGES, useT, type Language } from '../i18n';

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  const go = useApp((s) => s.go);
  const t = useT();
  return (
    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,#1a2118_0%,#0b0e11_70%)] p-6">
      <div className="panel flex max-h-full w-[1040px] flex-col p-6">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-display text-3xl font-bold tracking-widest text-gray-100">{t(title)}</h2>
          <button className="btn" onClick={() => go('menu')}>
            {t('◀ Back')}
          </button>
        </div>
        <div className="min-h-0 overflow-auto pr-1">{children}</div>
      </div>
    </div>
  );
}

export function VolumeSlider() {
  const { settings, updateSettings } = useApp();
  const t = useT();
  const row = (label: string, value: number, set: (v: number) => void, testId: string) => (
    <label className="flex items-center justify-between gap-4">
      <span>{t(label)}</span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        data-testid={testId}
        onChange={(e) => set(Number(e.target.value))}
      />
      <span className="w-8 tabular-nums text-gray-400">{Math.round(value * 100)}</span>
    </label>
  );
  return (
    <div className="space-y-3">
      {row('Effects volume', settings.volume, (v) => updateSettings({ volume: v }), 'sfx-volume')}
      {row('Music volume', settings.musicVolume, (v) => updateSettings({ musicVolume: v }), 'music-volume')}
      {row('Voice volume', settings.voiceVolume, (v) => updateSettings({ voiceVolume: v }), 'voice-volume')}
    </div>
  );
}

/** Toggles browser fullscreen for the whole page. */
export function FullscreenButton() {
  const t = useT();
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };
  return (
    <button className="btn" onClick={toggle} data-testid="fullscreen">
      {t('⛶ Toggle fullscreen')}
    </button>
  );
}

/** Fixed mouse / camera controls (not rebindable). */
const FIXED_CONTROLS: [string, string][] = [
  ['Left click / drag', 'Select unit or building / box select (Shift adds)'],
  ['Double click', 'Select all units of that type on screen'],
  ['Right click', 'Move · attack · get in · set rally point'],
  ['Ctrl + right click', 'Force fire: keep shooting at that spot (forest, city blocks, fog)'],
  ['Ctrl+1–9 / 1–9', 'Assign / recall group (double tap centres camera)'],
  ['WASD / arrows / screen edge / middle drag', 'Pan camera'],
  ['Mouse wheel', 'Zoom'],
  ['[ / ]', 'Turn camera 90° (3D)'],
  ['- / =', 'Game speed 0.5× – 3×'],
  ['Click, click / drag (walls)', 'Build a wall from one end to the other'],
  ['Shift + click (placing)', 'Place several buildings, carry on a wall'],
  ['Esc', 'Cancel placement / command / selection, release the mouse'],
];

/** Rebindable hotkeys: click a key, then press the new key (Esc cancels). */
function KeybindTable() {
  const { settings, updateSettings } = useApp();
  const [waiting, setWaiting] = useState<HotkeyAction | null>(null);
  const [note, setNote] = useState('');
  const t = useT();
  useEffect(() => {
    if (!waiting) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setWaiting(null);
        return;
      }
      const next = rebind(settings.keybinds, waiting, e.code);
      if (!next) {
        setNote(t('{key} is reserved (camera, groups, speed or menu).', { key: keyLabel(e.code) }));
        return;
      }
      setNote('');
      updateSettings({ keybinds: next });
      setWaiting(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [waiting, settings.keybinds, updateSettings, t]);
  return (
    <div>
      <table className="w-full text-xs" data-testid="keybinds">
        <tbody>
          {HOTKEY_ACTIONS.map((a) => (
            <tr key={a} className="border-t border-graphite-800">
              <td className="py-1 pr-3">
                <button
                  className={`btn min-w-[72px] px-2 py-0.5 font-mono text-xs ${waiting === a ? 'border-warn-500 text-warn-400' : 'text-warn-400'}`}
                  data-action={a}
                  onClick={() => setWaiting(waiting === a ? null : a)}
                >
                  {waiting === a ? t('press a key…') : keyLabel(settings.keybinds[a])}
                </button>
              </td>
              <td className="text-gray-300">{t(ACTION_LABELS[a])}</td>
            </tr>
          ))}
          {FIXED_CONTROLS.map(([k, v]) => (
            <tr key={k} className="border-t border-graphite-800">
              <td className="py-1 pr-3 font-mono text-gray-400">{t(k)}</td>
              <td className="text-gray-400">{t(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {note && <div className="mt-1 text-xs text-warn-400">{note}</div>}
      <button
        className="btn mt-2 px-2 py-0.5 text-xs"
        onClick={() => updateSettings({ keybinds: { ...DEFAULT_KEYS } })}
      >
        {t('Reset keys to defaults')}
      </button>
    </div>
  );
}

/** v0.17.2: what each remembered habit is called. */
const HABIT_NAMES: Record<PlayStyle, string> = {
  rush: 'early attacks',
  turtle: 'heavy defenses',
  air: 'aircraft',
  naval: 'fleets',
};

export function SettingsPage() {
  const { settings, updateSettings, habits, forgetHabits } = useApp();
  const t = useT();
  const remembered = rememberedStyles(habits);
  return (
    <Shell title="Settings">
      <div className="max-w-md space-y-4 text-sm">
        <label className="flex items-center justify-between gap-4">
          <span>{t('Language')} / Language</span>
          <select
            className="field"
            value={settings.language}
            onChange={(e) => updateSettings({ language: e.target.value as Language })}
            data-testid="language"
          >
            {LANGUAGES.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center justify-between">
          <span>{t('Edge scrolling')}</span>
          <input
            type="checkbox"
            checked={settings.edgeScroll}
            onChange={(e) => updateSettings({ edgeScroll: e.target.checked })}
          />
        </label>
        <label className="flex items-center justify-between">
          <span>{t('Keep the mouse inside the game')}</span>
          <input
            type="checkbox"
            checked={settings.lockMouse}
            onChange={(e) => updateSettings({ lockMouse: e.target.checked })}
            data-testid="lock-mouse"
          />
        </label>
        <label className="flex items-center justify-between">
          <span>{t('Camera follows move orders')}</span>
          <input
            type="checkbox"
            checked={settings.followOrders}
            onChange={(e) => updateSettings({ followOrders: e.target.checked })}
            data-testid="follow-orders"
          />
        </label>
        <label className="flex items-center justify-between gap-4">
          <span>{t('Camera scroll speed')}</span>
          <input
            type="range"
            min={0.4}
            max={2}
            step={0.1}
            value={settings.scrollSpeed}
            onChange={(e) => updateSettings({ scrollSpeed: Number(e.target.value) })}
          />
          <span className="w-8 tabular-nums text-gray-400">{settings.scrollSpeed.toFixed(1)}</span>
        </label>
        <div className="space-y-1" data-testid="ai-memory">
          <label className="flex items-center justify-between">
            <span>{t('Hard AI remembers my play style')}</span>
            <input
              type="checkbox"
              checked={settings.aiMemory}
              onChange={(e) => updateSettings({ aiMemory: e.target.checked })}
            />
          </label>
          <div className="flex items-center justify-between gap-4 text-xs text-gray-500">
            <span>
              {remembered.length
                ? t('Remembered: {list}', { list: remembered.map((s) => t(HABIT_NAMES[s])).join(', ') })
                : t('Nothing remembered yet (a style seen in two skirmishes in a row becomes a habit).')}
            </span>
            {Object.values(habits).some((v) => v > 0) && (
              <button className="btn px-2 py-0.5 text-xs" onClick={forgetHabits}>
                {t('Forget')}
              </button>
            )}
          </div>
        </div>
        <label className="flex items-center justify-between gap-4">
          <span>{t('Mouse-wheel zoom speed')}</span>
          <input
            type="range"
            min={0.5}
            max={2}
            step={0.1}
            value={settings.zoomSpeed}
            onChange={(e) => updateSettings({ zoomSpeed: Number(e.target.value) })}
            data-testid="zoom-speed"
          />
          <span className="w-8 tabular-nums text-gray-400">{settings.zoomSpeed.toFixed(1)}</span>
        </label>
        <label className="flex items-center justify-between gap-4">
          <span>{t('Mouse drag-pan sensitivity')}</span>
          <input
            type="range"
            min={0.5}
            max={2}
            step={0.1}
            value={settings.panSensitivity}
            onChange={(e) => updateSettings({ panSensitivity: Number(e.target.value) })}
            data-testid="pan-sensitivity"
          />
          <span className="w-8 tabular-nums text-gray-400">{settings.panSensitivity.toFixed(1)}</span>
        </label>
        <GraphicsSettings />
        <VolumeSlider />
        <FullscreenButton />
        <section>
          <div className="panel-title mb-1 mt-4">{t('Controls')}</div>
          <KeybindTable />
        </section>
        <section data-testid="model-credits">
          <div className="panel-title mb-1 mt-4">{t('3D model credits')}</div>
          <p className="mb-2 text-xs text-gray-500">
            {t('Models from poly.pizza, recoloured, simplified and combined for this game. Thank you to their authors!')}
          </p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-gray-400">
            {MODEL_CREDITS.map((m) => (
              <li key={m.id}>
                <a className="hover:text-mil-300" href={`https://poly.pizza/m/${m.id}`} target="_blank" rel="noreferrer">
                  {m.title}
                </a>{' '}
                — {m.author} (
                <a
                  className="hover:text-mil-300"
                  href={
                    m.license.startsWith('CC0')
                      ? 'https://creativecommons.org/publicdomain/zero/1.0/'
                      : 'https://creativecommons.org/licenses/by/3.0/'
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  {m.license}
                </a>
                )
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Shell>
  );
}

export function MultiplayerPage() {
  return (
    <Shell title="Multiplayer">
      <div className="max-w-2xl space-y-3 text-sm text-gray-300">
        <p>
          Online Co-op (1–5 players vs AI) is scheduled for <b>Phase 6–7</b> of the roadmap. The NestJS +
          Socket.IO lobby server (<code>apps/server</code>) already supports rooms, ready state, faction
          selection and bot slots, but the authoritative match simulation and the in-game network sync are not
          implemented yet.
        </p>
        <p className="text-gray-500">
          This screen intentionally does not fake an online match. Use <b>Play</b> for a full offline skirmish
          against AI commanders, including AI allies on your team.
        </p>
      </div>
    </Shell>
  );
}
