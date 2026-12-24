// Interactive scene layer. Decorative canvas + depth interactions.
// Guards: reduced-motion off, pauses off-screen, DPR capped, touch-safe.
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var bar = document.createElement("div");
  bar.className = "fx-progress"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var max = document.documentElement.scrollHeight - innerHeight;
      bar.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + "%";
      document.documentElement.style.setProperty("--fx-scroll", String(scrollY));
    });
  }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  var revealEls = document.querySelectorAll(".hero-copy, .instrument");
  if (reduced || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("fx-in"); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("fx-in"); io.unobserve(e.target); } });
    }, { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });
    revealEls.forEach(function (el, i) {
      el.classList.add("fx-reveal");
      el.style.transitionDelay = (i % 4) * 60 + "ms";
      io.observe(el);
    });
  }

  if (!reduced && fine) {
    document.querySelectorAll(".instrument").forEach(function (el) {
      el.classList.add("fx-tilt");
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty("--fx-mx", px * 100 + "%");
        el.style.setProperty("--fx-my", py * 100 + "%");
        el.style.transform = "perspective(900px) rotateX(" + ((0.5 - py) * 5).toFixed(2) +
          "deg) rotateY(" + ((px - 0.5) * 6).toFixed(2) + "deg) translateY(-2px)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
    document.querySelectorAll(".hero-actions button, button.primary").forEach(function (el) {
      el.classList.add("fx-magnetic");
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        el.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) +
          "px," + ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + "px)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  var host = document.querySelector(".hero");
  if (!host || reduced) return;
  var canvas = document.createElement("canvas");
  canvas.className = "fx-canvas"; canvas.setAttribute("aria-hidden", "true");
  host.prepend(canvas);
  var ctx = canvas.getContext("2d");
  var W = 0, H = 0, mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999 }, visible = true, raf = 0, t0 = performance.now();
  function resize() {
    var r = host.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5);
    W = r.width; H = r.height;
    canvas.width = Math.max(1, W * dpr); canvas.height = Math.max(1, H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize(); addEventListener("resize", resize);
  host.addEventListener("pointermove", function (e) {
    var r = host.getBoundingClientRect();
    mouse.tx = e.clientX - r.left; mouse.ty = e.clientY - r.top;
    if (mouse.x < -9000) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
  });
  host.addEventListener("pointerleave", function () { mouse.tx = -9999; mouse.ty = -9999; });
  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }).observe(host);
  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    var t = (now - t0) / 1000;
    mouse.x += (mouse.tx - mouse.x) * 0.08;
    mouse.y += (mouse.ty - mouse.y) * 0.08;
    ctx.clearRect(0, 0, W, H);
    draw(t);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  var nodes = [];
  var N = Math.min(64, Math.max(30, Math.floor(innerWidth / 22)));
  for (var i = 0; i < N; i++) nodes.push({ x: Math.random(), y: Math.random(), vx: 0, vy: 0, p: Math.random() * 6.28 });
  function draw(t) {
    var par = Math.min(scrollY * 0.1, 50);
    // Forgetting curve with review lifts, dots flowing along it.
    ctx.beginPath(); ctx.strokeStyle = "rgba(217,119,6,.32)"; ctx.lineWidth = 2;
    var liftAt = mouse.x > -9000 ? mouse.x / W : 0.55;
    for (var x = 0; x <= W; x += 6) {
      var u = x / W;
      var y = H * 0.34 + (H * 0.5) * (1 - Math.exp(-3.2 * u)) - par * 0.4;
      if (u > liftAt) y -= (H * 0.3) * Math.exp(-4 * (u - liftAt));
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (var k = 0; k < 10; k++) {
      var u2 = (t * 0.05 + k / 10) % 1;
      var y2 = H * 0.34 + (H * 0.5) * (1 - Math.exp(-3.2 * u2)) - par * 0.4;
      if (u2 > liftAt) y2 -= (H * 0.3) * Math.exp(-4 * (u2 - liftAt));
      ctx.beginPath(); ctx.fillStyle = "rgba(245,158,11,.9)";
      ctx.arc(u2 * W, y2, 3, 0, 6.283); ctx.fill();
    }
    nodes.forEach(function (n) {
      var nx = n.x * W, ny = n.y * H - par * (0.3 + n.p / 12);
      var dx = nx - mouse.x, dy = ny - mouse.y, d = Math.hypot(dx, dy);
      if (d < 150 && d > 0.01) { n.vx += dx / d * 0.35; n.vy += dy / d * 0.35; }
      n.vx *= 0.92; n.vy *= 0.92;
      n.x += n.vx / W; n.y += n.vy / H;
      n.x = Math.max(0.01, Math.min(0.99, n.x)); n.y = Math.max(0.02, Math.min(0.98, n.y));
      n._x = n.x * W; n._y = n.y * H - par * (0.3 + n.p / 12);
    });
    ctx.lineWidth = 1;
    for (var a = 0; a < nodes.length; a++) for (var b = a + 1; b < nodes.length; b++) {
      var ddx = nodes[a]._x - nodes[b]._x, ddy = nodes[a]._y - nodes[b]._y;
      var dd = ddx * ddx + ddy * ddy;
      if (dd < 110 * 110) {
        ctx.strokeStyle = "rgba(120,90,40," + (0.16 * (1 - dd / 12100)) + ")";
        ctx.beginPath(); ctx.moveTo(nodes[a]._x, nodes[a]._y);
        ctx.lineTo(nodes[b]._x, nodes[b]._y); ctx.stroke();
      }
    }
    nodes.forEach(function (n) {
      var glow = 0.35 + 0.3 * Math.sin(t * 1.8 + n.p);
      ctx.beginPath(); ctx.fillStyle = "rgba(180,120,40," + glow + ")";
      ctx.arc(n._x, n._y, 2.4, 0, 6.283); ctx.fill();
    });
    if (mouse.x > -9000) {
      ctx.beginPath(); ctx.strokeStyle = "rgba(217,119,6,.45)";
      ctx.arc(mouse.x, mouse.y, 26 + Math.sin(t * 2.2) * 4, 0, 6.283); ctx.stroke();
    }
  }

})();
