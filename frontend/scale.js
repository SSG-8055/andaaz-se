// Cooking for more or fewer people. Only a plain leading number is scaled ("1 kg" -> "2 kg").
// Anything else keeps the cook's words with a multiplier ("2 × bas itna"): we never invent a measure.

const SCALES = [0.5, 1, 2, 3];
const SCALE_WARNING = "Amounts and times in the steps are for the original recipe. Use the scaled ingredient list, and go by the cues, not the clock.";
const FRACTIONS = { "¼": 1 / 4, "½": 1 / 2, "¾": 3 / 4, "⅓": 1 / 3, "⅔": 2 / 3 };
const fmtScale = (factor) => `${fmtAmount(factor)}×`;

function fmtAmount(x) {
  const whole = Math.floor(x + 0.005);
  const rest = x - whole;
  if (Math.abs(rest) < 0.005) return String(whole);
  const near = Object.entries(FRACTIONS).find(([, v]) => Math.abs(rest - v) < 0.005);
  return near ? `${whole || ""}${near[0]}` : String(Number(x.toFixed(2)));
}

// "1", "1.5", "1/2", "1 1/2", "½", "1½"
function parseAmount(text) {
  return text.trim().split(/\s+|(?=[¼½¾⅓⅔])/).reduce((sum, part) => {
    const [top, bottom] = part.split("/");
    return sum + (FRACTIONS[part] ?? top / (bottom || 1));
  }, 0);
}

const AMOUNT = "(?:\\d+\\s+\\d+/[1-9]\\d*|\\d+/[1-9]\\d*|\\d+(?:\\.\\d+)?(?:\\s*[¼½¾⅓⅔])?|[¼½¾⅓⅔])";
const QUANTITY = new RegExp(`^((?:about|around|approx\\.?|roughly)\\s+)?(${AMOUNT})(?:(\\s*(?:-|–|to)\\s*)(${AMOUNT}))?(?![.,/\\d])(.*)$`, "i");

function scaleQuantity(quantity, factor) {
  if (!quantity || factor === 1 || /^(to taste|as |for )/i.test(quantity)) return quantity;
  const m = quantity.trim().match(QUANTITY);
  // A second number ("1 kg (about 8 carrots)", "1 cup + 2 tbsp") would be left wrong, so don't rewrite those.
  if (!m || /[\d¼½¾⅓⅔]/.test(m[5])) return `${fmtScale(factor)} ${quantity}`;
  const [, about = "", low, dash, high, rest] = m;
  const last = parseAmount(high || low) * factor;
  const unit = rest.replace(/^(\s*)(cup|teaspoon|tablespoon|litre|liter|gram)s?\b/i, (_, gap, u) => `${gap}${u}${last > 1 ? "s" : ""}`);
  const start = fmtAmount(parseAmount(low) * factor);
  return `${about}${high ? `${start}${dash}${fmtAmount(last)}` : start}${unit}`;
}
