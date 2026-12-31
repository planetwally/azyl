/* AZYL.ai: the opening of the home page, second version. One spark, a mind, a harbor.

   A lime spark grows into a tangled, restless network; its threads are untangled one by one into a dome around
   the spark; the signals gather as an even ring at its foot, climb it together and come home as one; and the dome
   closes like a fan until, seen edge-on, it is the logo's arc, lying exactly on the logo in the page.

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
    grow: 0.12, growFor: 1.0,    // the network grows out of the spark
    fret: [0.7, 2.2],            // and grows restless
    order: 1.5, orderFor: 0.95,  // thread by thread it is laid into the dome
    climb: [2.9, 3.56],          // the ring of signals rises to the top
    drop: [3.53, 3.9],           // and comes down to the spark as one
    close: [2.9, 4.1],           // the dome parts and closes like a fan
    pull: [3.2, 4.6],            // the view pulls back to the logo
    word: 4.0,                   // AZYL.ai
    tag: 4.35,                   // the tagline starts to decode (home.js)
    bar: [4.5, 5.2],             // top bar and founder cue
    mark: [4.5, 5.1],            // the real logo comes up under the drawing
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

  /* ── the logo, in its own units (viewBox 0 0 120 82), measured from the light at 60,70 ── */
  var ARC = { r: 56, cy: 25.22, half: Math.asin(50 / 56) };
  var LINE = 2.5, DOT = 5.5;
  var SILVER = "214,210,202", GHOST = "243,241,236", LIME = "220,255,46";

  var LEVELS = 18, MID = 28, K = 2 * MID + 1;   // K knots on a thread, the middle one at the top of the dome
  var M = 22;                                   // threads
  var W, H, dpr, quality = 1, big, home, cloud;

  function size() {
    W = window.innerWidth; H = window.innerHeight;
    var want = Math.min(window.devicePixelRatio || 1, 2) * quality;
    dpr = Math.min(want, Math.sqrt(9e6 / (W * H)));       // a very large screen gets a slightly softer sea
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var r = svg.getBoundingClientRect(), s = r.width / 120;
    home = { s: s, x: r.left + 60 * s, y: r.top + 70 * s };
    var chord = Math.min(W * 0.8, H * 1.02, 940);
    big = { s: chord / 100, x: W / 2, y: H * 0.5 + chord * 0.13 };
    // the network fills the screen it is given, in the logo's units
    cloud = { x: Math.min(W * 0.46, H * 0.6) / big.s, y: Math.min(H * 0.43, W * 0.6) / big.s };
  }

  /* ── the network: every thread winds out of the spark both ways, each in a plane of its own ── */
  var wild, cross, X, Y, Z, B;
  function weave() {
    wild = new Float32Array(M * K * 3); cross = [];
    X = new Float32Array(M * K); Y = new Float32Array(M * K); Z = new Float32Array(M * K); B = new Float32Array(M * K);
    var m, j, o = 0, n;
    for (m = 0; m < M; m++) {
      // the planes' poles are spread evenly over the sphere, so the tangle is round from every side
      var up = 1 - 2 * (m + 0.5) / M, ring = Math.sqrt(1 - up * up), turn = m * 2.39996;
      var nx = Math.cos(turn) * ring, nz = Math.sin(turn) * ring;
      var e = [Math.cos(turn) * up, -ring, Math.sin(turn) * up];                    // two directions within the plane
      var f = [up * e[2] - nz * e[1], nz * e[0] - nx * e[2], nx * e[1] - up * e[0]];
      for (j = 0; j < K; j++) {
        var v = (j - MID) / MID, far = Math.abs(v), side = v < 0 ? 500 : 0;
        var wind = 2.1 + 2.6 * rnd(m + 31 + side), size = 0.74 + 0.2 * rnd(m + 77 + side);
        var ang = rnd(m + 5) * 6.283 + (v < 0 ? Math.PI : 0) + wind * Math.pow(far, 0.85);
        var rad = Math.pow(far, 0.72) * size * (1 + 0.12 * Math.sin(far * 7 + rnd(m + 9 + side) * 6.283));
        for (n = 0; n < 3; n++) {
          var sway = 0.11 * far * Math.sin(far * (3 + 3 * rnd(m * 3 + n + side)) + 6.283 * rnd(m * 5 + n + 40 + side));
          wild[o++] = (e[n] * Math.cos(ang) + f[n] * Math.sin(ang)) * rad + sway;
        }
      }
    }
    // links between neighbouring threads, short ones only
    for (var a = 0; a < M * K; a++) {
      if (rnd(a + 7) < 0.62) continue;
      var best = -1, near = 0.017;
      for (var b = a + 1; b < M * K; b++) {
        if (((a / K) | 0) === ((b / K) | 0)) continue;
        var dx = wild[a * 3] - wild[b * 3], dy = wild[a * 3 + 1] - wild[b * 3 + 1], dz = wild[a * 3 + 2] - wild[b * 3 + 2];
        var q = dx * dx + dy * dy + dz * dz;
        if (q < near && q > 0.0016) { near = q; best = b; }
      }
      if (best >= 0) cross.push(a, best);
    }
  }

  /* ── the camera: from the wide view to the logo's own place and size ── */
  function camera(t) {
    var k = glide(span(t, T.pull[0], T.pull[1]));
    var s = Math.pow(mix(Math.sqrt(big.s), Math.sqrt(home.s), k), 2);   // between a zoom and a plain shrink
    var m = big.s === home.s ? k : (big.s - s) / (big.s - home.s);
    var y = mix(H * 0.5, big.y, smooth(span(t, 1.6, 2.8)));   // the spark starts in the very middle of the screen
    return { s: s, x: mix(big.x, home.x, m), y: mix(y, home.y, m) };
  }

  var levels = [], bright = [];
  for (var i = 0; i <= LEVELS; i++) {
    levels.push("rgba(" + SILVER + "," + (i / LEVELS).toFixed(3) + ")");
    bright.push("rgba(" + GHOST + "," + (i / LEVELS).toFixed(3) + ")");
  }

  /* ── every knot of every thread, on the screen ── */
  function project(t, cam) {
    var fret = smooth(span(t, T.fret[0], T.fret[0] + 0.7)) * (1 - smooth(span(t, T.fret[1] - 0.7, T.fret[1])));
    var close = smooth(span(t, T.close[0], T.close[1]));
    var settle = smooth(span(t, 1.5, 2.95));
    // the turning slows into the dome and ends face-on, which is what makes the dome an arc
    var yaw = (-1.7 + t * 0.62) * (1 - settle);
    var pitch = mix(0.16, 0.42, settle) * (1 - smooth(span(t, T.close[0], T.close[1] - 0.15)));
    var persp = (1 - close) / mix(270, 190, settle);
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var m, j, o = 0;
    for (m = 0; m < M; m++) {
      var fan = ((m + 0.5) / M - 0.5) * Math.PI * (1 - close), cf = Math.cos(fan), sf = Math.sin(fan);
      var turn = (m * 7 % M) / M;                          // the threads are not taken in order of their place
      for (j = 0; j < K; j++, o++) {
        var v = (j - MID) / MID, far = Math.abs(v);
        var g = out((t - T.grow - far * 0.3 - 0.15 * rnd(m + 3)) / T.growFor);
        var r = g * (1 + 0.09 * fret * Math.sin(t * 6 + m * 1.7)) * (1 + 0.04 * Math.sin(t * 1.9 + m));
        var shake = 0.055 * (0.25 + fret) * far * g, w = v * 9 + m * 2.3;   // a wave runs down each thread
        var x = (wild[o * 3] * r + shake * Math.sin(t * 8.1 - w)) * cloud.x;
        var y = (wild[o * 3 + 1] * r + shake * Math.sin(t * 7.3 - w * 1.2 + 2)) * cloud.y;
        var z = (wild[o * 3 + 2] * r + shake * Math.sin(t * 6.7 - w * 0.9 + 4)) * cloud.y;
        var k = inout((t - T.order - turn * 0.42 - (1 - far) * 0.12) / T.orderFor);
        if (k > 0) {
          var a = v * ARC.half, sx = Math.sin(a) * ARC.r;
          x = mix(x, sx * cf, k); z = mix(z, sx * sf, k);
          y = mix(y, Math.cos(a) * ARC.r - ARC.cy, k);
        }
        var x1 = x * cy + z * sy, z1 = z * cy - x * sy;
        var y1 = y * cp + z1 * sp, z2 = z1 * cp - y * sp;
        // nearer is larger and brighter
        var p = 1 / Math.max(0.35, 1 + z2 * persp);
        X[o] = cam.x + x1 * p * cam.s; Y[o] = cam.y - y1 * p * cam.s; Z[o] = p;
        B[o] = g * mix(clamp(0.5 - z2 / 95), 0.62, close);
      }
    }
  }

  // many pieces, few strokes: everything of one brightness goes down in one go
  function strokes(list, count, colors) {
    for (var lv = 1; lv <= LEVELS; lv++) {
      var any = false, pen = -1;
      ctx.beginPath();
      for (var n = 0; n < count; n += 3) {
        if (list[n + 2] !== lv) continue;
        if (pen !== list[n]) ctx.moveTo(X[list[n]], Y[list[n]]);
        ctx.lineTo(X[list[n + 1]], Y[list[n + 1]]);
        pen = list[n + 1]; any = true;
      }
      if (any) { ctx.strokeStyle = colors[lv]; ctx.stroke(); }
    }
  }

  var list = [];
  function drawNetwork(t, cam) {
    var gone = 1 - smooth(span(t, 3.8, 4.2));            // the closed fan hands over to the solid line
    if (gone <= 0) return;
    var laid = smooth(span(t, 1.9, 2.9)), close = smooth(span(t, T.close[0], T.close[1]));
    var m, j, o, n = 0, lv;
    ctx.lineCap = "butt"; ctx.lineJoin = "round"; ctx.lineWidth = 1.05;
    // each piece runs from the middle of one stretch to the middle of the next and bends at the knot: true curves
    for (lv = 1; lv <= LEVELS; lv++) {
      var some = false;
      ctx.beginPath();
      for (m = 0; m < M; m++) {
        var down = false;
        for (j = 0; j < K; j++) {
          o = m * K + j;
          if (Math.round(clamp(B[o] * mix(0.72, 0.8, laid) * gone) * LEVELS) !== lv) { down = false; continue; }
          var p = j ? o - 1 : o, q = j < K - 1 ? o + 1 : o;
          if (!down) ctx.moveTo((X[p] + X[o]) / 2, (Y[p] + Y[o]) / 2);
          ctx.quadraticCurveTo(X[o], Y[o], (X[o] + X[q]) / 2, (Y[o] + Y[q]) / 2);
          down = some = true;
        }
      }
      if (some) { ctx.strokeStyle = levels[lv]; ctx.stroke(); }
    }

    // the short links let go as the threads are laid
    var hold = 1 - smooth(span(t, 1.4, 2.0));
    if (hold > 0) {
      n = 0;
      for (j = 0; j < cross.length; j += 2) {
        lv = Math.round(clamp(Math.min(B[cross[j]], B[cross[j + 1]]) * 0.5 * hold) * LEVELS);
        if (lv) { list[n++] = cross[j]; list[n++] = cross[j + 1]; list[n++] = lv; }
      }
      ctx.lineWidth = 0.8; strokes(list, n, levels);
    }

    // the dome's level rings, there only while it stands open
    var rings = smooth(span(t, 2.35, 2.85)) * (1 - smooth(span(t, 3.1, 3.6)));
    if (rings > 0) {
      n = 0;
      for (j = 0; j < MID; j += 7) for (m = 0; m < M; m++) {
        if (m === M - 1 && t > T.close[0] + 0.12) continue;      // the dome has parted here
        // once round: down one side of the dome, back along the other
        var a = m * K + j, b = m + 1 < M ? a + K : K - 1 - j;
        var c = m * K + (K - 1 - j), d = m + 1 < M ? c + K : j;
        lv = Math.round(clamp(B[a] * 0.5 * rings) * LEVELS); if (lv) { list[n++] = a; list[n++] = b; list[n++] = lv; }
        lv = Math.round(clamp(B[c] * 0.5 * rings) * LEVELS); if (lv) { list[n++] = c; list[n++] = d; list[n++] = lv; }
      }
      ctx.lineWidth = 0.9; strokes(list, n, levels);
    }

    // the knots
    var knots = (1 - smooth(span(t, 2.6, 3.2))) * mix(1, 0.6, laid);
    if (knots > 0) for (lv = 1; lv <= LEVELS; lv++) {
      var any = false;
      ctx.beginPath();
      for (o = 0; o < M * K; o++) {
        if (rnd(o + 300) > 0.3 || Math.round(clamp(B[o] * 1.35 * knots) * LEVELS) !== lv) continue;
        var r = (0.7 + 1.3 * rnd(o + 900) * (1 - 0.5 * laid)) * Z[o] * unit();
        ctx.moveTo(X[o] + r, Y[o]); ctx.arc(X[o], Y[o], r, 0, 6.2832); any = true;
      }
      if (any) { ctx.fillStyle = bright[lv]; ctx.fill(); }
    }
  }

  function unit() { return clamp(Math.min(W, H) / 900 + 0.35); }
  function disc(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); }

  /* ── the signals: two on every thread, one each side of the middle ── */
  var at = { x: 0, y: 0, p: 1 };
  function along(m, f) {
    f = Math.max(0, Math.min(K - 1.001, f));
    var j = f | 0, k = f - j, o = m * K + j;
    at.x = mix(X[o], X[o + 1], k); at.y = mix(Y[o], Y[o + 1], k); at.p = mix(Z[o], Z[o + 1], k);
    return at;
  }
  // how far a signal is from the middle: at first each runs as it likes, then all stand at the foot and climb
  function reach(i, t) {
    var free = 0.5 - 0.5 * Math.cos(t * (2.6 + 4.2 * rnd(i + 61)) + 6.283 * rnd(i + 131));
    var k = smooth((t - 1.65 - 0.3 * rnd(i + 211)) / 0.85);
    return mix(free, 1 - inout(span(t, T.climb[0], T.climb[1])), k);
  }
  function drawSignals(t) {
    if (t > T.climb[1]) return;
    for (var i = 0; i < M * 2; i++) {
      var m = i >> 1, dir = i % 2 ? 1 : -1;
      var born = smooth((t - 0.55 - 0.6 * rnd(i + 17)) / 0.3);
      if (born <= 0) continue;
      var lime = smooth((t - 1.65 - 0.3 * rnd(i + 211)) / 0.8);
      var col = lime < 0.02 ? GHOST : lime > 0.98 ? LIME :
        Math.round(mix(243, 220, lime)) + "," + Math.round(mix(241, 255, lime)) + "," + Math.round(mix(236, 46, lime));
      var now = reach(i, t);
      along(m, MID + dir * now * MID);
      var x = at.x, y = at.y, r = mix(1.7, 2.1, lime) * unit() * mix(1, at.p, 0.6);
      var px = x, py = y;
      ctx.lineCap = "butt";
      for (var k = 1; k <= 10; k++) {                     // its wake lies along the thread it came by
        along(m, MID + dir * reach(i, t - k * 0.014) * MID);
        ctx.strokeStyle = "rgba(" + col + "," + (0.6 * born * (1 - k / 11)).toFixed(3) + ")";
        ctx.lineWidth = r * 1.25 * (1 - k / 13);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(at.x, at.y); ctx.stroke();
        px = at.x; py = at.y;
      }
      ctx.fillStyle = "rgba(" + col + "," + (0.95 * born).toFixed(3) + ")"; disc(x, y, r);
    }
  }

  function drawSpark(t, cam) {
    var u = unit(), b = smooth(t / 0.35);
    if (b <= 0) return;
    ctx.fillStyle = "rgba(" + LIME + "," + b.toFixed(3) + ")";
    // the climbed signals fall from the top as one drop
    var d = span(t, T.drop[0], T.drop[1]);
    if (t >= T.climb[1] - 0.04 && d < 1) {
      var top = (ARC.r - ARC.cy) * cam.s, y = cam.y - top * (1 - d * d), r = 3 * u;
      var y0 = cam.y - top * (1 - Math.pow(Math.max(0, d - 0.22), 2));
      var g = ctx.createLinearGradient(0, y0 - 0.5, 0, y);
      g.addColorStop(0, "rgba(" + LIME + ",0)"); g.addColorStop(1, "rgba(" + LIME + ",0.55)");
      ctx.strokeStyle = g; ctx.lineWidth = r * 1.2; ctx.lineCap = "butt";
      ctx.beginPath(); ctx.moveTo(cam.x, y0); ctx.lineTo(cam.x, y); ctx.stroke();
      disc(cam.x, y, r);
    }
    var set = span(t, T.drop[1] - 0.04, T.drop[1] + 0.75);
    var R = mix(3 * u, DOT * home.s, smooth(set * 1.6)) * (1 + 0.2 * Math.sin(set * Math.PI) * (1 - set));
    R *= 1 + 0.35 * Math.sin(clamp(t / 0.5) * Math.PI);    // the first beat, before anything grows
    disc(cam.x, cam.y, R);
  }

  function drawArc(t, cam) {
    var a = smooth(span(t, 3.55, 4.1));
    if (a <= 0) return;
    ctx.strokeStyle = "rgba(" + SILVER + "," + a.toFixed(3) + ")";
    ctx.lineWidth = mix(1.2, LINE * home.s, smooth(span(t, 3.6, 4.45)));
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
    project(t, cam);
    drawNetwork(t, cam);
    drawArc(t, cam);
    drawSignals(t);
    drawSpark(t, cam);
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
        quality = 0.7; M = 14; weave(); size();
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
  size(); weave();
  window.addEventListener("resize", size);
  window.requestAnimationFrame(tick);
})();
