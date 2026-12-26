import type { MatchConfig, MissionType } from '@shadow-front/shared-types';
import { SAVE_VERSION } from '@shadow-front/game-core';
import type { MatchState } from './GameController';

/** What the list of saved games shows; kept apart from the match itself, which is much larger. */
export interface SaveInfo {
  id: string;
  version: number;
  auto: boolean;
  /** Date.now() when saved. */
  savedAt: number;
  mapName: string;
  mission: MissionType;
  campaignMission: string | null;
  /** Match time played. */
  sec: number;
  /** Tells the matches apart (an autosave goes away when its match ends). */
  seed: number;
}

export interface SavedMatch {
  config: MatchConfig;
  state: MatchState;
}

const AUTO_ID = 'auto';
export const MAX_SAVES = 10;

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('shadow-front', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('info', { keyPath: 'id' });
      r.result.createObjectStore('match');
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }).catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

/** Runs `fn` in one transaction over both stores and resolves once it is safely on disk. */
async function transact<T>(
  mode: IDBTransactionMode,
  fn: (info: IDBObjectStore, match: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['info', 'match'], mode);
    const req = fn(tx.objectStore('info'), tx.objectStore('match'));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

/** Saved games, newest first (none when the browser has no storage). */
export async function listSaves(): Promise<SaveInfo[]> {
  try {
    const all = (await transact('readonly', (info) => info.getAll() as IDBRequest<SaveInfo[]>)) ?? [];
    return all.sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

export const loadable = (s: SaveInfo) => s.version === SAVE_VERSION;

/**
 * Stores a match. An autosave replaces the previous one; saves by hand pile up, and the oldest goes once there are
 * more than `MAX_SAVES`. `take` is called when the database is ready and must return the state of that very moment:
 * the database copies it before the match goes on.
 */
export async function writeSave(
  auto: boolean,
  take: () => { info: Omit<SaveInfo, 'id' | 'version' | 'savedAt' | 'auto'>; match: SavedMatch },
): Promise<void> {
  const savedAt = Date.now();
  const id = auto ? AUTO_ID : `save-${savedAt}`;
  await transact('readwrite', (infos, matches) => {
    const { info, match } = take();
    infos.put({ ...info, auto, id, savedAt, version: SAVE_VERSION } satisfies SaveInfo);
    matches.put(match, id);
    if (auto) return;
    const all = infos.getAll() as IDBRequest<SaveInfo[]>;
    all.onsuccess = () => {
      const old = all.result.filter((s) => !s.auto).sort((a, b) => b.savedAt - a.savedAt);
      for (const s of old.slice(MAX_SAVES)) {
        infos.delete(s.id);
        matches.delete(s.id);
      }
    };
  });
}

export async function readSave(id: string): Promise<SavedMatch | undefined> {
  return transact('readonly', (_, match) => match.get(id) as IDBRequest<SavedMatch | undefined>);
}

export async function deleteSave(id: string): Promise<void> {
  await transact('readwrite', (info, match) => {
    info.delete(id);
    match.delete(id);
  });
}

/** The match is over: its autosave has nothing left to continue. */
export async function dropAutosave(seed: number): Promise<void> {
  await transact('readwrite', (info, match) => {
    const r = info.get(AUTO_ID) as IDBRequest<SaveInfo | undefined>;
    r.onsuccess = () => {
      if (r.result?.seed !== seed) return;
      info.delete(AUTO_ID);
      match.delete(AUTO_ID);
    };
  });
}
