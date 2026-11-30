/**
 * Comprehensive Hip Recovery Playbook — protocol data.
 *
 * Source: "Comprehensive Hip Recovery Playbook v4 (with Pool)" — the user's PT program
 * plus mobility, pool progression, and driving strategy. Data only; the UI lives in
 * views/hip.js.
 *
 * Prescriptions (`sets` / `freq`) are conventional rehab defaults where the playbook
 * didn't specify one — they're editable per-exercise in the app and overrides persist
 * to pref('hip_prescriptions'). Pool sets/times come straight from the playbook.
 *
 * `videoId` is a YouTube id vetted by data/enrich_hip_videos.mjs. null = not yet sourced;
 * the card falls back to a search link built from `search`.
 */

/**
 * Source catalog — the playbook's sections plus the Motion RC plan, as written. The
 * PT Program and Motion RC sections are not shown directly: they're merged into
 * Session A / Session B below. Exercise ids are stable, so logs, custom sets and pauses
 * carry across the merge.
 */
const SOURCE_SECTIONS = [
  {
    id: 'warmup',
    label: 'Warm-Up',
    tag: 'Daily · 10–15 min',
    accent: '#fbbf24',
    bg: 'rgba(217,119,6,0.10)',
    description: 'Do this before PT work, the pool, or any lift. Get blood into the tissue first, then lengthen the hip flexors and posterior chain. Never stretch cold.',
    exercises: [
      {
        id: 'wu-walk',
        name: 'Walk or Easy Bike',
        subtitle: 'Raise tissue temperature before anything else',
        sets: '5–10 min',
        freq: 'Before every session',
        cues: [
          'Conversational pace — this is a warm-up, not the workout.',
          'Bike is the better option on days the hip is already irritable.',
          'Stop and reassess if pain climbs above a 3/10 while walking.',
        ],
        videoId: null,
        search: 'brisk walking warm up 5 minutes before workout low impact',
      },
      {
        id: 'wu-cat-cow',
        name: 'Cat-Cow',
        subtitle: 'Segmental spine mobility — unlocks the lumbopelvic junction',
        sets: '10 reps',
        freq: 'Daily',
        cues: [
          'Move one vertebra at a time — slow, no rushing through the range.',
          'Exhale into the cat (round), inhale into the cow (arch).',
          'Keep the movement in the spine, not in the shoulders or hips.',
        ],
        videoId: '96sQ-N5VBnA',
        videoTitle: "Cat-Cow Stretch with Sarah Cil",
        channel: "JAG Physical Therapy",
        search: 'cat cow exercise physical therapy Ask Doctor Jo',
      },
      {
        id: 'wu-pelvic-tilt',
        name: 'Pelvic Tilts',
        subtitle: 'Teaches posterior pelvic tilt — the base of every hip exercise here',
        sets: '15 reps',
        freq: 'Daily',
        cues: [
          'On your back, knees bent. Flatten the low back into the floor.',
          'Small movement driven by the abs and glutes, not the legs.',
          'Hold 2 s at end range, release slowly.',
        ],
        videoId: 'DqqUIfMuDX4',
        videoTitle: "Posterior Pelvic Tilt",
        channel: "Hope Physical Therapy and Aquatics",
        search: 'pelvic tilt exercise physical therapy',
      },
      {
        id: 'wu-half-kneel-flexor',
        name: 'Half-Kneeling Hip Flexor Stretch',
        subtitle: 'Primary hip flexor length — the highest-value stretch in this program',
        sets: '3 × 30 s per side',
        freq: 'Daily',
        cues: [
          'Posteriorly tilt the pelvis FIRST (tuck the tailbone), then shift forward.',
          'Squeeze the glute on the kneeling side — that is what creates the stretch.',
          "Do not arch the low back to get more range. That's the lumbar spine, not the hip.",
        ],
        videoId: 'vIDzsqJiAIo',
        videoTitle: "Half Kneeling Hip Flexor Stretch",
        channel: "E3 Rehab Exercise Library",
        search: 'E3 Rehab half kneeling hip flexor stretch',
      },
      {
        id: 'wu-thomas',
        name: 'Thomas Hip Flexor Stretch',
        subtitle: 'Deeper flexor + rectus femoris length, done supine on a table edge',
        sets: '2 × 30 s per side',
        freq: 'Daily',
        cues: [
          'Lie at the edge of a bed or table, pull one knee to chest, let the other leg hang.',
          'The hanging leg should drop below horizontal — let gravity do the work.',
          'Keep the pulled knee tight to the chest so the low back stays flat.',
        ],
        videoId: 'Q0XiUq9TJ2w',
        videoTitle: "Thomas Flexor Stretch | hip flexor self test",
        channel: "www.sportsinjuryclinic.net",
        search: 'Thomas stretch hip flexor couch stretch table edge how to',
      },
      // v204: the figure-4 Piriformis Stretch moved out of the warm-up (it pulls the thigh across the body,
      // which presses on the outer-hip tendons). 90/90 Hip Opener still stretches the back of the hip and
      // turns it out, without the cross-body pull, and turns the back hip in. Piriformis Stretch stays in
      // the catalog and in the Lateral Hip section's index so old logs keep their name.
      {
        id: 'wu-90-90-opener',
        name: '90/90 Hip Opener',
        subtitle: 'Back of the hip and both rotations, no squeeze on the outer hip',
        sets: '5 per side',
        freq: 'Daily',
        cues: [
          'Sit with both knees bent to 90°: front shin across in front of you, back shin out to the side.',
          'Sit tall and lean the chest over the front shin for 2-3 breaths (back of the hip), then turn to face the back knee (the back hip turns in).',
          'Switch sides by swinging both knees over. Hands on the floor behind you if you need them.',
        ],
        video_url: 'https://youtu.be/iPqysXFsvTQ',   // the catalog's demo for this move
        search: '90 90 hip opener',
      },
      {
        id: 'wu-adductor-rock',
        name: 'Adductor Rock Back',
        subtitle: 'Frog-position rocks: inner thigh and hip flexion, knees wide',
        sets: '8 reps',
        freq: 'Daily',
        cues: [
          'On hands and knees, knees as wide as is comfortable, feet out behind.',
          'Rock the hips back toward the heels and forward again, back flat. Go only as deep as the inner thigh allows.',
        ],
        video_url: 'https://www.facebook.com/100083535604286/videos/1239518037819664',   // Griffith's clip (embeds)
        search: 'adductor rock back quadruped frog',
      },
      {
        id: 'wu-hamstring',
        name: 'Hamstring Stretch',
        subtitle: 'Posterior chain length — short hamstrings pull the pelvis into posterior tilt',
        sets: '3 × 30 s per side',
        freq: 'Daily',
        cues: [
          'Supine with a strap, or standing with the heel on a low step.',
          'Keep a slight bend in the knee and hinge from the hip, not the low back.',
          'Stretch is felt in the belly of the hamstring — back off if it moves behind the knee.',
        ],
        videoId: 'm2f4XRZuHWc',
        videoTitle: "Supine Hamstring Stretch w/Strap Exercise",
        channel: "Physical Therapy San Pedro",
        search: 'hamstring stretch physical therapy supine strap',
      },
    ],
  },

  {
    id: 'pelvic-reset',
    label: 'Pelvic Reset',
    tag: 'Daily',
    accent: '#a3e635',
    bg: 'rgba(101,163,13,0.10)',
    description: 'Lying-down pelvic positioning — tilt the pelvis back and hold it there with the hamstrings and deep abs, using long exhales. No end-range stretching.',
    exercises: [
      {
        id: 'pr-bench-hip-lift',
        name: 'Bench Hip Lift with Roller Squeeze',
        subtitle: 'Feet on a bench, foam roller between the knees — not the seated 90/90 stretch',
        sets: '3 × 5 breaths',
        freq: 'Daily',
        cues: [
          'On your back, heels on a bench with hips and knees around 90°. Roller between the knees, gentle squeeze.',
          'Dig the heels down and back until the hamstrings switch on and the tailbone just curls off the floor. Low back stays flat.',
          'Breathe in through the nose, long full exhale through the mouth, pause 3–4 s before the next breath.',
        ],
        videoId: '19lMsh8mSoE',
        videoTitle: "90/90 Hip Lift with Roller squeeze",
        channel: "Nathane Jackson",
        search: '90 90 hip lift feet on bench foam roller between knees',
      },
      {
        id: 'pr-sidelying-grounding',
        name: 'Sidelying Grounding',
        subtitle: 'Side-lying, feet on the wall, ball between the knees — Pinnacle Performance',
        sets: '3 × 5 breaths',
        freq: 'Daily',
        cues: [
          'Lie on your side, head on a pillow, hips and knees bent, both feet flat on the wall, ball between the knees.',
          'Light press of the feet into the wall and a gentle ball squeeze — feel the bottom hip and ribs settle into the floor.',
          'Slow breathing with long exhales. Do not lie on the sore side if it presses on the painful spot.',
        ],
        videoId: 'BGFncg-ayT0',
        videoTitle: "Side Lying Grounding  - Pelvic Mobility - Self Manual Release",
        channel: "Jacobs Fitness",
        search: 'Pinnacle Performance sidelying grounding',
      },
      {
        id: 'pr-ppt-breathing',
        name: 'Posterior Pelvic Tilt Breathing',
        subtitle: 'Low back pressed into the floor with breathing — Dr. Devon Hoffman',
        sets: '3 × 5 breaths',
        freq: 'Daily',
        cues: [
          'On your back, knees bent. Tilt the pelvis back and push the low back firmly into the floor.',
          'Lift one foot (toes up) while the low back stays pinned — if it arches, lower the foot.',
          'Exhale: press the low back down. Inhale: feel it in the front of the hip without losing the tilt.',
        ],
        videoId: 'xilrUEE8F8o',
        videoTitle: "90/90 Breathing with Posterior Tilt",
        channel: "Movement As Medicine",
        search: 'Dr Devon Hoffman forced posterior pelvic tilt breathing',
      },
      {
        id: 'pr-ball-series',
        name: 'Supine Ball Squeeze Series',
        subtitle: 'Rotation · extension · frog leg lift with a ball between the knees — Anytime Mobility',
        sets: '8 each',
        freq: 'Daily',
        cues: [
          'On your back, ball between the knees, back flat. Work through rotation, extension, then the frog leg lift.',
          'Small, controlled range — keep the squeeze on the ball the whole time.',
          'Frog leg lift: knees open only as far as is comfortable; nothing forced.',
        ],
        videoId: 'iXJ72Yq7AOU',
        videoTitle: "3 moves to make your hips and back feel amazing! Grab any lightweight ball and follow along.",
        channel: "Anytime Mobility",
        search: 'Anytime Mobility hip rotation extension frog leg lift ball',
      },
      {
        id: 'lh-supine-abd-iso',
        name: 'Supine Banded Hip Abduction Isometric',
        subtitle: 'Steady side-hip load with no squeeze on the tendon: glute med/min',
        sets: '5 × 30 s',
        freq: 'Daily',
        cues: [
          'On your back, knees bent, light mini band just above the knees, feet hip-width.',
          'Press the knees out into the band and hold. Pelvis stays still, low back stays quiet.',
          'Medium effort (about 5–7/10) you could hold all day. Both sides work at once, so it trains both hips evenly.',
          'Progress: stronger band, then 45 s holds. Regress: no band, press the knees into your hands.',
        ],
        videoId: 'jybaCNbYOOs',
        videoTitle: "Isometric Supine Hip Abduction against Band",
        channel: "Your Rehab Physio",
        search: 'supine hip abduction isometric band physical therapy',
      },
    ],
  },

  {
    id: 'pt',
    label: 'PT Program',
    tag: 'Core · 3× / week',
    accent: '#22d3ee',
    bg: 'rgba(2,132,199,0.10)',
    description: 'Your prescribed PT exercises. Quality over load — every rep should be controlled, and the pelvis should stay level throughout. Sets and reps are editable; update them as your PT progresses you.',
    criteria: [
      'Single leg stance 30 s per side with no pelvic drop',
      'All exercises completed with no pain above 3/10 during or after',
      'Soreness settles within 24 h',
    ],
    exercises: [
      {
        id: 'pt-sls',
        name: 'Single Leg Stance',
        subtitle: 'Baseline hip abductor endurance and proprioception',
        sets: '3 × 30 s per side',
        freq: '3× / week (or daily)',
        cues: [
          'Stand tall, pelvis LEVEL — the opposite hip must not drop.',
          'Fingertips on a wall to start; progress to no hands, then eyes closed.',
          'Watch yourself in a mirror — a dropping hip is the whole thing to catch here.',
        ],
        videoId: 'okhpDrzItqg',
        videoTitle: "Single Leg Stance (SLS)",
        channel: "Hope Physical Therapy and Aquatics",
        search: 'single leg stance balance exercise physical therapy',
      },
      {
        id: 'pt-sl-balance-pad',
        name: 'Single-Leg Balance on BOSU / Pad + Weight Pass-Arounds',
        subtitle: 'Unstable surface plus a moving load — the progression past flat-ground stance',
        sets: '3 × 5 passes each direction per leg',
        freq: '3× / week',
        cues: [
          'Stand on one leg on a BOSU (dome up) or a soft balance pad, knee soft, pelvis LEVEL.',
          'Pass a light kettlebell, med ball, or plate around your waist hand to hand — 5 one way, 5 the other.',
          'Keep the stance hip still while the weight travels. The trunk turns; the pelvis does not drop or twist.',
          'Progress: figure-8 between the legs, then overhead pass-arounds, then heavier. Regress: pad with no weight.',
        ],
        warning: 'Pinching in the front of the hip or the pelvis dropping means go back to the pad with no weight, or flat ground.',
        videoId: '8iNEMOzxdcQ',
        videoTitle: "Single Leg Balance w KB Pass",
        channel: "PhysioWRX",
        search: 'single leg balance bosu weight pass around',
      },
      {
        id: 'pt-bridge-squeeze',
        name: 'Bridge with Ball Squeeze',
        subtitle: 'Glute bridge with adductor co-contraction — stabilizes the pelvis',
        sets: '3 × 12',
        freq: '3× / week',
        cues: [
          'Ball or pillow between the knees, squeeze it gently and hold that squeeze.',
          'Drive through the heels, lift until hips are in line with knees and shoulders.',
          'Ribs down — do not hyperextend the low back at the top.',
        ],
        videoId: 'y6kquy65vnc',
        videoTitle: "How to correctly perform a Glute Bridge with Ball Squeeze",
        channel: "Physical Therapy First",
        search: 'glute bridge with ball squeeze physical therapy',
      },
      {
        id: 'pt-bird-dog',
        name: 'Bird Dog',
        subtitle: 'Anti-rotation core control with hip extension',
        sets: '3 × 8 per side, 3 s hold',
        freq: '3× / week',
        cues: [
          'Extend opposite arm and leg — keep the pelvis absolutely square to the floor.',
          'Balance a stick or towel across your low back; it should not slide off.',
          'Reach long rather than lifting high. The leg stops at hip height.',
        ],
        videoId: '4Mzu3nLSxis',
        videoTitle: "Physiotherapy Exercise - Bird Dog",
        channel: "Cornerstone Physiotherapy",
        search: 'bird dog exercise Ask Doctor Jo',
      },
      {
        id: 'pt-posterior-lunge',
        name: 'Posterior Lunge',
        subtitle: 'Reverse lunge — loads the hip with far less anterior shear than a forward lunge',
        sets: '3 × 10 per leg',
        freq: '3× / week',
        cues: [
          'Step BACK, not forward — front shin stays close to vertical.',
          'Torso upright, weight in the front heel.',
          'Hold a counter or rail for balance until the pattern is clean.',
        ],
        videoId: 'xrPteyQLGAo',
        videoTitle: "How To Reverse Lunge",
        channel: "PureGym",
        search: 'how to do a reverse lunge proper form step back tutorial',
      },
      {
        id: 'pt-band-walks',
        name: 'Band Walks',
        subtitle: 'Loaded hip abduction in stance — direct glute medius work',
        sets: '3 × 10 steps each direction',
        freq: '3× / week',
        cues: [
          'Band above the knees to start, around the ankles when stronger.',
          'Quarter-squat position, chest up, feet pointing forward.',
          'Push the trailing foot out sideways — do not let the knees cave in.',
        ],
        videoId: '0cahZCQAR4g',
        videoTitle: "Sidestep (Band At Ankles)",
        channel: "E3 Rehab Exercise Library",
        search: 'E3 Rehab lateral band walks glute medius',
      },
      {
        id: 'pt-sl-rdl',
        name: 'Single-Leg RDL',
        subtitle: 'Hip hinge under single-leg load — glute max and hamstring with balance demand',
        sets: '3 × 10 per leg',
        freq: '3× / week',
        cues: [
          'Hinge at the hip, back flat, stance knee softly bent.',
          'Hips stay square — the rear hip should not roll open toward the ceiling.',
          'Bodyweight first. Add load only when balance is solid for all reps.',
        ],
        videoId: 'eVrZSHLKV6g',
        videoTitle: "Single Leg Deadlift",
        channel: "E3 Rehab Exercise Library",
        search: 'E3 Rehab single leg RDL romanian deadlift',
      },
      {
        id: 'pt-fire-hydrant',
        name: 'Standing Fire Hydrant',
        subtitle: 'Hip abduction with external rotation, standing — glute med + deep rotators',
        sets: '3 × 12 per side',
        freq: '3× / week',
        cues: [
          'Hold support, lift the knee to hip height, then open it out to the side.',
          'Keep the pelvis level and the torso still — no leaning away.',
          'Slow on the way back in; the return is where the control is.',
        ],
        videoId: 'qCnbI-Vtuw4',
        videoTitle: "Standing Fire Hydrant | Hip Strengthening | ACE Physio & Performance, PLLC",
        channel: "ACE Physio & Performance",
        search: 'standing fire hydrant exercise physical therapy',
      },
      {
        id: 'pt-side-lying-abduction',
        name: 'Side-Lying Hip Abduction',
        subtitle: 'Isolated glute medius — the classic hip stability builder',
        sets: '3 × 15 per side',
        freq: '3× / week',
        cues: [
          'Stack the hips vertically; do not roll backward as the leg lifts.',
          'Lead with the heel, toes pointed slightly DOWN — this targets glute med over TFL.',
          'Lift only to ~30–45°. Higher just recruits the hip flexors.',
        ],
        videoId: 'lSAp9fSVrJU',
        videoTitle: "Side Lying Hip Abductions - hip strengthening exercise to target the glute",
        channel: "Rehab Hero",
        search: 'side lying hip abduction glute medius exercise how to physical therapy',
      },
      {
        id: 'pt-side-plank',
        name: 'Modified Side Plank',
        subtitle: 'Lateral chain endurance from the knees — loads glute med in a closed chain',
        sets: '3 × 20–30 s per side',
        freq: '3× / week',
        cues: [
          'Knees bent, elbow under the shoulder, hips pushed forward and up.',
          'Body forms one straight line from knee to head — no sagging or piking.',
          'Progress to a full side plank from the feet only when 30 s is easy.',
        ],
        videoId: 'lvpPNjRQONQ',
        videoTitle: "Modified side plank (knees)",
        channel: "START Physical Therapy",
        search: 'modified side plank from knees physical therapy',
      },
      {
        id: 'pt-slr',
        name: 'Straight Leg Raise',
        subtitle: 'Hip flexor and quad activation without hip joint compression',
        sets: '3 × 12 per leg',
        freq: '3× / week',
        cues: [
          'Opposite knee bent, foot flat — protects the low back.',
          'Lock the working knee straight and tighten the quad BEFORE lifting.',
          'Lift to the height of the opposite knee, lower slowly under control.',
        ],
        askPt: 'Your PT flagged a tight psoas — and the straight leg raise is the most direct psoas load in this program. Worth asking whether to keep the volume here while the psoas is the working theory.',
        videoId: 'zo2pqw794B0',
        videoTitle: "Straight Leg Raise - Knee Rehab",
        channel: "[P]rehab",
        search: 'straight leg raise quad strengthening exercise knee how to',
      },
      {
        id: 'pt-prone-ext',
        name: 'Prone Hip Extension',
        subtitle: 'Glute max in isolation with the knee straight',
        sets: '3 × 12 per leg',
        freq: '3× / week',
        cues: [
          'Face down, pillow under the hips to keep the low back neutral.',
          'Squeeze the glute FIRST, then lift the straight leg only a few inches.',
          'If you feel it in the low back, you lifted too high — reduce the range.',
        ],
        videoId: '7iQkDi7R3oM',
        videoTitle: "Prone Hip Extension Exercise | Strengthen your Glute Muscles",
        channel: "The Physiobot",
        search: 'prone hip extension exercise physical therapy',
      },
      {
        id: 'pt-prone-ext-bent',
        name: 'Prone Hip Extension (Knee Bent)',
        subtitle: 'Same pattern with the hamstring shortened — biases the glute max harder',
        sets: '3 × 12 per leg',
        freq: '3× / week',
        cues: [
          'Bend the knee to 90° and keep it bent for the whole set.',
          'Press the heel toward the ceiling using the glute, not the low back.',
          'Small range. The glute should be doing essentially all of the work.',
        ],
        videoId: 'c8s--A0mFzc',
        videoTitle: "Prone Hip Extension with Knee Flexion",
        channel: "JW Physio Rehabilitation and Fitness",
        search: 'prone hip extension knee bent glute exercise',
      },
      {
        id: 'pt-step-ups',
        name: 'Step Up with Leg Raise',
        subtitle: 'Step up, then drive the free knee to hip height and hold — single-leg balance on top',
        sets: '3 × 10 per leg',
        freq: '3× / week',
        cues: [
          'Start with a low step (4–6"). Height goes up only when the pelvis stays level.',
          'Drive through the whole foot of the top leg — do not push off the bottom foot.',
          'At the top, lift the free knee to hip height and hold 1–2 s, standing tall on the step.',
          'Lower with control over 2–3 s. The eccentric is the point.',
        ],
        warning: 'If the knee raise pinches the front of the hip, stop at standing tall and skip the raise.',
        videoId: 'eXmSTwD1iAs',
        videoTitle: "Step up with knee drive (low step) - Fit Family Physical Therapy",
        channel: "Fit Family Physical Therapy",
        search: 'step up with knee drive exercise',
      },
      {
        id: 'pt-lateral-step-ups',
        name: 'Side Step-Ups',
        subtitle: 'Lateral step-up — frontal-plane loading — directly challenges the hip abductors under load',
        sets: '3 × 10 per leg',
        freq: '3× / week',
        cues: [
          'Stand beside the step, step up sideways onto it.',
          'Knee tracks over the middle toes — do not let it collapse inward.',
          'Keep the pelvis level throughout; a drop here means the step is too high.',
        ],
        videoId: 'Vr7G2yzb9f4',
        videoTitle: "Lateral Step-up",
        channel: "Movement Physio",
        search: 'lateral step up exercise physical therapy',
      },
    ],
  },

  {
    id: 'motion-rc',
    label: 'Motion RC',
    tag: 'Hip plan · From Motion RC',
    accent: '#e879f9',
    bg: 'rgba(192,38,211,0.10)',
    description: 'Your Motion RC hip plan, sets as prescribed. It is heavy on side-hip work (hip hikes, side plank clamshell, Copenhagen, monster walks, airplanes) on top of the side plank and side-lying abduction in the PT program. Each is fine on its own — if the outer hip keeps flaring, trimming the total side-hip volume is the first lever, before dropping any one exercise.',
    exercises: [
      {
        id: 'mrc-distraction-ir',
        name: 'Banded Distraction for Hip IR',
        subtitle: 'Band pulls the hip joint apart while you rotate the thigh inward',
        sets: '2 × 10',
        freq: 'Per Motion RC plan',
        cues: [
          'Band high around the top of the thigh, anchored so it pulls the hip sideways/back.',
          'Turn the thigh inward slowly and return — the band should make it feel freer, not pinchy.',
        ],
        askPt: 'Joint distraction after a labral repair — worth confirming with your PT that it still fits while the side of the hip is irritated.',
        videoId: 'vR7mmNJwNgE',
        videoTitle: "Banded Hip Internal Rotation Mobilization",
        channel: "Movement Physio",
        search: 'banded hip distraction internal rotation mobilization',
      },
      {
        id: 'mrc-distraction-er',
        name: 'Banded Distraction for Hip ER',
        subtitle: 'Band distraction while rotating the thigh outward',
        sets: '2 × 10',
        freq: 'Per Motion RC plan',
        cues: [
          'Same band setup as the IR version.',
          'Let the knee open outward slowly and return under control.',
        ],
        videoId: '99pb0NnE4Kw',
        videoTitle: "Banded Joint Mobilization for The Hip",
        channel: "Squat University",
        search: 'banded hip distraction external rotation mobilization',
      },
      {
        id: 'mrc-monster-walk',
        name: 'Mini Band Monster Walk',
        subtitle: 'Banded walking in a quarter squat — glute medius',
        sets: '2 × 15',
        freq: 'Per Motion RC plan',
        cues: [
          'Band around the knees or ankles, quarter squat, chest up.',
          'Step out on a diagonal and keep tension on the band — knees do not cave in.',
        ],
        videoId: 'kfm8QOPfD9k',
        videoTitle: "Mini Band Monster Walk",
        channel: "Alex LaRochelle",
        search: 'mini band monster walk',
      },
      {
        id: 'mrc-quadruped-hip-hike',
        name: 'Quadruped Hip Hikes',
        subtitle: 'Warm-up for pelvic rotation — hands and knees, hike one hip toward the ribs',
        sets: '2 × 8',
        freq: 'Per Motion RC plan',
        cues: [
          'Hands and knees, one knee on a pad.',
          'Hike the free hip up toward the ribs without rotating the trunk, then lower slowly.',
        ],
        videoId: 'l1RvnLPSlyc',
        videoTitle: "Quadruped Hip Hike",
        channel: "Altus Performance Physical Therapy",
        search: 'quadruped hip hike exercise',
      },
      {
        id: 'mrc-standing-hip-hike',
        name: 'Standing Hip Hikes',
        subtitle: 'Stand on a step, lower and lift the free hip',
        sets: '2 × 10 @ 10 lb',
        freq: 'Per Motion RC plan',
        cues: [
          'Stand on a step on one leg, free leg hanging off the edge, weight in the opposite hand.',
          'Let the free hip drop slightly, then lift it level by driving up through the standing hip — knees straight.',
        ],
        videoId: 'STIFr84E7yQ',
        videoTitle: "The \"hip hike\" exercise for building hip strength",
        channel: "Harvard Health Publishing",
        search: 'standing elevated hip hike exercise',
      },
      {
        id: 'mrc-hip-airplane',
        name: 'SL Hip Airplane w/ Foam Roller',
        subtitle: 'Single-leg hinge with trunk rotation — roller for support',
        sets: '2 × 8–10',
        freq: 'Per Motion RC plan',
        cues: [
          'Hinge on one leg holding a foam roller upright for balance.',
          'Rotate the pelvis open and closed over the standing hip — slow, controlled, no wobble.',
        ],
        videoId: 'oux3NARXtHI',
        videoTitle: "Hip Airplanes with Foam Roller",
        channel: "Paul Glowacki",
        search: 'single leg hip airplane foam roller',
      },
      {
        id: 'mrc-side-plank-clamshell',
        name: 'Banded Side Plank Clamshell',
        subtitle: 'Side plank with a band clamshell on top',
        sets: '3 × 10',
        freq: 'Per Motion RC plan',
        cues: [
          'Side plank from the knees, band around the knees.',
          'Open the top knee against the band without letting the hips sag or roll back.',
        ],
        videoId: 'X5fufzpGbpA',
        videoTitle: "Banded Side Plank Clamshell",
        channel: "E3 Rehab Exercise Library",
        search: 'banded side plank clamshell',
      },
      {
        id: 'mrc-hip-flexor-march',
        name: 'Banded Hip Flexor March',
        subtitle: 'Hands on a wall, march against a band around the feet',
        sets: '2 × 25 s',
        freq: 'Per Motion RC plan',
        cues: [
          'Lean into a wall, band around the feet.',
          'Drive one knee up against the band and hold — pelvis level, no leaning back.',
        ],
        videoId: '43biWt64RKQ',
        videoTitle: "Hip Flexion March - At Wall, Banded",
        channel: "BEFORM Performance Physical Therapy",
        search: 'banded hip flexor march wall',
      },
      {
        id: 'mrc-tfl-ir-stretch',
        name: 'TFL / Hip IR Stretch',
        subtitle: 'Lying stretch into hip internal rotation',
        sets: '3 × 10 s',
        freq: 'Per Motion RC plan',
        cues: [
          'Lying down, let the knee drop inward to a gentle stretch on the outside of the hip.',
          'Feet wider than the hips, so the knee drops in toward the floor rather than across the other leg (crossing over presses on the outer-hip tendons).',
          'Hold lightly — stretch, not pinch.',
        ],
        videoId: 'Q9HF6G04L04',
        videoTitle: "TFL Stretch",
        channel: "Movement Physio",
        search: 'TFL hip internal rotation stretch lying',
      },
      {
        id: 'mrc-seated-banded-ir',
        name: 'Seated Banded Hip IR',
        subtitle: 'Seated, rotate the shin outward against a band',
        sets: '2 × 10–12',
        freq: 'Per Motion RC plan',
        cues: [
          'Sit tall on a box, band around the ankle pulling inward.',
          'Swing the foot out (hip rotates in) against the band and return slowly. Thigh stays still.',
          'Knees about hip-width: the hip turns in without the thigh drifting across your midline.',
        ],
        videoId: '6sYTrwpgQuE',
        videoTitle: "Seated Banded Hip Internal Rotation - strengthening Exercise",
        channel: "Rehab Hero",
        search: 'seated banded hip internal rotation',
      },
      {
        id: 'mrc-adductor-slider-lunge',
        name: 'Adductor Slider Lunge',
        subtitle: 'Lateral slide on a slider while loaded',
        sets: '3 × 10 @ 20 lb',
        freq: 'Per Motion RC plan',
        cues: [
          'Standing leg bent, other foot on a slider.',
          'Slide the foot out to the side and pull it back in with the inner thigh.',
        ],
        videoId: 'CqbUjSW6n2M',
        videoTitle: "Slider lateral lunge (adductor focus)",
        channel: "Kenny Esquivel",
        search: 'adductor slider lateral lunge',
      },
      {
        id: 'mrc-elevated-ham-bridge',
        name: 'Elevated Hamstring Bridge',
        subtitle: 'Heels on a box, bridge up',
        sets: '3 × 10',
        freq: 'Per Motion RC plan',
        cues: [
          'On your back, heels on a box.',
          'Drive through the heels and lift the hips — ribs down, no low back arch.',
        ],
        videoId: 'n6FqbFAt_Kk',
        videoTitle: "Feet Elevated Hamstring Bridge Iso",
        channel: "Shannon Smith",
        search: 'elevated hamstring bridge heels on box',
      },
      {
        id: 'mrc-copenhagen-knee',
        name: 'Copenhagen Side Plank (Knee)',
        subtitle: 'Short-lever Copenhagen — top knee on a bench',
        sets: '3 × 30 s',
        freq: 'Per Motion RC plan',
        cues: [
          'Side plank with the top knee on a bench, bottom leg free.',
          'Squeeze the top leg into the bench and keep the hips stacked and lifted.',
        ],
        videoId: 'nhGK-DxiGBE',
        videoTitle: "Short Lever Adductor Copenhagen Plank  | Step-by-Step Tutorial",
        channel: "Physio Plus Fitness",
        search: 'copenhagen side plank knee short lever',
      },
    ],
  },

  {
    id: 'pool-mobility',
    label: 'Pool Mobility',
    tag: 'Daily · Shallow end',
    accent: '#38bdf8',
    bg: 'rgba(3,105,161,0.10)',
    description: 'Chest-deep water. Buoyancy takes ~50% of bodyweight off the joint, so you can move through ranges that hurt on land. Move deliberately — the water provides the resistance.',
    // Hip circles and the two leg-swing entries have no accurate single-exercise demo on
    // YouTube — repeated searches only surfaced unrelated aquatic clips. This general
    // reference covers the section instead of mislabeling those three cards.
    sectionVideo: {
      videoId: 'G_hz954kSxQ',
      videoTitle: '5 Gentle Hip Water Exercises for Beginners',
      channel: 'Justin Agustin',
      note: 'General pool-mobility reference — a multi-exercise clip, not a demo of any single movement below.',
    },
    exercises: [
      {
        id: 'pm-forward-walk',
        name: 'Forward Walk',
        subtitle: 'Reteaches a normal gait pattern with the joint unloaded',
        sets: '5 min',
        freq: 'Daily',
        cues: [
          'Chest-deep water. Heel strikes first, then roll through to the toes.',
          'Full stride length — resist the short, guarded steps you use on land.',
          'Stand tall, do not lean forward against the water.',
        ],
        videoId: 'bxVHeZgl2Ig',
        videoTitle: "Hydrotherapy / Aquatic Therapy to help restore normal walking gait:  Marching",
        channel: "Nottingham Physio",
        search: 'walking forward in the pool aquatic therapy gait training',
      },
      {
        id: 'pm-backward-walk',
        name: 'Backward Walk',
        subtitle: 'Drives hip extension and glute activation in a safe range',
        sets: '3 min',
        freq: 'Daily',
        cues: [
          'Reach back with the toe, roll back onto the heel.',
          'Stay upright — do not lean forward to counterbalance.',
          'This is where you should feel the glutes working.',
        ],
        videoId: 'NixZw7Dx6tc',
        videoTitle: "Walking backward in the pool – Aquatic Training at CORE (Center Of Recovery & Exercise)",
        channel: "CORE Florida",
        search: 'backward walking pool aquatic therapy',
      },
      {
        id: 'pm-side-shuffle',
        name: 'Side Shuffle',
        subtitle: 'Frontal-plane hip work — abductors against water resistance',
        sets: '2 min each direction',
        freq: 'Daily',
        cues: [
          'Feet point forward the whole time — do not turn and walk sideways.',
          'Push off with the trailing leg, land softly.',
          'Keep the torso square and the shoulders level.',
        ],
        videoId: 'fDoIhv7s_fA',
        videoTitle: "Side Shuffle - Aquatic",
        channel: "Nicholas Raymond-Giasson",
        search: 'lateral side shuffle pool aquatic exercise',
      },
      {
        id: 'pm-high-knees',
        name: 'High Knees',
        subtitle: 'Hip flexion range in an unloaded environment',
        sets: '1–2 min',
        freq: 'Daily',
        cues: [
          'Drive the knee toward the surface, keep the torso upright.',
          'Controlled tempo — this is range of motion work, not conditioning.',
          'Stop at the height where the pinch or pain starts, not past it.',
        ],
        videoId: '-YR8xFbsmBI',
        videoTitle: "Water Aerobic High Knees",
        channel: "Trainer Torra",
        search: 'high knees pool aquatic therapy exercise',
      },
      {
        id: 'pm-butt-kicks',
        name: 'Butt Kicks',
        subtitle: 'Knee flexion and hamstring activation with hip extension',
        sets: '1–2 min',
        freq: 'Daily',
        cues: [
          'Heel to glute, thigh stays roughly under the hip.',
          'Do not let the low back arch to get more range.',
          'Alternate sides at a steady, controlled rhythm.',
        ],
        videoId: 'XweaPml9c0I',
        videoTitle: "aqua jog butt kicks",
        channel: "Bobby V",
        search: 'butt kicks pool aquatic exercise therapy',
      },
      {
        id: 'pm-hip-circles',
        name: 'Hip Circles',
        subtitle: 'Circumduction — takes the joint through all planes at once',
        sets: '10 each direction, per leg',
        freq: 'Daily',
        cues: [
          'Hold the wall. Lift the knee and draw slow circles with it.',
          'Both directions, and keep the standing leg and pelvis still.',
          'Make the circles as large as you can without provoking symptoms.',
        ],
        videoId: null,
        search: 'aquatic therapy hip range of motion exercises pool wall standing',
      },
      {
        id: 'pm-front-back-swings',
        name: 'Front/Back Leg Swings',
        subtitle: 'Dynamic sagittal-plane mobility — flexion and extension end range',
        sets: '10–15 per leg',
        freq: 'Daily',
        cues: [
          'Hold the wall, swing the leg forward and back like a pendulum.',
          'Torso stays vertical — no rocking through the trunk to gain range.',
          'Build range gradually over the set rather than forcing it on rep one.',
        ],
        videoId: '6Q1eGj8_IDM',
        videoTitle: "Aquatics - Hip Extension",
        channel: "Hope Physical Therapy and Aquatics",
        search: 'pool leg swing exercise hip flexion extension water therapy',
      },
      {
        id: 'pm-side-swings',
        name: 'Side-to-Side Leg Swings',
        subtitle: 'Frontal-plane end range — abduction and adduction',
        sets: '10–15 per leg',
        freq: 'Daily',
        cues: [
          'Face the wall, hold on, swing the leg across the body and out.',
          'Keep the pelvis level and both hips facing the wall.',
          'Controlled arc — do not let the water throw the leg around.',
        ],
        videoId: 'Ij62eXy_qQA',
        videoTitle: "Aquatics - Hip Abduction ABD",
        channel: "Hope Physical Therapy and Aquatics",
        search: 'pool water leg abduction swing side hip aquatic exercise',
      },
    ],
  },

  {
    id: 'pool-strength',
    label: 'Pool Strength',
    tag: 'Strength · In water',
    accent: '#34d399',
    bg: 'rgba(5,150,105,0.10)',
    description: 'Water resistance scales to how fast you push — go faster for more load, slower to back off. Hold the wall for every standing exercise so the pelvis stays level.',
    exercises: [
      {
        id: 'ps-abduction',
        name: 'Hip Abduction',
        subtitle: 'Glute medius against water resistance — no equipment needed',
        sets: '3 × 15 per leg',
        freq: 'Pool days',
        cues: [
          'Stand side-on to the wall, holding it. Lift the outside leg straight out.',
          'Toes point forward the entire time — do not let the leg rotate open.',
          'Control the return; the water resists in both directions.',
        ],
        videoId: 'Ij62eXy_qQA',
        videoTitle: "Aquatics - Hip Abduction ABD",
        channel: "Hope Physical Therapy and Aquatics",
        search: 'aquatic hip abduction pool exercise therapy',
      },
      {
        id: 'ps-extension',
        name: 'Hip Extension',
        subtitle: 'Glute max in an open chain with the joint offloaded',
        sets: '3 × 15 per leg',
        freq: 'Pool days',
        cues: [
          'Face the wall, hold on, press the straight leg back behind you.',
          'Squeeze the glute at end range; do not arch the low back to get further.',
          'Torso stays vertical throughout.',
        ],
        videoId: '6Q1eGj8_IDM',
        videoTitle: "Aquatics - Hip Extension",
        channel: "Hope Physical Therapy and Aquatics",
        search: 'aquatic hip extension pool exercise therapy',
      },
      {
        id: 'ps-flexion',
        name: 'Hip Flexion',
        subtitle: 'Hip flexors through range with buoyancy assisting',
        sets: '3 × 15 per leg',
        freq: 'Pool days',
        cues: [
          'Back to the wall. Lift the straight leg forward toward the surface.',
          'Keep the knee straight and the pelvis still.',
          'Slow eccentric on the way down — that half is the work.',
        ],
        videoId: '7UIHMuV0dZ4',
        videoTitle: "Aquatics - Hip Flexion",
        channel: "Hope Physical Therapy and Aquatics",
        search: 'aquatic hip flexion pool exercise therapy',
      },
      {
        id: 'ps-mini-squats',
        name: 'Mini Squats',
        subtitle: 'Closed-chain loading at roughly half bodyweight',
        sets: '3 × 15',
        freq: 'Pool days',
        cues: [
          'Chest-deep water, feet shoulder width. Squat only to a comfortable depth.',
          'Knees track over the toes, weight through the mid-foot.',
          'Depth increases week to week only if it stays pain-free.',
        ],
        videoId: 'f-F657f6scA',
        videoTitle: "Mini-Squats Aquatic Therapy | PRO~PT",
        channel: "PRO PT Physical Therapy",
        search: 'aquatic mini squats pool exercise therapy',
      },
      {
        id: 'ps-sl-balance',
        name: 'Single-Leg Balance',
        subtitle: 'Proprioception with the water adding constant small perturbations',
        sets: '3 × 30–60 s per leg',
        freq: 'Pool days',
        cues: [
          'No hands once you are steady. Pelvis level, eyes forward.',
          'Progress by closing the eyes, or by making small waves with your arms.',
          'If the hip drops, put a hand back on the wall and rebuild from there.',
        ],
        videoId: 'cipeFvp06OA',
        videoTitle: "3 Balance Exercises To Do in the Pool",
        channel: "Mangiarelli Rehabilitation",
        search: 'aquatic single leg balance pool exercise',
      },
      {
        id: 'ps-flutter-kicks',
        name: 'Flutter Kicks',
        subtitle: 'Continuous low-load hip flexion/extension — also a light aerobic piece',
        sets: '2–3 min',
        freq: 'Pool days',
        cues: [
          'Hold the wall or a kickboard, kick from the HIP, not the knee.',
          'Small, fast, controlled kicks. Legs stay long.',
          'Point the toes to keep the ankles relaxed.',
        ],
        videoId: 'OEzOWZYSjPI',
        videoTitle: "Flutter Kick - How to kick during freestyle & the benefits of kicking",
        channel: "SwimGym",
        search: 'flutter kicks swimming pool exercise technique',
      },
    ],
  },

  {
    id: 'aerobic',
    label: 'Aerobic',
    tag: 'Progression · 20 → 60 min',
    accent: '#a78bfa',
    bg: 'rgba(124,58,237,0.10)',
    description: 'Deep-water running is the preferred modality — zero joint impact while still getting a real cardiovascular stimulus. Add roughly 5 minutes of total aerobic time each week until you reach 45–60 minutes.',
    criteria: [
      '45–60 minutes of continuous aerobic work with no hip symptoms',
      'No increase in pain in the 24 h following a session',
      'Able to hold intervals without gait or stroke mechanics breaking down',
    ],
    exercises: [
      {
        id: 'ae-dwr',
        name: 'Deep-Water Running',
        subtitle: 'Preferred aerobic modality — running mechanics at zero impact',
        sets: '20–30 min',
        freq: '2–3× / week',
        cues: [
          'Flotation belt on, feet never touch the bottom.',
          'Run tall with a normal running stride — do not cycle like a bike.',
          'Cadence around 70–80 strides/min. Build by ~5 min per week.',
          'Keep the knee drive normal-running height — an exaggerated high-knee stride is repetitive resisted hip flexion.',
        ],
        askPt: 'This is your highest-volume aerobic modality, and aqua jogging is repetitive resisted hip flexion — psoas work, 20–60 min a day. If the psoas is the problem, ask whether to lead with backstroke or flutter kicks instead.',
        videoId: 'fiUzT-s93sg',
        videoTitle: "Deep Water Running technique and the Benefits of Aqua Jogging",
        channel: "Hydro Functional Fitness",
        search: 'deep water running aqua jogging technique',
      },
      {
        id: 'ae-intervals',
        name: 'Pool Jogging Intervals',
        subtitle: 'Structured intensity once steady-state work is comfortable',
        sets: '5 min easy / 1 min moderate / 2 min easy × 5–6',
        freq: '1× / week',
        cues: [
          'Keep the moderate blocks genuinely moderate — mechanics before intensity.',
          'Drop the intensity block if form degrades; keep the easy time.',
          'Full session lands around 40–48 min including warm-up.',
        ],
        videoId: 'ZHg05bP8Z_E',
        videoTitle: "How To Do Pool Running With Jeff Galloway",
        channel: "Jeff Galloway",
        search: 'pool running intervals aqua jogging workout',
      },
      {
        id: 'ae-freestyle',
        name: 'Freestyle Swimming',
        subtitle: 'Full-body aerobic work with minimal hip loading',
        sets: '20–30 min',
        freq: '2–3× / week',
        cues: [
          'Steady, relaxed pace with bilateral breathing.',
          'Kick from the hip and keep it small — a big kick can aggravate the hip.',
          'Break into sets with rest if continuous swimming is too much early on.',
        ],
        videoId: '6_vXycbD2TM',
        videoTitle: "Learn To Swim Freestyle | A Simple Step-By-Step Guide",
        channel: "Global Triathlon Network",
        search: 'freestyle swimming technique for beginners',
      },
      {
        id: 'ae-backstroke',
        name: 'Backstroke',
        subtitle: 'Alternate stroke — different loading pattern, easy on the hip',
        sets: '10–20 min',
        freq: '2× / week',
        cues: [
          'Rotate through the torso, keep the hips near the surface.',
          'Steady flutter kick from the hip.',
          'Good option to alternate with freestyle within a single session.',
        ],
        videoId: '8PkF7euQZBo',
        videoTitle: "How To Swim Backstroke | A Step-By-Step Guide On The Backstroke Swim Technique",
        channel: "Global Triathlon Network",
        search: 'backstroke swimming technique tutorial',
      },
      {
        id: 'ae-breaststroke',
        name: 'Breaststroke — Use Caution',
        subtitle: 'The whip kick loads the hip in abduction and external rotation',
        sets: 'Only if pain-free',
        freq: 'As tolerated',
        optional: true,
        warning: '⚠ The breaststroke kick is a known hip aggravator. If it causes any pain, drop it and stay with freestyle and backstroke.',
        cues: [
          'Test it for a short distance and reassess the next day before adding more.',
          'A narrower kick reduces the abduction load if you want to keep it in.',
          'Any groin or anterior hip pain means stop — do not work through it.',
        ],
        videoId: 'EElzlIMjk_c',
        videoTitle: "How To Swim Breaststroke | Technique For Breaststroke Swimming",
        channel: "Global Triathlon Network",
        search: 'breaststroke kick technique swimming',
      },
    ],
  },

  {
    id: 'benchmarks',
    label: 'Benchmarks',
    tag: 'Reference · Published protocol',
    accent: '#f472b6',
    bg: 'rgba(219,39,119,0.10)',
    description: "Where you sit against a published hip-arthroscopy protocol. This is a yardstick to compare against and bring to your PT — not a prescription, and not your PT's plan. Enter your surgery date to see your phase.",
    benchmarks: true,
  },
  {
    id: 'recovery',
    label: 'Driving & Recovery',
    tag: 'All day · Habits',
    accent: '#94a3b8',
    bg: 'rgba(100,116,139,0.12)',
    description: 'What you do between sessions matters as much as the sessions. Prolonged sitting in a low car seat puts the hip in deep flexion for hours, which is one of the most reliable ways to leave it stiff and sore.',
    guidance: [
      {
        id: 'rc-seat-height',
        title: 'Raise the seat so hips are level with knees',
        detail: 'A low seat parks the hip in deep flexion for the whole drive. Hips at or slightly above knee height keeps the joint in a neutral range. Add a cushion if the seat will not go high enough.',
      },
      {
        id: 'rc-upright',
        title: 'Sit more upright',
        detail: 'A reclined seat back rotates the pelvis posteriorly and increases hip flexion. Bring the seat back closer to vertical and use lumbar support to hold the low back.',
      },
      {
        id: 'rc-break',
        title: 'Walk every 30–45 minutes on long drives',
        detail: 'Two to three minutes of walking resets the joint and restores hip extension. Plan the stops rather than pushing through — this is prevention, not a response to pain.',
      },
      {
        id: 'rc-sitting',
        title: 'Break up all prolonged sitting, not just driving',
        detail: 'Sitting holds the psoas in a shortened position, which is the pattern behind pain that shows up after you have been down a while. The 30–45 minute rule applies at a desk, on a couch, and on a plane — not only in the car. Standing up and taking a few steps is enough; you do not need to stretch every time.',
      },
      {
        id: 'rc-sit-even',
        title: 'Sit evenly on both sit bones',
        detail: 'Shifting your weight onto the left side while sitting keeps one hip loaded and the other gripping. Feet flat and level, weight even on both sit bones, and when you notice the shift, reset rather than fight it. Stand up the same way: even on both feet (Elevated Sit-to-Stand in Session B trains it).',
      },
      {
        id: 'rc-tendon-positions',
        title: 'Sleep and stand without squeezing the outer hip',
        detail: 'The tendons on the outside of the hip get irritated by being pressed on for hours, not by training. At night: sleep with the sore side up and a pillow between your knees (so the top knee does not drop across), or on your back. During the day: stand on both feet instead of hanging on one hip, and uncross your legs when sitting. This is about resting positions; keep training the hip as written. (Locala NHS lateral hip pain guide.)',
      },
      {
        id: 'rc-stretch-frequency',
        title: 'Short and frequent beats long and occasional',
        detail: 'For a tight hip flexor, several brief stretches spread through the day generally do more than one long session. If you can get the half-kneeling stretch in a few times a day rather than only before a workout, that is the higher-value version. Confirm the dose with your PT.',
      },
      {
        id: 'rc-track',
        title: 'Track pain after PT, pool, and driving',
        detail: 'Log your daily score below. The pattern over weeks is what tells you whether the program is working — a single bad day means nothing on its own.',
      },
    ],
  },
  {
    id: 'lateral-hip',
    label: 'Lateral Hip & Weight Acceptance',
    tag: 'Added 2026-11 · merged into Sessions A/B',
    accent: '#fb923c',
    bg: 'rgba(234,88,12,0.10)',
    description: 'Added for the outer-hip pull when the left foot lands and the right-glute gripping: steady side-hip loading, controlled weight acceptance through each leg, and even loading on both feet. Not shown as its own tab; the exercises live in Sessions A and B.',
    exercises: [
      {
        id: 'lh-wall-abd-iso',
        name: 'Standing Wall Hip-Abduction Isometric',
        subtitle: 'Both hips at once: the wall side presses, the standing side holds the pelvis level',
        sets: '5 × 30 s per side',
        freq: 'Sessions A & B, first',
        cues: [
          'Stand side-on to a wall, the near knee bent to 90° with the outside of the knee/thigh against the wall (a folded towel helps).',
          'Press into the wall and hold. The standing leg is working too: pelvis level, standing knee soft, trunk upright.',
          'Medium effort (5–7/10) you can hold steady the whole time. Do the left side first, then match it on the right.',
          'Progress: 45 s holds, then harder press. Regress: stand on both feet and just press the leg out.',
        ],
        videoId: 'NIycWL3cZEE',
        videoTitle: "Glute Med Wall Isometric",
        channel: "Evolutio Sports Physio Richmond (Melbourne)",
        search: 'standing wall hip abduction isometric physical therapy',
      },
      {
        id: 'lh-weight-shift',
        name: 'Split-Stance Weight Shift',
        subtitle: 'Weight acceptance: the moment the front foot takes your weight, done slowly',
        sets: '2 × 10 per side, 3 s hold',
        freq: 'Sessions A & B',
        cues: [
          'Short split stance, hand on a counter if you want it. Shift your weight forward onto the front foot over 2 s.',
          'As the foot takes the weight: knee tracks over the middle toes, pelvis stays level, the hip does not slide out to the side.',
          'Hold 3 s fully on the front leg, then shift back. Left leg first, then right, same reps.',
          'If the outer hip pulls, make the stance shorter and the shift slower rather than stopping.',
        ],
        videoId: '-xCit32uabY',
        videoTitle: "Split Stance Weight Shifts",
        channel: "Total Performance Physical Therapy",
        search: 'split stance weight shift hip physical therapy weight acceptance',
      },
      {
        id: 'lh-bridge-band-abd',
        name: 'Banded Glute Bridge with Abduction',
        subtitle: 'The push-out partner to Session B\'s ball-squeeze bridge',
        sets: '3 × 12',
        freq: 'Session A',
        cues: [
          'Mini band just above the knees. Bridge up, then press the knees out against the band at the top and hold 2 s.',
          'Hips level, ribs down, no low-back arch. Feet stay flat; don\'t let them roll onto their outside edges as the knees push out. Lower slowly with the knees still pushing out.',
          'Feel it in the side and back of both hips, evenly. If one side does all the work, slow down until both share it.',
        ],
        video_url: 'https://www.youtube.com/watch?v=z-lsr8cVuqo&t=985',   // same demo as the Home Beginner plan's Banded Bridge Hold Abductions
        search: 'banded glute bridge abduction physical therapy',
      },
      {
        id: 'lh-sit-to-stand',
        name: 'Elevated Sit-to-Stand',
        subtitle: 'Standing up evenly after sitting, the thing that hurts most',
        sets: '3 × 8',
        freq: 'Session B',
        cues: [
          'High chair or box (hips above knees), feet hip-width and even. Sit evenly on both sit bones before every rep.',
          'Lean forward, stand up smoothly with equal weight on both feet. No shifting toward the left.',
          'Lower over 3 s and touch down lightly. Two bathroom scales under the feet show whether you load them evenly.',
          'Progress: lower seat, then hold a dumbbell (box squat). Regress: higher seat or a hand on your thighs.',
        ],
        videoId: 'VT8zoJ-gXQY',
        videoTitle: "How to do the sit-to-stand exercise",
        channel: "PT Solutions Physical Therapy",
        search: 'sit to stand exercise physical therapy hip',
      },
      // Proformance round 2 (v216): swaps and later ladder steps, not extra rows.
      {
        id: 'pf-supine-band-ir',
        name: 'Supine Banded Hip IR (90/90)',
        subtitle: 'Hip internal rotation with nothing pressing on the hip',
        sets: '2 × 10 per side',
        freq: 'Swap / later step',
        cues: [
          'On your back, hips and knees at 90°, a mini band around both feet, feet apart.',
          'Turn one foot out against the band (that hip turns in), back to the middle, then the other.',
        ],
        video_url: 'https://youtu.be/C2pgSLZmEDM?t=13',
        videoTitle: 'Fix Your Tight Hips',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'supine banded hip internal rotation 90 90',
      },
      {
        id: 'pf-clamshell-dips',
        name: 'Two-Bench Clamshell Dips',
        subtitle: 'Both side hips at once: bottom side holds, top knee opens',
        sets: '2 × 8 per side',
        freq: 'Swap / later step',
        cues: [
          'Side plank between two benches: forearm on one, the bottom knee on the other.',
          'Open the top knee while the hips dip and lift. The knee takes the weight, not the bony point of the hip.',
        ],
        video_url: 'https://youtu.be/Fq1WQYAmGNE?t=6',
        videoTitle: 'Mobility Cheat sheet',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'two bench side plank clamshell dips',
      },
      {
        id: 'pf-adduction-rdl',
        name: 'Adduction + RDL',
        subtitle: 'Hinge with the other leg out to the side: inner thigh works and stretches',
        sets: '2 × 8 per side',
        freq: 'Swap / later step',
        cues: [
          'Outside leg straight out to the side, foot up on a bench or rack.',
          'Hinge forward on the standing leg with a long back, then stand tall.',
        ],
        video_url: 'https://youtu.be/9sb-0IyzKto?t=6',
        videoTitle: 'Hip Mobility Cheat Sheet',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'adductor RDL leg on bench',
      },
      {
        id: 'pf-staggered-squat',
        name: 'Staggered-Stance Squat',
        subtitle: 'Most of the weight on the front leg: the step before single-leg',
        sets: '3 × 8 per side',
        freq: 'Swap / later step',
        cues: [
          'One foot slightly ahead, most of the weight on the front leg.',
          'Squat down and up through the front leg, knee over the middle toes, pelvis level.',
        ],
        video_url: 'https://youtu.be/M2yjiZgUxqw?t=7',
        videoTitle: 'Unlock your first pistol squat',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'staggered stance squat',
      },
      {
        id: 'pf-sl-box-squat',
        name: 'Single-Leg Box Squat',
        subtitle: 'Sit to the bench and stand on one leg',
        sets: '3 × 5 per side',
        freq: 'Swap / later step',
        cues: [
          'Stand on one leg in front of a bench, the other leg off the floor.',
          'Sit back to touch the bench under control and stand back up on the same leg, pelvis level.',
        ],
        video_url: 'https://youtu.be/M2yjiZgUxqw?t=9',
        videoTitle: 'Unlock your first pistol squat',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'single leg box squat',
      },
      // v217: loaded standing internal rotation (Griffith, then Proformance) and a kneeling banded hip sweep.
      {
        id: 'pf-biased-ir-split-squat',
        name: 'Biased IR Split Squat',
        subtitle: 'Loaded internal rotation, held at the bottom (Griffith)',
        sets: '3 × 6 per side, 2 s hold',
        freq: 'Swap / later step',
        cues: [
          'Split stance, dumbbells in hand, torso turned about 45° toward the front leg.',
          'Lower and drive the front hip "pocket to opposite pocket"; squeeze that angle for 2 s at the bottom, then stand.',
        ],
        video_url: 'https://youtu.be/nWAodrlhTlM',
        videoTitle: 'Biased IR Split Squat',
        channel: 'Vernon Griffith',
        search: 'biased internal rotation split squat',
      },
      {
        id: 'pf-bulgarian-ir-lunge',
        name: 'Bulgarian IR Lunge',
        subtitle: 'Rear foot up: front-leg strength plus internal rotation every rep (Proformance)',
        sets: '3 × 8 per side',
        freq: 'Swap / later step',
        cues: [
          'Rear foot on a bench, weight at the chest. Lower straight down.',
          'As you stand, turn the pelvis toward the front leg (front hip turns in), then back. Only as deep as the front of the hip stays pinch-free.',
        ],
        video_url: 'https://youtu.be/KnSrR6yT_f4',
        videoTitle: 'Your Hips Need This!',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'bulgarian split squat internal rotation',
      },
      {
        id: 'pf-kneel-band-rot-ext',
        name: 'Banded Kneeling Hip Rotation + Extension',
        subtitle: 'Hip sweep through rotation into extension, kneeling (nothing pressing on the side of the hip)',
        sets: '2 × 6–8 per side',
        freq: 'Swap',
        cues: [
          'Kneel on one knee beside a bench, hand on it, mini band above both knees.',
          'Free knee forward, sweep the leg out, turn it and push it back into a long leg behind you; back the same way. Slow, hips square.',
        ],
        video_url: 'https://youtu.be/C2pgSLZmEDM?t=8',
        videoTitle: 'Fix Your Tight Hips',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'banded kneeling hip rotation extension',
      },
      // Out of the warm-up since v204 (figure-4 presses on the outer-hip tendons); kept here, unpicked,
      // so old Hip-tab logs keep its name. Still a catalog move and a swap option.
      {
        id: 'wu-piriformis',
        name: 'Piriformis Stretch',
        subtitle: 'Deep external rotators — common source of referred posterior hip pain',
        sets: '3 × 30 s per side',
        freq: 'Swap option',
        cues: [
          'Figure-4 on your back: ankle across the opposite knee, pull that thigh in.',
          'Keep both hips square on the floor — do not let the pelvis rotate.',
          'Stretch should sit deep in the glute, not in the front of the hip.',
        ],
        videoId: 'THeoEsh_Trw',
        videoTitle: "Supine Piriformis Stretch (figure four stretch)",
        channel: "FitLife Fitness, Aquatics and Physical Therapy",
        search: 'piriformis stretch physical therapy figure 4',
      },
      // Proformance (a physical therapist; the user's saved reel, 2026-11-21): hip internal rotation,
      // the range that is usually short after FAI surgery. Same moves as the catalog's coach moves.
      {
        id: 'pf-prone-banded-ir',
        name: 'Prone Banded Hip IR',
        subtitle: 'Hip turning in with the hip straight: no squeeze on the outer hip',
        sets: '2 × 10 per side',
        freq: 'Session A',
        cues: [
          'Lie face down, one knee bent to 90°, a long band from that foot to your hands.',
          'Let the foot fall out to the side (the hip turns in), ease a little further with the band, then bring the foot back to the middle with the hip.',
          'Hips stay flat on the floor. Left side first, then match it on the right. Last of the four moves in the clip.',
        ],
        videoId: 'iQhEqtez11k',
        videoTitle: 'This is why hips feel tight!',
        channel: 'Proformance',
        search: 'prone banded hip internal rotation',
      },
      {
        id: 'pf-side-lying-ir-lift',
        name: 'Side-Lying Hip IR Lift with Roller',
        subtitle: 'Strength for turning the hip in: the deep rotators and front of the glute med',
        sets: '2 × 10–12 per side, 2 s hold',
        freq: 'Session B',
        cues: [
          'Lie on your side, knees bent, a foam roller or firm pillow between the knees.',
          'Keep the knees on the roller and lift the top foot toward the ceiling (the top hip turns in), hold 2 s, lower slowly.',
          'Working the right hip means lying on the left: pad under it and keep that set short. Second of the four moves in the clip.',
        ],
        videoId: 'iQhEqtez11k',
        videoTitle: 'This is why hips feel tight!',
        channel: 'Proformance',
        search: 'side lying hip internal rotation foam roller between knees',
      },
      {
        id: 'pf-bench-ir-taps',
        name: 'Bench IR Knee Taps',
        subtitle: 'Active hip internal rotation, seated on the bench',
        sets: '2 × 10 per side',
        freq: 'Session A',
        cues: [
          'Sit on the end of a bench with one foot up on it, knee bent, the other leg long and wide to the floor.',
          'Drop the bent knee down and in toward the bench (the hip turns in), then lift it back up. Sit tall.',
          'Feet stay wide so the knee drops in without crossing over. Left side first.',
        ],
        video_url: 'https://youtu.be/1zXtCNDtZE8?t=11',
        videoTitle: 'Forget About Tight Hip',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'bench hip internal rotation knee taps',
      },
      {
        id: 'pf-hip-flexor-ir',
        name: 'Hip Flexor + IR Combo',
        subtitle: 'Front hip lifts while the back hip holds internal rotation',
        sets: '2 × 8 per side',
        freq: 'Session A',
        cues: [
          'Sit with one leg straight in front and the other bent behind you to the side (back hip turned in, like the back leg of a 90/90).',
          'Hands at the chest, sit tall and lift the straight front leg, then lower it. The back hip holds its turned-in position.',
        ],
        video_url: 'https://youtu.be/bTbeSTI5ZHc?t=7',
        videoTitle: 'Mobility Routine',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'seated hip flexor lift internal rotation',
      },
      {
        id: 'pf-bench-pigeon-hinge',
        name: 'Standing Bench Pigeon Hinge',
        subtitle: 'External rotation under load: hinge over a pigeon shin',
        sets: '2 × 8 per side',
        freq: 'Session A',
        cues: [
          'Stand at a bench and lay one shin across it in a pigeon, the other leg straight under you, a kettlebell in your hands.',
          'Hinge forward over the shin with a long back, then stand tall. Pelvis square, no twisting.',
        ],
        video_url: 'https://youtu.be/S3QAKuUbWjQ?t=3',
        videoTitle: '6 movement patterns your hips need',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'standing pigeon hinge bench kettlebell',
      },
      {
        id: 'pf-two-bench-side-plank',
        name: 'Two-Bench Side Plank with Top-Leg Abduction',
        subtitle: 'Side hip working through its range, no squeeze on the tendon',
        sets: '3 × 8 per side',
        freq: 'Session B',
        cues: [
          'Two benches a body-length apart: forearm or hand on one, the bottom shin on the other, hips up in a side plank.',
          'Lift the straight top leg and lower it slowly, hips stacked and level.',
          'Left side first, then match it. Regress: knees on the bench, or a floor side plank with the top leg lifting.',
        ],
        video_url: 'https://youtu.be/LDhUmFAOflY',
        videoTitle: 'Outer hip pain, try this!',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'two bench side plank hip abduction',
      },
      {
        id: 'pf-abduction-lift-overs',
        name: 'Quadruped Abduction Lift-Overs',
        subtitle: 'End-range hip opening on hands and knees',
        sets: '2 × 8 per side',
        freq: 'Session B',
        cues: [
          'On hands and knees with a foam roller standing up beside one knee.',
          'Lift that knee out to the side, up and over the roller, tap down on the far side, and back. Hips level, no leaning away.',
        ],
        video_url: 'https://youtu.be/LDhUmFAOflY?t=2',
        videoTitle: 'Outer hip pain, try this!',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'quadruped hip abduction lift over foam roller',
      },
      {
        id: 'jah-box-hip-opener',
        name: 'Box Hip Opener to Knee Tuck',
        subtitle: 'Leg out on a box, sweep it in to a knee tuck and back: active hip control (JAH Wellness)',
        sets: '2 × 6–8 per side',
        freq: 'Swap / later step',
        cues: [
          'Hands and one knee down, the other leg straight out to the side, foot on a box or the bench.',
          'Lift the foot, sweep the leg in to a knee tuck, reverse back onto the box. Hips and torso still; range over height.',
        ],
        video_url: 'https://www.facebook.com/reel/1136200405567071',
        videoTitle: 'Box Hip Opener to Knee Tuck',
        channel: 'JAH Wellness',
        search: 'box hip opener to knee tuck',
      },
      {
        id: 'jah-9090-tall-kneel',
        name: '90/90 Hip Switch to Tall Kneel',
        subtitle: '90/90 switch, then drive up to a tall kneel: rotation you control (JAH Wellness)',
        sets: '2 × 5–6 per side',
        freq: 'Swap',
        cues: [
          'Sit in 90/90, switch the knees side to side under control.',
          'From the 90/90, squeeze the glutes and drive up to a tall kneel, lower back with control. Tall-kneel part from about 2:00.',
        ],
        video_url: 'https://www.facebook.com/reel/2122378578634832',
        videoTitle: '90/90 Hip Switch to Tall Kneel',
        channel: 'JAH Wellness',
        search: '90/90 hip switch to tall kneel',
      },
      {
        id: 'jah-double-band-walk',
        name: 'Double-Banded Lateral Staggered-Stance Walks',
        subtitle: 'Bands at knees and ankles, staggered stance: a harder monster walk (JAH Wellness)',
        sets: '2 × 8–10 steps each way',
        freq: 'Swap',
        cues: [
          'One mini band above the knees, one at the ankles, one foot slightly ahead.',
          'Step sideways with both bands tight and knees over toes; switch the front foot for the way back.',
        ],
        video_url: 'https://www.facebook.com/reel/1028555249972362',
        videoTitle: 'Double-Banded Lateral Staggered-Stance Walks',
        channel: 'JAH Wellness',
        search: 'double banded lateral walk staggered stance',
      },
      {
        id: 'jah-sl-banded-getup',
        name: 'Single-Leg Banded Get Up',
        subtitle: 'Stand up and sit down on one leg from a box, arms in a Y against a band (JAH Wellness)',
        sets: '2 × 5–6 per side',
        freq: 'Swap',
        cues: [
          'Sit on a box, one foot down, the other hovering; band anchored in front, arms in a wide Y.',
          'Stand on the one leg and lower slowly back to the box. Pelvis level, knee over the middle toes.',
        ],
        video_url: 'https://www.facebook.com/reel/2194197284544129',
        videoTitle: 'Single-Leg Banded Get Up',
        channel: 'JAH Wellness',
        search: 'single leg box get up band',
      },
      {
        id: 'jah-hurdle-flow',
        name: 'Single-Leg Hurdle Flow',
        subtitle: 'Knee up and over a low hurdle while balancing on the other leg (JAH Wellness)',
        sets: '2 × 6 each way, per side',
        freq: 'Swap',
        cues: [
          'Stand on one leg beside a low hurdle (a box or a stick on cones). Hold a wall to start.',
          'Lift the other knee up, out and over, then back. Stand tall; standing knee stays out, pelvis level.',
        ],
        video_url: 'https://www.facebook.com/reel/2323757061697186',
        videoTitle: 'Single-Leg Hurdle Flow',
        channel: 'JAH Wellness',
        search: 'single leg hurdle step over balance',
      },
      {
        id: 'pf-cossack',
        name: 'Cossack Squat',
        subtitle: 'Side-to-side range and strength for cutting',
        sets: '3 × 5 per side',
        freq: 'Session B',
        cues: [
          'Wide stance, toes slightly out. Sit over one leg while the other stays straight, toes up; then shift across.',
          'Heel of the bent leg down, chest up. Hold a post or bench at first, then add a kettlebell at the chest.',
          'Only as deep as you control. Regress: wide squat with hands on the floor, shifting side to side.',
        ],
        video_url: 'https://youtu.be/QINs-Pfd-fw?t=4',
        videoTitle: 'Unlock your tight hips',
        channel: 'Dr. Alyssa Lu (Proformance)',
        search: 'cossack squat progression',
      },
    ],
  },

  {
    id: 'court',
    label: 'Back to Court',
    tag: 'Return to basketball · gated',
    accent: '#f97316',
    bg: 'rgba(249,115,22,0.10)',
    description: 'The steps from strength work back to playing: landing, stopping, then lateral power. Unlock each step with your Hip Check numbers, do it 2 sessions with no next-morning flare, then move to the next. After the last step, Court Ready and HoopStudy take over.',
    hipCheck: true,
    criteria: [
      'Start: Hip Check left side at least 80% of the right on every test, walking and stairs comfortable',
      'Single-leg stance 30 s with a level pelvis and 10 clean step-downs, each side',
      'Move up a step after 2 sessions at it with no flare the next morning',
      'Last step: left side within 90% of the right, then Court Ready / HoopStudy',
    ],
    exercises: [
      {
        id: 'court-pogos',
        name: 'Resisted Pogos',
        subtitle: 'Step 1 · small, quick ankle hops: the first impact',
        sets: '3 × 20 s',
        freq: '2× / week',
        cues: [
          'Start without the band: small quick hops off the balls of the feet, knees soft, landing even on both feet.',
          'Add the band once 3 × 20 s feels easy and the left hip stays quiet the next morning.',
        ],
        video_url: 'https://youtu.be/EgDlPE_dyvA',
        search: 'pogo hops',
      },
      {
        id: 'court-switch-stick',
        name: 'Split Stance Switch & Stick',
        subtitle: 'Step 2 · land and stick: weight acceptance at speed',
        sets: '3 × 6 per side',
        freq: '2× / week',
        cues: [
          'Switch legs in the air, land in a split stance and freeze for 2 s.',
          'On landing: front knee over toes, pelvis level, no hip sliding out. Left-leg landings first.',
        ],
        video_url: 'https://youtu.be/FDoBMzSwuKQ',
        search: 'split stance switch and stick',
      },
      {
        id: 'court-linear-decel',
        name: 'Linear Deceleration',
        subtitle: 'Step 3 · stopping in a straight line',
        sets: '4 × 3',
        freq: '2× / week',
        cues: ['Jog a few steps, stop in 2–3 short steps and hold the athletic stance.', 'Build speed over weeks, not sessions.'],
        video_url: 'https://youtu.be/5JEm0wCzaTg',
        search: 'linear deceleration drill',
      },
      {
        id: 'court-lateral-landing',
        name: 'Lateral Landing Progressions',
        subtitle: 'Step 4 · landing sideways on one leg',
        sets: '3 × 5 per side',
        freq: '2× / week',
        cues: ['Hop sideways onto one leg and stick it 2 s.', 'The landing hip stays under you: no hip drop, no knee caving.'],
        video_url: 'https://youtu.be/WcAzOUYlaB8',
        search: 'lateral landing progression',
      },
      {
        id: 'court-lateral-decels',
        name: 'Lateral Split Stance Decels',
        subtitle: 'Step 5 · stopping sideways: the defensive slide stop',
        sets: '4 × 3 per side',
        freq: '2× / week',
        cues: ['Shuffle and stop hard into a wide split stance.', 'Stop on the left as often as the right.'],
        video_url: 'https://youtu.be/hJqZaIUzFaQ',
        search: 'lateral split stance deceleration',
      },
      {
        id: 'court-lateral-bounds',
        name: 'Lateral Bounds',
        subtitle: 'Step 6 · lateral power, then cutting and full court',
        sets: '3 × 5 per side',
        freq: '2× / week',
        cues: ['Bound side to side, stick each landing 1 s.', 'When these feel easy both ways: Court Ready, then HoopStudy, then pickup.'],
        video_url: 'https://youtu.be/f3lz0RI03Co',
        search: 'lateral bounds',
      },
    ],
  },

  {
    id: 'progressions',
    label: 'Progressions',
    tag: 'Harder versions · reached from an exercise, never shown as a tab',
    accent: '#a3e635',
    bg: 'rgba(132,204,22,0.10)',
    description: 'Advanced and single-leg versions, reached through each exercise\'s progression ladder.',
    exercises: [
      {
        id: 'lv-bridge-march',
        name: 'Bridge March',
        subtitle: 'Hold the bridge and lift one foot at a time — the step between two legs and one',
        sets: '3 × 8 per side',
        freq: 'Per session',
        cues: [
          'Bridge up, ball squeeze optional, hips level.',
          'Lift one foot an inch, set it down, then the other. The hips must not drop or rotate.',
          'If the pelvis tips toward the lifted leg, stay at the two-leg bridge a while longer.',
        ],
        search: 'glute bridge march exercise',
      },
      {
        id: 'lv-sl-bridge',
        name: 'Single-Leg Glute Bridge',
        subtitle: 'One foot down, the other knee pulled in or leg straight',
        sets: '3 × 10 per leg',
        freq: 'Per session',
        cues: [
          'Working foot flat, other knee hugged in (easier) or leg straight out (harder).',
          'Drive through the heel, ribs down, hips level at the top — squeeze 1 s.',
          'Stop the set when the hip on the free side starts to sag.',
        ],
        videoId: 'ADGDhSfU3dM',
        videoTitle: "Single Leg Glute Bridge Exercise",
        channel: "Advanced Clinical Physiotherapy",
        search: 'single leg glute bridge physical therapy',
      },
      {
        id: 'lv-sl-hip-thrust',
        name: 'Single-Leg Hip Thrust',
        subtitle: 'Shoulders on a bench, one foot on the floor',
        sets: '3 × 8 per leg',
        freq: 'Per session',
        cues: [
          'Upper back on a bench, working foot under the knee at the top.',
          'Lower with control, drive up to full hip extension, pelvis level.',
          'Add a dumbbell on the hip once 3 × 12 is easy.',
        ],
        videoId: '4ilXaDauMnE',
        videoTitle: "How To Perform The Bodyweight Single-Leg Hip Thrust 🍑 #fyp #glutelab #shorts #gluteworkout #glutes",
        channel: "Bret Contreras Glute Guy",
        search: 'single leg hip thrust bench',
      },
      {
        id: 'lv-sl-elevated-ham-bridge',
        name: 'Single-Leg Elevated Hamstring Bridge',
        subtitle: 'One heel on the box, the other leg up',
        sets: '3 × 8 per leg',
        freq: 'Per session',
        cues: [
          'One heel on a box or bench, other leg pointing up or knee bent.',
          'Drive through the heel, hips level, ribs down.',
          'Cramping in the hamstring means shorten the range, not push through.',
        ],
        videoId: 'dUnGItvrneg',
        videoTitle: "SL Foot Elevated Isometric Hamstring Bridge",
        channel: "FastTrack Training & Rehab",
        search: 'single leg elevated hamstring bridge',
      },
      {
        id: 'lv-slider-ham-curl',
        name: 'Slider Hamstring Curl',
        subtitle: 'Bridge up, then slide the heels out and back',
        sets: '3 × 8',
        freq: 'Per session',
        cues: [
          'Heels on sliders or a towel on a smooth floor, bridge up.',
          'Slide the heels out slowly keeping the hips up, then pull them back in.',
          'Lower the hips between reps at first; keep them up the whole set later.',
        ],
        videoId: 'g5TbbbzDqZ8',
        videoTitle: "How To: Slider Leg Curl",
        channel: "Kia Khadem",
        search: 'slider hamstring curl',
      },
      {
        id: 'lv-sl-slider-ham-curl',
        name: 'Single-Leg Slider Hamstring Curl',
        subtitle: 'The slider curl on one leg',
        sets: '3 × 6 per leg',
        freq: 'Per session',
        cues: [
          'Same as the two-leg slider curl, one heel on the slider, other leg up.',
          'Slow on the way out — that is the hard part.',
          'Hips stay level; if they rotate, go back to two legs.',
        ],
        videoId: 'SLRv1VZIpQs',
        videoTitle: "Single Leg Hamstring Curl with Slider (Eccentric)",
        channel: "E3 Rehab Exercise Library",
        search: 'single leg slider hamstring curl',
      },
      {
        id: 'lv-copenhagen-long',
        name: 'Copenhagen Side Plank (Long Lever)',
        subtitle: 'Top FOOT on the bench instead of the knee',
        sets: '3 × 20 s per side',
        freq: 'Per session',
        cues: [
          'Side plank with the inside of the top foot/ankle on a bench, bottom leg free.',
          'Hips stacked and lifted; squeeze the top leg down into the bench.',
          'Groin pain (not effort) means back to the knee version.',
        ],
        warning: 'Long-lever Copenhagen loads the groin hard — move up only when the knee version is easy and pain-free.',
        videoId: 'aDsaGBnvDQo',
        videoTitle: "Copenhagen Plank Long lever | Step-by-Step Tutorial",
        channel: "Physio Plus Fitness",
        search: 'copenhagen plank long lever',
      },
      {
        id: 'lv-copenhagen-raise',
        name: 'Copenhagen with Bottom-Leg Raises',
        subtitle: 'Long-lever Copenhagen, lift the bottom leg up to meet the bench',
        sets: '2 × 8 per side',
        freq: 'Per session',
        cues: [
          'Long-lever Copenhagen position.',
          'Raise the bottom leg up toward the bench, lower slowly.',
          'Hips stay up the whole set.',
        ],
        videoId: 'ncNf2whKbVA',
        videoTitle: "Copenhagen Plank Bottom Leg Lifts",
        channel: "Ambitious Athletics",
        search: 'copenhagen plank leg raise',
      },
      {
        id: 'lv-side-plank-abduction',
        name: 'Side Plank with Top-Leg Raise',
        subtitle: 'Full side plank, lift the top leg',
        sets: '3 × 8 per side',
        freq: 'Per session',
        cues: [
          'Side plank from the elbow and feet (or knees to start).',
          'Lift the top leg slightly behind you, toes forward — not up toward the ceiling.',
          'Body stays in one line; no hip sag.',
        ],
        videoId: '7lU38lnnHCg',
        videoTitle: "side plank hip abduction",
        channel: "re.PHYSIO Physical Therapy & Performance",
        search: 'side plank hip abduction',
      },
      {
        id: 'lv-airplane-free',
        name: 'Hip Airplane (No Support)',
        subtitle: 'The airplane without the roller',
        sets: '2 × 6 per leg',
        freq: 'Per session',
        cues: [
          'Hinge on one leg, arms out, trunk parallel to the floor.',
          'Rotate the pelvis open and closed over the standing hip, slowly.',
          'Fingertips on a wall if balance limits it.',
        ],
        videoId: 'uEqg50HSqMk',
        videoTitle: "Hip Airplane Exercise For Mobility And Strength",
        channel: "Dr. Carl Baird",
        search: 'hip airplane exercise',
      },
      {
        id: 'lv-airplane-weighted',
        name: 'Weighted Hip Airplane',
        subtitle: 'Hold a light dumbbell or plate against the chest',
        sets: '2 × 6 per leg',
        freq: 'Per session',
        cues: [
          'Same airplane, light weight held at the chest.',
          'Rotation comes from the standing hip, not the low back.',
          'Weight goes up only when every rep is smooth.',
        ],
        videoId: 'HnR7Nz02Mms',
        videoTitle: "Kettlebell Hip Airplane",
        channel: "Movement Physio",
        search: 'weighted hip airplane',
      },
      {
        id: 'lv-sl-rdl-kb',
        name: 'Single-Leg RDL with Kettlebell',
        subtitle: 'Weight in the hand opposite the standing leg',
        sets: '3 × 8 per leg',
        freq: 'Per session',
        cues: [
          'Kettlebell or dumbbell in the opposite hand.',
          'Hinge back, long spine, pelvis square to the floor — no opening up.',
          'Start light; balance and a level pelvis matter more than the load.',
        ],
        videoId: 'ejaC0QxtzN0',
        videoTitle: "Single Leg Kettlebell Romanian Deadlift (RDL)",
        channel: "Movement Physio",
        search: 'single leg rdl kettlebell',
      },
      {
        id: 'lv-sl-rdl-reach',
        name: 'Single-Leg RDL to Knee Drive',
        subtitle: 'Hinge down, stand up straight into a knee drive',
        sets: '3 × 8 per leg',
        freq: 'Per session',
        cues: [
          'Single-leg RDL down, then stand and drive the free knee up to hip height.',
          'Hold the top 1 s balanced, then hinge again.',
          'A pinch in the front of the hip at the knee drive means stop at standing tall.',
        ],
        videoId: 'I37TdFmIyhY',
        videoTitle: "Single Leg RDL to Knee Drive",
        channel: "E3 Rehab Exercise Library",
        search: 'single leg rdl to knee drive',
      },
      {
        id: 'lv-step-up-db',
        name: 'Weighted Step Up with Leg Raise',
        subtitle: 'Step up with leg raise holding dumbbells',
        sets: '3 × 8 per leg',
        freq: 'Per session',
        cues: [
          'Dumbbells at the sides, same low step to start.',
          'Drive up, knee to hip height at the top, lower in 2–3 s.',
          'Raise the step height before the weight.',
        ],
        videoId: 'Ppg0gX1BrQI',
        videoTitle: "DB Step Up with Knee Drive",
        channel: "The BeFit Physio Method",
        search: 'dumbbell step up knee drive',
      },
      {
        id: 'lv-high-step-up',
        name: 'High Box Step Up',
        subtitle: 'Box at knee height or a little above',
        sets: '3 × 8 per leg',
        freq: 'Per session',
        cues: [
          'Box around knee height.',
          'All the push comes from the top leg — no bounce off the floor foot.',
          'Pelvis level; the knee tracks over the middle toes.',
        ],
        videoId: 'RhYwWOd87dI',
        videoTitle: "How To Perform The High Box Step-up",
        channel: "Champion Physical Therapy and Performance",
        search: 'high box step up',
      },
      {
        id: 'lv-lateral-step-down',
        name: 'Lateral Step-Down',
        subtitle: 'Stand on the step, lower the other heel to tap the floor',
        sets: '3 × 10 per leg',
        freq: 'Per session',
        cues: [
          'Stand sideways on a low step on one leg.',
          'Slowly lower the other heel to touch the floor, then stand back up.',
          'Knee over the middle toes, pelvis level — that is the whole exercise.',
        ],
        videoId: '_r_vsI64pyw',
        videoTitle: "Lateral Step Down",
        channel: "E3 Rehab Exercise Library",
        search: 'lateral step down exercise',
      },
      {
        id: 'lv-lateral-step-up-weighted',
        name: 'Weighted Side Step-Ups',
        subtitle: 'Side step-ups holding dumbbells or a goblet weight',
        sets: '3 × 8 per leg',
        freq: 'Per session',
        cues: [
          'Same side step-up, weight held goblet-style or at the sides.',
          'Control the way down.',
          'Pelvis level; a hip drop means too heavy or too high.',
        ],
        videoId: 'xOwIRnI4VxA',
        videoTitle: "Weighted Lateral step ups",
        channel: "Jenny B",
        search: 'weighted lateral step up',
      },
      {
        id: 'lv-sl-pad-reach',
        name: 'Single-Leg Pad Balance + Clock Reaches',
        subtitle: 'On the pad, reach the free foot to 3 points',
        sets: '3 × 5 reaches per leg',
        freq: 'Per session',
        cues: [
          'Stand on the pad on one leg.',
          'Tap the free foot forward, to the side, and behind, returning to center each time.',
          'Stance hip stays still and level.',
        ],
        videoId: 'mjzu4CEkTLE',
        videoTitle: "Single Leg Balance Clock",
        channel: "Movement Physio",
        search: 'single leg balance pad clock reach',
      },
      {
        id: 'lv-sl-pad-catch',
        name: 'Single-Leg Pad Balance + Ball Catches',
        subtitle: 'Partner or wall tosses while balancing on the pad',
        sets: '3 × 10 catches per leg',
        freq: 'Per session',
        cues: [
          'On the pad, catch and return a ball from a partner or off a wall.',
          'Toss to different heights and sides as it gets easier.',
          'This is the bridge back to court reactions — stay on it until it is boring.',
        ],
        videoId: '_3xk3oQd4JY',
        videoTitle: "Single Leg Stance with Ball Throw",
        channel: "VisionExPhysiology",
        search: 'single leg balance ball toss',
      },
      {
        id: 'lv-standing-march',
        name: 'Standing Banded March (No Wall)',
        subtitle: 'The banded march on one leg without wall support',
        sets: '2 × 8 per side',
        freq: 'Per session',
        cues: [
          'Band around the forefeet, stand tall without holding on.',
          'Drive one knee to hip height, hold 2 s, lower slowly.',
          'Stop at the height where the front of the hip stays quiet.',
        ],
        videoId: 'yo9XK585cSI',
        videoTitle: "Standing banded march for hip flexor strengthening",
        channel: "Strong Stride Physical Therapy & Performance",
        search: 'standing banded hip flexor march',
      },
      {
        id: 'lv-deficit-reverse-lunge',
        name: 'Deficit Reverse Lunge',
        subtitle: 'Front foot on a low step, step back',
        sets: '3 × 8 per leg',
        freq: 'Per session',
        cues: [
          'Front foot on a 2–4" step, step the other foot back.',
          'Torso tall, front knee over the middle toes.',
          'Skip this while lunges provoke the hip.',
        ],
        videoId: 'r_UZ5OLa--c',
        videoTitle: "How to: Dumbbell Deficit Reverse Lunges (Growth & Strength)",
        channel: "David Iglesias",
        search: 'deficit reverse lunge',
      },
      {
        id: 'lv-bulgarian-split-squat',
        name: 'Bulgarian Split Squat',
        subtitle: 'Rear foot on a bench',
        sets: '3 × 8 per leg',
        freq: 'Per session',
        cues: [
          'Rear foot on a bench, front foot far enough forward that the shin stays fairly upright.',
          'Lower straight down, front heel stays heavy.',
          'Bodyweight first; dumbbells once 3 × 10 is easy and pain-free.',
        ],
        videoId: 'lG3MsPmEQQk',
        videoTitle: "🔥 Bulgarian Split Squat Tutorial",
        channel: "Squat University",
        search: 'bulgarian split squat form',
      },
      {
        id: 'lv-bird-dog-loaded',
        name: 'Bird Dog with Ankle Weight or Band',
        subtitle: 'Same bird dog, with resistance on the moving leg',
        sets: '3 × 8 per side, 3 s hold',
        freq: 'Per session',
        cues: [
          'Light ankle weight, or a band from the hand to the opposite foot.',
          'Pelvis square to the floor, reach long.',
          'Resistance makes rotation harder to resist — that is the point.',
        ],
        videoId: 'JvwFtLGgVAk',
        videoTitle: "EricCressey.com: Band-Resisted Birddog",
        channel: "Eric Cressey",
        search: 'bird dog with band',
      },
      {
        id: 'lv-step-stick',
        name: 'Step and Stick',
        subtitle: 'Step forward onto one leg and freeze: weight acceptance with a real step',
        sets: '2 × 8 per side',
        freq: 'Per session',
        cues: [
          'Step forward, land on the whole foot and stand on that leg for 2–3 s, the back foot just off the floor.',
          'Pelvis level, knee over the middle toes, no hip sliding out. Left leg first.',
        ],
        videoId: 'F1K8Q1XmSwQ',
        videoTitle: "Step and Stick Exercise",
        channel: "Kevin Sheehan's Running Exercises and Drills",
        search: 'step and stick single leg balance physical therapy',
      },
      {
        id: 'lv-lateral-step-stick',
        name: 'Lateral Step and Stick',
        subtitle: 'Step sideways onto one leg and freeze: the side-to-side version',
        sets: '2 × 8 per side',
        freq: 'Per session',
        cues: ['Big step sideways, stick on the landing leg for 2–3 s.', 'The landing hip stays under you; the trunk does not lean over it.'],
        videoId: 'kzjp2dQLhfk',
        videoTitle: "Lateral Step & Stick",
        channel: "Keep It Moving Physical Therapy & Wellness",
        search: 'lateral step and stick hip stability',
      },
      {
        id: 'lv-box-squat',
        name: 'Box Squat',
        subtitle: 'The sit-to-stand with a lower box and load',
        sets: '3 × 8',
        freq: 'Per session',
        cues: ['Sit back to a box at knee height, touch lightly, stand up evenly on both feet.', 'Hold a dumbbell at the chest once 3 × 8 is easy.'],
        video_url: 'https://youtu.be/rMEPHwNhQfo',   // PJF's Box Squat demo
        search: 'box squat',
      },
    ],
  },
];

