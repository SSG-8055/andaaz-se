// My kitchen (#/kitchen): recipes with live progress, cooking to carry on with, the list, the diary and practice.

const abandoned = (r) => r.status === "uploading" && Date.now() / 1000 - (r.updated_at || 0) > 3600;
const inProgress = (r) => ["uploading", "transcribing", "writing"].includes(r.status) && !abandoned(r);

function ago(seconds) {
  const s = Date.now() / 1000 - seconds;
  if (s < 90) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(seconds * 1000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function recipeTile(r) {
  const name = r.title || r.dish || "Untitled recipe";
  const about = [r.cook && `by ${r.cook}`, r.created_at && ago(r.created_at)].filter(Boolean).join(" · ");
  return h("a", { class: "tile", href: `#/r/${r.id}` },
    h("span", { class: "tile-mark", "aria-hidden": "true" }, [...name][0].toUpperCase()),
    h("span", { class: "tile-body" }, h("strong", {}, name), about ? h("span", { class: "small" }, about) : null),
    h("span", { class: `pill pill-${r.status}${inProgress(r) ? " pill-making" : ""}` },
      r.status === "saved" ? "Saved copy" : abandoned(r) ? "Not finished" : STAGE_LABEL[r.status] || r.status));
}

const copyAsTile = (c) => ({ id: c.id, title: c.recipe.title, cook: c.cook, status: "saved", created_at: c.at / 1000 });

// Loads the recipes and keeps the list up to date while any is being made. Stops when `el` leaves the page.
function followRecipes(el, onUpdate) {
  let timer = 0;
  const load = async () => {
    clearTimeout(timer);
    let recipes = [];
    let problem = null;
    try {
      ({ recipes } = await api("/recipes"));
    } catch (err) {
      problem = err.message;
    }
    if (!el.isConnected) return;
    onUpdate(problem ? savedCopies().map(copyAsTile) : recipes, problem);
    clearTimeout(timer);
    if (recipes.some(inProgress)) timer = setTimeout(next, 8000);
  };
  const next = () => {
    if (!el.isConnected) return;
    if (document.hidden) timer = setTimeout(next, 4000);
    else load();
  };
  setTimeout(load); // once `el` is on the page
  return load;
}

const skeletons = (n) => Array.from({ length: n }, () => h("div", { class: "tile skeleton", "aria-hidden": "true" }));

function recentList() {
  const list = h("div", { class: "tiles" }, skeletons(3));
  const note = h("p", { class: "muted", role: "status" });
  const el = h("section", { class: "recent" },
    h("div", { class: "section-head" }, h("h2", {}, "Recent recipes"), h("a", { href: "#/kitchen" }, "Open My kitchen")), note, list);
  followRecipes(el, (recipes, problem) => {
    list.replaceChildren(...recipes.slice(0, 6).map(recipeTile));
    note.textContent = problem ? `Couldn't load recipes: ${problem}.` : recipes.length ? "" : "Nothing yet. The first recipe could be yours.";
  });
  return el;
}

// Which recipe a browser key like "andaaz-diary-masala-chai" belongs to.
function recipeFor(key, recipes) {
  if (key === "demo") return { title: "Gajar ka Halwa (sample)", href: "#/demo" };
  const practice = LIBRARY.find((r) => r.slug === key);
  if (practice) return { title: practice.title, href: `#/learn/${key}` };
  const title = recipes.find((r) => r.id === key)?.title || savedCopies().find((c) => c.id === key)?.recipe.title;
  return { title: title || "a family recipe", href: `#/r/${key}` };
}

function keysWith(prefix) {
  try {
    return Object.keys(localStorage).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));
  } catch {
    return [];
  }
}

