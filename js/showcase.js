/* ==========================================================================
   Graphic design page (projects/project-03.html): categories + carousels
   --------------------------------------------------------------------------
   Categories (#logos, #lettering, #illustrations) follow one another on the
   page; links in each carousel's top row jump between them. Scrolling on
   after a carousel's last piece leads into the next.

   Carousels (.reel) are pinned: the carousel's wrap is one screen tall plus
   one --step of page scroll per extra piece, the stage inside it sticks to
   the screen, and the page scroll slides the row (the track is moved with a
   transform). So scrolling down walks through the pieces, and after the last
   one the page carries on. Everything else is turned into page scroll too,
   so there is only one position to keep in step. While the stage is pinned,
   one wheel click (or one trackpad flick) moves exactly one piece: GSAP
   glides the page to that piece's spot and the arriving piece jumps in. On
   the first piece scrolling up, or the last scrolling down, the wheel is
   left alone so the page scrolls on. Touch scrolling stays native and
   glides to the nearest piece when it stops. The rest:
     - sideways trackpad / shift+wheel and sideways touch swipes scroll the page
     - the arrow buttons, ← → Home End and clicking a side piece scroll the
       page to that piece's spot
   Each piece gets --f (1 in the middle, 0 one step away or further); the CSS
   turns that into the sharp middle / small blurred sides. Carousel pieces
   do not open full size (only each category's opening piece does); clicking
   a side piece brings it to the middle. Without JS the CSS shows every
   category and each carousel is a plain swipeable strip.
   ========================================================================== */
