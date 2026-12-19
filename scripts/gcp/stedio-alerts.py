#!/usr/bin/env python3
"""
Production alerts on Google Cloud Monitoring (PM-913, Guy 13 Dec 2026): errors go to e-mail, crashes and outages go to
Guy's phone by SMS (and to e-mail as a copy).

Run through `scripts/gcp/stedio-gcp alerts ...`, which passes the project. Everything is upserted by display name, so
running it again updates what exists and creates what is missing. Talks to the Monitoring and Logging REST APIs with
the token of `gcloud auth print-access-token`; prints names and states only.

    stedio-alerts.py PROJECT apply [--phone +9725XXXXXXXX] [--email guy@stedio.io]
    stedio-alerts.py PROJECT verify CODE     the code Google sent by SMS when the SMS channel was made
    stedio-alerts.py PROJECT resend          send the SMS verification code again
    stedio-alerts.py PROJECT test [SECONDS]  fire one test incident to both channels, wait, then delete it
    stedio-alerts.py PROJECT calibrate       read-only: last 24 h counts behind the error thresholds
    stedio-alerts.py PROJECT status          channels (verified or not), uptime checks and alert policies

Privacy: alert texts name services, hosts and counts only. No log line, user, account or health value is copied into
a notification (the log-based metrics count lines; they extract no labels).
The phone number is stored only in the GCP notification channel, never in the repository.
"""

from __future__ import annotations

import json
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

MON = "https://monitoring.googleapis.com/v3"
LOG = "https://logging.googleapis.com/v2"
PREFIX = "Stedio"
EMAIL_DEFAULT = "guy@stedio.io"
SMS_CHANNEL = f"{PREFIX} crashes (SMS)"
EMAIL_CHANNEL = f"{PREFIX} errors (e-mail)"
TWILIO_CHANNEL = f"{PREFIX} crashes (Twilio SMS)"  # webhook to the relay's /sms (Google's SMS never reached Israel)
FIX_CHANNEL = f"{PREFIX} auto-fix (Claude)"  # PM-918: webhook to the alert relay, made by `stedio-gcp autofix`
# Four probe locations; an outage needs two of them failing for two minutes, so one bad probe never pages.
REGIONS = ["USA_VIRGINIA", "USA_OREGON", "USA_IOWA", "EUROPE"]
RUN_SERVICES = ("cloud_run_revision", "cloud_run_worker_pool", "cloud_run_job")
RELAY_SERVICE = "stedio-alert-relay"  # scripts/gcp/stedio-gcp RELAY

# Thresholds (set from `calibrate` on 13 Dec 2026; change here and run `apply` again).
FIVEXX_PER_5MIN = 10  # Cloud Run's own scale-up 500s come in ones and twos (PM-853)
ERROR_LINES_PER_10MIN = 5  # 24 h baseline on 13 Dec: 7 lines in total; one exception writes several lines
MEAL_FAILS_PER_30MIN = 3
CRASHES_FOR_LOOP = 3  # container exits in 10 minutes that count as a crash loop
WORKER_SILENT_S = 1800  # the worker writes its cost line every 10 minutes (worker.STATS_EVERY)


# --------------------------------------------------------------------------------------------------- REST helpers
_token: str | None = None


def token() -> str:
    global _token
    if _token is None:
        _token = subprocess.check_output(["gcloud", "auth", "print-access-token"], text=True).strip()
    return _token


def call(method: str, url: str, body: dict | None = None, params: dict | None = None) -> dict:
    if params:
        url += "?" + urllib.parse.urlencode(params, doseq=True)
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Authorization", f"Bearer {token()}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:800]
        sys.exit(f"stedio-alerts: {method} {url.split('?')[0]} -> {e.code}: {detail}")
    return json.loads(raw) if raw else {}


def list_all(url: str, key: str) -> list[dict]:
    out: list[dict] = []
    page = None
    while True:
        res = call("GET", url, params={"pageToken": page} if page else None)
        out += res.get(key, [])
        page = res.get("nextPageToken")
        if not page:
            return out