function showKitchen() {
  const FILTERS = {
    all: ["All", () => true],
    mine: ["From this device", (r) => myRecipes().includes(r.id)],
    ready: ["Ready", (r) => r.status === "ready" || r.status === "saved"],
    making: ["Being made", inProgress],
  };
  let recipes = [];
  let filter = "all";
  let loaded = false;
  const personal = h("div");
  const list = h("div", { class: "tiles" }, skeletons(4));
  const note = h("p", { class: "muted", role: "status" });
  const search = h("input", { type: "search", placeholder: "Search by dish or cook", "aria-label": "Search recipes" });
  const chips = Object.entries(FILTERS).map(([key, [label]]) => h("button", {
    class: "chip", type: "button", "data-filter": key,
    onclick: () => { filter = key; draw(); },
  }, label));

  const draw = () => {
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.filter === filter)));
    if (!loaded) return;
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = recipes.filter(FILTERS[filter][1]).filter((r) => {
      const text = [r.title, r.dish, r.cook].join(" ").toLowerCase();
      return words.every((w) => text.includes(w));
    });
    list.replaceChildren(...(shown.length ? shown.map(recipeTile) : [h("div", { class: "empty" },
      h("p", {}, recipes.length ? "Nothing matches." : "No family recipes yet."),
      recipes.length ? null : h("a", { class: "btn", href: "#/upload" }, "Make the first one"))]));
  };
  search.addEventListener("input", draw);

  const drawPersonal = () => {
    const carryOn = keysWith("andaaz-cook-").map((key) => ({ key, place: recall(`andaaz-cook-${key}`) }))
      .filter(({ place }) => place?.at && Date.now() - place.savedAt < RESUME_HOURS * 3600e3);
    const diary = keysWith("andaaz-diary-").flatMap((key) => asList(recall(`andaaz-diary-${key}`)).map((e) => ({ ...e, key })))
      .sort((a, b) => b.at - a.at);
    const toBuy = shoppingList().filter((i) => !i.got).length;
    const best = recall("andaaz-quiz-best");
    personal.replaceChildren(
      ...carryOn.map(({ key, place }) => {
        const r = recipeFor(key, recipes);
        return h("a", { class: "card carry-on", href: r.href },
          h("span", {}, h("strong", {}, `Carry on with ${r.title}`),
            h("span", { class: "small" }, `You stopped at step ${place.at}, ${ago(place.savedAt / 1000)}`)),
          h("span", { "aria-hidden": "true" }, "→"));
      }),
      h("div", { class: "kitchen-stats" }, [
        ["#/list", toBuy, toBuy === 1 ? "thing to buy" : "things to buy"],
        ["#/learn", `${cookedSlugs().length}/${LIBRARY.length}`, "practice recipes cooked"],
        ["#/learn", best === null ? "–" : `${best}/${QUIZ.length}`, "best quiz score"],
      ].map(([href, n, label]) => h("a", { class: "learn-card", href },
        h("span", { class: "stat-n" }, n), h("span", { class: "stat-label" }, label)))),
      ...(diary.length ? [h("section", { class: "card" }, h("h2", {}, "From your diary"),
        h("ul", { class: "diary-list" }, diary.slice(0, 5).map((e) => {
          const r = recipeFor(e.key, recipes);
          return h("li", {}, h("a", { href: r.href }, r.title), h("span", { class: "small" }, ` ${ago(e.at / 1000)}`),
            h("div", {}, `${OUTCOMES[e.outcome] || ""}${e.note ? `. Next time: ${e.note}` : ""}`));
        })))] : []));
  };

  const refresh = h("button", { class: "link", type: "button", onclick: async () => {
    refresh.disabled = true;
    await load();
    refresh.disabled = false;
  } }, "Refresh");
  const family = h("section", { class: "recent" },
    h("div", { class: "section-head" }, h("h2", {}, "Family recipes"), refresh),
    h("p", { class: "small" }, "The newest 20 from everyone using this app."),
    h("div", { class: "kitchen-tools" }, search, h("div", { class: "scale", role: "group", "aria-label": "Show" }, chips)), note, list);

  app.replaceChildren(
    h("section", { class: "hero" }, h("p", { class: "eyebrow" }, "My kitchen"),
      h("h1", {}, "Everything ", h("em", {}, "on the stove.")),
      h("div", { class: "hero-ctas" }, h("a", { class: "btn cook-btn", href: "#/upload" }, "New recipe"),
        h("a", { class: "btn ghost", href: "#/record" }, "● Record"))),
    personal, ...(API ? [family] : []));
  draw();
  drawPersonal();
  const load = API && followRecipes(family, (found, problem) => {
    recipes = found;
    loaded = true;
    note.textContent = problem ? `Couldn't load recipes: ${problem}.${found.length ? " These are copies saved on this device." : ""}` : "";
    draw();
    drawPersonal();
  });
}