/** Every exercise by id — including ones dropped in the merge, so old logs keep names. */
export const EXERCISE_INDEX = Object.fromEntries(
  SOURCE_SECTIONS.flatMap(s => (s.exercises || []).map(ex => [ex.id, ex]))
);

const sourceSection = (id) => SOURCE_SECTIONS.find(s => s.id === id);
const BOTH = ['mrc-distraction-ir', 'mrc-seated-banded-ir', 'mrc-quadruped-hip-hike', 'pt-sl-balance-pad',
  'mrc-copenhagen-knee', 'lh-weight-shift'];

/** Pull exercises from the catalog, tagged with where they came from and which session(s). */
function pick(session, ids) {
  return ids.map(id => {
    const ex = EXERCISE_INDEX[id];
    if (!ex) throw new Error(`hip_protocol: unknown exercise ${id}`);
    return {
      ...ex,
      source: id.startsWith('mrc-') ? 'Motion RC' : id.startsWith('lh-') ? 'Lateral hip' : id.startsWith('pf-') ? 'Proformance' : 'PT',
      freq: BOTH.includes(id) ? 'Sessions A & B' : `Session ${session}`,
          };
  });
}

const SESSION_CRITERIA = sourceSection('pt').criteria;

/**
 * Merged PT + Motion RC plan. One exercise per movement slot per session; where the two
 * programs overlapped, one version sits in A and the other in B. Exceptions done every
 * session (BOTH): the mobility prep, quadruped hip hikes as the pelvic-rotation warm-up,
 * the BOSU/pad single-leg balance (replaced flat-ground stance), and the Copenhagen. Dropped as duplicates:
 * Modified Side Plank (covered by the side plank clamshell) and Band Walks (Monster Walk).
 */
