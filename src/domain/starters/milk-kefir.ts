import type { StarterProfile } from "../profiles";

export const milkKefir: StarterProfile = {
  id: "starter-milk-kefir",
  name: "Milk kefir",
  steps: [
    { emoji: "🥛", title: "Add grains to milk", detail: "Put the kefir grains in a clean glass jar and pour in fresh milk." },
    { emoji: "🧻", title: "Cover the jar", detail: "Use a cloth or loose lid so gas can escape." },
    { emoji: "⏳", title: "Culture at room temperature", detail: "Leave it about 24 hours, until the milk thickens and smells tangy." },
    { emoji: "🥄", title: "Strain out the grains", detail: "Pour through a plastic or stainless steel sieve, stirring gently." },
    { emoji: "🔁", title: "Restart the grains", detail: "Put the grains straight into fresh milk to start the next batch." },
    { emoji: "❄️", title: "Refrigerate the kefir", detail: "Bottle the strained kefir and keep it in the fridge." },
  ],
  checks: [
    { name: "Thickness", intervalDays: 1, emoji: "👀", enabled: true },
    { name: "Smell", intervalDays: 1, emoji: "👃", enabled: true },
    { name: "Grain growth", intervalDays: 7, emoji: "⚖️", enabled: false },
  ],
  temperatureMinC: 18,
  temperatureMaxC: 25,
  phZones: [{ label: "optimal", min: 4.0, max: 4.6 }],
  expectedDurationDays: 1,
  notes: [
    { emoji: "🏔️", title: "What it is", text: "Milk kefir is a tangy, lightly fizzy fermented milk from the Caucasus, made with grains of bacteria and yeasts." },
    { emoji: "⚠️", title: "When to discard", text: "Throw it out if you see fuzzy or coloured mould, it smells rotten, or the pH stays above 4.6." },
    { emoji: "💡", title: "Taking a break", text: "To pause, keep the grains covered in fresh milk in the fridge and change the milk about once a week." },
  ],
  inputs: [{ name: "Milk volume", unit: "l" }],
  calculations: [
    { name: "Kefir grains", emoji: "🫧", unit: "g", input: "Milk volume", amount: 50, per: 1, instruction: "Add them to your {input} of milk.", reason: "50 g for each litre of milk" },
  ],
};
