import { foodArtworkClass } from "@/components/foodArtworkPolicy";
import { FoodArtwork } from "@/components/FoodArtwork";
import { Input } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { CandidateSkeleton, ImageCandidateGallery } from "./components/ImageFlowGuide";
import { InlinePhotoMessage, PhotoAssistantMessage } from "./components/InlinePhotoMessage";
import { PhotoCanvas, PhotoChat } from "./components/PhotoRefinement";
import { emptyLocation, LocationSetupDialog, RestaurantStyleDialog, type LocationBrief } from "./components/LocationSetup";
import { nameKey } from "./promptSystem/restaurantStore";
import { ANGLE_BY_FOOD } from "./promptSystem/buildPrompt";
import { useContentItems } from "@/state/contentStore";
import { getRestaurantSetup, isReadyRestaurantSetup } from "./promptSystem/restaurantSetups";
import { canEditStudioCard } from "./reviewBridge";
import { mergeTemplateCatalog, publishedCatalogTemplates } from "./catalogTemplates";
import { compileStudioPrompt, studioPresentation, editConstraintMessage, resolveBrief, type VisualBrief } from "./studioBrief";
import { studioFetch as fetch, STUDIO_DEMO } from "@/studio/demoApi";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  Warning,
  CheckCircle,
  Check,
  X,
  BookmarkSimple,
  Plus,
  ArrowUpRight,
  ArrowLeft,
  Sparkle,
  ArrowCounterClockwise,
  Camera,
  FileCsv,
  MagnifyingGlass,
  ClockCounterClockwise,
} from "@/theme/AdminGlyphs";
import { AiPromptComposer } from "@/studio/ui/ai-prompt-composer";
import AiResponseStream, {
  AiSampleMedia,
} from "@/studio/ui/ai-response-stream";
import { StudioImageActions } from "@/studio/ui/studio-image-actions";
import { ImageGeneration } from "@/studio/ui/image-generation";
import ApiModelsModal from "./components/ApiModelsModal";
import BulkRunnerView, { type BulkDraftSession } from "./components/BulkRunnerView";
import { ModalSurface } from "@/components/ui/ModalSurface";
import SaveLibraryModal from "./components/SaveLibraryModal";
import LibraryView from "./components/LibraryView";
import CardStudioView from "./components/CardStudioView";
import WorkspaceOverview from "./components/WorkspaceOverview";
import RestaurantPrompts from "./components/RestaurantPrompts";
import { withPromptRestaurants } from "./promptSystem/studioRestaurants";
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
type EditMessage = { id: string; instruction: string; status: "pending" | "done" | "failed"; imageUrl?: string; asset?: SessionAsset; error?: string };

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
  sourceOptionId?:string;
  variantEdits?: Record<string,{asset:SessionAsset; history:SessionAsset[]; messages:EditMessage[]}>;
}

type Clarification = { question: string; missing: "dish" | "form" | "ingredients"; original: string; answers: Partial<Record<"dish" | "form" | "ingredients", string>> };
type SavedConversation = { scope?:string; promptText?:string; clarification?:Clarification|null; briefMessages?:BriefMessage[]; hasSubmittedBrief?:boolean; isEditMode?:boolean; aspectRatio?:"1:1"|"4:5"; batchCount?:1|2|4; seed?:number; draftLocation?:LocationBrief; locationStyleSaved?:boolean; id: string; updatedAt: number; title: string; turns: ConversationTurn[]; activeTurnId: string | null; activeAsset: SessionAsset | null; dishType: "restaurant" | "home_cook"; category: string };
const HISTORY_KEY = "forkthis-image-conversations-v1";
function readConversations(): { items: SavedConversation[]; unreadable: boolean } {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]");
    if (!Array.isArray(value) || value.some(item => !item || typeof item.id !== "string" || !Array.isArray(item.turns))) return { items: [], unreadable: true };
    // Legacy unscoped history is preserved, but never attached to a new card.
    const validAsset=(asset:unknown):boolean=>{if(!asset||typeof asset!=="object")return false;const a=asset as SessionAsset;return typeof a.id==="string"&&typeof a.item_name==="string"&&typeof a.image_url==="string"&&a.image_url.startsWith("/")&&!a.image_url.startsWith("//")&&!!a.metadata&&typeof a.seed==="number";};
    const validMessages=(messages:unknown):boolean=>messages===undefined||Array.isArray(messages)&&messages.every(m=>m&&typeof m.id==="string"&&typeof m.instruction==="string"&&["pending","done","failed"].includes(m.status)&&(m.asset===undefined||validAsset(m.asset)));
    if(value.some(item=>item.scope!==undefined&&(typeof item.scope!=="string"||!(item.scope==="standalone"||item.scope.startsWith("card:")||item.scope.startsWith("unattached:"))||typeof item.title!=="string"||!['restaurant','home_cook'].includes(item.dishType)||typeof item.category!=="string"||item.activeAsset!==null&&!validAsset(item.activeAsset)||item.turns.some((t:ConversationTurn)=>!t||typeof t.id!=="string"||typeof t.userPrompt!=="string"||!validAsset(t.primaryAsset)||!Array.isArray(t.media)||t.photoOptions!==undefined&&(!Array.isArray(t.photoOptions)||!t.photoOptions.every(validAsset))||!validMessages(t.editMessages)||t.editHistory!==undefined&&(!Array.isArray(t.editHistory)||!t.editHistory.every(validAsset))||t.variantEdits!==undefined&&(!t.variantEdits||typeof t.variantEdits!=="object"||Object.values(t.variantEdits).some(v=>!v||!validAsset(v.asset)||!Array.isArray(v.history)||!v.history.every(validAsset)||!validMessages(v.messages))))))) return {items:[],unreadable:true};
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