// v206 restructure (docs/research: LEAP, Personalised Hip Therapy; docs/PROGRAM_DESIGN.md "Rehab sessions"):
// a short daily dose (Pelvic Reset + the hip warm-up) plus 3 strength days of 3 prep drills and 9-10 working
// moves, one per slot. Every other variation is a swap on the Lift card (HIP_SWAPS), and the harder ones come in
// as later-phase ladder steps (HIP_LADDERS), so load and difficulty go up every 2 weeks. Nothing was removed.
const SESSION_A = {
  id: 'session-a',
  label: 'Session A',
  tag: 'Strength · Alternates with B',
  accent: '#22d3ee',
  bg: 'rgba(2,132,199,0.10)',
  description: 'Three strength days a week, alternating A and B. Three prep drills, then one exercise per slot: side-hip hold, weight acceptance, balance, bridge, side plank, single-leg hinge, hip flexors, step-up, Copenhagen. Other versions of each are swaps; every 2 weeks each one moves a step up. Quality over load; pelvis level throughout.',
  criteria: SESSION_CRITERIA,
  exercises: pick('A', [
    'mrc-distraction-ir', 'mrc-seated-banded-ir', 'mrc-quadruped-hip-hike',
    'lh-wall-abd-iso',
    'lh-weight-shift',
    'pt-sl-balance-pad',
    'mrc-elevated-ham-bridge',
    'mrc-side-plank-clamshell',
    'pt-sl-rdl',
    'mrc-hip-flexor-march',
    'pt-step-ups',
    'mrc-copenhagen-knee',
  ]),
};

