/**
 * IndexedDB wrapper - USER DATA ONLY (sessions, meals logged, body weight, prefs, user meal favorites).
 * Static catalogs live in static_data.js.
 */
// NOTE: use a fresh DB name to avoid upgrade-blocked issues from prior versions
const DB_NAME = 'fit-tracker-v2';
const DB_VER = 4;
const STORES = {
  sessions:   { keyPath: 'id', autoIncrement: true, indexes: [['date', 'date']] },
  meals:      { keyPath: 'id', autoIncrement: true, indexes: [['date', 'date']] },
  user_meals: { keyPath: 'id', autoIncrement: true },
  body:       { keyPath: 'date' },
  prefs:      { keyPath: 'key' },
  cardio:     { keyPath: 'id', autoIncrement: true, indexes: [['date', 'date']] },
  plans:      { keyPath: 'id', autoIncrement: true },
  photos:     { keyPath: 'id', autoIncrement: true },   // progress photos — device only
};
// Image blobs don't fit the localStorage backup or a JSON export.
const NO_EXPORT = new Set(['photos']);

let _db = null;
let _opening = null;

export function db() {
  if (_db) return Promise.resolve(_db);
  if (_opening) return _opening;
  _opening = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = e => {
      const d = e.target.result;
      for (const [name, opts] of Object.entries(STORES)) {
        if (d.objectStoreNames.contains(name)) continue;
        const s = d.createObjectStore(name, { keyPath: opts.keyPath, autoIncrement: !!opts.autoIncrement });
        for (const [iname, ipath] of (opts.indexes || [])) {
          s.createIndex(iname, ipath, { unique: false });
        }
      }
    };
    r.onsuccess = () => { _db = r.result; res(_db); };
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Fit Tracker is open in another window: close it, then reopen this one'));
  });
  return _opening;
}

async function tx(store, mode = 'readonly') {
  const d = await db();
  return d.transaction(store, mode).objectStore(store);
}

function afterWrite() {
  import('./lib/backup.js').then(m => m.touchLocalBackup()).catch(() => {});
}

export async function put(store, value) {
  const s = await tx(store, 'readwrite');
  return new Promise((res, rej) => {
    const r = s.put(value);
    r.onsuccess = () => { afterWrite(); res(r.result); };
    r.onerror = () => rej(r.error);
  });
}

export async function get(store, key) {
  const s = await tx(store);
  return new Promise((res, rej) => {
    const r = s.get(key);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function getAll(store) {
  const s = await tx(store);
  return new Promise((res, rej) => {
    const r = s.getAll();
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function getByIndex(store, indexName, value) {
  const s = await tx(store);
  return new Promise((res, rej) => {
    const idx = s.index(indexName);
    const r = idx.getAll(value);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function del(store, key) {
  const s = await tx(store, 'readwrite');
  return new Promise((res, rej) => {
    const r = s.delete(key);
    r.onsuccess = () => { afterWrite(); res(); };
    r.onerror = () => rej(r.error);
  });
}

export async function pref(key, value) {
  if (value === undefined) {
    const r = await get('prefs', key);
    return r ? r.value : undefined;
  }
  await put('prefs', { key, value });
  return value;
}

export async function exportAllData() {
  const storeNames = Object.keys(STORES).filter(n => !NO_EXPORT.has(n));
  const out = { version: DB_VER, exported_at: new Date().toISOString() };
  for (const name of storeNames) {
    out[name] = await getAll(name);
  }
  return out;
}

/** Replace everything with a backup, all or nothing: one transaction, so a bad record or a closed app changes nothing. */
export async function importAllData(data) {
  const names = Object.keys(STORES).filter(n => !NO_EXPORT.has(n) && Array.isArray(data[n]));
  if (!names.length) return;
  const d = await db();
  await new Promise((res, rej) => {
    const t = d.transaction(names, 'readwrite');
    let err = null;
    t.oncomplete = () => res();
    t.onerror = () => { err ||= t.error; };
    t.onabort = () => rej(err || t.error || new Error('Restore stopped: nothing was changed'));
    try {
      for (const name of names) {
        const s = t.objectStore(name);
        s.clear();
        for (const item of data[name]) s.put(item);
      }
    } catch (e) { err = e; t.abort(); }
  });
}
