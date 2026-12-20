// The command palette: press Ctrl+K (⌘K on a Mac) or "/" anywhere to jump to a page, a practice recipe,
// a kitchen phrase or an action. Arrow keys to move, Enter to open, Esc to close.

const palette = (() => {
  let dialog = null;

  function items() {
    const go = (hash) => () => { location.hash = hash; };
    const click = (sel) => () => document.querySelector(sel)?.click();
    return [
      ...[
        ["🏠", "Home", "Upload a video and see recent recipes", "#/"],
        ["✨", "Welcome tour", "Three live demos of what it does", "#/welcome"],
        ["🎬", "Play the 3D intro", "The 30-second story in spices", "#/intro"],
        ["🍮", "Sample recipe: Gajar ka Halwa", "A finished recipe from a Hindi recording", "#/demo"],
        ["🎥", "Upload a video", "Turn a cooking video into a recipe", "#/upload"],
        ["⏺️", "Record in the app", "Film the cook with prompts on what to ask", "#/record"],
        ["🍳", "Learn to cook by andaaz", `${LIBRARY.length} practice recipes and a quiz`, "#/learn"],
        ["≈", "Andaaz Decoder", `${DECODER.length} kitchen phrases, decoded`, "#/decoder"],
        ["👁️", "Vision Lab", "Teach the computer what a ready pan looks like", "#/vision"],
        ["🛒", "My shopping list", "Ingredients from every recipe you saved", "#/list"],
      ].map(([icon, title, sub, hash]) => ({ group: "Go to", icon, title, sub, run: go(hash) })),
      ...LIBRARY.map((r) => ({ group: "Practice recipes", icon: r.emoji, title: r.title, sub: `${r.title_local} · teaches ${r.teaches}`, run: go(`#/learn/${r.slug}`) })),
      ...DECODER.map((d) => ({ group: "Kitchen phrases", icon: "≈", title: `“${d.term}”`, sub: `${d.local} · ${d.means}. ${d.approx}`, run: go("#/decoder") })),
      { group: "Actions", icon: "◐", title: "Switch light / dark theme", sub: "Remembered in this browser", run: click("#theme-toggle") },
      { group: "Actions", icon: "✦", title: "Turn the moving background on or off", sub: "The drifting spices behind the page", run: click("#backdrop-toggle") },
      { group: "Actions", icon: "🖨️", title: "Print this page", sub: "Recipes print as a clean card", run: () => print() },
    ];
  }

  const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N} ]/gu, "");
  function score(item, words) {
    const title = norm(item.title), all = `${title} ${norm(item.sub)} ${norm(item.group)}`;
    let total = 0;
    for (const w of words) {
      if (title.startsWith(w)) total += 6;
      else if (title.includes(w)) total += 4;
      else if (all.includes(w)) total += 1;
      else return 0;
    }
    return total;
  }

  function open() {
    if (dialog?.open || document.querySelector("dialog.cook[open]") || document.body.classList.contains("intro-open")) return;
    const all = items();
    const input = h("input", { type: "search", class: "pal-input", placeholder: "Search pages, recipes, phrases…", "aria-label": "Search", autocomplete: "off" });
    const list = h("ul", { class: "pal-list", role: "listbox" });
    let shown = [], at = 0;
    const draw = () => {
      const words = norm(input.value).split(/\s+/).filter(Boolean);
      shown = words.length
        ? all.map((it) => [it, score(it, words)]).filter(([, s]) => s).sort((a, b) => b[1] - a[1]).map(([it]) => it).slice(0, 40)
        : all.filter((it) => it.group !== "Kitchen phrases").slice(0, 24);
      at = 0;
      let group = null;
      list.replaceChildren(...(shown.length ? shown.flatMap((it, i) => {
        const row = h("li", { class: "pal-item", role: "option", "data-i": i, onclick: () => pick(i), onmousemove: () => mark(i) },
          h("span", { class: "pal-icon", "aria-hidden": "true" }, it.icon),
          h("span", { class: "pal-text" }, h("strong", {}, it.title), h("span", {}, it.sub)),
          h("kbd", { "aria-hidden": "true" }, "↵"));
        const head = it.group !== group ? h("li", { class: "pal-group", role: "presentation" }, (group = it.group)) : null;
        return head ? [head, row] : [row];
      }) : [h("li", { class: "pal-empty" }, "Nothing found. Try “chai”, “ghee” or “dark”.")]));
      mark(0);
    };
    const mark = (i) => {
      at = i;
      list.querySelectorAll(".pal-item").forEach((li) => {
        const on = Number(li.dataset.i) === i;
        li.classList.toggle("on", on);
        li.setAttribute("aria-selected", on);
        if (on) li.scrollIntoView({ block: "nearest" });
      });
    };
    const pick = (i) => { const it = shown[i]; if (!it) return; close(); it.run(); };
    input.addEventListener("input", draw);
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); mark(Math.min(shown.length - 1, at + 1)); }
      else if (e.key === "ArrowUp") { e.preventDefault(); mark(Math.max(0, at - 1)); }
      else if (e.key === "Enter") { e.preventDefault(); pick(at); }
      else if (e.key === "Escape") { e.preventDefault(); close(); } // a search box would only clear itself
    });
    dialog = h("dialog", { class: "pal", "aria-label": "Command palette" },
      h("div", { class: "pal-box" }, h("div", { class: "pal-top" }, h("span", { class: "pal-glyph", "aria-hidden": "true" }, "⌕"), input, h("kbd", {}, "Esc")), list,
        h("p", { class: "pal-foot" }, h("span", {}, h("kbd", {}, "↑"), h("kbd", {}, "↓"), " move"), h("span", {}, h("kbd", {}, "↵"), " open"), h("span", {}, h("kbd", {}, "Ctrl"), h("kbd", {}, "K"), " anywhere"))));
    dialog.addEventListener("click", (e) => { if (e.target === dialog) close(); });
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
    draw();
    input.focus();
  }
  function close() { if (dialog?.open) dialog.close(); }

  addEventListener("keydown", (e) => {
    const typing = e.target.closest?.("input, textarea, select, [contenteditable]");
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); dialog?.open ? close() : open(); }
    else if (e.key === "/" && !typing) { e.preventDefault(); open(); }
  });
  return { open, close };
})();
