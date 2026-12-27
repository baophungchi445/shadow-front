import { Suspense, lazy, useState } from 'react';
import {
  POWERS,
  powersOf,
  ABILITIES, BUILDABLE, BUILDINGS, DAMAGE_TABLE, FACTIONS, FACTION_IDS, TICK_RATE, UNITS, UNIT_IDS, availableTo, buildingAvailableTo,
} from '@shadow-front/game-data';
import type { ArmorClass, BuildingTypeId, FactionId, UnitTypeId, WeaponDef, WeaponType } from '@shadow-front/shared-types';
import { Flag } from '../components/Flag';
import { Icon } from '../components/Icon';
import type { ShowItem } from '../game/render3d/showcase';
import { useT } from '../i18n';
import { useApp } from '../stores/appStore';

const CodexStage = lazy(() => import('../game/CodexStage').then((m) => ({ default: m.CodexStage })));

const unitsOf = (f: FactionId) => UNIT_IDS.filter((u) => availableTo(u, f));
const buildingsOf = (f: FactionId): BuildingTypeId[] => ['headquarters', ...BUILDABLE.filter((b) => buildingAvailableTo(b, f))];
/** The most typical thing of a nation is shown first. */
const firstOf = (f: FactionId): ShowItem => ({ kind: 'unit', id: unitsOf(f).find((u) => UNITS[u].faction) ?? 'main-battle-tank' });

/** The nation of the last skirmish. */
function ownFaction(): FactionId {
  try {
    const f = (JSON.parse(localStorage.getItem('shadow-front.skirmish') ?? '{}') as { faction?: FactionId }).faction;
    if (f && FACTION_IDS.includes(f)) return f;
  } catch {
    // Damaged settings: the default will do.
  }
  return FACTION_IDS[0];
}

