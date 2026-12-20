// The Learn pages: practice recipes, what you have cooked so far, and a short quiz on cues.
// Progress stays in this browser.

const COOKED_KEY = "andaaz-cooked";
const cookedSlugs = () => {
  const saved = recall(COOKED_KEY);
  return Array.isArray(saved) ? saved.filter((slug) => LIBRARY.some((r) => r.slug === slug)) : [];
};
const markCooked = (slug) => remember(COOKED_KEY, [...new Set([...cookedSlugs(), slug])]);

function recipeCard(r, cooked) {
  return h("a", { class: "learn-card", href: `#/learn/${r.slug}` },
    h("span", { class: "learn-emoji", "aria-hidden": "true" }, r.emoji),
    h("h3", {}, r.title, h("span", { class: "local small" }, ` ${r.title_local}`)),
    h("p", {}, h("strong", {}, "Teaches: "), r.teaches),
    h("div", { class: "meta" }, h("span", { class: "chip" }, r.level), h("span", { class: "chip" }, r.total_time),
      cooked.includes(r.slug) ? h("span", { class: "pill pill-ready" }, "✓ Cooked") : null));
}

function learnTeaser() {
  const cooked = cookedSlugs();
  const next = LIBRARY.filter((r) => !cooked.includes(r.slug));
  return h("section", { class: "learn" },
    h("h2", {}, "Learn to cook by andaaz"),
    h("p", { class: "muted" }, "No recording yet? Practise the cues first. Every recipe here teaches one."),
    h("div", { class: "learn-grid" }, (next.length ? next : LIBRARY).slice(0, 3).map((r) => recipeCard(r, cooked))),
    h("a", { class: "btn ghost", href: "#/learn" }, `See all ${LIBRARY.length} recipes and the quiz`));
}

function showLearn() {
  const cooked = cookedSlugs();
  const grid = h("div", { class: "learn-grid" });
  const none = h("p", { class: "muted", role: "status" });
  const search = h("input", { type: "text", placeholder: "Try “rice”, “ghee” or “easy”" });
  const draw = () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const found = LIBRARY.filter((r) => {
      const text = [r.title, r.title_local, r.level, r.teaches, ...r.ingredients.flatMap((i) => [i.name, i.name_local])].join(" ").toLowerCase();
      return words.every((w) => text.includes(w));
    });
    grid.replaceChildren(...found.map((r) => recipeCard(r, cooked)));
    none.textContent = found.length ? "" : "Nothing matches. Try one ingredient.";
  };
  search.addEventListener("input", draw);
  draw();
  app.replaceChildren(
    h("section", { class: "hero" },
      h("p", { class: "eyebrow" }, "Learn to cook by andaaz"),
      h("h1", {}, "Learn what “bas itna” looks like."),
      h("p", { class: "lede" }, "Practice recipes written for this app, not from a family recording. Each teaches one cue: a sound, a smell, a texture. Then go and record the real thing."),
      h("p", {}, h("strong", {}, `${cooked.length} of ${LIBRARY.length} cooked`), " · finish a recipe in cook mode to tick it off"),
      h("progress", { class: "learn-progress", max: LIBRARY.length, value: cooked.length, "aria-label": "Recipes cooked" })),
    h("label", { class: "learn-search" }, h("span", {}, "What do you have, or want to cook?"), search),
    none, grid, quizCard());
}

function showLearnRecipe(slug) {
  const recipe = LIBRARY.find((r) => r.slug === slug);
  if (!recipe) return showLearn();
  const view = renderRecipe(recipe, { localId: slug, practice: true, onFinish: () => markCooked(slug) });
  app.replaceChildren(
    h("p", { class: "demo-banner" }, h("a", { href: "#/learn" }, "← All recipes"), " · Practice recipe written for this app. ",
      h("strong", {}, "It teaches: "), `${recipe.teaches.toLowerCase()}.`),
    view.el);
}

function quizCard() {
  const BEST_KEY = "andaaz-quiz-best";
  const card = h("section", { class: "card quiz", "aria-label": "Quiz" });
  let at = 0;
  let score = 0;

  const start = () => {
    at = score = 0;
    const best = recall(BEST_KEY);
    card.replaceChildren(h("h2", {}, "Test your andaaz"),
      h("p", {}, `${QUIZ.length} kitchen moments. What would you do?`, best === null ? "" : ` Your best: ${best} of ${QUIZ.length}.`),
      h("button", { class: "btn", type: "button", onclick: ask }, "Start the quiz"));
  };

  const ask = () => {
    const item = QUIZ[at];
    const feedback = h("div", { role: "status" });
    const choose = (i) => {
      const right = i === item.answer;
      if (right) score++;
      buttons.forEach((b, j) => {
        b.disabled = true;
        if (j === item.answer) b.classList.add("right");
        else if (j === i) b.classList.add("wrong");
      });
      const next = h("button", { class: "btn", type: "button", onclick: () => (++at < QUIZ.length ? ask() : finish()) },
        at + 1 < QUIZ.length ? "Next" : "See your score");
      feedback.replaceChildren(h("p", {}, h("strong", {}, right ? "Right. " : "Not quite. "), item.why));
      feedback.after(next);
      next.focus();
    };
    const buttons = item.options.map((text, i) => h("button", { class: "quiz-option", type: "button", onclick: () => choose(i) }, text));
    card.replaceChildren(h("p", { class: "muted" }, `${at + 1} of ${QUIZ.length}`), h("h2", {}, item.q),
      h("div", { class: "quiz-options" }, buttons), feedback);
  };

  const finish = () => {
    remember(BEST_KEY, Math.max(score, recall(BEST_KEY) || 0));
    card.replaceChildren(h("h2", {}, `${score} of ${QUIZ.length}`),
      h("p", {}, score === QUIZ.length ? "Dadi would hand you the spoon." :
        score >= QUIZ.length / 2 ? "Good instincts. The recipes above cover the rest." :
        "Everyone starts here. Pick a recipe above and cook it once."),
      h("button", { class: "btn ghost", type: "button", onclick: start }, "Try again"));
  };

  start();
  return card;
}
