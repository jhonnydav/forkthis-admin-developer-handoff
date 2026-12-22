import { useContentItems } from "@/state/contentStore";
import { mergeTemplateCatalog, publishedCatalogTemplates } from "./catalogTemplates";
import { compileStudioPrompt, editConstraintMessage, resolveBrief, type VisualBrief } from "./studioBrief";
import { studioFetch as fetch, STUDIO_DEMO } from "@/studio/demoApi";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  Key,
  Warning,
  CheckCircle,
  X,
  BookmarkSimple,
  Plus,
  ArrowUpRight,
  Sparkle,
  ArrowCounterClockwise,
  Camera,
  FileCsv,
  MagnifyingGlass,
  ClockCounterClockwise,
  ArrowLeft,
} from "@phosphor-icons/react";
import { AiPromptComposer } from "@/studio/ui/ai-prompt-composer";
import AiResponseStream, {
  AiSampleMedia,
} from "@/studio/ui/ai-response-stream";
import { StudioImageActions } from "@/studio/ui/studio-image-actions";
import { ImageGeneration } from "@/studio/ui/image-generation";
import ApiModelsModal from "./components/ApiModelsModal";
import BulkRunnerView from "./components/BulkRunnerView";
import SaveLibraryModal from "./components/SaveLibraryModal";
import LibraryView from "./components/LibraryView";
import CardStudioView from "./components/CardStudioView";
import WorkspaceOverview from "./components/WorkspaceOverview";
import RestaurantPrompts from "./components/RestaurantPrompts";
import {
  API_BASE,
  ConsumerCard,
  DEFAULT_MODELS,
  ImageModelConfig,
  LibraryItem,
  QUICK_PRESETS,
  SessionAsset,
  STORAGE_KEY_MODELS,
  StudioConfig,
  StudioQuickPreset,
} from "./types";

type BriefMessage = { author: "user" | "studio"; text: string };
type EditMessage = { id: string; instruction: string; status: "pending" | "done" | "failed"; imageUrl?: string; error?: string };

interface ConversationTurn {
  id: string;
  userPrompt: string;
  thinkingText: string;
  thinkingDurationMs: number;
  introText: string;
  outroText: string;
  media: AiSampleMedia[];
  primaryAsset: SessionAsset;
  briefing?: BriefMessage[];
  photoOptions?: SessionAsset[];
  brief?: VisualBrief;
  editHistory?: SessionAsset[];
  editMessages?: EditMessage[];
}

type SavedConversation = { id: string; updatedAt: number; title: string; turns: ConversationTurn[]; activeTurnId: string | null; activeAsset: SessionAsset | null; dishType: "restaurant" | "home_cook"; category: string };
const HISTORY_KEY = "forkthis-image-conversations-v1";
function readConversations(): { items: SavedConversation[]; unreadable: boolean } {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    if (!Array.isArray(value) || value.some(item => !item || typeof item.id !== "string" || !Array.isArray(item.turns))) return { items: [], unreadable: true };
    return { items: value as SavedConversation[], unreadable: false };
  } catch { return { items: [], unreadable: true }; }
}
const newConversationId = () => `conversation-${Date.now()}-${Math.random().toString(36).slice(2)}`;
function historyGroup(timestamp: number): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Earlier";
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  today.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function BriefMessages({ messages }: { messages: BriefMessage[] }) {
  return (
    <div className="space-y-3" aria-label="Brief conversation">
      {messages.map(({ author, text }, index) => (
        <div key={index} className={`flex ${author === "user" ? "justify-end" : "justify-start"}`}>
          <p className={`max-w-[88%] whitespace-pre-wrap rounded-2xl border px-4 py-2.5 text-sm leading-relaxed ${author === "user" ? "border-slate-200 bg-slate-50 text-text-primary" : "border-slate-200 bg-white text-brand-navy"}`}>
            <span className="sr-only">{author === "user" ? "You: " : "Image Studio: "}</span>{text}
          </p>
        </div>
      ))}
    </div>
  );
}

function mediaMetadata(asset: SessionAsset, index?: number): string {
  const meta = asset.metadata;
  return [
    index !== undefined && `Option ${index + 1}`,
    meta.camera_angle === "eye_level_0deg" ? "Eye level" : "Overhead",
    meta.aspect_ratio, meta.output_format?.toUpperCase(), `Seed ${asset.seed}`,
  ].filter(Boolean).join(" · ");
}

