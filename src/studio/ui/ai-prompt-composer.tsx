import { RestaurantAutocomplete } from "@/studio/components/RestaurantAutocomplete";

import { useState, useRef, useEffect } from "react";
import {
  Sparkle,
  Storefront,
  CookingPot,
  Check,
  Key,
  SlidersHorizontal,
  ArrowUp,
  X,
  MagicWand,
} from "@phosphor-icons/react";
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
  aspectRatio,
  onAspectRatioChange,
  batchCount,
  firstBatch,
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

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 110)}px`;
  }, [promptText]);

  useEffect(() => {
    if (editingAsset || isClarifying) textareaRef.current?.focus();
    if (isClarifying) setOpenMenu(null);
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
    <div ref={containerRef} className="w-full relative">
      {/* Options Popover */}
      {openMenu === "options" && !isClarifying && (
        <div className="absolute bottom-full mb-3 right-0 w-72 bg-white rounded-2xl border border-border-default studio-composer-shadow p-4 space-y-3.5 z-30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-text-primary">
              Studio Options
            </span>
            <button
              type="button"
              onClick={() => setOpenMenu(null)}
              className="text-text-tertiary hover:text-text-primary"
            >
              <X className="w-4 h-4" />
            </button>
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
                  onClick={() => onSelectModel(m.id)}
                  className={cn(
                    "w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between",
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
                    className={cn(
                      "py-1 rounded-md text-[11px] font-mono font-semibold",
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
                    disabled={firstBatch && n !== 4}
                    onClick={() => onBatchCountChange(n)}
                    className={cn(
                      "py-1 rounded-md text-[11px] font-mono font-semibold",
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
        </div>
      )}

      {/* Minimal Interactive Floating Composer */}
      <div
        className={cn(
          "bg-white/95 backdrop-blur-xl rounded-[24px] border px-4 py-3 space-y-2 transition-all duration-200",
          editingAsset
            ? "border-accent-ink ring-2 ring-accent-ink/15"
            : "border-border-default ring-1 ring-black/[0.04] hover:border-primary/30 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/10"
        )}
        style={{
          boxShadow: editingAsset
            ? "0 6px 20px rgba(249, 115, 22, 0.12), 0 24px 52px -12px rgba(15, 41, 74, 0.18)"
            : "0 4px 16px rgba(15, 23, 42, 0.05), 0 22px 48px -12px rgba(15, 41, 74, 0.14)",
        }}
      >
        {/* Active Edit Mode Strip */}
        {editingAsset && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 -mx-1 rounded-xl bg-accent-soft border border-accent-ink/25">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={`${API_BASE}${editingAsset.image_url}`}
                alt={editingAsset.item_name}
                className="w-6 h-6 rounded-md border border-accent-ink/30 object-contain bg-white shrink-0"
              />
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-navy truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse shrink-0" />
                <MagicWand className="w-3.5 h-3.5 text-accent-ink shrink-0" weight="fill" />
                <span>Editing: {editingAsset.item_name}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={onClearEditing}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-white border border-border-default text-[#475569] hover:text-text-primary hover:border-primary shrink-0 transition"
            >
              <X className="w-3 h-3" />
              <span>Exit</span>
            </button>
          </div>
        )}

        {/* Single Clean Input */}
        <div className="flex items-end gap-2">
          <textarea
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
              if (!e.repeat && !isGenerating && promptText.trim()) onSubmit();
            }}
            placeholder={
              editingAsset
                ? (DEMO ? 'Try “brighter,” “more space” or “softer colors”…' : 'Describe your edit (e.g., "Brighter", "Zoom in", "Warmer")...')
                : isClarifying ? "Type your answer…" : "Describe the dish and what should be visible…"
            }
            className="flex-1 min-h-[38px] max-h-[110px] py-2 px-1 text-sm text-text-primary placeholder:text-text-tertiary resize-none focus:outline-none bg-transparent"
          />

          <button
            type="button"
            disabled={isGenerating || !promptText.trim()}
            aria-label={editingAsset ? "Preview edit" : isClarifying ? "Send answer" : "Generate"}
            aria-keyshortcuts="Enter"
            onClick={onSubmit}
            className={cn(
              "h-10 px-3.5 rounded-full text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-95 shrink-0 disabled:opacity-35",
              "bg-primary hover:bg-primary-hover"
            )}
          >
            {isGenerating ? (
              <Sparkle className="w-4 h-4 animate-spin" weight="fill" />
            ) : (
              <>
                <span>{editingAsset ? "Preview edit" : isClarifying ? "Send" : "Generate"}</span>
                <ArrowUp className="w-3.5 h-3.5" weight="bold" />
              </>
            )}
          </button>
        </div>

        {!isClarifying && <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-divider">
          {editingAsset ? (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {QUICK_EDITS.map(chip => (
                <button key={chip} type="button" onClick={() => onPromptTextChange(chip)}
                  className="rounded-full bg-[#F8FAFC] px-2.5 py-1 text-[11px] font-medium text-[#475569] hover:bg-accent-soft whitespace-nowrap">
                  {chip}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <div role="group" aria-label="Image type" className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-50 p-0.5">
                <button type="button" aria-pressed={dishType === "restaurant"} onClick={() => onModeSwitch("restaurant")}
                  className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold", dishType === "restaurant" ? "bg-primary text-white" : "text-slate-600 hover:text-brand-navy")}>
                  <Storefront className="h-3.5 w-3.5" aria-hidden="true" /> Fast Hack
                </button>
                <button type="button" aria-pressed={dishType === "home_cook"} onClick={() => onModeSwitch("home_cook")}
                  className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold", dishType === "home_cook" ? "bg-primary text-white" : "text-slate-600 hover:text-brand-navy")}>
                  <CookingPot className="h-3.5 w-3.5" aria-hidden="true" /> Recipe
                </button>
              </div>
              {dishType === "restaurant" && (
                <div className="min-w-36 max-w-58 flex-1 [&_input]:h-8 [&_input]:text-xs [&_ul]:bottom-full [&_ul]:top-auto [&_ul]:mt-0 [&_ul]:mb-2">
                  <RestaurantAutocomplete value={category}
                    options={Object.entries(config?.restaurants ?? {}).map(([id, restaurant]) =>
                      ({ id, label: restaurant.display_name.replace(/ Style$/, "") }))}
                    onChange={onCategoryChange} />
                </div>
              )}
            </div>
          )}
          <button type="button" onClick={() => setOpenMenu(m => m === "options" ? null : "options")}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-2 text-slate-600 hover:bg-[#F8FAFC]"
            aria-label="Model and studio options" title="Model and studio options" aria-expanded={openMenu === "options"}>
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span className={cn("h-1.5 w-1.5 rounded-full", isModelReady ? "bg-accent" : "bg-amber-400")} aria-hidden="true" />
          </button>
        </div>}
      </div>
    </div>
  );
}
