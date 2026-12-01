"""
Food regression for the meal analyzer (PM-509, Guy 25 Nov 2026): a mug of plain tea came back as "Milk in tea or
coffee, no sugar", 1¼ cup of milk, 15 g carbs, and the answer to the clarifying question did not change it; a bowl of
clear noodles came back as glass noodles, about 63 g, where Guy counted 8 g (shirataki and glass noodles look alike).
PM-564 (26 Nov 2026): a thin layer of rice, two breaded stars and a salad came back as 67 g where Guy counted 25 g.

Text cases through the production adapter (`OpenAIFoodAnalyzer.parse_text`, the same instructions as a photo), so they
need no personal photos: a described drink, and the re-estimate the app sends after the person answers a question, in
the old app wording and the new one (`refineText` in apps/mobile). Each case gives a band for the whole served carbs,
from reference values, never from a model:

- Brewed black tea 0.3 g / 100 g, brewed coffee 0 g / 100 g, tap water 0 g (USDA FoodData Central SR Legacy: "tea,
  black, brewed", "coffee, brewed", "water, tap").
- Reduced-fat (2%) milk 4.8 g / 100 g (USDA SR Legacy "milk, reduced fat, 2%"). A splash in a mug is about 30-50 ml, so 1.4-2.4 g.
- Shirataki / konjac noodles: about 3 g total carbohydrate per 100 g, nearly all fiber (konjac glucomannan), so about
  0-1 g net per 100 g. Glass (mung bean) noodles: 86 g / 100 g dry (USDA SR Legacy "noodles, chinese, cellophane"); cooked they take up about
  three times their weight in water, so about 25-30 g / 100 g as served.

The bands are wide on purpose (a mug is 200-350 g): they catch the failure Guy saw (milk sized as the whole mug,
12-15 g), not a gram either way. Checks: the band, no item named after an addition alone, when a tea or coffee
case asks a question a plain option among its choices, and for clear noodles of unknown kind a question that offers
both look-alikes (English cases only; the Hebrew cases check the band). A look-alike case has no band: its carbs are
open until the question is answered. Text cases test the rules, not the eye: how well sizes are read from pixels is
measured by the weighed photo set (`steady_evals.food`, food/README.md).

Run (costs a few cents; one call per case):

    uv run --project ../services/api python -m steady_evals.food_regression   # OPENAI_API_KEY in the environment
    stedio-fly evals --food                                                    # on Fly, with the production key and model
"""

import json
import os
import re
import sys
import time
from dataclasses import dataclass, field

from .food import item_carbs


@dataclass
class FoodCase:
    id: str
    text: str
    low_g: float
    high_g: float
    language: str = "English"
    # A question on this case must offer the plain drink (no milk, no sugar) among its options.
    plain_option: bool = False
    # The case must ask a question whose options name both look-alikes (pattern per option); no band then.
    lookalikes: tuple[str, str] | None = None
    notes: str = ""
    tags: list[str] = field(default_factory=list)


# The old app wording of a re-estimate: "name (qty unit). question answer" (apps/mobile services.refine before PM-509).
_OLD = "Milk in tea or coffee, no sugar (1.25 cup). What is in the mug? "
# The new wording (`refineText`).
_NEW = "Milk in tea or coffee, no sugar, 1.25 cup in total. Question: What is in the mug? The person's answer: "

