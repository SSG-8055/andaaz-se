// The 3D intro: a few thousand grains of spice, in 3D, that tell the story of Andaaz Se.
// They swirl like a galaxy, write "बस इतना", ask "कितना?", become a sound ring and a kadhai, and end as the logo.
// Move the pointer through them to push them around. It opens when the site's link is opened, and at #/intro.
// Click, tap or press → to move on, ← to go back, Esc to skip. Plain canvas, no libraries.

const INTRO_KEY = "andaaz-intro-seen";
let introTimer = null;
let introKeys = null;
let introStop = null;

function closeIntro() {
  clearTimeout(introTimer);
  introStop?.();
  introStop = null;
  if (introKeys) removeEventListener("keydown", introKeys);
  introKeys = null;
  document.querySelector(".intro")?.remove();
  document.body.classList.remove("intro-open");
}

// ---------- shapes: each returns N points [x, y, z] in pixels around the centre ----------
const introRand = (() => { let s = 42; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

function shapeGalaxy(N, R) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const arm = i % 3, d = Math.pow(introRand(), 0.55);
    const r = R * (0.06 + d);
    const a = d * 5.2 + (arm * Math.PI * 2) / 3 + (introRand() - 0.5) * 0.7 * (1 - d * 0.5);
    pts.push([Math.cos(a) * r, (introRand() - 0.5) * R * 0.12 * (1.2 - d), Math.sin(a) * r]);
  }
  return pts;
}

function shapeText(N, text, font, width) {
  const W = 1200, H = 420;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.font = font;
  const m = x.measureText(text).width || 1;
  const size = Math.min(300, (300 * (W * 0.9)) / m);
  x.font = font.replace("300px", `${Math.floor(size)}px`);
  x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff";
  x.fillText(text, W / 2, H / 2);
  const data = x.getImageData(0, 0, W, H).data;
  const found = [];
  for (let py = 0; py < H; py += 3) for (let px = 0; px < W; px += 3) if (data[(py * W + px) * 4 + 3] > 140) found.push([px, py]);
  if (!found.length) return shapeGalaxy(N, width / 2);
  const k = width / W;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const [px, py] = found[Math.floor(introRand() * found.length)];
    pts.push([(px - W / 2 + introRand() * 2) * k, (py - H / 2 + introRand() * 2) * k, (introRand() - 0.5) * Math.min(36, width * 0.035)]);
  }
  return pts;
}

function shapeRing(N, R) {
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = introRand() * Math.PI * 2, p = introRand() * Math.PI * 2, r = R * 0.07 * Math.sqrt(introRand());
    pts.push([(R + r * Math.cos(p)) * Math.cos(t), (R + r * Math.cos(p)) * Math.sin(t), r * Math.sin(p)]);
  }
  return pts;
}

// A kadhai: a shallow bowl, a rim, two handles, and steam (marked so it can rise).
function shapeKadhai(N, R) {
  const pts = [], steam = [];
  for (let i = 0; i < N; i++) {
    const u = introRand(), t = introRand() * Math.PI * 2;
    if (u < 0.62) { const p = Math.acos(1 - introRand()); pts.push([R * Math.sin(p) * Math.cos(t), R * 0.5 * Math.cos(p) + R * 0.05, R * Math.sin(p) * Math.sin(t)]); }
    else if (u < 0.74) pts.push([R * 1.02 * Math.cos(t), R * 0.05 + (introRand() - 0.5) * 6, R * 1.02 * Math.sin(t)]);
    else if (u < 0.82) { const side = introRand() < 0.5 ? -1 : 1, r = R * 0.16; pts.push([side * (R * 1.12 + r * Math.cos(t) * 0.6), R * 0.02 + r * Math.sin(t) * 0.5, 0]); }
    else { steam.push(i); pts.push([(introRand() - 0.5) * R * 0.9, -R * 0.1, (introRand() - 0.5) * R * 0.6]); }
  }
  pts.steam = steam;
  return pts;
}

