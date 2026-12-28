import { foodArtworkClass } from "@/components/foodArtworkPolicy";
import { Input } from "@/components/ui/Field";
import { StudioTypeFilter } from "./StudioTypeFilter";
import { cardPhotoUrl } from "../cardPhoto";
import { STUDIO_DEMO } from "@/studio/demoApi";
import { STATUS_LABEL, type ContentItem } from "@/models/content";

import { useMemo, useState } from "react";
import {
  MagnifyingGlass,
  Trash,
  DownloadSimple,
  PencilSimple,
  Image as ImageIcon,
  Fire,
  Barbell,
  BookmarkSimple,
  Storefront,
  SquaresFour,
  Table as TableIcon,
} from "@/theme/AdminGlyphs";
import RestaurantLogo from "./RestaurantLogo";
import FoodCardPreview from "./FoodCardPreview";
import { API_BASE, ConsumerCard } from "../types";

function nutritionReading(card:ConsumerCard,key:'calories'|'protein_g'|'carbs_g'|'fat_g') {
  const value=card.totals?.[key]
  const hasEvidence=Boolean(card.ingredients?.length || card.totals && Object.values(card.totals).some(value=>Number.isFinite(value)&&value>0))
  return hasEvidence && typeof value==='number' && Number.isFinite(value) && value>=0 ? value : undefined
}
function mean(values:(number|undefined)[],precision=0) {
  const recorded=values.filter((value):value is number=>value!==undefined)
  return {count:recorded.length,value:recorded.length?Math.round(recorded.reduce((sum,value)=>sum+value,0)/recorded.length*10**precision)/10**precision:undefined}
}

interface WorkspaceOverviewProps {
  cards: ConsumerCard[];
  libraryCount: number;
  reviewItems?: readonly ContentItem[];
  onOpenLibrary: () => void;
  onEditCard: (card: ConsumerCard) => void;
  onDeleteCard: (id: string) => void;
  onToast: (msg: string) => void;
}

