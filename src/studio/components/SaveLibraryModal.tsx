import { studioFetch as fetch } from "@/studio/demoApi";

import { useState, useEffect } from "react";
import {
  X,
  BookmarkSimple,
  Storefront,
  CookingPot,
  CheckCircle,
} from "@phosphor-icons/react";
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
    <div
      className="fixed inset-0 z-50 bg-gray-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-[#E5E7EB] studio-composer-shadow w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookmarkSimple
              className="w-4 h-4 text-accent-ink"
              weight="duotone"
            />
            <h2 className="text-sm font-bold text-[#111827]">
              Save or Assign Studio Asset
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#9CA3AF] hover:text-[#111827]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {/* Preview strip */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAF9] border border-[#E5E7EB]">
            <img
              src={`${API_BASE}${asset.image_url}`}
              alt={asset.item_name}
              className="w-14 h-14 rounded-lg border border-[#E5E7EB] bg-white object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#111827] truncate">
                {asset.item_name}
              </div>
              <div className="text-[11px] font-mono text-[#4B5563] truncate">
                {asset.filename}
              </div>
            </div>
          </div>

          {/* Destination selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#111827]">
              Where should this asset live?
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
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
              <label className="block text-xs font-semibold text-[#111827] mb-1">
                {assignmentType === "food_hack"
                  ? "Food Hack Name *"
                  : "Recipe Name *"}
              </label>
              <input
                required
                type="text"
                value={assignedTitle}
                onChange={(e) => setAssignedTitle(e.target.value)}
                placeholder={
                  assignmentType === "food_hack"
                    ? "e.g., High-Protein Chipotle Carnitas Hack"
                    : "e.g., Pan-Seared Lemon-Herb Salmon"
                }
                className="w-full h-10 px-3 rounded-xl border border-[#E5E7EB] text-xs focus:outline-none focus:border-[#003835]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">
              Notes / Macros (optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., 520 kcal · 48g protein · Approved for launch"
              className="w-full h-9 px-3 rounded-xl border border-[#E5E7EB] text-xs focus:outline-none focus:border-[#003835]"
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
      </div>
    </div>
  );
}