def say(msg: str) -> None:
    print(f"==> {msg}", flush=True)


# --------------------------------------------------------------------------------------------------- channels
def channels(project: str) -> dict[str, dict]:
    return {c["displayName"]: c for c in list_all(f"{MON}/projects/{project}/notificationChannels", "notificationChannels")}


def ensure_channel(project: str, name: str, kind: str, labels: dict) -> dict:
    have = channels(project).get(name)
    body = {"type": kind, "displayName": name, "labels": labels, "enabled": True}
    if have is None:
        ch = call("POST", f"{MON}/projects/{project}/notificationChannels", body)
        say(f"channel {name}: created")
    elif have.get("labels") != labels:
        ch = call("PATCH", f"{MON}/{have['name']}", body, {"updateMask": "labels,enabled"})
        say(f"channel {name}: updated")
    else:
        ch = have
        say(f"channel {name}: exists")
    if kind == "sms" and ch.get("verificationStatus") != "VERIFIED":
        call("POST", f"{MON}/{ch['name']}:sendVerificationCode", {})
        say(f"channel {name}: verification code sent by SMS; run `stedio-gcp alerts-verify CODE` with it")
    return ch


# --------------------------------------------------------------------------------------------------- uptime checks
def uptime_specs(project: str) -> list[dict]:
    def check(name: str, host: str, path: str, codes: list[dict], content: str | None = None) -> dict:
        spec = {
            "displayName": f"{PREFIX} uptime: {name}",
            "monitoredResource": {"type": "uptime_url", "labels": {"project_id": project, "host": host}},
            "httpCheck": {
                "path": path,
                "port": 443,
                "useSsl": True,
                "validateSsl": True,
                "requestMethod": "GET",
                "acceptedResponseStatusCodes": codes,
            },
            "period": "60s",
            "timeout": "10s",
            "selectedRegions": REGIONS,
        }
        if content:
            spec["contentMatchers"] = [{"content": content, "matcher": "CONTAINS_STRING"}]
        return spec

    ok = [{"statusClass": "STATUS_CLASS_2XX"}]
    return [
        # /health also runs `select 1`, so it fails (503) when the database is down.
        check("API", "api.stedio.io", "/health", ok, '"ok"'),
        # Uptime checks do not follow redirects: "/" answers 307 to "/en" (site) and "/app" (app host).
        check("website", "stedio.io", "/en", ok),
        check("app.stedio.io", "app.stedio.io", "/app", ok),
        # Without Meta's verify token the webhook answers 403 "forbidden": that answer proves the route is up.
        check("WhatsApp webhook", "api.stedio.io", "/whatsapp/webhook", [{"statusValue": 403}]),
    ]


def ensure_uptime(project: str) -> dict[str, str]:
    have = {u["displayName"]: u for u in list_all(f"{MON}/projects/{project}/uptimeCheckConfigs", "uptimeCheckConfigs")}
    ids: dict[str, str] = {}
    for spec in uptime_specs(project):
        name = spec["displayName"]
        if name in have:
            u = call(
                "PATCH",
                f"{MON}/{have[name]['name']}",
                spec,
                {"updateMask": "display_name,http_check,timeout,content_matchers,selected_regions,period"},
            )
            say(f"uptime check {name}: updated")
        else:
            u = call("POST", f"{MON}/projects/{project}/uptimeCheckConfigs", spec)
            say(f"uptime check {name}: created")
        ids[name] = u["name"].rsplit("/", 1)[1]
    return ids


# --------------------------------------------------------------------------------------------------- log metrics
def run_resources() -> str:
    return "(" + " OR ".join(f'resource.type="{t}"' for t in RUN_SERVICES) + ")"


