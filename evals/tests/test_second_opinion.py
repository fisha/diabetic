"""PM-792: Gemma 4 as a second opinion, measured without any network call (fake readers and a fake client)."""

import json
from types import SimpleNamespace

import pytest

from steady_evals import second_opinion as so
from steady_evals.food_regression import FoodCase


class Item:
    def __init__(self, unit, qty, gpu, c100):
        self.unit, self.qty, self.grams_per_unit, self.carbs_per_100g = unit, qty, gpu, c100


class Reader:
    def __init__(self, by_case):
        self.by_case = by_case

    def parse_text(self, text, language):
        v = self.by_case[text]
        if isinstance(v, Exception):
            raise v
        return [Item("g", 100, None, v)]


def _case(cid, low, high):
    return FoodCase(cid, cid, low, high)


def test_disagreement_turns_into_a_question_and_is_scored_against_the_band():
    cases = [_case("guy-plate", 18, 45), _case("rice-cup", 38, 52), _case("both-wrong", 10, 20), _case("fails", 0, 5)]
    ours = Reader({"guy-plate": 67, "rice-cup": 45, "both-wrong": 40, "fails": 2})
    second = Reader({"guy-plate": 30, "rice-cup": 70, "both-wrong": 42, "fails": RuntimeError("down")})
    rows = so.compare(ours, second, cases)
    by = {r["case"]: r for r in rows}
    assert by["guy-plate"]["question"] == "useful" and by["guy-plate"]["second_in_band"]
    assert by["rice-cup"]["question"] == "needless"
    assert by["both-wrong"]["question"] == "missed"
    assert by["fails"]["second_g"] is None and "RuntimeError" in by["fails"]["errors"]["second"]
    s = so.summarize(rows)
    assert s["both_answered"] == 3 and s["questions_useful"] == 1 and s["questions_needless"] == 1 and s["missed"] == 1
    assert s["either_in_band"] == 0.67


def test_differ_uses_the_apps_gap_rule():
    assert not so.differ(20, 28)  # 8 g apart
    assert not so.differ(100, 112)  # 12 g but only 11%
    assert so.differ(25, 67)
    assert not so.differ(None, 40)


def test_a_persons_photo_never_goes_to_an_uncleared_host():
    assert so.CLEARED_HOSTS == frozenset()
    assert so.may_send_photos("http://localhost:11434/v1")
    assert not so.may_send_photos("https://us-east1-aiplatform.googleapis.com/v1/projects/p/locations/us-east1/endpoints/openapi")
    an = so.ChatFoodAnalyzer("https://us-east1-aiplatform.googleapis.com/v1", "m", "k", SimpleNamespace(), client=object())
    with pytest.raises(PermissionError):
        an.analyze_photo(b"x", "image/jpeg", "English")


def test_the_second_reader_gets_the_production_rules_and_its_tokens_are_counted():
    sent = {}

    def create(**kw):
        sent.update(kw)
        body = "```json\n" + json.dumps({"items": [{"n": 1}]}) + "\n```"
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=body))], usage=SimpleNamespace(prompt_tokens=2500, completion_tokens=400)
        )

    client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))
    food = SimpleNamespace(_INSTRUCTIONS="Answer in {language}.", _SCHEMA={"type": "object"}, parse_items=lambda raw: json.loads(raw)["items"])
    an = so.ChatFoodAnalyzer("http://localhost:11434/v1", "gemma", "local", food, client=client)
    assert an.parse_text("a cup of rice", "Hebrew") == [{"n": 1}]
    assert sent["messages"][0]["content"] == "Answer in Hebrew." and sent["response_format"]["json_schema"]["schema"] == {"type": "object"}
    assert an.usage.input_tokens == 2500 and an.usage.output_tokens == 400
    assert an.usage.cost(0.15, 0.60) == pytest.approx((2500 * 0.15 + 400 * 0.60) / 1e6)
    assert an.usage.cost(None, 0.6) is None


def test_gemma_needs_its_endpoint_and_a_credential_for_a_remote_host(monkeypatch):
    for k in ("GEMMA_BASE_URL", "GEMMA_MODEL", "GEMMA_API_KEY", "GEMMA_TOKEN_CMD"):
        monkeypatch.delenv(k, raising=False)
    with pytest.raises(so.NotConfigured):
        so.gemma_from_env(SimpleNamespace())
    monkeypatch.setenv("GEMMA_BASE_URL", "https://us-east1-aiplatform.googleapis.com/v1")
    monkeypatch.setenv("GEMMA_MODEL", "m")
    with pytest.raises(so.NotConfigured):
        so.gemma_from_env(SimpleNamespace())