/** Codex generated directly from game-data (single source of truth), with every model in 3D. */
export function ArmyPage() {
  const t = useT();
  const go = useApp((s) => s.go);
  const [faction, setFaction] = useState(ownFaction);
  const [item, setItem] = useState<ShowItem>(() => firstOf(ownFaction()));

  const pick = (f: FactionId) => {
    setFaction(f);
    const has = item.kind === 'unit' ? availableTo(item.id, f) : buildingsOf(f).includes(item.id);
    if (!has || (item.kind === 'unit' && UNITS[item.id].faction)) setItem(firstOf(f));
  };
  const tile = (it: ShowItem, name: string, cost: number) => (
    <button
      key={it.id}
      data-codex={it.id}
      onClick={() => setItem(it)}
      className={`flex flex-col rounded border p-1.5 text-left transition-colors hover:border-mil-500 ${
        item.id === it.id ? 'border-mil-400 bg-mil-700/40' : 'border-graphite-700 bg-graphite-850'
      }`}
    >
      <Icon id={it.id} className="mx-auto h-24 w-24 text-mil-400" />
      <span className="mt-1 text-xs font-semibold leading-tight text-gray-100">{t(name)}</span>
      <span className="text-[11px] text-gray-400">◆{cost}</span>
    </button>
  );

  return (
    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,#1a2118_0%,#0b0e11_70%)] p-4">
      <div className="panel flex h-full w-full max-w-[1700px] flex-col p-5">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="font-display text-3xl font-bold tracking-widest text-gray-100">{t('Army Codex')}</h2>
          <div className="flex flex-1 flex-wrap justify-center gap-1.5">
            {FACTION_IDS.map((f) => (
              <button
                key={f}
                onClick={() => pick(f)}
                className={`flex items-center gap-1.5 rounded border px-2 py-1 text-xs ${
                  f === faction ? 'border-mil-400 bg-mil-700/40 text-white' : 'border-graphite-700 text-gray-400 hover:text-gray-100'
                }`}
              >
                <Flag faction={f} />
                {t(FACTIONS[f].name)}
              </button>
            ))}
          </div>
          <button className="btn shrink-0" onClick={() => go('menu')}>
            {t('◀ Back')}
          </button>
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4">
          <div className="min-h-0 overflow-auto pr-1">
            <div className="panel-title mb-2">{t('Units')}</div>
            <div className="mb-5 grid grid-cols-[repeat(auto-fill,minmax(116px,1fr))] gap-2">
              {unitsOf(faction).map((id) => tile({ kind: 'unit', id }, UNITS[id].name, UNITS[id].cost))}
            </div>
            <div className="panel-title mb-2">{t('Buildings')}</div>
            <div className="mb-5 grid grid-cols-[repeat(auto-fill,minmax(116px,1fr))] gap-2">
              {buildingsOf(faction).map((id) => tile({ kind: 'building', id }, BUILDINGS[id].name, BUILDINGS[id].cost))}
            </div>
            <CounterTable />
            <Factions />
          </div>
          <div className="flex min-h-0 flex-col gap-3">
            <div className="min-h-[220px] flex-1">
              <Suspense fallback={null}>
                <CodexStage item={item} faction={faction} />
              </Suspense>
            </div>
            <Details item={item} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Details({ item }: { item: ShowItem }) {
  const t = useT();
  const gun = (w: WeaponDef | null) =>
    w ? `${w.type} ${w.volley ? `${w.volley.shots} × ` : ''}${w.damage} dmg, range ${w.range}` : t('Unarmed');
  const d = item.kind === 'unit' ? UNITS[item.id] : BUILDINGS[item.id];
  return (
    <div className="max-h-[38%] shrink-0 overflow-auto rounded border border-graphite-700 bg-graphite-850 p-3 text-sm text-gray-400">
      <div className="flex items-center gap-2 font-display text-xl font-semibold text-gray-100">
        {d.faction && <Flag faction={d.faction} />}
        {t(d.name)}
      </div>
      {item.kind === 'unit' ? (
        <UnitStats id={item.id} gun={gun} />
      ) : (
        <div>
          ◆{d.cost} · HP {d.hp} · {BUILDINGS[item.id].power > 0 ? '+' : ''}
          {BUILDINGS[item.id].power}⚡ · {BUILDINGS[item.id].w}×{BUILDINGS[item.id].h}
          {d.weapon && ` · ${gun(d.weapon)}`}
        </div>
      )}
      <div className="mt-1">{t(d.description)}</div>
      {item.kind === 'unit' && (
        <div className="mt-1">
          <span className="text-warn-400">{t('Special ability: {name}', { name: t(ABILITIES[item.id].name) })}</span>
          {' — '}
          {t(ABILITIES[item.id].description)}
        </div>
      )}
    </div>
  );
}

function UnitStats({ id, gun }: { id: UnitTypeId; gun: (w: WeaponDef | null) => string }) {
  const t = useT();
  const u = UNITS[id];
  return (
    <div>
      ◆{u.cost} · {(u.buildTime / TICK_RATE).toFixed(0)}s · HP {u.hp} · {u.armor} armor · {gun(u.weapon)} ·{' '}
      {t('from {name}', { name: t(BUILDINGS[u.producedBy].name) })}
    </div>
  );
}

function CounterTable() {
  const t = useT();
  const armors: ArmorClass[] = ['infantry', 'light', 'heavy', 'air', 'building'];
  return (
        <div className="mb-5">
          <div className="panel-title mb-2">{t('Counter table (damage multiplier)')}</div>
          <table className="w-full text-xs tabular-nums">
            <thead>
              <tr className="text-gray-500">
                <th className="text-left">weapon \ armor</th>
                {armors.map((a) => (
                  <th key={a}>{a}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(Object.keys(DAMAGE_TABLE) as WeaponType[]).map((w) => (
                <tr key={w} className="border-t border-graphite-700">
                  <td className="py-1 text-gray-300">{w}</td>
                  {armors.map((a) => {
                    const v = DAMAGE_TABLE[w][a];
                    return (
                      <td
                        key={a}
                        className={`text-center ${v >= 1.2 ? 'text-mil-400' : v <= 0.3 ? 'text-alert-500' : 'text-gray-300'}`}
                      >
                        {v}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
  );
}

function Factions() {
  const t = useT();
  return (
        <div>
          <div className="panel-title mb-2">{t('Nations and factions')}</div>
          <div className="space-y-1.5">
            {FACTION_IDS.map((f) => {
              const d = FACTIONS[f];
              const m = d.modifiers;
              const mods = [
                m.unitHp !== 1 && `unit HP ×${m.unitHp}`,
                m.buildingHp !== 1 && `building HP ×${m.buildingHp}`,
                m.vehicleSpeed !== 1 && `vehicle speed ×${m.vehicleSpeed}`,
                m.speed !== 1 && `speed ×${m.speed}`,
                m.vision !== 1 && `vision ×${m.vision}`,
                m.airCost !== 1 && `air cost ×${m.airCost}`,
                ...Object.entries(m.damage).map(([k, v]) => `${k} dmg ×${v}`),
              ].filter(Boolean);
              return (
                <div key={f} className="flex items-start gap-2 text-xs">
                  <Flag faction={f} className="mt-0.5 h-3.5 w-5" />
                  <div>
                    <span className="font-semibold text-gray-100">{t(d.name)}</span>{' '}
                    <span className="text-gray-500">— {t(d.style)}</span>
                    <div className="text-gray-400">{mods.join(' · ')}</div>
                    {powersOf(f)
                      .filter((id) => POWERS[id].nation)
                      .map((id) => (
                        <div key={id} className="text-warn-400" title={t(POWERS[id].description)}>
                          ★ {t(POWERS[id].name)}
                        </div>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
  );
}
