/**
 * Main app: hash router, view loader, global state.
 */
import { loadCatalogs } from './lib/static_data.js';
import { pref } from './db.js';
import { localDateStr } from './lib/date.js';
import { renderHome } from './views/home.js';
import { renderWorkout } from './views/workout.js';
import { renderMeals } from './views/meals.js';
import { renderBody } from './views/body.js';
import { renderDashboard } from './views/dashboard.js';
import { renderCardio } from './views/cardio.js';
import { renderPrograms } from './views/programs.js';
import { renderTOS } from './views/tos.js';
import { renderHip } from './views/hip.js';
import { offerBackupRestore, scheduleLocalBackup, requestPersistence } from './lib/backup.js';

const ROUTES = {
  home:      renderHome,
  workout:   renderWorkout,
  daily:     renderWorkout,   // Daily Mobility, next to the active program
  routine:   renderWorkout,   // #/routine/<id>: another side routine (Basketball Warm-up)
  meals:     renderMeals,
  body:      renderBody,
  dashboard: renderDashboard,
  cardio:    renderCardio,
  tos:       renderTOS,
  hip:       renderHip,
  programs:  renderPrograms,
};

const DATED = new Set(['meals', 'body', 'cardio']);

export const $app = document.getElementById('app');

// index.html loads app.js?v=N (cache-busting) while every view imports '../app.js', so the
// browser evaluates this module twice. Only the first copy wires listeners and boots —
// otherwise each screen renders twice, and the workout screen creates duplicate sessions.
const FIRST_COPY = !window.__fitAppBooted;
window.__fitAppBooted = true;

export function navigate(route) {
  location.hash = `#/${route}`;
}

async function render() {
  const route = (location.hash.replace('#/', '') || 'home').split('/')[0];
  const fn = ROUTES[route] || renderHome;
  document.querySelectorAll('#tabbar .tab').forEach(b => {
    b.classList.toggle('active', b.dataset.route === (route === 'daily' || route === 'routine' ? 'workout' : route));
  });
  $app.innerHTML = '<div class="empty"><div class="icon">⏳</div><div>Loading…</div></div>';
  try {
    // Opening a tab always starts on today; ‹ › inside Meals, Body and Move re-render without coming through here.
    await (DATED.has(route) ? fn($app, localDateStr()) : fn($app));
  } catch (err) {
    console.error(err);
    const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
    $app.innerHTML = `<div class="card" style="text-align:center;padding:22px 16px">
      <div style="font-size:28px">😬</div>
      <h2 style="margin:8px 0 4px">This screen hit a snag</h2>
      <div class="muted" style="font-size:13px;margin-bottom:14px">Your logged workouts are saved. Reloading usually fixes it.</div>
      <button class="btn" id="err-reload">Reload</button>
      <button class="btn ghost" id="err-home" style="margin-top:8px">Go to Today</button>
      <details style="margin-top:12px;text-align:left"><summary class="muted" style="font-size:12px">Details</summary>
        <pre style="white-space:pre-wrap;font-size:11px;color:var(--danger)">${esc(err.message)}\n${esc(err.stack)}</pre></details>
    </div>`;
    $app.querySelector('#err-reload').onclick = () => location.reload();
    $app.querySelector('#err-home').onclick = () => { location.hash = '#/home'; };
  }
}

/**
 * Anything that fails outside a screen render (a save in a tap handler, a timer): say so instead of
 * failing silently, at most once every 10 s. Other sites' errors (YouTube, the CDN) are ignored.
 */
let _lastErrToast = 0;
function reportError(msg) {
  const m = String(msg || '');
  if (/ResizeObserver|AbortError|NotAllowedError|play\(\) request|Load failed|NetworkError|Failed to fetch/i.test(m)) return;
  if (Date.now() - _lastErrToast < 10000) return;
  _lastErrToast = Date.now();
  toast(/save|put|transaction|IDB|database|quota/i.test(m) ? 'Something didn\'t save. Reload and check your last set.' : 'Something went wrong. If the screen looks off, reload.', 4000);
}
if (FIRST_COPY) {
  window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); reportError(e.reason?.message || e.reason); });
  window.addEventListener('error', (e) => {
    if (e.filename && !e.filename.startsWith(location.origin)) return;
    reportError(e.message);
  });
}

if (FIRST_COPY) {
  document.querySelectorAll('#tabbar .tab').forEach(b => {
    b.addEventListener('click', () => navigate(b.dataset.route));
  });
  window.addEventListener('hashchange', render);
}

// Toast helper
export function toast(msg, ms = 1800) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

