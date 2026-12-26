/**
 * Pocket Coach math — TDEE, target calories, macros, weekly back-calc.
 * Ported from Ryhan's BWS Pocket Coach.xlsx.
 *
 * Inputs: gender, weight (lb), bf%, training_experience, goal, weekly_change_lb
 * Outputs: maintenance, target, protein/fat/carbs grams
 */

/**
 * Your day outside the gym (v232). Workouts, games and activities are NOT in here: they're added to the day's
 * budget when logged, so a level that also covered gym days counted them twice.
 */
export const DAY_LEVELS = [
  { id: 'desk',     mult: 1.20,  label: 'Desk job',               hint: 'sitting most of the day' },
  { id: 'some',     mult: 1.375, label: 'Some walking',           hint: 'up and about a few hours' },
  { id: 'feet',     mult: 1.55,  label: 'On your feet all day',   hint: 'teaching, retail, nursing' },
  { id: 'physical', mult: 1.725, label: 'Physical job',           hint: 'lifting and carrying most of the day' },
];
/** Below this a day's target gets a "that's low" note. */
export const LOW_TARGET = 1200;

// Old levels (before v232), which mixed gym days in. Used only until the day level is picked.
const ACTIVITY_MULT = {
  sedentary:   1.20,  // desk job, little movement outside gym
  light:       1.375, // light activity / 1-3 days training
  moderate:    1.55,  // moderate exercise 3-5 days/week
  active:      1.725, // hard exercise 6-7 days/week
  very_active: 1.90,  // physical job + hard daily training
};

const GOAL_DEFAULTS = {
  "Lose Fat":  { weekly_change_lb: -1.0,  deficit_pct: -0.20 },
  "Maintain":  { weekly_change_lb:  0.0,  deficit_pct:  0.00 },
  "Gain":      { weekly_change_lb: +0.5,  deficit_pct: +0.10 },
};

// Katch-McArdle BMR using lean body mass
export function bmrKatchMcArdle(weight_lb, bf_pct) {
  const lbm_kg = (weight_lb * (1 - bf_pct/100)) / 2.20462;
  return 370 + 21.6 * lbm_kg;
}

// Mifflin-St Jeor (fallback when no BF%)
export function bmrMifflin(weight_lb, height_in, age, gender = 'M') {
  const w_kg = weight_lb / 2.20462;
  const h_cm = height_in * 2.54;
  return 10 * w_kg + 6.25 * h_cm - 5 * age + (gender === 'M' ? 5 : -161);
}

export function maintenance(weight_lb, bf_pct, activity_level = 'moderate', day_level = null) {
  const bmr = bmrKatchMcArdle(weight_lb, bf_pct);
  const mult = DAY_LEVELS.find(l => l.id === day_level)?.mult ?? ACTIVITY_MULT[activity_level] ?? 1.55;
  return Math.round(bmr * mult);
}

// Target calories for goal — 500 cal deficit per lb/week of weight change.
// 3500 kcal ≈ 1 lb of fat. So 1 lb/week loss = ~500 cal/day deficit.
export function targetCalories(maintenance_cal, weekly_change_lb) {
  const daily_delta = (weekly_change_lb * 3500) / 7;
  return Math.round(maintenance_cal + daily_delta);
}

// Macro targets — Pocket Coach uses 1.0g/lb protein, 0.3g/lb fat, rest carbs.
// For cutting we use the higher protein end for muscle preservation.
export function macros(weight_lb, target_cal, goal = 'Lose Fat') {
  const protein_g = Math.round(weight_lb * (goal === 'Lose Fat' ? 1.0 : 0.85));
  const fat_g = Math.round(weight_lb * 0.3);
  const protein_cal = protein_g * 4;
  const fat_cal = fat_g * 9;
  const carb_cal = target_cal - protein_cal - fat_cal;
  const carb_g = Math.max(0, Math.round(carb_cal / 4));
  return {
    protein_g,
    fat_g,
    carb_g,
    protein_range: [Math.round(weight_lb * 0.8), Math.round(weight_lb * 1.2)],
    fat_range:     [Math.round(weight_lb * 0.2), Math.round(weight_lb * 0.4)],
    carb_range:    [Math.max(0, carb_g - 30), carb_g + 30],
  };
}

