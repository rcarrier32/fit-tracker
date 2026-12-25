/**
 * Shared exercise UI — the one way every plan shows an exercise (FKH pattern):
 *
 *   list   → exerciseRowHTML: compact row, 16:9 thumb, name, prescription, set dashes, check
 *   detail → openExerciseDetail: embedded video on top, then sets/log, then how-to
 *
 * Plans supply plain exercise objects; anything new (future programs included) only has
 * to fill in this shape to get the full experience:
 *
 *   { id, name, subtitle?, sets ('3 × 10 per leg'), freq?, cues: [], warning?, askPt?,
 *     videoId? | video_url?, videoTitle?, link?, search?, source?, optional? }
 */
import { openSheet, toast } from '../app.js';
import { localFor, muxThumb, attachMuxVideos, playable, videoSrcKey, clipFor, saveClip } from './local_videos.js';
import { tagChipsHTML } from './taxonomy.js';
import { getCachedSync } from './static_data.js';
import { isFav, toggleFav } from './favorites.js';

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** YouTube id from an id, a watch/short/embed URL, or null. */
export function ytId(v) {
  if (!v) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(v)) return v;
  const m = String(v).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

const videoOf = (ex) => ytId(ex.videoId) || ytId(ex.video_url);
/** Start offset in seconds from ex.start or a ?t= / &start= on the video URL (0 if none). */
export function ytStart(ex) {
  if (ex?.start) return +ex.start || 0;
  const m = String(ex?.video_url || '').match(/[?&](?:t|start)=(\d+)/);
  return m ? +m[1] : 0;
}

/** Set circles for "3 × 10 per leg" → 3; timed or one-off work → 1. */
export function setCount(rx) {
  const m = String(rx ?? '').match(/^\s*(\d+)\s*[×x]\s*/i);
  return m ? Math.min(Math.max(+m[1], 1), 10) : 1;
}

/** What one set asks for: "3 × 10 per leg" → "10 per leg". */
export function perSetLabel(rx) {
  const text = String(rx ?? '');
  const m = text.match(/^\s*\d+\s*[×x]\s*(.+)$/i);
  return m ? m[1] : (text || 'Done');
}