// ---------- the swarm ----------
function createSwarm(canvas, reduced) {
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  let W = 0, H = 0;
  const area = innerWidth * innerHeight;
  const N = reduced ? 1400 : Math.round(Math.min(3200, Math.max(1800, area / 420)));
  const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N);
  const VX = new Float32Array(N), VY = new Float32Array(N), VZ = new Float32Array(N);
  const TX = new Float32Array(N), TY = new Float32Array(N), TZ = new Float32Array(N);
  const K = new Float32Array(N), SZ = new Float32Array(N), C = new Uint8Array(N), STEAM = new Uint8Array(N);
  const PALETTE = [[209, 154, 120], [205, 176, 122], [236, 231, 223], [232, 120, 60], [143, 178, 147]];
  const WEIGHTS = [0.34, 0.28, 0.2, 0.12, 0.06];
  const STYLES = PALETTE.map(([r, g, b]) => Array.from({ length: 10 }, (_, a) => `rgba(${r},${g},${b},${((a + 1) / 10).toFixed(2)})`));
  for (let i = 0; i < N; i++) {
    const a = introRand() * Math.PI * 2, d = 900 + introRand() * 2200;
    X[i] = Math.cos(a) * d; Y[i] = (introRand() - 0.5) * 1400; Z[i] = 1500 + introRand() * 3000; // far away, flying in
    K[i] = 0.018 + introRand() * 0.03;
    SZ[i] = 0.8 + Math.pow(introRand(), 3) * 2.6;
    let u = introRand(), c = 0; while (u > WEIGHTS[c] && c < WEIGHTS.length - 1) { u -= WEIGHTS[c]; c++; }
    C[i] = c;
  }
  const state = { mode: "spin", tilt: 0.95, spin: 0.18, wave: false, mx: 0, my: 0, px: -9999, py: -9999, push: 1, y0: 0, sway: 0.2 };
  let raf = 0, t0 = performance.now(), rot = 0, last = t0;

  function resize() {
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#0e0d0b"; ctx.fillRect(0, 0, W, H);
  }
  resize();
  addEventListener("resize", resize);
  const move = (e) => { state.px = e.clientX; state.py = e.clientY; state.mx = e.clientX / W - 0.5; state.my = e.clientY / H - 0.5; };
  const leave = () => { state.px = state.py = -9999; };
  addEventListener("pointermove", move, { passive: true });
  document.addEventListener("pointerleave", leave);

  function frame(now) {
    const dt = Math.min(50, now - last) / 16.67; last = now;
    const t = (now - t0) / 1000;
    rot += (state.mode === "spin" ? state.spin * 0.016 * dt : 0);
    const ay = (state.mode === "spin" ? rot : Math.sin(t * 0.6) * state.sway * Math.min(1, W / 900)) + state.mx * 0.7;
    const ax = state.tilt + state.my * 0.45;
    const cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
    const F = 900, cxs = W / 2, cys = H / 2 + state.y0;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = reduced ? "#0e0d0b" : "rgba(14,13,11,0.3)"; // the low alpha leaves soft trails
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    const damp = Math.pow(0.86, dt), R2 = 110 * 110;
    for (let i = 0; i < N; i++) {
      let tx = TX[i], ty = TY[i], tz = TZ[i];
      if (state.wave) { const a = Math.atan2(ty, tx); const k = 1 + 0.13 * Math.sin(a * 9 + t * 5) * (0.6 + 0.4 * Math.sin(t * 2.3)); tx *= k; ty *= k; }
      if (STEAM[i]) { const life = ((t * 0.35 + i * 0.137) % 1); ty = TY[i] - life * 260; tx = TX[i] + Math.sin(t * 2 + i) * 18 * life; }
      const k = reduced ? 1 : K[i] * dt;
      VX[i] = (VX[i] + (tx - X[i]) * k) * damp; VY[i] = (VY[i] + (ty - Y[i]) * k) * damp; VZ[i] = (VZ[i] + (tz - Z[i]) * k) * damp;
      X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt;
      const x1 = X[i] * cy - Z[i] * sy, z1 = X[i] * sy + Z[i] * cy;
      const y2 = Y[i] * cx - z1 * sx, z2 = Y[i] * sx + z1 * cx;
      const s = F / (F + z2);
      if (s <= 0 || s > 6) continue;
      const px = cxs + x1 * s, py = cys + y2 * s;
      if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue;
      const dx = px - state.px, dy = py - state.py, d2 = dx * dx + dy * dy;
      if (d2 < R2 && !reduced) { const f = (1 - d2 / R2) * 2.4 * state.push; const d = Math.sqrt(d2) || 1; VX[i] += (dx / d) * f; VY[i] += (dy / d) * f; }
      const size = SZ[i] * s;
      const alpha = Math.max(0, Math.min(9, Math.floor((STEAM[i] ? 0.45 : 0.95) * s * 7)));
      ctx.fillStyle = STYLES[C[i]][alpha];
      ctx.fillRect(px, py, size, size);
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    N,
    get size() { return { W, H }; },
    shape(pts, opts = {}) {
      Object.assign(state, { mode: "sway", tilt: 0, wave: false, y0: 0, push: 1, sway: 0.2 }, opts);
      STEAM.fill(0);
      for (const i of pts.steam || []) STEAM[i] = 1;
      for (let i = 0; i < N; i++) { TX[i] = pts[i][0]; TY[i] = pts[i][1]; TZ[i] = pts[i][2]; }
    },
    burst(power = 14) {
      if (reduced) return;
      for (let i = 0; i < N; i++) { VX[i] += (introRand() - 0.5) * power; VY[i] += (introRand() - 0.5) * power; VZ[i] += (introRand() - 0.5) * power * 2; }
    },
    stop() {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
    },
  };
}

