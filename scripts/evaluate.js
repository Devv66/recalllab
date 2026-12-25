'use strict';
/*
 * Synthetic evaluation. This is NOT evidence from real students.
 *
 * It simulates learners whose true memory follows the same forgetting-curve
 * family the engine assumes, with per-learner and per-item variation the
 * engine cannot see, then compares two scheduling policies on identical
 * simulated learners:
 *   A) RecallLab adaptive scheduling (the shipped engine), and
 *   B) a fixed 1-3-7-14-30 day schedule that resets after a failure.
 * Both policies face the same true-memory dynamics: a successful recall
 * grows true stability (more when retrieval was effortful), a failure
 * cuts it. The point is to check that the adaptive policy behaves sanely
 * -- reasonable review load, no runaway intervals, retention held near
 * target -- before any classroom claim is made. Real-student validation
 * is the stated next step in EVALUATION.md.
 */
const engine = require('../src/engine.js');

const DAY = engine.DAY_MS;
const T0 = Date.UTC(2026, 11, 24, 9, 0, 0);
const LEARNERS = 400;
const ITEMS = 12;
const DAYS = 60;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeLearner(rng) {
  const trueAlpha = 0.7 + rng() * 0.7; // 0.7x to 1.4x default forgetting rate
  const items = [];
  for (let i = 0; i < ITEMS; i += 1) {
    // Initial true stability: median about 2 days, wide spread.
    const spread = Math.exp((rng() + rng() + rng() - 1.5) * 0.9);
    items.push({ trueStability: 2 * spread, lastDay: 0 });
  }
  return { trueAlpha, items };
}

function trueRecallProb(learner, item, day) {
  return engine.retrievability(day - item.lastDay,
    item.trueStability * learner.trueAlpha);
}

function applyTrueOutcome(item, correct, rAtReview) {
  if (correct) {
    // Effortful successful retrieval stabilises memory more.
    item.trueStability = Math.min(365, item.trueStability * (1.8 + 2.0 * (1 - rAtReview)));
  } else {
    item.trueStability = Math.max(0.3, item.trueStability * 0.4);
  }
}

function simulateAdaptive(learner, rng, targetRetention) {
  let model = engine.createLearnerModel(targetRetention);
  const states = learner.items.map((_, i) => engine.createCardState('item-' + i));
  const dueDay = new Array(ITEMS).fill(0);
  let reviews = 0;
  let failures = 0;

  // Day 0: initial study of every item, graded like a first answer.
  for (let i = 0; i < ITEMS; i += 1) {
    const result = engine.gradeAnswer(states[i], model, {
      correct: true, responseMs: 6000, confidence: 3,
      misconception: null, isVariant: false, now: T0
    });
    states[i] = result.state;
    model = result.model;
    dueDay[i] = Math.max(1, Math.round(result.intervalDays));
  }

  for (let day = 1; day <= DAYS; day += 1) {
    for (let i = 0; i < ITEMS; i += 1) {
      if (dueDay[i] !== day) continue;
      const item = learner.items[i];
      const r = trueRecallProb(learner, item, day);
      const correct = rng() < r;
      reviews += 1;
      if (!correct) failures += 1;
      // Response time and confidence correlate with true recall strength,
      // with noise, as they do for real students.
      const responseMs = Math.round(3000 + 10000 * (1 - r) + rng() * 3000);
      const confidence = Math.max(1, Math.min(4,
        Math.round(1 + 3 * r + (rng() - 0.5))));
      const result = engine.gradeAnswer(states[i], model, {
        correct, responseMs, confidence,
        misconception: correct ? null : 'simulated misconception',
        isVariant: states[i].variantPending,
        now: T0 + day * DAY
      });
      states[i] = result.state;
      model = result.model;
      applyTrueOutcome(item, correct, r);
      item.lastDay = day;
      dueDay[i] = correct
        ? day + Math.max(1, Math.round(result.intervalDays))
        : day + 1; // relearn step, next day at daily granularity
    }
  }
  return { reviews, failures, finalAlpha: model.alpha };
}