const SESSION_B = {
  id: 'session-b',
  label: 'Session B',
  tag: 'Strength · Alternates with A',
  accent: '#e879f9',
  bg: 'rgba(192,38,211,0.10)',
  description: 'The partner to Session A: the same three prep drills, then weight acceptance, balance, bridge, side hip, pelvic control, internal-rotation strength, airplane, sit-to-stand, a lateral lunge and the Copenhagen. Other versions are swaps; every 2 weeks each moves a step up. Quality over load; pelvis level throughout.',
  criteria: SESSION_CRITERIA,
  exercises: pick('B', [
    'mrc-distraction-ir', 'mrc-seated-banded-ir', 'mrc-quadruped-hip-hike',
    'lh-weight-shift',
    'pt-sl-balance-pad',
    'pt-bridge-squeeze',
    'pt-side-lying-abduction',
    'mrc-standing-hip-hike',
    'pf-side-lying-ir-lift',
    'mrc-hip-airplane',
    'lh-sit-to-stand',
    'mrc-adductor-slider-lunge',
    'mrc-copenhagen-knee',
  ]),
};

/** The three prep drills that open each strength day (the Lift card shows them as the warm-up). */
export const SESSION_PREP_IDS = ['mrc-distraction-ir', 'mrc-seated-banded-ir', 'mrc-quadruped-hip-hike'];