// ---------- the story ----------
function introScenes(swarm) {
  const { W, H } = swarm.size;
  const N = swarm.N;
  const R = Math.min(W * 0.4, H * 0.32);
  const textW = Math.min(W * 0.86, 1050);
  const deva = (t) => shapeText(N, t, `400 300px "Tiro Devanagari Hindi", "Noto Serif Devanagari", serif`, textW);
  const up = -H * 0.08;
  return [
    { ms: 5200, kicker: "A story in spices", title: "Every family has a recipe", em: "that was never written down.",
      go: () => swarm.shape(shapeGalaxy(N, R * 1.15), { mode: "spin", tilt: 1.12, spin: 0.22, y0: -H * 0.13 }) },
    { ms: 4800, kicker: "Dadi, every single time", title: "“Ghee daalo… bas itna.”", em: "Just this much.",
      go: () => { swarm.burst(16); swarm.shape(deva("बस इतना"), { y0: up }); } },
    { ms: 4600, kicker: "The question every grandchild asks", title: "How much is", em: "“itna”?",
      go: () => { swarm.burst(22); swarm.shape(deva("कितना ?"), { y0: up }); } },
    { ms: 5000, kicker: "So we built something that listens", title: "It hears every word.", em: "In Hindi. In Hinglish.", chip: ["Amazon Transcribe", "speech → timed words"],
      go: () => { swarm.burst(12); swarm.shape(shapeRing(N, R * 0.7), { tilt: 0.35, wave: true, y0: -H * 0.15, sway: 0.35 }); } },
    { ms: 5400, kicker: "And watches", title: "It watches her hands", em: "and the kadhai.", chip: ["Strands Agents", "writes the recipe · reads the video"],
      go: () => { swarm.burst(12); swarm.shape(shapeKadhai(N, R * 0.82), { tilt: -0.42, y0: -H * 0.17, sway: 0.45 }); } },
    { ms: 5200, kicker: "Then it tells you", title: "“bas itna” ≈ 3 heaped tbsp", em: "seen in the video at 0:19.", chip: ["Amazon S3", "every frame, every recipe"],
      go: () => { swarm.burst(18); swarm.shape(shapeText(N, "≈ 3 tbsp", `italic 400 300px "Instrument Serif", Georgia, serif`, textW * 0.85), { y0: up }); } },
    { ms: 0, end: true,
      go: () => { swarm.burst(26); swarm.shape(shapeText(N, "Andaaz Se", `italic 400 300px "Instrument Serif", Georgia, serif`, Math.min(W * 0.9, 1150)), { y0: -H * 0.12, push: 1.6, sway: 0.12 }); } },
  ];
}

