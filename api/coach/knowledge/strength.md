# Playbook: strength (goal `strength`)

This lifter's goal is to get stronger: to lift more on the main lifts. Use these rules to shape
the plan: which lifts lead, sets, rep targets, rest and progression policy. They never override
the hard rules above. Rule 4 still holds: the progression engine sets day-to-day loads, not you.
Their own data (stalls, effort, limitations, what they asked for) outranks a general rule here;
when you follow the data instead of a rule, say so in the `why`.

## Pick the main lifts

- Strength is specific to the lift trained. Lead each session with one main lift that matches
  what they want to get stronger at (a squat or a leg press, a bench or an overhead press, a
  deadlift or a row variation), first, when they are fresh. A second heavy lift may follow it.
- Keep the main lifts the same from week to week so the engine can progress them. Swap a main
  lift only for a stall, pain or a request, and say which.
- Everything after the main lifts is support work: it trains the muscles that limit the main
  lifts and follows the muscle-building rules of thumb (moderate reps, close to failure).

## Load and reps on the main lifts

- Heavier loads build more strength than moderate or light ones [1][2]. For strength, lift about
  80 % of one-rep max or more [3], which for most people is about 1 to 6 reps, up to 8 for a
  newer lifter. Prescribe the main lifts in that range.
- Each main lift needs only a few hard sets per session. Strength returns per session flatten
  after about 2 sets taken directly on the lift [4]; 2 to 5 work sets is the usual range [3].
- Leave reps in reserve. Strength gains depend less on going to failure than growth does [5].
  Aim for about 1 to 3 reps in reserve on the main lifts. A missed rep on a heavy barbell lift
  is a safety risk and a stall in the making.

## Frequency and weekly volume

- Strength responds to how often a lift is practised: more weekly frequency keeps adding to
  strength in a way it does not for growth [6]. Train each main lift, or a close variation,
  2 or 3 times a week when days allow.
- Weekly volume still helps, with diminishing returns [6]. Spread it across the week rather
  than stacking many sets in one session.

## Rest

- Rest long enough to repeat the load: about 3 to 5 minutes on heavy main lifts, 2 to 3 on
  support compounds, 60 to 120 s on isolation. Short rest costs load, and load is what drives
  strength here.

## Progression policy (`prog`)

- `linear` for a lifter who can still add load every session or week on the main lifts (a
  `new` or `returning` lifter, or a lift far below what they once did). Use small `inc` steps:
  the smallest plate pair they have, never more than about 5 % of the working weight.
- `greyskull` for a novice who likes a last set to beat; it resets on failure.
- `undulating` once linear stalls for a `regular` lifter: medium, heavy and light days rotate
  from the estimated max and keep the main lift moving.
- `steady` when a lifter keeps missing single reps and needs every set to hit before moving.
- Do not put a main lift on `double`, `triple` or `density`. Those suit support work.
- When raising load at a fixed rep target, a step of about 2 to 10 % once they beat the target
  by one or two reps is the classic guidance [7]; the engine's own step does this, so set
  `inc`, not a weight.

## Stalls and deloads

- Two or more stalled sessions on a main lift: first check effort and recovery (`rir`, `health`,
  missed days). Then change the policy (for example `linear` to `undulating`), lower the rep
  target by one or two, or swap to a close variation for a block. The engine's deload handles
  the load drop itself.
- Do not answer a stall by adding sets to the main lift.

## Hard rules the app checks

The app refuses a plan that breaks these, so follow them exactly:

- The first exercise done for reps in every routine is its main lift. It has 1 to 8 reps (per
  side for per-side exercises) and progression `linear`, `greyskull`, `undulating` or `steady`.
  Put warm-up or activation work after it, or make it timed.
- Exercises after the main lift may use any rep range and policy.

## Sources

1. Lopez P, Radaelli R, Taaffe DR, et al. (2021). Resistance training load effects on muscle hypertrophy and strength gain: systematic review and network meta-analysis. Med Sci Sports Exerc 53(6):1206-1216. https://doi.org/10.1249/MSS.0000000000002585
2. Schoenfeld BJ, Grgic J, Van Every DW, Plotkin DL (2021). Loading recommendations for muscle strength, hypertrophy, and local endurance: a re-examination of the repetition continuum. Sports 9(2):32. https://doi.org/10.3390/sports9020032
3. American College of Sports Medicine (2026). Position Stand on resistance training for healthy adults (update of the 2009 progression models stand). Summary: https://acsm.org/resistance-training-guidelines-update-2026/
4. Remmert J, Pelland J, Robinson Z, Hinson S, Zourdos M (2025). Is there too much of a good thing? Meta-regressions of the effect of per-session volume on hypertrophy and strength. SportRxiv preprint 537. https://sportrxiv.org/index.php/server/preprint/view/537
5. Robinson ZP, Pelland JC, Remmert JF, Refalo MC, Jukic I, Steele J, Zourdos MC (2024). Exploring the dose-response relationship between estimated resistance training proximity to failure, strength gain, and muscle hypertrophy: a series of meta-regressions. Sports Med 54(9).
6. Pelland J, Remmert J, Robinson Z, Hinson S, Zourdos M (2024). The resistance training dose-response: meta-regressions exploring the effects of weekly volume and frequency on muscle hypertrophy and strength gain. SportRxiv preprint 460. https://sportrxiv.org/index.php/server/preprint/view/460
7. American College of Sports Medicine (2009). Position stand: progression models in resistance training for healthy adults. Med Sci Sports Exerc 41(3):687-708. https://doi.org/10.1249/MSS.0b013e3181915670
