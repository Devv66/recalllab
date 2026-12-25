# RecallLab — portfolio write-up (Memory and Cognition)

Status: portfolio only, not submitted. The NeuroAI Hackathon is for
high-school students aged 13-18; the author is a BS student and therefore
ineligible, so this write-up is kept as project documentation only.

**Tagline:** A recall trainer that learns how you forget.

## Inspiration and problem

Students revise by familiarity: re-reading until material looks known,
cramming, and reviewing everything on one fixed schedule. But forgetting
is personal — the same concept fades at different rates for different
students — so a fixed schedule over-reviews what a student knows and
under-reviews what they are losing. And wrong answers usually come from a
specific misconception; re-asking the identical question only tests
whether the student memorised the wording. As a medical imaging student, I
watch classmates confidently swap kVp and mAs the week after "learning"
them. RecallLab is built against exactly that failure.

## What it does

- Short **focus sessions** queue misconception retests first, then the
  reviews most at risk of being forgotten, then new concepts.
- Before answering, the student states **confidence**; the app also
  measures **response time** and correctness.
- An **adaptive scheduling model** estimates each concept's memory
  stability (days until predicted recall falls to 90%, power-law
  forgetting curve) and learns one **personal forgetting-rate multiplier**
  by comparing predicted recall against what actually happened. Intervals
  stretch or shrink to the individual student, and the student chooses the
  **retention target — 85%, 90% or 95%** predicted recall — that every
  interval is solved from. Changing the target reschedules studied concepts
  immediately and never delays a pending misconception retest.
- Every wrong option is tagged with the **misconception** it reveals. A
  miss queues a retest in **different wording**; only passing that clears
  the misconception, so the idea is checked, not the phrasing.
- The **report** shows predicted retention, due forecast, active and
  resolved misconceptions, confidence calibration (stated confidence vs
  real accuracy), the learned multiplier, and the model's own prediction
  error.
- Students can **add their own concepts**, naming the wrong answer they
  personally keep choosing and the misconception behind it.
- A clearly labelled **sample student** lets judges see the full report in
  under a minute.

## The AI component, stated plainly

The genuine model component is an interpretable statistical learner fitted
to the individual student: per-concept stability estimates plus an online
personal forgetting-rate multiplier, updated from correctness, response
time and confidence, with every scheduling decision explained in numbers.
It is deliberately not a neural network and makes no claim about brains,
intelligence or health. Determinism is a feature: the same history always
produces the same schedule, so a teacher can audit any decision.

## Ethics

RecallLab is a study tool. It does **not** diagnose, screen for, or treat
any memory or cognitive condition, and its numbers must not be read as a
measure of cognitive health; the app says so on the page and directs
anyone worried about their memory to a qualified clinician. Privacy is
architectural: no account, no server, data only in the browser's local
storage, exportable and erasable by the student. Confidence and response
time are noisy signals and are treated as weak, bounded evidence. No
streaks, notifications or dark patterns.

## Evidence

- **20 unit tests, 20 passing**: forgetting curve and interval solving at
  all three retention targets (predicted recall at the due date equals the
  target exactly), invalid-target fallback, target persistence and
  rescheduling without delaying retests, signal use (fast/confident vs
  slow/unsure vs correct guess), failure handling and misconception
  lifecycle, personal-multiplier adaptation in both directions with bounds,
  determinism, queue order, calibration, forecast, and deck well-formedness.
- **Reproducible synthetic evaluation** (400 simulated learners, 12
  concepts, 60 days, fixed seed, identical learners and outcome streams for
  every policy): the three targets trade review load against retention
  monotonically — **85%**: 90.4% day-60 retention at 57.3 reviews per learner;
  **90%**: 94.0% at 62.0 reviews; **95%**: 95.0% at 66.1 reviews — versus
  **98.3%** at **72.3 reviews** for a fixed 1-3-7-14-30 schedule.
- Honest limit: this is simulation under stated assumptions, not
  real-student evidence. EVALUATION.md documents the assumptions, the
  trade-off (the fixed schedule retains more by reviewing more), and the
  validation plan.

## Built with

Vanilla HTML, CSS and JavaScript; no framework, no build step, no
dependencies, no paid APIs. The scheduling engine is a pure module shared
by the app, the tests and the evaluation script. AI coding assistance was
used during development, as the rules allow; the model design, decks and
claims were checked against the tests and simulation above.

## What's next

Classroom validation with real students against a fixed-schedule control,
measuring delayed-test performance and whether students choose a retention
target well; prerequisite structure between concepts; teacher-authored decks.

## Links

- Live demo: https://devv66.github.io/recalllab/
- Code: https://github.com/Devv66/recalllab
- Demo video: https://youtu.be/G1I74d0Kh8U
