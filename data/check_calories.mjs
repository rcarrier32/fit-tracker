/** Body-fat formula and "actual TDEE" (src/lib/tdee.js): node data/check_calories.mjs */
import { bfPctNavy, actualTdeeForWeek, actualTdee, profile, DAY_LEVELS } from '../src/lib/tdee.js';
let bad = 0;
const ok = (n, c) => { if (!c) { bad++; console.log('FAIL', n); } };
// The published inches version of the US Navy formula (men) must agree with ours.
const navyIn = (w, n, h) => 86.010 * Math.log10(w - n) - 70.041 * Math.log10(h) + 36.76;
for (const [w, n, h] of [[34, 15, 70], [38, 16, 70], [42, 17, 72], [36, 15.5, 67]]) {
  const a = bfPctNavy({ height_in: h, waist_in: w, neck_in: n });
  ok(`navy ${w}/${n}/${h}: ${a} vs ${navyIn(w, n, h).toFixed(1)}`, Math.abs(a - navyIn(w, n, h)) <= 1);
}
// Women: the published inches version uses waist + hips - neck.
const navyInF = (w, hp, n, h) => 163.205 * Math.log10(w + hp - n) - 97.684 * Math.log10(h) - 78.387;
for (const [w, hp, n, h] of [[28, 38, 12.5, 64], [32, 41, 13, 65], [38, 45, 14, 66], [30, 40, 13, 69]]) {
  const a = bfPctNavy({ height_in: h, waist_in: w, hip_in: hp, neck_in: n, gender: 'F' });
  ok(`navy women ${w}/${hp}/${n}/${h}: ${a} vs ${navyInF(w, hp, n, h).toFixed(1)}`, Math.abs(a - navyInF(w, hp, n, h)) <= 1.5);
}
ok('women without hips → null', bfPctNavy({ height_in: 65, waist_in: 32, neck_in: 13, gender: 'F' }) === null);
ok('waist not bigger than neck → null', bfPctNavy({ height_in: 70, waist_in: 15, neck_in: 16 }) === null);
ok('lost 1 lb on 2000 → 2500', actualTdeeForWeek(2000, -1) === 2500);
ok('gained 1 lb on 3000 → 2500', actualTdeeForWeek(3000, 1) === 2500);
const T = '2026-12-24', d = (k) => new Date(Date.parse(T + 'T12:00:00Z') - k * 864e5).toISOString().slice(0, 10);
const food = (...ks) => ks.map(k => ({ date: d(k), calories: 2000 }));
const lost = [{ date: d(7), weight_lb: 201 }, { date: d(0), weight_lb: 200 }];
ok('week, all days logged', actualTdee(lost, food(1, 2, 3, 4, 5, 6, 7), T)?.tdee === 2500);
ok('unlogged days are not zero, today is left out', actualTdee(lost, [...food(1, 3, 5), { date: T, calories: 300 }], T)?.tdee === 2500);
ok('two food days → none', actualTdee(lost, food(1, 2), T) === null);
ok('weigh-ins 2 days apart → none', actualTdee([{ date: d(2), weight_lb: 203 }, { date: d(0), weight_lb: 200 }], food(1, 2, 3), T) === null);
ok('5-day span uses 5 days', actualTdee([{ date: d(5), weight_lb: 201 }, { date: d(0), weight_lb: 200 }], food(1, 2, 3), T)?.tdee === 2700);
ok('losing 1 lb/week = 500 under maintenance', (() => { const p = profile({ weight_lb: 200, bf_pct: 25, weekly_change_lb: -1 }); return p.maintenance - p.target_calories === 500; })());
// v232: the day level replaces the old activity level; without one the old budget stays.
const P = { weight_lb: 200, bf_pct: 20, activity_level: 'moderate', weekly_change_lb: -1 };
ok('not picked yet → old budget', profile(P).maintenance === Math.round(profile({ ...P, day_level: 'desk' }).maintenance / 1.2 * 1.55) || Math.abs(profile(P).maintenance / 1.55 - profile({ ...P, day_level: 'desk' }).maintenance / 1.2) < 1);
ok('desk ≈ 1.2 × BMR', Math.abs(profile({ ...P, day_level: 'desk' }).maintenance - 1.2 * (370 + 21.6 * 160 / 2.20462)) < 1);
ok('levels go up', DAY_LEVELS.every((l, i, a) => !i || l.mult > a[i - 1].mult));
console.log(bad ? `${bad} failed` : 'calories: all passed'); process.exit(bad ? 1 : 0);
