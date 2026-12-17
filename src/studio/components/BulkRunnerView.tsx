import { studioFetch as fetch, STUDIO_DEMO } from "@/studio/demoApi";

import { useMemo, useRef, useState } from "react";
import {
  CloudArrowUp,
  DownloadSimple,
  FileCsv,
  FilePdf,
  ArrowsClockwise,
  CheckCircle,
  Warning,
  FileZip,
  Play,
  Sparkle,
  WarningCircle,
} from "@phosphor-icons/react";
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
}

function parseCsvLines(text: string): Record<string, string>[] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitRow = (line: string): string[] => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]).map((h) => h.toLowerCase());
  return lines.slice(1, 251).map((line) => {
    const vals = splitRow(line);
    const rec: Record<string, string> = {};
    headers.forEach((h, i) => {
      rec[h] = vals[i] ?? "";
    });
    return rec;
  });
}

function scoreRow(
  itemName: string,
  category: string,
  visualDesc: string,
  restaurants: Record<string, { display_name: string; packaging_type: string }>
): {
  match_score: number;
  match_status: "exact_match" | "partial_match" | "no_match";
  guidance: string;
} {
  const cat = category.toLowerCase().trim();
  const matched = restaurants[cat];
  let score = 0;
  if (matched) score += 70;
  else if (cat) score += 25;
  if (visualDesc.length >= 12) score += 20;
  else if (visualDesc.length >= 4) score += 10;
  if (itemName.length >= 3) score += 10;

  if (score === 100 && matched) {
    return {
      match_score: 100,
      match_status: "exact_match",
      guidance: `100% matched to ${matched.display_name} — ready to generate.`,
    };
  }
  if (score >= 50) {
    return {
      match_score: score,
      match_status: "partial_match",
      guidance: matched
        ? `Matched ${matched.display_name} — add a fuller dish description (12+ chars) to reach 100%.`
        : `Select a restaurant from the dropdown to reach 100%.`,
    };
  }
  return {
    match_score: score,
    match_status: "no_match",
    guidance: "Needs a restaurant selection and dish description before generating.",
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
  onToast,
}: BulkRunnerViewProps) {
  const [batchFile, setBatchFile] = useState<File | null>(null);
  const [fileKind, setFileKind] = useState<"csv" | "pdf" | null>(null);
  const [ocrSource, setOcrSource] = useState<string>("");
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsingPdf, setIsParsingPdf] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isUploadingAll, setIsUploadingAll] = useState(false);
  const [isZipDownloading, setIsZipDownloading] = useState(false);
  const [activityNotice, setActivityNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const restaurantEntries = useMemo(
    () => Object.entries(config?.restaurants || {}),
    [config]
  );

  function loadCsvFile(file: File) {
    setBatchFile(file);
    setFileKind("csv");
    setOcrSource("");
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result || "");
      const parsed = parseCsvLines(text);
      const restaurants = config?.restaurants || {};
      const mapped: BulkRow[] = parsed.map((r, idx) => {
        const item_name = (r.item_name || r.dish_name || "").trim();
        const category = (r.category || r.chain_slug || "").trim();
        const visual_description = (
          r.visual_description ||
          r.ingredients_list ||
          ""
        ).trim();
        const scored = scoreRow(
          item_name,
          category,
          visual_description,
          restaurants
        );
        return {
          rowNum: idx + 1,
          rank: idx + 1,
          item_name,
          category,
          visual_description,
          dish_type: (r.dish_type || r.mode || "restaurant").trim(),
          camera_angle: (r.camera_angle || "").trim() || undefined,
          ...scored,
          status: "pending",
        };
      });
      setRows(prioritizeRows(mapped));
      onToast(`Loaded ${mapped.length} CSV rows`);
    };
    reader.readAsText(file);
  }

  async function loadPdfFile(file: File) {
    setBatchFile(file);
    setFileKind("pdf");
    setIsParsingPdf(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${API_BASE}/api/bulk/parse-pdf`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "PDF OCR failed");

      setOcrSource(data.source || "pdf_text");
      const items: BulkRow[] = (data.items || []).map(
        (it: Partial<BulkRow>, idx: number) => ({
          rowNum: it.rowNum || idx + 1,
          rank: it.rank || idx + 1,
          item_name: it.item_name || `Item #${idx + 1}`,
          category: it.category || "chipotle",
          visual_description: it.visual_description || it.item_name || "",
          dish_type: it.dish_type || "restaurant",
          match_score: it.match_score ?? 0,
          match_status: it.match_status || "no_match",
          guidance: it.guidance || "Verify restaurant and description.",
          status: "pending",
        })
      );
      setRows(prioritizeRows(items));
      if (items.length === 0) {
        onToast(
          "No menu text extracted from PDF — add GEMINI_API_KEY for scanned PDFs"
        );
      } else {
        onToast(`OCR extracted ${items.length} items from ${file.name}`);
      }
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "Failed to parse PDF");
    } finally {
      setIsParsingPdf(false);
    }
  }

  function handleFileSelected(file: File) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".pdf")) loadPdfFile(file);
    else if (lower.endsWith(".csv")) loadCsvFile(file);
    else onToast("Please upload a .csv or .pdf file");
  }

  function updateRowField(
    rowNum: number,
    patch: Partial<Pick<BulkRow, "category" | "visual_description">>
  ) {
    const restaurants = config?.restaurants || {};
    setRows((prev) =>
      prioritizeRows(
        prev.map((r) => {
          if (r.rowNum !== rowNum) return r;
          const nextCat = patch.category ?? r.category;
          const nextDesc = patch.visual_description ?? r.visual_description;
          const scored = scoreRow(r.item_name, nextCat, nextDesc, restaurants);
          return {
            ...r,
            ...patch,
            ...scored,
          };
        })
      )
    );
  }

  async function processSingleRow(row: BulkRow): Promise<BulkRow> {
    if (!row.item_name || !row.category || !row.visual_description) {
      return {
        ...row,
        status: "failed",
        error: "Missing item_name, category, or visual_description",
      };
    }
    try {
      const res = await fetch(`${API_BASE}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_name: row.item_name,
          category: row.category,
          visual_description: row.visual_description,
          dish_type: row.dish_type,
          camera_angle: row.camera_angle,
          aspect_ratio: "1:1",
          resolution: "2K",
          output_format: "png",
          model_config_data: activeModel,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `HTTP ${res.status}`);
      }
      const data: GenerationResult = await res.json();
      return { ...row, status: "success", result: data, error: undefined };
    } catch (err: unknown) {
      return {
        ...row,
        status: "failed",
        error: err instanceof Error ? err.message : "Generation failed",
      };
    }
  }

  async function uploadRowToApp(row: BulkRow): Promise<BulkRow> {
    if (!row.result) return row;
    try {
      const displayChain =
        config?.restaurants?.[row.category]?.display_name || row.category;
      const res = await fetch(`${API_BASE}/api/cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          card_type: row.dish_type === "home_cook" ? "recipe" : "food_hack",
          title: row.item_name,
          subtitle: row.visual_description,
          chain_or_prep: row.dish_type === "home_cook" ? "" : displayChain,
          image_url: row.result.image_url,
          dietary_tags: row.dish_type === "home_cook" ? ["High-Protein"] : [],
          ingredients: [],
          steps: [],
          totals: {
            calories: 0,
            protein_g: 0,
            carbs_g: 0,
            fat_g: 0,
            fiber_g: 0,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      if (data.card) onCardUploaded?.(data.card);
      return { ...row, app_status: "uploaded" };
    } catch {
      return { ...row, app_status: "upload_failed" };
    }
  }

  async function uploadSingleToApp(rowNum: number) {
    const idx = rows.findIndex((r) => r.rowNum === rowNum);
    if (idx === -1 || !rows[idx].result) return;
    const next = [...rows];
    next[idx] = { ...next[idx], app_status: "uploading" };
    setRows(next);
    setActivityNotice(`Uploading "${next[idx].item_name}" to app...`);
    next[idx] = await uploadRowToApp(next[idx]);
    setRows([...next]);
    if (next[idx].app_status === "uploaded") {
      setActivityNotice(`"${next[idx].item_name}" is now live in Overview.`);
      onToast(STUDIO_DEMO ? `Saved "${next[idx].item_name}" in this browser` : `Uploaded "${next[idx].item_name}" to App`);
    } else {
      setActivityNotice(`Failed to upload "${next[idx].item_name}".`);
      onToast("Upload failed");
    }
  }

  async function uploadAllGeneratedToApp() {
    const targets = rows.filter(
      (r) => r.status === "success" && r.result && r.app_status !== "uploaded"
    );
    if (targets.length === 0) return;
    setIsUploadingAll(true);
    let uploadedNow = 0;
    const updated = [...rows];
    for (let i = 0; i < updated.length; i++) {
      if (
        updated[i].status === "success" &&
        updated[i].result &&
        updated[i].app_status !== "uploaded"
      ) {
        updated[i] = { ...updated[i], app_status: "uploading" };
        setRows([...updated]);
        setActivityNotice(
          `Uploading ${uploadedNow + 1} of ${targets.length}: "${updated[i].item_name}"...`
        );
        updated[i] = await uploadRowToApp(updated[i]);
        if (updated[i].app_status === "uploaded") uploadedNow++;
        setRows([...updated]);
      }
    }
    setIsUploadingAll(false);
    setActivityNotice(
      STUDIO_DEMO ? `Saved ${uploadedNow}/${targets.length} demo cards. View them in Overview.` : `Uploaded ${uploadedNow}/${targets.length} items to the app. View them in Overview.`
    );
    onToast(STUDIO_DEMO ? `Saved ${uploadedNow} demo cards` : `Uploaded ${uploadedNow} items to App`);
  }

  async function runBatch(onlyReady = false) {
    if (rows.length === 0) return;
    setIsRunning(true);
    setActivityNotice("Generating dish photos...");
    const updated = [...rows];
    for (let i = 0; i < updated.length; i++) {
      if (onlyReady && updated[i].match_score < 100) continue;
      updated[i] = { ...updated[i], status: "running" };
      setRows([...updated]);
      updated[i] = await processSingleRow(updated[i]);
      setRows([...updated]);
    }
    setIsRunning(false);
    const okCount = updated.filter((r) => r.status === "success").length;
    setActivityNotice(
      STUDIO_DEMO ? `Prepared ${okCount}/${updated.length} sample photos. Save the demo cards to continue.` : `Generated ${okCount}/${updated.length} photos. Click "Upload All to App" to publish them.`
    );
    onToast(`Generated ${okCount}/${updated.length} assets`);
  }

  async function retryRow(rowNum: number) {
    const idx = rows.findIndex((r) => r.rowNum === rowNum);
    if (idx === -1) return;
    const next = [...rows];
    next[idx] = { ...next[idx], status: "running", error: undefined };
    setRows(next);
    next[idx] = await processSingleRow(next[idx]);
    setRows([...next]);
  }

  async function downloadServerZip() {
    if (!batchFile || fileKind !== "csv") return;
    setIsZipDownloading(true);
    try {
      const formData = new FormData();
      formData.append("file", batchFile);
      const res = await fetch(`${API_BASE}/api/batch-csv`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Batch ZIP export failed");
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "forkthis_studio_batch.zip";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      onToast("Downloaded forkthis_studio_batch.zip");
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : "ZIP export failed");
    } finally {
      setIsZipDownloading(false);
    }
  }

  const needsReviewRows = rows.filter((r) => r.match_score < 100);
  const readyRows = rows.filter((r) => r.match_score === 100);

  const completedCount = rows.filter(
    (r) => r.status === "success" || r.status === "failed"
  ).length;
  const uploadedCount = rows.filter((r) => r.app_status === "uploaded").length;
  const pendingUploadCount = rows.filter(
    (r) => r.status === "success" && r.app_status !== "uploaded"
  ).length;
  const pct =
    rows.length > 0 ? Math.round((completedCount / rows.length) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Top Action Header (Download is tertiary) */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-brand-navy">
            Bulk Upload &amp; PDF OCR
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Review items under 100%, generate photos, then upload them directly to your app.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {pendingUploadCount > 0 && (
            <button
              type="button"
              disabled={isUploadingAll}
              onClick={uploadAllGeneratedToApp}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-primary text-white hover:bg-primary-hover disabled:opacity-50 shadow-xs transition"
            >
              <CheckCircle className="w-4 h-4" weight="fill" />
              <span>
                {isUploadingAll
                  ? STUDIO_DEMO ? "Saving demo cards..." : "Uploading to App..."
                  : `${STUDIO_DEMO ? "Save demo cards" : "Upload All to App"} (${pendingUploadCount})`}
              </span>
            </button>
          )}

          <a
            href={`${API_BASE}/${STUDIO_DEMO ? "sample-menu.csv" : "api/sample-csv"}`}
            download="sample_menu_batch.csv"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-brand-navy hover:bg-slate-100 transition"
          >
            <FileCsv className="w-4 h-4" weight="duotone" />
            <span>Sample CSV</span>
          </a>

          {STUDIO_DEMO && <a className="px-3 py-2 text-xs font-medium text-slate-600" href={`${API_BASE}/sample-menu.pdf`} download>Sample PDF</a>}
          {!STUDIO_DEMO && fileKind === "csv" && (
            <button
              type="button"
              disabled={!batchFile || isZipDownloading}
              onClick={downloadServerZip}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-500 hover:text-brand-navy hover:bg-slate-100 disabled:opacity-40 transition"
              title="Tertiary: Download generated images as ZIP"
            >
              <FileZip className="w-4 h-4" weight="duotone" />
              <span>{isZipDownloading ? "Zipping..." : "ZIP"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Upload Dropzone (Compact bar once loaded, full dropzone when empty) */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload CSV or PDF menu file"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFileSelected(f);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed transition ${
          rows.length > 0 ? "px-5 py-3.5 flex items-center justify-between gap-4" : "p-9 text-center"
        } ${
          isDragging
            ? "border-primary bg-icon-well"
            : "border-slate-300 bg-slate-50/70 hover:border-primary"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFileSelected(f);
          }}
        />
        <div
          className={
            rows.length > 0
              ? "flex items-center gap-3"
              : "flex flex-col items-center gap-2"
          }
        >
          <div className="w-10 h-10 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-accent-ink shrink-0">
            {fileKind === "pdf" ? (
              <FilePdf className="w-5 h-5" weight="duotone" />
            ) : (
              <CloudArrowUp className="w-5 h-5" weight="duotone" />
            )}
          </div>
          <div className={rows.length > 0 ? "text-left" : "text-center"}>
            <div className="text-xs font-semibold text-text-primary">
              {isParsingPdf
                ? "Scanning PDF & ranking matches..."
                : batchFile
                ? `${batchFile.name} · ${rows.length} items`
                : "Drop a menu .CSV or .PDF here, or click to browse"}
            </div>
            {rows.length === 0 && (
              <div className="text-[11px] text-slate-500 mt-0.5">
                PDFs are parsed via OCR and ranked so items needing review appear first.
              </div>
            )}
          </div>
        </div>
        {rows.length > 0 && (
          <span className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-brand-navy shrink-0">
            Replace File
          </span>
        )}
      </div>

      {/* Live Feedback & Batch Controls */}
      {rows.length > 0 && (
        <div
          aria-live="polite"
          className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
        >
          {activityNotice && (
            <div className="px-3.5 py-2 rounded-xl bg-icon-well border border-[#BFDBFE] text-xs font-medium text-brand-navy flex items-center justify-between gap-2">
              <span>{activityNotice}</span>
              {uploadedCount > 0 && (
                <span className="font-mono font-bold text-[#0D6E52] shrink-0">
                  {uploadedCount} {STUDIO_DEMO ? "Saved locally" : "Live in App"}
                </span>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] font-semibold">
                {needsReviewRows.length} Priority Review (&lt;100%)
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#D1F2E4] text-[#0D6E52] font-semibold">
                {readyRows.length} Ready (100%)
              </span>
              {uploadedCount > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-icon-well text-brand-navy font-semibold">
                  {uploadedCount} {STUDIO_DEMO ? "Saved locally" : "Uploaded to App"}
                </span>
              )}
              {ocrSource && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-brand-navy font-medium">
                  <Sparkle className="w-3 h-3 text-accent-ink" weight="fill" />
                  {ocrSource === "gemini_ocr" ? "Gemini OCR" : "PDF Text"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {readyRows.length > 0 && needsReviewRows.length > 0 && (
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => runBatch(true)}
                  className="h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:border-primary text-xs font-semibold text-brand-navy transition"
                >
                  Run 100% Ready ({readyRows.length})
                </button>
              )}
              <button
                type="button"
                disabled={isRunning}
                onClick={() => runBatch(false)}
                className="h-9 px-4 rounded-xl text-xs font-bold bg-primary text-white hover:bg-primary-hover disabled:opacity-50 inline-flex items-center gap-1.5 transition"
              >
                <Play className="w-3.5 h-3.5" weight="fill" />
                <span>{isRunning ? `Running (${pct}%)` : "Run All"}</span>
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-accent transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {/* SECTION 1: PRIORITY REVIEW (< 100% MATCH) */}
      {needsReviewRows.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <WarningCircle className="w-4 h-4 text-accent-ink" weight="fill" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-navy">
              Priority Review — Under 100% ({needsReviewRows.length})
            </h3>
          </div>

          <div className="space-y-3">
            {needsReviewRows.map((row) => (
              <div
                key={row.rowNum}
                className="rounded-2xl border-2 border-[#FDE68A] bg-[#FFFBEB]/40 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-bold">
                      {row.match_score}% Match
                    </span>
                    <span className="text-sm font-bold text-brand-navy">
                      {row.item_name}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={row.status === "running"}
                    onClick={() => retryRow(row.rowNum)}
                    className="h-8 px-3 rounded-xl border border-slate-200 bg-white hover:border-primary text-xs font-semibold text-brand-navy inline-flex items-center gap-1.5 transition"
                  >
                    <ArrowsClockwise className="w-3.5 h-3.5" />
                    <span>
                      {row.status === "running" ? "Running..." : "Generate Anyway"}
                    </span>
                  </button>
                </div>

                <p className="text-xs text-[#92400E]">{row.guidance}</p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label
                      htmlFor={`rev-cat-${row.rowNum}`}
                      className="block text-[10px] font-semibold text-slate-600 mb-1"
                    >
                      Restaurant
                    </label>
                    <select
                      id={`rev-cat-${row.rowNum}`}
                      value={row.category}
                      onChange={(e) =>
                        updateRowField(row.rowNum, { category: e.target.value })
                      }
                      className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-text-primary"
                    >
                      <option value="">Select restaurant...</option>
                      {restaurantEntries.map(([slug, info]) => (
                        <option key={slug} value={slug}>
                          {info.display_name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`rev-desc-${row.rowNum}`}
                      className="block text-[10px] font-semibold text-slate-600 mb-1"
                    >
                      Dish Description
                    </label>
                    <input
                      id={`rev-desc-${row.rowNum}`}
                      type="text"
                      value={row.visual_description}
                      onChange={(e) =>
                        updateRowField(row.rowNum, {
                          visual_description: e.target.value,
                        })
                      }
                      className="w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs text-text-primary"
                    />
                  </div>
                </div>

                {row.status === "success" && row.result && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-amber-200/60">
                    <div className="flex items-center gap-3">
                      <img
                        src={`${API_BASE}${row.result.image_url}`}
                        alt={row.item_name}
                        className="w-16 h-16 rounded-xl bg-white border border-slate-200 object-contain p-1"
                      />
                      <button
                        type="button"
                        disabled={
                          row.app_status === "uploading" ||
                          row.app_status === "uploaded"
                        }
                        onClick={() => uploadSingleToApp(row.rowNum)}
                        className={`h-8 px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                          row.app_status === "uploaded"
                            ? "bg-[#D1F2E4] text-[#0D6E52]"
                            : "bg-primary hover:bg-primary-hover text-white"
                        }`}
                      >
                        <CheckCircle className="w-3.5 h-3.5" weight="fill" />
                        <span>
                          {row.app_status === "uploaded"
                            ? "Live in App"
                            : row.app_status === "uploading"
                            ? "Uploading..."
                            : STUDIO_DEMO ? "Save demo card" : "Upload to App"}
                        </span>
                      </button>
                      {onBuildCard && (
                        <button
                          type="button"
                          onClick={() =>
                            onBuildCard({
                              item_name: row.item_name,
                              category: row.category,
                              dish_type: row.dish_type,
                              image_url: row.result!.image_url,
                            })
                          }
                          className="h-8 px-3 rounded-xl border border-slate-200 bg-white text-brand-navy text-xs font-semibold"
                        >
                          Edit Card →
                        </button>
                      )}
                    </div>
                    <a
                      href={`${API_BASE}${row.result.image_url}`}
                      download={row.result.filename}
                      aria-label={`Download ${row.item_name} PNG`}
                      className="text-xs font-medium text-slate-400 hover:text-brand-navy inline-flex items-center gap-1"
                    >
                      <DownloadSimple className="w-3.5 h-3.5" />
                      <span>PNG</span>
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECTION 2: 100% READY ITEMS */}
      {readyRows.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-[#0D6E52]" weight="fill" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-navy">
              Ready to Generate — 100% Match ({readyRows.length})
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {readyRows.map((row) => (
              <div
                key={row.rowNum}
                className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="aspect-square max-h-[220px] w-full rounded-2xl bg-slate-50/70 border border-slate-200 flex items-center justify-center overflow-hidden p-3">
                    {row.status === "success" && row.result ? (
                      <img
                        src={`${API_BASE}${row.result.image_url}`}
                        alt={row.item_name}
                        className="w-full h-full object-contain"
                      />
                    ) : row.status === "running" ? (
                      <div className="text-xs font-medium text-brand-navy">
                        Rendering...
                      </div>
                    ) : row.status === "failed" ? (
                      <div className="text-xs text-red-700 text-center p-2">
                        <Warning className="w-5 h-5 mx-auto mb-1" />
                        {row.error}
                      </div>
                    ) : (
                      <span className="text-xs font-medium text-slate-400">
                        Ready to shoot
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono uppercase text-brand-navy font-semibold">
                        {config?.restaurants?.[row.category]?.display_name ||
                          row.category}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#D1F2E4] text-[#0D6E52] text-[10px] font-bold">
                        100%
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-text-primary truncate mt-0.5">
                      {row.item_name}
                    </h4>
                    <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                      {row.visual_description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  {row.status === "success" && row.result ? (
                    <>
                      <button
                        type="button"
                        disabled={
                          row.app_status === "uploading" ||
                          row.app_status === "uploaded"
                        }
                        onClick={() => uploadSingleToApp(row.rowNum)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition ${
                          row.app_status === "uploaded"
                            ? "bg-[#D1F2E4] text-[#0D6E52]"
                            : "bg-primary hover:bg-primary-hover text-white"
                        }`}
                      >
                        <CheckCircle className="w-3.5 h-3.5" weight="fill" />
                        <span>
                          {row.app_status === "uploaded"
                            ? "Live in App"
                            : row.app_status === "uploading"
                            ? "Uploading..."
                            : STUDIO_DEMO ? "Save demo card" : "Upload to App"}
                        </span>
                      </button>
                      {onBuildCard && (
                        <button
                          type="button"
                          onClick={() =>
                            onBuildCard({
                              item_name: row.item_name,
                              category: row.category,
                              dish_type: row.dish_type,
                              image_url: row.result!.image_url,
                            })
                          }
                          className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-primary text-xs font-semibold text-brand-navy transition"
                        >
                          Edit
                        </button>
                      )}
                      <a
                        href={`${API_BASE}${row.result.image_url}`}
                        download={row.result.filename}
                        aria-label={`Download ${row.item_name} PNG`}
                        title="Download PNG (tertiary)"
                        className="p-2 rounded-xl text-slate-400 hover:text-brand-navy hover:bg-slate-100 transition"
                      >
                        <DownloadSimple className="w-3.5 h-3.5" />
                      </a>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={row.status === "running"}
                      onClick={() => retryRow(row.rowNum)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-text-primary hover:border-primary disabled:opacity-50 transition"
                    >
                      <ArrowsClockwise className="w-3.5 h-3.5" />
                      <span>
                        {row.status === "failed" ? "Retry" : "Generate"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