/**
 * Swaps per slot (by the slot's main exercise id): the other versions of that movement, shown under Swap on
 * the Lift card. Ladder steps (HIP_LADDERS) aren't repeated here: they come in on their own phase.
 */
export const HIP_SWAPS = {
  'mrc-distraction-ir':       ['mrc-distraction-er', 'pf-bench-ir-taps'],
  'mrc-seated-banded-ir':     ['pf-supine-band-ir', 'pf-prone-banded-ir', 'mrc-tfl-ir-stretch'],
  'mrc-quadruped-hip-hike':   ['pf-kneel-band-rot-ext', 'pt-bird-dog'],
  'mrc-elevated-ham-bridge':  ['lh-bridge-band-abd', 'pt-prone-ext'],
  'mrc-side-plank-clamshell': ['pf-clamshell-dips', 'mrc-monster-walk', 'pt-fire-hydrant', 'jah-double-band-walk'],
  'pt-sl-rdl':                ['pf-bench-pigeon-hinge'],
  'mrc-hip-flexor-march':     ['pf-hip-flexor-ir', 'pt-slr'],
  'pt-step-ups':              ['pt-posterior-lunge'],
  'pt-bridge-squeeze':        ['lh-bridge-band-abd', 'pt-prone-ext-bent'],
  'pt-side-lying-abduction':  ['mrc-monster-walk', 'mrc-side-plank-clamshell', 'jah-box-hip-opener'],
  'pf-abduction-lift-overs':  ['jah-box-hip-opener'],
  'pf-two-bench-side-plank':  ['jah-box-hip-opener'],
  'mrc-standing-hip-hike':    ['pt-fire-hydrant'],
  'pf-side-lying-ir-lift':    ['pf-prone-banded-ir', 'jah-9090-tall-kneel'],
  'lh-sit-to-stand':          ['pt-lateral-step-ups', 'jah-sl-banded-getup'],
  'mrc-adductor-slider-lunge': ['pf-adduction-rdl', 'pt-lateral-step-ups'],
  'pt-sl-balance-pad':       ['jah-hurdle-flow'],
};

