# Footwork program - DO NOT BUILD. FKH already has two.

**Conclusion, 2026-12-04: this program was proposed, drafted twice, and then withdrawn.** Kept as a
record, because the way it died is more useful than the plan was.

FKH already ships a footwork program. Two:

| program | weeks | ages | drills |
|---|---|---|---|
| `first-step-explosion` | 4 x3 | 9-17 | **18 footwork + 18 finishing, ZERO athleticism** |
| `first-step-explosion-2` | 4 x3 | 11-17 | **36 footwork, nothing else** |

Between them they use **19 of the 21** footwork drills, including all six advanced ones. The
sequel is a pure advanced footwork program. A new `footwork-first` would have been a near-duplicate
of `first-step-explosion`, built from the same drills, sitting next to it in the same picker.

**Why nobody saw it: the name.** "First Step Explosion" sounds like jumping and sprinting, so
Legends' mirror had both filed under `athleticism` - a hand-assigned label nobody checked. Every
other program filed as athleticism is 100% athleticism drills (jump-higher 36/36,
bodyweight-beast 27/27, band-strength 36/36, jump-rope-basics 36/36, varsity-athlete 27/27). These
two were the only wrong labels in the catalog, and they were wrong in the one direction that hid a
whole department.

That is the **merge-field picker a third time in one session**, and the first two were in code. This
one was in the DATA: a capability filed under a name that describes something else. The question
that found it was not "is there a footwork program" - that returns nothing - it was **"who already
uses these drills?"** Ask that before building anything from a catalog.

The fix was two lines in Legends' `scripts/seed/_export-fkh-blocks.mjs`:
`first-step-explosion` and `first-step-explosion-2` are `footwork`, not `athleticism`. A footwork
goal now answers with First Step Explosion and its sequel.

**Two footwork drills still have no program home**, which is real but small: `flab-duck-in`
(Duck-In & Seal) and `sackmann-footwork` (Footwork Foundation). Content for the founder, not a
program.

---

Everything below is the withdrawn draft, left intact for the measurements in it - the dose/repeat
split between strength and skill programs, and the hole in `verify:programs`. Both still true.

---

An **add-on to FKH's existing program system**, like `in-season-hooper` before it: one normal
`PROGRAMS` entry reusing the catalog's drills, videos, badges, pathways and
`verify-programs` safety rules. Ships on founder approval.

**Why:** footwork is the only department in FKH's catalog with drills and no program - 21 drills,
zero plans - and it is a department the Legends rubric does not score, so "work on your footwork"
is an ordinary coaching ask with nowhere to go. Every one of the 21 already has film and cues, so
v1 needs **no new drills and no video enrichment**.

## Credit and rights

No permission needed. Original FKH program built from FKH's own drills. Four of the 21 come from
DJ Sackmann / Footwork Lab imports that are already in the catalog with their public videos.

## The entry

| Field | Value | Why |
|---|---|---|
| `id` | `footwork-first` | |
| `name` | Footwork First | |
| `emoji` | 👣 | |
| `color` | `#8b5cf6` | Unused by any current program. |
| `duration` | 4 | `PROGRAM_WEEK_TIERS` `[1,2,2,3]`, the house pattern for a 4-week skill program. |
| `daysPerWeek` | 3 | Every skill program in the catalog is 3, and `programSessionScheduleDays(3)` is `[0,2,4]`. |
| `ageRange` | **`[11, 17]`** | **See the age decision below. This is the one real change from the cold draft.** |
| `equipment` | `["basketball", "hoop"]` | `verify-programs` 2a: must list everything the drills need and nothing they don't. `flab-shot-fake` and `flab-step-through` are `basketball + hoop`; the other 19 are `basketball`. Drop those two from the plan and the `hoop` entry FAILS. |
| `badgeId` | `pgm-footwork-first` | Must also be added to `BADGES_DEF` - `verify-programs` rule 1 asserts it. |
| `level` / `advancedOf` | 1 / none | A sequel (`footwork-first-2`) is the obvious follow-up but is not proposed here. |
| `desc` | Stop getting called for travels and stop getting stuck. Learn to stop on balance, pivot either way, and attack off a jab or a rip. | |

