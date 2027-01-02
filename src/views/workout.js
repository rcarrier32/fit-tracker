/**
 * Workout view: today's session — exercises, sets logging, RPE, video links.
 */
import { pref, put, del, getByIndex, getAll } from '../db.js';
import { rpeE1RM } from '../lib/e1rm.js';
import { nextTarget, deloadAdvice, repRange, weightStep } from '../lib/adapt.js';
import { learnProfile } from '../lib/learn.js';
import { yesterdayLoad, adjustDaily, soreFromNotes, helpedMoves, prepForTomorrow, foldHipWarmup, isGameLabel, mergeHipWarmup, pjfDynamicWarmup, PJF_WARMUP } from '../lib/daily_adjust.js';
import { isFav, toggleFav, favorites } from '../lib/favorites.js';
import { applyGymDay, isStandIn, GYM_DEFAULT, HOME_DEFAULT, applyHomeKit } from '../lib/gym_swap.js';
import { toast, openSheet, navigate } from '../app.js';
import { todaysWorkout, dailyWorkout, advanceCursor, retreatCursor, allowNextWorkoutToday, clearNextWorkoutToday, programName, positionLabel } from './schedule.js';
import { loadCatalogs, isHeaderRow } from '../lib/static_data.js';
import { localDateStr } from '../lib/date.js';
import { openExerciseDetail, exerciseRowHTML, wireExerciseRows } from '../lib/exercise_ui.js';
import { localFor, dayNotesFor, playable } from '../lib/local_videos.js';
import { parseRestSeconds, timerAlert, audioCtx, notifyRestOver, askRestNotifications, TIMER_WARN_SECS, TIMER_REST_WARN_SECS, SIDE_SWITCH_SECS, sidesOf, sideLabel, switchSpeech } from '../lib/exercise_session.js';
import { tagLine, rankSimilar, levelNeighbors, progressesBy, LEVEL_LABEL, MUSCLE_GROUPS, TYPE_GROUPS, EQUIPMENT_LABEL, hasVideo, muscleLabel as mLabel } from '../lib/taxonomy.js';
import { openProgressCheck } from './progress.js';
import { doneElsewhere } from '../lib/same_move.js';
import { GAME_ID } from '../lib/game.js';
import { ENERGY, EFFORT, energyOf, effortOf, effortWord, readNote, noteSummary, renameMove } from '../lib/feel.js';
import { SECTIONS as HIP_SECTIONS } from '../lib/hip_protocol.js';
import { movesToday } from '../lib/moves_today.js';
// A row saved before v223 may carry a Facebook post link (share/v) that can't embed: use the catalog's clip instead.
const STALE_VIDEO = /facebook\.com\/share\/v\//;

const today = () => localDateStr();
let _restInterval = null;
let _renderToken = 0;   // newest renderWorkout wins; older in-flight renders bail out

/**
 * Sessions are created lazily: browsing to a day builds one in memory, and the first
 * real write (a set, a swap, Finish) stores it. Keeps the id once IndexedDB assigns it.
 */
// Saves run one after another: two quick taps on a new workout used to both store it before
// either got its id back, leaving duplicate sessions.
let _saveChain = Promise.resolve();
function saveSession(session) {
  _saveChain = _saveChain.catch(() => {}).then(async () => {
    const id = await put('sessions', session);
    if (session.id == null) session.id = id;
  });
  return _saveChain;
}

