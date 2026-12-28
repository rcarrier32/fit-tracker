/**
 * Body view: log weight + body comp daily, view trend chart.
 */
import { put, get, getAll, pref } from '../db.js';
import { profile, actualTdee, bfPctNavy, bmiFromImperial, bmiCategory } from '../lib/tdee.js';
import { toast, openSheet, navigate } from '../app.js';
import { localDateStr } from '../lib/date.js';
import { renderProgressCard } from './progress.js';

const todayStr = () => localDateStr();
const ymd = (d) => localDateStr(d);
const daysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return ymd(d); };
let _bodyDate = null;

/** The two formulas measure the waist in different places. */
const waistLabel = (womens) => womens ? 'Waist, narrowest (in)' : 'Waist, at navel (in)';

export async function renderBody(app, date) {
  if (date) _bodyDate = date;
  if (_bodyDate === todayStr()) _bodyDate = null;   // null follows the clock past midnight
  const dateKey = _bodyDate || todayStr();
  const isToday = dateKey === todayStr();
  const all = (await getAll('body')).sort((a, b) => a.date.localeCompare(b.date));
  const todayLog = await get('body', dateKey);
  const userProfile = (await pref('profile')) || {};

  const rolling7 = rollingAverage(all, 7);
  const rolling7display = rolling7 ? rolling7.toFixed(1) : null;

  const dateLabel = isToday ? 'Today' : new Date(dateKey + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

  const weightForBmi = todayLog?.weight_lb ?? userProfile.weight_lb;
  const heightIn = userProfile.height_in;
  const womens = userProfile.bf_formula === 'F';
  const bmi = bmiFromImperial(weightForBmi, heightIn);
  const bmiLine = bmi != null
    ? `<div class="muted" style="font-size:12px;margin-top:6px">BMI <strong style="color:var(--fg)">${bmi}</strong> · ${bmiCategory(bmi)}</div>`
    : !heightIn
      ? `<div class="muted" style="font-size:12px;margin-top:6px">Add height below to see estimated BMI</div>`
      : '';

  app.innerHTML = `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px">
      <h1 style="margin:0;flex:1">Body</h1>
      <button class="btn ghost" id="prev-day" style="width:auto;padding:6px 10px">‹</button>
      <span style="font-size:14px;font-weight:600;min-width:80px;text-align:center">${dateLabel}</span>
      <button class="btn ghost" id="next-day" style="width:auto;padding:6px 10px" ${isToday ? 'disabled' : ''}>›</button>
    </div>
    <div class="muted" style="margin-bottom:12px">Morning weigh-in — after bathroom, before food</div>
    <button class="btn ghost" id="open-stats" style="margin-bottom:12px;font-size:13px">📊 Lifting stats: best lifts, exercise history, volume</button>

    <div class="card" style="padding:12px 14px">
      <div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap">
        <div style="flex:1;min-width:120px">
          <label style="margin-bottom:4px">Weight (lb)</label>
          <input type="number" id="w" inputmode="decimal" step="0.1" value="${todayLog?.weight_lb ?? ''}" placeholder="${userProfile.weight_lb || ''}">
        </div>
        <button class="btn ghost" id="notes-btn" style="width:auto;padding:10px 14px;margin-bottom:0">${todayLog?.notes ? '📝 Notes' : 'Notes'}</button>
        <button class="btn" id="save" style="width:auto;padding:10px 18px;margin-bottom:0">${todayLog ? 'Update' : 'Log'}</button>
      </div>
      ${bmiLine}
    </div>

    ${rolling7display ? `
    <div class="card">
      <div class="card-row">
        <h2 style="margin:0">7-Day Average</h2>
        <span class="pill accent">${rolling7display} lb</span>
      </div>
      <div class="muted">Smooths out daily fluctuations — this is your real trend number.</div>
    </div>` : ''}

    ${all.length >= 2 ? renderTrendCard(all, userProfile) : ''}
    ${all.length >= 7 ? await renderWeeklyCard(all) : ''}

    <div id="progress-check"></div>

    <h2 style="margin-top:16px">Body Fat Estimate</h2>
    <div class="card">
      <div class="muted" style="margin-bottom:10px">Navy circumference method. Measure in inches, relaxed, morning.</div>
      <label for="bf-formula">Formula</label>
      <select id="bf-formula" style="margin-bottom:10px">
        <option value="M" ${womens ? '' : 'selected'}>Men's</option>
        <option value="F" ${womens ? 'selected' : ''}>Women's</option>
      </select>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <div>
          <label id="bf-waist-label">${waistLabel(womens)}</label>
          <input type="number" id="bf-waist" inputmode="decimal" step="0.25" placeholder="${userProfile.waist_in || ''}">
        </div>
        <div>
          <label>Neck (in)</label>
          <input type="number" id="bf-neck" inputmode="decimal" step="0.25" placeholder="${userProfile.neck_in || ''}">
        </div>
        <div id="bf-hip-box" ${womens ? '' : 'hidden'}>
          <label>Hips, widest (in)</label>
          <input type="number" id="bf-hip" inputmode="decimal" step="0.25" placeholder="${userProfile.hip_in || ''}">
        </div>
        <div>
          <label>Height (in)</label>
          <input type="number" id="bf-height" inputmode="decimal" step="0.25" placeholder="${userProfile.height_in || ''}" value="${userProfile.height_in || ''}">
        </div>
        <div style="display:flex;align-items:flex-end">
          <button class="btn secondary" id="calc-bf">Calculate</button>
        </div>
      </div>
      <div id="bf-result" class="muted" style="margin-top:10px;font-size:14px"></div>
    </div>

    <h2>History</h2>
    <div id="history">${renderHistory(all)}</div>
  `;
  // Weight chart: ranges, 7-day average, goal pace, tap a dot (src/lib/weight_chart.js).
  const $wc = app.querySelector('#body-wchart');
  if ($wc) {
    const { mountWeightChart } = await import('../lib/weight_chart.js');
    mountWeightChart($wc, all, { today: todayStr(), range: (await pref('weight_chart_range')) || '3M', goalPerWeek: userProfile.weekly_change_lb ?? null,
      height: 170, onRange: (r) => pref('weight_chart_range', r) });
  }

  renderProgressCard(app.querySelector('#progress-check'), () => renderBody(app));
  app.querySelector('#open-stats').onclick = () => navigate('dashboard');

  let pendingNotes = todayLog?.notes ?? '';

  app.querySelector('#notes-btn').onclick = () => {
    openSheet((sheet, close) => {
      sheet.innerHTML = `
        <h2>Notes</h2>
        <input type="text" id="n" value="${(pendingNotes || '').replace(/"/g, '&quot;')}" placeholder="e.g. salty meal yesterday">
        <button class="btn" id="n-save" style="margin-top:14px">Done</button>
      `;
      sheet.querySelector('#n-save').onclick = () => {
        pendingNotes = sheet.querySelector('#n').value.trim();
        app.querySelector('#notes-btn').textContent = pendingNotes ? '📝 Notes' : 'Notes';
        close();
      };
    });
  };

  app.querySelector('#save').onclick = async () => {
    const w = parseFloat(app.querySelector('#w').value);
    if (!w) { toast('Enter a weight'); return; }
    await put('body', { date: dateKey, weight_lb: w, notes: pendingNotes || undefined });
    if (isToday && userProfile) await pref('profile', { ...userProfile, weight_lb: w });
    toast('Saved');
    renderBody(app);
  };

  app.querySelector('#prev-day').onclick = () => {
    const d = new Date(dateKey + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    _bodyDate = localDateStr(d);
    renderBody(app);
  };
  app.querySelector('#next-day').onclick = () => {
    if (isToday) return;
    const d = new Date(dateKey + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    _bodyDate = localDateStr(d);
    renderBody(app);
  };

  app.querySelector('#bf-formula').onchange = (e) => { 
    const w = e.target.value === 'F';
    app.querySelector('#bf-hip-box').hidden = !w;
    app.querySelector('#bf-waist-label').textContent = waistLabel(w);
  };
  app.querySelector('#calc-bf')?.addEventListener('click', async () => {
    const waist  = parseFloat(app.querySelector('#bf-waist').value)  || userProfile.waist_in;
    const neck   = parseFloat(app.querySelector('#bf-neck').value)   || userProfile.neck_in;
    const height = parseFloat(app.querySelector('#bf-height').value) || userProfile.height_in;
    const $res = app.querySelector('#bf-result');
    const formula = app.querySelector('#bf-formula').value;
    const hip = parseFloat(app.querySelector('#bf-hip').value) || userProfile.hip_in;
    if (formula === 'F' && !hip) { $res.textContent = 'Enter hips too: the women\'s formula needs them.'; return; }
    if (!waist || !neck || !height) { $res.textContent = 'Enter waist, neck, and height.'; return; }
    const bf = bfPctNavy({ height_in: height, waist_in: waist, neck_in: neck, hip_in: hip, gender: formula });
    if (bf === null || !(bf > 0)) { $res.textContent = 'Could not calculate: check the measurements.'; return; }
    const bmiNow = bmiFromImperial(weightForBmi, height);
    $res.innerHTML = `Estimated body fat: <strong style="color:var(--fg)">${bf}%</strong>` +
      (bmiNow != null ? ` · BMI <strong style="color:var(--fg)">${bmiNow}</strong>` : '');
    await pref('profile', { ...userProfile, waist_in: waist, neck_in: neck, height_in: height, bf_pct: bf, bf_formula: formula, ...(formula === 'F' ? { hip_in: hip } : {}) });
    toast(`BF% updated to ${bf}%`);
    renderBody(app);
  });
}

function rollingAverage(all, days) {
  if (all.length < 2) return null;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const cutStr = localDateStr(cutoff);
  const recent = all.filter(e => e.date >= cutStr);
  if (!recent.length) return null;
  return recent.reduce((s, e) => s + e.weight_lb, 0) / recent.length;
}

function renderTrendCard(all, prof) {
  const last = all[all.length - 1];
  // Only weigh-ins from the last 14 days count: after a gap there is no 14-day change to show.
  const recent = all.filter(e => e.date >= daysAgo(14));
  const oldestRecent = recent[0] || last;
  const enough = recent.length >= 2;
  const change = last.weight_lb - oldestRecent.weight_lb;
  const days = (new Date(last.date) - new Date(oldestRecent.date)) / (1000 * 60 * 60 * 24);
  const wkRate = enough && days >= 1 ? (change / days * 7).toFixed(2) : '—';
  const target = prof.weekly_change_lb || -1;
  const onTrack = Math.abs(parseFloat(wkRate) - target) < 0.5;
  return `
    <div class="card">
      <h2>Trend</h2>
      <div class="card-row">
        <div>
          <div class="muted" style="font-size:11px">Latest</div>
          <div style="font-size:22px;font-weight:700">${last.weight_lb} lb</div>
        </div>
        <div>
          <div class="muted" style="font-size:11px">14-day change</div>
          <div style="font-size:22px;font-weight:700;color:${!enough ? 'var(--fg-dim)' : change < 0 ? 'var(--accent)' : 'var(--warn)'}">${enough ? `${change >= 0 ? '+' : ''}${change.toFixed(1)} lb` : '—'}</div>
        </div>
        <div>
          <div class="muted" style="font-size:11px">Rate/wk</div>
          <div style="font-size:22px;font-weight:700;color:${wkRate === '—' ? 'var(--fg-dim)' : onTrack ? 'var(--accent)' : 'var(--warn)'}">${wkRate}</div>
        </div>
      </div>
      ${enough ? '' : `<div class="muted" style="margin-top:6px">${recent.length ? 'One more weigh-in' : `Last weigh-in was ${new Date(last.date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}. Two weigh-ins`} within 14 days will show your change.</div>`}
      <div id="body-wchart"></div>
    </div>
  `;
}

async function renderWeeklyCard(all) {
  const { getAll } = await import('../db.js');
  const r = actualTdee(all, await getAll('meals'), localDateStr());
  if (!r) return '';
  return `
    <div class="card">
      <h2>Actual TDEE (last 7 days)</h2>
      <div class="muted">Avg intake ${r.intake} kcal (${r.logged} days logged) · Δweight ${r.change > 0 ? '+' : ''}${r.change.toFixed(1)} lb in ${r.span} days</div>
      <div style="font-size:28px;font-weight:700;margin-top:6px">${r.tdee} kcal/day</div>
      <div class="muted" style="font-size:11px">Calculated from your real intake + scale change. One week is a rough guide: water weight moves it.</div>
    </div>
  `;
}

function renderHistory(all) {
  if (!all.length) return `<div class="empty">No weigh-ins yet</div>`;
  return all.slice(-30).reverse().map(e => `
    <div class="list-item">
      <div>
        <div class="list-item-title">${e.weight_lb} lb</div>
        <div class="list-item-meta">${e.date}${e.notes ? ` · ${e.notes}` : ''}</div>
      </div>
    </div>
  `).join('');
}

