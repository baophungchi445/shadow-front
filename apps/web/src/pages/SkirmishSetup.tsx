import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  DayTime,
  Weather,
  Difficulty,
  FactionId,
  MapDef,
  MapId,
  MatchSlot,
  MissionType,
  Personality,
} from '@shadow-front/shared-types';
import {
  DEFAULT_UNIT_CAP,
  FACTIONS,
  FACTION_IDS,
  MAP_IDS,
  MAP_SIZES,
  MAP_SIZE_NAMES,
  NATION_IDS,
  PERSONALITIES,
  PLAYER_COLORS,
  SURVIVAL,
  UNIT_CAP_OPTIONS,
  WEATHER_IDS,
  customMapErrors,
  getMap,
  isNation,
  toMapDef,
} from '@shadow-front/game-data';
import { loadCustomMaps } from '../game/customMaps';
import { useApp } from '../stores/appStore';
import { TILE_COLORS } from '../game/render/terrain';
import { hex } from '../components/Icon';
import { Flag } from '../components/Flag';
import { useT } from '../i18n';

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard', 'insane'];
const PERSONALITY_IDS = Object.keys(PERSONALITIES) as Personality[];

/** Spawn markers: defenders green; enemies red (in Survival, the unused spawns are wave entry points). */
export function MapPreview({ map: m, slots, survival }: { map: MapDef; slots: number; survival: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    const tmp = document.createElement('canvas');
    tmp.width = m.width;
    tmp.height = m.height;
    const t = tmp.getContext('2d')!;
    const img = t.createImageData(m.width, m.height);
    m.tiles.forEach((k, i) => {
      const col = TILE_COLORS[k];
      img.data.set([(col >> 16) & 255, (col >> 8) & 255, col & 255, 255], i * 4);
    });
    t.putImageData(img, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const k = c.width / (m.width * Math.SQRT2);
    ctx.translate(c.width / 2, 0);
    ctx.scale(1, 0.5);
    ctx.rotate(Math.PI / 4);
    ctx.scale(k, k);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, 0, 0);
    m.spawns.forEach((s, i) => {
      if (!survival && i >= slots) return;
      ctx.fillStyle = (survival ? i < slots : i === 0) ? '#9cf06a' : '#e04848';
      ctx.fillRect(s.tx - 1, s.ty - 1, 5, 5);
    });
  }, [m, slots, survival]);
  return <canvas ref={ref} width={360} height={180} className="w-full" />;
}

interface AiSlot {
  faction: FactionId;
  difficulty: Difficulty;
  personality: Personality;
  team: number;
}

interface SavedSetup {
  mapId: MapId;
  mission: MissionType;
  credits: number;
  name: string;
  faction: FactionId;
  ais: AiSlot[];
  waveDifficulty: Difficulty;
  waves: number;
  unitCap: number;
  mapSeed: number;
  /** v0.16: random map with an inland sea. */
  mapSea?: boolean;
  /** v0.30: tiles per side. */
  mapSize: number;
  /** v0.30: ore travels by truck. */
  oreTrucks: boolean;
  /** Army colour; 0 = faction colour. */
  color: number;
  /** Name of the custom map when mapId === 'custom'. */
  customName?: string;
  weather: Weather;
  dayTime: DayTime;
}

const DAY_TIMES: DayTime[] = ['day', 'night', 'cycle'];
export const WEATHER_LABEL: Record<Weather, string> = {
  clear: 'Clear',
  rain: 'Rain — vision −15%, vehicles −15% speed',
  sandstorm: 'Sandstorm — vision −35%, everyone slightly slower',
  snow: 'Snow — vision −10%, infantry −15%, vehicles −10% speed',
};
export const DAY_TIME_LABEL: Record<DayTime, string> = {
  day: 'Day',
  night: 'Night — vision −30%',
  cycle: 'Day / night cycle (5 min day, 2 min night)',
};

