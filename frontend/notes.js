// "Your andaaz": what the family used for a vague step, and the cook's answers to open questions.
// Saved through the API, or in this browser only for the demo and practice recipes.

const VERDICTS = { less: "a little less", same: "the same again", more: "a little more" };

function createNotes(recipeId, localId) {
  const LOCAL_KEY = `andaaz-${localId}-notes`;
  const items = new Map();
  const listeners = [];
  const keyOf = (kind, n) => `${kind}-${n}`;
  const notify = (key) => listeners.forEach((l) => (key === undefined || l.key === key) && l.fn());

  async function load() {
    const list = recipeId
      ? (await api(`/recipes/${recipeId}/notes`)).notes
      : JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]");
    for (const note of list) items.set(keyOf(note.kind, note.n), note);
    notify();
  }

  async function save(kind, n, text, verdict) {
    let note = text.trim() ? { kind, n, text: text.trim(), verdict } : null;
    if (recipeId) {
      ({ note } = await api(`/recipes/${recipeId}/notes`, {
        method: "POST", body: JSON.stringify({ kind, n, text, verdict }),
      }));
    }
    const key = keyOf(kind, n);
    if (note) items.set(key, note);
    else items.delete(key);
    if (!recipeId) localStorage.setItem(LOCAL_KEY, JSON.stringify([...items.values()]));
    notify(key);
  }

  // Shows the saved note, or a button that opens a small form.
  function box(kind, n, cookName) {
    const isStep = kind === "step";
    const el = h("div", { class: "note" });

    const show = () => {
      const note = items.get(keyOf(kind, n));
      if (!note) {
        return el.replaceChildren(h("button", { class: "link no-print", type: "button", onclick: edit },
          isStep ? "+ What worked for you?" : "+ Add the answer"));
      }
      el.replaceChildren(h("p", { class: "note-saved" },
        h("strong", {}, isStep ? "Your andaaz: " : `${cookName} says: `), note.text,
        note.verdict ? ` · next time, ${VERDICTS[note.verdict]}` : "",
        " ", h("button", { class: "link no-print", type: "button", onclick: edit }, "Edit")));
    };

    const edit = () => {
      const note = items.get(keyOf(kind, n)) || {};
      const label = isStep ? "What worked for you?" : "The answer";
      const text = h("input", {
        type: "text", maxlength: 300, value: note.text, "aria-label": label,
        placeholder: isStep ? "e.g. 3 tablespoons, my blue katori" : "e.g. It holds about 150 ml",
      });
      const verdict = isStep ? h("select", { "aria-label": "Next time" },
        h("option", { value: "" }, "Next time…"),
        Object.entries(VERDICTS).map(([v, t]) => h("option", { value: v, selected: v === note.verdict }, t))) : null;
      const button = h("button", { class: "btn small-btn", type: "submit" }, "Save");
      const msg = h("span", { class: "msg", role: "status" });
      el.replaceChildren(h("form", {
        class: "note-form no-print",
        onsubmit: async (e) => {
          e.preventDefault();
          button.disabled = true;
          try {
            await save(kind, n, text.value, (verdict && verdict.value) || null);
          } catch (err) {
            msg.textContent = `Couldn't save: ${err.message}`;
            button.disabled = false;
          }
        },
      }, text, verdict, button, h("button", { class: "link", type: "button", onclick: show }, "Cancel"), msg));
      text.focus();
    };

    listeners.push({ key: keyOf(kind, n), fn: show });
    show();
    return el;
  }

  return { load, box };
}
