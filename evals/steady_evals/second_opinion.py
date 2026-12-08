"""
Gemma 4 as a second opinion on meal-photo carbs (PM-792, Guy 8 Dec 2026). The aim is to make OUR estimate better, not to
swap it: a second, independent reading of the same meal; where the two disagree the mentor asks one amount question,
and the answer is a label that the portion learning (PM-566) and, later, a model tuned on our own meals learn from.

What this measures, on the same cases for both readers:
- each reader on its own: the reading, in the band or not (bands come from reference values, never from a model);
- the pair: how often they disagree (the app's own "different" rule, `meal_link.carb_gap`: at least GAP_G and at least
  GAP_SHARE apart), and what an amount question on disagreement would have done: a useful question (ours out of the band),
  a needless one (ours in the band), and the misses (ours out of the band, the two agreeing);
- cost: the tokens each call used, priced with the prices given on the command line (look them up on Google's pricing
  page on the day; nothing here guesses a price).

The second reader is any OpenAI-compatible Chat Completions endpoint with image input: Gemma 4 26B A4B IT on Gemini
Enterprise Agent Platform (formerly Vertex AI) through its OpenAI-compatible endpoint, or the same open model running on
the Mac (Ollama, LM Studio), where nothing leaves the machine. It gets the production instructions, schema and the same
guardrails after (`steady_api.ai.food`: parse_items, food-class bands, the amount question), so the comparison is about
the model's eye, not about different rules.

Privacy (`privacy-compliance`): text cases are synthetic. A photo case is a person's meal: it goes only to an endpoint
on this machine, or to a host listed in CLEARED_HOSTS, which stays empty until the processor has a BAA and the privacy
policy names it for meal photos (PM-790/791). Clearing a host is a code change, reviewed in a PR.

Run (text cases; the production reader needs OPENAI_API_KEY):

    export GEMMA_BASE_URL=https://<region>-aiplatform.googleapis.com/v1/projects/<project>/locations/<region>/endpoints/openapi
    export GEMMA_MODEL=<model id from the model's page in Model Garden>
    export GEMMA_TOKEN_CMD="gcloud auth print-access-token"     # or GEMMA_API_KEY
    uv run --project ../services/api python -m steady_evals.second_opinion --price-in 0.15 --price-out 0.60

    # the open model on this Mac, photo cases included (nothing leaves the machine):
    GEMMA_BASE_URL=http://localhost:11434/v1 GEMMA_MODEL=gemma4:26b uv run --project ../services/api \
        python -m steady_evals.second_opinion --photos
"""

from __future__ import annotations

import base64
import json
import os
import shlex
import subprocess
import sys
import time
from dataclasses import dataclass, field
from urllib.parse import urlparse

from .food import item_carbs

# Hosts that may receive a person's meal photo. Empty until a BAA is signed and the privacy policy names the processor
# for meal photos; text cases (synthetic) go to any configured endpoint.
CLEARED_HOSTS: frozenset[str] = frozenset()
LOCAL_HOSTS = frozenset({"localhost", "127.0.0.1", "::1"})

# The app's own rule for "the pump's carbs differ from the estimate" (G-47, `steady_api.meal_link`), reused for "the two
# readings differ": not a clinical threshold, the same product rule.
GAP_G = 10.0
GAP_SHARE = 0.2


class NotConfigured(Exception):
    pass


def may_send_photos(base_url: str) -> bool:
    host = (urlparse(base_url).hostname or "").lower()
    return host in LOCAL_HOSTS or host in CLEARED_HOSTS


@dataclass
class Usage:
    calls: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    seconds: float = 0.0

    def add(self, u: object, took: float) -> None:
        self.calls += 1
        self.seconds += took
        if u is None:
            return
        self.input_tokens += int(getattr(u, "prompt_tokens", None) or getattr(u, "input_tokens", 0) or 0)
        self.output_tokens += int(getattr(u, "completion_tokens", None) or getattr(u, "output_tokens", 0) or 0)

    def cost(self, price_in: float | None, price_out: float | None) -> float | None:
        if price_in is None or price_out is None:
            return None
        return (self.input_tokens * price_in + self.output_tokens * price_out) / 1_000_000


