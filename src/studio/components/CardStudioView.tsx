import { AdminTags, uniqueTags } from "./AdminTags";
import { LocationSetup, RestaurantStyleConfirmation, emptyLocation, type LocationBrief } from "./LocationSetup";
import { RestaurantAutocomplete } from "@/studio/components/RestaurantAutocomplete";
import { studioFetch as fetch, STUDIO_DEMO } from "@/studio/demoApi";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Plus, Trash, Image as ImageIcon, X, ArrowRight, ArrowLeft, Camera, Check, UploadSimple } from "@phosphor-icons/react";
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
  libraryItems: LibraryItem[];
  catalog: readonly CatalogTemplate[];
  catalogStatus: "loading" | "ready" | "unavailable";
  config?: StudioConfig | null;
  initialDraft?: {
    title: string;
    card_type: "food_hack" | "recipe";
    chain_or_prep: string;
    image_url: string;
  } | null;
  selectedPhoto?: {
    image_url: string;
    filename?: string;
    nonce: number;
  } | null;
  selectedCard?: ConsumerCard | null;
  onCardSaved?: (card: ConsumerCard) => void;
  onDoneOverview?: () => void;
  onOpenImageStudio: (prefill?: {
    title: string;
    card_type: "food_hack" | "recipe";
    chain_or_prep: string;
    description: string;
    locationBrief?: LocationBrief;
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
  proposed = false, imageEditor, selectionCanvas, selectionChat, onLocationSaved, existingAdminTags=[],
  libraryItems,
  catalog,
  catalogStatus,
  config,
  initialDraft,
  selectedPhoto,
  selectedCard,
  onCardSaved,
  onDoneOverview,
  onOpenImageStudio,
  onToast,
}: CardStudioViewProps) {
  const [hasChosenType, setHasChosenType] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const focusDishName = useRef(false);
  const dishNameInput = useRef<HTMLInputElement>(null);

  const restaurantOptions = useMemo(() => {
    const fromConfig =
      config?.restaurants && Object.keys(config.restaurants).length > 0
        ? Object.values(config.restaurants).map((r) => r.display_name.replace(/ Style$/i, ""))
        : [];
    const fromRecords = INITIAL_QSR_RECORDS.map((r) => r.chain_name);
    return Array.from(
      new Set([...fromConfig, ...fromRecords, "Domino's"])
    ).sort();
  }, [config]);

  // Step 1: Food Details
  const [cardType, setCardType] = useState<"food_hack" | "recipe">("food_hack");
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
      setCardType(initialDraft.card_type);
      setTitle(initialDraft.title);
      setChainOrPrep(initialDraft.chain_or_prep);
      setImageUrl(initialDraft.image_url);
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
    dishNameInput.current?.focus();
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
    setAdminTags([]);
    setHasChosenType(true);
    setCurrentStep(1);
  }

  function populateCard(source: ConsumerCard, editingId: string | null) {
    setHasChosenType(true);
    setCurrentStep(1);
    setEditingCardId(editingId);
    setCardType(source.card_type);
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

  async function saveCard() {
    if (!title.trim()) { setCurrentStep(1); setFormError(proposed && fastHack ? "Enter an order name." : "Enter a dish name."); return; }
    if (fastHack && (!order.order_name.trim() || !cleanSteps.length)) { setCurrentStep(2); setFormError(!order.order_name.trim() ? "Enter the order name." : "Add at least one order instruction."); return; }
    if (fastHack && comparisonError(order)) { setCurrentStep(3); setFormError(comparisonError(order) || "Check the usual order."); return; }
    if (!imageUrl) { setCurrentStep(photoStep); setFormError("Choose a photo before approving this card."); return; }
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
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Save failed");
      const saved: ConsumerCard = data.card;
      setEditingCardId(saved.id);
      setSavedSuccess(true);
      onCardSaved?.(saved);
      onToast(`Saved "${saved.title}"`);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Could not save the card. Try again.");
    } finally {
      setIsSaving(false);
    }
  }

  const resolvedImgSrc = cardPhotoUrl(imageUrl, API_BASE);
  const cleanSteps = steps.filter((s) => s.trim().length > 0);

  if (!hasChosenType) {
    return <CreateEntry onChoose={startFlow} onTemplate={applyStarterTemplate} onCatalogTemplate={applyCatalogTemplate} catalog={catalog} catalogStatus={catalogStatus} />;
  }

  const stepNames = fastHack ? ["Fast Food Hack details", "Start your order", "Compared to the usual", "Dish photo", ...(proposed ? ["Review & Save"] : [])] : ["Recipe details", "Instructions", "Dish photo", proposed ? "Review & Save" : "Review"];
  const completedIngredients = ingredients.length > 0 && !macrosDirty;
  const complete = fastHack
    ? [!!title.trim() && completedIngredients, !!order.order_name.trim(), !!savedOrder(order).comparison, !!imageUrl, ...(proposed ? [savedSuccess] : [])]
    : [!!title.trim() && completedIngredients, cleanSteps.length > 0, !!imageUrl, false];
  const go = (step: number) => { if (currentStep === 1 && step !== 1 && macrosDirty) { setFormError("Calculate the macros for your current ingredients before leaving this step."); return; } setFormError(""); setCurrentStep(step); if (step === reviewStep) setReturningToReview(false); };
  const updateOrder = (patch: Partial<OrderDraft>) => {
    setOrder(prev => ({ ...prev, ...patch })); setFormError(""); setSavedSuccess(false);
  };
  const updateBenefits = (value: CardBenefitsDraft) => { setBenefits(value); setSavedSuccess(false); };
  const primary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-[#131F38] px-4 py-2 text-sm font-semibold text-white hover:bg-[#253B5C] disabled:opacity-50";
  const secondary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#131F38] hover:border-[#8393A9]";
  const footer = (prev: number, next: number, validation?: () => string | null) => (
    <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-200 pt-4">
      <button type="button" onClick={() => go(prev)} className={secondary}><ArrowLeft size={14} /> Back</button>
      <button type="button" onClick={() => { const error = validation?.(); if (error) setFormError(error); else go(next); }} className={primary}>Continue <ArrowRight size={14} /></button>
    </div>
  );

  const approveFooter = (previous: number) => <>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
      <button type="button" onClick={() => go(previous)} className={secondary}><ArrowLeft size={14} /> Back</button>
      <button type="button" disabled={isSaving || uploadingPhoto || savedSuccess} onClick={() => void saveCard()} className={primary}>
        <Check size={16} /> {isSaving ? "Saving…" : "Approve & save"}
      </button>
    </div>
    {STUDIO_DEMO && !savedSuccess && <p className="text-xs text-slate-600">Saves to this browser. Nothing is published.</p>}
    {savedSuccess && <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
      <span>{STUDIO_DEMO ? "Card saved in this browser." : "Card saved."}</span>
      {onDoneOverview && <button type="button" onClick={onDoneOverview} className="font-semibold underline">View in Overview</button>}
    </div>}
  </>;

  return (
    <div className="w-full min-w-0 space-y-5 pb-10">
      <CreatorProgress steps={stepNames} complete={complete} current={currentStep} type={fastHack ? "Fast Food Hack" : "Recipe"} onSelect={go} />
      <div className={"grid min-w-0 grid-cols-1 items-start gap-5 " + (currentStep===photoStep && selectionChat ? "lg:grid-cols-[minmax(0,38fr)_minmax(0,62fr)] lg:gap-4" : "xl:grid-cols-[minmax(0,1fr)_320px]")}>
      <div className="min-w-0 rounded-2xl border border-border-default bg-white p-4 shadow-[0_8px_30px_rgba(19,31,56,.035)] sm:p-6" aria-label={stepNames[currentStep - 1]}>
        {formError && <p role="alert" className="mb-4 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900">{formError}</p>}
        {proposed && returningToReview && currentStep !== reviewStep && <div className="mb-4 flex items-center justify-between gap-2 border-b border-border-divider pb-3 text-sm"><span>Editing a reviewed section</span><button type="button" className={secondary} onClick={() => go(reviewStep)}>Return to Review</button></div>}
        {/* STEP 1: FOOD DETAILS */}
        {currentStep === 1 && (
          <section className="space-y-5">
            <header className="border-b border-border-divider pb-4">
              <p aria-hidden="true" className="mb-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">01 · Details</p>
              <h2 className="text-2xl font-bold tracking-tight text-brand-navy">{stepNames[0]}</h2>
              <p className="mt-1 text-sm text-text-secondary">The name and description appear on the card.</p>
            </header>
            <div className={`grid gap-4 ${cardType === "food_hack" ? "md:grid-cols-2" : ""}`}>
            <div className="min-w-0">
              <label
                htmlFor="forkstudio-dish-name"
                className="mb-1.5 block text-sm font-semibold text-brand-navy"
              >
                {proposed && fastHack ? "Order Name" : "Dish Name"}
              </label>
              <input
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
                className="w-full h-11 px-3.5 rounded-xl border border-border-strong text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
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
                  onChange={value => { setChainOrPrep(value); setSavedSuccess(false); }} />
                {proposed && <button type="button" onClick={() => {setShowNewLocation(v=>!v); if (!locationDraft.dish) setLocationDraft(d=>({...d,dish:title}));}} className="mt-1 rounded px-1 py-2 text-sm font-semibold text-primary">{showNewLocation ? "Close Location Setup" : "+ Add New Location"}</button>}
                {proposed && stagedLocation && chainOrPrep === stagedLocation.name.trim() && <p className="text-xs text-text-secondary">{savedStyleName ? "Style saved locally." : "Brief attached to this draft. Confirm the reusable style in Dish Photo."}</p>}
              </div>
            ) : null}
            {proposed && fastHack && showNewLocation && <LocationSetup options={restaurantOptions} draft={locationDraft} onChange={setLocationDraft} onCancel={()=>setShowNewLocation(false)} onUse={()=>{setStagedLocation(locationDraft);setChainOrPrep(locationDraft.name.trim());setSavedStyleName("");setShowNewLocation(false);setSavedSuccess(false);}}/>}
            {proposed && <AdminTags selected={adminTags} known={existingAdminTags} onChange={tags=>{setAdminTags(tags);setSavedSuccess(false)}}/>}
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
                            ? "bg-[#131F38] text-white border-[#131F38]"
                            : "bg-white text-slate-600 border-slate-200 hover:border-[#131F38]"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex gap-2">
                  <input aria-label="New tag" value={newTag} maxLength={50} onChange={e => setNewTag(e.target.value)} placeholder="Add a tag" className="min-w-0 flex-1 rounded-xl border border-border-strong px-3 py-2 text-sm" />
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
            </div>
            <div>
              <label
                htmlFor="forkstudio-description"
                className="mb-1.5 block text-sm font-semibold text-brand-navy"
              >
                Description
              </label>
              <textarea
                id="forkstudio-description"
                rows={2}
                value={description}
                onChange={(e) => { setDescription(e.target.value); setSavedSuccess(false); }}
                placeholder="Briefly describe the dish"
                className="w-full px-3.5 py-2.5 rounded-xl border border-border-strong text-sm text-brand-navy focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
              />
            </div>

        <div className="border-t border-border-divider pt-5">
          {templateIngredientHints.length > 0 && <details className="mb-3 rounded-xl border border-border-default p-3 text-sm text-text-secondary" open={!ingredients.length}>
            <summary className="cursor-pointer font-semibold text-brand-navy">Ingredients from the template</summary>
            <p className="my-2 text-xs">Match these to foods and verify amounts before recalculating macros.</p>
            <ul className="list-disc space-y-1 break-words pl-5">{templateIngredientHints.map((hint, index) => <li key={index}>{hint}</li>)}</ul>
          </details>}
          <IngredientStep showMeasures={proposed} key={selectedCard?.id || "new"} ingredients={ingredients} requireExplicitGrams={fastHack} onDirtyChange={setMacrosDirty}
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
          <FastHackComparisonStep fullComparison={proposed} draft={order} totals={totals} macroReady={completedIngredients || Boolean(macroOverride && !macrosDirty)} onOrder={updateOrder} />
          <div className="mt-5 border-t border-border-divider pt-5"><CardBenefitsFields value={benefits} onChange={updateBenefits} /></div>
          {footer(2, 4, () => comparisonError(order))}
        </section>}
        {currentStep === photoStep && <section className="space-y-4">
          <header className="flex items-end justify-between gap-3 border-b border-border-divider pb-4">
            <div>
              <p aria-hidden="true" className="mb-1 text-[10px] font-bold uppercase tracking-wider text-accent-ink">{String(photoStep).padStart(2, "0")} · Photo</p>
              <h2 className="text-2xl font-bold tracking-tight text-brand-navy">Dish photo</h2>
              <p className="mt-1 text-sm text-text-secondary">Add the image people will see on the card.</p>
            </div>
            {resolvedImgSrc && <span role="status" className="hidden shrink-0 items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary sm:inline-flex"><Check size={14} /> Photo attached</span>}
          </header>
          {selectionCanvas ? <>{selectionCanvas}<details className="rounded-xl border border-border-default p-3 text-sm"><summary className="cursor-pointer font-semibold">Edit Dish Context</summary><label className="mt-3 block">Description<textarea className="mt-1 block w-full rounded-lg border p-2" value={description} onChange={e=>{setDescription(e.target.value);setSavedSuccess(false)}}/></label><p className="mt-1 text-xs text-text-secondary">Updates the card draft. Use the chat to change the selected image.</p></details></> : <>
          <div className="overflow-hidden rounded-2xl border border-border-default">
            {resolvedImgSrc && <div className="bg-white px-3 py-3 sm:px-6 sm:py-4">
              <img src={resolvedImgSrc} alt={title ? `${title} dish photo` : "Selected dish photo"} className="mx-auto h-44 max-w-full rounded-lg object-contain sm:h-52" />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border-divider pt-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary sm:hidden"><Check size={14} /> Photo attached</span>
                <span className="hidden text-xs text-text-secondary sm:inline">{title || "Selected photo"}</span>
                <button className="ml-auto rounded-full px-2 py-1 text-xs font-semibold text-text-secondary underline underline-offset-3 hover:text-brand-navy" type="button" onClick={() => { setImageUrl(""); setSavedSuccess(false); }}>Remove photo</button>
              </div>
            </div>}
            <label onDragOver={e => { e.preventDefault(); if (!uploadingPhoto) setDraggingPhoto(true); }} onDragLeave={() => setDraggingPhoto(false)}
              onDrop={e => { e.preventDefault(); setDraggingPhoto(false); void attachUpload(e.dataTransfer.files[0]); }}
              className={`relative flex cursor-pointer items-center gap-3 px-4 py-4 focus-within:ring-2 focus-within:ring-inset focus-within:ring-primary ${resolvedImgSrc ? "border-t border-border-divider" : "flex-col justify-center text-center sm:py-8"} ${draggingPhoto ? "bg-primary-soft" : "bg-background-warm hover:bg-primary-soft/75"}`}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-border-default bg-white text-primary"><UploadSimple size={20} aria-hidden="true" /></span>
              <span className="min-w-0"><span className="block text-sm font-semibold text-brand-navy">{uploadingPhoto ? "Preparing photo…" : resolvedImgSrc ? "Replace with an upload" : "Drop an image here or browse"}</span>
                <span className="text-xs text-text-secondary">JPG, PNG or WebP · 10 MB maximum</span></span>
              <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload a dish photo" className="sr-only" disabled={uploadingPhoto}
                onChange={e => { void attachUpload(e.target.files?.[0]); e.currentTarget.value = ""; }} />
            </label>
          </div>
          {uploadError && <p role="alert" className="text-sm text-red-700">{uploadError}</p>}
          {imageEditor}
          <div className="flex flex-wrap items-center gap-2">
            {!imageEditor && <button type="button" data-review-image-launcher={proposed ? true : undefined} className={primary} onClick={() => onOpenImageStudio({ title, card_type: cardType, chain_or_prep: chainOrPrep, description, ...(draftForCard ? { locationBrief:draftForCard } : {}) })}><Camera size={16} /> Generate image</button>}
            <button type="button" className={secondary} onClick={() => setShowImagePicker(true)}><ImageIcon size={16} /> Choose from library</button>
          </div>
          </>}
          {!selectionCanvas && proposed && draftForCard && (!savedStyleName ? <RestaurantStyleConfirmation key={draftForCard.name+"|"+imageUrl} brief={draftForCard} photo={imageUrl} photoSrc={resolvedImgSrc} onSaved={name=>{setSavedStyleName(name);onLocationSaved?.();onToast("Restaurant style saved in this browser");}}/> : <p role="status" className="rounded-lg bg-primary-soft p-3 text-sm">Restaurant style saved locally · Version 1</p>)}
          {!selectionCanvas && (proposed ? footer(photoStep - 1, reviewStep, () => !imageUrl ? "Choose a photo to review." : null) : fastHack ? approveFooter(3) : footer(2, 4))}
        </section>}
        {!fastHack && currentStep === 2 && <section className="space-y-4">
          <div><h2 className="text-xl font-bold text-[#131F38]">{stepNames[1]}</h2>
            <p className="mt-1 text-sm text-slate-600">Add one cooking instruction at a time.</p></div>
          <ol className="space-y-2.5">{steps.map((step, index) => <li key={index} className="flex items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-[#131F38]">{index + 1}</span>
            <input type="text" aria-label={`Step ${index + 1}`} value={step} placeholder="e.g. Preheat the oven"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm"
              onChange={e => { setSteps(prev => prev.map((value, i) => i === index ? e.target.value : value)); setSavedSuccess(false); setFormError(""); }}
              onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing && index === steps.length - 1 && step.trim()) { e.preventDefault(); setSteps(prev => [...prev, ""]); } }} />
            {steps.length > 1 && <button type="button" aria-label={`Remove step ${index + 1}`} onClick={() => { setSteps(prev => prev.filter((_, i) => i !== index)); setSavedSuccess(false); }}
              className="p-2 text-slate-500 hover:text-red-700"><Trash size={16} /></button>}
          </li>)}</ol>
          <button type="button" onClick={() => setSteps(prev => [...prev, ""])} className={secondary}><Plus size={15} /> Add step</button>
          {footer(1, 3)}
        </section>}
        {proposed && currentStep === reviewStep && <section aria-label="Review entered information" className="space-y-4">
          <h2 className="text-2xl font-bold text-brand-navy">Review &amp; Save</h2><p className="text-sm text-text-secondary">Check the details below. Edit any section without starting over.</p>
          {([
            ["Details", 1, [["Name", title], ["Description", description], ...(fastHack ? [["Location", chainOrPrep],...(draftForCard ? [["Branch or area",draftForCard.branch],["Packaging",draftForCard.packaging],["Style",savedStyleName ? "Version 1 saved in this browser" : "Not saved"]] : [])] : []), ["Tags", visibleTags.join(", ")]]],
            ["Ingredients & Nutrition", 1, [["Ingredients", ingredients.map(i => i.name + " · " + (i.unit_label || i.grams + "g")).join("\n")], ["Total", (completedIngredients || macroOverride) ? totals.calories+"kcal · Protein "+totals.protein_g+"g · Carbs "+totals.carbs_g+"g · Fat "+totals.fat_g+"g · Fiber "+totals.fiber_g+"g" : "Not recorded"]]],
            [fastHack ? "Ordering Instructions" : "Preparation", 2, [...(fastHack ? [["Order at the counter", order.order_name], ["Add", order.additions.filter(Boolean).join(", ")], ["Remove", order.removals.filter(Boolean).join(", ")], ["Tip", order.order_tip]] : []), ["Steps", cleanSteps.map((v, i) => (i+1)+". "+v).join("\n")]]],
            ...(fastHack ? [["Compare to Usual",3, [["Usual order", order.usualName], ["Calories", order.usualCalories ? order.usualCalories+"kcal" : ""], ["Protein", order.usualProtein ? order.usualProtein+"g" : ""], ["Other baseline nutrients","Not available in the current data source"]]]] : []),
            ["Benefits", fastHack ? 3 : 1, [["Why it works", benefits.reasons], ["Goal benefits", benefits.benefits]]],
            ["Dish Photo", photoStep, [["Selected photo", imageUrl ? "Attached" : "Not recorded"]]],
          ] as [string,number,string[][]][]).map(([name, step, pairs]) => <section key={name} className="rounded-xl border border-border-default p-4"><header className="flex items-center justify-between gap-2"><h3 className="font-bold text-brand-navy">{name}</h3><button type="button" aria-label={"Edit "+name} className={secondary} onClick={() => { setReturningToReview(true); go(step); }}>Edit</button></header><dl className="mt-2 space-y-2">{pairs.map(([label,value]) => <div key={label} className="grid min-w-0 grid-cols-[minmax(6rem,1fr)_2fr] gap-3 text-sm"><dt className="text-text-secondary">{label}</dt><dd className="whitespace-pre-line break-words">{value || "Not entered"}</dd></div>)}</dl>{name === "Dish Photo" && resolvedImgSrc && <img src={resolvedImgSrc} className="mt-2 h-20 rounded-lg object-contain" alt="Photo selected for this order" />}</section>)}
          {approveFooter(photoStep)}
        </section>}
        {!proposed && !fastHack && currentStep === 4 && <section><h2 className="text-xl font-bold text-brand-navy">Review and save</h2><p className="mt-2 text-sm text-text-secondary">Check the card preview and save when ready.</p>{approveFooter(3)}</section>}
      </div>
      {currentStep===photoStep && selectionChat ? <aside className="min-w-0 lg:sticky lg:top-5" aria-label="Image workspace actions">{selectionChat}</aside> : <aside className="min-w-0 xl:sticky xl:top-5" aria-label="Live card preview">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600">Live preview</p>
        <FoodCardPreview cardType={cardType} title={title} description={description} chainOrPrep={chainOrPrep}
          tags={visibleTags} imageSrc={resolvedImgSrc} totals={totals} ingredients={ingredients} nutritionPending={macrosDirty} steps={cleanSteps} />
      </aside>}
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
              <h3 className="text-sm font-bold text-[#131F38]">Select Photo</h3>
              <button
                type="button"
                onClick={() => setShowImagePicker(false)} aria-label="Close photo library"
                className="p-1 text-slate-400 hover:text-[#0F172A]"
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
                      className="p-1.5 rounded-xl border border-slate-200 hover:border-[#131F38] bg-white text-left transition"
                    >
                      <img
                        src={cardPhotoUrl(item.image_url, API_BASE)}
                        alt={item.item_name}
                        className="aspect-square w-full object-contain"
                      />
                      <div className="text-[10px] font-medium truncate mt-1">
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
                      className="p-1.5 rounded-xl border border-slate-200 hover:border-[#131F38] bg-white text-left transition"
                    >
                      <img
                        src={`${API_BASE}${rel}`}
                        alt={rec.item_name}
                        className="aspect-square w-full object-contain"
                      />
                      <div className="text-[10px] font-medium truncate mt-1">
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
