import type { StarterProfile } from "../profiles";

export const sourdough: StarterProfile = {
  id: "starter-sourdough",
  name: "Sourdough starter",
  steps: [
    { emoji: "⚖️", title: "Weigh your starter", detail: "Keep the amount you want to feed and discard the rest, or use it for baking." },
    { emoji: "🌾", title: "Add flour and water", detail: "Stir in equal weights of flour and water until no dry flour remains." },
    { emoji: "🫙", title: "Cover loosely", detail: "Use a loose lid or cloth so gases can escape, then mark the level on the jar." },
    { emoji: "🌡️", title: "Keep at room temperature", detail: "Leave it somewhere warm and away from direct sunlight." },
    { emoji: "🫧", title: "Wait until doubled", detail: "It is ready when doubled and bubbly, usually 4–12 hours after feeding." },
  ],
  checks: [
    { name: "Feed starter", intervalDays: 1, emoji: "🥄", enabled: true },
    { name: "Check rise", intervalDays: 1, emoji: "📏", enabled: true },
    { name: "Clean jar", intervalDays: 7, emoji: "🧽", enabled: false },
  ],
  temperatureMinC: 21,
  temperatureMaxC: 27,
  phZones: [{ label: "optimal", min: 3.5, max: 4.5 }],
  expectedDurationDays: 7,
  notes: [
    { emoji: "🍞", title: "What it is", text: "A sourdough starter is flour and water fermented by wild yeast and lactic acid bacteria. It leavens bread and gives it a tangy flavour." },
    { emoji: "⚠️", title: "When to discard", text: "Throw it out if you see fuzzy mould, pink or orange streaks, or it smells rotten. A grey liquid layer (hooch) is normal and just means it is hungry." },
    { emoji: "💡", title: "Slow it down", text: "If you bake less often, keep the starter in the fridge and feed it once a week. Give it a feed or two at room temperature before baking." },
  ],
  inputs: [{ name: "Starter weight", unit: "g" }],
  calculations: [
    { name: "Flour", emoji: "🌾", unit: "g", input: "Starter weight", amount: 1, per: 1, instruction: "Stir it into the {input} of starter you keep.", reason: "The same weight as the starter" },
    { name: "Water", emoji: "💧", unit: "g", input: "Starter weight", amount: 1, per: 1, instruction: "Stir it into the {input} of starter together with the flour.", reason: "The same weight as the starter" },
  ],
};
