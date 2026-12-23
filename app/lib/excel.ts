import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as XLSX from "xlsx";
import type { ChecklistData } from "./api";
import { canonicalTargetLang } from "./languages";
import { xlText } from "./export-i18n";
import type { WorkLogEntry } from "./work-logs";

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export interface SheetSpec {
  name: string;
  rows: (string | number | null | undefined)[][];
  autofilterRow?: number;
}

export interface ExportResult {
  filename: string;
  uri: string;
  shared: boolean;
}

function pad2(n: number): string {
  return (n < 10 ? "0" : "") + n;
}

export function formatLogDateTime(ts: number): string {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "";
  return (
    d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " +
    pad2(d.getHours()) + ":" + pad2(d.getMinutes())
  );
}

export function formatFileStamp(d: Date = new Date()): string {
  return (
    d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + "-" +
    pad2(d.getHours()) + pad2(d.getMinutes())
  );
}

function safeSheetName(name: string): string {
  let s = String(name || "Sheet").replace(/[\\\/\?\*\[\]:]/g, " ").trim();
  if (!s) s = "Sheet";
  if (s.length > 31) s = s.slice(0, 31);
  return s;
}

function displayWidth(text: string | number | null | undefined): number {
  const s = String(text === null || text === undefined ? "" : text);
  let maxW = 0;
  s.split(/\r?\n/).forEach((line) => {
    let w = 0;
    for (let i = 0; i < line.length; i++) {
      const code = line.charCodeAt(i);
      const wide =
        code >= 0x1100 &&
        (code <= 0x115f ||
          code === 0x2329 ||
          code === 0x232a ||
          (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) ||
          (code >= 0xac00 && code <= 0xd7a3) ||
          (code >= 0xf900 && code <= 0xfaff) ||
          (code >= 0xfe30 && code <= 0xfe6f) ||
          (code >= 0xff00 && code <= 0xff60) ||
          (code >= 0xffe0 && code <= 0xffe6));
      w += wide ? 2 : 1;
    }
    if (w > maxW) maxW = w;
  });
  return maxW;
}

function autoFitCols(rows: (string | number | null | undefined)[][]): { wch: number }[] {
  const widths: number[] = [];
  (rows || []).forEach((row) => {
    (row || []).forEach((cell, c) => {
      const w = displayWidth(cell);
      if (!widths[c] || w > widths[c]) widths[c] = w;
    });
  });
  return widths.map((w) => ({ wch: Math.max(8, Math.min(60, (w || 0) + 2)) }));
}

function autoRowHeights(rows: (string | number | null | undefined)[][]): ({ hpt: number } | null)[] {
  return (rows || []).map((row) => {
    let lines = 1;
    (row || []).forEach((cell) => {
      const n = String(cell === null || cell === undefined ? "" : cell).split(/\r?\n/).length;
      if (n > lines) lines = n;
    });
    return lines > 1 ? { hpt: Math.min(400, lines * 15 + 4) } : null;
  });
}

/** Pure-JS base64 encoder (no atob/btoa/Buffer dependency in Hermes). */
export function bytesToBase64(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += alphabet[b0 >> 2];
    out += alphabet[((b0 & 3) << 4) | (b1 >> 4)];
    out += i + 1 < bytes.length ? alphabet[((b1 & 15) << 2) | (b2 >> 6)] : "=";
    out += i + 2 < bytes.length ? alphabet[b2 & 63] : "=";
  }
  return out;
}

/** Build the xlsx bytes for the given sheets (exported for tests). */
export function buildWorkbookBytes(sheets: SheetSpec[]): Uint8Array {
  const wb = XLSX.utils.book_new();
  const used: Record<string, boolean> = {};
  sheets.forEach((sheet) => {
    let name = safeSheetName(sheet.name);
    const base = name;
    let suffix = 2;
    while (used[name]) {
      const tag = " " + suffix++;
      name = base.slice(0, 31 - tag.length) + tag;
    }
    used[name] = true;
    const rows = sheet.rows || [];
    const ws = XLSX.utils.aoa_to_sheet(rows as any);
    (ws as any)["!cols"] = autoFitCols(rows);
    const heights = autoRowHeights(rows);
    if (heights.some((h) => !!h)) (ws as any)["!rows"] = heights;
    if (sheet.autofilterRow !== undefined && rows.length > sheet.autofilterRow) {
      let maxCols = 1;
      rows.forEach((r) => {
        if (r && r.length > maxCols) maxCols = r.length;
      });
      (ws as any)["!autofilter"] = {
        ref: XLSX.utils.encode_range({
          s: { r: sheet.autofilterRow, c: 0 },
          e: { r: rows.length - 1, c: maxCols - 1 },
        }),
      };
    }
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  const data = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer | Uint8Array;
  return data instanceof Uint8Array ? data : new Uint8Array(data);
}

/** Write the workbook to app cache and open the Android share/save sheet. */
export async function saveWorkbook(sheets: SheetSpec[], baseName: string): Promise<ExportResult> {
  const stamp = formatFileStamp(new Date());
  const filename = `${baseName}_${stamp}.xlsx`;
  const bytes = buildWorkbookBytes(sheets);
  const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory;
  if (!baseDir) throw new Error("No writable directory");
  const uri = `${baseDir}${filename}`;
  await FileSystem.writeAsStringAsync(uri, bytesToBase64(bytes), {
    encoding: FileSystem.EncodingType.Base64,
  });
  let shared = false;
  try {
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: XLSX_MIME,
        dialogTitle: filename,
        UTI: "org.openxmlformats.spreadsheetml.sheet",
      });
      shared = true;
    }
  } catch (e) {
    // 공유 시트를 열지 못해도 파일은 캐시에 저장되어 있다.
  }
  return { filename, uri, shared };
}

