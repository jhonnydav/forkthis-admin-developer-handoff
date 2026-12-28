import { useState } from "react";

import { Image as ImageIcon } from "@/theme/AdminGlyphs";
import RestaurantLogo from "./RestaurantLogo";
import { CardIngredient } from "../types";

interface FoodCardPreviewProps {
  cardType: "food_hack" | "recipe";
  title: string;
  description: string;
  chainOrPrep: string;
  tags: string[];
  imageSrc: string;
  totals: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  };
  ingredients: CardIngredient[];
  nutritionPending?: boolean;
  steps: string[];
}

export default function FoodCardPreview({
  cardType,
  title,
  description,
  chainOrPrep,
  tags,
  imageSrc,
  totals,
  ingredients,
  nutritionPending = false,
  steps,
}: FoodCardPreviewProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cCal = totals.carbs_g * 4;
  const fCal = totals.fat_g * 9;
  const pCal = totals.protein_g * 4;
  const macroSum = cCal + fCal + pCal;

  const carbsPct = macroSum > 0 ? Math.round((cCal / macroSum) * 100) : 0;
  const fatPct = macroSum > 0 ? Math.round((fCal / macroSum) * 100) : 0;
  const proteinPct =
    macroSum > 0 ? Math.max(0, 100 - carbsPct - fatPct) : 0;

  return (
    <div className="w-full overflow-hidden rounded-[28px] border border-slate-200/90 bg-white shadow-[0_10px_30px_-10px_rgba(15,41,74,0.12)]">
      {/* Clean Top Dish Photo */}
      <div data-preview-image-frame className="relative aspect-square w-full overflow-hidden bg-[#F7F7F7] flex items-center justify-center">
        {imageSrc && imageSrc !== failedSrc ? (
          <img
            src={imageSrc}
            alt={title || "Dish"}
            className="block h-full w-full object-contain object-center"
            onError={() => setFailedSrc(imageSrc)}
          />
        ) : (
          <div role="img" aria-label={imageSrc ? "Dish photo unavailable" : "No dish photo selected"} className="w-24 h-24 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center">
            <ImageIcon className="w-7 h-7 text-slate-300" weight="duotone" />
          </div>
        )}
      </div>

      <div className="space-y-3.5 p-4">
      {/* Status Pills + Restaurant/Recipe Mark */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-0.5 rounded-full bg-positive text-positive-ink text-[11px] font-semibold">
            {cardType === "food_hack" ? "Fits" : "Recipe"}
          </span>
          {cardType === "food_hack" ? (
            <span className="px-2.5 py-0.5 rounded-full bg-[#FDECE3] text-[#9A4D2A] text-[11px] font-semibold">
              {chainOrPrep || "Custom Order"}
            </span>
          ) : (
            tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-0.5 rounded-full bg-[#FDECE3] text-[#9A4D2A] text-[11px] font-semibold"
              >
                {tag}
              </span>
            ))
          )}
        </div>

        <RestaurantLogo
          name={cardType === "food_hack" ? chainOrPrep : "Recipe"}
          cardType={cardType}
          size="md"
        />
      </div>

      {/* Title & Short Description */}
      <div>
        <h3 className="truncate text-[18px] font-bold text-brand-navy leading-tight tracking-tight" title={title || "Untitled Dish"}>
          {title || "Untitled Dish"}
        </h3>
        {description && (
          <p className="text-[11.5px] text-slate-500 mt-1 leading-relaxed line-clamp-2 break-words" title={description}>
            {description}
          </p>
        )}
      </div>

      {nutritionPending ? <p role="status" className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">Generate macros to update this preview.</p> : <>
      {/* Calorie Box */}
      <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3">
        <div className="flex items-baseline gap-1.5 tabular-nums">
          <span className="text-xl font-bold text-brand-navy">
            {totals.calories}
          </span>
          <span className="text-[11px] text-slate-500">
            {cardType === "food_hack" ? "kcal per order" : "kcal per serving"}
          </span>
        </div>
        <div className="text-[11px] text-slate-500 mt-0.5">
          {ingredients.length} ingredients · {steps.length} steps
        </div>
      </div>

      {/* Asymmetric Bento Macro Grid */}
      <div className="grid grid-cols-2 gap-2.5 tabular-nums">
        <div className="rounded-2xl bg-background-warm p-3.5 flex flex-col justify-end min-h-[120px]">
          <div className="text-xl font-bold text-brand-navy leading-none">
            {carbsPct}%
          </div>
          <div className="text-[10px] text-slate-500 mt-1">your calories</div>
          <div className="text-[11px] font-semibold text-text-primary mt-0.5">
            Carbs {totals.carbs_g}g
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex-1 rounded-2xl bg-background-warm px-3.5 py-2.5 flex flex-col justify-center">
            <div className="text-base font-bold text-brand-navy leading-none">
              {fatPct}%
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              of your calories
            </div>
            <div className="text-[11px] font-semibold text-text-primary mt-0.5">
              Fat {totals.fat_g}g
            </div>
          </div>

          <div className="flex-1 rounded-2xl bg-background-warm px-3.5 py-2.5 flex flex-col justify-center">
            <div className="text-base font-bold text-brand-navy leading-none">
              {proteinPct}%
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              of your calories
            </div>
            <div className="text-[11px] font-semibold text-text-primary mt-0.5">
              Protein {totals.protein_g}g
            </div>
          </div>
        </div>
      </div>
      </>}
      </div>
    </div>
  );
}
