// Cook mode: one step at a time, big enough to read from the stove, hands-free when you want it.
// Timers never say "done". They say "check now" and repeat the cook's own cue.

// "10-15 min" -> 600. The low end, because that is when to start looking.
function timerSeconds(text) {
  const unit = "(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\\b";
  const m = String(text || "").match(
    new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:(?:-|–|to)\\s*\\d+(?:\\.\\d+)?\\s*)?${unit}(?:\\s*(?:and\\s*)?(\\d+)\\s*m)?`, "i"));
  if (!m) return null;
  const u = m[2][0].toLowerCase();
  if (u === "h") return Math.round(m[1] * 3600 + (m[3] || 0) * 60);
  return Math.round(m[1] * (u === "m" ? 60 : 1));
}

// Hindi, Hinglish and English. Checked in order.
const VOICE_COMMANDS = [
  ["replay", ["phir se", "fir se", "dobara", "again", "repeat", "फिर से", "दोबारा"]],
  ["back", ["peeche", "piche", "back", "पीछे", "बैक"]],
  ["timer", ["timer", "टाइमर"]],
  ["next", ["aage", "next", "आगे", "नेक्स्ट"]],
];
const voiceCommand = (said) =>
  (VOICE_COMMANDS.find(([, words]) => words.some((w) => said.toLowerCase().includes(w))) || [null])[0];

const RESUME_HOURS = 12;

function openCookMode({ id, localId, onFinish, reminder, recipe, scale, videoUrl, freshVideoUrl, cookName, notes, framesFor }) {
  const steps = recipe.steps || [];
  const timers = new Map(); // step n -> { endsAt, rang }
  let at = 0; // 0 is the "get ready" page, then one page per step
  const placeKey = `andaaz-cook-${id || localId}`;
  const savePlace = () => remember(placeKey, at || timers.size ? { at, timers: [...timers], savedAt: Date.now() } : null);
  let audio = null;
  let clipEnd = Infinity;
  let closed = false;

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canSpeak = "speechSynthesis" in window;
  let listener = null;

  const video = videoUrl ? h("video", { src: videoUrl, controls: true, playsinline: true, preload: "metadata" }) : null;
  const videoBox = h("div", { class: "cook-video", hidden: true }, video);
  const page = h("div", { class: "cook-page" });
  const timerBar = h("div", { class: "cook-timers", role: "status" });
  const count = h("span", { class: "muted" });
  const status = h("p", { class: "cook-status muted", role: "status" });
  const back = h("button", { class: "btn ghost", type: "button", onclick: () => go(at - 1) }, "Back");
  const next = h("button", { class: "btn", type: "button", onclick: () => go(at + 1) }, "Next");
  const voice = Recognition
    ? h("button", { class: "btn ghost", type: "button", "aria-pressed": "false", onclick: toggleVoice }, "Voice: off") : null;

  const dialog = h("dialog", { class: "cook", "aria-label": `Cook ${recipe.title}` },
    h("div", { class: "cook-top" }, count, h("span", { class: "cook-tools" }, voice,
      h("button", { class: "btn ghost", type: "button", onclick: () => tryClose() }, "Close"))),
    timerBar,
    h("div", { class: "cook-scroll" }, videoBox, page),
    status,
    h("div", { class: "cook-nav" }, back, next));

  function go(to) {
    if (to > steps.length) return tryClose(true);
    at = Math.max(0, to);
    savePlace();
    if (video) video.pause();
    if (canSpeak) speechSynthesis.cancel();
    const step = steps[at - 1];
    count.textContent = step ? `Step ${at} of ${steps.length}` : recipe.title;
    back.disabled = at === 0;
    next.textContent = at === steps.length ? "Finish" : "Next";
    videoBox.hidden = !(step && video);
    if (step && video) {
      video.currentTime = step.start_sec;
      clipEnd = Infinity;
    }
    page.replaceChildren(...(step ? stepPage(step) : readyPage()));
    page.parentElement.scrollTop = 0;
  }

  function readyPage() {
    return [
      ...(reminder ? [h("p", { class: "cue" }, reminder)] : []),
      h("h2", {}, `Get these ready${scale === 1 ? "" : ` (${fmtScale(scale)})`}`),
      h("ul", { class: "cook-ready" }, (recipe.ingredients || []).map((i) => h("li", {}, h("label", {},
        h("input", { type: "checkbox" }), h("span", {}, h("strong", {}, i.name), ` · ${scaleQuantity(i.quantity, scale) || "?"}`, i.note ? ` · ${i.note}` : ""))))),
    ];
  }

  function stepPage(step) {
    const seconds = timerSeconds(step.duration);
    const frames = framesFor(step.n);
    return [
      h("p", { class: "cook-text" }, step.text),
      scale === 1 ? null : h("p", { class: "scale-note" }, `Making ${fmtScale(scale)}. ${SCALE_WARNING}`),
      h("div", { class: "step-meta" },
        step.heat ? h("span", { class: "chip" }, `${step.heat} heat`) : null,
        step.duration ? h("span", { class: "chip" }, step.duration) : null),
      step.quote ? h("blockquote", {}, h("span", { class: "who" }, `${cookName}: `), h("span", { class: "local" }, `“${step.quote}”`)) : null,
      step.cue_from_speech ? h("p", { class: "cue" }, h("strong", {}, "Look for: "), step.cue_from_speech) : null,
      frames.length ? h("div", { class: "frames" }, frames.map((f) =>
        h("div", { class: "frame" }, h("img", { src: f.src, alt: `Video frame at ${fmtTime(f.t)}` }), h("span", {}, fmtTime(f.t))))) : null,
      step.cue_from_video ? h("p", { class: "cue video-cue" }, h("strong", {}, "Seen in the video: "), step.cue_from_video) : null,
      h("div", { class: "cook-actions" },
        video ? h("button", { class: "btn ghost", type: "button", onclick: replay }, `▶ Watch ${cookName}`) : null,
        seconds ? h("button", { class: "btn ghost", type: "button", onclick: startTimer }, `Start ${fmtTime(seconds)} timer`) : null,
        canSpeak ? h("button", { class: "btn ghost", type: "button", onclick: readAloud }, "Read aloud") : null),
      step.vague || step.cue_from_speech ? panCheck({ id, localId, step, cookName, frames }) : null,
      step.vague ? notes.box("step", step.n, cookName) : null,
    ].filter(Boolean);
  }

  // Play just this step's moment, then stop.
  function replay() {
    const step = steps[at - 1];
    if (!step) return;
    if (!video) return readAloud();
    if (canSpeak) speechSynthesis.cancel();
    clipEnd = Math.max(step.end_sec, step.start_sec + 1);
    video.currentTime = step.start_sec;
    video.play().catch(() => (status.textContent = "Tap play on the video to start it."));
  }
  if (video) {
    video.addEventListener("timeupdate", () => {
      if (video.currentTime >= clipEnd) {
        clipEnd = Infinity; // let them press play to keep watching
        video.pause();
      }
    });
    // Video links expire after an hour and a halwa can take longer, so fetch a new one if playback fails.
    let refreshedAt = 0;
    video.addEventListener("error", async () => {
      if (closed) return;
      if (Date.now() - refreshedAt < 60000) return (status.textContent = "The video could not be loaded.");
      refreshedAt = Date.now();
      const wasPlaying = clipEnd !== Infinity;
      try {
        video.src = await freshVideoUrl();
      } catch {
        status.textContent = "The video could not be loaded.";
        return;
      }
      if (!steps[at - 1]) return;
      video.currentTime = steps[at - 1].start_sec;
      if (wasPlaying && !closed) replay();
    });
  }

  function readAloud() {
    const step = steps[at - 1];
    if (!step || !canSpeak) return;
    if (video) video.pause();
    speechSynthesis.cancel();
    const say = new SpeechSynthesisUtterance([step.text, step.cue_from_speech, step.cue_from_video].filter(Boolean).join(" "));
    say.lang = "en-IN";
    speechSynthesis.speak(say);
  }

  // ---------- timers ----------
  function startTimer() {
    const step = steps[at - 1];
    const seconds = step && timerSeconds(step.duration);
    if (!seconds) return;
    unlockSound();
    timers.set(step.n, { endsAt: Date.now() + seconds * 1000, rang: false });
    savePlace();
    tick();
  }

  // Browsers allow sound only after a tap, so call this from one.
  function unlockSound() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) (audio ||= new Audio()).resume();
  }

  function tick() {
    for (const t of timers.values()) {
      if (!t.rang && Date.now() >= t.endsAt) {
        t.rang = true;
        savePlace();
        beep();
      }
    }
    timerBar.replaceChildren(...[...timers].map(([n, t]) => {
      const step = steps[n - 1];
      const cue = step.cue_from_speech || step.cue_from_video;
      return h("button", {
        class: `cook-timer${t.rang ? " rang" : ""}`, type: "button",
        onclick: () => { if (t.rang) timers.delete(n); go(n); tick(); },
      }, t.rang ? `Step ${n}: check now.${cue ? ` ${cue}` : ""}` : `Step ${n} · ${fmtTime((t.endsAt - Date.now()) / 1000)}`);
    }));
  }
  const ticker = setInterval(() => timers.size && tick(), 1000);

  function beep() {
    if (!audio) return;
    for (let i = 0; i < 4; i++) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.2;
      osc.connect(gain).connect(audio.destination);
      osc.start(audio.currentTime + i * 0.5);
      osc.stop(audio.currentTime + i * 0.5 + 0.25);
    }
  }

  // ---------- voice ----------
  function toggleVoice() {
    if (listener) return stopVoice("");
    const rec = new Recognition();
    rec.lang = "hi-IN";
    rec.continuous = true;
    rec.onresult = (e) => {
      // Don't let the cook on the video, or our own reading voice, turn the page.
      if ((video && !video.paused) || (canSpeak && speechSynthesis.speaking)) return;
      const command = voiceCommand(e.results[e.results.length - 1][0].transcript);
      if (command === "next" && at < steps.length) go(at + 1);
      if (command === "back") go(at - 1);
      if (command === "replay") replay();
      if (command === "timer") startTimer();
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
      stopVoice(e.error === "not-allowed" ? "Allow the microphone to use voice." : `Voice stopped (${e.error}).`);
    };
    rec.onend = () => listener === rec && rec.start(); // browsers stop listening after a pause
    listener = rec;
    rec.start();
    voice.textContent = "Voice: on";
    voice.setAttribute("aria-pressed", "true");
    status.textContent = "Say “aage”, “peeche”, “phir se” or “timer”. Your browser may send audio to its speech service.";
  }

  function stopVoice(message) {
    const rec = listener;
    listener = null;
    if (rec) rec.stop();
    voice.textContent = "Voice: off";
    voice.setAttribute("aria-pressed", "false");
    status.textContent = message;
  }

  // ---------- keep the screen on ----------
  let lock = null;
  async function keepAwake() {
    if (!navigator.wakeLock || document.visibilityState !== "visible") return;
    try {
      const got = await navigator.wakeLock.request("screen");
      if (closed) got.release();
      else lock = got;
    } catch { /* low battery or not allowed: cooking still works */ }
  }

  function tryClose(finished = false) {
    const running = [...timers.values()].some((t) => !t.rang);
    if (running && !confirm("A timer is still running. Close and stop it?")) return;
    timers.clear();
    if (finished) at = 0;
    savePlace();
    if (finished && onFinish) onFinish();
    dialog.close();
  }

  function onKey(e) {
    if (e.target.closest("input, select, video")) return;
    if (e.key === "ArrowRight" && at < steps.length) go(at + 1);
    if (e.key === "ArrowLeft") go(at - 1);
  }

  const leave = () => dialog.close();
  dialog.addEventListener("keydown", onKey);
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); tryClose(); });
  dialog.addEventListener("close", () => {
    closed = true;
    clearInterval(ticker);
    if (listener) stopVoice("");
    if (video) video.pause();
    if (canSpeak) speechSynthesis.cancel();
    if (audio) audio.close();
    if (lock) lock.release();
    document.removeEventListener("visibilitychange", keepAwake);
    window.removeEventListener("hashchange", leave);
    dialog.remove();
  });
  document.addEventListener("visibilitychange", keepAwake);
  window.addEventListener("hashchange", leave);

  // Pick up where they left off if the phone reloaded the page or they closed cook mode.
  const place = recall(placeKey);
  const resume = place && Date.now() - place.savedAt < RESUME_HOURS * 3600e3 && place.at <= steps.length;
  if (resume) {
    for (const [n, t] of place.timers) if (steps[n - 1]) timers.set(n, t);
    if (timers.size) unlockSound();
    status.textContent = "Picked up where you left off.";
  }

  document.body.append(dialog);
  go(resume ? place.at : 0);
  tick();
  dialog.showModal();
  keepAwake();
}