function simulateFixed(learner, rng) {
  const ladder = [1, 3, 7, 14, 30];
  const step = new Array(ITEMS).fill(0);
  const dueDay = new Array(ITEMS).fill(1);
  let reviews = 0;
  let failures = 0;
  for (let day = 1; day <= DAYS; day += 1) {
    for (let i = 0; i < ITEMS; i += 1) {
      if (dueDay[i] !== day) continue;
      const item = learner.items[i];
      const r = trueRecallProb(learner, item, day);
      const correct = rng() < r;
      reviews += 1;
      if (!correct) failures += 1;
      applyTrueOutcome(item, correct, r);
      item.lastDay = day;
      if (correct) {
        step[i] = Math.min(step[i] + 1, ladder.length - 1);
        dueDay[i] = day + ladder[step[i]];
      } else {
        step[i] = 0;
        dueDay[i] = day + 1;
      }
    }
  }
  return { reviews, failures };
}

function finalRetention(learner) {
  const values = learner.items.map((item) => trueRecallProb(learner, item, DAYS));
  return {
    mean: values.reduce((a, b) => a + b, 0) / values.length,
    above80: values.filter((v) => v >= 0.8).length / values.length
  };
}

function copyLearner(learner) {
  return {
    trueAlpha: learner.trueAlpha,
    items: learner.items.map((item) => ({ trueStability: item.trueStability, lastDay: 0 }))
  };
}

const BASE_LEARNERS = (() => {
  const rng = mulberry32(20261224);
  const learners = [];
  for (let n = 0; n < LEARNERS; n += 1) learners.push(makeLearner(rng));
  return learners;
})();

function run(policy, targetRetention) {
  let reviews = 0;
  let failures = 0;
  let retention = 0;
  let above80 = 0;
  let alphaSum = 0;
  for (let n = 0; n < LEARNERS; n += 1) {
    const learner = copyLearner(BASE_LEARNERS[n]);
    // Same outcome stream for this learner under every policy.
    const rng = mulberry32(987654321 + n);
    const outcome = policy === 'adaptive'
      ? simulateAdaptive(learner, rng, targetRetention)
      : simulateFixed(learner, rng);
    const final = finalRetention(learner);
    reviews += outcome.reviews;
    failures += outcome.failures;
    retention += final.mean;
    above80 += final.above80;
    if (outcome.finalAlpha) alphaSum += outcome.finalAlpha;
  }
  return {
    policy: policy === 'adaptive' ? 'adaptive-' + Math.round(targetRetention * 100) : policy,
    targetRetention: policy === 'adaptive' ? targetRetention : null,
    learners: LEARNERS,
    itemsPerLearner: ITEMS,
    days: DAYS,
    reviewsPerLearner: +(reviews / LEARNERS).toFixed(1),
    failuresPerLearner: +(failures / LEARNERS).toFixed(1),
    failureRate: +(failures / reviews).toFixed(3),
    meanRetentionDay60: +(retention / LEARNERS).toFixed(3),
    shareItemsAbove80Day60: +(above80 / LEARNERS).toFixed(3),
    meanFinalAlpha: policy === 'adaptive' ? +(alphaSum / LEARNERS).toFixed(3) : null
  };
}

const results = [run('adaptive', 0.85), run('adaptive', 0.9), run('adaptive', 0.95), run('fixed')];
console.log('Synthetic evaluation (seed 20261224) -- not real-student evidence');
results.forEach((r) => {
  console.log(
    r.policy.padEnd(13) +
    ' reviews/learner ' + r.reviewsPerLearner +
    ' | failures/learner ' + r.failuresPerLearner +
    ' | failure rate ' + r.failureRate +
    ' | mean retention day 60 ' + r.meanRetentionDay60 +
    ' | items >=80% recall ' + r.shareItemsAbove80Day60 +
    (r.meanFinalAlpha !== null ? ' | mean learned alpha ' + r.meanFinalAlpha : ''));
});
console.log(JSON.stringify(results, null, 2));
