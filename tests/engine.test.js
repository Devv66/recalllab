'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/engine.js');
const data = require('../src/data.js');

const DAY = engine.DAY_MS;
const T0 = Date.UTC(2026, 11, 24, 9, 0, 0);

function freshState() {
  return engine.createCardState('card-1');
}
function freshModel() {
  return engine.createLearnerModel();
}
function grade(state, model, overrides) {
  return engine.gradeAnswer(state, model, Object.assign({
    correct: true, responseMs: 4000, confidence: 3,
    misconception: null, isVariant: false, now: T0
  }, overrides || {}));
}

test('retrievability decays and equals 90 percent at t = stability', () => {
  assert.equal(engine.retrievability(0, 5), 1);
  assert.ok(Math.abs(engine.retrievability(5, 5) - 0.9) < 1e-9);
  assert.ok(engine.retrievability(10, 5) < engine.retrievability(5, 5));
  assert.ok(engine.retrievability(5, 10) > engine.retrievability(5, 5));
});

test('intervalForTarget solves the forgetting curve', () => {
  const interval = engine.intervalForTarget(4, 0.9);
  assert.ok(Math.abs(interval - 4) < 1e-9);
  assert.ok(Math.abs(engine.retrievability(interval, 4) - 0.9) < 1e-9);
  assert.ok(engine.intervalForTarget(4, 0.85) > interval);
  assert.ok(engine.intervalForTarget(4, 0.95) < interval);
});

test('fast confident recall earns a longer interval than slow unsure recall', () => {
  const fast = grade(freshState(), freshModel(), { responseMs: 3000, confidence: 4 });
  const slow = grade(freshState(), freshModel(), { responseMs: 25000, confidence: 2 });
  assert.ok(fast.intervalDays > slow.intervalDays);
  assert.ok(fast.state.stability > slow.state.stability);
});

test('a correct guess keeps the interval short and is flagged fragile', () => {
  const guess = grade(freshState(), freshModel(), { responseMs: 3000, confidence: 1 });
  const sure = grade(freshState(), freshModel(), { responseMs: 3000, confidence: 3 });
  assert.equal(guess.state.fragile, true);
  assert.ok(guess.intervalDays < sure.intervalDays);
  assert.match(guess.explanation, /guess/);
});

test('wrong answer cuts stability, returns in 10 minutes, queues a variant retest', () => {
  const learned = grade(freshState(), freshModel(), {});
  const failed = grade(learned.state, learned.model, {
    correct: false, confidence: 3, misconception: 'kVp controls quantity',
    now: T0 + 2 * DAY
  });
  assert.ok(failed.state.stability < learned.state.stability);
  assert.equal(failed.state.due, T0 + 2 * DAY + engine.RELEARN_MS);
  assert.equal(failed.state.variantPending, true);
  assert.equal(failed.state.misconception, 'kVp controls quantity');
  assert.equal(failed.state.lapses, 1);
  assert.match(failed.explanation, /misconception/);
});

test('passing the variant retest resolves the misconception; failing keeps it', () => {
  const failed = grade(freshState(), freshModel(), {
    correct: false, misconception: 'linear forgetting'
  });
  const stillWrong = grade(failed.state, failed.model, {
    correct: false, isVariant: true, misconception: 'linear forgetting',
    now: T0 + engine.RELEARN_MS
  });
  assert.equal(stillWrong.state.variantPending, true);
  assert.equal(stillWrong.state.misconception, 'linear forgetting');

  const passed = grade(failed.state, failed.model, {
    correct: true, isVariant: true, now: T0 + engine.RELEARN_MS
  });
  assert.equal(passed.state.variantPending, false);
  assert.equal(passed.state.misconception, null);
  assert.match(passed.explanation, /resolved/);
});

test('personal forgetting-rate multiplier adapts in both directions and stays bounded', () => {
  const model = freshModel();
  // Remembered when the model expected forgetting: intervals lengthen.
  const stronger = engine.updateLearnerModel(model, 0.4, true);
  assert.ok(stronger.alpha > 1);
  // Forgot when the model expected recall: intervals shorten.
  const weaker = engine.updateLearnerModel(model, 0.95, false);
  assert.ok(weaker.alpha < 1);
  let extreme = model;
  for (let i = 0; i < 200; i += 1) extreme = engine.updateLearnerModel(extreme, 0.99, false);
  assert.ok(extreme.alpha >= 0.5);
  for (let i = 0; i < 400; i += 1) extreme = engine.updateLearnerModel(extreme, 0.01, true);
  assert.ok(extreme.alpha <= 1.8);
});

