// The landing page (#/welcome), where the intro ends. Three small demos that really run, then a way in:
// drag between what she said and what you get, tap a vague phrase to decode it, and watch the eye judge a pan.

function showLanding() {
  app.replaceChildren(h("div", { class: "landing" },
    h("section", { class: "land-hero" },
      h("p", { class: "eyebrow" }, "For every recipe that lives in someone's hands"),
      h("h1", {}, "She knows by heart.", h("br"), h("em", {}, "Now you can know by sight.")),
      h("p", { class: "lede" }, "Film someone you love while they cook. Andaaz Se turns their words and their hands into a recipe you can follow, and never makes up a measurement."),
      h("div", { class: "hero-ctas" },
        h("a", { class: "btn cook-btn", href: "#/upload" }, "Start with a video"),
        h("a", { class: "btn ghost", href: "#/demo" }, "See a finished recipe")),
      landCompare()),

    landSection("It listens", "Half the recipe is in words like these.",
      "Tap a highlighted phrase. The app flags each one instead of guessing a number, then looks at the video for the answer.", landPhrases()),
    landSection("It watches", "It learns what “ready” looks like.",
      "Roast the pan and the eye decides. In cook mode it does the same through your camera, and learns from your own pans.", landPan(), true),
    landSection("It cooks with you", "Big steps. Honest timers.",
      "A timer can't know your stove. So it never says “done”. It says “check now”, and tells you what she would look for.", landTimer()),

    h("section", { class: "land-paths" },
      h("h2", {}, "Where would you like to start?"),
      h("div", { class: "land-grid" }, [
        ["#/upload", "🎥", "I have a video", "Upload it and get a recipe with her words, her cues and the moments that matter."],
        ["#/learn", "🍳", "I want to learn", `${LIBRARY.length} practice recipes. Each one teaches a cue you can see, hear or smell.`],
        ["#/vision", "👁️", "Show me the AI", "Teach the computer what a ready pan looks like, right in your browser."],
      ].map(([href, icon, title, text]) => h("a", { class: "learn-card", href },
        h("span", { class: "learn-emoji", "aria-hidden": "true" }, icon), h("h3", {}, title), h("p", {}, text))))),

    h("section", { class: "land-end" },
      h("h2", {}, "Ask her to cook it ", h("em", {}, "one more time.")),
      h("p", { class: "lede" }, "And this time, press record."),
      h("a", { class: "btn cook-btn", href: "#/upload" }, "Make the first recipe"),
      h("p", {}, h("a", { href: "#/intro" }, "↺ Watch the intro again")))));
}

function landSection(kicker, title, text, demo, flip) {
  return h("section", { class: `land-row${flip ? " flip" : ""}` },
    h("div", { class: "land-copy" }, h("p", { class: "land-kicker" }, kicker), h("h2", {}, title), h("p", { class: "lede" }, text)),
    h("div", { class: "card land-demo" }, demo));
}

// What she said on one side, what you get on the other, with a handle to drag between them.
// It shows each side in turn until you take the handle.
function landCompare() {
  const range = h("input", { type: "range", min: 0, max: 100, value: 100, "aria-label": "Compare what she said with the recipe" });
  const box = h("div", { class: "land-compare" },
    h("div", { class: "land-side land-said" },
      h("span", { class: "pill" }, "What she said"),
      h("p", { class: "local" }, "अब कड़ाही में घी डालो, ", h("mark", {}, "बस इतना"), "। दूध तब डालना जब गाजर ", h("mark", {}, "ऐसी दिखे"), "।")),
    h("div", { class: "land-side land-got" },
      h("span", { class: "pill pill-ready" }, "What you get"),
      h("p", {}, h("strong", {}, "Heat the ghee. "), "About 3 heaped tablespoons, enough to coat the base."),
      h("p", {}, h("strong", {}, "Then the milk, "), "when the carrots are soft, glossy and shrunk to two-thirds.")),
    h("span", { class: "land-handle", "aria-hidden": "true" }, "↔"), range);
  const move = () => box.style.setProperty("--cut", `${range.value}%`);
  let timer = 0;
  const stop = () => clearInterval(timer);
  range.addEventListener("pointerdown", stop);
  range.addEventListener("input", () => { stop(); move(); }); // only a person fires this
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) range.value = 50;
  else {
    let step = -2;
    let hold = 70; // time to read one side before the handle crosses
    timer = setInterval(() => {
      if (!box.isConnected) return stop();
      if (document.hidden || hold-- > 0) return;
      range.value = Number(range.value) + step;
      if (range.value <= 0 || range.value >= 100) { step = -step; hold = 110; }
      move();
    }, 40);
  }
  move();
  return h("div", {}, box, h("p", { class: "small center" }, "Drag to compare. From our sample recipe, gajar ka halwa."));
}

