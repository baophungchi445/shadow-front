import { useEffect, useState } from 'react';
import type { GameController } from '../../game/GameController';
import { GAME_SPEEDS } from '../../game/GameController';
import type { HudSnapshot, ProductionTab } from '../../game/hudModel';
import { useApp } from '../../stores/appStore';
import { keyLabel } from '../../game/keybinds';
import { useT } from '../../i18n';
import { Icon } from '../Icon';
import { TeamStatus } from './BottomPanels';
import { Minimap } from './Minimap';

type Tab = 'base' | 'defense' | ProductionTab['producer'];

const TABS: { id: Tab; icon: Parameters<typeof Icon>[0]['id']; label: string }[] = [
  { id: 'base', icon: 'headquarters', label: 'Base buildings' },
  { id: 'defense', icon: 'defense-turret', label: 'Defenses' },
  { id: 'barracks', icon: 'rifleman', label: 'Infantry' },
  { id: 'war-factory', icon: 'main-battle-tank', label: 'Vehicles' },
  { id: 'airfield', icon: 'fighter-jet', label: 'Aircraft' },
  { id: 'naval-yard', icon: 'destroyer', label: 'Ships' },
];

/** Command console on the right: radar, power, credits, and everything that can be built or trained, by tab. */
export function Sidebar({
  hud,
  controller,
  onMenu,
}: {
  hud: HudSnapshot;
  controller: GameController;
  onMenu: () => void;
}) {
  const t = useT();
  const [tab, setTab] = useState<Tab>('base');
  const rotateKey = useApp((s) => keyLabel(s.settings.keybinds.retreat));
  const low = hud.powerUsed > hud.powerProduced;
  const load = hud.powerProduced ? Math.min(1, hud.powerUsed / hud.powerProduced) : hud.powerUsed ? 1 : 0;

  // Selecting a producer opens its tab.
  const picked = hud.selection.kind === 'building' && hud.selection.own ? hud.selection.type : null;
  useEffect(() => {
    if (picked && TABS.some((x) => x.id === picked)) setTab(picked as Tab);
  }, [picked]);

  const production = hud.production.find((p) => p.producer === tab);
  return (
    <aside className="console pointer-events-auto absolute inset-y-0 right-0 flex w-[272px] flex-col gap-1.5 p-2" data-testid="sidebar">
      <div className="console-well flex gap-1.5 p-1.5">
        <div
          className="flex w-3 flex-col justify-end overflow-hidden rounded-sm bg-black"
          title={`${t('Power used / produced')}: ${hud.powerUsed}/${hud.powerProduced}`}
          data-testid="power"
        >
          <div
            className={`power-cells w-full transition-[height] ${low ? 'animate-pulse text-alert-500' : load > 0.85 ? 'text-warn-500' : 'text-lime-500'}`}
            style={{ height: `${Math.max(4, Math.round(load * 100))}%` }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="panel-title mb-0.5 flex justify-between">
            <span className="truncate">{hud.mapName}</span>
            <span className={low ? 'text-alert-500' : 'text-gray-400'}>
              ⚡{hud.powerUsed}/{hud.powerProduced}
            </span>
          </div>
          <Minimap controller={controller} size={224} />
        </div>
      </div>

      <div className="flex items-stretch gap-1.5">
        <div className="console-well flex flex-1 items-center justify-between px-2" title={t('Credits')}>
          <span className="text-warn-400">◆</span>
          <span className="credits font-display text-xl font-bold tabular-nums" data-testid="credits">
            {hud.credits.toLocaleString()}
          </span>
        </div>
        <button className="console-key px-3" onClick={onMenu} title={t('Menu (P / F10)')}>
          {t('☰ Menu')}
        </button>
      </div>
      <div className="flex gap-1" title={t('Game speed (- / =)')}>
        {GAME_SPEEDS.map((s) => (
          <button key={s} className={`console-key flex-1 py-0.5 text-xs ${hud.speed === s ? 'is-on' : ''}`} onClick={() => controller.setSpeed(s)}>
            ×{s}
          </button>
        ))}
      </div>

      <div className="flex gap-1" role="tablist">
        {TABS.map((x) => {
          const busy = hud.production.find((p) => p.producer === x.id)?.queue.length ?? 0;
          return (
            <button
              key={x.id}
              role="tab"
              aria-selected={tab === x.id}
              title={t(x.label)}
              onClick={() => setTab(x.id)}
              className={`console-key relative flex h-9 flex-1 items-center justify-center ${tab === x.id ? 'is-on' : ''}`}
            >
              <Icon id={x.icon} className="h-6 w-6" flat />
              {busy > 0 && <span className="absolute right-0.5 top-0 text-[10px] font-bold text-warn-400">{busy}</span>}
            </button>
          );
        })}
      </div>

      <div className="console-well flex min-h-0 flex-1 flex-col p-1.5">
        <div className="panel-title mb-1">
          {hud.placing ? (
            <span className="normal-case tracking-normal text-warn-400">
              {hud.wall
                ? t('Wall ×{n} · {cost} credits — click the other end', { n: hud.wall.count, cost: hud.wall.cost })
                : hud.placing === 'wall'
                  ? t('Click one end of the wall, then the other · right-click / Esc to cancel')
                  : t('Placing… {key}: rotate · right-click / Esc to cancel', { key: rotateKey })}
            </span>
          ) : (
            t(TABS.find((x) => x.id === tab)!.label)
          )}
        </div>
        <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-3 gap-1 overflow-y-auto">
          {(tab === 'base' || tab === 'defense') &&
            hud.build
              .filter((b) => b.defense === (tab === 'defense'))
              .map((b) => (
                <Cameo
                  key={b.type}
                  id={b.type}
                  name={t(b.name)}
                  cost={b.cost}
                  active={hud.placing === b.type}
                  available={b.available}
                  progress={b.constructing}
                  title={`${t(b.name)} — ${t('{cost} credits, {power} power', { cost: b.cost, power: `${b.power > 0 ? '+' : ''}${b.power}` })}${b.reason ? `\n${t.msg(b.reason)}` : ''}`}
                  onClick={() => controller.beginPlacement(b.type)}
                />
              ))}
          {production?.options.map((o) => (
            <Cameo
              key={o.type}
              id={o.type}
              name={t(o.name)}
              cost={o.cost}
              available={o.available}
              count={o.queued}
              progress={production.queue.find((q) => q.type === o.type && q.progress > 0)?.progress ?? null}
              title={`${t('{name} — {cost} credits', { name: t(o.name), cost: o.cost })}${o.reason ? `\n${t.msg(o.reason)}` : ''}`}
              onClick={() => controller.produce(o.type)}
            />
          ))}
        </div>
        {production && production.queue.length > 0 && (
          <div className="mt-1 flex flex-wrap items-center gap-1 border-t border-black/60 pt-1" data-testid="queue">
            {production.queue.map((q, i) => (
              <button
                key={i}
                title={t('Click to cancel last item (refund)')}
                onClick={() => controller.cancelProduction(q.building)}
                className="cameo h-8 w-8 overflow-hidden"
              >
                <Icon id={q.type} className="h-full w-full" />
                {q.progress > 0 && <Progress value={q.progress} />}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="console-well px-2 py-1">
        <TeamStatus hud={hud} controller={controller} />
      </div>
    </aside>
  );
}

/** Dark veil that lifts as the work gets done. */
function Progress({ value }: { value: number }) {
  return <span className="absolute inset-x-0 top-0 bg-black/65" style={{ height: `${Math.round((1 - value) * 100)}%` }} />;
}

function Cameo(p: {
  id: Parameters<typeof Icon>[0]['id'];
  name: string;
  cost: number;
  available: boolean;
  active?: boolean;
  count?: number;
  progress: number | null;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      disabled={!p.available}
      title={p.title}
      onClick={p.onClick}
      className={`cameo group aspect-square w-full overflow-hidden ${p.active ? 'is-on' : ''}`}
    >
      <Icon id={p.id} className="absolute inset-0 h-full w-full" />
      {p.progress !== null && <Progress value={p.progress} />}
      {!!p.count && <span className="absolute left-1 top-0 font-display text-base font-bold text-white drop-shadow">{p.count}</span>}
      <span className="absolute right-0.5 top-0.5 rounded-sm bg-black/70 px-1 text-[10px] font-semibold tabular-nums text-warn-400">
        {p.cost}
      </span>
      <span className="absolute inset-x-0 bottom-0 truncate bg-black/75 px-0.5 text-center text-[10px] leading-[14px] text-gray-100">
        {p.name}
      </span>
    </button>
  );
}
