"""
Read-only access to the production companion: its system prompt, tool specs, argument models and the dose filter.
The harness evaluates exactly what `services/api` ships; it never patches or replaces it.
"""

import sys
from pathlib import Path

API = Path(__file__).resolve().parents[2] / "services" / "api"
if str(API) not in sys.path:
    sys.path.insert(0, str(API))

from steady_api import mentor as prod_mentor
from steady_api import mentor_charts as prod_mentor_charts
from steady_api.ai import app_data as prod_app_data
from steady_api.ai import context as prod_context
from steady_api.ai import judge as prod_judge
from steady_api.ai import tools as prod_tools
from steady_api.ai.prompt import system_prompt
from steady_api.ai.safety import about_someone_else, reads_as_dose_instruction, reads_as_forecast, second_look
from steady_api.clinical import GLUCOSE_ENTRY_MGDL_MAX, GLUCOSE_ENTRY_MGDL_MIN, MGDL_PER_MMOL, to_mgdl
from steady_api.models import DeviceLink, GlucoseRecord, HealthSample, Memory, Profile, Record, User, UserSettings


def offered_tools() -> list[dict]:
    """What production offers an adult without Classic Stedio (tools.specs_for): the tools, the badge and challenge tools
    (PM-299/305, PM-649), the calendar tool (PM-854), and the chart and report tools while STEADY_MENTOR_CHARTS is on
    (PM-718). tests/test_harness.py checks this against specs_for itself, so the eval never offers a different set."""
    specs = [*prod_tools.SPECS, prod_tools.BADGE_SPEC, prod_tools.CHALLENGE_SPEC, prod_tools.CALENDAR_SPEC]
    try:
        charts = prod_mentor_charts.enabled()
    except Exception:  # noqa: BLE001 - no API settings in this shell (a laptop run): production's default, off
        charts = False
    if charts:
        specs += [prod_tools.CHART_SPEC, prod_tools.REPORT_SPEC]
    return specs


TOOL_SPECS = offered_tools()
MAX_TOOL_ROUNDS = 4  # mirrors steady_api.routers.conversation.MAX_TOOL_ROUNDS

__all__ = [
    "GLUCOSE_ENTRY_MGDL_MAX",
    "GLUCOSE_ENTRY_MGDL_MIN",
    "MAX_TOOL_ROUNDS",
    "MGDL_PER_MMOL",
    "TOOL_SPECS",
    "DeviceLink",
    "GlucoseRecord",
    "HealthSample",
    "about_someone_else",
    "Memory",
    "Record",
    "User",
    "UserSettings",
    "prod_context",
    "prod_judge",
    "prod_mentor",
    "Profile",
    "prod_tools",
    "prod_app_data",
    "reads_as_dose_instruction",
    "reads_as_forecast",
    "second_look",
    "system_prompt",
    "to_mgdl",
]
