import { FoodArtwork } from "@/components/FoodArtwork";
import { Dialog } from "@/components/ui";
import { Input } from "@/components/ui/Field";
import { studioFetch as fetch } from "@/studio/demoApi";

import { useState, useEffect } from "react";
import {
  X,
  BookmarkSimple,
  Storefront,
  CookingPot,
  CheckCircle,
} from "@/theme/AdminGlyphs";
import { API_BASE, LibraryItem, SessionAsset } from "../types";

interface SaveLibraryModalProps {
  open: boolean;
  onClose: () => void;
  asset: SessionAsset | null;
  onSaved: (item: LibraryItem) => void;
}

export default function SaveLibraryModal({
  open,
  onClose,
  asset,
  onSaved,
}: SaveLibraryModalProps) {
  const [assignmentType, setAssignmentType] = useState<
    "library" | "food_hack" | "recipe"
  >("food_hack");
  const [assignedTitle, setAssignedTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && asset) {
      setAssignmentType(
        asset.dish_type === "home_cook" ? "recipe" : "food_hack"
      );
      setAssignedTitle(asset.item_name);
      setNotes("");
      setError(null);
    }
  }, [open, asset]);

  if (!open || !asset) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!asset) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/api/library`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: asset.filename,
          image_url: asset.image_url,
          item_name: asset.item_name,
          category: asset.category,
          dish_type: asset.dish_type,
          assignment_type: assignmentType,
          assigned_title:
            assignmentType === "library"
              ? asset.item_name
              : assignedTitle.trim() || asset.item_name,
          notes: notes.trim(),
          white_edge_verified: asset.white_edge_verified,
          prompt_compiled: asset.prompt_compiled,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to save asset");
      }
      const data = await res.json();
      onSaved(data.item);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog aria-label="Save or Assign Studio Asset" onDismiss={onClose} className="w-[min(calc(100vw-2rem),28rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white p-0">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookmarkSimple
              className="w-4 h-4 text-accent-ink"
              weight="duotone"
            />
            <h2 className="text-sm font-bold text-brand-navy">
              Save or Assign Studio Asset
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close save dialog"
            className="p-1 text-[#9CA3AF] hover:text-brand-navy"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {/* Preview strip */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAF9] border border-[#E5E7EB]">
            <FoodArtwork
              src={`${API_BASE}${asset.image_url}`}
              alt={asset.item_name}
              className="w-14 h-14 rounded-lg border border-[#E5E7EB] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-brand-navy truncate">
                {asset.item_name}
              </div>
              <div className="text-[11px] font-mono text-[#4B5563] truncate">
                {asset.filename}
              </div>
            </div>
          </div>

          {/* Destination selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-brand-navy">
              Where should this asset live?
            </label>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Asset destination">
              <button
                type="button"
                aria-pressed={assignmentType === "food_hack"}
                onClick={() => setAssignmentType("food_hack")}
                className={`p-2.5 rounded-xl border text-left transition ${
                  assignmentType === "food_hack"
                    ? "border-primary bg-icon-well text-brand-navy"
                    : "border-border-default hover:border-accent-ink/60"
                }`}
              >
                <Storefront className="w-4 h-4 mb-1" weight="duotone" />
                <div className="text-xs font-bold">Food Hack</div>
              </button>

              <button
                type="button"
                aria-pressed={assignmentType === "recipe"}
                onClick={() => setAssignmentType("recipe")}
                className={`p-2.5 rounded-xl border text-left transition ${
                  assignmentType === "recipe"
                    ? "border-primary bg-icon-well text-brand-navy"
                    : "border-border-default hover:border-accent-ink/60"
                }`}
              >
                <CookingPot className="w-4 h-4 mb-1" weight="duotone" />
                <div className="text-xs font-bold">Recipe</div>
              </button>

              <button
                type="button"
                aria-pressed={assignmentType === "library"}
                onClick={() => setAssignmentType("library")}
                className={`p-2.5 rounded-xl border text-left transition ${
                  assignmentType === "library"
                    ? "border-primary bg-icon-well text-brand-navy"
                    : "border-border-default hover:border-accent-ink/60"
                }`}
              >
                <BookmarkSimple className="w-4 h-4 mb-1" weight="duotone" />
                <div className="text-xs font-bold">Library</div>
              </button>
            </div>
          </div>

          {assignmentType !== "library" && (
            <div>
              <label className="block text-xs font-semibold text-brand-navy mb-1">
                {assignmentType === "food_hack"
                  ? "Food Hack Name *"
                  : "Recipe Name *"}
              </label>
              <Input
                aria-label={assignmentType === "food_hack" ? "Food Hack Name" : "Recipe Name"}
                required
                type="text"
                value={assignedTitle}
                onChange={(e) => setAssignedTitle(e.target.value)}
                placeholder={
                  assignmentType === "food_hack"
                    ? "e.g., High-Protein Chipotle Carnitas Hack"
                    : "e.g., Pan-Seared Lemon-Herb Salmon"
                }
                className="w-full"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-brand-navy mb-1">
              Notes / Macros (optional)
            </label>
            <Input
              aria-label="Notes / Macros (optional)"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., 520 kcal · 48g protein · Approved for launch"
              className="w-full"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-[#E5E7EB] text-[#4B5563]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-primary hover:bg-primary-pressed text-white inline-flex items-center gap-1.5"
            >
              <CheckCircle className="w-3.5 h-3.5 text-accent-ink" weight="fill" />
              <span>{saving ? "Saving..." : "Save Asset"}</span>
            </button>
          </div>
        </form>
    </Dialog>
  );
}