/** Seconds from a program time: "00:00:45", "1:30", "45 sec", "2 min". */
function parseSecs(t) {
  if (t == null) return 0;
  const str = String(t).trim();
  if (/^\d+(:\d{1,2}){1,2}$/.test(str)) return str.split(':').reduce((a, n) => a * 60 + +n, 0);
  const m = str.match(/([\d.]+)\s*(s|sec|second|m|min|minute)?/i);
  if (!m) return 0;
  return Math.round(+m[1] * (/^m/i.test(m[2] || '') ? 60 : 1));
}
const fmtSecs = (n) => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`;

const BAND_SHORT = {
  'Stretching/Mobility': 'Mobility', 'Lower Body Strength': 'Lower Body',
  'Full Body Integrated Strength': 'Full Body', 'Agility/Change of Direction': 'Agility',
};

/** A timed exercise (hold, interval, carry) logs a duration instead of weight × reps. */
const isTimed = (ex) => parseSecs(ex.time) > 0 && !ex.target_reps;

/**
 * Interval phases of one round, from the plan's words: "10 s fast, 20 s jog, 40 s walk",
 * "1 min hard, 1 min easy", or a name like "Sprint 10s/Jog 20s/Walk 40s". [] if none.
 */
function parseIntervals(notes, name) {
  const unit = (n, u) => /^m/i.test(u) ? +n * 60 : +n;
  const out = [];
  for (const m of String(notes || '').matchAll(/(\d+)\s*(s|secs?|seconds?|min|mins?|minutes?)\s+([a-z][a-z ]*?)(?=[,.;]|$)/gi)) {
    out.push({ secs: unit(m[1], m[2]), label: m[3].trim() });
  }
  if (out.length >= 2) return out;
  const byName = [...String(name || '').matchAll(/([A-Za-z][A-Za-z ]*?)\s*(\d+)\s*(s|sec|min)\b/gi)]
    .map(m => ({ secs: unit(m[2], m[3]), label: m[1].trim().toLowerCase() }));
  return byName.length >= 2 ? byName : [];
}

/** Running and conditioning rows (sprints, zone work, intervals), as opposed to a lift. */
const CARDIO_RE = /sprint|zone \d|cardio|interval|\bjog|\brun\b|shuttle|stride/i;

/**
 * A run written as one set is really N sets: "1 set × 8 rounds", PJF's "1 set × 14" sprint
 * intervals or "1 set × 10 · 0:15" zone-5 sprints, "1 set × 3 × 10 yd at 80%". Interval
 * rounds (sprint/jog/walk) become timed sets of one round each, with the phases for the timer.
 */
function roundsAsSets(x) {
  if ((+x.target_sets || 1) > 1) return x;
  const reps = String(x.target_reps || '').trim();
  let n = 0, rest = '';
  let m;
  if ((m = /^(\d+)\s*rounds?$/i.exec(reps))) n = +m[1];
  else if ((m = /^(\d+)\s*[×x]\s*(.+)$/i.exec(reps)) && CARDIO_RE.test(x.name)) { n = +m[1]; rest = m[2]; }
  else if ((m = /^(\d+)$/.exec(reps)) && +m[1] > 1 && CARDIO_RE.test(x.name)) n = +m[1];
  if (!n) return x;
  const intervals = parseSecs(x.time) ? [] : parseIntervals(x.notes, x.name);
  if (intervals.length) {
    return { ...x, target_sets: n, target_reps: '', intervals, time: String(intervals.reduce((a, p) => a + p.secs, 0)) };
  }
  // Timed reps ("× 10 · 0:15") become timed sets; a distance in the notes is each set's target.
  const dist = /^\s*\d+(?:\.\d+)?\s*(?:m|yd|yards?|meters?)\b/i.exec(x.notes || '')?.[0];
  return { ...x, target_sets: n, target_reps: parseSecs(x.time) ? '' : (rest || dist || '1') };
}

let _setTimer = null;   // the one running set/hold countdown: { interval, btn, idle }
function stopSetTimer() {
  if (!_setTimer) return;
  clearInterval(_setTimer.interval);
  if (_setTimer.btn?.isConnected) _setTimer.btn.textContent = _setTimer.idle;
  _setTimer.btn?.classList.remove('switching');
  _setTimer = null;
}

/**
 * A timed set or hold. One-side-at-a-time moves (sidesOf: Copenhagen, side plank,
 * single-leg, "each side") run like FKH's single-side drills: right side, then a beep and
 * "Switch legs — Left leg" with a 10 s switch countdown (3-2-1, Begin), then the left side
 * on a fresh timer. onDone runs once both sides are done.
 */
function runWorkTimer(btn, { secs, unit = null, intervals = null, idle, onDone }) {
  stopSetTimer();
  // Interval round (sprint / jog / walk): each phase gets its own countdown and a call-out.
  const phases = intervals?.length
    ? intervals.map(ph => ({ work: true, secs: ph.secs, label: ph.label[0].toUpperCase() + ph.label.slice(1) }))
    : unit
    ? [{ work: true, side: 0, secs }, { work: false, secs: SIDE_SWITCH_SECS }, { work: true, side: 1, secs }]
    : [{ work: true, secs }];
  if (phases[0].label) timerAlert('switch', phases[0].label);
  let p = 0, started = Date.now(), last = null;
  const tick = () => {
    if (!btn.isConnected) return stopSetTimer();
    const ph = phases[p];
    const left = Math.max(0, ph.secs - Math.floor((Date.now() - started) / 1000));
    if (left > 0) {
      if (left !== last && (!ph.work || ph.label) && left <= 3) timerAlert('count', left);
      last = left;
      btn.classList.toggle('switching', !ph.work);   // amber while changing sides, as in FKH
      btn.textContent = ph.work
        ? `■ ${ph.label ? ph.label + ' ' : unit ? sideLabel(unit, ph.side) + ' ' : ''}${fmtSecs(left)}`
        : `⇄ Switch · ${fmtSecs(left)}`;
      return;
    }
    p++; started = Date.now(); last = null;
    if (p >= phases.length) { stopSetTimer(); beep(); onDone?.(); return; }
    if (phases[p].label) timerAlert('switch', phases[p].label);
    else if (phases[p].work) timerAlert('begin');
    else timerAlert('switch', switchSpeech(unit));
    tick();
  };
  // Tap while switching sides = ready: the next side starts now (the set still logs itself at the end).
  const ready = () => { if (phases[p]?.work) return false; p++; started = Date.now(); last = null; timerAlert('begin'); tick(); return true; };
  _setTimer = { btn, idle, ready, interval: setInterval(tick, 250) };
  tick();
}
/** A tap on the running timer's own button: during a side switch it means "ready" (start the next side);
 * otherwise it stops the timer. */
function tapRunningTimer() {
  if (_setTimer?.ready?.()) return;
  stopSetTimer();
}
function beep() {
  try {
    const ctx = audioCtx();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.25, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    o.start(); o.stop(ctx.currentTime + 0.5);
  } catch { /* no audio */ }
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* no vibration */ }
}

const setsDoneCount = (ex) => (ex.sets || []).filter(st => st?.done).length;
// Finished = every set ticked or skipped. A skipped set is one left blank when you tapped "Next →":
// it is never logged as done, so progression and learning only see what you actually did.
const exerciseDone = (ex) => (ex.sets || []).filter(st => st?.done || st?.skipped).length >= (parseInt(ex.target_sets) || 3);
/** "Next →" on an unfinished exercise: the sets you didn't tick become skipped (not done). Returns how many. */
function skipRest(ex) {
  const n = Math.max(parseInt(ex.target_sets) || 3, (ex.sets || []).length);
  let k = 0;
  for (let j = 0; j < n; j++) { const st = setAt(ex, j); if (!st.done && !st.skipped) { st.skipped = true; k++; } }
  return k;
}
/** "Done" on an exercise: tick every set not ticked yet, through the normal ✓ (same numbers, timers, Hip tab). */
async function tickRest(card) {
  for (const c of [...(card?.querySelectorAll('.set-row:not(.done) .check') || [])]) {
    c.click();
    await new Promise(r => setTimeout(r, 30));   // each tick saves before the next copies its numbers
  }
}
/** Show a card's blank sets as skipped (dimmed, –), without a redraw. */
function paintSkipped(card) {
  card?.querySelectorAll('.set-row:not(.done)').forEach(r => { r.classList.add('skipped'); const c = r.querySelector('.check'); if (c) c.textContent = '–'; });
}

/** Set k of an exercise, creating any missing sets before it (sparse arrays break Stats). */
function setAt(ex, k) {
  if (!ex.sets) ex.sets = [];
  for (let j = 0; j <= k; j++) if (!ex.sets[j]) ex.sets[j] = {};
  return ex.sets[k];
}

function ytVideoId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/**
 * Video buttons open the shared exercise detail (video on top, prescription and notes below).
 * Set logging stays inline on the Lift card, where the weight/rep inputs live.
 */
function openLiftDetail(btn) {
  const d = btn.dataset;
  openExerciseDetail({
    name: d.ytname || 'Exercise',
    videoId: d.ytid,
    start: d.start || 0,
    rowVideo: d.row === '1',
    sets: d.target || '',
    subtitle: d.last || '',
    notes: d.notes || '',
  });
}

let _noRefresh = false;
let _editingId = null;   // Done screen → Edit: show the finished workout's sets again until Finish
let _follow = false;     // today's workout moves a program cursor (follow mode, not a side routine)   // Finish from the sheet: don't redraw the Lift page over the Done screen

/** #/daily opens Daily Mobility (its Home card) without touching the active program. */
// #/daily (Daily Mobility) and #/routine/<id> (Basketball Warm-up …) open a side routine next to the plan.
const onDailyRoute = () => location.hash.startsWith('#/daily') || location.hash.startsWith('#/routine/');
const routineId = () => (/^#\/routine\/([\w-]+)/.exec(location.hash) || [])[1];
const whichWorkout = async () => (onDailyRoute() && (await dailyWorkout(routineId()))) || todaysWorkout();

export async function renderWorkout(app, { keepRest = false } = {}) {
  const token = ++_renderToken;
  const stale = () => token !== _renderToken;
  // A running rest timer survives leaving the tab and coming back to the same workout; it stops
  // only when a different workout is opened (checked below, once the session is known).
  stopSetTimer();
  const today_w = await whichWorkout();
  if (stale()) return;
  _follow = today_w.mode === 'follow' && !today_w.daily;
  if (today_w.type === 'unset') {
    app.innerHTML = `
      <div class="empty">
        <div class="icon">🏋️</div>
        <div>No program for today</div>
        <button class="btn" id="back" style="margin-top:14px;max-width:240px">Set up schedule</button>
      </div>`;
    app.querySelector('#back').onclick = () => navigate('home');
    return;
  }
  if (today_w.type === 'completed') {
    const name = today_w.program?.name || today_w.program?.program_name || 'Program';
    app.innerHTML = `
      <div class="empty">
        <div class="icon">🏆</div>
        <div>${name} — complete!</div>
        <div class="muted" style="margin-top:6px;font-size:14px">Head back to Today to start over or choose a new program.</div>
        <button class="btn ghost" id="back" style="margin-top:14px;max-width:240px">Back to today</button>
      </div>`;
    app.querySelector('#back').onclick = () => navigate('home');
    return;
  }
  if (today_w.type === 'tag') {
    return await renderTagDay(app, today_w);
  }

  const program = today_w.program;
  const programId = program.id;
  const week = today_w.week;
  const day = today_w.day;
  const day_index = today_w.day_index;

  // Fetch the day's exercises
  const dayData = pickDay(program, week, day, day_index);
  if (!dayData) {
    app.innerHTML = `<div class="empty">No workout found for Wk ${week}, Day ${day}
      <button class="btn ghost" id="back" style="margin-top:14px;max-width:240px">Back to today</button></div>`;
    app.querySelector('#back').onclick = () => navigate('home');
    return;
  }

  // Fetch or create today's session
  const todaysSessions = await getByIndex('sessions', 'date', today());
  if (stale()) return;
  // Single-program sessions saved before v58 have no day_index; that meant the first
  // rotation day, so treat missing as 0 rather than starting a duplicate session.
  const sameIndex = (a, b) => (a ?? 0) === (b ?? 0);
  let session = todaysSessions.find(s => s.program_id === programId && s.week === week && s.day === day && sameIndex(s.day_index, day_index));
  // ▶ Resume it (the earlier-day prompt): carry on with that unfinished session, sets and all.
  const resumeId = (() => { try { return +sessionStorage.getItem('resume_session') || null; } catch { return null; } })();
  if (resumeId && !session?.exercises?.some(x => (x.sets || []).some(st => st?.done))) {
    const r = (await getAll('sessions')).find(s => s.id === resumeId);
    if (stale()) return;
    if (r && !r.done && r.program_id === programId && r.week === week && r.day === day && sameIndex(r.day_index, day_index)) session = r;
    else try { sessionStorage.removeItem('resume_session'); } catch {}
  }
  // Past midnight mid-workout: carry on with last night's unfinished session (a set in the last 6 h)
  // instead of starting an empty one for the new date.
  if (!session) {
    const yd = new Date(); yd.setDate(yd.getDate() - 1);
    const recent = (x) => (x.exercises || []).some(e => (e.sets || []).some(st => st?.done && st.at > Date.now() - 6 * 3600e3));
    session = (await getByIndex('sessions', 'date', localDateStr(yd)))
      .find(s => !s.done && s.program_id === programId && s.week === week && s.day === day && sameIndex(s.day_index, day_index) && recent(s)) || undefined;
    if (stale()) return;
  }
  _restKey = `${today()}|${programId}|${week}|${day}|${day_index ?? 0}`;
  if (!keepRest && _rest && _rest.key !== _restKey) stopRestTimer();
  if (!session) {
    const allSwaps = (await pref('swaps')) || {};
    const dayKey = _sessionDayKey({ day_index, week, day });
    const toRow = (ex) => ({
      name: ex.name,
      orig_name: ex.name,
      target_reps: ex.reps || ex.set_targets?.[0] || '',
      target_sets: ex.sets || ex.set_targets?.length || 3,
      time: ex.time,
      rest: ex.rest,
      round_group: ex.round_group || ex.group || ex.superset || null,
      notes: ex.notes,
      video_url: ex.video_url || null,   // a plan can point a row at its own video (and start time)
      alternates: ex.alternates || null, // a plan's own swap list, like BWS alternates
      sets: [],
    });
    let rawExercises = dayData.exercises.filter(e => !e.is_alternate && !isHeaderRow(e.name)).map(toRow).map(roundsAsSets);
    // Basketball week (Lean & Tone + pickup Mon & Fri): Saturday's Day 3 also does Day 4's band circuit, since
    // the games replace Day 4's treadmill. Finishing it counts both days.
    const gameNotes = [];
    const schedNow = today_w.daily ? null : await pref('schedule');
    const bw = program.basketball_week;
    let mergedDay = null;
    if (bw?.merge && program.weeks && day === bw.merge.into_day && schedNow?.slots?.some(sl => sl?.label === 'Basketball')) {
      const add = program.weeks.find(w2 => w2.week_num === week)?.days.find(d => d.day_num === bw.merge.add_day);
      const extra = (add?.exercises || []).filter(e => bw.merge.add_groups.includes(e.round_group)).map(toRow).map(roundsAsSets);
      if (extra.length) {
        const at = rawExercises.findIndex(x => x.round_group === 'Cooldown' || /finisher/i.test(x.round_group || ''));
        rawExercises.splice(at < 0 ? rawExercises.length : at, 0, ...extra);
        mergedDay = bw.merge.add_day;
        gameNotes.push(`Day ${bw.merge.add_day}'s ${bw.merge.add_groups.join(', ').toLowerCase()} is in here too: your games replace its treadmill, so this one session finishes both days.`);
      }
    }
    // The day after (or the day of) a pickup game: no jumps or hard intervals, the game already did them.
    let afterGame = false;
    if (!today_w.daily) {
      const yd = new Date(); yd.setDate(yd.getDate() - 1);
      const near = [...todaysSessions, ...(await getByIndex('sessions', 'date', localDateStr(yd)))];
      if (near.some(x => x.program_id === GAME_ID && x.done && !x.skipped)) {
        afterGame = true;
        const { exerciseByName: byN } = await loadCatalogs();
        const hard = (x) => { const e = byN.get(String(x.name).toLowerCase());
          return e?.role === 'power' || (e?.role === 'conditioning' && /sprint|zone 4|interval|hiit/i.test(x.name)); };
        const dropped = rawExercises.filter(hard).map(x => x.name);
        if (dropped.length) {
          rawExercises = rawExercises.filter(x => !hard(x));
          gameNotes.push(`Basketball covered the jumps and hard intervals, so ${dropped.join(', ')} ${dropped.length > 1 ? 'are' : 'is'} off today.`);
        }
      }
    }
    // Make-up day (v214): the rest of a half-done workout, then hip and core top-ups that leave tomorrow's legs fresh.
    if (today_w.mode === 'makeup' && today_w.makeupOf) {
      const orig = (await getAll('sessions')).find(x => x.id === today_w.makeupOf);
      const logged = {};
      for (const x of orig?.exercises || []) logged[String(x.orig_name || x.name).toLowerCase()] = (x.sets || []).filter(st => st?.done).length;
      rawExercises = rawExercises.map(x => {
        const did = logged[String(x.orig_name || x.name).toLowerCase()] || 0;
        const left = (parseInt(x.target_sets) || 3) - did;
        return left > 0 ? { ...x, target_sets: left } : null;
      }).filter(Boolean);
      const { exerciseByName: byN } = await loadCatalogs();
      const TOP_UPS = [
        ['Standing Wall Hip-Abduction Isometric', { target_sets: 2, time: '30s', notes: 'Each side, knee into the wall.' }],
        ['Side-Lying Hip IR Lift with Roller', { target_sets: 2, target_reps: '10 each side' }],
        ['Side Plank with Top-Leg Raise', { target_sets: 2, target_reps: '8 each side' }],
        ['Dead Bug', { target_sets: 2, target_reps: '10 each side' }],
        ['Palloff Press', { target_sets: 2, target_reps: '12 each side' }],
      ];
      const working = () => rawExercises.filter(x => !/cooldown/i.test(x.round_group || '')).length;
      const at = () => { const i = rawExercises.findIndex(x => /cooldown/i.test(x.round_group || '')); return i < 0 ? rawExercises.length : i; };
      const added = [];
      for (const [name, rx] of TOP_UPS) {
        if (working() >= 8 || added.length >= 4) break;     // about a normal session's length, no more
        if (!byN.get(name.toLowerCase()) || rawExercises.some(x => x.name === name)) continue;
        rawExercises.splice(at(), 0, { name, orig_name: name, target_reps: '', time: null, rest: '30s', round_group: 'Hip + core top-up',
          notes: null, video_url: null, alternates: null, sets: [], ...rx });
        added.push(name);
      }
      gameNotes.push(`Finishing ${orig ? new Date(orig.date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long' }) + "'s" : 'your last'} workout: only what you didn't get to${added.length ? `, plus ${added.length} hip and core move${added.length > 1 ? 's' : ''} that leave tomorrow's legs fresh` : ''}. Your place in the plan doesn't move.`);
    }
    session = {
      date: today(),
      program_id: programId,
      week, day, day_index,
      ...(today_w.mode === 'makeup' ? { makeup_of: today_w.makeupOf } : {}),
      focus: dayData.focus || dayData.day_name,
      exercises: dayKey ? _applySwaps(rawExercises, programId, dayKey, allSwaps, { week, day }) : rawExercises,
      done: false,
    };
    if (mergedDay) session.merged_day = mergedDay;
    if (afterGame) session.after_game = true;
    // Home swap (v220): a row your home equipment can't do becomes the first alternate you can (the plan's,
    // BWS's, PJF's, then the same movement). A gym day undoes it.
    if (!today_w.daily && !session.gym_day) {
      const cat = await loadCatalogs();
      const kitH = new Set(['bodyweight', ...((await pref('equipment')) || HOME_DEFAULT)]);
      const hk = applyHomeKit(session.exercises, (n) => cat.exerciseByName.get(String(n).toLowerCase()), cat.exercises,
        { kit: kitH, providerAlts: (n) => localFor(n)?.alts || [], favorites: favorites() });
      session.exercises = hk.rows;
      if (hk.swaps.length) gameNotes.push(`Home swap: ${hk.swaps.map(x => `${x.from} → ${x.to}`).join(', ')} (your equipment).`);
    }
    if (gameNotes.length) session.adjust_note = gameNotes.join(' ');
    // Daily Mobility adjusts for yesterday's training (src/lib/daily_adjust.js): no pogos after jumps
    // or heavy legs, one more set of the holds for what was worked. Decided once, when today's session starts.
    if (programId === 'daily_mobility') {
      const d = new Date(); d.setDate(d.getDate() - 1);
      const yesterday = await getByIndex('sessions', 'date', localDateStr(d));
      const { exerciseByName: byName } = await loadCatalogs();   // cached; exMap is built further down
      const lookup = (n) => byName.get(String(n).toLowerCase());
      // Notes from yesterday's and today's workouts: areas called sore get their stretches.
      const sore = soreFromNotes([...yesterday, ...todaysSessions]);
      const helped = helpedMoves(await getAll('sessions'), today());
      const load = yesterdayLoad(yesterday, lookup);
      const adj = adjustDaily(session.exercises, load, lookup, { sore, helped });
      // ...and tomorrow's plan: the day before a game gets game prep; a rest day after a big one, a walk.
      const slots = (await pref('schedule'))?.slots;
      const dow = new Date().getDay(), tSlot = slots?.[(dow + 1) % 7];
      // A day with no workout (rest/recovery label, not a game) is a recovery day.
      const tdSlot = slots?.[dow];
      // Tomorrow's plan day (v207): the cursor's day, or the one after it when today runs the same plan and isn't done.
      let tDay = null;
      if (tSlot?.program_id) {
        try {
          const { programById } = await loadCatalogs();
          const prog = programById.get(tSlot.program_id) || ((await pref('custom_programs')) || []).find(c => c.id === tSlot.program_id);
          if (prog?.weeks?.length) {
            const cur = (await pref(`cursor:${prog.id}`)) || {};
            let wi = Math.max(0, Math.min(prog.weeks.length, cur.week || 1) - 1);
            const sameToday = tdSlot?.program_id === prog.id && !todaysSessions.some(x => x.program_id === prog.id && x.done);
            let di = tSlot.mode === 'fixed' && Number.isInteger(tSlot.day_index) ? tSlot.day_index : (cur.day || 1) - 1 + (sameToday ? 1 : 0);
            if (di >= (prog.weeks[wi].days || []).length) { di = 0; wi = Math.min(prog.weeks.length - 1, wi + 1); }
            tDay = prog.weeks[wi].days?.[di] || null;
          } else if (prog?.days?.length) {
            tDay = prog.days[Number.isInteger(tSlot.day_index) ? tSlot.day_index : 0] || null;
          }
        } catch { tDay = null; }
      }
      const prep = prepForTomorrow(adj.rows, tSlot ? { label: tSlot.label || null, programId: tSlot.program_id || null, day: tDay } : null, lookup,
        { restToday: !!tdSlot && !tdSlot.program_id && !isGameLabel(tdSlot.label), load });
      session.exercises = prep.rows;
      // No workout today (rest or recovery label, not a game, which has its own warm-up): the hip plan's
      // warm-up folds in here, only what today's routine doesn't already cover.
      let hipNote = null;
      const hipOn = (await pref('hip_progress')) || Object.keys((await pref('hip_logs')) || {}).length;
      const todaySlot = slots?.[dow];
      if (hipOn && todaySlot && !todaySlot.program_id && !isGameLabel(todaySlot.label)) {
        const fold = foldHipWarmup(session.exercises, hipWarmupRows());
        session.exercises = fold.rows; hipNote = fold.note;
      }
      const note = [adj.note, prep.note, hipNote].filter(Boolean).join(' ');
      if (note) session.adjust_note = note;
    }
  }

  // A session started before rounds became sets: upgrade any "N rounds" row not logged yet.
  session.exercises = session.exercises.map(x => (x.sets || []).some(st => st?.done) ? x : roundsAsSets(x));

  // Already finished today (Finish advances the cursor, but today stays this workout).
  if (session.done && today_w.doneToday && _editingId !== session.id) {
    const allSessions = await getAll('sessions');
    if (stale()) return;
    renderWorkoutComplete(app, session, computeSessionStats(session, allSessions), program, week, day);
    return;
  }

  // Look up video URLs for each exercise
  const { exercises: allExercises, exerciseByName, warmups, bandOverviews } = await loadCatalogs();
  if (stale()) return;
  const exMap = {};
  for (const [k, v] of exerciseByName) exMap[k] = v;

  // A day can carry its own warm-up (home plans); otherwise pick one by focus.
  let warmup = dayData.warmup?.length
    ? { name: 'Warm-Up · 5 min', exercises: dayData.warmup }
    : _pickWarmup(dayData.focus || dayData.day_name, warmups);
  // The day after a game: the warm-up skips jumps and sprints too (pogos, skips, sprint drills).
  if (session.after_game && warmup?.exercises?.length) {
    const IMPACT = new Set(['plyo_jump', 'plyo_bound_hop', 'speed_accel', 'deceleration_landing', 'agility_cod']);
    const keep = warmup.exercises.filter(w => !IMPACT.has(exMap[String(w.name).toLowerCase()]?.pattern));
    if (keep.length !== warmup.exercises.length) warmup = { ...warmup, exercises: keep };
  }
  // Hip plan in use: its warm-up IS the workout's warm-up (the plan says to do it before any lift).
  // It replaces the generic warm-up; a program's own warm-up follows it. Checking a move here checks
  // it on the Hip tab too (hip_logs), and the other way round.
  _homeKit = new Set(['bodyweight', ...((await pref('equipment')) || HOME_DEFAULT)]);
  const hipLogsAll = (await pref('hip_logs')) || {};
  _hipDone = hipLogsAll[today()] || {};
  // Warm-up ticks belong to this workout. Ticks made elsewhere today (Hip tab, another workout) only
  // count for the day's first workout: a second workout the same day warms up again from the top.
  _wuTag = `${programId}:${week ?? ''}:${day ?? ''}:${day_index ?? ''}`;
  _wuShared = !todaysSessions.some(x => x.done && !x.skipped && x.id !== session.id && !['daily_mobility', 'basketball_warmup'].includes(x.program_id));
  if (!_wuShared) _hipDone = {};
  if (!today_w.daily && ((await pref('hip_progress')) || Object.keys(hipLogsAll).length)) {
    // One warm-up (v210): the hip plan's warm-up merged with the program's own prep, no repeats.
    const cdIdx = session.exercises.map((x, i) => [x, i]).filter(([x]) => /cooldown/i.test(x.round_group || ''));
    const merged = mergeHipWarmup(hipWarmupRows(), dayData.warmup?.length ? dayData.warmup : [], cdIdx.map(([x]) => x));
    for (const [k, ids] of Object.entries(merged.cooldownCovers)) {
      const x = session.exercises[cdIdx[+k][1]];
      x.covers_hip = [...new Set([...(x.covers_hip || []), ...ids])];
    }
    warmup = { name: 'Warm-Up · hip + plan prep', exercises: merged.rows };
  }
  // "PJF dynamic" picked for today (v234): his follow-along instead of the walk and hip warm-up; the plan's prep stays.
  const canPjfWarmup = !!warmup?.exercises?.length && !today_w.daily && !session.exercises.some(x => x.name === PJF_WARMUP);
  if (canPjfWarmup && session.pjf_warmup) {
    const IMPACT = new Set(['plyo_jump', 'plyo_bound_hop', 'speed_accel', 'deceleration_landing', 'agility_cod']);
    const prep = (dayData.warmup || []).filter(w => !session.after_game || !IMPACT.has(exMap[String(w.name).toLowerCase()]?.pattern));
    const hip = !!(await pref('hip_progress')) || Object.keys(hipLogsAll).length > 0;
    warmup = { name: 'Warm-Up · PJF dynamic', exercises: pjfDynamicWarmup(prep, { hip, afterGame: !!session.after_game }) };
  }
  // Warm-up swaps: saved for this day (swaps pref, keyed "wu:<name>" so they never touch a main
  // exercise of the same name) or just today (session.warmup_swaps).
  if (warmup?.exercises?.length) {
    const dk = _sessionDayKey(session);
    const saved = (dk && ((await pref('swaps')) || {})[programId]?.[dk]) || {};
    const pick = (n) => session.warmup_swaps?.[n] ?? saved[`wu:${n}`];
    if (warmup.exercises.some(w => pick(w.name))) {
      warmup = { ...warmup, exercises: warmup.exercises.map(w => {
        const to = pick(w.name);
        return to && to !== w.name ? { ...w, orig_name: w.name, name: to, alternates: w.alternates } : w;
      }) };
    }
  }
  // Band workouts: one tap to each category's band-setup overview, in workout order.
  const bandCats = [...new Set(session.exercises
    .map(x => exMap[x.name.toLowerCase()])
    .filter(e => e?.sources?.includes('band') && bandOverviews[e.category])
    .map(e => e.category))];

  // Band days have nothing to weigh, so they use the FKH layout like Hip and TOS: a row
  // with the video thumbnail, tap it for the video on top with the sets under it.
  const bandDay = program.source === 'PJF' && dayData.exercises.length > 0 && dayData.exercises
    .every(x => exMap[String(x.name).toLowerCase()]?.sources?.includes('band'));
  const anyLogged = session.exercises.some(x => (x.sets || []).some(st => st?.done));

  // Build last-session reference weights + all-time best e1RM per exercise
  const { ref: prevRef, bestE1RM: allTimeBestE1RM, history, profile } = await buildPrevReference(programId, session.id, today());
  if (stale()) return;
  _history = history;
  _elsewhere = await movesToday();
  if (stale()) return;
  // This day already done on an earlier date but the program never moved on (Finish not tapped, or the
  // app closed first): offer to count it, instead of the plan sitting on a day you did.
  let earlier = null;
  if (today_w.mode === 'follow' && !today_w.daily && !session.done && !anyLogged) {
    const dismissed = (await pref('earlier_day_dismissed')) || [];
    for (let k = 1; k <= 3 && !earlier; k++) {
      const d = new Date(); d.setDate(d.getDate() - k);
      earlier = (await getByIndex('sessions', 'date', localDateStr(d)))
        .filter(s => s.id !== session.id && s.program_id === programId && s.week === week && s.day === day && sameIndex(s.day_index, day_index)
          && !s.skipped && !dismissed.includes(s.id) && (s.done || s.exercises?.some(x => (x.sets || []).some(st => st?.done))))
        .sort((a, b) => (b.id || 0) - (a.id || 0))[0] || null;
    }
    if (stale()) return;
  }
  _sessionId = session.id ?? null;
  _profile = profile;
  const _deload = bandDay ? null : (deloadAdvice(session.exercises.map(x => targetFor(x, exMap[String(x.name).toLowerCase()]))) || profile?.fatigue?.advice || null);

  app.innerHTML = `
    <h1>${dayData.focus || dayData.day_name}</h1>
    <div class="muted">${programName(program)}</div>
    <div class="muted" style="font-size:13px">${positionLabel(today_w)}${session.date !== today() ? ` · resuming ${new Date(session.date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long' })}'s workout` : ''}<span id="session-clock"></span></div>
    ${earlier ? `<div class="card" id="earlier-day" style="margin:10px 0;padding:10px 12px;font-size:13px;border-color:var(--accent)">
      You ${earlier.done ? 'finished' : 'logged sets for'} this day on ${new Date(earlier.date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}${earlier.done ? '' : ' but didn\'t tap Finish'}. ${earlier.done ? 'Count it and move on?' : 'Pick up where you left off, or count it and move on?'}
      <div class="btn-row" style="margin-top:8px">
        ${earlier.done ? '' : '<button class="btn" id="earlier-resume" style="font-size:13px">▶ Resume it</button>'}
        <button class="btn ${earlier.done ? '' : 'secondary'}" id="earlier-count" style="font-size:13px">✓ Count it</button>
        <button class="btn ghost" id="earlier-redo" style="font-size:13px">Doing it again</button>
      </div></div>` : ''}
    ${pjfDayNotesHtml(program, week, day, dayData)}
    ${dayInfoHtml(program, dayData)}
    ${_deload ? `<div class="card" style="margin:10px 0;padding:10px 12px;font-size:13px;border-color:var(--accent)">🔄 ${_deload}</div>` : ''}
    ${session.adjust_note ? `<div class="card" style="margin:10px 0;padding:10px 12px;font-size:13px">↺ ${esc(session.adjust_note)}</div>` : ''}
    ${!today_w.daily && (session.gym_day || session.exercises.some(x => x.home_swap || isStandIn(exMap[String(x.name).toLowerCase()]))) ? `
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0">
      <button class="pill ${session.gym_day ? 'accent' : ''}" id="gym-toggle" style="cursor:pointer;padding:8px 14px;font-size:14px">🏋 ${session.gym_day ? 'At the gym today' : 'Going to the gym today?'}</button>
      <button class="pill" id="gym-kit" style="cursor:pointer;padding:8px 10px" aria-label="Gym equipment">⚙</button>
      <span class="muted" style="font-size:13px;flex-basis:100%">${session.gym_day ? 'Band and bodyweight stand-ins swapped for gym versions.' : 'Swaps band and bodyweight stand-ins for gym versions.'}</span>
    </div>` : ''}
    ${bandCats.length && !today_w.daily ? `<div class="band-setup">Band setup: ${bandCats.map(c =>
      `<button class="band-setup-link" data-band-cat="${c.replace(/"/g, '&quot;')}">▶ ${BAND_SHORT[c] || c}</button>`).join('')}</div>` : ''}
    ${today_w.mode === 'follow' && (program.weeks || (program.days?.length || 0) > 1) ? `<div class="btn-row" style="margin:10px 0">
      <button class="btn ghost" data-action="prev">← Day</button>
      <button class="btn ghost" data-action="next">Day →</button>
    </div>` : ''}
    <button class="btn" id="start-flow" style="margin:12px 0 4px">▶ ${anyLogged ? 'Continue workout' : 'Start workout'}</button>
    ${!today_w.daily && !bandDay && !session.done && (session.short || session.exercises.length > 4) ? `
    <button class="btn ghost" id="short-day" style="margin:4px 0;font-size:13px">${session.short
      ? `↺ Back to the full workout (${session.short.removed.length} moves set aside)` : '⏱ Short on time? Keep the main lifts, 2 sets each'}</button>` : ''}
    ${canPjfWarmup && !bandDay && !session.done ? `
    <div class="group-label" style="margin-top:12px">Warm-up for today</div>
    <div id="warmup-choice" role="group" aria-label="Warm-up for today" style="display:flex;gap:8px;margin:6px 0">${[['', '🚶 Usual'], ['1', '🏃 PJF dynamic']].map(([v, label]) => {
      const on = !!session.pjf_warmup === !!v;
      return `<button class="pill ${on ? 'accent' : ''}" data-pjf="${v}" aria-pressed="${on}" style="flex:1;cursor:pointer;padding:10px 8px;font-size:14px">${on ? '✓ ' : ''}${label}</button>`;
    }).join('')}</div>` : ''}
    ${warmup ? _warmupBlockHtml(warmup, exMap) : ''}
    ${warmup ? '<div class="group-label" style="margin-top:14px">💪 Workout</div>' : ''}
    <div id="exercises"></div>
    <div class="btn-row" style="margin-top:14px">
      <button class="btn secondary" id="add-ex">+ Add exercise</button>
      <button class="btn" id="finish">Finish workout</button>
      <button class="btn ghost" id="skip-workout">Skip</button>
    </div>
  `;

  // Warm-up section: video buttons and check-offs (delegated). Check-offs last for today's session.
  const $warmupCard = app.querySelector('.warmup-section');
  if ($warmupCard) {
    $warmupCard.addEventListener('click', async e => {
      const btn = e.target.closest('button.video-link.has-video[data-ytid]');
      if (btn) return openLiftDetail(btn);
      const chk = e.target.closest('.warmup-check');
      if (chk) {
        const on = chk.textContent.trim() !== '✓';
        chk.textContent = on ? '✓' : '○';
        chk.closest('.warmup-ex').classList.toggle('done', on);
        try { sessionStorage.setItem(`wu:${today()}:${_wuTag}:${chk.dataset.wu}`, on ? '1' : '0'); } catch {}
        const hipIds = (chk.dataset.hip || '').split(',').filter(Boolean);
        if (hipIds.length) {   // the hip plan's warm-up (and the hip moves this row covers): same check-off on the Hip tab
          const logs = (await pref('hip_logs')) || {};
          logs[today()] = { ...(logs[today()] || {}), ...Object.fromEntries(hipIds.map(id => [id, on])) };
          await pref('hip_logs', logs);
          if (_wuShared) _hipDone = logs[today()];
        }
      }
    });
  }

  const $ex = app.querySelector('#exercises');
  const bandStart = bandDay ? renderBandList($ex, session, exMap) : null;
  let lastGroup = null;
  if (!bandDay) session.exercises.forEach((ex, i) => {
    const grp = ex.round_group;
    if (grp && grp !== lastGroup) {
      $ex.insertAdjacentHTML('beforeend', `<div class="group-label">${prettyGroup(grp)}</div>`);
      lastGroup = grp;
    } else if (!grp && lastGroup) {
      lastGroup = null;
    }
    const node = exerciseCard(ex, i, exMap, prevRef, allTimeBestE1RM);
    $ex.appendChild(node);
  });

  app.querySelector('[data-progress-check]')?.addEventListener('click', () => openProgressCheck());
  app.querySelector('[data-follow-along]')?.addEventListener('click', () => {
    const v = dayData.video;
    openExerciseDetail({ name: v.title, video_url: v.url, subtitle: v.note || 'Follow-along workout', source: programName(program) });
  });
  app.querySelectorAll('[data-band-cat]').forEach(b => b.onclick = () => {
    const c = b.dataset.bandCat;
    openExerciseDetail({ name: `${c}: band setup`, video_url: bandOverviews[c],
      subtitle: 'How to anchor the band for these exercises', source: 'PJF band' });
  });
  app.querySelector('[data-action="prev"]')?.addEventListener('click', () => changeDay(-1));
  app.querySelector('[data-action="next"]')?.addEventListener('click', () => changeDay(+1));
  // ⏱ Short on time: set aside accessories, core, finishers and cooldown (not yet logged), and
  // cap the rest at 2 sets. ↺ puts everything back where it was.
  app.querySelector('#short-day')?.addEventListener('click', async () => {
    if (session.short) {
      const rows = [...session.exercises];
      for (const { at, ex } of session.short.removed.sort((a, b) => a.at - b.at)) rows.splice(Math.min(at, rows.length), 0, ex);
      for (const x of rows) if (x.full_sets != null) { x.target_sets = x.full_sets; delete x.full_sets; }
      session.exercises = rows;
      delete session.short;
    } else {
      const cut = (x) => {
        if ((x.sets || []).some(st => st?.done)) return false;
        if (/finisher|treadmill|cooldown|cardio/i.test(x.round_group || '')) return true;
        return ['accessory', 'core', 'conditioning', 'cooldown', 'mobility'].includes(exMap[String(x.name).toLowerCase()]?.role);
      };
      const removed = [];
      const kept = session.exercises.filter((x, at) => (cut(x) ? (removed.push({ at, ex: x }), false) : true));
      if (!kept.length || !removed.length && kept.every(x => (parseInt(x.target_sets) || 3) <= 2)) { toast('Nothing to trim here'); return; }
      for (const x of kept) {
        const n = parseInt(x.target_sets) || 3;
        if (n > 2 && !(x.sets || []).some(st => st?.done)) { x.full_sets = x.target_sets; x.target_sets = 2; }
      }
      session.exercises = kept;
      session.short = { removed };
      toast(`Short version: ${kept.length} moves, ${removed.length} set aside`);
    }
    await saveSession(session);
    renderWorkout(app, { keepRest: true });
  });

  app.querySelector('#add-ex').onclick = async () => {
    const picked = await pickExerciseFromLibrary(allExercises);
    if (!picked) return;
    session.exercises.push({
      name: picked.name,
      target_reps: '8-12',
      target_sets: 3,
      sets: [],
      added: true,
    });
    await saveSession(session);
    renderWorkout(app);
  };
  app.querySelector('#earlier-count')?.addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    if (!earlier.done) { earlier.done = true; await put('sessions', earlier); }
    await advanceCursor(programId, 'follow');
    if (earlier.merged_day) await advanceCursor(programId, 'follow');
    toast('Counted. On to the next day');
    renderWorkout(app);
  });
  app.querySelector('#earlier-resume')?.addEventListener('click', () => {
    try { sessionStorage.setItem('resume_session', String(earlier.id)); } catch {}
    renderWorkout(app);
  });
  app.querySelector('#earlier-redo')?.addEventListener('click', async () => {
    await pref('earlier_day_dismissed', [...((await pref('earlier_day_dismissed')) || []), earlier.id].slice(-20));
    app.querySelector('#earlier-day')?.remove();
  });
  let finishing = false;
  app.querySelector('#finish').onclick = async (e) => {
    if (finishing) return;
    // One stray tap used to finish an empty workout and move the plan on. Sets skipped with Next → count as dealt with.
    if (!session.done) {
      const left = session.exercises.filter(x => !exerciseDone(x)).length;
      const any = session.exercises.some(x => (x.sets || []).some(st => st?.done));
      const msg = !any ? 'Nothing is logged yet. Finish this workout anyway?'
        : left ? `${left} exercise${left === 1 ? ' still has' : 's still have'} sets left. Finish anyway?` : null;
      if (msg && !confirm(msg)) return;
    }
    finishing = true;
    e.currentTarget.disabled = true;
    const wasDone = session.done;   // re-finishing an edited workout must not skip a day
    _editingId = null;
    try { sessionStorage.removeItem('resume_session'); } catch {}
    session.done = true;
    stopRestTimer();   // the workout's over: no rest bar following you to Home
    await saveSession(session);
    if (today_w.mode === 'follow' && !wasDone) {
      await advanceCursor(programId, 'follow');
      if (session.merged_day) await advanceCursor(programId, 'follow');   // Day 3 + Day 4 in one session
    }
    // "Do the next workout today" was for this one: now it's finished, Home shows it ✓, not the one after.
    clearNextWorkoutToday(programId);
    const allSessions = await getAll('sessions');
    const stats = computeSessionStats(session, allSessions);
    renderWorkoutComplete(app, session, stats, program, week, day);
  };
  app.querySelector('#skip-workout').onclick = async (e) => {
    if (finishing) return;
    const logged = session.exercises.some(x => (x.sets || []).some(st => st?.done));
    if (!confirm(logged
      ? 'Skip this workout? Sets you logged stay saved, and the program moves to the next day.'
      : 'Skip this workout and move to the next day?')) return;
    finishing = true;
    e.currentTarget.disabled = true;
    const wasDone = session.done;
    try { sessionStorage.removeItem('resume_session'); } catch {}
    session.done = true;
    session.skipped = true;
    await saveSession(session);
    // Skipping Daily Mobility keeps its day for tomorrow (same as Skip today on its Home card).
    if (today_w.mode === 'follow' && !wasDone && !today_w.daily) {
      await advanceCursor(programId, 'follow');
      if (session.merged_day) await advanceCursor(programId, 'follow');
    }
    stopRestTimer();
    toast('Workout skipped');
    navigate('home');
  };

  // Set logging. The list's cards and the exercise sheet's card (Start workout) share it.
  const wireCards = ($root) => {
  $root.addEventListener('input', async e => {
    if (!e.target.matches('input.set-input')) return;
    const card = e.target.closest('.exercise');
    const i = +card.dataset.i;
    const setIdx = +e.target.dataset.set;
    const field = e.target.dataset.field;
    setAt(session.exercises[i], setIdx)[field] = +e.target.value || null;
    await saveSession(session);
  });
  $root.addEventListener('click', async e => {
    // Compact re-expansion: tap anywhere on a compact card except action buttons
    const compactCard = e.target.closest('.exercise--compact');
    if (compactCard && !e.target.closest('.check, .inc-btn, .rpe-btn, .ex-menu, .video-link, .rest-stop, .timer-btn, [data-rest], .add-set-sugg, .credit-btn')) {
      compactCard.classList.remove('exercise--compact');
      const $sum = compactCard.querySelector('.exercise-summary');
      if ($sum) $sum.style.display = 'none';
      return;
    }

    // Done today elsewhere: one tap fills its sets as done (marked as a credit, so it's not a second source).
    if (e.target.closest('.credit-btn')) {
      const card = e.target.closest('.exercise');
      const x = session.exercises[+card.dataset.i];
      const n = Math.max(1, +x.target_sets || (x.sets || []).length || 1);
      const now = Date.now();
      x.sets = Array.from({ length: n }, (_, k) => ({ ...(x.sets?.[k] || {}), done: true, at: now, credit: e.target.closest('.credit-btn').dataset.where }));
      await saveSession(session);
      renderWorkout(app, { keepRest: true });
      return;
    }

    if (e.target.matches('.inc-btn')) {
      const card = e.target.closest('.exercise');
      const i = +card.dataset.i;
      const setIdx = +e.target.dataset.set;
      const wInput = e.target.closest('.set-row').querySelector('[data-field="weight"]');
      // The step suits the kit: 2.5 lb for light dumbbells, 5 otherwise.
      const step = +e.target.dataset.step || 5;
      const newVal = Math.round(((+wInput.value || 0) + step) * 10) / 10;
      wInput.value = newVal;
      setAt(session.exercises[i], setIdx).weight = newVal;
      await saveSession(session);
    }

    if (e.target.matches('.check')) {
      const card = e.target.closest('.exercise');
      const i = +card.dataset.i;
      const setIdx = +e.target.dataset.set;
      const set = setAt(session.exercises[i], setIdx);

      // Reconcile pre-filled inputs that were never explicitly typed (input event never fired)
      if (!set.done) {
        const row = e.target.closest('.set-row');
        if (!set.weight) { const v = +row.querySelector('[data-field="weight"]')?.value; if (v) set.weight = v; }
        if (!set.reps)   { const v = +row.querySelector('[data-field="reps"]')?.value;   if (v) set.reps   = v; }
      }

      // An empty set inherits the set above it — checking ○ on set 2 means "same again".
      if (!set.done && !set.weight && !set.reps && setIdx > 0) {
        const above = session.exercises[i].sets[setIdx - 1];
        if (above?.weight || above?.reps) {
          set.weight = above.weight ?? null;
          set.reps = above.reps ?? null;
          const row = e.target.closest('.set-row');
          if (set.weight) row.querySelector('[data-field="weight"]').value = set.weight;
          if (set.reps) row.querySelector('[data-field="reps"]').value = set.reps;
        }
      }

      const timedRow = e.target.closest('.set-row').classList.contains('timed');
      if (timedRow) {
        if (!set.done && !set.secs) set.secs = parseSecs(session.exercises[i].time);
        if (_setTimer?.btn?.closest('.set-row') === e.target.closest('.set-row')) stopSetTimer();
      }

      set.done = !set.done;
      delete set.skipped;   // ticking a skipped set means you did it after all
      e.target.closest('.set-row').classList.remove('skipped');
      if (set.done) set.at = Date.now(); else delete set.at;   // set times give real session length (src/lib/learn.js)
      await saveSession(session);
      _tickClock();
      e.target.closest('.set-row').classList.toggle('done', !!set.done);
      e.target.textContent = set.done ? '✓' : '○';

      // Carry this set's numbers into the next empty row so the next set is one tap.
      if (set.done) {
        const nextRow = card.querySelectorAll('.set-row')[setIdx + 1];
        const nextSet = session.exercises[i].sets[setIdx + 1];
        if (nextRow && !nextSet?.done) {
          const $w = nextRow.querySelector('[data-field="weight"]');
          const $r = nextRow.querySelector('[data-field="reps"]');
          if ($w && !$w.value && set.weight) $w.value = set.weight;
          if ($r && !$r.value && set.reps) $r.value = set.reps;
        }
      }

      // Update e1RM display inline — no re-render needed
      const ex = session.exercises[i];
      const doneSets = (ex.sets || []).filter(s => s?.done && s.weight && s.reps);
      const $e1rm = card.querySelector('.e1rm-line');
      if ($e1rm) {
        if (doneSets.length) {
          const bestE = Math.max(...doneSets.map(s => rpeE1RM(s.weight, s.reps, s.rpe)));
          if (bestE > 0) {
            const isPR = (allTimeBestE1RM[ex.name] ?? 0) > 0 && bestE > allTimeBestE1RM[ex.name];
            $e1rm.innerHTML = isPR
              ? `<span style="color:var(--accent)">~${bestE} lb e1RM ★ PR</span>`
              : `<span style="color:var(--fg-dim)">~${bestE} lb e1RM</span>`;
          } else { $e1rm.innerHTML = ''; }
        } else { $e1rm.innerHTML = ''; }
      }

      if (set.done) {
        // Interval rounds run straight into the next. In a superset or circuit, rest comes after the
        // round's last move: A1 → A2 back to back.
        const nx = session.exercises[i + 1];
        const midRound = /superset|circuit|round/i.test(ex.round_group || '') && nx?.round_group === ex.round_group
          && !nx.sets?.[setIdx]?.done;
        // Logging a set means the rest is over: A1 of the next round stops A2's rest timer.
        if (!ex.intervals && !midRound) startRestTimer(card, ex); else stopRestTimer();
        applyCompactState(card, ex);
        showUndo(e.target, session, i, setIdx);
        // A hip-plan move folded into Daily Mobility, or a row that covers one (Cat Camel for Cat-Cow): check it on the Hip tab too.
        const hipIds = [ex.hip_id, ...(ex.covers_hip || [])].filter(Boolean);
        if (hipIds.length && exerciseDone(ex)) {
          const logs = (await pref('hip_logs')) || {};
          logs[today()] = { ...(logs[today()] || {}), ...Object.fromEntries(hipIds.map(id => [id, true])) };
          await pref('hip_logs', logs);
        }
      } else {
        // Un-check: clear the timer only if it is running on this exercise
        if (_rest?.i === i) stopRestTimer();
        card.classList.remove('exercise--compact');
        const $sum = card.querySelector('.exercise-summary');
        if ($sum) $sum.style.display = 'none';
      }
    }

    if (e.target.matches('.timer-btn')) {
      const btn = e.target;
      const row = btn.closest('.set-row');
      if (_setTimer?.btn === btn) { tapRunningTimer(); return; }   // tap again = stop (while switching sides: ready, go)
      stopRestTimer();
      const ex = session.exercises[+btn.closest('.exercise').dataset.i];
      runWorkTimer(btn, { secs: +btn.dataset.secs || 0, unit: ex.intervals ? null : sidesOf(ex), intervals: ex.intervals,
        idle: '▶ Start', onDone: () => {
          // Time's up (both sides): log the set (fires the normal check path, then the rest timer).
          const check = row.querySelector('.check');
          if (check && !row.classList.contains('done')) check.click();
          // Interval rounds run back to back: the next round starts by itself.
          if (ex.intervals) {
            const nextRow = row.nextElementSibling;
            if (nextRow?.matches('.set-row.timed:not(.done)')) nextRow.querySelector('.timer-btn')?.click();
          }
        } });
      return;
    }

    if (e.target.matches('.rpe-btn')) {
      const card = e.target.closest('.exercise');
      const i = +card.dataset.i;
      const setIdx = +e.target.dataset.set;
      openRPEPicker(card, setIdx, session, i);
    }
    if (e.target.matches('.add-set-sugg')) {
      const ex = session.exercises[+e.target.closest('.exercise').dataset.i];
      ex.target_sets = (parseInt(ex.target_sets) || 3) + 1;
      ex.set_added = true;
      await saveSession(session);
      toast(`${ex.name}: ${ex.target_sets} sets today`);
      renderWorkout(document.getElementById('app'), { keepRest: true });
      return;
    }
    if (e.target.matches('.ex-menu')) {
      const card = e.target.closest('.exercise');
      const i = +card.dataset.i;
      openExerciseMenu(session, i, allExercises, exMap);
    }

    // ▶ Video on a list card opens that exercise in the workout flow (video, sets, Next →).
    if (e.target.matches('button.video-link.has-video[data-ytid]')) {
      const card = e.target.closest('.exercise');
      if (card) openStep(steps.findIndex(st => st.i === +card.dataset.i));
      else openLiftDetail(e.target);
    }
  });
  };
  if (!bandDay) wireCards($ex);
  // Session clock: minutes since the first logged set (sets store their time).
  clearInterval(_clock);
  const tickClock = () => {
    const el = document.getElementById('session-clock');
    if (!el) return clearInterval(_clock);
    // Sets from the last 4 h only: a workout resumed the next day times today's part.
    const ts = session.exercises.flatMap(x => (x.sets || []).map(st => st?.done && st.at)).filter(t => t && t > Date.now() - 4 * 3600e3);
    el.textContent = ts.length && !session.done ? ` · ⏱ ${Math.max(1, Math.round((Date.now() - Math.min(...ts)) / 60000))} min` : '';
  };
  tickClock();
  _tickClock = tickClock;
  _clock = setInterval(tickClock, 15000);
  // A rest that was running when the sheet closed carries on, on that exercise's card.
  if (!_rest) {   // reopened the app mid-rest: pick the timer back up
    try {
      const sv = JSON.parse(localStorage.getItem(REST_STORE) || 'null');
      if (sv?.key === _restKey && Date.now() - sv.start < ((sv.target || 0) + 600) * 1000) {
        _rest = { ...sv, last: null, alerted: !!sv.target && Date.now() - sv.start > sv.target * 1000 };
        clearInterval(_restInterval); _restInterval = setInterval(paintRest, 250); scheduleRestEnd();
      } else if (sv) localStorage.removeItem(REST_STORE);
    } catch { /* ignore */ }
  }
  if (_rest) $ex.querySelector(`.exercise[data-i="${_rest.i}"] .rest-timer-line`)?.classList.add('rest-live');

  // ── Start workout: the FKH flow, one exercise at a time in the shared exercise sheet ──
  // Warm-up moves, then the exercises. Video on top, the Lift card's weight/rep rows under
  // it, rest countdown, and the last set moves on to the next exercise by itself.
  const wuKey = (n) => `wu:${today()}:${_wuTag}:${n}`;
  const wuDone = (n) => { if (Object.entries(_hipDone).some(([id, v]) => v && hipWarmupRows().find(r => r.hip_id === id)?.name === n)) return true;
    try { if (sessionStorage.getItem(wuKey(n)) === '1') return true; } catch { /* private mode */ }
    return _wuShared && !!doneElsewhere(n, _elsewhere, _sessionId); };   // done in another workout or the hip plan today
  const steps = [
    ...(bandDay ? [] : (warmup?.exercises || []).map(w => ({ wu: w }))),
    ...session.exercises.map((_, i) => ({ i })),
  ];
  const stepDone = (st) => st.wu ? wuDone(st.wu.name) : exerciseDone(session.exercises[st.i]);
  const stepName = (st) => st.wu ? st.wu.name : session.exercises[st.i].name;
  const warmCount = steps.filter(st => st.wu).length;

  // Next →: the next unfinished exercise, except at the end of a superset or circuit done a
  // set at a time, which goes back round to the group's first unfinished exercise.
  const nextOf = (k) => {
    const st = steps[k];
    if (st.i != null) {
      const ex = session.exercises[st.i];
      const g = ex.round_group;
      if (g && setsDoneCount(ex) > 0 && !exerciseDone(ex)) {
        const inG = (j) => steps[j]?.i != null && session.exercises[steps[j].i].round_group === g;
        let a = k, b = k;
        while (inG(a - 1)) a--;
        while (inG(b + 1)) b++;
        if (k === b && b > a) {
          for (let j = a; j < b; j++) if (!stepDone(steps[j])) return { k: j, round: true };
        }
      }
    }
    for (let j = k + 1; j < steps.length; j++) if (!stepDone(steps[j])) return { k: j };
    for (let j = warmCount; j < k; j++) if (!stepDone(steps[j])) return { k: j };   // skipped ones
    return null;
  };

  const refreshSoon = () => setTimeout(() => {
    if (_noRefresh) { _noRefresh = false; return; }
    if (!document.querySelector('.sheet-backdrop') && app.isConnected && /workout/.test(location.hash)) {
      renderWorkout(app, { keepRest: true });
    }
  }, 60);

  // ⋯ → Swap on a warm-up move: the row's alternates, similar warm-up moves, or any exercise.
  const openWarmupSwap = (w) => openSheet((s2, close2) => {
    const orig = w.orig_name || w.name;
    const lookup = exMap[orig.toLowerCase()];
    const alts = (w.alternates || []).filter(n => n !== w.name && n !== orig);
    const similar = rankSimilar(lookup, allExercises, { limit: 40 })
      .filter(e => (e.role === 'warmup' || e.pattern === 'mobility') && e.name !== w.name && e.name !== orig && !alts.includes(e.name)).slice(0, 10);
    const row = (n, meta = '') => `<div class="list-item" data-name="${esc(n)}" style="cursor:pointer"><div style="flex:1">
      <div class="list-item-title">${esc(n)}${n === orig ? ' <span class="pill" style="font-size:12px">original</span>' : ''}</div>
      <div class="list-item-meta" style="text-transform:capitalize">${meta}</div></div></div>`;
    const meta = (e) => (e?.pattern ? tagLine(e) : '') + (hasVideo(e) ? ' · ▶' : '');
    s2.innerHTML = `<h2>Swap: ${esc(w.name)}</h2>
      ${w.name !== orig ? `<div class="group-label" style="margin:0 0 6px">The plan's move</div>${row(orig, meta(lookup))}` : ''}
      ${alts.length ? `<div class="group-label" style="margin:0 0 6px">Plan alternatives</div>${alts.map(n => row(n, meta(exMap[n.toLowerCase()]))).join('')}` : ''}
      ${similar.length ? `<div class="group-label" style="margin:12px 0 6px">Similar warm-up moves</div>${similar.map(e => row(e.name, meta(e))).join('')}` : ''}
      <div class="group-label" style="margin:12px 0 6px">Any exercise</div>
      <input type="text" id="wu-filter" placeholder="Search all exercises…" autocomplete="off">
      <div id="wu-results"></div>`;
    const pick = async (name) => {
      _reopenWu = orig;
      session.warmup_swaps = { ...(session.warmup_swaps || {}), [orig]: name };
      await saveSession(session);
      if (name === orig) {   // back to the plan's move: drop a saved swap too
        const dk = _sessionDayKey(session), all = (await pref('swaps')) || {};
        if (dk && all[session.program_id]?.[dk]?.[`wu:${orig}`]) { delete all[session.program_id][dk][`wu:${orig}`]; await pref('swaps', all); }
        close2(); renderWorkout(app); return;
      }
      close2(!(session.program_id && _sessionDayKey(session)));
      _offerPermanentSwap(orig, name, session, `wu:${orig}`);
    };
    const wire = (root) => root.querySelectorAll('.list-item[data-name]').forEach(el => { el.onclick = () => pick(el.dataset.name); });
    wire(s2);
    const $f = s2.querySelector('#wu-filter'), $r = s2.querySelector('#wu-results');
    $f.oninput = () => {
      const q = $f.value.trim().toLowerCase();
      $r.innerHTML = q ? allExercises.filter(e => e.name.toLowerCase().includes(q)).slice(0, 10).map(e => row(e.name, meta(e))).join('') : '';
      wire($r);
    };
  });

  // ← Back: the step before this one (a superset reopens as its whole screen).
  const prevOf = (k) => () => (k > 0 && steps[k - 1] ? { name: stepName(steps[k - 1]), open: () => openStep(k - 1) } : null);

  function openGroup(a, b, common) {
    const idx = []; for (let j = a; j <= b; j++) idx.push(steps[j].i);
    const exs = idx.map(i => session.exercises[i]);
    const cards = [];
    const vid = (ex) => { const rv = !ex.swapped && ex.video_url && !STALE_VIDEO.test(ex.video_url) ? ex.video_url : null;
      return { video_url: rv || exMap[ex.name.toLowerCase()]?.video_url, rowVideo: !!rv }; };
    const mount = (n) => (el, changed) => {
      const card = exerciseCard(exs[n], idx[n], exMap, prevRef, allTimeBestE1RM);
      card.classList.add('in-sheet');
      card.querySelector('.rest-timer-line')?.classList.add('rest-live');
      el.appendChild(card);
      cards[n] = card;
      wireCards(el);
      el.addEventListener('click', () => setTimeout(changed, 0));
      // Ticking a set moves you on to the next move's same set (A1 → A2 → A1 set 2…), not down this move's sets.
      el.addEventListener('click', (e) => {
        const chk = e.target.closest('.set-row .check');
        if (!chk) return;
        const s = +chk.dataset.set;
        setTimeout(() => { if (chk.closest('.set-row')?.classList.contains('done')) goToNextSet(n, s); }, 80);
      });
      paintRest();
    };
    const openRow = (m, s) => cards[m]?.querySelectorAll('.set-row')[s];
    const notDone = (row) => row && !row.classList.contains('done') && !row.classList.contains('skipped');
    function goToNextSet(n, s) {
      let row = null;
      for (let m = n + 1; m < cards.length && !row; m++) if (notDone(openRow(m, s))) row = openRow(m, s);     // same round
      for (let m = 0; m < cards.length && !row; m++) if (notDone(openRow(m, s + 1))) row = openRow(m, s + 1); // next round
      if (!row) row = cards.map(c => [...(c?.querySelectorAll('.set-row') || [])].find(notDone)).find(Boolean);  // anything left
      if (!row) return;
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row.classList.add('set-next');
      setTimeout(() => row.classList.remove('set-next'), 1600);
    }
    const more = (n, swapNow = false) => (close) => { _noRefresh = true; close(false); openExerciseMenu(session, idx[n], allExercises, exMap, { swapNow, fromStep: true }); };
    const label = prettyGroup(exs[0].round_group);
    // Next →: the first unfinished step after the group, else any earlier one left.
    const next = () => {
      let j = steps.findIndex((st, x) => x > b && !stepDone(st));
      if (j < 0) j = steps.findIndex((st, x) => x >= warmCount && x < a && !stepDone(st));
      return j < 0 ? null : { name: stepName(steps[j]), open: () => openStep(j) };
    };
    openExerciseDetail({ name: exs[0].name, ...vid(exs[0]),
      subtitle: `${label} · ${exs.length} moves, back to back`, notes: exs[0].notes }, {
      ...common,
      next,
      prev: prevOf(a),
      rx: formatTarget(exs[0]),
      doneLabel: `✓ ${/superset/i.test(label) ? 'Superset' : 'Circuit'} done`,
      // Each move's ⋯ opens its options (Swap, notes, sets…), same menu as its Lift card.
      onMore: more(0),
      onSwap: more(0, true),
      isDone: () => exs.every(exerciseDone),
      // Done: every set left is done. Next →: the ones left blank are skipped, not logged.
      setDone: async (v) => {
        if (!v) return;
        for (const c of cards) await tickRest(c);
        stopRestTimer();
        await saveSession(session);
      },
      onSkip: async () => {
        exs.forEach((x, n) => { skipRest(x); paintSkipped(cards[n]); });
        stopRestTimer();
        await saveSession(session);
      },
      mountSets: mount(0),
      also: exs.slice(1).map((ex, n) => ({ ex: { name: ex.name, ...vid(ex), notes: ex.notes }, rx: formatTarget(ex), mountSets: mount(n + 1), onMore: more(n + 1), onSwap: more(n + 1, true) })),
    });
  }

  /** Today's warm-up: PJF's dynamic one or the usual. `restart` reopens the flow at its first move. */
  async function setPjfWarmup(on, restart = false) {
    session.pjf_warmup = on || undefined;
    await saveSession(session);
    if (restart) try { sessionStorage.setItem('lift-autostart', '1'); } catch { /* private mode */ }
    renderWorkout(app, { keepRest: true });
  }

  function openStep(k) {
    const st = steps[k];
    if (!st) return;
    const next = () => {
      const n = nextOf(k);
      return n && { name: stepName(steps[n.k]) + (n.round ? ' · next round' : ''), open: () => openStep(n.k) };
    };
    const common = {
      accent: '#38bdf8',
      autoNext: true,
      next,
      prev: prevOf(k),
      onClose: refreshSoon,
      completeLabel: 'Every exercise done',
      finish: { label: 'Finish workout ✓', onClick: (close) => { _noRefresh = true; close(); app.querySelector('#finish')?.click(); } },
    };
    if (st.wu) {
      const w = st.wu;
      const lookup = exMap[w.name.toLowerCase()];
      const target = [w.sets ? `${w.sets} ×` : '', w.reps || w.time || ''].join(' ').trim();
      // Timed moves get a timer; so do holds written into the reps ("3 x 5s hold each side").
      const secs = (!w.reps && parseSecs(w.time)) || +(/(\d+)\s*s(?:ec)?\b[^,]*hold/i.exec(w.reps || '') || [])[1] || 0;
      const setsKey = wuKey(w.name) + ':sets';
      return openExerciseDetail({ name: w.name, video_url: lookup?.video_url, notes: w.notes,
        subtitle: `Warm-up ${k + 1} of ${warmCount}`, source: 'Warm-up' }, {
        ...common,
        rx: target,
        // One row per set with its own ✓, like the main lifts (kept for today, beside the move's check-off).
        sets: {
          get: () => { try { return JSON.parse(sessionStorage.getItem(setsKey) || '[]'); } catch { return []; } },
          save: async (arr) => { try { sessionStorage.setItem(setsKey, JSON.stringify(arr)); } catch { /* private mode */ } },
        },
        menu: [{ label: '🔄 Swap', onClick: (close) => { _noRefresh = true; close(false); openWarmupSwap(w); } }],
        // Today's Start button opens this screen directly, past the Lift page's warm-up choice.
        actions: k === 0 && canPjfWarmup && !bandDay && !session.done ? [{
          label: session.pjf_warmup ? '🚶 Do the usual warm-up instead' : '🏃 Do PJF dynamic instead (6 min video, karaokes, marches)',
          onClick: (close) => { _noRefresh = true; close(false); setPjfWarmup(!session.pjf_warmup, true); } }] : [],
        isDone: () => wuDone(w.name),
        setDone: async (v) => {
          try { sessionStorage.setItem(wuKey(w.name), v ? '1' : '0'); } catch { /* private mode */ }
          const hipIds = [w.hip_id, ...(w.covers_hip || [])].filter(Boolean);
          if (hipIds.length) {   // the hip plan's warm-up (and moves this row covers): same check-off on the Hip tab
            const logs = (await pref('hip_logs')) || {};
            logs[today()] = { ...(logs[today()] || {}), ...Object.fromEntries(hipIds.map(id => [id, v])) };
            await pref('hip_logs', logs);
            if (_wuShared) _hipDone = logs[today()];
          }
        },
        extraHTML: secs ? `<button class="btn ghost hold-timer" data-secs="${secs}" data-sides="${sidesOf(w) || ''}" style="margin-top:10px">▶ Start ${fmtSecs(secs)}${sidesOf(w) ? ' each ' + sidesOf(w) : ''}</button>` : '',
      });
    }
    const i = st.i;
    // A superset or circuit opens as one screen: each move's video with its sets below (TrainHeroic-style).
    const g0 = session.exercises[i].round_group;
    if (/superset|circuit|round/i.test(g0 || '')) {
      const inG = (j) => steps[j]?.i != null && session.exercises[steps[j].i].round_group === g0;
      let a = k, b = k;
      while (inG(a - 1)) a--;
      while (inG(b + 1)) b++;
      if (b > a) return openGroup(a, b, common);
    }
    const ex = session.exercises[i];
    const lookup = exMap[ex.name.toLowerCase()];
    const rowVideo = !ex.swapped && ex.video_url && !STALE_VIDEO.test(ex.video_url) ? ex.video_url : null;
    const grp = ex.round_group ? ` · ${prettyGroup(ex.round_group)}` : '';
    let card = null;
    openExerciseDetail({ name: ex.name, video_url: rowVideo || lookup?.video_url, rowVideo: !!rowVideo,
      subtitle: `Exercise ${i + 1} of ${session.exercises.length}${grp}`, notes: ex.notes }, {
      ...common,
      onMore: (close) => { _noRefresh = true; close(false); openExerciseMenu(session, i, allExercises, exMap, { fromStep: true }); },
      onSwap: (close) => { _noRefresh = true; close(false); openExerciseMenu(session, i, allExercises, exMap, { swapNow: true, fromStep: true }); },
      rx: formatTarget(ex),
      isDone: () => exerciseDone(ex),
      // Done: every set left is done. Next →: the ones left blank are skipped, not logged.
      setDone: async (v) => {
        if (!v || !card) return;
        await tickRest(card);
        stopRestTimer();
        await saveSession(session);
      },
      onSkip: async () => {
        if (!card) return;
        skipRest(ex); paintSkipped(card);
        stopRestTimer();
        await saveSession(session);
      },
      doneLabel: '✓ Done',
      mountSets: (el, changed) => {
        card = exerciseCard(ex, i, exMap, prevRef, allTimeBestE1RM);
        card.classList.add('in-sheet');
        card.querySelector('.rest-timer-line')?.classList.add('rest-live');
        el.appendChild(card);
        wireCards(el);
        el.addEventListener('click', () => setTimeout(changed, 0));
        paintRest();
      },
    });
  }

  const startFlow = () => {
    if (bandDay) return bandStart?.();
    // Fresh: the first warm-up move not ticked for this workout. Part-way through: the first unfinished exercise.
    const from = anyLogged ? warmCount : 0;
    let k = steps.findIndex((st, j) => j >= from && !stepDone(st));
    if (k < 0) k = steps.findIndex(st => !stepDone(st));
    openStep(k < 0 ? warmCount : k);
  };
  app.querySelector('#start-flow').onclick = startFlow;
  if (!anyLogged && steps.some(st => st.wu && stepDone(st))) app.querySelector('#start-flow').textContent = '▶ Continue workout';
  // Tap a warm-up card (not its buttons): open that move in the flow, like the exercise cards.
  app.querySelector('.warmup-section')?.addEventListener('click', (e) => {
    if (e.target.closest('button, a, input')) return;
    const c = e.target.closest('.warmup-ex[data-k]');
    if (c && steps[+c.dataset.k]?.wu) openStep(+c.dataset.k);
  });
  // Back from a warm-up swap: straight to the swapped move, so the flow carries on.
  if (_reopenWu != null) {
    const k = steps.findIndex(st => st.wu && (st.wu.orig_name || st.wu.name) === _reopenWu);
    _reopenWu = null;
    if (k >= 0) openStep(k);
  }
  // Same after swapping from an exercise's screen (in a superset, scrolled to the new move).
  if (_reopenEx != null) {
    const at = _reopenEx, k = steps.findIndex(st => st.i === at);
    _reopenEx = null;
    if (k >= 0) {
      openStep(k);
      setTimeout(() => document.querySelector(`.sheet .ex-also .exercise[data-i="${at}"]`)?.closest('.ex-also').scrollIntoView({ block: 'start' }), 50);
    }
  }
  // 🏋 Gym today (src/lib/gym_swap.js): swap home stand-ins for better gym versions, or put the plan back.
  app.querySelector('#warmup-choice')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pjf]');
    if (b && !!b.dataset.pjf !== !!session.pjf_warmup) setPjfWarmup(!!b.dataset.pjf);
  });
  app.querySelector('#gym-toggle')?.addEventListener('click', async () => {
    const on = !session.gym_day;
    const [gym, learned] = await Promise.all([pref('gym_equipment'), _loadLearned()]);
    const lookup = (n) => exMap[String(n).toLowerCase()];
    const kitH = new Set(['bodyweight', ...((await pref('equipment')) || HOME_DEFAULT)]);
    let base = on ? applyHomeKit(session.exercises, lookup, allExercises, { on: false }).rows : session.exercises;   // the plan's moves first
    const { rows, swaps } = applyGymDay(base, on, lookup, allExercises,
      { gym: gym || GYM_DEFAULT, learned, favorites: favorites(), avoid: _profile?.avoid || [] });
    session.exercises = on ? rows : applyHomeKit(rows, lookup, allExercises,
      { kit: kitH, providerAlts: (n) => localFor(n)?.alts || [], favorites: favorites(), learned }).rows;
    session.gym_day = on || undefined;
    await saveSession(session);
    const real = swaps.filter(x => x.from !== x.to);
    toast(on ? (real.length ? `Gym: ${real.length} swap${real.length === 1 ? '' : 's'}${swaps.length > real.length ? ', lunges with dumbbells' : ''}` : 'Nothing to swap: today already suits the gym')
      : 'Back to the plan', 2400);
    renderWorkout(app, { keepRest: true });
  });
  app.querySelector('#gym-kit')?.addEventListener('click', async () => {
    let kit = (await pref('gym_equipment')) || [...GYM_DEFAULT];
    const ALL = ['dumbbell', 'barbell', 'trap_bar', 'bench', 'box', 'cable', 'machine', 'pullup_bar', 'landmine', 'kettlebell', 'smith', 'med_ball', 'band', 'mini_band', 'sled', 'suspension'];
    openSheet((sheet, close) => {
      const paint = () => {
        sheet.innerHTML = `<h2>Your gym has</h2>
          <div class="muted" style="margin-bottom:10px">Used when you tap "Going to the gym today?".</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">${ALL.map(q => `<button class="pill ${kit.includes(q) ? 'accent' : ''}" data-q="${q}" style="cursor:pointer;padding:7px 11px">${EQUIPMENT_LABEL[q] || q}</button>`).join('')}</div>
          <button class="btn" id="gk-save" style="margin-top:14px">Save</button>`;
        sheet.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const q = b.dataset.q; kit = kit.includes(q) ? kit.filter(x => x !== q) : [...kit, q]; paint(); });
        sheet.querySelector('#gk-save').onclick = async () => { await pref('gym_equipment', kit); close(); toast('Gym equipment saved'); };
      };
      paint();
    });
  });
  // Today's "Start workout" goes straight into the flow.
  let auto = false;
  try { auto = sessionStorage.getItem('lift-autostart') === '1'; sessionStorage.removeItem('lift-autostart'); } catch { /* private mode */ }
  if (auto) startFlow();
}

function _pickWarmup(focus, warmups) {
  const f = (focus || '').toLowerCase();
  if (f.includes('full')) {
    const upper = Object.values(warmups).find(w => w.day_types.includes('upper'));
    const lower = Object.values(warmups).find(w => w.day_types.includes('lower'));
    if (upper && lower) return {
      name: 'Full Body Warm-Up',
      exercises: [...upper.exercises, ...lower.exercises],
      note: upper.note,
    };
  }
  for (const w of Object.values(warmups)) {
    if (w.day_types.includes('any')) continue;
    if (w.day_types.some(t => f.includes(t))) return w;
  }
  return null;
}

/** PJF's own notes for this day (imported on this device), collapsed under the title. */
function pjfDayNotesHtml(program, week, day, dayData) {
  if (!week) return '';
  const notes = dayNotesFor(program.program_name || program.name || '', week, dayData.exercises.map(e => e.name), day);
  if (!notes.length) return '';
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // PJF writes "-Do this -Then that"; give each point its own line.
  const lines = notes.flatMap(n => n.split(/\s(?=-[A-Z])/).map(t => t.replace(/^-/, '').trim())).filter(Boolean);
  return `
    <details class="pjf-day-notes" style="margin:10px 0;padding:8px 12px;border-radius:10px;
      background:rgba(56,189,248,0.07);border:1px solid rgba(56,189,248,0.2)">
      <summary style="cursor:pointer;font-size:13px;font-weight:700;letter-spacing:0.04em;color:#7dd3fc">PJF NOTES FOR TODAY</summary>
      ${lines.map(l => `<p style="font-size:13px;color:#cbd5e1;line-height:1.45;margin:8px 0 0">${esc(l)}</p>`).join('')}
    </details>`;
}

/** Day notes, a follow-along video and the safety line, for plans that author them per day. */
function dayInfoHtml(program, dayData) {
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const notes = dayData.notes || [];
  const v = dayData.video;
  if (!notes.length && !v && !program.safety && !dayData.progress_check && !program.guide) return '';
  const video = !v ? '' : ytVideoId(v.url)
    ? `<button class="btn secondary" data-follow-along style="margin-top:10px">▶ Follow along: ${esc(v.title)}</button>`
    : `<a class="btn secondary" href="${esc(v.url)}" target="_blank" rel="noopener" style="margin-top:10px;display:block;text-align:center;text-decoration:none">▶ Follow along: ${esc(v.title)} ↗</a>`;
  return `
    <div class="day-info" style="margin:10px 0;padding:10px 12px;border-radius:10px;
      background:rgba(244,114,182,0.07);border:1px solid rgba(244,114,182,0.22)">
      ${notes.map(n => `<p style="font-size:13px;line-height:1.45;margin:0 0 6px">${esc(n)}</p>`).join('')}
      ${v?.note ? `<p class="muted" style="font-size:13px;margin:0">${esc(v.note)}</p>` : ''}
      ${video}
      ${dayData.progress_check ? `<button class="btn secondary" data-progress-check style="margin-top:8px">📏 ${esc(dayData.progress_check)}</button>` : ''}
      ${program.guide?.length ? `<details style="margin-top:8px"><summary class="muted" style="font-size:13px;cursor:pointer">Habits & reminders</summary>
        ${program.guide.map(g => `<div style="font-size:13px;font-weight:600;margin:8px 0 2px">${esc(g.title)}</div>
          <ul class="muted" style="margin:0;padding-left:18px;font-size:13px;line-height:1.45">${g.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')}
      </details>` : ''}
      ${program.safety ? `<details style="margin-top:8px"><summary class="muted" style="font-size:13px;cursor:pointer">Safety</summary>
        <p class="muted" style="font-size:13px;line-height:1.45;margin:6px 0 0">${esc(program.safety)}</p></details>` : ''}
    </div>`;
}

/**
 * The warm-up as its own section, laid out like the workout's exercises: a section heading,
 * then one card per move with its target, ▶ Video and a check-off (no weights to log).
 */
// Hip warm-up check-offs for today (hip_logs), shared with the Hip tab.
let _homeKit = null;   // v219: the user's home equipment (Plans → Generate); swap lists show what it covers unless it's a gym day
let _hipDone = {};
let _reopenEx = null;   // the row to reopen after a swap made from an exercise's own screen
let _reopenWu = null;   // a warm-up swap's original name: reopen that step after the redraw
let _wuTag = '';        // which workout the warm-up ticks belong to (program:week:day:index)
let _wuShared = true;   // the day's first workout: ticks from the Hip tab count too
/** The hip plan's warm-up as workout warm-up rows ("3 × 30 s per side" → 3 sets of 30 s each side). */
function hipWarmupRows() {
  const sec = HIP_SECTIONS.find(x => x.id === 'warmup');
  return (sec?.exercises || []).map(e => {
    const s = String(e.sets || '');
    const hold = /^(\d+)\s*×\s*(\d+)\s*s/.exec(s);
    const mins = /(\d+)(?:–\d+)?\s*min/.exec(s);
    const reps = /^(\d+)\s*reps?/.exec(s);
    return hold ? { name: e.name, hip_id: e.id, sets: +hold[1], time: `${hold[2]}s`, notes: /side/.test(s) ? 'Each side.' : null }
      : mins ? { name: e.name, hip_id: e.id, time: `${mins[1]}:00`, notes: `${s}, easy pace.` }
      : { name: e.name, hip_id: e.id, reps: reps ? reps[1] : s, notes: null };
  });
}

function _warmupBlockHtml(warmup, exMap) {
  const key = (n) => `wu:${today()}:${_wuTag}:${n}`;
  const done = (n, hipId) => { if (hipId && _hipDone[hipId]) return true; try { return sessionStorage.getItem(key(n)) === '1'; } catch { return false; } };
  const cards = warmup.exercises.map((ex, k) => {
    const lookup = exMap[ex.name.toLowerCase()];
    const _wYtId = ytVideoId(lookup?.video_url);
    const _wLocal = playable(localFor(ex.name));
    const _wNameEsc = ex.name.replace(/"/g, '&quot;');
    const _attr = (v) => String(v ?? '').replace(/"/g, '&quot;');
    const target = [ex.sets ? `${ex.sets} ×` : '', ex.reps || ex.time || ''].join(' ').trim();
    const videoHtml = _wYtId || _wLocal
      ? `<button class="video-link has-video" data-ytid="${_wYtId || ''}" data-ytname="${_wNameEsc}"
          data-target="${_attr(target)}" data-notes="${_attr(ex.notes)}">▶ Video</button>`
      : lookup?.video_url
        ? `<a class="video-link has-video" href="${lookup.video_url}" target="_blank">▶ Video</a>`
        : `<a class="video-link" href="https://www.youtube.com/results?search_query=${encodeURIComponent(ex.name)}" target="_blank">🔍 Find</a>`;
    const secs = !ex.reps && parseSecs(ex.time);
    const where = _wuShared && !done(ex.name, ex.hip_id) && doneElsewhere(ex.name, _elsewhere, _sessionId);
    const isDone = done(ex.name, ex.hip_id) || !!where;
    return `
      <div class="exercise warmup-ex${isDone ? ' done' : ''}" data-k="${k}" style="padding:12px 14px;cursor:pointer">
        <div class="exercise-header" style="align-items:center">
          <div style="flex:1;min-width:0">
            <div class="exercise-name" style="font-size:16px">${ex.name}</div>
            ${lookup?.pattern ? `<div style="font-size:13px;color:var(--fg-dim);margin-top:1px;text-transform:capitalize">${tagLine(lookup)}</div>` : ''}
            ${target ? `<div class="exercise-target">${target}</div>` : ''}
            ${ex.notes ? `<div class="muted" style="font-size:13px;margin-top:2px">${ex.notes}</div>` : ''}
            ${where ? `<div style="font-size:13px;margin-top:2px;color:var(--accent)">✓ Done today in ${esc(where.label)}</div>` : ''}
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            ${secs ? `<button class="video-link hold-timer" data-secs="${secs}" data-sides="${sidesOf(ex) || ''}">▶ ${fmtSecs(secs)}${sidesOf(ex) ? ' ×2' : ''}</button>` : ''}
            ${videoHtml}
            <button class="check warmup-check" data-wu="${_wNameEsc}"${(ex.hip_id || ex.covers_hip?.length) ? ` data-hip="${[ex.hip_id, ...(ex.covers_hip || [])].filter(Boolean).join(',')}"` : ''} aria-label="Done">${isDone ? '✓' : '○'}</button>
          </div>
        </div>
      </div>`;
  }).join('');
  return `
    <div class="warmup-section">
      <div class="group-label" style="display:flex;justify-content:space-between"><span>🔥 ${warmup.name}</span><span>${warmup.exercises.length} moves</span></div>
      ${cards}
      ${warmup.note ? `<div class="muted" style="font-size:13px;margin:-2px 0 8px">${warmup.note}</div>` : ''}
    </div>`;
}

/** Equipment filters in the picker: true if the exercise needs only what the filter allows. */
const EQ_FILTERS = {
  Bodyweight: (eq) => eq.every(q => ['bodyweight', 'bench', 'box', 'pullup_bar'].includes(q)),
  Dumbbell: (eq) => eq.includes('dumbbell') || eq.includes('kettlebell'),
  Barbell: (eq) => eq.some(q => ['barbell', 'trap_bar', 'landmine', 'smith'].includes(q)),
  Band: (eq) => eq.includes('band') || eq.includes('mini_band'),
  'Cable & machine': (eq) => eq.some(q => ['cable', 'machine', 'suspension'].includes(q)),
};

async function pickExerciseFromLibrary(allExercises, { filterMuscle = null, title = 'Pick exercise' } = {}) {
  return new Promise(resolve => {
    openSheet((sheet, close) => {
      const muscleLabel = filterMuscle ? filterMuscle.replace(/_/g, ' ') : null;
      sheet.innerHTML = `
        <h2>${title}</h2>
        ${muscleLabel ? `<div class="muted" style="margin-bottom:8px">Showing ${muscleLabel} exercises first</div>` : ''}
        <div class="search-bar"><input type="text" id="ex-search" placeholder="Search exercises…" autocomplete="off"></div>
        ${[['m', 'Muscle', MUSCLE_GROUPS], ['t', 'Type', TYPE_GROUPS], ['q', 'Equipment', EQ_FILTERS]].map(([k, label, groups]) => `
          <div class="ex-filter" data-group="${k}" style="display:flex;gap:5px;overflow-x:auto;margin:6px 0;padding-bottom:2px">
            <span class="muted" style="font-size:13px;align-self:center;flex-shrink:0;width:62px">${label}</span>
            ${Object.keys(groups).map(g => `<button class="pill" data-val="${g}" style="flex-shrink:0;cursor:pointer;font-size:13px">${g}</button>`).join('')}
          </div>`).join('')}
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;margin:2px 0 8px"><input type="checkbox" id="ex-video" checked style="width:auto"> With video only</label>
        <div id="ex-list"></div>
      `;
      const pick = { m: null, t: null, q: null };
      sheet.querySelectorAll('.ex-filter button').forEach(b => b.onclick = () => {
        const k = b.parentElement.dataset.group;
        pick[k] = pick[k] === b.dataset.val ? null : b.dataset.val;
        b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('accent', x.dataset.val === pick[k]));
        render();
      });
      sheet.querySelector('#ex-video').onchange = () => render();
      const $list = sheet.querySelector('#ex-list');
      const $search = sheet.querySelector('#ex-search');
      const sorted = [...allExercises].sort((a, b) => {
        // When filtering by muscle, put matching primary muscle first
        if (filterMuscle) {
          const aMatch = a.primary_muscle === filterMuscle ? 0 : (a.muscles || []).includes(filterMuscle) ? 1 : 2;
          const bMatch = b.primary_muscle === filterMuscle ? 0 : (b.muscles || []).includes(filterMuscle) ? 1 : 2;
          if (aMatch !== bMatch) return aMatch - bMatch;
        }
        return a.name.localeCompare(b.name);
      });
      function render() {
        const q = $search.value.trim().toLowerCase();
        const videoOnly = sheet.querySelector('#ex-video').checked;
        const pool = sorted.filter(e =>
          (!pick.m || MUSCLE_GROUPS[pick.m].includes(e.primary_muscle)) &&
          (!pick.t || TYPE_GROUPS[pick.t].includes(e.pattern)) &&
          (!pick.q || EQ_FILTERS[pick.q](e.equipment || [])) &&
          (!videoOnly || hasVideo(e)));
        const filtered = (q ? pool.filter(e =>
          e.name.toLowerCase().includes(q) ||
          (e.aliases || []).some(a => a.toLowerCase().includes(q)) ||
          (e.credit || '').toLowerCase().includes(q) ||            // the coach: "knees over toes"
          (q === 'atg' && (e.sources || []).includes('atg')) ||
          (e.primary_muscle || '').includes(q) ||
          (e.category || '').toLowerCase().includes(q) ||
          (e.pattern || '').includes(q) ||
          (e.equipment || []).some(x => x.includes(q))
        ) : pool).slice(0, 80);
        $list.innerHTML = filtered.map(e => {
          const isMatch = filterMuscle && e.primary_muscle === filterMuscle;
          const muscle = e.pattern ? tagLine(e) : e.primary_muscle ? e.primary_muscle.replace(/_/g, ' ') : (e.category || null);
          return `
            <div class="list-item" data-name="${e.name.replace(/"/g, '&quot;')}">
              <div style="flex:1">
                <div class="list-item-title">${e.name}</div>
                <div class="list-item-meta" style="text-transform:capitalize">${muscle || ''}${hasVideo(e) ? ' · ▶' : ''}</div>
              </div>
              ${isMatch ? '<span class="pill accent" style="font-size:12px">same</span>' : ''}
            </div>
          `;
        }).join('');
        $list.querySelectorAll('.list-item').forEach(item => {
          item.onclick = () => {
            const ex = sorted.find(x => x.name === item.dataset.name);
            close();
            resolve(ex);
          };
        });
      }
      $search.oninput = render;
      render();
      setTimeout(() => $search.focus(), 100);
      sheet.parentElement.addEventListener('click', e => {
        if (e.target === sheet.parentElement) { close(); resolve(null); }
      });
    });
  });
}

/**
 * Swap key for a program day. Week-based programs key on the day number alone so a
 * saved swap holds every week ("every time on this day"), not just the week it was made.
 */
function _sessionDayKey(session) {
  if (session.day_index != null) return `di${session.day_index}`;
  if (session.day != null) return `d${session.day}`;
  return null;
}

function _applySwaps(exercises, programId, dayKey, allSwaps, { week, day } = {}) {
  const forProgram = allSwaps?.[programId] || {};
  // Swaps saved before v58 were per week (wk{w}_d{d}); they still apply to that week.
  const daySwaps = { ...(forProgram[`wk${week}_d${day}`] || {}), ...(forProgram[dayKey] || {}) };
  if (!Object.keys(daySwaps).length) return exercises;
  return exercises.map(ex => {
    const newName = daySwaps[ex.orig_name || ex.name];
    return newName ? { ...ex, name: newName, swapped: true } : ex;
  });
}

async function _saveSwap(programId, dayKey, originalName, newName) {
  const swaps = (await pref('swaps')) || {};
  if (!swaps[programId]) swaps[programId] = {};
  if (!swaps[programId][dayKey]) swaps[programId][dayKey] = {};
  swaps[programId][dayKey][originalName] = newName;
  await pref('swaps', swaps);
}

function _offerPermanentSwap(originalName, newName, session, saveKey = originalName) {
  const dayKey = _sessionDayKey(session);
  if (!session.program_id || !dayKey) {
    renderWorkout(document.getElementById('app'));
    return;
  }
  openSheet((s, closeOffer, hooks) => {
    // However the prompt closes (buttons, backdrop, back gesture), redraw the swapped card.
    hooks.onClose = () => renderWorkout(document.getElementById('app'));
    s.innerHTML = `
      <div style="margin-bottom:16px">
        <div style="font-weight:600;font-size:15px">Save this swap?</div>
        <div class="muted" style="margin-top:6px;font-size:13px">Use <b>${newName}</b> instead of <b>${originalName}</b> every time on this day?</div>
      </div>
      <div class="btn-row">
        <button class="btn" id="swap-yes">Save for this day</button>
        <button class="btn ghost" id="swap-no">Just today</button>
      </div>
    `;
    s.querySelector('#swap-yes').onclick = async () => {
      await _saveSwap(session.program_id, dayKey, saveKey, newName);
      closeOffer();
      toast('Swap saved');
    };
    s.querySelector('#swap-no').onclick = () => {
      closeOffer();
    };
  });
}

/** Swap list: each move once (in the first section that has it), and the first 3 of a section until "more" is tapped. */
function tidySwapList(root, keyOf, show = 3) {
  const seen = new Set();
  root.querySelectorAll('.list-item[data-name]').forEach(el => {
    const k = keyOf(el.dataset.name);
    if (seen.has(k)) el.remove(); else seen.add(k);
  });
  const kids = [...root.children];
  const isLabel = (el) => el.classList.contains('group-label'), isSub = (el) => el.classList.contains('list-item-meta');
  kids.forEach((el, n) => {
    if (!isLabel(el) && !isSub(el)) return;
    const end = kids.findIndex((x, j) => j > n && (isLabel(x) || (isSub(el) && isSub(x)) || x.classList.contains('muted')));
    const items = kids.slice(n + 1, end < 0 ? undefined : end).filter(x => x.matches('.list-item[data-name]'));
    if (!items.length) { el.remove(); return; }
    // A label with Harder / Easier under it: those two do the folding.
    if (isLabel(el) && isSub(kids[n + 1] || el)) return;
    const extra = items.slice(show);
    if (extra.length < 2) return;
    extra.forEach(x => { x.style.display = 'none'; });
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'btn ghost swap-more';
    more.style.cssText = 'margin-bottom:8px;font-size:14px;padding:10px';
    more.textContent = `Show ${extra.length} more`;
    more.onclick = () => { extra.forEach(x => { x.style.display = ''; }); more.remove(); };
    items[items.length - 1].after(more);
  });
}

function openExerciseMenu(session, i, allExercises, exMap, { swapNow = false, fromStep = false } = {}) {
  const ex = session.exercises[i];
  const lookup = exMap[ex.name.toLowerCase()];
  const primaryMuscle = lookup?.primary_muscle || null;
  const muscleLabel = primaryMuscle ? primaryMuscle.replace(/_/g, ' ') : null;
  const bwsAlts = lookup?.bws_alternates || [];
  // The plan's own alternatives for this slot (plus the original, once swapped away from it).
  const rowVideo = !ex.swapped && ex.video_url && !STALE_VIDEO.test(ex.video_url) ? ex.video_url : null;
  const clipVideo = rowVideo || hasVideo(lookup) ? { url: rowVideo || lookup?.video_url || null, row: !!rowVideo } : null;
  const planAlts = [...new Set([...(ex.swapped && ex.orig_name ? [ex.orig_name] : []), ...(ex.alternates || [])])]
    .filter(n => n !== ex.name && exMap[n.toLowerCase()]);
  openSheet((sheet, close) => {
    // 🔄 on the workout screen: straight to the swap list.
    if (swapNow) setTimeout(() => sheet.querySelector('#swap-all')?.click(), 0);
    sheet.innerHTML = `
      <h2>${ex.name}</h2>
      <div class="muted" style="margin-bottom:14px">${formatTarget(ex)}${muscleLabel ? ' · ' + muscleLabel : ''}</div>

      <button class="btn" id="swap-all" style="margin-bottom:8px">🔄 Swap exercise</button>
      <div class="btn-row" style="margin-bottom:8px">
        <button class="btn secondary" id="add-set">+ Set</button>
        <button class="btn secondary" id="rm-set">− Set</button>
      </div>
      <div class="btn-row" style="margin-bottom:8px">
        <button class="btn ghost" id="ex-note">📝 ${ex.user_note ? 'Edit note' : 'Add note'}</button>
      </div>
      <button class="btn ghost" id="ex-fav" style="margin-bottom:8px">${isFav(ex.name) ? '♥ Favourite (tap to remove)' : '♡ Favourite'}</button>
      ${loadedLift(lookup) ? '<button class="btn ghost" id="ex-plates" style="margin-bottom:8px">🏋 Plates & warm-up sets</button>' : ''}
      <button class="btn ghost" id="progression" style="margin-bottom:8px">📈 Progression chart</button>
      <button class="btn ghost" id="edit-target" style="margin-bottom:8px">Edit target reps/sets</button>
      ${clipVideo ? '<button class="btn ghost" id="clip-video" style="margin-bottom:8px">✂ Clip video</button>' : ''}
      <button class="btn danger" id="remove" style="margin-top:6px">🗑 Remove exercise</button>
    `;

    sheet.querySelector('#progression').onclick = () => {
      close(false);
      openProgressionChart(ex.name);
    };
    sheet.querySelector('#ex-plates')?.addEventListener('click', () => { close(false); openPlates(ex, lookup); });
    sheet.querySelector('#ex-fav').onclick = async () => {
      const on = await toggleFav(ex.name);
      close();
      toast(on ? 'Favourite: new plans pick it first' : 'Removed from favourites', 1800);
      renderWorkout(document.getElementById('app'), { keepRest: true });
    };
    // A note stays with this exercise and shows next time it comes up ("Last note: …").
    sheet.querySelector('#ex-note').onclick = () => {
      close(false);
      openSheet((s2, close2) => {
        s2.innerHTML = `<h2>Note · ${ex.name}</h2>
          <textarea id="n-text" rows="3" placeholder="e.g. hip pinched at depth, use the blue band, seat on 4" style="width:100%">${(ex.user_note || '').replace(/</g, '&lt;')}</textarea>
          <div class="btn-row" style="margin-top:12px"><button class="btn" id="n-save">Save</button><button class="btn ghost" id="n-cancel">Cancel</button></div>`;
        s2.querySelector('#n-cancel').onclick = close2;
        s2.querySelector('#n-save').onclick = async () => {
          ex.user_note = s2.querySelector('#n-text').value.trim() || undefined;
          await saveSession(session); close2(); renderWorkout(document.getElementById('app'), { keepRest: true });
        };
      });
    };
    // Demo shows other moves too: play only this one's part (a one-off, so it lives here).
    sheet.querySelector('#clip-video')?.addEventListener('click', () => {
      close(false);
      openExerciseDetail({ name: ex.name, video_url: clipVideo.url, rowVideo: clipVideo.row, sets: formatTarget(ex) }, { startClip: true });
    });

    sheet.querySelector('#swap-all').onclick = () => {
      close(false);
      openSheet((s2, close2) => {
        // Same movement pattern first, then same main muscle (data/exercise_tags.json).
        // At home, the lists show what your equipment covers; gym-only moves come back on a gym day (🏋 toggle).
        const fits = (e) => !!session.gym_day || !_homeKit || (e?.equipment || ['bodyweight']).every(q => _homeKit.has(q));
        const similarAll = lookup?.pattern
          ? rankSimilar(lookup, allExercises)
          : primaryMuscle ? allExercises.filter(e => e.primary_muscle === primaryMuscle && e.name !== ex.name) : [];
        const similarExercises = similarAll.filter(fits);
        const bwsFit = bwsAlts.filter(n => fits(exMap[n.toLowerCase()]));
        // PJF's own alternates (v220): shown with BWS's, same kit filter.
        const pjfAll = (localFor(ex.name)?.alts || []).filter(n => n !== ex.name && exMap[n.toLowerCase()] && !bwsAlts.includes(n));
        const pjfFit = pjfAll.filter(n => fits(exMap[n.toLowerCase()]));
        const planFit = planAlts.filter(n => n === ex.orig_name || fits(exMap[n.toLowerCase()]));
        const hiddenGym = (bwsAlts.length - bwsFit.length) + (pjfAll.length - pjfFit.length) + (planAlts.length - planFit.length)
          + (similarAll.length - similarExercises.length);
        const planSection = planFit.length ? `
          <div class="group-label" style="margin:0 0 6px">Plan alternatives</div>
          ${planFit.map(name => {
            const alt = exMap[name.toLowerCase()];
            return `<div class="list-item" data-name="${name.replace(/"/g, '&quot;')}" style="cursor:pointer">
              <div style="flex:1">
                <div class="list-item-title">${name}${name === ex.orig_name ? ' <span class="pill" style="font-size:12px">original</span>' : ''}</div>
                <div class="list-item-meta" style="text-transform:capitalize">${alt?.pattern ? tagLine(alt) : (alt?.primary_muscle || '').replace(/_/g, ' ')}${hasVideo(alt) ? ' · ▶' : ''}</div>
              </div>
            </div>`;
          }).join('')}` : '';
        const bwsSection = bwsFit.length ? `
          <div class="group-label" style="margin:0 0 6px">BWS alternates</div>
          ${bwsFit.map(name => {
            const alt = exMap[name.toLowerCase()];
            const muscle = alt?.primary_muscle?.replace(/_/g, ' ') || '';
            return `<div class="list-item" data-name="${name.replace(/"/g, '&quot;')}" style="cursor:pointer">
              <div style="flex:1">
                <div class="list-item-title">${name}</div>
                <div class="list-item-meta">${muscle}${alt?.video_url ? ' · ▶' : ''}</div>
              </div>
            </div>`;
          }).join('')}` : '';
        const pjfSection = pjfFit.length ? `
          <div class="group-label" style="margin:12px 0 6px">PJF alternates</div>
          ${pjfFit.map(name => {
            const alt = exMap[name.toLowerCase()];
            return `<div class="list-item" data-name="${name.replace(/"/g, '&quot;')}" style="cursor:pointer">
              <div style="flex:1">
                <div class="list-item-title">${name}</div>
                <div class="list-item-meta" style="text-transform:capitalize">${alt?.pattern ? tagLine(alt) : ''}${hasVideo(alt) ? ' · ▶' : ''}</div>
              </div>
            </div>`;
          }).join('')}` : '';
        const similarSection = similarExercises.length ? `
          <div class="group-label" style="margin:12px 0 6px">${lookup?.pattern ? 'Similar movement' : (muscleLabel || 'Similar')}</div>
          ${[...similarExercises].sort((a, b) => isFav(b.name) - isFav(a.name)).slice(0, 12).map(e =>
            `<div class="list-item" data-name="${e.name.replace(/"/g, '&quot;')}" style="cursor:pointer">
              <div style="flex:1">
                <div class="list-item-title">${isFav(e.name) ? '<span style="color:#f472b6">♥</span> ' : ''}${e.name}</div>
                <div class="list-item-meta" style="text-transform:capitalize">${e.pattern ? tagLine(e) : (e.primary_muscle?.replace(/_/g, ' ') || '')}${e.level ? ` · ${LEVEL_LABEL[e.level]}` : ''}${hasVideo(e) ? ' · ▶' : ''}</div>
              </div>
            </div>`
          ).join('')}` : '';
        // Moves that progress by variation (Griffith's way) offer the same movement one level easier / harder.
        const lv = (e) => (e?.level ? ` · ${LEVEL_LABEL[e.level]}` : '');
        const nb0 = progressesBy(lookup) === 'variation' ? levelNeighbors(lookup, allExercises) : { easier: [], harder: [] };
        const nb = { easier: nb0.easier.filter(fits), harder: nb0.harder.filter(fits) };
        const stepRow = (e) => `<div class="list-item" data-name="${e.name.replace(/"/g, '&quot;')}" style="cursor:pointer">
              <div style="flex:1">
                <div class="list-item-title">${e.name}</div>
                <div class="list-item-meta" style="text-transform:capitalize">${tagLine(e)}${lv(e)}${hasVideo(e) ? ' · ▶' : ''}</div>
              </div>
            </div>`;
        const levelSection = (nb.harder.length || nb.easier.length) ? `
          <div class="group-label" style="margin:0 0 6px">This move is ${LEVEL_LABEL[lookup.level || 2]} · progress with a harder version</div>
          ${nb.harder.length ? `<div class="list-item-meta" style="margin:4px 0">Harder</div>${nb.harder.map(stepRow).join('')}` : ''}
          ${nb.easier.length ? `<div class="list-item-meta" style="margin:8px 0 4px">Easier</div>${nb.easier.map(stepRow).join('')}` : ''}` : '';
        s2.innerHTML = `
          <h2>Swap: ${ex.name}</h2>
          <input type="text" id="ex-filter" placeholder="Search all exercises…" autocomplete="off">
          <div id="ex-filter-results" style="margin:8px 0 14px"></div>
          ${planSection}
          ${levelSection}
          ${bwsSection}
          ${pjfSection}
          ${similarSection}
          ${hiddenGym ? `<div class="muted" style="font-size:13px;margin:8px 0">${hiddenGym} gym-only option${hiddenGym === 1 ? '' : 's'} hidden at home: tap "🏋 Going to the gym today?" to see them.</div>` : ''}
        `;
        tidySwapList(s2, (n) => exMap[n.toLowerCase()]?.id || n.toLowerCase());
        const doSwap = async (name) => {
          // Key saved swaps on the program's own name, so re-swapping a swap still sticks.
          const originalName = ex.orig_name || ex.name;
          let at = i;
          if ((ex.sets || []).some(st => st?.done)) {
            // Logged sets belong to the old movement: keep it, and the swap after it takes over the sets that
            // are left. Each row marks the other's sets as skipped, so superset rounds stay lined up.
            const n = Math.max(parseInt(ex.target_sets) || 3, ex.sets.length);
            const wasDone = Array.from({ length: n }, (_, k) => !!ex.sets[k]?.done);
            const all = wasDone.every(Boolean);   // swapped after the last set: a full extra move
            const row = { ...ex, orig_name: originalName, swapped: true, user_note: undefined,
              sets: all ? [] : wasDone.map(d => (d ? { skipped: true } : {})) };
            delete row.hurt_from;
            renameMove(row, name);
            delete row.hurt_from;   // the old row is still there and keeps its own flag
            skipRest(ex);
            session.exercises.splice(i + 1, 0, row);
            at = i + 1;
            document.getElementById('undo-toast')?.remove();   // its Undo points at rows that just moved
            if (_rest && _rest.i > i) { _rest.i++; saveRest(); }
          } else {
            ex.orig_name = originalName;
            renameMove(ex, name);
            ex.swapped = true;
            ex.sets = [];
          }
          if (fromStep) _reopenEx = at;
          await saveSession(session);
          // The save-this-swap prompt opens straight after — close without syncing history,
          // or the back-navigation dismisses that prompt the moment it appears.
          close2(!(session.program_id && _sessionDayKey(session)));
          _offerPermanentSwap(originalName, name, session);
        };
        s2.querySelectorAll('.list-item[data-name]').forEach(item => {
          item.onclick = () => doSwap(item.dataset.name);
        });
        const $filter = s2.querySelector('#ex-filter');
        const $filterResults = s2.querySelector('#ex-filter-results');
        $filter.oninput = () => {
          const q = $filter.value.trim().toLowerCase();
          if (!q) { $filterResults.innerHTML = ''; return; }
          const hits = allExercises.filter(e => e.name.toLowerCase().includes(q)).slice(0, 10);
          $filterResults.innerHTML = hits.map(e =>
            `<div class="list-item" data-name="${e.name.replace(/"/g, '&quot;')}" style="cursor:pointer">
              <div class="list-item-title">${e.name}</div>
            </div>`
          ).join('');
          $filterResults.querySelectorAll('.list-item').forEach(item => {
            item.onclick = () => doSwap(item.dataset.name);
          });
        };
      });
    };

    sheet.querySelector('#add-set').onclick = async () => {
      ex.target_sets = (parseInt(ex.target_sets) || ex.sets.length) + 1;
      await saveSession(session);
      close();
      renderWorkout(document.getElementById('app'));
    };

    sheet.querySelector('#rm-set').onclick = async () => {
      if (parseInt(ex.target_sets) > 1) {
        ex.target_sets = parseInt(ex.target_sets) - 1;
        if (ex.sets.length > ex.target_sets) ex.sets.length = ex.target_sets;
      }
      await saveSession(session);
      close();
      renderWorkout(document.getElementById('app'));
    };

    sheet.querySelector('#edit-target').onclick = () => {
      openSheet((s2, close2) => {
        s2.innerHTML = `
          <h2>Edit target</h2>
          <label>Reps / rep range</label>
          <input type="text" id="t-reps" value="${ex.target_reps || ''}" placeholder="e.g. 8-12">
          <label>Sets</label>
          <input type="number" id="t-sets" inputmode="numeric" value="${parseInt(ex.target_sets) || 3}" min="1">
          <div class="btn-row" style="margin-top:14px">
            <button class="btn" id="t-save">Save</button>
            <button class="btn ghost" id="t-cancel">Cancel</button>
          </div>
        `;
        s2.querySelector('#t-cancel').onclick = close2;
        s2.querySelector('#t-save').onclick = async () => {
          const newReps = s2.querySelector('#t-reps').value.trim();
          const newSets = parseInt(s2.querySelector('#t-sets').value);
          if (newReps) ex.target_reps = newReps;
          if (newSets > 0) ex.target_sets = newSets;
          await saveSession(session);
          close2();
          close();
          renderWorkout(document.getElementById('app'));
        };
        setTimeout(() => s2.querySelector('#t-reps').focus(), 100);
      });
    };

    sheet.querySelector('#remove').onclick = () => {
      openSheet((s2, close2) => {
        s2.innerHTML = `
          <h2>Remove exercise?</h2>
          <div class="muted" style="margin-bottom:14px">${ex.name} and all its logged sets will be removed from this session.</div>
          <div class="btn-row">
            <button class="btn danger" id="confirm-rm">Remove</button>
            <button class="btn ghost" id="cancel-rm">Cancel</button>
          </div>
        `;
        s2.querySelector('#cancel-rm').onclick = close2;
        s2.querySelector('#confirm-rm').onclick = async () => {
          session.exercises.splice(i, 1);
          await saveSession(session);
          close2();
          close();
          renderWorkout(document.getElementById('app'));
        };
      });
    };
  });
}