export function profile(opts) {
  const { weight_lb, bf_pct, activity_level = 'moderate', day_level = null, goal = 'Lose Fat', weekly_change_lb } = opts;
  const change = weekly_change_lb !== undefined ? weekly_change_lb : GOAL_DEFAULTS[goal].weekly_change_lb;
  const maint = maintenance(weight_lb, bf_pct, activity_level, day_level);
  const target = targetCalories(maint, change);
  return {
    maintenance: maint,
    target_calories: target,
    target_range: [target - 100, target + 100],
    weekly_change_lb: change,
    macros: macros(weight_lb, target, goal),
  };
}

/** BMI from imperial weight (lb) and height (in). */
export function bmiFromImperial(weight_lb, height_in) {
  if (!weight_lb || !height_in) return null;
  const kg = weight_lb / 2.20462;
  const m = height_in * 0.0254;
  const bmi = kg / (m * m);
  return Math.round(bmi * 10) / 10;
}

export function bmiCategory(bmi) {
  if (bmi == null) return '';
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'healthy';
  if (bmi < 30) return 'overweight';
  return 'obese';
}

/* Body fat % from Navy circumference method */
export function bfPctNavy({ height_in, waist_in, neck_in, hip_in, gender = 'M' }) {
  const cm = 2.54;   // these constants are the metric version of the formula
  if (gender === 'M') {
    if (!(waist_in > neck_in) || !(height_in > 0)) return null;
    return Math.round(495 / (1.0324 - 0.19077 * Math.log10((waist_in - neck_in) * cm) + 0.15456 * Math.log10(height_in * cm)) - 450);
  } else {
    if (!(waist_in + hip_in > neck_in) || !(hip_in > 0) || !(height_in > 0)) return null;
    return Math.round(495 / (1.29579 - 0.35004 * Math.log10((waist_in + hip_in - neck_in) * cm) + 0.22100 * Math.log10(height_in * cm)) - 450);
  }
}

/**
 * TDEE back-calc from actual weight change vs intake: ate avg X kcal/day over N days and lost Y lb →
 * X + Y * 3500 / N. `weight_change_lb` is end minus start, so a loss is negative and raises the result.
 */
export function actualTdeeForWeek(avg_daily_cal, weight_change_lb, days = 7) {
  return Math.round(avg_daily_cal - (weight_change_lb * 3500) / days);
}

/**
 * The last 7 days' "actual TDEE" (Today and Body use the same number), or null without enough to go on:
 * two weigh-ins at least 5 days apart (day-to-day water swings swamp anything shorter) and 3 days of logged
 * food. Days with no food logged are left out, not counted as zero, and so is today (still being eaten).
 * @param body [{ date, weight_lb }]  @param meals [{ date, calories }]  @param today 'YYYY-MM-DD'
 */
export function actualTdee(body, meals, today) {
  const at = (d) => Date.parse(d + 'T12:00:00Z') / 864e5;
  const recent = (d) => at(today) - at(d) <= 7 && d <= today;
  const w = (body || []).filter(e => recent(e.date) && e.weight_lb > 0).sort((a, b) => a.date.localeCompare(b.date));
  if (w.length < 2) return null;
  const first = w[0], last = w[w.length - 1], span = Math.round(at(last.date) - at(first.date));
  if (span < 5) return null;
  const byDay = {};
  for (const m of meals || []) if (recent(m.date) && m.date !== today) byDay[m.date] = (byDay[m.date] || 0) + (m.calories || 0);
  const cals = Object.values(byDay).filter(c => c > 0);
  if (cals.length < 3) return null;
  const intake = cals.reduce((s, c) => s + c, 0) / cals.length;
  const change = last.weight_lb - first.weight_lb;
  return { tdee: actualTdeeForWeek(intake, change, span), intake: Math.round(intake), change, span, logged: cals.length };
}