function landPhrases() {
  const line = ["Pehle ", "thoda sa", " ghee, phir ", "ek katori", " besan. ", "Dheemi aanch", " pe bhuno, ", "sunhera hone tak", "."];
  const out = h("div", { class: "land-answer", role: "status" });
  const buttons = [];
  const pick = (term) => {
    const d = DECODER.find((x) => x.term === term);
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.term === term)));
    out.replaceChildren(h("strong", {}, `${d.means}. `), h("span", {}, `Usually: ${d.approx}.`), h("p", { class: "small" }, d.cue));
  };
  const sentence = h("p", { class: "land-sentence" }, line.map((part, i) => {
    if (i % 2 === 0) return part;
    const b = h("button", { class: "land-phrase", type: "button", "data-term": part.toLowerCase(), onclick: () => pick(part.toLowerCase()) }, part);
    buttons.push(b);
    return b;
  }));
  pick("thoda sa");
  return [sentence, out, h("a", { href: "#/decoder" }, "Decode your own sentence →")];
}

// The same eye as cook mode, taught three pans in advance. It roasts by itself until you take the slider.
function landPan() {
  const canvas = h("canvas", { width: 280, height: 280, role: "img", "aria-label": "A drawn pan of besan" });
  const range = h("input", { type: "range", min: 0, max: 100, value: 4, "aria-label": "Roast the pan" });
  const verdict = h("strong", { class: "land-verdict" });
  const read = (roast) => { drawPan(canvas, roast); return readPan(eyePixels(canvas)); };
  const taught = [[0.08, "not_yet"], [0.4, "ready"], [0.85, "gone_past"]].map(([roast, label]) => ({ label, f: read(roast) }));
  const draw = () => {
    const judged = judgePan(read(range.value / 100), taught);
    verdict.textContent = EYE_LABELS[judged.verdict] || "Not sure";
    verdict.dataset.verdict = judged.verdict;
  };

  let timer = 0;
  const stop = () => clearInterval(timer);
  range.addEventListener("pointerdown", stop);
  range.addEventListener("input", () => { stop(); draw(); }); // only a person fires this
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) range.value = 40;
  else {
    let seen = false; // roast only while it is on screen
    new IntersectionObserver(([e]) => (seen = e.isIntersecting)).observe(canvas);
    let hold = 0;
    timer = setInterval(() => {
      if (!canvas.isConnected) return stop();
      if (!seen || document.hidden || hold-- > 0) return;
      const next = Number(range.value) + 1;
      range.value = next > 100 ? 0 : next;
      if (next === 40) hold = 14; // linger where it is right
      draw();
    }, 110);
  }
  draw();
  return h("div", { class: "land-pan" }, canvas,
    h("label", {}, verdict, range, h("span", { class: "small lab-ends" }, h("span", {}, "raw"), h("span", {}, "burnt"))));
}

function landTimer() {
  const clock = h("span", { class: "land-clock" }, "0:05");
  const cue = h("p", { role: "status" }, "Roast the carrots on low heat, stirring.");
  const button = h("button", { class: "btn", type: "button" }, "Start a 5-second timer");
  const box = h("div", { class: "land-timer" }, h("p", { class: "small" }, "Step 3 of 8"), clock, cue, button);
  button.addEventListener("click", () => {
    const ends = Date.now() + 5000;
    button.disabled = true;
    box.classList.remove("rang");
    cue.textContent = "Roast the carrots on low heat, stirring.";
    clock.textContent = "0:05";
    const timer = setInterval(() => {
      const left = Math.ceil((ends - Date.now()) / 1000);
      if (!box.isConnected) return clearInterval(timer);
      if (left > 0) return (clock.textContent = fmtTime(left));
      clearInterval(timer);
      box.classList.add("rang");
      clock.textContent = "Check now";
      cue.textContent = "Has the colour deepened, and is the raw smell gone? If not, keep stirring.";
      button.disabled = false;
      button.textContent = "Again";
    }, 200);
  });
  return box;
}