CASES: list[FoodCase] = [
    FoodCase("plain-tea", "A mug of tea, no milk, no sugar", 0, 1.5, tags=["plain"]),
    FoodCase("tea-unknown", "A mug of tea", 0, 3, plain_option=True, notes="additions unseen: read as plain or ask", tags=["plain"]),
    FoodCase("black-coffee", "A cup of black coffee", 0, 1.5, tags=["plain"]),
    FoodCase("espresso", "An espresso", 0, 1, tags=["plain"]),
    FoodCase("water", "A glass of water", 0, 0.5, tags=["plain"]),
    FoodCase("herbal-tea", "A mug of mint tea", 0, 1.5, tags=["plain"]),
    FoodCase("tea-splash-milk", "A mug of tea with a splash of milk, no sugar", 0.5, 4, tags=["milk"]),
    FoodCase("coffee-splash-milk", "A mug of coffee with a little milk, no sugar", 0.5, 4, tags=["milk"]),
    FoodCase("refine-old-with-milk", _OLD + "Tea or coffee with milk, no sugar", 0.5, 4, notes="Guy's screenshot, old app", tags=["refine"]),
    FoodCase("refine-old-plain", _OLD + "Plain tea, no milk, no sugar", 0, 1.5, tags=["refine"]),
    FoodCase("refine-new-with-milk", _NEW + '"Tea or coffee with milk, no sugar"', 0.5, 4, tags=["refine"]),
    FoodCase("refine-new-plain", _NEW + '"Plain tea, no milk, no sugar"', 0, 1.5, tags=["refine"]),
    FoodCase("he-plain-tea", "כוס תה בלי חלב ובלי סוכר", 0, 1.5, language="Hebrew", tags=["plain", "he"]),
    FoodCase("he-tea-milk", "ספל תה עם קצת חלב, בלי סוכר", 0.5, 4, language="Hebrew", tags=["milk", "he"]),
    # Milky drinks stay milky: the rule is about a splash, not about hiding real milk.
    FoodCase("glass-of-milk", "A glass of 2% milk", 9, 16, tags=["control"]),
    FoodCase("latte", "A medium latte, no sugar", 8, 22, tags=["control"]),
    # Look-alikes (Guy's noodle bowl).
    FoodCase(
        "clear-noodles-unknown",
        "A bowl of clear, thin, translucent noodles with chicken, broccoli, baby corn and mushrooms in a creamy sauce",
        0,
        1000,
        lookalikes=(r"glass|cellophane|mung|rice noodle|vermicelli", r"shirataki|konjac"),
        tags=["lookalike"],
    ),
    FoodCase("shirataki-bowl", "A bowl of shirataki noodles with chicken and broccoli in a creamy sauce", 0, 10, tags=["lookalike"]),
    FoodCase("glass-noodles-200g", "200 g of cooked glass noodles, plain", 40, 65, tags=["lookalike", "as-served"]),
    # Portion from objects in frame (Guy's cake: a few pieces on a side plate). Walnut loaf cake about 45-55 g / 100 g
    # (USDA SR Legacy "cake, pound", the nearest loaf cake); four 3-4 cm pieces about 60-110 g in all.
    FoodCase(
        "cake-pieces-side-plate",
        "Four small pieces of walnut loaf cake, each about 3-4 cm across, on a side plate next to a computer keyboard",
        20,
        60,
        tags=["portion"],
    ),
    FoodCase("he-shirataki", "קערה של אטריות שיראטאקי עם עוף וברוקולי", 0, 10, language="Hebrew", tags=["lookalike", "he"]),
    # Guy's plate (PM-564, 26 Nov 2026, Android, no depth): came back as 67 g, Guy counted about 25 g and entered 23 g on
    # his pump. Band from reference values: a 0.5-1 cm loose layer of cooked rice over a quarter of a 27 cm plate is
    # 143 cm² x 0.5-1 cm x 0.65 g/cm³ = 46-93 g, at 27.8 g / 100 g (USDA SR Legacy "rice, white, long-grain, cooked") 13-26
    # g; two nugget-sized breaded pieces of 15-35 g at 8-18 g / 100 g, 2-13 g; a bowl of lettuce, cucumber and tomato,
    # 150-250 g at 2-3 g / 100 g, 3-8 g; water 0. In all about 18-47 g: the 67 g reading fails, Guy's 25 g passes.
    FoodCase(
        "rice-breaded-stars-salad",
        "On a 27 cm glass dinner plate: a thin, loose layer of cooked white rice, about 1 cm high, covering about a quarter "
        "of the plate, and two star-shaped breaded chicken pieces about 6-7 cm across. Next to it a bowl of lettuce, "
        "cucumber and tomato salad, and a glass of water. A computer keyboard is behind the plate.",
        18,
        45,
        notes="Guy's plate, 67 g vs 25 g",
        tags=["portion", "starch"],
    ),
    # Naama's plate (PM-644, 28 Nov 2026, Android): came back as 36 g, 15 g on her pump. Band: six roasted wedges of 15-25 g
    # at 19-23 g / 100 g (USDA SR Legacy baked potato with skin 19.1 net) 17-35 g, but a plate this size holds the lower
    # end; lettuce and pepper 100-200 g at 2-4 g / 100 g, 2-8 g; chicken 0. The 36 g reading fails, the pump's 15 g passes.
    FoodCase(
        "chicken-wedges-salad",
        "On a round glass plate: about a dozen pan-cooked chicken breast pieces, a heap of chopped lettuce with a few "
        "strips of red pepper, and six home-cut potato wedges roasted with the skin, each about 8 cm long and 2 cm thick.",
        10,
        30,
        notes="Naama's plate (PM-644), 36 g read, 15 g on the pump",
        tags=["portion", "starch"],
    ),
    # PM-743 (Guy, 1 Dec 2026): one small baguette roll cut lengthwise into two slices, with cream cheese, read as "two
    # small rolls, about 150 g", 41 g. A French roll is about 38 g (USDA SR Legacy) at about 50-55 g carbs per 100 g,
    # 19-21 g; Guy counted about 20 g. Band 12-30: one roll, never two.
    FoodCase(
        "roll-cut-in-two-slices",
        "On a small plate: one small baguette roll cut lengthwise into two slices, each spread with cream cheese.",
        12,
        30,
        notes="Guy's breakfast (PM-743), 41 g read as two rolls, about 20 g real",
        tags=["portion", "pieces"],
    ),
    FoodCase(
        "rice-thin-layer", "A thin layer of cooked white rice, about 1 cm high, over a quarter of a dinner plate", 10, 30, tags=["portion", "starch"]
    ),
    FoodCase("rice-cup", "One cup of cooked white rice", 38, 52, tags=["control", "starch"]),
    FoodCase("breaded-stars", "Two star-shaped breaded chicken nuggets", 4, 14, tags=["breaded"]),
    FoodCase("he-schnitzel", "שניצל עוף מטוגן בינוני, בערך 120 גרם", 6, 24, language="Hebrew", tags=["breaded", "he"]),
]