def log_metric_specs(project: str) -> list[dict]:
    system = f'logName="projects/{project}/logs/run.googleapis.com%2Fvarlog%2Fsystem"'
    return [
        {
            "name": "stedio_error_lines",
            "description": "Error lines from our Cloud Run services, worker and jobs (counted, never copied).",
            # Real errors only (security scan F4/F9, 19 Dec 2026): structured severity, uvicorn's "ERROR:" prefix, our
            # loggers' own line format (main._logging: "<time> ERROR steady..."), anchored at the start, and tracebacks.
            # Not free text that merely contains " ERROR ": a client could write that into an access line. The alert
            # relay's own lines are left out: anyone can post to it, and its lines are not the API's errors.
            "filter": f"{run_resources()} AND NOT {system} AND NOT resource.labels.service_name=\"{RELAY_SERVICE}\" AND "
            '(severity>=ERROR OR textPayload=~"^(ERROR|CRITICAL):" '
            r'OR textPayload=~"^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2},\\d{3} (ERROR|CRITICAL) steady" '
            'OR textPayload=~"^Traceback \\(most recent call last\\)")',
        },
        {
            "name": "stedio_meal_photo_failed",
            "description": "Meal photo analyses that failed (app and WhatsApp).",
            "filter": f'{run_resources()} AND (textPayload:"meal photo analysis failed" '
            'OR textPayload:"whatsapp meal photo: analysis failed")',
        },
        {
            "name": "stedio_container_crash",
            "description": "Cloud Run system errors: a container exited, ran out of memory or failed its start probe.",
            "filter": f'(resource.type="cloud_run_revision" OR resource.type="cloud_run_worker_pool") AND {system} '
            # A deploy or scale-in stops old instances with SIGTERM (signal 15): that is not a crash.
            'AND severity>=ERROR AND NOT textPayload:"signal 15" AND NOT textPayload:"SIGTERM"',

        },
        {
            "name": "stedio_worker_heartbeat",
            "description": "The worker's cost line, written every 10 minutes while it runs passes.",
            "filter": 'resource.type="cloud_run_worker_pool" AND textPayload:"worker cost over"',
        },
    ]


def ensure_log_metrics(project: str) -> None:
    have = {m["name"] for m in list_all(f"{LOG}/projects/{project}/metrics", "metrics")}
    for spec in log_metric_specs(project):
        body = {**spec, "metricDescriptor": {"metricKind": "DELTA", "valueType": "INT64", "unit": "1"}}
        if spec["name"] in have:
            call("PUT", f"{LOG}/projects/{project}/metrics/{spec['name']}", body)
            say(f"log metric {spec['name']}: updated")
        else:
            call("POST", f"{LOG}/projects/{project}/metrics", body)
            say(f"log metric {spec['name']}: created")


# --------------------------------------------------------------------------------------------------- policies
def threshold(name: str, filt: str, value: float, period_s: int, duration_s: int, aligner: str, reducer: str,
              comparison: str = "COMPARISON_GT", group_by: list[str] | None = None) -> dict:
    agg = {"alignmentPeriod": f"{period_s}s", "perSeriesAligner": aligner, "crossSeriesReducer": reducer}
    if group_by:
        agg["groupByFields"] = group_by
    return {
        "displayName": name,
        "conditionThreshold": {
            "filter": filt,
            "aggregations": [agg],
            "comparison": comparison,
            "thresholdValue": value,
            "duration": f"{duration_s}s",
            "trigger": {"count": 1},
        },
    }


def absent(name: str, filt: str, duration_s: int) -> dict:
    return {
        "displayName": name,
        "conditionAbsent": {
            "filter": filt,
            "aggregations": [{"alignmentPeriod": "600s", "perSeriesAligner": "ALIGN_SUM", "crossSeriesReducer": "REDUCE_SUM"}],
            "duration": f"{duration_s}s",
            "trigger": {"count": 1},
        },
    }


def log_metric(name: str, resource: str) -> str:
    # Monitoring needs a resource type in every filter; a log metric carries the resource of the counted entry.
    return f'metric.type="logging.googleapis.com/user/{name}" AND resource.type="{resource}"'


SHORT = {"cloud_run_revision": "services", "cloud_run_worker_pool": "worker", "cloud_run_job": "jobs"}


def per_resource(name: str, metric: str, resources: tuple[str, ...], value: float, period_s: int) -> list[dict]:
    """One condition per resource type (OR-ed in the policy): the threshold applies to each type on its own."""
    return [threshold(f"{name} ({SHORT[r]})", log_metric(metric, r), value, period_s, 0, "ALIGN_SUM", "REDUCE_SUM")
            for r in resources]


