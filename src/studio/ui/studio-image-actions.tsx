import { BookmarkSimple, DownloadSimple, MagicWand } from "@phosphor-icons/react";

export interface StudioImageActionTarget {
  imageUrl: string;
  filename?: string;
}

export function StudioImageActions({
  image, onUse, onEdit, onSave, disabled, dark = false, editing = false,
}: {
  image: StudioImageActionTarget;
  onUse: () => void;
  onEdit: () => void;
  onSave: () => void;
  disabled?: boolean;
  dark?: boolean;
  editing?: boolean;
}) {
  const control = dark
    ? "border-white/20 bg-white/[0.08] text-white hover:bg-white/15"
    : "border-slate-200 bg-white text-brand-navy hover:border-primary";
  const base = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C25309] disabled:opacity-40";
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Selected image actions">
      <button type="button" onClick={onUse} disabled={disabled}
        className={`${base} border-transparent bg-primary px-3.5 text-on-primary hover:bg-primary-hover`}>
        Use image
      </button>
      {!editing && <button type="button" onClick={onEdit} disabled={disabled}
        className={`${base} ${control} px-3`}>
        <MagicWand className="h-4 w-4" aria-hidden="true" /> Edit image
      </button>}
      <button type="button" onClick={onSave} disabled={disabled} aria-label="Save image to library" title="Save image to library"
        className={`${base} ${control} min-w-10`}>
        <BookmarkSimple className="h-4 w-4" aria-hidden="true" />
      </button>
      {!disabled && <a href={image.imageUrl} download={image.filename || true} aria-label="Download image" title="Download image"
        className={`${base} ${control} min-w-10`}>
        <DownloadSimple className="h-4 w-4" aria-hidden="true" />
      </a>}
    </div>
  );
}
