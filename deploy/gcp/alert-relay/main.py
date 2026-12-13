"""
Alert relay (PM-918, Guy 13 Dec 2026): when a Cloud Monitoring error incident opens (5xx on the API, error lines, meal
photo failures), start the "prod error fix" GitHub Action in fisha/diabetic-api, where Claude reads the scrubbed error
lines, looks for the cause and opens a draft PR with a fix and a test. Nothing is deployed automatically.

Cloud Monitoring posts its webhook (webhook_tokenauth) to POST /?token=<STEDIO_RELAY_TOKEN>. Only the policy name, the
incident id and its start time are passed on: no log line, user or health value goes through here.

Env (Secret Manager): STEDIO_RELAY_TOKEN, STEDIO_GITHUB_DISPATCH_TOKEN (fine-grained PAT, fisha/diabetic-api only,
Contents: read and write, which repository_dispatch needs). Standard library only.
"""

from __future__ import annotations

import hmac
import json
import logging
import os
import time
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

REPO = os.environ.get("STEDIO_FIX_REPO", "fisha/diabetic-api")
EVENT = "prod-error"
MIN_GAP_S = int(os.environ.get("STEDIO_FIX_MIN_GAP_S", "1800"))  # at most one run per policy every 30 minutes
log = logging.getLogger("alert-relay")
_last: dict[str, float] = {}


def dispatch(policy: str, incident: str, started: int) -> int:
    body = json.dumps({"event_type": EVENT, "client_payload": {"policy": policy, "incident": incident, "started": started}})
    req = urllib.request.Request(f"https://api.github.com/repos/{REPO}/dispatches", data=body.encode(), method="POST")
    req.add_header("Authorization", f"Bearer {os.environ['STEDIO_GITHUB_DISPATCH_TOKEN']}")
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("X-GitHub-Api-Version", "2022-11-28")
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.status


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_args) -> None:  # no request lines (the URL holds the token)
        pass

    def _end(self, code: int) -> None:
        self.send_response(code)
        self.end_headers()

    def do_GET(self) -> None:
        self._end(404)

    def do_POST(self) -> None:
        want = os.environ.get("STEDIO_RELAY_TOKEN", "")
        got = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get("token", [""])[0]
        if not want or not hmac.compare_digest(got, want):
            return self._end(403)
        try:
            size = min(int(self.headers.get("Content-Length", "0")), 256_000)
            inc = json.loads(self.rfile.read(size) or b"{}").get("incident", {})
        except ValueError:
            return self._end(400)
        policy = str(inc.get("policy_name", ""))[:120]
        if inc.get("state") != "open" or not policy.startswith("Stedio errors:"):
            return self._end(204)  # closed incidents, tests and outage policies start nothing
        now = time.time()
        if now - _last.get(policy, 0) < MIN_GAP_S:
            log.warning("relay: skipped, recent run for the same policy")
            return self._end(204)
        _last[policy] = now
        try:
            status = dispatch(policy, str(inc.get("incident_id", ""))[:80], int(inc.get("started_at") or now))
        except Exception as exc:  # report the kind only
            log.warning("relay: dispatch failed: %s", type(exc).__name__)
            return self._end(502)
        log.warning("relay: fix run started for %s (%s)", policy, status)
        self._end(202)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    ThreadingHTTPServer(("", int(os.environ.get("PORT", "8080"))), Handler).serve_forever()
