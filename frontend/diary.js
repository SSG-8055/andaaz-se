// The cooking diary: how it turned out, and what to change. Shown the next time you open the recipe.
// Kept in this browser.

const OUTCOMES = { great: "😋 Just right", close: "🙂 Nearly there", off: "😕 Not this time" };

function createDiary(recipeKey) {
  const KEY = `andaaz-diary-${recipeKey}`;
  const entries = () => {
    const saved = recall(KEY);
    return Array.isArray(saved) ? saved : [];
  };
  const el = h("section", { class: "diary no-print", "aria-label": "Cooking diary" });
  const when = (at) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const line = (e) => `${OUTCOMES[e.outcome] || ""}${e.note ? `. Next time: ${e.note}` : ""}`;
  const last = () => entries().at(-1);

  const show = () => {
    const all = entries();
    const button = h("button", { class: "link", type: "button", onclick: ask }, all.length ? "I cooked it again" : "I cooked this");
    if (!all.length) return el.replaceChildren(button);
    const [latest, ...older] = [...all].reverse();
    el.replaceChildren(h("div", { class: "card" },
      h("h2", {}, `Cooked ${all.length === 1 ? "once" : `${all.length} times`}`),
      h("p", {}, h("strong", {}, `${when(latest.at)}: `), line(latest)),
      ...(older.length ? [h("details", {}, h("summary", {}, "Earlier times"),
        h("ul", {}, older.map((e) => h("li", {}, `${when(e.at)}: ${line(e)}`))))] : []),
      button));
  };

  function ask() {
    const note = h("input", { type: "text", maxlength: 200, placeholder: "Less sugar, roast it longer…" });
    const save = (outcome) => {
      remember(KEY, [...entries(), { at: Date.now(), outcome, note: note.value.trim() }].slice(-30));
      show();
      window.andaazToast?.("Saved in your diary");
    };
    el.replaceChildren(h("div", { class: "card" }, h("h2", {}, "How did it turn out?"),
      h("label", {}, h("span", {}, "What would you change next time? (optional)"), note),
      h("div", { class: "rec-actions" },
        Object.entries(OUTCOMES).map(([k, label]) => h("button", { class: "btn ghost", type: "button", onclick: () => save(k) }, label)),
        h("button", { class: "link", type: "button", onclick: show }, "Not now"))));
    el.scrollIntoView({ block: "center" });
    note.focus({ preventScroll: true });
  }

  show();
  return { el, ask, reminder: () => (last() ? `Last time (${when(last().at)}): ${line(last())}` : "") };
}