function introCaption(scene) {
  if (scene.end) {
    return h("div", { class: "i3-cap i3-end" },
      h("p", { class: "i3-tag" }, "Dadi never measured. ", h("em", {}, "Now you don't have to guess.")),
      h("div", { class: "intro-ctas" },
        h("a", { class: "btn cook-btn", href: "#/welcome" }, "Come in →"),
        h("a", { class: "btn ghost", href: "#/demo" }, "See a sample recipe"),
        h("a", { class: "btn ghost", href: "#/upload" }, "Upload a video")),
      h("p", { class: "i3-hint" }, "Move your cursor through the spices · ", h("button", { class: "link", type: "button", "data-replay": "1" }, "↺ Watch again")));
  }
  const letters = (text, cls) => h("span", { class: cls }, [...text].map((ch, i) =>
    h("span", { class: "i3-ch", style: `--i:${i}` }, ch === " " ? "\u00a0" : ch)));
  return h("div", { class: "i3-cap" },
    h("p", { class: "i3-kicker" }, scene.kicker),
    h("h2", {}, letters(scene.title, "i3-line"), h("br"), letters(scene.em, "i3-line i3-em")),
    scene.chip ? h("p", { class: "i3-chip" }, h("strong", {}, scene.chip[0]), h("span", {}, scene.chip[1])) : null);
}

async function showIntro() {
  closeIntro();
  remember(INTRO_KEY, true);
  app.replaceChildren();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = h("canvas", { class: "i3-canvas", "aria-hidden": "true" });
  const capHolder = h("div", { class: "i3-caps", "aria-live": "polite" });
  const timer = h("div", { class: "intro-timer" }, h("span"));
  const dots = h("div", { class: "intro-dots" });
  const skip = h("a", { class: "intro-skip", href: "#/welcome" }, "Skip intro");
  const root = h("div", { class: "intro i3", role: "dialog", "aria-label": "What Andaaz Se does" },
    canvas, h("div", { class: "i3-vignette", "aria-hidden": "true" }), capHolder, timer, dots, skip);
  document.body.append(root);
  document.body.classList.add("intro-open");

  const swarm = createSwarm(canvas, reduced);
  let alive = true;
  introStop = () => { alive = false; swarm.stop(); };
  // The Hindi and serif letters must be loaded before they can be turned into points.
  await Promise.race([
    Promise.all([
      document.fonts?.load(`400 100px "Tiro Devanagari Hindi"`, "बस इतना कितना"),
      document.fonts?.load(`italic 400 100px "Instrument Serif"`, "Andaaz Se"),
    ]),
    sleep(1500),
  ]).catch(() => {});
  if (!alive) return;

  const scenes = introScenes(swarm);
  dots.replaceChildren(...scenes.map((_, i) =>
    h("button", { type: "button", "aria-label": `Scene ${i + 1}`, onclick: (e) => { e.stopPropagation(); go(i); } })));
  let at = -1;

  function go(i) {
    clearTimeout(introTimer);
    if (i >= scenes.length) return (location.hash = "#/welcome");
    at = Math.max(0, Math.min(scenes.length - 1, i));
    const scene = scenes[at];
    scene.go();
    capHolder.replaceChildren(introCaption(scene));
    [...dots.children].forEach((d, k) => d.classList.toggle("on", k === at));
    root.classList.toggle("ended", !scene.ms);
    const bar = timer.firstChild;
    bar.style.transition = "none";
    bar.style.width = "0";
    if (scene.ms) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        bar.style.transition = `width ${scene.ms}ms linear`;
        bar.style.width = "100%";
      }));
      introTimer = setTimeout(() => go(at + 1), scene.ms);
    }
  }

  root.addEventListener("click", (e) => {
    if (e.target.closest("[data-replay]")) return go(0);
    if (e.target.closest("a, button")) return;
    if (scenes[at]?.ms) go(at + 1);
  });
  introKeys = (e) => {
    if (e.key === "Escape") location.hash = "#/welcome";
    else if (e.key === " " && e.target.closest?.("a, button")) return; // let a focused button be pressed
    else if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(at + 1); }
    else if (e.key === "ArrowLeft") go(at - 1);
  };
  addEventListener("keydown", introKeys);
  go(0);
}