RUN_SERVING = ("cloud_run_revision", "cloud_run_worker_pool")


def doc(text: str) -> dict:
    # Shown in the e-mail and (cut short) in the SMS. Service names and counts only.
    return {"content": text, "mimeType": "text/markdown", "subject": None}


def policy_specs(project: str, up: dict[str, str], sms: list[str], mail: list[str],
                 fix: list[str] | None = None) -> list[dict]:
    fix = fix or []  # the auto-fix webhook goes on the API's code-error policies only
    def policy(name: str, cond: dict | list[dict], channels_: list[str], severity: str, text: str,
               auto_close_s: int = 1800) -> dict:
        d = doc(text)
        d["subject"] = name
        return {
            "displayName": name,
            "combiner": "OR",
            "conditions": cond if isinstance(cond, list) else [cond],
            "notificationChannels": channels_,
            "severity": severity,
            "documentation": d,
            "alertStrategy": {"autoClose": f"{auto_close_s}s"},
            "enabled": True,
        }

    outage = sms + mail  # crashes and outages: SMS, with an e-mail copy
    out: list[dict] = []
    for label in ("API", "website", "app.stedio.io", "WhatsApp webhook"):
        cid = up[f"{PREFIX} uptime: {label}"]
        filt = (
            'metric.type="monitoring.googleapis.com/uptime_check/check_passed" AND resource.type="uptime_url" '
            f'AND metric.label.check_id="{cid}"'
        )
        cond = threshold(f"{label} fails from 2+ locations", filt, 1, 60, 120, "ALIGN_NEXT_OLDER", "REDUCE_COUNT_FALSE",
                         group_by=["resource.label.host"])
        out.append(policy(f"{PREFIX} DOWN: {label}", cond, outage, "CRITICAL",
                          f"{label} has not answered from two or more probe locations for 2 minutes. "
                          "Runbook: deploy/gcp/README.md#alerts"))
    out.append(policy(
        f"{PREFIX} DOWN: worker stopped",
        absent("no worker cost line", log_metric("stedio_worker_heartbeat", "cloud_run_worker_pool"), WORKER_SILENT_S),
        outage, "CRITICAL",
        f"The worker wrote no cost line for {WORKER_SILENT_S // 60} minutes: syncs, glucose alerts and check-ins are "
        "not running. Check `stedio-gcp status` and the stedio-worker logs.",
    ))
    out.append(policy(
        f"{PREFIX} DOWN: database",
        threshold("Cloud SQL not up", 'metric.type="cloudsql.googleapis.com/database/up" AND resource.type="cloudsql_database"',
                  1, 60, 120, "ALIGN_MIN", "REDUCE_MIN", "COMPARISON_LT"),
        outage, "CRITICAL", "Cloud SQL stedio-db reports down for 2 minutes.",
    ))
    out.append(policy(
        f"{PREFIX} DOWN: crash loop",
        per_resource(f"{CRASHES_FOR_LOOP}+ container crashes in 10 min", "stedio_container_crash", RUN_SERVING,
                     CRASHES_FOR_LOOP - 1, 600),
        outage, "CRITICAL",
        f"{CRASHES_FOR_LOOP} or more Cloud Run container crashes (exit, out of memory or failed start) in 10 minutes.",
    ))
    # ---- errors: e-mail only
    for svc, label in (("stedio-api", "API"), ("stedio-web", "website")):
        filt = (
            'metric.type="run.googleapis.com/request_count" AND resource.type="cloud_run_revision" '
            f'AND resource.label.service_name="{svc}" AND metric.label.response_code_class="5xx"'
        )
        out.append(policy(
            f"{PREFIX} errors: 5xx on {label}",
            threshold(f"over {FIVEXX_PER_5MIN} 5xx in 5 min", filt, FIVEXX_PER_5MIN, 300, 0, "ALIGN_SUM", "REDUCE_SUM"),
            mail + (fix if svc == "stedio-api" else []), "ERROR",
            f"More than {FIVEXX_PER_5MIN} server errors (5xx) on {svc} in 5 minutes.",
        ))
    out.append(policy(
        f"{PREFIX} errors: error lines in logs",
        per_resource(f"over {ERROR_LINES_PER_10MIN} error lines in 10 min", "stedio_error_lines", RUN_SERVICES,
                     ERROR_LINES_PER_10MIN, 600),
        mail + fix, "ERROR",
        f"More than {ERROR_LINES_PER_10MIN} ERROR/CRITICAL or traceback lines in 10 minutes across the API, worker and "
        "jobs. Logs Explorer: log metric stedio_error_lines.",
    ))
    out.append(policy(
        f"{PREFIX} errors: meal photo analysis failing",
        per_resource(f"{MEAL_FAILS_PER_30MIN}+ failures in 30 min", "stedio_meal_photo_failed", RUN_SERVING,
                     MEAL_FAILS_PER_30MIN - 1, 1800),
        mail + fix, "ERROR", f"{MEAL_FAILS_PER_30MIN} or more meal photo analyses failed in 30 minutes (app or WhatsApp).",
    ))
    out.append(policy(
        f"{PREFIX} errors: container crashed",
        per_resource("a container crashed", "stedio_container_crash", RUN_SERVING, 0, 300),
        mail, "ERROR", "A Cloud Run container exited, ran out of memory or failed its start probe.",
    ))
    out.append(policy(
        f"{PREFIX} errors: job failed",
        threshold("a Cloud Run job execution failed",
                  'metric.type="run.googleapis.com/job/completed_execution_count" AND resource.type="cloud_run_job" '
                  'AND metric.label.result="failed"', 0, 300, 0, "ALIGN_SUM", "REDUCE_SUM",
                  group_by=["resource.label.job_name"]),
        mail, "ERROR", "A Cloud Run job execution failed (stedio-migrate or stedio-trainer).",
    ))
    out.append(policy(
        f"{PREFIX} warning: database disk over 85%",
        threshold("disk over 85% for 10 min",
                  'metric.type="cloudsql.googleapis.com/database/disk/utilization" AND resource.type="cloudsql_database"',
                  0.85, 300, 600, "ALIGN_MEAN", "REDUCE_MAX"),
        mail, "WARNING", "Cloud SQL stedio-db disk is over 85% full.",
    ))
    out.append(policy(
        f"{PREFIX} warning: database CPU over 90%",
        threshold("CPU over 90% for 15 min",
                  'metric.type="cloudsql.googleapis.com/database/cpu/utilization" AND resource.type="cloudsql_database"',
                  0.9, 300, 900, "ALIGN_MEAN", "REDUCE_MAX"),
        mail, "WARNING", "Cloud SQL stedio-db CPU has been over 90% for 15 minutes.",
    ))
    return out


