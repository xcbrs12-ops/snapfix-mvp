"""FastAPI TestClient tests for manual RAG indexing and 30-day tester codes.

Run from the repository root:
    python3 -m unittest discover -s backend/tests -v
or directly:
    python3 backend/tests/test_features.py
"""
import asyncio
import json
import os
import sys
import unittest
from datetime import timedelta
from unittest.mock import AsyncMock, patch

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402
import main as snapfix_main  # noqa: E402

ENV_KEYS = [
    "SUPABASE_URL",
    "SUPABASE_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "ADMIN_API_KEY",
    "GEMINI_API_KEY",
    "Gemini_key",
    "Geminai_key",
    "GEMINI_KEY",
    "TESTER_DAILY_LIMIT",
    "DIAGNOSE_DAILY_LIMIT",
]

NOZZLE_PAGE = (
    "Nozzle clog troubleshooting. Heat the hotend to 220C, remove the PTFE tube coupler, "
    "and clear the filament path with the 0.4mm needle. "
) * 25


def _make_pdf(pages):
    """Build a minimal text PDF (Helvetica) readable by pypdf."""

    def escape(text):
        return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    objects = []
    page_obj_nums = []
    next_num = 3
    page_entries = []
    for text in pages:
        page_num = next_num
        content_num = next_num + 1
        next_num += 2
        page_obj_nums.append(page_num)
        stream = f"BT /F1 12 Tf 72 720 Td ({escape(text)}) Tj ET".encode("latin-1")
        page_entries.append((page_num, content_num, stream))

    kids = " ".join(f"{n} 0 R" for n in page_obj_nums)
    objects.append((1, b"<< /Type /Catalog /Pages 2 0 R >>"))
    objects.append((2, f"<< /Type /Pages /Kids [{kids}] /Count {len(pages)} >>".encode("latin-1")))
    for page_num, content_num, stream in page_entries:
        page_dict = (
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            "/Resources << /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >> "
            f"/Contents {content_num} 0 R >>"
        ).encode("latin-1")
        objects.append((page_num, page_dict))
        content_obj = (
            b"<< /Length " + str(len(stream)).encode("ascii") + b" >>\nstream\n" + stream + b"\nendstream"
        )
        objects.append((content_num, content_obj))

    objects.sort(key=lambda item: item[0])
    out = bytearray(b"%PDF-1.4\n")
    offsets = {}
    for num, body in objects:
        offsets[num] = len(out)
        out += f"{num} 0 obj\n".encode("ascii") + body + b"\nendobj\n"
    xref_pos = len(out)
    count = max(num for num, _ in objects) + 1
    out += f"xref\n0 {count}\n".encode("ascii")
    out += b"0000000000 65535 f \n"
    for num in range(1, count):
        if num in offsets:
            out += f"{offsets[num]:010d} 00000 n \n".encode("ascii")
        else:
            out += b"0000000000 65535 f \n"
    out += f"trailer\n<< /Size {count} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    return bytes(out)


