// The animated intro: a 30-second story of what Andaaz Se does.
// It opens on the first visit and at #/intro, and leads to the landing page (#/welcome). Click, tap or press → to move on, Esc to skip.

const INTRO_KEY = "andaaz-intro-seen";
let introTimer = null;
let introKeys = null;

function closeIntro() {
  clearTimeout(introTimer);
  if (introKeys) removeEventListener("keydown", introKeys);
  introKeys = null;
  document.querySelector(".intro")?.remove();
  document.body.classList.remove("intro-open");
}

function introScenes() {
  const words = (text, cls = "") => text.split(" ").map((w, i) =>
    h("span", { class: `w ${cls}`, style: `--i:${i}` }, w + " "));
  const bars = h("div", { class: "wave", "aria-hidden": "true" },
    Array.from({ length: 28 }, (_, i) => h("span", { style: `--i:${i};--h:${20 + ((i * 37) % 70)}%` })));
  const node = (label, sub, i) => h("div", { class: "pipe-node", style: `--i:${i}` },
    h("span", { class: "pipe-dot" }), h("strong", {}, label), h("span", { class: "small" }, sub));

  return [
    { ms: 3800, el: h("div", { class: "scene s-open" },
      h("p", { class: "intro-kicker" }, "Andaaz Se"),
      h("h2", {}, words("Every family has a recipe"), h("br"), words("that was never written down.", "accent"))) },

    { ms: 4600, el: h("div", { class: "scene s-voice" },
      bars,
      h("p", { class: "voice-line local" }, h("span", { class: "type", style: "--n:18" }, "घी डालो… बस इतना।")),
      h("p", { class: "voice-trans" }, "“Add the ghee… just this much.”")) },

    { ms: 4200, el: h("div", { class: "scene s-question" },
      h("h2", {}, "How much is ", h("em", {}, "“itna”"), "?"),
      h("div", { class: "guesses" },
        ["1 tsp?", "3 tbsp?", "half a cup?", "a katori?"].map((g, i) => h("span", { class: "guess", style: `--i:${i}` }, g)))) },

    { ms: 5600, el: h("div", { class: "scene s-pipe" },
      h("p", { class: "intro-kicker" }, "So we built something that listens and watches"),
      h("div", { class: "pipe" },
        h("div", { class: "pipe-line" }, h("span", { class: "pipe-glow" })),
        node("Video", "her kitchen, her words", 0),
        node("Amazon Transcribe", "Hindi speech → timed text", 1),
        node("Strands Agents", "writes steps, flags every andaaz", 2),
        node("Amazon S3", "video frames + recipe", 3),
        node("Recipe", "one you can follow", 4))) },

    { ms: 6000, el: h("div", { class: "scene s-morph" },
      h("div", { class: "morph-left" },
        h("p", { class: "small" }, "What she said · 0:19"),
        h("p", { class: "local morph-quote" }, "अब कड़ाही में घी डालो ", h("mark", {}, "बस इतना"))),
      h("div", { class: "morph-arrow", "aria-hidden": "true" }, "→"),
      h("div", { class: "morph-card" },
        h("p", { class: "small" }, "Step 2"),
        h("p", { class: "morph-step" }, "Heat ghee in a kadhai."),
        h("div", { class: "morph-frame" }, h("span", {}, "▶ 0:19")),
        h("p", { class: "morph-cue" }, h("strong", {}, "Seen in the video: "), "about 3 heaped tablespoons, enough to coat the base."))) },

    { ms: 7000, el: h("div", { class: "scene s-end" },
      h("p", { class: "intro-logo" }, "Andaaz ", h("em", {}, "Se")),
      h("p", { class: "intro-tag" }, "Dadi never measured. Now you don't have to guess."),
      h("div", { class: "intro-ctas" },
        h("a", { class: "btn cook-btn", href: "#/welcome" }, "Come in"),
        h("a", { class: "btn ghost", href: "#/demo" }, "See a sample recipe"),
        h("a", { class: "btn ghost", href: "#/upload" }, "Upload a video"),
        h("a", { class: "btn ghost", href: "#/decoder" }, "Decode a phrase")),
      h("button", { class: "link", type: "button", "data-replay": "1" }, "↺ Watch again")) },
  ];
}

function showIntro() {
  closeIntro();
  remember(INTRO_KEY, true);
  app.replaceChildren();
  const scenes = introScenes();
  const timer = h("div", { class: "intro-timer" }, h("span"));
  const dots = h("div", { class: "intro-dots" }, scenes.map((_, i) =>
    h("button", { type: "button", "aria-label": `Scene ${i + 1}`, onclick: (e) => { e.stopPropagation(); go(i); } })));
  const skip = h("a", { class: "intro-skip", href: "#/welcome" }, "Skip intro");
  const stage = h("div", { class: "intro-stage" }, scenes.map((s) => s.el));
  const root = h("div", { class: "intro", role: "dialog", "aria-label": "What Andaaz Se does" },
    h("div", { class: "intro-bg", "aria-hidden": "true" }), timer, stage, dots, skip);
  let at = -1;

  function go(i) {
    clearTimeout(introTimer);
    if (i >= scenes.length) return (location.hash = "#/welcome");
    at = Math.max(0, Math.min(scenes.length - 1, i));
    scenes.forEach((s, k) => s.el.classList.toggle("on", k === at));
    [...dots.children].forEach((d, k) => d.classList.toggle("on", k === at));
    const bar = timer.firstChild;
    bar.style.transition = "none";
    bar.style.width = "0";
    const ms = scenes[at].ms;
    root.classList.toggle("ended", !ms);
    if (ms) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        bar.style.transition = `width ${ms}ms linear`;
        bar.style.width = "100%";
      }));
      introTimer = setTimeout(() => go(at + 1), ms);
    }
  }

  root.addEventListener("click", (e) => {
    if (e.target.closest("[data-replay]")) return go(0);
    if (e.target.closest("a, button")) return;
    if (scenes[at].ms) go(at + 1);
  });
  introKeys = (e) => {
    if (e.key === "Escape") location.hash = "#/welcome";
    else if (e.key === " " && e.target.closest?.("a, button")) return; // let a focused button be pressed
    else if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(at + 1); }
    else if (e.key === "ArrowLeft") go(at - 1);
  };
  addEventListener("keydown", introKeys);
  document.body.append(root);
  document.body.classList.add("intro-open");
  go(0);
}
