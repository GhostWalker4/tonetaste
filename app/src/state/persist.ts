import type { Persisted } from './types';

/** Local storage without accounts: one record in IndexedDB (docs/decisiones.md). */
const DB_NAME = 'tonetaste';
const STORE = 'kv';
const RECORD = 'state';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const request = work(transaction.objectStore(STORE));
        transaction.oncomplete = () => {
          db.close();
          resolve(request.result);
        };
        transaction.onerror = () => {
          db.close();
          reject(transaction.error);
        };
      }),
  );
}

/** What was saved on an earlier visit, or null. Never throws: a browser without storage starts empty. */
export async function loadState(): Promise<Persisted | null> {
  try {
    return ((await run('readonly', (store) => store.get(RECORD))) as Persisted | undefined) ?? null;
  } catch {
    return null;
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
let pending: Persisted | null = null;

function flush() {
  clearTimeout(timer);
  if (!pending) return;
  const state = pending;
  pending = null;
  run('readwrite', (store) => store.put(state, RECORD)).catch(() => {
    // Private mode or a full disk: keep working in memory.
  });
}

/** Saves soon, grouping bursts of changes into one write. */
export function saveState(state: Persisted): void {
  pending = state;
  clearTimeout(timer);
  timer = setTimeout(flush, 250);
}

/** Writes anything still waiting, for when the page is being closed. */
export function flushState(): void {
  flush();
}