/** Pool work isn't happening right now — kept at the end, marked optional. */
const optionalPool = (id) => {
  const s = sourceSection(id);
  return { ...s, tag: `Optional · ${s.tag.split('·').slice(1).join('·').trim() || s.tag}` };
};

export const SECTIONS = [
  sourceSection('warmup'),
  sourceSection('pelvic-reset'),
  SESSION_A,
  SESSION_B,
  sourceSection('recovery'),
  sourceSection('court'),
  sourceSection('benchmarks'),
  optionalPool('pool-mobility'),
  optionalPool('pool-strength'),
  optionalPool('aerobic'),
];

/**
 * Published benchmarks from the Mass General Brigham Sports Medicine "Rehabilitation Protocol
 * for Hip Arthroscopy for Femoroacetabular Impingement" (rev. 07/2024).
 *
 * This is REFERENCE, not prescription — a yardstick to compare against and to bring to a PT
 * visit. Phase boundaries are weeks post-op, computed from pref('hip_surgery_date').
 * Source: https://www.massgeneral.org/assets/MGH/pdf/orthopaedics/sports-medicine/physical-therapy/rehabilitation-protocol-for-hip-labral-postop.pdf
 */
export const PROTOCOL_SOURCE = {
  name: 'Mass General Brigham Sports Medicine — Hip Arthroscopy for FAI (rev. 07/2024)',
  url: 'https://www.massgeneral.org/assets/MGH/pdf/orthopaedics/sports-medicine/physical-therapy/rehabilitation-protocol-for-hip-labral-postop.pdf',
};

