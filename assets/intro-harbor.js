/* AZYL.ai: the opening of the home page. Open water, a harbor, one light.

   Restless lights drift on a dark sea; the water is drawn up and woven into the harbor arc; under it the
   lights fall into an even row, turn lime and come home as one. Then the view pulls back until the drawing
   lies exactly on the logo in the page, and the canvas is removed.

   It is drawn live on a plain 2D canvas (no video, no WebGL, no library). Every frame is worked out from the
   clock alone, so it looks and lasts the same at 60 or 144 Hz, and a slow frame is skipped, never played late.
   index.html decides whether it plays (the "intro" class on <html>): on a fresh visit or a reload, not when
   coming back from another page of the site, and never with reduced motion. A click, key, scroll or touch ends it. */
(function () {
  "use strict";
  var root = document.documentElement;
  if (!root.classList.contains("intro")) return;

  var svg = document.querySelector(".mark-btn svg");
  var canvas = document.createElement("canvas");
  var ctx = canvas.getContext && canvas.getContext("2d");
  if (!svg || !ctx) { root.classList.remove("intro"); return; }
  root.classList.add("intro-on");            // tells the fallback timer in index.html that the opening has started

  /* ── the score, in seconds ── */
  var T = {
    sea: [0, 0.7],             // the water comes up out of the dark
    calm: [1.3, 2.7],          // the swell dies down
    lift: 1.0, liftFor: 1.45,  // the lines leave the water for the arc
    row: 1.55, rowFor: 1.0,    // the lights take their places
    home: 2.9, homeFor: 0.6,   // and come in, nearest first
    pull: [3.1, 4.6],         // the view pulls back to the logo
    word: 4.0,                 // AZYL.ai
    tag: 4.35,                 // the tagline starts to decode (home.js)
    bar: [4.5, 5.2],           // top bar and founder cue
    mark: [4.5, 5.1],          // the real logo comes up under the drawing
    end: 5.3
  };

  /* ── small maths ── */
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function span(t, a, b) { return clamp((t - a) / (b - a)); }
  function mix(a, b, k) { return a + (b - a) * k; }
  function smooth(x) { x = clamp(x); return x * x * x * (x * (6 * x - 15) + 10); }
  function out(x) { x = clamp(x); return 1 - Math.pow(1 - x, 4); }
  function inout(x) { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  // sets off gently and takes its time to arrive
  function glide(x) { x = clamp(x); return smooth(1 - Math.pow(1 - x, 1.25)); }
  // the same "random" numbers on every visit and in every browser
  function rnd(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  // a wave with rounded troughs and lifted crests, roughly -0.5 to 0.9
  function crest(x) { return Math.exp(Math.sin(x) - 1) * 1.6 - 0.72; }

  /* ── the logo, in its own units (viewBox 0 0 120 82), measured from the light at 60,70 ── */
  var ARC = { r: 56, cy: 25.22, half: Math.asin(50 / 56) };
  var LINE = 2.5, DOT = 5.5;
  var SILVER = "214,210,202", GHOST = "243,241,236", LIME = "220,255,46";

  var SEG = 132, LEVELS = 18;
  var strands = 66, lights = [];
  var W, H, dpr, quality = 1, big, home, X, Y, L;

  function size() {
    W = window.innerWidth; H = window.innerHeight;
    var want = Math.min(window.devicePixelRatio || 1, 2) * quality;
    dpr = Math.min(want, Math.sqrt(9e6 / (W * H)));       // a very large screen gets a slightly softer sea
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var r = svg.getBoundingClientRect(), s = r.width / 120;
    home = { s: s, x: r.left + 60 * s, y: r.top + 70 * s };
    var chord = Math.min(W * 0.8, H * 1.02, 940);
    big = { s: chord / 100, x: W / 2, y: H * 0.5 + chord * 0.13 };
  }

  function buffers() {
    X = new Float32Array(strands * (SEG + 1));
    Y = new Float32Array(strands * (SEG + 1));
    L = new Int8Array(strands * (SEG + 1));
  }

  /* ── the sea: strand depth q (0 at the horizon, 1 at our feet), screen x, time ── */
  var seaY = 0;
  function sea(q, sx, t, storm) {
    var p = 0.05 + 0.95 * Math.pow(q, 1.75);              // perspective: 1 near, ~0 far
    var f = Math.max(p, 0.3);                             // far waves shrink only so far, or they would shimmer
    var x = (sx - W / 2) / (f * 0.34 * Math.min(Math.max(W, 700), 1500));
    var z = 5.2 * (1 - q) * (1.4 - 0.4 * q);
    var h = 0.62 * crest(x * 1.05 + z * 1.15 + t * 1.25)
          + 0.40 * crest(x * 1.9 - z * 1.75 - t * 1.6 + 1.3)
          + 0.20 * Math.sin(x * 4.3 + z * 2.7 + t * 2.7)
          + 0.09 * Math.sin(x * 8.7 - z * 3.1 - t * 3.8);
    var top = H * 0.47;
    seaY = top + (H * 0.62) * p;
    var amp = H * 0.115 * Math.pow(p, 0.62) * storm;
    var y = seaY - h * amp;
    sea.h = h;
    return y;
  }

  /* ── the camera: from the wide view to the logo's own place and size ── */
  function camera(t) {
    var k = glide(span(t, T.pull[0], T.pull[1]));
    var s = Math.pow(mix(Math.sqrt(big.s), Math.sqrt(home.s), k), 2);   // between a zoom and a plain shrink
    var m = big.s === home.s ? k : (big.s - s) / (big.s - home.s);
    return { k: k, s: s, x: mix(big.x, home.x, m), y: mix(big.y, home.y, m) };
  }

  var levels = [];
  for (var i = 0; i <= LEVELS; i++) levels.push("rgba(" + SILVER + "," + (i / LEVELS).toFixed(3) + ")");

  function drawStrands(t, cam) {
    var born = smooth(span(t, T.sea[0], T.sea[1]));
    var storm = mix(1, 0.05, smooth(span(t, T.calm[0], T.calm[1])));
    var tight = smooth(span(t, 2.1, 3.5));                // the woven cord closes into one line
    var gone = 1 - smooth(span(t, 3.45, 3.95));            // the cord hands over to the solid line
    var still = 1 - smooth(span(t, 2.0, 2.95));           // what stays in the water goes dark
    if (gone <= 0) return;
    var n = SEG + 1, wide = W * 1.24, i, u, j, q, o = 0;
    var spread = 7.2 * cam.s * (1 - tight);

    for (i = 0; i < strands; i++) {
      q = i / (strands - 1);
      var lifts = i % 3 !== 2;                            // two lines in three join the arc
      var r1 = rnd(i + 1), r2 = rnd(i + 91), r3 = rnd(i + 401);
      var start = T.lift + 0.34 * q + 0.18 * r1;
      var turns = 1.5 + 2 * r2, phase = r3 * 6.283;
      var depth = 0.16 + 0.5 * Math.pow(q, 0.8);
      for (j = 0; j < n; j++, o++) {
        u = j / SEG;
        var sx = W / 2 + (u - 0.5) * wide;
        var y = sea(q, sx, t, storm), h = sea.h;
        var off = Math.abs(u - 0.5) * 2;                  // 0 in the middle, 1 at the ends
        var light = depth * (0.4 + 1.15 * clamp(h * storm + 0.3)) * (1 - smooth((off - 0.5) / 0.42));
        if (lifts) {
          var w = inout((t - start - off * off * 0.3) / T.liftFor);
          if (w > 0) {
            var a = (u - 0.5) * 2 * ARC.half;
            // each line winds around the arc; the winding closes at the feet, so they land as one
            var wind = Math.sin(u * turns * 6.283 + phase + t * 1.7) * (0.35 + 0.65 * r2) * (1 - off * off * 0.75);
            var rr = ARC.r * cam.s + wind * spread;
            var ax = cam.x + Math.sin(a) * rr;
            var ay = cam.y + ARC.cy * cam.s - Math.cos(a) * rr;
            sx = mix(sx, ax, w);
            y = mix(y, ay, w) - Math.sin(w * Math.PI) * H * 0.05 * (r1 - 0.2);
            light = mix(light, 0.3 + 0.24 * wind, w);
          }
        } else light *= still;
        X[o] = sx; Y[o] = y;
        L[o] = Math.round(clamp(light * born * gone) * LEVELS);
      }
    }

    // one stroke per brightness step, not one per piece of line: this is what keeps it quick everywhere
    ctx.lineWidth = mix(1.05, 1.25, tight);
    ctx.lineJoin = "round"; ctx.lineCap = "butt";
    for (var lv = 1; lv <= LEVELS; lv++) {
      var any = false;
      ctx.beginPath();
      for (i = 0; i < strands; i++) {
        var pen = false, b = i * n;
        for (j = 0; j < SEG; j++) {
          if (L[b + j] === lv) {
            if (!pen) { ctx.moveTo(X[b + j], Y[b + j]); pen = any = true; }
            ctx.lineTo(X[b + j + 1], Y[b + j + 1]);
          } else pen = false;
        }
      }
      if (any) { ctx.strokeStyle = levels[lv]; ctx.stroke(); }
    }
  }

  /* ── the lights ── */
  var PAIRS = 9;
  function cast() {
    lights = [];
    for (var i = -PAIRS; i <= PAIRS; i++) {
      var k = i + PAIRS;
      lights.push({
        slot: i,
        q: i === 0 ? 0.5 : 0.16 + 0.66 * rnd(k + 17),
        u: i === 0 ? 0.5 : clamp(0.5 + i / (2 * PAIRS) * 0.9 + (rnd(k + 53) - 0.5) * 0.24),
        dir: rnd(k + 71) < 0.5 ? -1 : 1,
        pace: 0.5 + rnd(k + 5) * 1.1,
        late: rnd(k + 29)
      });
    }
  }

  // where a light is at time t, and how far it has come in (0 at sea, 1 in its place, 2 home)
  var P = { x: 0, y: 0, in: 0 };
  function place(l, t, cam, storm) {
    // each on its own errand: darting, hesitating, turning back
    var wander = l.dir * 0.055 * l.pace * t + 0.034 * l.pace * Math.sin(t * 3.1 * l.pace + l.late * 6.28);
    var sx = W / 2 + (l.u + wander - 0.5) * W * 0.96;
    var y = sea(l.q, sx, t, storm);
    var a = smooth((t - T.row - l.late * 0.3) / T.rowFor);
    var side = l.slot / PAIRS;
    var back = Math.abs(side);
    var b = inout((t - T.home - back * 0.36) / T.homeFor);
    var qx = cam.x + side * 43 * cam.s * (1 - b), qy = cam.y;
    P.x = mix(sx, qx, a);
    P.y = mix(y, qy, a) + Math.sin(a * Math.PI) * H * 0.045;   // they dip as they pass in under the arc
    P.in = a + b;
    return P;
  }

  function disc(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); }

  function drawLights(t, cam) {
    var storm = mix(1, 0.05, smooth(span(t, T.calm[0], T.calm[1])));
    var unit = clamp(Math.min(W, H) / 900 + 0.35);
    for (var i = 0; i < lights.length; i++) {
      var l = lights[i], born = smooth((t - 0.25 - l.late * 0.55) / 0.5);
      if (born <= 0) continue;
      place(l, t, cam, storm);
      var x = P.x, y = P.y, into = P.in;
      if (l.slot !== 0 && into > 1.98) continue;
      if (l.slot === 0) continue;                         // the harbor's own light is drawn last
      var governed = smooth((into - 0.45) / 0.5);
      var r = mix(1.2 + 1.7 * l.q, 2.5, governed) * unit;   // under the arc they are all alike
      var col = governed < 0.02 ? GHOST : governed > 0.98 ? LIME :
        Math.round(mix(243, 220, governed)) + "," + Math.round(mix(241, 255, governed)) + "," + Math.round(mix(236, 46, governed));
      // a short wake, taken from where the light was a moment ago
      if (into < 1.9) {
        var px = x, py = y;
        ctx.lineCap = "butt";
        for (var k = 1; k <= 12; k++) {
          place(l, t - k * 0.016, cam, storm);
          ctx.strokeStyle = "rgba(" + col + "," + (0.42 * born * (1 - k / 13)).toFixed(3) + ")";
          ctx.lineWidth = r * 1.3 * (1 - k / 14);
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(P.x, P.y); ctx.stroke();
          px = P.x; py = P.y;
        }
      }
      ctx.fillStyle = "rgba(" + col + "," + (0.95 * born).toFixed(3) + ")"; disc(x, y, r);
    }

    // the harbor's own light: there from the start, it takes in the others and becomes the logo's point
    var me = lights[PAIRS], b0 = smooth((t - 0.2) / 0.6);
    if (b0 > 0) {
      place(me, t, cam, storm);
      var small = 2.9 * unit, full = DOT * home.s;
            var settle = span(t, T.home + 0.35, T.home + 1.35);
      var swell = Math.sin(settle * Math.PI) * 0.16;      // one soft breath as the last ones land
      var R = mix(small, full, smooth(settle)) * (1 + swell);
      ctx.fillStyle = "rgba(" + LIME + "," + b0.toFixed(3) + ")";
      disc(P.x, P.y, R);
    }
  }

  function drawArc(t, cam) {
    var a = smooth(span(t, 3.1, 3.8));
    if (a <= 0) return;
    ctx.strokeStyle = "rgba(" + SILVER + "," + a.toFixed(3) + ")";
    ctx.lineWidth = mix(1.2, LINE * home.s, smooth(span(t, 3.2, 4.4)));
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cam.x, cam.y + ARC.cy * cam.s, ARC.r * cam.s, -Math.PI / 2 - ARC.half, -Math.PI / 2 + ARC.half);
    ctx.stroke();
  }

  /* ── the page around it: same clock, so nothing drifts apart ── */
  var word = document.querySelector(".wordmark-azyl"), tld = document.querySelector(".wordmark-ai");
  var bar = document.querySelector(".topbar"), cue = document.querySelector(".scroll-cue");
  var letters = [], name = word.textContent;
  word.textContent = "";
  name.split("").forEach(function (c) {
    var s = document.createElement("span");
    s.textContent = c; s.style.display = "inline-block"; s.style.opacity = 0;
    word.appendChild(s); letters.push(s);
  });
  letters.push(tld);

  function drawPage(t) {
    for (var i = 0; i < letters.length; i++) {
      var k = out((t - T.word - i * 0.09) / 0.95);
      letters[i].style.opacity = k.toFixed(3);
      if (i < letters.length - 1) letters[i].style.transform = "translateY(" + ((1 - k) * 14).toFixed(2) + "px)";
    }
    var b = smooth(span(t, T.bar[0], T.bar[1])).toFixed(3);
    bar.style.opacity = b; cue.style.opacity = b;
    svg.style.opacity = smooth(span(t, T.mark[0], T.mark[1])).toFixed(3);
    if (t >= T.tag) tagline();
  }
  var told = false;
  function tagline() {
    if (told) return;
    told = true;
    document.dispatchEvent(new CustomEvent("azyl:tagline"));
  }

  function frame(t) {
    var cam = camera(t);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawStrands(t, cam);
    drawArc(t, cam);
    drawLights(t, cam);
    drawPage(t);
  }

  /* ── the clock ── */
  var clock = 0, last = 0, done = false, slow = 0, seen = 0;
  function tick(now) {
    if (done) return;
    if (last) {
      var dt = now - last;
      // a screen that cannot keep up gets fewer lines and pixels, decided while the picture is still dark
      // (an even 30 a second is fine: that is a phone saving its battery)
      if (quality === 1 && seen < 14 && ++seen > 3 && dt > 40 && ++slow > 4) {
        quality = 0.7; strands = 42; buffers(); size();
      }
      clock += (dt > 700 ? 16 : dt) / 1000;               // a long gap is a hidden tab: wait, do not run ahead
    }
    last = now;
    if (clock >= T.end) { finish(0); return; }
    frame(clock);
    window.requestAnimationFrame(tick);
  }

  // hand over to the real logo, which lies exactly under the last frame
  function finish(fade) {
    if (done) return;
    done = true;
    EVENTS.forEach(function (e) { window.removeEventListener(e, skip, true); });
    window.removeEventListener("resize", size);
    word.textContent = name;
    tld.removeAttribute("style");
    svg.removeAttribute("style");
    [bar, cue].forEach(function (el) {
      if (fade) { el.style.transition = "opacity 0.35s"; void el.offsetWidth; }
      el.style.opacity = "";
      setTimeout(function () { el.style.transition = ""; }, 500);
    });
    root.classList.add("intro-done");
    root.classList.remove("intro", "intro-on");
    tagline();
    canvas.style.transition = "opacity " + (fade || 180) + "ms linear";
    void canvas.offsetWidth;
    canvas.style.opacity = 0;
    setTimeout(function () { canvas.remove(); }, (fade || 180) + 80);
  }

  var EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"];
  function skip() { finish(320); }
  EVENTS.forEach(function (e) { window.addEventListener(e, skip, { capture: true, passive: true }); });

  canvas.className = "intro-stage";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  size(); buffers(); cast();
  window.addEventListener("resize", size);
  window.requestAnimationFrame(tick);
})();
