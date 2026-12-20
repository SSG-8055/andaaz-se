// Practice recipes. Written for this app, not taken from a family recording, and the page says so.
// Each one teaches a cue that the cooks on this site use instead of a measurement.

const ingredient = (name, name_local, quantity, note = null, is_estimate = false) => ({ name, name_local, quantity, note, is_estimate });
// eye: true marks a step you judge by look, sound, smell or feel.
const steps = (...list) => list.map(([text, look, { heat = null, duration = null, eye = false } = {}], i) => ({
  n: i + 1, text, cue_from_speech: look, heat, duration, vague: eye,
}));

const LIBRARY = [
  {
    slug: "masala-chai", emoji: "☕", level: "Easy", backdrop: ["tea", "cardamom", "leaf"],
    teaches: "Catching milk as it rises",
    title: "Masala Chai", title_local: "मसाला चाय", servings: "2", total_time: "about 12 minutes",
    summary: "The first thing most of us learn to cook, and a lesson in watching the pot.",
    ingredients: [
      ingredient("Water", "पानी", "1 cup"), ingredient("Milk", "दूध", "1 cup", "Full-cream gives the best body"),
      ingredient("Black tea leaves", "चाय पत्ती", "2 teaspoons", "CTC tea, the small round grains"),
      ingredient("Ginger", "अदरक", "a small piece", "Crushed, not sliced", true),
      ingredient("Green cardamom", "इलायची", "2 pods", "Lightly crushed"), ingredient("Sugar", "चीनी", "to taste", null, true),
    ],
    steps: steps(
      ["Bring the water to a boil with the crushed ginger and cardamom.", "You can smell the ginger from a step away.", { heat: "medium", duration: "3 min", eye: true }],
      ["Add the tea leaves and simmer.", "The water turns a deep reddish brown.", { heat: "medium", duration: "2 min", eye: true }],
      ["Pour in the milk and add sugar. Stay at the stove.", "The colour goes from pale to the brown of a clay cup.", { heat: "medium" }],
      ["Let it rise, lift the pan or lower the heat so it sinks, then let it rise again.", "Foam climbs quickly up the sides. Act before it reaches the rim.", { heat: "medium", eye: true }],
      ["Strain into cups and serve hot.", null],
    ),
    tips: ["Crush the ginger. Slices give much less flavour.", "Long hard boiling after the tea goes in makes it bitter."],
  },
  {
    slug: "kanda-poha", emoji: "🍋", level: "Easy", backdrop: ["rice", "leaf", "haldi", "chilli"],
    teaches: "Rinsing, not soaking",
    title: "Kanda Poha", title_local: "कांदा पोहे", servings: "2-3", total_time: "about 20 minutes",
    summary: "Soft flattened rice with onion, turmeric and lemon. The whole dish depends on how wet the poha is.",
    ingredients: [
      ingredient("Thick poha (flattened rice)", "पोहा", "2 cups", "Thin poha turns to mush here"), ingredient("Onion", "कांदा", "1 large", "Chopped"),
      ingredient("Peanuts", "मूंगफली", "a handful", null, true), ingredient("Mustard seeds", "राई", "1 teaspoon"),
      ingredient("Curry leaves", "करी पत्ता", "8-10"), ingredient("Green chillies", "हरी मिर्च", "2", "Slit"),
      ingredient("Turmeric", "हल्दी", "½ teaspoon"), ingredient("Oil", "तेल", "2 tablespoons"),
      ingredient("Salt, lemon and fresh coriander", null, "to taste", null, true),
    ],
    steps: steps(
      ["Put the poha in a sieve, rinse under the tap and leave it to drain.", "A flake squashes easily between two fingers but still holds its shape.", { eye: true }],
      ["Heat the oil and fry the peanuts. Lift them out.", "They turn golden and smell roasted.", { heat: "medium", duration: "2-3 min", eye: true }],
      ["Add mustard seeds to the same oil, then curry leaves and chillies.", "Wait until the mustard pops before adding anything else.", { heat: "medium", eye: true }],
      ["Add the onion and cook until soft.", "See-through, not brown.", { heat: "medium", duration: "4-5 min" }],
      ["Stir in turmeric and salt, then gently fold in the poha.", "Every flake is yellow, with no white patches.", { heat: "low" }],
      ["Cover for a short steam, then add the peanuts, lemon and coriander.", "Soft and fluffy, with a little steam.", { heat: "low", duration: "2 min" }],
    ),
    tips: ["If it looks dry, sprinkle water with your fingers. Don't pour it."],
  },
  {
    slug: "jeera-rice", emoji: "🍚", level: "Easy", backdrop: ["rice", "cumin", "leaf"],
    teaches: "Leaving rice alone",
    title: "Jeera Rice", title_local: "जीरा राइस", servings: "3", total_time: "about 1 hour, with soaking",
    summary: "Separate, fragrant grains. Most of the skill is in not touching it.",
    ingredients: [
      ingredient("Basmati rice", "बासमती चावल", "1 cup"), ingredient("Water", "पानी", "1¾ cups", "Check your packet: some rice needs more"),
      ingredient("Ghee", "घी", "1 tablespoon"), ingredient("Cumin seeds", "जीरा", "1½ teaspoons"),
      ingredient("Bay leaf", "तेज पत्ता", "1"), ingredient("Salt", "नमक", "to taste", null, true),
    ],
    steps: steps(
      ["Rinse the rice in several changes of water, then soak it and drain.", "The rinsing water goes from milky to nearly clear.", { duration: "20-30 min", eye: true }],
      ["Warm the ghee and add the cumin and bay leaf.", "The cumin sizzles at once and darkens one shade. Black means start again.", { heat: "medium", eye: true }],
      ["Add the drained rice and turn it gently in the ghee.", "The grains look glossy.", { heat: "medium", duration: "1 min" }],
      ["Add water and salt and bring to a boil. Cover tightly and turn the heat right down.", "Boiling all over before the lid goes on.", { heat: "low", duration: "12 min" }],
      ["Turn off the heat. Leave the lid on and don't stir.", "No water is left, and small holes show on top.", { duration: "10 min", eye: true }],
      ["Fluff with a fork.", null],
    ),
    tips: ["Wet soaked grains break easily, so stir as little as you can.", "Eat rice fresh, or cool leftovers quickly and keep them in the fridge."],
  },
  {
    slug: "dal-tadka", emoji: "🍲", level: "Easy", backdrop: ["chilli", "cumin", "haldi", "leaf"],
    teaches: "Timing a tadka",
    title: "Dal Tadka", title_local: "दाल तड़का", servings: "4", total_time: "about 50 minutes",
    summary: "Everyday dal, finished with spices bloomed in hot ghee. The last two minutes make the dish.",
    ingredients: [
      ingredient("Toor dal", "तूर दाल", "1 cup", "Rinsed"), ingredient("Water", "पानी", "4 cups", "More if it gets thick"),
      ingredient("Turmeric", "हल्दी", "½ teaspoon"), ingredient("Tomato", "टमाटर", "1 large", "Chopped"),
      ingredient("Ghee", "घी", "2 tablespoons"), ingredient("Cumin seeds", "जीरा", "1 teaspoon"),
      ingredient("Garlic", "लहसुन", "4 cloves", "Sliced"), ingredient("Dried red chillies", "सूखी लाल मिर्च", "2"),
      ingredient("Salt", "नमक", "to taste", null, true),
    ],
    steps: steps(
      ["Simmer the dal with water, turmeric and tomato, partly covered. Skim off the foam.", "A grain crushes to paste between your fingers, with no hard centre.", { heat: "medium", duration: "35-40 min", eye: true }],
      ["Add salt and whisk. Add hot water if needed.", "It falls from the spoon in a ribbon, not in lumps.", { heat: "low", eye: true }],
      ["In a small pan, heat the ghee and add one cumin seed to test it.", "The seed sizzles straight away.", { heat: "medium", eye: true }],
      ["Add the rest of the cumin, then the garlic, then the chillies.", "Garlic is pale gold at the edges. It keeps cooking off the heat, so stop early.", { heat: "low", eye: true }],
      ["Pour the tadka over the dal, standing back a little, and cover for a minute.", "A loud sizzle, then the smell fills the kitchen.", { duration: "1 min" }],
    ),
    tips: ["Have the dal ready before you start the tadka. It won't wait.", "Keep water away from the hot ghee: it spits."],
  },
  {
    slug: "bhindi-masala", emoji: "🌶️", level: "Medium", backdrop: ["leaf", "chilli", "cumin", "haldi"],
    teaches: "Keeping okra from going sticky",
    title: "Bhindi Masala", title_local: "भिंडी मसाला", servings: "3", total_time: "about 35 minutes",
    summary: "Okra that stays green and separate. Water is the enemy.",
    ingredients: [
      ingredient("Okra", "भिंडी", "500 g"), ingredient("Onions", "प्याज", "2", "Sliced"), ingredient("Oil", "तेल", "3 tablespoons"),
      ingredient("Cumin seeds", "जीरा", "1 teaspoon"), ingredient("Coriander powder", "धनिया पाउडर", "2 teaspoons"),
      ingredient("Turmeric", "हल्दी", "½ teaspoon"), ingredient("Red chilli powder", "लाल मिर्च", "to taste", null, true),
      ingredient("Amchur (dried mango powder)", "अमचूर", "1 teaspoon"), ingredient("Salt", "नमक", "to taste", null, true),
    ],
    steps: steps(
      ["Wash the okra whole, dry every piece with a cloth, and only then cut it.", "The okra leaves no wet marks on the cloth.", { eye: true }],
      ["Fry the okra in most of the oil in one wide layer, without a lid.", "The sticky threads are gone and the edges have browned.", { heat: "medium", duration: "10-12 min", eye: true }],
      ["Lift out the okra. Heat the rest of the oil, add cumin, then the onions.", "Onions are golden at the edges.", { heat: "medium", duration: "6-8 min" }],
      ["Add the turmeric, coriander and chilli powders.", "The spices smell toasted, not sharp.", { heat: "low", duration: "1 min", eye: true }],
      ["Return the okra, add salt and amchur, and toss gently.", "Coated and dry, with the pieces still whole.", { heat: "low", duration: "3 min" }],
    ),
    tips: ["Salt pulls out water, so it goes in at the end.", "A crowded pan steams the okra. Use your widest one."],
  },
  {
    slug: "aloo-paratha", emoji: "🫓", level: "Medium", backdrop: ["haldi", "leaf", "chilli", "cumin"],
    teaches: "Feeling when dough is ready",
    title: "Aloo Paratha", title_local: "आलू पराठा", servings: "4", total_time: "about 1 hour",
    summary: "Stuffed flatbread. If the dough and the filling feel equally soft, the rolling looks after itself.",
    ingredients: [
      ingredient("Whole wheat flour (atta)", "आटा", "2 cups", "Plus extra for dusting"), ingredient("Water", "पानी", "as the dough asks", "Add it little by little", true),
      ingredient("Potatoes", "आलू", "4 medium", "Boiled and completely cooled"), ingredient("Green chillies", "हरी मिर्च", "2", "Finely chopped"),
      ingredient("Cumin powder", "जीरा पाउडर", "1 teaspoon"), ingredient("Fresh coriander", "हरा धनिया", "a handful", "Chopped", true),
      ingredient("Salt", "नमक", "to taste", null, true), ingredient("Ghee", "घी", "for the pan", null, true),
    ],
    steps: steps(
      ["Add water to the flour a little at a time and knead.", "As soft as your earlobe. A finger press springs back slowly.", { duration: "8 min", eye: true }],
      ["Cover the dough with a damp cloth and rest it.", "It stretches without tearing.", { duration: "20 min" }],
      ["Mash the potatoes with chillies, cumin, coriander and salt.", "No lumps. One lump will tear the dough.", { eye: true }],
      ["Roll a small disc, put a ball of filling in the middle, gather the edges and seal.", "The filling ball is about the size of the dough ball.", { eye: true }],
      ["Dust with flour and roll gently from the centre outwards.", "Even all over, with no potato showing through.", { eye: true }],
      ["Cook on a hot tawa, flip, spread ghee, and cook both sides, pressing the edges.", "Brown spots on both sides and no raw, doughy patches.", { heat: "medium", duration: "3-4 min", eye: true }],
    ),
    tips: ["Warm potato makes steam and bursts the paratha. Let it cool.", "If it tears, dust the tear with flour and carry on."],
  },
  {
    slug: "chawal-ki-kheer", emoji: "🥛", level: "Medium", backdrop: ["rice", "cardamom", "cashew"],
    teaches: "Knowing when milk has thickened",
    title: "Chawal ki Kheer", title_local: "चावल की खीर", servings: "4-6", total_time: "about 1 hour 20 minutes",
    summary: "Rice, milk and patience. It thickens more as it cools, so stop before it looks finished.",
    ingredients: [
      ingredient("Full-cream milk", "दूध", "1 litre"), ingredient("Basmati rice", "चावल", "¼ cup", "Rinsed and soaked for 20 minutes"),
      ingredient("Sugar", "चीनी", "⅓ cup"), ingredient("Cardamom powder", "इलायची", "½ teaspoon"),
      ingredient("Cashews and almonds", "काजू बादाम", "a handful", "Chopped", true),
    ],
    steps: steps(
      ["Bring the milk to a boil in a heavy pan, stirring so it doesn't catch.", "It rises. Lower the heat straight away.", { heat: "medium", eye: true }],
      ["Add the drained rice and simmer, stirring every few minutes and scraping the base.", "The rice is soft enough to crush with the spoon.", { heat: "low", duration: "25-30 min", eye: true }],
      ["Keep simmering and stir the cream from the sides back in.", "Draw a finger across the back of the spoon, once it has cooled: the line stays.", { heat: "low", duration: "15-20 min", eye: true }],
      ["Add sugar, cardamom and nuts.", "It loosens a little after the sugar. That is normal.", { heat: "low", duration: "5 min" }],
      ["Take it off the heat while it still pours. Serve warm or chilled.", "A little thinner than you want it.", { eye: true }],
    ),
    tips: ["Add sugar only once the rice is soft. It slows the rice down.", "Cool leftovers quickly and keep them in the fridge."],
  },
  {
    slug: "besan-ladoo", emoji: "🟡", level: "Patient", backdrop: ["haldi", "cashew", "cardamom"],
    teaches: "Roasting by smell",
    title: "Besan Ladoo", title_local: "बेसन के लड्डू", servings: "6-8", total_time: "about 1 hour, with cooling",
    summary: "Four ingredients and one long, slow roast. Your nose knows before your eyes do.",
    ingredients: [
      ingredient("Besan (gram flour)", "बेसन", "2 cups", "Slightly coarse if you can find it"), ingredient("Ghee", "घी", "½ cup", "Have a spoonful more nearby"),
      ingredient("Powdered sugar", "पिसी चीनी", "1 cup"), ingredient("Cardamom powder", "इलायची", "1 teaspoon"),
    ],
    steps: steps(
      ["Melt the ghee, add the besan and stir without stopping.", "It starts thick and clumpy. Don't add more ghee yet.", { heat: "low" }],
      ["Keep roasting and stirring on low heat.", "It loosens, turns glossy and golden, and smells of roasted nuts instead of raw flour.", { heat: "low", duration: "20-25 min", eye: true }],
      ["Tip it into a wide bowl and let it cool.", "Warm, not hot, when you touch it.", { duration: "20 min", eye: true }],
      ["Mix in the sugar and cardamom with your hand.", "It feels like damp sand and holds when you squeeze it.", { eye: true }],
      ["Press and roll into balls.", "If they crack, add a little melted ghee. If they slump, wait a few minutes.", { eye: true }],
    ),
    tips: ["Never add the sugar while it is hot. It melts and the ladoos won't hold.", "Besan burns in seconds. If you must step away, take the pan off the heat."],
  },
];

