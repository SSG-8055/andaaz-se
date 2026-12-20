// "Does mine look right?": photograph your pan and compare it with the cook's own frames for that step.

const CHECK_LABEL = {
  ready: "Looks right",
  not_yet: "Not yet",
  gone_past: "Gone a little past",
  unclear: "Can't tell from this photo",
};

// Phone photos are several MB. A small JPEG is enough to judge colour and texture, and uploads fast.
async function shrinkPhoto(file) {
  const image = await createImageBitmap(file);
  const ratio = Math.min(1, 1024 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * ratio);
  canvas.height = Math.round(image.height * ratio);
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

function panCheck(id, step, cookName) {
  const result = h("div", { class: "check-result", role: "status" });
  const input = h("input", { type: "file", accept: "image/*", capture: "environment", hidden: true, "aria-label": "Photo of your pan" });
  const button = h("button", { class: "btn ghost", type: "button", onclick: () => input.click() }, "Does mine look right?");

  input.addEventListener("change", async () => {
    const file = input.files[0];
    input.value = ""; // so the same photo can be chosen again
    if (!file) return;
    button.disabled = true;
    result.replaceChildren(h("p", { class: "muted" }, `Comparing your pan with ${cookName === "The cook" ? "the video" : `${cookName}'s`}…`));
    try {
      const photo = await shrinkPhoto(file).catch(() => { throw new Error("this photo could not be opened"); });
      const { check } = await api(`/recipes/${id}/check`, {
        method: "POST", body: JSON.stringify({ n: step.n, photo: photo.split(",")[1] }),
      });
      result.replaceChildren(h("div", { class: `check check-${check.verdict}` },
        h("img", { src: photo, alt: "Your pan" }),
        h("div", {},
          h("strong", {}, CHECK_LABEL[check.verdict] || CHECK_LABEL.unclear), h("p", {}, check.advice),
          h("p", { class: "small" }, "An AI opinion from one photo, which isn't saved. Don't use it to judge whether food is safe to eat."))));
    } catch (err) {
      result.replaceChildren(h("p", {}, `Couldn't check: ${err.message}`));
    } finally {
      button.disabled = false;
    }
  });
  return h("div", { class: "pan-check" }, button, input, result);
}
