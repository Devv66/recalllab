'use strict';
/* RecallLab browser app. All state lives in localStorage on this device. */

var STORAGE_KEY = 'recalllab.v1';
var engine = window.RecallEngine;
var data = window.RecallData;

function emptyStore() {
  return {
    states: {},
    model: engine.createLearnerModel(),
    history: [],
    customCards: [],
    sample: false
  };
}

function loadStore() {
  try {
    var raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyStore();
    parsed.states = parsed.states || {};
    parsed.model = parsed.model || engine.createLearnerModel();
    parsed.model.targetRetention = engine.normalizeTarget(parsed.model.targetRetention);
    parsed.history = parsed.history || [];
    parsed.customCards = parsed.customCards || [];
    return parsed;
  } catch (err) {
    return emptyStore();
  }
}

var store = loadStore();
var session = null;

function saveStore() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch (err) { /* storage unavailable: the session still works in memory */ }
}

function allCards() {
  return data.cards.concat(store.customCards);
}

function el(id) { return document.getElementById(id); }
function esc(text) {
  return String(text).replace(/[&<>"']/g, function (ch) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
  });
}
function pct(value) {
  return value === null || value === undefined ? '—' : Math.round(value * 100) + '%';
}
function dueLabel(due, now) {
  if (!due) return 'not scheduled';
  var diffMs = due - now;
  if (diffMs <= 0) return 'due now';
  var minutes = Math.round(diffMs / 60000);
  if (minutes < 60) return 'in ' + minutes + ' min';
  var hours = diffMs / 3600000;
  if (hours < 36) return 'in ' + hours.toFixed(1) + ' hours';
  return 'in ' + (diffMs / engine.DAY_MS).toFixed(1) + ' days';
}

/* ---------------- session flow ---------------- */

function deckCards() {
  var deckId = el('deck-select').value;
  return allCards().filter(function (card) {
    return deckId === 'all' || card.deck === deckId;
  });
}