export default function WorkspaceOverview({
  cards,
  libraryCount,
  reviewItems = [],
  onOpenLibrary,
  onEditCard,
  onDeleteCard,
  onToast,
}: WorkspaceOverviewProps) {
  const reviewFor = (id: string) => reviewItems.find(item=>item.studioCardId===id);
  const reviewLocked = (id: string) => Boolean(reviewFor(id) && reviewFor(id)?.status !== "draft");
  const [filter, setFilter] = useState<"all" | "food_hack" | "recipe">("all");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [search, setSearch] = useState("");

  const stats = useMemo(() => {
    const hacks = cards.filter((c) => c.card_type === "food_hack").length;
    const recipes = cards.filter((c) => c.card_type === "recipe").length;
    const avgCal=mean(cards.map(card=>nutritionReading(card,'calories')))
    const avgProtein=mean(cards.map(card=>nutritionReading(card,'protein_g')),1)
    const chains = Array.from(
      new Set(
        cards
          .filter((c) => c.card_type === "food_hack" && c.chain_or_prep)
          .map((c) => c.chain_or_prep)
      )
    );
    return { total: cards.length, hacks, recipes, avgCal, avgProtein, chains };
  }, [cards]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (filter !== "all" && c.card_type !== filter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.chain_or_prep || "").toLowerCase().includes(q) ||
        (c.subtitle || "").toLowerCase().includes(q) ||
        (c.dietary_tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [cards, filter, search]);

  function exportRow(card: ConsumerCard) {
    const blob = new Blob([JSON.stringify(card, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${card.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Exported "${card.title}"`);
  }

  return (
    <div className="w-full space-y-6 pb-12">
      {/* Helpful Workspace Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-3 sm:p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <span className="w-2 h-2 rounded-full bg-selected" />
              <span>{STUDIO_DEMO ? "Food cards" : "Live on App"}</span>
            </div>
            <div className="text-2xl font-bold text-brand-navy mt-0.5">
              {stats.total}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {stats.hacks} hacks · {stats.recipes} recipes
            </div>
          </div>
          <div className="hidden shrink-0 sm:flex w-10 h-10 rounded-xl bg-icon-well text-brand-navy items-center justify-center">
            <Storefront className="w-5 h-5" weight="duotone" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-3 sm:p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Avg Calories
            </div>
            <div className="text-2xl font-bold text-brand-navy mt-0.5">
              {stats.avgCal.value ?? "—"}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              kcal per recorded dish · {stats.avgCal.count} with data
            </div>
          </div>
          <div className="hidden shrink-0 sm:flex w-10 h-10 rounded-xl bg-accent-soft text-accent-ink items-center justify-center">
            <Fire className="w-5 h-5" weight="duotone" />
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-3 sm:p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Avg Protein
            </div>
            <div className="text-2xl font-bold text-brand-navy mt-0.5">
              {stats.avgProtein.value==null?"—":stats.avgProtein.value+"g"}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              across {stats.avgProtein.count} cards with data
            </div>
          </div>
          <div className="hidden shrink-0 sm:flex w-10 h-10 rounded-xl bg-icon-well text-brand-navy items-center justify-center">
            <Barbell className="w-5 h-5" weight="duotone" />
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenLibrary}
          className="text-left rounded-2xl bg-white border border-slate-200/90 hover:border-primary p-3 sm:p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex items-center justify-between transition"
        >
          <div>
            <div className="text-xs font-medium text-slate-500">
              Library Assets
            </div>
            <div className="text-2xl font-bold text-brand-navy mt-0.5">
              {libraryCount}
            </div>
            <div className="text-[11px] text-accent-ink font-medium mt-0.5">
              Open Library →
            </div>
          </div>
          <div className="hidden shrink-0 sm:flex w-10 h-10 rounded-xl bg-slate-100 text-brand-navy items-center justify-center">
            <BookmarkSimple className="w-5 h-5" weight="duotone" />
          </div>
        </button>
      </div>

      {/* Live on App: Visual Cards Grid or Management Table */}
      <div className="rounded-2xl bg-white border border-slate-200/90 shadow-[0_2px_10px_rgba(15,23,42,0.04),0_12px_28px_-10px_rgba(15,41,74,0.06)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-selected" />
              <h2 className="text-sm font-bold text-brand-navy">
                {STUDIO_DEMO ? "Food cards" : "Live Foods on App"}
              </h2>
            </div>
            <StudioTypeFilter title="Filter food cards" value={filter} all="all" onChange={setFilter} options={[
              {id:"all",label:"All",count:cards.length},
              {id:"food_hack",label:"Fast-Food Hacks",count:stats.hacks},
              {id:"recipe",label:"Recipes",count:stats.recipes},
            ]} />
            <span className="text-xs text-text-secondary">{filtered.length} shown{STUDIO_DEMO?" · Stored here":""}</span>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-60">
              <MagnifyingGlass className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search dishes" placeholder="Search dishes…"
                className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-primary"
              />
            </div>

            <div className="inline-flex p-0.5 rounded-full bg-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                className={`px-2.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1 transition ${
                  viewMode === "table"
                    ? "bg-white text-brand-navy shadow-2xs font-semibold"
                    : "text-slate-500 hover:text-brand-navy"
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-label="Cards view"
                aria-pressed={viewMode === "cards"}
                className={`px-2.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1 transition ${
                  viewMode === "cards"
                    ? "bg-white text-brand-navy shadow-2xs font-semibold"
                    : "text-slate-500 hover:text-brand-navy"
                }`}
              >
                <SquaresFour className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-sm font-semibold text-brand-navy">
              {cards.length > 0 ? "No matching cards" : "No cards yet"}
            </p>
            <p className="text-xs text-slate-500">
              {cards.length > 0 ? "Try a different search or filter." : "Use Create to add a dish."}
            </p>
            {cards.length > 0 && <button type="button" onClick={() => { setSearch(""); setFilter("all"); }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-brand-navy">Clear filters</button>}
          </div>
        ) : viewMode === "cards" ? (
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 bg-slate-50/50">
            {filtered.map((card) => {
              const imgSrc = cardPhotoUrl(card.image_url, API_BASE);
              return (
                <div key={card.id} className="space-y-2.5">
                  <FoodCardPreview
                    cardType={card.card_type}
                    title={card.title}
                    description={card.subtitle || ""}
                    chainOrPrep={card.chain_or_prep}
                    tags={card.dietary_tags || []}
                    imageSrc={imgSrc}
                    totals={
                      card.totals || {
                        calories: 0,
                        protein_g: 0,
                        carbs_g: 0,
                        fat_g: 0,
                      }
                    }
                    ingredients={card.ingredients}
                    nutritionPending={(['calories','protein_g','carbs_g','fat_g'] as const).some(key=>nutritionReading(card,key)===undefined)}
                    steps={card.steps}
                  />
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-positive-ink">
                      <span className="w-1.5 h-1.5 rounded-full bg-selected" />
                      {reviewFor(card.id) ? STATUS_LABEL[reviewFor(card.id)!.status] : STUDIO_DEMO ? "In workspace" : "Live on App"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {reviewLocked(card.id) && <a className="inline-flex min-h-11 items-center justify-center rounded-full border border-border-default px-2.5 text-xs font-semibold text-primary" href={`/review/${encodeURIComponent(reviewFor(card.id)!.id)}`}>Review</a>}
                      <button
                        type="button"
                        disabled={reviewLocked(card.id)} title={reviewLocked(card.id)?"Return to draft in Review to edit":undefined}
                        onClick={() => onEditCard(card)}
                        className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-primary text-[11px] font-medium text-brand-navy inline-flex items-center gap-1 transition disabled:opacity-40"
                      >
                        <PencilSimple className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => exportRow(card)}
                        aria-label={`Export ${card.title} JSON`}
                        className="h-7 w-7 rounded-full border border-slate-200 bg-white hover:border-primary text-slate-600 inline-flex items-center justify-center transition"
                      >
                        <DownloadSimple className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={reviewLocked(card.id)} onClick={() => onDeleteCard(card.id)}
                        aria-label={`Delete ${card.title}`}
                        className="h-7 w-7 rounded-full border border-slate-200 bg-white hover:border-red-500 hover:text-red-600 text-slate-400 inline-flex items-center justify-center transition disabled:opacity-40"
                      >
                        <Trash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="w-full min-w-0 max-w-full overflow-x-auto">
            <table aria-label="Content library table" className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th scope="col" className="px-3 py-3 lg:px-5">Dish</th>
                  <th scope="col" className="hidden px-2 py-3 sm:w-[116px] sm:table-cell lg:px-4">Type</th>
                  <th scope="col" className="hidden px-4 py-3 lg:w-[140px] lg:table-cell xl:w-[180px]">Restaurant / Tags</th>
                  <th scope="col" className="hidden px-2 py-3 sm:w-[150px] sm:table-cell lg:w-[180px] lg:px-4">Nutrition</th>
                  <th scope="col" className="hidden px-4 py-3 xl:w-[100px] xl:table-cell">Content</th>
                  <th scope="col" className="w-[118px] px-3 py-3 text-right sm:w-[166px] lg:w-[190px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((card) => {
                  const imgSrc = cardPhotoUrl(card.image_url, API_BASE);
                  return (
                    <tr
                      key={card.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-3 py-3 lg:px-5">
                        <div className="flex min-w-0 items-center gap-2 lg:gap-3">
                          <div className="w-10 h-10 rounded-lg bg-[#F7F7F7] border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                            {imgSrc ? (
                              <img
                                src={imgSrc}
                                alt={card.title}
                                className={foodArtworkClass(imgSrc,"w-full h-full")}
                              />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-slate-300" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-text-primary line-clamp-2 break-words" title={card.title}>
                              {card.title}
                            </div>
                            {reviewFor(card.id) && <span className="text-[11px] font-semibold text-primary">{STATUS_LABEL[reviewFor(card.id)!.status]}</span>}
                            {card.subtitle && (
                              <div className="text-[11px] text-slate-500 truncate max-w-[240px]">
                                {card.subtitle}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="hidden px-2 py-3.5 whitespace-nowrap sm:table-cell lg:px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            card.card_type === "food_hack"
                              ? "bg-positive text-positive-ink"
                              : "bg-[#FDECE3] text-[#9A4D2A]"
                          }`}
                        >
                          {card.card_type === "food_hack"
                            ? "Fast-Food Hack"
                            : "Recipe"}
                        </span>
                      </td>

                      <td className="hidden px-4 py-3.5 lg:table-cell">
                        {card.card_type === "food_hack" ? (
                          <div className="inline-flex items-center gap-2">
                            <RestaurantLogo
                              name={card.chain_or_prep}
                              cardType={card.card_type}
                              size="sm"
                            />
                            <span className="font-medium text-slate-700">
                              {card.chain_or_prep || "—"}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {(card.dietary_tags || []).length > 0 ? (
                              card.dietary_tags.slice(0, 2).map((t) => (
                                <span
                                  key={t}
                                  className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-medium"
                                >
                                  {t}
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="hidden px-2 py-3.5 sm:table-cell font-mono tabular-nums lg:px-4">
                        <span className="font-semibold text-brand-navy">
                          {nutritionReading(card,"calories") == null?"Not calculated":nutritionReading(card,"calories")+" kcal"}
                        </span>
                        <span className="block break-words text-slate-500 text-[11px]">
                          {(["protein_g","carbs_g","fat_g"] as const).map((key,i)=>nutritionReading(card,key)==null?"—":nutritionReading(card,key)+["P","C","F"][i]).join(" · ")}
                        </span>
                      </td>

                      <td className="hidden px-4 py-3.5 whitespace-nowrap xl:table-cell text-slate-500">
                        {card.ingredients.length} ing · {card.steps.length}{" "}
                        steps
                      </td>

                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex w-[92px] flex-wrap items-center justify-end gap-1 sm:w-auto">
                          {reviewLocked(card.id) && <a className="inline-flex min-h-11 items-center justify-center rounded-full border border-border-default px-2.5 text-xs font-semibold text-primary" href={`/review/${encodeURIComponent(reviewFor(card.id)!.id)}`}>Review</a>}
                          <button
                            type="button"
                            disabled={reviewLocked(card.id)} title={reviewLocked(card.id)?"Return to draft in Review to edit":undefined}
                        onClick={() => onEditCard(card)}
                            className="min-h-11 basis-full whitespace-nowrap rounded-lg border border-border-default px-2.5 text-xs font-semibold text-brand-navy inline-flex items-center justify-center gap-1 transition hover:border-primary disabled:opacity-40 sm:basis-auto"
                          >
                            <PencilSimple className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => exportRow(card)}
                            title="Export JSON"
                            className="size-11 shrink-0 rounded-full border border-border-default hover:border-primary text-brand-navy inline-flex items-center justify-center transition" aria-label="Export JSON"
                          >
                            <DownloadSimple className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={reviewLocked(card.id)} onClick={() => onDeleteCard(card.id)}
                            title="Delete Card"
                            className="size-11 shrink-0 rounded-full border border-border-default hover:border-red-500 hover:text-red-600 text-text-secondary inline-flex items-center justify-center transition disabled:opacity-40" aria-label="Delete Card"
                          >
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
