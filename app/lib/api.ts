import { getDeviceId } from "./device";
import type { Locale } from "./i18n";

export const DEFAULT_API_BASE = "https://snapfix-mvp.vercel.app";
export const API_BASE = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_BASE).replace(/\/+$/, "");

export type Mode = "maker" | "field";

/** Unified equipment diagnostics flow uses "field"; "maker" stays accepted for legacy clients. */
export const DEFAULT_MODE: Mode = "field";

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
  image_base64?: string;
  image_mime_type?: string;
  manual_context?: string;
  manual_document_id?: string;
  locale?: Locale;
}

export interface ManualPage {
  page: number;
  text: string;
}

export interface ParsedManual {
  filename: string;
  page_count: number;
  char_count: number;
  manual_context: string;
  /** Per-page text (<= 2,000 chars each, 100,000 chars total) for photo matching. */
  pages?: ManualPage[];
  pages_char_count?: number;
}

export interface TesterStatus {
  active: boolean;
  plan: string | null;
  expires_at: string | null;
  days_remaining: number;
  code?: string;
  storage?: string;
}

export interface TesterRedeemResponse {
  valid: boolean;
  plan: string;
  code: string;
  device_id: string;
  expires_at: string;
  days_remaining: number;
  storage?: string;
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
  symptom_summary?: string | null;
  root_cause?: string | null;
  actions?: PrescriptionAction[] | null;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function parseJsonOrThrow<T>(res: Response, locale: string = "en"): Promise<T> {
  if (!res.ok) {
    let message =
      locale === "ko"
        ? `요청이 실패했습니다 (HTTP ${res.status})`
        : `Request failed (HTTP ${res.status})`;
    try {
      const body: any = await res.json();
      if (body && body.detail) {
        message = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch (e) {
      // JSON이 아닌 오류 응답은 기본 메시지를 사용한다.
    }
    throw new ApiError(message, res.status);
  }
  return (await res.json()) as T;
}

export async function diagnoseStep1(params: {
  mode: Mode;
  image_base64: string;
  equipment_hint?: string;
  symptom_summary?: string;
  slicer_settings?: Record<string, unknown>;
  manual_context?: string;
  manual_document_id?: string;
  locale?: Locale;
}): Promise<Step1Response> {
  const deviceId = await getDeviceId();
  const res = await fetch(`${API_BASE}/api/diagnose/step1`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": deviceId },
    body: JSON.stringify(params),
  });
  return parseJsonOrThrow<Step1Response>(res, params.locale ?? "en");
}

export async function diagnoseStep2(payload: Step2RequestPayload): Promise<Step2Response> {
  const deviceId = await getDeviceId();
  const res = await fetch(`${API_BASE}/api/diagnose/step2`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": deviceId },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<Step2Response>(res, payload.locale ?? "en");
}

/** Redeem a 30-day tester code for this device (`POST /api/codes/redeem`). */
export async function redeemTesterCode(
  code: string,
  email?: string,
  locale: Locale = "en"
): Promise<TesterRedeemResponse> {
  const deviceId = await getDeviceId();
  const trimmedEmail = email ? email.trim() : "";
  const res = await fetch(`${API_BASE}/api/codes/redeem`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code: code.trim().toUpperCase(),
      device_id: deviceId,
      email: trimmedEmail ? trimmedEmail : null,
    }),
  });
  return parseJsonOrThrow<TesterRedeemResponse>(res, locale);
}

/** Check whether this device currently has an active tester pass (`GET /api/codes/status`). */
export async function getTesterStatus(locale: Locale = "en"): Promise<TesterStatus> {
  const deviceId = await getDeviceId();
  const res = await fetch(
    `${API_BASE}/api/codes/status?device_id=${encodeURIComponent(deviceId)}`,
    { method: "GET" }
  );
  return parseJsonOrThrow<TesterStatus>(res, locale);
}