function startSession() {
  var size = parseInt(el('session-size').value, 10) || 8;
  var queue = engine.buildQueue(deckCards(), store.states, Date.now(), size);
  if (!queue.length) {
    el('session-empty').hidden = false;
    el('session-empty').innerHTML =
      '<p>Nothing is due and no new concepts remain in this deck. ' +
      'Your report below shows when the next reviews fall due.</p>';
    return;
  }
  session = {
    queue: queue,
    index: 0,
    confidence: 2,
    questionStartedAt: null,
    answered: false,
    correctCount: 0,
    focusEndsAt: Date.now() + 10 * 60 * 1000,
    timer: null
  };
  el('session-empty').hidden = true;
  el('session-done').hidden = true;
  el('session-live').hidden = false;
  startFocusClock();
  showQuestion();
  el('trainer').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function startFocusClock() {
  stopFocusClock();
  var tick = function () {
    if (!session) return;
    var remaining = Math.max(0, session.focusEndsAt - Date.now());
    var minutes = Math.floor(remaining / 60000);
    var seconds = Math.floor((remaining % 60000) / 1000);
    el('focus-clock').textContent =
      minutes + ':' + (seconds < 10 ? '0' : '') + seconds;
  };
  tick();
  session.timer = window.setInterval(tick, 1000);
}
function stopFocusClock() {
  if (session && session.timer) window.clearInterval(session.timer);
}

function currentItem() {
  return session.queue[session.index];
}

/* Progress ring in the session header (visual twin of the progress bar). */
function updateProgressRing(done, total) {
  var circle = el('progress-ring-circle');
  var text = el('progress-ring-text');
  if (!circle || !text || !total) return;
  var fraction = Math.max(0, Math.min(1, done / total));
  circle.style.strokeDashoffset = String(113.1 * (1 - fraction));
  text.textContent = Math.round(fraction * 100) + '%';
}

/* Hero retention dial: reads predicted recall once there is real data;
   before that the needle idles so nobody mistakes it for a measurement. */
function updateDial(retention) {
  var needle = el('dial-needle');
  var arc = el('dial-arc');
  var value = el('dial-value');
  var caption = el('dial-caption');
  if (!needle || !arc || !value || !caption) return;
  if (retention === null || retention === undefined) {
    needle.classList.add('is-idle');
    needle.style.transform = 'rotate(-90deg)';
    arc.style.strokeDashoffset = '251.3';
    dialShownPercent = null;
    value.textContent = '—';
    caption.textContent =
      'Predicted recall of studied concepts. Answer a few questions and this dial reads your own pattern.';
    return;
  }
  var fraction = Math.max(0, Math.min(1, retention));
  needle.classList.remove('is-idle');
  needle.style.transform = 'rotate(' + (-90 + fraction * 180) + 'deg)';
  arc.style.strokeDashoffset = String(251.3 * (1 - fraction));
  countUp(value, dialShownPercent === null ? 0 : dialShownPercent,
    fraction * 100, 950, function (v) { return Math.round(v) + '%'; });
  dialShownPercent = fraction * 100;
  caption.textContent =
    'Predicted recall of your studied concepts right now, from your own answers on this device.';
}

function questionFor(item) {
  // Retests and repeat reviews after a misconception use the variant
  // wording, so the idea is checked rather than the phrasing.
  if (item.kind === 'retest' || item.state.variantPending) return item.card.variant;
  return item.card.primary;
}

function showQuestion() {
  var item = currentItem();
  var question = questionFor(item);
  session.answered = false;
  session.confidence = 2;
  session.questionStartedAt = Date.now();

  el('session-progress').textContent =
    'Question ' + (session.index + 1) + ' of ' + session.queue.length;
  el('progress-bar').style.transform =
    'scaleX(' + (session.index / session.queue.length) + ')';
  updateProgressRing(session.index, session.queue.length);
  el('session-kind').textContent =
    item.kind === 'retest' ? 'Misconception retest — different wording'
    : item.kind === 'review' ? 'Scheduled review' : 'New concept';
  el('session-concept').textContent = item.card.concept;
  el('question-prompt').textContent = question.prompt;
  el('feedback').hidden = true;
  el('next-question').hidden = true;
  var live = el('session-live');
  live.classList.remove('q-in');
  void live.offsetWidth;
  live.classList.add('q-in');

  var confidenceBox = el('confidence-options');
  confidenceBox.innerHTML = '';
  [1, 2, 3, 4].forEach(function (level) {
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = engine.CONFIDENCE_LABELS[level];
    button.setAttribute('aria-pressed', level === session.confidence ? 'true' : 'false');
    button.addEventListener('click', function () {
      session.confidence = level;
      Array.prototype.forEach.call(confidenceBox.children, function (child, i) {
        child.setAttribute('aria-pressed', i + 1 === level ? 'true' : 'false');
      });
    });
    confidenceBox.appendChild(button);
  });

  var optionsBox = el('answer-options');
  optionsBox.innerHTML = '';
  // Shuffle display order so position never gives the answer away
  // (custom cards store the correct option first).
  var order = question.options.map(function (_, index) { return index; });
  for (var i = order.length - 1; i > 0; i -= 1) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = order[i]; order[i] = order[j]; order[j] = tmp;
  }
  order.forEach(function (index) {
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = question.options[index].text;
    button.dataset.optionIndex = String(index);
    button.addEventListener('click', function () { answer(index); });
    optionsBox.appendChild(button);
  });
}

function answer(chosenIndex) {
  if (!session || session.answered) return;
  session.answered = true;
  var item = currentItem();
  var question = questionFor(item);
  var correct = chosenIndex === question.answer;
  var responseMs = Date.now() - session.questionStartedAt;
  var chosen = question.options[chosenIndex];
  var stateBefore = store.states[item.card.id] || engine.createCardState(item.card.id);

  var result = engine.gradeAnswer(stateBefore, store.model, {
    correct: correct,
    responseMs: responseMs,
    confidence: session.confidence,
    misconception: correct ? null : chosen.misconception,
    isVariant: item.kind === 'retest' || stateBefore.variantPending,
    now: Date.now()
  });
  store.states[item.card.id] = result.state;
  store.model = result.model;
  store.sample = false;
  if (correct) session.correctCount += 1;
  store.history.push({
    cardId: item.card.id,
    concept: item.card.concept,
    correct: correct,
    confidence: session.confidence,
    responseMs: responseMs,
    misconception: correct ? null : chosen.misconception,
    misconceptionResolved: Boolean(
      correct && stateBefore.variantPending && stateBefore.misconception),
    at: Date.now()
  });
  saveStore();

  Array.prototype.forEach.call(el('answer-options').children, function (button) {
    var index = parseInt(button.dataset.optionIndex, 10);
    button.disabled = true;
    if (index === question.answer) button.className = 'correct';
    else if (index === chosenIndex) button.className = 'wrong';
  });

  var feedback = el('feedback');
  feedback.className = 'feedback ' + (correct ? 'good' : 'bad');
  feedback.innerHTML =
    '<p><strong>' + (correct ? 'Correct.' : 'Not quite.') + '</strong> ' +
    esc(question.explanation) + '</p>' +
    (correct ? '' : '<p>The answer you chose usually comes from this misconception: <strong>' +
      esc(chosen.misconception || 'an unlabelled slip') +
      '</strong>. A differently-worded retest has been queued.</p>') +
    '<p class="schedule"><strong>Schedule:</strong> ' + esc(result.explanation) +
    ' Next review ' + dueLabel(result.state.due, Date.now()) + '.</p>';
  feedback.hidden = false;
  el('progress-bar').style.transform =
    'scaleX(' + ((session.index + 1) / session.queue.length) + ')';
  updateProgressRing(session.index + 1, session.queue.length);
  el('next-question').hidden = false;
  el('next-question').textContent =
    session.index + 1 < session.queue.length ? 'Next question' : 'Finish session';
  el('next-question').focus();
  renderReport();
}