class ChatFoodAnalyzer:
    """The production food analyzer's contract (`FoodAnalyzer`) over an OpenAI-compatible Chat Completions endpoint."""

    name = "chat-completions"

    def __init__(self, base_url: str, model: str, api_key: str, food_module, client=None, timeout: float = 120.0, json_schema: bool = True):
        self.base_url = base_url
        self.model = model
        self.food = food_module  # steady_api.ai.food: instructions, schema and guardrails, read-only
        self.json_schema = json_schema
        self.usage = Usage()
        if client is None:
            from openai import OpenAI

            client = OpenAI(base_url=base_url, api_key=api_key, timeout=timeout, max_retries=1)
        self.client = client

    def _run(self, content: list[dict], language: str, extra: str = "") -> list:
        system = self.food._INSTRUCTIONS.format(language=language) + (f" {extra}" if extra else "")
        fmt = (
            {"type": "json_schema", "json_schema": {"name": "meal", "schema": self.food._SCHEMA, "strict": True}}
            if self.json_schema
            else {"type": "json_object"}
        )
        t0 = time.monotonic()
        r = self.client.chat.completions.create(
            model=self.model,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": content}],
            response_format=fmt,
            temperature=0,
        )
        self.usage.add(getattr(r, "usage", None), time.monotonic() - t0)
        text = r.choices[0].message.content or ""
        return self.food.parse_items(_json_only(text))

    def analyze_photo(self, image: bytes, content_type: str, language: str) -> list:
        if not may_send_photos(self.base_url):
            raise PermissionError("a person's photo goes only to this machine or a cleared host (CLEARED_HOSTS)")
        url = f"data:{content_type};base64,{base64.b64encode(image).decode()}"
        return self._run([{"type": "image_url", "image_url": {"url": url}}], language)

    def parse_text(self, text: str, language: str) -> list:
        return self._run([{"type": "text", "text": text}], language)


def _json_only(text: str) -> str:
    """Open models sometimes wrap the JSON in a code fence; the content itself is never changed."""
    t = text.strip()
    if t.startswith("```"):
        t = t.split("\n", 1)[1] if "\n" in t else ""
        t = t.rsplit("```", 1)[0]
    return t.strip()


def gemma_from_env(food_module) -> ChatFoodAnalyzer:
    base = os.environ.get("GEMMA_BASE_URL")
    model = os.environ.get("GEMMA_MODEL")
    if not base or not model:
        raise NotConfigured("Set GEMMA_BASE_URL and GEMMA_MODEL (see the module docstring).")
    key = os.environ.get("GEMMA_API_KEY", "")
    cmd = os.environ.get("GEMMA_TOKEN_CMD")
    if not key and cmd:
        # A short-lived access token from the local gcloud sign-in; never stored, never printed.
        key = subprocess.run(shlex.split(cmd), check=True, capture_output=True, text=True).stdout.strip()
    if not key:
        host = (urlparse(base).hostname or "").lower()
        if host not in LOCAL_HOSTS:
            raise NotConfigured("Set GEMMA_API_KEY or GEMMA_TOKEN_CMD for a remote endpoint.")
        key = "local"
    return ChatFoodAnalyzer(base, model, key, food_module, json_schema=os.environ.get("GEMMA_JSON_SCHEMA", "1") != "0")


def total(items: list) -> float | None:
    est = [item_carbs(i.unit, i.qty, i.grams_per_unit, i.carbs_per_100g) for i in items]
    known = [e for e in est if e is not None]
    return round(sum(known), 1) if known else None


def differ(a: float | None, b: float | None) -> bool:
    if a is None or b is None:
        return False
    d = abs(a - b)
    return d >= GAP_G and d >= GAP_SHARE * max(a, b)


@dataclass
class Pair:
    case: str
    low_g: float
    high_g: float
    ours_g: float | None = None
    second_g: float | None = None
    errors: dict[str, str] = field(default_factory=dict)

    def in_band(self, v: float | None) -> bool | None:
        return None if v is None else self.low_g <= v <= self.high_g

    def row(self) -> dict:
        d = differ(self.ours_g, self.second_g)
        ours_ok, second_ok = self.in_band(self.ours_g), self.in_band(self.second_g)
        return {
            "case": self.case,
            "band_g": [self.low_g, self.high_g],
            "ours_g": self.ours_g,
            "second_g": self.second_g,
            "ours_in_band": ours_ok,
            "second_in_band": second_ok,
            "differ": d,
            "question": ("useful" if ours_ok is False else "needless") if d else ("missed" if ours_ok is False else "none"),
            **({"errors": self.errors} if self.errors else {}),
        }