function weekKey(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  const thu = new Date(d);
  thu.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 3);
  const jan4 = new Date(thu.getFullYear(), 0, 4);
  const wn = 1 + Math.round((thu - jan4) / 604800000);
  return `${thu.getFullYear()}-W${String(wn).padStart(2, '0')}`;
}

function weekLabel(wk) {
  const [yr, wp] = wk.split('-W');
  return `Wk ${parseInt(wp)}, ${yr}`;
}

function progressionSparkline(points) {
  if (points.length < 2) return '';
  const w = 320, h = 72, pad = 6;
  const vals = points.map(p => p.e1rm);
  const min = Math.min(...vals), max = Math.max(...vals);
  const range = max - min || 1;
  const xs = (i) => pad + (i / (points.length - 1)) * (w - pad * 2);
  const ys = (v) => h - pad - ((v - min) / range) * (h - pad * 2);
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xs(i).toFixed(1)} ${ys(p.e1rm).toFixed(1)}`).join(' ');
  const dots = points.map((p, i) => `<circle cx="${xs(i).toFixed(1)}" cy="${ys(p.e1rm).toFixed(1)}" r="3" fill="#4ade80"/>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;margin-top:4px">
    <path d="${path}" fill="none" stroke="#4ade80" stroke-width="2"/>
    ${dots}
  </svg>`;
}

export async function openProgressionChart(exName) {
  const all = await getAll('sessions');
  const weekBests = {};
  for (const s of all) {
    if (s.skipped || !s.date) continue;   // ticked sets count even if Finish was never tapped
    for (const ex of (s.exercises || [])) {
      if (ex.name !== exName) continue;
      for (const set of (ex.sets || [])) {
        if (!set?.done || !set?.weight || !set?.reps) continue;   // typed but never ticked doesn't count
        const e = rpeE1RM(set.weight, set.reps, set.rpe);
        if (e <= 0) continue;
        const wk = weekKey(s.date);
        if (e > (weekBests[wk] ?? 0)) weekBests[wk] = e;
      }
    }
  }
  const sortedKeys = Object.keys(weekBests).sort().slice(-16);

  openSheet((sheet, close) => {
    if (!sortedKeys.length) {
      sheet.innerHTML = `
        <h2>${exName}</h2>
        <div class="muted" style="margin-top:8px">No logged sets yet — check back after your first session.</div>
      `;
      return;
    }

    const points = sortedKeys.map(wk => ({ wk, e1rm: weekBests[wk] }));
    const allTime = Math.max(...points.map(p => p.e1rm));
    const latest = points[points.length - 1].e1rm;
    const change = latest - points[0].e1rm;

    sheet.innerHTML = `
      <h2>${exName}</h2>
      <div class="muted" style="margin-bottom:12px">e1RM · last ${points.length} week${points.length !== 1 ? 's' : ''}</div>

      <div class="card-row" style="margin-bottom:4px">
        <div>
          <div class="muted" style="font-size:13px">All-time best</div>
          <div style="font-size:22px;font-weight:700">${allTime} lb</div>
        </div>
        <div>
          <div class="muted" style="font-size:13px">Change</div>
          <div style="font-size:22px;font-weight:700;color:${change >= 0 ? 'var(--accent)' : 'var(--warn)'}">${change >= 0 ? '+' : ''}${change} lb</div>
        </div>
        <div>
          <div class="muted" style="font-size:13px">Latest</div>
          <div style="font-size:22px;font-weight:700">${latest} lb</div>
        </div>
      </div>

      ${progressionSparkline(points)}

      <div style="margin-top:16px">
        <div class="group-label" style="margin-bottom:6px">Weekly bests</div>
        ${points.slice().reverse().map(p => `
          <div class="list-item" style="cursor:default">
            <div style="flex:1;font-size:14px">${weekLabel(p.wk)}</div>
            <div style="font-size:14px;font-weight:600;color:${p.e1rm === allTime ? 'var(--accent)' : 'var(--fg)'}">${p.e1rm} lb${p.e1rm === allTime ? ' ★' : ''}</div>
          </div>
        `).join('')}
      </div>
    `;
  });
}

async function buildPrevReference(programId, currentSessionId, todayStr) {
  const all = await getAll('sessions');

  // Ticked sets are history whether or not Finish was tapped: a workout left open still happened, and
  // skipping it told you "41 days since last time" for lifts done three days ago.

  // All-time best e1RM per exercise across every session (all programs)
  const bestE1RM = {};
  for (const s of all) {
    if (s.skipped || s.id === currentSessionId) continue;
    for (const ex of (s.exercises || [])) {
      for (const set of (ex.sets || [])) {
        if (!set?.done || !set.weight || !set.reps) continue;
        const e = rpeE1RM(set.weight, set.reps, set.rpe);
        if (e > (bestE1RM[ex.name] ?? 0)) bestE1RM[ex.name] = e;
      }
    }
  }

  // Most recent same-program sets per exercise (for the "Last: …" reference display)
  const past = all
    .filter(s => s.program_id === programId && s.id !== currentSessionId && s.date < todayStr && !s.skipped)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.id || 0) - (a.id || 0));

  // Every program's sessions, newest first, up to 3 per exercise: what the next-session targets
  // (src/lib/adapt.js) work from. The same lift logged in another plan still counts.
  const history = {};
  const allLogged = all.filter(s => s.id !== currentSessionId && s.date < todayStr && !s.skipped)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.id || 0) - (a.id || 0));
  _notes = {};
  for (const s of allLogged) for (const ex of (s.exercises || [])) if (ex.user_note && !(ex.name in _notes)) _notes[ex.name] = ex.user_note;
  for (const s of allLogged) for (const ex of (s.exercises || [])) {
    const sets = (ex.sets || []).filter(st => st?.done && st.reps);
    if (!sets.length) continue;
    const h = (history[ex.name] ||= []);
    if (h.length < 3 && h[h.length - 1]?.date !== s.date) h.push({ date: s.date, sets });
  }

  const ref = {};
  for (const s of past) {
    for (const ex of (s.exercises || [])) {
      if (ref[ex.name]) continue;
      // Keep set positions so last time's set 2 pre-fills set 2; only sets actually done.
      const sets = (ex.sets || []).map(st => (st?.done && (st.weight || st.reps)) ? st : {});
      if (sets.some(st => st.weight || st.reps)) {
        ref[ex.name] = { sets, date: s.date };
      }
    }
  }
  return { ref, bestE1RM, history, profile: learnProfile(all, { today: todayStr }) };
}

let _history = {};
let _profile = null;
// Moves done today somewhere else (another workout, the hip plan): src/lib/same_move.js.
let _elsewhere = new Map();
let _sessionId = null;
function elsewhereHtml(ex) {
  const credit = (ex.sets || []).find(st => st?.done && st.credit)?.credit;
  if (credit) return `<div style="font-size:13px;margin-top:3px;color:var(--fg-dim)">✓ Counted from ${esc(credit)}</div>`;
  if ((ex.sets || []).some(st => st?.done)) return '';
  const hit = doneElsewhere(ex.name, _elsewhere, _sessionId);
  if (!hit) return '';
  return `<div class="done-elsewhere" style="font-size:13px;margin-top:3px;color:var(--accent)">✓ Done today in ${esc(hit.label)}
    <button type="button" class="pill accent credit-btn" data-where="${esc(hit.label)}" style="cursor:pointer;font-size:13px;padding:3px 8px;margin-left:4px">Mark done</button></div>`;
}
let _notes = {};   // last note written on each exercise
let _clock = null;
let _learned = null;   // coach-program numbers (data/learned_patterns.json), for gym swaps
const _loadLearned = async () => (_learned ||= await fetch('data/learned_patterns.json').then(r => r.json()).catch(() => ({})));
let _tickClock = () => {};
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
/** Next-session target for a lift from its logged history (null for timed work or nothing logged). */
function targetFor(ex, lookup) {
  if (isTimed(ex) || ex.intervals) return null;
  const t = nextTarget({ history: _history[ex.name] || [], target: ex.target_reps, sets: parseInt(ex.target_sets) || 3,
                      equipment: lookup?.equipment || [], today: today(), profile: _profile });
  // No weight yet: a way to pick the first weight (after a swap, from the move it replaced).
  const range = repRange(ex.target_reps);
  const loaded = (lookup?.equipment || []).some(q => ['dumbbell', 'kettlebell', 'barbell', 'cable', 'machine', 'smith', 'trap_bar', 'landmine'].includes(q));
  const past = _history[ex.name] || [];
  // Logged, but never with a weight: a weighted move still needs its first one.
  // Done without a weight last time (forgotten, or on purpose): say what the last logged one was.
  const lastW = past.find(h => working0(h));
  if (range && loaded && lastW && lastW !== past[0]) {
    const when = new Date(lastW.date + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return { weight: null, reps: t?.reps ?? range[0], kind: 'hold', note: `No weight logged last time. On ${when} you used ${working0(lastW)} lb.` };
  }
  if (!range || !loaded || lastW) return t;
  const [lo, hi] = range;
  if (past.length) return { weight: null, reps: lo, kind: 'start', note: `No weight logged yet: pick one you could lift about ${hi + 2} times.` };
  const was = ex.orig_name && working0(_history[ex.orig_name]?.[0]);
  return { weight: null, reps: lo, kind: 'start',
    note: was ? `New move: start lighter than the ${was} lb you used on ${ex.orig_name}, and find a weight you could lift ${hi + 2} times.`
      : `First time: pick a weight you could lift about ${hi + 2} times. It sets your starting point.` };
}
const working0 = (s) => Math.max(0, ...((s?.sets) || []).filter(x => x?.done && x.weight).map(x => +x.weight)) || null;

function formatPrevSets(sets) {
  return sets
    .filter(s => s && (s.weight || s.reps))
    .map(s => [s.weight ? `${s.weight}lb` : null, s.reps ? `×${s.reps}` : null].filter(Boolean).join(''))
    .join('  ');
}

/**
 * The rest timer. Logging a set starts it. With a prescribed rest it counts down with FKH's
 * cues (Rest, a warning at 15 s, 5-4-3-2-1, Begin) and then counts the overtime; without one
 * it counts up. It draws into every `.rest-live` element on screen, so it keeps going on the
 * next exercise's sheet after Next →, and on the card again if the sheet is closed.
 */
let _rest = null;   // { start, target, last, i, key }
let _restKey = null;  // which workout the Lift tab shows
document.addEventListener('visibilitychange', () => { if (!document.hidden && _rest) { _rest.last = null; paintRest(); } });
const REST_STORE = 'fit-rest';   // the running rest survives a reload or the app being closed
let _restEndT = null;
function saveRest() { try { _rest ? localStorage.setItem(REST_STORE, JSON.stringify({ start: _rest.start, target: _rest.target, i: _rest.i, key: _rest.key })) : localStorage.removeItem(REST_STORE); } catch { /* ignore */ } }
/** When rest ends with the app in the background: a notification (the in-app cues need it on screen). */
function scheduleRestEnd() {
  clearTimeout(_restEndT);
  if (!_rest?.target) return;
  const ms = _rest.start + _rest.target * 1000 - Date.now();
  if (ms > 0) _restEndT = setTimeout(() => { if (_rest && !_rest.alerted) { notifyRestOver(); try { navigator.vibrate?.([200, 100, 200]); } catch { /* ignore */ } } }, ms);
}
function stopRestTimer() {
  if (_restInterval) { clearInterval(_restInterval); _restInterval = null; }
  clearTimeout(_restEndT);
  _rest = null;
  saveRest();
  document.querySelectorAll('.rest-timer-line, .rest-live').forEach(el => { el.innerHTML = ''; });
  document.getElementById('rest-float')?.remove();
}

/** −15 s / +15 s: a countdown moves its target; a count-up (no prescribed rest) gets one. */
function adjustRest(delta) {
  if (!_rest) return;
  const elapsed = Math.floor((Date.now() - _rest.start) / 1000);
  _rest.target = Math.max(elapsed + 1, (_rest.target || Math.max(elapsed, 60)) + delta);
  _rest.last = null;
  _rest.alerted = false;
  saveRest(); scheduleRestEnd();
  paintRest();
}
const REST_BTN = 'class="btn ghost" style="width:auto;min-height:36px;padding:6px 12px;font-size:13px;margin-left:6px"';
const restControls = () => `<button type="button" data-rest="-15" ${REST_BTN}>−15</button><button type="button" data-rest="15" ${REST_BTN}>+15</button><button type="button" data-rest="skip" ${REST_BTN}>Skip</button>`;
function wireRestControls(el) {
  el.querySelectorAll('[data-rest]').forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    if (b.dataset.rest === 'skip') stopRestTimer(); else adjustRest(+b.dataset.rest);
  });
}

function paintRest() {
  if (!_rest) return;
  const sec = Math.floor((Date.now() - _rest.start) / 1000);
  let text;
  if (_rest.target) {
    const left = _rest.target - sec;
    if (left !== _rest.last) {
      _rest.last = left;
      if (left === TIMER_REST_WARN_SECS && _rest.target > TIMER_REST_WARN_SECS) timerAlert('warn');
      else if (left >= 1 && left <= TIMER_WARN_SECS) timerAlert('count', left);
      // At zero, or the first paint after it when the phone was locked through it.
      else if (left <= 0 && !_rest.alerted && left > -60) { _rest.alerted = true; timerAlert('begin'); }
    }
    text = left > 0 ? `rest ${fmtSecs(left)}` : `go! · rest +${fmtSecs(-left)}`;
  } else {
    text = `rest ${fmtSecs(sec)}`;
  }
  // Away from the Lift tab (meals, a chart…), the timer keeps going in a pill above the tab bar.
  const away = !/workout/.test(location.hash);
  let $float = document.getElementById('rest-float');
  if (away && !$float) {
    $float = document.createElement('div');
    $float.id = 'rest-float';
    $float.className = 'rest-live rest-float';
    document.body.appendChild($float);
    $float.addEventListener('click', (e) => { if (!e.target.closest('[data-rest]')) location.hash = '#/workout'; });
  } else if (!away && $float) { $float.remove(); }
  document.querySelectorAll('.rest-live').forEach(el => {
    let $t = el.querySelector('.rest-timer-text');
    if (!$t) {
      el.innerHTML = `<span class="rest-timer-text"></span>${restControls()}`;
      wireRestControls(el);
      $t = el.querySelector('.rest-timer-text');
    }
    $t.textContent = el.id === 'rest-float' ? `⏱ ${text}` : text;
    el.classList.toggle('rest-over', !!_rest.target && sec >= _rest.target);
  });
}

function startRestTimer(card, ex) {
  stopRestTimer();
  document.querySelectorAll('.rest-timer-line.rest-live').forEach(el => el.classList.remove('rest-live'));
  card.querySelector('.rest-timer-line')?.classList.add('rest-live');
  _rest = { start: Date.now(), target: parseRestSeconds(ex?.rest), last: null, i: +card.dataset.i, key: _restKey };
  saveRest(); scheduleRestEnd(); askRestNotifications();
  if (_rest.target) timerAlert('rest');
  paintRest();
  _restInterval = setInterval(paintRest, 250);
}

// ── Plates and warm-up sets ──────────────────────────────────────────────────────────────
const BAR_LB = { barbell: 45, smith: 25, trap_bar: 55, landmine: 0 };
const PLATES_LB = [45, 35, 25, 10, 5, 2.5];
const loadedLift = (lookup) => (lookup?.equipment || []).some(q => q in BAR_LB || q === 'dumbbell' || q === 'kettlebell' || q === 'machine' || q === 'cable');
/** Plates per side for a bar weight: [45, 25, 2.5] for 190 on a 45 lb bar. */
function platesFor(total, bar = 45) {
  let side = Math.max(0, (total - bar) / 2);
  const out = [];
  for (const p of PLATES_LB) while (side >= p - 1e-9) { out.push(p); side -= p; }
  return { plates: out, leftover: Math.round(side * 2 * 10) / 10 };
}
/** Ramp to the working weight (BWS/Nippard: lighter sets with fewer reps as load climbs). */
function warmupRamp(work, step = 5, bar = 0) {
  const r = (x) => Math.max(bar, Math.round(x / step) * step);
  const ramp = work >= 135 ? [[0.5, 8], [0.7, 4], [0.85, 2], [0.95, 1]] : work >= 60 ? [[0.5, 8], [0.75, 3], [0.9, 1]] : [[0.6, 8]];
  return ramp.map(([f, reps]) => ({ weight: r(work * f), reps })).filter((x, i, a) => x.weight < work && (!i || x.weight > a[i - 1].weight));
}
function openPlates(ex, lookup) {
  const eq = lookup?.equipment || [];
  const barKey = Object.keys(BAR_LB).find(q => eq.includes(q));
  const bar = barKey ? BAR_LB[barKey] : 0;
  const t = targetFor(ex, lookup);
  const lastW = Math.max(0, ...(_history[ex.name]?.[0]?.sets || []).map(st => +st.weight || 0));
  let work = (ex.sets || []).find(st => st?.weight)?.weight || t?.weight || lastW || (bar ? 135 : 30);
  openSheet((sheet, close) => {
    const paint = () => {
      const step = barKey ? 5 : eq.includes('dumbbell') && work < 15 ? 2.5 : 5;
      const ramp = warmupRamp(work, step, bar);
      const plateStr = (w) => { if (!barKey || !bar) return ''; const { plates, leftover } = platesFor(w, bar);
        return plates.length ? ` · <span class="muted">${plates.join(' + ')} a side${leftover ? ` (+${leftover})` : ''}</span>` : ' · <span class="muted">empty bar</span>'; };
      sheet.innerHTML = `<h2>${esc(ex.name)}</h2>
        <label>Working weight (lb)</label>
        <div style="display:flex;gap:6px;align-items:center"><button class="btn ghost" data-w="-5" style="width:auto">−5</button>
          <input type="number" id="pl-w" inputmode="decimal" value="${work}" style="text-align:center;font-size:18px">
          <button class="btn ghost" data-w="5" style="width:auto">+5</button></div>
        ${barKey && bar ? `<div style="margin:12px 0;font-size:16px"><b>${work} lb</b> on a ${bar} lb ${barKey.replace('_', ' ')}${plateStr(work)}</div>` : '<div style="height:10px"></div>'}
        <div class="group-label">Warm-up sets</div>
        ${ramp.length ? ramp.map(x => `<div class="list-item" style="padding:8px 0"><div style="flex:1">${x.weight} lb × ${x.reps}${plateStr(x.weight)}</div></div>`).join('')
          : '<div class="muted">Light enough to start with a set of 8 at about half.</div>'}
        <div class="muted" style="font-size:13px;margin-top:8px">Short rest between warm-up sets. They don't count as working sets.</div>
        <button class="btn" id="pl-close" style="margin-top:14px">Done</button>`;
      sheet.querySelector('#pl-close').onclick = close;
      sheet.querySelector('#pl-w').onchange = (e) => { work = Math.max(0, +e.target.value || 0); paint(); };
      sheet.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { work = Math.max(0, work + +b.dataset.w); paint(); });
    };
    paint();
  });
}

/** "Set 2 logged · Undo" for a few seconds: a mis-tap shouldn't land in the logs the app learns from. */
let _undoTimer = null;
function showUndo(btn, session, i, setIdx) {
  document.getElementById('undo-toast')?.remove();
  clearTimeout(_undoTimer);
  const el = document.createElement('div');
  el.id = 'undo-toast';
  el.className = 'undo-toast';
  el.innerHTML = `<span>Set ${setIdx + 1} logged</span><button type="button">Undo</button>`;
  document.body.appendChild(el);
  el.querySelector('button').onclick = async () => {
    el.remove();
    if (btn.isConnected && btn.closest('.set-row')?.classList.contains('done')) { btn.click(); return; }   // the normal un-check path
    const set = session.exercises[i]?.sets?.[setIdx];
    if (!set?.done) return;
    set.done = false; delete set.at;
    if (_rest?.i === i) stopRestTimer();
    await saveSession(session);
    renderWorkout(document.getElementById('app'), { keepRest: true });
  };
  _undoTimer = setTimeout(() => el.remove(), 5000);
}

function applyCompactState(card, ex) {
  const targetSets = parseInt(ex.target_sets) || 3;
  const doneCount = (ex.sets || []).filter(s => s?.done || s?.skipped).length;
  if (doneCount < targetSets) return;
  const $summary = card.querySelector('.exercise-summary');
  if ($summary) {
    const doneSets = (ex.sets || []).filter(s => s?.done && s.weight && s.reps);
    if (doneSets.length) {
      const best = doneSets.reduce((b, s) => {
        const e = rpeE1RM(s.weight, s.reps, s.rpe);
        return e > b.e1rm ? { set: s, e1rm: e } : b;
      }, { set: doneSets[0], e1rm: 0 });
      const e1rmPart = best.e1rm > 0 ? ` · ~${best.e1rm} lb` : '';
      $summary.textContent = `${doneCount} sets · ${best.set.weight} × ${best.set.reps}${e1rmPart}`;
    } else {
      $summary.textContent = `${doneCount} sets`;
    }
    $summary.style.display = 'block';
  }
  card.classList.add('exercise--compact');
}

function exerciseCard(ex, i, exMap, prevRef = {}, allTimeBestE1RM = {}) {
  const sets = Math.max(parseInt(ex.target_sets) || 3, ex.sets.length);
  const lookup = exMap[ex.name.toLowerCase()];
  const ytSearch = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.name);
  // A row's own video (e.g. the follow-along it comes from) wins, unless the exercise was swapped.
  const rowVideo = !ex.swapped && ex.video_url && !STALE_VIDEO.test(ex.video_url) ? ex.video_url : null;
  const _ytId = ytVideoId(rowVideo || lookup?.video_url);
  const _start = (String(rowVideo || '').match(/[?&](?:t|start)=(\d+)/) || [])[1] || '';
  const videoLink = (rowVideo && _ytId) ? `<button class="video-link has-video" data-row="1" data-ytid="${_ytId}" data-start="${_start}" data-ytname="${ex.name.replace(/"/g, '&quot;')}"
        data-target="${formatTarget(ex).replace(/"/g, '&quot;')}" data-notes="${String(ex.notes || '').replace(/"/g, '&quot;')}">▶ Video</button>`
    : _ytId || playable(localFor(ex.name))
    ? `<button class="video-link has-video" data-ytid="${_ytId || ''}" data-ytname="${ex.name.replace(/"/g, '&quot;')}"
        data-target="${formatTarget(ex).replace(/"/g, '&quot;')}"
        data-last="${prevRef[ex.name] ? ('Last: ' + formatPrevSets(prevRef[ex.name].sets) + ' (' + prevRef[ex.name].date + ')').replace(/"/g, '&quot;') : ''}"
        data-notes="${String(ex.notes || '').replace(/"/g, '&quot;')}">▶ Video</button>`
    : lookup?.video_url
      ? `<a class="video-link has-video" href="${lookup.video_url}" target="_blank">▶ Video</a>`
      : `<a class="video-link" href="${lookup?.fallback_search || ytSearch}" target="_blank">🔍 Find</a>`;

  const prevSets = prevRef[ex.name]?.sets || [];
  let setRows = '';
  const timed = isTimed(ex);
  const next = targetFor(ex, lookup);
  const target = parseSecs(ex.time);
  const lastW = +(ex.sets || []).find(st => st?.weight)?.weight || next?.weight || 0;
  const incStep = weightStep(lastW || 10, lookup?.equipment || []);
  for (let s = 0; s < sets && timed; s++) {
    const set = ex.sets[s] || {};
    setRows += `
      <div class="set-row timed ${set.done ? 'done' : set.skipped ? 'skipped' : ''}">
        <span class="set-num">${s + 1}</span>
        <span class="timed-target">${set.secs ? fmtSecs(set.secs) : fmtSecs(target)}${ex.intervals ? '<small class="muted"> round</small>' : sidesOf(ex) ? `<small class="muted"> each ${sidesOf(ex)}</small>` : ''}</span>
        <button class="timer-btn" data-set="${s}" data-secs="${target}">▶ Start</button>
        <button class="check" data-set="${s}">${set.done ? '✓' : set.skipped ? '–' : '○'}</button>
      </div>`;
  }
  for (let s = 0; s < sets && !timed; s++) {
    const set = ex.sets[s] || {};
    const prev = prevSets[s] || {};
    const done = set.done ? 'done' : '';
    // Pre-fill with the next-session target (src/lib/adapt.js), else the previous session's set
    const wVal = set.weight ?? (next?.weight ?? prev.weight) ?? '';
    // (last time's reps never go below what the plan asks for today)
    const rVal = set.reps   ?? (next ? next.reps : prev.reps && Math.max(prev.reps, repRange(ex.target_reps)?.[0] || 0)) ?? '';
    const wPh  = wVal === '' ? 'lb'   : '';
    const rPh  = rVal === '' ? 'reps' : '';
    setRows += `
      <div class="set-row ${done || (set.skipped ? 'skipped' : '')}">
        <span class="set-num">${s+1}</span>
        <input class="set-input" type="number" inputmode="decimal" placeholder="${wPh}" data-set="${s}" data-field="weight" value="${wVal}">
        <button class="inc-btn" data-set="${s}" data-step="${incStep}">+${incStep}</button>
        <input class="set-input" type="number" inputmode="numeric" placeholder="${rPh}" data-set="${s}" data-field="reps" value="${rVal}">
        <button class="rpe-btn" data-set="${s}">${set.rpe ? '@' + set.rpe : 'RPE'}</button>
        <button class="check" data-set="${s}">${set.done ? '✓' : set.skipped ? '–' : '○'}</button>
      </div>
    `;
  }

  // Pre-compute e1RM from any already-done sets (resumed session)
  const existingDone = (ex.sets || []).filter(s => s?.done && s.weight && s.reps);
  let initialE1RM = '';
  if (existingDone.length) {
    const bestE = Math.max(...existingDone.map(s => rpeE1RM(s.weight, s.reps, s.rpe)));
    if (bestE > 0) {
      const isPR = (allTimeBestE1RM[ex.name] ?? 0) > 0 && bestE > allTimeBestE1RM[ex.name];
      initialE1RM = isPR
        ? `<span style="color:var(--accent)">~${bestE} lb e1RM ★ PR</span>`
        : `<span style="color:var(--fg-dim)">~${bestE} lb e1RM</span>`;
    }
  }

  const card = document.createElement('div');
  card.className = 'exercise';
  card.dataset.i = i;
  card.innerHTML = `
    <div class="exercise-header">
      <div style="flex:1">
        <div class="exercise-name">${ex.name}${isFav(ex.name) ? ' <span style="color:#f472b6;font-size:13px">♥</span>' : ''}${ex.swapped ? ' <span class="pill" style="font-size:12px">swapped</span>' : ''}${ex.added ? ' <span class="pill accent" style="font-size:12px">added</span>' : ''}${ex.hurt ? ' <span class="pill" style="font-size:12px;color:var(--danger)">hurt</span>' : ''}</div>
        ${lookup?.pattern ? `<div class="ex-tagline" style="font-size:13px;color:var(--fg-dim);margin-top:1px;text-transform:capitalize">${tagLine(lookup)}</div>` : ''}
        <div class="exercise-target">${formatTarget(ex)}</div>
        ${elsewhereHtml(ex)}
        ${prevRef[ex.name] ? `<div class="muted" style="font-size:13px;margin-top:2px">Last: ${formatPrevSets(prevRef[ex.name].sets)} <span style="opacity:0.6">(${prevRef[ex.name].date})</span></div>` : ''}
        ${ex.user_note ? `<div style="font-size:13px;margin-top:2px">📝 ${esc(ex.user_note)}</div>`
          : _notes[ex.name] ? `<div class="muted" style="font-size:13px;margin-top:2px">📝 Last note: ${esc(_notes[ex.name])}</div>` : ''}
        ${next ? `<div class="next-line" style="font-size:13px;margin-top:2px;color:${next.kind === 'down' || next.kind === 'back' ? 'var(--fg-dim)' : 'var(--accent)'}">Today: ${next.weight ? `${next.weight} lb × ` : ''}${next.reps} · ${next.note}${
          next.addSet && !ex.set_added ? ' <button type="button" class="pill accent add-set-sugg" style="cursor:pointer;font-size:13px;padding:3px 8px;margin-left:4px">+1 set</button>' : ''}</div>` : ''}
        <div class="e1rm-line" style="font-size:13px;margin-top:2px">${initialE1RM}</div>
        <div class="rest-timer-line" style="min-height:14px"></div>
        <div class="exercise-summary"></div>
      </div>
      <div style="display:flex;gap:6px">
        ${videoLink}
        <button class="ex-menu" style="background:var(--bg-input);border:1px solid var(--border);color:var(--fg);border-radius:8px;padding:6px 10px;min-width:44px;min-height:44px;font-size:16px">⋯</button>
      </div>
    </div>
    ${setRows}
    ${ex.notes ? `<div class="muted ex-notes" style="margin-top:6px">${ex.notes}</div>` : ''}
  `;
  applyCompactState(card, ex);
  return card;
}

