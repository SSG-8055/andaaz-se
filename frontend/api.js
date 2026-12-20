// Everything that talks to the backend: requests, uploads, and copies of recipes kept for when there is no connection.

const API = (window.ANDAAZ_API || "").replace(/\/$/, "");
const READ_MS = 15000;
const SEND_MS = 35000; // the pan check waits for the model, up to 29 seconds

// Reading is safe to repeat, so a dropped connection or a busy server gets two more tries. Sending is never repeated.
async function api(path, { tries, ...options } = {}) {
  const reading = !options.method || options.method === "GET";
  for (let left = tries ?? (reading ? 3 : 1), wait = 600; ; wait *= 2) {
    try {
      return await request(path, options, reading);
    } catch (err) {
      const passing = !err.status || err.status === 429 || err.status >= 500;
      if (--left <= 0 || !passing || !navigator.onLine) throw err;
      await sleep(wait);
    }
  }
}

async function request(path, options, reading) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), reading ? READ_MS : SEND_MS);
  try {
    const res = await fetch(API + path, {
      ...options,
      signal: abort.signal,
      // Without this header a read needs no CORS preflight, which saves a round trip.
      headers: reading ? {} : { "content-type": "application/json" },
    });
    const body = await res.json().catch((err) => {
      if (abort.signal.aborted) throw err;
      return {};
    });
    if (!res.ok) throw Object.assign(new Error(body.error || body.message || `the server answered ${res.status}`), { status: res.status });
    return body;
  } catch (err) {
    if (err.status) throw err;
    throw new Error(!navigator.onLine ? "you're offline"
      : abort.signal.aborted ? "the server took too long to answer" : "the server couldn't be reached");
  } finally {
    clearTimeout(timer);
  }
}

// ---------- uploads ----------
// The same list as VIDEO_TYPES in backend/andaaz/handlers.py.
const UPLOAD_TYPES = ["video/mp4", "video/webm", "video/quicktime", "audio/mp4", "audio/x-m4a", "audio/mpeg", "audio/wav", "audio/x-wav", "audio/webm", "audio/ogg"];
const TYPE_BY_ENDING = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime", m4a: "audio/mp4", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg" };
const uploadType = (file) => (UPLOAD_TYPES.includes(file.type) ? file.type : TYPE_BY_ENDING[(file.name || "").split(".").pop().toLowerCase()]);

// Sends a video or audio file and returns the new recipe's id.
async function uploadRecording({ file, dish, cook, onProgress, signal }) {
  const up = await api("/uploads", { method: "POST", body: JSON.stringify({ contentType: uploadType(file), dish, cook }) });
  if (signal?.aborted) throw new DOMException("cancelled", "AbortError");
  const started = Date.now();
  await putWithProgress(up.uploadUrl, file, up.contentType, signal, (sent, total) => {
    const seconds = (Date.now() - started) / 1000;
    onProgress({ sent, total, left: seconds > 2 && sent ? (seconds * (total - sent)) / sent : null });
  });
  remember(MINE_KEY, [up.id, ...myRecipes()].slice(0, 100));
  return up.id;
}

function putWithProgress(url, body, contentType, signal, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded, e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`the storage answered ${xhr.status}`)));
    xhr.onerror = () => reject(new Error(navigator.onLine ? "the connection dropped" : "you're offline"));
    xhr.onabort = () => reject(new DOMException("cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(body);
  });
}

const uploadLine = ({ sent, total, left }) =>
  `${Math.round((sent / total) * 100)}% · ${(sent / 1e6).toFixed(1)} of ${(total / 1e6).toFixed(1)} MB` +
  (left === null || sent === total ? "" : left < 60 ? " · under a minute left" : ` · about ${Math.ceil(left / 60)} min left`);

// ---------- what this browser remembers ----------
const MINE_KEY = "andaaz-mine"; // recipes uploaded from this browser
const COPIES_KEY = "andaaz-copies"; // the last recipes opened, to read without a connection
const asList = (saved) => (Array.isArray(saved) ? saved : []);
const myRecipes = () => asList(recall(MINE_KEY));
const savedCopies = () => asList(recall(COPIES_KEY));
const saveCopy = (id, recipe, cook) =>
  remember(COPIES_KEY, [{ id, recipe, cook, at: Date.now() }, ...savedCopies().filter((c) => c.id !== id)].slice(0, 12));

// ---------- connection banner ----------
function watchConnection() {
  const banner = h("p", { class: "offline no-print", role: "status" });
  const paint = () => (banner.textContent = navigator.onLine ? "" : "You're offline. Recipes you've opened before still work.");
  addEventListener("online", paint);
  addEventListener("offline", paint);
  document.body.append(banner);
  paint();
}
