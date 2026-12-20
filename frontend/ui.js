// Andaaz Se: look-and-feel layer. Theme, motion, and small helpers on the recipe page.
// It only adds to what app.js renders and never changes recipe data.
(() => {
  const root = document.documentElement;
  const app = document.getElementById("app");
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* not kept */ } },
  };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ---------- theme ----------
  const saved = store.get("andaaz:theme");
  const initial = saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  root.dataset.theme = initial;
  const toggle = document.getElementById("theme-toggle");
  if (toggle) {
    const label = () => toggle.setAttribute("aria-label", root.dataset.theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
    label();
    toggle.addEventListener("click", () => {
      root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      store.set("andaaz:theme", root.dataset.theme);
      label();
    });
  }

  // ---------- toasts ----------
  const toasts = el("div", "toasts no-print");
  toasts.setAttribute("role", "status");
  document.body.append(toasts);
  function toast(text) {
    const t = el("div", "toast", text);
    toasts.append(t);
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 400); }, 2200);
  }
  window.andaazToast = toast;

  // ---------- scroll: sticky bar, progress, back to top ----------
  const bar = document.querySelector(".topbar");
  const progress = el("div", "scroll-progress no-print");
  document.body.prepend(progress);
  const top = el("button", "to-top no-print", "↑");
  top.type = "button";
  top.setAttribute("aria-label", "Back to top");
  top.addEventListener("click", () => scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }));
  document.body.append(top);
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY;
      const max = document.documentElement.scrollHeight - innerHeight;
      bar?.classList.toggle("scrolled", y > 8);
      progress.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      top.classList.toggle("show", y > 700);
      ticking = false;
    });
  }
  addEventListener("scroll", onScroll, { passive: true });

  // ---------- reveal on scroll ----------
  const io = "IntersectionObserver" in window && !reduced
    ? new IntersectionObserver((entries) => {
        for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      }, { rootMargin: "0px 0px -6% 0px" })
    : null;
  const REVEAL = ".card, .how-item, .step, .learn-card, .recent-list li, .recipe-head, .stat, .decoder-card";
  function reveal(scope) {
    if (!io) return;
    const groups = new Map();
    for (const n of scope.querySelectorAll(REVEAL)) {
      if (n.dataset.revealed || n.closest("dialog")) continue;
      n.dataset.revealed = "1";
      const parent = n.parentElement;
      const i = groups.get(parent) || 0;
      groups.set(parent, i + 1);
      n.style.setProperty("--d", `${Math.min(i, 8) * 60}ms`);
      n.classList.add("reveal");
      io.observe(n);
    }
  }

  // ---------- recipe page extras ----------
  const pageKey = () => `andaaz:ui:${location.hash || "#/"}`;
  function enhanceRecipe(scope) {
    const recipe = scope.querySelector("article.recipe");
    if (!recipe || recipe.dataset.ui) return;
    recipe.dataset.ui = "1";
    const state = store.get(pageKey()) || { got: [], done: [] };
    const save = () => store.set(pageKey(), state);

    // Share the recipe as a picture card.
    const meta = recipe.querySelector(".recipe-head .meta");
    if (meta && typeof recipeImage !== "undefined") {
      const b = el("button", "btn ghost no-print", "✦ Share as image");
      b.type = "button";
      b.addEventListener("click", () => recipeImage.open(recipe));
      meta.append(b);
    }

    // Ingredient checklist. The list is redrawn when the scale changes, so ticks are kept by name.
    const card = recipe.querySelector(".ingredients");
    const list = card?.querySelector("ul");
    if (list) {
      const nameOf = (li) => li.querySelector(".ing-name")?.firstChild?.textContent?.trim() || li.textContent.trim();
      const tools = el("div", "list-tools no-print");
      const count = el("span");
      const copy = el("button", "link", "Copy shopping list");
      copy.type = "button";
      tools.append(count, copy);
      card.append(tools);
      const paint = () => {
        const items = [...list.children];
        items.forEach(addHint);
        items.forEach((li) => li.classList.toggle("got", state.got.includes(nameOf(li))));
        const got = items.filter((li) => li.classList.contains("got")).length;
        count.textContent = items.length ? `${got} of ${items.length} ready` : "";
      };
      list.addEventListener("click", (e) => {
        const li = e.target.closest("li");
        if (!li || e.target.closest("a,button")) return;
        const n = nameOf(li);
        state.got = state.got.includes(n) ? state.got.filter((x) => x !== n) : [...state.got, n];
        save(); paint();
      });
      new MutationObserver(paint).observe(list, { childList: true });
      paint();
      copy.addEventListener("click", async () => {
        const lines = [...list.children]
          .filter((li) => !li.classList.contains("got"))
          .map((li) => `• ${nameOf(li)} ${li.querySelector(".ing-qty")?.firstChild?.textContent?.trim() || ""}`.trim());
        const title = recipe.querySelector("h1")?.firstChild?.textContent?.trim() || "Recipe";
        const text = `${title}: shopping list\n${lines.join("\n") || "You have everything."}`;
        try { await navigator.clipboard.writeText(text); toast("Shopping list copied"); }
        catch { toast("Couldn't copy here"); }
      });
    }

    // Decoder hints on vague steps too.
    recipe.querySelectorAll(".vague-note").forEach((note) => {
      const d = typeof decodeText === "function" && decodeText(note.textContent);
      if (!d || d.term === "bas itna" || note.nextElementSibling?.classList.contains("decode-hint")) return;
      note.after(hint(d));
    });

    meter(recipe);

    // Steps: tap the number to mark it done, with a progress bar by the heading.
    const steps = recipe.querySelector(".steps");
    const heading = recipe.querySelector(".main > h2");
    if (steps && heading) {
      const head = el("div", "steps-head");
      heading.replaceWith(head);
      const prog = el("div", "steps-progress no-print");
      const track = el("div", "track");
      const fill = el("div", "fill");
      const label = el("span");
      track.append(fill);
      prog.append(track, label);
      head.append(heading, prog);
      const items = [...steps.children];
      const paint = () => {
        items.forEach((li, i) => li.classList.toggle("done", state.done.includes(i)));
        const n = state.done.length;
        fill.style.width = `${items.length ? (n / items.length) * 100 : 0}%`;
        label.textContent = `${n} / ${items.length} done`;
      };
      items.forEach((li, i) => {
        const num = li.querySelector(".step-n");
        if (!num) return;
        num.setAttribute("role", "button");
        num.setAttribute("tabindex", "0");
        num.setAttribute("title", "Mark this step done");
        const flip = () => {
          state.done = state.done.includes(i) ? state.done.filter((x) => x !== i) : [...state.done, i];
          save(); paint();
          if (state.done.length === items.length) toast("All steps done. Enjoy!");
        };
        num.addEventListener("click", flip);
        num.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } });
      });
      paint();
    }
  }

  // ---------- decoder hints ----------
  function hint(d) {
    const a = el("a", "decode-hint no-print");
    a.href = "#/decoder";
    a.title = d.cue;
    a.append(el("span", "decode-icon", "≈"), el("span", null, `“${d.term}”: ${d.approx}`));
    return a;
  }
  function addHint(li) {
    if (li.querySelector(".decode-hint") || !li.querySelector(".badge")) return;
    const d = typeof decodeText === "function" && decodeText(li.querySelector(".ing-qty")?.textContent || "");
    if (d && d.term !== "bas itna") li.append(hint(d));
  }

  // ---------- andaaz meter: how much of this recipe was never measured ----------
  function meter(recipe) {
    const side = recipe.querySelector(".side");
    if (!side || side.querySelector(".meter")) return;
    const ings = recipe.querySelectorAll(".ingredients li").length;
    const vagueIngs = recipe.querySelectorAll(".ingredients li .badge").length;
    const steps = recipe.querySelectorAll(".steps > li").length;
    const vagueSteps = recipe.querySelectorAll(".steps > li.vague").length;
    const total = ings + steps;
    if (!total) return;
    const pct = Math.round(((vagueIngs + vagueSteps) / total) * 100);
    const C = 2 * Math.PI * 34;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 80 80");
    svg.setAttribute("aria-hidden", "true");
    for (const [cls, dash] of [["meter-track", C], ["meter-fill", (pct / 100) * C]]) {
      const c = document.createElementNS(ns, "circle");
      c.setAttribute("cx", "40"); c.setAttribute("cy", "40"); c.setAttribute("r", "34");
      c.setAttribute("class", cls);
      c.style.strokeDasharray = `${dash} ${C}`;
      svg.append(c);
    }
    const ring = el("div", "meter-ring");
    ring.append(svg, el("span", "meter-pct", `${pct}%`));
    const body = el("div", "meter-body");
    body.append(
      el("h3", null, "Andaaz meter"),
      el("p", "small", `${pct}% of this recipe was never measured out loud.`),
      el("p", "meter-line", `${vagueIngs} of ${ings} ingredients by andaaz`),
      el("p", "meter-line", `${vagueSteps} of ${steps} steps shown, not said`));
    const card = el("section", "card meter no-print");
    card.append(ring, body);
    side.append(card);
  }

  // ---------- count-up numbers ----------
  function countUp(scope) {
    for (const n of scope.querySelectorAll("[data-count]:not([data-counted])")) {
      n.dataset.counted = "1";
      const end = Number(n.dataset.count);
      if (reduced || !end) { n.textContent = end; continue; }
      n.textContent = "0";
      const run = () => {
        const t0 = performance.now();
        const step = (t) => {
          const p = Math.min(1, (t - t0) / 1400);
          n.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      };
      if (!("IntersectionObserver" in window)) { run(); continue; }
      const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); run(); } });
      o.observe(n);
    }
  }

  // ---------- drag over the upload box ----------
  function enhanceUpload(scope) {
    const drop = scope.querySelector(".drop");
    if (!drop || drop.dataset.ui) return;
    drop.dataset.ui = "1";
    const input = drop.querySelector("input[type=file]") || document.getElementById(drop.getAttribute("for") || "");
    const on = (e) => { e.preventDefault(); drop.classList.add("over"); };
    const off = () => drop.classList.remove("over");
    drop.addEventListener("dragenter", on);
    drop.addEventListener("dragover", on);
    drop.addEventListener("dragleave", off);
    drop.addEventListener("drop", (e) => {
      e.preventDefault(); off();
      if (input && e.dataTransfer?.files?.length) {
        input.files = e.dataTransfer.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  }

  // ---------- nav highlight ----------
  function markNav() {
    const hash = location.hash || "#/";
    for (const a of document.querySelectorAll(".topbar nav a")) {
      const target = a.getAttribute("href");
      const here = hash === target || (target !== "#/" && hash.startsWith(`${target}/`));
      if (here) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    }
  }

  // ---------- run after every render ----------
  let lastHash = null;
  function enhance() {
    if (location.hash !== lastHash) {
      lastHash = location.hash;
      app.classList.remove("page-enter");
      void app.offsetWidth; // restart the animation
      if (!reduced) app.classList.add("page-enter");
      markNav();
    }
    reveal(app);
    enhanceRecipe(app);
    enhanceUpload(app);
    countUp(app);
    onScroll();
  }
  new MutationObserver(() => requestAnimationFrame(enhance)).observe(app, { childList: true, subtree: true });
  addEventListener("hashchange", markNav);
  enhance();

  // ---------- pointer glow on cards, ripple on buttons ----------
  document.addEventListener("pointermove", (e) => {
    const c = e.target.closest?.(".card, .learn-card");
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", `${e.clientX - r.left}px`);
    c.style.setProperty("--my", `${e.clientY - r.top}px`);
  }, { passive: true });
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest?.(".btn");
    if (!b || reduced || b.disabled) return;
    const r = b.getBoundingClientRect();
    const size = Math.max(r.width, r.height);
    const dot = el("span", "ripple");
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    b.append(dot);
    setTimeout(() => dot.remove(), 700);
  });

  // ---------- 3D tilt on cards, and buttons that lean toward the pointer ----------
  const TILT = ".learn-card, .decoder-card, .how-item, .stat, .land-grid > a";
  let tilted = null;
  const fine = matchMedia("(pointer: fine)").matches;
  if (fine && !reduced) {
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest?.(TILT);
      if (tilted && tilted !== card) { tilted.style.transform = ""; tilted.style.transition = ""; tilted = null; }
      if (card) {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transition = "transform .12s ease-out, box-shadow .5s, border-color .4s";
        card.style.transform = `perspective(900px) rotateX(${(-py * 9).toFixed(2)}deg) rotateY(${(px * 11).toFixed(2)}deg) translateY(-4px) scale(1.015)`;
        tilted = card;
      }
      const btn = e.target.closest?.(".btn.cook-btn, .hero-ctas .btn, .intro-ctas .btn");
      document.querySelectorAll(".btn.magnet").forEach((b) => { if (b !== btn) { b.style.transform = ""; b.classList.remove("magnet"); } });
      if (btn) {
        const r = btn.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        btn.classList.add("magnet");
        btn.style.transform = `translate(${(dx * 0.18).toFixed(1)}px, ${(dy * 0.28).toFixed(1)}px)`;
      }
    }, { passive: true });
  }

  // ---------- the ⌘K button in the top bar ----------
  const nav = document.querySelector(".topbar nav");
  if (nav && typeof palette !== "undefined") {
    const k = el("button", "kbar-btn");
    k.type = "button";
    k.setAttribute("aria-label", "Search everything (Ctrl+K)");
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    k.append(el("span", "kbar-glyph", "⌕"), el("span", "kbar-text", "Search"), el("kbd", null, mac ? "⌘K" : "Ctrl K"));
    k.addEventListener("click", () => palette.open());
    nav.insertBefore(k, document.getElementById("theme-toggle"));
  }
})();
