// The upload panel on the home page: pick a video, see it, send it, with progress you can cancel or repeat.

const MAX_BYTES = 2e9; // Amazon Transcribe's limits
const MAX_SECONDS = 4 * 3600;

function uploadCard() {
  const file = h("input", { type: "file", id: "file", accept: "video/*,audio/*", class: "sr-only" });
  const dish = h("input", { type: "text", id: "dish", placeholder: "Gajar ka halwa", maxlength: 80 });
  const cook = h("input", { type: "text", id: "cook", placeholder: "Dadi", maxlength: 80 });
  const drop = h("label", { class: "drop", for: "file" },
    h("span", { class: "drop-title" }, "Choose a video, or drop one here"), file,
    h("span", { class: "hint" }, "MP4, WebM, M4A, MP3 or WAV, up to 2 GB"));
  const preview = h("div", { class: "picked" });
  const details = h("div", { class: "row" },
    h("label", {}, h("span", {}, "What are they making? (optional)"), dish),
    h("label", {}, h("span", {}, "Who is cooking? (optional)"), cook));
  const bar = h("div", { class: "bar-fill" });
  const progress = h("div", { class: "bar" }, bar);
  const msg = h("p", { class: "msg", role: "status" });
  const send = h("button", { class: "btn cook-btn", type: "submit" }, "Make the recipe");
  const cancel = h("button", { class: "btn ghost", type: "button", onclick: () => abort.abort() }, "Cancel");
  const record = h("a", { class: "btn ghost", href: "#/record" }, "● Record one now");
  let picked = null;
  let url = null;
  let abort = null; // set while uploading

  const paint = () => {
    const busy = Boolean(abort);
    drop.hidden = record.hidden = Boolean(picked);
    preview.hidden = details.hidden = send.hidden = !picked;
    cancel.hidden = progress.hidden = !busy;
    send.disabled = dish.disabled = cook.disabled = busy;
    preview.classList.toggle("busy", busy);
  };
  const clear = () => {
    picked = null;
    if (url) URL.revokeObjectURL(url);
    url = null;
    file.value = "";
    paint();
  };

  file.addEventListener("change", () => {
    const f = file.files[0];
    if (!f) return;
    const type = uploadType(f);
    const problem = !type ? "That file type won't work. Use MP4, WebM, M4A, MP3 or WAV."
      : f.size > MAX_BYTES ? "That file is over 2 GB. Trim it, or export it at a lower quality."
      : !f.size ? "That file is empty." : "";
    msg.textContent = problem;
    if (problem) return clear();
    picked = f;
    url = URL.createObjectURL(f);
    const about = h("p", { class: "small" }, `${(f.size / 1e6).toFixed(1)} MB`);
    const media = h(type.startsWith("video") ? "video" : "audio", { src: url, controls: true, playsinline: true, preload: "metadata" });
    media.addEventListener("loadedmetadata", () => {
      if (!Number.isFinite(media.duration)) return;
      about.textContent += ` · ${fmtTime(media.duration)}`;
      if (media.duration > MAX_SECONDS && picked === f && !abort) {
        msg.textContent = "That recording is over 4 hours. Trim it first.";
        clear();
      }
    });
    preview.replaceChildren(media, h("div", {}, h("strong", {}, f.name), about,
      h("button", { class: "link", type: "button", onclick: () => { msg.textContent = ""; clear(); } }, "Choose another")));
    if (type === "video/quicktime") msg.textContent = "iPhone .mov files sometimes fail. If this one does, convert it to MP4.";
    paint();
  });

  const form = h("form", { class: "card upload" },
    h("h2", {}, "Make a recipe from a video"),
    drop, preview, details, progress, msg,
    h("div", { class: "rec-actions" }, send, cancel, record),
    h("p", { class: "hint" }, "Anyone using this app can open the recipe and its video."));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!picked || abort) return;
    const warnLeaving = (ev) => ev.preventDefault();
    addEventListener("beforeunload", warnLeaving);
    abort = new AbortController();
    bar.style.width = "0";
    msg.textContent = "Getting ready…";
    paint();
    try {
      const id = await uploadRecording({
        file: picked, dish: dish.value, cook: cook.value, signal: abort.signal,
        onProgress: (p) => {
          bar.style.width = `${(p.sent / p.total) * 100}%`;
          msg.textContent = uploadLine(p);
        },
      });
      // They may have moved to another page meanwhile: don't pull them away from it.
      if (form.isConnected) location.hash = `#/r/${id}`;
      else window.andaazToast?.("Upload finished. Your recipe is in My kitchen.");
    } catch (err) {
      const cancelled = err.name === "AbortError";
      msg.textContent = cancelled ? "Upload cancelled." : `Upload failed: ${err.message}. Your video is still selected, so you can try again.`;
      if (!form.isConnected && !cancelled) window.andaazToast?.(`Upload failed: ${err.message}`);
    } finally {
      removeEventListener("beforeunload", warnLeaving);
      abort = null;
      paint();
    }
  });
  paint();
  return form;
}