/** "2 × 5 each way", "5 × 0:08", "4 × 50 ft": what the FKH row and detail show. */
function bandRx(ex) {
  const n = +ex.target_sets || 1;
  const secs = isTimed(ex) ? parseSecs(ex.time) : 0;
  return `${n} × ${secs ? fmtSecs(secs) : (ex.target_reps || 'Done')}`;
}

const bandSetsDone = (ex) => Array.from({ length: +ex.target_sets || 1 }, (_, k) => !!ex.sets?.[k]?.done);

function renderBandList($ex, session, exMap) {
  const asEx = (ex, i) => {
    const lib = exMap[ex.name.toLowerCase()] || {};
    return { id: `b${i}`, name: ex.name, video_url: lib.video_url, subtitle: lib.category,
      notes: ex.notes, source: 'PJF band' };
  };
  const paint = () => {
    let html = '', lastGroup = null;
    session.exercises.forEach((ex, i) => {
      const grp = ex.round_group;
      if (grp && grp !== lastGroup) html += `<div class="group-label">${prettyGroup(grp)}</div>`;
      lastGroup = grp || null;
      const sets = bandSetsDone(ex);
      html += `<div style="margin-bottom:8px">${exerciseRowHTML(asEx(ex, i), {
        key: String(i), rx: bandRx(ex), sets, done: sets.every(Boolean), accent: '#22c55e' })}</div>`;
    });
    $ex.innerHTML = html;
    wireExerciseRows($ex, { open: (k) => openDetail(+k), check: (k) => toggleAll(+k) });
  };
  const setAll = async (i, v) => {
    const ex = session.exercises[i];
    for (let k = 0; k < (+ex.target_sets || 1); k++) setAt(ex, k).done = v;
    await saveSession(session);
  };
  const toggleAll = async (i) => { await setAll(i, !bandSetsDone(session.exercises[i]).every(Boolean)); paint(); };
  function openDetail(i) {
    const ex = session.exercises[i];
    const secs = isTimed(ex) ? parseSecs(ex.time) : 0;
    openExerciseDetail(asEx(ex, i), {
      accent: '#22c55e',
      rx: bandRx(ex),
      sets: {
        get: () => bandSetsDone(ex),
        save: async (arr) => { arr.forEach((d, k) => { setAt(ex, k).done = d; }); await saveSession(session); paint(); },
      },
      isDone: () => bandSetsDone(ex).every(Boolean),
      setDone: async (v) => { await setAll(i, v); paint(); },
      next: () => {
        const order = [...session.exercises.keys()];
        const j = [...order.slice(i + 1), ...order.slice(0, i)]
          .find(k => !bandSetsDone(session.exercises[k]).every(Boolean));
        return j == null ? null : { name: session.exercises[j].name, open: () => openDetail(j) };
      },
      completeLabel: 'Every exercise done. Tap Finish workout',
      autoNext: true,
      extraHTML: secs ? `<button class="btn ghost hold-timer" data-secs="${secs}" data-sides="${sidesOf(ex) || ''}" style="margin-top:10px">▶ Start ${fmtSecs(secs)}${sidesOf(ex) ? ' each ' + sidesOf(ex) : ''}</button>` : '',
    });
  }
  paint();
  // Start workout on a band day: the first exercise not yet done.
  return () => {
    const j = session.exercises.findIndex(x => !bandSetsDone(x).every(Boolean));
    openDetail(j < 0 ? 0 : j);
  };
}

