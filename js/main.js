/* ==========================================================================
   PORTFOLIO INTERACTIONS
   No build step, no dependencies — plain JS so it stays easy to read
   and modify. Each block below is independent; delete what you don't need.
   ========================================================================== */

(function () {
  "use strict";

  var root = document.documentElement;

  /* ------------------------ Contact: copy buttons ---------------------- */
  // Copies data-copy to the clipboard. The button turns into a check with
  // "Copied" beside it for a moment, and #copyStatus tells screen readers.
  // Where the Clipboard API isn't allowed (file://, old browsers) it falls
  // back to a hidden textarea; if that fails too it says "Press Ctrl+C".
  var copyStatus = document.getElementById("copyStatus");

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      // writeText can hang on a permission prompt; don't leave the button
      // silent. The click's user activation still covers the fallback.
      var timeout = new Promise(function (_, reject) { setTimeout(reject, 1500); });
      return Promise.race([navigator.clipboard.writeText(text), timeout])
        .catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(area);
      if (ok) resolve(); else reject();
    });
  }

  document.querySelectorAll(".contact-copy[data-copy]").forEach(function (button) {
    var note = button.querySelector(".contact-copy__note");
    var name = button.getAttribute("data-copy-name") || "Text";
    var resetTimer = null;

    function resetLater(ms) {
      clearTimeout(resetTimer);
      resetTimer = setTimeout(function () {
        button.classList.remove("is-copied", "is-failed");
        if (copyStatus) copyStatus.textContent = "";
      }, ms);
    }

    button.addEventListener("click", function () {
      var mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
      clearTimeout(resetTimer);
      button.classList.remove("is-copied", "is-failed");

      copyText(button.getAttribute("data-copy")).then(function () {
        if (note) note.textContent = "Copied";
        button.classList.add("is-copied");
        if (copyStatus) copyStatus.textContent = name + " copied";
        resetLater(1800);
      }, function () {
        // Select the value on the page so the shortcut does the job
        var value = button.parentNode.querySelector(".contact-value");
        if (value && window.getSelection) {
          var range = document.createRange();
          range.selectNodeContents(value);
          var sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        }
        if (note) note.textContent = mac ? "Press ⌘C" : "Press Ctrl+C";
        button.classList.add("is-failed");
        if (copyStatus) copyStatus.textContent = "Couldn't copy. " + name + ": " + button.getAttribute("data-copy");
        resetLater(4000);   // longer: the reader has to act on it
      });
    });
  });

  var prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGSAP = !!(window.gsap && window.ScrollTrigger);
  if (hasGSAP) gsap.registerPlugin(ScrollTrigger);

  /* ------------------------- Header height token ---------------------- */
  // The full-screen hero subtracts the sticky header. Measure the bar row
  // (not the whole header) so an open mobile menu doesn't resize the hero.
  var headerBar = document.querySelector(".site-header > .container");

  function setHeaderHeight() {
    if (headerBar) root.style.setProperty("--header-h", headerBar.offsetHeight + 1 + "px");
  }

  setHeaderHeight();
  window.addEventListener("resize", setHeaderHeight);

  /* --------------------------- Theme toggle --------------------------- */
  var themeToggle = document.getElementById("themeToggle");
  var THEME_KEY = "portfolio-theme";

  function applyTheme(theme) {
    if (theme === "light" || theme === "dark") {
      root.setAttribute("data-theme", theme);
    } else {
      root.removeAttribute("data-theme");
    }
  }

  function currentSystemTheme() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  try {
    var saved = localStorage.getItem(THEME_KEY);
    if (saved) applyTheme(saved);
  } catch (e) {
    /* localStorage unavailable — fall back to system theme, no persistence */
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var effective = root.getAttribute("data-theme") || currentSystemTheme();
      var next = effective === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (e) {
        /* ignore — theme just won't persist across visits */
      }
    });
  }

  /* --------------------------- Mobile nav --------------------------- */
  var navToggle = document.getElementById("navToggle");
  var mobileNav = document.getElementById("mobileNav");

  if (navToggle && mobileNav) {
    navToggle.addEventListener("click", function () {
      var isOpen = mobileNav.style.display === "flex";
      mobileNav.style.display = isOpen ? "none" : "flex";
      navToggle.setAttribute("aria-expanded", String(!isOpen));
    });

    mobileNav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        mobileNav.style.display = "none";
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* --------------------------- Footer year --------------------------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ----------------------- Hero heading, line by line ---------------------- */
  /* A [data-split-lines] element — each half of the hero heading — is split
     into the lines it actually renders as, with GSAP's SplitText. When it
     scrolls into view the lines turn in from behind, one after another (the
     "Lines" animation of GreenSock's SplitText demo), sharpening out of a blur
     as they come. It starts when the block's top is 85% down the screen, or
     at the ScrollTrigger position named in data-split-start; data-split-delay
     holds a block back by that many seconds, so that two blocks on screen
     together read as one run of lines. Scrolling
     back up runs the same thing backwards at twice the speed, last line first,
     starting while the block is still whole on screen so the exit is seen;
     scrolling down again plays it once more. Scrolled past downwards, it just
     stays. autoSplit splits again when the web font arrives or the block
     changes width; the timeline is rebuilt for the new lines and SplitText
     carries its position over. With reduced motion, or if GSAP or SplitText
     didn't load, the heading stays as it is in the HTML. */
  var splitHeadings = document.querySelectorAll("[data-split-lines]");

  if (splitHeadings.length && !prefersReducedMotion && hasGSAP && window.SplitText) {
    gsap.registerPlugin(SplitText);

    splitHeadings.forEach(function (heading) {
      var timeline = null;
      var shown = false;   // which way the timeline is heading: in (true) or out

      SplitText.create(heading, {
        type: "lines",
        tag: "span",               // a <div> isn't allowed inside a heading; .split-line makes it a block
        linesClass: "split-line",
        aria: "none",              // the lines stay real text; the default label would run the <br> lines together
        autoSplit: true,
        onSplit: function (split) {
          var lead = 0.15 + (parseFloat(heading.getAttribute("data-split-delay")) || 0);
          var beat = 0.25;
          var turn = 0.8;
          // How far behind the text the lines pivot: the demo's 160px, less on small type
          var depth = Math.min(160, parseFloat(getComputedStyle(heading).fontSize) * 2.35);

          timeline = gsap.timeline({
            // No resting 3D transform or filter: either would keep each line
            // on its own layer. Running backwards puts them back.
            onComplete: function () {
              gsap.set(split.lines, { clearProps: "transform,transformOrigin,opacity,filter" });
            }
          });

          timeline.fromTo(split.lines, {
            rotationX: -100,
            transformOrigin: "50% 50% " + -depth + "px",
            opacity: 0,
            filter: "blur(10px)"
          }, {
            rotationX: 0,
            transformOrigin: "50% 50% 0px",
            opacity: 1,
            filter: "blur(0px)",
            duration: turn,
            ease: "power3",
            stagger: beat
          }, lead);

          // A rebuilt timeline keeps heading the way the old one was. Reversed
          // at its very start it just rests there, hidden, until SplitText
          // moves it to where the old one had got to.
          timeline.timeScale(shown ? 1 : 2).reversed(!shown);

          return timeline;
        }
      });

      var showLines = function () {
        shown = true;
        timeline.timeScale(1).play();
      };

      var hideLines = function () {
        shown = false;
        timeline.timeScale(2).reverse();
      };

      // Scrolling down: play as the top of the block comes into view
      ScrollTrigger.create({
        trigger: heading,
        start: heading.getAttribute("data-split-start") || "top 85%",
        onEnter: showLines
      });

      // Scrolling up: run it backwards as the block's last line nears the
      // bottom of the screen. Coming down past that same point plays it again,
      // so a short scroll up and back never leaves the block hidden.
      ScrollTrigger.create({
        trigger: heading,
        start: "bottom 90%",
        onEnter: showLines,
        onLeaveBack: hideLines
      });
    });
  }

  /* --------------------------- Active nav link --------------------------- */
  var navLinks = document.querySelectorAll('.main-nav a[href^="#"]');
  var sections = Array.prototype.map.call(navLinks, function (link) {
    return document.querySelector(link.getAttribute("href"));
  }).filter(Boolean);

  if (sections.length && "IntersectionObserver" in window) {
    var navObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var id = "#" + entry.target.id;
          var matchingLinks = document.querySelectorAll('.main-nav a[href="' + id + '"]');
          matchingLinks.forEach(function (link) {
            link.classList.toggle("is-active", entry.isIntersecting);
          });
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    sections.forEach(function (section) { navObserver.observe(section); });
  }

  /* Mouse or pen that can hover (not touch) */
  var canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ------------------------------ Hero eyes: draw ------------------------------ */
  /* The eyes drawing ships as an <img> of eyes.svg. Here it is fetched and
     swapped for an inline copy so its lines can move. The first time it comes
     into view the outlines trace themselves in, sweeping left to right. The
     head script only adds .eyes-draw when motion is allowed; if anything
     fails, the plain image is shown. */
  var eyesImg = document.querySelector(".hero-art > img");

  if (eyesImg && root.classList.contains("eyes-draw") && window.fetch &&
      Element.prototype.animate && "IntersectionObserver" in window) {
    fetch(eyesImg.getAttribute("src")).then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.text();
    }).then(function (text) {
      var svg = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
      if (svg.nodeName !== "svg") throw new Error("bad svg");
      svg = document.importNode(svg, true);
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", eyesImg.alt);
      svg.setAttribute("focusable", "false");

      var lines = svg.querySelector("g");
      var paths = Array.prototype.slice.call(lines.querySelectorAll("path"));

      // Hide every outline before it's on the page, so nothing flashes
      paths.forEach(function (el) {
        var len = el.getTotalLength() + 1;
        el.style.strokeDasharray = len + " " + len;
        el.style.strokeDashoffset = len;
      });

      eyesImg.replaceWith(svg);
      root.classList.remove("eyes-draw");

      var seen = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        seen.disconnect();
        drawEyes(svg, paths);
      }, { threshold: 0.2 });
      seen.observe(svg);
    }).catch(function () {
      root.classList.remove("eyes-draw");
    });
  }

  function drawEyes(svg, paths) {
    var DRAW = 900;     // one outline tracing in
    var SWEEP = 1500;   // from the first outline starting to the last
    var width = svg.viewBox.baseVal.width;

    paths.forEach(function (el) {
      var box = el.getBBox();
      var len = parseFloat(el.style.strokeDashoffset);
      var delay, duration;

      if (box.width > width / 2) {
        // The long outline around the face draws through the whole intro
        delay = 0;
        duration = SWEEP + DRAW;
      } else {
        delay = (box.x + box.width / 2) / width * SWEEP;
        duration = DRAW;
      }

      var anim = el.animate(
        [{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
        { duration: duration, delay: delay, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "forwards" }
      );
      anim.onfinish = function () {
        el.style.strokeDasharray = "";
        el.style.strokeDashoffset = "";
        anim.cancel();
      };
    });

    // Once everything is drawn, the eyes start blinking.
    setTimeout(function () { blinkEyes(svg, paths); }, SWEEP + DRAW + 300);
  }

  /* ------------------------------ Hero eyes: blink ----------------------------- */
  /* The drawing is one continuous outline, so the eyes are not separate shapes
     that could be moved. Instead every point of the line that lies inside an
     eye is pulled toward that eye's closed-lid line, fully in the middle of the
     eye and fading to nothing at its edge, so the rest of the drawing stays put.
     Blinks come at random, a few seconds apart, now and then twice in a row,
     and only while the drawing is on screen. Needs GSAP and MorphSVGPlugin (for
     reading the paths); without them the eyes simply stay open. */
  function blinkEyes(svg, paths) {
    if (!hasGSAP || !window.MorphSVGPlugin) return;

    // Each eye as an ellipse in the drawing's own units. core: the share of the
    // ellipse that closes fully. drop/slope: where the closed lid lies, measured
    // from the centre. amount: how far it closes (1 = a flat line).
    var EYES = [
      { cx: 433, cy: 357, rx: 140, ry: 85, core: 0.7, drop: 22, slope: 0.14, amount: 0.94 },
      { cx: 858, cy: 385, rx: 108, ry: 85, core: 0.7, drop: 20, slope: 0.05, amount: 0.94 }
    ];
    var smooth = function (t) { return t * t * (3 - 2 * t); };

    // Only the paths with points inside an eye, and for each of those points
    // how far it travels when the eye is shut.
    var movers = [];
    paths.forEach(function (el) {
      var d = el.getAttribute("d");
      var raw = MorphSVGPlugin.stringToRawPath(d);
      var pts = [];
      raw.forEach(function (seg) {
        for (var j = 0; j < seg.length; j += 2) {
          var x = seg[j], y = seg[j + 1];
          for (var e = 0; e < EYES.length; e++) {
            var eye = EYES[e];
            var r = Math.sqrt(Math.pow((x - eye.cx) / eye.rx, 2) + Math.pow((y - eye.cy) / eye.ry, 2));
            if (r >= 1) continue;
            var w = r < eye.core ? 1 : smooth((1 - r) / (1 - eye.core));
            var lid = eye.cy + eye.drop + eye.slope * (x - eye.cx);
            pts.push({ seg: seg, j: j + 1, y: y, dy: (lid - y) * eye.amount * w });
            break;
          }
        }
      });
      if (pts.length) movers.push({ el: el, d: d, raw: raw, pts: pts });
    });
    if (!movers.length) return;

    var lids = { k: 0 };   // 0 open, 1 shut
    var render = function () {
      movers.forEach(function (m) {
        if (lids.k === 0) { m.el.setAttribute("d", m.d); return; }
        m.pts.forEach(function (p) { p.seg[p.j] = p.y + p.dy * lids.k; });
        m.el.setAttribute("d", MorphSVGPlugin.rawPathToString(m.raw));
      });
    };

    var onScreen = false;
    var wait = null;
    var opening = true;
    var first = true;   // the first blink comes about a second after the drawing finishes
    var schedule = function () {
      wait = gsap.delayedCall(first ? 0.7 : 2.5 + Math.random() * 4, blink);
      first = false;
    };
    var blink = function () {
      wait = null;
      if (!onScreen) return;   // coming back on screen starts the waiting again
      // The opening blink is always a double; after that it's one or two at random.
      var twice = opening || Math.random() < 0.2;
      opening = false;
      wait = gsap.timeline({ repeat: twice ? 1 : 0, repeatDelay: 0.08, onUpdate: render, onComplete: schedule })
        .to(lids, { k: 1, duration: 0.09, ease: "power2.in" })
        .to(lids, { k: 0, duration: 0.2, ease: "power2.out" }, "+=0.05");
    };

    ScrollTrigger.create({
      trigger: svg,
      start: "top bottom",
      end: "bottom top",
      onToggle: function (self) {
        onScreen = self.isActive;
        if (onScreen && !wait) schedule();
      }
    });
  }

  /* ------------------------- Wordmark draw-on intro ------------------------- */
  /* The wordmark ships as 18 stacked <img> layers (Figma export). An <img> can't
     animate its internals, so each layer is fetched and swapped for an inline
     copy at the same position. Outlines then trace themselves in, back layers
     first, and the fills (grey shadow → black letters → white faces) settle in
     afterwards. The head script only adds .wm-draw when motion is allowed and
     fetch can work; if anything fails the original images are simply shown. */
  var wordmark = document.getElementById("heroWordmark");

  if (wordmark && root.classList.contains("wm-draw") && window.fetch && Element.prototype.animate) {
    var layers = Array.prototype.slice.call(wordmark.querySelectorAll("img"));

    Promise.all(layers.map(function (img) {
      return fetch(img.getAttribute("src")).then(function (res) {
        if (!res.ok) throw new Error(res.status);
        return res.text();
      });
    })).then(function (sources) {
      var parser = new DOMParser();

      var svgs = sources.map(function (text, i) {
        var svg = parser.parseFromString(text, "image/svg+xml").documentElement;
        if (svg.nodeName !== "svg") throw new Error("bad svg");
        svg = document.importNode(svg, true);

        // Figma reuses ids ("Vector", "Group", filter ids) in every file —
        // namespace them so 18 inline copies don't collide.
        Array.prototype.forEach.call(svg.querySelectorAll("[id]"), function (el) {
          el.id = "wm" + i + "-" + el.id;
        });
        Array.prototype.forEach.call(svg.querySelectorAll("[filter]"), function (el) {
          el.setAttribute("filter", el.getAttribute("filter").replace("url(#", "url(#wm" + i + "-"));
        });

        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("focusable", "false");
        svg.style.cssText = layers[i].style.cssText;
        if (layers[i].id) svg.id = layers[i].id;
        return svg;
      });

      layers.forEach(function (img, i) { img.replaceWith(svgs[i]); });
      root.classList.remove("wm-draw");

      // Whole intro runs ~3s: outlines, fills and the letter drop overlap
      // rather than queueing up.
      var DRAW = 1300;   // one outline tracing in
      var STAGGER = 45;  // gap between layers starting
      var FADE = 500;    // fills settling in

      svgs.forEach(function (svg, i) {
        var hasStroke = false;

        Array.prototype.forEach.call(svg.querySelectorAll("[stroke]"), function (el) {
          if (el.getAttribute("stroke") === "none" || !el.getTotalLength) return;
          hasStroke = true;
          var len = el.getTotalLength() + 1;
          el.style.strokeDasharray = len;
          var draw = el.animate(
            [{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
            { duration: DRAW, delay: i * STAGGER, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "backwards" }
          );
          draw.onfinish = function () { el.style.strokeDasharray = ""; };
        });

        // The stroke-less layer is the black "PORTFOLIO" lettering: its pieces
        // fall into place one by one, P to O, while the outlines finish.
        if (!hasStroke) {
          var settled = dropLetters(svg, 9 * STAGGER + DRAW * 0.55);
          hopLetters(svg, settled);
          return;
        }

        // Other fills arrive as each layer's outline is mostly there.
        var fillDelay = i * STAGGER + DRAW * 0.6;

        Array.prototype.forEach.call(svg.querySelectorAll("[fill]"), function (el) {
          if (el.getAttribute("fill") === "none" || el === svg) return;
          el.animate(
            [{ fillOpacity: 0 }, { fillOpacity: 1 }],
            { duration: FADE, delay: fillDelay, easing: "ease-out", fill: "backwards" }
          );
        });
      });
    }).catch(function () {
      root.classList.remove("wm-draw");
    });
  }

  function dropLetters(svg, start) {
    var FALL = 160;   // how far above its spot each letter starts (SVG units)

    // The glow filter clips to the layer's box; stretch it upward so letters
    // aren't cut off while they're still above it.
    Array.prototype.forEach.call(svg.querySelectorAll("filter"), function (f) {
      f.setAttribute("y", parseFloat(f.getAttribute("y") || 0) - FALL);
      f.setAttribute("height", parseFloat(f.getAttribute("height")) + FALL);
    });

    var pieces = Array.prototype.slice.call(svg.querySelectorAll("path"))
      .map(function (el) {
        var box = el.getBBox();
        return { el: el, x: box.x + box.width / 2 };
      })
      .sort(function (a, b) { return a.x - b.x; });

    pieces.forEach(function (piece, n) {
        piece.el.animate(
          [
            // accelerate down, small rebound, settle
            { transform: "translateY(" + -FALL + "px)", opacity: 0, easing: "cubic-bezier(0.5, 0, 0.75, 0)" },
            { transform: "translateY(0)", opacity: 1, offset: 0.7, easing: "ease-out" },
            { transform: "translateY(-10px)", offset: 0.85, easing: "ease-in" },
            { transform: "translateY(0)" }
          ],
          { duration: 800, delay: start + n * 95, fill: "backwards" }
        );
      });

    // When the last letter has landed (ms from now)
    return start + (pieces.length - 1) * 95 + 800;
  }

  /* Once the letters have landed, the black ones hop up toward the mouse:
     the letter under the cursor lifts most, its neighbours a little, and
     they all settle back when the mouse leaves. Mouse and pen only. */
  function hopLetters(svg, readyAt) {
    if (!hasGSAP || !canHover) return;

    var LIFT = 30;     // highest hop, SVG units (~20px at desktop size)
    var REACH = 110;   // how far along the word a hop spreads, SVG units
    var width = svg.viewBox.baseVal.width;
    var pieces = null;

    setTimeout(function () {
      pieces = Array.prototype.map.call(svg.querySelectorAll("path"), function (el) {
        var box = el.getBBox();
        return {
          x: box.x + box.width / 2,
          setY: gsap.quickTo(el, "y", { duration: 0.35, ease: "power3" })
        };
      });
    }, readyAt);

    wordmark.addEventListener("pointermove", function (e) {
      if (!pieces || e.pointerType === "touch") return;
      var rect = svg.getBoundingClientRect();
      var x = (e.clientX - rect.left) / rect.width * width;
      pieces.forEach(function (p) {
        var d = (x - p.x) / REACH;
        p.setY(-LIFT * Math.exp(-d * d));
      });
    });

    wordmark.addEventListener("pointerleave", function () {
      if (pieces) pieces.forEach(function (p) { p.setY(0); });
    });
  }

  /* ---------------------------- CTA pin shot ------------------------------ */
  /* "Get in touch" isn't there at first: the first time the hero scrolls into
     view, it's shot in from the upper right with the pin stuck in its top,
     travelling along the needle's own angle. On landing the button squashes
     and the pin judders. Plays once; after that it just sits in place.
     Reduced motion / no GSAP: the button is simply there. */
  var ctaShot = document.getElementById("ctaShot");

  if (ctaShot && hasGSAP && !prefersReducedMotion) {
    var ctaInner = ctaShot.querySelector(".btn");
    var ctaPin = ctaShot.querySelector(".cta-shot__pin img");
    var PIN_SLOPE = Math.tan(43 * Math.PI / 180);   // the angle the pin's needle is drawn at (pointing down-left)

    gsap.set(ctaShot, { autoAlpha: 0 });

    ScrollTrigger.create({
      trigger: ctaShot,
      start: "bottom bottom",   // the whole button is on screen
      once: true,
      onEnter: function () {
        // Reloaded further down the page, past the button: no show, just place it.
        if (ctaShot.getBoundingClientRect().bottom < 0) {
          gsap.set(ctaShot, { autoAlpha: 1 });
          return;
        }

        // Start just off screen: past the right edge or the top, whichever the
        // needle's line reaches first. (.hero clips the sideways overflow.)
        var box = ctaShot.getBoundingClientRect();
        var fromX = Math.min(
          document.documentElement.clientWidth - box.left + 80,
          (box.bottom + 80) / PIN_SLOPE
        );

        gsap.timeline()
          .set([ctaShot, ctaInner], { transition: "none" })   // CSS hover transitions would smear the flight and squash
          .fromTo(ctaShot,
            { x: fromX, y: -fromX * PIN_SLOPE, autoAlpha: 1 },
            { x: 0, y: 0, duration: 0.8, ease: "power2.in" })
          // impact
          .fromTo(ctaInner,
            { scaleX: 0.86, scaleY: 1.12 },
            { scaleX: 1, scaleY: 1, duration: 0.6, ease: "elastic.out(1, 0.35)" }, ">")
          .fromTo(ctaPin,
            { rotation: 8 },
            { rotation: 0, duration: 0.9, ease: "elastic.out(1.4, 0.15)" }, "<")
          .set([ctaShot, ctaInner, ctaPin], { clearProps: "transform,transition" });
      }
    });
  }

  /* ----------------------- Figma prototype (click to load) ------------------ */
  /* The embed is only inserted once someone asks for it, so Figma's player
     isn't fetched on every page view. */
  /* Only the embed variant carries data-proto-src; the same visual component
     can also be a plain outbound link, which must keep its default navigation. */
  var protoLaunch = document.querySelector(".proto-launch[data-proto-src]");

  if (protoLaunch) {
    protoLaunch.addEventListener("click", function () {
      var src = protoLaunch.getAttribute("data-proto-src");
      if (!src) return;

      var frame = document.createElement("iframe");
      frame.src = src;
      frame.title = "Interactive Figma prototype of the Running App";
      frame.setAttribute("allowfullscreen", "");
      frame.setAttribute("loading", "lazy");

      protoLaunch.parentNode.replaceChild(frame, protoLaunch);
    });
  }

  /* ------------------------ Process cards: click to close ------------------- */
  /* <details> only toggles from its summary row; this lets a click anywhere
     inside an open card close it too. Links and buttons keep their own
     behaviour, and a click that ends a text selection is ignored so readers
     can still copy text. If the card's top has scrolled out of view, the page
     follows it back so the reader isn't left below a collapsed card. */
  document.querySelectorAll(".process-card").forEach(function (card) {
    card.addEventListener("click", function (e) {
      if (!card.open) return;
      if (e.target.closest("summary, a, button, input, select, textarea")) return;
      if (String(window.getSelection()).length) return;

      card.open = false;

      if (card.getBoundingClientRect().top < 0) {
        card.scrollIntoView({ block: "start", behavior: prefersReducedMotion ? "auto" : "smooth" });
      }
    });
  });

  /* ----------------------- Scrollable watch screens ------------------------ */
  // Drop the fade and "Scroll" hint once the reader has started scrolling.
  document.querySelectorAll(".screen-scroll .media--scroll").forEach(function (el) {
    el.addEventListener("scroll", function () {
      el.parentElement.classList.toggle("is-scrolled", el.scrollTop > 8);
    }, { passive: true });
  });

  /* ----------------------- Showcase watches: tilt + pan --------------------- */
  /* Each watch swings in from its own side of the row — the left-hand ones from
     the left, the right-hand ones from the right — starting turned towards its
     description and a little out from its place, then straightening and
     settling as the row scrolls up to the middle of the viewport. A screen
     taller than the watch face then scrolls up inside it as the page keeps
     moving, so the whole screen is seen. Both reverse on the way back up.
     Positions are read live on
     every scroll rather than through ScrollTrigger: its cached measurements go
     stale when a process card above opens or closes, and it mis-measures a
     scrolled page while html has scroll-behavior: smooth. Phones get a gentler
     angle, since the watch is most of the column's width there. */
  var showcaseRows = document.querySelectorAll(".showcase__row");

  if (showcaseRows.length && !prefersReducedMotion && hasGSAP) {
    var showcaseTilt = window.matchMedia("(max-width: 720px)").matches ? 12 : 24;
    var showcaseItems = [];

    showcaseRows.forEach(function (row, i) {
      var watch = row.querySelector(".showcase__screen");
      if (!watch) return;
      // 1 for a watch on the left of its row, -1 for one on the right
      var side = i % 2 ? -1 : 1;

      var item = {
        row: row,
        watch: watch,
        // The sideways travel is a share of the watch's own width, small
        // enough to stay inside the page gutter at every breakpoint.
        tilt: gsap.fromTo(watch,
          { rotationY: side * showcaseTilt, xPercent: side * -10, transformPerspective: 900 },
          { rotationY: 0, xPercent: 0, ease: "none", paused: true }
        ),
        pan: null
      };

      // Tall screens are hand-scrollable by default (no JS, reduced motion);
      // here the page scroll takes over, so that affordance comes off.
      var face = watch.querySelector(".watch__display--scroll");
      var img = face && face.querySelector("img");

      if (img && face.offsetWidth) {
        // Share of the screen's height that fits in the watch face. Offset
        // sizes, as client sizes leave out the scrollbar the face has until
        // .is-driven removes it.
        var visible = (face.offsetHeight / face.offsetWidth) * (img.getAttribute("width") / img.getAttribute("height"));

        if (visible < 0.99) {
          face.classList.add("is-driven");
          ["tabindex", "role", "aria-label"].forEach(function (attr) { face.removeAttribute(attr); });
          item.pan = gsap.fromTo(img, { yPercent: 0 }, { yPercent: -(1 - visible) * 100, ease: "none", paused: true });
        }
      }

      showcaseItems.push(item);
    });

    var showcaseProgress = function (pos, from, to) {
      return to < from ? Math.min(1, Math.max(0, (from - pos) / (from - to))) : 1;
    };

    var updateShowcase = function () {
      var vh = window.innerHeight;
      var toBottom = document.documentElement.scrollHeight - vh - window.scrollY;

      showcaseItems.forEach(function (item) {
        var rect = item.row.getBoundingClientRect();
        // Flat once the row is centred just below mid-viewport, or at the end
        // of the page if a tall window can never bring the last row that far.
        var tiltTo = Math.max(vh * 0.55 - rect.height / 2, rect.top - toBottom);

        // Ease towards the scroll position instead of snapping to it
        gsap.to(item.tilt, { progress: showcaseProgress(rect.top, vh * 0.95, tiltTo), duration: 0.5, ease: "power2.out", overwrite: true });

        if (!item.pan) return;

        // Layout position of the watch itself: its own rect shifts with the tilt
        var height = item.watch.offsetHeight;
        var top = rect.top + item.watch.offsetTop - item.row.offsetTop;
        // The screen scrolls from the moment the whole watch is in view until
        // it nears the top, stopping short of the sticky header. If the window
        // is too short for that, allow at least half a watch of travel.
        var panFrom = vh * 0.96 - height;
        var panTo = Math.max(vh * 0.25 - height / 2, 70);
        if (panFrom - panTo < height / 2) panTo = panFrom - height / 2;
        panTo = Math.max(panTo, top - toBottom);

        gsap.to(item.pan, { progress: showcaseProgress(top, panFrom, panTo), duration: 0.5, ease: "power2.out", overwrite: true });
      });
    };

    updateShowcase();
    window.addEventListener("scroll", updateShowcase, { passive: true });
    window.addEventListener("resize", updateShowcase);
  }

  /* ------------------------------- Image zoom ------------------------------ */
  /* Links marked data-zoom open their image in a full-screen <dialog> instead
     of navigating to the file. The image first fits the screen; a click, tap or
     the zoom button takes it to full size around the point that was clicked,
     and it is then panned by scrolling, by touch, or by dragging with a mouse.
     One viewer is built on first use and shared by every link. Browsers
     without <dialog> just follow the link to the image. */
  var zoomLinks = document.querySelectorAll("a[data-zoom]");

  if (zoomLinks.length && window.HTMLDialogElement) {
    var lightbox = null;
    var lbStage, lbImg, lbCaption, lbZoomBtn;
    var lbDrag = null;       // mouse position and scroll offset when a drag began
    var lbDragged = false;   // the press turned into a drag, so its click is not a zoom

    var buildLightbox = function () {
      lightbox = document.createElement("dialog");
      lightbox.className = "lightbox";
      lightbox.setAttribute("aria-label", "Image viewer");
      lightbox.innerHTML =
        '<div class="lightbox__bar">' +
          '<p class="lightbox__caption small-text"></p>' +
          '<button class="lightbox__btn" type="button" data-lightbox-zoom aria-label="Zoom in">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M7.8 10.5h5.4"/><path class="lightbox__plus" d="M10.5 7.8v5.4"/></svg>' +
          '</button>' +
          '<button class="lightbox__btn" type="button" data-lightbox-close aria-label="Close">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="lightbox__stage">' +
          '<img class="lightbox__img" alt="" draggable="false" />' +
          '<p class="lightbox__error small-text">This image couldn’t be loaded.</p>' +
        '</div>';
      document.body.appendChild(lightbox);

      lbStage = lightbox.querySelector(".lightbox__stage");
      lbImg = lightbox.querySelector(".lightbox__img");
      lbCaption = lightbox.querySelector(".lightbox__caption");
      lbZoomBtn = lightbox.querySelector("[data-lightbox-zoom]");

      lbZoomBtn.addEventListener("click", function () {
        setZoom(!lightbox.classList.contains("is-zoomed"));
      });
      lightbox.querySelector("[data-lightbox-close]").addEventListener("click", function () {
        lightbox.close();
      });
      lbImg.addEventListener("error", function () { lightbox.classList.add("has-error"); });

      lbStage.addEventListener("click", function (e) {
        if (lbDragged) { lbDragged = false; return; }
        var zoomed = lightbox.classList.contains("is-zoomed");

        if (e.target === lbImg) {
          var box = lbImg.getBoundingClientRect();
          setZoom(!zoomed, (e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
        } else if (!zoomed) {
          lightbox.close();   // the empty space around a fitted image
        }
      });

      // Mouse only: touch and trackpads already pan by scrolling the stage.
      lbStage.addEventListener("pointerdown", function (e) {
        lbDragged = false;
        if (e.pointerType !== "mouse" || e.button !== 0 || e.target !== lbImg) return;
        if (!lightbox.classList.contains("is-zoomed")) return;
        lbDrag = { x: e.clientX, y: e.clientY, left: lbStage.scrollLeft, top: lbStage.scrollTop };
      });

      lbStage.addEventListener("pointermove", function (e) {
        if (!lbDrag) return;
        var dx = e.clientX - lbDrag.x;
        var dy = e.clientY - lbDrag.y;

        if (!lbDragged) {
          if (Math.abs(dx) + Math.abs(dy) < 5) return;   // still a click, not a drag
          lbDragged = true;
          lbStage.setPointerCapture(e.pointerId);
          lightbox.classList.add("is-dragging");
        }
        lbStage.scrollLeft = lbDrag.left - dx;
        lbStage.scrollTop = lbDrag.top - dy;
      });

      var endDrag = function () {
        lbDrag = null;
        lightbox.classList.remove("is-dragging");
      };
      lbStage.addEventListener("pointerup", endDrag);
      lbStage.addEventListener("pointercancel", endDrag);
    };

    /* atX / atY: the point of the image (0–1 on each axis) to keep where it is
       on screen while the size changes. Left out, the image's centre goes to
       the centre of the stage. */
    var setZoom = function (on, atX, atY) {
      var pointed = typeof atX === "number";
      var fx = pointed ? atX : 0.5;
      var fy = pointed ? atY : 0.5;
      var before = lbImg.getBoundingClientRect();
      var stageBox = lbStage.getBoundingClientRect();
      var anchorX = pointed ? before.left + before.width * fx - stageBox.left : lbStage.clientWidth / 2;
      var anchorY = pointed ? before.top + before.height * fy - stageBox.top : lbStage.clientHeight / 2;

      // Full size, or twice the fitted size if the screen already shows most of it.
      lbImg.style.width = on ? Math.max(lbImg.naturalWidth, before.width * 2) + "px" : "";
      lightbox.classList.toggle("is-zoomed", on);
      lbZoomBtn.setAttribute("aria-label", on ? "Zoom out" : "Zoom in");

      // Keyboard users pan with the arrow keys once the stage can scroll.
      if (on) {
        lbStage.setAttribute("tabindex", "0");
        lbStage.setAttribute("role", "region");
        lbStage.setAttribute("aria-label", "Zoomed image, scrollable");
        var after = lbImg.getBoundingClientRect();
        lbStage.scrollLeft += after.left + after.width * fx - stageBox.left - anchorX;
        lbStage.scrollTop += after.top + after.height * fy - stageBox.top - anchorY;
      } else {
        lbStage.removeAttribute("tabindex");
        lbStage.removeAttribute("role");
        lbStage.removeAttribute("aria-label");
      }
    };

    zoomLinks.forEach(function (link) {
      link.addEventListener("click", function (e) {
        // Leave "open in new tab" and friends alone.
        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (!lightbox) buildLightbox();

        var thumb = link.querySelector("img");
        var figure = link.closest("figure");
        var caption = figure && figure.querySelector("figcaption");

        lightbox.classList.remove("has-error");
        setZoom(false);
        lbImg.src = link.href;
        lbImg.alt = thumb ? thumb.alt : "";
        // data-caption wins when the figcaption holds more than one line of text (the design gallery)
        lbCaption.textContent = link.getAttribute("data-caption") || (caption ? caption.textContent : "");
        lightbox.showModal();
      });
    });
  }

  /* --------------------------- Scroll progress bar --------------------------- */
  var scrollProgress = document.getElementById("scrollProgress");

  if (scrollProgress) {
    var updateProgress = function () {
      var doc = document.documentElement;
      var scrollable = doc.scrollHeight - doc.clientHeight;
      var pct = scrollable > 0 ? (doc.scrollTop / scrollable) * 100 : 0;
      scrollProgress.style.width = pct + "%";
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
  }

  /* ------------------------- Education: skills bracket ------------------------ */
  /* The tag rows end at different points, so the bracket is trimmed to the
     right edge of the widest row (CSS falls back to the full width). */
  document.querySelectorAll(".skills-group").forEach(function (group) {
    var list = group.querySelector(".cv-tags");
    var bracket = group.querySelector(".skills-bracket");
    if (!list || !bracket) return;
    var fit = function () {
      var left = list.getBoundingClientRect().left, right = left;
      list.querySelectorAll(".tag").forEach(function (t) {
        right = Math.max(right, t.getBoundingClientRect().right);
      });
      bracket.style.width = Math.ceil(right - left) + "px";
    };
    fit();
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe(list);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  });

  /* ------------------------- About: WIZaRD style morph ------------------------ */
  /* Four Illustrator exports of the same piece in different styles. Each filled
     shape morphs into its partner in the next style; the thin inner lines can't
     morph cleanly, so they fade out first and the next style's lines fade in.
     Every style change has its own move, played letter by letter (WZ_PLAN):
     a pop, a card flip, a hop and a wave. Each letter casts its own
     shadow, which stays on the wall while the letter is up, so the moves show
     height.
     The exports have different artboards, so every state is centred on one
     shared canvas (the CSS still image uses the same numbers).
     On every change each shape also takes a random colour from WZ_PALETTE,
     never the same as a shape it touches. To add a style, append
     its export to WZ_FILES; it needs the same layer ids as the others.
     The loop only runs while the section is on screen. With reduced motion, no
     MorphSVGPlugin or a failed fetch, the still image simply stays.
     The same drawing opens the Lettering category on the graphic design page
     (data-wizard-morph="<path to the site root>"). There it starts empty: the
     letters fall in one by one, their shadows slide out from behind them,
     and then the style loop starts. Its still is hidden while html.draw-on
     is set (page head) and shown again if the drawing can't be made. */
  var wzCanRun = hasGSAP && window.MorphSVGPlugin && window.fetch && !prefersReducedMotion;
  var wzShowStill = function (box) {
    var still = box.querySelector("img");
    if (still) still.style.opacity = "1";
  };
  var wzCount = 0;

  var wizardMorph = function (wzBox, base, intro) {
    gsap.registerPlugin(MorphSVGPlugin);
    var idp = "wz" + (wzCount++) + "_";   // unique ids per drawing
    var failsafe = intro ? setTimeout(function () { wzShowStill(wzBox); }, 4000) : 0;

    var WZ_FILES = [
      "assets/images/wizard/Asset 2FULLWIZARDMORPH.svg",
      "assets/images/wizard/test2Asset 8WIZARD test2.svg",
      "assets/images/wizard/test2Asset 10WIZARD test2.svg",
      "assets/images/wizard/test2Asset 11WIZARD test2.svg"
    ].map(function (f) { return base + f; });
    // Paint order of the Illustrator files. "after" pieces sit above the letter's inner lines.
    var WZ_LETTERS = [
      { fills: ["#compound_with_outline"], lines: "#InnerLines_W" },
      { fills: ["#lowerpart", "#upper_part"] },
      { fills: ["#extension", "#R"], lines: "#InnerLines_R" },
      { fills: ["#compoundshape"], lines: "#InnerLines_a", after: ["#arrow path"] },
      { fills: ["#compoundshape_with_outline-2"] },
      { fills: ["#shapes_with_outline > path:nth-of-type(1)", "#shapes_with_outline > path:nth-of-type(2)"], lines: "#InnerLines_D" }
    ];
    // The fill colours the letters are shuffled through. Outlines and inner
    // lines keep the colour they have in the exports.
    var WZ_PALETTE = ["#bbe2dc", "#bacae1", "#bbdfbd", "#dce0ba"];
    var WZ_N = WZ_LETTERS.length;
    var WZ_PAD = 12;
    var WZ_HOLD = 1.2;      // seconds each style stays still
    var WZ_LAG = 0.6;       // how much of a letter's lift its shadow leaves behind
    // The two shadows under the word (screen px), as in --wizard-shadow
    var WZ_SHADOWS = [{ dy: 26, blur: 11 }, { dy: 8, blur: 3 }];
    var SVG_NS = "http://www.w3.org/2000/svg";

    // Which move each style change uses, and when each letter starts it.
    var wzByIndex = function (gap) { return function (li) { return li * gap; }; };
    var WZ_PLAN = [
      { move: "pop", delay: wzByIndex(0.08) },                                   // W to D
      { move: "flip", delay: wzByIndex(0.07) },
      { move: "hop", delay: wzByIndex(0.11) },
      { move: "wave", delay: function (li) { return (WZ_N - 1 - li) * 0.08; } }  // D to W
    ];

    var wzPick = function (svg, sel) {
      var el = svg.querySelector(sel);
      if (!el) throw new Error("WIZaRD export is missing " + sel);
      return el;
    };

    var wzMeasure = function (svg) {
      var probe = document.createElementNS(SVG_NS, "svg");
      probe.setAttribute("style", "position:absolute;left:-99999px;top:0;visibility:hidden");
      probe.appendChild(document.importNode(svg, true));
      document.body.appendChild(probe);
      var box = probe.firstChild.getBBox();
      document.body.removeChild(probe);
      return box;
    };

    var wzShift = function (d, dx, dy) {
      var raw = MorphSVGPlugin.stringToRawPath(d);
      raw.forEach(function (seg) {
        for (var i = 0; i < seg.length; i += 2) { seg[i] += dx; seg[i + 1] += dy; }
      });
      return MorphSVGPlugin.rawPathToString(raw);
    };

    Promise.all(WZ_FILES.map(function (path) {
      return fetch(encodeURI(path)).then(function (res) {
        if (!res.ok) throw new Error(path + " " + res.status);
        return res.text();
      }).then(function (text) {
        return new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
      });
    })).then(function (svgs) {
      var boxes = svgs.map(wzMeasure);
      var W = Math.ceil(Math.max.apply(null, boxes.map(function (b) { return b.width; })) + WZ_PAD * 2);
      var H = Math.ceil(Math.max.apply(null, boxes.map(function (b) { return b.height; })) + WZ_PAD * 2);
      var offsets = boxes.map(function (b) {
        return { dx: W / 2 - (b.x + b.width / 2), dy: H / 2 - (b.y + b.height / 2) };
      });
      var u = W / 1010;   // move sizes below are tuned for a word 1010 units wide

      var out = document.createElementNS(SVG_NS, "svg");
      out.setAttribute("viewBox", "0 0 " + W + " " + H);
      out.setAttribute("aria-hidden", "true");
      out.setAttribute("focusable", "false");

      // Shadows: two blurred copies of every letter under the word.
      var defs = document.createElementNS(SVG_NS, "defs");
      var shadeLayers = WZ_SHADOWS.map(function (s, i) {
        var f = document.createElementNS(SVG_NS, "filter");
        f.setAttribute("id", idp + "shade" + i);
        f.setAttribute("x", "-30%"); f.setAttribute("y", "-40%");
        f.setAttribute("width", "160%"); f.setAttribute("height", "200%");
        var blur = document.createElementNS(SVG_NS, "feGaussianBlur");
        blur.setAttribute("in", "SourceAlpha");
        f.appendChild(blur);
        defs.appendChild(f);
        var g = document.createElementNS(SVG_NS, "g");
        g.setAttribute("filter", "url(#" + idp + "shade" + i + ")");
        g.setAttribute("class", "wz-shade wz-shade--" + i);
        return { blur: blur, g: g, uses: [] };
      });
      out.appendChild(defs);
      shadeLayers.forEach(function (s) { out.appendChild(s.g); });

      var pieces = [];      // { el, d: [one per style], letter, color }
      var palette = WZ_PALETTE;
      var lineSets = [];    // { letter, groups: [one per style] }
      var groups = [];      // one <g> per letter

      WZ_LETTERS.forEach(function (L, letterIndex) {
        var g = document.createElementNS(SVG_NS, "g");
        g.setAttribute("id", idp + "letter" + letterIndex);

        var addFill = function (sel) {
          var srcs = svgs.map(function (svg) { return wzPick(svg, sel); });
          var el = document.createElementNS(SVG_NS, "path");
          ["fill", "stroke", "stroke-width", "stroke-miterlimit"].forEach(function (a) {
            var v = srcs[0].getAttribute(a);
            if (v) el.setAttribute(a, v);
          });
          var ds = srcs.map(function (s, i) { return wzShift(s.getAttribute("d"), offsets[i].dx, offsets[i].dy); });
          el.setAttribute("d", ds[0]);
          g.appendChild(el);
          var color = (srcs[0].getAttribute("fill") || "").toLowerCase();
          pieces.push({ el: el, d: ds, letter: letterIndex, color: color });
        };

        L.fills.forEach(addFill);
        if (L.lines) {
          var set = { letter: letterIndex, groups: [] };
          lineSets.push(set);
          svgs.forEach(function (svg, i) {
            var lg = document.createElementNS(SVG_NS, "g");
            lg.setAttribute("transform", "translate(" + offsets[i].dx + " " + offsets[i].dy + ")");
            lg.setAttribute("opacity", i === 0 ? "1" : "0");
            var copy = document.importNode(wzPick(svg, L.lines), true);
            copy.removeAttribute("id");
            copy.removeAttribute("data-name");
            lg.appendChild(copy);
            g.appendChild(lg);
            set.groups.push(lg);
          });
        }
        (L.after || []).forEach(addFill);
        out.appendChild(g);
        groups.push(g);

        shadeLayers.forEach(function (s) {
          var use = document.createElementNS(SVG_NS, "use");
          use.setAttribute("href", "#" + idp + "letter" + letterIndex);
          s.g.appendChild(use);
          s.uses.push(use);
        });
      });

      // Swap the still image for the live drawing now, so it can be measured.
      // With the intro, the letters start hidden (their shadows are <use>
      // copies, so they stay hidden too).
      if (intro) groups.forEach(function (g) { g.style.opacity = "0"; });
      clearTimeout(failsafe);
      var still = wzBox.querySelector("img");
      if (still) still.remove();
      wzBox.appendChild(out);

      // Each letter's box in each style (canvas units), from its filled shapes.
      var letterBox = svgs.map(function (svg, style) {
        return WZ_LETTERS.map(function (L, li) {
          var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
          pieces.forEach(function (p) {
            if (p.letter !== li) return;
            var tmp = document.createElementNS(SVG_NS, "path");
            tmp.setAttribute("d", p.d[style]);
            out.appendChild(tmp);
            var b = tmp.getBBox();
            out.removeChild(tmp);
            x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
            x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height);
          });
          return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, bottom: y1 };
        });
      });

      // Which shapes touch in each style: each shape is drawn as a small mask
      // (outline thickened a little so near-misses count) and every pair is
      // checked for shared pixels. Parts of the same letter (the a and its
      // arrow, the two halves of the i) always count as touching.
      var wzTouching = function (style) {
        var S = 0.5, cw = Math.ceil(W * S), ch = Math.ceil(H * S);
        var masks = pieces.map(function (p) {
          var c = document.createElement("canvas");
          c.width = cw; c.height = ch;
          var ctx = c.getContext("2d");
          ctx.scale(S, S);
          var path = new Path2D(p.d[style]);
          ctx.lineWidth = 8;
          ctx.lineJoin = "round";
          ctx.fill(path);
          ctx.stroke(path);
          return ctx.getImageData(0, 0, cw, ch).data;
        });
        var near = pieces.map(function () { return []; });
        for (var i = 0; i < pieces.length; i++) {
          for (var j = i + 1; j < pieces.length; j++) {
            var hit = pieces[i].letter === pieces[j].letter;
            for (var k = 3, n = 0; !hit && k < masks[i].length; k += 4) {
              if (masks[i][k] > 127 && masks[j][k] > 127 && ++n > 3) hit = true;
            }
            if (hit) { near[i].push(j); near[j].push(i); }
          }
        }
        return near;
      };
      var touching = svgs.map(function (svg, style) { return wzTouching(style); });

      var wzShuffle = function (list) {
        for (var i = list.length - 1; i > 0; i--) {
          var r = Math.floor(Math.random() * (i + 1)), t = list[i];
          list[i] = list[r]; list[r] = t;
        }
        return list;
      };

      // Random colours from the drawing's palette where no two touching shapes
      // match. Shapes with the most neighbours are coloured first, backing up
      // when stuck. It also tries to give every shape a new colour, and drops
      // that wish only if it can't be met.
      var wzPickColours = function (near) {
        var order = wzShuffle(pieces.map(function (p, i) { return i; }))
          .sort(function (a, b) { return near[b].length - near[a].length; });
        var next = [];
        var fill = function (k, fresh) {
          if (k === order.length) return true;
          var i = order[k];
          var options = wzShuffle(palette.filter(function (c) {
            return (!fresh || c !== pieces[i].color) &&
              near[i].every(function (j) { return next[j] !== c; });
          }));
          for (var o = 0; o < options.length; o++) {
            next[i] = options[o];
            if (fill(k + 1, fresh)) return true;
          }
          next[i] = undefined;
          return false;
        };
        if (!fill(0, true) && !fill(0, false)) {
          return pieces.map(function (p) { return p.color; });
        }
        return next;
      };

      // While a letter changes, shapes may touch neighbours from either style,
      // so both styles' contacts count. `timing` says when each letter's colour
      // starts changing (seconds from now) and for how long; none = at once.
      var wzRecolor = function (from, to, timing) {
        var near = pieces.map(function (p, i) {
          return touching[from][i].concat(touching[to][i]);
        });
        var next = wzPickColours(near);
        pieces.forEach(function (p, i) {
          p.color = next[i];
          if (!timing) { gsap.set(p.el, { fill: p.color }); return; }
          var c = timing[p.letter];
          gsap.to(p.el, { fill: p.color, duration: c.dur, delay: c.delay, ease: "power2.inOut" });
        });
      };

      // The export's own colours break these rules (the arrow matches its a),
      // so start from a fresh set.
      wzRecolor(0, 0);

      // Per-letter motion, in canvas units and degrees. ox/oy is the bottom
      // centre of the letter (squash and lean sit on the floor); cx/cy is its
      // middle, which the card flip turns around.
      var st = groups.map(function () {
        // sh: how far the shadow is out from behind the letter (0 = hidden behind it)
        return { x: 0, y: 0, sx: 1, sy: 1, rot: 0, fx: 1, sc: 1, ox: 0, oy: 0, cx: 0, cy: 0, sh: intro ? 0 : 1 };
      });
      var pivotOf = function (style, li) {
        var b = letterBox[style][li];
        return { ox: b.cx, oy: b.bottom, cx: b.cx, cy: b.cy };
      };
      st.forEach(function (s, li) { gsap.set(s, pivotOf(0, li)); });

      // Shadow offsets are set in screen px, so they follow the drawing's size.
      var shadeDy = [0, 0];
      var wzScale = function () {
        var shown = out.getBoundingClientRect().width;
        var k = shown ? W / shown : 1;   // canvas units per screen px
        WZ_SHADOWS.forEach(function (s, i) {
          shadeDy[i] = s.dy * k;
          shadeLayers[i].blur.setAttribute("stdDeviation", s.blur / 2 * k);
        });
      };

      var render = function () {
        st.forEach(function (s, li) {
          groups[li].setAttribute("transform",
            "translate(" + s.x + " " + s.y + ") " +
            "translate(" + s.cx + " " + s.cy + ") scale(" + (s.fx * s.sc) + " " + s.sc + ") translate(" + (-s.cx) + " " + (-s.cy) + ") " +
            "rotate(" + s.rot + " " + s.ox + " " + s.oy + ") " +
            "translate(" + s.ox + " " + s.oy + ") scale(" + s.sx + " " + s.sy + ") translate(" + (-s.ox) + " " + (-s.oy) + ")");
          var lag = Math.max(0, -s.y) * WZ_LAG;   // only while lifted
          shadeLayers.forEach(function (layer, i) {
            layer.uses[li].setAttribute("transform", "translate(0 " + (shadeDy[i] + lag * (1 - i * 0.1)) * s.sh + ")");
            if (intro) layer.uses[li].setAttribute("opacity", Math.min(1, s.sh * 3));
          });
        });
      };

      wzScale();
      render();
      if ("ResizeObserver" in window) {
        new ResizeObserver(function () { wzScale(); render(); }).observe(out);
      }

      var loop = gsap.timeline({ repeat: -1, paused: true, onUpdate: render });

      // Shape change for one letter, with its inner lines swapped over.
      // Returns when its colour should change.
      var morphLetter = function (li, t, dur, target, ease) {
        pieces.forEach(function (p) {
          if (p.letter !== li) return;
          loop.to(p.el, { morphSVG: { shape: p.d[target], shapeIndex: 0 }, duration: dur, ease: ease || "power2.inOut" }, t);
        });
        lineSets.forEach(function (set) {
          if (set.letter !== li) return;
          var others = set.groups.filter(function (g, i) { return i !== target; });
          loop.to(others, { opacity: 0, duration: 0.1, ease: "power1.out" }, Math.max(0, t - 0.04));
          loop.to(set.groups[target], { opacity: 1, duration: 0.2, ease: "power1.out" }, t + dur * 0.75);
        });
        return { at: t + dur * 0.1, dur: dur * 0.8 };
      };

      // The ways a letter can change style. Each returns { end, colour }.
      var MOVES = {
        // Pop: shrinks toward its middle, changes while small, springs back.
        pop: function (li, t0, target) {
          var s = st[li];
          loop.to(s, { sc: 0.82, duration: 0.22, ease: "power2.in" }, t0);
          loop.to(s, { sc: 1, duration: 0.75, ease: "elastic.out(1, 0.5)" }, t0 + 0.3);
          return { end: t0 + 1.05, colour: morphLetter(li, t0 + 0.08, 0.36, target, "power2.inOut") };
        },
        // Card flip: turns edge-on, changes while it is thin, turns back.
        flip: function (li, t0, target) {
          var s = st[li];
          loop.to(s, { fx: 0, duration: 0.2, ease: "power2.in" }, t0);
          loop.to(s, { fx: 1, duration: 0.5, ease: "back.out(1.8)" }, t0 + 0.2);
          loop.to(s, { y: -20 * u, duration: 0.2, ease: "power2.out" }, t0);
          loop.to(s, { y: 0, duration: 0.4, ease: "power2.inOut" }, t0 + 0.2);
          return { end: t0 + 0.7, colour: morphLetter(li, t0 + 0.1, 0.22, target, "power1.inOut") };
        },
        // Crouch, jump, change in the air, land with a small squash.
        hop: function (li, t0, target) {
          var s = st[li];
          var t1 = t0 + 0.12, t2 = t1 + 0.34, t3 = t2 + 0.28;
          loop.to(s, { sy: 0.88, sx: 1.07, duration: 0.12, ease: "power2.out" }, t0);
          loop.to(s, { y: -80 * u, duration: 0.34, ease: "power2.out" }, t1);
          loop.to(s, { sy: 1.08, sx: 0.95, duration: 0.14, ease: "power2.out" }, t1);
          loop.to(s, { sy: 1, sx: 1, duration: 0.42, ease: "sine.inOut" }, t1 + 0.14);
          loop.to(s, { rot: -4, duration: 0.34, ease: "sine.out" }, t1);
          loop.to(s, { rot: 0, duration: 0.28, ease: "sine.in" }, t2);
          loop.to(s, { y: 0, duration: 0.28, ease: "power2.in" }, t2);
          loop.to(s, { sy: 0.88, sx: 1.07, duration: 0.07, ease: "power1.out" }, t3 - 0.01);
          loop.to(s, { sy: 1, sx: 1, duration: 0.5, ease: "elastic.out(1, 0.45)" }, t3 + 0.06);
          return { end: t3 + 0.56, colour: morphLetter(li, t1, 0.58, target, "power2.inOut") };
        },
        // A smooth swell rolling through the word.
        wave: function (li, t0, target) {
          var s = st[li];
          loop.to(s, { y: -50 * u, rot: 5, duration: 0.38, ease: "sine.out" }, t0);
          loop.to(s, { y: 0, rot: 0, duration: 0.5, ease: "sine.inOut" }, t0 + 0.38);
          return { end: t0 + 0.9, colour: morphLetter(li, t0 + 0.04, 0.7, target, "sine.inOut") };
        }
      };

      // One repeating timeline: hold, change to the next style, hold, … back to style 1.
      var cursor = WZ_HOLD;
      svgs.forEach(function (svg, step) {
        var from = step, target = (step + 1) % svgs.length;
        var plan = WZ_PLAN[step % WZ_PLAN.length];
        var start = cursor, done = 0, timing = [];
        for (var li = 0; li < WZ_N; li++) {
          var t0 = start + plan.delay(li);
          loop.set(st[li], pivotOf(from, li), t0);   // the letter is still here, so moving its pivot doesn't show
          var r = MOVES[plan.move](li, t0, target);
          timing[li] = { delay: r.colour.at - start, dur: r.colour.dur };
          done = Math.max(done, r.end);
        }
        loop.call(wzRecolor, [from, target, timing], start);
        cursor = done + WZ_HOLD;
      });

      // The drop-in (graphic design page): each letter falls from above,
      // fading in, lands with a small squash on its bottom edge, and once all
      // are down the shadows slide out from behind them, letter by letter.
      var introDone = !intro, onScreen = false;
      var playIntro = function () {
        var fall = 0.6, gap = 0.15;
        var tl = gsap.timeline({
          delay: 0.15,
          onUpdate: render,
          onComplete: function () { introDone = true; if (onScreen) loop.play(); }
        });
        st.forEach(function (s, li) {
          var at = li * gap;
          tl.fromTo(s, { y: -letterBox[0][li].bottom * 0.75 }, { y: 0, duration: fall, ease: "power3.in", immediateRender: true }, at);
          tl.to(groups[li], { opacity: 1, duration: fall, ease: "power3.in" }, at);
          tl.to(s, { sx: 1.05, sy: 0.9, duration: 0.09, ease: "power1.out" }, at + fall);
          tl.to(s, { sx: 1, sy: 1, duration: 0.5, ease: "back.out(3)" }, at + fall + 0.09);
        });
        var shadowAt = (WZ_N - 1) * gap + fall + 0.45;
        st.forEach(function (s, li) {
          tl.to(s, { sh: 1, duration: 0.7, ease: "power3.out" }, shadowAt + li * 0.06);
        });
      };

      ScrollTrigger.create({
        trigger: wzBox,
        start: "top bottom",
        end: "bottom top",
        onToggle: function (self) {
          onScreen = self.isActive;
          if (onScreen && introDone) loop.play(); else loop.pause();
        }
      });
      if (intro) {
        // Starts once the drawing is well into view (from either side).
        var started = false;
        var go = function (self) { if (started) return; started = true; self.kill(); playIntro(); };
        ScrollTrigger.create({ trigger: wzBox, start: "center 65%", end: "center 35%", onEnter: go, onEnterBack: go });
      }
    }).catch(function () {
      clearTimeout(failsafe);
      wzShowStill(wzBox);   // keep the still image
    });
  };

  var aboutWizard = document.getElementById("aboutWizard");
  if (aboutWizard && wzCanRun) wizardMorph(aboutWizard, "", false);
  document.querySelectorAll("[data-wizard-morph]").forEach(function (box) {
    if (wzCanRun) wizardMorph(box, box.getAttribute("data-wizard-morph") || "", true);
    else wzShowStill(box);
  });

  /* ------------------------- Contact: coat of arms flip ----------------------- */
  /* Two versions of the crest: colour and greyscale. They are flat images (the
     drawing is too detailed to morph), so one move covers the change: the crest
     turns edge-on like a card, the picture is swapped while it is thin, and it
     turns back. To add a version, append its file to CREST_FILES.
     The page ships only the first image; the rest are fetched when the
     section gets close. The loop runs only while the crest is on screen. With
     reduced motion, no GSAP or a failed image, the still crest simply stays. */
  var contactCrest = document.getElementById("contactCrest");

  if (contactCrest && hasGSAP && !prefersReducedMotion) {
    var CREST_FILES = [
      // Rendered from greyscale_erbArtboard 10.svg (source now in
      // _archive/unused-site-files/images/coatOfarms), trimmed and placed like crest-1
      "assets/images/coatOfarms/crest-2-grey.webp"
    ];
    var CREST_HOLD = 3.5;   // seconds each version stays still
    var crestLoop = null;
    var crestOnScreen = false;

    var crestBuild = function (imgs) {
      gsap.set(contactCrest, { transformPerspective: 1100 });
      crestLoop = gsap.timeline({ repeat: -1, paused: true });
      imgs.forEach(function (img, i) {
        var next = imgs[(i + 1) % imgs.length];
        crestLoop
          .to(contactCrest, { rotationY: 90, y: -12, duration: 0.5, ease: "power2.in" }, "+=" + CREST_HOLD)
          .set(img, { opacity: 0 })
          .set(next, { opacity: 1 })
          .set(contactCrest, { rotationY: -90 })
          .to(contactCrest, { rotationY: 0, duration: 1.1, ease: "back.out(1.6)" })
          .to(contactCrest, { y: 0, duration: 0.8, ease: "power2.inOut" }, "<");
      });
      if (crestOnScreen) crestLoop.play();
    };

    var crestLoad = function () {
      var first = contactCrest.querySelector("img");
      first.loading = "eager";   // decode() below would wait on a lazy image
      var extra = CREST_FILES.map(function (src) {
        var img = new Image();
        img.alt = "";
        img.decoding = "async";
        img.width = 1280;
        img.height = 1070;
        img.src = src;
        return img;
      });
      var all = [first].concat(extra);
      Promise.all(all.map(function (img) {
        return img.decode ? img.decode() : Promise.resolve();
      })).then(function () {
        extra.forEach(function (img) { contactCrest.appendChild(img); });
        crestBuild(all);
      }).catch(function () {
        // Keep the still image.
      });
    };

    // Fetch the other versions a little before the crest scrolls into view.
    ScrollTrigger.create({
      trigger: contactCrest,
      start: "top bottom+=800",
      once: true,
      onEnter: crestLoad
    });
    ScrollTrigger.create({
      trigger: contactCrest,
      start: "top bottom",
      end: "bottom top",
      onToggle: function (self) {
        crestOnScreen = self.isActive;
        if (!crestLoop) return;
        if (crestOnScreen) crestLoop.play(); else crestLoop.pause();
      }
    });
  }
})();