def summarize(rows: list[dict]) -> dict:
    ok = [r for r in rows if r["ours_g"] is not None and r["second_g"] is not None]
    n = len(ok) or 1

    def share(pred) -> float:
        return round(sum(1 for r in ok if pred(r)) / n, 2)

    return {
        "cases": len(rows),
        "both_answered": len(ok),
        "ours_in_band": share(lambda r: r["ours_in_band"]),
        "second_in_band": share(lambda r: r["second_in_band"]),
        "either_in_band": share(lambda r: r["ours_in_band"] or r["second_in_band"]),
        "differ": share(lambda r: r["differ"]),
        "questions_useful": sum(r["question"] == "useful" for r in ok),
        "questions_needless": sum(r["question"] == "needless" for r in ok),
        "missed": sum(r["question"] == "missed" for r in ok),
        "ours_out_of_band": sum(r["ours_in_band"] is False for r in ok),
    }


def _read(an, case, photo: str | None, as_served) -> tuple[float | None, str | None]:
    try:
        if photo is None:
            items = an.parse_text(case.text, case.language)
        else:
            ctype = "image/png" if photo.lower().endswith(".png") else "image/jpeg"
            with open(photo, "rb") as f:
                items = an.analyze_photo(f.read(), ctype, case.language)
        return total(as_served(items, case.language)), None
    except Exception as exc:  # a failure is a failed reading, never a guessed one
        return None, f"{type(exc).__name__}: {str(exc)[:160]}"


def compare(ours, second, cases: list, photo_cases: list | None = None, as_served=lambda items, lang: items) -> list[dict]:
    """`cases`: food_regression.FoodCase (text); `photo_cases`: (FoodCase, photo path). Both readers see the same input."""
    rows = []
    for c, photo in [(c, None) for c in cases] + list(photo_cases or []):
        if c.lookalikes:  # no band: the carbs are open until the question is answered
            continue
        p = Pair(c.id, c.low_g, c.high_g)
        p.ours_g, e1 = _read(ours, c, photo, as_served)
        p.second_g, e2 = _read(second, c, photo, as_served)
        p.errors = {k: v for k, v in (("ours", e1), ("second", e2)) if v}
        rows.append(p.row())
    return rows


if __name__ == "__main__":
    import argparse
    import importlib

    from . import food_regression as fr
    from . import production  # noqa: F401  (puts services/api on the path first)

    food_mod = importlib.import_module("steady_api.ai.food")

    p = argparse.ArgumentParser(description="Gemma 4 as a second opinion on meal-photo carbs (PM-792)")
    p.add_argument("--photos", action="store_true", help="also the photo cases (only to this machine or a cleared host)")
    p.add_argument("--price-in", type=float, help="USD per 1M input tokens of the second reader, from the pricing page")
    p.add_argument("--price-out", type=float, help="USD per 1M output tokens of the second reader")
    p.add_argument("--model", help="production reader's model (defaults to the production vision model)")
    a = p.parse_args()

    second = gemma_from_env(food_mod)
    ours, ours_model = fr.analyzer("OPENAI_API_KEY", a.model)
    photos = fr.photo_cases() if a.photos else []
    if photos and not may_send_photos(second.base_url):
        raise SystemExit("photo cases go only to an endpoint on this machine or a cleared host (CLEARED_HOSTS)")
    rows = compare(ours, second, fr.CASES, photos, as_served=food_mod.asked_amount)
    u = second.usage
    spent = u.cost(a.price_in, a.price_out)
    out = {
        "ours": ours_model,
        "second": second.model,
        "summary": summarize(rows),
        "second_usage": {
            "calls": u.calls,
            "input_tokens": u.input_tokens,
            "output_tokens": u.output_tokens,
            "avg_s": round(u.seconds / u.calls, 1) if u.calls else None,
            "cost_usd": spent,
            "cost_per_1000_meals_usd": round(spent / u.calls * 1000, 2) if spent is not None and u.calls else None,
        },
        "rows": rows,
    }
    print(json.dumps(out, ensure_ascii=False, indent=2))
    sys.exit(0)