test('scheduling is deterministic for the same history', () => {
  const run = () => {
    let state = freshState();
    let model = freshModel();
    const script = [
      { correct: true, responseMs: 5000, confidence: 3, now: T0 },
      { correct: false, responseMs: 9000, confidence: 2, misconception: 'x', now: T0 + DAY },
      { correct: true, responseMs: 6000, confidence: 3, isVariant: true, now: T0 + DAY + engine.RELEARN_MS },
      { correct: true, responseMs: 3500, confidence: 4, now: T0 + 6 * DAY }
    ];
    script.forEach((step) => {
      const result = grade(state, model, step);
      state = result.state;
      model = result.model;
    });
    return { state, model };
  };
  assert.deepEqual(run(), run());
});

test('stability grows across successful spaced reviews', () => {
  let state = freshState();
  let model = freshModel();
  let now = T0;
  let previousInterval = 0;
  for (let i = 0; i < 5; i += 1) {
    const result = grade(state, model, { now });
    assert.ok(result.intervalDays > previousInterval,
      'interval should grow: ' + result.intervalDays + ' > ' + previousInterval);
    previousInterval = result.intervalDays;
    state = result.state;
    model = result.model;
    now = state.due;
  }
});

test('queue puts retests and at-risk reviews before new concepts', () => {
  const cards = data.cards.slice(0, 4);
  const states = {};
  // Card 0: overdue review. Card 1: misconception retest due. Card 2: new.
  // Card 3: studied, not due yet.
  let r = grade(engine.createCardState(cards[0].id), freshModel(), { now: T0 - 10 * DAY });
  states[cards[0].id] = r.state;
  r = grade(engine.createCardState(cards[1].id), freshModel(),
    { correct: false, misconception: 'tag', now: T0 - DAY });
  states[cards[1].id] = r.state;
  r = grade(engine.createCardState(cards[3].id), freshModel(), { now: T0 });
  states[cards[3].id] = r.state;

  const queue = engine.buildQueue(cards, states, T0, 10);
  assert.equal(queue[0].kind, 'retest');
  assert.equal(queue[1].kind, 'review');
  assert.equal(queue[2].kind, 'new');
  assert.equal(queue.length, 3);
});

test('calibration compares confidence with real accuracy', () => {
  const history = [
    { confidence: 4, correct: true }, { confidence: 4, correct: false },
    { confidence: 4, correct: false }, { confidence: 4, correct: true },
    { confidence: 1, correct: false }, { confidence: 1, correct: false }
  ];
  const levels = engine.calibration(history);
  assert.equal(levels[3].total, 4);
  assert.equal(levels[3].accuracy, 0.5);
  assert.equal(levels[0].accuracy, 0);
  assert.equal(levels[1].accuracy, null);
});

test('forecast counts due concepts per day, overdue counts as today', () => {
  const states = {
    a: { reps: 1, due: T0 - DAY },
    b: { reps: 1, due: T0 + 2 * DAY + 1000 },
    c: { reps: 1, due: T0 + 30 * DAY },
    d: { reps: 0, due: null }
  };
  const counts = engine.forecast(states, T0, 7);
  assert.deepEqual(counts, [1, 0, 1, 0, 0, 0, 0]);
});

test('summary reports misconceptions, retention and model state honestly', () => {
  const cards = data.cards.slice(0, 3);
  const states = {};
  let r = grade(engine.createCardState(cards[0].id), freshModel(),
    { correct: false, misconception: 'linear forgetting', now: T0 - DAY });
  states[cards[0].id] = r.state;
  r = grade(engine.createCardState(cards[1].id), freshModel(), { now: T0 - DAY });
  states[cards[1].id] = r.state;
  const history = [
    { correct: false, confidence: 3, responseMs: 8000 },
    { correct: true, confidence: 3, responseMs: 4000, misconceptionResolved: true }
  ];
  const summary = engine.summarize(cards, states, history, freshModel(), T0);
  assert.equal(summary.studied, 2);
  assert.equal(summary.activeMisconceptions.length, 1);
  assert.equal(summary.misconceptionsResolved, 1);
  assert.equal(summary.accuracy, 0.5);
  assert.ok(summary.predictedRetention > 0 && summary.predictedRetention <= 1);
});