function thumbHTML(ex) {
  const l = localFor(ex.name);
  const mux = l?.v;
  const vid = l?.yt || videoOf(ex);
  const box = 'flex-shrink:0;width:104px;aspect-ratio:16/9;border-radius:8px;overflow:hidden;position:relative;background:#0f172a';
  if (vid || mux || l?.url) {
    return `
      <div style="${box}">
        <img src="${mux ? muxThumb(mux) : vid ? `https://img.youtube.com/vi/${vid}/mqdefault.jpg` : ''}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"
          style="width:100%;height:100%;object-fit:cover;display:block">
        <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
          width:24px;height:24px;border-radius:50%;background:rgba(0,0,0,0.65);
          display:flex;align-items:center;justify-content:center;font-size:11px;color:#fff;
          border:1px solid rgba(255,255,255,0.3)">▶</div>
      </div>`;
  }
  return `
    <div style="${box};display:flex;flex-direction:column;align-items:center;justify-content:center;
      gap:2px;color:#475569;border:1px solid rgba(255,255,255,0.06)">
      <span style="font-size:13px">▶</span>
      <span style="font-size:8px;letter-spacing:0.06em">${ex.link ? 'LINK' : 'NO VIDEO'}</span>
    </div>`;
}

/**
 * Compact list row. Tapping the row fires [data-open=key]; the circle fires [data-check=key].
 * @param {object} ex
 * @param {{ key?: string, rx?: string, done?: boolean, sets?: boolean[], accent?: string,
 *           edited?: boolean, check?: boolean, badge?: string }} o
 */
export function exerciseRowHTML(ex, o = {}) {
  const key = esc(o.key ?? ex.id);
  const accent = o.accent || 'var(--accent)';
  const done = !!o.done;
  const sets = o.sets || [];
  const n = sets.filter(Boolean).length;
  const rx = o.rx ?? ex.sets ?? '';
  return `
    <div data-open="${key}" style="background:rgba(255,255,255,0.03);
      border:1px solid ${done ? accent : 'rgba(255,255,255,0.08)'};
      border-radius:12px;padding:8px;display:flex;align-items:center;gap:10px;cursor:pointer;
      transition:border-color 0.2s ease;${done ? 'opacity:0.65' : ''}">
      ${thumbHTML(ex)}
      <div style="flex:1;min-width:0">
        <div style="display:flex;align-items:center;gap:5px;min-width:0">
          <div style="font-size:13px;font-weight:700;color:#f1f5f9;line-height:1.25;
            overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(ex.name)}</div>
          ${ex.optional ? `<span style="font-size:8.5px;padding:1px 4px;border-radius:3px;
            border:1px solid rgba(255,255,255,0.12);color:#64748b;flex-shrink:0">OPTIONAL</span>` : ''}
          ${ex.warning ? `<span style="font-size:12px;color:#fca5a5;flex-shrink:0">⚠</span>` : ''}
        </div>
        ${o.badge ? `<div style="font-size:12px;color:${accent};margin-top:2px;letter-spacing:0.04em">${esc(o.badge)}</div>` : ''}
        ${rx ? `<div style="font-size:13px;color:#94a3b8;margin-top:3px;line-height:1.3;
          overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
          ${esc(rx)}${o.edited ? ` <span style="color:${accent}">✎</span>` : ''}</div>` : ''}
        ${sets.length > 1 ? `
          <div style="display:flex;gap:3px;margin-top:5px;align-items:center">
            ${sets.map(d => `<span style="width:14px;height:3px;border-radius:2px;
              background:${d ? accent : 'rgba(255,255,255,0.12)'}"></span>`).join('')}
            <span style="font-size:12px;color:#64748b;margin-left:3px">${n}/${sets.length}</span>
          </div>` : ''}
      </div>
      ${o.check === false ? '' : `
      <button data-check="${key}" aria-label="${done ? 'Mark not done' : 'Mark done'}"
        style="flex-shrink:0;width:30px;height:30px;border-radius:50%;
          border:1.5px solid ${done ? accent : 'rgba(255,255,255,0.25)'};
          background:${done ? accent : 'transparent'};
          color:${done ? '#0f172a' : 'rgba(255,255,255,0.4)'};
          display:flex;align-items:center;justify-content:center;cursor:pointer;
          font-size:13px;font-weight:700">${done ? '✓' : '○'}</button>`}
    </div>`;
}

/**
 * Wire a list rendered with exerciseRowHTML. The check circle never opens the detail.
 * @param {Element} root
 * @param {{ open: (key: string) => void, check?: (key: string) => void }} h
 */
export function wireExerciseRows(root, h) {
  root.querySelectorAll('[data-check]').forEach(btn => {
    btn.onclick = (e) => { e.stopPropagation(); h.check?.(btn.dataset.check); };
  });
  root.querySelectorAll('[data-open]').forEach(row => {
    row.onclick = () => h.open(row.dataset.open);
  });
}

/**
 * Level switcher right under the name — the mid-workout control. One tap to the easier or
 * harder version; the full ladder (with the readiness note) sits further down.
 */
function levelBarHTML(l, accent) {
  const n = l.steps.length;
  const btn = (step, label, on) => `<button data-step="${step}" ${on ? '' : 'disabled'}
    style="flex-shrink:0;padding:7px 10px;border-radius:8px;font-size:13px;font-weight:700;
      cursor:${on ? 'pointer' : 'default'};opacity:${on ? 1 : 0.3};
      background:transparent;border:1px solid ${accent}55;color:${accent}">${label}</button>`;
  return `
    <div style="display:flex;align-items:center;gap:8px;margin-top:10px;padding:8px;border-radius:10px;
      background:${l.ready ? accent + '14' : 'rgba(255,255,255,0.03)'};
      border:1px solid ${l.ready ? accent + '88' : 'rgba(255,255,255,0.08)'}">
      ${btn(l.current - 1, '‹ Easier', l.current > 0)}
      <div style="flex:1;min-width:0;text-align:center">
        <div style="font-size:12px;letter-spacing:0.1em;color:${accent};font-weight:700">LEVEL ${l.current + 1} OF ${n}</div>
        ${l.ready ? `<div style="font-size:12.5px;color:${accent};margin-top:1px">Ready to move up ↑</div>`
          : `<div style="font-size:12.5px;color:#64748b;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(l.name)}</div>`}
      </div>
      ${btn(l.current + 1, 'Harder ›', l.current < n - 1)}
    </div>`;
}

/** Progression ladder: every step tappable, current one highlighted, harder ones to the right. */
function ladderHTML(l, accent) {
  return `
    <div style="margin-top:16px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,0.03);
      border:1px solid ${l.ready ? accent + '66' : 'rgba(255,255,255,0.08)'}">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
        <div style="font-size:12px;letter-spacing:0.12em;color:#64748b;font-weight:700">ALL VERSIONS</div>
        <div style="font-size:12.5px;color:#64748b">${esc(l.name)}</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:5px;margin-top:8px">
        ${l.steps.map((st, i) => {
          const cur = i === l.current;
          return `<button data-step="${i}" style="display:flex;align-items:center;gap:8px;width:100%;text-align:left;
            padding:7px 9px;border-radius:8px;cursor:${cur ? 'default' : 'pointer'};
            background:${cur ? accent + '1f' : 'transparent'};
            border:1px solid ${cur ? accent + '88' : 'rgba(255,255,255,0.07)'};color:${cur ? '#f1f5f9' : '#94a3b8'}">
            <span style="width:18px;font-size:12px;font-weight:800;color:${cur ? accent : '#475569'}">${i + 1}</span>
            <span style="flex:1;font-size:14px;font-weight:${cur ? 700 : 500}">${esc(st.name)}</span>
            <span style="font-size:12px;color:${cur ? accent : '#475569'}">${cur ? 'NOW' : i < l.current ? 'easier' : 'harder'}</span>
          </button>`;
        }).join('')}
      </div>
      ${l.note ? `<div style="font-size:13px;color:${l.ready ? accent : '#94a3b8'};margin-top:8px;line-height:1.45">${esc(l.note)}</div>` : ''}
    </div>`;
}

const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** The video the sheet plays for ex: { l (provider entry), vid (YouTube id), src (clip key) }. */
/** Facebook's embed player for a public reel or video link (facebook.com/reel/…, …/videos/…, watch?v=), or null. */
export function fbEmbed(url) {
  if (!/^https:\/\/(www\.|m\.)?facebook\.com\/(reel\/\d+|[^/]+\/videos\/\d+|watch\/?\?v=\d+)/.test(url || '')) return null;
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&autoplay=false`;
}

function sheetVideo(ex) {
  const l = ex.rowVideo ? null : localFor(ex.name);   // a plan row's own video wins
  if (l?.v || l?.url) return { l, src: videoSrcKey(l), ytBackup: videoOf(ex) || l.yt_backup || null };   // YouTube copy for when the stream fails
  const vid = l?.yt || videoOf(ex);
  return vid ? { l, vid, src: videoSrcKey({ yt: vid }) } : { l };
}

/**
 * The demo video for an exercise (the user's own program demo, else YouTube, else a search
 * link), wrapped so the clip tools can redraw it. A clip (local_videos clipFor) plays only
 * that part, looping; `full` ignores it.
 */
function videoBlockHTML(ex, { full = false } = {}) {
  const { l, vid, src, ytBackup } = sheetVideo(ex);
  const clip = full ? null : clipFor(ex.name, src);
  const label = l?.source === 'pjf' ? 'PJF Performance demo' : l?.source === 'trainheroic' ? 'TrainHeroic demo' : l?.source === 'hoopstudy' ? 'HoopStudy demo' : l ? 'Your program\'s demo' : '';
  const clipAttrs = clip ? `data-start="${clip.start}" data-end="${clip.end}"` : '';
  const clipLine = clip ? `✂ ${mmss(clip.start)}–${mmss(clip.end)} <button class="clip-full" type="button"
    style="background:none;border:none;padding:0;color:#7dd3fc;font-size:12.5px;cursor:pointer">full video</button>` : '';
  const note = (t) => (t || clipLine) ? `<div style="font-size:12.5px;color:#64748b;margin-top:5px;line-height:1.35">${[t, clipLine].filter(Boolean).join(' · ')}</div>` : '';
  let body;
  if (l?.v) {
    body = `<div class="ex-video">
        <video data-mux="${esc(l.v)}" ${ytBackup ? `data-yt="${esc(ytBackup)}" data-yt-start="${ytStart(ex) || 0}"` : ''} ${clipAttrs} controls playsinline preload="metadata" poster="${muxThumb(l.v)}"
          style="position:absolute;inset:0;width:100%;height:100%;background:#000"></video>
      </div>${note(label)}`;
  } else if (l?.url) {
    const hls = /\.m3u8(\?|$)/i.test(l.url);
    body = `<div class="ex-video">
        <video ${hls ? `data-hls="${esc(l.url)}"` : `src="${esc(l.url)}"`} ${clipAttrs} controls playsinline preload="metadata"
          style="position:absolute;inset:0;width:100%;height:100%;background:#000"></video>
      </div>${note(label)}`;
  } else if (vid) {
    const start = clip ? Math.floor(clip.start) : ytStart(ex);
    body = `<div class="ex-video">
        <iframe src="https://www.youtube.com/embed/${vid}?playsinline=1&rel=0&modestbranding=1&enablejsapi=1${start ? `&start=${start}` : ''}${clip ? `&end=${Math.ceil(clip.end)}` : ''}"
          title="${esc(ex.videoTitle || ex.name)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:none"></iframe>
      </div>${note(ex.videoTitle ? esc(ex.videoTitle) : '')}`;
  } else if (fbEmbed(ex.link || ex.video_url)) {
    // A public Facebook reel or video: Facebook's own player, inline. (A share/v link can't embed: it
    // names a post, not a video, so it stays a link.)
    const href = ex.link || ex.video_url;
    body = `<div class="ex-video tall">
        <iframe src="${esc(fbEmbed(href))}" title="${esc(ex.name)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowfullscreen scrolling="no" style="position:absolute;inset:0;width:100%;height:100%;border:none"></iframe>
      </div>${note(`Facebook demo · <a href="${esc(href)}" target="_blank" rel="noopener noreferrer" style="color:#7dd3fc">open on Facebook</a>`)}`;
  } else {
    const href = ex.link || ex.video_url
      || `https://www.youtube.com/results?search_query=${encodeURIComponent(ex.search || ex.name)}`;
    body = `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer"
      style="display:flex;align-items:center;justify-content:center;gap:8px;height:96px;
        width:100%;border-radius:10px;background:#0f172a;
        border:1px dashed rgba(255,255,255,0.15);color:#94a3b8;text-decoration:none;font-size:13px">
      ▶ ${ex.link || ex.video_url ? 'Open video link' : 'Search YouTube for a demo'}
    </a>`;
  }
  return `<div class="ex-video-wrap">${body}</div>`;
}

/** Current playback time of the sheet's video: <video> directly, YouTube via its iframe API. */
function playerClock(wrap) {
  const v = wrap.querySelector('video');
  if (v) return { now: () => v.currentTime, stop() {} };
  const f = wrap.querySelector('iframe');
  let t = null;
  const on = (e) => {
    if (!/youtube/.test(e.origin)) return;
    try { const d = JSON.parse(e.data); if (d?.info?.currentTime != null) t = d.info.currentTime; } catch { /* not ours */ }
  };
  window.addEventListener('message', on);
  const ping = () => f?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*');
  ping();
  const iv = setInterval(ping, 1000);
  return { now: () => t, stop() { clearInterval(iv); window.removeEventListener('message', on); } };
}

/** "1:05", "65", "0:12.5" → seconds, or null. */
const parseTime = (s) => {
  const m = String(s ?? '').trim().match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/);
  return m ? (+(m[1] || 0)) * 60 + +m[2] : null;
};

