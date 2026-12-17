import json
import os
import re
import zlib
from typing import Any, Dict, List


def _extract_pdf_text_fallback(pdf_bytes: bytes) -> str:
    """Lightweight PDF text-stream extractor for text-based PDFs without external deps."""
    chunks: List[str] = []

    # 1. Try decompressing FlateDecode streams
    for match in re.finditer(rb"stream[\r\n]+(.*?)[\r\n]+endstream", pdf_bytes, re.DOTALL):
        raw_stream = match.group(1)
        data = raw_stream
        try:
            data = zlib.decompress(raw_stream)
        except Exception:
            pass
        # Extract PDF text strings inside (...) Tj or [...] TJ
        for text_match in re.finditer(rb"\(([^()]{2,200})\)", data):
            try:
                decoded = text_match.group(1).decode("latin-1", errors="ignore")
                cleaned = re.sub(r"\\[nrt]", " ", decoded).strip()
                if cleaned and any(c.isalpha() for c in cleaned):
                    chunks.append(cleaned)
            except Exception:
                continue

    if chunks:
        return "\n".join(chunks)

    # 2. Fallback: plain text lines inside the PDF bytes
    plain = pdf_bytes.decode("latin-1", errors="ignore")
    lines = [
        line.strip()
        for line in plain.splitlines()
        if len(line.strip()) > 4
        and any(c.isalpha() for c in line)
        and not line.strip().startswith(("%", "/", "<<", ">>", "obj", "endobj"))
    ]
    return "\n".join(lines[:120])


def _parse_lines_to_candidates(raw_text: str) -> List[Dict[str, str]]:
    """Convert raw extracted PDF text lines into candidate menu items."""
    candidates: List[Dict[str, str]] = []
    for raw_line in raw_text.splitlines():
        line = re.sub(r"\s+", " ", raw_line).strip(" -•*\t")
        if len(line) < 3 or len(line) > 160:
            continue
        # Skip obvious PDF metadata / headers
        if re.search(r"^(page \d+|menu|calories|price|\$\d+)", line, re.I):
            continue
        # Support "Restaurant: Dish — Description" or "Dish - Description"
        parts = re.split(r"\s+[—\-|:]\s+", line, maxsplit=2)
        if len(parts) >= 2:
            candidates.append(
                {
                    "item_name": parts[0].strip()[:80],
                    "restaurant_hint": parts[0].strip(),
                    "visual_description": " ".join(parts[1:]).strip(),
                    "dish_type": "restaurant",
                }
            )
        else:
            candidates.append(
                {
                    "item_name": line[:80],
                    "restaurant_hint": line,
                    "visual_description": line,
                    "dish_type": "restaurant",
                }
            )
        if len(candidates) >= 30:
            break
    return candidates


def _gemini_ocr_pdf(pdf_bytes: bytes) -> List[Dict[str, str]]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return []
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        prompt = (
            "Extract all food menu items or recipes from this PDF. "
            "Return ONLY a JSON array of objects with keys: "
            '"item_name", "restaurant_hint", "visual_description", "dish_type" ("restaurant" or "home_cook").'
        )
        resp = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=[
                types.Part.from_bytes(data=pdf_bytes, mime_type="application/pdf"),
                prompt,
            ],
        )
        text = (resp.text or "").strip()
        match = re.search(r"\[.*\]", text, re.DOTALL)
        if not match:
            return []
        parsed = json.loads(match.group(0))
        if isinstance(parsed, list):
            return [
                {
                    "item_name": str(x.get("item_name", "")).strip(),
                    "restaurant_hint": str(x.get("restaurant_hint", "")).strip(),
                    "visual_description": str(x.get("visual_description", "")).strip(),
                    "dish_type": str(x.get("dish_type", "restaurant")).strip() or "restaurant",
                }
                for x in parsed
                if isinstance(x, dict) and str(x.get("item_name", "")).strip()
            ]
    except Exception:
        return []
    return []


def extract_and_rank_pdf_items(
    pdf_bytes: bytes, restaurants_config: Dict[str, Any]
) -> Dict[str, Any]:
    restaurants = restaurants_config.get("restaurants", {})
    source = "pdf_text"

    candidates = _gemini_ocr_pdf(pdf_bytes)
    if candidates:
        source = "gemini_ocr"
    else:
        raw_text = _extract_pdf_text_fallback(pdf_bytes)
        candidates = _parse_lines_to_candidates(raw_text)

    scored_items: List[Dict[str, Any]] = []
    for idx, cand in enumerate(candidates):
        item_name = cand.get("item_name", "").strip()
        hint = f"{cand.get('restaurant_hint', '')} {item_name} {cand.get('visual_description', '')}".lower()
        vis = cand.get("visual_description", "").strip()

        best_slug = ""
        best_display = ""
        best_pkg = ""
        best_score = 0

        for slug, info in restaurants.items():
            display = str(info.get("display_name", slug))
            cuisine = str(info.get("cuisine_type", ""))
            pkg = str(info.get("packaging_type", ""))

            score = 0
            if display.lower() in hint or slug.lower() in hint:
                score += 75
            else:
                # Word overlap against display_name or cuisine
                tokens = [
                    w for w in re.split(r"[^a-z0-9]+", display.lower()) if len(w) > 2
                ]
                hits = sum(1 for t in tokens if t in hint)
                if hits:
                    score += min(55, hits * 30)
                if cuisine and any(
                    w in hint
                    for w in re.split(r"[^a-z0-9]+", cuisine.lower())
                    if len(w) > 3
                ):
                    score += 20

            if len(vis) >= 12:
                score += 20
            elif len(vis) >= 4:
                score += 10

            if score > best_score:
                best_score = min(100, score)
                best_slug = slug
                best_display = display
                best_pkg = pkg

        if best_score >= 80:
            match_status = "exact_match"
            guidance = (
                f"Matched {best_display} ({best_pkg}) — ready to generate."
            )
        elif best_score >= 45:
            match_status = "partial_match"
            guidance = (
                f"Partial match to {best_display} — confirm restaurant and refine description."
            )
        else:
            match_status = "no_match"
            best_slug = best_slug or (next(iter(restaurants.keys()), "chipotle"))
            guidance = (
                "No clear restaurant match — select a restaurant category and add dish details."
            )

        scored_items.append(
            {
                "rowNum": idx + 1,
                "item_name": item_name,
                "category": best_slug,
                "matched_display_name": best_display or "Unmatched",
                "visual_description": vis or item_name,
                "dish_type": cand.get("dish_type", "restaurant"),
                "match_score": best_score,
                "match_status": match_status,
                "guidance": guidance,
            }
        )

    # Rank highest match score first
    scored_items.sort(key=lambda x: x["match_score"], reverse=True)
    for rank_idx, item in enumerate(scored_items, start=1):
        item["rank"] = rank_idx

    exact_count = sum(1 for i in scored_items if i["match_status"] == "exact_match")
    partial_count = sum(1 for i in scored_items if i["match_status"] == "partial_match")
    none_count = sum(1 for i in scored_items if i["match_status"] == "no_match")

    return {
        "source": source,
        "summary": {
            "total": len(scored_items),
            "exact_matches": exact_count,
            "partial_matches": partial_count,
            "no_matches": none_count,
        },
        "items": scored_items,
    }
