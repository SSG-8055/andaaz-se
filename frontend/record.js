// Record in the app (#/record): films the cook, suggests what to ask, and warns when it is too quiet or too dark.
// Nothing leaves this device until you press "Make the recipe".

const ASK = [
  ["Kitna daala? Haath mein dikhao.", "How much was that? Show me in your hand."],
  ["Kaise pata chalega ki ho gaya?", "How do you know it's done?"],
  ["Aanch kitni rakhi hai?", "How high is the flame?"],
  ["Ab kaisi khushboo aani chahiye?", "What should it smell like now?"],
  ["Rang kaisa hona chahiye?", "What colour should it be?"],
  ["Zyada ho jaye toh kya karein?", "What if I add too much?"],
  ["Yeh sabse pehle kisne sikhaya?", "Who taught you this?"],
];
const RECORD_TYPES = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"]; // WebM first; iPhones that can't do it use MP4
let unsent = null; // a finished recording, kept while the app is open so that changing page doesn't lose it

function showRecord() {
  const card = h("section", { class: "card recorder" });
  app.replaceChildren(
    h("section", { class: "hero" },
      h("p", { class: "eyebrow" }, "Record in the app"),
      h("h1", {}, "Press record, ", h("em", {}, "then keep asking.")),
      h("p", { class: "lede" }, "Prop the phone where it sees the pan and hears the cook. The app suggests questions, because the best cues come out when somebody asks.")),
    card);

  const type = window.MediaRecorder && RECORD_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  if (!type || !navigator.mediaDevices?.getUserMedia) {
    card.append(h("h2", {}, "This browser can't record here"),
      h("p", {}, "Film with your phone's camera app, then upload the video."),
      h("a", { class: "btn", href: "#/upload" }, "Upload a video"));
    return;
  }

  let cleanUp = () => {};
  let left = false;
  stopPolling = () => { left = true; cleanUp(); };
  unsent ? review() : ready();

  function ready(problem = "") {
    const button = h("button", { class: "btn cook-btn", type: "button" }, "Open the camera");
    const msg = h("p", { class: "msg", role: "status" }, problem);
    button.addEventListener("click", async () => {
      button.disabled = true;
      msg.textContent = "Opening the camera and microphone…";
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true,
        });
        if (left) return stream.getTracks().forEach((t) => t.stop());
        film(stream);
      } catch (err) {
        button.disabled = false;
        msg.textContent = err.name === "NotAllowedError" ? "Allow the camera and microphone to record."
          : "No camera and microphone could be opened.";
      }
    });
    card.replaceChildren(h("h2", {}, "Before you start"),
      h("ul", {}, h("li", {}, "Stand the phone within a metre or so of the cook, looking down at the pan."),
        h("li", {}, "Turn off the exhaust fan while they talk, if you can."),
        h("li", {}, "Ask if they're happy to be filmed.")),
      button, msg);
  }

  function film(stream) {
    const live = h("video", { autoplay: true, playsinline: true });
    live.muted = true;
    live.srcObject = stream;
    const clock = h("span", { class: "rec-clock" }, "0:00");
    const warn = h("p", { class: "rec-warn", role: "status" });
    const level = h("span");
    const local = h("strong");
    const english = h("span", { class: "muted" });
    let q = -1;
    let askedAt = 0;
    const ask = () => {
      q = (q + 1) % ASK.length;
      askedAt = Date.now();
      [local.textContent, english.textContent] = ASK[q];
    };
    ask();

    const chunks = [];
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 1500000 });
    const sense = createSenses(stream, live);
    let seconds = 0;
    let last = 0;
    const record = h("button", { class: "btn cook-btn", type: "button", onclick: () => {
      if (recorder.state === "inactive") recorder.start(5000);
      else if (recorder.state === "recording") recorder.pause();
      else recorder.resume();
      paint(); // Chrome's own "start" event can come seconds late
    }, disabled: true }, "Getting ready…");
    warmUp(stream, type).then(() => {
      record.disabled = false;
      record.textContent = "Start recording";
    });
    const done = h("button", { class: "btn ghost", type: "button", hidden: true, onclick: () => recorder.stop() }, "Finish");
    const paint = () => {
      const on = recorder.state === "recording";
      last = Date.now();
      box.classList.toggle("on", on);
      record.textContent = on ? "Pause" : recorder.state === "paused" ? "Carry on" : "Start recording";
      done.hidden = recorder.state === "inactive";
    };
    recorder.addEventListener("dataavailable", (e) => e.data.size && chunks.push(e.data));
    recorder.addEventListener("stop", () => { // also fires when the camera is unplugged or the page changes
      cleanUp();
      if (chunks.length) unsent = { blob: new Blob(chunks, { type: type.split(";")[0] }), seconds };
      if (!left) unsent ? review() : ready("Nothing was recorded. Try again.");
    });

    const timer = setInterval(() => {
      const now = Date.now();
      if (recorder.state === "recording") seconds += (now - last) / 1000;
      last = now;
      clock.textContent = fmtTime(seconds);
      const { loud, quiet, dark } = sense.read();
      level.style.width = `${Math.round(loud * 100)}%`;
      warn.textContent = quiet ? "I can hardly hear anything. Move the phone closer, or ask a question."
        : dark ? "It's very dark. Turn on a light near the stove." : "";
      if (recorder.state === "recording" && now - askedAt > 25000) ask();
    }, 250);
    const warnLeaving = (e) => e.preventDefault();
    addEventListener("beforeunload", warnLeaving);
    let lock = null;
    let over = false;
    const keepAwake = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then((l) => (over ? l.release() : (lock = l))).catch(() => {});
    };
    keepAwake();
    document.addEventListener("visibilitychange", keepAwake);

    cleanUp = () => {
      cleanUp = () => {};
      over = true;
      clearInterval(timer);
      removeEventListener("beforeunload", warnLeaving);
      document.removeEventListener("visibilitychange", keepAwake);
      if (recorder.state !== "inactive") recorder.stop();
      stream.getTracks().forEach((t) => t.stop());
      sense.stop();
      if (lock) lock.release();
    };

    const box = h("div", { class: "rec-view" }, live, clock,
      h("div", { class: "rec-level", "aria-hidden": "true" }, level));
    card.replaceChildren(box, warn,
      h("div", { class: "rec-ask" }, h("p", { class: "small muted" }, "Ask them"), local, english,
        h("button", { class: "link", type: "button", onclick: ask }, "Another question")),
      h("div", { class: "rec-actions" }, record, done));
  }

  function review() {
    const { blob, seconds } = unsent;
    const url = URL.createObjectURL(blob);
    const dish = h("input", { type: "text", placeholder: "Gajar ka halwa", maxlength: 80 });
    const cook = h("input", { type: "text", placeholder: "Dadi", maxlength: 80 });
    const msg = h("p", { class: "msg", role: "status" });
    const bar = h("div", { class: "bar-fill" });
    const progress = h("div", { class: "bar", hidden: true }, bar);
    const warnLeaving = (e) => e.preventDefault();
    addEventListener("beforeunload", warnLeaving);
    cleanUp = () => {
      cleanUp = () => {};
      removeEventListener("beforeunload", warnLeaving);
      URL.revokeObjectURL(url);
    };

    const send = API && h("button", { class: "btn cook-btn", type: "button", onclick: async () => {
      send.disabled = again.disabled = true;
      msg.textContent = "Uploading…";
      progress.hidden = false;
      try {
        const id = await uploadRecording({
          file: blob, dish: dish.value, cook: cook.value,
          onProgress: (p) => {
            bar.style.width = `${(p.sent / p.total) * 100}%`;
            msg.textContent = uploadLine(p);
          },
        });
        unsent = null;
        if (!left) location.hash = `#/r/${id}`;
      } catch (err) {
        send.disabled = again.disabled = false;
        msg.textContent = `Upload failed: ${err.message}. Your recording is still here. Save a copy to be safe.`;
      }
    } }, "Make the recipe");
    const again = h("button", { class: "btn ghost", type: "button", onclick: () => {
      if (!confirm("Delete this recording and start again?")) return;
      unsent = null;
      cleanUp();
      ready();
    } }, "Record again");
    const ext = blob.type.includes("mp4") ? "mp4" : "webm";
    card.replaceChildren(h("h2", {}, `Your recording · ${fmtTime(seconds)} · ${(blob.size / 1e6).toFixed(1)} MB`),
      h("video", { class: "rec-play", src: url, controls: true, playsinline: true }),
      h("div", { class: "row" },
        h("label", {}, h("span", {}, "What did they make? (optional)"), dish),
        h("label", {}, h("span", {}, "Who cooked? (optional)"), cook)),
      h("div", { class: "rec-actions" }, send || null,
        h("a", { class: "btn ghost", href: url, download: `andaaz-se.${ext}` }, "Save a copy"), again),
      progress, msg);
  }
}