def ensure_policies(project: str, specs: list[dict], managed: set[str] | None = None) -> None:
    """Upsert. Channels on an existing policy that this script doesn't manage stay on it: the Google Cloud app's
    channel (type cloud_console_mobile) is hidden from notificationChannels.list, so it is attached once by hand
    (or by `phone-channel ID`) and must survive every run."""
    have = {p["displayName"]: p for p in list_all(f"{MON}/projects/{project}/alertPolicies", "alertPolicies")}
    managed = managed or set()
    for spec in specs:
        name = spec["displayName"]
        if name in have:
            keep = [c for c in have[name].get("notificationChannels", []) if c not in managed]
            spec = {**spec, "notificationChannels": list(dict.fromkeys(spec["notificationChannels"] + keep))}
            call("PATCH", f"{MON}/{have[name]['name']}", spec)  # no mask: the whole policy is replaced
            say(f"policy {name}: updated")
        else:
            call("POST", f"{MON}/projects/{project}/alertPolicies", spec)
            say(f"policy {name}: created")


# --------------------------------------------------------------------------------------------------- commands
def arg(args: list[str], flag: str) -> str | None:
    return args[args.index(flag) + 1] if flag in args and args.index(flag) + 1 < len(args) else None


def cmd_apply(project: str, args: list[str]) -> None:
    email = arg(args, "--email") or EMAIL_DEFAULT
    phone = arg(args, "--phone")
    have = channels(project)
    if TWILIO_CHANNEL in have:
        sms_ch = have[TWILIO_CHANNEL]
        say(f"channel {TWILIO_CHANNEL}: exists (outage SMS go through Twilio)")
    elif phone:
        if not phone.startswith("+") or not phone[1:].isdigit():
            sys.exit("stedio-alerts: --phone must be in international form, e.g. +9725XXXXXXXX")
        sms_ch = ensure_channel(project, SMS_CHANNEL, "sms", {"number": phone})
    elif SMS_CHANNEL in have:
        sms_ch = have[SMS_CHANNEL]
        say(f"channel {SMS_CHANNEL}: exists ({sms_ch.get('verificationStatus', 'UNVERIFIED')}; used only once verified)")
    else:
        sms_ch = {"name": "", "type": "sms"}  # no SMS channel: phone alerts come from the Google Cloud app
    mail_ch = ensure_channel(project, EMAIL_CHANNEL, "email", {"email_address": email})
    ensure_log_metrics(project)
    up = ensure_uptime(project)
    fix = [have[FIX_CHANNEL]["name"]] if FIX_CHANNEL in have else []
    # Guy 14 Dec 2026: crashes reach his phone as Google Cloud app pushes (free). The app makes its own channel when he
    # signs in to it; every such channel gets the outage policies. An unverified Google SMS channel is left out.
    phone = [c["name"] for c in have.values() if "mobile" in c["type"]]
    if sms_ch["type"] != "sms" or sms_ch.get("verificationStatus") == "VERIFIED":
        phone.append(sms_ch["name"])
    for c in have.values():
        if "mobile" in c["type"]:
            say(f"channel {c['displayName']}: {c['type']} (gets the outage policies)")
    if not phone:
        say("phone: the Google Cloud app channel is hidden from the list API; existing attachments are kept "
            "(check with alerts-status)")
    managed = {c["name"] for n, c in have.items() if n in (SMS_CHANNEL, EMAIL_CHANNEL, TWILIO_CHANNEL, FIX_CHANNEL)}
    ensure_policies(project, policy_specs(project, up, phone, [mail_ch["name"]], fix), managed)


