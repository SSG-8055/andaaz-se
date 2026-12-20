// The Vision Lab (#/vision): see what the computer sees in a pan, and teach it "ready" by example.
// It opens with a drawn pan and a roast slider, so it works with no photo, no camera and no backend.

const LAB_VIEWS = { photo: "Picture", colour: "Colour", shine: "Shine", texture: "Texture" };

// A drawn pan of besan at any roast from 0 (raw) to 1 (burnt). Seeded, so the same roast always looks the same.
function drawPan(canvas, roast) {
  const ctx = canvas.getContext("2d");
  const S = canvas.width, mid = S / 2;
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stops = [[236, 218, 160], [214, 160, 78], [160, 92, 38], [66, 38, 24]];
  const at = Math.min(roast, 0.999) * 3, i = Math.floor(at);
  const food = stops[i].map((v, c) => v + (stops[i + 1][c] - v) * (at - i));
  const shade = (k) => `rgb(${food.map((v) => Math.max(0, Math.min(255, Math.round(v * k)))).join(",")})`;
  ctx.fillStyle = "#2b2825"; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = "#57524c"; ctx.beginPath(); ctx.arc(mid, mid, S * 0.48, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(1); ctx.beginPath(); ctx.arc(mid, mid, S * 0.44, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.clip();
  for (let k = 0; k < 900; k++) { // clumps, which loosen as it roasts
    ctx.fillStyle = shade(0.86 + rand() * 0.26);
    ctx.beginPath(); ctx.arc(rand() * S, rand() * S, S * (0.006 + rand() * 0.022 * (1.1 - roast)), 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "rgba(255,250,235,.85)";
  for (let k = 0; k < 10 + roast * 60; k++) { // ghee catching the light
    ctx.beginPath(); ctx.ellipse(rand() * S, rand() * S, S * 0.012, S * 0.005, rand() * 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Paint one measurement over the picture, so you can see where it comes from.
function drawView(canvas, image, view) {
  const out = new ImageData(new Uint8ClampedArray(image.data), EYE, EYE);
  if (view !== "photo") {
    const lab = [];
    for (let i = 0; i < EYE * EYE; i++) lab.push(toLab(image.data[i * 4], image.data[i * 4 + 1], image.data[i * 4 + 2]));
    const mean = lab.reduce((s, p) => s + p[0], 0) / lab.length;
    for (let i = 0; i < lab.length; i++) {
      const [L, a, b] = lab[i];
      let rgb;
      if (view === "colour") { // colour with the light and dark taken out
        const strong = (v) => 128 + v * 2.2;
        rgb = [strong(a + b * 0.3), strong(-a + b * 0.3), strong(-b)];
      } else {
        const right = lab[i + 1] || lab[i], below = lab[i + EYE] || lab[i];
        const v = view === "shine" ? Math.max(0, L - mean - 12) * 9 : (Math.abs(L - right[0]) + Math.abs(L - below[0])) * 9;
        rgb = [v, v * 0.8, v * 0.45];
      }
      out.data.set(rgb, i * 4);
    }
  }
  const small = document.createElement("canvas");
  small.width = small.height = EYE;
  small.getContext("2d").putImageData(out, 0, 0);
  canvas.getContext("2d").drawImage(small, 0, 0, canvas.width, canvas.height);
}

function showVision() {
  const pan = h("canvas", { width: 480, height: 480 });
  const screen = h("canvas", { width: 480, height: 480, role: "img", "aria-label": "What the computer sees" });
  const palette = h("div", { class: "lab-palette", "aria-label": "Main colours" });
  const numbers = h("dl", { class: "lab-numbers" });
  const verdict = h("p", { class: "lab-verdict", role: "status" });
  const memory = h("div", { class: "lab-memory" });
  const roast = h("input", { type: "range", min: 0, max: 100, value: 15, "aria-label": "Roast" });
  const file = h("input", { type: "file", accept: "image/*", hidden: true, "aria-label": "A photo of food" });
  const msg = h("p", { class: "msg", role: "status" });
  let taught = []; // { label, f, colour }. Starts empty on every visit, so you can watch it learn
  let source = pan; // the drawn pan, or a photo
  let view = "photo";
  let image, f;

  const viewButtons = Object.entries(LAB_VIEWS).map(([v, text]) =>
    h("button", { class: "chip", type: "button", onclick: () => { view = v; draw(); } }, text));

  function draw() {
    if (source === pan) drawPan(pan, roast.value / 100);
    image = eyePixels(source);
    f = readPan(image);
    if (view === "photo") {
      const w = source.width, hgt = source.height, side = Math.min(w, hgt);
      screen.getContext("2d").drawImage(source, (w - side) / 2, (hgt - side) / 2, side, side, 0, 0, 480, 480);
    } else drawView(screen, image, view);
    viewButtons.forEach((b, i) => b.setAttribute("aria-pressed", String(Object.keys(LAB_VIEWS)[i] === view)));
    palette.replaceChildren(...panPalette(image).map((c) =>
      h("span", { style: `background:rgb(${c.rgb.join(",")});flex-grow:${Math.round(c.share * 100)}`, title: `${Math.round(c.share * 100)}%` })));
    numbers.replaceChildren(...[
      ["Brightness", f.L, "0 is black, 100 is white"], ["Redness", f.a, "higher is redder"], ["Goldenness", f.b, "higher is more golden"],
      ["Shine", `${Math.round(f.shine * 100)}%`, "share of the pan catching light"], ["Texture", f.texture, "higher is rougher"],
    ].map(([name, value, hint]) => h("div", { title: hint }, h("dt", {}, name), h("dd", {}, value))));
    judge();
  }

  function judge() {
    const judged = judgePan(f, taught);
    const kinds = new Set(taught.map((e) => e.label)).size;
    verdict.dataset.verdict = judged?.verdict || "unclear";
    verdict.replaceChildren(...(!judged
      ? ["It knows nothing yet. Set the roast, then tell it what it is looking at."]
      : judged.verdict === "unclear"
        ? [h("strong", {}, "Not sure. "), "This isn't much like anything you've shown it. Teach it this one."]
        : [h("strong", {}, `${EYE_LABELS[judged.verdict]}. `),
          kinds < 2 ? "It has only seen one kind of pan. Show it another." : `${Math.round(judged.sure * 100)}% sure, from ${taught.length} examples.`]));
    memory.replaceChildren(...taught.map((e) => h("span", { class: "lab-example", "data-verdict": e.label },
      h("i", { style: `background:rgb(${e.colour.join(",")})`, "aria-hidden": "true" }), EYE_LABELS[e.label])),
    ...(taught.length ? [h("button", { class: "link", type: "button", onclick: () => { taught = []; judge(); } }, "Start again")] : []));
  }

  const teach = (label) => {
    taught = [...taught, { label, f, colour: panPalette(image)[0].rgb }].slice(-MAX_EXAMPLES);
    judge();
  };

  roast.addEventListener("input", () => { source = pan; msg.textContent = ""; draw(); });
  file.addEventListener("change", async () => {
    const chosen = file.files[0];
    file.value = "";
    if (!chosen) return;
    try {
      source = toPhoto(await createImageBitmap(chosen));
      msg.textContent = "Reading your photo. It stays on this device. Move the slider to go back to the drawn pan.";
      draw();
    } catch {
      msg.textContent = "That photo could not be opened.";
    }
  });

  draw();
  app.replaceChildren(
    h("section", { class: "hero" },
      h("p", { class: "eyebrow" }, "The Vision Lab"),
      h("h1", {}, "Teach a computer ", h("em", {}, "what “ready” looks like.")),
      h("p", { class: "lede" }, "Dadi learned by seeing it a hundred times. This learns the same way, from just a few. Roast the besan, label a few pans, then move the slider and watch it decide. The same eye runs in cook mode, through your camera.")),
    h("section", { class: "card lab" },
      h("div", { class: "lab-see" }, screen,
        h("div", { class: "scale", role: "group", "aria-label": "What to show" }, viewButtons), palette),
      h("div", { class: "lab-teach" },
        h("label", { class: "lab-roast" }, h("span", {}, "Roast the besan"), roast,
          h("span", { class: "small lab-ends" }, h("span", {}, "raw"), h("span", {}, "burnt"))),
        verdict,
        h("p", { class: "small" }, "Teach it. This pan is:"),
        h("div", { class: "live-teach" }, Object.entries(EYE_LABELS).map(([label, text]) =>
          h("button", { class: "btn ghost", type: "button", onclick: () => teach(label) }, text))),
        memory, numbers,
        h("button", { class: "link", type: "button", onclick: () => file.click() }, "Try it on a photo of your own food"), file, msg)),
    h("section", { class: "how" }, [
      ["1", "Look", "Only the middle of the picture counts: the food, not the stove."],
      ["2", "Measure", "Colour the way eyes judge it (CIELAB), spots of shine, and roughness."],
      ["3", "Remember", "Each pan you label is kept as a few numbers, never as a picture."],
      ["4", "Compare", "A new pan gets the label of the examples nearest to it."],
    ].map(([n, t, d]) => h("div", { class: "how-item" }, h("span", { class: "how-n" }, n), h("h3", {}, t), h("p", {}, d)))),
    h("p", { class: "muted" }, "The pan above is a drawing. Real kitchens have changing light and steam, so in cook mode treat this as a second opinion. It can't tell whether food is safe to eat."));
}