// Hold / interval countdown inside a band exercise's detail sheet.
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.hold-timer');
  if (!btn) return;
  if (_setTimer?.btn === btn) { tapRunningTimer(); return; }   // tap again = stop (while switching sides: ready, go)
  btn.dataset.idle ??= btn.textContent;
  runWorkTimer(btn, { secs: +btn.dataset.secs || 0, unit: btn.dataset.sides || null, idle: btn.dataset.idle,
    onDone: () => { btn.textContent = '✓ Done · ▶ again'; } });
});

function formatTarget(ex) {
  if (ex.intervals) {
    return [`${ex.target_sets} rounds`, ex.intervals.map(p => `${fmtSecs(p.secs)} ${p.label}`).join(' / '),
      ex.rest ? `rest ${ex.rest}` : ''].filter(Boolean).join(' · ');
  }
  const parts = [];
  if (ex.target_sets) parts.push(`${ex.target_sets} set${+ex.target_sets === 1 ? '' : 's'}`);
  if (ex.target_reps) parts.push(`× ${ex.target_reps}`);
  if (ex.time) parts.push((parseSecs(ex.time) ? fmtSecs(parseSecs(ex.time)) : ex.time) + (sidesOf(ex) ? ` each ${sidesOf(ex)}` : ''));
  if (ex.rest) parts.push(`rest ${ex.rest}`);
  return parts.join(' · ');
}