def cmd_webhook_channel(project: str, name: str) -> None:
    url = sys.stdin.read().strip()  # holds the relay token: read from stdin, never printed
    if not url.startswith("https://") or "token=" not in url:
        sys.exit("stedio-alerts: expected the relay URL with ?token= on stdin")
    have = channels(project).get(name)
    body = {"type": "webhook_tokenauth", "displayName": name, "labels": {"url": url}, "enabled": True}
    if have is None:
        call("POST", f"{MON}/projects/{project}/notificationChannels", body)
        say(f"channel {name}: created")
    else:
        call("PATCH", f"{MON}/{have['name']}", body, {"updateMask": "labels,enabled"})
        say(f"channel {name}: updated")


def cmd_verify(project: str, code: str) -> None:
    ch = channels(project).get(SMS_CHANNEL) or sys.exit("stedio-alerts: no SMS channel yet (run apply --phone)")
    code = code.strip().removeprefix("G-")
    res = call("POST", f"{MON}/{ch['name']}:verify", {"code": f"G-{code}"})
    say(f"channel {SMS_CHANNEL}: {res.get('verificationStatus', 'unknown')}")


def cmd_resend(project: str) -> None:
    ch = channels(project).get(SMS_CHANNEL) or sys.exit("stedio-alerts: no SMS channel yet (run apply --phone)")
    call("POST", f"{MON}/{ch['name']}:sendVerificationCode", {})
    say("verification code sent again")


