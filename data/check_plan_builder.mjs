/** Build My Plan picks and generated-plan swaps: node data/check_plan_builder.mjs */
import { loadFullCatalog } from './catalog.mjs';
import { SPLIT_TEMPLATES, autoFillDay, fitsKit } from '../src/lib/plan_builder.js';
import { swapInPlan } from '../src/lib/generator.js';
import { HOME_DEFAULT } from '../src/lib/gym_swap.js';
let bad = 0;
const ok = (n, c) => { if (!c) { bad++; console.log('FAIL', n); } };
const { exercises } = await loadFullCatalog();
for (const e of exercises) if (!e.video_url && e.video?.url) e.video_url = e.video.url;
const byName = new Map(exercises.map(e => [e.name, e]));
const home = exercises.filter(e => fitsKit(e, HOME_DEFAULT));
for (const t of Object.values(SPLIT_TEMPLATES)) t.days.forEach((d, i) => {
  const picks = autoFillDay(d, home, i);
  const names = picks.map(s => s.picked);
  ok(`${t.name} ${d.day_name}: every slot filled`, names.every(Boolean));
  ok(`${t.name} ${d.day_name}: no repeats`, new Set(names).size === names.length);
  for (const s of picks) {
    ok(`${t.name} ${d.day_name}: ${s.picked} fits home`, fitsKit(byName.get(s.picked), HOME_DEFAULT));
    if (s.muscle !== 'abs') ok(`${t.name} ${d.day_name}: ${s.label} = ${s.picked} is a hold`, !/\bhold\b/i.test(s.picked));
    if (/incline/i.test(s.label)) ok(`${s.label} = ${s.picked}`, /incline/i.test(s.picked));
  }
});
const plan = (x) => ({ weeks: [{ days: [{ day_num: 1, exercises: [{ name: 'A', sets: 3, why: 'w', ...x }] }] }] });
const row = (x, e) => swapInPlan(plan(x), 1, 'A', e.name, e).weeks[0].days[0].exercises[0];
let r = row({ reps: null, time: '30s' }, { name: 'Curl', pattern: 'isolation_upper' });
ok('hold → reps', r.reps === '10-12' && !r.time);
r = row({ reps: '10-12' }, { name: 'Side Plank', pattern: 'isometric' }); ok('reps → hold', r.time === '30s' && !r.reps);
r = row({ reps: '8-10' }, { name: 'Lunge', pattern: 'lunge_single_leg', unilateral: true }); ok('each side added', r.reps === '8-10 each side');
r = row({ reps: '8-10 each side' }, { name: 'Squat', pattern: 'squat' }); ok('each side removed', r.reps === '8-10');
console.log(bad ? `${bad} failed` : 'plan builder: all passed'); process.exit(bad ? 1 : 0);