function nextQuestion() {
  if (!session) return;
  session.index += 1;
  if (session.index >= session.queue.length) {
    finishSession();
  } else {
    showQuestion();
  }
}

function finishSession() {
  stopFocusClock();
  el('session-live').hidden = true;
  var done = el('session-done');
  done.hidden = false;
  done.innerHTML = '<p><strong>Session complete.</strong> You answered ' +
    session.correctCount + ' of ' + session.queue.length +
    ' correctly. Your report below now reflects your updated forgetting pattern.</p>';
  session = null;
  el('focus-clock').textContent = '10:00';
  renderReport();
}

function endSessionEarly() {
  if (!session) return;
  session.queue = session.queue.slice(0, session.index + (session.answered ? 1 : 0));
  finishSession();
}

/* ---------------- sample student ---------------- */

function loadSample() {
  // Deterministic labelled demonstration data: a student two weeks in,
  // with one resolved misconception and one still active.
  var fresh = emptyStore();
  fresh.model = engine.createLearnerModel(store.model.targetRetention);
  var now = Date.now();
  var script = [
    // cardId, daysAgo, correct, confidence, responseMs, misconception
    ['spacing-effect', 13, true, 3, 5200, null],
    ['retrieval-practice', 13, false, 4, 6100, 'familiarity mistaken for mastery'],
    ['forgetting-curve', 13, true, 2, 11000, null],
    ['kvp', 12, false, 3, 8400, 'kVp controls quantity'],
    ['mas', 12, true, 3, 4700, null],
    ['retrieval-practice', 11, true, 3, 6800, null], // variant passed
    ['interference', 10, true, 2, 12500, null],
    ['inverse-square', 9, false, 2, 14200, 'linear distance fall-off'],
    ['chunking', 8, true, 4, 3900, null],
    ['kvp', 7, true, 2, 9100, null], // variant passed
    ['confidence-calibration', 6, true, 3, 7300, null],
    ['scatter-grid', 5, true, 2, 11800, null],
    ['spacing-effect', 4, true, 4, 3600, null],
    ['mas', 3, true, 4, 3400, null],
    ['focal-spot', 2, false, 3, 7900, 'focal spot controls brightness'],
    ['alara', 1, true, 3, 5600, null],
    ['forgetting-curve', 1, true, 4, 4100, null]
  ];
  var byId = {};
  data.cards.forEach(function (card) { byId[card.id] = card; });
  script.forEach(function (row) {
    var card = byId[row[0]];
    var at = now - row[1] * engine.DAY_MS;
    var before = fresh.states[row[0]] || engine.createCardState(row[0]);
    var result = engine.gradeAnswer(before, fresh.model, {
      correct: row[2], confidence: row[3], responseMs: row[4],
      misconception: row[5], isVariant: before.variantPending, now: at
    });
    fresh.states[row[0]] = result.state;
    fresh.model = result.model;
    fresh.history.push({
      cardId: row[0], concept: card.concept, correct: row[2],
      confidence: row[3], responseMs: row[4], misconception: row[5],
      misconceptionResolved: Boolean(row[2] && before.variantPending && before.misconception),
      at: at
    });
  });
  fresh.sample = true;
  store = fresh;
  saveStore();
  renderReport();
  el('report').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ---------------- report ---------------- */

function renderReport() {
  var now = Date.now();
  var cards = allCards();
  var summary = engine.summarize(cards, store.states, store.history, store.model, now);
  el('sample-banner').hidden = !store.sample;
  updateDial(summary.answers ? summary.predictedRetention : null);
  var body = el('report-body');

  if (!summary.answers) {
    body.innerHTML = '<p class="muted">No answers yet. Run a focus session, or load the sample student to see what the report looks like.</p>';
    return;
  }

  var calibrationRows = engine.calibration(store.history).map(function (level) {
    return '<tr><td>' + esc(level.label) + '</td><td>' + level.total + '</td><td>' +
      (level.accuracy === null ? '—' : pct(level.accuracy)) + '</td></tr>';
  }).join('');

  var forecastCounts = engine.forecast(store.states, now, 7);
  var forecastMax = Math.max.apply(null, forecastCounts.concat([1]));
  var dayNames = ['Today', 'Tomorrow', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'];
  var forecastBars = forecastCounts.map(function (count, i) {
    return '<div class="bar-row"><span>' + dayNames[i] + '</span>' +
      '<div class="bar-track"><div class="bar-fill" data-fill="' +
      (count / forecastMax).toFixed(3) + '" style="--fill:' +
      (count / forecastMax).toFixed(3) + '"></div></div>' +
      '<span>' + count + '</span></div>';
  }).join('');

  var conceptRows = cards
    .filter(function (card) {
      var state = store.states[card.id];
      return state && state.reps > 0;
    })
    .map(function (card) {
      var state = store.states[card.id];
      var retention = state.lastReview
        ? engine.retrievability((now - state.lastReview) / engine.DAY_MS,
            state.stability * store.model.alpha)
        : null;
      return '<tr><td>' + esc(card.concept) + '</td>' +
        '<td>' + pct(retention) + '</td>' +
        '<td>' + state.stability.toFixed(1) + 'd</td>' +
        '<td>' + state.reps + '</td><td>' + state.lapses + '</td>' +
        '<td>' + (state.misconception && state.variantPending
          ? esc(state.misconception) : '—') + '</td>' +
        '<td>' + dueLabel(state.due, now) + '</td></tr>';
    }).join('');

  var misconceptionText = summary.activeMisconceptions.length
    ? summary.activeMisconceptions.map(function (m) {
        return '<li><strong>' + esc(m.concept) + ':</strong> ' + esc(m.tag) + '</li>';
      }).join('')
    : '<li>None active. Retests with different wording have cleared what was flagged.</li>';

  body.innerHTML =
    '<div class="stats">' +
      stat(pct(summary.predictedRetention), 'Predicted recall of studied concepts right now') +
      stat(pct(summary.targetRetention), 'Your retention target: reviews are scheduled at this predicted recall') +
      stat(summary.studied + ' / ' + summary.totalConcepts, 'Concepts studied') +
      stat(String(summary.dueNow), 'Reviews due now') +
      stat(pct(summary.accuracy), 'Accuracy across ' + summary.answers + ' answers') +
      stat(summary.alpha.toFixed(2) + 'x', 'Your learned forgetting-rate multiplier') +
      stat(summary.meanPredictionError === null ? '—' : pct(summary.meanPredictionError),
        'Model prediction error so far (lower is better)') +
    '</div>' +
    '<p class="muted">A multiplier above 1.00x means you remember longer than the default model expects, so your intervals stretch. Below 1.00x means you forget faster than expected, so reviews come sooner. It is learned from ' +
      summary.modelObservations + ' predicted-vs-actual comparisons and is bounded so a few answers cannot swing your schedule.</p>' +
    '<h3>Misconceptions</h3>' +
    '<p>Resolved by differently-worded retest: <strong>' + summary.misconceptionsResolved +
      '</strong>. Still active:</p><ul class="plain-list">' + misconceptionText + '</ul>' +
    '<h3>Confidence calibration</h3>' +
    '<p class="muted">How often you were right at each confidence level. If "certain" is right only half the time, those concepts need earlier reviews than they feel like they do.</p>' +
    '<table><thead><tr><th>Confidence</th><th>Answers</th><th>Actually correct</th></tr></thead><tbody>' +
      calibrationRows + '</tbody></table>' +
    '<h3>Next seven days</h3><div class="bars">' + forecastBars + '</div>' +
    '<h3>Concept by concept</h3>' +
    '<table><thead><tr><th>Concept</th><th>Predicted recall</th><th>Stability</th><th>Reps</th><th>Lapses</th><th>Active misconception</th><th>Next review</th></tr></thead><tbody>' +
      conceptRows + '</tbody></table>';
  refreshReportMotion();
}

function stat(value, label) {
  return '<div class="stat"><span class="value">' + esc(value) +
    '</span><span class="label">' + esc(label) + '</span></div>';
}

/* ---------------- custom cards, export, clear ---------------- */

function addCard(event) {
  event.preventDefault();
  var form = event.target;
  var concept = form.concept.value.trim();
  var prompt = form.prompt.value.trim();
  var correct = form.correct.value.trim();
  var wrong = form.wrong.value.trim();
  var misconception = form.misconception.value.trim();
  if (!concept || !prompt || !correct || !wrong || !misconception) return;
  var id = 'custom-' + Date.now().toString(36);
  var question = {
    prompt: prompt,
    options: [
      { text: correct, misconception: null },
      { text: wrong, misconception: misconception },
      { text: 'None of these', misconception: 'avoidance instead of recall' },
      { text: 'All of these equally', misconception: 'everything-is-true bias' }
    ],
    answer: 0,
    explanation: 'Your own card. The misconception you named was: ' + misconception + '.'
  };
  store.customCards.push({
    id: id, deck: 'custom', concept: concept,
    primary: question,
    variant: {
      prompt: prompt + ' (Answer again in your own words first, then choose.)',
      options: question.options, answer: 0, explanation: question.explanation
    }
  });
  store.sample = false;
  saveStore();
  form.reset();
  el('add-card-note').textContent =
    'Added "' + concept + '". It will appear in your next session under All decks.';
  renderReport();
}

function exportData() {
  var blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
  var link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'recalllab-my-data.json';
  link.click();
  URL.revokeObjectURL(link.href);
}

function clearData() {
  store = emptyStore();
  saveStore();
  renderReport();
}

/* ---------------- motion: count-up, tilt, parallax ----------------
   Transform/opacity only, requestAnimationFrame driven, and every
   effect is skipped when the user prefers reduced motion. */

var motionReduced = Boolean(window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches);
var dialShownPercent = null;

function easeButter(t) { return 1 - Math.pow(1 - t, 4); }

function countUp(node, from, to, duration, format) {
  if (!node) return;
  if (node._countRaf) window.cancelAnimationFrame(node._countRaf);
  if (motionReduced || from === to) {
    node.textContent = format(to);
    return;
  }
  var started = null;
  var step = function (now) {
    if (started === null) started = now;
    var t = Math.min(1, (now - started) / duration);
    node.textContent = format(from + (to - from) * easeButter(t));
    if (t < 1) node._countRaf = window.requestAnimationFrame(step);
  };
  node._countRaf = window.requestAnimationFrame(step);
}

function countHeroStats() {
  Array.prototype.forEach.call(
    document.querySelectorAll('.hero-stats dt[data-count]'), function (node) {
      var target = parseFloat(node.getAttribute('data-count'));
      var kind = node.getAttribute('data-count-format');
      var format = function (v) {
        var n = Math.round(v);
        if (kind === 'targets') return '85/90/' + n + '%';
        if (kind === 'tests') return n + '/20';
        if (kind === 'wordings') return n + ' wordings';
        return String(n);
      };
      if (target > 0) {
        window.setTimeout(function () { countUp(node, 0, target, 1150, format); }, 650);
      }
    });
}

function countReportStats() {
  Array.prototype.forEach.call(
    document.querySelectorAll('.stats .stat .value'), function (node) {
      var text = node.textContent.trim();
      var pair = text.match(/^(\d+) \/ (\d+)$/);
      var single = text.match(/^(\d+(?:\.\d+)?)(%|x)?$/);
      if (pair) {
        var total = pair[2];
        countUp(node, 0, parseInt(pair[1], 10), 900, function (v) {
          return Math.round(v) + ' / ' + total;
        });
      } else if (single) {
        var decimals = single[1].indexOf('.') >= 0
          ? single[1].split('.')[1].length : 0;
        var suffix = single[2] || '';
        countUp(node, 0, parseFloat(single[1]), 900, function (v) {
          return v.toFixed(decimals) + suffix;
        });
      }
    });
}

function bindTilt(node, maxDeg) {
  if (!node || node.classList.contains('tilt')) return;
  node.classList.add('tilt');
  var raf = null;
  node.addEventListener('pointermove', function (event) {
    if (raf) return;
    raf = window.requestAnimationFrame(function () {
      raf = null;
      var rect = node.getBoundingClientRect();
      var px = (event.clientX - rect.left) / rect.width - 0.5;
      var py = (event.clientY - rect.top) / rect.height - 0.5;
      node.style.setProperty('--ry', (px * maxDeg * 2).toFixed(2) + 'deg');
      node.style.setProperty('--rx', (-py * maxDeg * 2).toFixed(2) + 'deg');
      node.style.setProperty('--lift', '-3px');
    });
  });
  node.addEventListener('pointerleave', function () {
    node.style.setProperty('--rx', '0deg');
    node.style.setProperty('--ry', '0deg');
    node.style.setProperty('--lift', '0px');
  });
}

function setupMotion() {
  countHeroStats();
  if (motionReduced) return;
  var finePointer = window.matchMedia &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (finePointer) {
    bindTilt(document.querySelector('.instrument'), 2.2);
    Array.prototype.forEach.call(
      document.querySelectorAll('.method-card, .privacy-card'),
      function (node) { bindTilt(node, 1.6); });
  }
  /* Gentle scroll parallax inside the instrument card. */
  var hero = document.querySelector('.hero');
  var ticking = false;
  var onScroll = function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      if (!hero) return;
      var rect = hero.getBoundingClientRect();
      var progress = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)));
      document.documentElement.style.setProperty(
        '--curve-shift', (progress * 16).toFixed(1) + 'px');
      document.documentElement.style.setProperty(
        '--dial-shift', (progress * -9).toFixed(1) + 'px');
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

