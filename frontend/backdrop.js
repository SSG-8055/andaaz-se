// The moving kitchen behind the page: steam rising, and the spices of whatever recipe is open drifting past.
// Scrolling stirs them and the pointer pushes them aside. Near ones are bigger and faster than far ones. It stops for reduced motion, hidden tabs and cook mode, and has its own off switch.

const TURN = Math.PI * 2;
const oval = (c, x, w, t) => { c.beginPath(); c.ellipse(x, 0, w, t, 0, 0, TURN); c.fill(); };
const PAINT = {
  carrot(c, s) { c.strokeStyle = "#d2521f"; c.lineWidth = s * 0.2; c.beginPath(); c.arc(0, s, s * 1.2, -2.1, -1.05); c.stroke(); },
  cashew(c, s) { c.strokeStyle = "#d9b98a"; c.lineWidth = s * 0.5; c.beginPath(); c.arc(0, 0, s * 0.5, 0.3, 3.4); c.stroke(); },
  cardamom(c, s) {
    c.fillStyle = "#7d9a55"; oval(c, 0, s * 0.85, s * 0.38);
    c.strokeStyle = "#59733a"; c.lineWidth = 1; c.beginPath(); c.moveTo(-s * 0.8, 0); c.lineTo(s * 0.8, 0); c.stroke();
  },
  chilli(c, s) {
    c.strokeStyle = "#b8321f"; c.lineWidth = s * 0.28; c.beginPath(); c.arc(0, -s, s * 1.4, 0.95, 2.2); c.stroke();
    c.fillStyle = "#3f7a4a"; oval(c, s * 0.85, s * 0.2, s * 0.2);
  },
  leaf(c, s) {
    c.fillStyle = "#3f7a4a"; c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(0, -s * 0.75, s, 0); c.quadraticCurveTo(0, s * 0.75, -s, 0); c.fill();
  },
  rice(c, s) { c.fillStyle = "#c2a878"; oval(c, 0, s * 0.65, s * 0.16); },
  cumin(c, s) { c.fillStyle = "#7a5230"; oval(c, 0, s * 0.5, s * 0.14); },
  tea(c, s) { c.fillStyle = "#4a2c1a"; oval(c, 0, s * 0.2, s * 0.2); },
  haldi(c, s) { c.fillStyle = "#e0a100"; oval(c, 0, s * 0.22, s * 0.22); },
  anise(c, s) {
    c.fillStyle = "#8a5a33";
    for (let i = 0; i < 8; i++) { c.rotate(TURN / 8); oval(c, s * 0.5, s * 0.45, s * 0.15); }
  },
};
const HOME_SPICES = ["anise", "cardamom", "chilli", "haldi", "leaf", "cumin"];

