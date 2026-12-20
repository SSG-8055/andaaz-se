// The Andaaz Decoder: what common kitchen phrases usually mean.
// These are typical ranges, not rules. Every cook's "thoda sa" is different, which is why the app also reads the video.

const DECODER = [
  { term: "chutki bhar", local: "चुटकी भर", kind: "amount", means: "A pinch", approx: "about ⅛ tsp", cue: "What you can hold between thumb and two fingers.", match: /chutki/i },
  { term: "thoda sa", local: "थोड़ा सा", kind: "amount", means: "A little", approx: "½ to 1 tsp for spices, 1 to 2 tbsp for liquids", cue: "Less than you think. You can always add more.", match: /thoda|thodi|thoda sa/i },
  { term: "bas itna", local: "बस इतना", kind: "amount", means: "Just this much (with a gesture)", approx: "Whatever she showed. See the video frames", cue: "The amount is in her hands, not her words.", match: /\bbas itna\b|\bitna\b/i },
  { term: "mutthi bhar", local: "मुट्ठी भर", kind: "amount", means: "A fistful", approx: "about ¼ to ⅓ cup", cue: "A loosely closed hand, not packed.", match: /mutthi|muththi|handful/i },
  { term: "ek katori", local: "एक कटोरी", kind: "amount", means: "One small bowl", approx: "about 150 to 200 ml", cue: "Ask which katori. Every kitchen has its own.", match: /katori/i },
  { term: "ek chammach", local: "एक चम्मच", kind: "amount", means: "One spoon", approx: "usually a tablespoon, heaped", cue: "Home spoons are bigger than measuring spoons.", match: /chammach|chamach|spoon/i },
  { term: "jitna chahiye", local: "जितना चाहिए", kind: "amount", means: "As much as needed", approx: "Taste and adjust", cue: "Start low, taste, then add.", match: /jitna chahiye|as needed/i },
  { term: "swaad anusaar", local: "स्वाद अनुसार", kind: "amount", means: "To taste", approx: "Salt: about 1 tsp per 500 g to start", cue: "Taste at the end, not the start.", match: /swaad|swad|to taste/i },
  { term: "aadha", local: "आधा", kind: "amount", means: "Half", approx: "Half of whatever she just used", cue: "Half relative to the last measure she showed.", match: /\baadha|\badha|half of/i },
  { term: "ek ubaal", local: "एक उबाल", kind: "doneness", means: "One boil", approx: "Until it rises once, then lower the heat", cue: "Watch the edges: bubbles climb, then the whole surface lifts.", match: /ubaal|ubal|one boil/i },
  { term: "sunhera hone tak", local: "सुनहरा होने तक", kind: "doneness", means: "Until golden", approx: "3 to 6 min on medium", cue: "Light brown with a nutty smell. Darker means bitter.", match: /sunhera|golden/i },
  { term: "tel chhodne tak", local: "तेल छोड़ने तक", kind: "doneness", means: "Until the oil separates", approx: "8 to 15 min for a masala", cue: "Oil shines at the edges and the masala pulls away from the pan.", match: /tel chhod|oil (leaves|separates)|ghee (leaves|separates)/i },
  { term: "gal jaane tak", local: "गल जाने तक", kind: "doneness", means: "Until soft and melting", approx: "Presses flat with a spoon", cue: "No resistance when you press it against the pan.", match: /gal ja|gal jane|soft and melting/i },
  { term: "kachchapan jaane tak", local: "कच्चापन जाने तक", kind: "doneness", means: "Until the raw smell goes", approx: "1 to 3 min for ginger-garlic, 10+ for besan", cue: "The sharp smell turns warm and toasty.", match: /kachcha|raw smell/i },
  { term: "dheemi aanch", local: "धीमी आँच", kind: "heat", means: "Low flame", approx: "The smallest steady flame", cue: "You can hold your hand above the pan for a few seconds.", match: /dheemi|dhimi|low heat|low flame/i },
  { term: "tez aanch", local: "तेज़ आँच", kind: "heat", means: "High flame", approx: "Full flame", cue: "Things sizzle the moment they land.", match: /tez|high heat|high flame/i },
];

const KIND_LABEL = { amount: "How much", doneness: "How long", heat: "How hot" };

// Find the first phrase in a piece of text that the decoder knows.
function decodeText(text) {
  if (!text) return null;
  return DECODER.find((d) => d.match.test(text)) || null;
}

function decoderCard(d) {
  return h("article", { class: "decoder-card", "data-kind": d.kind },
    h("div", { class: "decoder-top" },
      h("span", { class: "pill" }, KIND_LABEL[d.kind]),
      h("span", { class: "local muted" }, d.local)),
    h("h3", {}, `“${d.term}”`),
    h("p", { class: "decoder-means" }, d.means),
    h("p", { class: "decoder-approx" }, h("span", { class: "muted" }, "Rough guide: "), d.approx),
    h("p", { class: "small" }, d.cue));
}

function showDecoder() {
  const grid = h("div", { class: "decoder-grid" });
  const none = h("p", { class: "muted", role: "status" });
  const search = h("input", { type: "search", placeholder: "Try “chutki”, “golden” or “katori”", "aria-label": "Search phrases" });
  let kind = "all";
  const filters = ["all", "amount", "doneness", "heat"].map((k) =>
    h("button", { class: "chip", type: "button", "aria-pressed": k === kind ? "true" : "false", onclick: () => { kind = k; draw(); } },
      k === "all" ? "All" : KIND_LABEL[k]));
  const draw = () => {
    const q = search.value.trim().toLowerCase();
    filters.forEach((b, i) => b.setAttribute("aria-pressed", ["all", "amount", "doneness", "heat"][i] === kind ? "true" : "false"));
    const found = DECODER.filter((d) => (kind === "all" || d.kind === kind) &&
      (!q || [d.term, d.local, d.means, d.approx, d.cue].join(" ").toLowerCase().includes(q)));
    grid.replaceChildren(...found.map(decoderCard));
    none.textContent = found.length ? "" : "Not in the decoder yet. Record it and let the video show it.";
  };
  search.addEventListener("input", draw);

  // Paste a line and see which phrases it contains.
  const input = h("textarea", { rows: 3, placeholder: "Paste what she said, e.g. “ghee bas itna daalo, phir sunhera hone tak bhuno, namak swaad anusaar”" });
  const out = h("div", { class: "decoder-out", role: "status" });
  const translate = () => {
    const text = input.value;
    const hits = DECODER.filter((d) => d.match.test(text));
    out.replaceChildren(...(text.trim()
      ? hits.length
        ? hits.map((d) => h("div", { class: "decoder-hit" }, h("strong", {}, d.term), h("span", {}, ` → ${d.means}. ${d.approx}.`)))
        : [h("p", { class: "muted" }, "No known phrases found. The full app would read the video for this one.")]
      : []));
  };
  input.addEventListener("input", translate);

  draw();
  app.replaceChildren(
    h("section", { class: "hero" },
      h("p", { class: "eyebrow" }, "The Andaaz Decoder"),
      h("h1", {}, "What does ", h("em", {}, "“thoda sa”"), " actually mean?"),
      h("p", { class: "lede" }, `${DECODER.length} phrases every Indian kitchen uses, with what they usually mean. These are typical ranges, not rules. Every cook's andaaz is a little different, which is why Andaaz Se also reads the video.`)),
    h("section", { class: "card decoder-try" },
      h("h2", {}, "Decode a sentence"),
      input, out),
    h("div", { class: "decoder-tools" },
      h("div", { class: "scale", role: "group", "aria-label": "Filter" }, filters), search),
    none, grid);
}
