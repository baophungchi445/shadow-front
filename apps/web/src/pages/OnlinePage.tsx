import { useEffect, useMemo, useState } from 'react';
import type { DayTime, Difficulty, FactionId, LobbyBot, MapId, MissionType, Personality, RoomSettings, Weather } from '@shadow-front/shared-types';
import {
  FACTIONS,
  FACTION_IDS,
  MAP_IDS,
  MAP_SIZES,
  MAP_SIZE_NAMES,
  NATION_IDS,
  PERSONALITIES,
  SURVIVAL,
  UNIT_CAP_OPTIONS,
  WEATHER_IDS,
  getMap,
  isNation,
} from '@shadow-front/game-data';
import { Flag } from '../components/Flag';
import { invitedRoom, inviteLink, isLocal, useOnline } from '../game/online';
import { useT } from '../i18n';
import { RoomChat } from '../components/hud/Chat';
import { useApp } from '../stores/appStore';
import { MISSION_LABEL } from './labels';
import { DAY_TIME_LABEL, MapPreview, WEATHER_LABEL } from './SkirmishSetup';

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard', 'insane'];
const MISSIONS: MissionType[] = ['annihilation', 'decapitation', 'survival', 'domination', 'ctf'];
const TEAMS = [0, 1, 2, 3];
const PREFS_KEY = 'shadow-front.online.prefs';

interface Prefs {
  name: string;
  faction: FactionId;
}

function loadPrefs(nickname: string): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>;
    return {
      name: typeof p.name === 'string' && p.name ? p.name : nickname,
      faction: FACTION_IDS.includes(p.faction as FactionId) ? p.faction! : 'vietnam',
    };
  } catch {
    return { name: nickname, faction: 'vietnam' };
  }
}

function FactionSelect({ value, onChange, disabled }: { value: FactionId; onChange: (f: FactionId) => void; disabled?: boolean }) {
  const t = useT();
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Flag faction={value} />
      <select className="field w-40 min-w-0" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value as FactionId)}>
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
    </span>
  );
}

function TeamSelect({ value, onChange, disabled }: { value: number; onChange: (n: number) => void; disabled?: boolean }) {
  const t = useT();
  return (
    <select className="field w-24" value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))}>
      {TEAMS.map((n) => (
        <option key={n} value={n}>
          {t('Team {n}', { n: n + 1 })}
        </option>
      ))}
    </select>
  );
}

