import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Mode, Step2Response } from "./api";

export type FixStatus = "pending" | "solved" | "unsolved";

export interface EquipmentProfile {
  id: string;
  mode: Mode;
  name: string;
  material_or_spec: string | null;
  created_at: string;
  updated_at: string;
}

export interface DiagnosisLog {
  id: string;
  equipment_id: string | null;
  equipment_name: string;
  mode: Mode;
  symptom_summary: string;
  confidence_pct: number;
  root_cause: string;
  prescription: Step2Response | null;
  status: FixStatus;
  note: string | null;
  created_at: string;
  updated_at: string;
}

const PROFILES_KEY = "snapfix.equipment_profiles.v1";
const LOGS_KEY = "snapfix.diagnosis_logs.v1";

async function readList<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch (e) {
    return [];
  }
}

async function writeList<T>(key: string, list: T[]): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(list));
  } catch (e) {
    // 저장에 실패해도 진단 화면 흐름은 막지 않는다.
  }
}

export async function loadEquipmentProfiles(): Promise<EquipmentProfile[]> {
  return readList<EquipmentProfile>(PROFILES_KEY);
}

export async function loadDiagnosisLogs(): Promise<DiagnosisLog[]> {
  return readList<DiagnosisLog>(LOGS_KEY);
}

export interface SaveDiagnosisInput {
  id: string;
  equipment: string;
  mode: Mode;
  symptomSummary?: string;
  result: Step2Response;
  status: FixStatus;
  note?: string | null;
}

/**
 * Saves (or updates) one diagnosis in the device-local Equipment Fix DB.
 * The equipment profile is created on first sight and reused afterwards,
 * mirroring the equipment_profiles / diagnoses tables in supabase/schema.sql.
 */
export async function saveDiagnosisLog(input: SaveDiagnosisInput): Promise<DiagnosisLog> {
  const now = new Date().toISOString();
  const [profiles, logs] = await Promise.all([
    loadEquipmentProfiles(),
    loadDiagnosisLogs(),
  ]);

  const equipmentName = (input.equipment || "").trim() || "장비 미상";
  const existingProfile = profiles.find(
    (p) => p.mode === input.mode && p.name.trim().toLowerCase() === equipmentName.toLowerCase()
  );
  const profile: EquipmentProfile = existingProfile
    ? { ...existingProfile, updated_at: now }
    : {
        id: `eq-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        mode: input.mode,
        name: equipmentName,
        material_or_spec: null,
        created_at: now,
        updated_at: now,
      };
  const nextProfiles = existingProfile
    ? profiles.map((p) => (p.id === profile.id ? profile : p))
    : [profile, ...profiles];

  const existingLog = logs.find((l) => l.id === input.id);
  const confidence = Math.max(
    0,
    Math.min(100, Math.round(Number(input.result.confidence_pct) || 0))
  );
  // 다시 보기로 들어온 경우처럼 '확인 중' 저장이 이미 정해진 해결 상태를 덮어쓰지 않게 한다.
  const status: FixStatus =
    existingLog && existingLog.status !== "pending" && input.status === "pending"
      ? existingLog.status
      : input.status;

  const log: DiagnosisLog = {
    id: input.id,
    equipment_id: profile.id,
    equipment_name: equipmentName,
    mode: input.mode,
    symptom_summary: input.symptomSummary ?? existingLog?.symptom_summary ?? "",
    confidence_pct: confidence,
    root_cause: input.result.root_cause || existingLog?.root_cause || "",
    prescription: input.result,
    status,
    note: input.note ?? existingLog?.note ?? null,
    created_at: existingLog?.created_at ?? now,
    updated_at: now,
  };
  const nextLogs = existingLog
    ? logs.map((l) => (l.id === log.id ? log : l))
    : [log, ...logs];

  await Promise.all([
    writeList(PROFILES_KEY, nextProfiles),
    writeList(LOGS_KEY, nextLogs),
  ]);
  return log;
}

export async function deleteDiagnosisLog(id: string): Promise<void> {
  const logs = await loadDiagnosisLogs();
  await writeList(
    LOGS_KEY,
    logs.filter((l) => l.id !== id)
  );
}