export const PROTOCOL_PHASES = [
  {
    id: 'I', label: 'Phase I — Immediate', weeks: '0–2 weeks', from: 0, to: 2,
    precautions: [
      'No active straight leg raises',
      'Avoid sitting more than 30 min; sit with hip angle under 90°',
      'No crossing legs',
    ],
    criteria: [
      'Minimal pain with ambulation and at rest',
      'Non-antalgic gait with crutches',
    ],
  },
  {
    id: 'II', label: 'Phase II — Intermediate', weeks: '3–5 weeks', from: 3, to: 5,
    precautions: [
      'No active straight leg raises',
      'Avoid functional activities that cause hip pain',
    ],
    criteria: [
      'ROM within functional limits',
      'Ascend/descend 8-inch step with good pelvic control',
      'Good pelvic control during single-limb stance',
      'Normalized gait without an assistive device',
      'Good neuromuscular control and optimal muscle firing patterns',
    ],
  },
  {
    id: 'III', label: 'Phase III — Late', weeks: '6–11 weeks', from: 6, to: 11,
    precautions: [
      'No extreme combined ROM (flexion/IR, flexion/ER)',
      'No active straight leg raises until 8 weeks',
      'No running, no plyometrics, no pivoting on the operative leg',
      'No squatting below 90°',
    ],
    criteria: [
      'ROM at least 90% of the other side, pain-free',
      'Strength of operative hip 75% of the other side',
      'Normalized gait, pain-free, without an assistive device',
      'Good pelvic control during single-limb stance and dynamic balance',
      'No pain at rest, with daily activities, or walking',
      'Good neuromuscular control and optimal muscle firing patterns',
    ],
  },
  {
    id: 'IV', label: 'Phase IV — Transitional', weeks: '12–15 weeks', from: 12, to: 15,
    precautions: [
      'No extreme combined ROM (flexion/IR, flexion/ER)',
      'No running, no squatting below 90°',
      'No symptom provocation during walking, daily activities, or exercise',
    ],
    criteria: [
      'Y Balance Test limb symmetry 80% of the uninvolved side',
      'Strength of operative hip 90% of the uninvolved side',
      'Progressed exercise program performed without pain',
      'No joint inflammation, muscular irritation, or pain',
    ],
  },
  {
    id: 'V', label: 'Phase V — Early Return to Sport', weeks: '16+ weeks', from: 16, to: 9999,
    precautions: [
      'If post-exercise joint pain or limping occurs, reduce the activity level',
      'Jogging starts at 16–18 weeks only if cleared by the surgeon',
    ],
    criteria: [
      'Single-leg hop with no contralateral pelvic drop, no knee valgus, no pain',
      'Cross-over triple hop for distance 90% of the uninvolved side',
      'Y Balance Test limb symmetry 80% of the uninvolved side',
      'Able to jog 30 minutes',
      'Sport-specific drills without pain',
    ],
  },
];

