import csv
import io
import json
import os
import time
import uuid
import zipfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from compiler import ForkThisStudioCompiler, slugify
from ocr_pdf import extract_and_rank_pdf_items
from usda import search_usda_foods

load_dotenv(Path(__file__).resolve().parent / ".env")

app = FastAPI(title="ForkThis! Studio Core Image Generator", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent.parent
OUTPUT_DIR = BASE_DIR / "outputs"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
MOCKUPS_DIR = BASE_DIR / "assets" / "mockups"
MOCKUPS_DIR.mkdir(parents=True, exist_ok=True)
LIBRARY_PATH = OUTPUT_DIR / "library.json"
CARDS_PATH = OUTPUT_DIR / "cards.json"
SAMPLE_CSV_PATH = Path(__file__).resolve().parent / "sample_menu_batch.csv"

app.mount("/outputs", StaticFiles(directory=str(OUTPUT_DIR)), name="outputs")
app.mount("/mockups", StaticFiles(directory=str(MOCKUPS_DIR)), name="mockups")

compiler = ForkThisStudioCompiler(
    config_path=str(Path(__file__).resolve().parent / "restaurants_config.json")
)


class ModelConfigPayload(BaseModel):
    id: Optional[str] = None
    name: Optional[str] = None
    format: str = "gemini_imagen"
    endpoint: Optional[str] = None
    modelId: str = "imagen-3.0-generate-002"
    authMode: str = "query_key"
    customHeaderName: Optional[str] = None
    apiKey: Optional[str] = None
    bodyTemplate: Optional[str] = None
    responsePath: Optional[str] = None


class GenerateRequest(BaseModel):
    item_name: str
    category: str
    visual_description: str
    dish_type: str = "restaurant"
    camera_angle: Optional[str] = None
    exclusions: Optional[str] = None
    aspect_ratio: str = "1:1"
    resolution: str = "2K"
    output_format: str = "png"
    seed: Optional[int] = None
    compiled_prompt_override: Optional[str] = None
    main_packaging: Optional[str] = None
    composition_option: Optional[str] = None
    model_config_data: Optional[ModelConfigPayload] = None


class BatchZipItem(BaseModel):
    filename: str
    image_data_url: str


class BatchZipRequest(BaseModel):
    items: List[BatchZipItem]
    manifest: List[Dict[str, Any]] = []


class EditRequest(BaseModel):
    source_filename: str
    instruction: str
    item_name: str
    category: str
    dish_type: str = "restaurant"
    camera_angle: Optional[str] = None
    compiled_prompt: str = ""
    aspect_ratio: str = "1:1"
    resolution: str = "2K"
    output_format: str = "png"
    seed: Optional[int] = None
    model_config_data: Optional[ModelConfigPayload] = None


class LibrarySaveRequest(BaseModel):
    filename: str
    image_url: str
    item_name: str
    category: str
    dish_type: str = "restaurant"
    assignment_type: str = "library"  # "library" | "food_hack" | "recipe"
    assigned_title: str = ""
    notes: str = ""
    white_edge_verified: bool = True
    prompt_compiled: str = ""


def _read_library() -> List[Dict[str, Any]]:
    if not LIBRARY_PATH.exists():
        return []
    try:
        return json.loads(LIBRARY_PATH.read_text(encoding="utf-8"))
    except Exception:
        return []


def _write_library(items: List[Dict[str, Any]]) -> None:
    LIBRARY_PATH.write_text(json.dumps(items, indent=2), encoding="utf-8")


class CardIngredient(BaseModel):
    id: str
    name: str
    grams: float = 100.0
    unit_label: str = "100g"
    calories: float = 0.0
    protein_g: float = 0.0
    carbs_g: float = 0.0
    fat_g: float = 0.0
    fiber_g: float = 0.0
    source: str = "manual"  # "usda" | "manual"


class FastHackComparison(BaseModel):
    name: str
    calories: float = Field(ge=0, le=10000)
    protein_g: float = Field(ge=0, le=1000)


class FastHackOrder(BaseModel):
    order_name: str
    additions: List[str] = []
    removals: List[str] = []
    order_tip: str = ""
    comparison: Optional[FastHackComparison] = None


class ConsumerCardPayload(BaseModel):
    id: Optional[str] = None
    card_type: str = "food_hack"  # "food_hack" | "recipe"
    title: str
    subtitle: str = ""
    chain_or_prep: str = ""
    image_url: str
    dietary_tags: List[str] = []
    ingredients: List[CardIngredient] = []
    steps: List[str] = []
    fast_hack_order: Optional[FastHackOrder] = None
    why_it_works: List[str] = []
    goal_benefits: List[str] = []
    totals: Dict[str, float] = {}


def _read_cards() -> List[Dict[str, Any]]:
    if not CARDS_PATH.exists():
        return []
    try:
        return json.loads(CARDS_PATH.read_text(encoding="utf-8"))
    except Exception:
        return []


def _write_cards(cards: List[Dict[str, Any]]) -> None:
    CARDS_PATH.write_text(json.dumps(cards, indent=2), encoding="utf-8")


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "service": "forkthis-studio"}