const SETUP_KEY = 'shadow-front.skirmish';
const DEFAULT_SETUP: SavedSetup = {
  mapId: 'desert-storm',
  mission: 'annihilation',
  credits: 5000,
  name: 'Commander',
  faction: 'western',
  ais: [{ faction: 'eastern', difficulty: 'normal', personality: 'warlord', team: 1 }],
  waveDifficulty: 'normal',
  waves: SURVIVAL.defaultWaves,
  unitCap: DEFAULT_UNIT_CAP,
  mapSeed: 1,
  mapSize: 96,
  oreTrucks: true,
  color: 0,
  weather: 'clear',
  dayTime: 'day',
};

/** Last used setup (per browser). Invalid or missing data falls back to defaults. */
function loadSetup(): SavedSetup {
  try {
    const raw = localStorage.getItem(SETUP_KEY);
    if (!raw) return DEFAULT_SETUP;
    const s = { ...DEFAULT_SETUP, ...(JSON.parse(raw) as Partial<SavedSetup>) };
    const ok =
      (MAP_IDS.includes(s.mapId as (typeof MAP_IDS)[number]) ||
        (s.mapId === 'custom' && loadCustomMaps().some((m) => m.name === s.customName))) &&
      FACTION_IDS.includes(s.faction) &&
      Array.isArray(s.ais) &&
      DIFFICULTIES.includes(s.waveDifficulty) &&
      (SURVIVAL.waveOptions as readonly number[]).includes(s.waves) &&
      (UNIT_CAP_OPTIONS as readonly number[]).includes(s.unitCap) &&
      s.ais.every(
        (a) =>
          FACTION_IDS.includes(a.faction) &&
          DIFFICULTIES.includes(a.difficulty) &&
          PERSONALITY_IDS.includes(a.personality),
      );
    if (!WEATHER_IDS.includes(s.weather)) s.weather = 'clear';
    if (!DAY_TIMES.includes(s.dayTime)) s.dayTime = 'day';
    return ok ? s : DEFAULT_SETUP;
  } catch {
    return DEFAULT_SETUP;
  }
}

function saveSetup(s: SavedSetup): void {
  try {
    localStorage.setItem(SETUP_KEY, JSON.stringify(s));
  } catch {
    // Storage unavailable — setup simply is not remembered.
  }
}

