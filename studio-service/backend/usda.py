import os
from typing import Any, Dict, List

import httpx

# Curated offline USDA FoodData Central fallback (values per 100g)
OFFLINE_USDA_FOODS: List[Dict[str, Any]] = [
    {"fdcId": 171077, "name": "Chicken breast, skinless, boneless, grilled", "calories": 165, "protein_g": 31.0, "carbs_g": 0.0, "fat_g": 3.6, "fiber_g": 0.0},
    {"fdcId": 167820, "name": "Pork carnitas, braised shredded", "calories": 212, "protein_g": 26.5, "carbs_g": 0.5, "fat_g": 11.2, "fiber_g": 0.0},
    {"fdcId": 174719, "name": "Beef steak, grilled flank / sirloin", "calories": 192, "protein_g": 28.0, "carbs_g": 0.0, "fat_g": 8.2, "fiber_g": 0.0},
    {"fdcId": 173688, "name": "Salmon, Atlantic, wild, pan-seared", "calories": 182, "protein_g": 25.4, "carbs_g": 0.0, "fat_g": 8.1, "fiber_g": 0.0},
    {"fdcId": 169756, "name": "White rice, steamed (cilantro-lime)", "calories": 130, "protein_g": 2.7, "carbs_g": 28.2, "fat_g": 0.3, "fiber_g": 0.4},
    {"fdcId": 169704, "name": "Brown rice, steamed", "calories": 112, "protein_g": 2.6, "carbs_g": 23.5, "fat_g": 0.9, "fiber_g": 1.8},
    {"fdcId": 173735, "name": "Black beans, cooked", "calories": 132, "protein_g": 8.9, "carbs_g": 23.7, "fat_g": 0.5, "fiber_g": 8.7},
    {"fdcId": 175199, "name": "Quinoa, cooked", "calories": 120, "protein_g": 4.4, "carbs_g": 21.3, "fat_g": 1.9, "fiber_g": 2.8},
    {"fdcId": 171705, "name": "Avocado / guacamole, mashed", "calories": 160, "protein_g": 2.0, "carbs_g": 8.5, "fat_g": 14.7, "fiber_g": 6.7},
    {"fdcId": 170899, "name": "Monterey Jack cheese, shredded", "calories": 373, "protein_g": 24.5, "carbs_g": 0.7, "fat_g": 30.3, "fiber_g": 0.0},
    {"fdcId": 173414, "name": "Cheddar cheese, shredded", "calories": 403, "protein_g": 24.9, "carbs_g": 1.3, "fat_g": 33.1, "fiber_g": 0.0},
    {"fdcId": 169248, "name": "Romaine lettuce, shredded", "calories": 17, "protein_g": 1.2, "carbs_g": 3.3, "fat_g": 0.3, "fiber_g": 2.1},
    {"fdcId": 170457, "name": "Tomato salsa / diced tomatoes", "calories": 29, "protein_g": 1.5, "carbs_g": 6.3, "fat_g": 0.2, "fiber_g": 1.7},
    {"fdcId": 169998, "name": "Roasted corn salsa", "calories": 86, "protein_g": 3.2, "carbs_g": 19.0, "fat_g": 1.2, "fiber_g": 2.7},
    {"fdcId": 168389, "name": "Asparagus spears, charred", "calories": 22, "protein_g": 2.4, "carbs_g": 4.1, "fat_g": 0.2, "fiber_g": 2.0},
    {"fdcId": 172688, "name": "Brioche hamburger bun", "calories": 290, "protein_g": 8.5, "carbs_g": 50.0, "fat_g": 6.5, "fiber_g": 2.0},
    {"fdcId": 168421, "name": "Kale, massaged raw", "calories": 49, "protein_g": 4.3, "carbs_g": 8.8, "fat_g": 0.9, "fiber_g": 3.6},
    {"fdcId": 171477, "name": "Turkey breast, oven-roasted sliced", "calories": 104, "protein_g": 18.0, "carbs_g": 2.0, "fat_g": 2.0, "fiber_g": 0.0},
    {"fdcId": 171287, "name": "Egg, whole, cooked", "calories": 155, "protein_g": 12.6, "carbs_g": 1.1, "fat_g": 10.6, "fiber_g": 0.0},
    {"fdcId": 170903, "name": "Greek yogurt, plain nonfat", "calories": 59, "protein_g": 10.2, "carbs_g": 3.6, "fat_g": 0.4, "fiber_g": 0.0},
]


def _extract_nutrient(nutrients: List[Dict[str, Any]], *names: str) -> float:
    for n in nutrients:
        n_name = (n.get("nutrientName") or "").lower()
        for target in names:
            if target in n_name:
                val = n.get("value")
                if isinstance(val, (int, float)):
                    return round(float(val), 1)
    return 0.0


def search_usda_foods(query: str, limit: int = 8) -> Dict[str, Any]:
    q = query.strip()
    if not q:
        return {"source": "offline", "foods": OFFLINE_USDA_FOODS[:limit]}

    api_key = os.getenv("USDA_API_KEY", "").strip() or "DEMO_KEY"
    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.get(
                "https://api.nal.usda.gov/fdc/v1/foods/search",
                params={"query": q, "pageSize": limit, "api_key": api_key},
            )
        if resp.is_success:
            data = resp.json()
            foods = []
            for item in data.get("foods", [])[:limit]:
                nutrients = item.get("foodNutrients", [])
                foods.append({
                    "fdcId": item.get("fdcId"),
                    "name": item.get("description", q).title(),
                    "calories": _extract_nutrient(nutrients, "energy"),
                    "protein_g": _extract_nutrient(nutrients, "protein"),
                    "carbs_g": _extract_nutrient(nutrients, "carbohydrate"),
                    "fat_g": _extract_nutrient(nutrients, "total lipid"),
                    "fiber_g": _extract_nutrient(nutrients, "fiber"),
                })
            if foods:
                return {"source": "usda_live", "foods": foods}
    except Exception:
        pass

    # Fallback to offline curated USDA dataset
    ql = q.lower()
    matched = [f for f in OFFLINE_USDA_FOODS if ql in f["name"].lower()]
    if not matched:
        tokens = [t for t in ql.split() if t]
        matched = [
            f for f in OFFLINE_USDA_FOODS
            if any(t in f["name"].lower() for t in tokens)
        ]
    return {"source": "offline_usda", "foods": (matched or OFFLINE_USDA_FOODS)[:limit]}
