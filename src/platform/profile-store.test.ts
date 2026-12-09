import { describe, expect, it } from "vitest";
import { createProfileState, deleteProfile } from "../domain/profiles";
import { createProfileStore } from "./profile-store";

describe("profile store", () => {
  it("round-trips profiles", () => {
    const values = new Map<string, string>();
    const store = createProfileStore({
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    });

    const state = deleteProfile(createProfileState(), "starter-sauerkraut");
    store.save(state);

    expect(store.load()).toEqual(state);
  });

  it("ignores invalid persisted data", () => {
    const store = createProfileStore({
      getItem: () => '{"profiles":[{"id":"profile"}],"trash":[]}',
      setItem: () => undefined,
    });

    expect(store.load()).toBeNull();
  });

  it("ignores legacy profile trash while loading", () => {
    const store = createProfileStore({
      getItem: () => JSON.stringify({ profiles: [createProfileState().profiles[0]], trash: [{ id: "deleted" }] }),
      setItem: () => undefined,
    });

    expect(store.load()).toEqual({ profiles: [createProfileState().profiles[0]] });
  });

  it("migrates profile checks without IDs", () => {
    const profile = createProfileState().profiles[0];
    profile.checks = [{ name: " Taste ", intervalDays: 2 }];
    const store = createProfileStore({
      getItem: () => JSON.stringify({ profiles: [profile] }),
      setItem: () => undefined,
    });

    const loaded = store.load()!;
    expect(loaded.profiles[0].checks[0]).toMatchObject({ name: "Taste", intervalDays: 2 });
    expect(loaded.profiles[0].checks[0].id).toEqual(expect.any(String));
    expect(store.load()?.profiles[0].checks[0].id).toBe(loaded.profiles[0].checks[0].id);
  });

  it("migrates legacy guidance and instructions into guidance steps", () => {
    const profile = createProfileState().profiles[0];
    const legacyProfile = { ...profile, guidance: profile.guidance[0], instructions: profile.guidance[1] };
    const store = createProfileStore({
      getItem: () => JSON.stringify({ profiles: [legacyProfile] }),
      setItem: () => undefined,
    });

    expect(store.load()?.profiles[0].guidance).toEqual(profile.guidance);
  });

  it("loads a stored starter profile with the current amounts but keeps its edits", () => {
    const [kombucha, kimchi] = createProfileState().profiles.filter(({ id }) => id === "starter-kombucha-f1" || id === "starter-kimchi");
    const custom = { ...kimchi, id: "my-kimchi", inputs: [], calculations: [] };
    // Saved before the editor rework: no emoji steps, and amounts were read-only.
    const stored = { ...kombucha, steps: undefined, name: "House kombucha", expectedDurationDays: 7, inputs: [], calculations: [] };
    const store = createProfileStore({
      getItem: () => JSON.stringify({ profiles: [stored, custom] }),
      setItem: () => undefined,
    });

    const [loaded, loadedCustom] = store.load()?.profiles ?? [];
    expect(loaded).toMatchObject({ name: "House kombucha", expectedDurationDays: 7, inputs: kombucha.inputs, calculations: kombucha.calculations });
    expect(loadedCustom).toMatchObject({ inputs: [], calculations: [] });
  });

  it("keeps amounts edited in the reworked editor on a starter profile", () => {
    const kombucha = createProfileState().profiles.find(({ id }) => id === "starter-kombucha-f1")!;
    const edited = { ...kombucha, calculations: [{ ...kombucha.calculations[0], amount: 60 }] };
    const store = createProfileStore({ getItem: () => JSON.stringify({ profiles: [edited] }), setItem: () => undefined });

    expect(store.load()?.profiles[0].calculations).toEqual(edited.calculations);
  });
});

describe("profile store after an app update", () => {
  const load = (state: unknown) => createProfileStore({ getItem: () => JSON.stringify(state), setItem: () => undefined }).load();

  it("keeps profiles saved with the old formula amounts and drops only those amounts", () => {
    const custom = { ...createProfileState().profiles[0], id: "my-kraut", name: "My kraut", calculations: [{ name: "Salt", formula: "weight * 0.02", unit: "g" }] };
    const starter = { ...createProfileState().profiles[0], steps: undefined, calculations: [{ name: "Sugar", formula: "water * 70", unit: "g" }] };

    const loaded = load({ profiles: [custom, starter] });

    expect(loaded?.profiles.map(({ id }) => id)).toEqual(["my-kraut", starter.id]);
    expect(loaded?.profiles[0].calculations).toEqual([]);
    expect(loaded?.profiles[1].calculations).toEqual(createProfileState().profiles[0].calculations);
  });

  it("drops a single unreadable profile and keeps the rest", () => {
    const good = createProfileState().profiles[1];
    expect(load({ profiles: [{ id: "broken" }, good] })?.profiles.map(({ id }) => id)).toEqual([good.id]);
  });
});