function prettyGroup(g) {
  if (!g) return '';
  if (typeof g === 'string') {
    if (/^\d+\s*round/i.test(g.trim()) || /^-\s*\d+\s*round/i.test(g.trim())) return g.trim().replace(/^-\s*/, '');
    return g;
  }
  return String(g);
}

async function openRPEPicker(card, setIdx, session, i) {
  openSheet((sheet, close) => {
    sheet.innerHTML = `
      <h2>RPE</h2>
      <div class="muted" style="margin-bottom:10px">How hard was that set?</div>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px">
        ${[6, 7, 7.5, 8, 8.5, 9, 9.5, 10].map(n => `<button class="btn ghost" data-rpe="${n}">@${n}</button>`).join('')}
      </div>
    `;
    sheet.querySelectorAll('button[data-rpe]').forEach(b => {
      b.onclick = async () => {
        const set = setAt(session.exercises[i], setIdx);
        set.rpe = +b.dataset.rpe;
        await saveSession(session);
        const btn = card.querySelector(`button.rpe-btn[data-set="${setIdx}"]`);
        if (btn) btn.textContent = `@${set.rpe}`;
        close();
      };
    });
  });
}

function pickDay(program, week, day, day_index) {
  if (program.weeks) {
    const w = program.weeks.find(x => x.week_num === week);
    if (!w) return null;
    return w.days.find(d => d.day_num === day) || w.days[Math.min(day - 1, w.days.length - 1)];
  }
  if (program.days) {
    if (day_index != null) return program.days[day_index] || program.days[0];
    return program.days[(day - 1) % program.days.length];
  }
  return null;
}

