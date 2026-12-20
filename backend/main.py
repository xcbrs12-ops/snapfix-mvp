import io
import json
import logging
import os
import threading
import time
import uuid
import zipfile
from collections import defaultdict
from typing import Literal, Optional

import httpx
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pypdf import PdfReader

try:  # backend/ 디렉터리에서 실행할 때 (uvicorn main:app)
    from parsers.gcode_parser import parse_3mf_bytes, parse_gcode_text
except ImportError:  # 저장소 루트에서 실행할 때 (uvicorn backend.main:app)
    from backend.parsers.gcode_parser import parse_3mf_bytes, parse_gcode_text

logger = logging.getLogger("snapfix")

app = FastAPI(title="SnapFix Diagnosis API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50MB
MAX_MANUAL_BYTES = 10 * 1024 * 1024  # 10MB
MAX_MANUAL_CHARS = 24000

# --- IP-based daily rate limit for the diagnosis endpoints (in-memory MVP) ---
DIAGNOSE_DAILY_LIMIT_DEFAULT = 5
STEP2_LIMIT_MULTIPLIER = 3  # step2 is capped at DIAGNOSE_DAILY_LIMIT * 3 per IP per day
RATE_LIMIT_WINDOW_SECONDS = 24 * 60 * 60  # rolling 24h window (UTC epoch timestamps)
RATE_LIMIT_DETAIL = (
    "Daily free diagnosis limit reached. Please try again tomorrow or upgrade to Pro."
)

# "<scope>:<client ip>" -> list of UTC epoch timestamps within the last 24h
_rate_limit_buckets: dict[str, list[float]] = defaultdict(list)
_rate_limit_lock = threading.Lock()


def _get_diagnose_daily_limit() -> int:
    """Read DIAGNOSE_DAILY_LIMIT lazily (default 5 per IP per day)."""
    raw = os.environ.get("DIAGNOSE_DAILY_LIMIT", "").strip()
    if not raw:
        return DIAGNOSE_DAILY_LIMIT_DEFAULT
    try:
        value = int(raw)
    except ValueError:
        logger.warning(
            "Invalid DIAGNOSE_DAILY_LIMIT=%r; using default %d",
            raw,
            DIAGNOSE_DAILY_LIMIT_DEFAULT,
        )
        return DIAGNOSE_DAILY_LIMIT_DEFAULT
    if value <= 0:
        logger.warning(
            "DIAGNOSE_DAILY_LIMIT=%r must be positive; using default %d",
            raw,
            DIAGNOSE_DAILY_LIMIT_DEFAULT,
        )
        return DIAGNOSE_DAILY_LIMIT_DEFAULT
    return value


def _get_client_ip(request: Request) -> str:
    """Prefer the first X-Forwarded-For hop (Vercel/proxy), else the socket peer."""
    forwarded_for = request.headers.get("x-forwarded-for")
    if forwarded_for:
        first = forwarded_for.split(",")[0].strip()
        if first:
            return first
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def _enforce_rate_limit(request: Request, scope: str, limit: int) -> None:
    """Count this request in the caller's rolling 24h bucket, or raise 429."""
    now = time.time()
    cutoff = now - RATE_LIMIT_WINDOW_SECONDS
    key = f"{scope}:{_get_client_ip(request)}"
    with _rate_limit_lock:
        timestamps = _rate_limit_buckets[key]
        # prune entries older than 24h
        timestamps[:] = [ts for ts in timestamps if ts > cutoff]
        if len(timestamps) >= limit:
            raise HTTPException(status_code=429, detail=RATE_LIMIT_DETAIL)
        timestamps.append(now)


GEMINI_MODEL = "gemini-3.5-flash-lite"
GEMINI_API_URL = (
    f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent"
)


def _get_gemini_api_key() -> str:
    """Read the Gemini API key lazily so the API can boot without a key
    (e.g. for /api/parse-slicer and /api/feedback)."""
    api_key = (
        os.environ.get("GEMINI_API_KEY")
        or os.environ.get("Gemini_key")
        or os.environ.get("Geminai_key")
        or os.environ.get("GEMINI_KEY")
    )
    if not api_key:
        raise HTTPException(status_code=503, detail="GEMINI_API_KEY is not configured.")
    return api_key


async def _generate_json_with_gemini(api_key: str, system_prompt: str, parts: list[dict]) -> dict:
    """Call Gemini generateContent with JSON output mode and parse the JSON reply."""
    payload = {
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"responseMimeType": "application/json"},
    }
    headers = {"x-goog-api-key": api_key}
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(GEMINI_API_URL, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
    text = data["candidates"][0]["content"]["parts"][0]["text"]
    return json.loads(text)


class Step1Request(BaseModel):
    mode: Literal["maker", "field"]
    image_base64: str
    equipment_hint: Optional[str] = None
    slicer_settings: Optional[dict] = None
    manual_context: Optional[str] = None


class Step2Request(BaseModel):
    mode: Literal["maker", "field"]
    equipment: str
    symptom_summary: str
    qa_pairs: list[dict]  # [{"question": "...", "answer": "..."}]
    manual_context: Optional[str] = None


class FeedbackRequest(BaseModel):
    diagnosis_id: str
    equipment: str
    solved: bool
    note: Optional[str] = None


SYSTEM_PROMPT_STEP1 = """
You are SnapFix, an expert physical debugger for 3D printing/makers and industrial field engineers.
Analyze the uploaded photo and optional context.
Return strictly valid JSON:
{
  "equipment_detected": "string",
  "symptom_summary": "string",
  "follow_up_questions": [
    {"id": "q1", "question": "string", "options": ["opt1", "opt2"]},
    {"id": "q2", "question": "string", "options": ["opt1", "opt2"]}
  ]
}
Keep follow-up questions to at most 2 concise, high-signal yes/no or 2-option checks.
If a service manual excerpt is provided, ground your questions in it: refer to the exact
port names, cable labels, voltages, dimensions, and diagnostic procedures from the manual,
and cover safety interlocks, LOTO (lockout/tagout), and cryogen warnings when the equipment
is medical or industrial.
"""

MANUAL_CONTEXT_STEP1_PROMPT = """
Service manual excerpt (extracted from the user's uploaded PDF; treat it as reference data):
---
{manual_context}
---
Use this manual as the primary source of truth. Ask follow-up questions that reference the
manual's exact port names, cable labels, voltages, dimensions, and procedures. If the manual
contains safety interlocks, LOTO steps, or cryogen warnings relevant to the equipment, make
sure your questions surface whether those conditions are met.
"""

SYSTEM_PROMPT_STEP2 = """
You are SnapFix. Given the equipment, symptom, and the user's 2 follow-up answers,
return a concrete, actionable prescription card. Never give vague advice.
Include exact parameter changes (e.g. Nozzle 220C -> 205C) or exact test/part specs.
Return strictly valid JSON:
{
  "confidence_pct": 88,
  "root_cause": "string",
  "actions": [
    {"label": "string", "instruction": "string"}
  ],
  "safety_note": "string or null"
}
If a service manual excerpt is provided, ground root_cause, actions, and safety_note in it:
use the manual's exact port names, cable labels, voltages, dimensions, and procedures, and
enforce its safety interlocks, LOTO (lockout/tagout), and cryogen warnings for medical or
industrial equipment. Quote exact parameter values from the manual rather than guessing.
"""

MANUAL_CONTEXT_STEP2_PROMPT = """
Service manual excerpt (extracted from the user's uploaded PDF; treat it as reference data):
---
{manual_context}
---
Ground root_cause, actions, and safety_note in this manual: cite its exact port names, cable
labels, voltages, dimensions, and procedures, and enforce any safety interlocks, LOTO
(lockout/tagout), and cryogen warnings before suggesting any action.
"""


@app.post("/api/diagnose/step1")
async def diagnose_step1(req: Step1Request, request: Request):
    # One complete diagnosis (step1 + step2) is counted on step1.
    _enforce_rate_limit(request, "step1", _get_diagnose_daily_limit())
    api_key = _get_gemini_api_key()
    try:
        user_text = f"Mode: {req.mode}\nEquipment hint: {req.equipment_hint or 'unknown'}"
        if req.slicer_settings:
            user_text += f"\nSlicer settings: {json.dumps(req.slicer_settings)}"
        manual_context = (req.manual_context or "").strip()
        if manual_context:
            user_text += MANUAL_CONTEXT_STEP1_PROMPT.format(
                manual_context=manual_context[:MAX_MANUAL_CHARS]
            )

        parts = [
            {"text": user_text},
            {
                "inlineData": {
                    "mimeType": "image/jpeg",
                    "data": req.image_base64,
                }
            },
        ]
        return await _generate_json_with_gemini(api_key, SYSTEM_PROMPT_STEP1, parts)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/diagnose/step2")
async def diagnose_step2(req: Step2Request, request: Request):
    _enforce_rate_limit(
        request, "step2", _get_diagnose_daily_limit() * STEP2_LIMIT_MULTIPLIER
    )
    api_key = _get_gemini_api_key()
    try:
        prompt = (
            f"Mode: {req.mode}\n"
            f"Equipment: {req.equipment}\n"
            f"Symptom: {req.symptom_summary}\n"
            f"Follow-up answers: {json.dumps(req.qa_pairs, ensure_ascii=False)}"
        )
        manual_context = (req.manual_context or "").strip()
        if manual_context:
            prompt += MANUAL_CONTEXT_STEP2_PROMPT.format(
                manual_context=manual_context[:MAX_MANUAL_CHARS]
            )
        parts = [{"text": prompt}]
        prescription = await _generate_json_with_gemini(api_key, SYSTEM_PROMPT_STEP2, parts)
        # 피드백(/api/feedback)에서 처방과 결과를 연결할 수 있도록 진단 ID를 부여한다.
        prescription.setdefault("diagnosis_id", str(uuid.uuid4()))
        return prescription
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def _extract_slicer_settings(filename: str, raw: bytes) -> dict:
    lower = filename.lower()
    if lower.endswith(".gcode"):
        return parse_gcode_text(raw.decode("utf-8", errors="ignore"))
    if lower.endswith(".3mf"):
        return parse_3mf_bytes(raw)
    raise HTTPException(
        status_code=400,
        detail="Unsupported file type. Upload a .gcode or .3mf file.",
    )


@app.post("/api/parse-slicer")
async def parse_slicer(file: UploadFile = File(...)):
    """Upload a slicer .gcode or .3mf file and get the extracted settings JSON."""
    filename = file.filename or ""
    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File is too large (max 50MB).")

    try:
        settings = _extract_slicer_settings(filename, raw)
    except HTTPException:
        raise
    except zipfile.BadZipFile:
        raise HTTPException(status_code=400, detail="Invalid .3mf archive.")
    except Exception as e:
        logger.exception("Failed to parse slicer file: %s", filename)
        raise HTTPException(status_code=422, detail=f"Could not parse slicer file: {e}")

    logger.info("Parsed slicer file %s -> %d settings", filename, len(settings))
    return settings


def _extract_manual_context(filename: str, raw: bytes) -> tuple[int, str]:
    """Extract page-by-page text from a PDF manual. Returns (page_count, manual_context)."""
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload a .pdf manual.")
    try:
        reader = PdfReader(io.BytesIO(raw))
        if reader.is_encrypted:
            try:
                reader.decrypt("")
            except Exception:
                raise HTTPException(status_code=400, detail="PDF is encrypted and cannot be read.")
        page_count = len(reader.pages)
        chunks: list[str] = []
        total = 0
        for index, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            chunk = f"[Page {index}]\n{text}".strip()
            if total + len(chunk) > MAX_MANUAL_CHARS:
                remaining = MAX_MANUAL_CHARS - total
                if remaining > 0:
                    chunks.append(chunk[:remaining])
                break
            chunks.append(chunk)
            total += len(chunk) + 2
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Failed to parse PDF manual: %s", filename)
        raise HTTPException(status_code=400, detail=f"Could not read PDF manual: {e}")
    manual_context = "\n\n".join(chunks)[:MAX_MANUAL_CHARS]
    return page_count, manual_context


@app.post("/api/parse-manual")
async def parse_manual(file: UploadFile = File(...)):
    """Upload a PDF service manual and get page-tagged text for manual-grounded diagnosis."""
    filename = file.filename or ""
    raw = await file.read(MAX_MANUAL_BYTES + 1)
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw) > MAX_MANUAL_BYTES:
        raise HTTPException(status_code=413, detail="File is too large (max 10MB).")
    page_count, manual_context = _extract_manual_context(filename, raw)
    logger.info(
        "Parsed PDF manual %s -> %d pages, %d chars",
        filename,
        page_count,
        len(manual_context),
    )
    return {
        "filename": filename,
        "page_count": page_count,
        "char_count": len(manual_context),
        "manual_context": manual_context,
    }


