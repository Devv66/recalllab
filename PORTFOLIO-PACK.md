# RecallLab — portfolio pack (exact copy)

Portfolio project only. It was **not** submitted to the NeuroAI Hackathon:
that event is for high-school students aged 13-18 and the author is a BS
student, so submitting would have broken its eligibility rules. This pack is
the honest portfolio copy; do not present it as a hackathon submission.

- Live demo: https://devv66.github.io/recalllab/
- Sample report deep link: https://devv66.github.io/recalllab/?sample=report
- Code: https://github.com/Devv66/recalllab
- Video: https://youtu.be/G1I74d0Kh8U

## Project name

RecallLab

## Tagline

A recall trainer that learns how you forget.

## Description (paste exactly)

Most revision tools give every student the same schedule. RecallLab watches
how you answer — correct or not, how fast, and how confident you felt —
estimates how quickly each concept is fading for you, and brings it back just
before you are likely to lose it. Every scheduling decision is explained in
plain numbers.

Each concept carries an estimated memory stability (days until predicted
recall falls to 90%, under a power-law forgetting curve), and one personal
forgetting-rate multiplier is learned online by comparing predicted recall
against what actually happened. The student chooses the retention target —
85%, 90% or 95% predicted recall — and every interval is solved from that
target: 85% means fewer reviews and more forgetting, 95% means earlier
reviews and less forgetting. Changing the target reschedules studied
concepts immediately and never delays a pending misconception retest.
Correct, fast, confident recall grows stability most; a correct guess barely
grows it; a wrong answer cuts it and returns the concept in ten minutes.

Every wrong option in the built-in decks is tagged with the misconception it
reveals. A miss queues a retest in different wording; only passing that
clears the misconception, so the idea is checked, not the phrasing. Before
answering, the student states confidence, and the report compares it with
real accuracy, exposing confident errors. Sessions are short and finite:
retests first, then reviews most at risk, then new concepts. Students can add
their own cards, naming the wrong answer they personally keep choosing.

The model component is an interpretable statistical learner fitted to the
individual student — per-concept stability plus a learned personal
multiplier — not a neural network. It does not read brains and makes no
claim about intelligence, cognition or health. It is deterministic: the same
history always produces the same schedule. Privacy is architectural: no
account, no server, no tracking; everything lives in the browser's local
storage, exportable as JSON and erasable in one click.

Evidence, stated honestly: 20 unit tests, all passing, including exact
interval solving at all three retention targets (predicted recall at the due
date equals the chosen target), invalid-target fallback, target persistence,
and rescheduling on target change without delaying retests. A reproducible
synthetic simulation (400 simulated learners, 12 concepts, 60 days, identical
learners and outcome streams for every policy) shows the target trade-off
working monotonically: 85% held day-60 retention at 90.4% with 57.3 reviews
per learner, 90% at 94.0% with 62.0 reviews, 95% at 95.0% with 66.1 reviews,
versus 98.3% at 72.3 reviews for a fixed 1-3-7-14-30 schedule. This is
simulation under stated assumptions, not real-student evidence; classroom
validation against a fixed-schedule control is the explicit next step and is
not claimed as done.

## Limitations (paste exactly)

- No real-student data yet. Any learning claim beyond "the scheduler behaves
  as designed in simulation" would be unsupported today.
- The simulation shares the engine's forgetting-curve assumption, so it
  cannot validate that assumption against real human memory. It validates
  that the policy behaves sanely under variation it cannot observe.
- Confidence is self-reported and response time is noisy; both are treated as
  weak, bounded evidence, and the report shows the model's own prediction
  error.
- Each concept is tested by two question wordings. A student can still learn
  the questions rather than the concept over many repetitions.
- The model assumes concepts are independent; it does not model prerequisite
  structure or interference between similar concepts.
- RecallLab is a study tool. It does not diagnose, screen for, or treat any
  memory or cognitive condition, and its numbers must not be read as a
  measure of cognitive health.

## Built with

HTML, CSS, JavaScript (no framework, no build step, no dependencies), a pure
deterministic scheduling engine shared by the app, the tests and the
evaluation script, node:test.

## Links

- https://devv66.github.io/recalllab/
- https://devv66.github.io/recalllab/?sample=report
- https://github.com/Devv66/recalllab
- https://youtu.be/G1I74d0Kh8U

## Screenshots (in this repo, use in this order)

Real screenshots of the shipped UI, captured locally from the built site.
Each `.svg` embeds the captured image, is committed to the repo and renders
directly on GitHub. The matching `.png` beside it locally is the same
capture for upload elsewhere; PNG binaries are git-ignored because the push
route used here is text-only.

1. `screenshots/recalllab-overview.svg` (PNG: `screenshots/recalllab-overview.png`) — caption: RecallLab overview: forgetting-curve instrument and focus session with the 85/90/95% retention-target selector.
2. `screenshots/recalllab-sample-report.svg` (PNG: `screenshots/recalllab-sample-report.png`) — caption: Labelled sample-student report: predicted retention against the chosen target, misconceptions, calibration and forecast.
3. `screenshots/recalllab-mobile.svg` (PNG: `screenshots/recalllab-mobile.png`) — caption: RecallLab on a phone-sized viewport; local storage only, no account.

## AI disclosure

AI coding assistance was used during development. The shipped model is a
small interpretable statistical learner (per-concept stability plus a
personal forgetting-rate multiplier), not a neural network and not a medical
instrument.
