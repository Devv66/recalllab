# Evaluation

## What was evaluated, and what was not

RecallLab has not yet been tested with real students. Everything below is
either (a) unit tests of the scheduling engine, or (b) a synthetic
simulation with stated assumptions. Neither is evidence that real students
learn better with RecallLab. Classroom validation with real learners,
measuring delayed-test performance against a fixed-schedule control, is the
explicit next step.

## Unit tests

`npm test` — 15 tests, 15 passing. They cover:

- The forgetting curve: retrievability is 90% exactly when elapsed time
  equals stability, and decays monotonically.
- Interval solving: the scheduled interval lands on the 90% target.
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
recall strength. Two policies face identical simulated learners:

| Policy | Reviews / learner | Failures / learner | Failure rate | Mean predicted retention, day 60 | Items at >=80% recall, day 60 |
| --- | ---: | ---: | ---: | ---: | ---: |
| RecallLab adaptive | 61.1 | 7.1 | 11.7% | 93.9% | 99.3% |
| Fixed 1-3-7-14-30 | 72.3 | 6.2 | 8.6% | 98.3% | 99.5% |

Mean learned forgetting-rate multiplier at day 60: 0.90x.

### Reading these numbers honestly

The adaptive policy does what it is designed to do: it holds retention
near its 90% target while asking for about 15% fewer reviews than the
fixed schedule (61.1 vs 72.3 per learner over 60 days). The fixed schedule
buys higher retention (98.3% vs 93.9%) by reviewing more often than the
target requires, and it fails less often per review. Which trade-off a
student prefers depends on whether their constraint is time or maximum
retention; RecallLab's report shows the target and the model's own
prediction error so the student can judge.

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
