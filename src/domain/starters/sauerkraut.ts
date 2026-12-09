import type { StarterProfile } from "../profiles";

export const sauerkraut: StarterProfile = {
  id: "starter-sauerkraut",
  name: "Sauerkraut",
  steps: [
    { emoji: "🔪", title: "Shred the cabbage", detail: "Remove the outer leaves and core, then slice the cabbage thinly." },
    { emoji: "🧂", title: "Salt and massage", detail: "Mix in the salt and massage until the cabbage softens and releases its brine." },
    { emoji: "🫙", title: "Pack the jar", detail: "Press the cabbage down tightly in layers so no air pockets remain." },
    { emoji: "🪨", title: "Weight below brine", detail: "Add a weight so the cabbage stays fully under its own brine." },
    { emoji: "👅", title: "Taste and refrigerate", detail: "Start tasting from about day 7. Move it to the fridge once you like the sourness." },
  ],
  checks: [
    { name: "Brine level", intervalDays: 1, emoji: "💧", enabled: true },
    { name: "Mould check", intervalDays: 2, emoji: "🔍", enabled: true },
    { name: "Taste test", intervalDays: 3, emoji: "🥄", enabled: false },
  ],
  temperatureMinC: 16,
  temperatureMaxC: 22,
  phZones: [{ label: "optimal", min: 3.2, max: 3.8 }],
  expectedDurationDays: 21,
  notes: [
    { emoji: "🥬", title: "Fermented cabbage", text: "Sauerkraut is cabbage fermented by its own lactic acid bacteria. Salt keeps spoilage microbes away while the cabbage turns sour and tangy." },
    { emoji: "⚠️", title: "When to discard", text: "Discard it if you see fuzzy or coloured mould, it smells rotten, or the pH stays above 4.6. A thin white film (kahm yeast) can be skimmed off." },
    { emoji: "💡", title: "Keep it submerged", text: "Anything above the brine can spoil. If the brine runs low, top up with 2% salt water." },
  ],
  inputs: [{ name: "Cabbage weight", unit: "kg" }],
  calculations: [
    { name: "Salt", emoji: "🧂", unit: "g", input: "Cabbage weight", amount: 20, per: 1, instruction: "Mix it into your {input} of shredded cabbage.", reason: "2% of the cabbage weight" },
  ],
};
