import { foodArtworkClass } from "@/components/foodArtworkPolicy";
import { FoodArtwork } from "@/components/FoodArtwork";
import { Select, Textarea } from "@/components/ui/Field";
import { StudioImageActions } from "./studio-image-actions";

import { useState, useEffect, useRef, useId, useCallback } from "react";

export type FeedbackVote = "up" | "down" | null;

export interface AiSampleMedia {
  id: string;
  imageUrl: string;
  alt: string;
  caption?: string;
  metadata?: string;
  filename?: string;
}

export interface AiResponseStreamProps {
  userPrompt?: string;
  thinkingLabel?: string;
  thinkingText?: string;
  thinkingDurationMs?: number;
  defaultThinkingOpen?: boolean;
  introText?: string;
  outroText?: string;
  media?: AiSampleMedia[];
  streamIntervalMs?: number;
  autoPlay?: boolean;
  onVote?: (vote: FeedbackVote, reason?: string) => void;
  onCopy?: (fullText: string) => void;
  onShare?: () => void;
  onRegenerate?: () => void;
  showActions?: boolean;
  onSelectMedia?: (id: string) => void;
  onUseMedia?: (id: string) => void;
  onEditMedia?: (id: string) => void;
  onSaveMedia?: (id: string) => void;
  selectedMediaId?: string;
  activeSelection?: AiSampleMedia;
  inlineEdit?: { submit: (instruction: string) => void; revert?: () => void; pending?: string; error?: string | null; demo?: boolean; history: { id: string; instruction: string; status: "pending" | "done" | "failed"; imageUrl?: string; error?: string }[] };
  focusedMedia?: AiSampleMedia;
  collapseGallery?: boolean;
  onChangeSelection?: () => void;
  batches?: { id: string; label: string; media: AiSampleMedia[] }[];
  batchId?: string;
  selectDisabled?: boolean;
  className?: string;
}

const DEFAULT_THINKING = `Breaking down the spatial brief: the user wants a minimalist glass pavilion immersed in nature during twilight.

1. Lighting & atmosphere: Balance cool blue-hour ambient sky tones against warm 2700K interior timber reflections so the glass reads as transparent rather than mirror-opaque.
2. Structural rhythm: Use a cantilevered dark concrete roof plane supported by slender recessed mullions to preserve uninterrupted sightlines toward the water basin.
3. Camera framing: Compose three complementary angles — a wide exterior elevation across the reflecting pool, an interior lounge view looking outward, and a close material transition between board-formed concrete, natural stone, and glazing.
4. Verification: Ensure consistent material palette and twilight exposure across all three generated perspectives.`;

const DEFAULT_MEDIA: AiSampleMedia[] = [
  {
    id: "img-1",
    imageUrl:
      "https://cdn.21st.dev/assets/mirror/89/89ae9d6a1b963aab297470ea90ec199c9c9d15ef659cb8d62bdc16cd8e2bea54.jpg",
    alt: "Minimalist glass and concrete pavilion exterior at twilight",
    caption: "Exterior facade & reflection pool",
  },
  {
    id: "img-2",
    imageUrl:
      "https://cdn.21st.dev/assets/mirror/33/3305fe3b3e365d9680e736745d5c62b5c57a97322a631dc616de0a186dfd4849.jpg",
    alt: "Warm minimalist living interior with timber ceiling and glass walls",
    caption: "Interior living lounge",
  },
  {
    id: "img-3",
    imageUrl:
      "https://cdn.21st.dev/assets/mirror/a8/a813be13bfe462dbe2a9d69ccc858bfb48b912fbb90a7e8b054e307220606587.jpg",
    alt: "Architectural concrete and stone courtyard detail in soft natural light",
    caption: "Courtyard material detail",
  },
];

const DEFAULT_INTRO =
  "Here are three connected perspectives of the minimalist glass pavilion concept — covering the twilight exterior facade, the warm timber interior lounge, and the stone courtyard transition.";

const DEFAULT_OUTRO =
  "Click any frame to inspect it in full screen, or let me know if you want to adjust the lighting or materials.";

const DISLIKE_REASONS = ["Inaccurate", "Visual style", "Too verbose"];

const AssistantMark = () => (
  <svg viewBox="0 0 20 20" fill="none" className="h-3.5 w-3.5" aria-hidden="true">
    <path
      d="M10 2.75 11.65 8.35 17.25 10l-5.6 1.65L10 17.25l-1.65-5.6L2.75 10l5.6-1.65L10 2.75Z"
      fill="currentColor"
    />
  </svg>
);

