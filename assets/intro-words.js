/* AZYL.ai: the opening of the home page, third version. A storm of words, and the rules that shelter you.

   A cursor blinks in the dark. Loose talk blows past it from every depth, the things nobody should have to hear
   from a machine; the cursor becomes the light, the storm lifts and parts around it, and the words that stay are
   put right letter by letter until they are the site's own rules, set as an arc. The arc of words closes into the
   logo's line, lying exactly on the logo in the page.

   It is drawn live on a plain 2D canvas (no video, no WebGL, no library). Every frame is worked out from the
   clock alone, so it looks and lasts the same at 60 or 144 Hz, and a slow frame is skipped, never played late.
   index.html decides whether it plays (the "intro" class on <html>): every time the page is shown, but not when a
   panel was asked for, and never with reduced motion. A click, key, scroll or touch ends it. */
(function () {
  "use strict";
  var root = document.documentElement;
  if (!root.classList.contains("intro")) return;

  var svg = document.querySelector(".mark-btn svg");
  var canvas = document.createElement("canvas");
  var ctx = canvas.getContext && canvas.getContext("2d");
  if (!svg || !ctx) { root.classList.remove("intro"); return; }
  root.classList.add("intro-on");            // tells the fallback timer in index.html that the opening has started

  /* ── the words ── each rule is what becomes of the line of talk next to it; the first row is the outermost */
  var RULES = [
    ["THE MODEL PROPOSES", "trust me, it's right"],
    ["YOU DECIDE", "nobody checked this"],
    ["APPROVED FIRST", "already sent it"],
    ["RECORDED ALWAYS", "no record of that"],
    ["TRACEABLE AFTER", "source unknown"]
  ];
  var TALK = ["probably true", "deleting the old files", "it looked fine to me", "sending it to everyone", "i made that up",
    "sounds about right", "skipping the check", "no idea where that came from", "sure, go ahead", "that was not in the plan",
    "ignore the warning", "it worked last time"];

  /* ── the score, in seconds ── */
  var T = {
    gust: [0.5, 1.15],           // the storm comes in from the right
    light: [1.3, 1.65],          // the cursor becomes the light
    part: [1.4, 2.35],           // the storm lifts and parts around it
    past: [1.5, 2.3],            // what does not stay blows past
    turn: [1.25, 2.55],          // the view swings round to face the arc
    land: 1.65, landFor: 0.85,   // the rows settle on the arc
    fold: [3.2, 3.85],           // and close into one line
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

  var LITE = false, quality = 1;                          // LITE: fewer lines, for a screen that cannot keep up
  var W, H, dpr, big, home, wide, row, lanes = [], sheets = [];
  var FONT = "'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";

  function size() {
    W = window.innerWidth; H = window.innerHeight;
    var want = Math.min(window.devicePixelRatio || 1, 2) * quality;
    dpr = Math.min(want, Math.sqrt(9e6 / (W * H)));       // a very large screen gets a slightly softer storm
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var r = svg.getBoundingClientRect(), s = r.width / 120;
    home = { s: s, x: r.left + 60 * s, y: r.top + 70 * s };
    var chord = Math.min(W * 0.8, H * 1.02, 940);
    big = { s: chord / 100, x: W / 2, y: H * 0.5 + chord * 0.13 };
    wide = Math.max(big.s, W / 165, H / 125);             // the storm fills any screen
    // the rows' type: a readable size on a phone as well
    row = { e: Math.max(2, 9.6 / big.s) };
    row.gap = row.e * 1.5;
    write();
    if (!LITE) print();                                    // the lighter storm keeps the letters it has
  }

  /* ── the lines of the storm: the first five stay and become the rules ── */
  var FAR = 0, MIDDLE = 1, NEAR = 2;
  var ADV = 0.6 * 1.2, LEFT = 205, RIGHT = 130;           // advance of a letter in ems; reach of a line each way
  function talk(first, n, seed) {
    var s = first, next = first;
    for (var i = 1; ; i++) {                              // whole phrases only, and a gap where the line comes round again
      if (seed % 3) next = TALK[Math.floor(rnd(seed + i * 3.7) * TALK.length)];
      if (s.length + next.length + 8 > n) break;
      s += "    " + next;
    }
    while (s.length < n) s += " ";
    return s;
  }
  function lane(kind, i, y, z, e, v, first) {
    var n = Math.ceil((LEFT + RIGHT) / (e * ADV));
    return { kind: kind, row: -1, n: n, mid: n * LEFT / (LEFT + RIGHT), talk: talk(first, n, i * 3 + 1), e: e, y: y, z: z, v: v,
      late: rnd(i + 83) * 0.25, seed: 400 + i * 37 };
  }
  function write() {
    lanes = [];
    var i, n;
    for (i = 0; i < RULES.length; i++) {
      var rule = RULES[i][0], e = 3.5 + 0.7 * rnd(i + 3);
      n = Math.ceil((LEFT + RIGHT) / (e * ADV));
      var a0 = Math.floor((n - rule.length) / 2), line = rule, k = i;
      while (line.length < n * 2) { line = RULES[(k + 2) % 5][0] + "  \u00b7  " + line + "  \u00b7  " + RULES[(k + 3) % 5][0]; k += 1; }
      lanes.push({ kind: MIDDLE, row: i, n: n, mid: a0 + (rule.length - 1) / 2, own: [a0, a0 + rule.length],
        rule: line.substr(middle(line, rule) - a0, n), talk: talk(RULES[i][1], n, i * 3), e: e,
        y: [45, 33, 21, 9, -13][i], z: [16, 2, 12, -4, 8][i], v: 17 + 3 * rnd(i + 19), late: (4 - i) * 0.035, seed: i * 31 });
    }
    // others at the same distance, a crowd far off, and a few that rush by close to the eye
    [[58, 10], [-36, 2], [-50, 14]].forEach(function (a, j) { lanes.push(lane(MIDDLE, j + 5, a[0], a[1], 3.4 + 0.5 * j, 18, TALK[j])); });
    var crowd = LITE ? 4 : 8;
    for (i = 0; i < crowd; i++) lanes.push(lane(FAR, i + 11, mix(84, -80, (i + 0.5) / crowd), 74 + 44 * rnd(i + 43), 3.1, 15 + 3 * rnd(i + 23), TALK[(i + 3) % TALK.length]));
    [[17, -50], [-16, -58]].forEach(function (a, j) { if (!LITE) lanes.push(lane(NEAR, j + 31, a[0], a[1], 5.6, 19 + 2 * j, TALK[(j * 5 + 1) % TALK.length])); });
    lanes.sort(function (a, b) { return b.z - a.z; });    // far ones first
  }
  // where the copy of the rule nearest the middle of the line starts
  function middle(line, rule) {
    var best = 0, p = -1;
    while ((p = line.indexOf(rule, p + 1)) >= 0) if (Math.abs(p + rule.length / 2 - line.length / 2) < Math.abs(best + rule.length / 2 - line.length / 2)) best = p;
    return best;
  }

  /* ── the type: every letter is set once, in two colours, at two sizes and once out of focus, then only placed ── */
  var LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>'.,\u00b7", SCRAMBLE = 26, SCRAMBLES = 45;
  var index = {};
  for (var g = 0; g < LETTERS.length; g++) index[LETTERS[g]] = g;
  // out of focus: the sheet laid over itself many times, faintly, all over a small disc
  function blur(from, radius) {
    var c = document.createElement("canvas"), x = c.getContext("2d"), spots = [], i, n = 40;
    c.width = from.width; c.height = from.height;
    for (i = 0; i < n; i++) spots.push([Math.sqrt((i + 0.5) / n) * radius, i * 2.39996]);
    x.globalCompositeOperation = "lighter"; x.globalAlpha = 1 / n;
    spots.forEach(function (p) { x.drawImage(from, Math.cos(p[1]) * p[0], Math.sin(p[1]) * p[0]); });
    return c;
  }
  function print() {
    sheets = [row.e * big.s * dpr, 30 * dpr, 44].map(function (px, k) {
      var soft = k === 2;
      var cw = Math.ceil(px * (soft ? 0.95 : 0.66)) + 2, ch = Math.ceil(px * (soft ? 1.32 : 1.1)) + 2, c = document.createElement("canvas");
      c.width = cw * LETTERS.length; c.height = ch * 2;
      var x = c.getContext("2d");
      x.font = (k ? 300 : 400) + " " + px + "px " + FONT; x.textAlign = "center"; x.textBaseline = "alphabetic";
      for (var r = 0; r < 2; r++) {
        x.fillStyle = "rgb(" + (r ? LIME : GHOST) + ")";
        for (var i = 0; i < LETTERS.length; i++) x.fillText(LETTERS[i], (i + 0.5) * cw, ch * (r + 0.5) + px * 0.29);
      }
      return { c: soft ? blur(c, px * 0.12) : c, px: px, cw: cw, ch: ch };
    });
  }

  /* ── the camera: in the storm, then facing the arc, then at the logo's own place and size ── */
  function camera(t) {
    var k = glide(span(t, T.pull[0], T.pull[1])), f = smooth(span(t, T.turn[0], T.turn[1]));
    var s0 = mix(wide, big.s, f);
    var s = Math.pow(mix(Math.sqrt(s0), Math.sqrt(home.s), k), 2);   // between a zoom and a plain shrink
    var m = big.s === home.s ? k : (s0 - s) / (s0 - home.s);
    var y = mix(H * 0.5, big.y, smooth(span(t, 1.5, 2.6)));   // the cursor starts in the very middle of the screen
    return { s: s, x: mix(big.x, home.x, m), y: mix(y, home.y, m), yaw: 0.62 * (1 - f) + 0.05 * Math.sin(t * 1.3) * (1 - f), roll: -0.085 * (1 - f) };
  }

  // the path a current takes around a round shelter of radius a, coming in at height y; the whole line goes over or under
  function around(y, x, a, up) {
    if (a < 0.01) return y;
    var h = y * up;
    h = mix(h, (h + Math.sqrt(h * h + 9)) / 2, clamp(a / 10));
    var q = (h + Math.sqrt(h * h + 4 * a * a)) / 2;
    for (var i = 0; i < 4; i++) q = h + a * a * q / (x * x + q * q);
    return up * q;
  }

  var DEPTH = 150, px = new Float32Array(400), py = new Float32Array(400), pz = new Float32Array(400);
  function drawWords(t, cam, veil) {
    var gone = 1 - smooth(span(t, 3.6, 3.95));            // the closed rows hand over to the solid line
    if (gone <= 0 || t < T.gust[0]) return;
    var storm = 1 - smooth(span(t, 1.4, 2.45)), a = ARC.r * smooth(span(t, T.part[0], T.part[1]));
    var fold = smooth(span(t, T.fold[0], T.fold[1]));
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
    for (var l = 0; l < lanes.length; l++) {
      var L = lanes[l], stays = L.row >= 0;
      var k = stays ? inout((t - T.land - L.late) / T.landFor) : 0;
      var e = stays ? mix(L.e, row.e, k) : L.e, adv = e * ADV;
      // how many letters the line still has to run; a line that stays runs out exactly in its place
      var left = T.land + T.landFor + L.late - t, brake = 1.1;
      var run = stays ? (left <= 0 ? 0 : left < brake ? L.v * left * left / (2 * brake) : L.v * (left - brake / 2)) : L.v * (4 - t);
      var whole = Math.floor(run), part = run - whole;
      var r = ARC.r + (stays ? (2 - L.row) * row.gap * (1 - fold) : 0);
      var front = mix(150, -260, span(t, T.gust[0] + L.late, T.gust[1] + L.late));
      var tail = stays ? 999 : mix(170, -260, inout(span(t, T.past[0] + L.late, T.past[1] + L.late)));
      var i, x, y, z, n = L.n, side = L.y + ARC.cy < 0 ? -1 : 1;
      for (i = 0; i < n; i++) {
        var s = (i - L.mid + part) * adv;
        x = s;
        // one wind for all of them, a little later the lower the line
        y = L.y + storm * (6 * Math.sin(s * 0.027 + t * 2.4 + L.y * 0.022) + 2.6 * Math.sin(s * 0.061 + t * 3.7 + L.y * 0.05 + L.z * 0.02));
        z = L.z + storm * 5 * Math.sin(s * 0.02 + t * 1.4 + L.y * 0.02);
        y = around(y + ARC.cy, s, a, side) - ARC.cy;
        if (k > 0) {
          var th = Math.max(-1.5, Math.min(1.5, s / r));
          x = mix(x, Math.sin(th) * r, k); y = mix(y, Math.cos(th) * r - ARC.cy, k); z *= 1 - k;
        }
        px[i] = x; py[i] = y; pz[i] = z;
      }
      for (i = 0; i < n; i++) {
        x = px[i]; y = py[i]; z = pz[i];
        var x1 = x * cy + z * sy, z1 = z * cy - x * sy;
        if (z1 < -DEPTH * 0.8) continue;
        var p = DEPTH / (DEPTH + z1);
        // sharpest in the middle distance: far off the words sink into the dark, close by they are a passing blur
        var light = L.kind === NEAR ? 0.24 * clamp((p - 1) / 0.45) * (1 - smooth((p - 1.7) / 0.7)) : L.kind === FAR ? 0.42 * clamp((p - 0.42) / 0.26) :
          p < 1 ? mix(0.05, 0.85, clamp((p - 0.45) / 0.5)) : mix(0.85, 0.12, clamp((p - 1) / 0.8));
        light *= smooth((x - front) / 40) * (stays ? 1 : 1 - smooth((x - tail) / 50));
        var ch = (((i - whole) % n) + n) % n, sign, hot = 0;
        if (stays) {
          var spot = Math.abs((i - L.mid) * adv / r) / ARC.half;                  // 0 at the top of the arc, 1 at its feet
          var own = i >= L.own[0] && i < L.own[1];
          var set = T.land + 0.42 + L.late + 0.38 * Math.min(spot, 1.2) + 0.2 * rnd(i + L.seed);
          var foot = mix(1, 1 - smooth((spot - 0.95) / 0.05), smooth(k * 1.6));   // nothing beyond the feet of the arc
          light = mix(light, mix(own ? 0.96 : 0.4, 0.8, fold), k) * foot;
          if (t >= set) sign = L.rule[ch];
          else if (t > set - 0.26) {
            // put right: it flickers in lime, as the tagline does, and settles
            sign = L.rule[ch] === " " ? " " : LETTERS[SCRAMBLE + Math.floor(rnd(i * 7 + L.seed + Math.floor(t * 21) * 13) * SCRAMBLES)];
            hot = 1; light = Math.max(light, 0.6 * k * foot);
          } else sign = L.talk[ch];
        } else sign = L.talk[ch];
        light *= gone;
        if (sign === " " || light < 0.03) continue;
        var X = x1 * p * cam.s, Y = -y * p * cam.s;
        var sx = cam.x + X * cr - Y * sr, sY = cam.y + X * sr + Y * cr, f = e * p * cam.s * dpr;
        if (sx < -60 * p || sx > W + 60 * p || sY < -60 * p || sY > H + 60 * p) continue;
        // the letter leans with its line and is seen at the line's angle
        var b = i ? i - 1 : i, c = i < n - 1 ? i + 1 : i, dx = px[c] - px[b], dy = py[c] - py[b], d = Math.sqrt(dx * dx + dy * dy) || 1;
        dx /= d; dy /= d;
        var sheet = L.kind === NEAR ? sheets[2] : f <= sheets[0].px * 1.12 ? sheets[0] : sheets[1];
        f /= sheet.px;
        var ax = dx * cy, ay = -dy, bx = dy * cy, by = dx, thin = 1 - 0.86 * fold;
        ctx.setTransform((ax * cr - ay * sr) * f, (ax * sr + ay * cr) * f, (bx * cr - by * sr) * f * thin, (bx * sr + by * cr) * f * thin, sx * dpr, sY * dpr);
        ctx.globalAlpha = light * veil;
        ctx.drawImage(sheet.c, index[sign] * sheet.cw, hot * sheet.ch, sheet.cw, sheet.ch, -sheet.cw / 2, -sheet.ch / 2 - 0.06 * sheet.px, sheet.cw, sheet.ch);
      }
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function unit() { return clamp(Math.min(W, H) / 900 + 0.35); }

  /* ── the cursor, which becomes the light: one stroke with round ends, long and then no length at all ── */
  function drawLight(t, cam) {
    var on = t < 0.1 ? 0 : t < 0.32 ? 1 : t < 0.46 ? 0 : 1;        // it blinks once
    if (!on) return;
    var u = unit(), k = inout(span(t, T.light[0], T.light[1]));
    var set = span(t, 3.4, 4.35);
    var R = mix(mix(1.7, 3.2, k) * u, DOT * home.s, smooth(set * 1.4));
    R *= 1 + 0.5 * Math.sin(span(t, T.light[1] - 0.12, T.light[1] + 0.4) * Math.PI) + 0.12 * Math.sin(set * Math.PI);
    var tall = 17 * u * (1 - k);
    ctx.strokeStyle = "rgb(" + LIME + ")"; ctx.fillStyle = ctx.strokeStyle;
    if (tall > 0.3) {
      ctx.lineCap = "round"; ctx.lineWidth = R * 2;
      ctx.beginPath(); ctx.moveTo(cam.x, cam.y - tall); ctx.lineTo(cam.x, cam.y + tall); ctx.stroke();
    } else { ctx.beginPath(); ctx.arc(cam.x, cam.y, R, 0, 6.2832); ctx.fill(); }
  }

  function drawArc(t, cam) {
    var a = smooth(span(t, 3.5, 3.95));
    if (a <= 0) return;
    ctx.strokeStyle = "rgba(" + SILVER + "," + a.toFixed(3) + ")";
    ctx.lineWidth = mix(1.4, LINE * home.s, smooth(span(t, 3.5, 4.4)));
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
    // while it is still dark, the storm is drawn unseen, to find out whether this screen can keep up with it
    if (quality === 1 && seen < 9) drawWords(1.25, camera(1.25), 0.0015);
    drawWords(t, cam, 1);
    drawArc(t, cam);
    drawLight(t, cam);
    drawPage(t);
  }

  /* ── the clock ── */
  var clock = 0, last = 0, done = false, slow = 0, seen = 0, held = 0;
  function tick(now) {
    if (done) return;
    // coming from another page of the site, the fade between the two finishes first ("vt" is on while it runs)
    if (root.classList.contains("vt") && now - (held = held || now) < 1000) { window.requestAnimationFrame(tick); return; }
    if (last) {
      var dt = now - last;
      // a screen that cannot keep up gets fewer lines and pixels, decided while the picture is still dark
      // (an even 30 a second is fine: that is a phone saving its battery)
      if (quality === 1 && seen < 9 && ++seen > 2 && dt > 40 && (slow += dt > 250 ? 4 : dt > 120 ? 2 : 1) > 3) {
        quality = 0.7; LITE = true; size();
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
  size();
  // the mono face may still be on its way: set the type again once it is here (the first half second is dark)
  var faces = ["300 20px 'IBM Plex Mono'", "400 20px 'IBM Plex Mono'"], fonts = document.fonts;
  if (fonts && fonts.load && !faces.every(function (f) { return fonts.check(f); })) {
    Promise.all(faces.map(function (f) { return fonts.load(f); })).then(function () { if (!done) print(); }, function () {});
  }
  window.addEventListener("resize", size);
  window.requestAnimationFrame(tick);
})();