function refreshReportMotion() {
  countReportStats();
  var finePointer = window.matchMedia &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!motionReduced && finePointer) {
    Array.prototype.forEach.call(
      document.querySelectorAll('.stats .stat'),
      function (node) { bindTilt(node, 2); });
  }
  /* Forecast bars grow from zero once they are in the DOM. */
  window.requestAnimationFrame(function () {
    window.requestAnimationFrame(function () {
      Array.prototype.forEach.call(
        document.querySelectorAll('.bar-fill[data-fill]'), function (bar) {
          bar.style.transform = 'scaleX(' + bar.getAttribute('data-fill') + ')';
        });
    });
  });
}

/* ---------------- wiring ---------------- */

function applyRetentionTarget() {
  var target = engine.normalizeTarget(parseFloat(el('retention-target').value));
  var result = engine.rescheduleForTarget(store.states, store.model, target, Date.now());
  store.states = result.states;
  store.model = result.model;
  saveStore();
  el('target-note').textContent =
    'Retention target set to ' + Math.round(target * 100) + '%. ' +
    result.changed + ' studied concept(s) rescheduled to the new target; ' +
    'pending misconception retests keep their due time. ' +
    (target === 0.85 ? 'Expect fewer reviews and more forgetting between them.'
      : target === 0.95 ? 'Expect earlier, more frequent reviews and less forgetting.'
      : 'Balanced review load.');
  renderReport();
}