const backdrop = (() => {
  const OFF_KEY = "andaaz-backdrop-off";
  const canvas = document.createElement("canvas");
  canvas.className = "backdrop";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const rand = (a, b) => a + Math.random() * (b - a);
  let kinds = HOME_SPICES;
  let bits = [];
  let puffs = [];
  let width = 0, height = 0, stir = 0, lastScroll = 0, last = 0, frame = 0;
  let off = false;
  const pointer = { x: -999, y: -999 };
  const dark = () => document.documentElement.dataset.theme === "dark";

  function scatter() {
    const n = Math.min(46, Math.max(16, Math.round((width * height) / 30000)));
    bits = Array.from({ length: n }, (_, i) => {
      const near = rand(0.45, 1.3); // depth
      return {
        kind: kinds[i % kinds.length], x: rand(0, width), y: rand(0, height), near, size: 16 * near, fall: rand(9, 18) * near,
        sway: rand(0, TURN), turn: rand(0, TURN), spin: rand(-0.4, 0.4), vx: 0, vy: 0,
      };
    });
    puffs = Array.from({ length: 9 }, () => ({ x: rand(0, width), life: rand(0, 1), r: rand(70, 150), speed: rand(0.05, 0.1) }));
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const reshuffle = innerWidth !== width; // phones change height as the address bar hides: keep the spices then
    width = innerWidth;
    height = innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (reshuffle) scatter();
    draw(0);
  }

  function draw(dt) {
    ctx.clearRect(0, 0, width, height);
    const night = dark();
    const warm = night ? "235,190,140" : "205,120,50";
    for (const p of puffs) {
      p.life += p.speed * dt;
      if (p.life > 1) { p.life = 0; p.x = rand(0, width); }
      const x = p.x + Math.sin(p.life * 6 + p.r) * 30;
      const y = height * (1.05 - p.life * 0.8);
      const r = p.r * (0.6 + p.life);
      const steam = ctx.createRadialGradient(x, y, 0, x, y, r);
      steam.addColorStop(0, `rgba(${warm},${(night ? 0.1 : 0.15) * Math.sin(p.life * Math.PI)})`);
      steam.addColorStop(1, `rgba(${warm},0)`);
      ctx.fillStyle = steam;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    stir *= Math.exp(-2.5 * dt);
    ctx.lineCap = "round";
    for (const b of bits) {
      b.sway += dt * 0.6;
      b.turn += (b.spin + stir * 0.02) * dt;
      const px = b.x - pointer.x, py = b.y - pointer.y, gap = Math.hypot(px, py) || 1;
      if (gap < 150) {
        b.vx += (px / gap) * (150 - gap) * 5 * dt;
        b.vy += (py / gap) * (150 - gap) * 5 * dt;
      }
      b.vx *= Math.exp(-1.6 * dt);
      b.vy *= Math.exp(-1.6 * dt);
      b.x += (Math.sin(b.sway) * 10 * b.near + b.vx) * dt;
      b.y += (b.fall - stir * b.near + b.vy) * dt;
      if (b.x < -30) b.x = width + 30;
      else if (b.x > width + 30) b.x = -30;
      if (b.y > height + 30) { b.y = -30; b.x = rand(0, width); }
      else if (b.y < -30) { b.y = height + 30; b.x = rand(0, width); }
      // Fainter behind the text in the middle, stronger in the margins.
      const edge = Math.min(1, Math.abs(b.x - width / 2) / (width / 2));
      ctx.globalAlpha = (night ? 0.5 : 0.42) * (0.4 + 0.6 * edge) * Math.min(1, b.near);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.turn);
      PAINT[b.kind](ctx, b.size);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  const moving = () => !off && !calm.matches && !document.hidden;
  function loop(now) {
    frame = requestAnimationFrame(loop);
    if (now - last < 32) return; // 30 frames a second is plenty, and kinder to batteries
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!document.querySelector("dialog[open]") && !document.body.classList.contains("intro-open")) draw(dt); // nothing to draw behind cook mode or the intro
  }
  function update() {
    cancelAnimationFrame(frame);
    canvas.hidden = off;
    if (moving()) frame = requestAnimationFrame(loop);
    else if (!off) draw(0); // a still picture
  }

  return {
    start(button) {
      off = recall(OFF_KEY) === true;
      document.body.prepend(canvas);
      const label = () => { button.textContent = off ? "Turn background on" : "Turn background off"; };
      button.addEventListener("click", () => { off = !off; remember(OFF_KEY, off || null); label(); update(); });
      label();
      addEventListener("resize", resize);
      addEventListener("scroll", () => {
        if (moving()) stir = Math.max(-260, Math.min(260, stir + (scrollY - lastScroll) * 0.8));
        lastScroll = scrollY;
      }, { passive: true });
      addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
      document.addEventListener("pointerleave", () => { pointer.x = pointer.y = -999; });
      document.addEventListener("visibilitychange", update);
      new MutationObserver(() => { if (!off && !moving()) draw(0); }).observe(document.documentElement, { attributeFilter: ["data-theme"] });
      calm.addEventListener("change", update);
      resize();
      update();
    },
    // Swap in the spices of the recipe on screen.
    show(names = []) {
      const known = names.filter((n) => PAINT[n]);
      kinds = known.length ? known : HOME_SPICES;
      bits.forEach((b, i) => (b.kind = kinds[i % kinds.length]));
      if (!off && !moving()) draw(0);
    },
  };
})();

// Recipes made from a recording don't list their spices for us, so look for them in the ingredients.
const SPICE_WORDS = {
  carrot: /carrot|gajar/i, cashew: /cashew|almond|\bnuts?\b/i, cardamom: /cardamom|elaichi/i, chilli: /chill?i/i,
  leaf: /leaf|leaves|coriander|mint|methi|spinach/i, rice: /\brice\b|poha/i, cumin: /cumin|jeera/i, tea: /\btea\b/i,
  haldi: /turmeric|haldi|besan|saffron/i, anise: /anise|clove|garam/i,
};
function spicesFor(recipe) {
  const names = (recipe.ingredients || []).map((i) => i.name).join(" ");
  return recipe.backdrop || Object.keys(SPICE_WORDS).filter((k) => SPICE_WORDS[k].test(names));
}
