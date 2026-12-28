import { FoodArtwork } from "@/components/FoodArtwork";
import { Field, Select, Input, Textarea } from "@/components/ui/Field";
import { Button, buttonClass } from "@/components/ui/Button";
import { studioFetch as fetch, STUDIO_DEMO } from "@/studio/demoApi";

import { useEffect, useRef, useState } from "react";
import {
  CloudArrowUp,
  DownloadSimple,
  FileCsv,
  FilePdf,
  CheckCircle,
  Warning,
  FileZip,
  Sparkle,
  WarningCircle,
  ArrowRight,
  CaretDown,
  MagnifyingGlass,
  Image,
  X,
} from "@/theme/AdminGlyphs";
import {
  API_BASE,
  GenerationResult,
  ImageModelConfig,
  StudioConfig,
} from "../types";

export interface BulkRow {
  rowNum: number;
  rank: number;
  item_name: string;
  category: string;
  visual_description: string;
  dish_type: string;
  camera_angle?: string;
  match_score: number;
  match_status: "exact_match" | "partial_match" | "no_match";
  guidance: string;
  status: "pending" | "running" | "success" | "failed";
  app_status?: "idle" | "uploading" | "uploaded" | "upload_failed";
  error?: string;
  result?: GenerationResult;
}

export interface BulkDraftSession {
  file: File | null;
  kind: "csv" | "pdf" | null;
  ocrSource: string;
  rows: BulkRow[];
  fileNotice: string;
}

interface BulkRunnerViewProps {
  activeModel: ImageModelConfig;
  config?: StudioConfig | null;
  onBuildCard?: (row: {
    item_name: string;
    category: string;
    dish_type: string;
    image_url: string;
  }) => void;
  onCardUploaded?: (card: import("../types").ConsumerCard) => void;
  onToast: (msg: string) => void;
  onBusyChange?: (busy: boolean) => void;
  draftSession?: BulkDraftSession | null;
  onDraftChange?: (draft: BulkDraftSession) => void;
}

const MAX_ROWS = 250;

function parseCsvLines(text: string): { records: Record<string, string>[]; truncated: boolean } {
  const values: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const finishCell = () => { row.push(cell.trim()); cell = ""; };
  const finishRow = () => { finishCell(); if (row.some(Boolean)) values.push(row); row = []; };
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (ch === "," && !quoted) finishCell();
    else if ((ch === "\n" || ch === "\r") && !quoted) {
      if (ch === "\r" && source[i + 1] === "\n") i++;
      finishRow();
    } else cell += ch;
  }
  if (quoted) throw new Error("An opening quote is missing its closing quote. Fix the CSV and try again.");
  if (cell || row.length) finishRow();
  if (values.length < 2) throw new Error("The CSV is empty. Include a header and at least one dish.");
  const headers = values[0].map((h) => h.toLowerCase());
  if (!["item_name","dish_name"].some(h => headers.includes(h))) {
    throw new Error("Missing dish-name column. Download the sample CSV to check the required headings.");
  }
  return {
    records: values.slice(1, MAX_ROWS + 1).map(vals => Object.fromEntries(headers.map((h, i) => [h, vals[i] ?? ""]))),
    truncated: values.length > MAX_ROWS + 1,
  };
}

function categoryOptions(config: StudioConfig | null | undefined, dishType: string) {
  return dishType === "home_cook"
    ? Object.entries(config?.home_cook_plates || {}).map(([slug, label]) => ({ slug, label, name: slug.split("_").map(word => word[0].toUpperCase()+word.slice(1)).join(" ") }))
    : Object.entries(config?.restaurants || {}).map(([slug, restaurant]) => ({ slug, label: restaurant.packaging_type, name: restaurant.display_name }));
}

function rowIssues(row: Pick<BulkRow, "item_name" | "category" | "visual_description" | "dish_type">, config?: StudioConfig | null) {
  const required = [];
  if (!row.item_name.trim()) required.push("Dish name");
  if (!row.category.trim()) required.push(row.dish_type === "home_cook" ? "Serving style" : "Restaurant");
  if (!row.visual_description.trim()) required.push("Dish description");
  const suggestions = [];
  if (row.item_name.trim() && row.item_name.trim().length < 3) suggestions.push("Use a fuller dish name");
  if (row.category.trim() && !categoryOptions(config, row.dish_type).some(option => option.slug === row.category.toLowerCase().trim())) suggestions.push(row.dish_type === "home_cook" ? "Verify serving style" : "Select a known restaurant");
  if (row.visual_description.trim() && row.visual_description.trim().length < 12) suggestions.push("Add a fuller dish description (12+ characters)");
  return { required, suggestions };
}

