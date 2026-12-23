import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import {
  extractPhotoKeywords,
  matchPhotoPages,
  translateManualPage,
} from "../lib/api";
import type { MatchPhotoResponse, PhotoDetected } from "../lib/api";
import { useLocale } from "../lib/i18n";
import {
  buildMatchPagePayload,
  getPageText,
  loadManuals,
  prefilterMatchPages,
  MAX_MATCH_INLINE_CHARS,
  MAX_MATCH_INLINE_PAGES,
} from "../lib/manual-library";
import type { ManualRecord } from "../lib/manual-library";
import { addWorkLog, buildMatchWorkLog } from "../lib/work-logs";
import { exportMatchXlsx } from "../lib/excel";
import TargetLangChips from "../components/TargetLangChips";

type Params = { manualId?: string; source?: string };

type TranslationEntry = { text: string; keyTerms: string[] };

export default function MatchScreen() {
  const { locale, t, targetLang } = useLocale();
  const params = useLocalSearchParams<Params>();
  const manualId = typeof params.manualId === "string" ? params.manualId : "";
  const initialSource = params.source === "camera" ? "camera" : params.source === "library" ? "library" : null;

  const [manual, setManual] = useState<ManualRecord | null>(null);
  const [manualLoaded, setManualLoaded] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoB64, setPhotoB64] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string>("image/jpeg");
  const [busyStage, setBusyStage] = useState<null | "keywords" | "match">(null);
  const [result, setResult] = useState<MatchPhotoResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openPage, setOpenPage] = useState<number | null>(null);
  const [translations, setTranslations] = useState<Record<string, TranslationEntry>>({});
  const [translatingPage, setTranslatingPage] = useState<number | null>(null);
  const [translateError, setTranslateError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);
  const didAutoPick = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const list = await loadManuals();
      if (!alive) return;
      setManual(list.find((m) => m.id === manualId) || null);
      setManualLoaded(true);
    })();
    return () => {
      alive = false;
    };
  }, [manualId]);

  const translatePage = useCallback(
    async (page: number, b64: string, mime: string) => {
      if (!manual) return;
      const key = `${page}:${targetLang}`;
      if (translations[key] || translatingPage !== null) return;
      const pageText = getPageText(manual, page);
      if (!pageText) {
        setTranslateError(t("match.translateFailed"));
        return;
      }
      setTranslatingPage(page);
      setTranslateError(null);
      try {
        const res = await translateManualPage(
          {
            text: pageText.slice(0, 15000),
            page_number: page,
            target_lang: targetLang,
            equipment: manual.equipment || manual.name,
          },
          locale
        );
        setTranslations((prev) => ({
          ...prev,
          [key]: { text: res.translated_text || "", keyTerms: res.key_terms || [] },
        }));
      } catch (e: any) {
        setTranslateError(e?.message || t("match.translateFailed"));
      } finally {
        setTranslatingPage(null);
      }
    },
    [manual, targetLang, translations, translatingPage, locale, t]
  );

  const runMatch = useCallback(
    async (b64: string, mime: string) => {
      if (!manual) return;
      const payload = buildMatchPagePayload(manual.pages);
      if (!payload.pages.length) {
        setError(t("match.noPages"));
        return;
      }
      setBusyStage("match");
      setError(null);
      setResult(null);
      setOpenPage(null);
      setTranslateError(null);
      setExportMsg(null);
      setExportErr(null);
      try {
        let candidatePages = payload.pages;
        let detectedHint: PhotoDetected | null = null;
        if (payload.pages.length > MAX_MATCH_INLINE_PAGES || payload.totalChars > MAX_MATCH_INLINE_CHARS) {
          setBusyStage("keywords");
          const kw = await extractPhotoKeywords(
            {
              image_base64: b64,
              image_mime_type: mime,
              manual_name: manual.name,
              equipment: manual.equipment || manual.name,
              target_lang: targetLang,
            },
            locale
          );
          detectedHint = kw.detected || null;
          const filtered = prefilterMatchPages(payload.pages, kw.keywords || []);
          candidatePages = filtered.length ? filtered : prefilterMatchPages(payload.pages, []);
          setBusyStage("match");
        }
        const data = await matchPhotoPages(
          {
            image_base64: b64,
            image_mime_type: mime,
            manual_name: manual.name,
            equipment: manual.equipment || manual.name,
            target_lang: targetLang,
            pages: candidatePages,
            detected: detectedHint,
          },
          locale
        );
        setResult(data);
        addWorkLog(buildMatchWorkLog(manual, data)).catch(() => {});
        if (data.matches && data.matches.length) {
          const topPage = data.matches[0].page;
          setOpenPage(topPage);
          translateManualPage(
            {
              text: getPageText(manual, topPage).slice(0, 15000),
              page_number: topPage,
              target_lang: targetLang,
              equipment: manual.equipment || manual.name,
            },
            locale
          )
            .then((res) => {
              setTranslations((prev) => ({
                ...prev,
                [`${topPage}:${targetLang}`]: {
                  text: res.translated_text || "",
                  keyTerms: res.key_terms || [],
                },
              }));
            })
            .catch(() => {
              // 자동 번역 실패 시 사용자가 다시 번역 버튼을 누를 수 있다.
            });
        }
      } catch (e: any) {
        if (e?.status === 429) setError(t("match.rateLimit"));
        else setError(e?.message || t("match.failed"));
      } finally {
        setBusyStage(null);
      }
    },
    [manual, targetLang, locale, t]
  );

  const pickPhoto = useCallback(
    async (source: "camera" | "library") => {
      if (busyStage) return;
      setError(null);
      try {
        let res: ImagePicker.ImagePickerResult;
        if (source === "camera") {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            setError(t("match.cameraDenied"));
            return;
          }
          res = await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            base64: true,
            quality: 0.7,
          });
        } else {
          res = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            base64: true,
            quality: 0.7,
          });
        }
        if (res.canceled || !res.assets[0]) return;
        const asset = res.assets[0];
        if (!asset.base64) {
          setError(t("match.failed"));
          return;
        }
        const mime = asset.mimeType || "image/jpeg";
        setPhotoUri(asset.uri);
        setPhotoB64(asset.base64);
        setPhotoMime(mime);
        setTranslations({});
        await runMatch(asset.base64, mime);
      } catch (e: any) {
        setError(e?.message || t("match.failed"));
      }
    },
    [busyStage, runMatch, t]
  );

  // Auto-open the native camera / album when arriving from the library buttons.
  useEffect(() => {
    if (!manualLoaded || !manual || didAutoPick.current || !initialSource) return;
    didAutoPick.current = true;
    pickPhoto(initialSource);
  }, [manualLoaded, manual, initialSource, pickPhoto]);

  const doExport = async () => {
    if (!result || exporting) return;
    setExporting(true);
    setExportMsg(null);
    setExportErr(null);
    try {
      const entry = buildMatchWorkLog(manual, result);
      const out = await exportMatchXlsx(entry, targetLang);
      setExportMsg(t("common.exported", { name: out.filename }));
    } catch (e) {
      setExportErr(t("common.exportFailed"));
    } finally {
      setExporting(false);
    }
  };

  if (!manualLoaded) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#111214" />
      </View>
    );
  }

  if (!manual) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>{t("lib.emptyTitle")}</Text>
        <Text style={styles.emptySub}>{t("match.manualMissing")}</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/")}>
          <Text style={styles.primaryTxt}>{t("diag.homeBtn")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const detected = result?.detected;
  const matches = result?.matches || [];
  const busy = busyStage !== null;

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <View style={styles.manualBanner}>
        <Text style={styles.manualBannerLabel}>{t("lib.selectedTitle")}</Text>
        <Text style={styles.manualBannerName} numberOfLines={2}>
          {manual.name}
        </Text>
      </View>

      <TargetLangChips />

      <View style={styles.card}>
        <Text style={styles.label}>{t("match.photoLabel")}</Text>
        <Text style={styles.hint}>{t("match.photoHint")}</Text>
        {photoUri && <Image source={{ uri: photoUri }} style={styles.preview} />}
        <View style={styles.photoBtnRow}>
          <TouchableOpacity
            style={[styles.photoBtn, styles.photoBtnPrimary, busy && styles.disabledBtn]}
            onPress={() => pickPhoto("camera")}
            disabled={busy}
            activeOpacity={0.85}
          >
            <Text style={styles.photoBtnTxtPrimary}>{t("lib.cameraBtn")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.photoBtn, styles.photoBtnSecondary, busy && styles.disabledBtn]}
            onPress={() => pickPhoto("library")}
            disabled={busy}
            activeOpacity={0.85}
          >
            <Text style={styles.photoBtnTxt}>{t("lib.albumBtn")}</Text>
          </TouchableOpacity>
        </View>
        {!!photoB64 && !busy && (
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => runMatch(photoB64, photoMime)}
            activeOpacity={0.85}
          >
            <Text style={styles.retryTxt}>{t("match.retryBtn")}</Text>
          </TouchableOpacity>
        )}
        {busy && (
          <View style={styles.busyRow}>
            <ActivityIndicator color="#111214" />
            <Text style={styles.busyTxt}>
              {busyStage === "keywords" ? t("match.analyzingPhoto") : t("match.matching")}
            </Text>
          </View>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>

      {result && (
        <>
          {detected && (detected.part || detected.summary || (detected.labels || []).length > 0) && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t("match.detectedTitle")}</Text>
              {!!detected.part && <Text style={styles.partName}>{detected.part}</Text>}
              {(detected.labels || []).length > 0 && (
                <View style={styles.chipRow}>
                  {detected.labels.map((label) => (
                    <View key={label} style={styles.chip}>
                      <Text style={styles.chipTxt}>{label}</Text>
                    </View>
                  ))}
                </View>
              )}
              {!!detected.summary && <Text style={styles.summary}>{detected.summary}</Text>}
              {typeof result.pages_considered === "number" && (
                <Text style={styles.hint}>
                  {t("match.pagesConsidered", { n: result.pages_considered })}
                </Text>
              )}
            </View>
          )}

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.exportBtn, exporting && styles.disabledBtn]}
              onPress={doExport}
              disabled={exporting}
              activeOpacity={0.85}
            >
              {exporting ? (
                <ActivityIndicator color="#111214" />
              ) : (
                <Text style={styles.exportBtnTxt}>{t("match.exportBtn")}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.checklistBtn}
              onPress={() => router.push({ pathname: "/checklist", params: { manualId: manual.id } })}
              activeOpacity={0.85}
            >
              <Text style={styles.checklistBtnTxt}>{t("match.checklistBtn")}</Text>
            </TouchableOpacity>
          </View>
          {exportMsg && <Text style={styles.success}>{exportMsg}</Text>}
          {exportErr && <Text style={styles.error}>{exportErr}</Text>}

          {matches.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.summary}>{t("match.noResult")}</Text>
            </View>
          ) : (
            matches.map((m, idx) => {
              const key = `${m.page}:${targetLang}`;
              const translation = translations[key];
              const originalText = getPageText(manual, m.page);
              const isOpen = openPage === m.page;
              return (
                <View key={`${m.page}-${idx}`} style={[styles.matchCard, idx === 0 && styles.matchCardTop]}>
                  <View style={styles.matchHead}>
                    <View style={styles.rankBadge}>
                      <Text style={styles.rankTxt}>{t("match.rank", { n: idx + 1 })}</Text>
                    </View>
                    <Text style={styles.pageRef}>
                      p.{m.page}
                      {m.section_title ? ` · ${m.section_title}` : ""}
                    </Text>
                    {m.confidence_pct !== null && m.confidence_pct !== undefined && (
                      <Text style={styles.confTxt}>
                        {t("match.confidence", { n: Math.round(Number(m.confidence_pct)) })}
                      </Text>
                    )}
                  </View>
                  {!!m.reason && <Text style={styles.reason}>{m.reason}</Text>}
                  {(m.cautions || []).length > 0 && (
                    <View style={styles.cautionBox}>
                      <Text style={styles.cautionTitle}>{t("match.cautionsTitle")}</Text>
                      {(m.cautions || []).map((c, i) => (
                        <Text key={i} style={styles.cautionTxt}>
                          ⚠ {c}
                        </Text>
                      ))}
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.openPageBtn}
                    onPress={() => {
                      if (isOpen) {
                        setOpenPage(null);
                        return;
                      }
                      setOpenPage(m.page);
                      setTranslateError(null);
                      if (photoB64 && !translation) translatePage(m.page, photoB64, photoMime);
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.openPageTxt}>
                      {t("match.translatePage", { page: m.page })}
                    </Text>
                  </TouchableOpacity>

                  {isOpen && (
                    <View style={styles.pagePanel}>
                      <Text style={styles.pagePanelLabel}>{t("match.originalText")}</Text>
                      <Text style={styles.originalTxt}>{originalText || t("common.none")}</Text>
                      <View style={styles.divider} />
                      <Text style={styles.pagePanelLabel}>
                        {t("match.translatedText")} · {targetLang}
                      </Text>
                      {translatingPage === m.page ? (
                        <View style={styles.busyRow}>
                          <ActivityIndicator color="#111214" />
                          <Text style={styles.busyTxt}>{t("match.translating")}</Text>
                        </View>
                      ) : translation ? (
                        <>
                          <Text style={styles.translatedTxt}>
                            {translation.text || t("common.none")}
                          </Text>
                          {translation.keyTerms.length > 0 && (
                            <View style={styles.chipRow}>
                              {translation.keyTerms.map((term) => (
                                <View key={term} style={styles.chip}>
                                  <Text style={styles.chipTxt}>{term}</Text>
                                </View>
                              ))}
                            </View>
                          )}
                        </>
                      ) : (
                        <TouchableOpacity
                          style={styles.retryBtn}
                          onPress={() => photoB64 && translatePage(m.page, photoB64, photoMime)}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.retryTxt}>{t("match.translatePage", { page: m.page })}</Text>
                        </TouchableOpacity>
                      )}
                      {translateError && <Text style={styles.error}>{translateError}</Text>}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, gap: 14, backgroundColor: "#F6F7F9", flexGrow: 1 },
  center: {
    flex: 1,
    padding: 24,
    gap: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F6F7F9",
  },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: "#111214" },
  emptySub: { fontSize: 14, color: "#6B7078", textAlign: "center", lineHeight: 20 },
  primaryBtn: { backgroundColor: "#111214", paddingVertical: 14, paddingHorizontal: 20, borderRadius: 14 },
  primaryTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  manualBanner: {
    backgroundColor: "#101418",
    borderRadius: 16,
    padding: 14,
    gap: 2,
  },
  manualBannerLabel: { fontSize: 11, fontWeight: "800", color: "#4ADE80", letterSpacing: 1 },
  manualBannerName: { fontSize: 16, fontWeight: "800", color: "#fff" },
  card: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 8 },
  label: { fontSize: 12, fontWeight: "700", color: "#6B7078" },
  hint: { fontSize: 12, color: "#9AA0A8", lineHeight: 17 },
  preview: { width: "100%", height: 220, borderRadius: 14, backgroundColor: "#111214" },
  photoBtnRow: { flexDirection: "row", gap: 8 },
  photoBtn: { flex: 1, paddingVertical: 15, borderRadius: 14, alignItems: "center" },
  photoBtnPrimary: { backgroundColor: "#22C55E" },
  photoBtnSecondary: { backgroundColor: "#111214" },
  photoBtnTxtPrimary: { color: "#06210F", fontSize: 15, fontWeight: "800" },
  photoBtnTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  retryBtn: {
    borderWidth: 1,
    borderColor: "#E3E6EA",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#F9FAFB",
  },
  retryTxt: { fontSize: 13, fontWeight: "700", color: "#111214" },
  busyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  busyTxt: { fontSize: 13, color: "#6B7078", flex: 1 },
  error: { fontSize: 13, color: "#DC2626" },
  success: { fontSize: 13, fontWeight: "600", color: "#0E7A4E" },
  cardTitle: { fontSize: 15, fontWeight: "800", color: "#111214" },
  partName: { fontSize: 18, fontWeight: "800", color: "#111214" },
  summary: { fontSize: 14, color: "#374151", lineHeight: 20 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  chip: {
    backgroundColor: "#F1F3F5",
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  chipTxt: { fontSize: 11, color: "#4B5563", fontWeight: "600" },
  actionRow: { gap: 8 },
  exportBtn: {
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  exportBtnTxt: { fontSize: 14, fontWeight: "700", color: "#111214" },
  checklistBtn: {
    backgroundColor: "#111214",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  checklistBtnTxt: { fontSize: 14, fontWeight: "700", color: "#fff" },
  matchCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  matchCardTop: { borderColor: "#22C55E", borderWidth: 2 },
  matchHead: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  rankBadge: {
    backgroundColor: "#111214",
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  rankTxt: { fontSize: 11, fontWeight: "800", color: "#fff" },
  pageRef: { fontSize: 14, fontWeight: "800", color: "#111214" },
  confTxt: { fontSize: 12, fontWeight: "700", color: "#0E7A4E", marginLeft: "auto" },
  reason: { fontSize: 14, color: "#374151", lineHeight: 20 },
  cautionBox: { backgroundColor: "#FFF7ED", borderRadius: 12, padding: 10, gap: 4 },
  cautionTitle: { fontSize: 12, fontWeight: "800", color: "#B45309" },
  cautionTxt: { fontSize: 13, color: "#7C2D12", lineHeight: 19 },
  openPageBtn: {
    backgroundColor: "#F1F3F5",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  openPageTxt: { fontSize: 13, fontWeight: "700", color: "#111214" },
  pagePanel: { gap: 8, backgroundColor: "#F9FAFB", borderRadius: 12, padding: 12 },
  pagePanelLabel: { fontSize: 11, fontWeight: "800", color: "#6B7078" },
  originalTxt: { fontSize: 12, color: "#4B5563", lineHeight: 18 },
  translatedTxt: { fontSize: 14, color: "#111214", lineHeight: 20, fontWeight: "600" },
  divider: { height: 1, backgroundColor: "#E3E6EA" },
  disabledBtn: { opacity: 0.5 },
});