async function renderTagDay(app, today_w) {
  const map = {
    'Rest':   { icon: '😴', txt: 'Rest day', sub: 'Recovery, stretching, walking — anything light is fine.' },
    'Cardio': { icon: '🏃', txt: 'Zone 2 cardio', sub: 'Log steady-state on the Move tab.' },
    'Custom': { icon: '✏️', txt: 'Free-form session', sub: 'Add exercises and log as you go.' },
    'Basketball': { icon: '🏀', txt: 'Basketball day', sub: 'Warm up, play, then mark it Played or Didn\'t play on Today.' },
  };
  const m = map[today_w.tag] || { icon: '·', txt: today_w.tag, sub: '' };
  app.innerHTML = `
    <h1>${m.icon} ${m.txt}</h1>
    <div class="muted">${m.sub}</div>
    <div class="btn-row" style="margin-top:14px">
      ${today_w.tag === 'Basketball' ? '<button class="btn" id="mob-hoops">🏀 Basketball warm-up →</button>' : ''}
      ${(await dailyWorkout()) ? `<button class="btn${today_w.tag === 'Basketball' ? ' ghost' : ''}" id="mob-daily">Daily Mobility →</button>` : ''}
      <button class="btn ghost" id="mob-move">Move tab</button>
      <button class="btn ghost" id="back">Today</button>
    </div>
  `;
  app.querySelector('#mob-hoops')?.addEventListener('click', () => navigate('routine/basketball_warmup'));
  const $daily = app.querySelector('#mob-daily');
  if ($daily) $daily.onclick = () => navigate('daily');
  app.querySelector('#back').onclick = () => navigate('home');
  app.querySelector('#mob-move').onclick = () => navigate('cardio');
}

