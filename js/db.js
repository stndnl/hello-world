'use strict';

// A small wrapper around IndexedDB. Three stores:
//   fasts    { id, start, end, targetHours }   start/end are ms timestamps, end null while running
//   cheats   { date }                           'YYYY-MM-DD', at most one per day
//   settings { key, value }
const DB = (() => {
  const NAME = 'fasting-tracker';
  const VERSION = 1;
  let opening = null;

  function open() {
    if (!opening) {
      opening = new Promise((resolve, reject) => {
        const req = indexedDB.open(NAME, VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('fasts')) db.createObjectStore('fasts', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('cheats')) db.createObjectStore('cheats', { keyPath: 'date' });
          if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return opening;
  }

  // Runs fn(transaction) and resolves once the transaction has committed.
  async function run(stores, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(stores, mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
      const out = fn(tx);
      if (out && typeof out.onsuccess !== 'undefined') {
        out.onsuccess = () => { result = out.result; };
      }
    });
  }

  return {
    getAll: (store) => run([store], 'readonly', (tx) => tx.objectStore(store).getAll()),
    put: (store, value) => run([store], 'readwrite', (tx) => { tx.objectStore(store).put(value); }),
    del: (store, key) => run([store], 'readwrite', (tx) => { tx.objectStore(store).delete(key); }),

    replaceAll: (fasts, cheats) => run(['fasts', 'cheats'], 'readwrite', (tx) => {
      const f = tx.objectStore('fasts');
      const c = tx.objectStore('cheats');
      f.clear();
      c.clear();
      fasts.forEach((x) => f.put(x));
      cheats.forEach((d) => c.put({ date: d }));
    }),

    clearAll: () => run(['fasts', 'cheats', 'settings'], 'readwrite', (tx) => {
      ['fasts', 'cheats', 'settings'].forEach((s) => tx.objectStore(s).clear());
    }),
  };
})();