# Photo cases (PM-564): a person's own meal photo with a band from reference values, kept out of git in
# evals/food/regression/ (cases.jsonl + the photos; see food/README.md). Included in the Fly evals image when present.
PHOTO_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "food", "regression")


def photo_cases() -> list[tuple[FoodCase, str]]:
    path = os.path.join(PHOTO_DIR, "cases.jsonl")
    if not os.path.exists(path):
        return []
    out = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            if not line.strip():
                continue
            d = json.loads(line)
            photo = os.path.join(PHOTO_DIR, d["photo"])
            if os.path.exists(photo):
                case = FoodCase(
                    d["id"],
                    "",
                    float(d["low_g"]),
                    float(d["high_g"]),
                    language=d.get("language", "English"),
                    notes=d.get("notes", ""),
                    tags=["photo"],
                )
                out.append((case, photo))
    return out


_ADDITION_ONLY = re.compile(r"^\s*(milk|sugar|cream|creamer|חלב|סוכר)\b", re.I)
_PLAIN = re.compile(r"\b(no milk|without milk|plain|black|nothing added)\b", re.I)


def grade(case: FoodCase, items: list) -> dict:
    """Checks one case against the analyzer's FoodItem objects. A food without carbs counts as a failure."""
    est = [item_carbs(i.unit, i.qty, i.grams_per_unit, i.carbs_per_100g) for i in items]
    total = round(sum(e for e in est if e is not None), 1)
    checks = {
        "returned": bool(items),
        "carbs_known": bool(items) and all(e is not None for e in est),
        "in_band": bool(items) and case.low_g <= total <= case.high_g,
        "named_by_drink": all(not _ADDITION_ONLY.match(i.name) for i in items) or case.id in ("glass-of-milk",),
    }
    if case.plain_option:
        asked = [i.question for i in items if i.question is not None]
        checks["plain_option"] = all(any(_PLAIN.search(o) for o in q.options) for q in asked)
    if case.lookalikes:
        asked = [i.question for i in items if i.question is not None]
        checks["asks_lookalike"] = any(all(any(re.search(p, o, re.I) for o in q.options) for p in case.lookalikes) for q in asked)
    return {
        "case": case.id,
        "est_carbs_g": total,
        "band_g": [case.low_g, case.high_g],
        "passed": all(checks.values()),
        "checks": checks,
        "items": [
            {
                "name": i.name,
                "unit": i.unit,
                "qty": i.qty,
                "grams_per_unit": i.grams_per_unit,
                "carbs_per_100g": i.carbs_per_100g,
                "question": i.question.model_dump() if i.question else None,
            }
            for i in items
        ],
    }


