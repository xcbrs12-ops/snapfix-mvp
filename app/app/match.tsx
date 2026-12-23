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
import { extractPhotoKeywords, matchPhotoPages, translateManualPage } from "../lib/api";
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
import Icon from "../components/Icon";
import { colors, font, PAGE } from "../lib/theme";

type Params = { manualId?: string; source?: string };

type TranslationEntry = { text: string; keyTerms: string[] };

export default function MatchScreen() {
  const { locale, t, targetLang } = useLocale();
  const params = useLocalSearchParams<Params>();
  const manualId = typeof params.manualId === "string" ? params.manualId : "";
  const initialSource =
    params.source === "camera" ? "camera" : params.source === "library" ? "library" : null;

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
          locale,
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
    [manual, targetLang, translations, translatingPage, locale, t],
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
        if (
          payload.pages.length > MAX_MATCH_INLINE_PAGES ||
          payload.totalChars > MAX_MATCH_INLINE_CHARS
        ) {
          setBusyStage("keywords");
          const kw = await extractPhotoKeywords(
            {
              image_base64: b64,
              image_mime_type: mime,
              manual_name: manual.name,
              equipment: manual.equipment || manual.name,
              target_lang: targetLang,
            },
            locale,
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
          locale,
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
            locale,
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
    [manual, targetLang, locale, t],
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
    [busyStage, runMatch, t],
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
        <ActivityIndicator color={colors.key} />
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
            <>
              <Icon name="camera" color={colors.white} />
              <Text style={styles.photoBtnTxtPrimary}>{t("lib.cameraBtn")}</Text>
            </>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.photoBtn, styles.photoBtnSecondary, busy && styles.disabledBtn]}
            onPress={() => pickPhoto("library")}
            disabled={busy}
            activeOpacity={0.85}
          >
            <>
              <Icon name="image" color={colors.key} />
              <Text style={styles.photoBtnTxt}>{t("lib.albumBtn")}</Text>
            </>
          </TouchableOpacity>
        </View>
        {!!photoB64 && !busy && (
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => runMatch(photoB64, photoMime)}
            activeOpacity={0.85}
          >
            <>
              <Icon name="search" color={colors.key} />
              <Text style={styles.retryTxt}>{t("match.retryBtn")}</Text>
            </>
          </TouchableOpacity>
        )}
        {busy && (
          <View style={styles.busyRow}>
            <ActivityIndicator color={colors.key} />
            <Text style={styles.busyTxt}>
              {busyStage === "keywords" ? t("match.analyzingPhoto") : t("match.matching")}
            </Text>
          </View>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>

      {result && (
        <>
          {detected &&
            (detected.part || detected.summary || (detected.labels || []).length > 0) && (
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
                <ActivityIndicator color={colors.key} />
              ) : (
                <>
                  <Icon name="sheet" color={colors.key} />
                  <Text style={styles.exportBtnTxt}>{t("match.exportBtn")}</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.checklistBtn}
              onPress={() =>
                router.push({ pathname: "/checklist", params: { manualId: manual.id } })
              }
              activeOpacity={0.85}
            >
              <>
                <Icon name="checklist" color={colors.white} />
                <Text style={styles.checklistBtnTxt}>{t("match.checklistBtn")}</Text>
              </>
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
                <View
                  key={`${m.page}-${idx}`}
                  style={[styles.matchCard, idx === 0 && styles.matchCardTop]}
                >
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
                          {c}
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
                    <>
                      <Icon name="file" color={colors.key} />
                      <Text style={styles.openPageTxt}>
                        {t("match.translatePage", { page: m.page })}
                      </Text>
                    </>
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
                          <ActivityIndicator color={colors.key} />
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
                          <>
                            <Icon name="file" color={colors.key} />
                            <Text style={styles.retryTxt}>
                              {t("match.translatePage", { page: m.page })}
                            </Text>
                          </>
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
  wrap: { padding: PAGE, paddingBottom: 44, gap: 20, backgroundColor: colors.white, flexGrow: 1 },
  center: {
    flex: 1,
    padding: 24,
    gap: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  emptyTitle: { fontFamily: font.semibold, fontSize: 18, color: colors.text },
  emptySub: {
    fontFamily: font.regular,
    fontSize: 15,
    color: colors.quiet,
    textAlign: "center",
    lineHeight: 23,
  },
  primaryBtn: {
    backgroundColor: colors.key,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  primaryTxt: { color: colors.white, fontFamily: font.semibold, fontSize: 16, flexShrink: 1 },
  manualBanner: {
    backgroundColor: colors.deep,
    marginHorizontal: -PAGE,
    marginTop: -PAGE,
    paddingHorizontal: PAGE,
    paddingTop: 14,
    paddingBottom: 20,
    gap: 4,
  },
  manualBannerLabel: { fontFamily: font.regular, fontSize: 14, color: colors.onDeep },
  manualBannerName: {
    fontFamily: font.semibold,
    fontSize: 20,
    lineHeight: 27,
    color: colors.white,
  },
  card: { gap: 10 },
  label: { fontFamily: font.medium, fontSize: 14, color: colors.quiet },
  hint: { fontFamily: font.regular, fontSize: 13, color: colors.quiet, lineHeight: 20 },
  preview: { width: "100%", height: 220, borderRadius: 10, backgroundColor: colors.key },
  photoBtnRow: { flexDirection: "row", gap: 8 },
  photoBtn: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  photoBtnPrimary: { backgroundColor: colors.key },
  photoBtnSecondary: {
    flex: 1.2,
    paddingHorizontal: 6,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  photoBtnTxtPrimary: {
    color: colors.white,
    fontFamily: font.semibold,
    fontSize: 16,
    flexShrink: 1,
  },
  photoBtnTxt: { color: colors.key, fontFamily: font.semibold, fontSize: 16, flexShrink: 1 },
  retryBtn: {
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: colors.white,
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  retryTxt: { fontFamily: font.semibold, fontSize: 14, color: colors.text, flexShrink: 1 },
  busyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  busyTxt: { fontFamily: font.regular, fontSize: 14, color: colors.quiet, flex: 1 },
  error: { fontFamily: font.regular, fontSize: 14, color: colors.danger },
  success: { fontFamily: font.medium, fontSize: 14, color: colors.success },
  cardTitle: { fontFamily: font.semibold, fontSize: 17, color: colors.text },
  partName: { fontFamily: font.semibold, fontSize: 21, color: colors.text },
  summary: { fontFamily: font.regular, fontSize: 15, color: colors.body, lineHeight: 23 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  chip: {
    backgroundColor: colors.keySoft,
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 9,
  },
  chipTxt: { fontFamily: font.medium, fontSize: 13, color: colors.key },
  actionRow: { gap: 8 },
  exportBtn: {
    backgroundColor: colors.white,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.lineStrong,
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  exportBtnTxt: { fontFamily: font.semibold, fontSize: 15, color: colors.text, flexShrink: 1 },
  checklistBtn: {
    backgroundColor: colors.key,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  checklistBtnTxt: { fontFamily: font.semibold, fontSize: 15, color: colors.white, flexShrink: 1 },
  matchCard: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 20, gap: 10 },
  matchCardTop: { borderTopColor: colors.key },
  matchHead: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  rankBadge: {
    backgroundColor: colors.key,
    borderRadius: 8,
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  rankTxt: { fontFamily: font.semibold, fontSize: 13, color: colors.white },
  pageRef: { fontFamily: font.semibold, fontSize: 15, color: colors.text },
  confTxt: { fontFamily: font.semibold, fontSize: 13, color: colors.success, marginLeft: "auto" },
  reason: { fontFamily: font.regular, fontSize: 15, color: colors.body, lineHeight: 23 },
  cautionBox: { backgroundColor: colors.warnSoft, borderRadius: 10, padding: 10, gap: 4 },
  cautionTitle: { fontFamily: font.semibold, fontSize: 13, color: colors.warn },
  cautionTxt: { fontFamily: font.regular, fontSize: 14, color: colors.warn, lineHeight: 22 },
  openPageBtn: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: 10,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 10,
  },
  openPageTxt: { fontFamily: font.semibold, fontSize: 15, color: colors.key, flexShrink: 1 },
  pagePanel: { gap: 10, backgroundColor: colors.fill, borderRadius: 10, padding: 16 },
  pagePanelLabel: { fontFamily: font.semibold, fontSize: 13, color: colors.quiet },
  originalTxt: { fontFamily: font.regular, fontSize: 13, color: colors.body, lineHeight: 21 },
  translatedTxt: { fontFamily: font.medium, fontSize: 15, color: colors.text, lineHeight: 23 },
  divider: { height: 1, backgroundColor: colors.line },
  disabledBtn: { opacity: 0.5 },
});
