import type { BatchState, TimelineEntry } from "../domain/batches";
import type { ProfileState } from "../domain/profiles";
import type { ShellState } from "../domain/shell";
import { browserBatchStore, parseBatchState } from "./batch-store";
import { browserProfileStore, parseProfileState } from "./profile-store";
import { browserShellStore, parseShellState } from "./shell-store";

export interface WebSnapshot {
  shell: ShellState | null;
  profileState: ProfileState | null;
  batchState: BatchState | null;
}

/**
 * Version of the stored snapshot's shape. Raise it whenever a release changes how records are stored: the first
 * load after the upgrade keeps an untouched copy of the old record (and its photos) under `backup-v<old>` before
 * the app saves the new shape over it. Snapshots written before versioning count as 1.
 */
export const SCHEMA_VERSION = 2;

interface StoredSnapshot extends WebSnapshot {
  version?: number;
}

const keys = ["fermentstation.shell", "fermentstation.profiles", "fermentstation.batches"] as const;
let queue: Promise<void> = Promise.resolve();
let loading: Promise<WebSnapshot | null> | undefined;
let persistRequested = false;

/** Opening can fail while the browser is busy (another tab upgrading, the app waking up); retry before giving up. */
export async function openDatabase(attempts = 3, wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))): Promise<IDBDatabase> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await openDatabaseOnce();
    } catch (error) {
      if (attempt >= attempts) throw error;
      await wait(250 * 2 ** (attempt - 1));
    }
  }
}

/** Asks the browser not to evict the app's data under storage pressure. Silent on Chrome/Android; best effort elsewhere. */
function requestPersistentStorage() {
  if (persistRequested) return;
  persistRequested = true;
  const storage = typeof navigator === "undefined" ? undefined : navigator.storage;
  if (!storage?.persist) return;
  void storage.persisted().then((persisted) => persisted || storage.persist()).catch(() => undefined);
}

function openDatabaseOnce(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("fermentstation", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("records");
      request.result.createObjectStore("photos");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB upgrade blocked"));
  });
}

function complete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Storage transaction aborted"));
    transaction.onerror = () => reject(transaction.error ?? new Error("Storage transaction failed"));
  });
}

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function write(db: IDBDatabase, snapshot: WebSnapshot): Promise<void> {
  const records: StoredSnapshot = { ...structuredClone(snapshot), version: SCHEMA_VERSION };
  const photos: [string, Blob][] = [];
  for (const batch of records.batchState ? [...records.batchState.batches, ...records.batchState.trash] : []) {
    for (const entry of [...batch.timeline, ...batch.timelineTrash]) {
      if (entry.kind !== "photo") continue;
      const key = JSON.stringify([batch.id, entry.id]);
      const response = await fetch(entry.dataUrl);
      if (!response.ok) throw new Error("Unable to read photo");
      photos.push([key, await response.blob()]);
      Object.assign(entry, { photoRef: key });
      delete (entry as { dataUrl?: string }).dataUrl;
    }
  }
  const tx = db.transaction(["records", "photos"], "readwrite");
  const done = complete(tx);
  try {
    const store = tx.objectStore("photos");
    // ponytail: rewrite all photos per snapshot; use incremental writes if library size makes saves slow.
    store.clear();
    for (const [key, photo] of photos) store.put(photo, key);
    tx.objectStore("records").put(records, "snapshot");
  } catch (error) {
    tx.abort();
    await done.catch(() => undefined);
    throw error;
  }
  await done;
}

export function loadWebState(): Promise<WebSnapshot | null> {
  requestPersistentStorage();
  if (!loading) loading = readWebState().finally(() => { loading = undefined; });
  return loading;
}

