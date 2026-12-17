import { useEffect, useRef, useState } from "react";
import { compileStudioPrompt, type VisualBrief } from "../studioBrief";
import { INITIAL_QSR_RECORDS, QUICK_PRESETS } from "../types";

const records = INITIAL_QSR_RECORDS.map(record => ({
  id: String(record.id), title: record.item_name, source: record.chain_name,
  angle: record.camera_angle, details: record.visual_description,
  storedPackaging: record.packaging_type,
}));
const recipe = QUICK_PRESETS.find(preset => preset.dish_type === "home_cook")!;
const variants = ["Balanced", "Tighter crop", "More space", "Softer shadow"];

export default function RestaurantPrompts({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<"fast_hack" | "recipe">("fast_hack");
  const [search, setSearch] = useState("");
  const [id, setId] = useState(records[0].id);
  const [variant, setVariant] = useState(0);
  const [copied, setCopied] = useState("");
  const list = records.filter(record => `${record.source} ${record.title}`.toLowerCase().includes(search.trim().toLowerCase()));
  const selected = list.find(record => record.id === id) ?? list[0];
  const brief: VisualBrief | undefined = view === "recipe"
    ? { kind: "recipe", dish: recipe.item_name, visibleDetails: recipe.visual_description, cameraAngle: recipe.camera_angle, background: "#FFFFFF", vessel: "plain_dishware" }
    : selected && { kind: "fast_hack", dish: selected.title, restaurant: selected.source, visibleDetails: selected.details, cameraAngle: selected.angle, background: "#FFFFFF", vessel: "clear_unbranded_packaging" };
  const prompt = brief ? compileStudioPrompt(brief, variant) : "";

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const previous = document.activeElement;
    if (typeof node.showModal === "function") node.showModal();
    else node.setAttribute("open", "");
    node.querySelector("button")?.focus();
    return () => {
      if (node.open && typeof node.close === "function") node.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="restaurant-prompts-title" onCancel={event => { event.preventDefault(); onClose(); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[min(62rem,calc(100%-2rem))] max-w-none overflow-auto rounded-2xl border border-slate-200 bg-white p-0 text-brand-navy shadow-xl backdrop:bg-slate-950/40">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
        <h2 className="text-lg font-bold" id="restaurant-prompts-title">Restaurant prompts</h2>
        <button type="button" onClick={onClose} className="rounded-full border border-slate-200 px-3 py-1.5 text-sm font-semibold">Close</button>
      </header>
      <div className="space-y-4 p-5">
        <p className="text-sm text-slate-600">Read-only presets bundled with the app, not a live restaurant database. This previews the Studio prompt without generating an image.</p>
        <div className="flex gap-2">
          {(["fast_hack", "recipe"] as const).map(kind => <button key={kind} type="button" aria-pressed={view === kind}
            className="rounded-full border border-slate-200 px-3 py-2 text-sm font-semibold aria-pressed:bg-brand-navy aria-pressed:text-white"
            onClick={() => { setView(kind); setCopied(""); }}>{kind === "fast_hack" ? "Fast Hacks" : "Recipe rules"}</button>)}
        </div>
        <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-2">
            {view === "fast_hack" ? <>
              <label className="block text-sm font-semibold" htmlFor="restaurant-prompt-search">Find a restaurant meal</label>
              <input id="restaurant-prompt-search" value={search} onChange={event => { setSearch(event.target.value); setCopied(""); }} placeholder="Search restaurant or meal"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <ul className="max-h-80 space-y-1 overflow-auto">
                {list.map(record => <li key={record.id}><button type="button" aria-pressed={record.id === selected?.id}
                  onClick={() => { setId(record.id); setCopied(""); }}
                  className="w-full rounded-lg border border-slate-200 p-2 text-left text-sm aria-pressed:border-brand-navy aria-pressed:bg-slate-100">
                  <span className="block text-xs text-slate-600">{record.source}</span>{record.title}
                </button></li>)}
              </ul>
              {!list.length && <p role="status" className="text-sm text-slate-600">No matching restaurant meals.</p>}
            </> : <p className="text-sm text-slate-600">Recipe example: {recipe.item_name}. Sandwiches use eye level; bowls, soups, salads and plates are shot overhead.</p>}
          </div>
          {brief && <section aria-label="Compiled prompt" className="min-w-0 space-y-3">
            <h3 className="font-semibold">{brief.dish}</h3>
            <p className="text-sm text-slate-600">Pure white background · {brief.cameraAngle === "overhead_90deg" ? "90° overhead" : "0° eye level"} · {view === "recipe" ? "White dishware" : "Clear, unbranded packaging"}</p>
            {view === "fast_hack" && selected?.storedPackaging && <details className="rounded-lg border border-slate-200 p-2 text-sm text-slate-700">
              <summary className="cursor-pointer">Stored packaging reference</summary>
              <p className="mt-2">{selected.storedPackaging}</p>
              <p className="mt-1">Reference only. The current Studio prompt uses the clear, unbranded packaging rule.</p>
            </details>}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <label htmlFor="restaurant-prompt-variant">Option</label>
              <select id="restaurant-prompt-variant" className="rounded-lg border border-slate-300 p-2"
                value={variant} onChange={event => { setVariant(Number(event.target.value)); setCopied(""); }}>
                {variants.map((name, index) => <option key={name} value={index}>{index + 1}. {name}</option>)}
              </select>
              <button type="button" className="ml-auto rounded-full border border-slate-300 px-3 py-2 font-semibold" onClick={async () => {
                try { await navigator.clipboard.writeText(prompt); setCopied("Prompt copied."); }
                catch { setCopied("Couldn’t copy automatically. Select the prompt and copy it manually."); }
              }}>Copy prompt</button>
            </div>
            <pre className="whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed">{prompt}</pre>
            <p role="status" className="text-xs text-slate-600">{copied}</p>
          </section>}
        </div>
      </div>
    </dialog>
  );
}