const FORM_CHOICES = ["Bowl or plate", "Wrap or sandwich"] as const;
function FormReplyChoices({value,onChange}:{value:string;onChange:(value:string)=>void}) {
  return <div role="group" aria-label="Food form suggestions" className="flex flex-wrap gap-2">
    {FORM_CHOICES.map(option=>{
      const selected=value.trim()===option;
      return <button type="button" key={option} aria-pressed={selected} onClick={()=>onChange(option)} className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary ${selected?"border-accent-button bg-accent-button text-on-accent-button":"border-border-default bg-white text-brand-navy hover:border-accent-button"}`}>
        <span aria-hidden className="grid size-3.5 shrink-0 place-items-center">{selected&&<Check size={14}/>}</span>{option}
      </button>
    })}
  </div>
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
    meta.camera_angle === "eye_level_0deg" ? "Low three-quarter" : "Overhead",
    meta.aspect_ratio, meta.output_format?.toUpperCase(), `Seed ${asset.seed}`,
  ].filter(Boolean).join(" · ");
}

export default function ForkThisStudioPage({onSubmittedToReview, editCardId, onExitReviewEditor, startInCreator=false, onExitCreator}: {onSubmittedToReview?:(reviewId:string)=>void;editCardId?:string;onExitReviewEditor?:()=>void;startInCreator?:boolean;onExitCreator?:()=>void} = {}) {
  const [config, setConfig] = useState<StudioConfig | null>(null);
  const reviewAvailable = STUDIO_DEMO && new URLSearchParams(location.search).get("review") === "creation";
  const [proposed, setProposed] = useState(STUDIO_DEMO);
  const approvedFlow = STUDIO_DEMO && proposed;
  const [draftLocation, setDraftLocation] = useState<LocationBrief | undefined>();
  const [composerLocation, setComposerLocation] = useState<LocationBrief | null>(null);
  const [locationStyleSaved, setLocationStyleSaved] = useState(false);
  const [styleDialogOpen,setStyleDialogOpen]=useState(false);
  const [cardTitleContext,setCardTitleContext]=useState("");
  const [mainView, setMainView] = useState<"studio" | "overview">(startInCreator?"studio":"overview");
  const [creatorType,setCreatorType]=useState<"food_hack"|"recipe"|null>(null);
  useEffect(()=>{if(mainView==="overview")setCreatorType(null)},[mainView]);
  const creatorHeading=useRef<HTMLHeadingElement>(null)
  const createControl=useRef<HTMLButtonElement>(null)
  const previousView=useRef(mainView)
  useEffect(()=>{if(startInCreator)setMainView("studio")},[startInCreator])
  useEffect(()=>{
    if(onExitReviewEditor)return;
    if(mainView==="studio"){const heading=creatorHeading.current??document.querySelector<HTMLHeadingElement>("[data-creator-entry-heading]");heading?.closest("header")?.scrollIntoView?.({block:"start"});heading?.focus({preventScroll:true})}
    else if(previousView.current==="studio")createControl.current?.focus()
    previousView.current=mainView
  },[mainView,onExitReviewEditor])
  const [activeDrawer, setActiveDrawer] = useState<
    null | "image_studio" | "library" | "bulk"
  >(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const bulkDraft = useRef<BulkDraftSession | null>(null);
  const storeBulkDraft = useCallback((draft: BulkDraftSession) => { bulkDraft.current = draft; }, []);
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
    locationBrief?: LocationBrief;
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
  const [batchCount, setBatchCount] = useState<1 | 2 | 4>(1);
  const [seed, setSeed] = useState<number>(1);

  // Modals
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [assetToSave, setAssetToSave] = useState<SessionAsset | null>(null);

  // Conversation Stream & Library state
  const [isGenerating, setIsGenerating] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string>("");
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [conversationId, setConversationId] = useState(newConversationId);
  const [conversationScope,setConversationScope]=useState("standalone");
  const draftScope=useRef(newConversationId());
  const savedDraftId=useRef<string|null>(null);
  const [loadedHistory] = useState(()=>STUDIO_DEMO?readConversations():{items:[],unreadable:false});
  const [conversations, setConversations] = useState<SavedConversation[]>(loadedHistory.items);
  const [showHistory, setShowHistory] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [historyStorageError, setHistoryStorageError] = useState(loadedHistory.unreadable);
  const [activeTurnId, setActiveTurnId] = useState<string | null>(null);
  const [clarification, setClarification] = useState<Clarification | null>(null);
  const [activeAsset, setActiveAsset] = useState<SessionAsset | null>(null);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [savedTurnIds, setSavedTurnIds] = useState<Record<string, string>>({});
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const historyGroups = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    return conversations.filter(item => (imageStudioReturnToCard ? item.scope===conversationScope : item.scope==="standalone"||item.scope?.startsWith("unattached:")) && `${item.title} ${item.turns.map(turn => `${turn.userPrompt} ${(turn.editMessages ?? []).map(message => message.instruction).join(" ")}`).join(" ")}`.toLowerCase().includes(query))
      .reduce<{ label: string; items: SavedConversation[] }[]>((groups, item) => {
        const label = historyGroup(item.updatedAt);
        const group = groups.find(entry => entry.label === label);
        if (group) group.items.push(item); else groups.push({ label, items: [item] });
        return groups;
      }, []);
  }, [conversations, historySearch,conversationScope,imageStudioReturnToCard]);

  useEffect(() => {
    if (!STUDIO_DEMO || (!turns.length && !promptText.trim() && !clarification && !pendingPrompt)) return;
    const snapshot: SavedConversation = { scope:conversationScope, id: conversationId, updatedAt: Date.now(), title: turns[0]?.primaryAsset.item_name || clarification?.original || promptText.trim() || pendingPrompt || "Untitled conversation", turns, activeTurnId, activeAsset, dishType, category, promptText:promptText||(!turns.length?pendingPrompt:""), clarification, briefMessages, hasSubmittedBrief, isEditMode, aspectRatio,batchCount,seed,draftLocation,locationStyleSaved };
    setConversations(previous => [snapshot, ...previous.filter(item => item.id !== conversationId)]);
  }, [turns, conversationId, activeTurnId, activeAsset, dishType, category,conversationScope,promptText,clarification,briefMessages,hasSubmittedBrief,isEditMode,aspectRatio,batchCount,seed,draftLocation,locationStyleSaved,pendingPrompt]);
  useEffect(() => {
    if (!STUDIO_DEMO || loadedHistory.unreadable) return;
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(conversations)); setHistoryStorageError(false); }
    catch { setHistoryStorageError(true); }
  }, [conversations, loadedHistory.unreadable]);

  const feedBottomRef = useRef<HTMLDivElement>(null);
  const imageStudioDialog = useRef<HTMLDivElement>(null);
  const imageStudioClose = useRef<HTMLButtonElement>(null);
  const historySidebar = useRef<HTMLElement>(null);
  const historySearchInput = useRef<HTMLInputElement>(null);

  const inline = approvedFlow && mainView === "studio" && imageStudioReturnToCard;
  const [wideStudio,setWideStudio]=useState(()=>Boolean(window.matchMedia?.('(min-width: 1024px)').matches));
  useEffect(()=>{
    const query=window.matchMedia?.('(min-width: 1024px)');
    if(!query)return;
    const update=()=>setWideStudio(query.matches);
    update();
    query.addEventListener?.("change",update);
    return()=>query.removeEventListener?.("change",update);
  },[]);
  const persistentHistory=approvedFlow&&!inline&&wideStudio;
  const historyVisible=persistentHistory||showHistory;
  const overlayHistory=showHistory&&!persistentHistory;
  const openHistory=()=>{if(persistentHistory)historySearchInput.current?.focus();else setShowHistory(true)};
  const standaloneStudioOpen=approvedFlow&&!inline&&activeDrawer==="image_studio";

  // Use one conversation canvas for standalone and embedded review workflows.
  const conversationFirst = approvedFlow;
  const cancelPhotoEdit = useCallback(() => {
    if (isGenerating) return;
    const editButton = conversationFirst ? imageStudioDialog.current?.querySelector<HTMLButtonElement>('[data-editing="true"] button[data-edit-image]') : null;
    setIsEditMode(false);
    setPromptText("");
    setErrorMsg(null);
    if(editButton)requestAnimationFrame(()=>{
      if(imageStudioDialog.current?.querySelector('[data-photo-editor="viewing"]'))editButton.focus({preventScroll:true});
    });
  }, [conversationFirst,isGenerating]);
  useEffect(() => {
    if (overlayHistory) historySearchInput.current?.focus();
  }, [overlayHistory]);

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
        setConfig(withPromptRestaurants(data));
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
        const editId = STUDIO_DEMO ? editCardId || new URLSearchParams(location.search).get("edit") : null;
        if(editId){const match = (data.cards as ConsumerCard[]).find(card=>card.id===editId);if(match){setSelectedCard({...match});setMainView("studio");}}
        setCatalogStatus("ready");
      })
      .catch(() => setCatalogStatus("unavailable"));
  }, []);

  useEffect(() => {
    if (!activeDrawer || showRestaurantPrompts) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open]")) {
        if (showSaveModal) setShowSaveModal(false);
        else if (showApiModal) setShowApiModal(false);
        else if (activeDrawer === "image_studio" && overlayHistory) setShowHistory(false);
        else if (activeDrawer === "image_studio" && conversationFirst && isEditMode) {
          if (!isGenerating) cancelPhotoEdit();
        }
        else if (activeDrawer !== "bulk" || !bulkBusy) setActiveDrawer(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeDrawer, showSaveModal, showApiModal, showRestaurantPrompts, overlayHistory, bulkBusy, conversationFirst, isEditMode, isGenerating, cancelPhotoEdit]);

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
    if(conversationFirst){const log=feedBottomRef.current?.closest('[role="log"]');if(log)log.scrollTop=log.scrollHeight;}
    else feedBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns.length, isGenerating, briefMessages,conversationFirst]);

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
    setDraftLocation(undefined);
    setComposerLocation(null);
    setLocationStyleSaved(false);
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
    const label=config?.restaurants?.[nextCat]?.display_name;
    const profile=label?getRestaurantSetup(label):undefined;
    setDraftLocation(isReadyRestaurantSetup(profile)&&promptText.trim().toLowerCase().startsWith(profile.dish.trim().toLowerCase())?profile:undefined);
    setLocationStyleSaved(false);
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
        let responses = await Promise.all(
          seeds.map(async (s, index) => {
            const placement = studioPresentation(brief, index);
            const res = await fetch(`${API_BASE}/api/generate`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                item_name: derivedTitle,
                ...(STUDIO_DEMO?{demo_preview:true,food_type:placement.foodType}:{}),
                category,
                visual_description: brief.visibleDetails || derivedTitle,
                main_packaging: placement.mainPackaging,
                composition_option: placement.option,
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
              ...(STUDIO_DEMO && !data.demo_sample_title ? { prompt_compiled: compileStudioPrompt(brief, index, aspectRatio) } : {}),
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

        if(STUDIO_DEMO)responses=Array.from(new Map(responses.map(asset=>[asset.image_url,asset])).values());
        const angleLabel =
          cameraAngle === "overhead_90deg"
            ? "90° Overhead Bird's-Eye"
            : "Low three-quarter";
        const thinkingText = STUDIO_DEMO ? "Selecting matching pre-rendered illustrative examples. No live image generation." : [
          `Compiling ForkThis! Studio brief for "${derivedTitle}":`,
          `1. Mode & Vessel: ${activeVesselLabel} (${dishType === "restaurant" ? "unbranded QSR packaging, zero logos" : "matte white ceramic dishware"}).`,
          `2. Camera Geometry: Locked to ${angleLabel} at ${aspectRatio} aspect ratio.`,
          `3. Lighting & Surface: Soft diffuse neutral light; no harsh shadows, just a faint contact shadow on a flat #F7F7F7 backdrop.`,
        ].join("\n\n");

        const media: AiSampleMedia[] = responses.map((r, idx) => ({
          id: r.id,
          imageUrl: `${API_BASE}${r.image_url}`,
          alt: `${r.demo_sample_title??r.item_name} — ${r.demo_sample_title?"Demo placeholder":STUDIO_DEMO?"Illustrative example":"Studio Render"} ${idx + 1}`,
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
          introText: STUDIO_DEMO ? "Review the illustrative sample photo. It is not a new generation or verified restaurant product." : `Your ${derivedTitle} photo is ready.`,
          outroText: "",
          media,
          primaryAsset: responses[0],
          photoOptions: responses,
          sourceOptionId: responses[0].id,
          brief,
        };

        setTurns((prev) => [...prev, newTurn]);
        // Keep a single result selected, but entering editing always requires an explicit action.
        const singleConversation = conversationFirst && responses.length === 1;
        setActiveTurnId(singleConversation ? newTurn.id : null);
        setActiveAsset(singleConversation ? responses[0] : null);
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
      conversationFirst,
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
          ...(STUDIO_DEMO&&sourceAsset.demo_sample_title?{demo_sample_title:sourceAsset.demo_sample_title}:{}),
          instruction,
          item_name: sourceAsset.item_name,
          category: sourceAsset.category,
          dish_type: sourceAsset.dish_type,
          camera_angle: sourceAsset.metadata.camera_angle,
          compiled_prompt: sourceAsset.prompt_compiled || (latestTurn.brief ? compileStudioPrompt(latestTurn.brief, 0, sourceAsset.metadata.aspect_ratio) : ""),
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
        editMessages: (turn.editMessages ?? []).map(message => message.id === messageId ? { ...message, status: "done", imageUrl: `${API_BASE}${editedAsset.image_url}`, asset: editedAsset } : message),
      } : turn));
      setActiveAsset(editedAsset);
      if (conversationFirst) setIsEditMode(false);
      setSeed(nextSeed + 1);
      showToast("Image updated");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Conversational edit failed.";
      setTurns(prev => prev.map(turn => turn.id === latestTurn.id ? { ...turn, editMessages: (turn.editMessages ?? []).map(entry => entry.id === messageId ? { ...entry, status: "failed", error: message } : entry) } : turn));
      setErrorMsg(message);
      if (conversationFirst) setPromptText(instruction);
    } finally {
      setIsGenerating(false);
      setPendingPrompt("");
    }
  }, [activeAsset, activeTurnId, turns, isGenerating, activeModel, conversationFirst]);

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
    // Returning to the gallery preserves the current edit and history.
    setActiveAsset(turn.primaryAsset);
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
      restaurant: draftLocation?.name ?? config?.restaurants?.[category]?.display_name.replace(/ Style$/, ""), answers,
      ...(draftLocation && {presetAngle: ANGLE_BY_FOOD[draftLocation.foodType]==="horizontal"?"eye_level_0deg" as const:"overhead_90deg" as const}),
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
    const brief = approvedFlow && draftLocation ? { ...resolved.brief, restaurant: draftLocation.name,
      packaging: draftLocation.packaging, foodType:draftLocation.foodType,
      cameraAngle:ANGLE_BY_FOOD[draftLocation.foodType] === "horizontal" ? "eye_level_0deg" as const : "overhead_90deg" as const } : resolved.brief;
    void runGeneration(seed, brief, original, briefing);
  }

  useEffect(()=>{
    if(pendingAutoGeneration.current && activeDrawer==="image_studio" && !isGenerating && promptText.trim() && config){pendingAutoGeneration.current=false;handleComposerSubmit();}
  },[activeDrawer,isGenerating,promptText,config]);

  function chooseOption(turn: ConversationTurn, asset: SessionAsset, refine = false) {
    if (isGenerating) return;
    const source=turn.photoOptions?.find(option=>option.id===asset.id||turn.variantEdits?.[option.id]?.asset.id===asset.id)?.id ?? (asset.id===turn.primaryAsset.id?turn.sourceOptionId:undefined) ?? asset.id;
    const priorSource=turn.sourceOptionId ?? turn.photoOptions?.[0]?.id ?? turn.primaryAsset.id;
    const variants={...turn.variantEdits,[priorSource]:{asset:turn.primaryAsset,history:turn.editHistory??[],messages:turn.editMessages??[]}};
    const restore=variants[source]; const selected=restore?.asset??asset;
    setActiveTurnId(turn.id);
    setActiveAsset(selected);
    setTurns(prev => prev.map(t => t.id===turn.id ? {...t,primaryAsset:selected,sourceOptionId:source,variantEdits:variants,editHistory:restore?.history??[],editMessages:restore?.messages??[]} : t));
    setIsEditMode(refine);
    if (refine) {
      if(conversationFirst)requestAnimationFrame(()=>imageStudioDialog.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus({preventScroll:true}));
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
      const target = selectedCard?.id ?? savedDraftId.current;
      const expected=target?`card:${target}`:`unattached:${draftScope.current}`;
      if(conversationScope!==expected){showToast("This session belongs to a different draft. Resume it from its original dish.");return;}
      setSelectedPhoto({ image_url: asset.image_url, filename: asset.filename, nonce: Date.now() });
      if(asset.demo_sample_title)showToast("Demo sample attached to this local draft. It does not depict the requested dish.");
    } else {
      draftScope.current=newConversationId();savedDraftId.current=null;setSelectedCard(null);setSelectedPhoto(null);
      setCardDraft({
        title: asset.item_name,
        card_type: asset.dish_type === "home_cook" ? "recipe" : "food_hack",
        chain_or_prep: asset.dish_type === "home_cook" ? "" : draftLocation?.name || config?.restaurants?.[asset.category]?.display_name || asset.category || "",
        image_url: asset.image_url,
        ...(draftLocation && !locationStyleSaved ? { locationBrief: draftLocation } : {}),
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
    setPendingPrompt("");
  }

  function startNewImageChat(){
    resetImageConversation();
    if(!imageStudioReturnToCard)setConversationScope("standalone");
    setHistorySearch("");
  }

  const pendingAutoGeneration=useRef(false);

  function openSavedConversation(saved: SavedConversation) {
    if(isGenerating) return;
    pendingAutoGeneration.current=false;
    setConversationScope(saved.scope ?? "standalone");
    const restored = saved.turns.map(turn => ({ ...turn, editMessages: turn.editMessages?.map(message => message.status === "pending" ? { ...message, status: "failed" as const, error: "This edit was interrupted. Send it again to retry." } : message) }));
    setConversationId(saved.id);
    setTurns(restored);
    setActiveTurnId(saved.activeTurnId);
    setActiveAsset(saved.activeAsset);
    setDishType(saved.dishType);
    setCategory(saved.category);
    setHasSubmittedBrief(saved.hasSubmittedBrief ?? Boolean(saved.turns.length));
    setClarification(saved.clarification ?? null);
    setBriefMessages(saved.briefMessages ?? []);
    setErrorMsg(null);
    setPromptText(saved.promptText ?? "");
    setIsEditMode(saved.isEditMode ?? false);
    setAspectRatio(saved.aspectRatio ?? "1:1"); setBatchCount(saved.batchCount ?? 1); setSeed(saved.seed ?? 1);
    setDraftLocation(saved.draftLocation);setLocationStyleSaved(saved.locationStyleSaved ?? false);
    setShowHistory(false);
  }

  function openImageStudioWithPrefill(prefill?: {
    title: string;
    card_type: "food_hack" | "recipe";
    chain_or_prep: string;
    description: string;
    locationBrief?: LocationBrief;
    promptOverride?: string;
    autoGenerate?: boolean;
  }) {
    if(isGenerating) {showToast("Finish the current image request first");return;}
    const cardId=selectedCard?.id ?? savedDraftId.current;
    const scope = prefill ? cardId?`card:${cardId}`:`unattached:${draftScope.current}` : "standalone";
    const resume=STUDIO_DEMO ? conversations.find(item=>item.scope===scope):undefined;
    setConversationScope(scope);setImageStudioReturnToCard(Boolean(prefill));
    if(resume){openSavedConversation(resume);setCardTitleContext(prefill?.title||"");setComposerLocation(null);setStyleDialogOpen(false);setActiveDrawer("image_studio");return;}
    resetImageConversation();setAspectRatio("1:1");setBatchCount(1);setSeed(1);
    setDraftLocation(prefill?.locationBrief);
    setComposerLocation(null);
    setLocationStyleSaved(false);
    setStyleDialogOpen(false);
    setCardTitleContext(prefill?.title||"");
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
      const composed = prefill.promptOverride ?? [prefill.title, prefill.description]
        .filter((s) => s && s.trim().length > 0)
        .join(" — ");
      setPromptText(composed || "");
      pendingAutoGeneration.current=Boolean(prefill.autoGenerate);
      setImageStudioReturnToCard(true);
    } else {
      pendingAutoGeneration.current=false;setDishType("restaurant");setCategory("chipotle");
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
    if(isGenerating) return;
    resetImageConversation();
    setConversationScope("standalone");setDraftLocation(undefined);setLocationStyleSaved(false);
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

  const focusPhotoLauncher = () => requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('[data-review-image-launcher]')?.focus({preventScroll:true}));
  const selectedTurn = approvedFlow && isEditMode && activeDrawer === "image_studio" && activeAsset ? turns.find(t=>t.id===activeTurnId) : undefined;
  const selectionCanvas = selectedTurn && activeAsset ? <PhotoCanvas asset={activeAsset} candidates={selectedTurn.photoOptions ?? []} busy={isGenerating}
    onSwitch={a=>chooseOption(selectedTurn,a,true)} onBack={()=>{changePhotoSelection(selectedTurn);requestAnimationFrame(()=>imageStudioDialog.current?.querySelector<HTMLButtonElement>('button[aria-label^="Select image"]')?.focus())}} onCancel={()=>{changePhotoSelection(selectedTurn);if(inline){setActiveDrawer(null);focusPhotoLauncher()}}} onApply={()=>{usePhoto(activeAsset);if(inline)focusPhotoLauncher()}} /> : null;
  const selectionChat = selectedTurn && activeAsset ? <PhotoChat embedded={inline} key={selectedTurn.id} asset={activeAsset} busy={isGenerating} history={selectedTurn.editMessages ?? []}
    canUndo={Boolean(selectedTurn.editHistory?.length)} error={errorMsg} onSend={runConversationalEdit} onUndo={()=>revertPhotoEdit(selectedTurn)} onSave={()=>savePhoto(activeAsset)} /> : null;
  const directRefinement = Boolean(approvedFlow && !inline && selectedTurn && activeAsset);
  const composerControls = (
              <AiPromptComposer
                lockedContext={inline}
                conversationFirst={conversationFirst}
                promptText={promptText}
                onPromptTextChange={setPromptText}
                editingAsset={isEditMode ? activeAsset : null}
                onClearEditing={cancelPhotoEdit}
                dishType={dishType}
                onModeSwitch={handleModeSwitch}
                category={category}
                onCategoryChange={handleCategoryChange}
                restaurantLabel={draftLocation?.name}
                onAddRestaurant={approvedFlow && !isEditMode && dishType === "restaurant" ? query=>{setComposerLocation({...emptyLocation(),name:query,dish:promptText.split(" — ")[0].slice(0,120)});setTimeout(()=>feedBottomRef.current?.scrollIntoView({block:"end"}),100)} : undefined}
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
  );
  const imageStudio = activeDrawer === "image_studio" ? (
<div
          ref={imageStudioDialog}
          role={inline ? "region" : "dialog"}
          aria-modal={inline||persistentHistory ? undefined : true}
          data-standalone-studio-dialog={standaloneStudioOpen?"true":undefined}
          aria-label="Image Studio"
          onKeyDown={e => {
            if (inline || persistentHistory || e.key !== "Tab" || showSaveModal || showApiModal) return;
            if ((e.target as HTMLElement).closest('[role="dialog"]') !== imageStudioDialog.current) return;
            const scope = overlayHistory ? historySidebar.current : e.currentTarget;
            const controls = [...(scope ?? e.currentTarget).querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]")]
              .filter(node => node.getClientRects().length > 0);
            const first = controls[0], last = controls.at(-1);
            if ((e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
              e.preventDefault();
              (e.shiftKey ? last : first)?.focus();
            }
          }}
          className={inline ? "relative flex w-full min-w-0 overflow-hidden rounded-xl border border-border-default bg-white" : "fixed inset-0 z-40 flex h-dvh w-screen overflow-hidden bg-white"}
        >
          {overlayHistory && <button type="button" aria-label="Close chat history backdrop" onClick={() => setShowHistory(false)} className="absolute inset-0 z-10 bg-slate-900/30" />}
          <aside ref={historySidebar} id="studio-chat-history" hidden={!historyVisible} aria-label="Chat history" className={`${historyVisible ? "flex" : "hidden"} flex-col border-r border-border-divider bg-[#F8F9FB] ${persistentHistory?"relative z-auto w-64 shrink-0":"absolute inset-y-0 left-0 z-20 w-[min(86vw,300px)] shadow-xl"}`}>
            <div className="flex items-center justify-between gap-2 px-5 pb-4 pt-5"><div className="flex items-center gap-2.5"><span className="grid size-9 place-items-center rounded-xl bg-white text-primary shadow-sm"><ClockCounterClockwise size={19} aria-hidden="true" /></span><div><p className="text-sm font-semibold text-brand-navy">Chat history</p><p className="text-xs text-slate-500">Image Studio</p></div></div>{!persistentHistory&&<button type="button" aria-label="Close chat history" onClick={() => setShowHistory(false)} className="grid size-10 place-items-center rounded-lg text-text-secondary hover:bg-background-warm"><X size={17} /></button>}</div>
            <div className="px-4"><button type="button" disabled={isGenerating} onClick={startNewImageChat} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border-default bg-white px-4 text-sm font-semibold text-brand-navy hover:bg-primary-soft disabled:opacity-40"><Plus size={16} aria-hidden="true" /> New chat</button>
              <label className="relative mt-4 block"><span className="sr-only">Search conversations</span><MagnifyingGlass size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><Input ref={historySearchInput} type="search" value={historySearch} onChange={e => setHistorySearch(e.target.value)} placeholder="Search conversations" className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-brand-navy placeholder:text-slate-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" /></label></div>
            <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5">
              {historyStorageError && <p className="mb-3 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">Browser history storage could not be read or is full. New conversations may not be saved.</p>}
              {conversations.filter(item=>imageStudioReturnToCard?item.scope===conversationScope:item.scope==="standalone"||item.scope?.startsWith("unattached:")).length === 0 ? <div className="px-2 py-5 text-sm leading-relaxed text-slate-500">Your image conversations will appear here.</div> : historyGroups.length === 0 ? <div className="px-2 py-5 text-sm text-slate-500">No matching conversations. <button type="button" onClick={() => setHistorySearch("")} className="font-semibold text-primary underline">Clear search</button></div> : historyGroups.map(group => <section key={group.label} aria-label={group.label} className="mb-5"><h3 className="mb-2 px-2 text-xs font-semibold text-slate-500">{group.label}</h3><div className="space-y-1">{group.items.map(item => {
                const lastTurn = item.turns.at(-1);
                const lastMessage = lastTurn?.editMessages?.at(-1)?.instruction || lastTurn?.userPrompt || item.promptText || "Image conversation";
                return <button key={item.id} type="button" disabled={isGenerating} onClick={() => openSavedConversation(item)} aria-current={item.id === conversationId ? "true" : undefined} className={`group flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40 ${item.id === conversationId ? "bg-white shadow-sm ring-1 ring-slate-200" : "hover:bg-white"}`}>
                  {item.activeAsset||lastTurn ? <FoodArtwork src={`${API_BASE}${item.activeAsset?.image_url ?? lastTurn?.primaryAsset.image_url}`} alt="" className="size-11 shrink-0 rounded-lg" /> : <Camera size={24} aria-hidden/>}<span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-brand-navy">{item.title}</span><span className="mt-0.5 block truncate text-xs text-slate-500">{lastMessage}</span></span>
                </button>;
              })}</div></section>)}
            </div><p className="border-t border-slate-200 px-5 py-4 text-xs leading-relaxed text-slate-500">Saved in this browser only. Image links may expire. Unattached drafts can be resumed here without changing another card.</p>
          </aside>
          {approvedFlow && composerLocation && <LocationSetupDialog options={Object.values(config?.restaurants ?? {}).map(r=>r.display_name.replace(/ Style$/i,""))} draft={composerLocation} onChange={setComposerLocation} onCancel={()=>{setComposerLocation(null);requestAnimationFrame(()=>imageStudioDialog.current?.querySelector<HTMLInputElement>('[aria-label="Restaurant preset"]')?.focus());}} onUse={brief=>{setDraftLocation(brief);setConfig(current=>current&&withPromptRestaurants(current));setCategory(nameKey(brief.name));setDishType("restaurant");setLocationStyleSaved(false);setPromptText(promptText.trim().toLowerCase().startsWith(brief.dish.trim().toLowerCase())?promptText:[brief.dish,promptText].filter(Boolean).join(" — "));setComposerLocation(null);setClarification(null);requestAnimationFrame(()=>imageStudioDialog.current?.querySelector<HTMLTextAreaElement>('[aria-label="Describe your dish"]')?.focus());showToast("Restaurant saved in this browser");}} onUseExisting={(name,profile,created)=>{if(created)showToast("Restaurant saved in this browser");setConfig(current=>current&&withPromptRestaurants(current));const key=Object.entries(config?.restaurants??{}).find(([,restaurant])=>nameKey(restaurant.display_name)===nameKey(name))?.[0]??nameKey(name);setCategory(key);setDraftLocation(isReadyRestaurantSetup(profile)&&promptText.trim().toLowerCase().startsWith(profile.dish.trim().toLowerCase())?profile:undefined);setDishType("restaurant");setComposerLocation(null);setClarification(null);setLocationStyleSaved(false);}}/>}
          {styleDialogOpen && draftLocation && activeAsset && <RestaurantStyleDialog brief={draftLocation} photo={activeAsset.image_url} photoSrc={API_BASE+activeAsset.image_url} onCancel={()=>setStyleDialogOpen(false)} onSaved={name=>{setLocationStyleSaved(true);setStyleDialogOpen(false);setConfig(current=>current&&withPromptRestaurants(current));setCategory(nameKey(name));showToast("Restaurant style saved locally");}}/>}
          {conversationFirst ? <section aria-label={inline?"Dish photo workspace":"Image Studio workspace"} className="relative flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex min-w-0 shrink-0 items-center gap-2 border-b border-border-divider px-3 py-1.5"><span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-accent-ink">{!inline&&<Camera size={17} aria-hidden/>}{inline?"Photo":"Image Studio"}</span>{inline&&cardTitleContext&&<span className="min-w-0 flex-1 truncate text-sm font-medium text-brand-navy" title={cardTitleContext}>{cardTitleContext}</span>}<span className="flex-1"/>
              {!inline&&!persistentHistory&&<button type="button" aria-label="Open chat history" aria-expanded={showHistory} aria-controls="studio-chat-history" onClick={openHistory} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-default px-2.5 text-xs font-semibold text-brand-navy"><ClockCounterClockwise size={16} aria-hidden/><span className="hidden sm:inline">History</span></button>}
              <details className="relative" onKeyDown={e=>{if(e.key==="Escape"&&e.currentTarget.open){e.preventDefault();e.stopPropagation();e.currentTarget.open=false;e.currentTarget.querySelector<HTMLElement>("summary")?.focus()}}}><summary className="cursor-pointer rounded-full px-3 py-2 text-xs font-semibold text-text-secondary hover:bg-background-warm">Options</summary><div className="absolute right-0 top-full z-30 grid w-48 gap-1 rounded-xl border border-border-default bg-white p-2 shadow-lg">
                <button type="button" onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");openHistory()}} className="rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-background-warm">Resume session</button>
                <button type="button" disabled={isGenerating} onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");startNewImageChat();requestAnimationFrame(()=>imageStudioDialog.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus({preventScroll:true}))}} className="rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-background-warm disabled:opacity-40">New Session</button>
                <button type="button" onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");setShowRestaurantPrompts(true)}} className="rounded-lg px-3 py-2 text-left text-xs font-semibold hover:bg-background-warm">Restaurant prompts</button>
              </div></details>
              <button ref={imageStudioClose} type="button" aria-label={inline?"Close photo creator":"Back to Content"} onClick={()=>{setActiveDrawer(null);if(inline)focusPhotoLauncher()}} className={inline?"grid size-10 shrink-0 place-items-center rounded-full text-text-secondary hover:bg-background-warm focus-visible:outline focus-visible:outline-primary":"inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border-default px-2.5 text-xs font-semibold text-brand-navy hover:bg-background-warm focus-visible:outline focus-visible:outline-primary"}><X size={18}/>{!inline&&<span className="hidden sm:inline">Back to Content</span>}</button>
            </div>
            <div className={inline?"flex min-h-[25rem] min-w-0 flex-col h-[min(72dvh,46rem)]":"flex min-h-0 min-w-0 flex-1 flex-col"} aria-label="Photo conversation" data-photo-editor={isEditMode?"editing":"viewing"}>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-5 sm:px-6" role="log" aria-label="Photo generation conversation" aria-live="polite">
                <div className={`mx-auto flex w-full max-w-[48rem] min-w-0 flex-col gap-5 ${!inline&&!turns.length&&!briefMessages.length&&!isGenerating?"min-h-full justify-center":""}`}>
                  {!turns.length&&!briefMessages.length&&<div className="mx-auto max-w-md py-5 text-center"><span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-primary-soft text-primary"><Camera size={24}/></span><h3 className={inline?"text-lg font-semibold text-brand-navy":"text-2xl font-semibold text-brand-navy"}>{inline?"Create your dish photo":"What would you like to create?"}</h3><p className="mt-2 text-sm leading-relaxed text-text-secondary">{inline?"Your dish details are prefilled. Describe the photo or ask for an adjustment.":"Describe a dish, its ingredients or packaging. I’ll ask if a detail is missing."}{STUDIO_DEMO?" This local review uses sample images.":""}</p>{!inline&&<div className="mt-4 flex flex-wrap justify-center gap-2">{QUICK_PRESETS.slice(0,3).map(preset=><button type="button" key={preset.id} onClick={()=>applyQuickPreset(preset)} className="rounded-full border border-border-default bg-surface-card px-3 py-2 text-xs font-medium text-brand-navy hover:bg-primary-soft">{preset.label}</button>)}</div>}</div>}
                  {turns.map(turn=>{
                    const assets=turn.photoOptions?.length?turn.photoOptions:[turn.primaryAsset];
                    const source=turn.sourceOptionId??assets[0]?.id;
                    const edits=turn.editMessages??[];
                    const hasSuccessfulEdit=edits.some(m=>m.status==="done");
                    const initial=turn.editHistory?.[0]??assets.find(a=>a.id===source)??turn.primaryAsset;
                    const current=turn.primaryAsset;
                    const active=activeTurnId===turn.id&&activeAsset?.id===current.id;
                    const matchedCurrent=edits.some(m=>m.status==="done"&&(m.asset?.id===current.id||m.imageUrl===API_BASE+current.image_url));
                    const photo=(asset:SessionAsset,label:string,editable:boolean,selected=false)=><InlinePhotoMessage key={asset.id} asset={asset} label={label} active={selected} editing={Boolean(isEditMode&&activeTurnId===turn.id&&activeAsset?.id===asset.id)} editable={editable} busy={isGenerating}
                      suggestions={STUDIO_DEMO?["Brighter","More space","Softer colors"]:["Brighter","Warmer","More space","Crisper"]}
                      onSuggestion={text=>{setPromptText(text);requestAnimationFrame(()=>imageStudioDialog.current?.querySelector<HTMLTextAreaElement>('[aria-label="Image edit"]')?.focus({preventScroll:true}))}} onEdit={()=>chooseOption(turn,asset,true)} onSave={()=>savePhoto(asset)} standalone={!inline} onUse={()=>{usePhoto(asset);if(inline)focusPhotoLauncher()}}/>;
                    return <section key={turn.id} className="min-w-0 space-y-4">
                      {!!turn.briefing?.length?<BriefMessages messages={turn.briefing}/>:<BriefMessages messages={[{author:"user",text:turn.userPrompt}]}/>}
                      <PhotoAssistantMessage><p className="text-sm leading-relaxed text-text-secondary">{assets.some(a=>a.demo_sample_title)?"Demo preview ready. This is a sample image for demonstrating the workflow, not a generated photo of the requested dish.":assets.length===1?(inline?"Your photo is ready. Refine it here, or use it on the draft.":"Your photo is ready. Refine it, save it to your library, or build a card."):`${assets.length} image variations ready. Choose one to refine or use.`}</p>
                        <div className={assets.length>1?"grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2":"space-y-3"}>
                          {assets.map((base,index)=>{const a=base.id===source&&hasSuccessfulEdit?initial:base.id===source?current:turn.variantEdits?.[base.id]?.asset??base;return photo(a,assets.length>1?`Image ${index+1}`:"Photo",!(base.id===source&&hasSuccessfulEdit),active&&a.id===current.id)})}
                        </div>
                      </PhotoAssistantMessage>
                      {edits.map((m,index)=>{const a=m.asset??[current,...(turn.editHistory??[])].find(a=>API_BASE+a.image_url===m.imageUrl);return <div key={m.id} className="space-y-3"><BriefMessages messages={[{author:"user",text:m.instruction}]}/><PhotoAssistantMessage>{m.status==="pending"?<CandidateSkeleton count={1}/>:m.status==="failed"?<p role="alert" className="text-sm text-accent-ink">{m.error??"Could not update the image. Try again."}</p>:<><p className="text-sm leading-relaxed text-text-secondary">Refinement ready.</p>{a&&photo(a,`Refinement ${index+1}`,a.id===current.id,active&&a.id===current.id)}</>}</PhotoAssistantMessage></div>})}
                      {hasSuccessfulEdit&&!matchedCurrent&&current.id!==initial.id&&<PhotoAssistantMessage>{photo(current,"Current photo",true,active)}</PhotoAssistantMessage>}
                      {hasSuccessfulEdit&&!matchedCurrent&&current.id===initial.id&&<PhotoAssistantMessage><p className="text-sm text-text-secondary">Original photo restored.</p>{photo(current,"Current photo",true,active)}</PhotoAssistantMessage>}
                      {active&&!inline&&draftLocation&&!locationStyleSaved&&<div className="pl-[2.625rem]"><button type="button" disabled={isGenerating||isEditMode} className="inline-flex min-h-10 items-center rounded-lg border border-border-default px-3 text-xs font-semibold text-brand-navy hover:bg-background-warm disabled:opacity-40" onClick={()=>setStyleDialogOpen(true)}>Save reusable restaurant style (optional)</button></div>}
                      {active&&!!turn.editHistory?.length&&<div className="pl-[2.625rem]"><button type="button" disabled={isGenerating||isEditMode} onClick={()=>revertPhotoEdit(turn)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-default px-3 text-xs font-semibold text-brand-navy hover:bg-background-warm disabled:opacity-40"><ArrowCounterClockwise size={16}/>Restore previous</button></div>}
                    </section>
                  })}
                  {!!briefMessages.length&&<BriefMessages messages={briefMessages}/>}
                  {clarification?.missing==="form"&&<FormReplyChoices value={promptText} onChange={setPromptText}/>}
                  {isGenerating&&!isEditMode&&<>{pendingPrompt&&<BriefMessages messages={[{author:"user",text:pendingPrompt}]}/>}<PhotoAssistantMessage><CandidateSkeleton count={batchCount}/></PhotoAssistantMessage></>}
                  {historyStorageError&&<p role="alert" className="text-xs text-accent-ink">Browser history storage is unavailable or full.</p>}
                  {errorMsg&&<p role="alert" className="text-sm text-accent-ink">{errorMsg}</p>}
                  <div ref={feedBottomRef}/>
                </div>
              </div>
              <div className="shrink-0 border-t border-border-divider bg-white px-3 py-3 sm:px-6"><div className="mx-auto max-w-[48rem]">{composerControls}</div></div>
            </div>
          </section> : <>
          <div
            className={`relative flex min-w-0 flex-1 flex-col overflow-hidden ${!hasSubmittedBrief ? "studio-canvas-bg" : "bg-white"}`}
          >
            <div className="shrink-0 px-5 py-3 bg-white border-b border-border-default flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-accent-ink" weight="duotone" />
                <span className="text-sm font-bold text-brand-navy">
                  Image Studio
                </span>{inline&&cardTitleContext&&<span className="hidden max-w-[15rem] truncate rounded-full bg-background-warm px-2.5 py-1 text-xs font-medium text-text-secondary sm:inline" title={cardTitleContext}>{cardTitleContext}</span>}
              </div>
              <div className="flex items-center gap-2">
              <button type="button" onClick={() => setShowRestaurantPrompts(true)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-brand-navy hover:bg-slate-50">Restaurant prompts</button>
              <button type="button" aria-expanded={showHistory} onClick={() => setShowHistory(v=>!v)} className="rounded-full px-3 py-1.5 text-xs font-semibold text-brand-navy hover:bg-slate-50">Resume session</button>
              <button type="button" disabled={isGenerating} onClick={resetImageConversation} className="rounded-full px-3 py-1.5 text-xs font-semibold text-brand-navy hover:bg-slate-50">New Session</button>
              <button
                ref={imageStudioClose}
                type="button"
                onClick={() => setActiveDrawer(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F8FAFC] border border-border-default hover:border-primary text-brand-navy transition"
              >
                <X className="w-3.5 h-3.5" />
                <span>{inline ? "Back to Dish Photo" : imageStudioReturnToCard ? "Back to dish photo" : "Back to Content"}</span>
              </button>
              </div>
            </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-3 sm:px-8">
            <div className={directRefinement ? "mx-auto max-w-[76rem] space-y-4" : "mx-auto max-w-[56rem] space-y-5"}>
              {directRefinement ? <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,38fr)_minmax(0,62fr)]" aria-label="Image refinement workspace"><div className="min-w-0 space-y-3 rounded-2xl border border-border-default bg-white p-3 sm:p-4">{selectionCanvas}{draftLocation && !locationStyleSaved && activeAsset && <button type="button" className="w-full rounded-full border border-border-default bg-white px-3 py-2 text-sm font-semibold text-brand-navy" onClick={()=>setStyleDialogOpen(true)}>Save reusable restaurant style (optional)</button>}</div>{selectionChat}</div> : <>
              {historyStorageError && <p role="alert" className="rounded-lg border border-border-default bg-background-warm p-3 text-xs text-text-secondary">Browser session storage is unavailable or full. This session may not be recoverable after closing the page.</p>}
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

              {!hasSubmittedBrief && inline ? <div className="mx-auto max-w-lg py-3"><h3 className="text-xl font-bold text-brand-navy">Create the dish photo</h3><p className="mt-2 text-sm text-text-secondary">{cardTitleContext?"The dish details are prefilled below. Describe a change or compare variations.":"Describe the dish, ingredients or packaging to start."} Choose Use Image when ready. Uses preview images, not a live image model.</p></div> : !hasSubmittedBrief && approvedFlow ? <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-[clamp(2rem,8vh,5rem)] text-center"><span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary"><Sparkle size={26} aria-hidden/></span><h2 className="text-[26px] font-semibold tracking-tight text-brand-navy sm:text-3xl">What would you like to create?</h2><p className="text-sm leading-relaxed text-text-secondary">Describe a dish, its ingredients or packaging. I’ll ask if a detail is missing. This local review uses sample images, not a live image model.</p><div className="flex flex-wrap justify-center gap-2">{QUICK_PRESETS.slice(0,3).map(preset=><button type="button" key={preset.id} onClick={()=>applyQuickPreset(preset)} className="rounded-full border border-border-default bg-surface-card px-3 py-2 text-xs font-medium text-brand-navy hover:bg-primary-soft">{preset.label}</button>)}</div></div> : !hasSubmittedBrief ? (
                <div className="mt-2 space-y-5">
                  {/* Editorial Studio Hero */}
                  <div className="text-center space-y-2.5">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-border-default shadow-sm text-[11px] font-semibold text-brand-navy">
                      <Sparkle className="w-3.5 h-3.5 text-accent-ink" weight="fill" />
                      <span>Grey #F7F7F7 Studio Photography</span>
                    </div>
                    <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-brand-navy">
                      Start from a dish
                    </h2>
                    <p className="text-sm text-[#475569] max-w-md mx-auto leading-relaxed">
                      Choose a sample setup or describe your own dish in the composer.
                    </p>
                  </div>

                  {/* Interactive Visual Dish Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {[
                      {
                        preset: QUICK_PRESETS[0],
                        img: `${API_BASE}/mockups/chipotle.png`,
                        tag: "90° Overhead",
                        sub: "Fibre Bowl · No Logos",
                      },
                      {
                        preset: QUICK_PRESETS[1],
                        img: `${API_BASE}/mockups/chickfila.png`,
                        tag: "Low three-quarter",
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
                        tag: "Low three-quarter",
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

                        <div className="relative aspect-square w-full rounded-xl bg-[#F7F7F7] overflow-hidden flex items-center justify-center mb-3">
                          <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-slate-400"><Camera size={25} weight="light" /><span className="text-xs">Preview unavailable</span></div>
                          <img
                            src={img}
                            alt={preset.label}
                            onError={e => { e.currentTarget.style.display = "none"; }}
                            className={foodArtworkClass(img,"relative w-full h-full")}
                          />
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#F8FAFC]/95 border border-border-default text-[10px] font-mono font-medium text-brand-navy">
                            {tag}
                          </span>
                          <span className="opacity-0 group-hover:opacity-100 transition absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-accent-button text-on-accent-button text-[10px] font-bold shadow-sm">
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
                          alt=""
                          onError={e => { e.currentTarget.style.display = "none"; }}
                          className="w-5 h-5 rounded-full object-cover border border-border-default bg-white"
                        />
                        <span>{c.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : approvedFlow ? turns.map(turn=> <div key={turn.id} className="space-y-4">{!!turn.briefing?.length?<BriefMessages messages={turn.briefing}/>:<BriefMessages messages={[{author:"user",text:turn.userPrompt}]}/>}<ImageCandidateGallery title={turn.primaryAsset.item_name} assets={turn.photoOptions?.length ? turn.photoOptions.map(item=>item.id===turn.sourceOptionId?turn.primaryAsset:turn.variantEdits?.[item.id]?.asset??item) : [turn.primaryAsset]} selected={activeTurnId===turn.id?activeAsset:null} busy={isGenerating} onSelect={asset=>chooseOption(turn,asset,false)} onEdit={asset=>chooseOption(turn,asset,true)} onSave={savePhoto} onUse={usePhoto}/></div>) : (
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
                            onSelectMedia={id => { const photo = findPhoto(id); if (photo) chooseOption(photo.turn, photo.asset, approvedFlow); }}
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

              {briefMessages.length > 0 && <div role="log" aria-live="polite"><BriefMessages messages={briefMessages} />{clarification?.missing==="form"&&<FormReplyChoices value={promptText} onChange={setPromptText}/>}</div>}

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
                    {approvedFlow ? <CandidateSkeleton count={batchCount}/> : <ImageGeneration prompt={pendingPrompt || "studio dish photography"} resolution="2048 × 2048"/>}
                  </div>
                </div>
              )}

              <div ref={feedBottomRef} />
              </>}
            </div>
          </div>

          {/* Composer stays visible without covering messages or results. */}
          {!directRefinement && <div className="shrink-0 border-t border-slate-100 bg-white/95 px-3 pt-3 pb-3 sm:px-6 sm:pb-4">
            <div className="mx-auto flex w-full max-w-[52rem] flex-col">
              {composerControls}
            </div>
          </div>}
          </div>
          </>}
        </div>
  ) : null;

  if(editCardId && mainView==="overview") return <section className="rounded-xl border border-border-default p-5 space-y-3"><h2 className="font-semibold text-brand-navy">{catalogStatus==="loading"?"Loading original card…":"Original card unavailable"}</h2><p className="text-sm text-text-secondary">{catalogStatus==="loading"?"Preparing the correction workspace.":"The saved source card could not be found; review the existing item without creating another."}</p><button type="button" className="rounded-full border border-border-default px-4 py-2 text-sm font-semibold" onClick={onExitReviewEditor}>Back to Review</button></section>;
  return (
    <div data-photo-conversation-open={inline&&activeDrawer==="image_studio"?"true":undefined} data-standalone-studio-open={standaloneStudioOpen?"true":undefined} data-focused-creator={(mainView==="studio"&&!onExitReviewEditor)||standaloneStudioOpen?"true":undefined} className="forkthis-studio flex min-h-[calc(100dvh-7rem)] min-w-0 flex-col">
      {showRestaurantPrompts && <RestaurantPrompts onClose={() => { setShowRestaurantPrompts(false); setConfig(current => current && withPromptRestaurants(current)); }} />}
      <header inert={standaloneStudioOpen||undefined} data-studio-page-header className={mainView==="overview"?"flex flex-wrap items-center justify-between gap-3 pb-1":creatorType===null&&!onExitReviewEditor?"flex flex-col items-start":"flex flex-col items-start gap-2 border-b border-border-divider pb-3 sm:gap-4 sm:pb-5"}>
        <div className="min-w-0">
          {mainView === "overview" ? (
            <div><h1 className="text-2xl font-bold tracking-tight text-brand-navy">Content</h1>{!STUDIO_DEMO&&<Button variant="ghost" size="sm" icon="glyphKey" onClick={()=>setShowApiModal(true)} className="mt-1 min-h-9 px-1 text-xs">API keys</Button>}</div>
          ) : (
            <div className="flex min-w-0 items-center gap-2 sm:flex-col sm:items-start sm:gap-2">
              <button type="button" onClick={() => { if(onExitReviewEditor){onExitReviewEditor();return;} if(isGenerating){showToast("Finish the current image request first");return;}setActiveDrawer(null);setImageStudioReturnToCard(false);setSelectedCard(null); setCardDraft(null); setSelectedPhoto(null); setMainView("overview");onExitCreator?.(); }}
                aria-label={onExitReviewEditor?"Back to Review":"Back to Content"} className="ui-action -ml-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg px-2 sm:justify-start text-sm font-semibold text-text-secondary hover:bg-background-warm hover:text-brand-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                <ArrowLeft size={19} aria-hidden/> <span className={onExitReviewEditor?"":"hidden sm:inline"}>{onExitReviewEditor ? "Back to Review" : "Back to Content"}</span>
              </button>
              {!onExitReviewEditor&&creatorType!==null&&<div className="min-w-0"><h1 ref={creatorHeading} tabIndex={-1} className="break-words rounded text-2xl font-bold leading-tight tracking-tight text-brand-navy outline-none sm:text-[2rem]">{selectedCard?"Edit":"Create"} {creatorType==="recipe"?"recipe":creatorType==="food_hack"?"Fast Hack":"content"}</h1></div>}
            </div>
          )}
        </div>
        {mainView === "overview" && (
          <div role="group" aria-label="Content actions" className="grid w-full min-w-0 grid-cols-2 gap-2 sm:ml-auto sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
            <Button ref={createControl} variant="primary" icon="glyphPlus" className="min-h-11 min-w-0 gap-1.5 px-2.5 text-xs sm:px-4 sm:text-sm" onClick={() => { draftScope.current=newConversationId();savedDraftId.current=null;setSelectedCard(null); setCardDraft(null); setSelectedPhoto(null); setMainView("studio"); }}>
              Create Content
            </Button>
            <Button variant="secondary" icon="glyphCamera" className="min-h-11 min-w-0 gap-1.5 px-2.5 text-xs sm:px-4 sm:text-sm" onClick={() => openImageStudioWithPrefill()}>
              Image Studio
            </Button>
            <Button variant="ghost" icon="glyphFileCsv" className="min-h-11 min-w-0 gap-1.5 border border-border-default px-2.5 text-xs sm:px-4 sm:text-sm" onClick={() => setActiveDrawer("bulk")}>
              Bulk Upload
            </Button>
            <Button variant="ghost" icon="glyphBookmarkSimple" className="min-h-11 min-w-0 gap-1.5 border border-border-default px-2.5 text-xs sm:px-4 sm:text-sm" onClick={() => setActiveDrawer("library")}>
              Library
            </Button>
          </div>
        )}
      </header>
      {reviewAvailable && mainView==="overview" && <nav aria-label="Creation comparison" className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-border-default bg-white p-3">
        <span className="mr-auto text-sm font-bold text-brand-navy">Creation flow review</span>
        {[false, true].map(b => <button key={String(b)} type="button" aria-pressed={proposed === b} disabled={isGenerating} onClick={() => { setActiveDrawer(null); setProposed(b); }} className="rounded-full border border-border-default px-4 py-2 text-sm font-semibold aria-pressed:bg-brand-navy aria-pressed:text-white">{b ? "B · Proposed" : "A · Current"}</button>)}
      </nav>}
      <div id="studio-content" inert={standaloneStudioOpen||undefined} className="w-full min-w-0 flex-1">
        <div className={`mx-auto w-full max-w-[1440px] ${mainView==="overview"?"pt-2 pb-4 sm:pt-3":"py-4 sm:py-6"}`}>
          {mainView === "overview" ? (
            <WorkspaceOverview
              cards={savedCards}
              libraryCount={libraryItems.length}
              reviewItems={STUDIO_DEMO ? actualCatalog.filter(item=>item.studioCardId) : []}
              onOpenLibrary={() => setActiveDrawer("library")}
              onEditCard={(card) => {
                if (STUDIO_DEMO && !canEditStudioCard(card.id)) {showToast("This card is in Review. Return it to draft before editing.");return;}
                setSelectedPhoto(null);
                setCardDraft(null);
                savedDraftId.current=null;setSelectedCard({ ...card });
                setMainView("studio");
              }}
              onDeleteCard={async (id) => {
                if (STUDIO_DEMO && !canEditStudioCard(id)) {showToast("This card is in Review. Return it to draft before deleting.");return;}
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
              onFlowType={setCreatorType}
              existingAdminTags={savedCards.flatMap(card=>card.dietary_tags ?? [])}
              proposed={approvedFlow}
              imageEditor={inline ? imageStudio : null}
              selectionCanvas={null} selectionChat={null}
              onLocationSaved={() => setConfig(current => current && withPromptRestaurants(current))}
              libraryItems={libraryItems}
              catalog={templateCatalog}
              catalogStatus={catalogStatus}
              config={config}
              initialDraft={cardDraft}
              selectedPhoto={selectedPhoto}
              selectedCard={selectedCard}
              onSubmittedToReview={onSubmittedToReview}
              onCardSaved={(saved) => {
                savedDraftId.current=saved.id;
                const priorScope=`unattached:${draftScope.current}`;const nextScope=`card:${saved.id}`;
                setConversations(previous=>previous.map(session=>session.scope===priorScope?{...session,scope:nextScope}:session));
                if(conversationScope===priorScope)setConversationScope(nextScope);
                setSavedCards((prev) => {
                  const exists = prev.some((c) => c.id === saved.id);
                  return exists
                    ? prev.map((c) => (c.id === saved.id ? saved : c))
                    : [saved, ...prev];
                });
              }}
              onDoneOverview={() => {
                if(onExitReviewEditor){onExitReviewEditor();return;}
                setSelectedCard(null);
                setMainView("overview");
                onExitCreator?.();
              }}
              onOpenImageStudio={(prefill) => openImageStudioWithPrefill(prefill)}
              onToast={showToast}
            />
          )}
        </div>
      </div>

      {!inline && imageStudio}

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
        <ModalSurface
          aria-label="Bulk Upload and PDF OCR"
          className="fixed inset-0 z-40 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
        >
          <div className="w-full max-w-5xl h-[calc(100dvh-16px)] sm:h-[90dvh] rounded-2xl sm:rounded-3xl bg-white flex flex-col overflow-hidden shadow-2xl border border-slate-200">
            <div className="shrink-0 px-3 py-3 sm:px-5 bg-white border-b border-border-default flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCsv className="w-4 h-4 text-accent-ink" weight="duotone" />
                <span className="text-sm font-bold text-brand-navy">
                  Bulk upload
                </span>
              </div>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => setActiveDrawer(null)}
                className="inline-flex min-h-11 items-center gap-1.5 px-3 py-1.5 disabled:opacity-50 rounded-lg text-xs font-semibold bg-[#F8FAFC] border border-border-default hover:border-primary text-brand-navy transition"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-6">
              <BulkRunnerView
                onBusyChange={setBulkBusy}
                draftSession={bulkDraft.current}
                onDraftChange={storeBulkDraft}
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
        </ModalSurface>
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
