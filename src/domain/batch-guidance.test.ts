import { describe, expect, it } from "vitest";
import { draftFromProfile, profileFromDraft } from "../ProfileEditor";
import { createProfileState, profileSteps } from "./profiles";
import {
  batchGuidanceProfile,
  completeBatchCheck,
  createBatch,
  hasEditableGuidance,
  resetBatchGuidance,
  updateBatchGuidance,
  type Batch,
} from "./batches";

const start = "2026-08-01";
let next = 0;
const createId = () => `draft-${++next}`;

/** Saves the batch's own guidance after `edit` changed the editor draft, as the Guidance tab does. */
function edit(batch: Batch, change: (draft: ReturnType<typeof draftFromProfile>) => void, today = start) {
  const shown = batchGuidanceProfile(batch);
  const draft = draftFromProfile(shown, createId);
  change(draft);
  return updateBatchGuidance(batch, profileFromDraft(draft, shown), today);
}

describe("batch guidance", () => {
  it("gives every starter profile a batch with that profile's own steps, checks and amounts", () => {
    const profiles = createProfileState().profiles;
    expect(profiles.length).toBe(7);
    for (const profile of profiles) {
      const batch = createBatch(profile, { id: `batch-${profile.id}`, startDate: start });
      expect(hasEditableGuidance(batch), profile.id).toBe(true);
      expect(batch.profileSnapshot.steps, profile.id).toEqual(profileSteps(profile));
      expect(batch.profileSnapshot.calculations, profile.id).toEqual(profile.calculations);
      const shown = batchGuidanceProfile(batch);
      expect(shown.checks.map(({ name, intervalDays, enabled }) => ({ name, intervalDays, on: enabled })), profile.id)
        .toEqual(profile.checks.map(({ name, intervalDays, enabled }) => ({ name, intervalDays, on: enabled !== false })));
      // Saving the guidance unchanged leaves the batch's schedule and amounts as they were.
      const saved = edit(batch, () => undefined);
      expect(saved.checks, profile.id).toEqual(batch.checks);
      expect(saved.calculationValues, profile.id).toEqual(batch.calculationValues);
      expect(saved.finishDate, profile.id).toBe(batch.finishDate);
    }
  });

  it("keeps a check's history through a rename and reschedules it only when its interval changes", () => {
    const profile = createProfileState().profiles.find(({ id }) => id === "starter-kombucha-f1")!;
    let batch = createBatch(profile, { id: "b", startDate: start });
    const mould = batch.checks.find(({ name }) => name === "Check for mould")!;
    batch = completeBatchCheck(batch, mould.id, "2026-08-03", "t1");

    batch = edit(batch, (draft) => { draft.checks[0].name = "Mould"; });
    expect(batch.checks[0]).toMatchObject({ id: mould.id, name: "Mould", lastCompletedDate: "2026-08-03", nextDueDate: "2026-08-05" });
    expect(batch.guidanceEdited).toBe(true);

    batch = edit(batch, (draft) => { draft.checks[0].intervalDays = 4; }, "2026-08-04");
    expect(batch.checks[0]).toMatchObject({ id: mould.id, intervalDays: 4, nextDueDate: "2026-08-07" });
  });

  it("stops a switched-off check and starts a switched-on one from today", () => {
    const profile = createProfileState().profiles.find(({ id }) => id === "starter-kombucha-f1")!;
    let batch = createBatch(profile, { id: "b", startDate: start });
    batch = edit(batch, (draft) => {
      draft.checks.find(({ name }) => name === "Taste test")!.enabled = false;
      draft.checks.find(({ name }) => name === "Measure pH")!.enabled = true;
    }, "2026-08-02");
    expect(batch.checks.map(({ name, nextDueDate }) => [name, nextDueDate])).toEqual([["Check for mould", "2026-08-03"], ["Measure pH", "2026-08-05"]]);
    expect(batchGuidanceProfile(batch).checks.map(({ name, enabled }) => [name, enabled])).toEqual([["Check for mould", true], ["Taste test", false], ["Measure pH", true]]);
  });

  it("moves the finish date with the duration and works the amounts out again", () => {
    const profile = createProfileState().profiles.find(({ calculations }) => calculations.length > 0)!;
    const input = profile.calculations[0].input;
    let batch = createBatch(profile, { id: "b", startDate: start, inputValues: { [input]: 1000 } });
    batch = edit(batch, (draft) => { draft.days = 20; draft.calculations[0] = { ...draft.calculations[0], amount: draft.calculations[0].amount * 2 }; });
    expect(batch.finishDate).toBe("2026-08-21");
    expect(batch.calculationValues[profile.calculations[0].name].suggested).toBe(2 * 1000 * profile.calculations[0].amount / profile.calculations[0].per);
  });

  it("resets to the profile as it is now and marks the batch as an unedited copy", () => {
    const profile = createProfileState().profiles.find(({ id }) => id === "starter-kombucha-f1")!;
    let batch = createBatch(profile, { id: "b", startDate: start });
    const ids = batch.checks.map(({ id }) => id);
    batch = edit(batch, (draft) => { draft.steps = draft.steps.slice(1); draft.checks[1].enabled = false; });
    const changed = { ...profile, temperatureMaxC: 30 };
    batch = resetBatchGuidance(batch, changed, "2026-08-02");
    expect(batch.guidanceEdited).toBe(false);
    expect(batch.profileSnapshot.steps).toEqual(profile.steps);
    expect(batch.profileSnapshot.temperatureMaxC).toBe(30);
    expect(batch.checks[0].id).toBe(ids[0]);
    expect(batch.checks.map(({ name }) => name)).toEqual(["Check for mould", "Taste test"]);
  });

  it("leaves batches started before emoji steps on their old guidance", () => {
    const profile = { ...createProfileState().profiles[0], steps: undefined };
    expect(hasEditableGuidance(createBatch(profile, { id: "old", startDate: start }))).toBe(false);
  });
});
