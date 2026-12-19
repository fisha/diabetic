"""
Alert relay (security scan F4, 19 Dec 2026): a non-ASCII token is refused with 403 and nothing writes a traceback to
stderr, because a traceback line counts toward the "error lines in logs" alert. Standard library only:

    python3 -m unittest deploy/gcp/alert-relay/test_main.py

Not copied into the image (the Dockerfile copies main.py only).
"""

from __future__ import annotations

import contextlib
import importlib.util
import io
import os
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest import mock

_spec = importlib.util.spec_from_file_location("relay_main", Path(__file__).with_name("main.py"))
relay = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(relay)


class RelayTest(unittest.TestCase):
    def setUp(self) -> None:
        self.env = mock.patch.dict(os.environ, {"STEDIO_RELAY_TOKEN": "right-token"})
        self.env.start()
        self.server = relay.Server(("127.0.0.1", 0), relay.Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{self.server.server_address[1]}"

    def tearDown(self) -> None:
        self.server.shutdown()
        self.server.server_close()
        self.env.stop()

    def post(self, query: str, body: bytes = b"{}") -> int:
        req = urllib.request.Request(f"{self.base}/?{query}", data=body, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=5) as r:
                return r.status
        except urllib.error.HTTPError as e:
            return e.code

    def test_non_ascii_token_is_refused_without_a_traceback(self) -> None:
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            for token in ("%C3%A9", "%FF", "right-token%C3%A9"):
                self.assertEqual(self.post(f"token={token}"), 403)
        self.assertNotIn("Traceback", err.getvalue())

    def test_wrong_and_right_token(self) -> None:
        self.assertEqual(self.post("token=wrong"), 403)
        # Right token, closed incident: accepted, nothing started.
        self.assertEqual(self.post("token=right-token", b'{"incident": {"state": "closed"}}'), 204)

    def test_unexpected_failure_logs_the_kind_only(self) -> None:
        err = io.StringIO()
        with contextlib.redirect_stderr(err), mock.patch.object(relay.Handler, "_post", side_effect=RuntimeError("boom")):
            with self.assertLogs("alert-relay", level="WARNING") as logs:
                self.assertEqual(self.post("token=right-token"), 500)
        self.assertNotIn("Traceback", err.getvalue())
        self.assertEqual(logs.output, ["WARNING:alert-relay:relay: request failed: RuntimeError"])


if __name__ == "__main__":
    unittest.main()