function computeSessionStats(session, allSessions) {
  // All-time best e1RM per exercise from every other completed session
  const allTimeBest = {};
  for (const s of allSessions) {
    if (!s.done || s.id === session.id) continue;
    for (const ex of (s.exercises || [])) {
      for (const set of (ex.sets || [])) {
        if (!set?.done || !set.weight || !set.reps) continue;
        const e = rpeE1RM(set.weight, set.reps, set.rpe);
        if (e > (allTimeBest[ex.name] ?? 0)) allTimeBest[ex.name] = e;
      }
    }
  }

  let totalSets = 0, totalVolume = 0;
  const exerciseSummaries = [], prs = [];

  for (const ex of session.exercises) {
    const checked = (ex.sets || []).filter(s => s?.done);
    if (!checked.length) continue;
    totalSets += checked.length;
    const doneSets = checked.filter(s => s.weight || s.reps);
    if (!doneSets.length) {
      exerciseSummaries.push({ name: ex.name, bestSet: null, bestE1RM: 0, setsCompleted: checked.length });
      continue;
    }
    totalVolume += doneSets.reduce((sum, s) => sum + (s.weight || 0) * (s.reps || 0), 0);

    let bestSet = null, bestE1RM = 0;
    for (const set of doneSets) {
      const e = rpeE1RM(set.weight, set.reps, set.rpe);
      if (e > bestE1RM) { bestE1RM = e; bestSet = set; }
    }

    exerciseSummaries.push({ name: ex.name, bestSet, bestE1RM, setsCompleted: doneSets.length });

    const prev = allTimeBest[ex.name] ?? null;
    if (bestE1RM > 0 && (prev === null || bestE1RM > prev)) {
      prs.push({ name: ex.name, todayE1RM: bestE1RM, prevE1RM: prev });
    }
  }

  return { totalSets, totalVolume, exerciseSummaries, prs };
}

/** Minutes from the first to the last logged set, plus a few for warm-up (sets store their time since v117). */
function sessionMinutes(session) {
  const ts = (session.exercises || []).flatMap(x => (x.sets || []).map(st => st?.done && st.at)).filter(Boolean);
  return ts.length >= 2 ? Math.round((Math.max(...ts) - Math.min(...ts)) / 60000) + 4 : null;
}

function renderWorkoutComplete(app, session, stats, program, week, day) {
  const programLabel = program.name || program.program_name || program.id;
  const weekDayLabel = program?.days && !program.weeks
    ? `Day ${(session.day_index ?? 0) + 1} of ${program.days.length}`
    : (week && day) ? `Wk ${week}, Day ${day}` : '';
  const prNames = new Set(stats.prs.map(p => p.name));

  const prSection = stats.prs.length ? `
    <div style="margin-bottom:14px;padding:12px 14px;background:rgba(74,222,128,0.06);border:1px solid rgba(74,222,128,0.2);border-radius:12px">
      <div style="font-size:13px;text-transform:uppercase;letter-spacing:0.5px;color:var(--accent);font-weight:600;margin-bottom:8px">Personal records</div>
      ${stats.prs.map(pr => `
        <div style="font-size:14px;margin-top:4px;display:flex;justify-content:space-between;align-items:baseline">
          <span>${pr.name}</span>
          <span style="color:var(--accent);font-weight:600">${pr.todayE1RM} lb e1RM${pr.prevE1RM ? '<span style="color:var(--fg-dim);font-weight:400"> (was ' + pr.prevE1RM + ')</span>' : ' <span style="color:var(--fg-dim);font-weight:400;font-size:13px">first time</span>'}</span>
        </div>
      `).join('')}
    </div>
  ` : '';

  const exRows = stats.exerciseSummaries.map(ex => {
    const isPR = prNames.has(ex.name);
    const setStr = ex.bestSet
      ? `${ex.bestSet.weight ?? '—'} × ${ex.bestSet.reps ?? '—'}`
      : `${ex.setsCompleted} set${ex.setsCompleted === 1 ? '' : 's'}`;
    const e1rmStr = ex.bestE1RM > 0 ? `~${ex.bestE1RM} lb` : '';
    return `
      <div style="display:flex;align-items:baseline;padding:9px 0;border-bottom:1px solid var(--border)">
        <div style="flex:1;font-size:14px;font-weight:500">
          ${ex.name}${isPR ? ' <span style="color:var(--accent);font-size:13px">★</span>' : ''}
        </div>
        <div style="font-size:14px;color:var(--fg);margin-right:12px;white-space:nowrap">${setStr}</div>
        <div style="font-size:13px;color:var(--fg-dim);white-space:nowrap;min-width:60px;text-align:right">${e1rmStr}</div>
      </div>
    `;
  }).join('');

  const mins = sessionMinutes(session);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const statsLine = [plural(stats.exerciseSummaries.length, 'exercise'), plural(stats.totalSets, 'set'),
    stats.totalVolume > 0 ? `${Math.round(stats.totalVolume).toLocaleString()} lb` : null, mins ? `${mins} min` : null].filter(Boolean).join(' · ');
  // How it felt (RP-style check-in): feeds the deload advice and what the app learns (src/lib/learn.js).
  const feel = session.feel || {};
  const energyNow = energyOf(feel);
  const effortNow = effortOf(feel);
  const chip = (k, v, label) => `<button class="pill ${(k === 'energy5' ? energyNow === v : k === 'effort5' ? effortNow === v : feel[k] === v) ? 'accent' : ''}" data-feel="${k}" data-v="${v}" style="cursor:pointer;font-size:13px;padding:${k === 'energy5' || k === 'effort5' ? '6px 2px;border-radius:12px;text-align:center' : '7px 11px'}">${label}</button>`;
  // Every move in workout order: 👍 helped / felt great, 👎 hurt or felt wrong, neither = fine.
  const thumb = (x, i, kind) => `<button type="button" data-thumb="${kind}" data-i="${i}" aria-pressed="${!!x[kind]}" aria-label="${kind === 'helped' ? 'Felt great' : 'Hurt'}"
    style="cursor:pointer;width:46px;height:42px;border-radius:10px;font-size:17px;line-height:1;border:1px solid ${x[kind] ? (kind === 'helped' ? '#22c55e' : '#ef4444') : 'rgba(255,255,255,0.12)'};
    background:${x[kind] ? (kind === 'helped' ? 'rgba(34,197,94,0.18)' : 'rgba(239,68,68,0.18)') : 'transparent'};filter:${x[kind] ? 'none' : 'grayscale(1) opacity(0.55)'}">${kind === 'helped' ? '👍' : '👎'}</button>`;
  const feelCard = session.skipped ? '' : `
    <div class="card" id="feel-card" style="padding:12px 14px;margin-bottom:14px">
      <div style="font-weight:600;margin-bottom:8px">How did it feel?</div>
      <div class="muted" style="font-size:13px;margin-bottom:4px">How hard was it?</div>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-bottom:10px">${EFFORT.map(x => chip('effort5', x.v, `<div style="font-size:12px;font-weight:600;line-height:1.2">${x.label}</div><div style="font-size:10px;opacity:0.6">RPE ${x.rpe}</div>`)).join('')}</div>
      <div class="muted" style="font-size:13px;margin-bottom:4px">Energy</div>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-bottom:10px">${ENERGY.map(x => chip('energy5', x.v, `<div style="font-size:18px;line-height:1.1">${x.emoji}</div><div style="font-size:11px">${x.label}</div>`)).join('')}</div>
      ${session.exercises.length ? `<details ${session.exercises.some(x => x.helped || x.hurt) ? 'open' : ''}>
        <summary style="cursor:pointer;font-size:14px;padding:10px 0">Did a move feel great 👍 or hurt 👎?</summary>
      <div style="display:flex;flex-direction:column">${session.exercises.map((x, i) => `
        <div style="display:flex;align-items:center;gap:6px;padding:5px 0;border-top:1px solid rgba(255,255,255,0.05)">
          <div style="flex:1;min-width:0;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.name)}</div>
          ${thumb(x, i, 'helped')}${thumb(x, i, 'hurt')}
        </div>`).join('')}</div></details>` : ''}
      ${session.program_id === 'basketball_warmup' ? `<div class="muted" style="font-size:13px;margin-top:12px">⌚ Watch calories go in after the game: Today → Finish game (warm-up + game in one).</div>` : `<div style="display:flex;align-items:center;gap:8px;margin-top:12px">
        <label for="watch-kcal" style="font-size:13px;flex:1">⌚ Calories from your watch <span class="muted" style="font-size:13px">(adds to today's budget)</span></label>
        <input id="watch-kcal" type="number" inputmode="numeric" min="0" placeholder="kcal" style="width:90px">
      </div>`}
      <textarea id="feel-note" rows="2" placeholder="Anything to note? e.g. quads sore from yesterday, slept badly" style="width:100%;margin-top:10px">${esc(session.note || '')}</textarea>
      <div id="note-read" class="muted" style="font-size:13px;margin-top:4px">${esc(noteSummary(readNote(session.note)))}</div>
      <div id="feel-saved" class="muted" style="font-size:13px;margin-top:4px;min-height:14px">Saves as you tap and type.</div>
    </div>`;

  app.innerHTML = `
    <div style="padding-top:8px">
      <div style="font-size:32px;font-weight:700;letter-spacing:-0.5px;margin-bottom:6px">Done.</div>
      <div style="font-size:17px;font-weight:600;margin-bottom:2px">${session.focus || 'Workout'}</div>
      <div class="muted">${programLabel}${weekDayLabel ? ' · ' + weekDayLabel : ''}</div>
      <div class="muted" style="margin-bottom:16px">${statsLine}</div>

      ${feelCard}
      <button class="btn" id="done-home" style="margin-bottom:18px">Save &amp; finish</button>
      ${prSection}

      <div class="card" style="padding:0 16px;margin-bottom:14px">
        ${exRows || '<div class="muted" style="padding:14px 0">No sets logged.</div>'}
      </div>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn ghost" id="done-body">Log weight</button>
        <button class="btn ghost" id="done-share" title="Send a text summary of this workout">↗ Share summary</button>
      </div>
      ${session.skipped ? '' : `<button class="btn ghost" id="done-next" style="margin-top:8px;font-size:13px">
        Do the next workout today →</button>`}
      <div class="btn-row" style="margin-top:8px">
        ${session.skipped ? '' : '<button class="btn ghost" id="done-edit" style="font-size:13px">✎ Edit sets</button>'}
        <button class="btn ghost" id="done-undo" style="font-size:13px">↺ Undo ${session.skipped ? 'skip' : 'finish'}</button>
      </div>
    </div>
  `;

  const $saved = app.querySelector('#feel-saved');
  const savedTick = () => { if ($saved) $saved.textContent = 'Saved ✓'; };
  app.querySelectorAll('[data-feel]').forEach(b => b.onclick = async () => {
    const v = isNaN(+b.dataset.v) ? b.dataset.v : +b.dataset.v;
    session.feel = { ...(session.feel || {}), [b.dataset.feel]: v };
    if (b.dataset.feel === 'energy5') delete session.feel.energy;   // the old 3-level answer
    if (b.dataset.feel === 'effort5') session.feel.effort = effortWord(v);   // older readers (Home's faces, lighter-week rule)
    await saveSession(session);
    savedTick();
    app.querySelectorAll(`[data-feel="${b.dataset.feel}"]`).forEach(x => x.classList.toggle('accent', x === b));
  });
  // 👍 / 👎 per move: one or the other (or neither), saved as helped / hurt like before.
  app.querySelector('#feel-card')?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-thumb]');
    if (!b) return;
    const i = +b.dataset.i, x = session.exercises[i];
    if (!x) return;
    const kind = b.dataset.thumb, other = kind === 'helped' ? 'hurt' : 'helped';
    x[kind] = !x[kind] || undefined;
    if (x[kind]) delete x[other];
    const row = b.parentElement;
    row.querySelectorAll('[data-thumb]').forEach(t => { t.outerHTML = thumb(x, i, t.dataset.thumb); });
    await saveSession(session);
    savedTick();
  });
  // ⌚ Calories from the watch (Garmin): logged as today's Strength activity, the same as Home's + Activity,
  // so it raises the calorie budget. One entry per workout (session_id): editing replaces it, clearing removes it.
  const $kcal = app.querySelector('#watch-kcal');
  if ($kcal && session.id != null) {
    const mine = async () => (await getAll('cardio')).find(c => c.session_id === session.id) || null;
    mine().then(c => { if (c) $kcal.value = c.calories_burned; });
    let kcalTimer = null;
    $kcal.addEventListener('input', () => {
      clearTimeout(kcalTimer);
      kcalTimer = setTimeout(async () => {
        const kcal = parseInt($kcal.value), old = await mine();
        if (kcal > 0) {
          await put('cardio', { ...(old || {}), date: session.date, activity: 'strength', intensity: 'moderate',
            duration_min: sessionMinutes(session) || old?.duration_min || 45, calories_burned: kcal, source: 'watch', session_id: session.id });
        } else if (old) await del('cardio', old.id);
        savedTick();
      }, 600);
    });
  }
  // The note saves as you type (no submit needed) and shows what the app read from it.
  let noteTimer = null;
  const saveNote = async () => {
    const el = app.querySelector('#feel-note');
    if (!el) return;
    session.note = el.value.trim() || undefined;
    await saveSession(session);
    savedTick();
  };
  app.querySelector('#feel-note')?.addEventListener('input', (e) => {
    const r = app.querySelector('#note-read');
    if (r) r.textContent = noteSummary(readNote(e.target.value));
    if ($saved) $saved.textContent = 'Saving…';
    clearTimeout(noteTimer); noteTimer = setTimeout(saveNote, 500);
  });
  app.querySelector('#done-share').onclick = async () => {
    const lines = [`${session.focus || 'Workout'} · ${session.date}${mins ? ` · ${mins} min` : ''}`,
      ...stats.exerciseSummaries.map(x => `${x.name}: ${x.bestSet ? `${x.bestSet.weight ?? 'BW'} × ${x.bestSet.reps ?? '—'}` : `${x.setsCompleted} sets`}${prNames.has(x.name) ? ' ★ PR' : ''}`),
      statsLine];
    const text = lines.join('\n');
    try {
      if (navigator.share) await navigator.share({ title: session.focus || 'Workout', text });
      else { await navigator.clipboard.writeText(text); toast('Copied'); }
    } catch (err) { if (err?.name !== 'AbortError') { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Could not share'); } } }
  };
  app.querySelector('#done-home').onclick = async () => {
    clearTimeout(noteTimer);
    await saveNote();
    toast('Workout saved');
    navigate('home');
  };
  app.querySelector('#done-body').onclick = async () => { clearTimeout(noteTimer); await saveNote(); navigate('body'); };
  // ✎ Edit sets: the workout reopens with its sets; Finish saves it again (the program doesn't move twice).
  app.querySelector('#done-edit')?.addEventListener('click', async () => {
    clearTimeout(noteTimer); await saveNote();
    _editingId = session.id;
    renderWorkout(app);
  });
  // ↺ Undo: back to not finished, and the program steps back to this day.
  app.querySelector('#done-undo')?.addEventListener('click', async () => {
    if (!confirm(session.skipped ? 'Undo the skip? This workout comes back as today\'s.' : 'Undo finish? The workout reopens with your sets, and the program steps back to this day.')) return;
    clearTimeout(noteTimer); await saveNote();
    const wasSkipped = session.skipped;
    session.done = false;
    delete session.skipped;
    await saveSession(session);
    if (_follow && session.program_id) {
      await retreatCursor(session.program_id);
      if (session.merged_day) await retreatCursor(session.program_id);
    }
    toast(wasSkipped ? 'Skip undone' : 'Finish undone');
    renderWorkout(app);
  });
  app.querySelector('#done-next')?.addEventListener('click', () => {
    allowNextWorkoutToday(program.id);
    renderWorkout(app);
  });
}

async function changeDay(delta) {
  // Manually move the program cursor (follow mode only — the buttons are hidden otherwise).
  const today_w = await whichWorkout();
  if (today_w.type !== 'program' || today_w.mode !== 'follow') return;
  const program = today_w.program;
  const programId = program.id;
  // Browsing days means moving on from anything already finished today.
  allowNextWorkoutToday(programId);
  if (program.weeks) {
    let week = today_w.week || 1;
    let day = (today_w.day || 1) + delta;
    const daysIn = (w) => program.weeks.find(x => x.week_num === w)?.days?.length || 1;
    if (day > daysIn(week)) {
      if (week >= program.weeks.length) { toast('That is the last day of the program'); return; }
      week += 1; day = 1;
    }
    if (day < 1) {
      if (week <= 1) { toast('That is the first day of the program'); return; }
      week -= 1; day = daysIn(week);
    }
    await pref(`cursor:${programId}`, { week, day });
  } else if (program.days) {
    // Rotations loop by design.
    const n = program.days.length;
    const di = (((today_w.day_index ?? 0) + delta) % n + n) % n;
    await pref(`cursor:${programId}`, { day_index: di });
  }
  renderWorkout(document.getElementById('app'));
}
