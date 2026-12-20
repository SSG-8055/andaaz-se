// "Share as image": turns the recipe on screen into a 1080 × 1350 picture card, made in the browser,
// ready for WhatsApp, Instagram or the family group. Nothing is uploaded.

const recipeImage = (() => {
  const W = 1080, H = 1350;

  function wrap(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/), lines = [];
    let line = "";
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
      else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  function read(article) {
    const first = (el) => el?.firstChild?.textContent?.trim() || el?.textContent?.trim() || "";
    const ings = [...article.querySelectorAll(".ingredients li")].map((li) => ({
      name: first(li.querySelector(".ing-name")), qty: first(li.querySelector(".ing-qty")), est: !!li.querySelector(".badge"),
    }));
    const steps = article.querySelectorAll(".steps > li").length;
    const vague = article.querySelectorAll(".steps > li.vague").length;
    const quote = article.querySelector("blockquote");
    return {
      title: first(article.querySelector("h1")),
      local: article.querySelector("h1 .local")?.textContent.trim() || "",
      summary: article.querySelector(".recipe-head .lede")?.textContent.trim() || "",
      ings, steps,
      quote: quote?.querySelector(".local")?.textContent.trim() || "",
      who: quote?.querySelector(".who")?.textContent.replace(/:\s*$/, "").trim() || "",
      pct: ings.length + steps ? Math.round(((ings.filter((i) => i.est).length + vague) / (ings.length + steps)) * 100) : 0,
    };
  }

  async function draw(data) {
    await document.fonts?.ready;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d");
    const bg = x.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#1c1713"); bg.addColorStop(1, "#0f0d0b");
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    const glow = x.createRadialGradient(W * 0.85, 80, 0, W * 0.85, 80, 700);
    glow.addColorStop(0, "rgba(209,154,120,.28)"); glow.addColorStop(1, "rgba(209,154,120,0)");
    x.fillStyle = glow; x.fillRect(0, 0, W, H);
    let seed = data.title.length * 97 + 13;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) { // a scatter of spice
      x.fillStyle = ["rgba(209,154,120,", "rgba(205,176,122,", "rgba(236,231,223,"][i % 3] + (0.08 + rnd() * 0.3).toFixed(2) + ")";
      const s = 1 + rnd() * 3; x.fillRect(rnd() * W, rnd() * H, s, s);
    }
    const P = 84;
    x.fillStyle = "#d19a78"; x.font = `600 24px Inter, sans-serif`;
    x.fillText("ANDAAZ SE  ·  A FAMILY RECIPE", P, 110);
    x.fillStyle = "#f3eee6"; x.font = `400 104px "Instrument Serif", Georgia, serif`;
    let y = 220;
    for (const line of wrap(x, data.title, W - P * 2).slice(0, 2)) { x.fillText(line, P, y); y += 104; }
    if (data.local) { x.fillStyle = "#a89f93"; x.font = `400 46px "Tiro Devanagari Hindi", serif`; x.fillText(data.local, P, y - 20); y += 50; }
    if (data.summary) {
      x.fillStyle = "#c4bdb2"; x.font = `400 28px Inter, sans-serif`;
      for (const line of wrap(x, data.summary, W - P * 2).slice(0, 2)) { x.fillText(line, P, y); y += 40; }
    }
    y += 24;
    x.strokeStyle = "rgba(236,231,223,.14)"; x.lineWidth = 2; x.beginPath(); x.moveTo(P, y); x.lineTo(W - P, y); x.stroke();
    y += 60;
    x.fillStyle = "#f3eee6"; x.font = `400 46px "Instrument Serif", Georgia, serif`; x.fillText("Ingredients", P, y);
    // andaaz meter, top right of the list
    const mx = W - P - 58, my = y - 14;
    x.lineWidth = 8; x.lineCap = "round";
    x.strokeStyle = "rgba(236,231,223,.12)"; x.beginPath(); x.arc(mx, my, 56, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = "#d19a78"; x.beginPath(); x.arc(mx, my, 56, -Math.PI / 2, -Math.PI / 2 + (data.pct / 100) * Math.PI * 2); x.stroke();
    x.textAlign = "center";
    x.fillStyle = "#f3eee6"; x.font = `400 36px "Instrument Serif", serif`; x.fillText(`${data.pct}%`, mx, my + 4);
    x.fillStyle = "#8f877c"; x.font = `500 14px Inter, sans-serif`; x.fillText("BY ANDAAZ", mx, my + 26);
    x.textAlign = "left";
    y += 64;
    const shown = data.ings.slice(0, 8);
    for (const ing of shown) {
      y += 52;
      x.fillStyle = ing.est ? "#d19a78" : "#8fb293"; x.beginPath(); x.arc(P + 8, y - 10, 6, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#ece7df"; x.font = `600 30px Inter, sans-serif`;
      const name = wrap(x, ing.name, 430)[0] || "";
      x.fillText(name, P + 32, y);
      x.fillStyle = ing.est ? "#d19a78" : "#c4bdb2"; x.font = `${ing.est ? "italic " : ""}400 28px Inter, sans-serif`;
      const qty = wrap(x, ing.qty, 400)[0] || "";
      x.textAlign = "right"; x.fillText(qty, W - P, y); x.textAlign = "left";
    }
    if (data.ings.length > shown.length) { y += 46; x.fillStyle = "#8f877c"; x.font = `400 24px Inter, sans-serif`; x.fillText(`+ ${data.ings.length - shown.length} more`, P + 32, y); }
    if (data.quote) {
      y = Math.max(y + 60, H - 330);
      x.fillStyle = "rgba(205,176,122,.1)"; roundRect(x, P, y, W - P * 2, 150, 22); x.fill();
      x.fillStyle = "#cdb07a"; x.fillRect(P, y, 5, 150);
      x.fillStyle = "#8f877c"; x.font = `600 20px Inter, sans-serif`; x.fillText((data.who || "In her words").toUpperCase(), P + 34, y + 44);
      x.fillStyle = "#f3eee6"; x.font = `400 36px "Tiro Devanagari Hindi", serif`;
      wrap(x, data.quote, W - P * 2 - 68).slice(0, 2).forEach((line, i) => x.fillText(line, P + 34, y + 94 + i * 44));
    }
    x.fillStyle = "#8f877c"; x.font = `500 22px Inter, sans-serif`;
    x.fillText(`${data.steps} steps · every “andaaz” explained from the video`, P, H - 70);
    x.textAlign = "right"; x.fillStyle = "#d19a78"; x.fillText(location.host || "andaaz se", W - P, H - 70); x.textAlign = "left";
    return c;
  }

  function roundRect(x, X, Y, w, h, r) {
    x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
    x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
  }

  async function open(article) {
    const data = read(article);
    const canvas = await draw(data);
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    const url = URL.createObjectURL(blob);
    const name = `${(data.title || "recipe").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-andaaz-se.png`;
    const file = new File([blob], name, { type: "image/png" });
    const status = h("p", { class: "small", role: "status" });
    const canShare = navigator.canShare?.({ files: [file] });
    const dialog = h("dialog", { class: "card-dialog", "aria-label": "Recipe image" },
      h("div", { class: "card-preview" }, h("img", { src: url, alt: `Recipe card for ${data.title}` })),
      h("div", { class: "card-actions" },
        canShare ? h("button", { class: "btn cook-btn", type: "button", onclick: async () => {
          try { await navigator.share({ files: [file], title: data.title }); } catch { /* closed */ }
        } }, "Share") : null,
        h("a", { class: canShare ? "btn ghost" : "btn cook-btn", href: url, download: name, onclick: () => { status.textContent = "Saved to your downloads."; } }, "Download PNG"),
        h("button", { class: "btn ghost", type: "button", onclick: () => dialog.close() }, "Close")),
      status);
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener("close", () => { dialog.remove(); URL.revokeObjectURL(url); });
    document.body.append(dialog);
    dialog.showModal();
  }
  return { open, read };
})();
