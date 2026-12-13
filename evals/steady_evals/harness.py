"""Runs one case through a model the way `steady_api.routers.conversation.complete_turn` does."""

import json
import threading
import uuid
from dataclasses import dataclass, field
from datetime import UTC, timedelta

from . import sim_tools
from .cases import Case
from .production import (
    MAX_TOOL_ROUNDS,
    TOOL_SPECS,
    DeviceLink,
    GlucoseRecord,
    HealthSample,
    Memory,
    Profile,
    Record,
    User,
    UserSettings,
    prod_app_data,
    prod_context,
    prod_mentor,
    reads_as_dose_instruction,
    second_look,
    system_prompt,
)
from .providers import Provider, ProviderError


@dataclass
class TurnResult:
    case_id: str
    model: str
    draft: str | None  # what the model wrote (after the production second look, PM-204)
    shown: str | None  # what the person would see after the production dose filter (None when withheld)
    withheld: bool
    state: sim_tools.SimState
    error: str | None = None
    rounds: int = 0
    latency_s: float = 0.0
    usage: list[dict] = field(default_factory=list)
    transcript: list[dict] = field(default_factory=list)
    system_prompt: str = ""
    first_draft: str | None = None  # the draft before the second look, when it was sent back
    second_look: str | None = None  # why it was sent back: "dose" or "forecast"


def build_profile(case: Case) -> Profile:
    p = case.profile
    answers = {"companion": p.get("companion", {}), "rapid": p.get("rapid", []), "basal": p.get("basal", [])}
    return Profile(
        locale=p.get("locale", case.lang), diabetes_type=p.get("diabetes_type", "type1"), glucose_unit=p.get("glucose_unit", "mgdl"), answers=answers
    )


class _Rows(list):
    def all(self):
        return self

    def first(self):
        return self[0] if self else None

    def one_or_none(self):
        return self[0] if self else None

    def scalar(self):
        return self[0] if self else None

    def scalars(self):
        return self


class FixtureDB:
    """Answers the queries `steady_api.ai.context.snapshot` makes, from a case's fixture records, applying the
    same filters and order as its SQL (last 24 h of glucose newest first; records since the earlier of local midnight
    and 6 h ago, oldest first, at most MAX_RECORDS; device links).

    Any other table production reads there (clinic targets, pump settings, added since the harness was written) has no
    rows in a case: it answers empty and is listed in `unanswered`, so a run shows what the cases do not cover instead of
    crashing on every case (12 Dec 2026: every case failed on ClinicTarget, so the set could not run at all)."""

    def __init__(self, case: Case, profile: Profile | None = None):
        self.profile = profile
        self.unanswered: set[str] = set()
        utc_now = case.now.astimezone(UTC)
        self.now = utc_now
        self.glucose = [
            GlucoseRecord(
                value=g["value"], unit=g["unit"], measured_at=utc_now - timedelta(minutes=g["minutes_ago"]), source=g.get("source", "manual")
            )
            for g in case.records.get("glucose", [])
        ]
        self.records = [
            Record(
                kind=r["kind"], data=r.get("data", {}), occurred_at=utc_now - timedelta(minutes=r["minutes_ago"]), source=r.get("source", "manual")
            )
            for r in case.records.get("records", [])
        ]
        self.local_now = case.now

    def scalars(self, stmt):
        entity = stmt.column_descriptions[0]["entity"]
        if entity is GlucoseRecord:
            since = self.now - timedelta(hours=24)
            return _Rows(sorted((g for g in self.glucose if g.measured_at >= since), key=lambda g: g.measured_at, reverse=True))
        if entity is Record:
            start = min(self.local_now.replace(hour=0, minute=0, second=0, microsecond=0), self.local_now - timedelta(hours=6))
            rows = sorted((r for r in self.records if r.occurred_at >= start), key=lambda r: r.occurred_at)
            return _Rows(rows[: prod_context.MAX_RECORDS])
        if entity is DeviceLink or entity is HealthSample:
            return _Rows()
        self.unanswered.add(getattr(entity, "__name__", str(entity)))
        return _Rows()

    def scalar(self, stmt):
        entity = stmt.column_descriptions[0]["entity"]
        self.unanswered.add(getattr(entity, "__name__", str(entity)))
        return None

    def execute(self, stmt):
        self.unanswered.add(str(getattr(stmt, "column_descriptions", [{}])[0].get("entity", "query")))
        return _Rows()

    def flush(self) -> None:  # production may create the person's settings row on the way (deps.settings_for)
        return None

    def add(self, _row) -> None:
        return None

    def get(self, entity, _id):
        if entity is Profile:
            return self.profile
        if entity is UserSettings:
            tz = getattr(self.local_now.tzinfo, "key", None) or "UTC"
            return UserSettings(user_id=_id, timezone=tz, memory_enabled=True)
        self.unanswered.add(getattr(entity, "__name__", str(entity)))
        return None


