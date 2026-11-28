/* AZYL.ai — shared behaviour for every page. No dependencies. The home page adds home.js. */
(function () {
  "use strict";

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var CROSS = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>';
  // a plain left click, as opposed to "open in a new tab" and friends
  var plain = function (e) { return !e.defaultPrevented && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey); };

  // visitors redirected from azyl.si (Cloudflare adds ?via=si) see the .si wordmark for the session
  (function () {
    var params = new URLSearchParams(location.search);
    var si = params.get("via") === "si";
    try {
      if (si) sessionStorage.setItem("azyl-tld", "si");
      else si = sessionStorage.getItem("azyl-tld") === "si";
    } catch (e) {}

    if (params.has("via")) {
      params.delete("via");
      var q = params.toString();
      history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
    }
    if (!si) return;

    $$("[data-tld]").forEach(function (el) { el.textContent = ".si"; });
    $$('[aria-label*="AZYL.ai"]').forEach(function (el) { el.setAttribute("aria-label", el.getAttribute("aria-label").replace("AZYL.ai", "AZYL.si")); });
    document.title = document.title.replace("AZYL.ai", "AZYL.si");
  })();

  // top bar: frosts once you scroll, shows how far you've read; tilted screenshots flatten as they arrive
  (function () {
    var bar = $(".topbar");
    var tilted = $$(".tilt > *");
    var ticking = false;
    function update() {
      ticking = false;
      var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar) {
        bar.classList.toggle("scrolled", y > 8);
        bar.style.setProperty("--p", max > 0 ? Math.min(1, y / max).toFixed(4) : "0");
      }
      if (!reduced) tilted.forEach(function (el) {
        var top = el.parentNode.getBoundingClientRect().top;
        var t = Math.max(0, Math.min(1, (top - window.innerHeight * 0.18) / (window.innerHeight * 0.62)));
        el.style.setProperty("--t", t.toFixed(3));
      });
    }
    function request() { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } }
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    update();
  })();

  // the Products menu opens on hover and focus (CSS); Escape puts it away
  $$(".has-menu").forEach(function (item) {
    item.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var link = $(".nav-link", item);
      if (link) link.focus();
      item.classList.add("dismissed");
    });
    item.addEventListener("pointerleave", function () { item.classList.remove("dismissed"); });
    item.addEventListener("focusout", function (e) { if (!item.contains(e.relatedTarget)) item.classList.remove("dismissed"); });
  });

  /* ── phone menu, built from the top bar's own links ── */
  var sheet = null;
  (function () {
    var burger = $(".burger"), nav = $(".nav"), brand = $(".topbar .brand");
    if (!burger || !nav) return;

    sheet = document.createElement("dialog");
    sheet.className = "sheet";
    sheet.id = "menu";
    sheet.setAttribute("aria-label", "Menu");
    sheet.innerHTML = '<div class="sheet-head"><button type="button" class="close" aria-label="Close menu" data-close>' + CROSS + "</button></div>" +
      '<p class="label">Projects</p><ul class="sheet-products"></ul><ul class="sheet-main"></ul>';
    $(".sheet-head", sheet).insertBefore(brand.cloneNode(true), $(".close", sheet));

    function add(list, link) {
      var li = document.createElement("li");
      li.appendChild(link.cloneNode(true));
      list.appendChild(li);
    }
    $$(".menu a", nav).forEach(function (a) { add($(".sheet-products", sheet), a); });
    $$(":scope > ul > li:not(.has-menu) > a", nav).forEach(function (a) { add($(".sheet-main", sheet), a); });

    var cta = $(".nav-contact").cloneNode(true);
    cta.className = "btn primary";
    cta.textContent = "Get in touch";
    sheet.appendChild(cta);
    document.body.appendChild(sheet);

    burger.addEventListener("click", function () {
      sheet.showModal();
      burger.setAttribute("aria-expanded", "true");
    });
    sheet.addEventListener("close", function () { burger.setAttribute("aria-expanded", "false"); });
    sheet.addEventListener("click", function (e) {
      if (e.target === sheet || e.target.closest("[data-close], a")) sheet.close();
    });
  })();

  /* ── side panels (founder, contact): close on ×, Escape or a click on the backdrop ── */
  function openPanel(d) {
    if (d.open) { d.classList.remove("closing"); return; }
    d.classList.toggle("stacked", !!$("dialog.profile[open]"));
    d.classList.remove("closing");
    d.showModal();
  }
  function closePanel(d) {
    if (!d.open || d.classList.contains("closing")) return;
    if (reduced) { d.close(); return; }
    d.classList.add("closing");
    // the end of the slide closes it; this makes sure, should a busy browser never report that end
    setTimeout(function () { if (d.open && d.classList.contains("closing")) d.close(); }, 700);
  }
  function wirePanel(d) {
    var pressedBackdrop = false;
    d.addEventListener("pointerdown", function (e) { pressedBackdrop = e.target === d; });
    d.addEventListener("click", function (e) {
      if (e.target.closest("[data-close]") || (e.target === d && pressedBackdrop)) closePanel(d);
    });
    d.addEventListener("cancel", function (e) { e.preventDefault(); closePanel(d); });
    d.addEventListener("animationend", function (e) { if (e.target === d && e.animationName === "panelOut") d.close(); });
    // Chrome may close on a second Escape without waiting for the slide-out; clear it either way
    d.addEventListener("close", function () { d.classList.remove("closing"); });
  }
  $$("dialog.profile").forEach(wirePanel);

  /* ── contact panel ── */
  // Messages are only sent from the real site; every other address is a preview.
  var LIVE = /(^|\.)azyl\.(ai|si)$/i.test(location.hostname);
  var TOPICS = ["Fractional Chief AI Officer", "Board advisory", "Speaking", "AZYL.agents", "AZYL.memory", "AZYL.inference", "Something else"];

  var contact = (function () {
    var d = document.createElement("dialog");
    d.className = "profile";
    d.id = "contact";
    d.setAttribute("aria-labelledby", "contact-title");
    d.innerHTML =
      '<div class="profile-inner">' +
        '<div class="profile-head"><span class="label">Contact</span><button type="button" class="profile-close" aria-label="Close" data-close>' +
          '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>' +
        "</button></div>" +
        '<h2 class="profile-name" id="contact-title">Start a conversation</h2>' +
        '<p class="contact-intro">A few lines on your organization and what you’re working through is plenty. Messages go directly to Wally.</p>' +
        (LIVE ? "" : '<p class="preview-note">This is a preview copy of the site, so the form doesn’t send anything.</p>') +
        // submissions go to Formspree, which forwards them to wally@azyl.ai
        '<form class="contact-form" action="https://formspree.io/f/xnpjjzba" method="POST">' +
          '<input type="hidden" name="_subject" value="New inquiry via azyl.ai"/>' +
          '<input type="text" name="_gotcha" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true"/>' +
          '<div class="field-row">' +
            '<div class="field"><label class="label" for="c-name">Name</label><input id="c-name" name="name" type="text" autocomplete="name" required/></div>' +
            '<div class="field"><label class="label" for="c-email">Email</label><input id="c-email" name="email" type="email" autocomplete="email" required/></div>' +
          "</div>" +
          '<div class="field"><label class="label" for="c-org">Organization <span class="opt">optional</span></label><input id="c-org" name="organization" type="text" autocomplete="organization"/></div>' +
          '<div class="field"><label class="label" for="c-topic">Interested in</label><select id="c-topic" name="interest">' +
            TOPICS.map(function (t) { return "<option>" + t + "</option>"; }).join("") +
          "</select></div>" +
          '<div class="field"><label class="label" for="c-msg">Message</label><textarea id="c-msg" name="message" rows="6" required></textarea></div>' +
          '<div class="contact-actions"><button type="submit" class="profile-action primary">Send message</button>' +
            '<span class="contact-alt">or email <a href="mailto:wally@azyl.ai">wally@azyl.ai</a></span></div>' +
          '<p class="contact-status" role="status" aria-live="polite"></p>' +
        "</form>" +
        '<div class="contact-done" hidden><p class="profile-quote">Thank you. Your message is <em>on its way.</em></p>' +
          '<p class="contact-intro">' + (LIVE ? "Wally will be in touch at the email address you provided." : "Preview only: nothing was actually sent.") + "</p></div>" +
      "</div>";
    document.body.appendChild(d);
    wirePanel(d);

    var form = $("form", d), done = $(".contact-done", d), status = $(".contact-status", d), btn = $("button[type=submit]", d);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      btn.disabled = true;
      status.className = "contact-status";
      status.textContent = "Sending…";

      var send = LIVE
        ? fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
            .then(function (r) { if (!r.ok) throw new Error(r.status); })
        : new Promise(function (resolve) { setTimeout(resolve, 500); });

      send.then(function () {
        form.reset();
        form.hidden = true;
        done.hidden = false;
      }).catch(function () {
        status.className = "contact-status error";
        status.innerHTML = 'That didn’t go through. Please try again, or email <a href="mailto:wally@azyl.ai">wally@azyl.ai</a>.';
      }).then(function () {
        btn.disabled = false;
      });
    });
    return d;
  })();

  function openContact(topic) {
    if (topic && TOPICS.indexOf(topic) !== -1) $("#c-topic", contact).value = topic;
    openPanel(contact);
  }

  // contact links keep their mailto address for visitors without JavaScript
  document.addEventListener("click", function (e) {
    if (!plain(e)) return;
    var c = e.target.closest("[data-contact]");
    if (c) { e.preventDefault(); openContact(c.getAttribute("data-topic")); return; }
    var o = e.target.closest("[data-open]");
    if (!o) return;
    var d = document.getElementById(o.getAttribute("data-open"));
    if (d) { e.preventDefault(); openPanel(d); }
  });

  // azyl.ai/#founder and azyl.ai/#contact open straight to their panel
  function fromHash() {
    if (location.hash === "#contact") openContact();
    else if (location.hash === "#founder" && $("#profile")) openPanel($("#profile"));
  }
  fromHash();
  window.addEventListener("hashchange", fromHash);

  // taglines trade places with a soft blur
  $$("[data-taglines]").forEach(function (el) {
    var lines = JSON.parse(el.getAttribute("data-taglines"));
    var line = $(".tagline-line", el);
    var i = 0;
    if (reduced || lines.length < 2) return;
    function next() {
      line.classList.add("out");
      setTimeout(function () {
        i = (i + 1) % lines.length;
        line.textContent = lines[i];
        line.classList.add("pre");
        line.classList.remove("out");
        void line.offsetWidth; // settle the starting position before easing in
        line.classList.remove("pre");
        setTimeout(next, 4600);
      }, 620);
    }
    setTimeout(next, 4200);
  });

  // sections ease in as they scroll into view
  (function () {
    var items = $$(".reveal");
    if (!("IntersectionObserver" in window)) { items.forEach(function (s) { s.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -6% 0px" });
    items.forEach(function (s) { io.observe(s); });
  })();

  // the ripples rest while the hero is out of sight
  if ("IntersectionObserver" in window) $$(".hero").forEach(function (hero) {
    new IntersectionObserver(function (entries) { hero.classList.toggle("still", !entries[0].isIntersecting); }).observe(hero);
  });

  // a soft light follows the pointer across cards
  $$(".glow").forEach(function (card) {
    card.addEventListener("pointermove", function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", (e.clientX - r.left) + "px");
      card.style.setProperty("--my", (e.clientY - r.top) + "px");
    });
  });

  // tabbed screenshots (all shown, stacked, without JavaScript)
  $$("[data-tabs]").forEach(function (gallery) {
    var list = $('[role="tablist"]', gallery);
    var tabs = $$('[role="tab"]', gallery);
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute("aria-controls")); });
    function select(i, focus) {
      tabs.forEach(function (t, j) {
        t.setAttribute("aria-selected", String(j === i));
        t.tabIndex = j === i ? 0 : -1;
        panels[j].hidden = j !== i;
      });
      list.scrollLeft = tabs[i].offsetLeft - (list.clientWidth - tabs[i].offsetWidth) / 2;
      if (focus) tabs[i].focus({ preventScroll: true });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { select(i); });
      t.addEventListener("keydown", function (e) {
        var n = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
        if (n === undefined) return;
        e.preventDefault();
        select(n, true);
      });
    });
    select(0);
  });

  /* ── screenshots enlarge on the page ── */
  (function () {
    if (!$("a[data-zoom]")) return;
    var box = document.createElement("dialog");
    box.className = "lightbox";
    box.setAttribute("aria-label", "Screenshot");
    box.innerHTML = '<div class="lb-bar"><button type="button" class="btn secondary" data-size>Zoom in</button>' +
      '<button type="button" class="close" aria-label="Close" data-close>' + CROSS + "</button></div>" +
      '<div class="lb-stage"><img alt=""/></div><p class="lb-caption"></p>';
    document.body.appendChild(box);
    var img = $("img", box), stage = $(".lb-stage", box), size = $("[data-size]", box), caption = $(".lb-caption", box);
    var focus = [0.5, 0.35];

    function zoomed() { return box.classList.contains("zoomed"); }
    // `at` is the point of the picture, as fractions, to bring to the middle
    function zoom(on, at) {
      if (on === zoomed()) return;
      if (on) {
        var natural = img.naturalWidth || 2880;
        // the screenshots are twice the size they were taken at: half of that reads like the real screen
        var width = Math.min(natural, Math.max(natural / 2, img.getBoundingClientRect().width * 1.6));
        box.classList.add("zoomed");
        img.style.width = width + "px";
        stage.scrollLeft = at[0] * width - stage.clientWidth / 2;
        stage.scrollTop = at[1] * img.getBoundingClientRect().height - stage.clientHeight / 2;
      } else {
        box.classList.remove("zoomed");
        img.style.width = "";
      }
      size.textContent = on ? "Fit to screen" : "Zoom in";
    }

    function open(link) {
      var source = $("img", link), figure = link.closest("figure");
      focus = (link.getAttribute("data-focus") || "0.5,0.35").split(",").map(Number);
      caption.textContent = figure ? $$("figcaption span", figure).map(function (s) { return s.textContent; }).join(" · ") : "";
      zoom(false);
      img.alt = source ? source.alt : "";
      // on a phone a fitted desktop screenshot is unreadable, so start up close
      img.onload = function () { if (window.matchMedia("(max-width: 700px)").matches) zoom(true, focus); };
      img.src = link.getAttribute("href");
      box.showModal();
    }

    document.addEventListener("click", function (e) {
      var link = e.target.closest("a[data-zoom]");
      if (link && plain(e)) { e.preventDefault(); open(link); }
    });
    img.addEventListener("click", function (e) {
      var r = img.getBoundingClientRect();
      zoom(!zoomed(), [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]);
    });
    size.addEventListener("click", function () { zoom(!zoomed(), focus); });
    box.addEventListener("click", function (e) {
      if (e.target.closest("[data-close]") || (e.target === stage && !zoomed())) box.close();
    });
    box.addEventListener("close", function () { img.onload = null; img.removeAttribute("src"); });
  })();

  /* ── page transitions ── */
  // only carry the harbor mark across if it is on screen when you leave
  window.addEventListener("pageswap", function (e) {
    var mark = $(".hero .mark");
    if (!e.viewTransition || !mark) return;
    var r = mark.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) mark.style.viewTransitionName = "none";
  });
  // coming back with the browser's Back button: no panel left hanging open
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    document.documentElement.classList.remove("vt");
    $$("dialog[open]").forEach(function (d) { d.close(); });
    var mark = $(".hero .mark");
    if (mark) mark.style.viewTransitionName = "";
  });

  window.azyl = { openPanel: openPanel };
  window.azylReady = true;
})();
