import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system";
import type { ManualPage, MatchPhotoPageInput, ParsedManual } from "./api";

export const MANUALS_STORAGE_KEY = "partsnap_manuals_v1";

/** Same budgets as the web /app PartSnap photo-match pipeline. */
export const MAX_MATCH_PAGE_CHARS = 2000;
export const MAX_MATCH_PAGES_COLLECT = 600;
export const MAX_MATCH_INLINE_PAGES = 100;
export const MAX_MATCH_INLINE_CHARS = 60000;
export const MATCH_PREFILTER_CHARS = 45000;
export const MATCH_PREFILTER_PAGES = 60;
export const MANUAL_CONTEXT_MAX_CHARS = 24000;

const MANUAL_KEYWORD_STOPWORDS: Record<string, number> = {
  a: 1, an: 1, the: 1, and: 1, or: 1, of: 1, to: 1, in: 1, on: 1, at: 1, by: 1, for: 1,
  with: 1, from: 1, is: 1, are: 1, was: 1, were: 1, be: 1, been: 1, this: 1, that: 1,
  these: 1, those: 1, it: 1, its: 1, as: 1, if: 1, then: 1, when: 1, while: 1, not: 1,
  no: 1, but: 1, can: 1, could: 1, should: 1, would: 1, will: 1, my: 1, your: 1, our: 1,
  their: 1, 및: 1, 또는: 1, 그리고: 1, 하지만: 1, 입니다: 1, 있는: 1, 없는: 1, 대한: 1, 위해: 1,
};

export interface ManualRecord {
  id: string;
  name: string;
  equipment: string;
  addedAt: number;
  pageCount: number;
  textPages: number;
  charCount: number;
  size: number;
  keywords: string[];
  /** Page-tagged text ([Page N]) used for checklist / diagnosis prompts. */
  manualContext: string;
  /** Per-page text used for photo matching and page translation. */
  pages: ManualPage[];
  /** Local sandbox copy of the original PDF (if it could be stored). */
  pdfUri: string | null;
}

export function makeManualId(): string {
  return "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function extractManualKeywords(pages: ManualPage[]): string[] {
  const counts: Record<string, number> = {};
  const display: Record<string, string> = {};
  (pages || []).forEach((p) => {
    const tokens = String(p.text || "").match(/[A-Za-z][A-Za-z0-9_\-]{2,}|[가-힣]{2,}/g) || [];
    tokens.forEach((tok) => {
      const key = tok.toLowerCase();
      if (key.length < 3 || MANUAL_KEYWORD_STOPWORDS[key] || /^\d+$/.test(key)) return;
      counts[key] = (counts[key] || 0) + 1;
      if (!display[key]) display[key] = tok;
    });
  });
  return Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a] || (a < b ? -1 : 1))
    .slice(0, 12)
    .map((k) => display[k] || k);
}

export function normalizeManualPages(raw?: ManualPage[] | null): ManualPage[] {
  const out: ManualPage[] = [];
  if (!Array.isArray(raw)) return out;
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const page = Number(item.page);
    const text = String(item.text || "").trim();
    if (!Number.isFinite(page) || page < 1 || !text) continue;
    out.push({ page: Math.round(page), text });
  }
  out.sort((a, b) => a.page - b.page);
  return out;
}

/** Fallback for older parse responses without `pages`: split "[Page N]" chunks. */
export function pagesFromManualContext(manualContext: string): ManualPage[] {
  const out: ManualPage[] = [];
  const text = String(manualContext || "");
  const re = /\[Page\s+(\d+)\]\s*([\s\S]*?)(?=\n\n\[Page\s+\d+\]|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const page = Number(m[1]);
    const body = m[2].trim();
    if (page >= 1 && body) out.push({ page, text: body });
  }
  return out;
}

function buildManualContextFromPages(pages: ManualPage[]): string {
  const chunks: string[] = [];
  let total = 0;
  for (const p of pages) {
    const chunk = `[Page ${p.page}]\n${p.text}`.trim();
    if (total + chunk.length > MANUAL_CONTEXT_MAX_CHARS) {
      const remaining = MANUAL_CONTEXT_MAX_CHARS - total;
      if (remaining > 0) chunks.push(chunk.slice(0, remaining));
      break;
    }
    chunks.push(chunk);
    total += chunk.length + 2;
  }
  return chunks.join("\n\n").slice(0, MANUAL_CONTEXT_MAX_CHARS);
}

export function manualFromParsed(
  parsed: ParsedManual,
  fallbackName: string,
  size: number,
  pdfUri: string | null
): ManualRecord {
  const pages = normalizeManualPages(parsed.pages);
  const resolvedPages = pages.length ? pages : pagesFromManualContext(parsed.manual_context || "");
  const manualContext = (parsed.manual_context || "").trim() || buildManualContextFromPages(resolvedPages);
  return {
    id: makeManualId(),
    name: (parsed.filename || fallbackName || "manual.pdf").trim(),
    equipment: "",
    addedAt: Date.now(),
    pageCount: Number(parsed.page_count) || resolvedPages.length || 0,
    textPages: resolvedPages.length,
    charCount: Number(parsed.char_count) || manualContext.length,
    size: Number(size) || 0,
    keywords: extractManualKeywords(resolvedPages),
    manualContext,
    pages: resolvedPages,
    pdfUri,
  };
}

export async function loadManuals(): Promise<ManualRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(MANUALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as ManualRecord[])
      .filter((m) => m && typeof m === "object" && m.id)
      .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  } catch (e) {
    return [];
  }
}