export function resolveExportLang(targetLang?: string | null, uiLocale?: string | null): string {
  return canonicalTargetLang(targetLang) || canonicalTargetLang(uiLocale) || "en";
}

function exportStatusLabel(status: string, lang: string): string {
  if (status === "solved") return xlText(lang, "statusSolved");
  if (status === "unsolved") return xlText(lang, "statusUnsolved");
  return xlText(lang, "statusCheck");
}

export function buildDiagnosisSheetRows(entry: WorkLogEntry, lang: string): (string | number)[][] {
  const xl = (key: string) => xlText(lang, key);
  const rows: (string | number)[][] = [];
  rows.push([xl("titleDiag")]);
  rows.push([xl("exportedAt"), formatLogDateTime(Date.now())]);
  rows.push([xl("colDateTime"), formatLogDateTime(entry.ts)]);
  if (entry.diagnosisId) rows.push([xl("colDiagId"), entry.diagnosisId]);
  rows.push([xl("colEquipment"), entry.equipment || xl("noData")]);
  rows.push([xl("colSymptom"), entry.symptom || xl("noData")]);
  if (typeof entry.confidencePct === "number") rows.push([xl("colConfidence"), entry.confidencePct]);
  rows.push([xl("colManual"), entry.manualName || xl("noData")]);
  rows.push([xl("colRootCause"), entry.pageOrCause || xl("noData")]);
  rows.push([xl("colStatus"), exportStatusLabel(entry.status, lang)]);
  if (entry.note) rows.push([xl("colNote"), entry.note]);
  rows.push([]);
  rows.push([xl("colActions")]);
  const actionList = Array.isArray(entry.actionList) ? entry.actionList : [];
  if (actionList.length) {
    rows.push([xl("colNo"), xl("colActionLabel"), xl("colActionInstruction")]);
    actionList.forEach((a, i) => {
      rows.push([i + 1, a.label || "", a.instruction || ""]);
    });
  } else {
    rows.push([xl("noData")]);
  }
  rows.push([]);
  rows.push([xl("colSafetyNote"), entry.safetyNote || xl("noData")]);
  return rows;
}

export function buildMatchSheetRows(entry: WorkLogEntry, lang: string): (string | number)[][] {
  const xl = (key: string) => xlText(lang, key);
  const rows: (string | number)[][] = [];
  rows.push([xl("titleMatch")]);
  rows.push([xl("exportedAt"), formatLogDateTime(Date.now())]);
  rows.push([xl("colDateTime"), formatLogDateTime(entry.ts)]);
  rows.push([xl("colManual"), entry.manualName || xl("noData")]);
  if (entry.equipment && entry.equipment !== entry.manualName) rows.push([xl("colEquipment"), entry.equipment]);
  rows.push([]);
  rows.push([xl("detectedTitle")]);
  const det: { part?: string; labels?: string[]; summary?: string } = entry.detected || {};
  rows.push([xl("detectedPart"), det.part || entry.detectedPart || xl("noData")]);
  if (det.labels && det.labels.length) rows.push([xl("detectedLabels"), det.labels.join(", ")]);
  if (det.summary) rows.push([xl("detectedSummary"), det.summary]);
  rows.push([]);
  const matches = Array.isArray(entry.matches) ? entry.matches : [];
  if (!matches.length) {
    rows.push([xl("colReason"), xl("noData")]);
    return rows;
  }
  rows.push([
    xl("colRank"), xl("colPage"), xl("colSection"), xl("colConfidence"), xl("colReason"), xl("colCautions"),
  ]);
  matches.forEach((m, i) => {
    rows.push([
      i + 1,
      m.page,
      m.section || "",
      m.confidencePct === null || m.confidencePct === undefined ? "" : m.confidencePct,
      m.reason || "",
      (m.cautions || []).join("\n"),
    ]);
  });
  return rows;
}