/** A catalog move's own cues and who it's from (data/build_coach_moves.py: Portia Mitchell, FRC, ATG). */
function coachCuesHTML(ex, accent) {
  const c = getCachedSync()?.exerciseByName?.get(String(ex.name).toLowerCase());
  if (!c?.cues?.length) return '';
  return `
    <div style="font-size:12px;letter-spacing:0.12em;color:#64748b;font-weight:700;margin:16px 0 6px">COACHING NOTES${c.credit ? ` · ${esc(c.credit.toUpperCase())}` : ''}</div>
    <div style="display:flex;flex-direction:column;gap:5px">
      ${c.cues.map(t => `
        <div style="font-size:13px;color:#cbd5e1;display:flex;gap:7px;line-height:1.45">
          <span style="flex-shrink:0;font-weight:700;color:${accent}">→</span><span>${esc(t)}</span>
        </div>`).join('')}
    </div>`;
}

/** PJF's own coaching notes and easier alternates, when the user imported them. */
function pjfNotesHTML(ex, accent) {
  const l = localFor(ex.name);
  if (!l || (!l.notes.length && !l.alts.length)) return coachCuesHTML(ex, accent);
  // PJF writes "-Do this -Then that" and "Level 1 = … Level 2 = …"; give each its own line.
  const lines = l.notes.flatMap(n => n.split(/\s(?=-[A-Z])|\s(?=Level \d+ =)/).map(t => t.replace(/^-/, '').trim()))
    .filter(Boolean);
  return `
    <div style="font-size:12px;letter-spacing:0.12em;color:#64748b;font-weight:700;margin:16px 0 6px">${l.source === "trainheroic" ? "TRAINHEROIC" : l.source === "pjf" ? "PJF" : "PROGRAM"} COACHING NOTES</div>
    <div style="display:flex;flex-direction:column;gap:5px">
      ${lines.map(c => `
        <div style="font-size:13px;color:#cbd5e1;display:flex;gap:7px;line-height:1.45">
          <span style="flex-shrink:0;font-weight:700;color:${accent}">→</span><span>${esc(c)}</span>
        </div>`).join('')}
      ${l.alts.length ? `<div style="font-size:13px;color:#94a3b8;margin-top:4px">
        <span style="font-weight:700">EASIER OPTION · </span>${l.alts.map(esc).join(', ')}</div>` : ''}
    </div>`;
}