export function SkirmishSetup() {
  const { go, startMatch, profile } = useApp();
  const t = useT();
  const [initial] = useState(() => {
    const s = loadSetup();
    // The profile nickname is the default commander name.
    return s.name === DEFAULT_SETUP.name ? { ...s, name: profile.nickname } : s;
  });
  const [mapId, setMapId] = useState<MapId>(initial.mapId);
  const [mission, setMission] = useState<MissionType>(initial.mission);
  const [credits, setCredits] = useState(initial.credits);
  const [name, setName] = useState(initial.name);
  const [faction, setFaction] = useState<FactionId>(initial.faction);
  const [ais, setAis] = useState<AiSlot[]>(initial.ais);
  const [waveDifficulty, setWaveDifficulty] = useState<Difficulty>(initial.waveDifficulty);
  const [waves, setWaves] = useState(initial.waves);
  const [unitCap, setUnitCap] = useState(initial.unitCap);
  const [color, setColor] = useState(Number.isFinite(initial.color) ? initial.color : 0);
  const [mapSeed, setMapSeed] = useState(Number.isFinite(initial.mapSeed) ? initial.mapSeed : 1);
  const [mapSea, setMapSea] = useState(!!initial.mapSea);
  const [mapSize, setMapSize] = useState<number>(
    (MAP_SIZES as readonly number[]).includes(initial.mapSize) ? initial.mapSize : DEFAULT_SETUP.mapSize,
  );
  const [oreTrucks, setOreTrucks] = useState(initial.oreTrucks !== false);
  const [customMaps] = useState(loadCustomMaps);
  const [customName, setCustomName] = useState(initial.customName ?? '');
  const [weather, setWeather] = useState<Weather>(initial.weather);
  const [dayTime, setDayTime] = useState<DayTime>(initial.dayTime);
  const stored = customMaps.find((m) => m.name === customName);
  const map = useMemo(
    () =>
      mapId === 'custom' && stored
        ? toMapDef(stored)
        : getMap(mapId === 'custom' ? 'desert-storm' : mapId, mapSeed, mapId === 'random' && mapSea, mapSize),
    [mapId, stored, mapSeed, mapSea, mapSize],
  );
  const survival = mission === 'survival';
  // Survival keeps at least one spawn free as a wave entry point; every AI is an ally.
  const maxAi = map.spawns.length - (survival ? 2 : 1);
  const teams = new Set([0, ...ais.map((a) => a.team)]);
  const valid = survival ? ais.length <= maxAi : teams.size >= 2;

  const update = (i: number, patch: Partial<AiSlot>) =>
    setAis(ais.map((a, j) => (j === i ? { ...a, ...patch } : a)));

  const start = () => {
    const slots: MatchSlot[] = [
      { kind: 'human', name: name.trim() || 'Commander', faction, team: 0, color: color || undefined },
      ...ais.map((a, i) => ({
        kind: 'ai' as const,
        name: `${PERSONALITIES[a.personality].name} ${i + 1}`,
        faction: a.faction,
        team: survival ? 0 : a.team,
        difficulty: a.difficulty,
        personality: a.personality,
      })),
    ];
    saveSetup({
      mapId,
      mission,
      credits,
      name,
      faction,
      ais,
      waveDifficulty,
      waves,
      unitCap,
      mapSeed,
      mapSea,
      mapSize,
      oreTrucks,
      color,
      customName: mapId === 'custom' ? customName : undefined,
      weather,
      dayTime,
    });
    startMatch({
      mapId,
      mission,
      startingCredits: credits,
      seed: Math.floor(Math.random() * 1e9),
      slots,
      survival: survival ? { difficulty: waveDifficulty, waves } : undefined,
      unitCap,
      mapSeed: mapId === 'random' ? mapSeed : undefined,
      mapSea: mapId === 'random' && mapSea ? true : undefined,
      mapSize: mapId === 'custom' ? undefined : mapSize,
      oreTrucks,
      customMap: mapId === 'custom' ? map : undefined,
      weather,
      dayTime,
    });
  };

  return (
    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,#1a2118_0%,#0b0e11_70%)] p-6">
      <div className="panel flex max-h-full w-[1120px] max-w-full flex-col overflow-auto p-6">
        <div className="mb-5 flex items-baseline justify-between">
          <div>
            <div className="panel-title">{t('Skirmish')}</div>
            <h2 className="font-display text-3xl font-bold tracking-widest text-gray-100">
              {t('Match Setup')}
            </h2>
          </div>
          <button className="btn" onClick={() => go('menu')}>
            {t('◀ Back')}
          </button>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-6">
          <div className="flex min-w-0 flex-col gap-5">
            <section>
              <div className="panel-title mb-2">{t('You')}</div>
              <div className="flex gap-2">
                <input
                  className="field w-48"
                  value={name}
                  maxLength={20}
                  onChange={(e) => setName(e.target.value)}
                />
                <select
                  className="field min-w-0 flex-1"
                  value={faction}
                  onChange={(e) => setFaction(e.target.value as FactionId)}
                >
                  {([['Nations', NATION_IDS], ['Factions', FACTION_IDS.filter((f) => !isNation(f))]] as const).map(([group, ids]) => (
                    <optgroup key={group} label={t(group)}>
                      {ids.map((f) => (
                        <option key={f} value={f}>
                          {t(FACTIONS[f].name)} — {t(FACTIONS[f].style)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <span className="field w-20 shrink-0 whitespace-nowrap text-center text-gray-400">{t('Team 1')}</span>
              </div>
              <div className="mt-2 flex items-center gap-1.5" data-testid="nation-flags">
                <span className="mr-1 text-xs text-gray-400">{t('Nations')}</span>
                {NATION_IDS.map((n) => (
                  <button
                    key={n}
                    title={`${t(FACTIONS[n].name)} — ${t(FACTIONS[n].style)}`}
                    onClick={() => setFaction(n)}
                    className={`rounded border-2 p-0.5 ${faction === n ? 'border-gray-100' : 'border-transparent hover:border-graphite-500'}`}
                  >
                    <Flag faction={n} className="h-6 w-9" />
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-1.5" data-testid="army-color">
                <span className="mr-1 text-xs text-gray-400">{t('Army colour')}</span>
                <button
                  title={t('Faction colour')}
                  onClick={() => setColor(0)}
                  className={`h-6 rounded border-2 px-1.5 text-[10px] text-gray-200 ${color === 0 ? 'border-gray-100' : 'border-graphite-600'}`}
                  style={{ background: hex(FACTIONS[faction].color) }}
                >
                  {t('auto')}
                </button>
                {PLAYER_COLORS.map((c) => (
                  <button
                    key={c}
                    title={hex(c)}
                    onClick={() => setColor(c)}
                    className={`h-6 w-6 rounded border-2 ${color === c ? 'border-gray-100' : 'border-transparent'}`}
                    style={{ background: hex(c) }}
                  />
                ))}
              </div>
            </section>

            <section>
              <div className="panel-title mb-2 flex items-center justify-between">
                <span>{t(survival ? 'AI Allies (optional)' : 'AI Commanders')}</span>
                <button
                  className="btn px-2 py-0.5 text-xs"
                  disabled={ais.length >= maxAi}
                  onClick={() =>
                    setAis([
                      ...ais,
                      {
                        // Nations face nations; otherwise the next classic faction.
                        faction: isNation(faction)
                          ? NATION_IDS[(NATION_IDS.indexOf(faction) + ais.length + 1) % NATION_IDS.length]
                          : FACTION_IDS[(ais.length + 1) % 5],
                        difficulty: 'normal',
                        personality: 'rush',
                        team: 1,
                      },
                    ])
                  }
                >
                  {t('+ Add AI')}
                </button>
              </div>
              <div className="flex flex-col gap-2">
                {ais.map((a, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Flag faction={a.faction} />
                    <select
                      className="field w-44 min-w-0 shrink"
                      value={a.faction}
                      onChange={(e) => update(i, { faction: e.target.value as FactionId })}
                    >
                      {([['Nations', NATION_IDS], ['Factions', FACTION_IDS.filter((f) => !isNation(f))]] as const).map(([group, ids]) => (
                        <optgroup key={group} label={t(group)}>
                          {ids.map((f) => (
                            <option key={f} value={f}>
                              {t(FACTIONS[f].name)}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <select
                      className="field w-24"
                      value={a.difficulty}
                      onChange={(e) => update(i, { difficulty: e.target.value as Difficulty })}
                    >
                      {DIFFICULTIES.map((d) => (
                        <option key={d} value={d}>
                          {t(d[0].toUpperCase() + d.slice(1))}
                        </option>
                      ))}
                    </select>
                    <select
                      className="field w-28"
                      value={a.personality}
                      title={t(PERSONALITIES[a.personality].description)}
                      onChange={(e) => update(i, { personality: e.target.value as Personality })}
                    >
                      {PERSONALITY_IDS.map((p) => (
                        <option key={p} value={p}>
                          {PERSONALITIES[p].name}
                        </option>
                      ))}
                    </select>
                    <select
                      className="field w-24"
                      value={survival ? 0 : a.team}
                      disabled={survival}
                      onChange={(e) => update(i, { team: Number(e.target.value) })}
                    >
                      <option value={0}>{t('Team 1 (ally)')}</option>
                      <option value={1}>{t('Team 2')}</option>
                      <option value={2}>{t('Team 3')}</option>
                    </select>
                    <button
                      className="btn px-2 py-1 text-xs"
                      disabled={!survival && ais.length <= 1}
                      onClick={() => setAis(ais.filter((_, j) => j !== i))}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-xs text-gray-500">
                {t('AI commanders follow the same economy rules as you and only see what their units see.')}
              </div>
            </section>

            <section className="grid grid-cols-2 gap-4">
              <div>
                <div className="panel-title mb-2">{t('Mission')}</div>
                <select
                  className="field w-full"
                  value={mission}
                  onChange={(e) => setMission(e.target.value as MissionType)}
                >
                  <option value="annihilation">{t('Annihilation — destroy all enemy forces')}</option>
                  <option value="decapitation">{t('Decapitation — destroy enemy HQ')}</option>
                  <option value="ctf">{t('Capture the Flag — bring the enemy flag home, first to 3')}</option>
                  <option value="domination">{t('Domination — hold points to score, first to 1500')}</option>
                  <option value="survival">{t('Survival — hold out against enemy waves')}</option>
                </select>
              </div>
              <div>
                <div className="panel-title mb-2">{t('Starting credits')}</div>
                <select
                  className="field w-full"
                  value={credits}
                  onChange={(e) => setCredits(Number(e.target.value))}
                >
                  {[3000, 5000, 8000, 12000].map((c) => (
                    <option key={c} value={c}>
                      {c.toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="panel-title mb-2">{t('Unit limit')}</div>
                <select
                  className="field w-full"
                  value={unitCap}
                  title={t(
                    'Population per commander: infantry 1, light vehicles 2, tanks/artillery/helicopters 3, heavy tanks 4',
                  )}
                  onChange={(e) => setUnitCap(Number(e.target.value))}
                >
                  {UNIT_CAP_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c ? t('{n} population', { n: c }) : t('Unlimited')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="panel-title mb-2">{t('Weather')}</div>
                <select
                  className="field w-full"
                  data-testid="weather"
                  value={weather}
                  onChange={(e) => setWeather(e.target.value as Weather)}
                >
                  {WEATHER_IDS.map((w) => (
                    <option key={w} value={w}>
                      {t(WEATHER_LABEL[w])}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="panel-title mb-2">{t('Time of day')}</div>
                <select
                  className="field w-full"
                  data-testid="daytime"
                  value={dayTime}
                  onChange={(e) => setDayTime(e.target.value as DayTime)}
                >
                  {DAY_TIMES.map((d) => (
                    <option key={d} value={d}>
                      {t(DAY_TIME_LABEL[d])}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {survival && (
              <section className="grid grid-cols-2 gap-4">
                <div>
                  <div className="panel-title mb-2">{t('Wave strength')}</div>
                  <select
                    className="field w-full"
                    value={waveDifficulty}
                    onChange={(e) => setWaveDifficulty(e.target.value as Difficulty)}
                  >
                    {DIFFICULTIES.map((d) => (
                      <option key={d} value={d}>
                        {t(d[0].toUpperCase() + d.slice(1))}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="panel-title mb-2">{t('Waves')}</div>
                  <select
                    className="field w-full"
                    value={waves}
                    onChange={(e) => setWaves(Number(e.target.value))}
                  >
                    {SURVIVAL.waveOptions.map((n) => (
                      <option key={n} value={n}>
                        {t('{n} waves', { n })}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2 text-xs text-gray-500">
                  {t(
                    'First wave after 3:00, then one every 1:30, each larger than the last; every 5th wave is heavy. Waves enter from the unused spawns (red on the map) and are announced 20 s in advance.',
                  )}
                </div>
              </section>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <div className="panel-title">{t('Map')}</div>
            <div className="grid grid-cols-2 gap-2">
              {MAP_IDS.map((id) => (
                <button
                  key={id}
                  className={`btn ${mapId === id ? 'btn-primary' : ''}`}
                  onClick={() => setMapId(id)}
                >
                  {id === 'random' ? t('🎲 Random') : getMap(id).name}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-widest text-gray-500">{t('Custom maps')}</span>
              <button className="btn px-2 py-0.5 text-xs" onClick={() => go('editor')}>
                ✎ {t('Map editor')}
              </button>
            </div>
            {customMaps.length > 0 && (
              <div className="grid grid-cols-2 gap-2" data-testid="custom-maps">
                {customMaps.map((m) => {
                  const playable = customMapErrors(toMapDef(m)).length === 0;
                  return (
                    <button
                      key={m.name}
                      disabled={!playable}
                      title={
                        playable ? `${m.width}×${m.height}` : t('Not playable yet: open it in the map editor')
                      }
                      className={`btn ${mapId === 'custom' && customName === m.name ? 'btn-primary' : ''}`}
                      onClick={() => {
                        setMapId('custom');
                        setCustomName(m.name);
                      }}
                    >
                      ✎ {m.name}
                    </button>
                  );
                })}
              </div>
            )}
            <label
              className="flex cursor-pointer items-center gap-2 text-xs text-gray-300"
              title={t('Trucks carry the ore to the Headquarters. Protect yours, hunt theirs: half of the load is yours.')}
            >
              <input type="checkbox" checked={oreTrucks} onChange={(e) => setOreTrucks(e.target.checked)} data-testid="ore-trucks" />
              🚚 {t('Ore trucks')}
            </label>
            {mapId !== 'custom' && (
              <div className="flex items-center gap-2" data-testid="map-size">
                <span className="text-[11px] uppercase tracking-widest text-gray-500">{t('Map size')}</span>
                {MAP_SIZES.map((s) => (
                  <button
                    key={s}
                    className={`btn flex-1 px-2 py-1 text-xs ${mapSize === s ? 'btn-primary' : ''}`}
                    title={`${s}×${s}`}
                    onClick={() => setMapSize(s)}
                  >
                    {t(MAP_SIZE_NAMES[s])}
                  </button>
                ))}
              </div>
            )}
            {mapId === 'random' && (
              <div className="flex items-center justify-between text-xs text-gray-400">
                <span>{map.name}</span>
                <label className="flex cursor-pointer items-center gap-1" title={t('Inland sea with a bay at every base (navy)')}>
                  <input
                    type="checkbox"
                    checked={mapSea}
                    onChange={(e) => setMapSea(e.target.checked)}
                    data-testid="map-sea"
                  />
                  {t('🌊 Sea')}
                </label>
                <button
                  className="btn px-2 py-0.5 text-xs"
                  onClick={() => setMapSeed(1 + Math.floor(Math.random() * 999999))}
                >
                  {t('🎲 New map')}
                </button>
              </div>
            )}
            <div className="rounded border border-graphite-600 bg-graphite-950 p-2">
              <MapPreview map={map} slots={ais.length + 1} survival={survival} />
            </div>
            <div className="text-sm text-gray-400">{t.msg(map.description)}</div>
            <div className="text-xs text-gray-500">
              {t('{w}×{h} tiles · up to {n} commanders', {
                w: map.width,
                h: map.height,
                n: map.spawns.length,
              })}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          {!valid && (
            <span className="text-sm text-warn-400">
              {survival
                ? t('Survival on this map allows at most {n} AI allies.', { n: maxAi })
                : t('At least one AI must be on an enemy team.')}
            </span>
          )}
          <button className="btn btn-primary px-8 py-2 text-base" disabled={!valid} onClick={start}>
            {t('Deploy ▶')}
          </button>
        </div>
      </div>
    </div>
  );
}
