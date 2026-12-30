# How programs are designed

These rules come from studying the PJF Performance and BWS (Built With Science) programs in
`data/library.json`. Both the in-app generator (`src/lib/generator.js`) and Claude-built plans
follow them. The machine-readable copy is [`data/design_rules.json`](../data/design_rules.json):
change both together.

To check these rules against what the coaches actually wrote, run `python3 data/learn_patterns.py`.
It measures the PJF, BWS and Griffith programs and lists where they disagree with the rules in
[`LEARNED_PATTERNS.md`](LEARNED_PATTERNS.md).

## Session order

Warm-up / mobility → power (plyo, sprints) → main compound → secondary compound / single-leg
→ accessories (isolation) → core → conditioning → breathing / cooldown.

| Role | Sets × reps | Rest | Notes |
|---|---|---|---|
| warmup (mobility, activation) | 1-2 × 5-8, or 30 s | none | 4-6 drills, about 5 min. PJF and BWS both open this way. |
| power (plyo, sprint, med ball) | 3 × 2-6 intensive or 3 × 15-20 extensive | 60-90 s | Before any lifting, on fresh legs. 60 contacts or fewer per session. |
| main (heavy compound) | 3-4 × 6-8 (strength phase 4-6) | 2-3 min | BWS warm-up ramp: 50% × 8, 70% × 3-4, 90% × 1-2 on the first upper and first lower lift. |
| secondary (compound, single-leg) | 3 × 8-12 | 60-90 s | |
| accessory (isolation) | 3 × 10-15 (lateral raises 15-20) | 45-60 s | Superset them in pairs (A1/A2) to save time. |
| core | 2-3 × 8-15 or 20-45 s holds | 30-45 s | Holds go up 5 s per week. |
| conditioning | 10-12 rounds of 15-20 s on / 40-45 s off, or 20-35 min Zone 2 | | Intervals on strength days, Zone 2 on low days. |
| cooldown | 1 × 15-45 s holds, 3 min breathing | | |

**Warm-up and cooldown follow the workout.** Warm up what the day is about to work, and stretch
what it worked. [`data/session_prep.py`](../data/session_prep.py) does this from the exercise
tags, so a build script calls it rather than hard-coding a list:

- It scores each region (quads, hamstrings, glutes, adductors, hip flexors, calves, chest,
  shoulders, lats, upper back) by sets: 2 points for an exercise's main muscle, 1 for the others.
- *Targets* are every region a main exercise trains directly (2+ sets), plus any region scoring
  at least half the day's top region.
- **Warm-up:** keep the plan's own prep (Griffith, PJF…). `fill_warmup` adds a move from the
  plan's warm-up pool for any region that's worked hard but not reached by the prep, up to 6 moves.
- **Cooldown:** `pick_cooldown` picks 3-4 holds (PJF's length-under-load format, then 3 min of
  breathing). Every target gets reached. The day's two hardest-worked muscles need a hold that's
  *mainly* for them, so a squat-and-lunge day gets a real quad stretch, not a hip stretch that
  touches the quads. Each hold's note says which of today's exercises it's for.
- Coverage comes from tags, so a stretch's tags must say what it really stretches (check the
  provider's notes). The build prints any target nothing in the pool reaches.

**Supersets:** 0-15 s between the two exercises, 30-60 s after the pair. Pair muscles that don't
compete (push + pull, lower + upper, isolation + core).

## Weekly structure

| Days/week | Split (strength / muscle) | Athletic / court |
|---|---|---|
| 2 | Full body A/B | Full body + speed/plyo |
| 3 | Full body A/B/C | 2 full body + 1 speed/plyo/agility |
| 4 | Upper / Lower ×2 (one lower day quad-led, one glute/hinge-led) | Lower power / Upper / Lower strength / Upper + agility |
| 5 | Upper / Lower / Push / Pull / Lower | 3 strength + 2 speed/agility |
| 6 | Lower / Upper alternating + 1 recovery/mobility day | same |

**Weekly working sets per muscle** (BWS: 62-91 sets/week in total):

| Muscle | Sets/week |
|---|---|
| chest, quads, hamstrings, glutes, back (lats + upper back) | 9-15 |
| delts, biceps, triceps, calves | 6-8 |
| abs / obliques | 2-6 |

Each muscle is trained at least twice a week. Indirect work counts as half a set (a step-up still
trains quads), the way the research counts it.

**By goal** (`goals.<goal>.volume_targets`, from the coach programs in
[LEARNED_PATTERNS.md](LEARNED_PATTERNS.md); scaled by days/5 under 5 days a week):

| Goal | Abs | Obliques | Glutes | Adductors |
|---|---|---|---|---|
| strength, muscle | 2-6 | 2-6 | 9-15 | 0-6 |
| fat_loss (PJF Fat Don't Fly) | 8-12 | 6-10 | 12-20 | 0-6 |
| durability (Durability Code, Griffith) | 8-12 | 10-16 | 15-22 | 4-8 |
| athletic | 4-8 | 4-8 | 12-18 | 0-6 |

## Rules that change by goal

From comparing the coach programs with these rules (`python3 data/learn_patterns.py`) and the
research in [research/Workout plan builder methods.md](research/Workout%20plan%20builder%20methods.md):

- **Rest** (`rest`): fat loss rests 90 s on main lifts and 60 s on the rest (PJF writes about 60 s;
  research finds a small cost below 60 s and no gain past about 90 s). Strength keeps 2-3 min.
- **Core sets** (`core_sets`): fat loss and durability give core 3 sets, as PJF and Griffith do.
- **Core early** (`core_early`): fat loss, durability and athletic do the day's core move right after
  power work and before the main lift, as PJF does: anti-extension, anti-rotation, side-bend or hold
  patterns only, smooth reps, well short of failure. Strength and muscle keep core at the end.
- **Fat-loss structure** (`splits`, `superset_all`, `days.cond_glutes`): 4-6 days are three full-body
  days plus a Conditioning + Glutes day (25 min of Zone 2, then a no-rest glute and hip circuit),
  as Lean & Tone and PJF write them. Every lift is paired with one that doesn't compete (lower with
  upper, push with pull): 0-15 s between the two, rest after the pair. Lifting days end with an
  interval finisher (sprint/jog/walk rounds, Zone 4/5); the long day is Zone 2.