/**
 * The exercise detail sheet.
 *
 * @param {object} ex   exercise (shape in the file header)
 * @param {object} o
 * @param {string}   [o.accent]
 * @param {string}   [o.rx]           prescription to show (defaults to ex.sets)
 * @param {() => Promise<string|null>} [o.editRx]  prompt + save; returns the new rx
 * @param {{ get: () => boolean[], save: (arr: boolean[]) => Promise<void> }} [o.sets]
 *                                    per-set tracking; omit for view-only (e.g. Lift)
 * @param {() => boolean}  [o.isDone]
 * @param {(v: boolean) => Promise<void>} [o.setDone]
 * @param {() => ({ name: string, open: () => void } | null)} [o.next]  next undone exercise
 * @param {() => Promise<void>} [o.onSkip]  Next → before the exercise is done: runs first (blank sets become skipped)
 * @param {boolean}  [o.autoNext]      FKH flow: finishing the last set moves on to next() by itself
 * @param {(el: HTMLElement, changed: () => void) => void} [o.mountSets]
 *                                    plan draws its own set logging (Lift: weight/reps) into el
 *                                    and calls changed() whenever a set is checked
 * @param {{ label: string, onClick: (close: Function) => void }} [o.finish]
 *                                    button on the 🎉 card once nothing is left (Finish workout)
 * @param {() => void} [o.onClose]
 * @param {boolean}  [o.startClip]    open with the clip tools showing (Lift card ⋯ → Clip video)
 * @param {string}   [o.completeLabel] shown once nothing is left
 * @param {string}   [o.extraHTML]     plan-specific block under the sets (last time, notes…)
 * @param {{ label: string, danger?: boolean, onClick: (close: Function) => void }[]} [o.actions]
 * @param {{ label: string, onClick: (close: Function) => void }[]} [o.menu]   extra ⋯ items (warm-up → Swap)
 * @param {() => ({ name: string, open: Function } | null)} [o.prev]  ← back to the previous step
 * @param {(close: Function) => void} [o.onSwap]  🔄 next to the name: straight to the swap list
 * @param {(close: Function) => void} [o.onMore]  ⋯ opens this (the Lift card's options) instead of the inline menu
 *   (each o.also item can carry its own onMore)
 * @param {{ ex: object, rx?: string, mountSets: (el: HTMLElement, changed: Function) => void }[]} [o.also]
 *   the rest of a superset or circuit, each with its own video and sets below the first (TrainHeroic-style)
 * @param {{ name: string, steps: { name: string }[], current: number, note?: string,
 *           ready?: boolean, onChange: (step: number, close: Function) => void }} [o.ladder]
 *                                    progression ladder — easier/harder versions of this exercise
 */
/**
 * Turn the phone sideways while a demo plays and the video fills the screen; turn it back
 * and it returns to the card. When the app itself rotates, CSS (.ex-video in styles.css)
 * does it. When the app stays portrait (rotation lock, or an installed app still locked to
 * portrait), the motion sensor says which way gravity points and the video is turned 90°.
 */
let _gravitySign = 0;   // +1 spec (Android), -1 iOS: the sign of y when held upright

/**
 * The video you're watching = the one nearest the middle of the screen (a superset screen stacks
 * several). Only it goes full screen when the phone turns; tracked while upright, as you scroll.
 */
function trackActiveVideo(sheet) {
  const pick = () => {
    if (window.innerWidth > window.innerHeight && sheet.querySelector('.ex-video.is-active')) return;   // already sideways: keep the choice
    const vids = [...sheet.querySelectorAll('.ex-video')];
    if (!vids.length) return;
    const mid = window.innerHeight / 2;
    const best = vids.reduce((a, v) => { const r = v.getBoundingClientRect(); const d = Math.abs((r.top + r.bottom) / 2 - mid);
      return !a || d < a.d ? { v, d } : a; }, null).v;
    vids.forEach(v => v.classList.toggle('is-active', v === best));
  };
  pick();
  sheet.addEventListener('scroll', pick, { passive: true });
  const mo = new MutationObserver(() => { if (!sheet.querySelector('.ex-video.is-active')) pick(); });   // clip tools redraw it
  mo.observe(sheet, { childList: true, subtree: true });
  return () => { sheet.removeEventListener('scroll', pick); mo.disconnect(); };
}

