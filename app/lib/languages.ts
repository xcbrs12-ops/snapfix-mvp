// PartSnap: 19 worldwide translation languages (mirrors backend SUPPORTED_LANGUAGES
// and the web /app target-language selector).
export interface TargetLanguage {
  code: string;
  native: string;
  english: string;
}

export const TARGET_LANGUAGES: TargetLanguage[] = [
  { code: "ko", native: "한국어", english: "Korean" },
  { code: "en", native: "English", english: "English" },
  { code: "ja", native: "日本語", english: "Japanese" },
  { code: "zh-CN", native: "中文(简体)", english: "Simplified Chinese" },
  { code: "zh-TW", native: "中文(繁體)", english: "Traditional Chinese" },
  { code: "es", native: "Español", english: "Spanish" },
  { code: "de", native: "Deutsch", english: "German" },
  { code: "fr", native: "Français", english: "French" },
  { code: "pt", native: "Português", english: "Portuguese" },
  { code: "it", native: "Italiano", english: "Italian" },
  { code: "vi", native: "Tiếng Việt", english: "Vietnamese" },
  { code: "th", native: "ภาษาไทย", english: "Thai" },
  { code: "id", native: "Bahasa Indonesia", english: "Indonesian" },
  { code: "ar", native: "العربية", english: "Arabic" },
  { code: "ru", native: "Русский", english: "Russian" },
  { code: "hi", native: "हिन्दी", english: "Hindi" },
  { code: "tr", native: "Türkçe", english: "Turkish" },
  { code: "pl", native: "Polski", english: "Polish" },
  { code: "nl", native: "Nederlands", english: "Dutch" },
];

export const DEFAULT_TARGET_LANG = "ko";
export const TARGET_LANG_STORAGE_KEY = "partsnap_target_lang";

export function canonicalTargetLang(value?: string | null): string | null {
  if (!value) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  for (const lang of TARGET_LANGUAGES) {
    if (lang.code.toLowerCase() === lower) return lang.code;
    if (lang.english.toLowerCase() === lower) return lang.code;
    if (lang.native.toLowerCase() === lower) return lang.code;
  }
  if (lower === "zh" || lower === "zh-hans" || lower.startsWith("zh-cn")) return "zh-CN";
  if (lower === "zh-hant" || lower.startsWith("zh-tw")) return "zh-TW";
  if (lower === "kr" || lower.startsWith("ko")) return "ko";
  if (lower === "jp" || lower.startsWith("ja")) return "ja";
  const base = lower.split("-")[0];
  for (const lang of TARGET_LANGUAGES) {
    if (lang.code.toLowerCase() === base) return lang.code;
  }
  return null;
}

export function targetLanguageLabel(code: string): string {
  const found = TARGET_LANGUAGES.find((l) => l.code === code);
  return found ? found.native : code;
}
