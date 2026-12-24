// RecallLab report motion layer.
// Animates only values app.js computed from the user's own answers:
// stat count-ups, staggered cards, confidence-calibration bars and an
// animated seven-day retention forecast drawn from the real due counts.
// No data is invented here; reduced-motion shows everything at rest.
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var panels = document.querySelectorAll(".panel");
  if (reduced || !("IntersectionObserver" in window)) {
    panels.forEach(function (p) { p.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.07 });
    panels.forEach(function (p) { io.observe(p); });
  }

  function countUp(el) {
    var raw = el.textContent.trim();
    var m = raw.match(/^(-?[\d,]*\.?\d+)(.*)$/);
    if (!m) return;
    var target = parseFloat(m[1].replace(/,/g, ""));
    if (!isFinite(target) || target === 0) return;
    var dec = (m[1].split(".")[1] || "").length, suffix = m[2] || "", t0 = null;
    function frame(ts) {
      if (!t0) t0 = ts;
      var t = Math.min(1, (ts - t0) / 950);
      el.textContent = (target * (1 - Math.pow(1 - t, 3))).toFixed(dec) + suffix;
      if (t < 1) requestAnimationFrame(frame); else el.textContent = raw;
    }
    requestAnimationFrame(frame);
  }

  function drawForecast(canvas, counts, labels) {
    var dpr = Math.min(devicePixelRatio || 1, 1.5);
    var W = canvas.clientWidth || 640, H = canvas.clientHeight || 150;
    canvas.width = W * dpr; canvas.height = H * dpr;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var max = Math.max.apply(null, counts.concat([1]));
    var padL = 34, padR = 14, padT = 16, padB = 26;
    var iw = W - padL - padR, ih = H - padT - padB;
    var pts = counts.map(function (c, i) {
      return { x: padL + (counts.length > 1 ? (i / (counts.length - 1)) * iw : iw / 2),
               y: padT + ih - (c / max) * ih, c: c };
    });
    var t0 = null;
    function frame(ts) {
      if (!t0) t0 = ts;
      var p = reduced ? 1 : Math.min(1, (ts - t0) / 1250);
      var e = 1 - Math.pow(1 - p, 3);
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(92,106,100,.18)"; ctx.lineWidth = 1;
      ctx.fillStyle = "#5c6a64"; ctx.font = "11px Helvetica, Arial, sans-serif";
      [0, 0.5, 1].forEach(function (f) {
        var y = padT + ih - f * ih;
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
        ctx.fillText(String(Math.round(max * f)), 8, y + 4);
      });
      /* animated area + line, revealed left to right */
      var cutX = padL + iw * e;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cutX + 2, H); ctx.clip();
      ctx.beginPath();
      pts.forEach(function (pt, i) {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else {
          var prev = pts[i - 1], mx = (prev.x + pt.x) / 2;
          ctx.bezierCurveTo(mx, prev.y, mx, pt.y, pt.x, pt.y);
        }
      });
      ctx.lineTo(pts[pts.length - 1].x, padT + ih);
      ctx.lineTo(pts[0].x, padT + ih); ctx.closePath();
      var grad = ctx.createLinearGradient(0, padT, 0, padT + ih);
      grad.addColorStop(0, "rgba(217,119,6,.34)");
      grad.addColorStop(1, "rgba(15,118,110,.04)");
      ctx.fillStyle = grad; ctx.fill();
      ctx.beginPath();
      pts.forEach(function (pt, i) {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else {
          var prev = pts[i - 1], mx = (prev.x + pt.x) / 2;
          ctx.bezierCurveTo(mx, prev.y, mx, pt.y, pt.x, pt.y);
        }
      });
      ctx.strokeStyle = "#b45309"; ctx.lineWidth = 2.6;
      ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.stroke();
      ctx.restore();
      pts.forEach(function (pt, i) {
        if (pt.x > cutX + 2) return;
        ctx.beginPath(); ctx.fillStyle = "#0f766e";
        ctx.arc(pt.x, pt.y, 4, 0, 6.283); ctx.fill();
        ctx.beginPath(); ctx.fillStyle = "#fff";
        ctx.arc(pt.x, pt.y, 1.8, 0, 6.283); ctx.fill();
        ctx.fillStyle = "#17231f"; ctx.textAlign = "center";
        ctx.fillText(String(pt.c), pt.x, pt.y - 10);
        ctx.fillStyle = "#5c6a64";
        ctx.fillText(labels[i] || "", pt.x, H - 8);
        ctx.textAlign = "left";
      });
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function animateReport(report) {
    /* stat cards: stagger in, count up to the exact rendered figure */
    report.querySelectorAll(".stat").forEach(function (card, i) {
      if (reduced) { card.classList.add("fx-stat-in"); return; }
      card.style.transitionDelay = (i * 85) + "ms";
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { card.classList.add("fx-stat-in"); });
      });
      var v = card.querySelector(".value");
      if (v) setTimeout(function () { countUp(v); }, i * 85);
    });

    /* forecast bars: grow with stagger (transform only) */
    var rows = report.querySelectorAll(".bars .bar-row");
    var counts = [], labels = [];
    rows.forEach(function (row, i) {
      var cells = row.querySelectorAll("span");
      labels.push(cells[0] ? cells[0].textContent.trim().replace("Tomorrow", "Tmrw") : "");
      counts.push(cells[1] ? (parseInt(cells[1].textContent, 10) || 0) : 0);
      var fill = row.querySelector(".bar-fill");
      if (fill && !reduced) {
        fill.style.transform = "scaleX(0)";
        fill.style.transitionDelay = (i * 110) + "ms";
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { fill.style.transform = "scaleX(1)"; });
        });
      }
    });

    /* animated retention forecast from those same real counts */
    var bars = report.querySelector(".bars");
    if (bars && counts.length && !report.querySelector(".fx-forecast-wrap")) {
      var fig = document.createElement("figure");
      fig.className = "fx-forecast-wrap";
      fig.setAttribute("data-fx", "retention-forecast");
      var cap = document.createElement("figcaption");
      cap.textContent = "Retention forecast: reviews falling due over the next seven days, from your own schedule.";
      var canvas = document.createElement("canvas");
      canvas.className = "fx-forecast-canvas";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label",
        "Line chart of reviews due per day: " +
        counts.map(function (c, i) { return labels[i] + " " + c; }).join(", "));
      fig.appendChild(cap); fig.appendChild(canvas);
      bars.parentNode.insertBefore(fig, bars.nextSibling);
      drawForecast(canvas, counts, labels);
    }

    /* confidence calibration: animated bar under each real accuracy */
    report.querySelectorAll("table").forEach(function (table) {
      var head = table.querySelector("thead");
      if (!head || head.textContent.indexOf("Actually correct") === -1) return;
      table.querySelectorAll("tbody tr").forEach(function (tr, i) {
        var cell = tr.cells[2];
        if (!cell || cell.querySelector(".fx-cal-track")) return;
        var m = cell.textContent.match(/([\d.]+)\s*%/);
        if (!m) return;
        var pctVal = Math.max(0, Math.min(100, parseFloat(m[1])));
        var track = document.createElement("span");
        track.className = "fx-cal-track"; track.setAttribute("aria-hidden", "true");
        var fill = document.createElement("span");
        fill.className = "fx-cal-fill";
        fill.style.width = pctVal + "%";
        fill.style.transform = reduced ? "scaleX(1)" : "scaleX(0)";
        fill.style.transitionDelay = (i * 130) + "ms";
        track.appendChild(fill); cell.appendChild(track);
        if (!reduced) requestAnimationFrame(function () {
          requestAnimationFrame(function () { fill.style.transform = "scaleX(1)"; });
        });
      });
    });

    /* concept rows cascade */
    if (!reduced) {
      report.querySelectorAll("tbody tr").forEach(function (tr, i) {
        tr.classList.add("fx-row-in");
        tr.style.animationDelay = (Math.min(i, 14) * 45) + "ms";
      });
    }
  }

  var report = document.getElementById("report-body");
  if (report && "MutationObserver" in window) {
    var queued = false;
    var observer = new MutationObserver(function () {
      if (queued) return; queued = true;
      requestAnimationFrame(function () {
        queued = false;
        observer.disconnect();
        try { animateReport(report); } finally {
          observer.observe(report, { childList: true });
        }
      });
    });
    observer.observe(report, { childList: true });
    if (report.children.length) animateReport(report);
  }
})();
