// My shopping list (#/list): ingredients from several recipes in one place, kept in this browser.
// Amounts from different recipes sit side by side and are never added up: "bas itna" plus "1 kg" has no honest answer.

const LIST_KEY = "andaaz-list";
const shoppingList = () => {
  const saved = recall(LIST_KEY);
  return Array.isArray(saved) ? saved : [];
};
function saveList(items) {
  remember(LIST_KEY, items.length ? items : null);
  paintListCount();
}
function paintListCount() {
  const left = shoppingList().filter((i) => !i.got).length;
  const badge = document.getElementById("list-count");
  badge.textContent = left || "";
  badge.parentElement.setAttribute("aria-label", left ? `Shopping list, ${left} to get` : "Shopping list");
}

// Adding the same recipe again replaces its amounts, so changing the servings doesn't count it twice.
function addToList(recipe, scale) {
  const items = shoppingList();
  for (const i of recipe.ingredients || []) {
    const part = { text: scaleQuantity(i.quantity, scale) || "", from: recipe.title };
    const same = items.find((x) => x.name.toLowerCase() === i.name.toLowerCase());
    if (!same) items.push({ name: i.name, local: i.name_local || "", parts: [part], got: false });
    else {
      const before = same.parts.find((p) => p.from === part.from);
      if (!before) {
        same.parts.push(part);
        same.got = false;
      } else if (before.text !== part.text) {
        before.text = part.text;
        same.got = false;
      }
    }
  }
  saveList(items);
}

const listText = (items) => ["Shopping list", ...items.filter((i) => !i.got).map((i) => {
  const amounts = i.parts.map((p) => p.text).filter(Boolean).join(" + ");
  return `• ${i.name}${amounts ? `: ${amounts}` : ""}`;
})].join("\n");

function showList() {
  const list = h("ul", { class: "shop" });
  const summary = h("p", { class: "muted", role: "status" });
  const said = h("p", { class: "share-status muted", role: "status" });
  const extra = h("input", { type: "text", maxlength: 80, placeholder: "Something else, like “dahi”", "aria-label": "Add an item" });
  const share = h("button", { class: "btn", type: "button", onclick: async () => {
    said.textContent = await shareText("Shopping list", listText(shoppingList()));
  } }, "Share the list");
  const clear = h("button", { class: "btn ghost", type: "button", onclick: () => change((items) => items.filter((i) => !i.got)) }, "Remove ticked");

  const change = (fn) => { // read again each time: the list may be open in another tab
    saveList(fn(shoppingList()));
    draw();
  };
  const draw = () => {
    const items = shoppingList();
    const left = items.filter((i) => !i.got).length;
    summary.textContent = !items.length ? "Nothing here yet. Open a recipe and press “Add to my list”."
      : left ? `${left} of ${items.length} still to get` : "You have everything.";
    share.disabled = !left;
    clear.hidden = left === items.length;
    list.replaceChildren(...items.map((item) => {
      const tick = h("input", { type: "checkbox", checked: item.got, onchange: () =>
        change((all) => all.map((x) => (x.name === item.name ? { ...x, got: tick.checked } : x))) });
      return h("li", { class: item.got ? "got" : "" },
        h("label", {}, tick, h("span", {}, h("strong", {}, item.name), item.local ? h("span", { class: "local small" }, ` ${item.local}`) : null,
          item.parts.map((p) => h("span", { class: "shop-part" }, [p.text, p.from].filter(Boolean).join(" · "))))),
        h("button", { class: "link", type: "button", "aria-label": `Remove ${item.name}`, onclick: () =>
          change((all) => all.filter((x) => x.name !== item.name)) }, "Remove"));
    }));
  };
  const form = h("form", { class: "shop-add" }, extra, h("button", { class: "btn ghost", type: "submit" }, "Add"));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = extra.value.trim();
    if (!name) return;
    extra.value = "";
    change((items) => (items.some((i) => i.name.toLowerCase() === name.toLowerCase()) ? items : [...items, { name, local: "", parts: [], got: false }]));
  });

  draw();
  app.replaceChildren(
    h("section", { class: "hero" }, h("p", { class: "eyebrow" }, "My shopping list"),
      h("h1", {}, "Everything you need, ", h("em", {}, "from every recipe.")), summary),
    h("section", { class: "card" }, list, form, h("div", { class: "rec-actions" }, share, clear), said));
}
