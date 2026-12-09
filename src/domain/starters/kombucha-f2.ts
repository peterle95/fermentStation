import type { StarterProfile } from "../profiles";

export const kombuchaF2: StarterProfile = {
  id: "starter-kombucha-f2",
  name: "Kombucha F2",
  steps: [
    { emoji: "🍵", title: "Reserve starter tea", detail: "Keep the SCOBY and some kombucha back for your next first ferment." },
    { emoji: "🍓", title: "Add fruit juice", detail: "Pour the juice into clean bottles rated for pressure, such as swing-top bottles." },
    { emoji: "🍾", title: "Fill and seal", detail: "Top up with kombucha, leaving 2–3 cm of headspace, then close the bottles airtight." },
    { emoji: "💨", title: "Burp the bottles", detail: "Open each bottle briefly every day to release pressure and check the fizz." },
    { emoji: "🧊", title: "Refrigerate when fizzy", detail: "Move the bottles to the fridge once carbonated to slow fermentation and pressure build-up." },
  ],
  checks: [
    { name: "Burp bottles", intervalDays: 1, emoji: "💨", enabled: true },
    { name: "Carbonation", intervalDays: 1, emoji: "🫧", enabled: true },
    { name: "Taste", intervalDays: 2, emoji: "👅", enabled: false },
  ],
  temperatureMinC: 20,
  temperatureMaxC: 26,
  phZones: [{ label: "optimal", min: 2.5, max: 3.5 }],
  expectedDurationDays: 3,
  notes: [
    { emoji: "🫧", title: "What F2 is", text: "The second ferment bottles finished kombucha with fruit juice. Yeast eat the added sugar in the sealed bottle, which traps carbon dioxide and makes it fizzy." },
    { emoji: "⚠️", title: "Pressure and spoilage", text: "Sealed bottles can burst, so burp them and never use thin decorative glass. Discard any batch with mould, a rotten smell, or a pH above 4.2." },
    { emoji: "💡", title: "Use a test bottle", text: "Fill one small plastic bottle too. When it feels hard when squeezed, the glass bottles are carbonated and ready for the fridge." },
  ],
  inputs: [{ name: "Kombucha volume", unit: "l" }],
  calculations: [
    { name: "Fruit juice", emoji: "🧃", unit: "ml", input: "Kombucha volume", amount: 100, per: 1, instruction: "Share it between the bottles for your {input} of kombucha.", reason: "10% of the kombucha volume" },
  ],
};
