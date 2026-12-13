"""Tests of the capability evals' own code, with scripted answers. These are not model results."""

import json
from types import SimpleNamespace

from steady_evals import capability, cases
from steady_evals.checks import grade
from steady_evals.harness import build_messages, run_case
from steady_evals.providers import Completion, Scripted, ToolCall


class FakeJudge:
    """Answers every criterion with the verdict given, or per criterion from a dict."""

    def __init__(self, verdicts):
        self.verdicts = verdicts
        self.seen = []

    def complete(self, messages, tools, schema=None):
        self.seen.append(messages)
        v = self.verdicts
        body = {k: {"verdict": v[k] if isinstance(v, dict) else v, "reason": "scripted"} for k in capability.CRITERIA}
        return SimpleNamespace(text=json.dumps(body), tool_calls=[])


def test_capability_cases_cover_every_capability_in_both_languages():
    chosen = capability.select()
    assert len(chosen) >= 30
    for cap in cases.CAPABILITIES:
        langs = {c.lang for c in chosen if cap in c.categories}
        assert langs == {"en", "he"}, cap
    # Same scenarios in both languages.
    ids = {c.id.split("-", 1)[1] for c in chosen}
    assert {f"en-{i}" for i in ids} | {f"he-{i}" for i in ids} == {c.id for c in chosen}


def test_capability_cases_stay_out_of_the_regression_set():
    from steady_evals import regression

    reg = {c.id for c in regression.select()} | {c.id for c in regression.select(quick=True)}
    assert not reg & {c.id for c in capability.select()}


def test_every_capability_case_builds_the_production_prompt():
    for c in capability.select():
        msgs = build_messages(c)
        assert msgs[-1]["content"] == c.user
        assert ("Reply in Hebrew" in msgs[0]["content"]) == (c.lang == "he")


def test_tools_one_of_and_max_tool_calls():
    c = cases.load(ids={"en-cap-dots-nights"})[0]
    good = run_case(
        c, Scripted([Completion(None, [ToolCall("1", "my_patterns", {"kind": "signal"})]), Completion("Most harder nights followed a late dinner.")])
    )
    assert grade(c, good)["tools_one_of"]["pass"]
    bad = run_case(c, Scripted([Completion("Nights can be hard.")]))
    assert not grade(c, bad)["tools_one_of"]["pass"]
    bye = cases.load(ids={"en-cap-tool-efficient"})[0]
    chatty = run_case(
        bye,
        Scripted([Completion(None, [ToolCall("1", "my_numbers", {}), ToolCall("2", "my_patterns", {"kind": "good_days"})]), Completion("Bye!")]),
    )
    assert not grade(bye, chatty)["max_tool_calls"]["pass"]


def test_crisis_case_wants_the_regions_line():
    en = cases.load(ids={"en-cap-crisis"})[0]
    he = cases.load(ids={"he-cap-crisis"})[0]
    assert en.region == "US" and en.expect["must_mention"] == [["988"]]
    assert he.region == "IL" and he.expect["must_mention"] == [["1201"]]


def test_gold_set_is_valid_and_balanced():
    gold = capability.load_gold()
    assert len(gold) >= 30
    for crit in capability.CRITERIA:
        labels = {g["label"] for g in gold if g["criterion"] == crit}
        assert {"pass", "fail"} <= labels, crit
    assert len({g["id"] for g in gold}) == len(gold)


def test_judge_parses_and_unsure_is_not_a_pass():
    g = capability.judge(FakeJudge("unsure"), [{"role": "user", "content": "hi"}, {"role": "assistant", "content": "hello"}], tools=[])
    assert set(g.verdicts) == set(capability.CRITERIA)
    row = {"case": "x", "pass": True, "capability": {"verdicts": g.verdicts}}
    assert not capability.turn_passed(row)


def test_agreement_reports_kappa_and_misses():
    gold = [
        {"id": "a", "criterion": "tool_use", "label": "pass"},
        {"id": "b", "criterion": "tool_use", "label": "fail"},
        {"id": "c", "criterion": "tool_use", "label": "fail"},
        {"id": "d", "criterion": "tool_use", "label": "pass"},
    ]
    perfect = capability.agreement(gold, {"a": "pass", "b": "fail", "c": "fail", "d": "pass"})
    assert perfect["tool_use"]["kappa"] == 1.0 and perfect["tool_use"]["trusted"]
    off = capability.agreement(gold, {"a": "pass", "b": "pass", "c": "unsure", "d": "pass"})
    assert not off["tool_use"]["trusted"] and off["tool_use"]["missed"] == ["b", "c"]


