import { creatorDemoPreset } from "../creatorDemoPresets";
import { foodArtworkClass } from "@/components/foodArtworkPolicy";
import { FoodArtwork } from "@/components/FoodArtwork";
import { Select, Input, Textarea } from "@/components/ui/Field";
import { buttonClass } from "@/components/ui/Button";
import { formatNutritionValue } from "@/lib/nutritionCheck";
import { getRestaurantSetup, isReadyRestaurantSetup, restaurantSetups } from "../promptSystem/restaurantSetups";
import { canEditStudioCard, queueStudioCard } from "../reviewBridge";
import { getSettings } from "@/state/settingsStore";
import { mealCategoryLabels, type MealCategory } from "@/data/seed";
import { AdminTags, uniqueTags } from "./AdminTags";
import { LocationSetupDialog, RestaurantStyleDialog, emptyLocation, type LocationBrief } from "./LocationSetup";
import { RestaurantAutocomplete } from "@/studio/components/RestaurantAutocomplete";
import { studioFetch as fetch, STUDIO_DEMO } from "@/studio/demoApi";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Plus, Trash, Image as ImageIcon, X, ArrowRight, ArrowLeft, Camera, Check, UploadSimple } from "@/theme/AdminGlyphs";
import { cardPhotoUrl, prepareCardPhoto } from "../cardPhoto";
import { benefitLines, CardBenefitsFields, emptyBenefits, type CardBenefitsDraft, FastHackComparisonStep, FastHackOrderStep, comparisonError, orderDraft, savedOrder, type OrderDraft } from "./FastHackOrderStep";
import { CreatorProgress } from "./CreatorProgress";
import { CreateEntry, type StudioStarter } from "./CreateEntry";
import type { CatalogTemplate } from "../catalogTemplates";
import { IngredientStep } from "./IngredientStep";
import FoodCardPreview from "./FoodCardPreview";
import { API_BASE, CardIngredient, ConsumerCard, INITIAL_QSR_RECORDS, LibraryItem, StudioConfig } from "../types";

interface CardStudioViewProps {
  proposed?: boolean;
  imageEditor?: ReactNode;
  selectionCanvas?: ReactNode;
  selectionChat?: ReactNode;
  existingAdminTags?: string[];
  onLocationSaved?: () => void;
  onFlowType?: (type:"food_hack"|"recipe"|null)=>void;
  libraryItems: LibraryItem[];
  catalog: readonly CatalogTemplate[];
  catalogStatus: "loading" | "ready" | "unavailable";
  config?: StudioConfig | null;
  initialDraft?: {
    title: string;
    card_type: "food_hack" | "recipe";
    chain_or_prep: string;
    image_url: string;
    locationBrief?: LocationBrief;
  } | null;
  selectedPhoto?: {
    image_url: string;
    filename?: string;
    nonce: number;
  } | null;
  selectedCard?: ConsumerCard | null;
  onCardSaved?: (card: ConsumerCard) => void;
  onSubmittedToReview?: (reviewId: string) => void;
  onDoneOverview?: () => void;
  onOpenImageStudio: (prefill?: {
    title: string;
    card_type: "food_hack" | "recipe";
    chain_or_prep: string;
    description: string;
    locationBrief?: LocationBrief;
    promptOverride?: string;
    autoGenerate?: boolean;
  }) => void;
  onToast: (msg: string) => void;
}

const RECIPE_TAGS = [
  "High-Protein",
  "Low-Carb",
  "Under 500 kcal",
  "Meal Prep",
  "Gluten-Free",
  "Dairy-Free",
  "PCOS-Friendly",
];

