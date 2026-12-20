// "Does mine look right?" Two ways to find out, for any step you judge by eye:
//   Live pan reader: the camera compares your pan with the cook's, on this phone, and learns from what you tell it.
//   Ask the AI: one photo goes to the vision agent, which sees far more than colour and texture.

const CHECK_LABEL = { ...EYE_LABELS, gone_past: "Gone a little past", unclear: "Can't tell from this photo" };

// Phone photos are several MB. A small JPEG is enough to judge colour and texture, and uploads fast.
function toPhoto(source) {
  const w = source.videoWidth || source.width, hgt = source.videoHeight || source.height;
  const ratio = Math.min(1, 1024 / Math.max(w, hgt));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(hgt * ratio);
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Runs the camera until told to stop, or until its place on the page is gone (next step, cook mode closed).
async function runCamera(video, onFrame) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("this browser can't open the camera here");
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 640 } }, audio: false })
    .catch((err) => { throw new Error(err.name === "NotAllowedError" ? "allow the camera to use this" : "no camera could be opened"); });
  let timer = 0;
  const stop = () => {
    clearInterval(timer);
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  if (!video.isConnected) { stop(); return stop; }
  video.srcObject = stream;
  await video.play().catch(() => {});
  timer = setInterval(() => {
    if (!video.isConnected) return stop();
    if (video.readyState >= 2 && !document.hidden) onFrame();
  }, 400);
  return stop;
}

const loadImage = (src) => new Promise((ok, fail) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = fail;
  img.src = src;
});

