// Send a recipe to the family: the phone's share sheet where there is one, otherwise copy it as text.

function recipeText(recipe, cookName, scale) {
  const lines = [`${recipe.title}${cookName === "The cook" ? "" : ` (${cookName}'s recipe)`}`];
  if (recipe.servings) lines.push(`Serves ${scaleQuantity(recipe.servings, scale)}`);
  lines.push("", "Ingredients");
  for (const i of recipe.ingredients || []) {
    lines.push(`• ${i.name}: ${scaleQuantity(i.quantity, scale) || "?"}${i.note ? ` (${i.note})` : ""}`);
  }
  lines.push("", "Steps");
  if (scale !== 1) lines.push(SCALE_WARNING);
  for (const s of recipe.steps || []) {
    const cues = [s.cue_from_speech, s.cue_from_video].filter(Boolean).join(" ");
    lines.push(`${s.n}. ${s.text}${cues ? ` Look for: ${cues}` : ""}`);
  }
  return lines.join("\n");
}

// Returns the message to show, or "" when the share sheet already made the outcome clear.
const shareRecipe = (recipe, cookName, scale) => shareText(recipe.title, recipeText(recipe, cookName, scale), location.href);

async function shareText(title, text, url) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, ...(url && { url }) });
      return "";
    } catch (err) {
      if (err.name === "AbortError") return ""; // they closed the share sheet
    }
  }
  try {
    await navigator.clipboard.writeText(url ? `${text}\n\n${url}` : text);
    return "Copied. Paste it anywhere.";
  } catch {
    return "Couldn't copy it in this browser.";
  }
}
