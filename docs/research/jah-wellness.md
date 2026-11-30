# JAH Wellness (John "JAH" Hall): survey, 2026-11-29

The user sent his *Box Hip Opener to Knee Tuck* reel (added in v225) and asked to look up the channel.

## Who he is
- John Hall, Chicago trainer (John Hall Studios, 20+ years in Chicago; his site says 30+ years). Facebook page
  `JAHWellness`: 61K followers, 96% recommend (46 reviews). He sells the "Freedom Kit" (massage balls, foam roller)
  at freedom-kit.com.
- No certifications listed and no pro athletes named. He has been on WGN, and years ago ran workouts with basketball
  players (Craig Hodges camp, Julius Russell).
- **YouTube is not worth using.** @JAHWellness has 39 subscribers and random shorts (sleep tea, adaptogens).
  @johnhallstudios is studio promos from 7-17 years ago. All the good material is on his Facebook reels.
- So he is below the bar of Proformance (a DPT) or Portia Mitchell (trains NFL players). Use his moves as swaps and
  later steps when a move fills a gap, not as a source we trust by name.

## His reels
87 reels on the page (2026-11-29). Captions were read logged out with the `facebookexternalhit` user agent, and every
reel names its move and gives cues. About a third are Freedom Kit ads, workshop recaps or personal posts. Most of the
rest are gym circuits: tire, prowler, sled, Swiss ball, battle rope.

## Shortlist (needs approval; frame-check each reel before adding)
| # | Move | Reel | Gear | Why / where it would go |
|---|------|------|------|-------------------------|
| 1 | 90/90 Hip Switch to Tall Kneel | 2122378578634832 | none | IR/ER with control, then up to tall kneel. Later step after *90/90 Switch (Controlled)* |
| 2 | Double-Banded Lateral Staggered-Stance Walks | 1028555249972362 | 2 mini bands | Harder *Mini Band Monster Walk* (bands at knees + ankles). Side-hip swap |
| 3 | Double-Banded Staggered Walks (lateral + forward/back) | 2175239213050359 | 2 mini bands | Same family, two planes. Could be the same entry as #2 |
| 4 | Single-Leg Banded Get Up | 2194197284544129 | box, band | Next step after *Elevated Sit-to-Stand* (one leg, arms in a Y against the band) |
| 5 | Loaded Half-Kneeling Get-Up | 1540896291391302 | dumbbell | Floor-to-standing on one leg. Single-leg strength swap |
| 6 | Single-Leg Hurdle Flow | 2323757061697186 | box or cone | Balance + hip flexion/abduction/rotation. Balance-slot swap |
| 7 | Banded Four-Corner Skips | 1561246688871024 | band | Multi-direction footwork for basketball. Court / agility swap |
| 8 | Banded Anti-Rotation Plank Reaches | 1771582370591627 | band | Anti-rotation core. Core swap |
| 9 | Pendulum Lunge | 1608094164255879 | none / DB | Forward-to-reverse lunge on one leg, no reset. Lunge swap |
| 10 | Single-Leg Lunge with Kettlebell Halo | 2279080799494350 | kettlebell | Split-stance hold + halo. Core/balance swap |

**Skipped:**
- Already in the catalog: Hip Airplane, Assisted Airplane (= *Facing Wall Hip Airplane*), Side Plank Clamshell,
  Cossack Lunge, Box Reverse Hyper, Modified Nordic, Cyclist Squat (= *Heels Elevated Narrow Squat*).
- Gear he has that the user doesn't: 2-Up 1-Out Hamstring Curl (stability ball), 360° Glider Squat (gliders), and
  the Swiss ball, tire and prowler moves.
- Caption names no move: the hamstring/foot reels and the "Gravity" decompression reel.

## Outcome (v226, user: "All")
All 10 added in `data/build_coach_moves.py` (source `coach`, credit JAH Wellness), each reel frame-checked first.
#10 is named *Split-Stance Kettlebell Halo* (the reel is a split-stance hold, not single-leg); the plank reach is
*Banded Plank Reaches* (a mini band around the wrists). Swaps:
- Lean & Tone (`ALTS`): Monster Walk → both double-banded walks; Step-Ups → Banded Get Up, Half-Kneeling Get-Up;
  Reverse Lunges / Curtsy → Pendulum Lunge; Palloff / Dead Bug → Plank Reaches, Halo; BOSU balance → Hurdle Flow;
  Lateral / Multi-direction Bounds → Four-Corner Skips; Pigeon LUL / Side-Lying IR Lift → 90/90 Switch to Tall Kneel.
- Hip Plan (`HIP_SWAPS`): `jah-9090-tall-kneel` (IR lift slot), `jah-double-band-walk` (side-plank clamshell slot,
  counted as side hip), `jah-sl-banded-getup` (sit-to-stand slot), `jah-hurdle-flow` (pad balance slot).

**Existing videos not replaced:** his reels are 1-2.5 min coached sets. The overlapping moves either have provider
videos (PJF, TrainHeroic, BWS, Proformance) or clean physical-therapist single-move demos (E3 Rehab's side plank
clamshell, Dr. Carl Baird's hip airplane), which are better demos.
