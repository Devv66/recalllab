/*
 * RecallLab adaptive scheduling engine.
 *
 * Honest description of the AI component: this is a small, interpretable,
 * per-learner statistical model, not a neural network and not a medical
 * instrument. For every concept it keeps an estimate of memory stability
 * (how long the memory is expected to last). After every answer it updates
 * that estimate from three observed signals -- correctness, response time,
 * and self-reported confidence -- and it also updates one personal
 * "forgetting-rate" multiplier by comparing predicted recall against what
 * actually happened. Every scheduling decision returns a plain-language
 * explanation with the numbers behind it. The model is deterministic:
 * the same history always produces the same schedule.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RecallEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAY_MS = 24 * 60 * 60 * 1000;
  var TARGET_RETENTION = 0.9;
  // The only retention targets the product offers. 85% trades more
  // forgetting for fewer reviews; 95% trades more reviews for safety.
  var RETENTION_TARGETS = [0.85, 0.9, 0.95];

  function normalizeTarget(target) {
    var value = Number(target);
    for (var i = 0; i < RETENTION_TARGETS.length; i += 1) {
      if (Math.abs(value - RETENTION_TARGETS[i]) < 1e-9) return RETENTION_TARGETS[i];
    }
    return TARGET_RETENTION;
  }
  var RELEARN_MS = 10 * 60 * 1000;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function round(value, places) {
    var factor = Math.pow(10, places || 0);
    return Math.round(value * factor) / factor;
  }

  /*
   * Retrievability model: R(t) = (1 + t / (9 * S))^-1, where S is memory
   * stability in days. This is the same family of power-law forgetting
   * curve used by modern spaced-repetition schedulers. By construction,
   * R = 0.90 when t = S, so "stability" reads directly as "days until
   * predicted recall falls to 90 percent".
   */
  function retrievability(elapsedDays, stabilityDays) {
    if (stabilityDays <= 0) return 0;
    if (elapsedDays <= 0) return 1;
    return Math.pow(1 + elapsedDays / (9 * stabilityDays), -1);
  }

  function intervalForTarget(stabilityDays, target) {
    var goal = target === undefined || target === null
      ? TARGET_RETENTION : normalizeTarget(target);
    if (stabilityDays <= 0) return 0;
    return 9 * stabilityDays * (1 / goal - 1);
  }

  function createCardState(cardId) {
    return {
      cardId: cardId,
      stability: 0,          // days; 0 means never studied
      difficulty: 5,         // 1 (easy) to 10 (hard), learned per concept
      reps: 0,
      lapses: 0,
      lastReview: null,      // epoch ms
      due: null,             // epoch ms
      stage: 'new',          // new | learning | review
      misconception: null,   // active misconception tag, if any
      variantPending: false, // a differently-worded retest is owed
      fragile: false         // last success was a low-confidence guess
    };
  }

  function createLearnerModel(targetRetention) {
    return {
      targetRetention: normalizeTarget(targetRetention),
      // Personal forgetting-rate multiplier. Above 1 means this student
      // remembers longer than the default model expects; below 1 means
      // they forget faster and intervals shrink. Learned online from
      // predicted-vs-actual recall, bounded so a few answers cannot
      // swing the whole schedule.
      alpha: 1,
      observations: 0,
      predictionErrorSum: 0
    };
  }

  /*
   * Online update of the personal forgetting-rate multiplier.
   * error = actual - predicted. Remembering when the model expected
   * forgetting (positive error) lengthens future intervals; forgetting
   * when the model expected recall (negative error) shortens them.
   */
  function updateLearnerModel(model, predictedR, correct) {
    var next = {
      alpha: model.alpha,
      observations: model.observations,
      predictionErrorSum: model.predictionErrorSum,
      targetRetention: normalizeTarget(model.targetRetention)
    };
    if (predictedR === null || predictedR === undefined) return next;
    var error = (correct ? 1 : 0) - predictedR;
    next.alpha = clamp(model.alpha * (1 + 0.12 * error), 0.5, 1.8);
    next.observations += 1;
    next.predictionErrorSum += Math.abs(error);
    return next;
  }

  function speedLabel(responseMs) {
    if (responseMs <= 6000) return 'fast';
    if (responseMs <= 15000) return 'steady';
    return 'slow';
  }

  var CONFIDENCE_LABELS = { 1: 'guessing', 2: 'unsure', 3: 'confident', 4: 'certain' };

  /*
   * Grade one answer and reschedule the concept.
   * input: { correct, responseMs, confidence (1-4), misconception (tag or
   * null), isVariant (this was the differently-worded retest), now,
   * targetRetention (0.85 | 0.9 | 0.95; defaults to the model's target) }
   * Returns { state, model, explanation, predictedR, intervalDays }.
   */
  function gradeAnswer(state, model, input) {
    var now = input.now;
    var targetRetention = normalizeTarget(
      input.targetRetention !== undefined ? input.targetRetention : model.targetRetention);
    var confidence = clamp(input.confidence || 2, 1, 4);
    var responseMs = Math.max(0, input.responseMs || 0);
    var speed = speedLabel(responseMs);

    var predictedR = null;
    if (state.reps > 0 && state.lastReview !== null && state.stability > 0) {
      var elapsedDays = (now - state.lastReview) / DAY_MS;
      predictedR = retrievability(elapsedDays, state.stability * model.alpha);
    }

    var nextModel = updateLearnerModel(model, predictedR, input.correct);
    nextModel.targetRetention = targetRetention;

    var next = JSON.parse(JSON.stringify(state));
    next.reps += 1;
    next.lastReview = now;

    var previousStability = state.stability;
    var intervalDays;
    var reasons = [];

    if (!input.correct) {
      next.lapses += 1;
      next.stage = 'learning';
      next.difficulty = clamp(state.difficulty + 0.8, 1, 10);
      next.stability = state.reps === 0 ? 0.02 : Math.max(0.02, state.stability * 0.35);
      next.due = now + RELEARN_MS;
      next.fragile = false;
      intervalDays = RELEARN_MS / DAY_MS;
      if (input.misconception) {
        next.misconception = input.misconception;
        next.variantPending = true;
        reasons.push('the chosen answer matches a known misconception ("' +
          input.misconception + '"), so a differently-worded retest is queued');
      } else {
        next.variantPending = true;
        reasons.push('a differently-worded retest is queued to check the idea, not the wording');
      }
      reasons.push('stability cut from ' + round(previousStability, 2) + 'd to ' +
        round(next.stability, 2) + 'd and the concept returns in 10 minutes');
    } else {
      // Growth of stability after a successful recall. Fast, confident
      // recall is stronger evidence than a slow, unsure one. Harder
      // concepts (learned difficulty) grow more slowly.
      var speedBonus = speed === 'fast' ? 0.55 : speed === 'steady' ? 0.25 : 0;
      var confidenceBonus = (confidence - 2) * 0.22;
      var difficultyDrag = (state.difficulty - 5) * 0.05;
      var multiplier = clamp(1.6 + speedBonus + confidenceBonus - difficultyDrag, 1.15, 3.1);

      if (state.reps === 0 || state.stability <= 0) {
        next.stability = clamp(0.9 + speedBonus * 1.4 + confidenceBonus * 1.2, 0.5, 3.2);
      } else {
        next.stability = clamp(state.stability * multiplier, 0.05, 365);
      }
      next.difficulty = clamp(
        state.difficulty + (speed === 'fast' && confidence >= 3 ? -0.3 : confidence <= 1 ? 0.3 : 0),
        1, 10);
      next.stage = 'review';
      next.fragile = confidence <= 1;
      if (next.fragile) {
        // A correct guess is weak evidence: keep the interval short.
        next.stability = Math.min(next.stability, Math.max(previousStability, 0.6));
        reasons.push('the answer was correct but marked as a guess, so the interval stays short');
      }
      var uncappedInterval = intervalForTarget(
        next.stability * nextModel.alpha, targetRetention);
      intervalDays = clamp(uncappedInterval, 0.01, 730);
      next.due = now + intervalDays * DAY_MS;
      reasons.push('correct in ' + round(responseMs / 1000, 1) + 's while ' +
        CONFIDENCE_LABELS[confidence] + ': stability ' + round(previousStability, 2) +
        'd to ' + round(next.stability, 2) + 'd');
      reasons.push('next review in ' + round(intervalDays, 1) +
        'd, when predicted recall reaches ' + Math.round(targetRetention * 100) +
        ' percent (your chosen retention target)' +
        (uncappedInterval > 730
          ? '; capped at 730d, so predicted recall then will be above target' : ''));

      if (input.isVariant && state.variantPending) {
        next.variantPending = false;
        next.misconception = null;
        reasons.push('the retest used different wording and passed, so the misconception is marked resolved');
      }
    }

    if (predictedR !== null) {
      reasons.push('the model predicted ' + Math.round(predictedR * 100) +
        ' percent recall before this answer; your personal forgetting-rate ' +
        'multiplier is now ' + round(nextModel.alpha, 2));
    }

    return {
      state: next,
      model: nextModel,
      predictedR: predictedR,
      targetRetention: targetRetention,
      intervalDays: intervalDays,
      explanation: reasons.join('; ') + '.'
    };
  }

  /*
   * Change the retention target and reschedule honestly: every studied
   * card in review stage gets a new due date recomputed from its last
   * review, stability and the personal multiplier at the new target.
   * Cards in the 10-minute relearn step (including pending misconception
   * retests) keep their due time; changing a target must not delay a
   * retest that is already owed. Returns new objects; inputs untouched.
   */
  function rescheduleForTarget(states, model, targetRetention, now) {
    var target = normalizeTarget(targetRetention);
    var nextModel = {
      alpha: model.alpha,
      observations: model.observations,
      predictionErrorSum: model.predictionErrorSum,
      targetRetention: target
    };
    var nextStates = {};
    var changed = 0;
    Object.keys(states).forEach(function (id) {
      var state = states[id];
      var copy = JSON.parse(JSON.stringify(state));
      if (state && state.reps > 0 && state.stage === 'review' &&
          !state.variantPending && state.lastReview !== null && state.stability > 0) {
        var intervalDays = clamp(
          intervalForTarget(state.stability * model.alpha, target), 0.01, 730);
        var due = state.lastReview + intervalDays * DAY_MS;
        if (due !== state.due) changed += 1;
        copy.due = due;
      }
      nextStates[id] = copy;
    });
    return { states: nextStates, model: nextModel, targetRetention: target, changed: changed };
  }

  /*
   * Build a study queue: overdue reviews first (most at risk of being
   * forgotten first), then misconception retests, then new concepts.
   */
  function buildQueue(cards, states, now, limit) {
    var max = limit || 10;
    var due = [];
    var retests = [];
    var fresh = [];
    cards.forEach(function (card) {
      var state = states[card.id];
      if (!state || state.reps === 0) {
        fresh.push({ card: card, state: state || createCardState(card.id), kind: 'new' });
        return;
      }
      if (state.variantPending && state.due !== null && state.due <= now) {
        retests.push({ card: card, state: state, kind: 'retest' });
      } else if (state.due !== null && state.due <= now) {
        var elapsed = (now - state.lastReview) / DAY_MS;
        due.push({
          card: card, state: state, kind: 'review',
          risk: 1 - retrievability(elapsed, state.stability)
        });
      }
    });
    due.sort(function (a, b) { return b.risk - a.risk; });
    return retests.concat(due, fresh).slice(0, max);
  }

  // How well confidence matches correctness, per confidence level.
  function calibration(history) {
    var levels = [1, 2, 3, 4].map(function (level) {
      return { level: level, label: CONFIDENCE_LABELS[level], total: 0, correct: 0, accuracy: null };
    });
    history.forEach(function (entry) {
      var bucket = levels[clamp(entry.confidence || 2, 1, 4) - 1];
      bucket.total += 1;
      if (entry.correct) bucket.correct += 1;
    });
    levels.forEach(function (bucket) {
      bucket.accuracy = bucket.total ? bucket.correct / bucket.total : null;
    });
    return levels;
  }

  // Number of concepts falling due on each of the next `days` days.
  function forecast(states, now, days) {
    var counts = [];
    for (var i = 0; i < (days || 7); i += 1) counts.push(0);
    Object.keys(states).forEach(function (id) {
      var state = states[id];
      if (!state || state.due === null || state.reps === 0) return;
      var offset = Math.floor((state.due - now) / DAY_MS);
      if (offset < 0) offset = 0;
      if (offset < counts.length) counts[offset] += 1;
    });
    return counts;
  }

  function summarize(cards, states, history, model, now) {
    var studied = 0;
    var dueNow = 0;
    var activeMisconceptions = [];
    var retentionSum = 0;
    var retentionCount = 0;
    cards.forEach(function (card) {
      var state = states[card.id];
      if (!state || state.reps === 0) return;
      studied += 1;
      if (state.due !== null && state.due <= now) dueNow += 1;
      if (state.misconception && state.variantPending) {
        activeMisconceptions.push({ concept: card.concept, tag: state.misconception });
      }
      if (state.lastReview !== null && state.stability > 0) {
        retentionSum += retrievability((now - state.lastReview) / DAY_MS,
          state.stability * model.alpha);
        retentionCount += 1;
      }
    });
    var resolved = history.filter(function (e) { return e.misconceptionResolved; }).length;
    var correct = history.filter(function (e) { return e.correct; }).length;
    var avgResponseMs = history.length
      ? history.reduce(function (sum, e) { return sum + (e.responseMs || 0); }, 0) / history.length
      : null;
    return {
      totalConcepts: cards.length,
      studied: studied,
      dueNow: dueNow,
      activeMisconceptions: activeMisconceptions,
      misconceptionsResolved: resolved,
      answers: history.length,
      accuracy: history.length ? correct / history.length : null,
      avgResponseMs: avgResponseMs,
      predictedRetention: retentionCount ? retentionSum / retentionCount : null,
      targetRetention: normalizeTarget(model.targetRetention),
      alpha: model.alpha,
      modelObservations: model.observations,
      meanPredictionError: model.observations
        ? model.predictionErrorSum / model.observations : null
    };
  }

  return {
    DAY_MS: DAY_MS,
    TARGET_RETENTION: TARGET_RETENTION,
    RETENTION_TARGETS: RETENTION_TARGETS,
    normalizeTarget: normalizeTarget,
    rescheduleForTarget: rescheduleForTarget,
    RELEARN_MS: RELEARN_MS,
    CONFIDENCE_LABELS: CONFIDENCE_LABELS,
    clamp: clamp,
    retrievability: retrievability,
    intervalForTarget: intervalForTarget,
    createCardState: createCardState,
    createLearnerModel: createLearnerModel,
    updateLearnerModel: updateLearnerModel,
    gradeAnswer: gradeAnswer,
    buildQueue: buildQueue,
    calibration: calibration,
    forecast: forecast,
    summarize: summarize
  };
});