function scoreRow(row: Pick<BulkRow, "item_name" | "category" | "visual_description" | "dish_type">, config?: StudioConfig | null): Pick<BulkRow, "match_score" | "match_status" | "guidance"> {
  const match = categoryOptions(config, row.dish_type).find(option=>option.slug===row.category.toLowerCase().trim());
  const name = row.item_name.trim(), description = row.visual_description.trim();
  const score = (match ? 70 : row.category.trim() ? 25 : 0) + (description.length >= 12 ? 20 : description.length >= 4 ? 10 : 0) + (name.length >= 3 ? 10 : 0);
  const {required, suggestions} = rowIssues(row, config);
  return {
    match_score: score,
    match_status: score === 100 ? "exact_match" : score >= 50 ? "partial_match" : "no_match",
    guidance: required.length ? "Fill in " + required.join(", ").toLowerCase() + " before generating."
      : suggestions.length ? suggestions.join(". ") + "."
      : "Details match " + (match?.name || "the chosen style") + ". Ready to generate.",
  };
}

function prioritizeRows(list: BulkRow[]): BulkRow[] {
  // Priority: items < 100% come FIRST (lowest score first so biggest gaps are top), then 100% items
  return [...list]
    .sort((a, b) => {
      const aNeeds = a.match_score < 100 ? 0 : 1;
      const bNeeds = b.match_score < 100 ? 0 : 1;
      if (aNeeds !== bNeeds) return aNeeds - bNeeds;
      return a.match_score - b.match_score;
    })
    .map((item, idx) => ({ ...item, rank: idx + 1 }));
}

