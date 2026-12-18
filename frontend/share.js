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
async function shareRecipe(recipe, cookName, scale) {
  const text = recipeText(recipe, cookName, scale);
  const url = location.href;
  if (navigator.share) {
    try {
      await navigator.share({ title: recipe.title, text, url });
      return "";
    } catch (err) {
      if (err.name === "AbortError") return ""; // they closed the share sheet
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n\n${url}`);
    return "Recipe and link copied. Paste it anywhere.";
  } catch {
    return "Couldn't copy the recipe. You can share this page's address instead.";
  }
}