// Every sheet used to push the *same* constant history state ({fitSheet: 1}), so every
// still-open sheet's popstate listener would react to ANY sheet's dismissal — closing two
// or more nested sheets in the same tick (e.g. a "close this, then close its parent too"
// flow, or even just a plain backdrop-tap/Cancel while sheets are nested 2+ deep) fired a
// burst of popstate events that got misattributed to sheets that were never meant to
// close, silently discarding whatever the user had in progress underneath (e.g. a combo
// mid-build). Each sheet now gets a unique, monotonically increasing token and only
// dismisses when the *current* history state's token has dropped below its own — a
// comparison that stays correct even across orphaned entries left by sheets that closed
// with syncHistory=false to open a follow-up sheet immediately.
let _sheetToken = 0;

// Sheet helper — hooks.onClose on dismiss; device back closes sheet first
export function openSheet(contentBuilder) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  backdrop.appendChild(sheet);
  document.body.appendChild(backdrop);
  let closed = false;
  const token = ++_sheetToken;
  const hooks = {
    onClose: null,
    // A sheet that opens a chain of its OWN nested sub-sheets via syncHistory=false
    // (so each hop doesn't fight the next pushState — see the dismiss() comment above)
    // leaves history.state pointing at whichever sub-sheet pushed last once that chain
    // resolves, not back at this sheet's own token — so this sheet's *own* eventual
    // close() would never fire its history.back() (the equality check below would never
    // match), permanently leaking those entries. Call this once such a chain is fully
    // resolved (success or cancelled) to re-stamp the current entry as this sheet's own,
    // restoring normal back-button behavior for it. Synchronous, fires no navigation.
    resyncHistory: () => {
      if (!closed && history.state?.fitSheet !== token) {
        history.replaceState({ fitSheet: token }, '', location.pathname + location.search + location.hash);
      }
    },
  };

  const dismiss = (syncHistory = true) => {
    if (closed) return;
    closed = true;
    hooks.onClose?.();
    backdrop.remove();
    window.removeEventListener('popstate', onPopState);
    if (syncHistory && history.state?.fitSheet === token) history.back();
  };

  function onPopState() {
    if (closed || !document.body.contains(backdrop)) return;
    // Dismiss only once navigation has moved back to or past this sheet's own entry —
    // not on every popstate regardless of whose entry it actually belongs to.
    if ((history.state?.fitSheet ?? 0) < token) dismiss(false);
  }

  // Keep full path + hash (empty url breaks iOS Safari → wrong path → GitHub 404)
  history.pushState({ fitSheet: token }, '', location.pathname + location.search + location.hash);
  window.addEventListener('popstate', onPopState);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) dismiss(true); });

  /** @param {boolean} [syncHistory=true] pass false when opening another sheet immediately */
  const close = (syncHistory = true) => dismiss(syncHistory);
  contentBuilder(sheet, close, hooks);
  return close;
}

// Boot
if (FIRST_COPY) (async () => {
  const { initUpdates } = await import(`./lib/updates.js?v=${window.__FIT_V ?? ''}`);
  initUpdates();
  import('./lib/wake_lock.js').then(m => m.initWakeLock()).catch(() => {});
  requestPersistence();   // ask iOS to stop evicting our storage (fire-and-forget)
  // v82: no hip restrictions (the user's call). Clear flare mode and its paused exercises once.
  pref('hip_restrictions_off').then(async (done) => {
    if (done) return;
    await pref('hip_flare', null);
    await pref('hip_paused', {});
    await pref('hip_restrictions_off', true);
  }).catch(() => {});
  loadCatalogs().catch(err => console.error('[boot] catalogs failed', err));
  await import('./lib/favorites.js').then(m => m.loadFavorites()).catch(() => {});
  await import('./lib/local_videos.js').then(m => m.loadLocalVideos()).catch(() => {});
  await offerBackupRestore();
  // v227: a plyo box joined the home gear. Add it once to an equipment list picked before that; unticking it later sticks.
  await (async () => {
    if (await pref('plyo_box_added')) return;
    const eq = await pref('equipment');
    if (Array.isArray(eq) && !eq.includes('box')) await pref('equipment', [...eq, 'box']);
    await pref('plyo_box_added', true);
  })().catch(() => {});
  // v234: same for ankle weights and a jump rope.
  await (async () => {
    if (await pref('rope_ankle_added')) return;
    const eq = await pref('equipment');
    if (Array.isArray(eq)) await pref('equipment', [...new Set([...eq, 'ankle_weight', 'jump_rope'])]);
    await pref('rope_ankle_added', true);
  })().catch(() => {});
  // One-time merge of duplicate workout sessions left by the old double boot.
  try {
    const { dedupeSessions } = await import('./lib/session_dedupe.js');
    const removed = await dedupeSessions();
    if (removed) toast(`Merged ${removed} duplicate workout session${removed === 1 ? '' : 's'}`, 3000);
  } catch (err) { console.error('[boot] session dedupe failed', err); }
  if (!location.hash) location.hash = '#/home';
  await render();
  scheduleLocalBackup();
})();

if (FIRST_COPY) document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') scheduleLocalBackup();
});