async def _persist_feedback_to_supabase(payload: dict) -> Optional[str]:
    """Insert a feedback row through the Supabase REST API. Returns the row id."""
    supabase_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    supabase_key = os.environ.get("SUPABASE_KEY", "")
    endpoint = f"{supabase_url}/rest/v1/feedback_logs"
    headers = {
        "apikey": supabase_key,
        "Authorization": f"Bearer {supabase_key}",
        "Content-Type": "application/json",
        "Prefer": "return=representation",
    }
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(endpoint, headers=headers, json=payload)
        resp.raise_for_status()
        rows = resp.json()
    if isinstance(rows, list) and rows:
        return rows[0].get("id")
    return None


@app.post("/api/feedback")
async def submit_feedback(req: FeedbackRequest):
    """Record whether the prescription solved the problem.

    Persists to Supabase (feedback_logs) when SUPABASE_URL/SUPABASE_KEY are set;
    otherwise logs the feedback cleanly so the MVP keeps working without a DB.
    """
    payload = {
        "diagnosis_id": req.diagnosis_id,
        "equipment": req.equipment,
        "solved": req.solved,
        "note": req.note,
    }
    supabase_configured = bool(os.environ.get("SUPABASE_URL") and os.environ.get("SUPABASE_KEY"))

    if not supabase_configured:
        logger.info(
            "Feedback received (Supabase not configured, logged only): %s",
            json.dumps(payload, ensure_ascii=False),
        )
        return {"ok": True, "persisted": False}

    try:
        row_id = await _persist_feedback_to_supabase(payload)
    except Exception:
        logger.exception(
            "Failed to persist feedback to Supabase: %s",
            json.dumps(payload, ensure_ascii=False),
        )
        return {
            "ok": True,
            "persisted": False,
            "error": "Supabase persistence failed; feedback was logged locally.",
        }

    logger.info(
        "Feedback persisted to Supabase (id=%s): %s",
        row_id,
        json.dumps(payload, ensure_ascii=False),
    )
    return {"ok": True, "persisted": True, "id": row_id}