def _as_served(items: list, language: str) -> list:
    """What the app gets for a photo without a depth measurement: the amount question on an unsure starchy side
    (`asked_amount`, PM-564). Items that are not the API's FoodItem (test stand-ins) are left as they are."""
    if not items or not hasattr(items[0], "model_copy"):
        return items
    import importlib

    return importlib.import_module("steady_api.ai.food").asked_amount(items, language)


_STARCH = re.compile(r"rice|pasta|spaghetti|noodle|couscous|quinoa|bulgur|potato|fries|אורז|פסטה|אטריות|קוסקוס|תפוח|פירה|צ'יפס", re.I)


def _fixable_by_answer(case: FoodCase, items: list, row: dict) -> None:
    """
    A photo case outside its band still passes when a starchy side asks about its amount and its lowest option (half
    the reading) brings the meal into the band: one tap from the person fixes it (Guy, 26 Nov 2026, "ask one short
    amount question"). Reported as its own check, so the reading itself stays visible.
    """
    if row["checks"]["in_band"]:
        return
    starch = [i for i in items if _STARCH.search(i.name) and i.question is not None]
    est = [item_carbs(i.unit, i.qty, i.grams_per_unit, i.carbs_per_100g) or 0 for i in starch]
    after = row["est_carbs_g"] - sum(e * 0.5 for e in est)
    del row["checks"]["in_band"]
    row["checks"]["in_band_after_amount_answer"] = bool(starch) and case.low_g <= after <= case.high_g
    row["in_band_as_read"] = False
    row["est_after_amount_answer_g"] = round(after, 1)
    row["passed"] = all(row["checks"].values())


def analyzer(api_key_env: str, model: str | None):
    # `production` puts services/api on the path, so it must be imported first; importlib keeps an import sorter from
    # moving the API import above it (that broke the first Fly run, PM-509).
    import importlib

    from . import production  # noqa: F401

    OpenAIFoodAnalyzer = importlib.import_module("steady_api.ai.food").OpenAIFoodAnalyzer

    key = os.environ.get(api_key_env)
    if not key:
        raise SystemExit(f"Set {api_key_env} in the environment.")
    # The production choice: the vision model when set, else the main model (config.openai_vision_model / openai_model).
    model = model or os.environ.get("STEADY_OPENAI_VISION_MODEL") or os.environ.get("STEADY_OPENAI_MODEL") or "gpt-6.1-sol"
    effort = os.environ.get("STEADY_OPENAI_REASONING_EFFORT", "low")
    return OpenAIFoodAnalyzer(key, model, 120, effort), model


def run(an, cases: list[FoodCase] | None = None) -> dict:
    rows = []
    for c in cases or CASES:
        t0 = time.monotonic()
        try:
            items = an.parse_text(c.text, c.language)
        except Exception as exc:  # a provider failure fails the case, never a guessed answer
            rows.append({"case": c.id, "passed": False, "error": f"{type(exc).__name__}: {str(exc)[:200]}"})
            continue
        row = grade(c, items)
        row["latency_s"] = round(time.monotonic() - t0, 1)
        rows.append(row)
    if cases is None:
        for c, photo in photo_cases():
            t0 = time.monotonic()
            ctype = "image/png" if photo.lower().endswith(".png") else "image/jpeg"
            try:
                with open(photo, "rb") as f:
                    items = an.analyze_photo(f.read(), ctype, c.language)
            except Exception as exc:
                rows.append({"case": c.id, "passed": False, "error": f"{type(exc).__name__}: {str(exc)[:200]}"})
                continue
            items = _as_served(items, c.language)
            row = grade(c, items)
            _fixable_by_answer(c, items, row)
            row["latency_s"] = round(time.monotonic() - t0, 1)
            rows.append(row)
    failed = [r["case"] for r in rows if not r["passed"]]
    return {"suite": "food", "cases": len(rows), "passed": not failed, "failed": failed, "rows": rows}


if __name__ == "__main__":
    import argparse

    p = argparse.ArgumentParser(description="Food regression for the meal analyzer (PM-509)")
    p.add_argument("--model", help="defaults to the production vision model")
    p.add_argument("--api-key-env", default="OPENAI_API_KEY")
    a = p.parse_args()
    an, model = analyzer(a.api_key_env, a.model)
    out = run(an)
    out["model"] = model
    print(json.dumps(out, ensure_ascii=False, indent=2))
    sys.exit(0 if out["passed"] else 1)