### Pathway and kind

- `PROGRAM_KIND`: `"skill"`, matching every other skill program.
- Register in `developmentPathways.js` so Coach FKH recommends it, and in `pathRegistry.js`.
  No `requires` link, for In-Season Hooper's reason: it would break the Up Next road asserts.

## THE AGE DECISION, and the verifier cannot make it for you

`ageRange` is `[11, 17]` and not `[9, 17]`, because **all six of the T3 drills in week 4 are rated
`[11, 17]`**: `fw-react-closeout`, `fw-jab-counters`, `fw-hopstep-reads`, `fw-sweep-speed`,
`fw-pivot-gauntlet`, `fw-transition-stop`.

`verify-programs` has exactly the rule that should catch a mismatch:

```js
if (!isLandingDrill(id)) continue;
if (meta.ageRange) assert(meta.ageRange[0] <= prog.ageRange[0], ...)
```

**It cannot fire here.** `isLandingDrill` needs `movementType` of `elastic` or `deceleration`, and
every one of the 21 footwork drills is `movementType: "skill"`. So a footwork program declaring
`[9, 17]` while week 4 is 11+ passes the gate in silence - the check is real, it is correct, and it
is structurally unreachable for this whole department. Said plainly rather than worked around.

Two honest options, and this one needs the founder:

- **A (proposed): `[11, 17]`.** Truthful about week 4. Costs the 9s and 10s the whole program.
- **B: `[9, 17]`, with weeks 1-3 only, and the six T3 drills held for `footwork-first-2`.** Reaches
  the younger players, who are the ones most likely to be travelling, and gives the sequel a real
  job. Needs the drills' own `ageRange` respected, i.e. a 3-week program on `[1,2,2]`.

B is probably the better product and A is the smaller change. **Founder's call.**

## Weeks

Each week's sessions are **distinct**, with no per-week `dose`, which is FKH's house style for
every skill program - see the measurement at the bottom. The dose is each drill's own catalog
`sets`; what climbs week to week is the difficulty of the pattern, not the volume.

### Week 1 - T1 Foundation
Goal: stop on balance and pivot both ways without looking down.

| Session | Focus | Drills |
|---|---|---|
| S1 | Stop and Hold | `fw-jump-stop`, `fw-triple-threat`, `fw-front-pivot` |
| S2 | Pivot Both Ways | `fw-front-pivot`, `fw-rev-pivot`, `fw-jump-stop` |
| S3 | Triple Threat | `flab-triple-threat`, `fw-triple-threat`, `fw-front-pivot` |

### Week 2 - T2 Application
Goal: move the defender first. Jab, rip, sweep.

| Session | Focus | Drills |
|---|---|---|
| S1 | Jab and Go | `fw-jab-series`, `flab-jab-series`, `fw-triple-threat` |
| S2 | Rip and Sweep | `fw-rip-through`, `fw-sweep-go`, `fw-front-pivot` |
| S3 | Footwork Foundation | `sackmann-footwork`, `fw-rip-through`, `fw-jab-series` |

### Week 3 - T2 Application
Goal: fakes and counters, from a live catch.

| Session | Focus | Drills |
|---|---|---|
| S1 | Shot Fake | `fw-shot-fake`, `flab-shot-fake`, `fw-jab-series` |
| S2 | Step Through and Rocker | `flab-step-through`, `flab-rocker-step`, `fw-sweep-go` |
| S3 | Seal and Finish | `flab-duck-in`, `flab-step-through`, `fw-rev-pivot` |

### Week 4 - T3 Game-Speed
Goal: read it, then move. Same feet, now against a defender.

| Session | Focus | Drills |
|---|---|---|
| S1 | Read the Closeout | `fw-react-closeout`, `fw-jab-counters`, `fw-sweep-speed` |
| S2 | Pivot Under Pressure | `fw-hopstep-reads`, `fw-pivot-gauntlet`, `fw-transition-stop` |
| S3 | Everything, Live | `fw-react-closeout`, `fw-pivot-gauntlet`, `fw-sweep-speed` |

