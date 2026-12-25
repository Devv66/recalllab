# Evaluation

## What was evaluated, and what was not

RecallLab has not yet been tested with real students. Everything below is
either (a) unit tests of the scheduling engine, or (b) a synthetic
simulation with stated assumptions. Neither is evidence that real students
learn better with RecallLab. Classroom validation with real learners,
measuring delayed-test performance against a fixed-schedule control, is the
explicit next step.

## Unit tests

`npm test` — 20 tests, 20 passing. They cover:

- The forgetting curve: retrievability is 90% exactly when elapsed time
  equals stability, and decays monotonically.
- Interval solving: the scheduled interval lands exactly on the chosen
  retention target at 85%, 90% and 95% (predicted recall at the due date
  equals the target), intervals order 95% < 90% < 85% with the exact
  curve ratios, invalid targets fall back to 90%, the target persists
  through grading and model updates, and changing the target reschedules
  review-stage cards to the new target without delaying a pending
  misconception retest and without mutating the inputs.
- Signal use: fast confident recall earns a longer interval than slow
  unsure recall; a correct guess is flagged fragile and kept short.
- Failure handling: a wrong answer cuts stability, returns in 10 minutes,
  and queues a differently-worded variant retest tagged with the
  misconception behind the chosen distractor.
- Misconception resolution: only passing the variant clears the flag.
- Personal adaptation: the forgetting-rate multiplier moves up when the
  student remembers what the model expected them to forget, down when they
  forget what it expected them to remember, and stays within [0.5, 1.8]
  under extreme histories.
- Determinism: the same answer history always produces the same schedule.
- Queue order, confidence calibration, 7-day forecast, summary reporting,
  and well-formedness of every built-in card (four options, every
  distractor tagged with a misconception, variant wording differs).

## Synthetic simulation

`npm run evaluate` (seed 20261224, fully reproducible) simulates 400
learners with 12 concepts each over 60 days. Each simulated learner has a
true forgetting rate between 0.7x and 1.4x the default and per-concept
initial stability the engine cannot observe. True memory follows the same
power-law forgetting family the engine assumes; a successful recall grows
true stability (more when retrieval was effortful), a failure cuts it.
Response time and confidence are simulated as noisy correlates of true
recall strength. Four policies face identical simulated learners: the same
400 pre-generated learners and the same per-learner outcome random stream,
so differences come from the policy, not from different simulated students.

| Policy | Reviews / learner | Failures / learner | Failure rate | Mean retention, day 60 | Items at >=80% recall, day 60 |
| --- | ---: | ---: | ---: | ---: | ---: |
| RecallLab adaptive, 85% target | 57.3 | 8.8 | 15.3% | 90.4% | 95.3% |
| RecallLab adaptive, 90% target | 62.0 | 7.6 | 12.2% | 94.0% | 99.3% |
| RecallLab adaptive, 95% target | 66.1 | 5.2 | 7.9% | 95.0% | 100% |
| Fixed 1-3-7-14-30 | 72.3 | 6.2 | 8.6% | 98.3% | 99.6% |

Mean learned forgetting-rate multiplier at day 60: 0.95x (85% target),
0.87x (90%), 0.83x (95%).

### Reading these numbers honestly

The target setting does what it promises, monotonically: raising the target
from 85% to 90% to 95% increases reviews per learner (57.3, 62.0, 66.1),
raises day-60 retention (90.4%, 94.0%, 95.0%) and lowers the failure rate
(15.3%, 12.2%, 7.9%). There is no free lunch in either direction, which is
exactly the trade-off the student is choosing. At the balanced 90% target
the adaptive policy asks for about 14% fewer reviews than the fixed schedule
(62.0 vs 72.3 per learner over 60 days); the fixed schedule buys higher
retention (98.3% vs 94.0%) by reviewing more often than any of the three
targets requires. Which trade-off a student prefers depends on whether their
constraint is time or maximum retention; RecallLab's report shows the chosen
target and the model's own prediction error so the student can judge.

The simulation shares the engine's forgetting-curve assumption, so it
cannot validate that assumption against real human memory. It validates
that the policy behaves sanely under variation it cannot observe:
intervals do not run away, the personal multiplier converges to a
sensible value, and review load stays bounded.

## Known limitations

- Confidence is self-reported and response time is noisy; both are treated
  as weak, bounded evidence, not ground truth.
- Each concept is tested by two question wordings. A student can still
  learn the questions rather than the concept over many repetitions.
- The model assumes concepts are independent; it does not model
  prerequisite structure or interference between similar concepts.
- No real-student data yet. Any learning claim beyond "the scheduler
  behaves as designed in simulation" would be unsupported today.
