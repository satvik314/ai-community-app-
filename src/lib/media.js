// Build videos are kept in IndexedDB on this device (localStorage is too small for video).
const DB = 'bfwai-media';
const STORE = 'videos';

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, run) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = run(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const saveVideo = (id, blob) => tx('readwrite', (s) => s.put(blob, id));
export const loadVideo = (id) => tx('readonly', (s) => s.get(id));
export const deleteVideo = (id) => tx('readwrite', (s) => s.delete(id));