/**
 * Rotation and neuromuscular work that the published protocol includes and this playbook
 * does not. Listed to take to a PT — NOT to self-prescribe on a repaired hip.
 */
export const PROTOCOL_GAPS = [
  { name: 'Hip rotations on stool (IR/ER)', phase: 'II' },
  { name: 'Prone hip internal rotation with resistance', phase: 'II' },
  { name: 'Side-lying clamshell in neutral', phase: 'II' },
  { name: 'Banded hip clamshell', phase: 'III' },
  { name: 'Single-leg balance with clock taps', phase: 'III' },
  { name: 'Single-leg balance with hip abduction + band resistance', phase: 'III' },
  { name: 'Backwards monster walk with band', phase: 'III' },
  { name: 'Pallof press', phase: 'III' },
  { name: 'Prone lying 15 min, 2–3× daily (hip flexor contracture)', phase: 'I' },
];

/**
 * 6–8 week aerobic ramp. This lived in the planning conversation but never made it into
 * the v4 document — the doc only says "increase by ~5 min each week". Indexed by week
 * number from pref('hip_progress').started.
 */
export const AEROBIC_PROGRESSION = [
  { week: 1, minutes: '20 min/day' },
  { week: 2, minutes: '25 min/day' },
  { week: 3, minutes: '30 min/day' },
  { week: 4, minutes: '35 min/day' },
  { week: 5, minutes: '40 min/day' },
  { week: 6, minutes: '45 min/day' },
  { week: 7, minutes: '45–60 min/day as tolerated' },
  { week: 8, minutes: '45–60 min/day as tolerated' },
];

/**
 * Post-pool cooldown. Also from the planning conversation and missing from the v4 doc.
 */
export const POST_POOL = [
  'Walk 5 minutes',
  'Half-kneeling hip flexor stretch',
  'Thomas stretch',
  'Ice only if the hip becomes irritated',
];

/** Weekly schedule from the playbook. Index 0 = Sunday, matching Date#getDay(). */
// Monday of a known week — anchors the A/B alternation so it's stable across reloads.
const AB_EPOCH = new Date(2026, 9, 5, 12);   // Mon 5 Oct 2026 — an "A-first" week

const STRENGTH = ['warmup', 'pelvic-reset'];
const OFF_DAY = { focus: 'Easy walk or bike + Pelvic Reset', sections: ['warmup', 'pelvic-reset'] };

/**
 * The week containing `date`, Sun–Sat. Mon/Wed/Fri are strength days alternating A and B:
 * A-first weeks run A·B·A, the next week B·A·B. Everything else is an easy day.
 */
export function weeklySchedule(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const monday = new Date(d);
  monday.setDate(d.getDate() - d.getDay() + 1);   // the Monday of this Sun–Sat week
  const weeks = Math.round((monday - AB_EPOCH) / (7 * 864e5));
  const aFirst = ((weeks % 2) + 2) % 2 === 0;
  const session = (isA) => isA
    ? { focus: 'Session A', sections: [...STRENGTH, 'session-a'] }
    : { focus: 'Session B', sections: [...STRENGTH, 'session-b'] };
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const plan = [OFF_DAY, session(aFirst), OFF_DAY, session(!aFirst), OFF_DAY, session(aFirst), OFF_DAY];
  return plan.map((p, i) => ({ day: days[i], ...p }));
}

/**
 * What today's hip work is: the main section (the strength session on Mon/Wed/Fri,
 * Pelvic Reset otherwise) and how much of it is checked off. No hip restrictions
 * (the user's call).
 * Shared by the Hip tab (which tab to open), the Home card and the Plans card.
 */
export function hipToday({ done = {}, custom = [], date = new Date() } = {}) {
  const day = weeklySchedule(date)[date.getDay()];
  const sectionId = day.sections[day.sections.length - 1];
  const section = SECTIONS.find(s => s.id === sectionId);
  const items = [...(section.exercises || []), ...custom.filter(c => c.sectionId === sectionId)];
  // The warm-up comes before any lift ("Do this before PT work, the pool, or any lift"), so Today
  // shows its progress first, ahead of the day's workout.
  const wu = [...(SECTIONS.find(s => s.id === 'warmup')?.exercises || []), ...custom.filter(c => c.sectionId === 'warmup')];
  return {
    sectionId,
    sectionLabel: section.label,
    session: /^session-([a-z])$/.exec(sectionId)?.[1]?.toUpperCase() || null,
    warmup: { done: wu.filter(e => done[e.id]).length, total: wu.length },
    label: day.focus,
    strength: sectionId.startsWith('session-'),
    done: items.filter(e => done[e.id]).length,
    total: items.length,
  };
}

/** Flat lookup of every exercise across sections. */
export const ALL_EXERCISES = SOURCE_SECTIONS.flatMap(s =>
  (s.exercises || []).map(ex => ({ ...ex, sectionId: s.id }))
);

/**
 * Side-hip (lateral hip / abductor) exercises — the load that lands on the sore area.
 * Counted per week so total volume is visible, which matters more than any one exercise.
 */
export const SIDE_HIP_IDS = new Set([
  'pt-side-lying-abduction', 'pt-side-plank', 'pt-band-walks', 'pt-fire-hydrant',
  'mrc-monster-walk', 'mrc-quadruped-hip-hike', 'mrc-standing-hip-hike',
  'mrc-side-plank-clamshell', 'mrc-copenhagen-knee', 'ps-abduction',
  'lh-wall-abd-iso', 'lh-supine-abd-iso', 'lh-bridge-band-abd',
  'pf-two-bench-side-plank', 'pf-abduction-lift-overs', 'jah-box-hip-opener', 'jah-double-band-walk',
]);

/** Side-hip exercises checked off in the Sun–Sat week containing `date`. */
export function sideHipCount(logs, date = new Date(), extraIds = []) {
  const ids = new Set([...SIDE_HIP_IDS, ...extraIds]);
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  d.setDate(d.getDate() - d.getDay());
  let n = 0;
  for (let i = 0; i < 7; i++) {
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    for (const [id, done] of Object.entries(logs[k] || {})) if (done && ids.has(id)) n++;
    d.setDate(d.getDate() + 1);
  }
  return n;
}

/** Planned side-hip exercises per week on the A/B schedule (A·B·A or B·A·B). */
export function plannedSideHip(date = new Date()) {
  const per = (id) => (SECTIONS.find(s => s.id === id)?.exercises || []).filter(e => SIDE_HIP_IDS.has(e.id)).length;
  return weeklySchedule(date).reduce((n, d) => {
    const sid = d.sections.find(x => x.startsWith('session-'));
    return n + (sid ? per(sid) : 0);
  }, 0);
}

/**
 * Movement-type tags from an exercise name. Name-based so they apply across the whole
 * catalog (PJF, BWS, hip) without hand-tagging every entry.
 */
const PATTERN_RULES = [
  ['deep-rotation',       /90\s*\/\s*90|mermaid/i],
  ['hip-forward-stretch', /hip flexor\s*\/\s*quad bridge|couch stretch|hip flexor stretch|kneeling hip flexor|thomas/i],
  ['lunge',               /lunge|split squat/i],
  ['side-lying-load',     /side plank|side-lying|sidelying|clamshell|copenhagen/i],
  ['hinge',               /\brdl\b|romanian|deadlift|hinge|good morning|airplane/i],
  ['bridge',              /bridge|hip thrust|hip lift/i],
  ['squat',               /squat|leg press/i],
  ['step',                /step[- ]?up|step down/i],
];

export function movementTags(name) {
  return PATTERN_RULES.filter(([, re]) => re.test(name || '')).map(([tag]) => tag);
}

/**
 * Hip-tab exercises shaped like library entries, so lifting search, swaps, the add-
 * exercise picker and video lookup all see them. Ids are prefixed so they can't collide
 * with library ids (the library already has e.g. "hip-thrust").
 */
export const HIP_CATALOG_ENTRIES = Object.values(EXERCISE_INDEX).map(ex => {
  const tags = movementTags(ex.name);
  return {
    id: `hiprx-${ex.id}`,
    name: ex.name,
    primary_muscle: tags.includes('bridge') ? 'glutes' : tags.includes('hinge') ? 'hamstrings' : 'hips',
    muscles: [],
    video_url: ex.videoId ? `https://www.youtube.com/watch?v=${ex.videoId}` : (ex.video_url || null),
    fallback_search: `https://www.youtube.com/results?search_query=${encodeURIComponent(ex.search || ex.name)}`,
    sources: ['hip'],
    aliases: [],
  };
});

/**
 * Progression ladders (FKH progressionChains pattern). Step 0 is the exercise in the plan;
 * later steps are harder — mostly two legs → one leg, or support → no support → load.
 * Logs, check-offs and side-hip counts stay keyed by the plan exercise's id whatever level
 * is shown. `unlocksAt` = pain-free sessions at a step before the app SUGGESTS moving up.
 * It never moves you up on its own: pain governs load here.
 */
export const HIP_LADDERS = {
  'pt-bridge-squeeze':        { name: 'Bridge → single leg', steps: ['pt-bridge-squeeze', 'lv-bridge-march', 'lv-sl-bridge', 'lv-sl-hip-thrust'] },
  'mrc-elevated-ham-bridge':  { name: 'Hamstring bridge → single-leg curl', steps: ['mrc-elevated-ham-bridge', 'lv-sl-elevated-ham-bridge', 'lv-slider-ham-curl', 'lv-sl-slider-ham-curl'] },
  'mrc-copenhagen-knee':      { name: 'Copenhagen → long lever', steps: ['mrc-copenhagen-knee', 'lv-copenhagen-long', 'lv-copenhagen-raise'] },
  'mrc-side-plank-clamshell': { name: 'Side plank → leg raise', steps: ['mrc-side-plank-clamshell', 'lv-side-plank-abduction'] },
  'mrc-hip-airplane':         { name: 'Airplane → unsupported → weighted', steps: ['mrc-hip-airplane', 'lv-airplane-free', 'lv-airplane-weighted'] },
  'pt-sl-rdl':                { name: 'Single-leg RDL → loaded', steps: ['pt-sl-rdl', 'lv-sl-rdl-kb', 'lv-sl-rdl-reach'] },
  'pt-step-ups':              { name: 'Step up → weighted → high box', steps: ['pt-step-ups', 'lv-step-up-db', 'lv-high-step-up'] },
  'pt-lateral-step-ups':      { name: 'Side step-up → step-down → weighted', steps: ['pt-lateral-step-ups', 'lv-lateral-step-down', 'lv-lateral-step-up-weighted'] },
  'pt-sl-balance-pad':        { name: 'Pad balance → reaches → catches', steps: ['pt-sl-balance-pad', 'lv-sl-pad-reach', 'lv-sl-pad-catch'] },
  'mrc-hip-flexor-march':     { name: 'Wall march → standing', steps: ['mrc-hip-flexor-march', 'lv-standing-march'] },
  'pt-posterior-lunge':       { name: 'Lunge → deficit → split squat', steps: ['pt-posterior-lunge', 'lv-deficit-reverse-lunge', 'lv-bulgarian-split-squat'] },
  'pt-bird-dog':              { name: 'Bird dog → loaded', steps: ['pt-bird-dog', 'lv-bird-dog-loaded'] },
  'lh-weight-shift':          { name: 'Weight shift → step and stick → lateral', steps: ['lh-weight-shift', 'lv-step-stick', 'lv-lateral-step-stick'] },
  'lh-sit-to-stand':          { name: 'Sit-to-stand → box squat → staggered → single leg', steps: ['lh-sit-to-stand', 'lv-box-squat', 'pf-staggered-squat', 'pf-sl-box-squat'] },
  'lh-bridge-band-abd':       { name: 'Banded bridge → march → single leg', steps: ['lh-bridge-band-abd', 'lv-bridge-march', 'lv-sl-bridge'] },
  // v206: Proformance's harder moves come in as later steps rather than extra rows.
  'pt-side-lying-abduction':  { name: 'Side-lying → lift-overs → two-bench side plank', steps: ['pt-side-lying-abduction', 'pf-abduction-lift-overs', 'pf-two-bench-side-plank'] },
  'pf-side-lying-ir-lift':    { name: 'Side-lying IR → hip flexor + IR → loaded split squat → Bulgarian', steps: ['pf-side-lying-ir-lift', 'pf-hip-flexor-ir', 'pf-biased-ir-split-squat', 'pf-bulgarian-ir-lunge'] },
  'mrc-adductor-slider-lunge': { name: 'Slider lunge → Cossack', steps: ['mrc-adductor-slider-lunge', 'pf-cossack'] },
};
export const LADDER_UNLOCK_SESSIONS = 4;

/**
 * Hip Check: four left-vs-right tests, every 2 weeks (Back to Court tab). Saved per date in
 * pref('hip_checks') as { [date]: { [test id]: { l, r } } }. The operated side as a % of the other
 * gates the Back to Court steps: 80% to start, 90% before Court Ready / HoopStudy.
 */
export const HIP_CHECK_TESTS = [
  { id: 'sls',      name: 'Single-leg stance', unit: 's',    how: 'Seconds on one leg with the pelvis level (stop at 60 or when the hip drops).' },
  { id: 'plank',    name: 'Side plank',        unit: 's',    how: 'Seconds held on the forearm, feet stacked, hips in line (stop when they sag).' },
  { id: 'slbridge', name: 'Single-leg bridge', unit: 'reps', how: 'Reps with the hips level, until form breaks.' },
  { id: 'stepdown', name: 'Step-down',         unit: 'reps', how: 'Slow step-downs off a stair with the knee over the toes and the pelvis level, until one is not clean.' },
];
export const HIP_CHECK_EVERY_DAYS = 14;

/** Every non-plan exercise a ladder can show — the video enrichment script targets these too. */
export const LEVEL_EXERCISES = (SOURCE_SECTIONS.find(s => s.id === 'progressions')?.exercises || []);