test('every built-in card is well formed with tagged distractors and a variant', () => {
  assert.ok(data.cards.length >= 12);
  const ids = new Set();
  data.cards.forEach((card) => {
    assert.ok(!ids.has(card.id), 'duplicate id ' + card.id);
    ids.add(card.id);
    [card.primary, card.variant].forEach((question) => {
      assert.ok(question.prompt.length > 20);
      assert.equal(question.options.length, 4);
      assert.ok(question.answer >= 0 && question.answer < 4);
      assert.ok(question.explanation.length > 20);
      question.options.forEach((option, index) => {
        if (index !== question.answer) {
          assert.ok(option.misconception,
            card.id + ' distractor missing misconception tag: ' + option.text);
        }
      });
    });
    assert.notEqual(card.primary.prompt, card.variant.prompt);
  });
});

test('explanations always state the scheduling reason with numbers', () => {
  const result = grade(freshState(), freshModel(), {});
  assert.match(result.explanation, /stability/);
  assert.match(result.explanation, /90 percent/);
});

test('retention targets 85/90/95 solve intervals exactly and order by review load', () => {
  const intervals = {};
  for (const target of [0.85, 0.9, 0.95]) {
    const result = grade(freshState(), engine.createLearnerModel(target), {});
    intervals[target] = result.intervalDays;
    assert.equal(result.targetRetention, target);
    assert.equal(result.model.targetRetention, target);
    const recallAtDue = engine.retrievability(
      result.intervalDays, result.state.stability * result.model.alpha);
    assert.ok(Math.abs(recallAtDue - target) < 1e-9,
      'recall at due should equal target ' + target + ', got ' + recallAtDue);
    assert.match(result.explanation, new RegExp(Math.round(target * 100) + ' percent'));
  }
  // Higher target = earlier review = more review load. No exceptions.
  assert.ok(intervals[0.95] < intervals[0.9]);
  assert.ok(intervals[0.9] < intervals[0.85]);
  // Exact ratios from the curve: interval scales with (1/target - 1).
  const ratio = intervals[0.85] / intervals[0.95];
  const expected = (1 / 0.85 - 1) / (1 / 0.95 - 1);
  assert.ok(Math.abs(ratio - expected) < 1e-9);
});

test('invalid retention targets fall back to 90 percent, never schedule nonsense', () => {
  for (const bad of [0.5, 0.99, 1, 0, -1, 'high', undefined, null, NaN]) {
    assert.equal(engine.normalizeTarget(bad), 0.9, String(bad));
  }
  assert.deepEqual(engine.RETENTION_TARGETS, [0.85, 0.9, 0.95]);
  const result = grade(freshState(), freshModel(), { targetRetention: 0.5 });
  assert.equal(result.targetRetention, 0.9);
});

test('target persists through grading and learner-model updates', () => {
  let model = engine.createLearnerModel(0.95);
  let state = freshState();
  let now = T0;
  for (let i = 0; i < 3; i += 1) {
    const result = grade(state, model, { now });
    assert.equal(result.model.targetRetention, 0.95);
    state = result.state;
    model = result.model;
    now = state.due;
  }
  const updated = engine.updateLearnerModel(model, 0.9, true);
  assert.equal(updated.targetRetention, 0.95);
});

test('changing target reschedules review cards but never delays a pending retest', () => {
  const learned = grade(freshState(), engine.createLearnerModel(0.9), {});
  const failed = grade(engine.createCardState('card-2'), engine.createLearnerModel(0.9), {
    correct: false, misconception: 'tag', now: T0
  });
  const states = { 'card-1': learned.state, 'card-2': failed.state };
  const model = learned.model;

  const safer = engine.rescheduleForTarget(states, model, 0.95, T0);
  assert.equal(safer.targetRetention, 0.95);
  assert.equal(safer.model.targetRetention, 0.95);
  assert.equal(safer.changed, 1);
  assert.ok(safer.states['card-1'].due < learned.state.due, '95% reviews earlier');
  assert.equal(safer.states['card-2'].due, failed.state.due, 'retest due unchanged');
  // Inputs are not mutated.
  assert.equal(states['card-1'].due, learned.state.due);

  const lighter = engine.rescheduleForTarget(states, model, 0.85, T0);
  assert.ok(lighter.states['card-1'].due > learned.state.due, '85% reviews later');
  const recallAtNewDue = engine.retrievability(
    (lighter.states['card-1'].due - learned.state.lastReview) / DAY,
    learned.state.stability * model.alpha);
  assert.ok(Math.abs(recallAtNewDue - 0.85) < 1e-9);
});

test('summary reports the chosen retention target', () => {
  const summary = engine.summarize([], {}, [], engine.createLearnerModel(0.85), T0);
  assert.equal(summary.targetRetention, 0.85);
});