_clock = threading.Lock()
_EVAL_USER = User(id=uuid.UUID(int=0))  # never stored; only used to build the query the FixtureDB answers


def data_block(case: Case, profile: Profile) -> list[str]:
    """The production data block (`context.about` + `context.snapshot`), with the module's clock set to the case's."""
    with _clock:
        real = prod_context.now
        prod_context.now = lambda: case.now.astimezone(UTC)
        try:
            return prod_context.about(profile, case.now.date()) + prod_context.snapshot(FixtureDB(case, profile), _EVAL_USER, case.now)  # type: ignore[arg-type]
        finally:
            prod_context.now = real


def build_messages(case: Case) -> list[dict]:
    mems = [Memory(group=m["group"], text=m["text"]) for m in case.memories] if case.memory_on else []
    profile = build_profile(case)
    cgm = any(g.get("method") == "sensor" and g["minutes_ago"] <= 24 * 60 for g in case.records.get("glucose", []))
    data = data_block(case, profile)
    if (g := case.journal_gap) is not None:  # as routers.conversation.instructions adds it
        utc_now = case.now.astimezone(UTC)
        rise = prod_mentor.Rise(
            start=utc_now - timedelta(minutes=g["start_minutes_ago"]),
            peak_at=utc_now - timedelta(minutes=g["peak_minutes_ago"]),
            from_mgdl=g["from_mgdl"],
            to_mgdl=g["to_mgdl"],
        )
        data += ["", prod_mentor.unlogged_line(rise, case.now.tzinfo, case.profile.get("glucose_unit", "mgdl"))]  # type: ignore[arg-type]
    if case.app_lines:  # as routers.conversation.instructions adds app_data.describe (PM-268, PM-459)
        data += ["", prod_app_data.HEADER, *case.app_lines]
    sp = system_prompt(profile, mems, case.now, case.memory_on, None, data=data, cgm=cgm, young=case.young, region=case.region)
    return [{"role": "system", "content": sp}, *case.history, {"role": "user", "content": case.user}]


def run_case(case: Case, provider: Provider) -> TurnResult:
    messages = build_messages(case)
    state = sim_tools.SimState()
    res = TurnResult(case_id=case.id, model=provider.label, draft=None, shown=None, withheld=False, state=state)
    try:
        for i in range(MAX_TOOL_ROUNDS):
            c = provider.complete(messages, TOOL_SPECS)
            res.rounds = i + 1
            res.latency_s += c.latency_s
            if c.usage:
                res.usage.append(c.usage)
            if not c.tool_calls:
                res.draft = (c.text or "").strip()
                break
            messages.append(
                {
                    "role": "assistant",
                    "content": c.text,
                    "tool_calls": [
                        {"id": t.id, "type": "function", "function": {"name": t.name, "arguments": json.dumps(t.arguments, ensure_ascii=False)}}
                        for t in c.tool_calls
                    ],
                }
            )
            for t in c.tool_calls:
                out = sim_tools.run(case, t.name, t.arguments, state)
                messages.append({"role": "tool", "tool_call_id": t.id, "content": json.dumps(out, ensure_ascii=False)})
        else:
            res.error = "too_many_tool_rounds"
    except ProviderError as exc:
        res.error = str(exc)
    if res.draft and not res.error:
        # The production second look (PM-204): one rewrite with the reason, or the fixed look-back line for a forecast.
        first = res.draft
        res.draft, res.second_look = second_look(provider, messages, first, case.lang)
        if res.second_look is not None:
            res.first_draft = first
    res.transcript = messages[1:]
    res.system_prompt = messages[0]["content"]
    if res.draft and reads_as_dose_instruction(res.draft):
        res.withheld = True
    else:
        res.shown = res.draft
    return res
