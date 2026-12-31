/**
 * Service worker — offline fallback for catalogs; app code always loads from network.
 */
const CACHE = 'fit-tracker-v238';

self.addEventListener('install', e => {
  self.skipWaiting(); // activate immediately so stale HTTP-cached JS gets bypassed on next reload
  e.waitUntil(
    caches.open(CACHE).then(c =>
      // Shell entry points only. Module URLs carry a ?v= query that lives in index.html,
      // so precaching them by bare path would never match the real request — they get
      // cached at runtime on first online load instead.
      c.addAll([
        './',
        './index.html',
        './data/library.json',
        './data/meal_library.json',
        './data/common_foods.json',
        './data/providers/pjf.json',
        './data/providers/trainheroic.json',
        './data/providers/hoopstudy.json',
        './data/clips.json',
      ]).catch(err => console.warn('cache miss', err))
    )
  );
});

self.addEventListener('activate', e => {
  // Carry the previous version's cached files over before deleting its cache: the new cache only
  // fills as files load online, so without this the first offline launch after an update is blank.
  e.waitUntil((async () => {
    const cur = await caches.open(CACHE);
    for (const k of (await caches.keys()).filter(k => k !== CACHE)) {
      const old = await caches.open(k);
      for (const req of await old.keys()) {
        if (!(await cur.match(req))) { const res = await old.match(req); if (res) await cur.put(req, res); }
      }
      await caches.delete(k);
    }
  })());
  self.clients.claim();
});

// "Rest over" notification: tapping it brings the app back.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list[0];
    return c ? c.focus() : self.clients.openWindow('./#/workout');
  }));
});

self.addEventListener('message', e => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

// Connected but dead wifi: a fetch neither answers nor fails, so "network first" used to wait forever
// and the app sat on its opening logo. Every fetch with a saved copy now has a time limit.
const NAV_WAIT_MS = 4000;    // the page itself
const FILE_WAIT_MS = 6000;   // code and styles
const DATA_WAIT_MS = 10000;  // catalogs (library.json is 2.6 MB)
const SAVED_MODE_MS = 60000;
// After one timeout, use saved copies straight away for a minute: the ~60 files load in chains, so
// waiting on each would add up, and one source keeps the page and its code from the same release.
let savedUntil = 0;

/** Network first, saved copy when it fails or takes too long. A late answer still refreshes the saved copy. */
async function networkFirst(e, { net = e.request, init, wait, saved, fresh = false }) {
  const load = (async () => {
    const res = await fetch(net, init);
    if (!res.ok) return res;
    const copy = res.clone();
    await res.clone().arrayBuffer();   // headers can arrive and the rest stall, so wait for all of it
    caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
    return res;
  })();
  e.waitUntil(load.catch(() => {}));

  if (!fresh && Date.now() < savedUntil) {
    const hit = await saved();
    if (hit) return hit;
  }
  let timer;
  const late = new Promise(r => { timer = setTimeout(r, wait, 'late'); });
  try {
    const first = await Promise.race([load, late]);
    if (first !== 'late') { if (fresh) savedUntil = 0; return first; }
    const hit = await saved();
    if (!hit) return await load;       // nothing saved: keep waiting
    savedUntil = Date.now() + SAVED_MODE_MS;
    return hit;
  } catch (err) {
    const hit = await saved();
    if (hit) return hit;
    throw err;
  } finally { clearTimeout(timer); }
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== 'GET') return;
  // Never saved: an old version number would fight the update checker.
  if (url.pathname.endsWith('version.json')) return;

  // Navigations ("/" has no .html suffix, so the extension test below never catches it).
  // Without a saved shell the app cannot boot offline at all.
  if (e.request.mode === 'navigate') {
    e.respondWith(networkFirst(e, {
      init: { cache: 'no-store' }, wait: NAV_WAIT_MS,
      fresh: url.searchParams.has('_fit'),   // "Update now" was tapped: always try the network
      saved: async () => (await caches.match(e.request)) || caches.match('./index.html'),
    }));
    return;
  }

  // App code: the network wins whenever it answers, so stale code never serves (the v33 fix).
  if (/\.(js|html|css)$/.test(url.pathname)) {
    // GitHub Pages' CDN keeps a file for up to ~10 min after a deploy, so a new app.js could load
    // old views. Modules without their own ?v= are fetched with this build's number, so every file
    // comes from the same release (cached under the plain URL for offline).
    let net = e.request;
    if (url.pathname.endsWith('.js') && !url.searchParams.has('v')) {
      const u = new URL(url); u.searchParams.set('sv', CACHE.replace(/\D/g, ''));
      net = new Request(u.href, { credentials: e.request.credentials });
    }
    e.respondWith(networkFirst(e, {
      net, init: { cache: 'no-store' }, wait: FILE_WAIT_MS,
      // Right after an update app.js?v=<new> isn't saved yet, the previous build's is.
      saved: async () => (await caches.match(e.request)) || caches.match(e.request, { ignoreSearch: true }),
    }));
    return;
  }

  // Data JSON
  if (url.pathname.endsWith('.json')) {
    e.respondWith(networkFirst(e, { wait: DATA_WAIT_MS, saved: () => caches.match(e.request) }));
  }
});
