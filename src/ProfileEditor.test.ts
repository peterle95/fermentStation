import { describe, expect, it } from "vitest";
import { createProfileState } from "./domain/profiles";
import { draftFromProfile, profileFromDraft } from "./ProfileEditor";

let next = 0;
const createId = () => `check-${++next}`;

describe("profile editor draft", () => {
  it("round-trips every starter without changing what it saves", () => {
    for (const profile of createProfileState().profiles) {
      const saved = profileFromDraft(draftFromProfile(profile, createId), profile);
      expect(saved.steps, profile.id).toEqual(profile.steps);
      expect(saved.guidance, profile.id).toEqual(profile.guidance);
      expect(saved.calculations, profile.id).toEqual(profile.calculations);
      expect(saved.phZones, profile.id).toEqual(profile.phZones);
      expect(saved.temperatureMinC, profile.id).toBe(profile.temperatureMinC);
      expect(saved.expectedDurationDays, profile.id).toBe(profile.expectedDurationDays);
      expect(saved.checks.map(({ name, intervalDays }) => ({ name, intervalDays })), profile.id)
        .toEqual(profile.checks.map(({ name, intervalDays }) => ({ name, intervalDays })));
    }
  });

  it("drops blank steps and notes, keeps switched-off checks and prunes unused inputs", () => {
    const profile = createProfileState().profiles[0];
    const draft = draftFromProfile(profile, createId);
    draft.steps.push({ emoji: "📝", title: "   " });
    draft.notes.push({ emoji: "💡", title: "", text: " " });
    draft.checks[0].enabled = false;
    draft.calculations = [];

    const saved = profileFromDraft(draft, profile);
    expect(saved.steps).toEqual(profile.steps);
    expect(saved.notes).toEqual(profile.notes);
    expect(saved.checks[0].enabled).toBe(false);
    expect(saved.inputs).toEqual([]);
  });

  it("replaces only the optimal pH zone when the range changes", () => {
    const profile = createProfileState().profiles[0];
    const draft = draftFromProfile(profile, createId);
    draft.ph = [3, 3.4];

    const saved = profileFromDraft(draft, profile);
    expect(saved.phZones.filter(({ label }) => label !== "optimal")).toEqual(profile.phZones.filter(({ label }) => label !== "optimal"));
    expect(saved.phZones).toContainEqual({ label: "optimal", min: 3, max: 3.4 });
  });
});
