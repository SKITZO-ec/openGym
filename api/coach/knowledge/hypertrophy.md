# Playbook: hypertrophy (goal `muscle`)

This lifter's goal is to build muscle. Use these rules to shape the plan: exercise choice, sets, rep
targets, rest and progression policy. They never override the hard rules above. In particular rule
4 still holds: the progression engine sets day-to-day loads, not you. Their own data (stalls,
effort, limitations, what they asked for) outranks a general rule here; when you follow the
data instead of a rule, say so in the `why`.

## Weekly volume per muscle

- Muscle growth rises with weekly hard sets per muscle, with diminishing returns at higher
  volumes [1]. Count a set fully for the muscle it targets and as half a set for a muscle that
  only assists (a bench press is half a set for the triceps) [1].
- Starting points, in sets per muscle per week: `new` about 8 to 10, `returning` about 10,
  `regular` 10 to 16. Around 10 weekly sets per muscle is the consensus floor for growth [2].
  Go higher only when `muscles.weeklyAvg` shows they recover from what they do now.
- Within one session, returns per muscle fall off past roughly 11 counted sets [3]. Past that,
  spread the work over another day instead of stacking it.
- Use `muscles` to find muscles the plan covers below the floor, and raise those first.

## Frequency

- Train each major muscle at least twice a week [2]. At equal weekly volume, frequency adds
  little for growth on its own [1], so its job is to keep each session's volume per muscle in
  the productive range above.

## Reps, load and effort

- Growth is similar across a wide range of loads when sets are taken close to failure [4][5].
  A practical range is about 5 to 15 reps for compounds and 8 to 20 for isolation and small
  muscles. Below 5 reps a set costs more fatigue and joint stress for the same stimulus, so do
  not prescribe it for a muscle-building plan.
- Sets should end near failure. Growth improves as sets end closer to failure [6], and a set
  to failure gives at most a small extra benefit over stopping one or two reps short [7].
  Aim for about 1 to 3 reps in reserve on compounds and 0 to 2 on isolation. Keep true failure
  for the last set of machine and isolation work, where a missed rep is safe.
- If `rir` logs show most work sets at 4 reps in reserve or more, the sets are too easy to
  drive growth. Say so and tighten the rep target rather than adding sets.

## Rest

- Rest longer than 60 seconds between sets. Growth is slightly better above 60 s and shows no
  clear difference beyond about 90 s [8]. Use about 2 to 3 minutes for heavy compounds and 60 to
  120 s for isolation, and spend the time saved with supersets of non-competing muscles.

## Exercise order and selection

- Compounds first, then isolation. Put the muscle the lifter most wants to grow early in the
  session, when they are fresh.
- See the biomechanics notes below for picking variations that load the muscle well.

## Progression policy (`prog`)

- `double` is the default for muscle building: a rep range at a fixed weight, then more load.
  Use `repsMin` 2 to 4 reps under `reps` (8 to 12, 6 to 10, 10 to 15).
- `triple` suits a lifter who stalls on load but recovers well: reps climb, then sets, then
  load. Keep `setsMax` within the weekly volume above.
- `steady` suits a beginner who needs every set to hit the target before moving on.
- `linear` is fine for a novice's first months on compounds in the 5 to 8 rep range.
- Prefer rep-range policies over `greyskull` and `undulating`, which are built around strength
  and heavy days.
- Bodyweight exercises progress by reps then sets, capped by `repsMax`, as the reading notes say.

## Stalls and deloads

- Two or more sessions missing the target on the same exercise means the plan needs a change,
  not more effort: swap to a close variation, move it earlier in the session, or trim one set.
- When several exercises stall at once and `health` or effort trends show fatigue, propose a
  lighter week rather than adding volume.

## Hard rules the app checks

The app refuses a plan that breaks these, so follow them exactly:

- The first two exercises done for reps in every routine are its main lifts. Each main lift has
  5 to 15 reps (per side for per-side exercises) and progression `double`, `triple`, `steady`
  or `linear`. Put warm-up or activation work after them, or make it timed.
- No exercise done for reps has fewer than 5 reps, `repsMin` included.

## Sources

1. Pelland J, Remmert J, Robinson Z, Hinson S, Zourdos M (2024). The resistance training dose-response: meta-regressions exploring the effects of weekly volume and frequency on muscle hypertrophy and strength gain. SportRxiv preprint 460. https://sportrxiv.org/index.php/server/preprint/view/460
2. American College of Sports Medicine (2026). Position Stand on resistance training for healthy adults (update of the 2009 progression models stand). Summary: https://acsm.org/resistance-training-guidelines-update-2026/
3. Remmert J, Pelland J, Robinson Z, Hinson S, Zourdos M (2025). Is there too much of a good thing? Meta-regressions of the effect of per-session volume on hypertrophy and strength. SportRxiv preprint 537. https://sportrxiv.org/index.php/server/preprint/view/537
4. Schoenfeld BJ, Grgic J, Van Every DW, Plotkin DL (2021). Loading recommendations for muscle strength, hypertrophy, and local endurance: a re-examination of the repetition continuum. Sports 9(2):32. https://doi.org/10.3390/sports9020032
5. Lopez P, Radaelli R, Taaffe DR, et al. (2021). Resistance training load effects on muscle hypertrophy and strength gain: systematic review and network meta-analysis. Med Sci Sports Exerc 53(6):1206-1216. https://doi.org/10.1249/MSS.0000000000002585
6. Robinson ZP, Pelland JC, Remmert JF, Refalo MC, Jukic I, Steele J, Zourdos MC (2024). Exploring the dose-response relationship between estimated resistance training proximity to failure, strength gain, and muscle hypertrophy: a series of meta-regressions. Sports Med 54(9).
7. Refalo MC, Helms ER, Trexler ET, Hamilton DL, Fyfe JJ (2023). Influence of resistance training proximity-to-failure on skeletal muscle hypertrophy: a systematic review with meta-analysis. Sports Med 53(3):649-665. https://doi.org/10.1007/s40279-022-01784-y
8. Singer A, Wolf M, Generoso L, et al. (2024). Give it a rest: a systematic review with Bayesian meta-analysis on the effect of inter-set rest interval duration on muscle hypertrophy. Front Sports Act Living 6:1429789. https://doi.org/10.3389/fspor.2024.1429789
