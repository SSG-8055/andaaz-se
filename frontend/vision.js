// The eye: small computer vision that runs in the browser, with nothing uploaded.
// It turns a picture of a pan into a few numbers (colour, shine, texture), compares pans with each other, and
// learns by example: every pan you label is remembered, and a new pan gets the label of the ones it looks most like.

const EYE = 96; // pictures are read at 96 x 96. Plenty for colour and texture, and fast enough for live video
const EYE_LABELS = { not_yet: "Not yet", ready: "Looks right", gone_past: "Gone past" };
const MAX_EXAMPLES = 12; // per step

// The middle square of a picture, video frame or canvas.
function eyePixels(source) {
  const w = source.videoWidth || source.naturalWidth || source.width;
  const h = source.videoHeight || source.naturalHeight || source.height;
  const side = Math.min(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = EYE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, (w - side) / 2, (h - side) / 2, side, side, 0, 0, EYE, EYE);
  return ctx.getImageData(0, 0, EYE, EYE);
}

// sRGB to CIELAB, where equal distances look equally different to people.
function toLab(r, g, b) {
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const R = lin(r), G = lin(g), B = lin(b);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505);
  const y = f(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

// Everything we measure. Only a circle in the middle counts, where the food is, not the stove around it.
function readPan(image) {
  const lab = new Float32Array(EYE * EYE * 3);
  for (let i = 0; i < EYE * EYE; i++) lab.set(toLab(image.data[i * 4], image.data[i * 4 + 1], image.data[i * 4 + 2]), i * 3);

  const inside = [];
  const r2 = (EYE * 0.4) ** 2;
  for (let y = 1; y < EYE - 1; y++) {
    for (let x = 1; x < EYE - 1; x++) if ((x - EYE / 2) ** 2 + (y - EYE / 2) ** 2 < r2) inside.push(y * EYE + x);
  }
  const n = inside.length;
  let L = 0, a = 0, b = 0, LL = 0, texture = 0;
  const hist = new Array(36).fill(0);
  const bin = (v, from, to) => Math.max(0, Math.min(5, Math.floor(((v - from) / (to - from)) * 6)));
  for (const i of inside) {
    const l = lab[i * 3];
    L += l; LL += l * l; a += lab[i * 3 + 1]; b += lab[i * 3 + 2];
    texture += (Math.abs(l - lab[(i + 1) * 3]) + Math.abs(l - lab[(i + EYE) * 3])) / 2;
    hist[bin(lab[i * 3 + 1], -20, 60) * 6 + bin(lab[i * 3 + 2], -20, 80)]++;
  }
  L /= n; a /= n; b /= n;
  const spread = Math.sqrt(Math.max(0, LL / n - L * L));
  // Shine: small spots much brighter than the rest, like light on ghee.
  const bright = Math.max(L + 2 * spread, L + 15);
  const shine = inside.filter((i) => lab[i * 3] > bright).length / n;
  const round = (v, d = 1) => Number(v.toFixed(d));
  return { L: round(L), a: round(a), b: round(b), shine: round(shine, 3), texture: round(texture / n), hist: hist.map((v) => round(v / n, 3)) };
}

// 0 is identical. Brightness counts less than colour, because kitchens are lit differently.
function panDistance(x, y) {
  const overlap = x.hist.reduce((sum, v, i) => sum + Math.min(v, y.hist[i]), 0);
  return Math.hypot((x.L - y.L) * 0.6, x.a - y.a, x.b - y.b, (x.texture - y.texture) * 0.8, (x.shine - y.shine) * 60, (1 - overlap) * 12);
}
const panMatch = (x, y) => Math.round(100 * Math.exp(-((panDistance(x, y) / 38) ** 2)));

// Compare with labelled examples: [{ label, f }]. Close examples count far more than distant ones.
function judgePan(f, examples) {
  if (!examples.length) return null;
  const near = examples.map((e) => ({ ...e, d: panDistance(f, e.f) })).sort((p, q) => p.d - q.d);
  const ready = near.find((e) => e.label === "ready");
  const result = { match: ready ? panMatch(f, ready.f) : null, like: ready || near[0], verdict: "unclear", sure: 0 };
  if (near[0].d > 40) return result; // nothing like anything it has seen
  const votes = {};
  for (const e of near) votes[e.label] = (votes[e.label] || 0) + Math.exp(-((e.d / 12) ** 2));
  const total = Object.values(votes).reduce((s, v) => s + v, 0);
  if (Object.keys(votes).length === 1) {
    // It has only seen one kind of pan, so it can say "like that one" but not what else this might be.
    if (near[0].d < 18) Object.assign(result, { verdict: near[0].label, sure: Math.exp(-((near[0].d / 38) ** 2)) });
    return result;
  }
  if (!total) return result;
  const [verdict, vote] = Object.entries(votes).sort((p, q) => q[1] - p[1])[0];
  return Object.assign(result, { verdict, sure: vote / total });
}

// The difference in a cook's words.
function panInWords(mine, target, whose) {
  const words = [];
  const dL = mine.L - target.L, da = mine.a - target.a, db = mine.b - target.b;
  if (dL > 6) words.push("lighter"); else if (dL < -6) words.push("darker");
  if (da > 6) words.push("redder"); else if (db > 9) words.push("more golden"); else if (db < -9) words.push("less golden"); else if (da < -6) words.push("less red");
  if (mine.shine - target.shine > 0.03) words.push("shinier"); else if (target.shine - mine.shine > 0.03) words.push("less shiny");
  if (mine.texture - target.texture > 2.5) words.push("rougher"); else if (target.texture - mine.texture > 2.5) words.push("smoother");
  if (!words.length) return `Very close to ${whose} in colour and texture.`;
  return `Yours is ${words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]} than ${whose}.`;
}

// How much changed between two frames. High means the phone is moving, so the reading can't be trusted.
function frameMotion(now, before) {
  let sum = 0;
  for (let i = 0; i < now.data.length; i += 16) sum += Math.abs(now.data[i + 1] - before.data[i + 1]);
  return sum / (now.data.length / 16);
}

// The main colours, by k-means, most common first: [{ rgb, share }].
function panPalette(image, k = 4) {
  const px = [];
  for (let i = 0; i < EYE * EYE; i += 3) {
    const x = i % EYE, y = Math.floor(i / EYE);
    if ((x - EYE / 2) ** 2 + (y - EYE / 2) ** 2 < (EYE * 0.4) ** 2) px.push([image.data[i * 4], image.data[i * 4 + 1], image.data[i * 4 + 2]]);
  }
  px.sort((p, q) => p[0] + p[1] + p[2] - (q[0] + q[1] + q[2]));
  let centres = Array.from({ length: k }, (_, i) => px[Math.floor(((i + 0.5) / k) * px.length)]);
  let groups = [];
  for (let round = 0; round < 8; round++) {
    groups = centres.map(() => []);
    for (const p of px) {
      let best = 0, bestD = Infinity;
      centres.forEach((c, i) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      });
      groups[best].push(p);
    }
    centres = groups.map((g, i) => (g.length ? [0, 1, 2].map((c) => Math.round(g.reduce((s, p) => s + p[c], 0) / g.length)) : centres[i]));
  }
  return centres.map((rgb, i) => ({ rgb, share: groups[i].length / px.length })).filter((c) => c.share > 0.01).sort((p, q) => q.share - p.share);
}

// What you have taught it for one step. Only the numbers are kept, never the picture, and only in this browser.
const eyeKey = (recipe, n) => `andaaz-eye-${recipe}-${n}`;
function learnedPans(recipe, n) {
  const saved = recall(eyeKey(recipe, n));
  return Array.isArray(saved) ? saved.filter((e) => EYE_LABELS[e?.label] && e.f?.hist?.length === 36) : [];
}
function teachPan(recipe, n, label, f) {
  remember(eyeKey(recipe, n), [...learnedPans(recipe, n), { label, f, at: Date.now() }].slice(-MAX_EXAMPLES));
}
const forgetPans = (recipe, n) => remember(eyeKey(recipe, n), null);
