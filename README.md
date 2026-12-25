# RecallLab

A recall trainer that learns how you forget.

Most revision tools give every student the same schedule. RecallLab watches
how you answer — correct or not, how fast, and how confident you felt —
estimates how quickly each concept is fading for you, and brings it back
just before you are likely to lose it. Every scheduling decision is
explained in plain numbers.

Portfolio project, originally designed around a Memory and Cognition theme.
It was not submitted to the NeuroAI Hackathon: that event is for high-school
students aged 13-18, and the author is a BS student, so submitting would have
broken its eligibility rules.

- Live: https://devv66.github.io/recalllab/
- Repository: https://github.com/Devv66/recalllab
- Demo video: https://youtu.be/G1I74d0Kh8U

## The problem

Students revise by familiarity: re-reading until material looks known,
cramming the night before, and reviewing everything on the same fixed
schedule regardless of what they personally remember. Two things go wrong.
First, forgetting is personal — the same concept fades at different rates
for different students — so a fixed schedule over-reviews what you know
and under-reviews what you are losing. Second, wrong answers usually come
from a specific misconception, and re-asking the identical question only
tests whether you memorised the wording.

## How it works

- **Adaptive scheduling model with a chosen retention target.** Each concept
  carries an estimated memory stability: days until predicted recall falls to
  90%, under a power-law forgetting curve. The student picks the scheduling
  target — **85%, 90% or 95%** predicted recall — and every interval is solved
  from that target, so 85% means fewer reviews and more forgetting, 95% means
  earlier reviews and less forgetting. Changing the target reschedules studied
  concepts immediately and never delays a pending misconception retest.
  Correct, fast, confident recall grows stability most; a correct guess barely
  grows it; a wrong answer cuts it and returns the concept in ten minutes.
- **Personal forgetting rate.** One multiplier per student is learned
  online by comparing predicted recall against what actually happened.
  Remember what the model expected you to forget and your intervals
  stretch; forget sooner than predicted and they shrink. The multiplier is
  bounded, and the report shows the model's own prediction error.
- **Misconception retests.** Every wrong option in the built-in decks is
  tagged with the misconception it reveals. A miss queues a retest in
  **different wording**; only passing that clears the misconception.
- **Confidence calibration.** You state confidence before answering; the
  report compares it with your real accuracy, exposing confident errors.
- **Focus sessions.** Short, finite sessions queue retests first, then
  reviews most at risk of being forgotten, then new concepts, with a
  ten-minute focus clock and an end-of-session report.
- **Your own concepts.** Add cards with the wrong answer you personally
  keep choosing and the misconception behind it; they join the same
  schedule.
- **Privacy by architecture.** No account, no server. Everything is stored
  in your browser's local storage, exportable as JSON and erasable with
  one button.

## What the AI component is, honestly

An interpretable statistical model fitted to the individual student as
they answer — per-concept stability estimates plus a learned personal
forgetting-rate multiplier, updated from correctness, response time and
confidence. It is not a neural network, it does not read brains, and it
makes no claim about intelligence, cognition or health. It is deterministic:
the same history always produces the same schedule, and every decision
shows its reasoning.

## Ethics and limits

RecallLab is a study tool. It does not diagnose, screen for, or treat any
memory or cognitive condition, and its numbers must not be read as a
measure of cognitive health. Anyone worried about their memory should talk
to a qualified clinician. Confidence is self-reported and response time is
noisy; both are treated as weak, bounded evidence. There are no streaks,
notifications or other dark patterns.

## Evidence

- `npm test` — 20 unit tests, 20 passing (forgetting curve, interval
  solving at all three retention targets with exact recall-at-due, invalid
  target fallback, target persistence, rescheduling on target change without
  delaying retests, signal use, misconception lifecycle, personal adaptation,
  determinism, queue order, calibration, forecast, card well-formedness).
- `npm run evaluate` — reproducible synthetic simulation (400 simulated
  learners, 12 concepts, 60 days, identical learners and outcome streams for
  every policy). The three targets behave as the trade-off promises:
  85% held mean day-60 retention at 90.4% with 57.3 reviews per learner,
  90% at 94.0% with 62.0 reviews, and 95% at 95.0% with 66.1 reviews,
  versus 98.3% at 72.3 reviews for a fixed 1-3-7-14-30 schedule. Higher
  target, more reviews, higher retention, lower failure rate (15.3% / 12.2%
  / 7.9%). This is simulation, not real-student evidence; see
  [EVALUATION.md](EVALUATION.md) for assumptions and limits.

## Run it

Static site, no build step and no dependencies:

```sh
npm run serve        # or any static file server
# open http://localhost:8000
npm test
npm run evaluate
```

## Structure

- `index.html`, `styles.css`, `app.js` — the browser app.
- `scene-fx.css`, `scene-fx.js`, `dashboard-fx.js` — decorative motion layer
  (no app state; stands down for reduced-motion preferences).
- `src/engine.js` — the adaptive scheduling model (pure, deterministic,
  shared by the app, the tests and the evaluation).
- `src/data.js` — built-in decks (Memory Science, Medical Imaging Basics)
  with misconception-tagged distractors and variant questions.
- `tests/engine.test.js` — unit tests.
- `scripts/evaluate.js` — synthetic evaluation.
- `EVALUATION.md`, `SUBMISSION.md`, `PORTFOLIO-PACK.md` — evidence, write-up and portfolio copy.
- `screenshots/` — real screenshots of the shipped UI (SVG, PNG embedded).

## Next steps

Real-student validation against a fixed-schedule control; prerequisite
structure between concepts; more decks authored with teachers. The
retention-target setting (85/90/95%) is shipped and simulation-checked;
whether real students choose it well is part of the validation question.