function panCheck({ id, localId, step, cookName, frames }) {
  const key = id || localId;
  const theirs = cookName === "The cook" ? "the cook's pan" : `${cookName}'s pan`;
  const result = h("div", { class: "check-result", role: "status" });
  const live = h("div", { class: "live", hidden: true });
  const input = h("input", { type: "file", accept: "image/*", capture: "environment", hidden: true, "aria-label": "Photo of your pan" });
  const askButton = h("button", { class: "btn ghost", type: "button", onclick: () => input.click() }, "Ask the AI with a photo");
  const liveButton = h("button", { class: "btn ghost", type: "button", onclick: () => (stopLive ? closeLive() : openLive()) }, "Live pan reader");
  let stopLive = null;

  // The last frame of the cook's step is what "ready" looked like.
  const cooksPan = frames.length
    ? loadImage(frames.at(-1).src).then((img) => [{ label: "ready", f: readPan(eyePixels(img)), cook: true }]).catch(() => [])
    : Promise.resolve([]);

  // ---------- live, on this phone ----------
  function closeLive() {
    stopLive?.();
    stopLive = null;
    live.hidden = true;
    live.replaceChildren();
    liveButton.textContent = "Live pan reader";
  }

  async function openLive() {
    const video = h("video", { muted: true, playsinline: true, autoplay: true });
    video.muted = true;
    const verdict = h("strong", { class: "live-verdict" }, "Opening the camera…");
    const words = h("p", {}, "Put the food inside the circle.");
    const fill = h("div", { class: "bar-fill" });
    const memory = h("p", { class: "small" });
    const fromCook = await cooksPan;
    let known = [];
    let now = null; // the latest steady reading
    let before = null;

    const refresh = () => {
      const mine = learnedPans(key, step.n);
      known = [...fromCook, ...mine];
      memory.replaceChildren(
        mine.length ? `Learned from ${mine.length} of your pans. ` : "It has not seen your pans yet. ",
        "Runs on this phone, nothing is uploaded, and only numbers are remembered. Lighting changes the reading, so trust your senses first.",
        mine.length ? h("button", { class: "link", type: "button", onclick: () => { forgetPans(key, step.n); refresh(); } }, "Forget my pans") : "");
    };
    const teach = (label) => {
      if (!now) return (words.textContent = "Hold the phone steady first.");
      teachPan(key, step.n, label, now);
      refresh();
      window.andaazToast?.(`Remembered as “${EYE_LABELS[label].toLowerCase()}”`);
    };
    const show = (f) => {
      const judged = judgePan(f, known);
      live.dataset.verdict = judged?.verdict || "unclear";
      fill.style.width = `${judged?.match ?? 0}%`;
      if (!judged) {
        verdict.textContent = "Nothing to compare with yet";
        words.textContent = "When your senses say it's right, tap “Looks right”. Next time it will know.";
        return;
      }
      verdict.textContent = `${judged.verdict === "unclear" ? "Different so far" : EYE_LABELS[judged.verdict]}${judged.match === null ? "" : ` · ${judged.match}% match`}`;
      words.textContent = judged.like.label === "ready"
        ? panInWords(f, judged.like.f, judged.like.cook ? theirs : "your last good one")
        : `It looks like the pan you marked “${EYE_LABELS[judged.like.label].toLowerCase()}”.`;
    };

    live.hidden = false;
    liveButton.textContent = "Stop the camera";
    live.replaceChildren(
      h("div", { class: "live-view" }, video, h("span", { class: "live-ring", "aria-hidden": "true" })),
      h("div", { class: "live-side" }, verdict, h("div", { class: "bar" }, fill), words,
        h("div", { class: "live-teach" }, h("span", { class: "small" }, "Teach it. This pan is:"),
          Object.entries(EYE_LABELS).map(([label, text]) => h("button", { class: "chip", type: "button", onclick: () => teach(label) }, text))),
        id ? h("button", { class: "btn ghost", type: "button", onclick: () => { const shot = toPhoto(video); closeLive(); ask(shot); } }, "Ask the AI about this view") : null,
        memory));
    refresh();

    let cancelled = false;
    stopLive = () => (cancelled = true);
    try {
      const stop = await runCamera(video, () => {
        const image = eyePixels(video);
        const steady = before && frameMotion(image, before) < 14;
        before = image;
        if (!steady) { now = null; verdict.textContent = "Hold steady…"; return; }
        now = readPan(image);
        show(now);
      });
      if (cancelled) stop(); else stopLive = stop;
    } catch (err) {
      if (cancelled) return;
      closeLive();
      result.replaceChildren(h("p", {}, `Couldn't start: ${err.message}.`));
    }
  }

  // ---------- one photo to the vision agent ----------
  async function ask(source) {
    askButton.disabled = liveButton.disabled = true;
    result.replaceChildren(h("p", { class: "muted" }, `Comparing your pan with ${cookName === "The cook" ? "the video" : `${cookName}'s`}…`));
    try {
      const canvas = source instanceof Blob
        ? toPhoto(await createImageBitmap(source).catch(() => { throw new Error("this photo could not be opened"); }))
        : source;
      const f = readPan(eyePixels(canvas));
      const { L, a, b, shine, texture } = f;
      const photo = canvas.toDataURL("image/jpeg", 0.8);
      const measured = { L, a, b, shine, texture };
      const { check } = await api(`/recipes/${id}/check`, {
        method: "POST", body: JSON.stringify({ n: step.n, photo: photo.split(",")[1], measured }),
      });
      result.replaceChildren(h("div", { class: `check check-${check.verdict}` },
        h("img", { src: photo, alt: "Your pan" }),
        h("div", {},
          h("strong", {}, CHECK_LABEL[check.verdict] || CHECK_LABEL.unclear), h("p", {}, check.advice),
          correction(check.verdict, f, measured),
          h("p", { class: "small" }, "An AI opinion from one photo, which isn't saved. Don't use it to judge whether food is safe to eat."))));
    } catch (err) {
      result.replaceChildren(h("p", {}, `Couldn't check: ${err.message}`));
    } finally {
      askButton.disabled = liveButton.disabled = false;
    }
  }

  // Your answer teaches both: the live reader on this phone, and the AI's next check of this step.
  function correction(said, f, measured) {
    const box = h("div", { class: "live-teach" }, h("span", { class: "small" }, "What was it really?"));
    const buttons = Object.entries(EYE_LABELS).map(([actual, text]) => h("button", {
      class: "chip", type: "button",
      onclick: async () => {
        buttons.forEach((b) => (b.disabled = true));
        teachPan(key, step.n, actual, f);
        try {
          await api(`/recipes/${id}/lessons`, { method: "POST", body: JSON.stringify({ n: step.n, said, actual, measured }) });
          box.replaceChildren(h("span", { class: "small" }, said === actual ? "Good, it will remember that." : "Thanks. It will remember that next time."));
        } catch {
          box.replaceChildren(h("span", { class: "small" }, "Remembered on this phone. The AI couldn't be told just now."));
        }
      },
    }, text));
    box.append(...buttons);
    return box;
  }

  input.addEventListener("change", () => {
    const file = input.files[0];
    input.value = ""; // so the same photo can be chosen again
    if (file) ask(file);
  });

  return h("div", { class: "pan-check" },
    h("p", { class: "pan-check-title" }, "Does mine look right?"),
    h("div", { class: "live-buttons" }, liveButton, id ? [askButton, input] : null), live, result);
}
