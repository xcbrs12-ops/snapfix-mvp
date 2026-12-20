import base64
import json
import os
from typing import Literal, Optional
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from openai import OpenAI

app = FastAPI(title="SnapFix Diagnosis API")
client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))


class Step1Request(BaseModel):
    mode: Literal["maker", "field"]
    image_base64: str
    equipment_hint: Optional[str] = None
    slicer_settings: Optional[dict] = None


class Step2Request(BaseModel):
    mode: Literal["maker", "field"]
    equipment: str
    symptom_summary: str
    qa_pairs: list[dict]  # [{"question": "...", "answer": "..."}]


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
"""


@app.post("/api/diagnose/step1")
async def diagnose_step1(req: Step1Request):
    try:
        user_text = f"Mode: {req.mode}\nEquipment hint: {req.equipment_hint or 'unknown'}"
        if req.slicer_settings:
            user_text += f"\nSlicer settings: {json.dumps(req.slicer_settings)}"

        resp = client.chat.completions.create(
            model="gpt-4o",
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT_STEP1},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": user_text},
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/jpeg;base64,{req.image_base64}"},
                        },
                    ],
                },
            ],
        )
        return json.loads(resp.choices[0].message.content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/diagnose/step2")
async def diagnose_step2(req: Step2Request):
    try:
        prompt = (
            f"Mode: {req.mode}\n"
            f"Equipment: {req.equipment}\n"
            f"Symptom: {req.symptom_summary}\n"
            f"Follow-up answers: {json.dumps(req.qa_pairs, ensure_ascii=False)}"
        )
        resp = client.chat.completions.create(
            model="gpt-4o",
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT_STEP2},
                {"role": "user", "content": prompt},
            ],
        )
        return json.loads(resp.choices[0].message.content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
