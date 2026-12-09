import type { StarterProfile } from "../profiles";

export const vegetableBrine: StarterProfile = {
  id: "starter-vegetable-brine",
  name: "Vegetables in brine",
  steps: [
    { emoji: "🧼", title: "Clean jar and vegetables", detail: "Wash the jar in hot soapy water and rinse the vegetables well." },
    { emoji: "🔪", title: "Prepare the vegetables", detail: "Trim them and leave them whole or cut them into sticks or slices." },
    { emoji: "🧂", title: "Mix the brine", detail: "Dissolve the salt fully in the water." },
    { emoji: "🫙", title: "Pack the jar", detail: "Pack the vegetables tightly and leave about 3 cm of space at the top." },
    { emoji: "💧", title: "Cover with brine", detail: "Pour in brine until everything is covered, then add a weight to keep it submerged." },
    { emoji: "😋", title: "Taste and refrigerate", detail: "Start tasting from about day 5. Move the jar to the fridge once you like the flavour." },
  ],
  checks: [
    { name: "Submerged check", intervalDays: 1, emoji: "⬇️", enabled: true },
    { name: "Burp jar", intervalDays: 1, emoji: "💨", enabled: true },
    { name: "Taste", intervalDays: 2, emoji: "👅", enabled: false },
  ],
  temperatureMinC: 18,
  temperatureMaxC: 22,
  phZones: [{ label: "optimal", min: 3.4, max: 4.2 }],
  expectedDurationDays: 10,
  notes: [
    { emoji: "🥕", title: "Classic lacto-fermentation", text: "Lactic acid bacteria on the vegetables turn their sugars into acid, which gives the sour taste and preserves them." },
    { emoji: "⚠️", title: "When to discard", text: "Throw it out if you see fuzzy or coloured mould, it smells rotten, or the pH stays above 4.6. A thin white film is usually harmless kahm yeast." },
    { emoji: "🍇", title: "Keep them crunchy", text: "Add a grape, oak or bay leaf for tannins, which help cucumbers and beans stay crisp." },
  ],
  inputs: [{ name: "Water volume", unit: "l" }],
  calculations: [
    { name: "Salt", emoji: "🧂", unit: "g", input: "Water volume", amount: 30, per: 1, instruction: "Dissolve it in your {input} of water to make the brine.", reason: "3% of the water volume" },
  ],
};