function startSidewaysVideo(sheet) {
  if (!sheet.querySelector('.ex-video') || !('DeviceMotionEvent' in window)) return () => {};
  const onMotion = (e) => {
    const box = sheet.querySelector('.ex-video.is-active') || sheet.querySelector('.ex-video');   // looked up each time: the clip tools redraw it
    if (!box) return;
    const g = e.accelerationIncludingGravity;
    if (!g || g.x == null) return;
    const ax = Math.abs(g.x), ay = Math.abs(g.y);
    const appPortrait = window.innerHeight > window.innerWidth;
    if (ay > 7 && ay > ax + 3) {                 // upright
      _gravitySign = Math.sign(g.y) || _gravitySign;
      box.classList.remove('sideways');
    } else if (ax > 7 && ax > ay + 3 && appPortrait) {   // on its side, app didn't rotate
      // Top of the phone toward the left → turn the video clockwise, and vice versa.
      const cw = Math.sign(g.x) * (_gravitySign || 1) > 0;
      box.style.setProperty('--turn', cw ? '90deg' : '-90deg');
      box.classList.add('sideways');
    }
    if (!appPortrait) box.classList.remove('sideways');   // the CSS landscape rule has it
  };
  // iOS asks once for motion access; this runs inside the tap that opened the video.
  const DME = window.DeviceMotionEvent;
  if (typeof DME.requestPermission === 'function') DME.requestPermission().catch(() => {});
  window.addEventListener('devicemotion', onMotion);
  return () => window.removeEventListener('devicemotion', onMotion);
}

