export const API_BASE = process.env.EXPO_PUBLIC_API_URL || "http://localhost:8000";

export type Mode = "maker" | "field";

export interface FollowUpQuestion {
  id?: string;
  question: string;
  options: string[];
}

export interface Step1Response {
  equipment_detected: string;
  symptom_summary: string;
  follow_up_questions: FollowUpQuestion[];
}

export interface QAPair {
  question: string;
  answer: string;
}

export interface Step2RequestPayload {
  mode: Mode;
  equipment: string;
  symptom_summary: string;
  qa_pairs: QAPair[];
}

export interface PrescriptionAction {
  label: string;
  instruction: string;
}

export interface Step2Response {
  diagnosis_id: string;
  confidence_pct: number;
  root_cause: string;
  actions: PrescriptionAction[];
  safety_note?: string | null;
}

export interface FeedbackPayload {
  diagnosis_id: string;
  equipment: string;
  solved: boolean;
  note?: string | null;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `요청이 실패했습니다 (HTTP ${res.status})`;
    try {
      const body: any = await res.json();
      if (body && body.detail) {
        message = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch (e) {
      // JSON이 아닌 오류 응답은 기본 메시지를 사용한다.
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function diagnoseStep1(params: {
  mode: Mode;
  image_base64: string;
  equipment_hint?: string;
  slicer_settings?: Record<string, unknown>;
}): Promise<Step1Response> {
  const res = await fetch(`${API_BASE}/api/diagnose/step1`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<Step1Response>(res);
}

export async function diagnoseStep2(payload: Step2RequestPayload): Promise<Step2Response> {
  const res = await fetch(`${API_BASE}/api/diagnose/step2`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<Step2Response>(res);
}

export async function submitFeedback(
  payload: FeedbackPayload
): Promise<{ ok: boolean; persisted?: boolean; id?: string | null }> {
  const res = await fetch(`${API_BASE}/api/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res);
}

/**
 * Upload a slicer .gcode / .3mf file and get the extracted settings JSON.
 * `file` is a React Native document-picker style asset ({ uri, name, mimeType }).
 */
export async function parseSlicerFile(file: {
  uri: string;
  name: string;
  mimeType?: string;
}): Promise<Record<string, unknown>> {
  const form = new FormData();
  form.append(
    "file",
    {
      uri: file.uri,
      name: file.name,
      type: file.mimeType || "application/octet-stream",
    } as unknown as Blob
  );
  const res = await fetch(`${API_BASE}/api/parse-slicer`, {
    method: "POST",
    body: form,
  });
  return parseJsonOrThrow<Record<string, unknown>>(res);
}