async function persistManuals(list: ManualRecord[]): Promise<void> {
  try {
    await AsyncStorage.setItem(MANUALS_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    // 저장 실패해도 화면 흐름은 이어간다.
  }
}

export async function saveManual(record: ManualRecord): Promise<ManualRecord[]> {
  const list = await loadManuals();
  const next = [record, ...list.filter((m) => m.id !== record.id)];
  await persistManuals(next);
  return next;
}

export async function deleteManual(id: string): Promise<ManualRecord[]> {
  const list = await loadManuals();
  const target = list.find((m) => m.id === id);
  const next = list.filter((m) => m.id !== id);
  await persistManuals(next);
  if (target && target.pdfUri) {
    try {
      await FileSystem.deleteAsync(target.pdfUri, { idempotent: true });
    } catch (e) {
      // 파일이 이미 없어도 목록 삭제는 완료된 것으로 본다.
    }
  }
  return next;
}

/** Copy the picked PDF into the app sandbox so the library keeps the original file. */
export async function storeManualPdf(sourceUri: string, id: string): Promise<string | null> {
  try {
    const base = FileSystem.documentDirectory;
    if (!base) return null;
    const dir = `${base}partsnap-manuals/`;
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
    const dest = `${dir}${id}.pdf`;
    await FileSystem.copyAsync({ from: sourceUri, to: dest });
    return dest;
  } catch (e) {
    return null;
  }
}

/** Clip manual pages into the payload shape /api/manuals/photo-keywords + match-photo accept. */
export function buildMatchPagePayload(pages: ManualPage[]): {
  pages: MatchPhotoPageInput[];
  totalChars: number;
} {
  const out: MatchPhotoPageInput[] = [];
  let totalChars = 0;
  for (const p of pages || []) {
    if (out.length >= MAX_MATCH_PAGES_COLLECT) break;
    const text = String(p.text || "").trim();
    if (!text) continue;
    const clipped = text.length > MAX_MATCH_PAGE_CHARS ? text.slice(0, MAX_MATCH_PAGE_CHARS) : text;
    out.push({ manual: 0, page: p.page, text: clipped });
    totalChars += clipped.length;
  }
  return { pages: out, totalChars };
}

/** Port of the web prefilterMatchPages: rank pages by photo keywords, add neighbours. */
export function prefilterMatchPages(
  pages: MatchPhotoPageInput[],
  keywords: string[]
): MatchPhotoPageInput[] {
  const terms: string[] = [];
  (keywords || []).forEach((kw) => {
    if (typeof kw !== "string") return;
    const term = kw.trim().toLowerCase();
    if (term.length < 2 || terms.indexOf(term) >= 0) return;
    terms.push(term);
  });
  if (!terms.length) {
    const plain: MatchPhotoPageInput[] = [];
    let plainChars = 0;
    for (let i = 0; i < pages.length && plain.length < MATCH_PREFILTER_PAGES; i++) {
      const item = pages[i];
      if (plainChars + item.text.length > MATCH_PREFILTER_CHARS && plain.length >= 8) break;
      plain.push(item);
      plainChars += item.text.length;
    }
    return plain;
  }
  const scored: { score: number; page: number; item: MatchPhotoPageInput }[] = [];
  pages.forEach((p) => {
    const hay = String(p.text || "").toLowerCase();
    let score = 0;
    terms.forEach((term) => {
      const idx = hay.indexOf(term);
      if (idx < 0) return;
      score += 1 + Math.min(term.length, 14) / 14;
      let count = 0;
      let pos = idx;
      while (count < 4 && pos >= 0) {
        count += 1;
        pos = hay.indexOf(term, pos + term.length);
      }
      score += Math.max(0, count - 1) * 0.5;
    });
    if (score > 0) scored.push({ score, page: p.page, item: p });
  });
  scored.sort((a, b) => b.score - a.score || a.page - b.page);
  const out: MatchPhotoPageInput[] = [];
  const have: Record<string, boolean> = {};
  let chars = 0;
  const tryAdd = (item?: MatchPhotoPageInput): boolean => {
    if (!item) return false;
    const key = item.manual + ":" + item.page;
    if (have[key]) return false;
    if (out.length >= MATCH_PREFILTER_PAGES) return false;
    if (chars + item.text.length > MATCH_PREFILTER_CHARS && out.length >= 8) return false;
    have[key] = true;
    out.push(item);
    chars += item.text.length;
    return true;
  };
  for (let i = 0; i < scored.length && out.length < MATCH_PREFILTER_PAGES; i++) {
    if (chars + scored[i].item.text.length > MATCH_PREFILTER_CHARS && out.length >= 8) break;
    tryAdd(scored[i].item);
  }
  // Add neighbouring pages of the best hits so diagrams/steps on the next page are included.
  if (out.length < 14) {
    const byKey: Record<string, MatchPhotoPageInput> = {};
    pages.forEach((p) => {
      byKey[p.manual + ":" + p.page] = p;
    });
    const seeds = scored.slice(0, 4);
    for (let i = 0; i < seeds.length && out.length < 14; i++) {
      const s = seeds[i].item;
      [s.page - 1, s.page + 1, s.page + 2].forEach((n) => {
        if (out.length >= 14) return;
        tryAdd(byKey[s.manual + ":" + n]);
      });
    }
  }
  out.sort((a, b) => a.manual - b.manual || a.page - b.page);
  return out;
}

export function getPageText(manual: ManualRecord | null, page: number): string {
  if (!manual) return "";
  const found = (manual.pages || []).find((p) => p.page === page);
  return found ? found.text : "";
}