def cmd_test(project: str, wait_s: int) -> None:
    have = channels(project)
    chans = [c["name"] for c in have.values() if "mobile" in c["type"]]
    # The app channel is hidden from the list API: take whatever the outage policies already send to.
    for p in list_all(f"{MON}/projects/{project}/alertPolicies", "alertPolicies"):
        if p["displayName"] == f"{PREFIX} DOWN: API":
            chans += [c for c in p.get("notificationChannels", []) if c != have.get(SMS_CHANNEL, {}).get("name")]
    chans += [have[n]["name"] for n in (TWILIO_CHANNEL, EMAIL_CHANNEL) if n in have]
    if SMS_CHANNEL in have and have[SMS_CHANNEL].get("verificationStatus") == "VERIFIED":
        chans.append(have[SMS_CHANNEL]["name"])
    if not chans:
        sys.exit("stedio-alerts: no channels yet (run apply)")
    name = f"{PREFIX} TEST alert (safe to ignore)"
    spec = {
        "displayName": name,
        "combiner": "OR",
        # Always true while Cloud SQL reports at all: opens one incident within a few minutes.
        "conditions": [threshold("test condition, always true",
                                 'metric.type="cloudsql.googleapis.com/database/up" AND resource.type="cloudsql_database"',
                                 -1, 60, 0, "ALIGN_MAX", "REDUCE_MAX")],
        "notificationChannels": list(dict.fromkeys(chans)),
        "severity": "WARNING",
        "documentation": {"content": "Test of the Stedio alert channels (PM-913). Nothing is wrong.",
                          "mimeType": "text/markdown", "subject": name},
        "alertStrategy": {"autoClose": "1800s"},
        "enabled": True,
    }
    p = call("POST", f"{MON}/projects/{project}/alertPolicies", spec)
    say(f"test policy created; waiting {wait_s} s for the incident to fire")
    time.sleep(wait_s)
    call("DELETE", f"{MON}/{p['name']}")
    say("test policy deleted (its incident closes by itself)")


def cmd_status(project: str) -> None:
    for c in channels(project).values():
        if c["displayName"].startswith(PREFIX):
            print(f"channel  {c['displayName']}: {c['type']} {c.get('verificationStatus', '-')} enabled={c.get('enabled')}")
        elif "mobile" in c["type"]:
            print(f"channel  (Google Cloud app) {c['displayName']}: {c['type']} enabled={c.get('enabled')}")
    for u in list_all(f"{MON}/projects/{project}/uptimeCheckConfigs", "uptimeCheckConfigs"):
        if u["displayName"].startswith(PREFIX):
            print(f"uptime   {u['displayName']}")
    for p in list_all(f"{MON}/projects/{project}/alertPolicies", "alertPolicies"):
        if p["displayName"].startswith(PREFIX):
            print(f"policy   {p['displayName']}: enabled={p.get('enabled')} channels={len(p.get('notificationChannels', []))}")


def count_logs(project: str, filt: str, hours: int = 24) -> int:
    since = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - hours * 3600))
    n, page = 0, None
    while True:
        body = {"resourceNames": [f"projects/{project}"], "filter": f'{filt} AND timestamp>="{since}"', "pageSize": 1000}
        if page:
            body["pageToken"] = page
        res = call("POST", f"{LOG}/entries:list", body)
        n += len(res.get("entries", []))
        page = res.get("nextPageToken")
        if not page or n >= 20000:
            return n


def cmd_calibrate(project: str) -> None:
    for spec in log_metric_specs(project):
        print(f"{spec['name']}: {count_logs(project, spec['filter'])} lines in the last 24 h")


def main() -> None:
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    project, cmd, rest = sys.argv[1], sys.argv[2], sys.argv[3:]
    if cmd == "apply":
        cmd_apply(project, rest)
    elif cmd == "verify" and rest:
        cmd_verify(project, rest[0])
    elif cmd == "autofix-channel":
        cmd_webhook_channel(project, FIX_CHANNEL)
    elif cmd == "twilio-channel":
        cmd_webhook_channel(project, TWILIO_CHANNEL)
    elif cmd == "resend":
        cmd_resend(project)
    elif cmd == "test":
        cmd_test(project, int(rest[0]) if rest else 300)
    elif cmd == "calibrate":
        cmd_calibrate(project)
    elif cmd == "status":
        cmd_status(project)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
