// Minimal promise wrapper over IndexedDB: one store of tables (arrays of rows) and one of binary objects.

const DB_NAME = 'mengooms_clone';
const DB_VERSION = 1;

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('tables');
      req.result.createObjectStore('objects');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let dbPromise = null;
const db = () => (dbPromise ||= open());

function request(storeName, mode, run) {
  return db().then((d) => new Promise((resolve, reject) => {
    const tx = d.transaction(storeName, mode);
    const req = run(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
  }));
}

export const idb = {
  get: (store, key) => request(store, 'readonly', (s) => s.get(key)),
  put: (store, key, value) => request(store, 'readwrite', (s) => s.put(value, key)),
  delete: (store, key) => request(store, 'readwrite', (s) => s.delete(key)),
  keys: (store) => request(store, 'readonly', (s) => s.getAllKeys()),
  clear: (store) => request(store, 'readwrite', (s) => s.clear()),
};
