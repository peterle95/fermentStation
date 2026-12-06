import type { ComponentType, ReactNode } from "react";
import "./ProfileRecipeTiles.css";
import {
  calculationInput, calculationInstruction, formatAmount,
  type FermentationProfile, type ProfileCalculation,
} from "../domain/profiles";
import KombuchaF1Art from "./profile-recipe-art/KombuchaF1Art";
import KombuchaF2Art from "./profile-recipe-art/KombuchaF2Art";
import KimchiArt from "./profile-recipe-art/KimchiArt";
import SauerkrautArt from "./profile-recipe-art/SauerkrautArt";
import VegetableBrineArt from "./profile-recipe-art/VegetableBrineArt";
import MilkKefirArt from "./profile-recipe-art/MilkKefirArt";
import SourdoughArt from "./profile-recipe-art/SourdoughArt";
import GingerBugArt from "./profile-recipe-art/GingerBugArt";
import WaterKefirArt from "./profile-recipe-art/WaterKefirArt";

type RecipeArt = ComponentType<{ ingredient: string }>;
const starterArt: Record<string, RecipeArt> = {
  "starter-kombucha-f1": KombuchaF1Art,
  "starter-kombucha-f2": KombuchaF2Art,
  "starter-kimchi": KimchiArt,
  "starter-sauerkraut": SauerkrautArt,
  "starter-vegetable-brine": VegetableBrineArt,
  "starter-milk-kefir": MilkKefirArt,
  "starter-sourdough": SourdoughArt,
};
const copiedArt: Record<string, RecipeArt> = {
  "Sugar|Tea|Starter liquid": KombuchaF1Art,
  "Fruit juice": KombuchaF2Art,
  "Salt:Vegetable weight": KimchiArt,
  "Salt:Cabbage weight": SauerkrautArt,
  "Salt:Water volume": VegetableBrineArt,
  "Kefir grains": MilkKefirArt,
  "Flour|Water": SourdoughArt,
};

function GenericRecipeArt() {
  return <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d="M17 15h30v39H17Z" fill="#fffdf3" stroke="#a49e88" strokeWidth="1.5" />
    <path d="M23 25h18M23 33h18M23 41h10" stroke="#777b66" strokeWidth="3" strokeLinecap="round" />
    <path d="M24 10h16v9H24Z" fill="#d3dfb7" />
  </svg>;
}

function recipeArt(profile: FermentationProfile): RecipeArt {
  if (starterArt[profile.id]) return starterArt[profile.id];
  // A copy can be renamed; its unchanged calculations still identify the artwork.
  const signature = profile.calculations.map(({ name, input }) => name === "Salt" ? `${name}:${input}` : name).join("|");
  if (copiedArt[signature]) return copiedArt[signature];
  if (/ginger bug/i.test(profile.name)) return GingerBugArt;
  if (/water kefir/i.test(profile.name)) return WaterKefirArt;
  return GenericRecipeArt;
}

const unitLabel = (unit: string) => unit === "l" ? "L" : unit;
const inputLabel = (name: string) => name.replace(/ (volume|weight)$/i, "");

export function ProfileRecipeTiles({ profile, photo, onIngredient, onView }: {
  profile: FermentationProfile;
  photo: ReactNode;
  onIngredient(calculation: ProfileCalculation): void;
  onView(): void;
}) {
  const Art = recipeArt(profile);
  const first = profile.calculations[0];
  const input = first && calculationInput(profile, first);
  const sharedBase = input && profile.calculations.every((item) => item.input === first.input && item.per === first.per);
  const count = profile.calculations.length;
  return <div className="profile-recipe">
    {photo}
    <ul className="profile-recipe-tiles" aria-label={`${profile.name} recipe`} role="list">
      {profile.calculations.map((calculation, index) => {
        const basis = calculationInput(profile, calculation);
        return <li key={`${calculation.name}-${index}`}>
          <button className="profile-recipe-tile" onClick={() => onIngredient(calculation)} type="button" aria-label={`${calculation.name}: ${formatAmount(calculation.amount)} ${unitLabel(calculation.unit)} — preparation details`} aria-haspopup="dialog">
            <span className="profile-recipe-object"><Art ingredient={calculation.name} /></span>
            <span className="profile-recipe-value">{formatAmount(calculation.amount)} <small>{unitLabel(calculation.unit)}</small></span>
            <span className="profile-recipe-name">{calculation.name}</span>
            {!sharedBase && basis && <span className="profile-recipe-basis">per {formatAmount(calculation.per)} {unitLabel(basis.unit)} {inputLabel(basis.name).toLowerCase()}</span>}
          </button>
        </li>;
      })}
      {count === 1 && input && <li>
        <button className="profile-recipe-tile profile-recipe-input" onClick={onView} type="button" aria-label={`View ${profile.name} recipe base`} aria-haspopup="dialog">
          <span className="profile-recipe-object"><Art ingredient={input.name} /></span>
          <span className="profile-recipe-value">{formatAmount(first.per)} <small>{unitLabel(input.unit)}</small></span>
          <span className="profile-recipe-name">{inputLabel(input.name)}</span>
        </button>
      </li>}
      {count === 0 && <>
        <li><button className="profile-recipe-tile profile-recipe-method" onClick={onView} type="button" aria-label={`Read ${profile.name} method`} aria-haspopup="dialog">
          <span className="profile-recipe-object"><Art ingredient="method" /></span>
          <span className="profile-recipe-name">Method</span>
        </button></li>
        {profile.checks.length > 0 && <li><button className="profile-recipe-tile" onClick={onView} type="button" aria-label={`View ${profile.name} recurring checks`} aria-haspopup="dialog">
          <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true"><rect x="13" y="13" width="38" height="42" rx="9" fill="#fffdf3" /><path d="M13 25h38M23 8v12M41 8v12" stroke="#55773c" strokeWidth="4" strokeLinecap="round" /><path d="m23 39 7 6 13-14" fill="none" stroke="#55773c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <span className="profile-recipe-value">{profile.checks.length}</span><span className="profile-recipe-name">{profile.checks.length === 1 ? "Check" : "Checks"}</span>
        </button></li>}
      </>}
    </ul>
    {sharedBase && input ? <div className="profile-recipe-base glass">
      <Art ingredient={input.name} /><span>For every</span><strong>{formatAmount(first.per)} {unitLabel(input.unit)} {inputLabel(input.name).toLowerCase()}</strong>
    </div> : count === 0 ? <div className="profile-recipe-base glass"><span>{profile.guidance.length ? `${profile.guidance.length} guidance ${profile.guidance.length === 1 ? "step" : "steps"}` : "Your own method"}</span><span>No fixed amounts</span></div> : null}
  </div>;
}

export function ProfileIngredientDetails({ profile, calculation }: { profile: FermentationProfile; calculation: ProfileCalculation }) {
  const Art = recipeArt(profile);
  const input = calculationInput(profile, calculation);
  return <div className="station-dialog-body profile-ingredient-details">
    <span className="profile-recipe-object"><Art ingredient={calculation.name} /></span>
    <p className="profile-ingredient-amount">{formatAmount(calculation.amount)} {unitLabel(calculation.unit)}</p>
    {input && <p>For every {formatAmount(calculation.per)} {unitLabel(input.unit)} {inputLabel(input.name).toLowerCase()}</p>}
    <p>{input ? calculationInstruction(calculation, input, calculation.per) : calculation.instruction}</p>
    {calculation.reason && <p className="station-helper">{calculation.reason}</p>}
  </div>;
}