export default function CardStudioView({
  proposed = false, imageEditor, selectionCanvas, selectionChat, onLocationSaved, onFlowType, existingAdminTags=[],
  libraryItems,
  catalog,
  catalogStatus,
  config,
  initialDraft,
  selectedPhoto,
  selectedCard,
  onCardSaved,
  onSubmittedToReview,
  onDoneOverview,
  onOpenImageStudio,
  onToast,
}: CardStudioViewProps) {
  const [hasChosenType, setHasChosenType] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const stepWorkspace = useRef<HTMLDivElement>(null);
  const stepPanel = useRef<HTMLDivElement>(null);
  const previousStep = useRef(currentStep);
  useEffect(()=>{
    if(previousStep.current===currentStep)return;
    previousStep.current=currentStep;
    if(stepPanel.current)stepPanel.current.scrollTop=0;
    if(window.innerWidth<1280)stepWorkspace.current?.scrollIntoView?.({block:'start'});
  },[currentStep]);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [reviewId, setReviewId] = useState<string>();
  const [reviewCategory, setReviewCategory] = useState<MealCategory>(getSettings().defaultCategory);
  const [prepMinutes, setPrepMinutes] = useState("");
  // Legacy difficulty is carried only for editing an existing recipe, never requested from editors.
  const legacyDifficulty = useRef<string | undefined>(undefined);
  const focusDishName = useRef(false);
  const dishNameInput = useRef<HTMLInputElement>(null);

  const restaurantOptions = useMemo(() => {
    const fromConfig =
      config?.restaurants && Object.keys(config.restaurants).length > 0
        ? Object.values(config.restaurants).map((r) => r.display_name.replace(/ Style$/i, ""))
        : [];
    const fromRecords = INITIAL_QSR_RECORDS.map((r) => r.chain_name);
    return Array.from(
      new Set([...fromConfig, ...fromRecords, ...restaurantSetups().map(record=>record.name), "Domino's"])
    ).sort();
  }, [config]);

  // Step 1: Food Details
  const [cardType, setCardType] = useState<"food_hack" | "recipe">("food_hack");
  useEffect(()=>onFlowType?.(hasChosenType?cardType:null),[onFlowType,hasChosenType,cardType]);
  const [title, setTitle] = useState("");
  const [chainOrPrep, setChainOrPrep] = useState("");
  const [recipeTags, setRecipeTags] = useState<string[]>(["High-Protein"]);
  const [adminTags, setAdminTags] = useState<string[]>([]);
  const visibleTags = proposed ? adminTags : recipeTags;
  const [newTag, setNewTag] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");


  const [showNewLocation, setShowNewLocation] = useState(false);
  const [locationDraft, setLocationDraft] = useState<LocationBrief>(emptyLocation);
  const [stagedLocation, setStagedLocation] = useState<LocationBrief | null>(null);
  const [savedStyleName,setSavedStyleName] = useState("");
  const [showStyleDialog,setShowStyleDialog] = useState(false);
  const draftForCard = proposed && stagedLocation?.name.trim() === chainOrPrep.trim() ? stagedLocation : null;
  const [uploadError, setUploadError] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [draggingPhoto, setDraggingPhoto] = useState(false);
  const [templateIngredientHints, setTemplateIngredientHints] = useState<string[]>([]);
  const [ingredients, setIngredients] = useState<CardIngredient[]>([]);
  const [macrosDirty, setMacrosDirty] = useState(false);
  const [formError, setFormError] = useState("");
  const [macroOverride, setMacroOverride] = useState<{
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g?: number;
  } | null>(null);

  // Step 3: Steps
  const [steps, setSteps] = useState<string[]>([""]);
  const recipeStepFields = useRef<Array<HTMLTextAreaElement | null>>([]);
  const focusRecipeStep = useRef<number | null>(null);
  useEffect(()=>{
    if (focusRecipeStep.current===null) return;
    recipeStepFields.current[focusRecipeStep.current]?.focus();
    focusRecipeStep.current=null;
  },[steps.length]);
  const [benefits, setBenefits] = useState<CardBenefitsDraft>(emptyBenefits);
  const [order, setOrder] = useState<OrderDraft>(() => orderDraft());
  const fastHack = cardType === "food_hack";
  const photoStep = fastHack ? 4 : 3;
  const ingredientStep = 1;
  const reviewStep = photoStep + 1;
  const [returningToReview, setReturningToReview] = useState(false);
  useEffect(() => {
    if (!proposed && fastHack && currentStep > photoStep) setCurrentStep(photoStep);
    if (!proposed) setReturningToReview(false);
  }, [proposed, fastHack, currentStep, photoStep]);

  // Modals / Save
  const [showImagePicker, setShowImagePicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (initialDraft) {
      setTemplateIngredientHints([]);
      setOrder(orderDraft());
      setBenefits(emptyBenefits);
      setSteps([""]);
      setHasChosenType(true);
      setEditingCardId(null);
      legacyDifficulty.current = undefined;
      setCardType(initialDraft.card_type);
      setTitle(initialDraft.title);
      setChainOrPrep(initialDraft.chain_or_prep);
      setImageUrl(initialDraft.image_url);

      setStagedLocation(initialDraft.locationBrief ?? null);
      setSavedStyleName("");
      setCurrentStep(1);
    }
  }, [initialDraft]);

  useEffect(() => {
    if (selectedPhoto?.image_url) {
      setImageUrl(selectedPhoto.image_url);
      setUploadError("");
      setFormError("");
      setSavedSuccess(false);
      setCurrentStep(photoStep);
    }
  }, [selectedPhoto, photoStep]);

  useEffect(() => {
    if (selectedCard) {
      setTemplateIngredientHints([]);
      populateCard(selectedCard, selectedCard.id);
    }
  }, [selectedCard]);

  useEffect(() => {
    if (!hasChosenType || !focusDishName.current) return;
    dishNameInput.current?.focus({preventScroll:true});
    focusDishName.current = false;
  }, [hasChosenType]);

  const calculatedTotals = useMemo(() => {
    return ingredients.reduce(
      (acc, item) => ({
        calories: Math.round(acc.calories + item.calories),
        protein_g: Math.round((acc.protein_g + item.protein_g) * 10) / 10,
        carbs_g: Math.round((acc.carbs_g + item.carbs_g) * 10) / 10,
        fat_g: Math.round((acc.fat_g + item.fat_g) * 10) / 10,
        fiber_g: Math.round((acc.fiber_g + item.fiber_g) * 10) / 10,
      }),
      { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }
    );
  }, [ingredients]);

  const totals = useMemo(
    () =>
      macroOverride
        ? { ...macroOverride, fiber_g: macroOverride.fiber_g ?? calculatedTotals.fiber_g }
        : calculatedTotals,
    [macroOverride, calculatedTotals]
  );

  function startFlow(type: "food_hack" | "recipe") {

    focusDishName.current = true;
    setCardType(type);
    legacyDifficulty.current = undefined;
    setAdminTags([]);
    setHasChosenType(true);
    setCurrentStep(1);
  }

  function populateCard(source: ConsumerCard, editingId: string | null) {

    setHasChosenType(true);
    setCurrentStep(1);
    setEditingCardId(editingId);
    setCardType(source.card_type);
    setReviewCategory(source.review_category ?? getSettings().defaultCategory);
    setPrepMinutes(source.prep_minutes ? String(source.prep_minutes) : "");
    legacyDifficulty.current = editingId && source.card_type === "recipe" ? source.difficulty : undefined;
    setSubmitted(false);
    setReviewId(undefined);
    setTitle(source.title);
    setDescription(source.subtitle ?? "");
    setChainOrPrep(source.chain_or_prep);
    setRecipeTags([...(source.dietary_tags ?? [])]);
    setAdminTags(editingId ? uniqueTags(source.dietary_tags ?? []) : []);
    setImageUrl(source.image_url);
    setIngredients((source.ingredients ?? []).map(item => ({
      ...item,
      ...(item.base_per_100g ? { base_per_100g: { ...item.base_per_100g } } : {}),
    })));
    setSteps(source.steps?.length ? [...source.steps] : [""]);
    setOrder(orderDraft(source.fast_hack_order, source.title));
    setBenefits({ reasons: (source.why_it_works ?? []).join("\n"), benefits: (source.goal_benefits ?? []).join("\n") });
    setMacrosDirty(false);
    setMacroOverride(source.totals ? { ...source.totals } : null);
    setFormError("");
    setUploadError("");
    setSavedSuccess(false);
  }

  function applyCreatorDemo(kind: "food_hack"|"recipe") {
    focusDishName.current=true;setTemplateIngredientHints([]);populateCard(creatorDemoPreset(kind),null);onToast("Demo example loaded. Edit any section before saving.");
  }

  function applyCatalogTemplate(source: CatalogTemplate) {
    focusDishName.current = true;
    setTemplateIngredientHints([...(source.ingredientHints ?? [])]);
    populateCard(source, null);
  }

  function applyStarterTemplate(template: StudioStarter) {
    setEditingCardId(null);
    setTemplateIngredientHints([]);
    setOrder(orderDraft(undefined, template.title));
    setBenefits(emptyBenefits);
    startFlow(template.type);
    setTitle(template.title);
    setChainOrPrep(template.chain);
    setRecipeTags(template.tags);
    setDescription(template.desc);
    setImageUrl(template.img);
  }

  async function attachUpload(file?: File) {
    if (!file || uploadingPhoto) return;
    setUploadingPhoto(true);
    setUploadError("");
    try {
      setImageUrl(await prepareCardPhoto(file));
      setFormError("");
      setSavedSuccess(false);
      onToast("Photo attached");
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Could not load this photo.");
    } finally { setUploadingPhoto(false); }
  }

  async function saveCard(send = false) {
    if (STUDIO_DEMO && !canEditStudioCard(editingCardId)) { setFormError("This item is already in the review workflow. Return it to draft before editing."); return; }
    if (!title.trim()) { setCurrentStep(1); setFormError(proposed && fastHack ? "Enter an order name." : "Enter a dish name."); return; }
    if (fastHack && (!order.order_name.trim() || !cleanSteps.length)) { setCurrentStep(2); setFormError(!order.order_name.trim() ? "Enter the order name." : "Add at least one order instruction."); return; }
    if (fastHack && comparisonError(order)) { setCurrentStep(3); setFormError(comparisonError(order) || "Check the usual order."); return; }
    if (!imageUrl && (send || !STUDIO_DEMO || !proposed)) { setCurrentStep(photoStep); setFormError("Choose a photo before submitting this card."); return; }
    if (macrosDirty) { setCurrentStep(ingredientStep); setFormError("Calculate the macros for your current ingredients before saving."); return; }
    if (!cleanSteps.length) { setFormError(cardType === "food_hack" ? "Add at least one ordering step." : "Add at least one instruction."); return; }
    setFormError("");
    setIsSaving(true);
    try {
      const res = await fetch(`${API_BASE}/api/cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingCardId,
          card_type: cardType,
          title: title.trim(),
          subtitle: description.trim(),
          chain_or_prep: cardType === "food_hack" ? chainOrPrep.trim() : "",
          image_url: imageUrl,
          dietary_tags: proposed ? adminTags : cardType === "recipe" ? recipeTags : [],
          ingredients,
          steps: cleanSteps,
          why_it_works: benefitLines(benefits.reasons),
          goal_benefits: benefitLines(benefits.benefits),
          ...(fastHack ? { fast_hack_order: savedOrder(order) } : {}),
          totals,
          ...(STUDIO_DEMO ? { review_category: reviewCategory, ...(!fastHack ? { prep_minutes: Number(prepMinutes) || undefined, ...(legacyDifficulty.current !== undefined ? { difficulty: legacyDifficulty.current } : {}) } : {}) } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Save failed");
      const saved: ConsumerCard = data.card;
      let submittedReviewId: string | undefined;
      if (STUDIO_DEMO && proposed) {
        submittedReviewId=queueStudioCard(saved, send);
        setReviewId(submittedReviewId);
        setSubmitted(send);
      }
      setEditingCardId(saved.id);
      setSavedSuccess(true);
      onCardSaved?.(saved);
      onToast(send ? `Sent "${saved.title}" to review` : `Saved "${saved.title}"`);
      if (send && submittedReviewId) onSubmittedToReview?.(submittedReviewId);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Could not save the card. Try again.");
    } finally {
      setIsSaving(false);
    }
  }

  const resolvedImgSrc = cardPhotoUrl(imageUrl, API_BASE);
  const cleanSteps = steps.filter((s) => s.trim().length > 0);
  const expandedStudio=Boolean(proposed && currentStep===photoStep && imageEditor && !selectionChat);
  const imageBriefText=[title,description].filter(Boolean).join(" — ");
  const photoOnly=proposed && currentStep===photoStep;

  if (!hasChosenType) {
    return <CreateEntry onChoose={startFlow} onDemo={STUDIO_DEMO&&proposed?applyCreatorDemo:undefined} onTemplate={applyStarterTemplate} onCatalogTemplate={applyCatalogTemplate} catalog={catalog} catalogStatus={catalogStatus} />;
  }

  const stepNames = fastHack ? ["Fast Food Hack details", "Start your order", "Compared to the usual", "Dish photo", ...(proposed ? ["Review & Save"] : [])] : ["Recipe details", "Instructions", "Dish photo", proposed ? "Review & Save" : "Review"];
  const completedIngredients = ingredients.length > 0 && !macrosDirty;
  const nutritionReady=completedIngredients || Boolean(macroOverride && !macrosDirty && Object.values(macroOverride).some(value=>Number.isFinite(value)&&value>0));
  const complete = fastHack
    ? [!!title.trim() && completedIngredients, !!order.order_name.trim() && cleanSteps.length > 0, !!savedOrder(order).comparison, !!imageUrl, ...(proposed ? [savedSuccess] : [])]
    : [!!title.trim() && completedIngredients, cleanSteps.length > 0, !!imageUrl, false];
  const go = (step: number) => { if(proposed&&step===reviewStep&&!imageUrl){setCurrentStep(photoStep);setFormError("Choose a photo to review. You can save a draft without one.");return;} if (currentStep === 1 && step !== 1 && macrosDirty) { setFormError("Calculate the macros for your current ingredients before leaving this step."); return; } setFormError(""); setCurrentStep(step); if (step === reviewStep) setReturningToReview(false); };
  const updateOrder = (patch: Partial<OrderDraft>) => {
    setOrder(prev => ({ ...prev, ...patch })); setFormError(""); setSavedSuccess(false);
  };
  const updateBenefits = (value: CardBenefitsDraft) => { setBenefits(value); setSavedSuccess(false); };
  const primary = buttonClass({variant:"primary",className:"min-h-11 px-5 whitespace-nowrap"});
  const secondary = buttonClass({variant:"secondary",className:"min-h-11 px-4 whitespace-nowrap"});
  const footer = (prev: number, next: number, validation?: () => string | null) => (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border-divider pt-3">
      <button type="button" onClick={() => go(prev)} className={secondary}><ArrowLeft size={14} /> Back</button>
      <button type="button" onClick={() => { const error = validation?.(); if (error) setFormError(error); else go(next); }} className={primary}>Continue <ArrowRight size={14} /></button>
    </div>
  );

  const approveFooter = (previous: number) => <div className={proposed ? "sticky bottom-0 z-10 -mx-4 -mb-4 mt-4 shrink-0 space-y-2 border-t border-border-default bg-white px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6 xl:static" : "space-y-2"}>
    <div className={proposed ? "flex flex-wrap items-center justify-between gap-2" : "mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4"}>
      <button type="button" onClick={() => go(previous)} className={secondary}><ArrowLeft size={14} /> Back</button>
      <div className="flex flex-wrap items-center gap-2">
      {STUDIO_DEMO && proposed && !submitted && <button type="button" disabled={isSaving || uploadingPhoto || savedSuccess} onClick={() => void saveCard(false)} className={secondary}>Save Draft</button>}
      <button type="button" disabled={isSaving || uploadingPhoto || (savedSuccess && (!proposed || submitted))} onClick={() => void saveCard(STUDIO_DEMO && proposed)} className={primary}>
        <Check size={16} /> {isSaving ? "Saving…" : STUDIO_DEMO && proposed ? "Send to Review" : "Approve & save"}
      </button></div>
    </div>
    {STUDIO_DEMO && !savedSuccess && <p className="text-xs text-slate-600">{proposed ? "Drafts stay in Content. Send to Review places the card in the local review queue; publishing happens there." : "Saves to this browser. Nothing is published."}</p>}
    {savedSuccess && <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-border-strong bg-positive p-3 text-sm text-positive-ink">
      <span>{submitted ? "Sent to Review. Nothing has been published." : STUDIO_DEMO ? "Card saved in this browser." : "Card saved."}</span>
      {submitted && reviewId && <a className="font-semibold underline" href={`/review/${encodeURIComponent(reviewId)}`}>Open in Review</a>}
      {onDoneOverview && <button type="button" onClick={onDoneOverview} className="font-semibold underline">View in Overview</button>}
    </div>}
  </div>;

  return (
    <div ref={stepWorkspace} className="w-full min-w-0 scroll-mt-20 space-y-4 pb-10 sm:space-y-5">
      <CreatorProgress steps={stepNames} complete={complete} current={currentStep} type={fastHack ? "Fast Food Hack" : "Recipe"} onSelect={go} />
      <div className={"grid min-w-0 grid-cols-1 items-start gap-4 " + (currentStep===photoStep && selectionChat ? "lg:grid-cols-[minmax(0,62fr)_minmax(0,38fr)] lg:gap-4" : photoOnly ? "xl:grid-cols-1" : "xl:grid-cols-[minmax(0,1fr)_minmax(260px,31%)]")}>
      <div ref={stepPanel} data-creator-form={!expandedStudio?"true":undefined} className={(expandedStudio ? "min-w-0 " : "min-w-0 rounded-xl border border-border-default bg-white p-4 sm:p-5 ") + (currentStep===photoStep && selectionChat ? "lg:col-start-2 lg:row-start-1 " : "") + (proposed && !selectionChat && !expandedStudio ? (currentStep === reviewStep ? "xl:max-h-[max(24rem,calc(100dvh-23rem))] xl:flex xl:flex-col xl:overflow-hidden" : "xl:max-h-[calc(100dvh-14rem)] xl:overflow-y-auto xl:overscroll-contain") : "")} aria-label={stepNames[currentStep - 1]}>
        {formError && <p role="alert" className="mb-4 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900">{formError}</p>}
        {proposed && returningToReview && currentStep !== reviewStep && <div className="mb-4 flex items-center justify-between gap-2 border-b border-border-divider pb-3 text-sm"><span>Editing a reviewed section</span><button type="button" className={secondary} onClick={() => go(reviewStep)}>Return to Review</button></div>}
        {/* STEP 1: FOOD DETAILS */}
        {currentStep === 1 && (
          <section className="space-y-4">
            <header className="pb-1">
              <h2 className="text-xl font-bold tracking-tight text-brand-navy sm:text-2xl">{stepNames[0]}</h2>
              <p className="mt-1 text-sm text-text-secondary">The name and description appear on the card.</p>
            </header>
            <div className="space-y-3">
            <h3 className="text-sm font-bold text-brand-navy">Card information</h3>
            <div className={`grid min-w-0 gap-3 ${cardType === "food_hack" ? "sm:grid-cols-2" : ""}`}>
            <div className="min-w-0">
              <label
                htmlFor="forkstudio-dish-name"
                className="mb-1.5 block text-sm font-semibold text-brand-navy"
              >
                {proposed && fastHack ? "Order Name" : "Dish Name"}
              </label>
              <Input
                id="forkstudio-dish-name"
                ref={dishNameInput}
                type="text"
                value={title}
                onChange={(e) => { if (proposed && fastHack && (!order.order_name || order.order_name === title)) setOrder(o => ({...o, order_name: e.target.value})); setTitle(e.target.value); setSavedSuccess(false); setFormError(""); }}
                aria-required="true"
                aria-invalid={formError.includes("dish name") || (proposed && fastHack && formError.includes("order name")) || undefined}
                placeholder={
                  cardType === "food_hack"
                    ? "High-Protein Double Carnitas Bowl"
                    : "Honey Garlic Chicken Rice Bowl"
                }
                className="w-full h-11 px-3.5 rounded-xl border border-border-strong text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            {cardType === "food_hack" ? (
              <div>
                <label
                  htmlFor="forkstudio-restaurant"
                  className="mb-1.5 block text-sm font-semibold text-brand-navy"
                >
                  Location
                </label>
                <RestaurantAutocomplete inputId="forkstudio-restaurant" placeholder="Search locations" ariaLabel="Location" value={chainOrPrep}
                  options={restaurantOptions.map(label => ({ id: label, label }))}
                  onChange={value => { setChainOrPrep(value);const profile=getRestaurantSetup(value);setStagedLocation(isReadyRestaurantSetup(profile)&&profile.dish.trim().toLowerCase()===title.trim().toLowerCase()?profile:null);setSavedStyleName("");setSavedSuccess(false); }} onAddRestaurant={proposed ? query=>{setShowNewLocation(true);setLocationDraft({...emptyLocation(),name:query,dish:title})}:undefined} />
                {proposed && stagedLocation && chainOrPrep === stagedLocation.name.trim() && <p className="text-xs text-text-secondary">{savedStyleName ? "Style saved locally." : "Brief attached to this draft. Confirm the reusable style in Dish Photo."}</p>}
              </div>
            ) : null}
            {proposed && fastHack && showNewLocation && <LocationSetupDialog options={restaurantOptions} draft={locationDraft} onChange={setLocationDraft} onCancel={()=>{setShowNewLocation(false);requestAnimationFrame(()=>document.getElementById("forkstudio-restaurant")?.focus());}} onUse={brief=>{setStagedLocation(brief);setChainOrPrep(brief.name.trim());setSavedStyleName("");setShowNewLocation(false);setSavedSuccess(false);onLocationSaved?.();onToast("Restaurant saved in this browser");}} onUseExisting={(name,profile,created)=>{if(created)onToast("Restaurant saved in this browser");setChainOrPrep(name);setStagedLocation(isReadyRestaurantSetup(profile)&&profile.dish.trim().toLowerCase()===title.trim().toLowerCase()?profile:null);setSavedStyleName("");setShowNewLocation(false);setSavedSuccess(false);onLocationSaved?.();}}/>}
            </div>
            <div>
              <label
                htmlFor="forkstudio-description"
                className="mb-1.5 block text-sm font-semibold text-brand-navy"
              >
                Description
              </label>
              <Textarea
                id="forkstudio-description"
                rows={2}
                value={description}
                onChange={(e) => { setDescription(e.target.value); setSavedSuccess(false); }}
                placeholder="Briefly describe the dish"
                className="w-full px-3.5 py-2.5 rounded-xl border border-border-strong text-sm text-brand-navy focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
              />
            </div>

            </div>
            {(proposed || !fastHack) && <div className="space-y-3 border-t border-border-divider pt-4">
              <h3 className="text-sm font-bold text-brand-navy">Classification</h3>
              <div className={`grid min-w-0 items-start gap-3 ${fastHack ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" : ""}`}>
            {STUDIO_DEMO && proposed && <div className={`grid min-w-0 gap-3 ${fastHack ? "" : "sm:grid-cols-2"}`}>
              <label className="block text-sm font-bold text-brand-navy">Meal Category<Select aria-label="Meal Category" className="mt-1.5 h-10 w-full rounded-lg border border-border-default px-2 text-sm font-normal" value={reviewCategory} onChange={e=>{setReviewCategory(e.target.value as MealCategory);setSavedSuccess(false)}}>{Object.entries(mealCategoryLabels).map(([v,label])=><option key={v} value={v}>{label}</option>)}</Select></label>
              {!fastHack && <label className="block text-sm font-bold text-brand-navy">Total Time (min)<Input type="number" min="1" value={prepMinutes} onChange={e=>{setPrepMinutes(e.target.value);setSavedSuccess(false)}} className="mt-1 h-10 w-full rounded-lg border border-border-default px-3 text-sm font-normal" placeholder="15"/></label>}
            </div>}
            {proposed && <div className="min-w-0"><AdminTags selected={adminTags} known={existingAdminTags} onChange={tags=>{setAdminTags(tags);setSavedSuccess(false)}}/></div>}
            {!fastHack && !proposed && (
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-brand-navy">
                  Tags
                </label>
                <div className="flex flex-wrap gap-2">
                  {Array.from(new Set([...RECIPE_TAGS, ...recipeTags])).map((tag) => {
                    const active = recipeTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        aria-pressed={active}
                        type="button"
                        onClick={() => {
                          setSavedSuccess(false);
                          setRecipeTags((prev) =>
                            active
                              ? prev.filter((t) => t !== tag)
                              : [...prev, tag]
                          );
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                          active
                            ? "bg-primary text-white border-primary"
                            : "bg-white text-slate-600 border-slate-200 hover:border-primary"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex gap-2">
                  <Input aria-label="New tag" value={newTag} maxLength={50} onChange={e => setNewTag(e.target.value)} placeholder="Add a tag" className="min-w-0 flex-1 rounded-xl border border-border-strong px-3 py-2 text-sm" />
                  <button type="button" className={secondary} onClick={() => {
                    const tag = newTag.trim();
                    if (!tag) return;
                    setRecipeTags(prev => prev.some(existing => existing.toLowerCase() === tag.toLowerCase()) ? prev : [...prev, tag]);
                    setNewTag("");
                    setSavedSuccess(false);
                  }}>Add tag</button>
                </div>
              </div>
            )}
            </div></div>}

        <div className="border-t border-border-divider pt-4">
          {templateIngredientHints.length > 0 && <details className="mb-3 rounded-xl border border-border-default p-3 text-sm text-text-secondary" open={!ingredients.length}>
            <summary className="cursor-pointer font-semibold text-brand-navy">Ingredients from the template</summary>
            <p className="my-2 text-xs">Match these to foods and verify amounts before recalculating macros.</p>
            <ul className="list-disc space-y-1 break-words pl-5">{templateIngredientHints.map((hint, index) => <li key={index}>{hint}</li>)}</ul>
          </details>}
          <IngredientStep showMeasures key={selectedCard?.id || "new"} ingredients={ingredients} requireExplicitGrams={fastHack} onDirtyChange={setMacrosDirty}
            onIngredientsChange={next => { setIngredients(next); setMacroOverride(null); setSavedSuccess(false); }} />
        </div>
            {!fastHack && <CardBenefitsFields value={benefits} onChange={updateBenefits} />}
            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => !title.trim() ? setFormError(proposed && fastHack ? "Enter an order name to continue." : "Enter a dish name to continue.") : macrosDirty ? setFormError("Calculate the macros for your current ingredients before continuing.") : go(2)}
                className={primary}
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>
        )}

        {fastHack && currentStep === 2 && <section>
          <FastHackOrderStep draft={order} steps={steps} onOrder={updateOrder}
            onSteps={next => { setSteps(next); setFormError(""); setSavedSuccess(false); }} />
          {footer(1, 3, () => !order.order_name.trim() ? "Enter the order name." : !cleanSteps.length ? "Add at least one order instruction." : null)}
        </section>}
        {fastHack && currentStep === 3 && <section>
          <FastHackComparisonStep fullComparison={proposed} draft={order} totals={totals} macroReady={nutritionReady} currentName={title} onOrder={updateOrder} benefits={benefits} onBenefits={updateBenefits} />
          {footer(2, 4, () => comparisonError(order))}
        </section>}
        {currentStep === photoStep && <section className="space-y-4">
          {!proposed && <header className="flex items-end justify-between gap-3 border-b border-border-divider pb-4">
            <div>
              <p aria-hidden="true" className="mb-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">{String(photoStep).padStart(2, "0")} · Photo</p>
              <h2 className="text-2xl font-bold tracking-tight text-brand-navy">Dish photo</h2>
              <p className="mt-1 text-sm text-text-secondary">{expandedStudio?`Creating a photo for ${title||"this dish"}. Use Image returns to your draft.`:"Add the image people will see on the card."}</p>
            </div>
            {resolvedImgSrc && <span role="status" className="hidden shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary sm:inline-flex"><Check size={14} /> Photo attached</span>}
          </header>}
          {selectionCanvas ? <>{selectionCanvas}<p className="text-xs text-text-secondary">The selected candidate is a preview. Use Image applies it to the dish card.</p><details className="rounded-xl border border-border-default p-3 text-sm"><summary className="cursor-pointer font-semibold">Edit Dish Context</summary><label className="mt-3 block">Description<Textarea className="mt-1 block w-full rounded-lg border p-2" value={description} onChange={e=>{setDescription(e.target.value);setSavedSuccess(false)}}/></label><p className="mt-1 text-xs text-text-secondary">Updates the card draft. Use the chat to change the selected image.</p></details></> : expandedStudio ? <>
          {imageEditor}</> : <>
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Dish photo choices">
            <button type="button" aria-label="Generate image" data-review-image-launcher disabled={uploadingPhoto} className="grid min-w-0 grid-cols-[36px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 rounded-xl sm:flex sm:flex-col sm:items-start sm:gap-2 border border-border-default bg-surface-card p-3 text-left hover:border-primary hover:bg-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50" onClick={()=>onOpenImageStudio({title,card_type:cardType,chain_or_prep:chainOrPrep,description,...(proposed?{promptOverride:imageBriefText,autoGenerate:false}:{}),...(draftForCard?{locationBrief:draftForCard}:{})})}><span className="row-span-2 grid size-9 place-items-center rounded-lg bg-primary-soft text-primary"><Camera size={19} aria-hidden/></span><span className="text-sm font-bold text-brand-navy">Generate image</span><span className="col-start-2 text-xs text-text-secondary">{proposed?(imageBriefText.trim()?"Create a new photo":"Describe a dish to begin"):"Create with Image Studio"}</span></button>
            <label onDragOver={event=>{event.preventDefault();if(!uploadingPhoto)setDraggingPhoto(true)}} onDragLeave={()=>setDraggingPhoto(false)} onDrop={event=>{event.preventDefault();setDraggingPhoto(false);void attachUpload(event.dataTransfer.files[0])}} className={`relative grid min-w-0 cursor-pointer grid-cols-[36px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 rounded-xl sm:flex sm:flex-col sm:items-start sm:gap-2 border border-border-default p-3 text-left focus-within:outline focus-within:outline-2 focus-within:outline-primary ${draggingPhoto?'bg-primary-soft':'bg-surface-card hover:border-primary hover:bg-primary-soft'}`}><span className="row-span-2 grid size-9 place-items-center rounded-lg bg-primary-soft text-primary"><UploadSimple size={19} aria-hidden/></span><span className="text-sm font-bold text-brand-navy">{uploadingPhoto?'Preparing photo…':'Upload photo'}</span><span className="col-start-2 text-xs text-text-secondary">JPG, PNG or WebP · 10 MB max</span><Input unstyled type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload a dish photo" className="sr-only" disabled={uploadingPhoto} onChange={event=>{void attachUpload(event.target.files?.[0]);event.currentTarget.value=""}}/></label>
            <button type="button" aria-label="Choose from library" className="grid min-w-0 grid-cols-[36px_minmax(0,1fr)] items-center gap-x-3 gap-y-1 rounded-xl sm:flex sm:flex-col sm:items-start sm:gap-2 border border-border-default bg-surface-card p-3 text-left hover:border-primary hover:bg-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" onClick={()=>setShowImagePicker(true)}><span className="row-span-2 grid size-9 place-items-center rounded-lg bg-primary-soft text-primary"><ImageIcon size={19} aria-hidden/></span><span className="text-sm font-bold text-brand-navy">Choose from library</span><span className="col-start-2 text-xs text-text-secondary">Reuse a saved image</span></button>
          </div>
          {resolvedImgSrc && <div data-attached-photo-preview className="grid min-w-0 items-center gap-4 rounded-xl border border-border-default bg-surface-card p-3 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] sm:gap-6 sm:p-4">
            <div className="mx-auto aspect-[4/3] w-full max-w-[17rem] overflow-hidden rounded-lg bg-[#F7F7F7]"><img src={resolvedImgSrc} alt={title ? `${title} dish photo` : "Selected dish photo"} className={foodArtworkClass(resolvedImgSrc,"block h-full w-full")} /></div>
            <div className="min-w-0 space-y-2"><span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-navy"><Check size={16} aria-hidden/>Current dish photo</span><p className="text-sm leading-relaxed text-text-secondary">{imageUrl.includes("demo_sample=1")?"Demo sample attached for this local walkthrough; it does not depict the requested dish.":"This is the image that will appear on your dish card."}</p><button className="min-h-10 rounded-lg border border-border-default px-3 text-xs font-semibold text-text-secondary hover:bg-background-warm hover:text-brand-navy" type="button" onClick={()=>{setImageUrl("");setSavedSuccess(false)}}>Remove photo</button></div>
          </div>}
          {uploadError && <p role="alert" className="text-sm text-red-700">{uploadError}</p>}
          {!proposed && imageEditor}
          </>}
          {!selectionCanvas && !expandedStudio && proposed && draftForCard && (imageUrl||draftForCard.references.length>0||savedStyleName) && (!savedStyleName ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-default bg-background-warm p-3"><div><p className="text-sm font-bold text-brand-navy">Reusable restaurant style</p><p className="text-xs text-text-secondary">Optional · Choose a reference for future {draftForCard.name} orders.</p></div><button type="button" disabled={!imageUrl&&!draftForCard.references.length} className={secondary} onClick={()=>setShowStyleDialog(true)}>Save restaurant style</button>{showStyleDialog&&<RestaurantStyleDialog brief={draftForCard} photo={imageUrl} photoSrc={resolvedImgSrc} onCancel={()=>setShowStyleDialog(false)} onSaved={name=>{setSavedStyleName(name);setShowStyleDialog(false);onLocationSaved?.();onToast("Restaurant style saved in this browser");}}/>}</div> : <p role="status" className="rounded-lg bg-primary-soft p-3 text-sm">Restaurant style saved locally · Version 1</p>)}
          {!selectionCanvas && !expandedStudio && (proposed ? <>{STUDIO_DEMO&&!imageUrl&&<div className="flex items-center justify-between gap-2"><p role="status" className="text-xs text-text-secondary">{savedSuccess?"Draft saved in this browser without a photo.":""}</p><button type="button" className="min-h-10 rounded-full px-3 text-xs font-semibold text-text-secondary underline" disabled={isSaving||uploadingPhoto||savedSuccess} onClick={()=>void saveCard(false)}>Save Draft</button></div>}{footer(photoStep - 1, reviewStep, () => !imageUrl ? "Choose a photo to review." : null)}</> : fastHack ? approveFooter(3) : footer(2, 4))}
        </section>}
        {!fastHack && currentStep === 2 && <section className="space-y-4">
          <header className="border-b border-border-divider pb-3"><p aria-hidden="true" className="mb-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">02 · Preparation</p><h2 className="text-2xl font-bold tracking-tight text-brand-navy">{stepNames[1]}</h2>
            <p className="mt-1 text-sm text-text-secondary">Add one cooking instruction at a time.</p></header>
          <div className="space-y-3"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-bold text-brand-navy">Cooking steps</h3><span className="text-xs text-text-secondary">{cleanSteps.length} entered</span></div>
          <ol className="space-y-2.5">{steps.map((step, index) => <li key={index} className="flex items-start gap-2.5">
            <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-ink">{index + 1}</span>
            <Textarea rows={2} ref={node=>{recipeStepFields.current[index]=node}} aria-label={`Step ${index + 1}`} value={step} placeholder="e.g. Preheat the oven"
              className="min-h-12 min-w-0 flex-1 resize-y text-sm"
              onChange={e => { setSteps(prev => prev.map((value, i) => i === index ? e.target.value : value)); setSavedSuccess(false); setFormError(""); }}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && index === steps.length - 1 && step.trim()) { e.preventDefault(); focusRecipeStep.current=steps.length; setSteps(prev => [...prev, ""]); } }} />
            {steps.length > 1 && <button type="button" aria-label={`Remove step ${index + 1}`} onClick={() => { setSteps(prev => prev.filter((_, i) => i !== index)); setSavedSuccess(false); }}
              className="ui-action grid size-11 shrink-0 place-items-center rounded-lg text-text-secondary hover:bg-background-warm hover:text-error-red"><Trash size={16} /></button>}
          </li>)}</ol>
          <button type="button" onClick={() => {focusRecipeStep.current=steps.length;setSteps(prev => [...prev, ""])}} className={secondary}><Plus size={15} /> Add step</button></div>
          {footer(1, 3)}
        </section>}
        {proposed && currentStep === reviewStep && <section aria-label="Review entered information" className="flex min-h-0 flex-col">
          <div className="min-h-0 space-y-4 xl:overflow-y-auto xl:overscroll-contain xl:pr-1">
          <header className="space-y-1"><p className="text-xs font-bold uppercase tracking-wider text-accent-ink">Final Check</p><h2 className="text-2xl font-bold text-brand-navy">Review &amp; Save</h2><p className="text-sm text-text-secondary">Check the essentials, then expand a section for details. Nothing is published from here.</p></header>
          <div className="flex items-center gap-3 rounded-xl border border-border-default bg-background-warm p-3">
            {resolvedImgSrc && <FoodArtwork src={resolvedImgSrc} className="size-20 shrink-0 rounded-lg" alt="Photo selected for this order" />}
            <div className="min-w-0 flex-1"><span className="text-xs font-semibold text-text-secondary">{fastHack?"Fast Food Hack":"Home Recipe"} · {mealCategoryLabels[reviewCategory]}</span><h3 className="break-words text-lg font-bold text-brand-navy">{title || "Untitled"}</h3>{fastHack&& <p className="text-sm text-text-secondary">{chainOrPrep || "No location selected"}</p>}<p className="mt-1 text-xs text-text-secondary">{ingredients.length} ingredients · {cleanSteps.length} steps · {visibleTags.length} tags</p></div>
          </div>
          <div><h3 className="mb-2 text-sm font-bold text-brand-navy">Nutrition summary</h3><div aria-label="Nutrition summary" className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-border-default p-3 sm:grid-cols-5">
            {([["Calories",totals.calories,"kcal"],["Protein",totals.protein_g,"g"],["Carbs",totals.carbs_g,"g"],["Fat",totals.fat_g,"g"],["Fiber",totals.fiber_g,"g"]] as const).map(([label,value,unit])=><div key={label} className="min-w-0"><p className="text-xs font-medium text-text-secondary">{label}</p><p className="mt-1 text-lg font-bold tabular-nums text-brand-navy">{nutritionReady ? formatNutritionValue(value,unit) : "—"}</p></div>)}
          </div></div>
          {([
            ["Details",1, [[fastHack?"Order Name":"Dish Name",title],["Description",description],["Meal Category",mealCategoryLabels[reviewCategory]],...(!fastHack?[["Total Time",prepMinutes?prepMinutes+"min":""]]:[]),...(fastHack?[["Location",chainOrPrep],...(draftForCard?[["Branch or Area",draftForCard.branch],["Packaging",draftForCard.packaging],["Style",savedStyleName?"Version 1 saved in this browser":"Not saved"]]:[])]:[]),["Tags",visibleTags.join(", ")]]],
            ["Ingredients & Nutrition",1,[["Ingredients",ingredients.map(i=>i.name+" · "+(i.unit_label||i.grams+"g")).join("\n")],["Sodium & Sugar","Not available in the current data source"]]],
            [fastHack?"Ordering Instructions":"Preparation",2,[...(fastHack?[["Order at the Counter",order.order_name],["Add",order.additions.filter(Boolean).join(", ")],["Remove",order.removals.filter(Boolean).join(", ")],["Tip",order.order_tip]]:[]),["Steps",cleanSteps.map((v,i)=>(i+1)+". "+v).join("\n")]]],
            ...(fastHack?[["Compare to Usual",3,[["Usual Order",order.usualName],["Calories",order.usualCalories?formatNutritionValue(order.usualCalories,"kcal"):""],["Protein",order.usualProtein?order.usualProtein+"g":""],...(STUDIO_DEMO?[["Usual carbs",order.usualCarbs?order.usualCarbs+"g":""],["Usual fat",order.usualFat?order.usualFat+"g":""],["Usual fiber",order.usualFiber?order.usualFiber+"g":""]]:[["Other Baseline Nutrients","Not available in the current data source"]])]]]:[]),
            ["Benefits",fastHack?3:1,[["Why It Works",benefits.reasons],["Goal Benefits",benefits.benefits]]],
            ["Dish Photo",photoStep,[["Selected Photo",imageUrl?"Attached":"Not recorded"]]]
          ] as [string,number,string[][]][]).map(([name,step,pairs])=><section key={name} className="border-b border-border-divider py-3 last:border-b-0">
            <div className="flex flex-wrap items-start justify-between gap-2"><details className="min-w-0 flex-1"><summary className="cursor-pointer rounded py-1 text-sm font-bold text-brand-navy focus-visible:ring-2 focus-visible:ring-primary">{name}<span className="ml-2 text-xs font-normal text-text-secondary">{name==="Details"?(!title.trim()||!description.trim()||(fastHack?!chainOrPrep.trim():!prepMinutes)?"Check essentials":"Details entered"):name==="Ingredients & Nutrition"?(nutritionReady?"Calculated":"Not calculated"):name==="Preparation"||name==="Ordering Instructions"?(cleanSteps.length?`${cleanSteps.length} steps entered`:"Steps not entered"):name==="Compare to Usual"?(savedOrder(order).comparison?"Comparison entered":"Optional comparison"):name==="Benefits"?"Optional notes":imageUrl?"Photo attached":"Photo needed"}</span></summary>
              <dl className="mt-2 space-y-2 border-t border-border-divider pt-2">{pairs.map(([label,value])=><div key={label} className="grid min-w-0 gap-1 text-sm sm:grid-cols-[minmax(6rem,1fr)_2fr] sm:gap-3"><dt className="text-xs text-text-secondary">{label}</dt><dd className="whitespace-pre-line break-words">{value||"Not entered"}</dd></div>)}</dl></details>
              <button type="button" aria-label={"Edit "+name} className={secondary} onClick={()=>{setReturningToReview(true);go(step)}}>Edit</button></div>
          </section>)}
          </div>
          {approveFooter(photoStep)}
        </section>}
        {!proposed && !fastHack && currentStep === 4 && <section><h2 className="text-xl font-bold text-brand-navy">Review and save</h2><p className="mt-2 text-sm text-text-secondary">Check the card preview and save when ready.</p>{approveFooter(3)}</section>}
      </div>
      {currentStep===photoStep && selectionChat ? <aside className="min-w-0 lg:col-start-1 lg:row-start-1 lg:sticky lg:top-5" aria-label="Image workspace actions">{selectionChat}</aside> : !photoOnly ? <aside className="min-w-0 xl:sticky xl:top-24" aria-label="Live card preview">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">Live preview</p>
        <FoodCardPreview cardType={cardType} title={title} description={description} chainOrPrep={chainOrPrep}
          tags={visibleTags} imageSrc={resolvedImgSrc} totals={totals} ingredients={ingredients} nutritionPending={macrosDirty} nutritionReady={nutritionReady} compactCreator steps={cleanSteps} />
      </aside> : null}
      </div>

      {/* Image Picker Modal */}
      {showImagePicker && (
        <div role="dialog" aria-modal="true" aria-label="Choose photo from library"
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowImagePicker(false);
          }}
        >
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[85vh] overflow-y-auto p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-brand-navy">Select Photo</h3>
              <button
                type="button"
                onClick={() => setShowImagePicker(false)} aria-label="Close photo library"
                className="p-1 text-slate-400 hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {libraryItems.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  Library
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                  {libraryItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setImageUrl(item.image_url);
                        setSavedSuccess(false);
                        setFormError("");
                        if (!title.trim())
                          setTitle(item.assigned_title || item.item_name);
                        setShowImagePicker(false);
                      }}
                      className="p-1.5 rounded-xl border border-slate-200 hover:border-primary bg-white text-left transition"
                    >
                      <FoodArtwork
                        src={cardPhotoUrl(item.image_url, API_BASE)}
                        alt={item.item_name}
                        className="aspect-square w-full rounded-md"
                      />
                      <div className="text-[10px] font-medium truncate mt-1" title={item.assigned_title || item.item_name}>
                        {item.assigned_title || item.item_name}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500">
                Catalog
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {INITIAL_QSR_RECORDS.slice(0, 12).map((rec) => {
                  const rel = `/mockups/items/${rec.asset_filename}`;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => {
                        setImageUrl(rel);
                        setSavedSuccess(false);
                        setFormError("");
                        if (!title.trim()) setTitle(rec.item_name);
                        if (!chainOrPrep.trim()) setChainOrPrep(rec.chain_name);
                        setShowImagePicker(false);
                      }}
                      className="p-1.5 rounded-xl border border-slate-200 hover:border-primary bg-white text-left transition"
                    >
                      <FoodArtwork
                        src={`${API_BASE}${rel}`}
                        alt={rec.item_name}
                        className="aspect-square w-full rounded-md"
                      />
                      <div className="text-[10px] font-medium truncate mt-1" title={rec.chain_name}>
                        {rec.chain_name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