function init() {
  var targetSelect = el('retention-target');
  targetSelect.value = String(engine.normalizeTarget(store.model.targetRetention));
  targetSelect.addEventListener('change', applyRetentionTarget);
  var select = el('deck-select');
  var all = document.createElement('option');
  all.value = 'all';
  all.textContent = 'All decks';
  select.appendChild(all);
  data.decks.forEach(function (deck) {
    var option = document.createElement('option');
    option.value = deck.id;
    option.textContent = deck.name;
    select.appendChild(option);
  });
  el('start-session').addEventListener('click', startSession);
  el('load-sample').addEventListener('click', loadSample);
  el('next-question').addEventListener('click', nextQuestion);
  el('end-session').addEventListener('click', endSessionEarly);
  el('add-card-form').addEventListener('submit', addCard);
  el('export-data').addEventListener('click', exportData);
  el('clear-data').addEventListener('click', clearData);
  renderReport();
  setupReveal();
  setupMotion();
  // Deep link for judges and screenshots: ?sample=report loads the
  // labelled sample student straight into the report view.
  if (/[?&]sample=report/.test(window.location.search)) {
    loadSample();
    Array.prototype.forEach.call(document.querySelectorAll('.reveal'), function (node) {
      node.classList.remove('pending');
      node.classList.add('in');
    });
    window.setTimeout(function () {
      el('report').scrollIntoView({ behavior: 'instant', block: 'start' });
    }, 150);
  }
}

/* Gentle entrance for sections; skipped entirely for reduced motion
   or browsers without IntersectionObserver, content stays visible. */
function setupReveal() {
  var reduced = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) return;
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });
  Array.prototype.forEach.call(document.querySelectorAll('.reveal'), function (node) {
    node.classList.add('pending');
    observer.observe(node);
  });
}

document.addEventListener('DOMContentLoaded', init);