- **Cooldown** (`cooldown`: fat loss, durability, athletic): 2-4 holds for what the day worked, the
  two hardest-worked muscles each getting a hold mainly for them, then 3 min of 7/11 breathing. The
  generator does in JS what `data/session_prep.py` does for hand-built plans; each hold's note says
  which of today's exercises it's for. Strength and muscle plans (BWS style) have none.
- **Home kit** (`load_limited`): with no barbell, cable, machine, Smith or sled, weights can't keep
  going up, so main and secondary reps climb each phase (8-10 → 10-12 → 12-15) instead of dropping,
  rest after a pair shortens by 15 s in the last phase, and non-main picks move up a level per
  phase (harder versions: single-leg, B-stance, 1¼ reps).
- **Required moves** (`required`): durability plans always include the Copenhagen adductor drill,
  3 times a week in the first phase and twice a week after (athletic plans: twice a week throughout); the study's 1x/week in season is a minimum, not a target (the Harøy 2019 programme: 41% fewer groin
  problems), moving from the knee version up; and a Nordic hamstring lower once a week, 2-3 × 3-5 slow
  lowers, on the hamstring slot (or a new accessory slot on the hinge day when the split has none).
  These may be one level above the person's level, and trimming for time never removes them.
- **Jump contacts** (`max_contacts`): jumps, bounds and landings stay at 100 or fewer a session
  (each side counted). `--sanity` checks it.
- **Warm-up rounds** (`session_minutes.<min>.warmup_rounds`, `warmup_rounds`): 1 round for 30 min,
  2 for 45 and 60, 3 for fat loss at 60 min (PJF writes 2-3).

**Time box (v212):** a generated session runs at most **5 minutes over** the time asked (the user's limit):
trim accessories, then the finisher, secondaries and cool-down holds, then as last resorts one warm-up round,
2 sets of jumps and 3 sets on the main lifts; checked again after filling (`OVER_MAX` in `src/lib/generator.js`).

**Alternates know your equipment (v220).** Sources: the plan's own alternatives, BWS's (127 lifts, 524 alternates, every
gym lift has a home one), PJF's (27 moves), Griffith's levels (harder/easier), then the same movement and main muscle.
The swap list shows only what your home kit covers (Plans → Generate equipment) unless "Going to the gym today?" is on,
and says how many gym-only options it hid. A plan row your kit can't do is swapped when today's session starts
(`applyHomeKit` in `src/lib/gym_swap.js`, same order as above), with a note; the gym toggle puts it back.

**Session size:** 6-8 exercises fit 60 min. For 45 min, use 5-6. For 30 min, use 5 exercises,
mostly supersets, and cut isolation first (BWS express versions drop about 25% of sets).
This counts **working lifts**. Prep and mobility drills (1-2 sets, a minute each) are counted apart, the way
PJF and Griffith list 6-8 of them before the lifts.

### Rehab and mobility sessions (v206)

The lifting rule above doesn't fit a rehab plan or a mobility routine: those hold more, shorter items (Griffith's
Runners Mobility & Strength: 1-2 + 11 per 50 min; PJF Durability Code Prime: 10-33 rows a day, mostly 1-2 set
drills; the user's PT program: 15 exercises 3×/week). Cap them by **minutes and working sets**, not rows:

- **Two layers.** A short daily dose of 4-6 targeted moves (the LEAP gluteal-tendinopathy trial: 4-6 exercises
  daily, abductor strength and control of the knee falling in, beat an injection at 8 weeks; Mellor et al., BMJ
  2018), plus 2-3 strength days a week. In the app: Pelvic Reset + the hip warm-up daily, Hip Plan A/B 3×/week.
- **Strength day:** about 5 min of prep (2-3 drills), then **8-10 working moves, one per slot**, 50-60 min with
  the warm-up. Other versions of a slot are swaps, not extra rows.
- **Progress by load and steps, criteria-gated.** Tendons respond to load that rises slowly: harder steps every
  2-week phase (`HIP_LADDERS`), add weight when a set is easy two sessions running, and gate return-to-sport
  steps on measured left-vs-right numbers (Hip Check, 80% / 90%). Matches Personalised Hip Therapy (control and
  balance → resistance → sport-specific) and the criteria-plus-time hip arthroscopy protocols (ISHA, MGH).
- **Stretching dose:** about 5-10 min a week per muscle group gets most of the range gain (Thomas et al. 2018;
  a 2025 meta-analysis found nothing extra past ~10 min/week). Daily Mobility's 45 s a side most days is there.
- **One active plan at a time (v207).** Hip strength rides inside the training plan as a few hip moves
  (Lean & Tone: 1-2 moves on days 1-3, each riding in a superset next to an upper-body lift as active rest, the
  PJF / Griffith way; stepping up with the phase, mirroring `HIP_LADDERS`) instead of a second
  plan. The Hip tab is the check-in hub (daily dose, Hip Check, pain log, Back to Court); the full Hip Plan still
  runs on its own if started. Plan builds close with length-under-load holds + 7/11 breathing (Hip Plan included),
  and the day before a plan workout Daily Mobility adds at most one mobility move for tomorrow's main area when
  today's routine doesn't reach it (`PLAN_PREP` in `src/lib/daily_adjust.js`; providers keep targeted prep in the
  day's own warm-up, so this stays small).
- **One warm-up on lifting days (v210):** the hip warm-up and the plan's own prep merge (`mergeHipWarmup` in
  `src/lib/daily_adjust.js`): raise and mobilise from the hip list, then the plan's prep; a hip move the prep already
  reaches is dropped (it still checks off on the Hip tab), the long stretch holds ride on the cool-down when it holds
  the same area, and the hip-flexor hold is one round. Lean & Tone: 13 → 10 drills (days 1-2), 12 → 8 (day 3).
  The user is fine with more than 6 warm-up drills, not 13.
- **PJF dynamic warm-up (v234):** a one-tap choice on a lifting day. PJF's follow-along ("Dynamic Warm Up 2", Fat Don't
  Fly) plus karaokes, marches and pogos replace the walk and hip warm-up; the plan's own prep stays.
