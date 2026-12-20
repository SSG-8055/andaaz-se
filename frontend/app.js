// Andaaz Se frontend. Plain JavaScript, no build step.
// All text coming from the API or the model is inserted with textContent, never as HTML.

const app = document.getElementById("app");
let stopPolling = () => {};

// ---------- tiny DOM helper ----------
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const fmtTime = (s) => {
  s = Math.max(0, Math.round(s || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
// Small things kept in this browser. Storage can be blocked or full, and the app must work without it.
const recall = (key) => {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
};
const remember = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* not remembered */ }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- router ----------
const SITE_TITLE = document.title;
const setTitle = (title) => (document.title = title ? `${title} · Andaaz Se` : SITE_TITLE);
const PAGE_TITLES = {
  "#/kitchen": "My kitchen", "#/learn": "Learn", "#/decoder": "Decoder", "#/vision": "Vision Lab",
  "#/record": "Record", "#/list": "Shopping list",
};
let openedFresh = (() => {
  try {
    if (sessionStorage.getItem("andaaz-intro-tab")) return false;
    sessionStorage.setItem("andaaz-intro-tab", "1");
  } catch { /* storage blocked: still show it */ }
  return true;
})();
function route() {
  stopPolling();
  stopPolling = () => {};
  window.scrollTo(0, 0);
  const hash = location.hash || "#/";
  closeIntro();
  backdrop.show();
  setTitle(PAGE_TITLES[hash]);
  if (hash === "#/intro") return showIntro();
  if (hash === "#/" && openedFresh) {
    // Opening the site's link in a new tab plays the story first. Going Home from inside the app doesn't.
    openedFresh = false;
    history.replaceState(null, "", "#/intro");
    return showIntro();
  }
  openedFresh = false;
  if (hash === "#/welcome") return showLanding();
  if (hash === "#/upload") {
    showHome();
    return document.querySelector(".upload, .notice").scrollIntoView({ block: "center" });
  }
  if (hash === "#/record") return showRecord();
  if (hash === "#/kitchen") return showKitchen();
  if (hash === "#/list") return showList();
  if (hash === "#/decoder") return showDecoder();
  if (hash === "#/vision") return showVision();
  const m = hash.match(/^#\/r\/([a-f0-9]{12})$/);
  if (m) return showRecipePage(m[1]);
  if (hash === "#/demo") return showDemo();
  if (hash === "#/learn") return showLearn();
  if (hash.startsWith("#/learn/")) return showLearnRecipe(hash.slice(8));
  return showHome();
}

// ---------- home ----------
function showHome() {
  app.replaceChildren(
    h("section", { class: "home-top" }, h("div", { class: "hero" },
      h("p", { class: "eyebrow" }, "Dadi never measured. Now you don't have to guess."),
      h("h1", {}, "Turn the way they cook into ", h("em", {}, "a recipe you can follow.")),
      h("p", { class: "lede" },
        "Record someone you love cooking and talking. Andaaz Se listens to the running commentary, " +
        "writes clear steps, keeps their own words, and uses the video to explain every “thoda sa” and “bas itna”."),
      rotator(),
      h("div", { class: "hero-ctas" },
        h("a", { class: "btn", href: "#/demo" }, "See a sample recipe"),
        h("a", { class: "btn ghost", href: "#/intro" }, "▶ Watch the intro")),
    ),
    API ? uploadCard() : h("section", { class: "card notice" },
      h("h2", {}, "Demo mode"),
      h("p", {}, "The backend isn't connected yet. Deploy it, then paste the API URL into frontend/config.js."),
      h("a", { class: "btn", href: "#/demo" }, "Open the sample recipe"))),
    phraseMarquee(),
    ...(API ? [recentList()] : []),
    howItWorks(),
    statsBand(),
    learnTeaser(),
  );
}

// "No more thoda sa / bas itna / ..." under the headline.
function rotator() {
  const word = h("em", { class: "rotator-word" }, DECODER[0].term);
  const el = h("p", { class: "rotator" }, "No more guessing ", word);
  let i = 0;
  const tick = setInterval(() => {
    if (!el.isConnected) return clearInterval(tick);
    i = (i + 1) % DECODER.length;
    word.classList.remove("in");
    void word.offsetWidth;
    word.textContent = `“${DECODER[i].term}”`;
    word.classList.add("in");
  }, 2200);
  word.textContent = `“${DECODER[0].term}”`;
  return el;
}

function statsBand() {
  const stats = [
    [LIBRARY.length, "practice recipes with cook mode"],
    [DECODER.length, "kitchen phrases decoded"],
    [3, "AWS services working together"],
    [0, "measurements made up by AI"],
  ];
  return h("section", { class: "stats", "aria-label": "Andaaz Se in numbers" },
    stats.map(([n, label]) => h("div", { class: "stat" },
      h("span", { class: "stat-n", "data-count": n }, n), h("span", { class: "stat-label" }, label))));
}

function phraseMarquee() {
  const items = DECODER.map((d) => h("a", { class: "marquee-item", href: "#/decoder" },
    h("span", { class: "local" }, d.local), h("span", {}, d.term)));
  const track = h("div", { class: "marquee-track" }, items, items.map((n) => {
    const copy = n.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    copy.setAttribute("tabindex", "-1");
    return copy;
  }));
  return h("section", { class: "marquee no-print", "aria-label": "Phrases the decoder knows" }, track);
}

function howItWorks() {
  const items = [
    ["1", "Record", "Prop up a phone while they cook. Ask questions out loud."],
    ["2", "Listen", "Amazon Transcribe turns the Hindi or Hinglish commentary into timed text."],
    ["3", "Write", "A Strands agent writes steps, keeps the sensory cues and flags every vague moment."],
    ["4", "Watch", "For each vague step, frames from the video show what “itna” actually looks like."],
  ];
  return h("section", { class: "how" },
    items.map(([n, t, d]) => h("div", { class: "how-item" },
      h("span", { class: "how-n" }, n), h("h3", {}, t), h("p", {}, d))));
}

// ---------- recipe page (live) ----------
const STAGES = ["uploading", "transcribing", "writing", "ready"];
const STAGE_LABEL = {
  uploading: "Uploading",
  transcribing: "Listening",
  writing: "Writing the recipe",
  ready: "Ready",
  failed: "Failed",
};

function showRecipePage(id) {
  let alive = true;
  stopPolling = () => (alive = false);
  const holder = h("div", {}, h("p", { class: "muted center" }, "Loading…"));
  app.replaceChildren(holder);

  (async () => {
    let rendered = null;
    let failures = 0;
    let cuesGaveUp = false;
    let sendingFrames = false;
    let progress = null;
    for (let i = 0; alive; i++) {
      let data;
      try {
        data = await api(`/recipes/${id}`, { tries: 1 }); // this loop does its own retrying
        failures = 0;
      } catch (err) {
        // Transcribing takes minutes, so ride out a dropped connection instead of giving up.
        if (err.status !== 404 && navigator.onLine && ++failures < 6) {
          await sleep(4000);
          continue;
        }
        if (!alive || rendered) return; // keep a recipe that is already on screen
        holder.replaceChildren(...unreachable(id, err));
        return;
      }
      if (!alive) return;
      const st = data.status;
      if (st.status === "failed") {
        setTitle("Something went wrong");
        holder.replaceChildren(failedView(id, st, data.canRetry));
        return;
      }
      if (st.status !== "ready") {
        if (!progress) {
          progress = progressView();
          holder.replaceChildren(progress.el);
        }
        progress.update(st);
        await sleep(4000);
        continue;
      }
      if (!rendered) {
        rendered = renderRecipe(data.recipe, { id, videoUrl: data.videoUrl, cook: st.cook });
        holder.replaceChildren(rendered.el);
        sendingFrames = true;
        startVideoCues(id, data, rendered).catch((err) => {
          cuesGaveUp = true;
          rendered.setCueStatus(`Couldn't read the video: ${err.message}.`);
        }).finally(() => (sendingFrames = false));
      } else if (cuesGaveUp) {
        return; // leave the reason on screen
      } else {
        rendered.updateCues(data.recipe, st);
        if (!sendingFrames && cuesStalled(st)) return rendered.setCueStatus("Reading the video stopped halfway. Reload this page to try again.");
      }
      saveCopy(id, data.recipe, st.cook);
      if (st.cues === "done" || st.cues === "failed" || !(st.vague_steps || []).length) return;
      await sleep(5000);
    }
  })();
}

// No answer from the server: show the copy saved on this device if there is one.
function unreachable(id, err) {
  const gone = err.status === 404;
  const copy = !gone && savedCopies().find((c) => c.id === id);
  if (copy) {
    return [h("p", { class: "demo-banner" }, `Saved copy, because ${err.message}. The video and family notes need a connection.`),
      renderRecipe(copy.recipe, { id, cook: copy.cook }).el];
  }
  return [h("section", { class: "card" }, h("h2", {}, "Couldn't load this recipe"),
    h("p", {}, gone ? "There is no recipe at this link." : `Sorry, ${err.message}.`),
    gone ? h("a", { class: "btn", href: "#/kitchen" }, "Open My kitchen")
      : h("button", { class: "btn", type: "button", onclick: () => showRecipePage(id) }, "Try again"))];
}

// One view for the whole wait, updated in place so that nothing flickers or is read out twice.
function progressView() {
  const title = h("h2");
  const items = STAGES.map((s) => h("li", {}, STAGE_LABEL[s]));
  const about = h("p", { class: "muted", role: "status" });
  const clock = h("p", { class: "small", "aria-live": "off" });
  let startedAt = 0;
  const el = h("section", { class: "card progress-card" }, title, h("ol", { class: "stages" }, items), about, clock,
    h("div", { class: "wait" },
      h("p", {}, "You can leave this page. The recipe will be waiting in ", h("a", { href: "#/kitchen" }, "My kitchen"), "."),
      h("p", {}, "Meanwhile, ", h("a", { href: "#/learn" }, "try the cue quiz"), " or ", h("a", { href: "#/decoder" }, "decode a phrase"), ".")));
  const timer = setInterval(() => {
    if (!el.isConnected) return clearInterval(timer);
    if (startedAt) clock.textContent = `${fmtTime(Date.now() / 1000 - startedAt)} so far`;
  }, 1000);
  const set = (node, text) => node.textContent !== text && (node.textContent = text);
  return {
    el,
    update(st) {
      startedAt = abandoned(st) ? 0 : st.created_at || 0;
      const current = STAGES.indexOf(st.status);
      items.forEach((li, i) => (li.className = i < current ? "done" : i === current ? "now" : ""));
      set(title, st.dish ? `Making “${st.dish}”` : "Making your recipe");
      set(about, abandoned(st) ? "This upload never finished. Please upload the video again." :
        st.status === "transcribing" ? "Listening to every word. This takes about as long as the video." :
        st.status === "writing" ? "Turning the commentary into steps. Usually under a minute." :
        "Waiting for the upload to finish…");
      setTitle(`${STAGE_LABEL[st.status] || "Working"}…`);
    },
  };
}

// The transcript is kept when only the writing failed, so that part can run again without another upload.
function failedView(id, st, canRetry) {
  const msg = h("p", { class: "msg", role: "status" });
  const again = h("button", { class: "btn", type: "button", onclick: async () => {
    again.disabled = true;
    msg.textContent = "Starting again…";
    try {
      await api(`/recipes/${id}/retry`, { method: "POST" });
      if (again.isConnected) showRecipePage(id);
    } catch (err) {
      again.disabled = false;
      msg.textContent = `Couldn't start again: ${err.message}.`;
    }
  } }, "Write the recipe again");
  return h("section", { class: "card error" },
    h("h2", {}, "Something went wrong"),
    h("p", {}, canRetry ? "We heard the recording, but writing the recipe failed. You don't need to upload it again."
      : "This recording couldn't be turned into a recipe."),
    h("details", {}, h("summary", {}, "What the server said"), h("p", { class: "small" }, st.error || "Unknown error")),
    h("div", { class: "rec-actions" }, canRetry ? again : null,
      h("a", { class: canRetry ? "btn ghost" : "btn", href: "#/upload" }, "Try another video")), msg);
}

// The browser asked to send frames but never finished, e.g. the tab was closed. The API lets us ask again.
const cuesStalled = (st) => st.cues === "requested" && Date.now() / 1000 - st.updated_at > 180;

// Grab frames in the browser for each vague step, show them right away,
// then upload them so the video-cue agent can describe what to look for.
async function startVideoCues(id, data, rendered) {
  const st = data.status;
  const vague = (data.recipe.steps || []).filter((s) => (st.vague_steps || []).includes(s.n));
  if (!vague.length || !data.videoUrl) return;

  const frames = await captureFrames(data.videoUrl, vague);
  for (const step of vague) rendered.showFrames(step.n, frames.filter((f) => f.step === step.n));

  if (st.cues && !cuesStalled(st)) return; // already requested earlier
  rendered.setCueStatus("Reading the video for the vague steps…", true);
  const plan = await api(`/recipes/${id}/frames`, {
    method: "POST",
    body: JSON.stringify({ frames: frames.map(({ step, index }) => ({ step, index })) }),
  });
  const byKey = new Map(frames.map((f) => [`${f.step}-${f.index}`, f]));
  const manifest = { steps: {} };
  await Promise.all(plan.frames.map(async (p) => {
    const f = byKey.get(`${p.step}-${p.index}`);
    await putFile(p.url, "image/jpeg", f.blob);
    (manifest.steps[p.step] ||= []).push(p.key);
  }));
  for (const k of Object.keys(manifest.steps)) manifest.steps[k].sort();
  await putFile(plan.readyUrl, "application/json", JSON.stringify(manifest));
}

async function putFile(url, contentType, body) {
  const res = await fetch(url, { method: "PUT", headers: { "Content-Type": contentType }, body });
  if (!res.ok) throw new Error(`a frame could not be uploaded (${res.status})`);
}

function captureFrames(url, steps) {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.muted = true;
    video.preload = "auto";
    video.src = url;
    const canvas = document.createElement("canvas");
    const out = [];
    const jobs = steps.flatMap((s) => {
      const span = Math.max((s.end_sec || s.start_sec) - s.start_sec, 1);
      return [0.15, 0.5, 0.85].map((p, index) => ({ step: s.n, index, t: s.start_sec + span * p }));
    });

    const seek = (t) => new Promise((ok, fail) => {
      const timer = setTimeout(() => fail(new Error("video seek timed out")), 10000);
      video.addEventListener("seeked", () => { clearTimeout(timer); ok(); }, { once: true });
      video.currentTime = Math.min(t, (video.duration || t) - 0.1);
    });

    video.addEventListener("error", () => reject(new Error("the video could not be loaded")), { once: true });
    video.addEventListener("loadedmetadata", async () => {
      if (!video.videoWidth) return reject(new Error("this recording has sound only"));
      try {
        const w = Math.min(640, video.videoWidth || 640);
        canvas.width = w;
        canvas.height = Math.round((video.videoHeight / video.videoWidth) * w) || 360;
        const ctx = canvas.getContext("2d");
        for (const job of jobs) {
          await seek(job.t);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const blob = await new Promise((ok) => canvas.toBlob(ok, "image/jpeg", 0.8));
          out.push({ ...job, blob, src: URL.createObjectURL(blob) });
        }
        resolve(out);
      } catch (err) {
        reject(err);
      }
    }, { once: true });
  });
}

// ---------- demo ----------
async function showDemo() {
  const recipe = await fetch("demo-recipe.json").then((r) => r.json());
  if (location.hash !== "#/demo") return; // they moved on while it loaded
  const view = renderRecipe(recipe, { cook: "Dadi", demo: true });
  app.replaceChildren(
    h("p", { class: "demo-banner" }, "Sample recipe made from a short Hindi recording. Upload your own video to get one like it."),
    view.el);
}

// ---------- recipe view ----------
function renderRecipe(recipe, { id, videoUrl, cook, demo, localId = "demo", practice, onFinish } = {}) {
  backdrop.show(spicesFor(recipe));
  setTitle(recipe.title);
  const cookName = cook || "The cook";
  const video = videoUrl ? h("video", { src: videoUrl, controls: true, playsinline: true, preload: "metadata", crossorigin: "anonymous" }) : null;
  let scale = 1;
  const cueStatus = h("p", { class: "cue-status muted" });
  const stepEls = new Map();
  const stepFrames = new Map();
  const notes = createNotes(id, localId);
  notes.load().catch(() => (cueStatus.textContent = "Couldn't load your saved notes."));

  const freshVideoUrl = async () => (await api(`/recipes/${id}`)).videoUrl;
  const diary = createDiary(id || localId);
  const finished = () => {
    if (onFinish) onFinish();
    setTimeout(diary.ask); // once cook mode has closed
  };
  const startCooking = () => {
    if (video) video.pause();
    openCookMode({ id, localId, onFinish: finished, reminder: diary.reminder(), recipe, scale, videoUrl, freshVideoUrl, cookName, notes, framesFor: (n) => stepFrames.get(n) || [] });
  };

  const seekTo = (t) => {
    if (!video) return;
    video.currentTime = t;
    video.play().catch(() => {});
    video.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // Everything that changes when cooking for more or fewer people.
  const serves = h("span", { class: "chip", hidden: !recipe.servings });
  const ingredientList = h("ul");
  const scaleNote = h("p", { class: "scale-note", hidden: true });
  const scaleButtons = SCALES.map((f) => h("button", { class: "chip", type: "button", onclick: () => setScale(f) }, fmtScale(f)));
  const scaleKey = `andaaz-scale-${id || localId}`;
  const setScale = (factor) => {
    scale = factor;
    remember(scaleKey, scale === 1 ? null : scale);
    scaleButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(SCALES[i] === scale)));
    serves.textContent = `Serves ${scaleQuantity(recipe.servings, scale)}`;
    scaleNote.hidden = scale === 1;
    scaleNote.textContent = `Making ${fmtScale(scale)}. ${SCALE_WARNING}`;
    ingredientList.replaceChildren(...(recipe.ingredients || []).map((i) => h("li", {},
      h("span", { class: "ing-name" }, i.name, i.name_local ? h("span", { class: "local small" }, ` ${i.name_local}`) : null),
      h("span", { class: "ing-qty" }, scaleQuantity(i.quantity, scale) || "?",
        i.is_estimate ? h("span", { class: "badge", title: "No exact measure given" }, "andaaz se") : null),
      i.note ? h("span", { class: "ing-note" }, i.note) : null)));
  };
  setScale(SCALES.includes(recall(scaleKey)) ? recall(scaleKey) : 1);

  const shareStatus = h("p", { class: "share-status muted no-print", role: "status" });
  const share = async () => {
    shareStatus.textContent = await shareRecipe(recipe, cookName, scale);
  };

  const header = h("header", { class: "recipe-head" },
    h("h1", {}, recipe.title, recipe.title_local ? h("span", { class: "local" }, recipe.title_local) : null),
    recipe.summary ? h("p", { class: "lede" }, recipe.summary) : null,
    h("div", { class: "meta" },
      serves, recipe.total_time ? h("span", { class: "chip" }, recipe.total_time) : null,
      (recipe.steps || []).length ? h("button", { class: "btn no-print cook-btn", onclick: startCooking }, "Start cooking") : null,
      h("button", { class: "btn ghost no-print", onclick: share }, "Share"),
      h("button", { class: "btn ghost no-print", onclick: () => window.print() }, "Print recipe card")),
    shareStatus);

  const ingredients = h("section", { class: "card ingredients" },
    h("h2", {}, "Ingredients"),
    h("div", { class: "scale no-print", role: "group", "aria-label": "How much to make" }, scaleButtons),
    ingredientList,
    h("button", { class: "btn ghost no-print list-add", type: "button", onclick: () => {
      addToList(recipe, scale);
      window.andaazToast?.("Added to your shopping list");
    } }, "Add to my list"),
    h("a", { class: "no-print small", href: "#/list" }, "Open my list"));

  const steps = h("ol", { class: "steps" }, (recipe.steps || []).map((s) => {
    const frames = h("div", { class: "frames" },
      s.vague && demo ? h("div", { class: "frame-placeholder" }, "Frames from your video appear here") : null);
    const videoCue = h("p", { class: "cue video-cue", hidden: !s.cue_from_video },
      h("strong", {}, "Seen in the video: "), h("span", {}, s.cue_from_video || ""));
    stepEls.set(s.n, { frames, videoCue });
    return h("li", { class: `step${s.vague ? " vague" : ""}` },
      h("div", { class: "step-n" }, s.n),
      h("div", { class: "step-body" },
        h("p", { class: "step-text" }, s.text),
        h("div", { class: "step-meta" },
          s.heat ? h("span", { class: "chip" }, `${s.heat} heat`) : null,
          s.duration ? h("span", { class: "chip" }, s.duration) : null,
          video ? h("button", { class: "chip time no-print", onclick: () => seekTo(s.start_sec) }, `▶ ${fmtTime(s.start_sec)}`) :
            practice ? null : h("span", { class: "chip time" }, fmtTime(s.start_sec))),
        s.quote ? h("blockquote", {}, h("span", { class: "who" }, `${cookName}: `), h("span", { class: "local" }, `“${s.quote}”`)) : null,
        s.cue_from_speech ? h("p", { class: "cue" }, h("strong", {}, "Look for: "), s.cue_from_speech) : null,
        s.vague ? h("p", { class: "vague-note" }, h("span", { class: "badge" }, "andaaz se"), practice ? " Judge this one by your senses" : ` ${cookName} showed this instead of saying it`, s.vague_phrase ? ` (“${s.vague_phrase}”)` : "", ".") : null,
        frames, videoCue, s.vague ? notes.box("step", s.n, cookName) : null));
  }));

  const extras = h("div", { class: "extras" },
    (recipe.tips || []).length ? h("section", { class: "card" }, h("h2", {}, `${cookName}'s tips`), h("ul", {}, recipe.tips.map((t) => h("li", {}, t)))) : null,
    (recipe.open_questions || []).length ? h("section", { class: "card ask" }, h("h2", {}, `Ask ${cookName === "The cook" ? "them" : cookName} next time`), h("ul", {}, recipe.open_questions.map((q, i) => h("li", {}, q, notes.box("question", i + 1, cookName))))) : null);

  const vagueCount = (recipe.steps || []).filter((s) => s.vague).length;
  const onlyVague = h("button", { class: "chip no-print", type: "button", "aria-pressed": "false", onclick: () => {
    onlyVague.setAttribute("aria-pressed", String(steps.classList.toggle("only-vague")));
  } }, `Only the andaaz steps (${vagueCount})`);
  const main = h("section", { class: "main" }, h("h2", {}, "Steps"), vagueCount ? onlyVague : null, scaleNote, cueStatus, steps, extras);
  const jump = (target) => target.scrollIntoView({ behavior: "smooth", block: "start" });

  const el = h("article", { class: "recipe" },
    header, diary.el,
    h("div", { class: "recipe-grid" },
      h("aside", { class: "side" }, video ? h("div", { class: "video-wrap no-print" }, video) : null, ingredients),
      main),
    (recipe.steps || []).length ? h("div", { class: "cook-bar no-print" }, // phones only
      h("button", { class: "btn cook-btn", type: "button", onclick: startCooking }, "Start cooking"),
      h("button", { class: "btn ghost", type: "button", onclick: () => jump(ingredients) }, "Ingredients"),
      h("button", { class: "btn ghost", type: "button", onclick: () => jump(main) }, "Steps")) : null);

  return {
    el,
    showFrames(n, frames) {
      const target = stepEls.get(n);
      if (!target) return;
      stepFrames.set(n, frames);
      target.frames.replaceChildren(...frames.map((f) =>
        h("button", { class: "frame no-print", title: `Jump to ${fmtTime(f.t)}`, onclick: () => seekTo(f.t) },
          h("img", { src: f.src, alt: `Video frame at ${fmtTime(f.t)}` }), h("span", {}, fmtTime(f.t)))));
    },
    setCueStatus(text, busy = false) {
      cueStatus.textContent = text;
      cueStatus.classList.toggle("busy", busy);
    },
    updateCues(newRecipe, st) {
      recipe = newRecipe; // cook mode opens with the latest cues
      for (const s of newRecipe.steps || []) {
        const target = stepEls.get(s.n);
        if (target && s.cue_from_video) {
          target.videoCue.hidden = false;
          target.videoCue.lastChild.textContent = s.cue_from_video;
        }
      }
      cueStatus.textContent =
        st.cues === "done" ? "" :
        st.cues === "failed" ? "Couldn't read the video for cues." :
        "Reading the video for the vague steps…";
      cueStatus.classList.toggle("busy", st.cues !== "done" && st.cues !== "failed");
    },
  };
}

backdrop.start(document.getElementById("backdrop-toggle"));
paintListCount();
watchConnection();
window.addEventListener("hashchange", route);
route();