export function buildChecklistSheets(
  cl: ChecklistData,
  checked: Record<string, boolean>,
  manualName: string,
  lang: string
): SheetSpec[] {
  const xl = (key: string) => xlText(lang, key);
  const exported = formatLogDateTime(Date.now());
  const flow = Array.isArray(cl.flowchart) ? cl.flowchart : [];
  const items = Array.isArray(cl.checklist) ? cl.checklist : [];
  const stageCaution: Record<string, string> = {};
  flow.forEach((st) => {
    const key = String(st.stage_title || "").trim();
    if (key && st.caution && !stageCaution[key]) stageCaution[key] = st.caution;
  });
  let doneCount = 0;
  items.forEach((it) => {
    if (checked[it.id]) doneCount += 1;
  });
  const total = items.length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;
  const rows: (string | number)[][] = [];
  rows.push([xl("titleChecklist")]);
  rows.push([xl("colManual"), manualName || xl("noData")]);
  rows.push([xl("exportedAt"), exported]);
  rows.push([xl("colSummary"), cl.title || ""]);
  rows.push([xl("colProgress"), pct + "% (" + doneCount + "/" + total + ")"]);
  rows.push([]);
  rows.push([
    xl("colNo"), xl("colManual"), xl("colStage"), xl("colChecked"), xl("colItem"),
    xl("colSpec"), xl("colCritical"), xl("colPageRef"), xl("colCautions"),
  ]);
  items.forEach((it, idx) => {
    const done = !!checked[it.id];
    rows.push([
      idx + 1,
      manualName,
      it.stage || "",
      done ? xl("done") : xl("notDone"),
      it.item || "",
      it.spec_or_target || "",
      it.critical ? "CRITICAL" : "",
      it.page_number || "",
      stageCaution[String(it.stage || "").trim()] || "",
    ]);
  });
  const flowRows: (string | number)[][] = [];
  flowRows.push([xl("titleFlow")]);
  flowRows.push([xl("colManual"), manualName || xl("noData")]);
  flowRows.push([xl("exportedAt"), exported]);
  flowRows.push([]);
  flowRows.push([
    xl("colStep"), xl("colStageTitle"), xl("colSummary"), xl("colKeyCheck"), xl("colCautions"), xl("colPageRef"),
  ]);
  flow.forEach((st) => {
    flowRows.push([
      st.step_num,
      st.stage_title || "",
      st.summary || "",
      st.key_check || "",
      st.caution || "",
      st.page_number || "",
    ]);
  });
  return [
    { name: xl("sheetChecklist"), rows },
    { name: xl("sheetFlow"), rows: flowRows },
  ];
}

export function buildWorkLogSheetRows(logs: WorkLogEntry[], lang: string): (string | number)[][] {
  const xl = (key: string) => xlText(lang, key);
  const rows: (string | number)[][] = [];
  rows.push([xl("titleLog")]);
  rows.push([xl("exportedAt"), formatLogDateTime(Date.now())]);
  rows.push([]);
  rows.push([
    xl("colDateTime"), xl("colType"), xl("colManual"), xl("colEquipment"), xl("colSymptom"),
    xl("colPageOrCause"), xl("colActions"), xl("colCautions"), xl("colStatus"),
  ]);
  logs.forEach((e) => {
    const note = String(e.note || "");
    const symptom = String(e.symptom || "");
    const memo = note && symptom.indexOf(note) < 0 ? (symptom ? symptom + " / " + note : note) : symptom;
    const typeLabel =
      e.type === "diagnosis" ? xl("typeDiagnosis") : e.type === "checklist" ? xl("sheetChecklist") : xl("typeMatch");
    rows.push([
      formatLogDateTime(e.ts),
      typeLabel,
      e.manualName || "",
      e.detectedPart || e.equipment || "",
      memo,
      e.pageOrCause || "",
      e.actions || "",
      e.cautions || "",
      exportStatusLabel(e.status, lang),
    ]);
  });
  return rows;
}

export async function exportMatchXlsx(entry: WorkLogEntry, targetLang: string): Promise<ExportResult> {
  const lang = resolveExportLang(targetLang);
  const sheetName = xlText(lang, "sheetMatch");
  return saveWorkbook([{ name: sheetName, rows: buildMatchSheetRows(entry, lang) }], "PartSnap_PhotoMatch");
}

export async function exportChecklistXlsx(
  cl: ChecklistData,
  checked: Record<string, boolean>,
  manualName: string,
  targetLang: string
): Promise<ExportResult> {
  const lang = resolveExportLang(targetLang);
  return saveWorkbook(buildChecklistSheets(cl, checked, manualName, lang), "PartSnap_Checklist");
}

export async function exportWorkLogXlsx(logs: WorkLogEntry[], uiLocale: string): Promise<ExportResult> {
  const lang = resolveExportLang(uiLocale, uiLocale);
  const sheetName = xlText(lang, "sheetLog");
  const rows = buildWorkLogSheetRows(logs, lang);
  return saveWorkbook([{ name: sheetName, rows, autofilterRow: 3 }], "PartSnap_WorkLog");
}

export async function exportDiagnosisXlsx(entry: WorkLogEntry, uiLocale: string): Promise<ExportResult> {
  const lang = resolveExportLang(uiLocale, uiLocale);
  const sheetName = xlText(lang, "sheetDiag");
  return saveWorkbook([{ name: sheetName, rows: buildDiagnosisSheetRows(entry, lang) }], "PartSnap_Diagnosis");
}