@app.get("/api/config")
async def get_config():
    return {
        **compiler.config,
        "env_status": {
            "gemini_key_set": bool(os.getenv("GEMINI_API_KEY", "").strip()),
            "openai_key_set": bool(os.getenv("OPENAI_API_KEY", "").strip()),
        },
    }


@app.get("/api/sample-csv")
async def get_sample_csv():
    if not SAMPLE_CSV_PATH.exists():
        raise HTTPException(status_code=404, detail="Sample CSV not found on server.")
    return FileResponse(
        path=str(SAMPLE_CSV_PATH),
        filename="sample_menu_batch.csv",
        media_type="text/csv",
    )


@app.post("/api/generate")
async def generate_single(req: GenerateRequest):
    t0 = time.perf_counter()
    try:
        compiled_prompt, plate_ref, rest_ref, resolved_angle = compiler.compile_job(
            item_name=req.item_name,
            category=req.category,
            visual_description=req.visual_description,
            dish_type=req.dish_type,
            camera_angle=req.camera_angle,
            exclusions=req.exclusions,
            seed=req.seed,
            main_packaging=req.main_packaging,
            composition_option=req.composition_option,
        )
        final_prompt = compiler.constrain_generation(
            compiled_prompt, req.compiled_prompt_override, req.item_name,
            req.visual_description, resolved_angle,
        )

        img = compiler.generate_image(
            prompt=final_prompt,
            model_config=req.model_config_data.model_dump() if req.model_config_data else None,
            aspect_ratio=req.aspect_ratio,
            resolution=req.resolution,
            seed=req.seed,
            category=req.category,
        )
        is_verified = compiler.verify_pure_white_corners(img)

        ext = "webp" if req.output_format.lower() == "webp" else "png"
        ratio_tag = "4x5" if req.aspect_ratio == "4:5" else "sq"
        filename = f"forkthis_{uuid.uuid4().hex[:8]}_{slugify(req.item_name)}_{ratio_tag}.{ext}"
        save_path = OUTPUT_DIR / filename

        if ext == "webp":
            img.convert("RGB").save(save_path, "WEBP", quality=92)
        else:
            img.save(save_path, "PNG")

        duration_ms = round((time.perf_counter() - t0) * 1000)

        return {
            "image_url": f"/outputs/{filename}",
            "filename": filename,
            "white_edge_verified": is_verified,
            "prompt_compiled": final_prompt,
            "seed": req.seed if req.seed is not None else 1,
            "duration_ms": duration_ms,
            "metadata": {
                "plate_reference_loaded": bool(plate_ref),
                "restaurant_reference_loaded": bool(rest_ref),
                "category": req.category,
                "dish_type": req.dish_type,
                "camera_angle": resolved_angle,
                "aspect_ratio": req.aspect_ratio,
                "resolution": req.resolution,
                "output_format": ext,
            },
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/api/edit")
async def edit_single(req: EditRequest):
    t0 = time.perf_counter()
    source_path = OUTPUT_DIR / Path(req.source_filename).name
    if not source_path.exists():
        raise HTTPException(status_code=404, detail="Source image not found for editing.")

    try:
        resolved_angle = req.camera_angle or "overhead_90deg"
        edit_prompt = compiler.compile_edit_prompt(req.compiled_prompt, req.instruction, resolved_angle, req.aspect_ratio)
        img = compiler.edit_image(
            source_image_path=source_path,
            instruction=req.instruction,
            compiled_prompt=req.compiled_prompt,
            model_config=req.model_config_data.model_dump() if req.model_config_data else None,
            aspect_ratio=req.aspect_ratio,
            resolution=req.resolution,
            seed=req.seed,
            camera_angle=resolved_angle,
        )
        is_verified = compiler.verify_pure_white_corners(img)

        ext = "webp" if req.output_format.lower() == "webp" else "png"
        ratio_tag = "4x5" if req.aspect_ratio == "4:5" else "sq"
        filename = f"forkthis_{uuid.uuid4().hex[:8]}_{slugify(req.item_name)}_edit_{ratio_tag}.{ext}"
        save_path = OUTPUT_DIR / filename

        if ext == "webp":
            img.convert("RGB").save(save_path, "WEBP", quality=92)
        else:
            img.save(save_path, "PNG")

        duration_ms = round((time.perf_counter() - t0) * 1000)

        return {
            "image_url": f"/outputs/{filename}",
            "filename": filename,
            "white_edge_verified": is_verified,
            "prompt_compiled": edit_prompt,
            "seed": req.seed if req.seed is not None else 2,
            "duration_ms": duration_ms,
            "metadata": {
                "plate_reference_loaded": True,
                "restaurant_reference_loaded": False,
                "category": req.category,
                "dish_type": req.dish_type,
                "camera_angle": resolved_angle,
                "aspect_ratio": req.aspect_ratio,
                "resolution": req.resolution,
                "output_format": ext,
            },
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.get("/api/library")
async def get_library():
    return {"items": _read_library()}


@app.post("/api/library")
async def save_to_library(req: LibrarySaveRequest):
    items = _read_library()
    entry = {
        "id": uuid.uuid4().hex[:10],
        "created_at": time.strftime("%Y-%m-%d %H:%M"),
        **req.model_dump(),
    }
    items.insert(0, entry)
    _write_library(items)
    return {"item": entry}


@app.delete("/api/library/{item_id}")
async def delete_from_library(item_id: str):
    items = _read_library()
    filtered = [i for i in items if i.get("id") != item_id]
    _write_library(filtered)
    return {"deleted": item_id}


@app.get("/api/usda/search")
async def usda_search(q: str = "", limit: int = 8):
    return search_usda_foods(query=q, limit=limit)


@app.get("/api/cards")
async def list_cards():
    return {"cards": _read_cards()}


@app.post("/api/cards")
async def save_card(payload: ConsumerCardPayload):
    cards = _read_cards()
    card_id = payload.id or uuid.uuid4().hex[:10]
    record = {
        **payload.model_dump(),
        "id": card_id,
        "updated_at": time.strftime("%Y-%m-%d %H:%M"),
    }
    existing_idx = next((i for i, c in enumerate(cards) if c.get("id") == card_id), None)
    if existing_idx is not None:
        cards[existing_idx] = record
    else:
        cards.insert(0, record)
    _write_cards(cards)
    return {"card": record}


@app.delete("/api/cards/{card_id}")
async def delete_card(card_id: str):
    cards = _read_cards()
    _write_cards([c for c in cards if c.get("id") != card_id])
    return {"deleted": card_id}


def _process_csv_row(idx: int, row: Dict[str, str]) -> Dict[str, Any]:
    name = (row.get("item_name") or row.get("dish_name") or "").strip()
    cat = (row.get("category") or row.get("chain_slug") or "").strip()
    desc = (row.get("visual_description") or row.get("ingredients_list") or "").strip()
    dish_type = (row.get("dish_type") or row.get("mode") or "restaurant").strip()
    angle = (row.get("camera_angle") or "").strip() or None

    if not name or not cat or not desc:
        return {
            "row": idx,
            "item_name": name or f"Row {idx}",
            "status": "FAILED: Missing required fields (item_name, category, visual_description)",
            "white_verified": False,
            "file": None,
            "bytes": None,
        }

    compiled_prompt, _, _, _ = compiler.compile_job(
        item_name=name,
        category=cat,
        visual_description=desc,
        dish_type=dish_type,
        camera_angle=angle,
        main_packaging=(row.get("main_packaging") or "").strip() or None,
        composition_option=(row.get("composition_option") or "").strip() or None,
    )
    img = compiler.generate_image(compiled_prompt)
    verified = compiler.verify_pure_white_corners(img)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    file_name = f"{idx:03d}_{slugify(name)}.png"

    return {
        "row": idx,
        "item_name": name,
        "status": "SUCCESS",
        "white_verified": verified,
        "file": file_name,
        "bytes": buf.getvalue(),
    }


@app.post("/api/batch-csv")
async def process_batch_csv(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Invalid format. CSV required.")

    content = await file.read()
    decoded = content.decode("utf-8-sig").splitlines()
    reader = csv.DictReader(decoded)

    rows = [r for r in reader if any((v or "").strip() for v in r.values())]
    if not rows:
        raise HTTPException(status_code=400, detail="CSV file contains no data rows.")

    zip_buffer = io.BytesIO()
    results_summary: List[Dict[str, Any]] = []

    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zip_file:
        with ThreadPoolExecutor(max_workers=4) as pool:
            futures = {
                pool.submit(_process_csv_row, idx, row): (idx, row)
                for idx, row in enumerate(rows, start=1)
            }
            for fut in as_completed(futures):
                idx, row = futures[fut]
                try:
                    res = fut.result()
                    if res["bytes"] and res["file"]:
                        zip_file.writestr(res["file"], res["bytes"])
                    results_summary.append({
                        "row": res["row"],
                        "item_name": res["item_name"],
                        "status": res["status"],
                        "white_verified": res["white_verified"],
                        "file": res["file"],
                    })
                except Exception as exc:
                    results_summary.append({
                        "row": idx,
                        "item_name": (row.get("item_name") or f"Row {idx}").strip(),
                        "status": f"FAILED: {exc}",
                        "white_verified": False,
                        "file": None,
                    })

        results_summary.sort(key=lambda r: r["row"])
        summary_output = io.StringIO()
        fieldnames = ["row", "item_name", "status", "white_verified", "file"]
        writer = csv.DictWriter(summary_output, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(results_summary)
        zip_file.writestr("manifest_report.csv", summary_output.getvalue())

    zip_buffer.seek(0)
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": "attachment; filename=forkthis_studio_batch.zip"},
    )


@app.post("/api/bulk/parse-pdf")
async def parse_bulk_pdf(file: UploadFile = File(...)) -> Dict[str, Any]:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded PDF is empty")
    return extract_and_rank_pdf_items(raw, compiler.config)
