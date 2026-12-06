// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createProfileState, type FermentationProfile } from "../domain/profiles";
import { ProfileIngredientDetails, ProfileRecipeTiles } from "./ProfileRecipeTiles";

afterEach(cleanup);

function show(profile: FermentationProfile) {
  const onIngredient = vi.fn(), onView = vi.fn();
  render(<ProfileRecipeTiles profile={profile} photo={null} onIngredient={onIngredient} onView={onView} />);
  return { onIngredient, onView };
}

describe("profile recipe tiles", () => {
  it.each(createProfileState().profiles)("uses $name's own ratios and opens the selected ingredient", (profile) => {
    const { onIngredient } = show(profile);
    for (const calculation of profile.calculations) {
      const unit = calculation.unit === "l" ? "L" : calculation.unit;
      fireEvent.click(screen.getByRole("button", { name: `${calculation.name}: ${calculation.amount} ${unit} — preparation details` }));
      expect(onIngredient).toHaveBeenLastCalledWith(calculation);
    }
    expect(screen.queryByText(/duration not set|temperature not set/i)).toBeNull();
    expect(document.querySelectorAll("svg[id], svg [id]")).toHaveLength(0);
  });

  it("keeps a copied and renamed recipe's own denominator and preparation instruction", () => {
    const starter = createProfileState().profiles[0];
    const profile = { ...starter, id: "copy", name: "House tea", calculations: starter.calculations.map(item => ({ ...item, amount: item.amount * 2, per: 2 })) };
    const { onIngredient } = show(profile);
    expect(screen.getByText("2 L water")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sugar: 140 g — preparation details" }));
    expect(onIngredient).toHaveBeenCalledWith(profile.calculations[0]);
    cleanup();
    render(<ProfileIngredientDetails profile={profile} calculation={profile.calculations[2]} />);
    expect(screen.getByText("200 ml")).toBeTruthy();
    expect(screen.getByText("Add it once your 2 l of sweet tea has cooled.")).toBeTruthy();
  });

  it("labels different ratio bases separately instead of claiming a common litre", () => {
    const starter = createProfileState().profiles[0];
    const profile = { ...starter, id: "mixed", calculations: starter.calculations.map((item, index) => ({ ...item, per: index + 1 })) };
    show(profile);
    expect(screen.queryByText("For every")).toBeNull();
    expect(screen.getByText("per 1 L water")).toBeTruthy();
    expect(screen.getByText("per 2 L water")).toBeTruthy();
    expect(screen.getByText("per 3 L water")).toBeTruthy();
  });

  it.each(["Ginger bug", "Water kefir", "House culture"])("does not invent a recipe for %s", (name) => {
    const profile: FermentationProfile = { id: name, name, guidance: ["My own method."], calculations: [], inputs: [], checks: [{ name: "Taste", intervalDays: 2 }], phZones: [] };
    const { onView, onIngredient } = show(profile);
    expect(screen.queryByRole("button", { name: /preparation details/ })).toBeNull();
    expect(screen.getByText("No fixed amounts")).toBeTruthy();
    expect(screen.queryByText(/70|100|°C/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: `View ${name} recurring checks` }));
    expect(onView).toHaveBeenCalledOnce();
    expect(onIngredient).not.toHaveBeenCalled();
  });

  it("shows a real source quantity next to a single-ingredient recipe", () => {
    const profile = createProfileState().profiles.find(({ id }) => id === "starter-sauerkraut")!;
    const { onView } = show(profile);
    const base = screen.getByRole("button", { name: "View Sauerkraut recipe base" });
    expect(within(base).getByText("Cabbage")).toBeTruthy();
    expect(screen.getByText("1 kg cabbage")).toBeTruthy();
    fireEvent.click(base);
    expect(onView).toHaveBeenCalledOnce();
  });
});