- **Jump rope and ankle weights (v234):** rope opens Lean & Tone Day 2 every week (two feet → boxer step → run in
  place) in place of the walk, and replaces Pogos on Day 3 in weeks 1-2. Day 2 never follows a Mon/Fri game, so a basketball
  week keeps it. Ankle weights load moves already there (side-hip lifts, side plank leg raise, week 5-6 bird dog);
  the rest are swaps, not extra rows.
- **Fewer exercises for adherence is weak evidence** (the 2 vs 5 vs 8 home-exercise trial found no compliance
  difference); the reason to cap is time and fatigue.

Sources: [LEAP](https://pmc.ncbi.nlm.nih.gov/articles/PMC5930290) ·
[Personalised Hip Therapy](https://pmc.ncbi.nlm.nih.gov/articles/PMC5036255) ·
[post-arthroscopy rehab review 2024](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11642080/) ·
[Thomas 2018](https://pubmed.ncbi.nlm.nih.gov/29506306/) · [stretching dose 2025](https://pubmed.ncbi.nlm.nih.gov/39614059/) ·
[Henry 1999](https://search.pedro.org.au/search-results/record-detail/1880).

## Progression (PJF style)

- **2-week microcycles.** Week 2 repeats week 1 with +5 s on holds, or +2 rounds/+5 min of cardio.
  Reps don't go up on a schedule: the coaches raise reps in only 0-26% of repeats. Lifts use double
  progression: once every set reaches the top of the rep range, add the smallest weight step.
- **A new phase every 2 weeks:** swap most accessories, drop strength reps by about 2 (8 → 6), and raise effort (8/10 → 9/10).
- **Main lifts** stay for the whole plan up to 6 weeks, and change every 4 weeks in longer plans (Nippard keeps exercises 4 weeks).
- **Add sets, not reps** (`set_ramp`): by the last phase the secondaries get one more set (1.1: strength,
  fat loss, durability), and the accessories too (1.2: muscle, athletic). The coach programs end about
  10% above their first week (1.6× in PJF's band program).
- **Sprints and plyos:** intensity goes 50 → 70 → 90 → 100% across the weeks, with more sets and longer rest as it climbs.
- **Deload:** none of the 15 coach programs writes one, and the research finds a planned week off
  doesn't help muscle and can cost a little strength. Only strength and muscle plans of 8+ weeks end
  with a deload week (sets halved, same weights). Otherwise deload when the logs show a drop.
- **Moving up a level:** when a movement stops reaching an 8/10 effort and is pain-free, move to the next variation.

## Adjusting from the logs

A written plan says what to do; [`src/lib/adapt.js`](../src/lib/adapt.js) says what weight to use
today, from the last 3 times the lift was logged (in any plan). The workout card shows it as
"Today: 105 lb × 8 · ↑ 5 lb: every set hit 10 last time" and prefills the sets with it.

- **Double progression:** every set at the working weight reached the top of the rep range → add
  the smallest step (5 lb; 2.5 lb on dumbbells under 15 lb) and aim for the bottom of the range.
  If the step is over 10% of the load, aim for 2 more reps first.
- **Under the range two sessions running** at that weight → about 8% lighter, then build back.
- **14+ days since last time** → about 90% of the last weight.
- **Otherwise** same weight, beat last time's reps. The heaviest weight logged is the baseline, so a
  weight changed by hand carries forward.
- **Bodyweight** at the top of the range on every set → move to a harder version.
- **Deload when the logs say so:** 3+ lifts in today's session dropping → a banner suggests a deload
  week (half the sets, same weights). No plan schedules one except 8+ week strength/muscle plans.

`node data/check_adapt.mjs` checks these rules.

## Exercises the coaches pick

`python3 data/learn_patterns.py` also records which exercises each goal's coach programs use
(`goals.<goal>.exercises` in data/learned_patterns.json: name → how many of its programs use it).
The generator prefers them, scaled by that share: a BWS staple used in 8 of 9 muscle programs
(bench, low-incline DB press, DB RDL, face pulls, chest-supported row) clearly beats a one-off,
while one PJF program's pick only nudges, so volume balancing still decides. Strength borrows the
BWS list. Names marked "last resort" in the catalog are pushed down, and a slot's first muscle wins a
tie ("chest, triceps" → a chest move). Upper A/B and Full Body A carry a chest accessory (BWS: 9-15
chest sets a week; plans were at 6).

## In the plan preview

- **Why each pick:** every exercise says why it's there ("Main lift, kept from the last phase",
  "Core early, to switch it on", "Groin injury prevention", "one you swap to or add", "level 2 for
  phase 3", "Stretch for today's quads").
- **Compared with the coaches** ([`src/lib/compare.js`](../src/lib/compare.js)): weekly sets per
  muscle against the min–max of the coach programs for the goal (data/learned_patterns.json), their
  ranges scaled to the plan's days a week, and plain sets a session against theirs. Strength has no
  coach program to compare with.
- **Go easy on** (`easy_on`): hip, knees, lower back or shoulders leaves out moves that commonly load
  the area (lunges and deep hip positions; jumps and landings; heavy barbell hinges and rows; overhead
  pressing and dips), in lifts, warm-ups and cooldowns. Required moves stay, in a version that avoids
  the area where one exists. Only ever chosen by the user; nothing turns it on automatically. Not medical advice.

## +1 set when a lift keeps climbing

When a lift has gone up two sessions running and every set hit the top of the range again, the
card offers **+1 set** for today (up to 5, not while the check-ins say you're beat): volume goes
where it's working, the research report's volume rule.

## A week that follows what you did

A Mixed Week of one training program plus a recovery program (Lean & Tone's suggested week: Mon Tue
train, Wed Recovery & Mobility, Thu Fri train, Sat Recovery & Mobility, Sun rest) follows what you
finish, not the weekday. The program's days keep the pairs the week puts them in (Days 1+2 strength,
Days 3+4 power and conditioning), and recovery comes after the last day of each pair (Day 2, Day 4), so
the power day always follows a recovery day. Rest slots stay rest; a finished session keeps its day; a
missed day just pushes the order back. Starting on a Tuesday, for example: Thu Day 2, Fri recovery,
Sat Day 3, Sun rest, Mon Day 4, Tue recovery, Wed Day 1… ([`src/lib/week_flow.js`](../src/lib/week_flow.js),
`node data/check_week_flow.mjs`).

## Basketball week (Lean & Tone + pickup Mon & Fri)

Pickup basketball is sprints, jumps and cuts, so the games replace Lean & Tone's jump work and treadmill
time rather than adding to them (`basketball_week` in `data/build_lean_tone.py`): Sun rest · Mon 🏀 ·
Tue Day 1 · Wed Day 2 · Thu Recovery & Mobility · Fri 🏀 · Sat Day 3 + Day 4's band circuit (one session
finishes both days; Day 4's 25-min treadmill is what the games replace). Set it when starting Lean & Tone
("🏀 With basketball Mon & Fri") or in Edit week ("🏀 Basketball week", keeps your place).
- **Game days:** Today shows ▶ Warm-up (the Basketball Warm-up) and two icons, a basketball with a green ✓ (played) and a faded one with a red ✕ (didn't play), with ↺
  Undo. A game is saved as a session (`src/lib/game.js`), so it counts toward the streak and This week.
- **Played:** the next day's workout drops its jumps and hard intervals (power moves, sprint / Zone 4
  finishers), and Daily Mobility treats the game as impact work for the tendons.
- **Recovery the day after a game** comes from four places: Daily Mobility (the card says "Recovery from
  yesterday's game built in": pogos become a balance hold, extra stretch sets for the quads, calves and hips),
  a workout with no jumps or hard intervals, a warm-up with no pogos, skips or sprint drills (the hip warm-up,
  then the day's own), and the day's cooldown holds and 7/11 breathing. The basketball week has one recovery
  session fewer than the standard week (Friday's game takes it), covered by that lighter Saturday, Sunday's
  rest and Daily Mobility every day; the check-ins still bring the lighter-week advice if games leave you drained.
- **Didn't play:** nothing is dropped, so Saturday keeps Day 3's swings, bounds and intervals; Today
  suggests 25 minutes of easy cardio.
- The "two on, recovery" order still follows what you finish (`src/lib/week_flow.js`): a game or rest day
  starts a fresh run.

## Basketball warm-up

About 10 minutes before the user's 5:45 pickup games (`data/build_basketball_warmup.py`, program
`basketball_warmup`): two moves at home (the low-back reset), then RAMP on court — raise (jog, cariocas),
mobilise (World's Greatest Stretch, sprinter mobility, lateral lunge, hip airplanes, ankles), activate
(single-leg balance for ankle sprains, glute bridge), build to game speed (skips, pogos, lateral bounds,
3 × 10 yd at 60/80/95%). Opens from a "🏀 Basketball warm-up" line in the Daily Mobility card on Mon, Wed
and Fri (`#/routine/basketball_warmup`), next to the plan; side routines don't show the gym toggle, band
setup or day arrows. Its jumps and sprints count as impact for the next day's Daily Mobility.

## Hip warm-up inside the workout

When the hip plan is in use, its warm-up (walk or bike, Cat-Cow, pelvic tilts, the hip stretches) is the
workout's warm-up on the Lift screen, in place of the generic one; a program's own warm-up follows it.
Checking a move there checks it on the Hip tab too (`hip_logs`), and the other way round. Today has no
separate hip box on workout days (the workout card says "hip warm-up first"); on a day with no workout
it's one line. Daily Mobility doesn't get it.

Cards stay light: the workout card is the day's name, one quiet line and the buttons; Daily Mobility is a
badge, at most one short line, and the buttons (what changed for yesterday is on its workout screen).

## Home order

Today's cards come in the order you set with **Customize Home** (👤 at the top right of Today): ↑ ↓ to move a
card, Shown / Hidden to choose what's there, Reset to default. Saved as pref `home_layout`
([`src/lib/home_layout.js`](../src/lib/home_layout.js), `node data/check_home_layout.mjs`). Default:
Today's Workout, Daily Mobility, Calories, Last week (Mondays), Tips, Body weight. Three optional cards
start hidden and are turned on there ([`src/lib/home_extras.js`](../src/lib/home_extras.js),
`node data/check_home_extras.mjs`): **This week** (workouts done of planned, Mon–Sun, Daily Mobility
days, activity minutes), **How you've been feeling** (the last finish-screen check-ins, anything that
hurt in two weeks, the lighter-week advice) and **Weight** (7-day average vs the week before, and the
weight chart). The optional cards keep to a title row and a line or two.

The weight chart ([`src/lib/weight_chart.js`](../src/lib/weight_chart.js), `node data/check_weight_chart.mjs`)
is shared by that card and the Body tab: ranges 1M · 3M · 6M · 1Y · All (remembered), the 7-day
average as the line, each weigh-in a faint dot, grid lines with weights, your goal pace dashed, the
change and lb/week for the range, and tap a dot for its date and weight. Profile & goal, Log weight, Customize Home, Workout reminders (calendar)
and backups live behind the 👤 button at the top right of Today, so hiding a card never hides them.


Daily Mobility runs next to whatever program is active, from its own card on Today (mockup:
[`docs/mockups/daily_mobility_card.png`](mockups/daily_mobility_card.png); state and streak in
[`src/lib/daily_card.js`](../src/lib/daily_card.js), `node data/check_daily_card.mjs`). It opens at
`#/daily`, the Lift screen with Daily Mobility's own A → B → C position, so the training program's
day never moves. It replaced the old daily mobility checklist on the Move tab and rest days.
- **Not started:** today's day, about how long, the streak, what changed for yesterday's training,
  **Start** (opens the first move) and **Skip today**.
- **Started:** moves done, a progress bar, the next move, **Resume**.
- **Done or skipped:** one line. Skipping keeps today's day for tomorrow and ends the streak.
- **Streak:** on Today's Workout (in place of the program label): days in a row you trained, any finished workout or Daily Mobility (Daily Mobility on a rest day keeps it going). Today not done yet doesn't break it; a day with nothing finished does. `activeStreak` in `src/lib/daily_card.js`.
- If Daily Mobility is itself the active program, the card is hidden (Today's Workout already shows it).

## One move, once a day

Daily Mobility, the hip plan's warm-up / Pelvic Reset and workouts like Recovery & Mobility share
moves (Cat Cow / Cat Camel, posterior pelvic tilt breathing, the half-kneeling hip flexor stretch).
Once a move is done in one of them today, the others show it as done there
([`src/lib/same_move.js`](../src/lib/same_move.js) matches names, `node data/check_same_move.mjs`;
[`src/lib/moves_today.js`](../src/lib/moves_today.js) gathers today's sessions and hip check-offs):
- **Hip tab:** the move shows checked, "✓ Done today in Daily Mobility", and counts toward the hip
  warm-up on Today. Nothing extra is written to the hip log.
- **Workouts:** the row says "✓ Done today in …" with **Mark done**, which fills its sets as done and
  marked as counted from there ("✓ Counted from …"). Warm-up moves done elsewhere show as done, and
  the Start flow skips them.
- A counted set never counts as a source for another place, and skipped sessions don't count.


When today's Daily Mobility session starts ([`src/lib/daily_adjust.js`](../src/lib/daily_adjust.js),
`node data/check_daily_adjust.mjs`), it reads yesterday's logged training (not yesterday's mobility,
not skipped sessions):
- **Jumps, sprints, landings or a heavy leg day** (9+ leg sets): pogos come out (or become a single-leg
  balance hold when the routine has none). Tendon and elastic loading is spaced across the week, not daily.
- **Each area trained directly (4+ working sets)** gets one more set (max 3) of today's holds and
  mobility moves for it: stretch what was worked, like generated cooldowns.
- **Moves you marked 👍** come back for a sore or worked area (max 2), only mobility, stretch, balance or
  unloaded moves (a Peterson lunge, not a loaded split squat).

**7/11 breathing closes the session, never the middle** (v195). It's a nervous-system calm-down: PJF ends every
session with it, and so does Daily Mobility now (after the balance finish, and after a recovery day's walk). Posterior
Pelvic Tilt Breathing on Day B stays where it is: that's a positional pelvic reset, not the calm-down.

**Done vs Next → on an exercise** (v196): **✓ Done** ticks every set left, through the normal ✓ (numbers carried
down, timers, Hip tab). **Next →** on an unfinished exercise marks the sets you left blank as *skipped*: never logged as
done, so progression and learning only see what you did. Same for a superset or circuit as a whole.

**Daily Mobility looks both ways.** It also reads tomorrow's slot in your week (`prepForTomorrow`):
- **The day before a game** (Basketball or another sport label): up to 3 prep moves for what a pickup game
  loads most, skipping any today's routine already covers: **Hip CARs** (hips through full rotation),
  **Adductor Rock Back** (groin strains are the classic pickup injury) and **Hip Hinge Ankle Rocker** (ankle
  dorsiflexion for cutting and landing). Low intensity, no extra jumping, so you arrive loose, not tired.
- **A day with no workout is a recovery day**, built the way PJF builds one. The Durability Code runs
  Lower → Upper → *Recovery + Correctives* (foam roll, correctives, easy locomotion, a hold, Zone 2), so
  recovery work is planned off the training before it, not left to a generic routine. Rest & Recover is
  Daily Mobility plus that day's recovery block (v193):
  - **PJF's 5-min Foam Roller Circuit first.** After a training day the time goes to what was worked
    (regions with 4+ sets yesterday, ~60 s each). Rolling after training slightly lowers next-day soreness
    ([Wiewelhove 2019](https://pubmed.ncbi.nlm.nih.gov/31024339/)), which is what the day after heavy legs needs.
  - **After a big day, no standing split-stance work:** Split Stance Lunge Overhead Reach becomes PJF's
    Rolling Arm Bar w/ Screwdriver Rotation (the same reach and rotation on the floor, from their recovery day). (v194)
  - **After a big day (9+ leg sets or jump work): a 20-min Zone 2 walk as a row you tick** (swap to a bike),
    not just a note. It also checks off the hip plan's walk.
  - Home's card shows it: "Daily Mobility + foam roll + 20 min walk · 39 min".
  - **Swap lists for mobility moves only show mobility moves** (`isGentle` in `src/lib/taxonomy.js`): no
    loaded chops or landmine rotations because they share a "rotation" tag. Ties between the many drills
    tagged "hip flexors, glutes" break on plane and on name words (half kneeling, reach, rotation…). (v194)
  - *Why this was missed before (v181-v191):* the adjustments were added one request at a time (pogos,
    +1 set, game prep, hip fold) and never checked against how the source programs build their own recovery
    days, and the research note had filed foam rolling as "a warm-up tool". Rule: when Daily Mobility gains
    a new case, check what PJF/BWS/Griffith do on that kind of day first.
- A training day tomorrow adds nothing: that day's own warm-up prepares it.

**No workout today, hip warm-up folds in** (`foldHipWarmup`): on a rest or recovery day (a labelled slot that isn't a game,
which has its own warm-up), the hip plan's warm-up joins Daily Mobility instead of being a separate list. Only its moves
the routine doesn't already cover are added (Cat Camel covers Cat-Cow, any hip-flexor hold covers the hip-flexor stretches,
pigeon or figure-4 covers the piriformis, any hamstring move covers the hamstring stretch); the walk is never added, but the recovery
walk (after a big day) checks it off. Ticking an added move, or a row that covers one, checks it on the Hip tab. Home hides the
separate "Hip warm-up" row those days (it comes back if Daily Mobility is skipped).

**Rest day on Home:** Today's Workout *is* Daily Mobility: "😴 Rest & Recover · Daily Mobility + foam roll · Day A · 19 min" with
Start / Skip today, and no separate Daily Mobility card. The Home cards don't explain the adjustments (the user
didn't want that text); the routine's own screen says what changed.

A note at the top says what changed and why. A rest day after an easy day changes nothing. The adjustment is
decided once, when the day's session starts.

## How did it feel? (finish screen)

Saves as you tap and type; **Save & finish** saves the note and goes back to Today.

**How hard was it?** 5 steps on Borg's CR-10 / session-RPE scale, two RPE points each: Very easy (1-2), Easy (3-4),
Just right (5-6), Hard (7-8), Too much (9-10). Saved as `feel.effort5`; `feel.effort` keeps the old 3-way word
(1-2 easy, 3-4 right, 5 hard) and old answers map across (`effortOf` in feel.js). Only **Too much** counts toward
the lighter-week advice: Hard is a normal training day.

**Each move: 👍 / 👎** lists every move in workout order (not only the ones with logged sets): 👍 = helped or
felt great (`helped`), 👎 = hurt (`hurt`), neither = fine. One or the other per move.

Energy has 5 levels
(Drained, Low, OK, Good, Strong; check-ins saved on the old 3-level scale map across). The note is read on
the phone ([`src/lib/feel.js`](../src/lib/feel.js), `node data/check_feel.mjs`), and the screen says what
it took from it:
- **sore** areas (quads, hip flexors, hamstrings…): Daily Mobility adds a set of their stretches the
  next day (and the same day, if it hasn't started), and Today's "How you've been feeling" lists them for 3 days.
- **pain** in an area: listed with the exercises you marked as hurting, for two weeks.
- **tired** (slept badly, drained…): counts toward the lighter-week advice, like Too much, Drained or Low.
Soreness isn't a bad sign and doesn't count toward the lighter-week advice.

**👍** marks moves that worked for you (the Peterson lunge that loosened sore
quads). New plans favour them (`learn.js` favourites), and for 30 days Daily Mobility adds up to 2 of them
when their area is sore (from a note) or was trained hard the day before (`daily_adjust.js` `helpedMoves`).

A knee only counts when the note says the knee itself is sore or hurts ("from above the knee up to the
hip flexor" names the quads and hip flexors).

**⌚ Calories from your watch** (Garmin): logged as that day's Strength activity, the same as Home's + Activity, so it
raises the calorie budget. One entry per workout (`cardio.session_id`): editing replaces it, clearing or deleting the
workout removes it. No automatic Garmin sync: Garmin only opens its data to approved business partners, and a web app
can't write to Health Connect, so the watch keeps heart rate and calories and Fit Tracker keeps sets and the plan
(paste Share summary into the Garmin activity's notes to have both in one place).

**Share summary** sends a short text of the workout (best set per exercise, PRs, time) through the
phone's share sheet, or copies it.

## Learning from your logs

[`src/lib/learn.js`](../src/lib/learn.js) works out a personal profile from the last 12 weeks of
logged workouts, on the phone, with no AI service: plain counts and trends. It needs 6 logged
workouts before anything changes; the Plans tab shows it under "What the app has learned".

| Learns | From | Changes |
|---|---|---|
| Exercises you avoid | Swapped away from 2+ times (more than done), or left undone most times | Generated plans leave them out |
| ♥ Favourites (you mark them, no logs needed) | ♡ on the exercise screen or ⋯ menu | Both builders pick them first, ahead of everything learned |
| What you swap to, and add | Swaps and added exercises | Generated plans prefer them |
| What's progressing or stalled | Weekly trend of each lift's estimated max (3+ sessions) | Progressing picks preferred; stalled accessories rotated |
| Trend per muscle | Average of its lifts' trends | Shown; for the volume rule next |
| How fast you outgrow ranges | Share of exercises where every set beat the top by 2+ | At 30%+, weight targets jump twice as far when you do it again |
| Real session length | First to last logged set (each set now stores its time) | Generate starts at the closest session length |
| When you train | Weekdays trained and skipped, sessions a week | Generate starts at your usual days a week |

`node data/check_learn.mjs` checks it.

## Warm-ups cover the day

Every body region the day works with 2+ exercises (push, pull, legs & hips, core) gets at least one warm-up move.
Hip-focused prep alone isn't enough on a full-body day: add a push (push-up to pike, push-up to shoulder airplane) and a
pull/shoulder move (band pull-aparts, rolling shoulder armbar, light banded lat pulldown). `check_program.mjs` warns on
gaps, the generator builds warm-ups from the day's exercises, and `generate_plan.mjs --sanity` checks it.

The user's collected moves (his hip and low-back lists and saved reels, catalog source `daily`,
added by `data/build_daily_mobility.py`) are ordinary warm-up options: eligible like any other
warm-up move, with no preference.

## Progression by level (Griffith style)

Griffith's 8-week TrainHeroic plan never explains its progressions, but they are consistent:

1. **2-week blocks.** Each exercise runs twice; week 2 adds a little (10 s → 15 s holds, 8 → 12 reps, pogos 20 → 30, carries 40 → 50 → 60 ft).
2. **Each new block moves the movement one step up:** isometric/supported → loaded → elevated or single-leg → dynamic or plyometric.
   Split squat: landmine iso → Bulgarian → FFE dumbbell → FFE floating heel / KB drops. Adductors: side-bridge scissor → 90/90
   Copenhagen → straight-leg Copenhagen → dynamic Copenhagen. Push: push-up to shoulder airplane → plyo push-up to pike →
   plyo push-up to shoulder airplane.
3. **Warm-ups progress too:** band-assisted (distractions, floss) → active control (Figure 4, wall hip circles) → loaded and
   dynamic (loaded hip airplane, two-leg drop into split squat). Every day opens with 2–3 prep moves; later weeks add a mobility block.

In the catalog this is the `level` tag (1 beginner, 2 intermediate, 3 advanced; Griffith's moves are levelled by the week
they first appear: weeks 1–2, 3–6, 7–8) plus `progresses_by`. BWS-style lifts progress by load; variation moves progress by level.
The generator moves variation slots up a level per phase so the last phase lands on the person's level, and the Swap menu
offers the same movement one level harder or easier. A person can be at different levels on different movements: swap up
wherever you're already there.

## Mobility with control (Portia Mitchell, FRC, Knees Over Toes)

Coaches who train pro athletes for mobility agree with Griffith on one point: range you can't control doesn't count.
Their work adds four habits, and their moves are in the catalog (`data/build_coach_moves.py`, research in
[portia-mitchell-and-similar.md](research/portia-mitchell-and-similar.md)):

1. **Active range before passive stretching.** Lift the limb through the range yourself, slowly, without
   compensating: Portia's seated bench hip lift-outs and leg lift-overs, FRC's Hip CARs and 90/90 lift-offs.
   These are warm-up moves (`role: warmup`, `pattern: mobility`).
2. **Single-leg control on an unstable base.** Brace first, then balance, then add a knee drive, a hooked kettlebell
   or an overhead bottoms-up kettlebell (BOSU series, levels 2 → 3). That is a variation ladder, like Griffith's.
3. **Load the end range.** Adductors take load at length (kettlebell half-kneeling adductor rock, kettlebell lateral
   lunge reach, Copenhagen) because groin trouble comes from tissue that can't handle load, not "tightness".
4. **Feet, ankles and shins count.** Banded dorsiflexion, tib raises and the Patrick step build the bottom of the chain
   the knees and hips sit on.
   Lean & Tone (v236) has Tib Raises in Day 4's band circuit and the step-down (Patrick Step, the same move as Griffith's
   Poliquin Step Down) in the lower-body warm-ups. The other ATG moves are swaps and generator options.

Dosing as these coaches run it: slow and controlled, 5–8 each side, holds 20–30 s, CARs 3 slow circles each way.
In plans, they're options in the same pools as everything else (no preference): the warm-up builder can pick the
active-range moves, and the Swap menu offers them as same-pattern neighbours.

## Exercise choice

- Pick by `pattern` and `role` first, then `primary_muscle`, then the equipment available
  ([EXERCISE_TAXONOMY.md](EXERCISE_TAXONOMY.md)).
- Substitutions stay in the same pattern and the same primary muscle. BWS alternates match the primary muscle 90% of the time.
- **Athletic and durability goals** add hip-building work every session: Copenhagen, single-leg balance, rotation, lateral lunge, landing and deceleration (`hip_focus`). This builds the hip up; nothing is excluded for it.
- No exercise repeats within a day. Main lifts stay the same within a phase, and accessories rotate between phases.

## Generator

**Extensive test:** `node data/test_generator.mjs` (add `--report` to write
[GENERATOR_TEST_REPORT.md](GENERATOR_TEST_REPORT.md)) runs 2,700 plans: every goal × 2-6 days × 30/45/60
min × 4 kits (bodyweight, home dumbbells, home plus, gym) × level 1-3 × 4/6/8 weeks, with random focus, jumps,
"go easy on", a learned "avoid" and favourites on a third of them. Hard rules (must pass): no repeats in a day,
3+ working exercises, video, equipment, level (one level up only for required moves or when nothing at the
level fits, and then the why line says so), "go easy on", no "last resort" picks, sets and reps/time, supersets
of 2+, pair rest, the time box, jump contacts, warm-up coverage, cooldown by goal, deload only where the rules
say (and it halves the sets), required moves per week, a learned "avoid" stays out unless it's the only fit,
the last phase keeps its lifting sets (within 8%; athletic exempt), same seed → same plan. Quality is reported:
coach range and coach-exercise share by goal, session length vs asked, muscles trained twice a week,
push:pull, variety. "Trained twice a week" counts a day when the muscle gets 3+ fractional sets (main
muscle 1 per set, helper muscles 0.5: a squat trains glutes, a row trains lats and upper back).

**Stand-in videos stay out:** a move added with another move's demo (`video_from`, marked
`video_standin` in library.json: the Daily Mobility and HoopStudy moves listed in [TODO.md](TODO.md)) is never
picked by the generator (main slots, warm-ups, cooldowns, fill, required moves) or offered as a gym swap until it
has its own video; `enrich_program_videos.mjs --apply` clears the mark. The test fails on any stand-in pick.

**Coach programs it learns from** (`data/learn_patterns.py`): PJF, BWS, Griffith/TrainHeroic and, since
2026-11-11, HoopStudy's 8-week in-season program for the athletic goal.

**Every generated plan comes with a week** (`suggested_week`, offered as **Set up my week** when you start it):
training days spread out with Sunday rest, never three hard days in a row, Recovery & Mobility on spare days
(3 days: Mon/Wed/Fri; 4 days: Mon Tue Thu Sat). It then runs with the week-flow rules (recovery after each pair).

**Sports days** (Generate a plan → Sports you play → 🏀 Basketball and the game days; `--basketball 1,5`
on the command line): pickup games are sprints, jumps, cuts and intervals, so with games in the week the plan
- leaves out hard-interval finishers (Zone 2 instead), and with 2+ games a week no jumps, sprints or speed
  days anywhere (warm-ups aside);
- caps workouts at 7 minus the games (6 workouts + 2 games won't fit a week) and says so;
- comes with its week laid out ([`src/lib/week_plan.js`](../src/lib/week_plan.js), `node data/check_week_plan.mjs`):
  games on their days, Sunday rest (or the first free day), no leg-heavy day right before a game, no three hard
  days in a row, Recovery & Mobility on days left over; Day 1 may fall mid-week so the upper days sit before
  the games, and the start sheet sets the date to Day 1's weekday and offers **Set up my week**.
On the days themselves the same app rules as Lean & Tone's basketball week apply: ✓ / ✕ on game days, no jumps
or hard intervals the day after a game, Daily Mobility built for game recovery, recovery after each pair.

**Recent check-ins set the starting size:** when 2 of your last 3 finished workouts were Too much, Drained, Low
or had a tired note (`learn.js` fatigue), a new plan's first phase has one set fewer on secondary, accessory and
core work (never under 2; main lifts and required moves unchanged) and fills to a lower time mark, about a
fifth to a quarter fewer sets; the plan and week 1 say why, and phase 2 is back to normal. Works from the
check-ins directly, before the profile has 6 workouts.

**Filling the time asked** (`rules.fill`): a day under 85% of its minutes gets up to 3 accessories for the
muscles trained on the fewest days this week (an upper day stays upper, a lower day lower), then one more
set on the secondary and main lifts. Chosen once per phase, so the weeks of a phase match; a later phase
adds at least as much as the one before (the last phase never has fewer sets). The warm-up and cooldown
are redone to cover what was added. 2026-11-11, same 2,700 plans: twice a week 81% → 94%, average session
81% → 90% of the time asked, days under 55% 7% → 3% (all of those are bodyweight-only upper days: without
a band, bar or dumbbells there's little to pull with).

`src/lib/generator.js` turns these rules into plans, both in the app (Plans → Generate a plan)
and in node (`node data/generate_plan.mjs`). `--sanity` runs every goal × days × minutes ×
equipment combination and checks for:
- repeated exercises within a day
- exercises without a video
- equipment you don't have
- sessions over the time box
- big muscles under half their weekly target
