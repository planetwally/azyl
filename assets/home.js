/* The home page, as on the original azyl.ai. Loaded after azyl.js. */

// the tagline decodes in once, then stays
(function () {
  var GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>";
  var el = document.querySelector(".tagline-text");
  // the slogan itself lives in the page (the screen-reader copy); this only animates it in
  var text = document.getElementById("tagline-sr").textContent.trim();
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function rand(s) { return s[Math.floor(Math.random() * s.length)]; }
  function shuffled(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // lay out every character up front (hidden), so the line never shifts while it decodes
  function build(text) {
    el.innerHTML = "";
    var spans = [];
    for (var i = 0; i < text.length; i++) {
      var s = document.createElement("span");
      s.className = "ch";
      s.textContent = text[i];
      el.appendChild(s);
      spans.push(s);
    }
    return spans;
  }

  // letters appear in random order; each flickers through a few lime glyphs, then settles
  function decode(text) {
    var spans = build(text);
    var idx = [];
    for (var i = 0; i < text.length; i++) if (text[i] !== " ") idx.push(i);
    var order = shuffled(idx);
    var step = 1000 / order.length;
    var jobs = order.map(function (i, k) {
      return wait(k * step + Math.random() * 60).then(function () {
        var s = spans[i], n = 3 + Math.floor(Math.random() * 3), c = 0;
        s.classList.add("scr");
        return new Promise(function (done) {
          var t = setInterval(function () {
            if (c++ < n) { s.textContent = rand(GLYPHS); return; }
            clearInterval(t);
            s.textContent = text[i];
            s.classList.remove("scr");
            s.classList.add("on");
            done();
          }, 45);
        });
      });
    });
    return Promise.all(jobs);
  }

  if (reduced) {
    build(text).forEach(function (s) { s.classList.add("on"); });
    return;
  }

  // let the arc draw and the dot drop first, then the letters decode in and stay put;
  // when the opening plays, it gives the cue instead (and if it was dropped, the simple wait applies)
  var root = document.documentElement, begun;
  function begin() { if (!begun) { begun = true; decode(text); } }
  function ready() {
    begun = false;
    wait(2300).then(function check() {
      if (root.classList.contains("intro")) return wait(500).then(check);
      begin();
    });
  }
  document.addEventListener("azyl:tagline", begin);
  // the opening plays again on a page the Back button brought back: the line clears and waits for its cue
  document.addEventListener("azyl:opening", function () { build(text); ready(); });
  ready();
})();

// scrolling down the page eases the founder panel's edge in; keep going and it opens
(function () {
  var profile = document.getElementById("profile");
  var peek = document.querySelector(".peek");
  var cue = document.querySelector(".scroll-cue");
  var NEED = 260;           // wheel distance (px) from first nudge to open
  var pull = 0, idle, quietUntil = 0, touchY = null;

  // any panel, menu or enlarged picture that is open keeps the gesture quiet
  function anyOpen() { return !!document.querySelector("dialog[open]"); }
  function show(p) {
    pull = Math.max(0, Math.min(p, 1));
    peek.style.transform = "translateX(" + (100 - pull * 100) + "%)";
    cue.classList.toggle("lit", pull > 0);
  }
  function advance(px) {
    if (anyOpen() || Date.now() < quietUntil) return;
    clearTimeout(idle);
    show(pull + px / NEED);
    if (pull >= 1) { show(0); window.azyl.openPanel(profile); return; }
    idle = setTimeout(function () { show(0); }, 450);
  }

  // a trackpad's momentum outlasts the close; don't let it reopen the panel
  document.addEventListener("close", function () { quietUntil = Date.now() + 900; }, true);

  window.addEventListener("wheel", function (e) {
    advance(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);
  }, { passive: true });

  window.addEventListener("keydown", function (e) {
    if (e.target.closest("button, a")) return;
    if (e.key === "ArrowDown") advance(NEED / 2);
    else if (e.key === "PageDown" || e.key === " ") advance(NEED);
  });

  window.addEventListener("touchstart", function (e) {
    touchY = anyOpen() ? null : e.touches[0].clientY;
  }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    if (touchY !== null) show((touchY - e.touches[0].clientY) / 140);
  }, { passive: true });
  window.addEventListener("touchend", function () {
    if (touchY === null) return;
    touchY = null;
    if (pull >= 0.6) window.azyl.openPanel(profile);
    show(0);
  });
})();
