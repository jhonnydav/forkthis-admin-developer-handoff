import { FoodArtwork } from "@/components/FoodArtwork";
import { Textarea } from "@/components/ui/Field";
import { Button, IconButton } from "@/components/ui/Button";
import { RestaurantAutocomplete } from "@/studio/components/RestaurantAutocomplete";

import { useState, useRef, useEffect } from "react";
import {
  Storefront,
  CookingPot,
  Check,
  Key,
  SlidersHorizontal,
  ArrowUp,
  X,
  MagicWand,
} from "@/theme/AdminGlyphs";
import { cn } from "@/studio/utils";
import { API_BASE, ImageModelConfig, SessionAsset, StudioConfig } from "@/studio/types";


const DEMO = import.meta.env.VITE_FORKTHIS_FLOW_DEMO === "true";
const QUICK_EDITS = DEMO ? ["Brighter", "More space", "Softer colors"] : ["Brighter", "Warmer", "Zoom in", "Crisper", "Flip"];

interface AiPromptComposerProps {
  promptText: string;
  onPromptTextChange: (val: string) => void;
  editingAsset: SessionAsset | null;
  onClearEditing: () => void;
  dishType: "restaurant" | "home_cook";
  onModeSwitch: (mode: "restaurant" | "home_cook") => void;
  category: string;
  onCategoryChange: (cat: string) => void;
  restaurantLabel?: string;
  onAddRestaurant?: (query: string) => void;
  lockedContext?: boolean;
  conversationFirst?: boolean;
  aspectRatio: "1:1" | "4:5";
  onAspectRatioChange: (ratio: "1:1" | "4:5") => void;
  batchCount: 1 | 2 | 4;
  firstBatch?: boolean;
  isClarifying?: boolean;
  onBatchCountChange: (count: 1 | 2 | 4) => void;
  models: ImageModelConfig[];
  activeModel: ImageModelConfig;
  isModelReady: boolean;
  onSelectModel: (id: string) => void;
  onOpenApiSettings?: () => void;
  config: StudioConfig | null;
  isGenerating: boolean;
  onSubmit: () => void;
}