export function openExerciseDetail(ex, o = {}) {
  const accent = o.accent || '#38bdf8';
  let rx = o.rx ?? ex.sets ?? '';

  openSheet((sheet, close, hooks) => {
    sheet.innerHTML = `
      ${videoBlockHTML(ex)}
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-top:12px">
        <div style="min-width:0">
          <h2 style="margin:0;font-size:18px;line-height:1.25">${esc(ex.name)}</h2>
          ${ex.subtitle ? `<div style="font-size:13px;color:#94a3b8;margin-top:3px;line-height:1.4">${esc(ex.subtitle)}</div>` : ''}
        </div>
        <div style="display:flex;align-items:center;gap:0;margin-top:-9px;flex-shrink:0">
          ${ex.source ? `<span style="font-size:11px;padding:2px 6px;border-radius:4px;
            border:1px solid rgba(255,255,255,0.1);color:#64748b;white-space:nowrap">${esc(ex.source)}</span>` : ''}
          ${o.onSwap ? `<button class="ex-swap"  type="button" aria-label="Swap exercise" title="Swap"
                style="background:none;border:none;color:#64748b;font-size:19px;line-height:1;min-width:42px;min-height:42px;padding:0;cursor:pointer">🔄</button>` : ''}
          <button class="ex-fav" type="button" aria-label="Favourite" aria-pressed="${isFav(ex.name)}"
            style="background:none;border:none;font-size:22px;line-height:1;min-width:42px;min-height:42px;padding:0;cursor:pointer;color:${isFav(ex.name) ? '#f472b6' : '#64748b'}">${isFav(ex.name) ? '♥' : '♡'}</button>
          ${sheetVideo(ex).src || o.menu?.length || o.onMore ? `<button class="ex-more" type="button" aria-label="More options"
            style="background:none;border:none;color:#64748b;font-size:20px;line-height:1;min-width:42px;min-height:42px;padding:0;cursor:pointer">⋯</button>` : ''}
        </div>
      </div>
      <div class="ex-more-menu" hidden></div>

      ${(() => { const c = ex.pattern ? ex : getCachedSync()?.exerciseByName?.get(String(ex.name).toLowerCase());
        const h = tagChipsHTML(c); return h ? `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:8px">${h}</div>` : ''; })()}
      ${o.ladder ? levelBarHTML(o.ladder, accent) : ''}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 14px">
        ${rx ? `<button id="ex-rx" ${o.editRx ? '' : 'disabled'} style="font-size:13px;padding:4px 9px;border-radius:6px;
          ${o.editRx ? 'cursor:pointer;' : ''}background:rgba(255,255,255,0.06);border:1px solid transparent;color:#cbd5e1">
          <span style="opacity:0.55">SETS </span><span id="ex-rx-text">${esc(rx)}</span>${o.editRx ? ' ✎' : ''}</button>` : ''}
        ${ex.freq ? `<span style="font-size:13px;padding:4px 9px;border-radius:6px;background:rgba(255,255,255,0.06);color:#cbd5e1">
          <span style="opacity:0.55">FREQ </span>${esc(ex.freq)}</span>` : ''}
      </div>

      <div id="ex-sets"></div>
      ${o.extraHTML || ''}
      ${o.ladder ? ladderHTML(o.ladder, accent) : ''}

      ${ex.cues?.length ? `
        <div style="font-size:12px;letter-spacing:0.12em;color:#64748b;font-weight:700;margin:16px 0 6px">HOW TO</div>
        <div style="display:flex;flex-direction:column;gap:5px">
          ${ex.cues.map(c => `
            <div style="font-size:13px;color:#cbd5e1;display:flex;gap:7px;line-height:1.45">
              <span style="flex-shrink:0;font-weight:700;color:${accent}">→</span><span>${esc(c)}</span>
            </div>`).join('')}
        </div>` : ''}
      ${pjfNotesHTML(ex, accent)}
      ${ex.notes && !ex.cues?.length ? `<div style="font-size:13px;color:#cbd5e1;margin-top:12px;line-height:1.45">${esc(ex.notes)}</div>` : ''}

      ${ex.warning ? `
        <div style="margin-top:12px;font-size:13px;padding:7px 10px;background:rgba(239,68,68,0.1);
          border:1px solid rgba(239,68,68,0.25);border-radius:8px;color:#fca5a5;line-height:1.45">${esc(ex.warning)}</div>` : ''}
      ${ex.askPt ? `
        <div style="margin-top:8px;font-size:13px;padding:7px 10px;background:rgba(56,189,248,0.08);
          border:1px solid rgba(56,189,248,0.22);border-radius:8px;color:#7dd3fc;line-height:1.45">
          <span style="font-weight:700;letter-spacing:0.04em">ASK YOUR PT · </span>${esc(ex.askPt)}</div>` : ''}

      ${(o.also || []).map((a, k) => {
        const c = a.ex.pattern ? a.ex : getCachedSync()?.exerciseByName?.get(String(a.ex.name).toLowerCase());
        const chips = tagChipsHTML(c);
        return `
        <div class="ex-also" style="margin-top:22px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.08)">
          ${videoBlockHTML(a.ex).replace('class="ex-video-wrap"', 'class="ex-video-wrap-also"')}
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-top:12px">
            <h2 style="margin:0;font-size:18px;line-height:1.25;min-width:0">${esc(a.ex.name)}</h2>
            <div style="display:flex;align-items:center;gap:0;margin-top:-9px;flex-shrink:0">
              ${a.onSwap ? `<button class="ex-swap-also" data-k="${k}" type="button" aria-label="Swap exercise" title="Swap"
                style="background:none;border:none;color:#64748b;font-size:19px;line-height:1;min-width:42px;min-height:42px;padding:0;cursor:pointer">🔄</button>` : ''}
              <button class="ex-fav-also" data-k="${k}" type="button" aria-label="Favourite" aria-pressed="${isFav(a.ex.name)}"
                style="background:none;border:none;font-size:22px;line-height:1;min-width:42px;min-height:42px;padding:0;cursor:pointer;color:${isFav(a.ex.name) ? '#f472b6' : '#64748b'}">${isFav(a.ex.name) ? '♥' : '♡'}</button>
              ${a.onMore ? `<button class="ex-more-also" data-k="${k}" type="button" aria-label="More options"
                style="background:none;border:none;color:#64748b;font-size:20px;line-height:1;min-width:42px;min-height:42px;padding:0;cursor:pointer">⋯</button>` : ''}
            </div>
          </div>
          ${a.ex.subtitle ? `<div style="font-size:13px;color:#94a3b8;margin-top:3px">${esc(a.ex.subtitle)}</div>` : ''}
          ${chips ? `<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:8px">${chips}</div>` : ''}
          ${a.rx ? `<div style="margin-top:8px"><span style="font-size:13px;padding:4px 9px;border-radius:6px;background:rgba(255,255,255,0.06);color:#cbd5e1">
            <span style="opacity:0.55">SETS </span>${esc(a.rx)}</span></div>` : ''}
          <div class="ex-also-sets" data-k="${k}" style="margin-top:10px"></div>
          ${a.ex.notes ? `<div style="font-size:13px;color:#cbd5e1;margin-top:10px;line-height:1.45">${esc(a.ex.notes)}</div>` : ''}
        </div>`; }).join('')}

      <div id="ex-foot" class="ex-foot"></div>
      ${o.actions?.length ? `
        <div style="display:flex;gap:6px;margin-top:10px">
          ${o.actions.map((a, i) => `<button data-action="${i}" class="btn ghost"
            style="flex:1;font-size:13px;padding:8px;${a.danger ? 'color:#fca5a5' : ''}">${esc(a.label)}</button>`).join('')}
        </div>` : ''}
    `;

    attachMuxVideos(sheet);
    // A demo that won't load (bad gym signal, expired link): offer a YouTube search instead of a black box.
    // A provider stream that won't play (the video host down, as with Mux's CDN on 2026-11-22) falls back to the
    // exercise's YouTube demo when the catalog has one; only then to a search link.
    sheet.querySelectorAll('.ex-video video').forEach((v) => v.addEventListener('error', () => {
      const name = v.closest('.ex-also')?.querySelector('h2')?.textContent || ex.name;
      if (v.dataset.yt) {
        const st = +v.dataset.ytStart || 0;
        v.closest('.ex-video').innerHTML = `<iframe src="https://www.youtube.com/embed/${esc(v.dataset.yt)}?playsinline=1&rel=0&modestbranding=1&enablejsapi=1${st ? `&start=${st}` : ''}"
          title="${esc(name)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen
          style="position:absolute;inset:0;width:100%;height:100%;border:none"></iframe>`;
        return;
      }
      v.closest('.ex-video').outerHTML = `<a href="https://www.youtube.com/results?search_query=${encodeURIComponent(name + ' exercise')}" target="_blank" rel="noopener noreferrer"
        style="display:flex;align-items:center;justify-content:center;gap:8px;height:96px;width:100%;border-radius:10px;background:#0f172a;
        border:1px dashed rgba(255,255,255,0.15);color:#94a3b8;text-decoration:none;font-size:13px">Video won't load here · ▶ Search YouTube</a>`;
    }, { once: true }));
    sheet.querySelector('.ex-fav').onclick = async (e) => {
      const b = e.currentTarget;   // gone after the await
      const on = await toggleFav(ex.name);
      b.textContent = on ? '♥' : '♡'; b.style.color = on ? '#f472b6' : '#64748b'; b.setAttribute('aria-pressed', on);
      toast(on ? 'Favourite: new plans pick it first' : 'Removed from favourites', 1800);
    };
    const stopTrack = trackActiveVideo(sheet);
    const stopSideways0 = startSidewaysVideo(sheet);
    const stopSideways = () => { stopSideways0(); stopTrack(); };
    const prevClose = hooks.onClose;
    let stopClock = () => {};
    hooks.onClose = () => { stopSideways(); stopClock(); prevClose?.(); o.onClose?.(); };

    // ── Clip tools: ⋯ → Clip video. A one-off per exercise, so it stays out of the way. ──
    const src = sheetVideo(ex).src;
    const redrawVideo = (opts) => {
      const wrap = sheet.querySelector('.ex-video-wrap');
      wrap.outerHTML = videoBlockHTML(ex, opts);
      attachMuxVideos(sheet.querySelector('.ex-video-wrap'));
    };
    const $menu = sheet.querySelector('.ex-more-menu');
    const closeClipBar = () => { stopClock(); stopClock = () => {}; sheet.querySelector('.clip-bar')?.remove(); };
    const openClipBar = () => {
      $menu.hidden = true;
      closeClipBar();
      redrawVideo({ full: true });        // mark on the whole video
      const wrap = sheet.querySelector('.ex-video-wrap');
      const clock = playerClock(wrap);
      stopClock = clock.stop;
      const cur = clipFor(ex.name, src);
      const mark = { start: cur?.start ?? null, end: cur?.end ?? null };
      wrap.insertAdjacentHTML('afterend', `
        <div class="clip-bar">
          <div class="muted" style="font-size:13px;margin-bottom:6px">Play the demo. Tap Start where this move begins and End where it ends.</div>
          <div style="display:flex;gap:6px">
            <button class="btn ghost" data-c="start" style="flex:1">Start <b></b></button>
            <button class="btn ghost" data-c="end" style="flex:1">End <b></b></button>
            <button class="btn" data-c="save" style="flex:1">Save</button>
            <button class="btn ghost" data-c="x" style="width:auto;padding:0 12px" aria-label="Cancel">✕</button>
          </div>
        </div>`);
      const bar = sheet.querySelector('.clip-bar');
      const show = () => {
        bar.querySelector('[data-c="start"] b').textContent = mark.start == null ? '' : mmss(mark.start);
        bar.querySelector('[data-c="end"] b').textContent = mark.end == null ? '' : mmss(mark.end);
        bar.querySelector('[data-c="save"]').disabled = !(mark.start != null && mark.end > mark.start + 1);
      };
      bar.onclick = async (e) => {
        const c = e.target.closest('[data-c]')?.dataset.c;
        if (!c) return;
        if (c === 'x') { closeClipBar(); redrawVideo(); return; }
        if (c === 'save') {
          await saveClip(ex.name, src, mark.start, mark.end);
          closeClipBar(); redrawVideo(); toast('Clip saved');
          return;
        }
        // The playing position; YouTube can refuse to share it, so then ask.
        let t = clock.now();
        if (t == null) t = parseTime(prompt(`${c === 'start' ? 'Start' : 'End'} time (m:ss)`, ''));
        if (t == null) return;
        mark[c] = t;
        show();
      };
      show();
    };
    sheet.querySelector('.ex-more')?.addEventListener('click', () => {
      if (o.onMore) { o.onMore(close); return; }
      if (!$menu.hidden) { $menu.hidden = true; return; }
      const cur = src ? clipFor(ex.name, src) : null;
      $menu.innerHTML = `
        <div style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px;flex-wrap:wrap">
          ${(o.menu || []).map((m, i) => `<button class="btn ghost" data-m="x${i}" style="width:auto;max-width:100%;font-size:13px;padding:6px 10px;text-align:left">${esc(m.label)}</button>`).join('')}
          ${src ? `<button class="btn ghost" data-m="clip" style="width:auto;font-size:13px;padding:6px 10px">✂ ${cur ? 'Change clip' : 'Clip video'}</button>` : ''}
          ${cur?.mine ? `<button class="btn ghost" data-m="unclip" style="width:auto;font-size:13px;padding:6px 10px">Remove clip</button>` : ''}
        </div>`;
      $menu.hidden = false;
    });
    $menu.addEventListener('click', async (e) => {
      const m = e.target.closest('[data-m]')?.dataset.m;
      if (m?.startsWith('x')) { $menu.hidden = true; o.menu[+m.slice(1)]?.onClick(close); return; }
      if (m === 'clip') openClipBar();
      if (m === 'unclip') { await saveClip(ex.name, src, null); $menu.hidden = true; redrawVideo(); toast('Clip removed'); }
    });
    sheet.addEventListener('click', (e) => { if (e.target.closest('.clip-full')) redrawVideo({ full: true }); });
    if (o.startClip && src) openClipBar();

    const getSets = () => {
      const n = setCount(rx);
      const saved = o.sets?.get() || [];
      const arr = Array.from({ length: n }, (_, i) => !!saved[i]);
      // A check-off from the list counts as every set done.
      return o.isDone?.() ? arr.map(() => true) : arr;
    };

    let wasDone = null, autoT = null;   // auto-next fires on the not-done → done change only
    function paint() {
      const $sets = sheet.querySelector('#ex-sets');
      const $foot = sheet.querySelector('#ex-foot');
      if (o.sets && !o.mountSets) {
        const sets = getSets();
        const per = perSetLabel(rx);
        $sets.innerHTML = `
          <div style="font-size:12px;letter-spacing:0.12em;color:#64748b;font-weight:700;margin-bottom:6px">
            ${sets.length > 1 ? `SETS · ${sets.filter(Boolean).length}/${sets.length}` : 'LOG IT'}</div>
          <div style="display:flex;flex-direction:column;gap:6px">
            ${sets.map((d, i) => `
              <button data-set="${i}" style="display:flex;align-items:center;gap:10px;padding:10px 12px;
                border-radius:10px;cursor:pointer;text-align:left;width:100%;
                background:${d ? 'rgba(34,197,94,0.08)' : 'rgba(255,255,255,0.03)'};
                border:1px solid ${d ? 'rgba(34,197,94,0.3)' : 'rgba(255,255,255,0.08)'}">
                <span style="width:18px;font-size:13px;font-weight:800;color:#475569">${sets.length > 1 ? i + 1 : ''}</span>
                <span style="flex:1;font-size:13px;font-weight:600;color:${d ? '#22c55e' : '#e2e8f0'}">${esc(per)}</span>
                <span style="width:30px;height:30px;border-radius:8px;display:flex;align-items:center;justify-content:center;
                  font-size:14px;font-weight:800;border:1.5px solid ${d ? '#22c55e' : accent + '80'};
                  background:${d ? '#22c55e' : 'transparent'};color:${d ? '#fff' : accent}">${d ? '✓' : '○'}</span>
              </button>`).join('')}
          </div>`;
        $sets.querySelectorAll('[data-set]').forEach(btn => {
          btn.onclick = async () => {
            const arr = getSets();
            arr[+btn.dataset.set] = !arr[+btn.dataset.set];
            await o.sets.save(arr);
            const all = arr.every(Boolean);
            if (all !== !!o.isDone?.()) await o.setDone?.(all);
            paint();
          };
        });
      }

      if (!o.setDone) { $foot.innerHTML = ''; return; }
      const done = !!o.isDone?.();
      const next = o.next?.() || null;
      // FKH: finishing the last set moves on by itself, a beat later so the ✓ registers.
      if (o.autoNext && done && wasDone === false && next) {
        clearTimeout(autoT);
        autoT = setTimeout(() => { if (sheet.isConnected && o.isDone?.()) { close(false); next.open(); } }, 600);
      }
      wasDone = done;
      // FKH footer: Mark done beside a Next → that skips ahead; once done, one big Next.
      const prev = o.prev?.() || null;
      const back = prev ? `<button id="ex-prev" class="btn ghost" aria-label="Back to ${esc(prev.name)}" title="Back: ${esc(prev.name)}"
        style="width:auto;padding:0 14px">←</button>` : '';
      $foot.innerHTML = !done
        ? `<div style="display:flex;gap:8px">${back}
             <button id="ex-all" class="btn" style="flex:1;background:${accent};color:#0f172a">${esc(o.doneLabel || '✓ Mark exercise done')}</button>
             ${next ? `<button id="ex-skip" class="btn ghost" style="width:auto;padding:0 16px">Next →</button>` : ''}
           </div>`
        : next
          ? `<div style="display:flex;gap:8px">${back}<button id="ex-next" class="btn" style="flex:1;background:${accent};color:#0f172a">Next: ${esc(next.name)} →</button></div>`
          : `<div style="text-align:center;padding:12px;border-radius:10px;background:rgba(34,197,94,0.08);
              border:1px solid rgba(34,197,94,0.3);color:#22c55e;font-weight:700;font-size:14px">
              🎉 ${esc(o.completeLabel || 'All done')}</div>
             ${o.finish ? `<button id="ex-finish" class="btn" style="margin-top:8px;background:${accent};color:#0f172a">${esc(o.finish.label)}</button>` : ''}
             <button id="ex-close" class="btn ghost" style="margin-top:8px">Done</button>`;
      $foot.querySelector('#ex-all')?.addEventListener('click', async () => {
        if (o.sets && !o.mountSets) await o.sets.save(getSets().map(() => true));
        await o.setDone(true);
        paint();
      });
      $foot.querySelector('#ex-next')?.addEventListener('click', () => { clearTimeout(autoT); close(false); next.open(); });
      $foot.querySelector('#ex-skip')?.addEventListener('click', async () => { clearTimeout(autoT); await o.onSkip?.(); close(false); next.open(); });
      $foot.querySelector('#ex-prev')?.addEventListener('click', () => { clearTimeout(autoT); close(false); prev.open(); });
      $foot.querySelector('#ex-finish')?.addEventListener('click', () => o.finish.onClick(close));
      $foot.querySelector('#ex-close')?.addEventListener('click', () => close());
    }
    if (o.mountSets) o.mountSets(sheet.querySelector('#ex-sets'), () => paint());
    (o.also || []).forEach((a, k) => a.mountSets(sheet.querySelector(`.ex-also-sets[data-k="${k}"]`), () => paint()));
    sheet.querySelectorAll('.ex-more-also').forEach(b => { b.onclick = () => o.also[+b.dataset.k].onMore(close); });
    sheet.querySelectorAll('.ex-swap-also').forEach(b => { b.onclick = () => o.also[+b.dataset.k].onSwap(close); });
    sheet.querySelector('.ex-swap')?.addEventListener('click', () => o.onSwap(close));
    sheet.querySelectorAll('.ex-fav-also').forEach(b => { b.onclick = async () => {
      const name = o.also[+b.dataset.k].ex.name, on = await toggleFav(name);
      b.textContent = on ? '♥' : '♡'; b.style.color = on ? '#f472b6' : '#64748b'; b.setAttribute('aria-pressed', on);
      toast(on ? 'Favourite: new plans pick it first' : 'Removed from favourites', 1800);
    }; });
    paint();

    sheet.querySelector('#ex-rx')?.addEventListener('click', async () => {
      if (!o.editRx) return;
      const v = await o.editRx();
      if (v == null) return;
      rx = v;
      sheet.querySelector('#ex-rx-text').textContent = rx;
      paint();
    });
    sheet.querySelectorAll('[data-action]').forEach(btn => {
      btn.onclick = () => o.actions[+btn.dataset.action].onClick(close);
    });
    sheet.querySelectorAll('[data-step]').forEach(btn => {
      btn.onclick = () => {
        const step = +btn.dataset.step;
        if (step !== o.ladder.current) o.ladder.onChange(step, close);
      };
    });
  });
}
