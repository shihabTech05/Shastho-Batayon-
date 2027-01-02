// Local browser persistence: owner-scoped JSON state in localStorage + exact binary file blobs in IndexedDB

const DB_NAME = 'shastho_batayon_blobs_v2';
const STORE_NAME = 'report_originals';

export function ownerStorageKey(ownerId: string, bucket: string): string {
  const safeOwner = ownerId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `sb_owner_${safeOwner}_${bucket}_v2`;
}

export function ownerSnapshotKey(ownerId: string): string {
  return ownerStorageKey(ownerId, 'data');
}

export function buildBlobKey(ownerId: string, reportId: string): string {
  const safeOwner = ownerId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${safeOwner}::${reportId}`;
}

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

function openBlobDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveOriginalBlob(blobKey: string, blob: Blob): Promise<boolean> {
  const db = await openBlobDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, blobKey);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export type BlobReadResult<TBlob = Blob> =
  | { status: 'found'; blob: TBlob }
  | { status: 'missing' }
  | { status: 'error'; error?: unknown };

export async function readOriginalBlobStrict(blobKey: string): Promise<BlobReadResult<Blob>> {
  const db = await openBlobDb();
  if (!db) {
    return { status: 'error', error: new Error('IndexedDB unavailable') };
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(blobKey);
      let settled = false;
      let pendingResult: BlobReadResult<Blob> = { status: 'missing' };
      const done = (res: BlobReadResult<Blob>) => {
        if (!settled) {
          settled = true;
          resolve(res);
        }
      };
      req.onsuccess = () => {
        if (req.result !== undefined && req.result !== null) {
          pendingResult = { status: 'found', blob: req.result as Blob };
        } else {
          pendingResult = { status: 'missing' };
        }
      };
      req.onerror = () => done({ status: 'error', error: req.error });
      tx.oncomplete = () => done(pendingResult);
      tx.onerror = () => done({ status: 'error', error: tx.error });
      tx.onabort = () => done({ status: 'error', error: tx.error || new Error('tx_aborted') });
    } catch (err) {
      resolve({ status: 'error', error: err });
    }
  });
}

export async function getOriginalBlob(blobKey: string): Promise<Blob | null> {
  const res = await readOriginalBlobStrict(blobKey);
  return res.status === 'found' ? res.blob : null;
}

export async function deleteOriginalBlob(blobKey: string): Promise<boolean> {
  const db = await openBlobDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(blobKey);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function deleteOwnerOriginalBlobs(ownerId: string): Promise<boolean> {
  const db = await openBlobDb();
  if (!db) return false;
  const prefix = `${ownerId.replace(/[^a-zA-Z0-9_-]/g, '_')}::`;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        if (typeof cursor.key === 'string' && cursor.key.startsWith(prefix)) {
          cursor.delete();
        }
        cursor.continue();
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export function clearOwnerStorage(ownerId: string): void {
  const prefix = `sb_owner_${ownerId.replace(/[^a-zA-Z0-9_-]/g, '_')}_`;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(prefix)) keysToRemove.push(k);
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

export function estimateStorageUsageBytes(): number {
  let total = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('sb_')) {
        const v = window.localStorage.getItem(k) || '';
        total += k.length + v.length;
      }
    }
  } catch {
    return 0;
  }
  return total * 2; // approx UTF-16 bytes
}