export function AiPromptComposer({
  promptText,
  onPromptTextChange,
  editingAsset,
  onClearEditing,
  dishType,
  onModeSwitch,
  category,
  onCategoryChange,
  restaurantLabel,
  onAddRestaurant,
  lockedContext = false,
  conversationFirst = lockedContext,
  aspectRatio,
  onAspectRatioChange,
  batchCount,
  isClarifying,
  onBatchCountChange,
  models,
  activeModel,
  isModelReady,
  onSelectModel,
  onOpenApiSettings,
  config,
  isGenerating,
  onSubmit,
}: AiPromptComposerProps) {
  const [openMenu, setOpenMenu] = useState<"options" | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const optionsButton = useRef<HTMLButtonElement>(null);
  const optionsPanel = useRef<HTMLDivElement>(null);
  useEffect(()=>{if(openMenu==="options")optionsPanel.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus()},[openMenu]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 110)}px`;
  }, [promptText]);

  useEffect(() => {
    if (editingAsset || isClarifying) textareaRef.current?.focus();
    if (isClarifying || editingAsset) setOpenMenu(null);
  }, [editingAsset, isClarifying]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={containerRef} className="relative w-full min-w-0" onKeyDown={event=>{if(event.key==="Escape" && openMenu){event.stopPropagation();event.preventDefault();setOpenMenu(null);optionsButton.current?.focus()}else if(event.key==="Escape"&&editingAsset&&conversationFirst&&!isGenerating){event.stopPropagation();event.preventDefault();onClearEditing()}}}>
      {/* Options Popover */}
      {openMenu === "options" && !isClarifying && (
        <div ref={optionsPanel} id="image-model-options" role="region" aria-label="Image generation settings" className="absolute bottom-full right-0 z-30 mb-2 w-[min(23rem,100%)] max-h-[min(48dvh,22rem)] overflow-y-auto rounded-xl border border-border-default bg-white shadow-xl"><div className="space-y-4 p-4">
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-text-primary">
              Studio Options
            </span>
            <IconButton variant="ghost" size="sm" label="Close studio options" onClick={()=>{setOpenMenu(null);optionsButton.current?.focus()}}><X className="w-4 h-4" /></IconButton>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-[#475569]">
                Model
              </span>
              {onOpenApiSettings && <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenApiSettings();
                }}
                className="text-[11px] font-semibold text-accent-ink hover:underline inline-flex items-center gap-1"
              >
                <Key className="w-3 h-3" /> API Keys
              </button>}
            </div>
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {models.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {onSelectModel(m.id);setOpenMenu(null);optionsButton.current?.focus()}}
 aria-pressed={m.id === activeModel.id}
                  className={cn(
                    "min-h-10 w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between",
                    m.id === activeModel.id
                      ? "bg-icon-well text-brand-navy font-semibold"
                      : "hover:bg-[#F8FAFC] text-text-primary"
                  )}
                >
                  <span className="truncate">{m.name}</span>
                  {m.id === activeModel.id && (
                    <Check className="w-3.5 h-3.5 text-accent-ink shrink-0" weight="bold" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border-default">
            <div>
              <div className="text-[11px] font-medium text-[#475569] mb-1">
                Ratio
              </div>
              <div className="grid grid-cols-2 p-0.5 rounded-lg bg-[#F8FAFC] border border-border-default">
                {(["1:1", "4:5"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onAspectRatioChange(r)}
 aria-pressed={aspectRatio === r}
                    className={cn(
                      "min-h-10 py-1 rounded-md text-[11px] font-mono font-semibold",
                      aspectRatio === r
                        ? "bg-primary text-white"
                        : "text-[#475569]"
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[#475569] mb-1">
                Variations
              </div>
              <div className="grid grid-cols-3 p-0.5 rounded-lg bg-[#F8FAFC] border border-border-default">
                {([1, 2, 4] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onBatchCountChange(n)}
 aria-pressed={batchCount === n}
                    className={cn(
                      "min-h-10 py-1 rounded-md text-[11px] font-mono font-semibold",
                      batchCount === n
                        ? "bg-primary text-white"
                        : "text-[#475569]"
                    )}
                  >
                    {n}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div></div>
      )}

      {/* Minimal Interactive Floating Composer */}
      <div
        data-edit-composer={editingAsset&&conversationFirst?"true":undefined}
        className={cn("ui-composer-surface min-w-0 rounded-[18px] border bg-white px-3 py-3 space-y-2.5 shadow-sm sm:px-4",editingAsset&&conversationFirst?"border-accent-button ring-2 ring-accent-button/15":"border-border-strong focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15")}
      >
        {/* Active Edit Mode Strip */}
        {editingAsset && (
          <div className={cn("flex min-w-0 items-center justify-between gap-2 rounded-xl px-2.5 py-2",conversationFirst?"bg-accent-soft text-accent-ink":"border border-border-default bg-background-warm")}>
            <div className="flex items-center gap-2 min-w-0">
              <FoodArtwork
                src={`${API_BASE}${editingAsset.image_url}`}
                alt={editingAsset.item_name}
                className="size-11 shrink-0 rounded-md border border-border-default"
              />
              <div className="min-w-0"><span className="flex items-center gap-1.5 text-xs font-semibold text-accent-ink"><MagicWand className="size-4 shrink-0"/>Editing this image</span><span className="block truncate text-xs text-text-secondary">{editingAsset.item_name}</span></div>
            </div>
            <Button variant="ghost" size="sm" aria-label="Cancel edit" disabled={isGenerating} onClick={onClearEditing} className="min-h-10 shrink-0"><X className="w-3 h-3" /><span>Cancel</span></Button>
          </div>
        )}

        {/* Single Clean Input */}
        <div className={cn("flex items-end gap-2",editingAsset&&conversationFirst?"flex-wrap sm:flex-nowrap":"")}>
          <Textarea unstyled
            ref={textareaRef}
            rows={1}
            value={promptText}
            onChange={(e) => onPromptTextChange(e.target.value)}
            aria-label={editingAsset ? "Image edit" : isClarifying ? "Answer the question" : "Describe your dish"}
            onCompositionStart={() => { composing.current = true; }}
            onCompositionEnd={() => { composing.current = false; }}
            onKeyDown={(e) => {
              if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || composing.current || e.nativeEvent.keyCode === 229) return;
              e.preventDefault();
              if (!e.repeat && !isGenerating && promptText.trim()) {setOpenMenu(null);onSubmit();}
            }}
            placeholder={
              editingAsset
                ? (DEMO ? 'Try “brighter,” “more space” or “softer colors”…' : 'Describe your edit (e.g., "Brighter", "Zoom in", "Warmer")...')
                : isClarifying ? "Type your answer…" : "Describe the dish and what should be visible…"
            }
            className="min-w-0 flex-1 min-h-[40px] max-h-[110px] rounded-lg px-2 py-2 text-[13px] text-text-primary placeholder:text-text-tertiary resize-none bg-transparent"
          />

          <Button
            disabled={isGenerating || !promptText.trim()}
            loading={isGenerating}
            aria-label={editingAsset ? conversationFirst?"Apply changes":"Preview edit" : isClarifying ? "Send answer" : "Generate"}
            aria-keyshortcuts="Enter"
            onClick={()=>{setOpenMenu(null);onSubmit();}}
            className={cn("h-10 shrink-0 gap-1.5 whitespace-nowrap",editingAsset&&conversationFirst?"ml-auto bg-accent-button text-on-accent-button hover:bg-accent-ink":"")}
          >
            {!isGenerating&&<><span>{editingAsset ? conversationFirst?"Apply changes":"Preview edit" : isClarifying ? "Send" : "Generate"}</span><ArrowUp className="size-3.5" weight="bold" /></>}
          </Button>
        </div>

        {!isClarifying && <div className="flex flex-wrap items-end justify-between gap-2 pt-2 border-t border-border-divider">
          {editingAsset ? (conversationFirst?<span className="min-w-0 flex-1 text-[11px] text-text-secondary">Creates a new version · Original kept</span>:
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto p-0.5">
              {QUICK_EDITS.map(chip => (
                <Button key={chip} variant="secondary" size="sm" disabled={isGenerating} onClick={() => {onPromptTextChange(chip);textareaRef.current?.focus()}}
                  className="whitespace-nowrap border-border-default">
                  {chip}
                </Button>
              ))}
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              {!lockedContext && <div role="group" aria-label="Image type" className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-50 p-0.5">
                <button type="button" aria-pressed={dishType === "restaurant"} onClick={() => onModeSwitch("restaurant")}
                  className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold", dishType === "restaurant" ? "bg-primary text-white" : "text-slate-600 hover:text-brand-navy")}>
                  <Storefront className="h-3.5 w-3.5" aria-hidden="true" /> Fast Hack
                </button>
                <button type="button" aria-pressed={dishType === "home_cook"} onClick={() => onModeSwitch("home_cook")}
                  className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold", dishType === "home_cook" ? "bg-primary text-white" : "text-slate-600 hover:text-brand-navy")}>
                  <CookingPot className="h-3.5 w-3.5" aria-hidden="true" /> Recipe
                </button>
              </div>}
              {lockedContext && dishType === "home_cook" && <span className="text-xs font-medium text-text-secondary">Recipe photo</span>}
              {dishType === "restaurant" && (
                <div className="min-w-0 max-w-58 flex-1 basis-36 [&_input]:h-11 [&_input]:text-xs [&_ul]:bottom-full [&_ul]:top-auto [&_ul]:mt-0 [&_ul]:mb-2">
                  {lockedContext && <span className="mb-1 block text-[11px] font-medium text-text-secondary">Photo restaurant style only</span>}
                  <RestaurantAutocomplete value={restaurantLabel ? "__pending_restaurant__" : category}
                    options={[...Object.entries(config?.restaurants ?? {}).map(([id, restaurant]) =>
                      ({ id, label: restaurant.display_name.replace(/ Style$/, "") })), ...(restaurantLabel ? [{id:"__pending_restaurant__",label:restaurantLabel}] : [])]}
                    onChange={id=>{if(id!=="__pending_restaurant__")onCategoryChange(id)}} onAddRestaurant={onAddRestaurant} />
                </div>
              )}
            </div>
          )}
          <Button ref={optionsButton} variant="secondary" size="sm" aria-label="Model and studio options" onClick={() => setOpenMenu(m => m === "options" ? null : "options")}
            className="min-h-11 max-w-full gap-2 whitespace-nowrap" aria-expanded={openMenu === "options"} aria-controls={openMenu === "options"?"image-model-options":undefined} title={activeModel.name}>
            <SlidersHorizontal className="size-4 shrink-0" aria-hidden="true" />
            <span className="max-w-[13ch] truncate">{activeModel.name.replace(" (Mockup Mode)", "")}</span><span className="shrink-0 tabular-nums">{batchCount}×</span>
            <span className={cn("size-1.5 shrink-0 rounded-full", isModelReady ? "bg-accent" : "bg-accent-ink")} aria-hidden="true" />
          </Button>
        </div>}
      </div>
    </div>
  );
}
