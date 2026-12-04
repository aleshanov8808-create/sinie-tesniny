(function () {
  "use strict";

  var C = window.TesninyCalendar;
  if (!C) return;

  var MONTHS = [
    "январь", "февраль", "март", "апрель", "май", "июнь",
    "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"
  ];

  var view = { year: 2026, month: 11 };
  var checkIn = null;
  var checkOut = null;
  var hoverDay = null;

  var grid = document.querySelector("[data-cal-grid]");
  var title = document.querySelector("[data-cal-title]");
  var errorEl = document.querySelector("[data-cal-error]");
  var readout = document.querySelector("[data-dates-readout]");
  var linesEl = document.querySelector("[data-quote-lines]");
  var totalEl = document.querySelector("[data-quote-total]");
  var form = document.getElementById("demo-form");
  var confirmBox = document.querySelector("[data-confirm]");
  var confirmText = document.querySelector("[data-confirm-text]");

  var todayISO = C.toISO(new Date());

  function extras() {
    var breakfast = document.querySelector('[data-extra="breakfast"]');
    var transfer = document.querySelector('[data-extra="transfer"]');
    var hours = document.querySelector('[data-extra="extraBathHours"]');
    return {
      breakfast: !!(breakfast && breakfast.checked),
      transfer: !!(transfer && transfer.checked),
      extraBathHours: hours ? Number(hours.value || 0) : 0
    };
  }

  function formatHuman(iso) {
    var d = C.parseISO(iso);
    return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }

  function setError(msg) {
    if (errorEl) errorEl.textContent = msg || "";
  }

  function renderQuote() {
    if (!checkIn || !checkOut) {
      if (linesEl) linesEl.innerHTML = "";
      if (totalEl) totalEl.textContent = "— ₽";
      if (readout) {
        readout.textContent = checkIn
          ? "Заезд " + formatHuman(checkIn) + ". Теперь отметьте день выезда."
          : "Отметьте день заезда, затем день выезда. Минимум две ночи.";
      }
      return;
    }
    var q = C.quote(checkIn, checkOut, extras());
    if (readout) {
      readout.textContent = "Заезд " + formatHuman(checkIn) + " — выезд " + formatHuman(checkOut) + ", " + q.nightCount + " " + nightsWord(q.nightCount) + ".";
    }
    if (!q.ok) {
      if (linesEl) linesEl.innerHTML = "";
      if (totalEl) totalEl.textContent = "— ₽";
      return;
    }
    if (linesEl) {
      linesEl.innerHTML = q.lines.map(function (line) {
        var kind = line.kind === "holiday" ? "праздничная ночь" : line.kind === "weekend" ? "пятница или суббота" : "будни";
        return "<li><span>" + formatHuman(line.date) + ", " + kind + "</span><span>" + C.formatMoney(line.amount) + "</span></li>";
      }).concat(q.extras.map(function (line) {
        return "<li><span>" + line.label + "</span><span>" + C.formatMoney(line.amount) + "</span></li>";
      })).join("");
    }
    if (totalEl) totalEl.textContent = C.formatMoney(q.total);
  }

  function nightsWord(n) {
    var n10 = n % 10;
    var n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return "ночь";
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return "ночи";
    return "ночей";
  }

  function inPreviewRange(iso) {
    if (!checkIn || checkOut || !hoverDay) return false;
    var a = checkIn;
    var b = hoverDay;
    if (C.compareISO(b, a) <= 0) return false;
    return C.compareISO(iso, a) >= 0 && C.compareISO(iso, b) <= 0;
  }

  function renderCalendar() {
    if (!grid || !title) return;
    title.textContent = MONTHS[view.month] + " " + view.year;
    grid.innerHTML = "";
    var first = new Date(view.year, view.month, 1);
    var startPad = (first.getDay() + 6) % 7;
    var daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
    var i;
    for (i = 0; i < startPad; i += 1) {
      var pad = document.createElement("button");
      pad.type = "button";
      pad.className = "day day--mute";
      pad.disabled = true;
      pad.tabIndex = -1;
      grid.appendChild(pad);
    }
    for (i = 1; i <= daysInMonth; i += 1) {
      var iso = C.toISO(new Date(view.year, view.month, i));
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "day";
      btn.textContent = String(i);
      btn.dataset.date = iso;
      btn.setAttribute("role", "gridcell");

      var isPast = C.compareISO(iso, todayISO) < 0;
      var booked = C.isNightBooked(iso);

      if (iso === todayISO) btn.classList.add("day--today");
      if (isPast) {
        btn.classList.add("day--past");
        btn.disabled = true;
        btn.title = "Прошедшая дата";
      } else if (booked) {
        btn.classList.add("day--booked");
        btn.title = "Занятая ночь — выбрать как ночь проживания нельзя";
        /* Checkout on a booked morning is allowed; handled in click. */
      } else {
        btn.title = "Свободно";
      }

      if (checkIn === iso) btn.classList.add("day--in");
      if (checkOut === iso) btn.classList.add("day--out");
      if (checkIn && checkOut && C.compareISO(iso, checkIn) > 0 && C.compareISO(iso, checkOut) < 0) {
        btn.classList.add("day--range");
      }
      if (inPreviewRange(iso)) btn.classList.add("day--preview");

      btn.addEventListener("click", onDayClick);
      btn.addEventListener("mouseenter", onDayHover);
      grid.appendChild(btn);
    }
  }

  function onDayHover(event) {
    hoverDay = event.currentTarget.dataset.date;
    if (checkIn && !checkOut) renderCalendar();
  }

  function onDayClick(event) {
    var iso = event.currentTarget.dataset.date;
    if (!iso) return;
    if (C.compareISO(iso, todayISO) < 0) return;

    setError("");

    if (!checkIn || (checkIn && checkOut)) {
      if (C.isNightBooked(iso)) {
        setError("В эту ночь дом уже занят, заезд в этот день недоступен.");
        return;
      }
      checkIn = iso;
      checkOut = null;
      renderCalendar();
      renderQuote();
      return;
    }

    if (iso === checkIn) {
      checkIn = null;
      checkOut = null;
      renderCalendar();
      renderQuote();
      return;
    }

    if (C.compareISO(iso, checkIn) < 0) {
      if (C.isNightBooked(iso)) {
        setError("В эту ночь дом уже занят, заезд в этот день недоступен.");
        return;
      }
      checkIn = iso;
      checkOut = null;
      renderCalendar();
      renderQuote();
      return;
    }

    var availability = C.isRangeAvailable(checkIn, iso);
    if (!availability.ok) {
      if (availability.reason === "min_nights") {
        setError("Минимум две ночи: выберите более поздний день выезда.");
      } else if (availability.reason === "booked") {
        setError("В выбранном интервале есть занятая ночь (" + formatHuman(availability.night) + "). Её нельзя включить в проживание.");
      } else {
        setError("Этот интервал выбрать нельзя.");
      }
      return;
    }
    checkOut = iso;
    hoverDay = null;
    renderCalendar();
    renderQuote();
  }

  document.querySelector("[data-cal-prev]").addEventListener("click", function () {
    view.month -= 1;
    if (view.month < 0) {
      view.month = 11;
      view.year -= 1;
    }
    renderCalendar();
  });
  document.querySelector("[data-cal-next]").addEventListener("click", function () {
    view.month += 1;
    if (view.month > 11) {
      view.month = 0;
      view.year += 1;
    }
    renderCalendar();
  });

  document.querySelectorAll("[data-extra]").forEach(function (el) {
    el.addEventListener("change", renderQuote);
  });

  if (grid) {
    grid.addEventListener("mouseleave", function () {
      hoverDay = null;
      if (checkIn && !checkOut) renderCalendar();
    });
  }

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (confirmBox) confirmBox.classList.remove("is-on");
      if (!checkIn || !checkOut) {
        setError("Сначала выберите даты заезда и выезда в календаре.");
        return;
      }
      var q = C.quote(checkIn, checkOut, extras());
      if (!q.ok) {
        setError("Этот интервал недоступен, заявку отправить нельзя.");
        return;
      }
      var name = (form.elements.name.value || "").trim();
      var guests = Number(String(form.elements.guests.value || "").replace(/\D/g, ""));
      if (!name) {
        setError("Напишите, как к вам обращаться.");
        return;
      }
      if (!guests || guests < 1 || guests > C.GUESTS_MAX) {
        setError("Укажите число гостей от 1 до 6.");
        return;
      }
      setError("");
      if (confirmText) {
        confirmText.textContent =
          name + ", на этой странице сохранена демо-заявка: заезд " +
          formatHuman(checkIn) + ", выезд " + formatHuman(checkOut) +
          ", гостей: " + guests + ", сумма " + C.formatMoney(q.total) +
          ". Письмо никуда не отправлялось, списание не создавалось. Это не бронь и не оферта.";
      }
      if (confirmBox) confirmBox.classList.add("is-on");
    });
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function shouldUseStaticBg() {
    if (prefersReducedMotion()) return true;
    try {
      if (window.matchMedia("(max-width: 700px)").matches) return true;
    } catch (e) {}
    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && (conn.saveData || /^(slow-)?2g$/.test(conn.effectiveType || ""))) return true;
    return false;
  }

  function setupVideoBg() {
    var root = document.querySelector("[data-site-bg]");
    if (!root) return;

    var staticMode = shouldUseStaticBg();
    var reduced = prefersReducedMotion();
    document.documentElement.classList.toggle("is-static-bg", staticMode);
    document.documentElement.classList.toggle("is-reduced-motion", reduced);

    var sections = Array.prototype.slice.call(document.querySelectorAll("[data-bg]"));
    var current = null;
    var fadeMs = reduced ? 0 : 1400;
    var activeSel = staticMode ? ".site-bg__still" : ".site-bg__clip";

    function sceneNode(scene) {
      return root.querySelector(activeSel + '[data-scene="' + scene + '"]');
    }

    function loadVideo(video) {
      if (!video || video.getAttribute("data-loaded") === "1") return;
      var sources = video.querySelectorAll("source[data-src]");
      var added = false;
      for (var i = 0; i < sources.length; i++) {
        if (!sources[i].getAttribute("src")) {
          sources[i].setAttribute("src", sources[i].getAttribute("data-src"));
          added = true;
        }
      }
      if (added) video.load();
      video.muted = true;
      video.setAttribute("data-loaded", "1");
    }

    function playSafe(video) {
      if (!video || staticMode) return;
      loadVideo(video);
      var play = video.play();
      if (play && typeof play.catch === "function") play.catch(function () {});
    }

    function preloadNeighbor(scene) {
      if (staticMode) return;
      var order = ["river", "ridges", "fire", "stars"];
      var i = order.indexOf(scene);
      if (i === -1) return;
      var next = order[Math.min(order.length - 1, i + 1)];
      var prev = order[Math.max(0, i - 1)];
      [next, prev].forEach(function (name) {
        var node = root.querySelector('.site-bg__clip[data-scene="' + name + '"]');
        loadVideo(node);
      });
    }

    function activate(scene) {
      if (!scene || scene === current) return;
      var prev = current;
      current = scene;
      var nextNode = sceneNode(scene);
      if (!nextNode) return;
      playSafe(nextNode);
      var clips = root.querySelectorAll(".site-bg__clip, .site-bg__still");
      for (var i = 0; i < clips.length; i++) {
        var el = clips[i];
        var on = el.matches(activeSel) && el.getAttribute("data-scene") === scene;
        el.classList.toggle("is-active", on);
      }
      if (!staticMode && prev) {
        window.setTimeout(function () {
          if (current === prev) return;
          var old = root.querySelector('.site-bg__clip[data-scene="' + prev + '"]');
          if (old) old.pause();
        }, fadeMs);
      }
      preloadNeighbor(scene);
    }

    function pickScene() {
      var best = null;
      var bestScore = -1;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      sections.forEach(function (sec) {
        var r = sec.getBoundingClientRect();
        var visible = Math.min(r.bottom, vh * 0.9) - Math.max(r.top, vh * 0.08);
        if (visible > bestScore) {
          bestScore = visible;
          best = sec.getAttribute("data-bg");
        }
      });
      if (best && bestScore > 40) activate(best);
    }

    activate("river");

    if (!sections.length) return;
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function () { pickScene(); }, {
        threshold: [0, 0.1, 0.25, 0.4, 0.6, 0.8, 1],
        rootMargin: "-8% 0px -12% 0px"
      });
      sections.forEach(function (sec) { io.observe(sec); });
    } else {
      window.addEventListener("scroll", pickScene, { passive: true });
    }
    window.addEventListener("resize", pickScene);
  }


  function setupPrices() {
    var cards = document.querySelectorAll("[data-pcard]");
    if (!cards.length) return;
    var reduced = prefersReducedMotion();
    function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + "\u00a0\u20bd"; }
    function count(el) {
      var target = Number(el.getAttribute("data-count"));
      if (reduced) { el.textContent = fmt(target); return; }
      var t0 = null, dur = 1400;
      function step(ts) {
        if (t0 === null) t0 = ts;
        var p = Math.min(1, (ts - t0) / dur);
        var e = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(Math.round(target * e));
        if (p < 1) window.requestAnimationFrame(step);
      }
      el.textContent = fmt(0);
      window.requestAnimationFrame(step);
    }
    cards.forEach(function (card) {
      if (card.classList.contains("pcard")) {
        var shine = document.createElement("span");
        shine.className = "pcard__shine";
        card.appendChild(shine);
      }
      card.addEventListener("pointermove", function (ev) {
        var r = card.getBoundingClientRect();
        var x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
        card.style.setProperty("--mx", (x * 100) + "%");
        card.style.setProperty("--my", (y * 100) + "%");
        if (!reduced) {
          card.style.setProperty("--ry", ((x - 0.5) * 8) + "deg");
          card.style.setProperty("--rx", ((0.5 - y) * 8) + "deg");
        }
      });
      card.addEventListener("pointerleave", function () {
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ry", "0deg");
      });
    });
    function show(card) {
      card.classList.add("is-in");
      var n = card.querySelector("[data-count]");
      if (n) window.setTimeout(function () { count(n); }, reduced ? 0 : Number(card.style.getPropertyValue("--i")) * 140 + 200);
    }
    if (reduced || !("IntersectionObserver" in window)) { cards.forEach(show); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { show(en.target); io.unobserve(en.target); }
      });
    }, { threshold: 0.25 });
    cards.forEach(function (c) { io.observe(c); });
  }

  function revealIcons(root) {
    var icons = (root || document).querySelectorAll(".icon-bubble");
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      icons.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.querySelectorAll(".icon-bubble").forEach(function (el) {
            el.classList.add("is-in");
          });
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    document.querySelectorAll("[data-icon-stage]").forEach(function (stage) {
      io.observe(stage);
    });
  }

  function setupReveal() {
    var nodes = document.querySelectorAll("[data-reveal]");
    document.querySelectorAll("[data-reveal-group]").forEach(function (group) {
      var items = group.querySelectorAll(":scope [data-reveal]");
      items.forEach(function (el, i) {
        el.style.setProperty("--reveal-delay", (i * 80) + "ms");
      });
    });
    var heroItems = document.querySelectorAll(".hero [data-reveal]");
    heroItems.forEach(function (el, i) {
      el.style.setProperty("--reveal-delay", (i * 90) + "ms");
    });
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      nodes.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -6% 0px" });
    nodes.forEach(function (el) {
      if (!el.closest(".hero")) io.observe(el);
    });
  }

  function revealHero() {
    document.querySelectorAll(".hero [data-reveal]").forEach(function (el) {
      el.classList.add("is-in");
    });
  }

  function setupParallax() {
    var nodes = Array.prototype.slice.call(document.querySelectorAll("[data-parallax]"));
    if (!nodes.length) return;
    var ticking = false;

    function apply() {
      ticking = false;
      if (prefersReducedMotion()) {
        nodes.forEach(function (el) { el.style.transform = ""; });
        return;
      }
      var vh = window.innerHeight || 1;
      var mid = vh / 2;
      nodes.forEach(function (el) {
        var speed = parseFloat(el.getAttribute("data-parallax") || "0.1");
        if (isNaN(speed)) speed = 0.1;
        var rect = el.getBoundingClientRect();
        if (rect.bottom < -80 || rect.top > vh + 80) return;
        var shift = (rect.top + rect.height / 2 - mid) * speed;
        if (shift > 48) shift = 48;
        if (shift < -48) shift = -48;
        el.style.transform = "translate3d(0, " + shift.toFixed(1) + "px, 0)";
      });
    }

    function requestTick() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(apply);
      }
    }

    window.addEventListener("scroll", requestTick, { passive: true });
    window.addEventListener("resize", requestTick);
    apply();
  }

  function setupLightbox() {
    var ui = document.querySelector("[data-lightbox-ui]");
    if (!ui) return;
    var img = ui.querySelector("img");
    var close = ui.querySelector("[data-lightbox-close]");
    var lastFocus = null;
    var closing = false;

    function finishHide() {
      ui.hidden = true;
      ui.classList.remove("is-leaving");
      ui.setAttribute("aria-hidden", "true");
      if (img) img.src = "";
      closing = false;
      if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
    }

    function hide() {
      if (ui.hidden || closing) return;
      if (prefersReducedMotion()) {
        ui.classList.remove("is-on");
        finishHide();
        return;
      }
      closing = true;
      ui.classList.remove("is-on");
      ui.classList.add("is-leaving");
      var done = false;
      function end(event) {
        if (event && event.target !== ui && event.propertyName !== "clip-path" && event.propertyName !== "background") return;
        if (done) return;
        done = true;
        ui.removeEventListener("transitionend", end);
        finishHide();
      }
      ui.addEventListener("transitionend", end);
      window.setTimeout(end, 800);
    }

    function show(src, alt, trigger) {
      lastFocus = trigger || document.activeElement;
      closing = false;
      ui.classList.remove("is-leaving");
      ui.hidden = false;
      ui.setAttribute("aria-hidden", "false");
      if (img) {
        img.src = src;
        img.alt = alt || "";
      }
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          ui.classList.add("is-on");
        });
      });
      if (close) close.focus();
    }

    document.querySelectorAll("[data-lightbox]").forEach(function (link) {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        show(link.getAttribute("href"), link.getAttribute("title") || "", link);
      });
    });
    if (close) close.addEventListener("click", hide);
    ui.addEventListener("click", function (event) {
      if (event.target === ui) hide();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !ui.hidden) {
        event.preventDefault();
        hide();
      }
    });
  }

  function setupIntro(onDone) {
    var root = document.documentElement;
    var intro = document.querySelector("[data-intro]");
    var skip = document.querySelector("[data-intro-skip]");
    var page = document.querySelector(".page");
    var finished = false;
    var isShort = root.classList.contains("has-intro-short");
    var shouldPlay = root.classList.contains("has-intro") || isShort;

    function done() {
      if (finished) return;
      finished = true;
      try { sessionStorage.setItem("tesniny-intro-seen", "1"); } catch (e) {}
      if (intro) {
        intro.classList.remove("is-active", "is-ready", "is-opening");
        intro.setAttribute("aria-hidden", "true");
      }
      root.classList.remove("has-intro", "has-intro-short");
      if (page) page.removeAttribute("inert");
      if (typeof onDone === "function") onDone();
    }

    if (!shouldPlay || prefersReducedMotion() || !intro) {
      root.classList.remove("has-intro", "has-intro-short");
      done();
      return;
    }

    intro.classList.add("is-active");
    intro.setAttribute("aria-hidden", "false");
    if (page && "inert" in page) page.setAttribute("inert", "");

    var titleTimer;
    var openTimer;
    var endTimer;

    function openCurtain() {
      intro.classList.add("is-opening");
      endTimer = window.setTimeout(done, isShort ? 520 : 820);
    }

    function start() {
      intro.classList.add("is-ready");
      if (skip) skip.focus();
      if (isShort) {
        openTimer = window.setTimeout(openCurtain, 40);
      } else {
        titleTimer = window.setTimeout(openCurtain, 1000);
      }
    }

    function skipNow() {
      window.clearTimeout(titleTimer);
      window.clearTimeout(openTimer);
      window.clearTimeout(endTimer);
      intro.classList.add("is-ready", "is-opening");
      endTimer = window.setTimeout(done, prefersReducedMotion() ? 0 : 450);
    }

    if (skip) skip.addEventListener("click", skipNow);
    var contentSkip = document.querySelector("a.skip");
    if (contentSkip) {
      contentSkip.addEventListener("click", function () { skipNow(); });
    }
    document.addEventListener("keydown", function onKey(event) {
      if (finished) {
        document.removeEventListener("keydown", onKey);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        skipNow();
      }
    });

    window.requestAnimationFrame(start);
  }

  function setupNav() {
    var nav = document.getElementById("nav");
    var toggle = document.querySelector("[data-nav-toggle]");
    if (!nav || !toggle) return;
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  setupVideoBg();
  setupPrices();
  revealIcons();
  setupReveal();
  setupNav();
  setupLightbox();
  setupParallax();
  setupIntro(revealHero);
  renderCalendar();
  renderQuote();
  window.__tesninyMotionReady = true;
})();