// The first recording in a browser can have a frozen picture for several seconds while the video encoder starts.
// Run one that is thrown away, so that the real one is sharp from its first moment.
function warmUp(stream, mimeType) {
  return new Promise((ready) => {
    const trial = new MediaRecorder(stream, { mimeType });
    const end = () => {
      clearTimeout(limit);
      if (trial.state !== "inactive") trial.stop();
      ready();
    };
    const limit = setTimeout(end, 10000);
    trial.addEventListener("start", end);
    trial.start(100);
  });
}

// How loud the room is and how dark the picture is, judged over the last few seconds.
function createSenses(stream, video) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const audio = Audio && new Audio();
  const ear = audio && audio.createAnalyser();
  if (audio) {
    audio.createMediaStreamSource(stream).connect(ear);
    audio.resume().catch(() => {});
  }
  const wave = new Uint8Array(ear ? ear.fftSize : 0);
  const canvas = h("canvas", { width: 16, height: 12 });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const now = Date.now();
  let heardAt = now;
  let brightAt = now;
  return {
    read() {
      let loud = 0;
      if (ear && audio.state === "running") {
        ear.getByteTimeDomainData(wave);
        const rms = Math.sqrt(wave.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / wave.length);
        loud = Math.min(1, rms * 6);
        if (rms > 0.015) heardAt = Date.now();
      } else heardAt = Date.now(); // can't measure, so don't complain
      if (video.readyState >= 2) {
        ctx.drawImage(video, 0, 0, 16, 12);
        const px = ctx.getImageData(0, 0, 16, 12).data;
        let sum = 0;
        for (let i = 0; i < px.length; i += 4) sum += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
        if (sum / (px.length / 4) > 35) brightAt = Date.now();
      }
      return { loud, quiet: Date.now() - heardAt > 8000, dark: Date.now() - brightAt > 3000 };
    },
    stop() { if (audio) audio.close(); },
  };
}
