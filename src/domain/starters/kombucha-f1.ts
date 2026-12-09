import type { StarterProfile } from "../profiles";

export const kombuchaF1: StarterProfile = {
  id: "starter-kombucha-f1",
  name: "Kombucha F1",
  steps: [
    { emoji: "🫖", title: "Brew sweet tea", detail: "Steep the tea in hot water, remove it and stir in the sugar until dissolved." },
    { emoji: "🌡️", title: "Let it cool", detail: "Wait until the tea is at room temperature, below 30 °C, so it does not harm the SCOBY." },
    { emoji: "🫙", title: "Add SCOBY and starter", detail: "Pour the cooled tea into a clean jar, then add the starter liquid and the SCOBY." },
    { emoji: "🧺", title: "Cover with cloth", detail: "Secure a tight-weave cloth over the jar with a rubber band to keep out fruit flies." },
    { emoji: "⏳", title: "Ferment somewhere warm", detail: "Leave the jar out of direct sunlight and avoid moving it while a new SCOBY forms." },
    { emoji: "👅", title: "Taste and bottle", detail: "Once it tastes pleasantly tart, keep a SCOBY and starter liquid back and bottle the rest." },
  ],
  checks: [
    { name: "Check for mould", intervalDays: 2, emoji: "🔍", enabled: true },
    { name: "Taste test", intervalDays: 2, emoji: "🥄", enabled: true },
    { name: "Measure pH", intervalDays: 3, emoji: "🧪", enabled: false },
  ],
  temperatureMinC: 20,
  temperatureMaxC: 28,
  phZones: [{ label: "optimal", min: 2.5, max: 3.5 }],
  expectedDurationDays: 10,
  notes: [
    { emoji: "📜", title: "What it is", text: "Kombucha is sweet tea fermented by a SCOBY, a living mat of bacteria and yeast. The first ferment turns the sugar into a tart, lightly fizzy drink." },
    { emoji: "⚠️", title: "When to discard", text: "Throw out the batch and SCOBY if you see fuzzy, dry or coloured mould on top, or it smells rotten. Discard if the pH stays above 4.2 after a week." },
    { emoji: "💡", title: "Keep it acidic", text: "Always add enough starter liquid from a previous batch. It lowers the pH right away and protects the young brew from mould." },
  ],
  inputs: [{ name: "Water volume", unit: "l" }],
  calculations: [
    { name: "Sugar", emoji: "🍬", unit: "g", input: "Water volume", amount: 70, per: 1, instruction: "Dissolve it in your {input} of hot water.", reason: "70 g for each litre of water" },
    { name: "Tea", emoji: "🍵", unit: "g", input: "Water volume", amount: 5, per: 1, instruction: "Steep it in your {input} of hot water, then take it out.", reason: "5 g for each litre of water" },
    { name: "Starter liquid", emoji: "🫗", unit: "ml", input: "Water volume", amount: 100, per: 1, instruction: "Add it once your {input} of sweet tea has cooled.", reason: "100 ml for each litre of water" },
  ],
};