All 21 drills are used, each at least once; nothing repeats inside a session.

## Safety

- **Landings: zero.** No footwork drill is typed `elastic` or `deceleration`, so the
  `LANDING_LIMIT = 80` rule and the 48-hour jump-day spacing never engage. That is correct for
  pivots and jab steps - and it is the same fact that disables the age check above.
- **Rope: none.** 2b does not apply.
- Six of the 21 (`flab-*`) carry equipment but **no `impactLevel`, `movementType` or `ageRange`**.
  Worth filling in regardless of this program: they are invisible to every meta-driven rule.

## Ship checklist

1. Add the `PROGRAMS` entry, `PROGRAM_WEEK_TIERS["footwork-first"] = [1,2,2,3]`, `PROGRAM_KIND`.
2. Add `pgm-footwork-first` to `BADGES_DEF`.
3. Register in `developmentPathways.js` + `pathRegistry.js`.
4. `npm run verify:programs` (baseline: 31 programs OK), then `verify:path-gates`,
   `verify:coach-agent`, `verify:regressions`.
5. In Legends: `node scripts/seed/_export-fkh-blocks.mjs` and add `footwork-first: "footwork"` to
   `PROGRAM_AREA` (the exporter refuses an unmapped program rather than guessing), then
   `add-fkh-exercise-skills.mjs`, then `import-fkh-blocks.mjs`. A footwork goal then has a plan.

## What the plan-builder skill actually changed - the measurement

The plan was written twice on purpose: once cold, then again after reading
`add-workout-plan/SKILL.md`, `PROGRAM_DESIGN.md`, `ADDING_A_PROGRAM.md`, the In-Season precedent
and `verify-programs.mjs`. The cold draft is frozen at
`29fbb022d8d617707281610cb490bb92f360243e7891908a90d5a5c03b07fc04`.

**The skill's headline progression rule would have made this program worse, and the data is why.**
`PROGRAM_DESIGN.md` says 2-week microcycles: each exercise runs twice, week 2 repeats week 1 with a
small step up, and doses climb. FKH's own catalog splits exactly by KIND:

| | dosed sessions | distinct session drill-sets |
|---|---|---|
| strength / jump / athleticism (in-season-hooper, jump-higher, bodyweight-beast, band-strength, own-the-glass, varsity-athlete, jump-rope-*) | **all of them** | repeats, as the rule says |
| **every skill program** (guard-handles, become-shooter, finish-at-rim, lockdown-defender, passing-fundamentals, smooth-handles, floor-general, cramer-29, varsity-guard/scorer/stopper) | **0** | **fully distinct** |

So the microcycle rule is a PJF/BWS strength rule, and FKH already applies it only to its strength
and jump programs. Importing it here would have been the first skill program in the catalog with a
per-week dose and repeated sessions. The cold draft's instinct - distinct sessions, no dose - was
right, and only the measurement shows that.

What the skill pass did contribute, in order of worth:

1. **The age hole above.** The cold draft raised `[9,17]` vs 11+ drills as an open question; reading
   the verifier turned it into a finding - the gate cannot answer it - and into a decision with two
   named options. This is the whole value of the pass.
2. **Equipment is a two-way rule.** 2a fails a program that lists gear no drill uses, so
   `["basketball","hoop"]` is correct only because two hoop drills are in week 3. The cold draft
   had it right by luck and now says why.
3. **The wiring the cold draft simply omitted:** `BADGES_DEF`, `PROGRAM_KIND`, the two pathway
   files, and the Legends-side `PROGRAM_AREA` entry. Four places a program is not finished without.
4. **"List every section and say plainly if something has no home"** (skill rule 3) is the habit
   that produced items 1-3. It is the part that transfers; the dose tables are not.
5. **"Every exercise has a video"** (skill rule 2) - checked: all 21 have film and cues, so unlike
   a fit-tracker import there is nothing to enrich.
