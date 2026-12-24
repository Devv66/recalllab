// RecallLab motion identity: memory-curve laboratory.
// A live forgetting curve bends toward the cursor, a neuron network is
// attracted to it, and the page shifts scene as you scroll. Decorative
// only: every control works without this file. Reduced-motion and small
// screens get a calm, static page; heavy canvas work pauses off-screen.
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var small = window.matchMedia("(max-width: 760px)").matches;
  document.body.setAttribute("data-motion", reduced ? "reduced" : "reel-lab");

  /* ---------- scroll progress + scene shift ---------- */
  var bar = document.createElement("div");
  bar.className = "fx-progress"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  var scenes = ["hero", "trainer", "report", "cards", "method", "ethics"];
  var sections = document.querySelectorAll("main > section");
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var max = document.documentElement.scrollHeight - innerHeight;
      var p = max > 0 ? scrollY / max : 0;
      bar.style.transform = "scaleX(" + p.toFixed(4) + ")";
      document.documentElement.style.setProperty("--fx-scroll", String(scrollY));
      document.documentElement.style.setProperty("--fx-progress", p.toFixed(4));
      var mid = scrollY + innerHeight * 0.45, scene = scenes[0];
      sections.forEach(function (s, i) {
        if (s.offsetTop <= mid) scene = scenes[Math.min(i, scenes.length - 1)];
      });
      if (document.body.getAttribute("data-scene") !== scene)
        document.body.setAttribute("data-scene", scene);
    });
  }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* ---------- staggered reveal ---------- */
  var revealEls = document.querySelectorAll(
    ".hero-copy, .instrument, .hero-chips li, .method-card, .privacy-card, .ethics-list li");
  if (reduced || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("fx-in"); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("fx-in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -36px 0px" });
    revealEls.forEach(function (el, i) {
      el.classList.add("fx-reveal");
      el.style.transitionDelay = ((i % 6) * 70) + "ms";
      io.observe(el);
    });
  }

  /* ---------- card tilt + cursor sheen (delegated, covers report cards) ---------- */
  if (!reduced && fine) {
    var tiltSel = ".instrument, .stat, .method-card, .privacy-card";
    document.addEventListener("pointermove", function (e) {
      var el = e.target.closest ? e.target.closest(tiltSel) : null;
      if (!el) return;
      var r = el.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.classList.add("fx-tilt");
      el.style.setProperty("--fx-mx", (px * 100) + "%");
      el.style.setProperty("--fx-my", (py * 100) + "%");
      var depth = el.classList.contains("instrument") ? 5 : 3.2;
      el.style.transform = "perspective(900px) rotateX(" + ((0.5 - py) * depth).toFixed(2) +
        "deg) rotateY(" + ((px - 0.5) * depth * 1.2).toFixed(2) + "deg) translateY(-2px)";
    }, { passive: true });
    document.addEventListener("pointerout", function (e) {
      var el = e.target.closest ? e.target.closest(tiltSel) : null;
      if (el && !el.contains(e.relatedTarget)) el.style.transform = "";
    }, { passive: true });

    /* magnetic primary actions */
    document.querySelectorAll(".hero-actions button, button.primary").forEach(function (el) {
      el.classList.add("fx-magnetic");
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        el.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * 0.16).toFixed(1) +
          "px," + ((e.clientY - r.top - r.height / 2) * 0.26).toFixed(1) + "px)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  /* ---------- hero laboratory canvas ---------- */
  var host = document.querySelector(".hero");
  if (!host || reduced) return;
  var canvas = document.createElement("canvas");
  canvas.className = "fx-canvas"; canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("data-fx", "forgetting-curve-neuron-lab");
  host.prepend(canvas);
  var ctx = canvas.getContext("2d");
  var W = 0, H = 0, visible = true, raf = 0, t0 = performance.now();
  var mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, pull: 0 };
  function resize() {
    var r = host.getBoundingClientRect();
    var dpr = Math.min(devicePixelRatio || 1, small ? 1 : 1.5);
    W = r.width; H = r.height;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize(); addEventListener("resize", resize);
  host.addEventListener("pointermove", function (e) {
    var r = host.getBoundingClientRect();
    mouse.tx = e.clientX - r.left; mouse.ty = e.clientY - r.top;
    if (mouse.x < -9000) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
  }, { passive: true });
  host.addEventListener("pointerleave", function () { mouse.tx = -9999; mouse.ty = -9999; });
  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }).observe(host);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && visible && !raf) raf = requestAnimationFrame(frame);
  });

  /* neurons: home position + spring, attracted to the cursor */
  var N = small ? 0 : Math.min(72, Math.max(36, Math.floor(innerWidth / 19)));
  var nodes = [];
  for (var i = 0; i < N; i++) {
    var hx = Math.random(), hy = Math.random();
    nodes.push({ hx: hx, hy: hy, x: hx, y: hy, vx: 0, vy: 0,
      p: Math.random() * 6.283, r: 1.6 + Math.random() * 1.8 });
  }
  var pulses = [];
  for (var k = 0; k < 14; k++) pulses.push({ u: Math.random(), speed: 0.035 + Math.random() * 0.05 });

  function curveY(u, t, par) {
    /* power-law style forgetting decay, lifted by spaced reviews */
    var y = H * 0.16 + H * 0.62 * (1 - Math.exp(-3.4 * u)) - par;
    [0.3, 0.58].forEach(function (at) {
      if (u > at) y -= H * 0.30 * Math.exp(-4.2 * (u - at)) * Math.min(1, (u - at) / 0.018);
    });
    /* the curve bends live toward the cursor: a gaussian pull in x,
       eased by how strongly the cursor is present */
    if (mouse.pull > 0.01) {
      var dx = (u * W - mouse.x) / (W * 0.16);
      var g = Math.exp(-dx * dx) * mouse.pull;
      y += (mouse.y - y) * 0.55 * g;
    }
    return y + Math.sin(t * 0.9 + u * 7) * 2.2;
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    var t = (now - t0) / 1000;
    var present = mouse.tx > -9000;
    mouse.pull += ((present ? 1 : 0) - mouse.pull) * 0.06;
    if (present) {
      mouse.x += (mouse.tx - mouse.x) * 0.10;
      mouse.y += (mouse.ty - mouse.y) * 0.10;
    }
    ctx.clearRect(0, 0, W, H);
    draw(t);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  function draw(t) {
    var par = Math.min(scrollY * 0.12, 64);

    /* graph-paper drift layer (parallax, slowest) */
    ctx.strokeStyle = "rgba(92,106,100,.10)"; ctx.lineWidth = 1;
    var gap = 46, off = -(par * 0.35) % gap;
    ctx.beginPath();
    for (var gx = off; gx < W; gx += gap) { ctx.moveTo(gx, 0); ctx.lineTo(gx, H); }
    for (var gy = off; gy < H; gy += gap) { ctx.moveTo(0, gy); ctx.lineTo(W, gy); }
    ctx.stroke();

    /* area under the reviewed curve */
    ctx.beginPath();
    for (var x = 0; x <= W; x += 5) {
      var y = curveY(x / W, t, par * 0.5);
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "rgba(15,118,110,.16)");
    grad.addColorStop(1, "rgba(15,118,110,0)");
    ctx.fillStyle = grad; ctx.fill();

    /* forgetting without review (dashed, fades away) */
    ctx.beginPath();
    ctx.setLineDash([7, 7]); ctx.strokeStyle = "rgba(140,47,38,.40)"; ctx.lineWidth = 2;
    for (var x2 = 0; x2 <= W; x2 += 6) {
      var u2 = x2 / W;
      var y2 = H * 0.16 + H * 0.72 * (1 - Math.exp(-3.0 * u2)) - par * 0.5;
      x2 === 0 ? ctx.moveTo(x2, y2) : ctx.lineTo(x2, y2);
    }
    ctx.stroke(); ctx.setLineDash([]);

    /* the live curve itself, glowing where the cursor bends it */
    ctx.beginPath();
    ctx.strokeStyle = "rgba(180,83,9,.78)"; ctx.lineWidth = 2.6;
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    for (var x3 = 0; x3 <= W; x3 += 4) {
      var y3 = curveY(x3 / W, t, par * 0.5);
      x3 === 0 ? ctx.moveTo(x3, y3) : ctx.lineTo(x3, y3);
    }
    ctx.stroke();

    /* review lift markers + travelling retention pulses */
    [0.3, 0.58].forEach(function (at, idx) {
      var mx = at * W, my = curveY(at, t, par * 0.5);
      var ring = 7 + Math.sin(t * 2.4 + idx * 2) * 2.4;
      ctx.beginPath(); ctx.strokeStyle = "rgba(15,118,110,.55)"; ctx.lineWidth = 1.6;
      ctx.arc(mx, my, ring, 0, 6.283); ctx.stroke();
      ctx.beginPath(); ctx.fillStyle = "rgba(15,118,110,.95)";
      ctx.arc(mx, my, 3.4, 0, 6.283); ctx.fill();
    });
    pulses.forEach(function (p) {
      p.u = (p.u + p.speed / 60) % 1;
      var px = p.u * W, py = curveY(p.u, t, par * 0.5);
      ctx.beginPath(); ctx.fillStyle = "rgba(245,158,11,.92)";
      ctx.arc(px, py, 3, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.fillStyle = "rgba(245,158,11,.22)";
      ctx.arc(px, py, 8, 0, 6.283); ctx.fill();
    });

    if (!nodes.length) return;
    /* neuron physics: spring home, cursor attraction, gentle drift */
    nodes.forEach(function (n) {
      var homeX = n.hx * W, homeY = n.hy * H - par * (0.25 + n.p / 14);
      var nx = n.x * W, ny = n.y * H - par * (0.25 + n.p / 14);
      n.vx += (homeX - nx) * 0.0016 + Math.sin(t * 0.7 + n.p) * 0.012;
      n.vy += (homeY - ny) * 0.0016 + Math.cos(t * 0.6 + n.p) * 0.012;
      if (mouse.pull > 0.01) {
        var dx = mouse.x - nx, dy = mouse.y - ny;
        var d = Math.hypot(dx, dy);
        if (d > 26 && d < 230) {
          var f = 0.55 * mouse.pull * (1 - d / 230);
          n.vx += (dx / d) * f; n.vy += (dy / d) * f;
        } else if (d <= 26 && d > 0.01) { /* orbit shell, never collapse */
          n.vx += (-dy / d) * 0.22 * mouse.pull;
          n.vy += (dx / d) * 0.22 * mouse.pull;
        }
      }
      n.vx *= 0.90; n.vy *= 0.90;
      n.x += n.vx / W; n.y += n.vy / H;
      n._x = n.x * W; n._y = n.y * H - par * (0.25 + n.p / 14);
    });
    /* synapses */
    ctx.lineWidth = 1;
    for (var a = 0; a < nodes.length; a++) {
      for (var b = a + 1; b < nodes.length; b++) {
        var ddx = nodes[a]._x - nodes[b]._x, ddy = nodes[a]._y - nodes[b]._y;
        var dd = ddx * ddx + ddy * ddy;
        if (dd < 118 * 118) {
          ctx.strokeStyle = "rgba(15,118,110," + (0.20 * (1 - dd / 13924)).toFixed(3) + ")";
          ctx.beginPath(); ctx.moveTo(nodes[a]._x, nodes[a]._y);
          ctx.lineTo(nodes[b]._x, nodes[b]._y); ctx.stroke();
        }
      }
      if (mouse.pull > 0.05) {
        var mdx = nodes[a]._x - mouse.x, mdy = nodes[a]._y - mouse.y;
        var md = mdx * mdx + mdy * mdy;
        if (md < 190 * 190) {
          ctx.strokeStyle = "rgba(217,119,6," + (0.34 * mouse.pull * (1 - md / 36100)).toFixed(3) + ")";
          ctx.beginPath(); ctx.moveTo(nodes[a]._x, nodes[a]._y);
          ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
      }
    }
    nodes.forEach(function (n) {
      var glow = 0.38 + 0.30 * Math.sin(t * 1.9 + n.p);
      ctx.beginPath(); ctx.fillStyle = "rgba(180,83,9," + glow.toFixed(3) + ")";
      ctx.arc(n._x, n._y, n.r, 0, 6.283); ctx.fill();
    });
    if (mouse.pull > 0.02) {
      ctx.beginPath();
      ctx.strokeStyle = "rgba(217,119,6," + (0.5 * mouse.pull).toFixed(3) + ")";
      ctx.lineWidth = 1.6;
      ctx.arc(mouse.x, mouse.y, 24 + Math.sin(t * 2.6) * 4, 0, 6.283); ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle = "rgba(15,118,110," + (0.35 * mouse.pull).toFixed(3) + ")";
      ctx.arc(mouse.x, mouse.y, 40 + Math.cos(t * 2.1) * 5, 0, 6.283); ctx.stroke();
    }
  }
})();


/* RecallLab reel layer: the cursor leaves a decaying memory trail, like a
   forgetting curve drawn by the hand; hero words rise in 3D, the retention
   curve draws itself when the instrument enters, method and privacy cards
   tilt with glare. Decorative only; scheduling maths is untouched. */
(function () {
  "use strict";
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (reduced) return;

  var h1 = document.querySelector(".hero-copy h1");
  if (h1) {
    function wrapWords(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            var s = document.createElement("span");
            s.className = "w"; s.textContent = part;
            frag.appendChild(s);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== "BR") {
          wrapWords(child);
        }
      });
    }
    wrapWords(h1);
    h1.querySelectorAll(".w").forEach(function (w, i) { w.style.transitionDelay = (i * 60) + "ms"; });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { h1.classList.add("w-in"); });
    });
  }

  var instrument = document.querySelector(".instrument");
  if (instrument && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { instrument.classList.add("curve-in"); io.unobserve(instrument); }
      });
    }, { threshold: 0.3 });
    io.observe(instrument);
  } else if (instrument) {
    instrument.classList.add("curve-in");
  }

  if (fine) {
    document.querySelectorAll(".method-card, .privacy-card").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.style.setProperty("--gx", (px * 100) + "%");
        card.style.setProperty("--gy", (py * 100) + "%");
        card.style.transform = "perspective(900px) rotateX(" + ((0.5 - py) * 6).toFixed(2) +
          "deg) rotateY(" + ((px - 0.5) * 7).toFixed(2) + "deg) translateY(-3px)";
      });
      card.addEventListener("pointerleave", function () { card.style.transform = ""; });
    });
  }

  var mx = innerWidth / 2, my = innerHeight / 3, cx = mx, cy = my, seen = false;
  var probe = null, trail = null, tctx = null, points = [];
  if (fine) {
    probe = document.createElement("div");
    probe.className = "reel-probe"; probe.setAttribute("aria-hidden", "true");
    document.body.appendChild(probe);
    trail = document.createElement("canvas");
    trail.className = "reel-trail"; trail.setAttribute("aria-hidden", "true");
    document.body.appendChild(trail);
    tctx = trail.getContext("2d");
    var sizeTrail = function () { trail.width = innerWidth; trail.height = innerHeight; };
    sizeTrail(); addEventListener("resize", sizeTrail);
    addEventListener("scroll", function () { points.length = 0; }, { passive: true });
    addEventListener("pointermove", function (e) {
      mx = e.clientX; my = e.clientY;
      if (!seen) { seen = true; cx = mx; cy = my; document.body.classList.add("reel-on"); }
      points.push({ x: mx, y: my, life: 1 });
      if (points.length > 90) points.shift();
      var hot = e.target.closest && e.target.closest("a, button, select, input, .method-card, .privacy-card");
      probe.classList.toggle("is-hot", !!hot);
    }, { passive: true });
  }

  function frame(now) {
    if (seen && probe) {
      cx += (mx - cx) * 0.18; cy += (my - cy) * 0.18;
      var breathe = 1 + Math.sin(now / 420) * 0.07;
      probe.style.transform = "translate(" + cx + "px," + cy + "px) scale(" + breathe.toFixed(3) + ")";
    }
    if (tctx) {
      tctx.clearRect(0, 0, trail.width, trail.height);
      points = points.filter(function (pt) { return pt.life > 0; });
      for (var i = 1; i < points.length; i++) {
        var a = points[i - 1], b = points[i];
        b.life -= 0.02;
        if (Math.hypot(b.x - a.x, b.y - a.y) > 140) continue;
        var fade = Math.max(0, b.life);
        tctx.beginPath();
        tctx.strokeStyle = "rgba(217,119,6," + (fade * 0.55).toFixed(3) + ")";
        tctx.lineWidth = 0.6 + fade * 2.6;
        tctx.lineCap = "round";
        tctx.moveTo(a.x, a.y);
        tctx.lineTo(b.x, b.y + (1 - fade) * 14);
        tctx.stroke();
        if (i % 9 === 0) {
          tctx.beginPath();
          tctx.fillStyle = "rgba(15,118,110," + (fade * 0.8).toFixed(3) + ")";
          tctx.arc(b.x, b.y + (1 - fade) * 14, 2.2, 0, 6.283);
          tctx.fill();
        }
      }
    }
    if (!document.hidden) requestAnimationFrame(frame);
    else setTimeout(function () { requestAnimationFrame(frame); }, 400);
  }
  requestAnimationFrame(frame);
})();