export default function BulkRunnerView({
  activeModel,
  config,
  onBuildCard,
  onCardUploaded,
  onBusyChange,
  draftSession,
  onDraftChange,
}: BulkRunnerViewProps) {
  const [batchFile, setBatchFile] = useState<File | null>(draftSession?.file ?? null);
  const [fileKind, setFileKind] = useState<"csv" | "pdf" | null>(draftSession?.kind ?? null);
  const [ocrSource, setOcrSource] = useState(draftSession?.ocrSource ?? "");
  const [rows, setRows] = useState<BulkRow[]>(draftSession?.rows ?? []);
  const [isDragging, setIsDragging] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isUploadingAll, setIsUploadingAll] = useState(false);
  const [isZipDownloading, setIsZipDownloading] = useState(false);
  const [activityNotice, setActivityNotice] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [fileNotice, setFileNotice] = useState(draftSession?.fileNotice ?? "");
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [confirmIds, setConfirmIds] = useState<number[] | null>(null);
  const [filter, setFilter] = useState<"all"|"review"|"ready"|"generated"|"saved">("all");
  const [query, setQuery] = useState("");
  const [openRows, setOpenRows] = useState<number[]>([]);
  const [runProgress, setRunProgress] = useState<{done:number;total:number;label:string}|null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const reviewRef = useRef<HTMLElement>(null);
  const focusReviewPending = useRef(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const busy = isReading || isRunning || isUploadingAll || isZipDownloading;
  const lock = () => { if (busyRef.current) return false; busyRef.current = true; onBusyChange?.(true); return true; };
  const unlock = () => { busyRef.current = false; onBusyChange?.(false); };
  useEffect(() => { onDraftChange?.({file:batchFile,kind:fileKind,ocrSource,rows,fileNotice}); },[batchFile,fileKind,ocrSource,rows,fileNotice,onDraftChange]);
  useEffect(() => {
    if (!focusReviewPending.current || !rows.length) return;
    focusReviewPending.current = false;
    reviewRef.current?.scrollIntoView?.({block:"nearest"});
    reviewRef.current?.focus({preventScroll:true});
  }, [batchFile, rows.length]);

  async function loadFile(file: File) {
    if (!lock()) return;
    setIsReading(true); setFileError(""); setPendingFile(null);
    const kind = file.name.toLowerCase().endsWith(".pdf") ? "pdf" : "csv";
    try {
      let mapped: BulkRow[], warning = "", source = "";
      if (kind === "csv") {
        const text = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Could not read the file. Try selecting it again."));
          reader.readAsText(file);
        });
        const parsed = parseCsvLines(text);
        if (parsed.truncated) warning = "This batch includes the first 250 CSV items. Split the remaining items into a separate file.";
        mapped = parsed.records.map((r, idx) => {
          const fields = {
            item_name: (r.item_name || r.dish_name || "").trim(),
            category: (r.category || r.chain_slug || "").trim(),
            visual_description: (r.visual_description || r.ingredients_list || "").trim(),
            dish_type: (r.dish_type || r.mode || "restaurant").trim(),
          };
          return { rowNum: idx + 1, rank: idx + 1, ...fields, camera_angle: (r.camera_angle || "").trim() || undefined, ...scoreRow(fields,config), status:"pending" };
        });
      } else {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch(`${API_BASE}/api/bulk/parse-pdf`, { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "PDF extraction failed.");
        source = data.source || "pdf_text";
        const items: Partial<BulkRow>[] = data.items || [];
        mapped = items.map((it, idx) => {
          const fields = {
            item_name: it.item_name || `Item #${idx+1}`,
            category: it.category || "chipotle",
            visual_description: it.visual_description || it.item_name || "",
            dish_type: it.dish_type || "restaurant",
          };
          return { rowNum: it.rowNum || idx+1, rank: it.rank || idx+1, ...fields, camera_angle:it.camera_angle,
            match_score: it.match_score ?? 0, match_status:it.match_status || "no_match",
            guidance: it.guidance || "Verify the restaurant and description before generating.", status:"pending" };
        });
        warning = "PDF extraction can misread names and ingredients. Check the original menu before generating.";
      }
      if (!mapped.length) throw new Error(kind === "pdf" ? "No menu items were extracted. Try a text-based PDF or the sample CSV." : "No menu items found. Add at least one dish to the CSV.");
      const ranked = prioritizeRows(mapped);
      focusReviewPending.current = true;
      setRows(ranked); setBatchFile(file); setFileKind(kind); setOcrSource(source);
      setFileNotice(warning); setFilter("all"); setQuery(""); setConfirmIds(null); setActivityNotice(null); setRunProgress(null);
      setOpenRows(ranked.filter(r => r.match_score < 100).slice(0,1).map(r=>r.rowNum));


    } catch (err) {
      setFileError(err instanceof Error ? err.message : "The file could not be read.");
    } finally { setIsReading(false); unlock(); }
  }

  function handleFileSelected(file: File) {
    if (busyRef.current) return;
    if (!/\.(pdf|csv)$/i.test(file.name)) { setFileError("Choose a CSV or PDF file."); return; }
    if (rows.length) setPendingFile(file);
    else void loadFile(file);
  }

  function updateRowField(rowNum: number, patch: Partial<Pick<BulkRow, "item_name" | "category" | "visual_description">>) {
    if (busyRef.current) return;
    // Keep the row stationary while the user types; regroup when its editor closes.
    setRows(prev => prev.map(r => {
      if (r.rowNum !== rowNum || r.app_status === "uploaded" || r.result) return r;
      const updated = {...r,...patch};
      return {...updated,...scoreRow(updated,config), status:"pending", error:undefined};
    }));
  }

  async function processSingleRow(row: BulkRow): Promise<BulkRow> {
    if (rowIssues(row,config).required.length) return {...row,status:"failed",error:"Fill in the missing fields before generating."};
    try {
      const res = await fetch(`${API_BASE}/api/generate`, {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({item_name:row.item_name,category:row.category,visual_description:row.visual_description,
          dish_type:row.dish_type,camera_angle:row.camera_angle,aspect_ratio:"1:1",resolution:"2K",output_format:"png",model_config_data:activeModel}),
      });
      if(!res.ok){const err=await res.json().catch(()=>({}));throw new Error(err.detail||`HTTP ${res.status}`);}
      const data:GenerationResult=await res.json();
      return {...row,status:"success",result:data,error:undefined};
    } catch(err) { return {...row,status:"failed",error:err instanceof Error?err.message:"Generation failed"}; }
  }

  async function uploadRowToApp(row: BulkRow): Promise<BulkRow> {
    if (!row.result) return row;
    try {
      const displayChain=config?.restaurants?.[row.category]?.display_name||row.category;
      const res=await fetch(`${API_BASE}/api/cards`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
        card_type:row.dish_type==="home_cook"?"recipe":"food_hack",title:row.item_name,subtitle:row.visual_description,
        chain_or_prep:row.dish_type==="home_cook"?"":displayChain,image_url:row.result.image_url,dietary_tags:row.dish_type==="home_cook"?["High-Protein"]:[],
        ingredients:[],steps:[],totals:{calories:0,protein_g:0,carbs_g:0,fat_g:0,fiber_g:0},
      })});
      const data=await res.json(); if(!res.ok)throw new Error(data.detail||"Upload failed");
      if(data.card)onCardUploaded?.(data.card);
      return {...row,app_status:"uploaded",error:undefined};
    } catch(err) {return {...row,app_status:"upload_failed",error:err instanceof Error?err.message:"Unable to save. Try again."};}
  }

  function eligible(row: BulkRow) {return row.status !== "success" && !rowIssues(row,config).required.length;}
  async function runBatch(ids: number[]) {
    const targets = rows.filter(r=>ids.includes(r.rowNum)&&eligible(r));
    if (!targets.length || !lock()) return;
    setIsRunning(true); setActivityNotice(null); setConfirmIds(null);
    setRunProgress({done:0,total:targets.length,label:targets[0].item_name});
    const updated=[...rows];
    let done=0, ok=0;
    try {
      for (const target of targets) {
        const i=updated.findIndex(r=>r.rowNum===target.rowNum);
        setRunProgress({done,total:targets.length,label:target.item_name});
        updated[i]={...updated[i],status:"running",error:undefined};setRows([...updated]);
        updated[i]=await processSingleRow(updated[i]);setRows([...updated]);
        done++; if(updated[i].status==="success")ok++;
      }
      setActivityNotice(`${ok} of ${targets.length} ${STUDIO_DEMO?"sample photos prepared":"photos generated"}.${ok<targets.length?" Review failed rows and try again.":" Preview them before saving."}`);

      setFilter("all");
    } finally {setIsRunning(false);setRunProgress(null);unlock();}
  }

  function requestSave(ids: number[]) {
    if (busyRef.current) return;
    const valid = rows.filter(r=>ids.includes(r.rowNum)&&r.status==="success"&&r.result&&r.app_status!=="uploaded").map(r=>r.rowNum);
    if (!valid.length)return;
    setConfirmIds(valid);
    requestAnimationFrame(()=>{confirmRef.current?.scrollIntoView?.({block:"nearest"});confirmRef.current?.focus({preventScroll:true});});
  }

  async function confirmSave() {
    const targets=rows.filter(r=>confirmIds?.includes(r.rowNum)&&r.status==="success"&&r.result&&r.app_status!=="uploaded");
    if(!targets.length||!lock())return;
    setConfirmIds(null);setIsUploadingAll(true);setActivityNotice(null);
    const updated=[...rows];let done=0,ok=0;
    try{
      for(const target of targets){
        const i=updated.findIndex(r=>r.rowNum===target.rowNum);
        setRunProgress({done,total:targets.length,label:target.item_name});
        updated[i]={...updated[i],app_status:"uploading"};setRows([...updated]);
        updated[i]=await uploadRowToApp(updated[i]);setRows([...updated]);done++;
        if(updated[i].app_status==="uploaded")ok++;
      }
      setActivityNotice(`${ok} of ${targets.length} ${STUDIO_DEMO?"cards saved in this browser":"cards uploaded to the app"}.${ok<targets.length?" Review failed saves to try again.":""}`);

    } finally {setIsUploadingAll(false);setRunProgress(null);unlock();}
  }

  async function downloadServerZip() {
    if(!batchFile||fileKind!=="csv"||!lock())return;
    setIsZipDownloading(true);
    try {
      const formData=new FormData();formData.append("file",batchFile);
      const res=await fetch(`${API_BASE}/api/batch-csv`,{method:"POST",body:formData});
      if(!res.ok){const err=await res.json().catch(()=>({}));throw new Error(err.detail||"Batch ZIP export failed");}
      const url=window.URL.createObjectURL(await res.blob()), a=document.createElement("a");
      a.href=url;a.download="forkthis_studio_batch.zip";document.body.appendChild(a);a.click();a.remove();window.URL.revokeObjectURL(url);
      setActivityNotice("Downloaded image ZIP");
    } catch(err){setActivityNotice(err instanceof Error?err.message:"ZIP export failed");}
    finally{setIsZipDownloading(false);unlock();}
  }

  const pendingRows=rows.filter(r=>r.status!=="success");
  const reviewRows=pendingRows.filter(r=>r.match_score<100 || rowIssues(r,config).required.length>0 || r.status==="failed");
  const readyRows=pendingRows.filter(r=>r.match_score===100&&eligible(r)&&r.status!=="failed");
  const completeRows=pendingRows.filter(eligible);
  const generatedRows=rows.filter(r=>r.status==="success"&&r.result&&r.app_status!=="uploaded");
  const savedRows=rows.filter(r=>r.app_status==="uploaded");
  const stage = !batchFile ? 0 : generatedRows.length || savedRows.length ? 2 : 1;
  const filtered=rows.filter(r=>{
    const group = filter==="all" ? rows : filter==="review" ? reviewRows : filter==="ready" ? readyRows : filter==="generated" ? generatedRows : savedRows;
    return (group.includes(r) || (filter==="review" && openRows.includes(r.rowNum) && r.status!=="success"))&&[r.item_name,r.category,r.visual_description].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  });
  const selected=rows.filter(r=>confirmIds?.includes(r.rowNum));
  const toggleRow=(id:number)=>setOpenRows(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id]);
  const fileLabel=batchFile?.name || "Choose a menu file";
  const sampleLink=`${API_BASE}/${STUDIO_DEMO?"sample-menu.csv":"api/sample-csv"}`;

  return (
    <div className="space-y-5">
      <header className="space-y-2">
        <h2 className="text-xl font-bold tracking-tight text-brand-navy">Turn a menu into dish photos</h2>
        {!batchFile&&<p className="max-w-2xl text-sm leading-relaxed text-text-secondary">Import a menu, check each dish, then generate photos and save the cards you want to keep.</p>}
        <ol aria-label="Bulk upload progress" className="grid grid-cols-3 gap-1.5 pt-2 sm:gap-3">
          {["Choose file","Check dishes","Preview & save"].map((label,i)=><li key={label} aria-current={stage===i?"step":undefined} className={`min-w-0 flex items-center gap-1.5 rounded-xl border p-2 text-[11px] font-semibold leading-tight sm:gap-2 sm:p-3 sm:text-xs ${stage===i?"border-accent bg-accent-soft text-brand-navy":"border-border-default bg-surface-card text-text-secondary"}`}>
            <span className={`grid size-6 shrink-0 place-items-center rounded-full ${stage>=i?"bg-accent-button text-on-accent-button":"bg-background-warm text-text-secondary"}`}>{stage>i?<CheckCircle size={15} aria-hidden/>:i+1}</span><span>{label}</span>
          </li>)}
        </ol>
      </header>

      <section aria-label="Choose menu file" className="overflow-hidden rounded-2xl border border-border-default bg-surface-card">
        <input ref={fileInputRef} type="file" accept=".csv,.pdf" aria-label="Choose CSV or PDF file" className="hidden" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)handleFileSelected(f);}} />
        <div onDragOver={e=>{e.preventDefault();if(!busy)setIsDragging(true);}} onDragLeave={()=>setIsDragging(false)}
          onDrop={e=>{e.preventDefault();setIsDragging(false);const f=e.dataTransfer.files?.[0];if(f)handleFileSelected(f);}}
          className={`m-3 rounded-xl border-2 border-dashed transition-colors motion-reduce:transition-none sm:m-4 ${isDragging?"border-accent bg-accent-soft":"border-border-default bg-background-warm"} ${batchFile?"p-3 sm:p-4":"p-5 sm:p-8"}`}>
          {batchFile?<div className="flex flex-wrap items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink">{fileKind==="pdf"?<FilePdf size={23}/>:<FileCsv size={23}/>}</div>
            <div className="min-w-[7rem] flex-1"><p className="break-all text-sm font-semibold text-brand-navy">{fileLabel}</p><p role="status" className="mt-0.5 text-xs text-text-secondary">{rows.length} items loaded {ocrSource? `· ${ocrSource==="gemini_ocr"?"Gemini OCR":"PDF text extraction"}`:""}</p></div>
            <Button variant="secondary" disabled={busy} onClick={()=>fileInputRef.current?.click()} className="min-h-11" aria-label="Replace file">Replace</Button>
          </div>:<div className="flex flex-col items-center text-center">
            <div className="grid size-14 place-items-center rounded-2xl bg-accent-soft text-accent-ink"><CloudArrowUp size={29}/></div>
            <h3 className="mt-3 text-base font-semibold text-brand-navy">Drop a menu here</h3>
            <p className="mt-1 text-xs leading-relaxed text-text-secondary">CSV or PDF. Use the sample template for consistent dish details.</p>
            <Button loading={isReading} loadingLabel="Reading menu…" onClick={()=>fileInputRef.current?.click()} className="mt-4 min-h-11">Choose file</Button>
          </div>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pb-4 sm:px-5">
          <a className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-brand-navy underline-offset-4 hover:underline" href={sampleLink} download="sample_menu_batch.csv"><DownloadSimple size={15}/> Sample CSV</a>
          {STUDIO_DEMO&&<a href={`${API_BASE}/sample-menu.pdf`} download className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-brand-navy underline-offset-4 hover:underline"><FilePdf size={15}/> Sample PDF</a>}
          {!STUDIO_DEMO&&fileKind==="csv"&&<Button variant="ghost" disabled={busy} onClick={downloadServerZip}><FileZip size={16}/> {isZipDownloading?"Preparing ZIP…":"Image ZIP (original CSV)"}</Button>}
          <span className="text-xs text-text-secondary">CSV: up to 250 items per batch.</span>
        </div>
        {isReading&&batchFile&&<p role="status" className="px-4 pb-3 text-sm text-brand-navy">Reading the new file…</p>}
        {fileError&&<div role="alert" className="mx-4 mb-4 rounded-xl border border-error-red/30 bg-surface-card p-3 text-sm text-error-red"><p className="font-semibold">Could not load the menu</p><p className="mt-1">{fileError}</p>{batchFile&&<p className="mt-1 text-text-secondary">Your current batch is unchanged.</p>}</div>}
        {fileNotice&&<div role="status" className="mx-4 mb-4 flex gap-2 rounded-xl bg-accent-soft p-3 text-xs leading-relaxed text-brand-navy"><Warning size={18} className="shrink-0 text-accent-ink"/>{fileNotice}</div>}
        {pendingFile&&<div className="mx-4 mb-4 rounded-xl border border-border-default p-3" role="group" aria-label="Confirm file replacement">
          <p className="break-words text-sm font-semibold text-brand-navy">Replace with {pendingFile.name}?</p>
          <p className="mt-1 text-xs text-text-secondary">Unsaved dish changes and photo previews will be cleared. Cards already saved are kept.</p>
          <div className="mt-3 flex flex-wrap gap-2"><Button variant="secondary" onClick={()=>setPendingFile(null)}>Keep current file</Button><Button onClick={()=>void loadFile(pendingFile)}>Replace batch</Button></div>
        </div>}
      </section>

      {rows.length>0&&<>
        <section ref={reviewRef} tabIndex={-1} aria-labelledby="bulk-review-title" className="rounded-2xl border border-border-default bg-surface-card p-3 outline-none sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h3 id="bulk-review-title" className="text-base font-semibold text-brand-navy">Your batch</h3><p className="mt-1 max-w-lg text-xs leading-relaxed text-text-secondary">Match scores reflect completeness, not verified nutrition or photo accuracy. Your batch remains available while this workspace is open.{STUDIO_DEMO?" Saved cards stay in this browser.":""}</p></div>

          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              {id:"review",label:"Needs attention",count:reviewRows.length,icon:WarningCircle},
              {id:"ready",label:"Ready to generate",count:readyRows.length,icon:CheckCircle},
              {id:"generated",label:"Photo previews",count:generatedRows.length,icon:Image},
              {id:"saved",label:"Saved",count:savedRows.length,icon:CheckCircle}
            ].map(({id,label,count,icon:Icon})=><button type="button" key={id} aria-pressed={filter===id} onClick={()=>setFilter(filter===id?"all":id as typeof filter)}
              className={`min-h-20 min-w-0 rounded-xl border p-3 text-left outline-none transition-colors hover:bg-background-warm focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none ${filter===id?"border-accent bg-accent-soft":"border-border-default bg-surface-card"}`}>
              <div className="flex items-center justify-between gap-1"><span className="text-xl font-bold tabular-nums text-brand-navy">{count}</span><Icon size={18} aria-hidden className={id==="review"&&count?"text-accent-ink":"text-text-tertiary"}/></div><p className="mt-1 text-xs font-medium leading-tight text-text-secondary">{label}</p>
            </button>)}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-default pt-4">
            {completeRows.length>0&&<Button loading={isRunning} loadingLabel="Generating…" disabled={busy} onClick={()=>void runBatch((readyRows.length?readyRows:completeRows).map(r=>r.rowNum))} className="min-h-11"><Sparkle size={16}/>{readyRows.length?`Generate ready (${readyRows.length})`:`Generate complete (${completeRows.length})`}</Button>}
            {readyRows.length>0&&completeRows.length>readyRows.length&&<Button variant="secondary" disabled={busy} onClick={()=>void runBatch(completeRows.map(r=>r.rowNum))} className="min-h-11">Generate all complete ({completeRows.length})</Button>}
            {generatedRows.length>0&&<Button variant={completeRows.length?"secondary":"primary"} className="min-h-11" disabled={busy} onClick={()=>requestSave(generatedRows.map(r=>r.rowNum))}>{STUDIO_DEMO?"Review & save":"Review & upload"} ({generatedRows.length})<ArrowRight size={16}/></Button>}
            {pendingRows.some(r=>rowIssues(r,config).required.length>0)&&<span className="text-xs text-text-secondary">Items with missing required fields stay in review.</span>}
          </div>
          {runProgress&&<div role="status" className="mt-4 rounded-xl bg-background-warm p-3">
            <div className="flex flex-wrap justify-between gap-1 text-xs font-semibold text-brand-navy"><span>{isUploadingAll?"Saving":"Generating"} {Math.min(runProgress.done+1,runProgress.total)} of {runProgress.total}</span><span>{runProgress.done} / {runProgress.total} complete</span></div>
            <p className="mt-2 break-words text-xs text-text-secondary">{runProgress.label}</p>
          </div>}
          {activityNotice&&<p role="status" className="mt-4 flex gap-2 rounded-xl bg-background-warm p-3 text-sm leading-relaxed text-brand-navy"><CheckCircle size={18} className="shrink-0 text-accent-ink"/>{activityNotice}</p>}
        </section>

        {confirmIds&&<div ref={confirmRef} tabIndex={-1} role="group" aria-label="Confirm card save" className="rounded-2xl border border-accent bg-surface-card p-4 outline-none sm:p-5">
          <div className="flex items-start justify-between gap-3"><div><h3 className="text-base font-semibold text-brand-navy">Save {selected.length} {selected.length===1?"card":"cards"}?</h3>
            <p className="mt-1 text-xs leading-relaxed text-text-secondary">{STUDIO_DEMO?"These cards are saved in this browser, not published.":"These cards will be uploaded to the app."} Review photos first. Nutrition, ingredients and steps are not imported from the photo batch; complete them in Edit Card.</p></div>
            <Button variant="ghost" aria-label="Cancel save review" onClick={()=>setConfirmIds(null)}><X size={18}/></Button></div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">{selected.map(row=><li key={row.rowNum} className="flex min-w-0 items-center gap-3 rounded-xl border border-border-default p-2"><FoodArtwork alt="" src={`${API_BASE}${row.result!.image_url}`} className="size-12 shrink-0 rounded-lg"/><span className="min-w-0 break-words text-xs font-semibold text-brand-navy">{row.item_name}</span></li>)}</ul>
          <div className="mt-4 flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={()=>setConfirmIds(null)}>Keep reviewing</Button><Button disabled={busy} onClick={()=>void confirmSave()}>{STUDIO_DEMO?"Save cards":"Confirm upload"} ({selected.length})</Button></div>
        </div>}

        <section aria-labelledby="bulk-items-title" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h3 id="bulk-items-title" className="text-base font-semibold text-brand-navy">Dish details</h3><p className="mt-0.5 text-xs text-text-secondary">{filtered.length} of {rows.length} items</p></div>
            <div className="relative min-w-[10rem] flex-1 sm:max-w-xs"><MagnifyingGlass className="pointer-events-none absolute left-3 top-3.5 text-text-tertiary" size={16}/><Input aria-label="Find an imported dish" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a dish…" className="pl-9"/></div>
            {filter!=="all"&&<Button variant="ghost" onClick={()=>setFilter("all")}>Clear filter</Button>}
          </div>
          {!filtered.length?<div className="rounded-xl border border-border-default bg-surface-card p-5 text-center text-sm text-text-secondary">No matching dishes. <button onClick={()=>{setQuery("");setFilter("all");}} className="font-semibold text-brand-navy underline">Show all items</button></div>:<div className="space-y-2">
            {filtered.map(row=>{
              const issues=rowIssues(row,config), open=openRows.includes(row.rowNum), generated=row.status==="success"&&row.result, saved=row.app_status==="uploaded";
              const style=categoryOptions(config,row.dish_type), category=style.find(o=>o.slug===row.category)?.name||row.category||"No category";
              const status=saved?"Saved":row.app_status==="upload_failed"?"Save failed":row.app_status==="uploading"?"Saving…":generated?"Photo ready":row.status==="running"?"Generating…":row.status==="failed"?"Generation failed":issues.required.length?"Missing details":row.match_score<100?"Check details":"Ready";
              return <article key={row.rowNum} data-bulk-item={row.rowNum} className="overflow-hidden rounded-xl border border-border-default bg-surface-card">
                <div className="flex min-w-0 flex-wrap items-center gap-3 p-3 sm:flex-nowrap sm:p-4">
                  {generated?<FoodArtwork src={`${API_BASE}${row.result!.image_url}`} alt={row.item_name+" photo preview"} className="size-16 shrink-0 rounded-lg sm:size-20"/>:<div className="grid size-10 shrink-0 place-items-center rounded-lg bg-background-warm text-xs font-semibold tabular-nums text-text-secondary">{row.rowNum}</div>}
                  <div className="min-w-[6rem] flex-1"><p className="break-words text-sm font-semibold text-brand-navy">{row.item_name||"Unnamed dish"}</p><p className="mt-0.5 break-words text-xs text-text-secondary">{category} · {row.dish_type==="home_cook"?"Recipe":"Restaurant"}</p>
                    <span className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${issues.required.length||row.status==="failed"||row.app_status==="upload_failed"?"bg-accent-soft text-accent-ink":"bg-background-warm text-brand-navy"}`}>{status}{!generated&&row.match_score<100?` · ${row.match_score}% match`:""}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {generated?<><Button variant="secondary" disabled={busy||saved} onClick={()=>requestSave([row.rowNum])}>{saved?"Saved":row.app_status==="upload_failed"?"Retry save":STUDIO_DEMO?"Review & save":"Review & upload"}</Button>{onBuildCard&&<Button variant="ghost" disabled={busy} onClick={()=>onBuildCard({item_name:row.item_name,category:row.category,dish_type:row.dish_type,image_url:row.result!.image_url})}>Edit Card</Button>}<a className={buttonClass({variant:"ghost",className:"min-h-10"})} aria-label={`Download ${row.item_name} PNG`} href={`${API_BASE}${row.result!.image_url}`} download={row.result!.filename}><DownloadSimple size={16}/></a></>:<>
                      <Button variant="secondary" disabled={busy||issues.required.length>0} onClick={()=>void runBatch([row.rowNum])}>{row.status==="failed"?"Retry":row.match_score<100?"Generate anyway":"Generate"}</Button>
                      <Button variant="ghost" disabled={busy} aria-expanded={open} aria-controls={`bulk-fields-${row.rowNum}`} aria-label={`Edit details for ${row.item_name||`item ${row.rowNum}`}`} onClick={()=>toggleRow(row.rowNum)}>Details <CaretDown size={16} className={open?"rotate-180":""}/></Button>
                    </>}
                  </div>
                </div>
                {!!row.error&&<p role="alert" className="mx-3 mb-3 break-words rounded-lg bg-accent-soft p-2.5 text-xs text-accent-ink sm:mx-4"><Warning size={14} className="mr-1 inline"/>{row.error}</p>}
                {!generated&&(issues.required.length>0||row.match_score<100)&&<div className="border-t border-border-default bg-background-warm px-3 py-2 text-xs leading-relaxed text-brand-navy sm:px-4">{issues.required.length?`Required: ${issues.required.join(", ")}.`:row.guidance}</div>}
                {open&&!generated&&<div id={`bulk-fields-${row.rowNum}`} className="grid min-w-0 gap-3 border-t border-border-default p-3 sm:grid-cols-2 sm:p-4">
                  <Field label="Dish name" required error={!row.item_name.trim()?"Add the dish name.":undefined}><Input value={row.item_name} disabled={busy} onChange={e=>updateRowField(row.rowNum,{item_name:e.target.value})}/></Field>
                  <Field label={row.dish_type==="home_cook"?"Serving style":"Restaurant"} required error={!row.category.trim()?"Choose a style.":undefined}><Select value={row.category} disabled={busy} onChange={e=>updateRowField(row.rowNum,{category:e.target.value})}>
                    <option value="">Choose style…</option>{row.category&&!style.some(option=>option.slug===row.category)&&<option value={row.category}>{row.category} (from file)</option>}{style.map(o=><option key={o.slug} value={o.slug}>{o.name}</option>)}
                  </Select></Field>
                  <div className="sm:col-span-2"><Field label="Dish description" required error={!row.visual_description.trim()?"Add the visible ingredients or presentation.":undefined} hint="Describe what should appear in the photo."><Textarea rows={2} className="min-h-20" disabled={busy} value={row.visual_description} onChange={e=>updateRowField(row.rowNum,{visual_description:e.target.value})}/></Field></div>
                  <div className="flex justify-end sm:col-span-2"><Button disabled={busy} variant="secondary" onClick={()=>toggleRow(row.rowNum)}>Done reviewing</Button></div>
                </div>}
                {generated&&<p className="border-t border-border-default px-3 py-2 text-xs leading-relaxed text-text-secondary sm:px-4">{row.visual_description}</p>}
              </article>;
            })}
          </div>}
        </section>
      </>}
    </div>
  );
}