/** Online play: find or open a room, then set up the match together. */
export function OnlinePage() {
  const t = useT();
  const go = useApp((s) => s.go);
  const { link, room, error, connect, quit, clearError } = useOnline();
  useEffect(() => connect(), [connect]);
  const back = () => {
    quit();
    go('menu');
  };
  return (
    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(ellipse_at_center,#1a2118_0%,#0b0e11_70%)] p-6">
      <div className="panel flex max-h-full w-[1120px] max-w-full flex-col overflow-auto p-6">
        <div className="mb-5 flex items-baseline justify-between">
          <div>
            <div className="panel-title">{t('Play online')}</div>
            <h2 className="font-display text-3xl font-bold tracking-widest text-gray-100">
              {room ? room.name : t('Rooms')}
            </h2>
          </div>
          <button className="btn" onClick={back}>
            {t(room ? 'Leave the room' : '◀ Back')}
          </button>
        </div>
        {error && error !== 'NO_SERVER' && (
          <div className="mb-4 flex items-center justify-between rounded border border-alert-500/60 bg-alert-500/10 px-3 py-2 text-sm text-red-200" data-testid="online-error">
            {t(error)}
            <button className="px-2" onClick={clearError}>
              ✕
            </button>
          </div>
        )}
        {link === 'on' && room ? (
          <Room />
        ) : link === 'on' ? (
          <Browser />
        ) : (
          <div className="py-10 text-center text-gray-300" data-testid="online-connecting">
            {error === 'NO_SERVER' ? (
              <>
                <div className="font-display text-lg text-gray-100">{t('The game server is not running')}</div>
                <div className="mx-auto mt-2 max-w-xl text-sm text-gray-400">
                  {t('One of you starts it with “pnpm online”; everyone then opens the address it shows. This page keeps trying.')}
                </div>
              </>
            ) : (
              t(link === 'off' ? 'Not connected' : 'Connecting…')
            )}
            {link === 'off' && (
              <button className="btn ml-3" onClick={connect}>
                {t('Connect')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Browser() {
  const t = useT();
  const { rooms, ask } = useOnline();
  const nickname = useApp((s) => s.profile.nickname);
  const [prefs, setPrefs] = useState(() => loadPrefs(nickname));
  const [roomName, setRoomName] = useState('');
  const [isPrivate, setPrivate] = useState(false);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState(() => invitedRoom() ?? '');
  const [joinPassword, setJoinPassword] = useState('');
  useEffect(() => {
    void ask('room:list');
    const timer = setInterval(() => void ask('room:list'), 3000);
    return () => clearInterval(timer);
  }, [ask]);
  const me = () => {
    const p = { ...prefs, name: prefs.name.trim() || nickname };
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(p));
    } catch {
      // Storage unavailable: asked again next time.
    }
    return { playerName: p.name.slice(0, 20), faction: p.faction };
  };
  const join = (roomId: string) => {
    // The link has done its work: a reload must not open the room again.
    if (invitedRoom()) window.history.replaceState(null, '', window.location.pathname);
    void ask('room:join', { ...me(), roomId, password: joinPassword || undefined });
  };
  const create = () =>
    void ask('room:create', {
      ...me(),
      name: (roomName.trim() || t('Room of {name}', { name: prefs.name })).slice(0, 40),
      isPrivate,
      password: password || undefined,
    });
  return (
    <div className="space-y-5">
      <section>
        <div className="panel-title mb-2">{t('You')}</div>
        <div className="flex gap-3">
          <input className="field w-48" value={prefs.name} maxLength={20} data-testid="online-name" onChange={(e) => setPrefs({ ...prefs, name: e.target.value })} />
          <FactionSelect value={prefs.faction} onChange={(faction) => setPrefs({ ...prefs, faction })} />
        </div>
      </section>
      <div className="grid grid-cols-2 gap-6">
        <section className="space-y-2">
          <div className="panel-title">{t('Open a room')}</div>
          <input className="field w-full" value={roomName} maxLength={40} placeholder={t('Name of the room')} onChange={(e) => setRoomName(e.target.value)} />
          <input className="field w-full" value={password} maxLength={64} placeholder={t('Password (optional)')} onChange={(e) => setPassword(e.target.value)} />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" checked={isPrivate} onChange={(e) => setPrivate(e.target.checked)} />
            {t('Private: only friends with the code find it')}
          </label>
          <button className="btn btn-primary" onClick={create} data-testid="room-create">
            {t('Open the room')}
          </button>
        </section>
        <section className="space-y-2">
          <div className="panel-title">{t('Join with a code')}</div>
          <div className="flex gap-2">
            <input className="field w-36 uppercase tracking-widest" value={code} maxLength={8} placeholder="ABCDE" data-testid="room-code" onChange={(e) => setCode(e.target.value.toUpperCase())} />
            <input className="field min-w-0 flex-1" value={joinPassword} maxLength={64} placeholder={t('Password (if it has one)')} onChange={(e) => setJoinPassword(e.target.value)} />
            <button className="btn btn-primary" disabled={!code.trim()} onClick={() => join(code.trim())} data-testid="room-join">
              {t('Join')}
            </button>
          </div>
        </section>
      </div>
      <section>
        <div className="panel-title mb-2">{t('Open rooms')}</div>
        {!rooms.length && <div className="text-sm text-gray-500">{t('No rooms yet. Open one and send your friends the link.')}</div>}
        <div className="flex flex-col gap-1.5" data-testid="room-list">
          {rooms.map((r) => (
            <div key={r.id} className="flex items-center gap-3 rounded border border-graphite-600 px-3 py-1.5 text-sm">
              <span className="w-16 tracking-widest text-gray-400">{r.id}</span>
              <span className="min-w-0 flex-1 truncate text-gray-100">{r.name}</span>
              <span className="text-gray-400">{r.mapId === 'random' ? t('🎲 Random') : getMap(r.mapId).name}</span>
              <span className="w-10 text-right tabular-nums text-gray-300">
                {r.players}/{r.maxPlayers}
              </span>
              <button className="btn px-3 py-0.5 text-xs" disabled={r.status !== 'lobby' || r.players >= r.maxPlayers} onClick={() => join(r.id)}>
                {t(r.status === 'lobby' ? 'Join' : 'In a match')}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Room() {
  const t = useT();
  const { you, address, ask } = useOnline();
  const room = useOnline((s) => s.room)!;
  const [copied, setCopied] = useState(false);
  const host = room.hostId === you;
  const open = room.status === 'lobby';
  const s = room.settings;
  const me = room.players.find((p) => p.id === you);
  const survival = s.mission === 'survival';
  const map = useMemo(() => getMap(s.mapId, s.mapSeed, s.mapId === 'random' && s.mapSea, s.mapSize), [s.mapId, s.mapSeed, s.mapSea, s.mapSize]);
  const count = room.players.length + room.bots.length;
  const others = room.players.filter((p) => p.id !== room.hostId);
  const waiting = others.filter((p) => !p.ready || !p.connected);
  const teams = new Set([...room.players, ...room.bots].map((x) => x.team));
  const set = (patch: Partial<RoomSettings>) => void ask('room:settings', patch);
  const bot = (b: LobbyBot, patch: Partial<LobbyBot>) => void ask('room:updateBot', { botId: b.id, ...patch });
  const url = inviteLink(room.id, address);
  const locked = !host || !open;

  const select = <T extends string | number>(
    label: string,
    value: T,
    options: readonly T[],
    text: (v: T) => string,
    onChange: (v: T) => void,
    testId?: string,
  ) => (
    <label className="block">
      <span className="panel-title mb-1 block">{t(label)}</span>
      <select
        className="field w-full"
        value={value}
        disabled={locked}
        data-testid={testId}
        onChange={(e) => onChange(options.find((o) => String(o) === e.target.value)!)}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {text(o)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_360px] gap-6">
      <div className="flex min-w-0 flex-col gap-5">
        <section>
          <div className="panel-title mb-2">{t('Invite friends')}</div>
          <div className="flex items-center gap-2">
            <span className="field font-display text-lg font-bold tracking-[0.3em]" data-testid="code">
              {room.id}
            </span>
            <input className="field min-w-0 flex-1 text-xs text-gray-400" readOnly value={url} onFocus={(e) => e.target.select()} />
            {/* The clipboard only exists on https and localhost. */}
            {navigator.clipboard && (
              <button className="btn" onClick={() => void navigator.clipboard.writeText(url).then(() => setCopied(true))}>
                {t(copied ? 'Copied ✔' : 'Copy the link')}
              </button>
            )}
          </div>
          {isLocal() && (
            <div className="mt-1 text-xs text-warn-400">
              {t(
                address
                  ? 'The link works for everyone in the same network (Wi-Fi). Over the internet you need a public address, see the README.'
                  : 'This address only works on your own computer: friends need the network address the server shows.',
              )}
            </div>
          )}
        </section>

        <section>
          <div className="panel-title mb-2 flex items-center justify-between">
            <span>
              {t('Commanders')} {count}/{s.maxPlayers}
            </span>
            {host && open && (
              <button
                className="btn px-2 py-0.5 text-xs"
                disabled={count >= s.maxPlayers}
                data-testid="add-bot"
                onClick={() => void ask('room:addBot', { faction: NATION_IDS[(count + 1) % NATION_IDS.length], team: survival ? 0 : 1 })}
              >
                {t('+ Add AI')}
              </button>
            )}
          </div>
          <div className="flex flex-col gap-2" data-testid="room-players">
            {room.players.map((p) => (
              <div key={p.id} className={`flex items-center gap-2 ${p.connected ? '' : 'opacity-50'}`}>
                <span className="w-40 truncate text-gray-100">
                  {p.id === room.hostId && <span title={t('Host')}>★ </span>}
                  {p.name}
                  {p.id === you && <span className="text-xs text-gray-500"> ({t('you')})</span>}
                </span>
                <FactionSelect value={p.faction} disabled={p.id !== you || !open} onChange={(faction) => void ask('player:faction', { faction })} />
                {!survival && <TeamSelect value={p.team} disabled={p.id !== you || !open} onChange={(team) => void ask('player:team', { team })} />}
                <span className={`flex-1 text-right text-xs ${p.ready || p.id === room.hostId ? 'text-mil-400' : 'text-gray-500'}`}>
                  {t(!p.connected ? 'Connection lost' : p.id === room.hostId ? 'Host' : p.ready ? 'Ready ✔' : 'Not ready')}
                </span>
                {host && open && p.id !== you && (
                  <button className="btn px-2 py-1 text-xs" title={t('Remove from the room')} onClick={() => void ask('room:kick', { playerId: p.id })}>
                    ✕
                  </button>
                )}
              </div>
            ))}
            {room.bots.map((b) => (
              <div key={b.id} className="flex items-center gap-2">
                <span className="w-40 truncate text-gray-400">🤖 {t('Computer')}</span>
                <FactionSelect value={b.faction} disabled={locked} onChange={(faction) => bot(b, { faction })} />
                {!survival && <TeamSelect value={b.team} disabled={locked} onChange={(team) => bot(b, { team })} />}
                <select className="field w-24" value={b.difficulty} disabled={locked} onChange={(e) => bot(b, { difficulty: e.target.value as Difficulty })}>
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {t(d[0].toUpperCase() + d.slice(1))}
                    </option>
                  ))}
                </select>
                <select
                  className="field w-28"
                  value={b.personality}
                  disabled={locked}
                  title={t(PERSONALITIES[b.personality].description)}
                  onChange={(e) => bot(b, { personality: e.target.value as Personality })}
                >
                  {(Object.keys(PERSONALITIES) as Personality[]).map((p) => (
                    <option key={p} value={p}>
                      {PERSONALITIES[p].name}
                    </option>
                  ))}
                </select>
                {!locked && (
                  <button className="btn px-2 py-1 text-xs" onClick={() => void ask('room:removeBot', { botId: b.id })}>
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-4">
          {select('Mission', s.mission, MISSIONS, (m) => t(MISSION_LABEL[m]), (mission) => set({ mission }), 'online-mission')}
          {select('Starting credits', s.startingCredits, [3000, 5000, 8000, 12000], (c) => c.toLocaleString(), (startingCredits) => set({ startingCredits }))}
          {select('Unit limit', s.unitCap, UNIT_CAP_OPTIONS, (c) => (c ? t('{n} population', { n: c }) : t('Unlimited')), (unitCap) => set({ unitCap }))}
          {select<Weather>('Weather', s.weather, WEATHER_IDS, (w) => t(WEATHER_LABEL[w]), (weather) => set({ weather }))}
          {select<DayTime>('Time of day', s.dayTime, ['day', 'night', 'cycle'], (d) => t(DAY_TIME_LABEL[d]), (dayTime) => set({ dayTime }))}
          {survival && select<Difficulty>('Wave strength', s.waveDifficulty, DIFFICULTIES, (d) => t(d[0].toUpperCase() + d.slice(1)), (waveDifficulty) => set({ waveDifficulty }))}
          {survival && select<number>('Waves', s.waves, SURVIVAL.waveOptions, (n) => t('{n} waves', { n }), (waves) => set({ waves }))}
        </section>
        <RoomChat />
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        {select<MapId>('Map', s.mapId, MAP_IDS, (id) => (id === 'random' ? t('🎲 Random') : getMap(id).name), (mapId) => set({ mapId }), 'online-map')}
        <div className="flex items-center gap-2" data-testid="online-map-size">
          <span className="text-[11px] uppercase tracking-widest text-gray-500">{t('Map size')}</span>
          {MAP_SIZES.map((n) => (
            <button
              key={n}
              className={`btn flex-1 px-2 py-1 text-xs ${s.mapSize === n ? 'btn-primary' : ''}`}
              title={`${n}×${n}`}
              disabled={locked}
              onClick={() => set({ mapSize: n })}
            >
              {t(MAP_SIZE_NAMES[n])}
            </button>
          ))}
        </div>
        {s.mapId === 'random' && (
          <div className="flex items-center justify-between text-xs text-gray-400">
            <label className="flex cursor-pointer items-center gap-1">
              <input type="checkbox" checked={s.mapSea} disabled={locked} onChange={(e) => set({ mapSea: e.target.checked })} />
              {t('🌊 Sea')}
            </label>
            <button className="btn px-2 py-0.5 text-xs" disabled={locked} onClick={() => set({ mapSeed: 1 + Math.floor(Math.random() * 999999) })}>
              {t('🎲 New map')}
            </button>
          </div>
        )}
        <label className="flex cursor-pointer items-center gap-2 text-xs text-gray-300">
          <input type="checkbox" checked={s.oreTrucks} disabled={locked} onChange={(e) => set({ oreTrucks: e.target.checked })} />
          🚚 {t('Ore trucks')}
        </label>
        <div className="rounded border border-graphite-600 bg-graphite-950 p-2">
          <MapPreview map={map} slots={count} survival={survival} />
        </div>
        <div className="text-xs text-gray-500">
          {t('{w}×{h} tiles · up to {n} commanders', { w: map.width, h: map.height, n: s.maxPlayers })}
        </div>
        {!open ? (
          <div className="text-sm text-warn-400" data-testid="room-busy">
            {t('The match is still going on for the others.')}
          </div>
        ) : host ? (
          <>
            <button
              className="btn btn-primary py-2 text-base"
              disabled={waiting.length > 0 || (!survival && teams.size < 2)}
              data-testid="online-start"
              onClick={() => void ask('room:start')}
            >
              {t('Start the match ▶')}
            </button>
            <div className="text-xs text-warn-400">
              {waiting.length
                ? t('Waiting for: {names}', { names: waiting.map((p) => p.name).join(', ') })
                : !survival && teams.size < 2
                  ? t('Everyone is on the same team: change a team or add an AI.')
                  : ''}
            </div>
          </>
        ) : (
          <>
            <button className={`btn py-2 text-base ${me?.ready ? '' : 'btn-primary'}`} data-testid="online-ready" onClick={() => void ask('player:ready', { ready: !me?.ready })}>
              {t(me?.ready ? 'Not ready after all' : 'Ready')}
            </button>
            <div className="text-xs text-gray-500">{t(me?.ready ? 'The host starts the match.' : 'The host chooses the map and the rules.')}</div>
          </>
        )}
      </div>
    </div>
  );
}
