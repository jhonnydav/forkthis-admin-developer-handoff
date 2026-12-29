import { foodArtworkClass } from "@/components/foodArtworkPolicy";
import { Input, Select } from "@/components/ui/Field";
import { Button, StatusBadge } from "@/components/ui";
import { useAssets } from "@/state/assetStore";
import { useSettings } from "@/state/settingsStore";
import { useStudioReviews } from "@/state/studioReviews";
import { publishBlockers } from "@/lib/publishReadiness";
import { queueFlags } from "@/lib/queueFlags";
import { macroCheck } from "@/lib/nutritionCheck";
import { StudioTypeFilter } from "./StudioTypeFilter";
import { cardPhotoUrl } from "../cardPhoto";
import { STUDIO_DEMO } from "@/studio/demoApi";
import { type ContentItem } from "@/models/content";

import { useMemo, useState } from "react";
import {
  MagnifyingGlass,
  Trash,
  DownloadSimple,
  Image as ImageIcon,
  SquaresFour,
  Table as TableIcon,
} from "@/theme/AdminGlyphs";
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
  const assets = useAssets();
  const settings = useSettings();
  const reviews = useStudioReviews();
  const reviewFor = (id: string) => reviewItems.find(item=>item.studioCardId===id);
  const reviewLocked = (id: string) => Boolean(reviewFor(id) && reviewFor(id)?.status !== "draft");
  const [filter, setFilter] = useState<"all" | "food_hack" | "recipe">("all");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [search, setSearch] = useState("");
  type Quality = "blocked" | "attention" | "ready" | "unchecked";
  const [qualityFilter,setQualityFilter] = useState<"all"|Quality>("all");
  const [expandedActions,setExpandedActions] = useState<string|null>(null);
  const qualityById = useMemo(() => new Map<string,{key:Quality;label:string;reason:string}>(cards.map(card => {
    const item = reviewItems.find(entry=>entry.studioCardId===card.id);
    const reasons: string[] = [];
    const blockers = item ? publishBlockers(item,settings.requiredForPublish,reviews,assets) : [];
    if (blockers.length) return [card.id,{key:"blocked" as Quality,label:"Blocked",reason:blockers.map(b=>b.label).join(" · ")}] as const;
    if (item) reasons.push(...queueFlags(item,assets,settings.requiredForPublish).filter(f=>f.tone==="attention").map(f=>f.label));
    if (!card.image_url?.trim()) reasons.push("Missing photo");
    if (!card.title?.trim()) reasons.push("Missing title");
    if (!card.subtitle?.trim()) reasons.push("Missing description");
    if (card.card_type==="recipe" && !card.ingredients?.length) reasons.push("Missing ingredients");
    if (!card.steps?.some(step=>step.trim()) && !card.fast_hack_order?.order_name) reasons.push("Missing instructions");
    const macros = (["calories","protein_g","carbs_g","fat_g"] as const).map(key=>nutritionReading(card,key));
    if (macros.some(value=>value===undefined)) reasons.push("Nutrition not calculated");
    else if (macroCheck(macros[0]!,macros[1]!,macros[2]!,macros[3]!).tone==="warn" && !reasons.includes("Macros off")) reasons.push("Check nutrition totals");
    if (reasons.length) return [card.id,{key:"attention" as Quality,label:"Needs attention",reason:[...new Set(reasons)].join(" · ")}] as const;
    if (item && (item.status==="approved" || item.status==="published")) return [card.id,{key:"ready" as Quality,label:"Checks clear",reason:"No current publishing blockers"}] as const;
    return [card.id,{key:"unchecked" as Quality,label:"Not reviewed",reason:item?.status==="in_review"?"Review decision pending":"No recorded review decision"}] as const;
  })), [cards,reviewItems,settings.requiredForPublish,reviews,assets]);
  const qualityLabel = (card:ConsumerCard) => qualityById.get(card.id)!;
  const qualityBadge = (card:ConsumerCard) => {
    const check = qualityLabel(card);
    return <span className={"inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-tight "+(check.key==="blocked"?"bg-status-review-fill text-status-review-text":check.key==="attention"?"bg-accent-soft text-accent-ink":check.key==="ready"?"bg-status-approved-fill text-status-approved-text":"bg-background-warm text-text-secondary")}><span aria-hidden>{check.key==="ready"?"✓":check.key==="unchecked"?"○":"!"}</span>{check.label}</span>;
  };
  const qualityCount = (key:Quality) => cards.filter(card=>qualityLabel(card).key===key).length;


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
      if (qualityFilter !== "all" && qualityById.get(c.id)?.key !== qualityFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.chain_or_prep || "").toLowerCase().includes(q) ||
        (c.subtitle || "").toLowerCase().includes(q) ||
        (c.dietary_tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [cards, filter, search, qualityFilter, qualityById]);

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
    <div className="w-full min-w-0 space-y-3 pb-8">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([{key:"all",label:"All food cards",count:stats.total},{key:"attention",label:"Needs attention",count:qualityCount("attention")},{key:"blocked",label:"Blocked",count:qualityCount("blocked")},{key:"ready",label:"Checks clear",count:qualityCount("ready")}] as const).map(metric=><button type="button" key={metric.key} aria-pressed={qualityFilter===metric.key} onClick={()=>setQualityFilter(metric.key)} className={"min-h-16 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-focus "+(qualityFilter===metric.key?"border-brand-navy bg-background-warm":"border-border-default bg-surface-card hover:bg-background-warm/60")}><span className="block text-xl font-semibold tabular-nums text-brand-navy">{metric.count}</span><span className="text-xs font-medium text-text-secondary">{metric.label}</span></button>)}
      </div>
      <div className="overflow-hidden rounded-xl border border-border-default bg-surface-card">
        <div className="space-y-3 border-b border-border-divider px-3 py-3 sm:px-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-[17px] font-semibold text-brand-navy">Food cards</h2><span className="text-xs text-text-secondary">{filtered.length} of {cards.length} shown</span></div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 basis-full sm:min-w-[180px] sm:flex-1 sm:basis-auto"><MagnifyingGlass className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-secondary" aria-hidden/><Input type="search" value={search} onChange={(e)=>setSearch(e.target.value)} aria-label="Search dishes" placeholder="Search title, restaurant or tags" className="w-full pl-9"/></div>
            <StudioTypeFilter title="Filter food cards" value={filter} all="all" onChange={setFilter} options={[{id:"all",label:"All",count:cards.length},{id:"food_hack",label:"Fast-Food Hacks",count:stats.hacks},{id:"recipe",label:"Recipes",count:stats.recipes}]}/>
            <Select aria-label="Quality status" className="w-auto min-w-0 flex-1 sm:flex-none" value={qualityFilter} onValueChange={value=>setQualityFilter(value as "all"|Quality)}><option value="all">All quality states</option><option value="attention">Needs attention</option><option value="blocked">Blocked</option><option value="ready">Checks clear</option><option value="unchecked">Not reviewed</option></Select>
            <div role="group" aria-label="Library view" className="ml-auto inline-flex shrink-0 rounded-lg border border-border-default bg-background-warm p-1">
              <Button variant="plain" size="sm" onClick={()=>setViewMode("table")} aria-label="Table view" aria-pressed={viewMode==="table"} className={"inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 "+(viewMode==="table"?"bg-surface-card text-brand-navy shadow-sm":"text-text-secondary")}><TableIcon className="size-4" aria-hidden/><span className="hidden sm:inline">Table</span></Button>
              <Button variant="plain" size="sm" onClick={()=>setViewMode("cards")} aria-label="Cards view" aria-pressed={viewMode==="cards"} className={"inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 "+(viewMode==="cards"?"bg-surface-card text-brand-navy shadow-sm":"text-text-secondary")}><SquaresFour className="size-4" aria-hidden/><span className="hidden sm:inline">Cards</span></Button>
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
            {cards.length > 0 && <button type="button" onClick={() => { setSearch(""); setFilter("all"); setQualityFilter("all"); }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-brand-navy">Clear filters</button>}
          </div>
        ) : viewMode === "cards" ? (
          <div className="grid grid-cols-1 gap-4 bg-background-warm/40 p-3 md:grid-cols-2 xl:grid-cols-3 sm:p-4">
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
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <div className="min-w-0">{qualityBadge(card)}<p className="mt-1 text-xs text-text-secondary">{qualityLabel(card).reason}</p>{reviewFor(card.id)&&<StatusBadge status={reviewFor(card.id)!.status}/>}</div>
                    {reviewLocked(card.id)?<a className="inline-flex min-h-11 items-center rounded-lg border border-border-default px-3 text-xs font-semibold text-primary" href={`/review/${encodeURIComponent(reviewFor(card.id)!.id)}`}>Open review →</a>:<Button variant="secondary" size="sm" onClick={()=>onEditCard(card)} className="min-h-11">Edit card</Button>}
                    <div className="flex gap-1"><Button variant="ghost" size="sm" onClick={()=>exportRow(card)} aria-label={`Export ${card.title} JSON`} className="size-11 p-0"><DownloadSimple className="size-4"/></Button><Button variant="ghost" size="sm" disabled={reviewLocked(card.id)} onClick={()=>onDeleteCard(card.id)} aria-label={`Delete ${card.title}`} className="size-11 p-0"><Trash className="size-4"/></Button></div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="w-full min-w-0 max-w-full">
            <table aria-label="Content library table" className="w-full table-fixed border-collapse text-left">
              <thead><tr className="border-b border-border-divider bg-background-warm text-xs font-semibold text-text-secondary"><th scope="col" className="px-3 py-3 sm:px-4">Dish</th><th scope="col" className="hidden px-3 py-3 lg:table-cell lg:w-[16%]">Workflow</th><th scope="col" className="w-[36%] px-2 py-3 lg:w-[29%] lg:px-3">Quality</th><th scope="col" className="w-[72px] px-2 py-3 text-right sm:w-[118px] lg:w-[145px]">Actions</th></tr></thead>
              <tbody className="divide-y divide-border-divider text-xs">
                {filtered.map(card=>{
                  const imgSrc=cardPhotoUrl(card.image_url,API_BASE);
                  const item=reviewFor(card.id);
                  const locked=reviewLocked(card.id);
                  const check=qualityLabel(card);
                  return <tr key={card.id} className="align-top transition-colors hover:bg-background-warm/50">
                    <td className="px-3 py-3 sm:px-4"><div className="flex min-w-0 items-center gap-2 sm:gap-3">
                      <div className="hidden size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#F7F7F7] sm:flex">{imgSrc?<img src={imgSrc} alt="" className={foodArtworkClass(imgSrc,"h-full w-full")}/>:<ImageIcon className="size-5 text-text-secondary" aria-hidden/>}</div>
                      <div className="min-w-0">
                        {locked?<a className="ui-action block min-w-0 text-[13px] font-semibold leading-tight text-brand-navy hover:underline sm:text-sm" href={`/review/${encodeURIComponent(item!.id)}`}><span className="line-clamp-2" title={card.title}>{card.title}</span></a>:<Button variant="plain" className="ui-action block min-w-0 text-left text-[13px] font-semibold leading-tight text-brand-navy hover:underline sm:text-sm" onClick={()=>onEditCard(card)}><span className="line-clamp-2 break-words" title={card.title}>{card.title}</span></Button>}
                        <p className="mt-1 line-clamp-2 text-[11px] text-text-secondary">{card.card_type==="recipe"?"Recipe":"Fast-Food Hack"}{card.chain_or_prep?" · "+card.chain_or_prep:""}</p>
                        {card.subtitle&&<p title={card.subtitle} className="mt-0.5 hidden truncate text-xs text-text-secondary sm:block">{card.subtitle}</p>}
                        <div className="mt-1 lg:hidden">{item?<StatusBadge status={item.status}/>:<span className="text-[11px] text-text-secondary">{STUDIO_DEMO?"In workspace":"Live on app"}</span>}</div>
                      </div>
                    </div></td>
                    <td className="hidden px-3 py-4 lg:table-cell">{item?<StatusBadge status={item.status}/>:<span className="inline-flex rounded-full bg-background-warm px-2.5 py-1 text-[11px] font-semibold text-text-secondary">{STUDIO_DEMO?"In workspace":"Live on app"}</span>}</td>
                    <td className="px-2 py-3 lg:px-3 lg:py-4">{qualityBadge(card)}<p className="mt-1 break-words text-[11px] leading-relaxed text-text-secondary" title={check.reason}>{check.reason}</p></td>
                    <td className="px-2 py-3 text-right"><div className="flex flex-col items-end gap-1 sm:flex-row sm:justify-end">
                      {locked?<a className="ui-action inline-flex min-h-11 items-center rounded-lg border border-border-default px-2 text-xs font-semibold text-brand-navy hover:bg-background-warm sm:px-3" href={`/review/${encodeURIComponent(item!.id)}`}>Review</a>:<Button variant="secondary" size="sm" onClick={()=>onEditCard(card)} className="min-h-11 px-2 sm:px-3">Edit</Button>}
                      <Button variant="ghost" size="sm" aria-label={`More actions for ${card.title}`} aria-expanded={expandedActions===card.id} onClick={()=>setExpandedActions(expandedActions===card.id?null:card.id)} className="size-11 min-w-11 p-0"><span aria-hidden className="text-lg">···</span></Button>
                    </div>{expandedActions===card.id&&<div className="mt-2 flex flex-col items-stretch gap-1 rounded-lg border border-border-default bg-surface-card p-1"><Button variant="ghost" size="sm" onClick={()=>exportRow(card)} aria-label={`Export ${card.title} JSON`} className="min-h-11 w-full px-1"><DownloadSimple className="size-4 shrink-0" aria-hidden/><span className="hidden sm:inline">Export</span></Button><Button variant="ghost" size="sm" disabled={locked} onClick={()=>onDeleteCard(card.id)} aria-label={`Delete ${card.title}`} className="min-h-11 w-full px-1"><Trash className="size-4 shrink-0" aria-hidden/><span className="hidden sm:inline">Delete</span></Button></div>}</td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-xs text-text-secondary" aria-label="Library summary"><span>{stats.hacks} hacks · {stats.recipes} recipes</span><span>Average calories <strong>{stats.avgCal.value ?? "—"}</strong> · {stats.avgCal.count} recorded</span><span>Average protein <strong>{stats.avgProtein.value==null?"—":stats.avgProtein.value+"g"}</strong> · {stats.avgProtein.count} recorded</span><Button variant="ghost" size="sm" onClick={onOpenLibrary}>Library assets ({libraryCount})</Button></div>
    </div>
  );
}
