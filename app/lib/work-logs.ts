import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ChecklistData, MatchPhotoResponse, Step2Response } from "./api";
import type { ManualRecord } from "./manual-library";

export const WORK_LOG_STORAGE_KEY = "partsnap_work_logs_v1";
export const WORK_LOG_MAX = 200;

export type WorkLogType = "match" | "diagnosis" | "checklist";
export type WorkLogStatus = "check" | "solved" | "unsolved";

export interface WorkLogEntry {
  id: string;
  ts: number;
  type: WorkLogType;
  manualName: string;
  equipment: string;
  detectedPart: string;
  symptom: string;
  pageOrCause: string;
  actions: string;
  cautions: string;
  status: WorkLogStatus;
  note: string;
  diagnosisId?: string;
  confidencePct?: number;
  actionList?: { label: string; instruction: string }[];
  safetyNote?: string;
  matches?: {
    page: number;
    section: string;
    confidencePct: number | null;
    reason: string;
    cautions: string[];
  }[];
  detected?: { part: string; labels: string[]; summary: string };
}

export async function loadWorkLogs(): Promise<WorkLogEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(WORK_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as WorkLogEntry[]).filter((e) => e && typeof e === "object").slice(0, WORK_LOG_MAX);
  } catch (e) {
    return [];
  }
}

async function persistLogs(list: WorkLogEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(WORK_LOG_STORAGE_KEY, JSON.stringify(list.slice(0, WORK_LOG_MAX)));
  } catch (e) {
    // 저장 실패해도 화면 흐름은 막지 않는다.
  }
}

export async function addWorkLog(entry: Partial<WorkLogEntry> & { type: WorkLogType }): Promise<WorkLogEntry> {
  const record: WorkLogEntry = {
    id: "log-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    ts: Date.now(),
    manualName: "",
    equipment: "",
    detectedPart: "",
    symptom: "",
    pageOrCause: "",
    actions: "",
    cautions: "",
    status: "check",
    note: "",
    ...entry,
  };
  const list = await loadWorkLogs();
  list.unshift(record);
  await persistLogs(list.slice(0, WORK_LOG_MAX));
  return record;
}

export async function updateWorkLogStatus(id: string, status: WorkLogStatus, note?: string): Promise<void> {
  const list = await loadWorkLogs();
  const next = list.map((entry) =>
    entry.id === id ? { ...entry, status, note: note !== undefined ? note : entry.note } : entry
  );
  await persistLogs(next);
}

export async function clearWorkLogs(): Promise<void> {
  try {
    await AsyncStorage.removeItem(WORK_LOG_STORAGE_KEY);
  } catch (e) {
    // ignore
  }
}

export function buildMatchWorkLog(manual: ManualRecord | null, result: MatchPhotoResponse): WorkLogEntry {
  const det = result.detected || ({} as MatchPhotoResponse["detected"]);
  const matches = (result.matches || []).slice(0, 3).map((m) => {
    const conf =
      m.confidence_pct === null || m.confidence_pct === undefined || isNaN(Number(m.confidence_pct))
        ? null
        : Math.round(Number(m.confidence_pct));
    return {
      page: Number(m.page) || 1,
      section: m.section_title || "",
      confidencePct: conf,
      reason: m.reason || "",
      cautions: Array.isArray(m.cautions) ? m.cautions.slice() : [],
    };
  });
  const labels = Array.isArray(det.labels) ? det.labels : [];
  const detectedPart = det.part || labels.join(", ") || det.summary || "";
  const pageText = matches
    .map(
      (m, i) =>
        `${i + 1}) p.${m.page}${m.section ? " · " + m.section : ""}` +
        (m.confidencePct !== null ? ` (${m.confidencePct}%)` : "")
    )
    .join("\n");
  const seen: Record<string, boolean> = {};
  const cautions: string[] = [];
  matches.forEach((m) => {
    (m.cautions || []).forEach((c) => {
      const text = String(c || "").trim();
      if (!text || seen[text]) return;
      seen[text] = true;
      cautions.push(text);
    });
  });
  return {
    id: "log-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    ts: Date.now(),
    type: "match",
    manualName: result.manual_name && result.manual_name !== "(not provided)" ? result.manual_name : manual?.name || "",
    equipment: (manual && manual.equipment) || det.equipment || "",
    detectedPart,
    symptom: det.summary || "",
    pageOrCause: pageText,
    actions: matches.map((m) => m.reason).filter(Boolean).join("\n"),
    cautions: cautions.join("\n"),
    status: "check",
    note: labels.length ? labels.join(", ") : "",
    matches,
    detected: { part: det.part || "", labels, summary: det.summary || "" },
  };
}

export function buildChecklistWorkLog(manual: ManualRecord | null, data: ChecklistData): WorkLogEntry {
  const flow = (data.flowchart || [])
    .map((s) => `${s.step_num}. ${s.stage_title}${s.key_check ? " — " + s.key_check : ""}`)
    .join("\n");
  const items = (data.checklist || [])
    .map((c, i) => `${i + 1}. ${c.item}${c.spec_or_target ? " (" + c.spec_or_target + ")" : ""}`)
    .join("\n");
  const cautions = (data.flowchart || [])
    .map((s) => (s.caution || "").trim())
    .filter(Boolean);
  return {
    id: "log-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    ts: Date.now(),
    type: "checklist",
    manualName: manual?.name || "",
    equipment: manual?.equipment || "",
    detectedPart: data.title || "",
    symptom: "",
    pageOrCause: flow,
    actions: items,
    cautions: cautions.join("\n"),
    status: "check",
    note: "",
  };
}

export function buildDiagnosisWorkLog(
  equipment: string,
  symptom: string,
  result: Step2Response,
  manualName?: string
): WorkLogEntry {
  const actionList = (Array.isArray(result.actions) ? result.actions : []).map((a) => ({
    label: a?.label || "",
    instruction: a?.instruction || "",
  }));
  const actionsText = actionList
    .map((a, i) => `${i + 1}. ${a.label ? a.label + (a.instruction ? " — " : "") : ""}${a.instruction}`)
    .join("\n");
  return {
    id: "log-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    ts: Date.now(),
    type: "diagnosis",
    manualName: manualName || "",
    equipment: equipment || "",
    detectedPart: equipment || "",
    symptom: symptom || "",
    pageOrCause: result.root_cause || "",
    actions: actionsText,
    cautions: result.safety_note || "",
    status: "check",
    note: "",
    diagnosisId: result.diagnosis_id || "",
    confidencePct: Math.max(0, Math.min(100, Math.round(Number(result.confidence_pct) || 0))),
    actionList,
    safetyNote: result.safety_note || "",
  };
}