const ChevronDownGlyph = ({ open }: { open: boolean }) => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    aria-hidden="true"
    className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
      open ? "rotate-180" : ""
    }`}
  >
    <path
      d="M4.25 6.25 8 10l3.75-3.75"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CopyGlyph = () => (
  <svg viewBox="0 0 18 18" fill="none" className="h-[15px] w-[15px]" aria-hidden="true">
    <rect x="6" y="6" width="8.5" height="8.5" rx="2" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M4.25 11.75H4A1.75 1.75 0 0 1 2.25 10V4A1.75 1.75 0 0 1 4 2.25h6A1.75 1.75 0 0 1 11.75 4v.25"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const CheckGlyph = () => (
  <svg viewBox="0 0 18 18" fill="none" className="h-[15px] w-[15px]" aria-hidden="true">
    <path
      d="M3.75 9.3l3.3 3.3 7.2-7.2"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ThumbUpGlyph = ({ active = false }: { active?: boolean }) => (
  <svg viewBox="0 0 18 18" fill="none" className="h-[15px] w-[15px]" aria-hidden="true">
    <path
      d="M5.5 8.25v6.5H3.4a1.15 1.15 0 0 1-1.15-1.15V9.4A1.15 1.15 0 0 1 3.4 8.25h2.1Zm0 0 2.65-5.1a1.25 1.25 0 0 1 2.28.72V6.75h3.55a1.5 1.5 0 0 1 1.47 1.8l-.92 4.75a1.5 1.5 0 0 1-1.47 1.2H5.5"
      fill={active ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ThumbDownGlyph = ({ active = false }: { active?: boolean }) => (
  <svg viewBox="0 0 18 18" fill="none" className="h-[15px] w-[15px]" aria-hidden="true">
    <path
      d="M12.5 9.75v-6.5h2.1c.64 0 1.15.51 1.15 1.15v4.2c0 .64-.51 1.15-1.15 1.15h-2.1Zm0 0-2.65 5.1a1.25 1.25 0 0 1-2.28-.72v-2.88H4.02a1.5 1.5 0 0 1-1.47-1.8l.92-4.75a1.5 1.5 0 0 1 1.47-1.2H12.5"
      fill={active ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ShareGlyph = () => (
  <svg viewBox="0 0 18 18" fill="none" className="h-[15px] w-[15px]" aria-hidden="true">
    <path
      d="M9 2.75v8.25M9 2.75 5.75 6M9 2.75 12.25 6"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M3.5 10.75v3A1.75 1.75 0 0 0 5.25 15.5h7.5a1.75 1.75 0 0 0 1.75-1.75v-3"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const RegenerateGlyph = () => (
  <svg viewBox="0 0 18 18" fill="none" className="h-[15px] w-[15px]" aria-hidden="true">
    <path
      d="M14.5 8.75A5.5 5.5 0 1 1 12.9 4.8l1.65 1.45M14.5 3.25v3h-3"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ChevronLeftGlyph = () => (
  <svg viewBox="0 0 20 20" fill="none" className="h-[18px] w-[18px]" aria-hidden="true">
    <path
      d="M12.25 4.75 7 10l5.25 5.25"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ChevronRightGlyph = () => (
  <svg viewBox="0 0 20 20" fill="none" className="h-[18px] w-[18px]" aria-hidden="true">
    <path
      d="M7.75 4.75 13 10l-5.25 5.25"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CloseGlyph = () => (
  <svg viewBox="0 0 18 18" fill="none" className="h-4 w-4" aria-hidden="true">
    <path
      d="M4.5 4.5l9 9m0-9-9 9"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
    />
  </svg>
);

interface SplitMediaTileProps {
  item: AiSampleMedia;
  index: number;
  revealAllowed: boolean;
  uid: string;
  onOpen: (index: number) => void;
  onSelect?: (id: string) => void;
  selected?: boolean;
  className?: string;
}

function SplitMediaTile({
  item,
  index,
  revealAllowed,
  uid,
  onOpen,
  onSelect,
  selected,
  className = "",
}: SplitMediaTileProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const photoRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    // An already-cached photo may fire onLoad before this effect runs.
    const photo = photoRef.current;
    setImgLoaded(Boolean(photo?.complete && photo.naturalWidth));
    setImgError(Boolean(photo?.complete && !photo.naturalWidth));
  }, [item.imageUrl]);

  const isVisible = revealAllowed && (imgLoaded || imgError);

  return (
    <div className={`relative h-full w-full ${className}`}>
    <button
      type="button"
      onClick={() => onOpen(index)}
      disabled={!isVisible || imgError}
      aria-pressed={selected}
      aria-label={`Expand image ${index + 1}: ${item.alt}`}
      className={`group relative h-full w-full cursor-pointer overflow-hidden bg-[#F7F7F7] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)] focus-visible:ring-inset disabled:cursor-wait ${selected ? "ring-2 ring-inset ring-accent-ink" : ""} ${className}`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-10 transition-opacity duration-500 ${
          isVisible ? "opacity-0" : "opacity-100"
        }`}
        style={{ backgroundColor: "var(--ai-skeleton-bg)" }}
      >
        <div
          className={`min-ai-shimmer-${uid} absolute inset-0`}
          style={{ background: "var(--ai-skeleton-shimmer)" }}
        />
      </div>

      {!imgError ? (
        <img
          ref={photoRef}
          src={item.imageUrl}
          alt={item.alt}
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgError(true)}
          className={foodArtworkClass(item.imageUrl,`h-full w-full transition-opacity duration-700 ${isVisible ? "opacity-100" : "opacity-0"}`)}
        />
      ) : (
        <div
          role="img"
          aria-label={item.alt}
          className={`h-full w-full transition-opacity duration-500 ${
            isVisible ? "opacity-100" : "opacity-0"
          }`}
          style={{
            background:
              "radial-gradient(circle at 30% 25%, var(--color-primary-soft) 0%, transparent 55%), radial-gradient(circle at 75% 75%, var(--color-accent-soft) 0%, transparent 58%), linear-gradient(135deg, #18181B 0%, #27272A 100%)",
          }}
        />
      )}
    </button>
    {onSelect && isVisible && !imgError && <button type="button" aria-label={`Select image ${index + 1}: ${item.alt}`} onClick={() => onSelect(item.id)} className="absolute bottom-2 right-2 z-20 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-brand-navy shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">Select</button>}
    </div>
  );
}

export function AiResponseStream({
  userPrompt = "Design a minimalist glass pavilion surrounded by nature at twilight.",
  thinkingLabel = "Thinking",
  thinkingText = DEFAULT_THINKING,
  thinkingDurationMs = 1800,
  defaultThinkingOpen = false,
  introText = DEFAULT_INTRO,
  outroText = DEFAULT_OUTRO,
  media = DEFAULT_MEDIA,
  streamIntervalMs = 14,
  autoPlay = true,
  onVote,
  onCopy,
  onShare,
  onRegenerate,
  showActions = true,
  onSelectMedia,
  onUseMedia,
  onEditMedia,
  onSaveMedia,
  selectedMediaId,
  activeSelection,
  inlineEdit,
  focusedMedia,
  collapseGallery,
  onChangeSelection,
  batches,
  batchId,
  selectDisabled,
  className = "",
}: AiResponseStreamProps) {
  const uid = useId().replace(/:/g, "");
  const items = media.slice(0, 4);
  const hasThinking = Boolean(thinkingText && thinkingText.trim().length > 0);

  const [phase, setPhase] = useState<
    "thinking" | "intro" | "media" | "outro" | "done"
  >(autoPlay && hasThinking ? "thinking" : autoPlay ? "intro" : "done");

  const [thinkingOpen, setThinkingOpen] = useState<boolean>(defaultThinkingOpen);
  const [thinkingChars, setThinkingChars] = useState<number>(
    autoPlay ? 0 : thinkingText.length
  );
  const [elapsedMs, setElapsedMs] = useState<number>(
    autoPlay ? 0 : thinkingDurationMs
  );

  const [introChars, setIntroChars] = useState<number>(autoPlay ? 0 : introText.length);
  const [outroChars, setOutroChars] = useState<number>(autoPlay ? 0 : outroText.length);
  const [revealCount, setRevealCount] = useState<number>(autoPlay ? 0 : items.length);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [modalBatch, setModalBatch] = useState<string | undefined>(batchId);
  const [confirmed, setConfirmed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState("");
  const editComposer = useRef<HTMLTextAreaElement>(null);
  const editLog = useRef<HTMLDivElement>(null);
  const modalItems = confirmed && activeSelection ? [activeSelection] : batches?.find(batch => batch.id === modalBatch)?.media ?? items;
  const focusedPreviewControl = useRef<HTMLButtonElement>(null);
  const gallery = useRef<HTMLDivElement>(null);
  const restoreGalleryFocus = useRef(false);

  useEffect(() => {
    if (!focusedMedia && restoreGalleryFocus.current) {
      restoreGalleryFocus.current = false;
      gallery.current?.querySelector<HTMLButtonElement>("button:not([disabled])")?.focus();
    }
  }, [focusedMedia]);
  const lastFocus = useRef<HTMLElement | null>(null);
  const closeControl = useRef<HTMLButtonElement>(null);
  const activatePhoto = useCallback((photo?: AiSampleMedia) => {
    if (photo && !selectDisabled) onSelectMedia?.(photo.id);
  }, [onSelectMedia, selectDisabled]);
  function openImage(index: number) {
    if (selectDisabled) return;
    lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!onSelectMedia) activatePhoto(items[index]);
    setConfirmed(false);
    setEditing(false);
    setEditText("");
    setModalBatch(batchId);
    setLightboxIndex(index);
  }
  function openFocusedImage() {
    if (!focusedMedia || selectDisabled) return;
    lastFocus.current = focusedPreviewControl.current;
    setConfirmed(true);
    setEditing(false);
    setEditText("");
    setModalBatch(batchId);
    setLightboxIndex(0);
  }
  function closeLightbox(restoreFocus = true) {
    setLightboxIndex(null);
    if (restoreFocus) (focusedPreviewControl.current ?? lastFocus.current)?.focus();
  }
  const isLightboxOpen = lightboxIndex !== null;
  useEffect(() => {
    if (isLightboxOpen) closeControl.current?.focus();
  }, [isLightboxOpen]);
  useEffect(() => {
    if (editing && !selectDisabled) editComposer.current?.focus();
  }, [editing, selectDisabled]);
  useEffect(() => {
    if (editing && editLog.current) editLog.current.scrollTop = editLog.current.scrollHeight;
  }, [editing, inlineEdit?.history.length, inlineEdit?.pending, inlineEdit?.error]);

  function submitInlineEdit() {
    const instruction = editText.trim();
    if (instruction && !selectDisabled) {
      inlineEdit?.submit(instruction);
      setEditText("");
    }
  }

  const [vote, setVote] = useState<FeedbackVote>(null);
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [shared, setShared] = useState<boolean>(false);
  const [replayCount, setReplayCount] = useState<number>(0);

  const reducedMotionRef = useRef<boolean>(false);
  const thinkingScrollRef = useRef<HTMLDivElement>(null);
  const userScrolledThinkingRef = useRef<boolean>(false);
  const modalSwipeStartXRef = useRef<number | null>(null);

  useEffect(() => {
    reducedMotionRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useEffect(() => {
    if (phase !== "thinking" || !thinkingOpen || userScrolledThinkingRef.current) return;
    const el = thinkingScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [phase, thinkingChars, thinkingOpen]);

  useEffect(() => {
    if ((!autoPlay && replayCount === 0) || reducedMotionRef.current) {
      setThinkingChars(thinkingText.length);
      setElapsedMs(thinkingDurationMs);
      setIntroChars(introText.length);
      setOutroChars(outroText.length);
      setRevealCount(items.length);
      setPhase("done");
      return;
    }

    userScrolledThinkingRef.current = false;
    setThinkingChars(0);
    setElapsedMs(0);
    setIntroChars(0);
    setOutroChars(0);
    setRevealCount(0);

    let streamIntervalId: number | null = null;
    let thinkingTimerId: number | null = null;
    const timers: number[] = [];

    const beginMainResponse = () => {
      setPhase("intro");
      let cursor = 0;

      streamIntervalId = window.setInterval(() => {
        cursor = Math.min(introText.length, cursor + 3);
        setIntroChars(cursor);

        if (cursor >= introText.length) {
          if (streamIntervalId) window.clearInterval(streamIntervalId);
          setPhase("media");

          const count = Math.max(1, items.length);
          for (let idx = 0; idx < count; idx++) {
            const tImg = window.setTimeout(() => {
              setRevealCount(idx + 1);
            }, 320 + idx * 180);
            timers.push(tImg);
          }

          const totalMediaDelay = 320 + count * 180 + 160;
          const finishMedia = window.setTimeout(() => {
            if (!outroText) {
              setPhase("done");
              return;
            }

            setPhase("outro");
            let outroCursor = 0;
            streamIntervalId = window.setInterval(() => {
              outroCursor = Math.min(outroText.length, outroCursor + 3);
              setOutroChars(outroCursor);

              if (outroCursor >= outroText.length) {
                if (streamIntervalId) window.clearInterval(streamIntervalId);
                setPhase("done");
              }
            }, streamIntervalMs);
          }, totalMediaDelay);

          timers.push(finishMedia);
        }
      }, streamIntervalMs);
    };

    if (hasThinking && thinkingDurationMs > 0) {
      setPhase("thinking");
      const startedAt = performance.now();

      thinkingTimerId = window.setInterval(() => {
        const elapsed = performance.now() - startedAt;
        const clamped = Math.min(thinkingDurationMs, elapsed);
        setElapsedMs(clamped);

        const progress = Math.min(1, elapsed / (thinkingDurationMs * 0.92));
        setThinkingChars(Math.floor(thinkingText.length * progress));

        if (elapsed >= thinkingDurationMs) {
          if (thinkingTimerId) window.clearInterval(thinkingTimerId);
          setThinkingChars(thinkingText.length);
          setElapsedMs(thinkingDurationMs);
          beginMainResponse();
        }
      }, 45);
    } else {
      const quickStart = window.setTimeout(beginMainResponse, 200);
      timers.push(quickStart);
    }

    return () => {
      if (streamIntervalId) window.clearInterval(streamIntervalId);
      if (thinkingTimerId) window.clearInterval(thinkingTimerId);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [
    autoPlay,
    hasThinking,
    introText,
    items.length,
    outroText,
    replayCount,
    streamIntervalMs,
    thinkingDurationMs,
    thinkingText,
  ]);

  const stepLightbox = useCallback(
    (delta: number) => {
      if (lightboxIndex === null || confirmed || modalItems.length === 0) return;
      const index = (lightboxIndex + delta + modalItems.length) % modalItems.length;
      setLightboxIndex(index);
    },
    [modalItems, lightboxIndex, confirmed]
  );

  useEffect(() => {
    if (lightboxIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.matches("select, textarea, input") && e.key.startsWith("Arrow")) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); setLightboxIndex(null); (focusedPreviewControl.current ?? lastFocus.current)?.focus(); }
      else if (e.key === "ArrowRight") stepLightbox(1);
      else if (e.key === "ArrowLeft") stepLightbox(-1);
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [lightboxIndex, stepLightbox]);

  const handleCopy = useCallback(async () => {
    const text = [introText, outroText].filter(Boolean).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
    } catch {}
    setCopied(true);
    onCopy?.(text);
    window.setTimeout(() => setCopied(false), 1800);
  }, [introText, outroText, onCopy]);

  const handleVote = (target: "up" | "down") => {
    const next: FeedbackVote = vote === target ? null : target;
    setVote(next);
    if (next !== "down") setSelectedReason(null);
    onVote?.(next);
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: items[0]?.alt ?? "AI Response", text: introText });
      } else {
        await navigator.clipboard.writeText(window.location.href);
      }
    } catch {}
    setShared(true);
    onShare?.();
    window.setTimeout(() => setShared(false), 1800);
  };

  const handleRegenerate = () => {
    setVote(null);
    setSelectedReason(null);
    setCopied(false);
    setShared(false);
    setLightboxIndex(null);
    setThinkingOpen(defaultThinkingOpen);
    setReplayCount((n) => n + 1);
    onRegenerate?.();
  };

  const showMediaGrid =
    items.length > 0 && (phase === "media" || phase === "outro" || phase === "done");
  const activeModalItem = lightboxIndex !== null ? modalItems[lightboxIndex] : null;

  const isThinkingPhase = phase === "thinking";
  const formattedLiveSeconds = (elapsedMs / 1000).toFixed(1);
  const formattedFinalSeconds = Math.max(1, Math.round(elapsedMs / 1000));

  return (
    <div className={`min-ai-${uid} w-full max-w-[660px] antialiased ${className}`}>
      <style>{`
        .min-ai-${uid} {
          --ai-text: var(--color-text-primary);
          --ai-text-2: var(--color-text-primary);
          --ai-text-3: var(--color-text-tertiary);
          --ai-prompt-bg: var(--color-background-warm);
          --ai-prompt-border: var(--color-border-default);
          --ai-thinking-bg: var(--color-surface-white);
          --ai-skeleton-bg: var(--color-background-warm);
          --ai-skeleton-shimmer: linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.72) 50%, transparent 100%);
          --ai-grid-gap-bg: var(--color-surface-card);
          --ai-hover: var(--color-background-warm);
          --ai-border: var(--color-border-default);
          --ai-avatar-bg: var(--color-primary);
          --ai-avatar-fg: var(--color-on-primary);
          --ai-accent: var(--color-accent-ink);
          --ai-positive: var(--color-positive-ink);
          --ai-positive-bg: var(--color-positive);
          --ai-negative: var(--color-error-red);
          --ai-negative-bg: rgba(220, 38, 38, 0.10);
          --ai-scroll-thumb: rgba(9, 9, 11, 0.18);
        }

        .min-ai-scroll-${uid} {
          scrollbar-width: thin;
          scrollbar-color: var(--ai-scroll-thumb) transparent;
        }
        .min-ai-scroll-${uid}::-webkit-scrollbar {
          width: 5px;
        }
        .min-ai-scroll-${uid}::-webkit-scrollbar-track {
          background: transparent;
        }
        .min-ai-scroll-${uid}::-webkit-scrollbar-thumb {
          background-color: var(--ai-scroll-thumb);
          border-radius: 9999px;
        }

        @keyframes min-ai-shimmer-${uid} {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }

        @keyframes min-ai-text-sweep-${uid} {
          0% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }

        @keyframes min-ai-caret-${uid} {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.2; }
        }

        @keyframes min-ai-modal-fade-${uid} {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes min-ai-modal-scale-${uid} {
          from { opacity: 0; transform: scale(0.97); }
          to { opacity: 1; transform: scale(1); }
        }

        .min-ai-shimmer-${uid} {
          animation: min-ai-shimmer-${uid} 1.3s cubic-bezier(0.16, 1, 0.3, 1) infinite;
        }

        .min-ai-thinking-label-${uid} {
          background: linear-gradient(
            90deg,
            var(--ai-text-3) 0%,
            var(--ai-text-3) 35%,
            var(--ai-text) 50%,
            var(--ai-text-3) 65%,
            var(--ai-text-3) 100%
          );
          background-size: 240% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: min-ai-text-sweep-${uid} 1.45s linear infinite;
        }

        .min-ai-caret-${uid} {
          animation: min-ai-caret-${uid} 750ms ease-in-out infinite;
        }

        .min-ai-modal-backdrop-${uid} {
          animation: min-ai-modal-fade-${uid} 200ms cubic-bezier(0.16, 1, 0.3, 1);
        }

        .min-ai-modal-frame-${uid} {
          animation: min-ai-modal-scale-${uid} 240ms cubic-bezier(0.16, 1, 0.3, 1);
        }

        @media (prefers-reduced-motion: reduce) {
          .min-ai-shimmer-${uid},
          .min-ai-thinking-label-${uid},
          .min-ai-caret-${uid},
          .min-ai-modal-backdrop-${uid},
          .min-ai-modal-frame-${uid} {
            animation: none !important;
          }
          .min-ai-thinking-label-${uid} {
            background: none;
            color: var(--ai-text-3);
          }
        }
      `}</style>

      {/* User Prompt Pill */}
      {userPrompt && (
        <div className="mb-5 flex justify-end">
          <p className="max-w-[82%] rounded-2xl border border-[var(--ai-prompt-border)] bg-[var(--ai-prompt-bg)] px-4 py-2.5 text-[14px] leading-relaxed font-medium text-[var(--ai-text)]">
            {userPrompt}
          </p>
        </div>
      )}

      {/* Assistant Stream Row */}
      <div className="flex items-start gap-3.5" aria-live="polite">
        <div
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
          style={{
            backgroundColor: "var(--ai-avatar-bg)",
            color: "var(--ai-avatar-fg)",
          }}
        >
          <AssistantMark />
        </div>

        <div className="min-w-0 flex-1">
          {/* Interactive Collapsible Reasoning Block */}
          {hasThinking && (
            <div className={isThinkingPhase ? "" : "mb-3"}>
              <button
                type="button"
                aria-expanded={thinkingOpen}
                aria-controls={`thinking-panel-${uid}`}
                onClick={() => setThinkingOpen((open) => !open)}
                className="-ml-2 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-[var(--ai-text-3)] transition hover:bg-[var(--ai-hover)] hover:text-[var(--ai-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ai-accent)]"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {isThinkingPhase ? (
                  <>
                    <span
                      className={`min-ai-thinking-label-${uid} tracking-[-0.01em]`}
                    >
                      {thinkingLabel}
                    </span>
                    <span className="font-mono text-[11.5px] text-[var(--ai-text-3)]">
                      {formattedLiveSeconds}s
                    </span>
                  </>
                ) : (
                  <span className="tracking-[-0.01em]">
                    Thought for {formattedFinalSeconds}s
                  </span>
                )}
                <ChevronDownGlyph open={thinkingOpen} />
              </button>

              <div
                id={`thinking-panel-${uid}`}
                className="grid transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{
                  gridTemplateRows: thinkingOpen ? "1fr" : "0fr",
                  opacity: thinkingOpen ? 1 : 0,
                  marginTop: thinkingOpen ? "6px" : "0px",
                }}
              >
                <div className="overflow-hidden">
                  <div
                    ref={thinkingScrollRef}
                    onScroll={(e) => {
                      const el = e.currentTarget;
                      const nearBottom =
                        el.scrollHeight - el.scrollTop - el.clientHeight < 18;
                      userScrolledThinkingRef.current = !nearBottom;
                    }}
                    className={`min-ai-scroll-${uid} max-h-[156px] overflow-y-auto overscroll-contain rounded-xl border border-[var(--ai-border)] bg-[var(--ai-thinking-bg)] px-3.5 py-2.5`}
                  >
                    <p className="whitespace-pre-line text-[13px] leading-[1.65] text-[var(--ai-text-3)]">
                      {thinkingText.slice(0, thinkingChars)}
                      {isThinkingPhase && (
                        <span
                          aria-hidden="true"
                          className={`min-ai-caret-${uid} ml-0.5 inline-block h-[1em] w-[1.5px] translate-y-[2px] rounded-full bg-[var(--ai-text-3)]`}
                        />
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Intro Streaming Text */}
          {!isThinkingPhase && !focusedMedia && !collapseGallery && (
            <p className="text-[14.5px] leading-[1.7] tracking-[-0.006em] text-[var(--ai-text-2)]">
              {introText.slice(0, introChars)}
              {phase === "intro" && (
                <span
                  aria-hidden="true"
                  className={`min-ai-caret-${uid} ml-0.5 inline-block h-[1.05em] w-[1.5px] translate-y-[2.5px] rounded-full bg-[var(--ai-text)]`}
                />
              )}
            </p>
          )}

          {focusedMedia ? (
            <div className="mt-3 space-y-2" aria-label="Selected photo">
              <button
                ref={focusedPreviewControl}
                type="button"
                disabled={selectDisabled}
                aria-label="Preview selected image"
                onClick={openFocusedImage}
                className="block w-full overflow-hidden rounded-2xl border border-border-default bg-[#F7F7F7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <img src={focusedMedia.imageUrl} alt={focusedMedia.alt} className={foodArtworkClass(focusedMedia.imageUrl,"mx-auto block max-h-[430px] w-full")} />
              </button>
              {onChangeSelection && (
                <button type="button" disabled={selectDisabled} onClick={() => {
                  restoreGalleryFocus.current = true;
                  onChangeSelection();
                }} className="rounded px-1 py-1 text-xs font-medium text-text-tertiary underline underline-offset-2 hover:text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                  Change selection
                </button>
              )}
            </div>
          ) : !collapseGallery && (
          <div
            ref={gallery}
            className="grid transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{
              gridTemplateRows: showMediaGrid ? "1fr" : "0fr",
              opacity: showMediaGrid ? 1 : 0,
              marginTop: showMediaGrid ? "14px" : "0px",
            }}
          >
            <div className="overflow-hidden">
              {items.length === 4 ? (
                <div className="grid aspect-[16/10] w-full grid-cols-2 grid-rows-2 gap-1.5 overflow-hidden rounded-2xl bg-white">
                  {items.map((item, idx) => (
                    <SplitMediaTile key={item.id} item={item} index={idx}
                      revealAllowed={revealCount >= idx + 1} uid={uid} onOpen={openImage} onSelect={onSelectMedia} selected={selectedMediaId === item.id} />
                  ))}
                </div>
              ) : items.length === 3 ? (
                <div
                  className="grid aspect-[16/10] w-full grid-cols-12 grid-rows-2 gap-1.5 overflow-hidden rounded-2xl bg-white p-0"
                  style={{ boxShadow: "0 0 0 1px var(--ai-border)" }}
                >
                  <div className="col-span-7 row-span-2 overflow-hidden">
                    <SplitMediaTile
                      item={items[0]}
                      index={0}
                      revealAllowed={revealCount >= 1}
                      uid={uid}
                      onOpen={openImage} onSelect={onSelectMedia}
                      selected={selectedMediaId === items[0].id}
                    />
                  </div>
                  <div className="col-span-5 row-span-1 overflow-hidden">
                    <SplitMediaTile
                      item={items[1]}
                      index={1}
                      revealAllowed={revealCount >= 2}
                      uid={uid}
                      onOpen={openImage} onSelect={onSelectMedia}
                      selected={selectedMediaId === items[1].id}
                    />
                  </div>
                  <div className="col-span-5 row-span-1 overflow-hidden">
                    <SplitMediaTile
                      item={items[2]}
                      index={2}
                      revealAllowed={revealCount >= 3}
                      uid={uid}
                      onOpen={openImage} onSelect={onSelectMedia}
                      selected={selectedMediaId === items[2].id}
                    />
                  </div>
                </div>
              ) : items.length === 2 ? (
                <div
                  className="grid aspect-[16/9] w-full grid-cols-2 gap-1.5 overflow-hidden rounded-2xl bg-white"
                  style={{ boxShadow: "0 0 0 1px var(--ai-border)" }}
                >
                  {items.map((item, idx) => (
                    <SplitMediaTile
                      key={item.id}
                      item={item}
                      index={idx}
                      revealAllowed={revealCount >= idx + 1}
                      uid={uid}
                      onOpen={openImage} onSelect={onSelectMedia}
                      selected={selectedMediaId === item.id}
                    />
                  ))}
                </div>
              ) : items.length === 1 ? (
                <div
                  className="aspect-square max-w-[380px] w-full overflow-hidden rounded-2xl bg-white"
                  style={{ boxShadow: "0 0 0 1px var(--ai-border)" }}
                >
                  <SplitMediaTile
                    item={items[0]}
                    index={0}
                    revealAllowed={revealCount >= 1}
                    uid={uid}
                    onOpen={openImage} onSelect={onSelectMedia}
                      selected={selectedMediaId === items[0].id}
                  />
                </div>
              ) : null}
            </div>
          </div>

          )}

          {/* Outro Streaming Text */}
          {outroText && (phase === "outro" || phase === "done") && (
            <p className="mt-3.5 text-[14px] leading-[1.7] tracking-[-0.006em] text-[var(--ai-text-3)]">
              {outroText.slice(0, outroChars)}
              {phase === "outro" && (
                <span
                  aria-hidden="true"
                  className={`min-ai-caret-${uid} ml-0.5 inline-block h-[1.05em] w-[1.5px] translate-y-[2.5px] rounded-full bg-[var(--ai-text)]`}
                />
              )}
            </p>
          )}

          {/* Borderless Minimalist Action Toolbar */}
          {showActions && (
            <div
              className={`mt-2.5 transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                phase === "done"
                  ? "translate-y-0 opacity-100"
                  : "pointer-events-none translate-y-1 opacity-0"
              }`}
            >
            <div className="-ml-1.5 flex items-center gap-0.5">
              <button
                type="button"
                onClick={handleCopy}
                title={copied ? "Copied" : "Copy"}
                aria-label="Copy response"
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition active:scale-95 ${
                  copied
                    ? "text-[var(--ai-positive)]"
                    : "text-[var(--ai-text-3)] hover:bg-[var(--ai-hover)] hover:text-[var(--ai-text)]"
                }`}
              >
                {copied ? <CheckGlyph /> : <CopyGlyph />}
              </button>

              <button
                type="button"
                onClick={() => handleVote("up")}
                title="Good response"
                aria-label="Like response"
                aria-pressed={vote === "up"}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition active:scale-95 ${
                  vote === "up"
                    ? "bg-[var(--ai-positive-bg)] text-[var(--ai-positive)]"
                    : "text-[var(--ai-text-3)] hover:bg-[var(--ai-hover)] hover:text-[var(--ai-text)]"
                }`}
              >
                <ThumbUpGlyph active={vote === "up"} />
              </button>

              <button
                type="button"
                onClick={() => handleVote("down")}
                title="Bad response"
                aria-label="Dislike response"
                aria-pressed={vote === "down"}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition active:scale-95 ${
                  vote === "down"
                    ? "bg-[var(--ai-negative-bg)] text-[var(--ai-negative)]"
                    : "text-[var(--ai-text-3)] hover:bg-[var(--ai-hover)] hover:text-[var(--ai-text)]"
                }`}
              >
                <ThumbDownGlyph active={vote === "down"} />
              </button>

              <button
                type="button"
                onClick={handleShare}
                title={shared ? "Link copied" : "Share"}
                aria-label="Share response"
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition active:scale-95 ${
                  shared
                    ? "text-[var(--ai-positive)]"
                    : "text-[var(--ai-text-3)] hover:bg-[var(--ai-hover)] hover:text-[var(--ai-text)]"
                }`}
              >
                {shared ? <CheckGlyph /> : <ShareGlyph />}
              </button>

              <button
                type="button"
                onClick={handleRegenerate}
                title="Regenerate"
                aria-label="Regenerate response"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--ai-text-3)] transition hover:bg-[var(--ai-hover)] hover:text-[var(--ai-text)] active:scale-95"
              >
                <RegenerateGlyph />
              </button>
            </div>

            {vote === "down" && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {DISLIKE_REASONS.map((reason) => {
                  const active = selectedReason === reason;
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => {
                        setSelectedReason(reason);
                        onVote?.("down", reason);
                      }}
                      className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? "bg-[var(--ai-text)] text-[var(--ai-grid-gap-bg)]"
                          : "border border-[var(--ai-border)] text-[var(--ai-text-3)] hover:text-[var(--ai-text)]"
                      }`}
                    >
                      {reason}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </div>
      </div>

      {/* Lightbox Modal */}
      {activeModalItem && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeModalItem.alt}
          onKeyDown={e => {
            if (e.key !== "Tab") return;
            const controls = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]")]
              .filter(node => node.getClientRects().length > 0);
            const first = controls[0], last = controls.at(-1);
            if ((e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
              e.preventDefault();
              (e.shiftKey ? last : first)?.focus();
            }
          }}
          onClick={() => { if (!editing) closeLightbox(); }}
          className={`min-ai-modal-backdrop-${uid} fixed inset-0 z-50 flex h-dvh w-screen flex-col justify-between bg-zinc-950/85 p-4 backdrop-blur-xl sm:p-6`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex w-full max-w-[920px] items-center justify-between gap-3"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 font-mono text-[11px] font-medium text-zinc-300 backdrop-blur-md"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {lightboxIndex + 1} / {modalItems.length}
              </span>
              <div aria-live="polite" className="min-w-0 text-zinc-200">
                {activeModalItem.caption && <p className="truncate text-sm font-semibold">{activeModalItem.caption}</p>}
                {activeModalItem.metadata && <p className="text-xs text-zinc-300">{activeModalItem.metadata}</p>}
              </div>
            </div>

            {!confirmed && batches && batches.length > 1 && <Select aria-label="Image batch" value={modalBatch}
              className="max-w-40 rounded-xl border border-white/20 bg-zinc-900 px-2 py-2 text-xs text-white"
              onChange={e => {
                const next = batches.find(batch => batch.id === e.target.value);
                if (!next?.media.length) return;

                setModalBatch(next.id);
                setLightboxIndex(0);
              }}>
              {batches.map(batch => <option key={batch.id} value={batch.id}>{batch.label}</option>)}
            </Select>}
            <button
              type="button"
              ref={closeControl}
              onClick={() => closeLightbox()}
              aria-label="Close image preview"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-zinc-200 backdrop-blur-md transition hover:scale-105 hover:bg-white/20 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16)" }}
            >
              <CloseGlyph />
            </button>
          </div>

          <div
            onTouchStart={(e) => {
              modalSwipeStartXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const startX = modalSwipeStartXRef.current;
              const endX = e.changedTouches[0]?.clientX;
              modalSwipeStartXRef.current = null;
              if (startX !== null && endX !== undefined && Math.abs(endX - startX) > 48) {
                stepLightbox(endX < startX ? 1 : -1);
              }
            }}
            className="relative my-auto flex min-h-0 flex-1 items-center justify-center overflow-hidden py-3"
          >
            {modalItems.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  stepLightbox(-1);
                }}
                aria-label="Previous image"
                className="absolute left-0 z-20 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:scale-105 hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:left-3"
                style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16)" }}
              >
                <ChevronLeftGlyph />
              </button>
            )}

            <div
              key={activeModalItem.id}
              onClick={(e) => e.stopPropagation()}
              className={`min-ai-modal-frame-${uid} relative flex max-h-[68dvh] max-w-[min(86vw,860px)] items-center justify-center overflow-hidden rounded-2xl bg-[#F7F7F7]`}
              style={{
                boxShadow:
                  "0 24px 64px -12px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(255, 255, 255, 0.12)",
              }}
            >
              <img
                src={activeModalItem.imageUrl}
                alt={activeModalItem.alt}
                className={foodArtworkClass(activeModalItem.imageUrl,`block h-auto w-auto max-w-[min(86vw,860px)] select-none ${editing ? "max-h-[38dvh] sm:max-h-[48dvh]" : "max-h-[68dvh]"}`)}
              />
            </div>

            {modalItems.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  stepLightbox(1);
                }}
                aria-label="Next image"
                className="absolute right-0 z-20 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition hover:scale-105 hover:bg-white/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 sm:right-3"
                style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16)" }}
              >
                <ChevronRightGlyph />
              </button>
            )}
          </div>

          {editing && confirmed && inlineEdit && <section aria-label="Photo edit chat" onClick={e => e.stopPropagation()}
            className="mx-auto mb-3 w-full max-w-[920px] shrink-0 rounded-2xl border border-white/15 bg-zinc-900/95 p-3 text-white shadow-xl sm:p-4">
            <div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">Refine your image</h2><p className="mt-0.5 text-xs text-zinc-400">Tell me what to change. Each edit builds on the image above.</p></div>{inlineEdit.demo && <span className="shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[11px] text-zinc-300">Demo previews</span>}</div>
            <div ref={editLog} role="log" aria-live="polite" aria-label="Edit conversation" className="my-3 max-h-[21dvh] space-y-3 overflow-y-auto break-words text-sm">
              {!inlineEdit.history.length && !inlineEdit.pending && <p className="text-xs text-zinc-400">Try a suggestion or describe your own edit below.</p>}
              {inlineEdit.history.map(entry => <div key={entry.id} className="space-y-2"><div className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-white/10 px-3 py-2 text-zinc-100">{entry.instruction}</div><div className="flex items-center gap-2 text-xs text-zinc-300"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-white">✦</span><span>{entry.status === 'pending' ? 'Preparing your edit…' : entry.status === 'failed' ? (entry.error || 'This edit could not be completed.') : inlineEdit.demo ? 'Sample preview ready' : 'Here’s the updated image'}</span>{entry.imageUrl && <FoodArtwork src={entry.imageUrl} alt="" className="h-10 w-10 rounded-lg" />}</div></div>)}
            </div>
            {inlineEdit.error && <p role="alert" className="mt-2 text-sm text-red-200">{inlineEdit.error}</p>}
            {!inlineEdit.history.length && <div className="mb-2 flex flex-wrap gap-2">{['Brighter lighting', 'More space around the food', 'Softer colors'].map(suggestion => <button key={suggestion} type="button" onClick={() => { setEditText(suggestion); editComposer.current?.focus(); }} className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">{suggestion}</button>)}</div>}
            <form className="mt-3 flex items-end gap-2" onSubmit={e => { e.preventDefault(); submitInlineEdit(); }}>
              <div className="min-w-0 flex-1"><Textarea unstyled ref={editComposer} aria-label="Refine photo" placeholder="Describe what you'd like to change…" rows={2} value={editText}
                disabled={selectDisabled} onChange={e => setEditText(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submitInlineEdit(); } }}
                className="w-full resize-none rounded-xl border border-white/20 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/70" />
                <p className="mt-1 text-[11px] text-zinc-400">Press Enter to send · Shift + Enter for a new line</p></div>
              <button disabled={selectDisabled || !editText.trim()} type="submit" className="mb-4 min-h-10 rounded-full bg-white px-4 text-sm font-semibold text-zinc-900 disabled:opacity-40">Send</button>
            </form>
          </section>}
          <footer onClick={e => e.stopPropagation()}
            className="mx-auto flex w-full max-w-[920px] flex-col-reverse items-start justify-between gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {!confirmed && onSelectMedia && <button type="button" disabled={selectDisabled} onClick={() => {
            activatePhoto(activeModalItem); setConfirmed(true); setLightboxIndex(0);
            requestAnimationFrame(() => closeControl.current?.focus());
          }} className="min-h-10 rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-900">Confirm selection</button>}
          {confirmed && inlineEdit?.revert && <button aria-label="Revert edit" title="Revert edit" type="button" onClick={inlineEdit.revert} disabled={selectDisabled}
            className="h-9 w-9 rounded-full border border-white/30 text-white">↶</button>}
          {confirmed && onUseMedia && onEditMedia && onSaveMedia && (
            <StudioImageActions image={activeModalItem} dark editing={editing} disabled={selectDisabled}
              onUse={() => { closeLightbox(false); onUseMedia(activeModalItem.id); }}
              onEdit={() => { if (inlineEdit) setEditing(true); else { closeLightbox(false); onEditMedia(activeModalItem.id); } }}
              onSave={() => { closeLightbox(false); onSaveMedia(activeModalItem.id); }} />
          )}
          {modalItems.length > 1 ? (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center gap-2 self-center rounded-2xl bg-white/[0.07] p-1.5 backdrop-blur-md"
              style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12)" }}
            >
              {modalItems.map((thumb, idx) => {
                const isCurrent = idx === lightboxIndex;
                return (
                  <button
                    key={thumb.id}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    aria-label={`View image ${idx + 1}`}
                    aria-current={isCurrent}
                    className={`h-9 w-13 cursor-pointer overflow-hidden rounded-xl bg-[#F7F7F7] transition-all duration-200 ${
                      isCurrent
                        ? "scale-105 opacity-100 ring-1 ring-white/85"
                        : "opacity-45 hover:opacity-80"
                    }`}
                  >
                    <img
                      src={thumb.imageUrl}
                      alt={thumb.alt}
                      className={foodArtworkClass(thumb.imageUrl,"h-full w-full")}
                    />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="h-2" />
          )}
          </footer>
        </div>
      )}
    </div>
  );
}

export const Component = AiResponseStream;
export default AiResponseStream;