export async function submitFeedback(
  payload: FeedbackPayload,
  locale: Locale = "en"
): Promise<{ ok: boolean; persisted?: boolean; id?: string | null }> {
  const res = await fetch(`${API_BASE}/api/feedback`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow(res, locale);
}

/**
 * Upload a slicer .gcode / .3mf file and get the extracted settings JSON.
 * `file` is a React Native document-picker style asset ({ uri, name, mimeType }).
 */
export async function parseSlicerFile(
  file: {
    uri: string;
    name: string;
    mimeType?: string;
  },
  locale: Locale = "en"
): Promise<Record<string, unknown>> {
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
  return parseJsonOrThrow<Record<string, unknown>>(res, locale);
}

/**
 * Upload a PDF service manual and get page-tagged text for manual-grounded diagnosis.
 * Requires an active 30-day tester pass on this device (X-Device-Id).
 */
export async function parseManualFile(
  file: {
    uri: string;
    name: string;
    mimeType?: string;
  },
  locale: Locale = "en"
): Promise<ParsedManual> {
  const deviceId = await getDeviceId();
  const form = new FormData();
  form.append(
    "file",
    {
      uri: file.uri,
      name: file.name,
      type: file.mimeType || "application/pdf",
    } as unknown as Blob
  );
  const res = await fetch(`${API_BASE}/api/parse-manual`, {
    method: "POST",
    headers: { "X-Device-Id": deviceId },
    body: form,
  });
  return parseJsonOrThrow<ParsedManual>(res, locale);
}

// ---------------------------------------------------------------------------
// PartSnap: manual library photo matching, page translation, checklist
// ---------------------------------------------------------------------------

export interface PhotoDetected {
  part: string;
  equipment: string;
  labels: string[];
  summary: string;
}

export interface PhotoKeywordsResponse {
  detected: PhotoDetected;
  keywords: string[];
  target_locale?: string;
}

export interface MatchPhotoPageInput {
  manual: number;
  page: number;
  text: string;
}

export interface MatchPhotoMatch {
  manual: number;
  page: number;
  confidence_pct: number | null;
  section_title: string;
  reason: string;
  cautions: string[];
}

export interface MatchPhotoResponse {
  detected: PhotoDetected;
  matches: MatchPhotoMatch[];
  pages_considered?: number;
  manual_name?: string;
  target_locale?: string;
}

export interface ChecklistStage {
  step_num: number;
  stage_title: string;
  summary: string;
  key_check: string;
  caution: string | null;
  page_number: number | null;
}

export interface ChecklistItem {
  id: string;
  stage: string;
  item: string;
  spec_or_target: string;
  critical: boolean;
  page_number: number | null;
}

export interface ChecklistData {
  title: string;
  flowchart: ChecklistStage[];
  checklist: ChecklistItem[];
  target_locale?: string;
}

export interface TranslatePageResponse {
  page_number?: number | null;
  target_locale?: string;
  translated_text: string;
  translated_blocks?: { id: number | string; translated: string }[];
  key_terms: string[];
}

/** Step 1 for large manuals: what is in the photo and which terms to search for. */
export async function extractPhotoKeywords(
  params: {
    image_base64: string;
    image_mime_type?: string;
    manual_name?: string;
    equipment?: string;
    target_lang?: string;
  },
  locale: string = "en"
): Promise<PhotoKeywordsResponse> {
  const deviceId = await getDeviceId();
  const res = await fetch(`${API_BASE}/api/manuals/photo-keywords`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": deviceId },
    body: JSON.stringify({ ...params, locale: params.target_lang || locale }),
  });
  return parseJsonOrThrow<PhotoKeywordsResponse>(res, locale);
}

/** Step 2: rank up to 3 manual pages for the photographed part, with reasons and cautions. */
export async function matchPhotoPages(
  params: {
    image_base64: string;
    image_mime_type?: string;
    manual_name?: string;
    equipment?: string;
    target_lang?: string;
    pages: MatchPhotoPageInput[];
    detected?: PhotoDetected | null;
  },
  locale: string = "en"
): Promise<MatchPhotoResponse> {
  const deviceId = await getDeviceId();
  const res = await fetch(`${API_BASE}/api/manuals/match-photo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": deviceId },
    body: JSON.stringify({ ...params, locale: params.target_lang || locale }),
  });
  return parseJsonOrThrow<MatchPhotoResponse>(res, locale);
}

/** Translate one manual page (plain text) into the selected target language. */
export async function translateManualPage(
  params: {
    text?: string;
    blocks?: { id: number | string; text: string }[];
    page_number?: number | null;
    target_lang: string;
    equipment?: string;
  },
  locale: string = "en"
): Promise<TranslatePageResponse> {
  const deviceId = await getDeviceId();
  const res = await fetch(`${API_BASE}/api/manuals/translate-page`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": deviceId },
    body: JSON.stringify({ ...params, target_locale: params.target_lang, locale: params.target_lang }),
  });
  return parseJsonOrThrow<TranslatePageResponse>(res, locale);
}

/** Build the installation flowchart and field checklist from a manual excerpt. */
export async function buildManualChecklist(
  params: { manual_context: string; equipment?: string; target_lang: string },
  locale: string = "en"
): Promise<ChecklistData> {
  const deviceId = await getDeviceId();
  const res = await fetch(`${API_BASE}/api/manuals/checklist`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": deviceId },
    body: JSON.stringify({ ...params, locale: params.target_lang }),
  });
  return parseJsonOrThrow<ChecklistData>(res, locale);
}

/** Translate an existing flowchart & checklist in place without re-reading the manual. */
export async function translateChecklist(
  params: { checklist_data: ChecklistData; target_lang: string },
  locale: string = "en"
): Promise<ChecklistData> {
  const deviceId = await getDeviceId();
  const res = await fetch(`${API_BASE}/api/manuals/translate-checklist`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": deviceId },
    body: JSON.stringify({ ...params, locale: params.target_lang }),
  });
  return parseJsonOrThrow<ChecklistData>(res, locale);
}
