import { foodArtworkClass } from "@/components/foodArtworkPolicy";

import { useState } from "react";
import { StudioTypeFilter } from "./StudioTypeFilter";
import {
  BookmarkSimple,
  Storefront,
  CookingPot,
  DownloadSimple,
  Trash,
  MagicWand,
  CheckCircle,
} from "@/theme/AdminGlyphs";
import { API_BASE, LibraryItem } from "../types";

interface LibraryViewProps {
  items: LibraryItem[];
  onEditInStudio: (item: LibraryItem) => void;
  onBuildCard?: (item: LibraryItem) => void;
  onDelete: (id: string) => void;
}

export default function LibraryView({
  items,
  onEditInStudio,
  onBuildCard,
  onDelete,
}: LibraryViewProps) {
  const [filter, setFilter] = useState<
    "all" | "food_hack" | "recipe" | "library"
  >("all");

  const filtered = items.filter((item) =>
    filter === "all" ? true : item.assignment_type === filter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h2 className="text-lg font-bold text-brand-navy">
            Studio Library &amp; Assigned Assets
          </h2>
          <p className="text-xs text-[#4B5563]">
            Saved studio renders and assets assigned to Fast-Food Hacks or Home-Cooked Recipes.
          </p>
        </div>

        <StudioTypeFilter title="Filter library" value={filter} all="all" onChange={setFilter} options={[
          {id:"all",label:"All",count:items.length},
          {id:"food_hack",label:"Food Hacks",count:items.filter(item=>item.assignment_type==="food_hack").length},
          {id:"recipe",label:"Recipes",count:items.filter(item=>item.assignment_type==="recipe").length},
          {id:"library",label:"General Library",count:items.filter(item=>item.assignment_type==="library").length},
        ]}/>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-dashed border-[#E5E7EB] bg-[#F8FAF9]">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-white border border-[#E5E7EB] flex items-center justify-center text-accent-ink mb-3">
            <BookmarkSimple className="w-6 h-6" weight="duotone" />
          </div>
          <h3 className="text-sm font-bold text-brand-navy">
            {items.length?"No assets match this filter":"No saved assets yet"}
          </h3>
          <p className="text-xs text-[#4B5563] mt-1 max-w-sm mx-auto">
            {items.length?"Choose another filter to see saved assets.":<>Generate or edit a dish in the <strong>Create</strong> tab, then click <strong>Save / Assign</strong> to store it here.</>}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-white rounded-2xl border border-[#E5E7EB] hover:border-accent transition overflow-hidden flex flex-col justify-between p-4 gap-3"
            >
              <div>
                <div className="relative aspect-square w-full rounded-xl border border-[#E5E7EB] bg-[#F7F7F7] overflow-hidden flex items-center justify-center">
                  <img
                    src={`${API_BASE}${item.image_url}`}
                    alt={item.assigned_title || item.item_name}
                    className={foodArtworkClass(`${API_BASE}${item.image_url}`,"w-full h-full")}
                  />
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-icon-well text-brand-navy">
                    {item.assignment_type === "food_hack" ? (
                      <>
                        <Storefront className="w-3 h-3" weight="duotone" />
                        Food Hack
                      </>
                    ) : item.assignment_type === "recipe" ? (
                      <>
                        <CookingPot className="w-3 h-3" weight="duotone" />
                        Recipe
                      </>
                    ) : (
                      <>
                        <BookmarkSimple className="w-3 h-3" weight="duotone" />
                        Library
                      </>
                    )}
                  </span>
                  {item.white_edge_verified && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-positive text-positive-ink">
                      <CheckCircle className="w-3 h-3" weight="fill" />
                      Backdrop checked
                    </span>
                  )}
                </div>

                <div className="mt-3 space-y-1">
                  <h3 className="text-sm font-bold text-brand-navy truncate" title={item.assigned_title || item.item_name}>
                    {item.assigned_title || item.item_name}
                  </h3>
                  <div className="text-[11px] font-mono text-[#4B5563] truncate" title={item.category + " · " + item.created_at}>
                    {item.category} · {item.created_at}
                  </div>
                  {item.notes && (
                    <p className="text-xs text-[#4B5563] bg-[#F8FAF9] border border-[#E5E7EB] rounded-lg px-2.5 py-1.5 mt-1.5">
                      <span className="line-clamp-2 break-words" title={item.notes}>{item.notes}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => onEditInStudio(item)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold bg-icon-well text-brand-navy hover:bg-primary hover:text-white transition"
                >
                  <MagicWand className="w-3.5 h-3.5" weight="duotone" />
                  <span>Edit</span>
                </button>
                {onBuildCard && (
                  <button
                    type="button"
                    onClick={() => onBuildCard(item)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold bg-accent-soft text-accent-ink border border-accent-ink/25 hover:bg-accent hover:text-white hover:border-accent-ink transition"
                  >
                    <CookingPot className="w-3.5 h-3.5" weight="duotone" />
                    <span>Build Card</span>
                  </button>
                )}
                <a
                  href={`${API_BASE}${item.image_url}`}
                  download={item.filename}
                  className="p-2 rounded-xl border border-[#E5E7EB] text-[#4B5563] hover:text-brand-navy hover:bg-[#F8FAF9]"
                  title="Download PNG"
                >
                  <DownloadSimple className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  className="p-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-red-100"
                  title="Remove from Library"
                >
                  <Trash className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
