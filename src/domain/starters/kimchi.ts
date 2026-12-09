import type { StarterProfile } from "../profiles";

export const kimchi: StarterProfile = {
  id: "starter-kimchi",
  name: "Kimchi",
  steps: [
    { emoji: "🥬", title: "Salt the cabbage", detail: "Cut the napa cabbage and salt it well. Let it wilt for 1–2 hours, then rinse and drain." },
    { emoji: "🌶️", title: "Make the chilli paste", detail: "Blend gochugaru with garlic, ginger and a little sugar into a thick paste." },
    { emoji: "🥕", title: "Mix in the vegetables", detail: "Toss the cabbage with radish, spring onion and paste until everything is coated. Wear gloves." },
    { emoji: "🫙", title: "Pack the jar", detail: "Press it down firmly so the brine covers the vegetables. Leave about 3 cm headspace." },
    { emoji: "⏳", title: "Ferment at room temperature", detail: "Leave it 1–5 days, pressing down daily, until it tastes sour and pH reaches about 4.2." },
    { emoji: "❄️", title: "Move to the fridge", detail: "Chill it to slow fermentation. It keeps developing flavour for weeks." },
  ],
  checks: [
    { name: "Press down", intervalDays: 1, emoji: "👇", enabled: true },
    { name: "Check pH", intervalDays: 1, emoji: "🧪", enabled: true },
    { name: "Taste", intervalDays: 2, emoji: "👅", enabled: false },
  ],
  temperatureMinC: 18,
  temperatureMaxC: 22,
  phZones: [{ label: "optimal", min: 3.8, max: 4.2 }],
  expectedDurationDays: 3,
  notes: [
    { emoji: "🥬", title: "What kimchi is", text: "Kimchi is Korea's spicy fermented cabbage, made sour by lactic acid bacteria from the vegetables themselves." },
    { emoji: "⚠️", title: "When to discard", text: "Throw it out if you see fuzzy mould, it smells rotten rather than sour, or the pH stays above 4.6." },
    { emoji: "💡", title: "Release the gas", text: "Kimchi bubbles a lot. Open the lid briefly each day and place the jar on a plate to catch overflow." },
  ],
  inputs: [{ name: "Vegetable weight", unit: "kg" }],
  calculations: [
    { name: "Salt", emoji: "🧂", unit: "g", input: "Vegetable weight", amount: 20, per: 1, instruction: "Mix it into your {input} of chopped vegetables.", reason: "2% of the vegetable weight" },
  ],
};