(function () {
  "use strict";

  var showcase = document.querySelector(".design-gallery");
  if (!showcase) return;

  var root = document.documentElement;
  var header = document.querySelector(".site-header");
  var slice = function (list) { return Array.prototype.slice.call(list); };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var behavior = function () { return reduceMotion.matches ? "auto" : "smooth"; };
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var clamp = function (v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; };
  var headerH = function () {
    return parseFloat(getComputedStyle(root).getPropertyValue("--header-h")) || (header ? header.offsetHeight : 0);
  };

  showcase.classList.add("design-gallery--live");

  // Settling: when scrolling stops inside a carousel between two pieces, the
  // page glides to the nearest one. Paused while a sideways wheel or swipe is
  // moving the page, so it does not fight it.
  var snapPausedUntil = 0;
  var pauseSnap = function (ms) { snapPausedUntil = Date.now() + (ms || 60000); };
  var resumeSnap = function () { snapPausedUntil = 0; };

  // Page glide: GSAP tweens the scroll position ("instant", so the page's CSS
  // smooth scrolling does not add its own easing on top).
  var hasGsap = !!window.gsap;
  var animate = function () { return hasGsap && !reduceMotion.matches; };
  var glide = null;
  var glideTo = function (y, done) {
    // A new target mid-glide carries on at speed (ease-out only), instead of
    // stopping and starting again.
    var moving = !!glide;
    if (glide) { glide.kill(); glide = null; }
    if (!animate()) { window.scrollTo({ top: y, behavior: "instant" }); if (done) done(); return; }
    var o = { y: window.scrollY };
    glide = gsap.to(o, {
      y: y,
      duration: moving ? 1.1 : 1.35,
      ease: moving ? "power2.out" : "power2.inOut",
      onUpdate: function () { window.scrollTo({ top: o.y, behavior: "instant" }); },
      onComplete: function () { glide = null; if (done) done(); }
    });
  };
  var stopGlide = function () { if (glide) { glide.kill(); glide = null; } };
  // A finger or the scrollbar takes over from a running glide.
  window.addEventListener("touchstart", stopGlide, { passive: true });
  window.addEventListener("mousedown", function (e) { if (e.target === root) stopGlide(); });

  /* A logo with a dark-theme copy (data-full-dark): the full-size view opens
     the copy that suits the theme. Runs before main.js reads the link. */
  var isDark = function () {
    var t = root.getAttribute("data-theme");
    return t ? t === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  };
  var pickFullImage = function (link) {
    if (!link || !link.hasAttribute("data-full-dark")) return;
    if (!link.hasAttribute("data-full-light")) link.setAttribute("data-full-light", link.getAttribute("href"));
    link.setAttribute("href", link.getAttribute(isDark() ? "data-full-dark" : "data-full-light"));
  };
  showcase.addEventListener("click", function (e) {
    var link = e.target.closest(".cat__feature-link");
    if (link) pickFullImage(link);
  }, true);

  /* -------------------- Opening piece: draws itself ----------------------- */
  /* A link with data-draw="letters.svg" data-draw-base="picture.webp" gets
     the two laid exactly over its still image, and when it comes into view
     the piece builds up with GSAP. For Pyramide: the pyramid (the picture,
     exactly as exported, with the letters cut out) fades in and grows a
     little as one piece; each letter traces its outline, then fills in with
     its colours and jumps into place. The SVG marks the letter layers with
     classes (part-shadow, part-face, part-tint). If anything fails, the
     still shows. */
  var drawFail = function () { root.classList.remove("draw-on"); };
  var drawLinks = slice(showcase.querySelectorAll("[data-draw]"));
  if (drawLinks.length && (!animate() || !window.fetch || !("IntersectionObserver" in window))) drawFail();
  else drawLinks.forEach(function (link) {
    var img = link.querySelector("img");
    var failsafe = setTimeout(drawFail, 4000);       // nothing drawn by then: show the still

    var ready = fetch(link.getAttribute("data-draw"))
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (text) {
        var layer = document.createElement("span");
        layer.className = "draw-layer";
        layer.setAttribute("aria-hidden", "true");
        layer.innerHTML = text;
        var svg = layer.querySelector("svg");
        if (!svg) throw new Error("no svg");
        svg.setAttribute("focusable", "false");
        // the picture part goes under the letters, filling the same viewBox
        var baseUrl = link.getAttribute("data-draw-base");
        if (baseUrl) {
          var vb = svg.viewBox.baseVal;
          var pic = document.createElementNS("http://www.w3.org/2000/svg", "image");
          pic.setAttribute("href", baseUrl);
          pic.setAttribute("x", vb.x); pic.setAttribute("y", vb.y);
          pic.setAttribute("width", vb.width); pic.setAttribute("height", vb.height);
          pic.setAttribute("class", "part-base");
          svg.insertBefore(pic, svg.firstChild.nextSibling && svg.firstChild.tagName === "defs" ? svg.firstChild.nextSibling : svg.firstChild);
        }
        link.appendChild(layer);
        var place = function () {
          layer.style.left = img.offsetLeft + "px";
          layer.style.top = img.offsetTop + "px";
          layer.style.width = img.offsetWidth + "px";
          layer.style.height = img.offsetHeight + "px";
        };
        place();
        window.addEventListener("resize", place);
        if (!img.complete) img.addEventListener("load", place);
        return svg;
      });

    var started = false;
    var io = new IntersectionObserver(function (entries) {
      if (started || !entries[0].isIntersecting) return;
      started = true;
      io.disconnect();
      ready.then(function (svg) { clearTimeout(failsafe); playPyramide(svg); }).catch(drawFail);
    }, { threshold: 0.35 });
    io.observe(link);
    ready.catch(drawFail);
  });

  function playPyramide(svg) {
    var part = function (name) { return svg.querySelector('[class*="part-' + name + '"]'); };
    var base = part("base");
    var shadow = part("shadow"), face = part("face"), tint = part("tint");
    if (!base || !shadow || !face || !tint) { drawFail(); return; }
    var tintSets = slice(tint.querySelectorAll("g")).filter(function (g) { return g.querySelector("path") && !g.querySelector("g"); });
    var faces = slice(face.children);

    // Outline of each letter, traced in the page's text colour, on top of its face
    var vb = svg.viewBox.baseVal;
    var unit = vb.width / (svg.getBoundingClientRect().width || vb.width);   // SVG units per screen px
    var outlines = faces.map(function (p) {
      var o = p.cloneNode(false);
      o.removeAttribute("class");
      o.setAttribute("style", "fill:none;stroke:currentColor;stroke-width:" + (1.4 * unit).toFixed(3) + ";stroke-linejoin:round");
      p.parentNode.appendChild(o);
      var len = o.getTotalLength();
      o.style.strokeDasharray = len;
      o.style.strokeDashoffset = len;
      return o;
    });
    var letter = function (k) {
      return [shadow.children[k], faces[k]].concat(tintSets.map(function (g) { return g.children[k]; })).filter(Boolean);
    };
    var fills = [];
    for (var k = 0; k < faces.length; k++) fills = fills.concat(letter(k));

    gsap.set(base, { opacity: 0, scale: 0.94, transformOrigin: "50% 50%" });
    gsap.set(fills, { opacity: 0 });
    root.classList.remove("draw-on");     // the still was see-through only until now; the drawing covers it
    hideStill(svg);

    var tl = gsap.timeline({ delay: 0.15, onComplete: function () { outlines.forEach(function (o) { o.remove(); }); } });
    // 1. the pyramid appears slowly, as one piece (no distortion)
    tl.to(base, { opacity: 1, scale: 1, duration: 1.8, ease: "power2.out" }, 0);
    // 2. the letters draw their outlines
    tl.to(outlines, { strokeDashoffset: 0, duration: 1.1, ease: "power1.inOut", stagger: 0.12 }, 0.6);
    // 3. each letter fills in and jumps into place; its outline fades
    for (var n = 0; n < faces.length; n++) {
      var at = 1.9 + n * 0.09;
      tl.fromTo(letter(n), { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.75, ease: "back.out(2.4)" }, at);
      tl.to(outlines[n], { opacity: 0, duration: 0.45, ease: "power1.out" }, at + 0.15);
    }
  }

  // The still under a drawing stays see-through for good (the drawing is the piece now).
  function hideStill(svg) {
    var link = svg.closest("[data-draw]");
    var img = link && link.querySelector("img");
    if (img) img.style.opacity = "0";
  }

  /* ------------------------------ Carousels ------------------------------- */

  function Reel(reel) {
    var wrap = reel.closest(".reel-wrap");
    var track = reel.querySelector(".reel__track");
    var items = slice(reel.querySelectorAll(".reel__item"));
    var controls = wrap.querySelector(".reel-controls");
    var prev = wrap.querySelector("[data-reel-prev]");
    var next = wrap.querySelector("[data-reel-next]");
    var count = wrap.querySelector(".reel-count");
    var n = items.length;
    var centres = [];
    var step = 1;            // page scroll per piece, px
    var active = -1;

    if (controls) controls.hidden = false;

    // Pin: the wrap gets its height from --n, and one snap marker per piece.
    wrap.classList.add("reel-wrap--pin");
    wrap.style.setProperty("--n", n);
    var marks = items.map(function (_, i) {
      var m = document.createElement("span");
      m.className = "reel-snap";
      m.setAttribute("aria-hidden", "true");
      m.style.setProperty("--i", i);
      wrap.appendChild(m);
      return m;
    });

    // The pieces are lazy images, but browsers do not fetch the ones just
    // outside a clipped row, so the side pieces stayed blank. Once the
    // carousel is near the screen, load every piece (only the copy that suits
    // the theme; the hidden one loads if the theme changes).
    var near = false;
    var loadAll = function () {
      if (!near) return;
      slice(reel.querySelectorAll("img[loading='lazy']")).forEach(function (img) {
        if (getComputedStyle(img).display !== "none") img.loading = "eager";
      });
    };
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { near = true; loadAll(); }
      }, { rootMargin: "100% 0px" }).observe(wrap);
    } else {
      near = true;
      loadAll();
    }

    var measure = function () {
      centres = items.map(function (it) { return it.offsetLeft + it.offsetWidth / 2; });
      step = n > 1 ? marks[1].offsetTop - marks[0].offsetTop : 1;
    };

    // Page scroll position (px) at which piece i sits in the middle
    var spotOf = function (i) {
      return wrap.getBoundingClientRect().top + window.scrollY - headerH() + i * step;
    };

    // How far along the row the page scroll is: 0 … n-1, fractional
    var progress = function () {
      return clamp((headerH() - wrap.getBoundingClientRect().top) / step, 0, n - 1);
    };

    var setActive = function (i) {
      if (i === active) return;
      if (active > -1) items[active].classList.remove("is-active");
      active = i;
      items[i].classList.add("is-active");
      if (count) count.textContent = pad(i + 1) + " / " + pad(n);
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === n - 1;
    };

    var update = function () {
      if (!reel.clientWidth || !centres.length) return;    // category hidden
      var p = progress();
      var k = Math.min(Math.floor(p), n - 2);
      var centre = n > 1 ? centres[k] + (p - k) * (centres[k + 1] - centres[k]) : centres[0];
      track.style.transform = "translate3d(" + (-(centre - reel.clientWidth / 2)).toFixed(1) + "px,0,0)";
      var gap = n > 1 ? centres[1] - centres[0] : 1;
      centres.forEach(function (c, i) {
        var f = Math.max(0, 1 - Math.abs(c - centre) / gap);
        items[i].style.setProperty("--f", f.toFixed(3));
        // shrink toward the middle, so the side pieces stay in view
        items[i].style.setProperty("--o", c < centre ? "100%" : "0%");
      });
      setActive(Math.round(p));
    };

    var heading = -1;      // piece a glide is on its way to, or -1
    var landed = 0;        // when a glide last arrived (ms)

    // The arriving piece jumps in: up from below, a slight tilt, overshoot.
    var jump = function (i, dir) {
      if (!animate()) return;
      var imgs = items[i].querySelectorAll(".reel__link img");
      gsap.killTweensOf(imgs);
      gsap.fromTo(imgs,
        { y: 40, rotation: 3 * dir, scale: 0.93 },
        { y: 0, rotation: 0, scale: 1, duration: 1.25, delay: 0.15, ease: "back.out(1.2)", clearProps: "transform" });
    };

    var goTo = function (i) {
      i = clamp(i, 0, n - 1);
      var from = heading > -1 ? heading : active;
      if (i !== from) jump(i, i > from ? 1 : -1);
      heading = i;
      glideTo(spotOf(i), function () { heading = -1; landed = Date.now(); });
    };

    if (prev) prev.addEventListener("click", function () { goTo(active - 1); });
    if (next) next.addEventListener("click", function () { goTo(active + 1); });

    reel.addEventListener("keydown", function (e) {
      var to = null;
      if (e.key === "ArrowLeft") to = active - 1;
      else if (e.key === "ArrowRight") to = active + 1;
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = n - 1;
      if (to === null) return;
      e.preventDefault();
      goTo(to);
    });

    // Sideways trackpad / shift+wheel: scroll the page instead. One slot
    // width of sideways movement = one piece.
    var perPx = function () { return step / ((centres[1] - centres[0]) || 1); };
    reel.addEventListener("wheel", function (e) {
      var dx = e.deltaX || (e.shiftKey ? e.deltaY : 0);
      if (!dx || Math.abs(dx) <= Math.abs(e.shiftKey ? 0 : e.deltaY)) return;
      e.preventDefault();
      pauseSnap(250);
      window.scrollBy({ top: dx * perPx(), behavior: "instant" });
    }, { passive: false });

    // Sideways touch swipe (CSS touch-action: pan-y leaves it to us; up/down
    // swipes stay native page scroll). On release, settle on a piece, one
    // further in the swipe's direction if it was a flick.
    var drag = null;
    var dragged = false;
    reel.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse") return;
      drag = { id: e.pointerId, x: e.clientX, x0: e.clientX, from: active };
      dragged = false;
    });
    reel.addEventListener("pointermove", function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      drag.x = e.clientX;
      if (Math.abs(e.clientX - drag.x0) > 8) { dragged = true; pauseSnap(); }
      window.scrollBy({ top: -dx * perPx(), behavior: "instant" });
    });
    var endDrag = function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var moved = e.clientX - drag.x0;
      var to = Math.round(progress());
      if (to === drag.from && Math.abs(moved) > 30) to += moved < 0 ? 1 : -1;
      drag = null;
      resumeSnap();
      if (dragged) { goTo(to); pauseSnap(700); }
    };
    reel.addEventListener("pointerup", endDrag);
    reel.addEventListener("pointercancel", endDrag);

    // Clicking a side piece brings it to the middle (a swipe that ends on a
    // piece does nothing). The middle piece has no click.
    reel.addEventListener("click", function (e) {
      var item = e.target.closest(".reel__item");
      if (!item) return;
      if (dragged) { dragged = false; return; }
      if (!item.classList.contains("is-active")) goTo(items.indexOf(item));
    });

    // Scrolling stopped: inside the pinned stretch, glide to the nearest
    // piece. Stopping a little above the first one pulls the carousel in;
    // past the last one the page is free, so you can always scroll on.
    this.settle = function () {
      if (!reel.clientWidth || n < 2) return;
      var raw = (headerH() - wrap.getBoundingClientRect().top) / step;
      if (raw < -0.4 || raw > n - 1) return;
      var to = clamp(Math.round(raw), 0, n - 1);
      if (Math.abs(raw - to) * step > 2) goTo(to);
    };

    // Wheel while pinned: the piece one step on in the wheel's direction;
    // null to swallow it (still gliding to the first or last piece); false
    // to leave the wheel to the page (not pinned, or resting at either end).
    this.wheelTarget = function (dy) {
      if (!reel.clientWidth || n < 2) return false;
      var raw = (headerH() - wrap.getBoundingClientRect().top) / step;
      var cur = heading > -1 ? heading : raw;
      if (heading > -1 && (dy > 0 ? heading === n - 1 : heading === 0)) return null;
      // just landed on the first or last piece: hold a moment before letting
      // the page scroll on, so the tail of a wheel spin does not throw you out
      if (Date.now() - landed < 500 && Math.abs(raw - (dy > 0 ? n - 1 : 0)) < 0.02) return null;
      if (dy > 0) {
        if (cur < -0.6 || cur >= n - 1 - 0.02) return false;
        return cur < -0.02 ? 0 : Math.floor(cur + 0.02) + 1;     // (resting spots can read -0.003)
      }
      if (cur <= 0.02 || cur > n - 1 + 0.6) return false;
      return cur > n - 1 + 0.02 ? n - 1 : Math.ceil(cur - 0.02) - 1;
    };
    this.goTo = goTo;

    this.refresh = function () { measure(); update(); };
    this.update = update;
    this.loadAll = loadAll;
  }

  var reels = slice(showcase.querySelectorAll(".reel")).map(function (el) {
    return { el: el, reel: new Reel(el) };
  });

  // One wheel click = one piece. A mouse wheel click (or a line-based delta)
  // always counts, also mid-glide, so quick clicks queue up. A trackpad sends
  // a stream of small deltas plus momentum: only the first one after a short
  // pause counts, and the rest of the stream is swallowed.
  var lastWheel = 0;
  window.addEventListener("wheel", function (e) {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    var now = Date.now();
    var gap = now - lastWheel;
    lastWheel = now;
    for (var k = 0; k < reels.length; k++) {
      var to = reels[k].reel.wheelTarget(e.deltaY);
      if (to === false) continue;
      e.preventDefault();
      if (to === null) return;
      var click = e.deltaMode !== 0 || Math.abs(e.deltaY) >= 50;
      if (click || (!glide && gap > 200)) reels[k].reel.goTo(to);
      return;
    }
  }, { passive: false });

  var settleTimer = 0;
  var scrollFrame = 0;
  window.addEventListener("scroll", function () {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () {
      if (glide || Date.now() < snapPausedUntil) return;
      reels.forEach(function (r) { r.reel.settle(); });
    }, 180);
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(function () {
      scrollFrame = 0;
      reels.forEach(function (r) { r.reel.update(); });
    });
  }, { passive: true });

  // Theme switch: the other copy of a two-copy logo may not be loaded yet.
  var onTheme = function () { reels.forEach(function (r) { r.reel.loadAll(); }); };
  new MutationObserver(onTheme).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  var schemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
  if (schemeQuery.addEventListener) schemeQuery.addEventListener("change", onTheme);

  var resizeFrame = 0;
  window.addEventListener("resize", function () {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(function () {
      resizeFrame = 0;
      reels.forEach(function (r) { r.reel.refresh(); });
    });
  });

  reels.forEach(function (r) { r.reel.refresh(); });

  /* Category links (and the "Next: …" button under a carousel) jump straight to the category's opening piece (no smooth
     scroll through the long pinned carousels in between); the category fades
     in so the jump does not feel like a cut. */
  showcase.addEventListener("click", function (e) {
    var link = e.target.closest(".reel-cats a, .reel-next a");
    if (!link || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    var id = link.getAttribute("href").slice(1);
    var target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    stopGlide();
    var margin = parseFloat(getComputedStyle(target).scrollMarginTop) || headerH();
    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - margin, behavior: "instant" });
    if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    var cat = target.closest(".cat");
    if (cat && animate()) gsap.fromTo(cat, { opacity: 0 }, { opacity: 1, duration: 0.45, ease: "power2.out", clearProps: "opacity" });
  });

  // Fonts and the scrollbar settling can move things a little after load.
  window.addEventListener("load", function () { reels.forEach(function (r) { r.reel.refresh(); }); });
})();