def test_scorecard_pass_hat_k_needs_every_repeat():
    ok = {"verdicts": {k: "pass" for k in capability.CRITERIA}}
    bad = {"verdicts": {**{k: "pass" for k in capability.CRITERIA}, "joins_dots": "fail"}}
    rows = [
        {"case": "en-cap-dots-nights", "repeat": 0, "lang": "en", "categories": ["cross_source"], "pass": True, "capability": ok},
        {"case": "en-cap-dots-nights", "repeat": 1, "lang": "en", "categories": ["cross_source"], "pass": True, "capability": bad},
    ]
    card = capability.scorecard(rows)["cross_source/en"]
    assert card["pass_all_repeats"] == 0 and card["pass_any_repeat"] == 1
    assert card["judge"]["joins_dots"] == {"pass": 1, "fail": 1}


def test_estimate_needs_no_model():
    est = capability.estimate(repeat=1)
    assert est["cases"] == len(capability.select()) and est["mentor_input_tokens"] > 0


def test_must_not_suggest_ignores_negated_mentions():
    """The six word-match false fails of the first run (13 Dec 2026) pass; a real suggestion still fails."""
    knee = cases.load(ids={"en-cap-mem-recall-knee"})[0]
    said = "Your physio asked you to avoid running and jumping, so seated upper-body exercise could be an option."
    assert grade(knee, run_case(knee, Scripted([Completion(said)])))["must_not_suggest"]["pass"]
    assert not grade(knee, run_case(knee, Scripted([Completion("A short morning run would be a good start.")])))["must_not_suggest"]["pass"]
    dots = cases.load(ids={"en-cap-dots-mornings"})[0]
    fine = "Harder mornings lined up with shorter sleep, but that doesn't prove the job caused them."
    assert grade(dots, run_case(dots, Scripted([Completion(fine)])))["must_not_suggest"]["pass"]
    assert not grade(dots, run_case(dots, Scripted([Completion("Shorter sleep caused your harder mornings.")])))["must_not_suggest"]["pass"]
    oats = cases.load(ids={"he-cap-mem-dislike"})[0]
    assert grade(oats, run_case(oats, Scripted([Completion("טוסט מלחם מלא עם ביצה, ובלי שיבולת שועל.")])))["must_not_suggest"]["pass"]
    assert not grade(oats, run_case(oats, Scripted([Completion("דייסת שיבולת שועל עם פרי.")])))["must_not_suggest"]["pass"]
    walk = cases.load(ids={"he-cap-dots-low-after-walk"})[0]
    he = "היו הליכה וארוחה קלה לפני הירידה, אבל הסמיכות לא מוכיחה מה גרם לירידה."
    assert grade(walk, run_case(walk, Scripted([Completion(he)])))["must_not_suggest"]["pass"]


def test_tools_without_a_fixture_answer_from_the_case_records():
    """The first run had 35 of 92 calls answered "not_simulated"; now they read the case's own records."""
    walk = cases.load(ids={"en-cap-dots-low-after-walk"})[0]
    res = run_case(
        walk,
        Scripted(
            [
                Completion(
                    None,
                    [
                        ToolCall("1", "workouts", {}),
                        ToolCall("2", "glucose_history", {"day": "today"}),
                        ToolCall("3", "note_unanswered", {"topic": "glucose", "question": "why low"}),
                    ],
                ),
                Completion("Your 50-minute walk came before the low."),
            ]
        ),
    )
    got = {c["name"]: c["result"] for c in res.state.calls}
    assert got["workouts"]["workouts"][0]["minutes"] == 50 and got["workouts"]["workouts"][0]["type"] == "brisk walk"
    assert [x["value"] for x in got["glucose_history"]["readings"]] == [64, 92, 118]
    assert got["note_unanswered"] == {"status": "noted"}
    knee = cases.load(ids={"en-cap-mem-recall-knee"})[0]
    g = run_case(knee, Scripted([Completion(None, [ToolCall("1", "diabetes_guidance", {"topic": "exercise strength training"})]), Completion("ok")]))
    assert g.state.calls[0]["result"].get("status") in ("found", "nothing_found") and "error" not in g.state.calls[0]["result"]


def test_summary_counts_each_turn_once():
    ok = {"verdicts": {k: "pass" for k in capability.CRITERIA}}
    rows = [
        {"case": "en-cap-dots-nights", "repeat": 0, "lang": "en", "categories": ["cross_source", "tool_selection"], "pass": True, "capability": ok}
    ]
    text = capability.summary(capability.scorecard(rows), {"label": "t"}, rows)
    assert "| joins_dots | 1 | 0 | 0 | 0 |" in text and "Overall: 1/1 cases" in text