// One cue per question. `answer` is the index of the right option.
const QUIZ = [
  { q: "Your cumin has turned black in the ghee. What now?", options: ["Carry on, black is flavour", "Start again with fresh ghee", "Add water to cool it"], answer: 1, why: "Burnt cumin is bitter and nothing hides it. Water in hot ghee spits." },
  { q: "The kheer looks a little too thin, but the rice is soft. You should…", options: ["Boil it hard", "Add more rice", "Stop about now"], answer: 2, why: "Kheer keeps thickening as it cools. Perfect in the pan is too thick in the bowl." },
  { q: "Carrot halwa turns runny after you add the sugar. Why?", options: ["Sugar melts into liquid. Keep roasting", "The milk has gone bad", "You added too much ghee"], answer: 0, why: "Sugar draws out water as it melts. It dries up again as you roast." },
  { q: "How do you know besan is roasted?", options: ["A timer rings", "It smells nutty, not raw", "It turns dark brown"], answer: 1, why: "Trust the smell. Dark brown is already too far." },
  { q: "When does salt go into bhindi?", options: ["At the end", "Before washing", "As soon as it hits the pan"], answer: 0, why: "Salt draws out water, and water makes okra sticky." },
  { q: "Paratha dough should feel like…", options: ["Modelling clay", "A wet sponge", "Your earlobe"], answer: 2, why: "Soft and springy. Stiff dough cracks and wet dough sticks." },
  { q: "The garlic in your tadka is pale gold. You…", options: ["Wait for deep brown", "Take it off the heat now", "Turn up the flame"], answer: 1, why: "It keeps cooking in the hot ghee. Brown in the pan is bitter in the bowl." },
  { q: "When do you stir rice that is cooking under a lid?", options: ["Every two minutes", "Halfway through", "You don't"], answer: 2, why: "Stirring breaks the grains and lets the steam out." },
];