export default function ForkThisStudioPage() {
  const [config, setConfig] = useState<StudioConfig | null>(null);
  const [mainView, setMainView] = useState<"studio" | "overview">("overview");
  const [activeDrawer, setActiveDrawer] = useState<
    null | "image_studio" | "library" | "bulk"
  >(null);
  const [savedCards, setSavedCards] = useState<ConsumerCard[]>([]);
  const actualCatalog = useContentItems();
  const templateCatalog = useMemo(() => mergeTemplateCatalog(savedCards, publishedCatalogTemplates(actualCatalog)), [savedCards, actualCatalog]);
  const [catalogStatus, setCatalogStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [selectedCard, setSelectedCard] = useState<ConsumerCard | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<{
    image_url: string;
    filename?: string;
    nonce: number;
  } | null>(null);
  const [imageStudioReturnToCard, setImageStudioReturnToCard] = useState(false);
  const [cardDraft, setCardDraft] = useState<{
    title: string;
    card_type: "food_hack" | "recipe";
    chain_or_prep: string;
    image_url: string;
  } | null>(null);

  // Models & API settings
  const [models, setModels] = useState<ImageModelConfig[]>(STUDIO_DEMO ? DEFAULT_MODELS.slice(0, 1) : DEFAULT_MODELS);
  const [activeModelId, setActiveModelId] = useState<string>(
    (STUDIO_DEMO ? DEFAULT_MODELS[0] : DEFAULT_MODELS.find(model => model.id === "preset_openai_images") ?? DEFAULT_MODELS[0]).id
  );
  const [showRestaurantPrompts, setShowRestaurantPrompts] = useState(false);
  const [showApiModal, setShowApiModal] = useState(false);

  // Zero-decision studio state
  const [dishType, setDishType] = useState<"restaurant" | "home_cook">(
    "restaurant"
  );
  const [category, setCategory] = useState<string>("chipotle");
  const [promptText, setPromptText] = useState<string>("");
  const [hasSubmittedBrief, setHasSubmittedBrief] = useState(false);
  const [briefMessages, setBriefMessages] = useState<BriefMessage[]>([]);
  const [aspectRatio, setAspectRatio] = useState<"1:1" | "4:5">("1:1");
  const [batchCount, setBatchCount] = useState<1 | 2 | 4>(4);
  const [seed, setSeed] = useState<number>(1);

  // Modals
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [assetToSave, setAssetToSave] = useState<SessionAsset | null>(null);

  // Conversation Stream & Library state
  const [isGenerating, setIsGenerating] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string>("");
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [conversationId, setConversationId] = useState(newConversationId);
  const [loadedHistory] = useState(readConversations);
  const [conversations, setConversations] = useState<SavedConversation[]>(loadedHistory.items);
  const [showHistory, setShowHistory] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [historyStorageError, setHistoryStorageError] = useState(loadedHistory.unreadable);
  const [activeTurnId, setActiveTurnId] = useState<string | null>(null);
  const [clarification, setClarification] = useState<{ question: string; missing: "dish" | "form" | "ingredients"; original: string; answers: Partial<Record<"dish" | "form" | "ingredients", string>> } | null>(null);
  const [activeAsset, setActiveAsset] = useState<SessionAsset | null>(null);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [savedTurnIds, setSavedTurnIds] = useState<Record<string, string>>({});
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const historyGroups = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    return conversations.filter(item => `${item.title} ${item.turns.map(turn => `${turn.userPrompt} ${(turn.editMessages ?? []).map(message => message.instruction).join(" ")}`).join(" ")}`.toLowerCase().includes(query))
      .reduce<{ label: string; items: SavedConversation[] }[]>((groups, item) => {
        const label = historyGroup(item.updatedAt);
        const group = groups.find(entry => entry.label === label);
        if (group) group.items.push(item); else groups.push({ label, items: [item] });
        return groups;
      }, []);
  }, [conversations, historySearch]);

  useEffect(() => {
    if (!turns.length) return;
    const snapshot: SavedConversation = { id: conversationId, updatedAt: Date.now(), title: turns[0].primaryAsset.item_name || "Untitled conversation", turns, activeTurnId, activeAsset, dishType, category };
    setConversations(previous => [snapshot, ...previous.filter(item => item.id !== conversationId)]);
  }, [turns, conversationId, activeTurnId, activeAsset, dishType, category]);
  useEffect(() => {
    if (loadedHistory.unreadable) return;
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(conversations)); setHistoryStorageError(false); }
    catch { setHistoryStorageError(true); }
  }, [conversations, loadedHistory.unreadable]);

  const feedBottomRef = useRef<HTMLDivElement>(null);
  const imageStudioDialog = useRef<HTMLDivElement>(null);
  const imageStudioClose = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (activeDrawer !== "image_studio") return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    imageStudioClose.current?.focus();
    return () => { if (opener?.isConnected) opener.focus(); };
  }, [activeDrawer]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2800);
  }

  // Load config & library from FastAPI
  useEffect(() => {
    fetch(`${API_BASE}/api/config`)
      .then((res) => res.json())
      .then((data: StudioConfig) => {
        setConfig(data);
      })
      .catch(() => {});

    fetch(`${API_BASE}/api/library`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.items)) setLibraryItems(data.items);
      })
      .catch(() => {});

    fetch(`${API_BASE}/api/cards`)
      .then((res) => {
        if (!res.ok) throw new Error("Could not load saved cards");
        return res.json();
      })
      .then((data) => {
        if (!Array.isArray(data.cards)) throw new Error("Invalid card list");
        setSavedCards(data.cards);
        setCatalogStatus("ready");
      })
      .catch(() => setCatalogStatus("unavailable"));
  }, []);

  useEffect(() => {
    if (!activeDrawer || showRestaurantPrompts) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        if (showSaveModal) setShowSaveModal(false);
        else if (showApiModal) setShowApiModal(false);
        else setActiveDrawer(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeDrawer, showSaveModal, showApiModal, showRestaurantPrompts]);

  // Load saved models from localStorage
  useEffect(() => {
    if (STUDIO_DEMO) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY_MODELS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.models) && parsed.models.length > 0) {
          setModels(parsed.models);
          setActiveModelId(parsed.activeModelId || parsed.models[0].id);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    feedBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns.length, isGenerating, briefMessages]);

  function persistModels(nextModels: ImageModelConfig[], nextActiveId: string) {
    setModels(nextModels);
    setActiveModelId(nextActiveId);
    try {
      localStorage.setItem(
        STORAGE_KEY_MODELS,
        JSON.stringify({ models: nextModels, activeModelId: nextActiveId })
      );
    } catch {}
  }

  const activeModel = useMemo(
    () => models.find((m) => m.id === activeModelId) || models[0],
    [models, activeModelId]
  );

  const isModelReady = useMemo(() => {
    if (!activeModel) return false;
    if (activeModel.authMode === "none") return true;
    if (activeModel.apiKey.trim().length > 0) return true;
    if (
      (activeModel.format === "google_sdk" ||
        activeModel.format === "gemini_imagen" ||
        activeModel.format === "gemini_native") &&
      config?.env_status?.gemini_key_set
    ) {
      return true;
    }
    if (
      activeModel.format === "openai_images" &&
      config?.env_status?.openai_key_set
    ) {
      return true;
    }
    return false;
  }, [activeModel, config]);

  const activeVesselLabel = useMemo(() => {
    if (dishType === "restaurant") {
      return (
        config?.restaurants?.[category]?.display_name.replace(" Style", "") ||
        category
      );
    }
    return "Home-Cooked";
  }, [dishType, config, category]);

  function handleModeSwitch(nextMode: "restaurant" | "home_cook") {
    setDishType(nextMode);
    if (nextMode === "restaurant") {
      const firstKey = Object.keys(config?.restaurants || {})[0] || "chipotle";
      setCategory(firstKey);
    } else {
      const firstPlate =
        Object.keys(config?.home_cook_plates || {})[0] || "ceramic_plate";
      setCategory(firstPlate);
    }
  }

  function handleCategoryChange(nextCat: string) {
    setCategory(nextCat);
  }

  function applyQuickPreset(preset: StudioQuickPreset) {
    setClarification(null);
    setActiveAsset(null);
    setIsEditMode(false);
    setDishType(preset.dish_type);
    setCategory(preset.category);
    setPromptText(`${preset.item_name} — ${preset.visual_description}`);
    showToast(`Loaded "${preset.label}"`);
  }

  const runGeneration = useCallback(
    async (baseSeed: number, brief: VisualBrief, cleaned: string, briefing: BriefMessage[] = []) => {
      if (isGenerating) return;
      const count = batchCount;
      const cameraAngle = brief.cameraAngle;
      const derivedTitle = brief.dish;

      setIsGenerating(true);
      setPendingPrompt(briefing.length ? "" : cleaned);
      setPromptText("");
      setErrorMsg(null);

      try {
        const seeds = Array.from({ length: count }, (_, i) => baseSeed + i);
        const responses = await Promise.all(
          seeds.map(async (s, index) => {
            const res = await fetch(`${API_BASE}/api/generate`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                item_name: derivedTitle,
                category,
                visual_description: brief.visibleDetails || derivedTitle,
                compiled_prompt_override: compileStudioPrompt(brief, index),
                dish_type: dishType,
                camera_angle: cameraAngle,
                exclusions: "no logos, no text, no branding, no plastic forks",
                aspect_ratio: aspectRatio,
                resolution: "2K",
                output_format: "png",
                seed: s,
                model_config_data: activeModel,
              }),
            });
            if (!res.ok) {
              const err = await res.json().catch(() => ({}));
              throw new Error(
                err.detail || `Image generation failed (HTTP ${res.status})`
              );
            }
            const data = await res.json();
            const asset: SessionAsset = {
              ...data,
              id: `${Date.now()}_${s}_${Math.random().toString(36).slice(2, 6)}`,
              item_name: derivedTitle,
              category,
              dish_type: dishType,
              createdAt: new Date().toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
            };
            return asset;
          })
        );

        const angleLabel =
          cameraAngle === "overhead_90deg"
            ? "90° Overhead Bird's-Eye"
            : "0° Eye-Level Profile";
        const thinkingText = STUDIO_DEMO ? "Preparing crop and lighting variations from the sample photo library." : [
          `Compiling ForkThis! Studio brief for "${derivedTitle}":`,
          `1. Mode & Vessel: ${activeVesselLabel} (${dishType === "restaurant" ? "unbranded QSR packaging, zero logos" : "matte white ceramic dishware"}).`,
          `2. Camera Geometry: Locked to ${angleLabel} at ${aspectRatio} aspect ratio.`,
          `3. Lighting & Surface: 5500K commercial high-key diffusion with grounded contact shadow and #FFFFFF edge normalization.`,
        ].join("\n\n");

        const media: AiSampleMedia[] = responses.map((r, idx) => ({
          id: r.id,
          imageUrl: `${API_BASE}${r.image_url}`,
          alt: `${r.item_name} — Studio Render ${idx + 1}`,
          caption: r.item_name,
          metadata: mediaMetadata(r, idx),
          filename: r.filename,
        }));

        const newTurn: ConversationTurn = {
          id: `turn_${Date.now()}`,
          userPrompt: briefing.length ? "" : cleaned,
          briefing,
          thinkingText,
          thinkingDurationMs: Math.max(900, responses[0].duration_ms),
          introText: STUDIO_DEMO ? "Choose a sample photo to use or edit." : `Your ${derivedTitle} photo is ready.`,
          outroText: "",
          media,
          primaryAsset: responses[0],
          photoOptions: responses,
          brief,
        };

        setTurns((prev) => [...prev, newTurn]);
        setActiveTurnId(null);
        setActiveAsset(null);
        setBriefMessages([]);
        setIsEditMode(false);
        setSeed(baseSeed + count);
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Could not prepare preview photos. Try again."
        );
        setPromptText(cleaned);
        setBriefMessages([]);
      } finally {
        setIsGenerating(false);
        setPendingPrompt("");
      }
    },
    [
      turns.length,
      isGenerating,
      batchCount,
      category,
      dishType,
      aspectRatio,
      activeModel,
      activeVesselLabel,
    ]
  );

  // Apply a successful edit to the selected image and retain its prior versions.
  const runConversationalEdit = useCallback(async (text: string) => {
    const instruction = text.trim();
    if (!instruction || !activeAsset || isGenerating) return;

    const latestTurn = turns.find(turn => turn.id === activeTurnId);
    if (!latestTurn) return;
    const messageId = newConversationId();
    const constraint = editConstraintMessage(instruction);
    setTurns(prev => prev.map(turn => turn.id === latestTurn.id ? { ...turn, editMessages: [...(turn.editMessages ?? []), { id: messageId, instruction, status: constraint ? "failed" : "pending", ...(constraint ? { error: constraint } : {}) }] } : turn));
    if (constraint) { setErrorMsg(constraint); return; }
    const sourceAsset = activeAsset;

    setIsGenerating(true);
    setPendingPrompt(instruction);
    setPromptText("");
    setErrorMsg(null);
    const nextSeed = sourceAsset.seed + 1;

    try {
      const res = await fetch(`${API_BASE}/api/edit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_filename: sourceAsset.filename,
          instruction,
          item_name: sourceAsset.item_name,
          category: sourceAsset.category,
          dish_type: sourceAsset.dish_type,
          camera_angle: sourceAsset.metadata.camera_angle,
          compiled_prompt: latestTurn.brief ? compileStudioPrompt(latestTurn.brief) : sourceAsset.prompt_compiled,
          aspect_ratio: sourceAsset.metadata.aspect_ratio,
          resolution: "2K",
          output_format: "png",
          seed: nextSeed,
          model_config_data: activeModel,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Edit failed (HTTP ${res.status})`);
      }
      const data = await res.json();
      const editedAsset: SessionAsset = {
        ...data,
        metadata: { ...sourceAsset.metadata, ...data.metadata },
        id: `${Date.now()}_edit_${nextSeed}`,
        item_name: sourceAsset.item_name,
        category: sourceAsset.category,
        dish_type: sourceAsset.dish_type,
        createdAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        editInstruction: instruction,
      };

      setTurns(prev => prev.map(turn => turn.id === latestTurn.id ? {
        ...turn,
        primaryAsset: editedAsset,
        editHistory: [...(turn.editHistory ?? []), sourceAsset],
        editMessages: (turn.editMessages ?? []).map(message => message.id === messageId ? { ...message, status: "done", imageUrl: `${API_BASE}${editedAsset.image_url}` } : message),
      } : turn));
      setActiveAsset(editedAsset);
      setSeed(nextSeed + 1);
      showToast("Image updated");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Conversational edit failed.";
      setTurns(prev => prev.map(turn => turn.id === latestTurn.id ? { ...turn, editMessages: (turn.editMessages ?? []).map(entry => entry.id === messageId ? { ...entry, status: "failed", error: message } : entry) } : turn));
      setErrorMsg(
        message
      );
    } finally {
      setIsGenerating(false);
      setPendingPrompt("");
    }
  }, [activeAsset, activeTurnId, turns, isGenerating, activeModel]);

  function revertPhotoEdit(turn: ConversationTurn) {
    const previous = turn.editHistory?.at(-1);
    if (!previous || isGenerating) return;
    setTurns(prev => prev.map(item => item.id === turn.id ? {
      ...item, primaryAsset: previous, editHistory: item.editHistory?.slice(0, -1),
    } : item));
    setActiveAsset(previous);
    setErrorMsg(null);
    showToast("Previous image restored");
  }

  function changePhotoSelection(turn: ConversationTurn) {
    if (isGenerating) return;
    setTurns(prev => prev.map(item => item.id === turn.id ? {
      ...item, primaryAsset: item.photoOptions?.[0] ?? item.primaryAsset, editHistory: [],
    } : item));
    setActiveAsset(null);
    setIsEditMode(false);
    setPromptText("");
    setErrorMsg(null);
  }

  function handleComposerSubmit() {
    if (isEditMode && activeAsset) {
      runConversationalEdit(promptText);
      return;
    }
    const answer = promptText.trim();
    if (!answer || isGenerating) return;
    setHasSubmittedBrief(true);
    if (!clarification) {
      const constraint = editConstraintMessage(answer);
      if (constraint && /background|backdrop|packaging/i.test(answer)) { setErrorMsg(constraint); return; }
    }
    const original = clarification?.original || answer;
    const answers = clarification ? { ...clarification.answers, [clarification.missing]: answer } : {};
    const resolved = resolveBrief({
      kind: dishType === "restaurant" ? "fast_hack" : "recipe", text: original,
      restaurant: config?.restaurants?.[category]?.display_name.replace(/ Style$/, ""), answers,
    });
    const userMessage: BriefMessage = { author: "user", text: answer };
    if ("question" in resolved) {
      setClarification({ ...resolved, original, answers });
      setBriefMessages(prev => [...prev, userMessage, { author: "studio", text: resolved.question }]);
      setErrorMsg(null);
      setPromptText("");
      return;
    }
    const briefing = clarification ? [...briefMessages, userMessage] : [];
    setClarification(null);
    setBriefMessages(briefing);
    void runGeneration(seed, resolved.brief, original, briefing);
  }

  function chooseOption(turn: ConversationTurn, asset: SessionAsset, refine = false) {
    if (isGenerating) return;
    setActiveTurnId(turn.id);
    setActiveAsset(asset);
    setTurns(prev => prev.map(t => t.id === turn.id && t.primaryAsset.id !== asset.id
      ? { ...t, primaryAsset: asset, editHistory: [] } : t));
    setIsEditMode(refine);
    if (refine) {
      setClarification(null);
      setBriefMessages([]);
      setPromptText("");
      setErrorMsg(null);
    }
  }

  function findPhoto(id: string) {
    for (const turn of turns) {
      const asset = [turn.primaryAsset, ...(turn.photoOptions ?? [])].find(option => option.id === id);
      if (asset) return { turn, asset };
    }
  }

  function usePhoto(asset: SessionAsset) {
    if (imageStudioReturnToCard) {
      setSelectedPhoto({ image_url: asset.image_url, filename: asset.filename, nonce: Date.now() });
    } else {
      setCardDraft({
        title: asset.item_name,
        card_type: asset.dish_type === "home_cook" ? "recipe" : "food_hack",
        chain_or_prep: asset.dish_type === "home_cook" ? "" : config?.restaurants?.[asset.category]?.display_name || asset.category || "",
        image_url: asset.image_url,
      });
      setMainView("studio");
    }
    setActiveDrawer(null);
  }

  function savePhoto(asset: SessionAsset) {
    setAssetToSave(asset);
    setShowSaveModal(true);
  }

  function resetImageConversation() {
    setConversationId(newConversationId());
    setShowHistory(false);
    setTurns([]);
    setActiveTurnId(null);
    setActiveAsset(null);
    setIsEditMode(false);
    setClarification(null);
    setBriefMessages([]);
    setHasSubmittedBrief(false);
    setErrorMsg(null);
    setPromptText("");
  }

  const lastImageBrief = useRef<string | null>(null);

  function openSavedConversation(saved: SavedConversation) {
    const restored = saved.turns.map(turn => ({ ...turn, editMessages: turn.editMessages?.map(message => message.status === "pending" ? { ...message, status: "failed" as const, error: "This edit was interrupted. Send it again to retry." } : message) }));
    setConversationId(saved.id);
    setTurns(restored);
    setActiveTurnId(saved.activeTurnId);
    setActiveAsset(saved.activeAsset);
    setDishType(saved.dishType);
    setCategory(saved.category);
    setHasSubmittedBrief(true);
    setClarification(null);
    setBriefMessages([]);
    setErrorMsg(null);
    setPromptText("");
    setIsEditMode(Boolean(saved.activeAsset));
    setShowHistory(false);
  }

  function openImageStudioWithPrefill(prefill?: {
    title: string;
    card_type: "food_hack" | "recipe";
    chain_or_prep: string;
    description: string;
  }) {
    if (prefill) {
      const targetDishType =
        prefill.card_type === "recipe" ? "home_cook" : "restaurant";
      setDishType(targetDishType);
      if (targetDishType === "restaurant") {
        const normalizeRestaurant = (name: string) => name.replace(/\s+style$/i, "").toLowerCase().replace(/[^a-z0-9]/g, "");
        const restaurant = normalizeRestaurant(prefill.chain_or_prep.trim());
        const matched = restaurant && Object.entries(config?.restaurants ?? {}).find(
          ([id, value]) => normalizeRestaurant(value.display_name) === restaurant || normalizeRestaurant(id) === restaurant
        );
        setCategory(matched ? matched[0] : "fast_food_wrap");
      } else {
        setCategory("meal_prep_bowl");
      }
      const composed = [prefill.title, prefill.description]
        .filter((s) => s && s.trim().length > 0)
        .join(" — ");
      const briefKey = JSON.stringify([prefill.card_type, prefill.title, prefill.chain_or_prep, prefill.description]);
      if (lastImageBrief.current !== briefKey) {
        resetImageConversation();
        setPromptText(composed || "");
        lastImageBrief.current = briefKey;
      }
      setImageStudioReturnToCard(true);
    } else {
      setImageStudioReturnToCard(false);
    }
    setActiveDrawer("image_studio");
  }

  function handleEditFromLibrary(item: LibraryItem) {
    const asset: SessionAsset = {
      id: `lib_${item.id}`,
      image_url: item.image_url,
      filename: item.filename,
      white_edge_verified: item.white_edge_verified,
      prompt_compiled: item.prompt_compiled,
      seed: 1,
      duration_ms: 0,
      item_name: item.assigned_title || item.item_name,
      category: item.category,
      dish_type: item.dish_type,
      createdAt: item.created_at,
      metadata: {
        plate_reference_loaded: true,
        restaurant_reference_loaded: false,
        category: item.category,
        dish_type: item.dish_type,
        camera_angle: "overhead_90deg",
        aspect_ratio: "1:1",
        resolution: "2K",
        output_format: "png",
      },
    };
    const turn: ConversationTurn = {
      id: `turn_${Date.now()}`,
      userPrompt: asset.item_name,
      thinkingText: "Loaded saved asset from Studio Library for conversational editing.",
      thinkingDurationMs: 400,
      introText: `Loaded "${asset.item_name}" into Edit Mode.`,
      outroText: "",
      media: [
        {
          id: asset.id,
          imageUrl: `${API_BASE}${asset.image_url}`,
          alt: asset.item_name,
          caption: asset.item_name,
        },
      ],
      primaryAsset: asset,
    };
    resetImageConversation();
    setHasSubmittedBrief(true);
    setImageStudioReturnToCard(false);
    setTurns([turn]);
    setActiveTurnId(turn.id);
    setActiveAsset(asset);
    setIsEditMode(true);
    setActiveDrawer("image_studio");
    showToast(`Editing "${asset.item_name}"`);
  }

  async function handleDeleteLibraryItem(id: string) {
    try {
      await fetch(`${API_BASE}/api/library/${id}`, { method: "DELETE" });
      setLibraryItems((prev) => prev.filter((i) => i.id !== id));
      showToast("Removed from Library");
    } catch {
      showToast("Failed to remove item");
    }
  }

  return (
    <div className="forkthis-studio flex min-h-[calc(100dvh-7rem)] min-w-0 flex-col">
      {showRestaurantPrompts && <RestaurantPrompts onClose={() => setShowRestaurantPrompts(false)} />}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          {mainView === "overview" ? (
            <h1 className="text-2xl font-bold tracking-tight text-brand-navy">Content</h1>
          ) : (
            <button type="button" onClick={() => { setSelectedCard(null); setCardDraft(null); setSelectedPhoto(null); setMainView("overview"); }}
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-sm font-semibold text-brand-navy">
              ← Overview
            </button>
          )}
        </div>
        {mainView === "overview" && (
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={() => openImageStudioWithPrefill()} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-brand-navy">
              <Camera className="size-4" /> Image Studio
            </button>
            <button type="button" onClick={() => setShowRestaurantPrompts(true)} className="inline-flex min-h-10 items-center rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-brand-navy">Restaurant prompts</button>
            <button type="button" onClick={() => setActiveDrawer("bulk")} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-brand-navy">
              <FileCsv className="size-4" /> Bulk upload
            </button>
            <button type="button" onClick={() => setActiveDrawer("library")} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-brand-navy">
              <BookmarkSimple className="size-4" /> Library
            </button>
            {!STUDIO_DEMO && <button type="button" onClick={() => setShowApiModal(true)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-brand-navy"><Key className="size-4"/> API keys</button>}
            <button type="button" onClick={() => { setSelectedCard(null); setCardDraft(null); setSelectedPhoto(null); setMainView("studio"); }}
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">
              <Plus className="size-4" weight="bold" /> Create
            </button>
          </div>
        )}
      </header>
      <div id="studio-content" className="w-full min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1440px] py-5 sm:py-7">
          {mainView === "overview" ? (
            <WorkspaceOverview
              cards={savedCards}
              libraryCount={libraryItems.length}
              onOpenLibrary={() => setActiveDrawer("library")}
              onEditCard={(card) => {
                setSelectedPhoto(null);
                setCardDraft(null);
                setSelectedCard({ ...card });
                setMainView("studio");
              }}
              onDeleteCard={async (id) => {
                try {
                  await fetch(`${API_BASE}/api/cards/${id}`, {
                    method: "DELETE",
                  });
                  setSavedCards((prev) => prev.filter((c) => c.id !== id));
                  showToast("Deleted card");
                } catch {
                  showToast("Failed to delete card");
                }
              }}
              onToast={showToast}
            />
          ) : (
            <CardStudioView
              libraryItems={libraryItems}
              catalog={templateCatalog}
              catalogStatus={catalogStatus}
              config={config}
              initialDraft={cardDraft}
              selectedPhoto={selectedPhoto}
              selectedCard={selectedCard}
              onCardSaved={(saved) => {
                setSavedCards((prev) => {
                  const exists = prev.some((c) => c.id === saved.id);
                  return exists
                    ? prev.map((c) => (c.id === saved.id ? saved : c))
                    : [saved, ...prev];
                });
              }}
              onDoneOverview={() => {
                setSelectedCard(null);
                setMainView("overview");
              }}
              onOpenImageStudio={(prefill) => openImageStudioWithPrefill(prefill)}
              onToast={showToast}
            />
          )}
        </div>
      </div>

      {/* IMAGE STUDIO CENTERED MODAL */}
      {activeDrawer === "image_studio" && (
        <div
          ref={imageStudioDialog}
          role="dialog"
          aria-modal="true"
          aria-label="Image Studio"
          onKeyDown={e => {
            if (e.key !== "Tab" || showSaveModal || showApiModal) return;
            if ((e.target as HTMLElement).closest('[role="dialog"]') !== imageStudioDialog.current) return;
            const controls = [...e.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]")]
              .filter(node => node.getClientRects().length > 0);
            const first = controls[0], last = controls.at(-1);
            if ((e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
              e.preventDefault();
              (e.shiftKey ? last : first)?.focus();
            }
          }}
          className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4"
        >
          <div
            className={`w-full max-w-[85rem] h-dvh sm:h-[calc(100dvh-2rem)] rounded-none sm:rounded-3xl relative flex flex-col overflow-hidden shadow-2xl border border-slate-200 ${
              !hasSubmittedBrief ? "studio-canvas-bg" : "bg-white"
            }`}
          >
            <div className="shrink-0 px-5 py-3 bg-white border-b border-border-default flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-accent-ink" weight="duotone" />
                <span className="text-sm font-bold text-brand-navy">
                  Image Studio
                </span>
              </div>
              <div className="flex items-center gap-2">
              <button type="button" onClick={() => setShowRestaurantPrompts(true)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-brand-navy hover:bg-slate-50">Restaurant prompts</button>
              <button type="button" disabled={isGenerating} onClick={() => setShowHistory(true)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-brand-navy hover:bg-slate-50 disabled:opacity-40">Chat history</button>
              {hasSubmittedBrief && <button type="button" disabled={isGenerating} onClick={resetImageConversation}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-brand-navy hover:bg-slate-50 disabled:opacity-40">New brief</button>}
              <button
                ref={imageStudioClose}
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F8FAFC] border border-border-default hover:border-primary text-brand-navy transition"
              >
                <X className="w-3.5 h-3.5" />
                <span>{imageStudioReturnToCard ? "Back to dish photo" : "Back to Content"}</span>
              </button>
              </div>
            </div>
          {showHistory && <section role="dialog" aria-modal="true" aria-label="Chat history" onKeyDown={e => {
            if (e.key === "Escape") { e.stopPropagation(); setShowHistory(false); return; }
            if (e.key !== "Tab") return;
            const controls = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')];
            const first = controls[0], last = controls.at(-1);
            if ((e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) { e.preventDefault(); (e.shiftKey ? last : first)?.focus(); }
          }} className="absolute inset-0 z-30 flex flex-col bg-[#f7f8fa]">
            <header className="flex items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-5 py-4 sm:px-8">
              <div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf3f5] text-primary"><ClockCounterClockwise size={21} aria-hidden="true" /></span><div><p className="text-xs text-slate-500">Image Studio</p><h2 className="mt-0.5 text-base font-semibold text-brand-navy">Chat history</h2></div></div>
              <button type="button" autoFocus onClick={() => setShowHistory(false)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-brand-navy hover:bg-slate-50"><ArrowLeft size={15} aria-hidden="true" /> Back to studio</button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-8 sm:px-8 sm:py-10"><div className="mx-auto max-w-[980px]">
              <div className="flex flex-wrap items-end justify-between gap-4"><div><h3 className="text-2xl font-semibold tracking-tight text-brand-navy sm:text-3xl">Your conversations</h3><p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-500">Pick up where you left off, or look back at the changes you made.</p></div><span className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">{conversations.length} {conversations.length === 1 ? "conversation" : "conversations"}</span></div>
              {historyStorageError && <p role="alert" className="mt-5 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Browser history storage could not be read or is full. New conversations may not be saved.</p>}
              <div className="mt-7 rounded-[20px] border border-slate-200/80 bg-white shadow-[0_8px_28px_rgba(19,31,56,0.04)]">
                <div className="border-b border-slate-100 p-4 sm:p-5"><label className="relative block"><span className="sr-only">Search conversations</span><MagnifyingGlass size={18} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" /><input type="search" value={historySearch} onChange={e => setHistorySearch(e.target.value)} placeholder="Search by dish or edit" className="h-12 w-full rounded-xl border border-slate-200 bg-[#f8fafb] pl-11 pr-4 text-sm text-brand-navy placeholder:text-slate-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" /></label></div>
                {conversations.length === 0 ? <div className="px-6 py-16 text-center"><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#edf3f5] text-primary"><ClockCounterClockwise size={23} aria-hidden="true" /></span><h4 className="mt-4 font-semibold text-brand-navy">No conversations yet</h4><p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-500">Generate or edit an image and your conversation will appear here.</p><button type="button" onClick={() => setShowHistory(false)} className="mt-5 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white">Go to Image Studio</button></div> : historyGroups.length === 0 ? <div className="px-6 py-14 text-center"><p className="font-semibold text-brand-navy">No matching conversations</p><p className="mt-1 text-sm text-slate-500">Try a different dish name or edit.</p><button type="button" onClick={() => setHistorySearch("")} className="mt-4 text-sm font-semibold text-primary underline underline-offset-4">Clear search</button></div> : <div className="p-4 sm:p-5">
                  {historyGroups.map(group => <section key={group.label} aria-label={group.label} className="not-first:mt-6"><h4 className="mb-2 px-1 text-xs font-semibold text-slate-500">{group.label}</h4><div className="divide-y divide-slate-100">{group.items.map(item => {
                    const lastTurn = item.turns.at(-1);
                    const editCount = item.turns.reduce((count, turn) => count + (turn.editMessages?.length ?? 0), 0);
                    const lastMessage = lastTurn?.editMessages?.at(-1)?.instruction || lastTurn?.userPrompt || "Image conversation";
                    return <button key={item.id} type="button" onClick={() => openSavedConversation(item)} className="group flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:gap-4">
                      <img src={`${API_BASE}${item.activeAsset?.image_url ?? lastTurn?.primaryAsset.image_url ?? ''}`} alt="" className="size-[68px] shrink-0 rounded-xl bg-slate-100 object-cover sm:size-20" />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-brand-navy sm:text-base">{item.title}</span><span className="mt-1 block truncate text-sm text-slate-500">{lastMessage}</span><span className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-slate-400"><span>{new Date(item.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span><span aria-hidden="true">·</span><span>{editCount} {editCount === 1 ? 'edit' : 'edits'}</span></span></span>
                      <span className="hidden shrink-0 items-center gap-1 text-xs font-semibold text-primary sm:inline-flex">Open chat <ArrowUpRight size={14} aria-hidden="true" /></span><span className="text-xl text-slate-400 sm:hidden" aria-hidden="true">›</span>
                    </button>;
                  })}</div></section>)}
                </div>}
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-500">Saved in this browser only. Image links may expire.</p>
            </div></div>
          </section>}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-6 pb-3 sm:px-8">
            <div className="mx-auto max-w-[56rem] space-y-7">
              {errorMsg && (
                <div role="alert" className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2.5">
                  <Warning
                    className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5"
                    weight="duotone"
                  />
                  <div className="text-xs flex-1">
                    <div className="font-bold text-[#B91C1C]">
                      Image Studio needs your attention
                    </div>
                    <p className="text-[#B91C1C] mt-0.5">{errorMsg}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    aria-label="Dismiss image error"
                    className="text-[#B91C1C]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {!hasSubmittedBrief ? (
                <div className="mt-4 sm:mt-8 space-y-7">
                  {/* Editorial Studio Hero */}
                  <div className="text-center space-y-2.5">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-border-default shadow-sm text-[11px] font-semibold text-brand-navy">
                      <Sparkle className="w-3.5 h-3.5 text-accent-ink" weight="fill" />
                      <span>Pure #FFFFFF Studio Photography</span>
                    </div>
                    <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-brand-navy">
                      What are we shooting today?
                    </h2>
                    <p className="text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
                      Click any dish below to load its studio setup, or describe your own in the bar below.
                    </p>
                  </div>

                  {/* Interactive Visual Dish Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {[
                      {
                        preset: QUICK_PRESETS[0],
                        img: `${API_BASE}/mockups/chipotle.png`,
                        tag: "90° Overhead",
                        sub: "Foil Bowl · No Logos",
                      },
                      {
                        preset: QUICK_PRESETS[1],
                        img: `${API_BASE}/mockups/chickfila.png`,
                        tag: "0° Side View",
                        sub: "Wax Pouch · Brioche",
                      },
                      {
                        preset: {
                          ...QUICK_PRESETS[2],
                          dish_type: "restaurant" as const,
                          category: "innout",
                          camera_angle: "eye_level_0deg" as const,
                          label: "In-N-Out Double-Double",
                          item_name: "Double-Double Cheeseburger",
                          visual_description:
                            "Two seared beef patties, melted American cheese, crisp iceberg lettuce, tomato, and spread in open wax wrap",
                        },
                        img: `${API_BASE}/mockups/innout.png`,
                        tag: "0° Side View",
                        sub: "Wax Sleeve · Crisp",
                      },
                    ].map(({ preset, img, tag, sub }) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyQuickPreset(preset)}
                        className="group relative text-left rounded-2xl bg-white border border-border-default p-3 transition-all duration-200 hover:-translate-y-1 hover:border-primary studio-lightbox-shadow"
                      >
                        <span className="pointer-events-none absolute top-2 left-2 w-2.5 h-2.5 border-t border-l border-transparent group-hover:border-accent-ink transition" />
                        <span className="pointer-events-none absolute top-2 right-2 w-2.5 h-2.5 border-t border-r border-transparent group-hover:border-accent-ink transition" />

                        <div className="relative aspect-square w-full rounded-xl bg-white overflow-hidden flex items-center justify-center mb-3">
                          <img
                            src={img}
                            alt={preset.label}
                            className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                          />
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#F8FAFC]/95 border border-border-default text-[10px] font-mono font-medium text-brand-navy">
                            {tag}
                          </span>
                          <span className="opacity-0 group-hover:opacity-100 transition absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent text-brand-navy text-[10px] font-bold shadow-sm">
                            <span>Use</span>
                            <ArrowUpRight className="w-3 h-3" weight="bold" />
                          </span>
                        </div>

                        <div className="px-1">
                          <div className="text-xs font-bold text-text-primary truncate group-hover:text-brand-navy transition">
                            {preset.label}
                          </div>
                          <div className="text-[11px] text-text-tertiary mt-0.5 truncate">
                            {sub}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>

                  {/* Interactive Chain Quick-Strip */}
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <span className="text-[11px] font-medium text-text-tertiary mr-1">
                      Or start with:
                    </span>
                    {[
                      { key: "mcdonalds", label: "McDonald's", img: "mcdonalds.png" },
                      { key: "popeyes", label: "Popeyes", img: "popeyes.png" },
                      { key: "pandaexpress", label: "Panda Express", img: "pandaexpress.png" },
                      { key: "tacobell", label: "Taco Bell", img: "tacobell.png" },
                    ].map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => {
                          handleModeSwitch("restaurant");
                          handleCategoryChange(c.key);
                          showToast(`Selected ${c.label} packaging`);
                        }}
                        className="inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full bg-white border border-border-default hover:border-accent-ink hover:bg-accent-soft text-xs font-medium text-text-primary transition"
                      >
                        <img
                          src={`${API_BASE}/mockups/${c.img}`}
                          alt={c.label}
                          className="w-5 h-5 rounded-full object-cover border border-border-default bg-white"
                        />
                        <span>{c.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                turns.map((turn) => {
                  const isLatest = turn.id === activeTurnId;
                  const savedLabel = savedTurnIds[turn.primaryAsset.id];
                  const originalOption = turn.media.find(item => item.id === activeAsset?.id);
                  const focusedMedia = !isLatest || !activeAsset ? undefined : originalOption ?? {
                    id: activeAsset.id, imageUrl: `${API_BASE}${activeAsset.image_url}`, alt: activeAsset.item_name,
                    caption: activeAsset.item_name, metadata: mediaMetadata(activeAsset), filename: activeAsset.filename,
                  };

                  return (
                    <div key={turn.id} className="space-y-4">
                      {!!turn.briefing?.length && <BriefMessages messages={turn.briefing} />}
                      <div>
                          <AiResponseStream
                            userPrompt={turn.userPrompt}
                            thinkingLabel="Styling dish"
                            thinkingText={turn.thinkingText}
                            thinkingDurationMs={turn.thinkingDurationMs}
                            introText={turn.introText}
                            outroText={turn.outroText}
                            media={turn.media}
                            showActions={false}
                            batchId={turn.id}
                            batches={turns.map((batch, index) => ({ id: batch.id, label: `Batch ${index + 1} · ${batch.primaryAsset.item_name}`, media: batch.media }))}
                            onSelectMedia={id => { const photo = findPhoto(id); if (photo) chooseOption(photo.turn, photo.asset); }}
                            onUseMedia={id => { const photo = findPhoto(id); if (photo) usePhoto(photo.asset); }}
                            onEditMedia={id => { const photo = findPhoto(id); if (photo) chooseOption(photo.turn, photo.asset, true); }}
                            onSaveMedia={id => { const photo = findPhoto(id); if (photo) savePhoto(photo.asset); }}
                            activeSelection={activeAsset ? { id: activeAsset.id, imageUrl: `${API_BASE}${activeAsset.image_url}`, alt: activeAsset.item_name,
                              caption: activeAsset.item_name, metadata: mediaMetadata(activeAsset), filename: activeAsset.filename } : undefined}
                            inlineEdit={{
                              submit: runConversationalEdit,
                              error: errorMsg,
                              pending: isGenerating ? pendingPrompt : undefined,
                              demo: STUDIO_DEMO,
                              revert: turns.find(batch => batch.id === activeTurnId && batch.editHistory?.length)
                                ? () => { const current = turns.find(batch => batch.id === activeTurnId); if (current) revertPhotoEdit(current); } : undefined,
                              history: turns.find(batch => batch.id === activeTurnId)?.editMessages ?? [...(turns.find(batch => batch.id === activeTurnId)?.editHistory ?? []), activeAsset]
                                .flatMap(asset => asset?.editInstruction ? [{ id: asset.id, instruction: asset.editInstruction, status: "done" as const, imageUrl: `${API_BASE}${asset.image_url}` }] : []),
                            }}
                            selectedMediaId={focusedMedia?.id}
                            focusedMedia={focusedMedia}
                            collapseGallery={activeTurnId !== null && !isLatest}
                            onChangeSelection={focusedMedia && (turn.photoOptions?.length ?? 0) > 1 ? () => changePhotoSelection(turn) : undefined}
                            selectDisabled={isGenerating}
                          />
                      </div>

                      {isLatest && activeAsset && !isGenerating && (
                        <div className="pl-0 sm:pl-[42px]">
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-default bg-background-warm p-3">
                            <div className="min-w-0 text-xs text-text-secondary">
                              <strong className="block truncate text-brand-navy">{activeAsset.item_name}</strong>
                              {savedLabel ? <span className="inline-flex items-center gap-1"><CheckCircle className="h-3.5 w-3.5 text-accent-ink" />Saved to {savedLabel}</span>
                                : <span>Selected image</span>}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                            <StudioImageActions
                              image={{ imageUrl: `${API_BASE}${activeAsset.image_url}`, filename: activeAsset.filename }}
                              onUse={() => usePhoto(activeAsset)}
                              onEdit={() => chooseOption(turn, activeAsset, true)}
                              onSave={() => savePhoto(activeAsset)} />
                            {!!turn.editHistory?.length && (
                              <button type="button" title="Revert edit" aria-label="Revert edit" onClick={() => revertPhotoEdit(turn)}
                                className="inline-grid min-h-10 min-w-10 place-items-center rounded-full border border-border-default bg-white text-brand-navy hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                                <ArrowCounterClockwise className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}

              {briefMessages.length > 0 && <div role="log" aria-live="polite"><BriefMessages messages={briefMessages} /></div>}

              {isGenerating && (
                <div className="space-y-5">
                  {pendingPrompt && (
                    <div className="flex justify-end">
                      <p className="max-w-[82%] rounded-2xl border border-border-default bg-[#F8FAFC] px-4 py-2.5 text-[14px] leading-relaxed font-medium text-text-primary">
                        {pendingPrompt}
                      </p>
                    </div>
                  )}
                  <div className="pl-0 sm:pl-[42px]">
                    <ImageGeneration
                      prompt={pendingPrompt || "studio dish photography"}
                      resolution="2048 × 2048"
                    />
                  </div>
                </div>
              )}

              <div ref={feedBottomRef} />
            </div>
          </div>

          {/* Composer stays visible without covering messages or results. */}
          <div className="shrink-0 border-t border-slate-100 bg-white/95 px-3 pt-3 pb-3 sm:px-6 sm:pb-4">
            <div className="mx-auto flex w-full max-w-[52rem] flex-col">
              <AiPromptComposer
                promptText={promptText}
                onPromptTextChange={setPromptText}
                editingAsset={isEditMode ? activeAsset : null}
                onClearEditing={() => {
                  setIsEditMode(false);
                  setPromptText("");
                }}
                dishType={dishType}
                onModeSwitch={handleModeSwitch}
                category={category}
                onCategoryChange={handleCategoryChange}
                aspectRatio={aspectRatio}
                onAspectRatioChange={setAspectRatio}
                batchCount={batchCount}
                firstBatch={!turns.length}
                isClarifying={!!clarification}
                onBatchCountChange={setBatchCount}
                models={models}
                activeModel={activeModel}
                isModelReady={isModelReady}
                onSelectModel={(id) => {
                  persistModels(models, id);
                  showToast(
                    `Switched model to ${
                      models.find((m) => m.id === id)?.name || id
                    }`
                  );
                }}
                onOpenApiSettings={STUDIO_DEMO ? undefined : () => setShowApiModal(true)}
                config={config}
                isGenerating={isGenerating}
                onSubmit={handleComposerSubmit}
              />
            </div>
          </div>
          </div>
        </div>
      )}

      {/* LIBRARY CENTERED MODAL */}
      {activeDrawer === "library" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Studio Library"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveDrawer(null);
          }}
          className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <div className="w-full max-w-4xl h-[88vh] rounded-3xl bg-white flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="shrink-0 px-5 py-3 bg-white border-b border-border-default flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookmarkSimple className="w-4 h-4 text-accent-ink" weight="duotone" />
                <span className="text-sm font-bold text-brand-navy">
                  Studio Library
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F8FAFC] border border-border-default hover:border-primary text-brand-navy transition"
              >
                <X className="w-3.5 h-3.5" />
                <span>Back to Content</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <LibraryView
                items={libraryItems}
                onEditInStudio={handleEditFromLibrary}
                onBuildCard={(item) => {
                  setCardDraft({
                    title: item.assigned_title || item.item_name,
                    card_type:
                      item.assignment_type === "recipe" ? "recipe" : "food_hack",
                    chain_or_prep:
                      config?.restaurants?.[item.category]?.display_name ||
                      item.category ||
                      "",
                    image_url: item.image_url,
                  });
                  setMainView("studio");
                  setActiveDrawer(null);
                }}
                onDelete={handleDeleteLibraryItem}
              />
            </div>
          </div>
        </div>
      )}

      {/* BULK UPLOAD CENTERED MODAL */}
      {activeDrawer === "bulk" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Bulk Upload and PDF OCR"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveDrawer(null);
          }}
          className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <div className="w-full max-w-5xl h-[88vh] rounded-3xl bg-white flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="shrink-0 px-5 py-3 bg-white border-b border-border-default flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCsv className="w-4 h-4 text-accent-ink" weight="duotone" />
                <span className="text-sm font-bold text-brand-navy">
                  Bulk CSV Upload
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F8FAFC] border border-border-default hover:border-primary text-brand-navy transition"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <BulkRunnerView
                activeModel={activeModel}
                config={config}
                onCardUploaded={(card) => {
                  setSavedCards((prev) => {
                    const exists = prev.some((c) => c.id === card.id);
                    return exists
                      ? prev.map((c) => (c.id === card.id ? card : c))
                      : [card, ...prev];
                  });
                }}
                onBuildCard={(row) => {
                  setCardDraft({
                    title: row.item_name,
                    card_type:
                      row.dish_type === "home_cook" ? "recipe" : "food_hack",
                    chain_or_prep:
                      config?.restaurants?.[row.category]?.display_name ||
                      row.category ||
                      "",
                    image_url: row.image_url,
                  });
                  setMainView("studio");
                  setActiveDrawer(null);
                }}
                onToast={showToast}
              />
            </div>
          </div>
        </div>
      )}

      {/* Save / Assign to Library Modal */}
      <SaveLibraryModal
        open={showSaveModal}
        onClose={() => setShowSaveModal(false)}
        asset={assetToSave || activeAsset}
        onSaved={(item) => {
          setLibraryItems((prev) => [item, ...prev]);
          const targetAsset = assetToSave || activeAsset;
          if (targetAsset) {
            setSavedTurnIds((prev) => ({
              ...prev,
              [targetAsset.id]:
                item.assignment_type === "library"
                  ? "Studio Library"
                  : item.assigned_title,
            }));
          }
          showToast(
            item.assignment_type === "library"
              ? "Saved to Studio Library"
              : `Assigned to ${item.assigned_title}`
          );
        }}
      />

      {/* API & Custom Models Modal */}
      <ApiModelsModal
        open={!STUDIO_DEMO && showApiModal}
        onClose={() => setShowApiModal(false)}
        models={models}
        activeModelId={activeModelId}
        envStatus={config?.env_status}
        onSelectModel={(id) => {
          persistModels(models, id);
          showToast(
            `Switched active model to ${
              models.find((m) => m.id === id)?.name || id
            }`
          );
        }}
        onSaveModel={(saved) => {
          const exists = models.some((m) => m.id === saved.id);
          const next = exists
            ? models.map((m) => (m.id === saved.id ? saved : m))
            : [...models, saved];
          persistModels(next, saved.id);
          showToast(`Saved "${saved.name}" as active model`);
        }}
        onDeleteModel={(id) => {
          const next = models.filter((m) => m.id !== id);
          const nextActive =
            activeModelId === id ? next[0]?.id || "" : activeModelId;
          persistModels(next, nextActive);
          showToast("Removed custom model");
        }}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 right-6 z-50 px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-semibold flex items-center gap-2 border border-primary-hover"
        >
          <CheckCircle className="w-4 h-4 text-accent" weight="fill" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