class BaseTest(unittest.TestCase):
    ADMIN_KEY = "test-admin-key"

    def setUp(self):
        self.client = TestClient(snapfix_main.app)
        self._saved_env = {key: os.environ.get(key) for key in ENV_KEYS}
        for key in ENV_KEYS:
            os.environ.pop(key, None)

    def tearDown(self):
        for key, value in self._saved_env.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value

    def _auth_admin(self):
        os.environ["ADMIN_API_KEY"] = self.ADMIN_KEY
        return {"X-Admin-Key": self.ADMIN_KEY}

    def _active_tester_headers(self, device_id="dev-tester"):
        code = self._issue_one()
        redeem = self.client.post("/api/codes/redeem", json={"code": code, "device_id": device_id})
        self.assertEqual(redeem.status_code, 200, redeem.text)
        return {"X-Device-Id": device_id}

    def _index_sample_manual(self):
        response = self.client.post(
            "/api/manuals/index",
            headers=self._auth_admin(),
            json={
                "equipment": "Bambu Lab X1 Carbon",
                "title": "X1C Service Manual",
                "pages": [
                    {
                        "page_number": 1,
                        "content": "Bambu Lab X1 Carbon service manual. Safety warnings and LOTO procedures.",
                    },
                    {"page_number": 12, "content": NOZZLE_PAGE.strip()},
                ],
            },
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def _issue_one(self, **overrides):
        headers = self._auth_admin()
        payload = {"count": 1, "duration_days": 30, "max_uses": 1, "prefix": "SNAP", "note": "test"}
        payload.update(overrides)
        response = self.client.post("/api/codes/issue", json=payload, headers=headers)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["codes"][0]


class ManualIndexSearchTests(BaseTest):
    def test_index_json_search_and_chunking(self):
        body = self._index_sample_manual()
        doc_id = body["document_id"]
        self.assertEqual(body["equipment"], "Bambu Lab X1 Carbon")
        self.assertEqual(body["title"], "X1C Service Manual")
        self.assertEqual(body["total_pages"], 2)
        self.assertEqual(body["storage"], "memory")
        # Page 12 is ~3000 chars, so it must be split into multiple ~1500-char chunks.
        self.assertGreaterEqual(body["chunks_indexed"], 3)

        admin = {"X-Admin-Key": self.ADMIN_KEY}
        search = self.client.get(
            "/api/manuals/search",
            params={"document_id": doc_id, "q": "nozzle clog", "limit": 5},
            headers=admin,
        )
        self.assertEqual(search.status_code, 200, search.text)
        search_body = search.json()
        self.assertEqual(search_body["count"], len(search_body["results"]))
        self.assertGreater(search_body["count"], 0)
        top = search_body["results"][0]
        self.assertEqual(top["page_number"], 12)
        self.assertIn("Nozzle clog troubleshooting", top["content"])
        self.assertGreater(top["score"], 0)
        self.assertEqual(search_body["storage"], "memory")

        # Limit is respected and non-matching queries return nothing.
        limited = self.client.get(
            "/api/manuals/search",
            params={"document_id": doc_id, "q": "nozzle", "limit": 1},
            headers=admin,
        )
        self.assertEqual(len(limited.json()["results"]), 1)
        none = self.client.get(
            "/api/manuals/search",
            params={"document_id": doc_id, "q": "zzzz-not-there"},
            headers=admin,
        )
        self.assertEqual(none.status_code, 200)
        self.assertEqual(none.json()["count"], 0)

        # Korean / partial keyword fallback (ILIKE-style substring search).
        ko = self.client.get(
            "/api/manuals/search", params={"document_id": doc_id, "q": "PTFE tube"}, headers=admin
        )
        self.assertEqual(ko.status_code, 200)
        self.assertGreater(ko.json()["count"], 0)

    def test_search_validation(self):
        body = self._index_sample_manual()
        admin = {"X-Admin-Key": self.ADMIN_KEY}
        empty_q = self.client.get(
            "/api/manuals/search", params={"document_id": body["document_id"], "q": "  "}, headers=admin
        )
        self.assertEqual(empty_q.status_code, 400)
        missing_doc = self.client.get(
            "/api/manuals/search",
            params={"document_id": "00000000-0000-0000-0000-000000000000", "q": "nozzle"},
            headers=admin,
        )
        self.assertEqual(missing_doc.status_code, 404)
        bad_uuid = self.client.get(
            "/api/manuals/search", params={"document_id": "not-a-uuid", "q": "nozzle"}, headers=admin
        )
        self.assertEqual(bad_uuid.status_code, 404)

    def test_index_validation(self):
        admin = self._auth_admin()
        no_pages = self.client.post(
            "/api/manuals/index", json={"equipment": "X", "title": "T", "pages": []}, headers=admin
        )
        self.assertEqual(no_pages.status_code, 400)
        no_equipment = self.client.post(
            "/api/manuals/index",
            json={"title": "T", "pages": [{"page_number": 1, "content": "text"}]},
            headers=admin,
        )
        self.assertEqual(no_equipment.status_code, 400)
        blank = self.client.post(
            "/api/manuals/index",
            json={"equipment": "X", "title": "T", "pages": [{"page_number": 1, "content": "   "}]},
            headers=admin,
        )
        self.assertEqual(blank.status_code, 400)

    def test_index_pdf_upload(self):
        pdf_bytes = _make_pdf(
            [
                "First page about safety interlocks and LOTO.",
                "Second page: nozzle clog troubleshooting at 220C.",
            ]
        )
        admin = self._auth_admin()
        response = self.client.post(
            "/api/manuals/index",
            data={"equipment": "Ultimaker S5", "title": "S5 Service Manual"},
            files={"file": ("s5_manual.pdf", pdf_bytes, "application/pdf")},
            headers=admin,
        )
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertEqual(body["total_pages"], 2)
        self.assertEqual(body["chunks_indexed"], 2)
        self.assertEqual(body["storage"], "memory")

        search = self.client.get(
            "/api/manuals/search",
            params={"document_id": body["document_id"], "q": "nozzle clog"},
            headers=admin,
        )
        self.assertEqual(search.status_code, 200, search.text)
        results = search.json()["results"]
        self.assertTrue(results)
        self.assertEqual(results[0]["page_number"], 2)

        not_pdf = self.client.post(
            "/api/manuals/index",
            data={"equipment": "X", "title": "T"},
            files={"file": ("notes.txt", b"plain text", "text/plain")},
            headers=admin,
        )
        self.assertEqual(not_pdf.status_code, 400)

    def test_split_into_chunks_respects_limit(self):
        text = " ".join(f"Sentence number {i} about nozzle maintenance." for i in range(200))
        chunks = snapfix_main._split_into_chunks(text, 1500)
        self.assertGreater(len(chunks), 1)
        for chunk in chunks:
            self.assertLessEqual(len(chunk), 1500)
        self.assertEqual(" ".join(chunks).split(), text.split())

    def test_supabase_headers_support_sb_secret_keys(self):
        secret_headers = snapfix_main._supabase_headers("sb_secret_abc123", "return=representation")
        self.assertEqual(secret_headers["apikey"], "sb_secret_abc123")
        self.assertNotIn("Authorization", secret_headers)
        self.assertEqual(secret_headers["Content-Type"], "application/json")
        self.assertEqual(secret_headers["Prefer"], "return=representation")

        jwt_headers = snapfix_main._supabase_headers("eyJhbGciOiJIUzI1NiJ9.payload.sig")
        self.assertEqual(jwt_headers["apikey"], "eyJhbGciOiJIUzI1NiJ9.payload.sig")
        self.assertEqual(jwt_headers["Authorization"], "Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig")
        self.assertNotIn("Prefer", jwt_headers)


class TesterCodeTests(BaseTest):
    def test_issue_requires_configured_admin_key(self):
        unconfigured = self.client.post("/api/codes/issue", json={})
        self.assertEqual(unconfigured.status_code, 503)
        self.assertIn("ADMIN_API_KEY", unconfigured.json()["detail"])

        os.environ["ADMIN_API_KEY"] = "super-secret"
        no_header = self.client.post("/api/codes/issue", json={})
        self.assertEqual(no_header.status_code, 401)
        wrong = self.client.post("/api/codes/issue", json={}, headers={"X-Admin-Key": "wrong"})
        self.assertEqual(wrong.status_code, 401)

        ok = self.client.post(
            "/api/codes/issue",
            json={"count": 3, "prefix": "tester!"},
            headers={"X-Admin-Key": "super-secret"},
        )
        self.assertEqual(ok.status_code, 200, ok.text)
        body = ok.json()
        self.assertEqual(body["count"], 3)
        self.assertEqual(len(set(body["codes"])), 3)
        for code in body["codes"]:
            self.assertRegex(code, r"^TESTER-[A-Z0-9]{4}-[A-Z0-9]{4}$")
        self.assertEqual(body["storage"], "memory")

        invalid_count = self.client.post(
            "/api/codes/issue", json={"count": 0}, headers={"X-Admin-Key": "super-secret"}
        )
        self.assertEqual(invalid_count.status_code, 422)

    def test_issue_and_redeem_flow(self):
        code = self._issue_one()
        self.assertRegex(code, r"^SNAP-[A-Z0-9]{4}-[A-Z0-9]{4}$")

        redeem = self.client.post(
            "/api/codes/redeem",
            json={"code": code.lower(), "device_id": "dev-A", "email": "a@example.com"},
        )
        self.assertEqual(redeem.status_code, 200, redeem.text)
        body = redeem.json()
        self.assertTrue(body["valid"])
        self.assertEqual(body["plan"], "tester_30d")
        self.assertEqual(body["code"], code)
        self.assertEqual(body["device_id"], "dev-A")
        self.assertEqual(body["days_remaining"], 30)
        self.assertEqual(body["storage"], "memory")
        first_expires = body["expires_at"]

        # Same device redeeming again returns the existing active redemption (no extra uses).
        again = self.client.post("/api/codes/redeem", json={"code": code, "device_id": "dev-A"})
        self.assertEqual(again.status_code, 200)
        self.assertEqual(again.json()["expires_at"], first_expires)
        self.assertEqual(snapfix_main._memory_tester_codes[code]["used_count"], 1)

        # A different device cannot reuse a single-use code.
        other = self.client.post("/api/codes/redeem", json={"code": code, "device_id": "dev-B"})
        self.assertEqual(other.status_code, 409)

        # Unknown code.
        missing = self.client.post("/api/codes/redeem", json={"code": "SNAP-ZZZZ-ZZZZ", "device_id": "dev-A"})
        self.assertEqual(missing.status_code, 404)

        status = self.client.get("/api/codes/status", params={"device_id": "dev-A"})
        self.assertEqual(status.status_code, 200)
        status_body = status.json()
        self.assertTrue(status_body["active"])
        self.assertEqual(status_body["plan"], "tester_30d")
        self.assertEqual(status_body["days_remaining"], 30)

        none = self.client.get("/api/codes/status", params={"device_id": "dev-unknown"})
        self.assertEqual(none.status_code, 200)
        none_body = none.json()
        self.assertFalse(none_body["active"])
        self.assertEqual(none_body["days_remaining"], 0)
        self.assertIsNone(none_body["plan"])
        self.assertIsNone(none_body["expires_at"])

    def test_max_uses_and_expiry(self):
        code = self._issue_one(max_uses=2)
        self.assertEqual(self.client.post("/api/codes/redeem", json={"code": code, "device_id": "m-1"}).status_code, 200)
        self.assertEqual(self.client.post("/api/codes/redeem", json={"code": code, "device_id": "m-2"}).status_code, 200)
        self.assertEqual(self.client.post("/api/codes/redeem", json={"code": code, "device_id": "m-3"}).status_code, 409)

        # Code-level expiry -> 410 Gone.
        code2 = self._issue_one()
        snapfix_main._memory_tester_codes[code2]["expires_at"] = (
            snapfix_main._now_utc() - timedelta(days=1)
        ).isoformat()
        self.assertEqual(self.client.post("/api/codes/redeem", json={"code": code2, "device_id": "e-1"}).status_code, 410)

        # Expired redemption -> status inactive; re-redeem by same device rejected.
        code3 = self._issue_one()
        self.assertEqual(self.client.post("/api/codes/redeem", json={"code": code3, "device_id": "x-1"}).status_code, 200)
        for redemption in snapfix_main._memory_tester_redemptions:
            if redemption["device_id"] == "x-1":
                redemption["expires_at"] = (
                    snapfix_main._now_utc() - timedelta(seconds=5)
                ).isoformat()
        status = self.client.get("/api/codes/status", params={"device_id": "x-1"}).json()
        self.assertFalse(status["active"])
        self.assertEqual(status["days_remaining"], 0)
        self.assertEqual(self.client.post("/api/codes/redeem", json={"code": code3, "device_id": "x-1"}).status_code, 409)

    def test_redeem_and_status_validation(self):
        blank_device = self.client.post("/api/codes/redeem", json={"code": "SNAP-AAAA-AAAA", "device_id": "  "})
        self.assertEqual(blank_device.status_code, 400)
        missing_param = self.client.get("/api/codes/status")
        self.assertEqual(missing_param.status_code, 422)


class ManualEndpointAuthTests(BaseTest):
    def test_index_requires_admin_key_only(self):
        payload = {
            "equipment": "X",
            "title": "T",
            "pages": [{"page_number": 1, "content": "sample manual text"}],
        }
        # ADMIN_API_KEY unset -> 503, matching /api/codes/issue.
        unconfigured = self.client.post("/api/manuals/index", json=payload)
        self.assertEqual(unconfigured.status_code, 503)

        os.environ["ADMIN_API_KEY"] = self.ADMIN_KEY
        # Missing or wrong admin key -> 401.
        self.assertEqual(self.client.post("/api/manuals/index", json=payload).status_code, 401)
        wrong = self.client.post("/api/manuals/index", json=payload, headers={"X-Admin-Key": "wrong"})
        self.assertEqual(wrong.status_code, 401)
        # An active tester device alone is not enough to index manuals.
        tester_headers = self._active_tester_headers("dev-index-tester")
        tester = self.client.post("/api/manuals/index", json=payload, headers=tester_headers)
        self.assertEqual(tester.status_code, 401)
        # Valid admin key -> 200.
        ok = self.client.post("/api/manuals/index", json=payload, headers={"X-Admin-Key": self.ADMIN_KEY})
        self.assertEqual(ok.status_code, 200, ok.text)
        self.assertEqual(ok.json()["chunks_indexed"], 1)

    def test_search_requires_admin_or_active_tester(self):
        doc_id = self._index_sample_manual()["document_id"]
        params = {"document_id": doc_id, "q": "nozzle clog"}

        # No credentials -> 401.
        self.assertEqual(self.client.get("/api/manuals/search", params=params).status_code, 401)
        # Wrong admin key -> 403.
        wrong = self.client.get("/api/manuals/search", params=params, headers={"X-Admin-Key": "wrong"})
        self.assertEqual(wrong.status_code, 403)
        # Unknown / inactive device -> 403.
        unknown = self.client.get("/api/manuals/search", params=params, headers={"X-Device-Id": "dev-unknown"})
        self.assertEqual(unknown.status_code, 403)

        # Valid admin key -> 200.
        ok_admin = self.client.get(
            "/api/manuals/search", params=params, headers={"X-Admin-Key": self.ADMIN_KEY}
        )
        self.assertEqual(ok_admin.status_code, 200, ok_admin.text)
        self.assertGreater(ok_admin.json()["count"], 0)

        # Active tester device -> 200.
        tester_headers = self._active_tester_headers("dev-search-tester")
        ok_tester = self.client.get("/api/manuals/search", params=params, headers=tester_headers)
        self.assertEqual(ok_tester.status_code, 200, ok_tester.text)
        self.assertGreater(ok_tester.json()["count"], 0)

        # Expired tester pass -> 403.
        for redemption in snapfix_main._memory_tester_redemptions:
            if redemption["device_id"] == "dev-search-tester":
                redemption["expires_at"] = (
                    snapfix_main._now_utc() - timedelta(seconds=5)
                ).isoformat()
        expired = self.client.get("/api/manuals/search", params=params, headers=tester_headers)
        self.assertEqual(expired.status_code, 403)

    def test_search_tester_works_without_admin_key_configured(self):
        doc_id = self._index_sample_manual()["document_id"]
        tester_headers = self._active_tester_headers("dev-search-tester-2")
        os.environ.pop("ADMIN_API_KEY", None)
        ok = self.client.get(
            "/api/manuals/search",
            params={"document_id": doc_id, "q": "nozzle clog"},
            headers=tester_headers,
        )
        self.assertEqual(ok.status_code, 200, ok.text)
        self.assertGreater(ok.json()["count"], 0)
        # Without ADMIN_API_KEY configured, an admin-header value cannot unlock the endpoint.
        denied = self.client.get(
            "/api/manuals/search",
            params={"document_id": doc_id, "q": "nozzle clog"},
            headers={"X-Admin-Key": self.ADMIN_KEY},
        )
        self.assertEqual(denied.status_code, 403)

    def test_parse_manual_free_tier_daily_limit_and_admin_unlimited(self):
        pdf_bytes = _make_pdf(["Nozzle clog troubleshooting at 220C."])

        def upload(headers=None):
            return self.client.post(
                "/api/parse-manual",
                files={"file": ("manual.pdf", pdf_bytes, "application/pdf")},
                headers=headers or {},
            )

        # Free-tier IP (no tester code, no admin key): 5 parses/day allowed, 6th -> 429.
        free_headers = {"X-Forwarded-For": "10.31.0.1"}
        for i in range(5):
            r = upload(free_headers)
            self.assertEqual(r.status_code, 200, (i, r.text))
            body = r.json()
            self.assertEqual(body["page_count"], 1)
            self.assertIn("Nozzle clog troubleshooting", body["manual_context"])
            # Per-page texts power photo matching in the mobile app.
            self.assertEqual(body["pages"][0]["page"], 1)
            self.assertIn("Nozzle clog troubleshooting", body["pages"][0]["text"])
            self.assertEqual(body["pages_char_count"], len(body["pages"][0]["text"]))
        self.assertEqual(upload(free_headers).status_code, 429)

        # Another free IP has its own bucket.
        self.assertEqual(upload({"X-Forwarded-For": "10.31.0.2"}).status_code, 200)

        # Free-tier non-PDF uploads are still rejected with 400.
        not_pdf = self.client.post(
            "/api/parse-manual",
            files={"file": ("notes.txt", b"plain text", "text/plain")},
            headers={"X-Forwarded-For": "10.31.0.3"},
        )
        self.assertEqual(not_pdf.status_code, 400)

        # ADMIN_API_KEY unset: an X-Admin-Key header does not unlock the endpoint,
        # so the request falls back to the free-tier quota (still parseable -> 200).
        self.assertEqual(
            upload({"X-Forwarded-For": "10.31.0.4", "X-Admin-Key": self.ADMIN_KEY}).status_code, 200
        )

        # Valid admin key: unlimited, even from an IP already at the free limit.
        admin = self._auth_admin()
        admin_headers = {"X-Admin-Key": admin["X-Admin-Key"], "X-Forwarded-For": "10.31.0.1"}
        for i in range(8):
            r = upload(admin_headers)
            self.assertEqual(r.status_code, 200, (i, r.text))
            self.assertIn("Nozzle clog troubleshooting", r.json()["manual_context"])

    def test_parse_manual_active_tester_gets_higher_limit(self):
        pdf_bytes = _make_pdf(["Nozzle clog troubleshooting at 220C."])

        def upload(headers):
            return self.client.post(
                "/api/parse-manual",
                files={"file": ("manual.pdf", pdf_bytes, "application/pdf")},
                headers=headers,
            )

        testers = self._active_tester_headers("dev-parse-tester")
        tester_headers = {"X-Device-Id": testers["X-Device-Id"], "X-Forwarded-For": "10.32.0.1"}
        # Active tester device: 50 parses/day allowed, 51st -> 429.
        for i in range(50):
            r = upload(tester_headers)
            self.assertEqual(r.status_code, 200, (i, r.text))
            self.assertIn("Nozzle clog troubleshooting", r.json()["manual_context"])
        self.assertEqual(upload(tester_headers).status_code, 429)

        # Expired tester pass on a fresh IP falls back to the free limit: 5 allowed, 6th -> 429.
        for redemption in snapfix_main._memory_tester_redemptions:
            if redemption["device_id"] == "dev-parse-tester":
                redemption["expires_at"] = (
                    snapfix_main._now_utc() - timedelta(seconds=5)
                ).isoformat()
        expired_headers = {"X-Device-Id": "dev-parse-tester", "X-Forwarded-For": "10.32.0.2"}
        for i in range(5):
            self.assertEqual(upload(expired_headers).status_code, 200, i)
        self.assertEqual(upload(expired_headers).status_code, 429)

        # Saved-manual DB endpoints stay locked: search rejects even an active tester device,
        # and index requires the admin key (covered in detail by the tests above).
        params = {"document_id": "00000000-0000-0000-0000-000000000000", "q": "nozzle"}
        self.assertEqual(
            self.client.get(
                "/api/manuals/search",
                params=params,
                headers={"X-Device-Id": "dev-parse-tester", "X-Forwarded-For": "10.32.0.3"},
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.get(
                "/api/manuals/search",
                params=params,
                headers={"X-Forwarded-For": "10.32.0.3"},
            ).status_code,
            401,
        )


class DiagnosisIntegrationTests(BaseTest):
    def test_step2_auto_injects_manual_context(self):
        doc = self._index_sample_manual()
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"confidence_pct": 90, "root_cause": "clogged nozzle", "actions": [], "safety_note": None}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step2",
                json={
                    "mode": "maker",
                    "equipment": "Bambu Lab X1 Carbon",
                    "symptom_summary": "nozzle clog",
                    "qa_pairs": [{"question": "Did filament extrude?", "answer": "No"}],
                    "manual_document_id": doc["document_id"],
                },
                headers={"X-Forwarded-For": "10.20.0.1"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertIn("diagnosis_id", response.json())
        parts = mock_gen.await_args.args[2]
        prompt_text = parts[0]["text"]
        self.assertIn("[Page 12]", prompt_text)
        self.assertIn("Nozzle clog troubleshooting", prompt_text)
        self.assertIn("Service manual excerpt", prompt_text)

    def test_step1_auto_injects_manual_context(self):
        doc = self._index_sample_manual()
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"equipment_detected": "X1C", "symptom_summary": "nozzle clog", "follow_up_questions": []}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step1",
                json={
                    "mode": "maker",
                    "image_base64": "AAAA",
                    "equipment_hint": "Bambu Lab X1 Carbon nozzle",
                    "manual_document_id": doc["document_id"],
                },
                headers={"X-Forwarded-For": "10.20.0.2"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        parts = mock_gen.await_args.args[2]
        self.assertIn("[Page 12]", parts[0]["text"])
        self.assertIn("Nozzle clog troubleshooting", parts[0]["text"])

    def test_explicit_manual_context_takes_precedence(self):
        doc = self._index_sample_manual()
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"confidence_pct": 88, "root_cause": "x", "actions": [], "safety_note": None}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step2",
                json={
                    "mode": "maker",
                    "equipment": "Bambu Lab X1 Carbon",
                    "symptom_summary": "nozzle clog",
                    "qa_pairs": [],
                    "manual_context": "CUSTOM EXCERPT: set nozzle to 205C.",
                    "manual_document_id": doc["document_id"],
                },
                headers={"X-Forwarded-For": "10.20.0.3"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        prompt_text = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("CUSTOM EXCERPT: set nozzle to 205C.", prompt_text)
        self.assertNotIn("[Page 12]", prompt_text)

    def test_missing_manual_document_does_not_break_diagnosis(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"confidence_pct": 80, "root_cause": "x", "actions": [], "safety_note": None}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step2",
                json={
                    "mode": "field",
                    "equipment": "Carrier 30XA Chiller",
                    "symptom_summary": "low refrigerant pressure",
                    "qa_pairs": [],
                    "manual_document_id": "00000000-0000-0000-0000-000000000000",
                },
                headers={"X-Forwarded-For": "10.20.0.4"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        prompt_text = mock_gen.await_args.args[2][0]["text"]
        self.assertNotIn("Service manual excerpt", prompt_text)

    def test_tester_rate_limit_raised(self):
        # Free IP: 5 step1 requests allowed (503 without Gemini key, but counted), 6th -> 429.
        free_headers = {"X-Forwarded-For": "10.9.0.1"}
        step1_body = {"mode": "maker", "image_base64": "AAAA"}
        for i in range(5):
            r = self.client.post("/api/diagnose/step1", json=step1_body, headers=free_headers)
            self.assertEqual(r.status_code, 503, (i, r.text))
        r = self.client.post("/api/diagnose/step1", json=step1_body, headers=free_headers)
        self.assertEqual(r.status_code, 429)

        # Free IP step2: 15 allowed (5 * 3), 16th -> 429.
        step2_body = {
            "mode": "maker",
            "equipment": "Bambu Lab X1 Carbon",
            "symptom_summary": "nozzle clog",
            "qa_pairs": [],
        }
        free_step2 = {"X-Forwarded-For": "10.9.0.3"}
        for i in range(15):
            r = self.client.post("/api/diagnose/step2", json=step2_body, headers=free_step2)
            self.assertEqual(r.status_code, 503, (i, r.text))
        self.assertEqual(self.client.post("/api/diagnose/step2", json=step2_body, headers=free_step2).status_code, 429)

        # Tester device: redeem a code, then 50 step1 requests are allowed; 51st -> 429.
        code = self._issue_one()
        redeem = self.client.post("/api/codes/redeem", json={"code": code, "device_id": "device-rate-limit"})
        self.assertEqual(redeem.status_code, 200, redeem.text)

        tester_headers = {"X-Forwarded-For": "10.9.0.2", "X-Device-Id": "device-rate-limit"}
        for i in range(50):
            r = self.client.post("/api/diagnose/step1", json=step1_body, headers=tester_headers)
            self.assertEqual(r.status_code, 503, (i, r.text))
        r = self.client.post("/api/diagnose/step1", json=step1_body, headers=tester_headers)
        self.assertEqual(r.status_code, 429)

        # Tester device step2 limit is 50 * 3 = 150, so 16 requests on a fresh IP stay within the limit.
        code2 = self._issue_one()
        self.client.post("/api/codes/redeem", json={"code": code2, "device_id": "device-rate-limit-2"})
        tester_step2 = {"X-Forwarded-For": "10.9.0.4", "X-Device-Id": "device-rate-limit-2"}
        for i in range(16):
            r = self.client.post("/api/diagnose/step2", json=step2_body, headers=tester_step2)
            self.assertEqual(r.status_code, 503, (i, r.text))


class LocaleSwitchTests(BaseTest):
    def test_requests_accept_locale_and_normalize(self):
        default_step1 = snapfix_main.Step1Request(mode="maker", image_base64="AAAA")
        self.assertEqual(default_step1.locale, "en")
        default_step2 = snapfix_main.Step2Request(
            mode="maker", equipment="X1", symptom_summary="clog", qa_pairs=[]
        )
        self.assertEqual(default_step2.locale, "en")

        ko_step1 = snapfix_main.Step1Request(mode="maker", image_base64="AAAA", locale="ko")
        self.assertEqual(ko_step1.locale, "ko")
        ko_step2 = snapfix_main.Step2Request(
            mode="maker", equipment="X1", symptom_summary="clog", qa_pairs=[], locale="ko-KR"
        )
        self.assertEqual(ko_step2.locale, "ko")
        # Any supported global language is preserved instead of falling back to English.
        fr_step1 = snapfix_main.Step1Request(mode="maker", image_base64="AAAA", locale="fr")
        self.assertEqual(fr_step1.locale, "fr")
        self.assertEqual(fr_step1.resolved_locale(), "fr")
        ja_step1 = snapfix_main.Step1Request(mode="maker", image_base64="AAAA", locale="ja-JP")
        self.assertEqual(ja_step1.locale, "ja")
        # target_lang wins over locale, and a language name is accepted too.
        by_target = snapfix_main.Step2Request(
            mode="maker", equipment="X1", symptom_summary="clog", qa_pairs=[],
            locale="ko", target_lang="German",
        )
        self.assertEqual(by_target.resolved_locale(), "de")
        # Truly unknown hints fall back to English instead of failing the diagnosis.
        xx_step1 = snapfix_main.Step1Request(mode="maker", image_base64="AAAA", locale="xx")
        self.assertEqual(xx_step1.locale, None)
        self.assertEqual(xx_step1.resolved_locale(), "en")

    def test_language_normalization_covers_global_locales(self):
        canonical = snapfix_main._canonical_language
        self.assertEqual(canonical("ko-KR"), "ko")
        self.assertEqual(canonical("ja-JP"), "ja")
        self.assertEqual(canonical("zh-CN"), "zh-CN")
        self.assertEqual(canonical("zh-Hans-CN"), "zh-CN")
        self.assertEqual(canonical("zh-TW"), "zh-TW")
        self.assertEqual(canonical("zh-Hant"), "zh-TW")
        self.assertEqual(canonical("zh-HK"), "zh-TW")
        self.assertEqual(canonical("pt-BR"), "pt")
        self.assertEqual(canonical("es-419"), "es")
        self.assertEqual(canonical("Deutsch"), "de")
        self.assertEqual(canonical("Español"), "es")
        self.assertEqual(canonical("日本語"), "ja")
        self.assertEqual(canonical("한국어"), "ko")
        self.assertEqual(canonical("Tiếng Việt"), "vi")
        self.assertEqual(canonical("العربية"), "ar")
        self.assertEqual(canonical("हिन्दी"), "hi")
        self.assertIsNone(canonical(""))
        self.assertIsNone(canonical(None))
        self.assertIsNone(canonical("xx"))

    def test_prompt_builders_reflect_locale(self):
        ko_step1 = snapfix_main._step1_prompt("ko")
        en_step1 = snapfix_main._step1_prompt("en")
        self.assertIn("Language requirement: Korean", ko_step1)
        self.assertIn("한국어", ko_step1)
        self.assertIn("follow_up_questions", ko_step1)
        self.assertNotIn("Language requirement", en_step1)

        ko_step2 = snapfix_main._step2_prompt("ko")
        en_step2 = snapfix_main._step2_prompt("en")
        self.assertIn("Language requirement: Korean", ko_step2)
        self.assertIn("한국어", ko_step2)
        self.assertIn("root_cause", ko_step2)
        self.assertIn("safety_note", ko_step2)
        self.assertNotIn("Language requirement", en_step2)

    def test_locale_ko_is_passed_to_gemini_system_prompt(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_step1 = AsyncMock(
            return_value={
                "equipment_detected": "Bambu Lab X1",
                "symptom_summary": "노즐 막힘",
                "follow_up_questions": [],
            }
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_step1):
            response = self.client.post(
                "/api/diagnose/step1",
                json={"mode": "maker", "image_base64": "AAAA", "locale": "ko"},
                headers={"X-Forwarded-For": "10.40.0.1"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        system_prompt = mock_step1.await_args.args[1]
        self.assertIn("Language requirement: Korean", system_prompt)
        self.assertIn("한국어", system_prompt)

        mock_step2 = AsyncMock(
            return_value={"confidence_pct": 90, "root_cause": "노즐 막힘", "actions": [], "safety_note": None}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_step2):
            response = self.client.post(
                "/api/diagnose/step2",
                json={
                    "mode": "maker",
                    "equipment": "Bambu Lab X1",
                    "symptom_summary": "nozzle clog",
                    "qa_pairs": [],
                    "locale": "ko",
                },
                headers={"X-Forwarded-For": "10.40.0.2"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        system_prompt = mock_step2.await_args.args[1]
        self.assertIn("Language requirement: Korean", system_prompt)
        self.assertIn("한국어", system_prompt)

    def test_locale_en_keeps_english_system_prompt(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_step2 = AsyncMock(
            return_value={"confidence_pct": 90, "root_cause": "clog", "actions": [], "safety_note": None}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_step2):
            response = self.client.post(
                "/api/diagnose/step2",
                json={
                    "mode": "maker",
                    "equipment": "Bambu Lab X1",
                    "symptom_summary": "nozzle clog",
                    "qa_pairs": [],
                    "locale": "en",
                },
                headers={"X-Forwarded-For": "10.40.0.3"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        system_prompt = mock_step2.await_args.args[1]
        self.assertNotIn("한국어", system_prompt)
        self.assertNotIn("Language requirement", system_prompt)

    def test_non_korean_locale_gets_language_instruction(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"confidence_pct": 90, "root_cause": "ノズル詰まり", "actions": [], "safety_note": None}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step2",
                json={
                    "mode": "maker",
                    "equipment": "Bambu Lab X1",
                    "symptom_summary": "nozzle clog",
                    "qa_pairs": [],
                    "locale": "ja",
                },
                headers={"X-Forwarded-For": "10.40.0.41"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        system_prompt = mock_gen.await_args.args[1]
        self.assertIn("Language requirement: Japanese", system_prompt)
        self.assertIn("日本語", system_prompt)
        self.assertNotIn("Language requirement: Korean", system_prompt)

    def test_unknown_locale_normalizes_to_english(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"confidence_pct": 90, "root_cause": "clog", "actions": [], "safety_note": None}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step2",
                json={
                    "mode": "maker",
                    "equipment": "Bambu Lab X1",
                    "symptom_summary": "nozzle clog",
                    "qa_pairs": [],
                    "locale": "xx-unknown",
                },
                headers={"X-Forwarded-For": "10.40.0.4"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        system_prompt = mock_gen.await_args.args[1]
        self.assertNotIn("한국어", system_prompt)
        self.assertNotIn("Language requirement", system_prompt)


class UnifiedEquipmentFlowTests(BaseTest):
    def test_mode_defaults_to_field_and_accepts_legacy_maker(self):
        default_step1 = snapfix_main.Step1Request(image_base64="AAAA")
        self.assertEqual(default_step1.mode, "field")
        legacy_step1 = snapfix_main.Step1Request(mode="maker", image_base64="AAAA")
        self.assertEqual(legacy_step1.mode, "maker")

        default_step2 = snapfix_main.Step2Request(
            equipment="Siemens VIDA MRI", symptom_summary="cooling fault", qa_pairs=[]
        )
        self.assertEqual(default_step2.mode, "field")
        legacy_step2 = snapfix_main.Step2Request(
            mode="maker", equipment="Bambu Lab X1", symptom_summary="clog", qa_pairs=[]
        )
        self.assertEqual(legacy_step2.mode, "maker")

    def test_step1_prompt_includes_symptom_summary(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"equipment_detected": "Siemens VIDA MRI", "symptom_summary": "cooling alarm", "follow_up_questions": []}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step1",
                json={
                    "image_base64": "AAAA",
                    "equipment_hint": "Siemens VIDA MRI",
                    "symptom_summary": "cooling alarm E-04",
                },
                headers={"X-Forwarded-For": "10.50.0.1"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        prompt_text = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("Symptom: cooling alarm E-04", prompt_text)
        system_prompt = mock_gen.await_args.args[1]
        self.assertIn("equipment and field service AI debugger", system_prompt)


class ImagePayloadTests(BaseTest):
    def test_step1_uses_data_url_mime_type_and_strips_prefix(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"equipment_detected": "X1C", "symptom_summary": "clog", "follow_up_questions": []}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step1",
                json={
                    "image_base64": "data:image/png;base64,QUJD",
                    "equipment_hint": "Bambu Lab X1 Carbon",
                },
                headers={"X-Forwarded-For": "10.70.0.1"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        parts = mock_gen.await_args.args[2]
        self.assertEqual(parts[0]["text"].splitlines()[0], "Equipment hint: Bambu Lab X1 Carbon")
        self.assertEqual(parts[1], {"inlineData": {"mimeType": "image/png", "data": "QUJD"}})

    def test_step1_uses_explicit_image_mime_type(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"equipment_detected": "X1C", "symptom_summary": "clog", "follow_up_questions": []}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step1",
                json={"image_base64": "AAAA", "image_mime_type": "image/webp"},
                headers={"X-Forwarded-For": "10.70.0.2"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        parts = mock_gen.await_args.args[2]
        self.assertEqual(parts[1], {"inlineData": {"mimeType": "image/webp", "data": "AAAA"}})

    def test_step1_without_image_sends_text_only(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"equipment_detected": "X1C", "symptom_summary": "clog", "follow_up_questions": []}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step1",
                json={"symptom_summary": "nozzle clog"},
                headers={"X-Forwarded-For": "10.70.0.3"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        parts = mock_gen.await_args.args[2]
        self.assertEqual(len(parts), 1)
        self.assertIn("Symptom: nozzle clog", parts[0]["text"])

    def test_step2_attaches_optional_image(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"confidence_pct": 90, "root_cause": "clog", "actions": [], "safety_note": None}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step2",
                json={
                    "equipment": "Bambu Lab X1",
                    "symptom_summary": "nozzle clog",
                    "qa_pairs": [],
                    "image_base64": "data:image/jpeg;base64,BBBB",
                },
                headers={"X-Forwarded-For": "10.70.0.4"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        parts = mock_gen.await_args.args[2]
        self.assertEqual(parts[0]["text"].splitlines()[0], "Equipment: Bambu Lab X1")
        self.assertEqual(parts[1], {"inlineData": {"mimeType": "image/jpeg", "data": "BBBB"}})

    def test_normalize_image_payload_edge_cases(self):
        self.assertIsNone(snapfix_main._normalize_image_payload(None, None))
        self.assertIsNone(snapfix_main._normalize_image_payload("  ", "image/png"))
        self.assertEqual(
            snapfix_main._normalize_image_payload("AAAA", None), ("image/jpeg", "AAAA")
        )
        self.assertEqual(
            snapfix_main._normalize_image_payload("data:image/png;base64,QUJD", None),
            ("image/png", "QUJD"),
        )
        self.assertEqual(
            snapfix_main._normalize_image_payload("AAAA", "text/plain"), ("image/jpeg", "AAAA")
        )


class PhotoFirstDiagnosisTests(BaseTest):
    def test_step1_succeeds_with_only_image(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={
                "equipment_detected": "Bambu Lab X1 Carbon",
                "symptom_summary": "Nozzle clog with error E-04 visible",
                "follow_up_questions": [
                    {"id": "q1", "question": "Is the hotend fan spinning?", "options": ["Yes", "No"]},
                    {"id": "q2", "question": "Does filament extrude manually?", "options": ["Yes", "No"]},
                ],
            }
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step1",
                json={"image_base64": "AAAA", "equipment": "", "symptom_summary": ""},
                headers={"X-Forwarded-For": "10.80.0.1"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["equipment_detected"], "Bambu Lab X1 Carbon")
        parts = mock_gen.await_args.args[2]
        self.assertEqual(parts[1], {"inlineData": {"mimeType": "image/jpeg", "data": "AAAA"}})
        prompt_text = parts[0]["text"]
        self.assertIn("identify from the photo", prompt_text.lower())
        self.assertIn("directly from the attached photo", prompt_text)
        system_prompt = mock_gen.await_args.args[1]
        self.assertIn("equipment_detected", system_prompt)
        self.assertIn("Generate the 2 follow-up questions from the photo alone", system_prompt)

    def test_step1_succeeds_with_image_base64_only_field(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"equipment_detected": "X1C", "symptom_summary": "clog", "follow_up_questions": []}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step1",
                json={"image_base64": "AAAA"},
                headers={"X-Forwarded-For": "10.80.0.2"},
            )
        self.assertEqual(response.status_code, 200, response.text)

    def test_step1_rejects_when_photo_and_text_are_empty(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        for i, body in enumerate([
            {"equipment": "", "symptom_summary": ""},
            {"mode": "maker"},
            {"image_base64": "   ", "equipment": " ", "symptom_summary": " "},
        ]):
            response = self.client.post(
                "/api/diagnose/step1",
                json=body,
                headers={"X-Forwarded-For": "10.80.1.%d" % (i + 1)},
            )
            self.assertIn(response.status_code, (400, 422), response.text)

    def test_step2_direct_photo_only_solution(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={
                "confidence_pct": 86,
                "root_cause": "Nozzle clog from PETG residue",
                "actions": [
                    {"label": "Heat", "instruction": "Heat the hotend to 220C"},
                    {"label": "Remove", "instruction": "Remove the PTFE tube coupler"},
                    {"label": "Clear", "instruction": "Clear the path with the 0.4mm needle"},
                ],
                "safety_note": "Hot surface",
            }
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/diagnose/step2",
                json={"image_base64": "AAAA", "equipment": "", "symptom_summary": "", "qa_pairs": []},
                headers={"X-Forwarded-For": "10.80.2.1"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertIn("diagnosis_id", body)
        self.assertEqual(len(body["actions"]), 3)
        parts = mock_gen.await_args.args[2]
        self.assertEqual(parts[1], {"inlineData": {"mimeType": "image/jpeg", "data": "AAAA"}})
        prompt_text = parts[0]["text"]
        self.assertIn("not provided — identify from the photo", prompt_text)
        self.assertIn("Follow-up answers: none", prompt_text)
        system_prompt = mock_gen.await_args.args[1]
        self.assertIn("Direct photo-only rule", system_prompt)
        self.assertIn("exactly 3 concrete actions", system_prompt)

    def test_step2_request_defaults_allow_photo_only(self):
        req = snapfix_main.Step2Request(image_base64="AAAA")
        self.assertEqual(req.equipment, "")
        self.assertEqual(req.symptom_summary, "")
        self.assertEqual(req.qa_pairs, [])

    def test_step2_rejects_when_photo_and_text_are_empty(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        response = self.client.post(
            "/api/diagnose/step2",
            json={"equipment": "", "symptom_summary": "", "qa_pairs": []},
            headers={"X-Forwarded-For": "10.80.3.1"},
        )
        self.assertIn(response.status_code, (400, 422), response.text)


class ChecklistEndpointTests(BaseTest):
    SAMPLE_CHECKLIST = {
        "title": "X1 Carbon Installation Guide",
        "flowchart": [
            {
                "step_num": 1,
                "stage_title": "Unpack & site prep",
                "summary": "Place the printer on a level, rigid surface.",
                "key_check": "Rear clearance at least 100 mm",
                "caution": None,
                "page_number": 3,
            },
            {
                "step_num": 2,
                "stage_title": "Power & ground",
                "summary": "Connect AC power and protective earth.",
                "key_check": "PE ground resistance below 0.1 ohm",
                "caution": "LOTO before wiring.",
                "page_number": 4,
            },
        ],
        "checklist": [
            {
                "id": "c1",
                "stage": "Unpack & site prep",
                "item": "Verify rear clearance",
                "spec_or_target": "100 mm",
                "critical": False,
                "page_number": 3,
            },
            {
                "id": "c2",
                "stage": "Power & ground",
                "item": "Measure PE ground resistance at RST/RTS",
                "spec_or_target": "X1 terminal, < 0.1 ohm",
                "critical": True,
                "page_number": 4,
            },
        ],
    }

    def test_checklist_ko_prompt_and_response(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(return_value=self.SAMPLE_CHECKLIST)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/manuals/checklist",
                json={
                    "manual_context": (
                        "[Page 3]\nInstall the X1 on a level surface. Torque the M4 screws to 1.2 Nm. "
                        "Connect RST/RTS to X1 and run esc -> ht."
                    ),
                    "equipment": "Bambu Lab X1 Carbon",
                    "locale": "ko-KR",
                },
                headers={"X-Forwarded-For": "10.77.0.1"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), self.SAMPLE_CHECKLIST)
        system_prompt = mock_gen.await_args.args[1]
        prompt_text = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("Language requirement: Korean", system_prompt)
        self.assertIn("한국어", system_prompt)
        self.assertIn("flowchart", system_prompt)
        self.assertIn("checklist", system_prompt)
        self.assertIn("spec_or_target", system_prompt)
        self.assertIn("page_number", system_prompt)
        self.assertIn("[Page N]", system_prompt)
        self.assertIn("page_number", system_prompt.split("Language requirement: Korean")[1])
        self.assertIn("Bambu Lab X1 Carbon", prompt_text)
        self.assertIn("Torque the M4 screws to 1.2 Nm", prompt_text)
        self.assertIn("Service manual excerpt", prompt_text)

    def test_checklist_en_prompt_has_no_korean_instruction(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(return_value=self.SAMPLE_CHECKLIST)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/manuals/checklist",
                json={
                    "manual_context": "[Page 2]\nInstall the pump and torque the flange bolts to 25 Nm.",
                    "locale": "en",
                },
                headers={"X-Forwarded-For": "10.77.0.2"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        system_prompt = mock_gen.await_args.args[1]
        self.assertNotIn("Language requirement", system_prompt)
        self.assertNotIn("한국어", system_prompt)
        prompt_text = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("(not provided — infer from the manual)", prompt_text)
        self.assertIn("torque the flange bolts to 25 Nm", prompt_text)

    def test_checklist_normalizes_page_number(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        raw = {
            "title": "Page ref test",
            "flowchart": [
                {"step_num": 1, "stage_title": "A", "summary": "s", "key_check": "k",
                 "caution": None, "page_number": "12"},
                {"step_num": 2, "stage_title": "B", "summary": "s", "key_check": "k",
                 "caution": "warn", "page_number": 3.0},
                {"step_num": 3, "stage_title": "C", "summary": "s", "key_check": "k",
                 "caution": None, "page_number": 0},
                {"step_num": 4, "stage_title": "D", "summary": "s", "key_check": "k",
                 "caution": None, "page_number": "n/a"},
                {"step_num": 5, "stage_title": "E", "summary": "s", "key_check": "k",
                 "caution": None},
                {"step_num": 6, "stage_title": "F", "summary": "s", "key_check": "k",
                 "caution": None, "page_number": True},
            ],
            "checklist": [
                {"id": "c1", "stage": "A", "item": "i1", "spec_or_target": "t",
                 "critical": False, "page_number": "p. 7"},
                {"id": "c2", "stage": "B", "item": "i2", "spec_or_target": "t",
                 "critical": True, "page_number": -4},
                {"id": "c3", "stage": "C", "item": "i3", "spec_or_target": "t",
                 "critical": False, "page_number": "Page 21"},
                {"id": "c4", "stage": "D", "item": "i4", "spec_or_target": "t",
                 "critical": False},
            ],
        }
        mock_gen = AsyncMock(return_value=raw)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/manuals/checklist",
                json={
                    "manual_context": "[Page 12]\nInstall the unit.\n\n[Page 21]\nTorque the bolts.",
                    "locale": "ko",
                },
                headers={"X-Forwarded-For": "10.77.0.9"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        data = response.json()
        self.assertEqual([f["page_number"] for f in data["flowchart"]], [12, 3, None, None, None, None])
        self.assertEqual([c["page_number"] for c in data["checklist"]], [7, None, 21, None])
        system_prompt = mock_gen.await_args.args[1]
        self.assertIn("page_number", system_prompt)
        self.assertIn("[Page 12]", mock_gen.await_args.args[2][0]["text"])
        # Direct helper checks
        self.assertIsNone(snapfix_main._normalize_page_number(None))
        self.assertIsNone(snapfix_main._normalize_page_number(False))
        self.assertEqual(snapfix_main._normalize_page_number("page 5"), 5)
        self.assertEqual(snapfix_main._normalize_page_number(2.0), 2)
        self.assertIsNone(snapfix_main._normalize_page_number(2.5))
        self.assertIsNone(snapfix_main._normalize_page_number("0"))

    def test_checklist_request_defaults_and_locale_normalization(self):
        default_req = snapfix_main.ManualChecklistRequest(manual_context="x")
        self.assertEqual(default_req.locale, "en")
        self.assertEqual(default_req.equipment, "")
        self.assertIsNone(default_req.manual_document_id)
        ko_req = snapfix_main.ManualChecklistRequest(manual_context="x", locale="ko-KR")
        self.assertEqual(ko_req.locale, "ko")
        fr_req = snapfix_main.ManualChecklistRequest(manual_context="x", locale="fr")
        self.assertEqual(fr_req.locale, "fr")
        self.assertEqual(fr_req.resolved_locale(), "fr")
        ja_req = snapfix_main.ManualChecklistRequest(manual_context="x", target_lang="Japanese")
        self.assertEqual(ja_req.resolved_locale(), "ja")
        ko_prompt = snapfix_main._checklist_prompt("ko")
        en_prompt = snapfix_main._checklist_prompt("en")
        self.assertIn("Language requirement: Korean", ko_prompt)
        self.assertNotIn("Language requirement", en_prompt)

    def test_checklist_multilingual_target_lang(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(return_value=self.SAMPLE_CHECKLIST)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            ja_resp = self.client.post(
                "/api/manuals/checklist",
                json={
                    "manual_context": "[Page 3]\nInstall the X1 on a level surface. Torque M4 to 1.2 Nm.",
                    "equipment": "Bambu Lab X1 Carbon",
                    "target_lang": "ja",
                },
                headers={"X-Forwarded-For": "10.77.2.1"},
            )
        self.assertEqual(ja_resp.status_code, 200, ja_resp.text)
        ja_system = mock_gen.await_args.args[1]
        self.assertIn("Language requirement: Japanese (日本語)", ja_system)
        self.assertIn("flowchart", ja_system)
        self.assertIn("spec_or_target", ja_system)
        self.assertNotIn("Language requirement: Korean", ja_system)

        es_mock = AsyncMock(return_value=self.SAMPLE_CHECKLIST)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=es_mock):
            es_resp = self.client.post(
                "/api/manuals/checklist",
                json={
                    "manual_context": "[Page 3]\nInstale la X1 sobre una superficie nivelada.",
                    "locale": "es-ES",
                },
                headers={"X-Forwarded-For": "10.77.2.2"},
            )
        self.assertEqual(es_resp.status_code, 200, es_resp.text)
        es_system = es_mock.await_args.args[1]
        self.assertIn("Language requirement: Spanish (Español)", es_system)
        # target_lang overrides locale when both are sent.
        de_mock = AsyncMock(return_value=self.SAMPLE_CHECKLIST)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=de_mock):
            de_resp = self.client.post(
                "/api/manuals/checklist",
                json={
                    "manual_context": "[Page 3]\nInstalliere die X1 auf einer ebenen Fläche.",
                    "locale": "es",
                    "target_lang": "de",
                },
                headers={"X-Forwarded-For": "10.77.2.3"},
            )
        self.assertEqual(de_resp.status_code, 200, de_resp.text)
        de_system = de_mock.await_args.args[1]
        self.assertIn("Language requirement: German (Deutsch)", de_system)

    def test_checklist_rejects_empty_context_without_document_id(self):
        response = self.client.post(
            "/api/manuals/checklist",
            json={"manual_context": "", "equipment": "X1 Carbon"},
            headers={"X-Forwarded-For": "10.77.0.3"},
        )
        self.assertEqual(response.status_code, 422, response.text)
        response = self.client.post(
            "/api/manuals/checklist",
            json={"manual_context": "   ", "manual_document_id": ""},
            headers={"X-Forwarded-For": "10.77.0.3"},
        )
        self.assertEqual(response.status_code, 422, response.text)

    def test_checklist_uses_manual_document_id(self):
        doc = self._index_sample_manual()
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(return_value=self.SAMPLE_CHECKLIST)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/manuals/checklist",
                json={
                    "manual_context": "",
                    "manual_document_id": doc["document_id"],
                    "equipment": "Bambu Lab X1 Carbon",
                },
                headers={"X-Forwarded-For": "10.77.0.4"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        prompt_text = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("[Page 12]", prompt_text)
        self.assertIn("Nozzle clog troubleshooting", prompt_text)
        self.assertIn("Bambu Lab X1 Carbon", prompt_text)

    def test_checklist_missing_document_returns_404(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(return_value=self.SAMPLE_CHECKLIST)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/manuals/checklist",
                json={
                    "manual_context": "",
                    "manual_document_id": "00000000-0000-0000-0000-000000000000",
                },
                headers={"X-Forwarded-For": "10.77.0.5"},
            )
        self.assertEqual(response.status_code, 404, response.text)
        mock_gen.assert_not_awaited()

    def test_checklist_rate_limit_tester_and_admin(self):
        body = {"manual_context": "[Page 1]\nInstall the unit on a level floor.", "equipment": "X1 Carbon"}
        # Free IP: daily_limit (5) * STEP2_LIMIT_MULTIPLIER (3) = 15 allowed; 16th -> 429.
        free_headers = {"X-Forwarded-For": "10.77.1.1"}
        for i in range(15):
            r = self.client.post("/api/manuals/checklist", json=body, headers=free_headers)
            self.assertEqual(r.status_code, 503, (i, r.text))
        r = self.client.post("/api/manuals/checklist", json=body, headers=free_headers)
        self.assertEqual(r.status_code, 429, r.text)

        # A valid admin key bypasses the rate limit even from the exhausted IP.
        admin_headers = self._auth_admin()
        r = self.client.post(
            "/api/manuals/checklist", json=body, headers={**admin_headers, "X-Forwarded-For": "10.77.1.1"}
        )
        self.assertEqual(r.status_code, 503, r.text)

        # Tester device: tester_daily_limit (50) * 3 = 150, so the exhausted free IP is no longer limited.
        tester_headers = self._active_tester_headers("device-checklist-limit")
        r = self.client.post(
            "/api/manuals/checklist",
            json=body,
            headers={**tester_headers, "X-Forwarded-For": "10.77.1.1"},
        )
        self.assertEqual(r.status_code, 503, r.text)


class ManualTranslatePageTests(BaseTest):
    SAMPLE_TRANSLATION = {
        "translated_text": "1. 전원을 끄고 LOTO를 실시합니다.\n2. RST/RTS를 X1 단자에 연결합니다.\n- 토크: 1.2 Nm",
        "key_terms": ["LOTO", "RST/RTS", "X1 단자", "1.2 Nm"],
    }

    def test_translate_page_ko_and_en(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(return_value=self.SAMPLE_TRANSLATION)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            ko_resp = self.client.post(
                "/api/manuals/translate-page",
                json={
                    "text": "1. Power off and apply LOTO.\n2. Connect RST/RTS to X1.\n- Torque: 1.2 Nm",
                    "page_number": 7,
                    "target_locale": "ko-KR",
                    "equipment": "Bambu Lab X1 Carbon",
                },
                headers={"X-Forwarded-For": "10.88.0.1"},
            )
        self.assertEqual(ko_resp.status_code, 200, ko_resp.text)
        self.assertEqual(
            ko_resp.json(),
            {
                "page_number": 7,
                "target_locale": "ko",
                "translated_text": self.SAMPLE_TRANSLATION["translated_text"],
                "key_terms": self.SAMPLE_TRANSLATION["key_terms"],
            },
        )
        ko_system = mock_gen.await_args.args[1]
        ko_prompt = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("Target language: Korean", ko_system)
        self.assertIn("한국어", ko_system)
        self.assertIn("translated_text", ko_system)
        self.assertIn("key_terms", ko_system)
        self.assertIn("line breaks", ko_system)
        self.assertIn("RST/RTS", ko_system)
        self.assertIn("Bambu Lab X1 Carbon", ko_prompt)
        self.assertIn("Connect RST/RTS to X1", ko_prompt)

        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen_en = AsyncMock(
            return_value={"translated_text": "1. Turn off power.\n2. Connect RST/RTS.", "key_terms": ["LOTO"]}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen_en):
            en_resp = self.client.post(
                "/api/manuals/translate-page",
                json={
                    "text": "1. 전원을 끄세요.\n2. RST/RTS를 연결하세요.",
                    "page_number": 3,
                    "target_locale": "en",
                },
                headers={"X-Forwarded-For": "10.88.0.2"},
            )
        self.assertEqual(en_resp.status_code, 200, en_resp.text)
        self.assertEqual(en_resp.json()["target_locale"], "en")
        self.assertEqual(en_resp.json()["page_number"], 3)
        self.assertEqual(en_resp.json()["key_terms"], ["LOTO"])
        en_system = mock_gen_en.await_args.args[1]
        en_prompt = mock_gen_en.await_args.args[2][0]["text"]
        self.assertIn("Target language: English", en_system)
        self.assertNotIn("한국어", en_system)
        self.assertIn("(not provided)", en_prompt)
        self.assertIn("RST/RTS를 연결하세요", en_prompt)

    def test_translate_page_request_defaults(self):
        default_req = snapfix_main.ManualTranslatePageRequest(text="hello")
        self.assertEqual(default_req.target_locale, "ko")
        self.assertIsNone(default_req.page_number)
        self.assertEqual(default_req.equipment, "")
        en_req = snapfix_main.ManualTranslatePageRequest(text="hello", target_locale="en-US")
        self.assertEqual(en_req.target_locale, "en")
        fr_req = snapfix_main.ManualTranslatePageRequest(text="hello", target_locale="fr")
        self.assertEqual(fr_req.target_locale, "fr")
        self.assertEqual(fr_req.resolved_target_locale(), "fr")
        # target_lang wins over target_locale / locale, and accepts language names.
        ja_req = snapfix_main.ManualTranslatePageRequest(text="hello", target_lang="Japanese")
        self.assertEqual(ja_req.resolved_target_locale(), "ja")
        locale_only = snapfix_main.ManualTranslatePageRequest(text="hello", locale="de-DE")
        self.assertEqual(locale_only.resolved_target_locale(), "de")
        target_over_locale = snapfix_main.ManualTranslatePageRequest(
            text="hello", locale="de", target_locale="es"
        )
        self.assertEqual(target_over_locale.resolved_target_locale(), "es")
        ko_prompt = snapfix_main._translate_page_prompt("ko")
        en_prompt = snapfix_main._translate_page_prompt("en")
        self.assertIn("Target language: Korean", ko_prompt)
        self.assertIn("Target language: English", en_prompt)

        # Prompt builders cover global languages (text page, positioned blocks, checklist).
        ja_page = snapfix_main._translate_page_prompt("ja")
        self.assertIn("Target language: Japanese (日本語)", ja_page)
        self.assertIn("translated_text", ja_page)
        de_blocks = snapfix_main._translate_page_blocks_prompt("de")
        self.assertIn("Target language: German (Deutsch)", de_blocks)
        self.assertIn("translated_blocks", de_blocks)
        es_checklist = snapfix_main._translate_checklist_prompt("es")
        self.assertIn("Target language: Spanish (Español)", es_checklist)
        self.assertIn("spec_or_target", es_checklist)
        zh_cn = snapfix_main._translate_page_prompt("zh-CN")
        self.assertIn("Simplified Chinese", zh_cn)
        zh_tw = snapfix_main._translate_page_prompt("zh-TW")
        self.assertIn("Traditional Chinese", zh_tw)

    def test_translate_page_multilingual_target_lang(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"translated_text": "1. 電源を切り、LOTOを実施します。\n2. RST/RTSをX1に接続します。", "key_terms": ["LOTO", "RST/RTS"]}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            resp = self.client.post(
                "/api/manuals/translate-page",
                json={
                    "text": "1. Power off and apply LOTO.\n2. Connect RST/RTS to X1.",
                    "page_number": 7,
                    "target_lang": "ja",
                    "equipment": "Bambu Lab X1 Carbon",
                },
                headers={"X-Forwarded-For": "10.88.5.1"},
            )
        self.assertEqual(resp.status_code, 200, resp.text)
        data = resp.json()
        self.assertEqual(data["target_locale"], "ja")
        self.assertEqual(data["translated_text"], "1. 電源を切り、LOTOを実施します。\n2. RST/RTSをX1に接続します。")
        system_prompt = mock_gen.await_args.args[1]
        self.assertIn("Target language: Japanese (日本語)", system_prompt)
        self.assertNotIn("Target language: Korean", system_prompt)

        # locale (instead of target_lang) also works, and blocks use the same target.
        mock_gen_de = AsyncMock(
            return_value={"translated_blocks": [{"id": 1, "translated": "Stromversorgung ausschalten."}], "key_terms": ["LOTO"]}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen_de):
            de_resp = self.client.post(
                "/api/manuals/translate-page",
                json={
                    "blocks": [{"id": 1, "text": "Power off."}],
                    "page_number": 2,
                    "locale": "de-AT",
                },
                headers={"X-Forwarded-For": "10.88.5.2"},
            )
        self.assertEqual(de_resp.status_code, 200, de_resp.text)
        de_data = de_resp.json()
        self.assertEqual(de_data["target_locale"], "de")
        self.assertEqual(de_data["translated_blocks"], [{"id": 1, "translated": "Stromversorgung ausschalten."}])
        de_system = mock_gen_de.await_args.args[1]
        self.assertIn("Target language: German (Deutsch)", de_system)
        self.assertIn("translated_blocks", de_system)

        # Spanish language name in target_lang, targeting the text endpoint.
        mock_gen_es = AsyncMock(
            return_value={"translated_text": "1. Apague la unidad.", "key_terms": []}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen_es):
            es_resp = self.client.post(
                "/api/manuals/translate-page",
                json={"text": "1. Power off.", "target_lang": "Spanish"},
                headers={"X-Forwarded-For": "10.88.5.3"},
            )
        self.assertEqual(es_resp.status_code, 200, es_resp.text)
        self.assertEqual(es_resp.json()["target_locale"], "es")
        self.assertIn("Target language: Spanish (Español)", mock_gen_es.await_args.args[1])

    def test_translate_page_rejects_empty_text(self):
        for payload in (
            {"text": ""},
            {"text": "   \n\t  "},
            {"page_number": 4},
        ):
            response = self.client.post(
                "/api/manuals/translate-page",
                json=payload,
                headers={"X-Forwarded-For": "10.88.0.3"},
            )
            self.assertEqual(response.status_code, 422, (payload, response.text))

    def test_translate_page_truncates_long_text_and_sanitizes_result(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        long_text = ("A" * 100 + "\n") * 300  # 30,300 chars
        self.assertGreater(len(long_text), snapfix_main.MAX_TRANSLATE_CHARS)
        raw = {
            "translated_text": "번역 결과",
            "key_terms": ["  용어1 ", "", 123, None, "용어2"] + [f"t{i}" for i in range(20)],
        }
        mock_gen = AsyncMock(return_value=raw)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self.client.post(
                "/api/manuals/translate-page",
                json={"text": long_text, "page_number": 1},
                headers={"X-Forwarded-For": "10.88.0.4"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        prompt_text = mock_gen.await_args.args[2][0]["text"]
        sep = prompt_text.find("---\n")
        payload_text = prompt_text[sep + 4: prompt_text.find("\n---", sep)]
        self.assertEqual(len(payload_text), snapfix_main.MAX_TRANSLATE_CHARS)
        data = response.json()
        self.assertEqual(data["target_locale"], "ko")
        self.assertEqual(data["page_number"], 1)
        self.assertEqual(data["translated_text"], "번역 결과")
        body_terms = data["key_terms"]
        self.assertEqual(body_terms[:2], ["용어1", "용어2"])
        self.assertLessEqual(len(body_terms), snapfix_main.MAX_TRANSLATE_KEY_TERMS)
        self.assertTrue(all(isinstance(term, str) and term for term in body_terms))

    def test_translate_page_blocks_returns_positioned_translations(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        raw = {
            "translated_blocks": [
                {"id": 1, "translated": "1. 전원을 끄고 LOTO를 실시합니다."},
                {"id": "b2", "translated": "RST/RTS를 X1에 연결"},
                {"id": 3, "translated": "- 토크: 1.2 Nm"},
            ],
            "key_terms": ["  LOTO ", "", None, 123, "X1 단자"],
        }
        mock_gen = AsyncMock(return_value=raw)
        blocks = [
            {"id": 1, "text": "1. Power off and apply LOTO."},
            {"id": "b2", "text": "Connect RST/RTS to X1"},
            {"id": 3, "text": "- Torque: 1.2 Nm"},
        ]
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            resp = self.client.post(
                "/api/manuals/translate-page",
                json={
                    "blocks": blocks,
                    "page_number": 5,
                    "target_locale": "ko",
                    "equipment": "Bambu Lab X1 Carbon",
                },
                headers={"X-Forwarded-For": "10.88.2.1"},
            )
        self.assertEqual(resp.status_code, 200, resp.text)
        self.assertEqual(
            resp.json(),
            {
                "page_number": 5,
                "target_locale": "ko",
                "translated_blocks": raw["translated_blocks"],
                "translated_text": "1. 전원을 끄고 LOTO를 실시합니다.\nRST/RTS를 X1에 연결\n- 토크: 1.2 Nm",
                "key_terms": ["LOTO", "X1 단자"],
            },
        )
        system_prompt = mock_gen.await_args.args[1]
        user_prompt = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("translated_blocks", system_prompt)
        self.assertIn("1:1", system_prompt)
        self.assertIn("fits inside", system_prompt)
        self.assertIn("Target language: Korean", system_prompt)
        self.assertIn("Bambu Lab X1 Carbon", user_prompt)
        self.assertIn("Power off and apply LOTO", user_prompt)
        self.assertIn('"id": "b2"', user_prompt)

        mock_gen_en = AsyncMock(
            return_value={
                "translated_blocks": [{"id": "a", "translated": "Power off."}],
                "key_terms": ["RST"],
            }
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen_en):
            en_resp = self.client.post(
                "/api/manuals/translate-page",
                json={"blocks": [{"id": "a", "text": "전원을 끄세요."}], "target_locale": "en"},
                headers={"X-Forwarded-For": "10.88.2.2"},
            )
        self.assertEqual(en_resp.status_code, 200, en_resp.text)
        self.assertEqual(en_resp.json()["translated_blocks"], [{"id": "a", "translated": "Power off."}])
        self.assertEqual(en_resp.json()["translated_text"], "Power off.")
        en_system = mock_gen_en.await_args.args[1]
        self.assertIn("Target language: English", en_system)
        self.assertIn("translated_blocks", en_system)

    def test_translate_page_blocks_sanitizes_ids_and_key_terms(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        raw = {
            "translated_blocks": [
                {"id": "2", "translated": "둘"},
                {"id": 1, "translated": "하나"},
                {"id": 1, "translated": "중복"},
                {"id": 99, "translated": "알 수 없음"},
                {"id": True, "translated": "bool"},
                "not-a-dict",
                {"id": 3, "translated": None},
            ],
            "key_terms": ["  용어1 ", "", 123, None, "용어2"] + [f"t{i}" for i in range(20)],
        }
        mock_gen = AsyncMock(return_value=raw)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            resp = self.client.post(
                "/api/manuals/translate-page",
                json={
                    "blocks": [
                        {"id": 1, "text": "One"},
                        {"id": "2", "text": "Two"},
                        {"id": 3, "text": "Three"},
                    ],
                    "page_number": 4,
                },
                headers={"X-Forwarded-For": "10.88.2.3"},
            )
        self.assertEqual(resp.status_code, 200, resp.text)
        data = resp.json()
        self.assertEqual(
            data["translated_blocks"],
            [
                {"id": 1, "translated": "하나"},
                {"id": "2", "translated": "둘"},
                {"id": 3, "translated": ""},
            ],
        )
        self.assertEqual(data["translated_text"], "하나\n둘")
        self.assertEqual(data["key_terms"][:2], ["용어1", "용어2"])
        self.assertLessEqual(len(data["key_terms"]), snapfix_main.MAX_TRANSLATE_KEY_TERMS)

    def test_translate_page_blocks_caps_count_and_total_chars(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(return_value={"translated_blocks": [], "key_terms": []})
        many = [{"id": i, "text": f"block text {i} " + ("x" * 40)} for i in range(200)]
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            resp = self.client.post(
                "/api/manuals/translate-page",
                json={"blocks": many, "page_number": 2},
                headers={"X-Forwarded-For": "10.88.2.4"},
            )
        self.assertEqual(resp.status_code, 200, resp.text)
        data = resp.json()
        self.assertEqual(len(data["translated_blocks"]), snapfix_main.MAX_TRANSLATE_BLOCKS)
        self.assertEqual(data["translated_blocks"][0], {"id": 0, "translated": ""})
        prompt = mock_gen.await_args.args[2][0]["text"]
        start = prompt.find("---\n") + 4
        payload_text = prompt[start: prompt.find("\n---", start)]
        sent = json.loads(payload_text)
        self.assertEqual(len(sent), snapfix_main.MAX_TRANSLATE_BLOCKS)
        self.assertLessEqual(sum(len(b["text"]) for b in sent), snapfix_main.MAX_TRANSLATE_CHARS)

        mock_gen_long = AsyncMock(
            return_value={"translated_blocks": [{"id": 1, "translated": "ok"}], "key_terms": []}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen_long):
            long_resp = self.client.post(
                "/api/manuals/translate-page",
                json={"blocks": [{"id": 1, "text": "A" * 20000}], "page_number": 2},
                headers={"X-Forwarded-For": "10.88.2.5"},
            )
        self.assertEqual(long_resp.status_code, 200, long_resp.text)
        long_prompt = mock_gen_long.await_args.args[2][0]["text"]
        start = long_prompt.find("---\n") + 4
        long_payload = long_prompt[start: long_prompt.find("\n---", start)]
        sent_long = json.loads(long_payload)
        self.assertEqual(len(sent_long), 1)
        self.assertEqual(len(sent_long[0]["text"]), snapfix_main.MAX_TRANSLATE_CHARS)

    def test_translate_page_blocks_precedence_and_validation(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"translated_blocks": [{"id": 1, "translated": "번역"}], "key_terms": []}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            resp = self.client.post(
                "/api/manuals/translate-page",
                json={
                    "text": "ignored fallback text",
                    "blocks": [{"id": 1, "text": "Translate me"}],
                    "page_number": 1,
                },
                headers={"X-Forwarded-For": "10.88.2.6"},
            )
        self.assertEqual(resp.status_code, 200, resp.text)
        self.assertEqual(resp.json()["translated_blocks"], [{"id": 1, "translated": "번역"}])
        prompt = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("Translate me", prompt)
        self.assertNotIn("ignored fallback text", prompt)

        req = snapfix_main.ManualTranslatePageRequest(blocks=[{"id": "a", "text": "Hello"}])
        self.assertEqual(req.text, "")
        self.assertEqual(req.resolved_blocks(), [{"id": "a", "text": "Hello"}])

        for payload in (
            {"blocks": []},
            {"blocks": [], "text": "   "},
            {"blocks": [{"id": 1, "text": "   "}]},
            {"blocks": [{"id": 1, "text": ""}], "text": None},
            {"blocks": "not-a-list"},
            {"blocks": ["not-a-dict"]},
        ):
            response = self.client.post(
                "/api/manuals/translate-page",
                json=payload,
                headers={"X-Forwarded-For": "10.88.2.7"},
            )
            self.assertEqual(response.status_code, 422, (payload, response.text))

    def test_translate_page_rate_limit_tester_and_admin(self):
        os.environ["GEMINI_API_KEY"] = ""
        body = {"text": "Install the unit on a level floor and connect RST/RTS to X1.", "page_number": 2}
        # Free IP: daily_limit (5) * STEP2_LIMIT_MULTIPLIER (3) * 2 = 30 allowed; 31st -> 429.
        free_headers = {"X-Forwarded-For": "10.88.1.1"}
        for i in range(30):
            r = self.client.post("/api/manuals/translate-page", json=body, headers=free_headers)
            self.assertEqual(r.status_code, 503, (i, r.text))
        r = self.client.post("/api/manuals/translate-page", json=body, headers=free_headers)
        self.assertEqual(r.status_code, 429, r.text)

        # A valid admin key bypasses the rate limit even from the exhausted IP.
        admin_headers = self._auth_admin()
        r = self.client.post(
            "/api/manuals/translate-page",
            json=body,
            headers={**admin_headers, "X-Forwarded-For": "10.88.1.1"},
        )
        self.assertEqual(r.status_code, 503, r.text)

        # Tester device: tester_daily_limit (50) * 3 * 2 = 300, so the exhausted free IP is no longer limited.
        tester_headers = self._active_tester_headers("device-translate-limit")
        r = self.client.post(
            "/api/manuals/translate-page",
            json=body,
            headers={**tester_headers, "X-Forwarded-For": "10.88.1.1"},
        )
        self.assertEqual(r.status_code, 503, r.text)


class TranslateChecklistEndpointTests(BaseTest):
    SAMPLE_SOURCE = {
        "title": "X1 Carbon Installation Guide",
        "flowchart": [
            {
                "step_num": 1,
                "stage_title": "Unpack & site prep",
                "summary": "Place the printer on a level, rigid surface.",
                "key_check": "Rear clearance at least 100 mm",
                "caution": None,
                "page_number": 3,
            },
            {
                "step_num": 2,
                "stage_title": "Power & ground",
                "summary": "Connect AC power and protective earth.",
                "key_check": "PE ground resistance below 0.1 ohm",
                "caution": "LOTO before wiring.",
                "page_number": 4,
            },
        ],
        "checklist": [
            {
                "id": "c1",
                "stage": "Unpack & site prep",
                "item": "Verify rear clearance",
                "spec_or_target": "100 mm",
                "critical": False,
                "page_number": 3,
            },
            {
                "id": "c2",
                "stage": "Power & ground",
                "item": "Measure PE ground resistance at RST/RTS",
                "spec_or_target": "X1 terminal, < 0.1 ohm",
                "critical": True,
                "page_number": 4,
            },
        ],
    }

    def test_translate_checklist_ko_and_en_preserves_metadata(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        # Model deliberately alters step_num/id/critical/page_number and adds a caution
        # where the source has null; the endpoint must keep the source metadata 1:1.
        ko_reply = {
            "title": "X1 Carbon 설치 안내서",
            "flowchart": [
                {
                    "step_num": 99,
                    "stage_title": "개봉 및 설치 장소 준비",
                    "summary": "프린터를 평평하고 단단한 바닥에 놓습니다.",
                    "key_check": "뒤쪽 이격 최소 100 mm",
                    "caution": "모델이 추가한 경고",
                    "page_number": 99,
                },
                {
                    "step_num": 98,
                    "stage_title": "전원 및 접지",
                    "summary": "AC 전원과 보호 접지를 연결합니다.",
                    "key_check": "PE 접지 저항 0.1 ohm 미만",
                    "caution": "배선 전 LOTO 실시.",
                    "page_number": 98,
                },
            ],
            "checklist": [
                {
                    "id": "zz9",
                    "stage": "개봉 및 설치 장소 준비",
                    "item": "뒤쪽 이격 확인",
                    "spec_or_target": "100 mm",
                    "critical": True,
                    "page_number": 99,
                },
                {
                    "id": "zz8",
                    "stage": "전원 및 접지",
                    "item": "RST/RTS에서 PE 접지 저항 측정",
                    "spec_or_target": "X1 단자, < 0.1 ohm",
                    "critical": False,
                    "page_number": 98,
                },
            ],
        }
        mock_gen = AsyncMock(return_value=ko_reply)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            ko_resp = self.client.post(
                "/api/manuals/translate-checklist",
                json={"checklist_data": self.SAMPLE_SOURCE, "target_locale": "ko-KR"},
                headers={"X-Forwarded-For": "10.99.0.1"},
            )
        self.assertEqual(ko_resp.status_code, 200, ko_resp.text)
        ko_data = ko_resp.json()
        self.assertEqual(ko_data["target_locale"], "ko")
        self.assertEqual(ko_data["title"], "X1 Carbon 설치 안내서")
        self.assertEqual(len(ko_data["flowchart"]), 2)
        self.assertEqual([s["step_num"] for s in ko_data["flowchart"]], [1, 2])
        self.assertEqual([s["page_number"] for s in ko_data["flowchart"]], [3, 4])
        self.assertEqual(ko_data["flowchart"][0]["stage_title"], "개봉 및 설치 장소 준비")
        self.assertEqual(ko_data["flowchart"][0]["summary"], "프린터를 평평하고 단단한 바닥에 놓습니다.")
        self.assertEqual(ko_data["flowchart"][0]["key_check"], "뒤쪽 이격 최소 100 mm")
        self.assertIsNone(ko_data["flowchart"][0]["caution"])
        self.assertEqual(ko_data["flowchart"][1]["caution"], "배선 전 LOTO 실시.")
        self.assertEqual([c["id"] for c in ko_data["checklist"]], ["c1", "c2"])
        self.assertEqual([c["critical"] for c in ko_data["checklist"]], [False, True])
        self.assertEqual([c["page_number"] for c in ko_data["checklist"]], [3, 4])
        self.assertEqual(ko_data["checklist"][0]["item"], "뒤쪽 이격 확인")
        self.assertEqual(ko_data["checklist"][1]["item"], "RST/RTS에서 PE 접지 저항 측정")

        ko_system = mock_gen.await_args.args[1]
        ko_prompt = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("Target language: Korean", ko_system)
        self.assertIn("한국어", ko_system)
        self.assertIn("step_num", ko_system)
        self.assertIn("critical", ko_system)
        self.assertIn("page_number", ko_system)
        self.assertIn("spec_or_target", ko_system)
        self.assertIn("X1 Carbon Installation Guide", ko_prompt)
        self.assertIn("Place the printer on a level, rigid surface.", ko_prompt)

        # English direction: the model reorders items but keeps step_num/id keys.
        en_reply = {
            "title": "X1 Carbon Install Guide",
            "flowchart": [
                {
                    "step_num": 2,
                    "stage_title": "Power and ground",
                    "summary": "Connect AC power and PE.",
                    "key_check": "PE ground below 0.1 ohm",
                    "caution": "Apply LOTO before wiring.",
                    "page_number": 4,
                },
                {
                    "step_num": 1,
                    "stage_title": "Unpack and site prep",
                    "summary": "Place the printer on a level surface.",
                    "key_check": "Rear clearance at least 100 mm",
                    "caution": None,
                    "page_number": 3,
                },
            ],
            "checklist": [
                {
                    "id": "c2",
                    "stage": "Power and ground",
                    "item": "Measure PE ground resistance at RST/RTS",
                    "spec_or_target": "X1 terminal, < 0.1 ohm",
                    "critical": True,
                    "page_number": 4,
                },
                {
                    "id": "c1",
                    "stage": "Unpack and site prep",
                    "item": "Verify rear clearance",
                    "spec_or_target": "100 mm",
                    "critical": False,
                    "page_number": 3,
                },
            ],
        }
        ko_source = {
            "title": "X1 Carbon 설치 안내서",
            "flowchart": [
                {
                    "step_num": 1,
                    "stage_title": "개봉 및 설치 장소 준비",
                    "summary": "프린터를 평평한 바닥에 놓습니다.",
                    "key_check": "뒤쪽 이격 최소 100 mm",
                    "caution": None,
                    "page_number": 3,
                },
                {
                    "step_num": 2,
                    "stage_title": "전원 및 접지",
                    "summary": "AC 전원과 보호 접지를 연결합니다.",
                    "key_check": "PE 접지 저항 0.1 ohm 미만",
                    "caution": "배선 전 LOTO 실시.",
                    "page_number": 4,
                },
            ],
            "checklist": [
                {
                    "id": "c1",
                    "stage": "개봉 및 설치 장소 준비",
                    "item": "뒤쪽 이격 확인",
                    "spec_or_target": "100 mm",
                    "critical": False,
                    "page_number": 3,
                },
                {
                    "id": "c2",
                    "stage": "전원 및 접지",
                    "item": "RST/RTS에서 PE 접지 저항 측정",
                    "spec_or_target": "X1 단자, < 0.1 ohm",
                    "critical": True,
                    "page_number": 4,
                },
            ],
        }
        mock_gen_en = AsyncMock(return_value=en_reply)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen_en):
            en_resp = self.client.post(
                "/api/manuals/translate-checklist",
                json={"checklist_data": ko_source, "target_locale": "en"},
                headers={"X-Forwarded-For": "10.99.0.2"},
            )
        self.assertEqual(en_resp.status_code, 200, en_resp.text)
        en_data = en_resp.json()
        self.assertEqual(en_data["target_locale"], "en")
        self.assertEqual([s["step_num"] for s in en_data["flowchart"]], [1, 2])
        self.assertEqual(en_data["flowchart"][0]["stage_title"], "Unpack and site prep")
        self.assertEqual(en_data["flowchart"][0]["summary"], "Place the printer on a level surface.")
        self.assertEqual(en_data["flowchart"][0]["page_number"], 3)
        self.assertIsNone(en_data["flowchart"][0]["caution"])
        self.assertEqual(en_data["flowchart"][1]["stage_title"], "Power and ground")
        self.assertEqual(en_data["flowchart"][1]["caution"], "Apply LOTO before wiring.")
        self.assertEqual([c["id"] for c in en_data["checklist"]], ["c1", "c2"])
        self.assertEqual(en_data["checklist"][0]["item"], "Verify rear clearance")
        self.assertEqual(en_data["checklist"][1]["item"], "Measure PE ground resistance at RST/RTS")
        self.assertEqual([c["critical"] for c in en_data["checklist"]], [False, True])
        en_system = mock_gen_en.await_args.args[1]
        self.assertIn("Target language: English", en_system)
        self.assertNotIn("한국어", en_system)
        self.assertIn("개봉 및 설치 장소 준비", mock_gen_en.await_args.args[2][0]["text"])

    def test_translate_checklist_falls_back_when_model_omits_fields(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        partial = {
            "title": "  ",
            "flowchart": [
                {
                    "step_num": 1,
                    "stage_title": "개봉",
                    "summary": "",
                    "key_check": None,
                    "caution": None,
                    "page_number": 3,
                }
            ],
            "checklist": [],
        }
        mock_gen = AsyncMock(return_value=partial)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            resp = self.client.post(
                "/api/manuals/translate-checklist",
                json={"checklist_data": self.SAMPLE_SOURCE, "target_locale": "ko"},
                headers={"X-Forwarded-For": "10.99.0.3"},
            )
        self.assertEqual(resp.status_code, 200, resp.text)
        data = resp.json()
        self.assertEqual(data["title"], self.SAMPLE_SOURCE["title"])
        self.assertEqual(len(data["flowchart"]), 2)
        self.assertEqual(data["flowchart"][0]["stage_title"], "개봉")
        self.assertEqual(
            data["flowchart"][0]["summary"], "Place the printer on a level, rigid surface."
        )
        self.assertEqual(
            data["flowchart"][0]["key_check"], "Rear clearance at least 100 mm"
        )
        self.assertEqual(data["flowchart"][1]["stage_title"], "Power & ground")
        self.assertEqual(len(data["checklist"]), 2)
        self.assertEqual(data["checklist"][1]["item"], "Measure PE ground resistance at RST/RTS")
        self.assertEqual([c["id"] for c in data["checklist"]], ["c1", "c2"])

    def test_translate_checklist_request_defaults_and_validation(self):
        default_req = snapfix_main.TranslateChecklistRequest(checklist_data=self.SAMPLE_SOURCE)
        self.assertEqual(default_req.target_locale, "en")
        ko_req = snapfix_main.TranslateChecklistRequest(
            checklist_data=self.SAMPLE_SOURCE, target_locale="ko-KR"
        )
        self.assertEqual(ko_req.target_locale, "ko")
        fr_req = snapfix_main.TranslateChecklistRequest(
            checklist_data=self.SAMPLE_SOURCE, target_locale="fr"
        )
        self.assertEqual(fr_req.target_locale, "fr")
        self.assertEqual(fr_req.resolved_target_locale(), "fr")
        ja_req = snapfix_main.TranslateChecklistRequest(
            checklist_data=self.SAMPLE_SOURCE, target_lang="ja"
        )
        self.assertEqual(ja_req.resolved_target_locale(), "ja")
        ko_prompt = snapfix_main._translate_checklist_prompt("ko")
        en_prompt = snapfix_main._translate_checklist_prompt("en")
        self.assertIn("Target language: Korean", ko_prompt)
        self.assertIn("Target language: English", en_prompt)

    def test_translate_checklist_multilingual_target_lang(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        ja_reply = {
            "title": "X1 Carbon インストールガイド",
            "flowchart": [
                {
                    "step_num": 1,
                    "stage_title": "開梱と設置場所の準備",
                    "summary": "プリンターを水平で丈夫な面に置きます。",
                    "key_check": "背面クリアランス 100 mm 以上",
                    "caution": None,
                    "page_number": 3,
                }
            ],
            "checklist": [
                {
                    "id": "c1",
                    "stage": "開梱と設置場所の準備",
                    "item": "背面クリアランスを確認",
                    "spec_or_target": "100 mm",
                    "critical": False,
                    "page_number": 3,
                }
            ],
        }
        mock_gen = AsyncMock(return_value=ja_reply)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            ja_resp = self.client.post(
                "/api/manuals/translate-checklist",
                json={"checklist_data": self.SAMPLE_SOURCE, "target_lang": "ja"},
                headers={"X-Forwarded-For": "10.99.5.1"},
            )
        self.assertEqual(ja_resp.status_code, 200, ja_resp.text)
        ja_data = ja_resp.json()
        self.assertEqual(ja_data["target_locale"], "ja")
        self.assertEqual(ja_data["title"], "X1 Carbon インストールガイド")
        self.assertEqual(ja_data["flowchart"][0]["stage_title"], "開梱と設置場所の準備")
        self.assertEqual(len(ja_data["checklist"]), 2)
        # Model omitted the second checklist item -> falls back to the source item text.
        self.assertEqual(ja_data["checklist"][1]["item"], "Measure PE ground resistance at RST/RTS")
        self.assertEqual([c["id"] for c in ja_data["checklist"]], ["c1", "c2"])
        ja_system = mock_gen.await_args.args[1]
        self.assertIn("Target language: Japanese (日本語)", ja_system)

        # German via locale fallback.
        mock_gen_de = AsyncMock(return_value=ja_reply)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen_de):
            de_resp = self.client.post(
                "/api/manuals/translate-checklist",
                json={"checklist_data": self.SAMPLE_SOURCE, "locale": "de"},
                headers={"X-Forwarded-For": "10.99.5.2"},
            )
        self.assertEqual(de_resp.status_code, 200, de_resp.text)
        self.assertEqual(de_resp.json()["target_locale"], "de")
        self.assertIn("Target language: German (Deutsch)", mock_gen_de.await_args.args[1])
        for payload in (
            {"checklist_data": {}},
            {"checklist_data": {"title": "only title"}},
            {"checklist_data": {"flowchart": [], "checklist": []}},
            {"checklist_data": []},
            {},
        ):
            response = self.client.post(
                "/api/manuals/translate-checklist",
                json=payload,
                headers={"X-Forwarded-For": "10.99.0.4"},
            )
            self.assertEqual(response.status_code, 422, (payload, response.text))

    def test_translate_checklist_rate_limit_tester_and_admin(self):
        os.environ["GEMINI_API_KEY"] = ""
        body = {"checklist_data": self.SAMPLE_SOURCE, "target_locale": "en"}
        # Free IP: daily_limit (5) * STEP2_LIMIT_MULTIPLIER (3) * 2 = 30 allowed; 31st -> 429.
        free_headers = {"X-Forwarded-For": "10.99.1.1"}
        for i in range(30):
            r = self.client.post(
                "/api/manuals/translate-checklist", json=body, headers=free_headers
            )
            self.assertEqual(r.status_code, 503, (i, r.text))
        r = self.client.post("/api/manuals/translate-checklist", json=body, headers=free_headers)
        self.assertEqual(r.status_code, 429, r.text)

        admin_headers = self._auth_admin()
        r = self.client.post(
            "/api/manuals/translate-checklist",
            json=body,
            headers={**admin_headers, "X-Forwarded-For": "10.99.1.1"},
        )
        self.assertEqual(r.status_code, 503, r.text)

        tester_headers = self._active_tester_headers("device-translate-checklist-limit")
        r = self.client.post(
            "/api/manuals/translate-checklist",
            json=body,
            headers={**tester_headers, "X-Forwarded-For": "10.99.1.1"},
        )
        self.assertEqual(r.status_code, 503, r.text)


class FeedbackLoopTests(BaseTest):
    def setUp(self):
        super().setUp()
        with snapfix_main._feedback_store_lock:
            snapfix_main.FEEDBACK_STORE.clear()

    def tearDown(self):
        with snapfix_main._feedback_store_lock:
            snapfix_main.FEEDBACK_STORE.clear()
        super().tearDown()

    def test_feedback_persists_new_fields_in_memory(self):
        actions = [
            {"label": "Nozzle temp", "instruction": "Lower nozzle from 220C to 205C"},
            {"label": "PTFE tube", "instruction": "Reseat the PTFE coupler"},
        ]
        resp = self.client.post(
            "/api/feedback",
            json={
                "diagnosis_id": "diag-1",
                "equipment": "Bambu Lab X1 Carbon",
                "solved": True,
                "note": "worked",
                "symptom_summary": "nozzle clog after filament swap",
                "root_cause": "PTFE tube gap at the coupler",
                "actions": actions,
            },
        )
        self.assertEqual(resp.status_code, 200, resp.text)
        body = resp.json()
        self.assertTrue(body["ok"])
        self.assertEqual(body["storage"], "memory")
        self.assertEqual(len(snapfix_main.FEEDBACK_STORE), 1)
        row = snapfix_main.FEEDBACK_STORE[0]
        self.assertEqual(row["diagnosis_id"], "diag-1")
        self.assertEqual(row["symptom_summary"], "nozzle clog after filament swap")
        self.assertEqual(row["root_cause"], "PTFE tube gap at the coupler")
        self.assertEqual(row["actions"], actions)
        self.assertTrue(row["solved"])
        self.assertTrue(row["id"])
        self.assertTrue(row["created_at"])

        # Backward compatible: legacy payloads without the new fields still succeed.
        legacy = self.client.post(
            "/api/feedback",
            json={"diagnosis_id": "diag-legacy", "equipment": "X1", "solved": False},
        )
        self.assertEqual(legacy.status_code, 200, legacy.text)
        legacy_row = snapfix_main.FEEDBACK_STORE[-1]
        self.assertEqual(legacy_row["diagnosis_id"], "diag-legacy")
        self.assertIsNone(legacy_row["symptom_summary"])
        self.assertIsNone(legacy_row["root_cause"])
        self.assertIsNone(legacy_row["actions"])

    def test_feedback_sends_new_fields_to_supabase(self):
        os.environ["SUPABASE_URL"] = "https://example.supabase.co"
        os.environ["SUPABASE_KEY"] = "test-key"
        mock_persist = AsyncMock(return_value="row-123")
        actions = [{"label": "Reset", "instruction": "Press RST button for 3 seconds"}]
        with patch.object(snapfix_main, "_persist_feedback_to_supabase", new=mock_persist):
            resp = self.client.post(
                "/api/feedback",
                json={
                    "diagnosis_id": "diag-sb",
                    "equipment": "Carrier 30XA Chiller",
                    "solved": True,
                    "note": "fine",
                    "symptom_summary": "low refrigerant pressure",
                    "root_cause": "leaking schrader valve",
                    "actions": actions,
                },
            )
        self.assertEqual(resp.status_code, 200, resp.text)
        body = resp.json()
        self.assertTrue(body["persisted"])
        self.assertEqual(body["id"], "row-123")
        self.assertEqual(body["storage"], "supabase")
        sent_payload = mock_persist.await_args.args[0]
        self.assertEqual(sent_payload["symptom_summary"], "low refrigerant pressure")
        self.assertEqual(sent_payload["root_cause"], "leaking schrader valve")
        self.assertEqual(sent_payload["actions"], actions)
        self.assertEqual(sent_payload["diagnosis_id"], "diag-sb")
        # In-memory mirror stays populated for fallback reads.
        self.assertEqual(snapfix_main.FEEDBACK_STORE[-1]["symptom_summary"], "low refrigerant pressure")

    def test_step2_injects_solved_fixes_and_returns_count(self):
        actions = [{"label": "Lower nozzle temp", "instruction": "Set nozzle from 220C to 205C"}]
        for payload in (
            {  # matching + solved
                "diagnosis_id": "d-solved",
                "equipment": "Bambu Lab X1 Carbon",
                "solved": True,
                "symptom_summary": "nozzle clog after filament swap",
                "root_cause": "PTFE tube gap at the coupler",
                "actions": actions,
            },
            {  # matching keywords but NOT solved -> must be excluded
                "diagnosis_id": "d-unsolved",
                "equipment": "Bambu Lab X1 Carbon",
                "solved": False,
                "symptom_summary": "nozzle clog",
                "root_cause": "UNSOLVED_ROOT_CAUSE",
                "actions": [{"label": "x", "instruction": "UNSOLVED_ACTION"}],
            },
            {  # solved but unrelated -> must not match
                "diagnosis_id": "d-unrelated",
                "equipment": "Carrier 30XA Chiller",
                "solved": True,
                "symptom_summary": "low refrigerant pressure",
                "root_cause": "UNRELATED_ROOT_CAUSE",
                "actions": [],
            },
        ):
            r = self.client.post("/api/feedback", json=payload)
            self.assertEqual(r.status_code, 200, r.text)

        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={"confidence_pct": 91, "root_cause": "clog", "actions": [], "safety_note": None}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            resp = self.client.post(
                "/api/diagnose/step2",
                json={
                    "mode": "field",
                    "equipment": "Bambu Lab X1 Carbon",
                    "symptom_summary": "Nozzle CLOG during print",
                    "qa_pairs": [],
                },
                headers={"X-Forwarded-For": "10.70.0.1"},
            )
        self.assertEqual(resp.status_code, 200, resp.text)
        self.assertEqual(resp.json()["matched_fixes_count"], 1)
        prompt_text = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("Verified Past Field Fixes (from solved feedback_logs):", prompt_text)
        self.assertIn("PTFE tube gap at the coupler", prompt_text)
        self.assertIn("Lower nozzle temp: Set nozzle from 220C to 205C", prompt_text)
        self.assertNotIn("UNSOLVED_ROOT_CAUSE", prompt_text)
        self.assertNotIn("UNRELATED_ROOT_CAUSE", prompt_text)

        # No matching solved case -> count 0 and no injected section.
        mock_gen_none = AsyncMock(
            return_value={"confidence_pct": 80, "root_cause": "x", "actions": [], "safety_note": None}
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen_none):
            resp_none = self.client.post(
                "/api/diagnose/step2",
                json={
                    "mode": "field",
                    "equipment": "Siemens MRI",
                    "symptom_summary": "helium compressor fault",
                    "qa_pairs": [],
                },
                headers={"X-Forwarded-For": "10.70.0.2"},
            )
        self.assertEqual(resp_none.status_code, 200, resp_none.text)
        self.assertEqual(resp_none.json()["matched_fixes_count"], 0)
        prompt_none = mock_gen_none.await_args.args[2][0]["text"]
        self.assertNotIn("Verified Past Field Fixes", prompt_none)

    def test_load_similar_solved_fixes_scoring_limit_and_case_insensitivity(self):
        cases = [
            {"solved": True, "equipment": "Bambu X1", "symptom_summary": "NOZZLE clog", "created_at": "2026-01-03T00:00:00Z"},
            {"solved": True, "equipment": "Bambu X1", "symptom_summary": "nozzle clog and extruder jam", "created_at": "2026-01-02T00:00:00Z"},
            {"solved": True, "equipment": "Bambu X1", "symptom_summary": "belt tension", "created_at": "2026-01-01T00:00:00Z"},
            {"solved": False, "equipment": "Bambu X1", "symptom_summary": "nozzle clog", "created_at": "2026-01-04T00:00:00Z"},
        ]
        top = snapfix_main._select_similar_solved_fixes(cases, "bambu x1", "nozzle clog", limit=1)
        self.assertEqual(len(top), 1)
        # Equal keyword overlap -> the newer row (earlier in the created_at desc list) wins.
        self.assertEqual(top[0]["symptom_summary"], "NOZZLE clog")
        two = snapfix_main._select_similar_solved_fixes(cases, "bambu x1", "nozzle clog", limit=3)
        self.assertEqual(len(two), 3)
        self.assertEqual(
            [row["symptom_summary"] for row in two],
            ["NOZZLE clog", "nozzle clog and extruder jam", "belt tension"],
        )
        self.assertTrue(all(row["solved"] is True for row in two))
        # More overlapping keywords outrank a newer case with fewer matches.
        better = snapfix_main._select_similar_solved_fixes(
            cases, "bambu x1", "nozzle clog extruder jam", limit=1
        )
        self.assertEqual(better[0]["symptom_summary"], "nozzle clog and extruder jam")
        self.assertEqual(snapfix_main._select_similar_solved_fixes(cases, "", "", limit=3), [])
        self.assertEqual(snapfix_main._select_similar_solved_fixes(cases, "Siemens MRI", "helium leak", limit=3), [])

        # Korean particle stripping lets "노즐이" match a stored "노즐" case.
        self.assertEqual(snapfix_main._normalize_fix_token("노즐이"), "노즐")
        ko_cases = [{"solved": True, "equipment": "X1C", "symptom_summary": "노즐 막힘"}]
        ko_top = snapfix_main._select_similar_solved_fixes(ko_cases, "X1C", "노즐이 막혀요", limit=3)
        self.assertEqual(len(ko_top), 1)

        # End-to-end via FEEDBACK_STORE: newest solved cases first.
        for i in range(4):
            snapfix_main.FEEDBACK_STORE.append({
                "id": f"m{i}",
                "equipment": "Bambu X1",
                "symptom_summary": "nozzle clog",
                "solved": True,
                "root_cause": f"cause {i}",
                "created_at": f"2026-01-0{i + 1}T00:00:00Z",
            })
        loaded = asyncio.run(snapfix_main._load_similar_solved_fixes("Bambu X1", "nozzle clog", limit=3))
        self.assertEqual([row["root_cause"] for row in loaded], ["cause 3", "cause 2", "cause 1"])

    def test_load_similar_solved_fixes_queries_supabase_solved_recent(self):
        os.environ["SUPABASE_URL"] = "https://example.supabase.co"
        os.environ["SUPABASE_KEY"] = "sb_secret_test"
        calls = []

        class FakeResponse:
            def raise_for_status(self):
                pass

            def json(self):
                return [
                    {
                        "id": "1",
                        "equipment": "Bambu X1C",
                        "symptom_summary": "nozzle clog",
                        "solved": True,
                        "root_cause": "clogged hotend",
                        "actions": [],
                        "created_at": "2026-01-02T00:00:00Z",
                    },
                    {
                        "id": "2",
                        "equipment": "Bambu X1C",
                        "symptom_summary": "nozzle clog",
                        "solved": False,
                        "root_cause": "unsolved",
                        "actions": [],
                        "created_at": "2026-01-01T00:00:00Z",
                    },
                ]

        class FakeAsyncClient:
            def __init__(self, *args, **kwargs):
                pass

            async def __aenter__(self):
                return self

            async def __aexit__(self, *args):
                return False

            async def get(self, url, headers=None, params=None):
                calls.append({"url": url, "headers": headers, "params": params})
                return FakeResponse()

        with patch.object(snapfix_main.httpx, "AsyncClient", FakeAsyncClient):
            fixes = asyncio.run(
                snapfix_main._load_similar_solved_fixes("Bambu X1C", "nozzle clog", limit=3)
            )

        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0]["url"], "https://example.supabase.co/rest/v1/feedback_logs")
        self.assertEqual(calls[0]["params"]["solved"], "eq.true")
        self.assertEqual(calls[0]["params"]["order"], "created_at.desc")
        self.assertEqual(calls[0]["params"]["limit"], "30")
        self.assertEqual(calls[0]["headers"]["apikey"], "sb_secret_test")
        self.assertNotIn("Authorization", calls[0]["headers"])
        # Rows are re-checked for solved=True even if the server returned an unsolved row.
        self.assertEqual([row["id"] for row in fixes], ["1"])


class PartSnapPhotoMatchTests(BaseTest):
    PAGES = [
        {"manual": 0, "page": 3, "text": "3.2 Power wiring. Connect the X1 connector from the main controller to J4 on the driver board. Torque M4 screws to 1.2 Nm."},
        {"manual": 0, "page": 7, "text": "4.1 Cooling water loop. Open the blue return valve before starting the pump. Check for leaks at the quick coupler."},
        {"manual": 0, "page": 12, "text": "7.3 Sensor harness. Plug the white 6-pin connector into CN2. Verify pin 1 is red."},
    ]

    def _post_match(self, payload, headers=None, url="/api/manuals/match-photo"):
        hdrs = {"X-Forwarded-For": "10.88.0.1"}
        if headers:
            hdrs.update(headers)
        return self.client.post(url, json=payload, headers=hdrs)

    def test_match_photo_ranks_valid_pages_and_ignores_hallucinated_pages(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(
            return_value={
                "detected": {
                    "part": "6-pin sensor harness",
                    "equipment": "VIDA Cooling",
                    "labels": ["CN2", "PWR"],
                    "summary": "White connector near the driver board.",
                },
                "matches": [
                    {"manual": 0, "page": 12, "confidence_pct": 93, "section_title": "Sensor harness", "reason": "CN2 matches the label in the photo.", "cautions": ["Pin 1 must be red."]},
                    {"manual": 0, "page": 99, "confidence_pct": 80, "section_title": "Bogus", "reason": "not provided", "cautions": []},
                    {"manual": 0, "page": 12, "confidence_pct": 50, "section_title": "Duplicate", "reason": "dup", "cautions": []},
                    {"manual": 0, "page": 3, "confidence_pct": 140, "section_title": "Power wiring", "reason": "X1 connector visible.", "cautions": []},
                ],
            }
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self._post_match(
                {
                    "image_base64": "data:image/jpeg;base64,AAAA",
                    "manual_name": "VIDA Cooling work sheet",
                    "equipment": "VIDA Cooling",
                    "locale": "ko-KR",
                    "pages": self.PAGES,
                }
            )
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertEqual([(m["page"], m["manual"]) for m in body["matches"]], [(12, 0), (3, 0)])
        self.assertEqual(body["matches"][0]["confidence_pct"], 93)
        self.assertEqual(body["matches"][0]["cautions"], ["Pin 1 must be red."])
        self.assertEqual(body["matches"][1]["confidence_pct"], 100)
        self.assertEqual(body["detected"]["part"], "6-pin sensor harness")
        self.assertEqual(body["pages_considered"], 3)
        system_prompt = mock_gen.await_args.args[1]
        parts = mock_gen.await_args.args[2]
        self.assertIn("PartSnap", system_prompt)
        self.assertIn("Language requirement: Korean", system_prompt)
        self.assertIn("VIDA Cooling work sheet", parts[0]["text"])
        self.assertIn("[manual 0 | page 12]", parts[0]["text"])
        self.assertEqual(parts[1]["inlineData"]["mimeType"], "image/jpeg")
        self.assertEqual(parts[1]["inlineData"]["data"], "AAAA")

    def test_match_photo_en_prompt_and_detected_fallback(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        mock_gen = AsyncMock(return_value={"detected": {}, "matches": []})
        fallback = {
            "part": "cooling return valve",
            "equipment": "VIDA Cooling",
            "labels": ["BLUE RETURN"],
            "summary": "Blue valve on the rear panel.",
        }
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self._post_match(
                {
                    "image_base64": "BBBB",
                    "image_mime_type": "image/png",
                    "locale": "en",
                    "pages": self.PAGES,
                    "detected": fallback,
                },
                headers={"X-Forwarded-For": "10.88.0.2"},
            )
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertEqual(body["matches"], [])
        self.assertEqual(body["detected"]["part"], "cooling return valve")
        self.assertEqual(body["detected"]["labels"], ["BLUE RETURN"])
        system_prompt = mock_gen.await_args.args[1]
        self.assertNotIn("Language requirement: Korean", system_prompt)
        prompt_text = mock_gen.await_args.args[2][0]["text"]
        self.assertIn("Photo pre-analysis", prompt_text)
        self.assertEqual(mock_gen.await_args.args[2][1]["inlineData"]["mimeType"], "image/png")

    def test_match_photo_validation_and_size_limit(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        missing_image = self._post_match(
            {"pages": self.PAGES}, headers={"X-Forwarded-For": "10.88.0.3"}
        )
        self.assertEqual(missing_image.status_code, 422, missing_image.text)
        no_pages = self._post_match(
            {"image_base64": "AAAA", "pages": []}, headers={"X-Forwarded-For": "10.88.0.3"}
        )
        self.assertEqual(no_pages.status_code, 422, no_pages.text)
        huge_pages = [
            {"manual": 0, "page": i + 1, "text": ("Installation step. " * 120)} for i in range(80)
        ]
        too_big = self._post_match(
            {"image_base64": "AAAA", "pages": huge_pages},
            headers={"X-Forwarded-For": "10.88.0.3"},
        )
        self.assertEqual(too_big.status_code, 413, too_big.text)
        self.assertIn("photo-keywords", too_big.json()["detail"])

    def test_translate_figure_labels(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        reply = {
            "labels": [
                {"source": "Angio left side = CT right side", "translated": "Angio 왼쪽 = CT 오른쪽", "box_2d": [500, 100, 520, 400], "angle": 270},
                {"source": "400 V", "translated": "400 V", "box_2d": [1, 1, 9, 9]},
                {"source": "Foot side", "translated": "발쪽", "box_2d": "none"},
                {"source": "", "translated": "x"},
                "junk",
            ]
        }
        mock_gen = AsyncMock(return_value=reply)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self._post_match(
                {"image_base64": "data:image/jpeg;base64,AAAA", "page_number": 8, "target_lang": "ko"},
                headers={"X-Forwarded-For": "10.88.7.1"},
                url="/api/manuals/translate-figure",
            )
            empty = self._post_match(
                {"image_base64": ""},
                headers={"X-Forwarded-For": "10.88.7.1"},
                url="/api/manuals/translate-figure",
            )
        self.assertEqual(response.status_code, 200, response.text)
        labels = response.json()["labels"]
        self.assertEqual([x["id"] for x in labels], [1, 2])
        self.assertEqual(labels[0]["box"], [0.1, 0.5, 0.3, 0.02])
        self.assertIsNone(labels[1]["box"])
        self.assertEqual([x["angle"] for x in labels], [270, 0])
        clean = snapfix_main._sanitize_figure_labels
        reversed_box = clean({"labels": [{"source": "a", "translated": "b", "box_2d": [900, 200, 700, 220]}]})
        self.assertEqual(reversed_box[0]["box"], [0.2, 0.7, 0.02, 0.2])
        pixels = clean(
            {"labels": [{"source": "a", "translated": "b", "box_2d": [1500, 100, 1700, 120], "angle": -90}]}, 1000, 2000
        )
        self.assertEqual(pixels[0]["box"], [0.1, 0.75, 0.02, 0.1])
        self.assertEqual(pixels[0]["angle"], 270)
        self.assertIn("Korean", mock_gen.await_args.args[1])
        self.assertEqual(mock_gen.await_args.args[2][1]["inlineData"]["data"], "AAAA")
        self.assertEqual(empty.status_code, 422)

    def test_photo_keywords_cleans_and_caps_terms(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        raw_keywords = ["  CN2 ", "cn2", "x"] + [f"term{i}" for i in range(40)]
        mock_gen = AsyncMock(
            return_value={
                "part": "6-pin connector",
                "equipment": "VIDA",
                "labels": ["CN2", " ", 5],
                "keywords": raw_keywords,
                "summary": "White connector.",
            }
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            response = self._post_match(
                {"image_base64": "AAAA", "manual_name": "VIDA work sheet", "locale": "ko"},
                headers={"X-Forwarded-For": "10.88.0.4"},
                url="/api/manuals/photo-keywords",
            )
        self.assertEqual(response.status_code, 200, response.text)
        body = response.json()
        self.assertEqual(body["detected"]["part"], "6-pin connector")
        self.assertEqual(body["detected"]["labels"], ["CN2"])
        self.assertNotIn("cn2", body["keywords"][1:])
        self.assertNotIn("x", body["keywords"])
        self.assertEqual(len(body["keywords"]), snapfix_main.MAX_MATCH_KEYWORDS)
        self.assertIn("Language requirement: Korean", mock_gen.await_args.args[1])

    def test_match_photo_multilingual_locale_and_target_lang(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        de_reply = {
            "detected": {
                "part": "6-poliger Sensorkabelbaum",
                "equipment": "VIDA Cooling",
                "labels": ["CN2", "PWR"],
                "summary": "Weißer Stecker am Treiberboard.",
            },
            "matches": [
                {
                    "manual": 0,
                    "page": 12,
                    "confidence_pct": 93,
                    "section_title": "Sensorkabelbaum",
                    "reason": "Das Etikett CN2 stimmt mit dem Foto überein.",
                    "cautions": ["Pin 1 muss rot sein."],
                }
            ],
        }
        mock_gen = AsyncMock(return_value=de_reply)
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            de_resp = self._post_match(
                {
                    "image_base64": "AAAA",
                    "manual_name": "VIDA Cooling work sheet",
                    "equipment": "VIDA Cooling",
                    "target_lang": "de",
                    "pages": self.PAGES,
                },
                headers={"X-Forwarded-For": "10.88.6.1"},
            )
        self.assertEqual(de_resp.status_code, 200, de_resp.text)
        de_body = de_resp.json()
        self.assertEqual(de_body["target_locale"], "de")
        self.assertEqual(de_body["matches"][0]["section_title"], "Sensorkabelbaum")
        self.assertEqual(de_body["matches"][0]["reason"], "Das Etikett CN2 stimmt mit dem Foto überein.")
        self.assertEqual(de_body["matches"][0]["cautions"], ["Pin 1 muss rot sein."])
        de_system = mock_gen.await_args.args[1]
        self.assertIn("Language requirement: German (Deutsch)", de_system)
        self.assertNotIn("Language requirement: Korean", de_system)

        # locale still works for backward compatibility (Japanese).
        mock_gen_ja = AsyncMock(return_value={"detected": {}, "matches": []})
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen_ja):
            ja_resp = self._post_match(
                {
                    "image_base64": "AAAA",
                    "locale": "ja-JP",
                    "pages": self.PAGES,
                },
                headers={"X-Forwarded-For": "10.88.6.2"},
            )
        self.assertEqual(ja_resp.status_code, 200, ja_resp.text)
        self.assertEqual(ja_resp.json()["target_locale"], "ja")
        ja_system = mock_gen_ja.await_args.args[1]
        self.assertIn("Language requirement: Japanese (日本語)", ja_system)

        # photo-keywords also accepts target_lang (Spanish).
        mock_gen_kw = AsyncMock(
            return_value={
                "part": "conector de 6 pines",
                "equipment": "VIDA",
                "labels": ["CN2"],
                "keywords": ["cn2", "sensor harness"],
                "summary": "Conector blanco junto a la placa.",
            }
        )
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen_kw):
            kw_resp = self._post_match(
                {"image_base64": "AAAA", "target_lang": "es"},
                headers={"X-Forwarded-For": "10.88.6.3"},
                url="/api/manuals/photo-keywords",
            )
        self.assertEqual(kw_resp.status_code, 200, kw_resp.text)
        kw_body = kw_resp.json()
        self.assertEqual(kw_body["target_locale"], "es")
        self.assertEqual(kw_body["detected"]["part"], "conector de 6 pines")
        self.assertIn("Language requirement: Spanish (Español)", mock_gen_kw.await_args.args[1])

    def test_match_photo_rate_limit_admin_exempt_and_free_capped(self):
        os.environ["GEMINI_API_KEY"] = "test-key"
        os.environ["DIAGNOSE_DAILY_LIMIT"] = "1"
        mock_gen = AsyncMock(return_value={"detected": {}, "matches": []})
        payload = {"image_base64": "AAAA", "pages": self.PAGES}
        limit = 1 * snapfix_main.STEP2_LIMIT_MULTIPLIER * 2
        with patch.object(snapfix_main, "_generate_json_with_gemini", new=mock_gen):
            for _ in range(limit):
                ok = self._post_match(payload, headers={"X-Forwarded-For": "10.88.0.5"})
                self.assertEqual(ok.status_code, 200, ok.text)
            limited = self._post_match(payload, headers={"X-Forwarded-For": "10.88.0.5"})
            self.assertEqual(limited.status_code, 429, limited.text)
            admin_headers = self._auth_admin()
            admin_headers["X-Forwarded-For"] = "10.88.0.5"
            for _ in range(limit + 2):
                ok = self._post_match(payload, headers=admin_headers)
                self.assertEqual(ok.status_code, 200, ok.text)


if __name__ == "__main__":
    unittest.main(verbosity=2)