async function readWebState(): Promise<WebSnapshot | null> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(["records", "photos"], "readonly");
    const done = complete(tx);
    const request = tx.objectStore("records").get("snapshot");
    const photosRequest = tx.objectStore("photos").getAll();
    const keysRequest = tx.objectStore("photos").getAllKeys();
    await done;
    const stored = request.result as StoredSnapshot | undefined;
    if (stored) {
      const raw = structuredClone(stored);
      const photos = new Map(keysRequest.result.map((key, index) => [String(key), photosRequest.result[index] as Blob]));
      await restorePhotos(stored.batchState, photos);
      const shell = stored.shell === null ? null : parseShellState(stored.shell);
      const profileState = stored.profileState === null ? null : parseProfileState(stored.profileState);
      const batchState = stored.batchState === null ? null : parseBatchState(stored.batchState);
      const version = stored.version ?? 1;
      const lossy = (stored.profileState && (!profileState || profileState.profiles.length < stored.profileState.profiles.length)) ||
        (stored.batchState && (!batchState || batchState.batches.length < stored.batchState.batches.length ||
          batchState.trash.length < stored.batchState.trash.length));
      // Keep the untouched record before the app saves an upgraded or repaired copy over it.
      if (version < SCHEMA_VERSION || lossy) await keepBackup(db, version < SCHEMA_VERSION ? `backup-v${version}` : "backup-repair", raw, photos);
      return { shell, profileState, batchState };
    }
    const values = keys.map((key) => localStorage.getItem(key));
    if (values.every((value) => value === null)) return null;
    const snapshot = { shell: browserShellStore.load(), profileState: browserProfileStore.load(), batchState: browserBatchStore.load() };
    const parsed = [snapshot.shell, snapshot.profileState, snapshot.batchState];
    await write(db, snapshot);
    // A value that could not be read stays in localStorage untouched; the rest moves to IndexedDB.
    keys.forEach((key, i) => { if (parsed[i] && localStorage.getItem(key) === values[i]) localStorage.removeItem(key); });
    return snapshot;
  } finally {
    db.close();
  }
}

/** Puts stored photos back into their timeline entries. A photo whose file is gone is dropped, not fatal. */
async function restorePhotos(state: BatchState | null, photos: Map<string, Blob>) {
  for (const batch of state ? [...state.batches, ...state.trash] : []) {
    for (const list of ["timeline", "timelineTrash"] as const) {
      if (!Array.isArray(batch[list])) continue;
      const kept: TimelineEntry[] = [];
      for (const entry of batch[list]) {
        const ref = (entry as TimelineEntry & { photoRef?: string }).photoRef;
        if (entry.kind === "photo" && ref !== undefined) {
          const photo = photos.get(ref);
          if (!photo) continue;
          entry.dataUrl = await dataUrl(photo);
          delete (entry as TimelineEntry & { photoRef?: string }).photoRef;
        }
        kept.push(entry);
      }
      (batch as Record<typeof list, TimelineEntry[]>)[list] = kept;
    }
  }
}

/** Stores a one-off copy of a record and its photos. An existing backup under the same key is never replaced. */
async function keepBackup(db: IDBDatabase, key: string, snapshot: StoredSnapshot, photos: Map<string, Blob>) {
  try {
    const tx = db.transaction("records", "readwrite");
    const done = complete(tx);
    const store = tx.objectStore("records");
    const existing = store.getKey(key);
    existing.onsuccess = () => { if (existing.result === undefined) store.put({ savedAt: Date.now(), snapshot, photos: [...photos] }, key); };
    await done;
  } catch {
    // A backup that does not fit must not stop the data from loading.
  }
}

/** Reads a backup kept by an upgrade or repair, for support and tests. */
export async function readWebBackup(key: string): Promise<{ savedAt: number; snapshot: StoredSnapshot; photos: [string, Blob][] } | undefined> {
  const db = await openDatabase();
  try {
    const tx = db.transaction("records", "readonly");
    const done = complete(tx);
    const request = tx.objectStore("records").get(key);
    await done;
    return request.result;
  } finally {
    db.close();
  }
}

export function saveWebState(snapshot: WebSnapshot): Promise<void> {
  const copy = structuredClone(snapshot);
  const operation = queue.catch(() => undefined).then(async () => {
    const db = await openDatabase();
    try { await write(db, copy); } finally { db.close(); }
  });
  queue = operation;
  return operation;
}
