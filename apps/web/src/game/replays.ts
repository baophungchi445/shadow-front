import type { FactionId, MissionType, PlayerId } from '@shadow-front/shared-types';
import type { ReplayLog } from '@shadow-front/game-ai';

/** v0.32: what the list of replays shows. */
export interface ReplayInfo {
  id: string;
  /** Date.now() at the end of the match. */
  playedAt: number;
  mapName: string;
  mission: MissionType;
  campaignMission: string | null;
  online: boolean;
  victory: boolean;
  sec: number;
  seat: PlayerId;
  players: { name: string; faction: FactionId; team: number; color: number; raider: boolean }[];
}

export interface Replay {
  info: ReplayInfo;
  log: ReplayLog;
}

export const MAX_REPLAYS = 20;

let opening: Promise<IDBDatabase> | null = null;

/** A database of its own: the one of the saved games may be open in another tab and could not be extended then. */
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('shadow-front-replays', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('info', { keyPath: 'id' });
      r.result.createObjectStore('log');
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }).catch((e) => {
    opening = null;
    throw e;
  });
  return opening;
}

async function transact<T>(
  mode: IDBTransactionMode,
  fn: (info: IDBObjectStore, log: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['info', 'log'], mode);
    const req = fn(tx.objectStore('info'), tx.objectStore('log'));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

/** Replays, newest first (none when the browser has no storage). */
export async function listReplays(): Promise<ReplayInfo[]> {
  try {
    const all = (await transact('readonly', (info) => info.getAll() as IDBRequest<ReplayInfo[]>)) ?? [];
    return all.sort((a, b) => b.playedAt - a.playedAt);
  } catch {
    return [];
  }
}

/** Keeps a match that has just ended; the oldest goes once there are more than `MAX_REPLAYS`. */
export async function writeReplay({ info, log }: Replay): Promise<void> {
  await transact('readwrite', (infos, logs) => {
    infos.put(info);
    logs.put(log, info.id);
    const all = infos.getAll() as IDBRequest<ReplayInfo[]>;
    all.onsuccess = () => {
      for (const old of all.result.sort((a, b) => b.playedAt - a.playedAt).slice(MAX_REPLAYS)) {
        infos.delete(old.id);
        logs.delete(old.id);
      }
    };
  });
}

export async function readReplay(info: ReplayInfo): Promise<Replay | undefined> {
  const log = await transact('readonly', (_, logs) => logs.get(info.id) as IDBRequest<ReplayLog | undefined>);
  return log && { info, log };
}

export async function deleteReplay(id: string): Promise<void> {
  await transact('readwrite', (info, log) => {
    info.delete(id);
    log.delete(id);
  });
}
