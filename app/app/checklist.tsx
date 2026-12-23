import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useLocalSearchParams } from "expo-router";
import { buildManualChecklist, translateChecklist } from "../lib/api";
import type { ChecklistData, ChecklistItem, ChecklistStage } from "../lib/api";
import { useLocale } from "../lib/i18n";
import { loadManuals } from "../lib/manual-library";
import type { ManualRecord } from "../lib/manual-library";
import { addWorkLog, buildChecklistWorkLog } from "../lib/work-logs";
import { exportChecklistXlsx } from "../lib/excel";
import { targetLanguageLabel } from "../lib/languages";
import TargetLangChips from "../components/TargetLangChips";
import Icon from "../components/Icon";
import { colors, font, PAGE } from "../lib/theme";

const CHECKLIST_STORAGE_PREFIX = "partsnap_checklist_v1_";

interface StoredChecklist {
  checklist: ChecklistData;
  targetLang: string;
  checked: Record<string, boolean>;
}

function strVal(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (v === null || v === undefined || typeof v === "boolean" || typeof v === "object") return "";
  return String(v).trim();
}

function normalizePageNumber(v: unknown): number | null {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return n >= 1 ? Math.round(n) : null;
}

export function normalizeChecklist(data: any): ChecklistData {
  const flowchart: ChecklistStage[] = [];
  if (data && Array.isArray(data.flowchart)) {
    data.flowchart.forEach((stage: any, idx: number) => {
      if (!stage || typeof stage !== "object") return;
      const title = strVal(stage.stage_title);
      const summary = strVal(stage.summary);
      if (!title && !summary) return;
      const stepNum = Number(stage.step_num);
      flowchart.push({
        step_num: Number.isFinite(stepNum) && stepNum > 0 ? Math.round(stepNum) : idx + 1,
        stage_title: title || `Step ${idx + 1}`,
        summary,
        key_check: strVal(stage.key_check),
        caution: strVal(stage.caution) || null,
        page_number: normalizePageNumber(stage.page_number),
      });
    });
  }
  const checklist: ChecklistItem[] = [];
  const seenIds: Record<string, boolean> = {};
  if (data && Array.isArray(data.checklist)) {
    data.checklist.forEach((entry: any, idx: number) => {
      if (!entry || typeof entry !== "object") return;
      const item = strVal(entry.item);
      if (!item) return;
      let id = strVal(entry.id) || `c${idx + 1}`;
      if (seenIds[id]) {
        let suffix = 2;
        while (seenIds[`${id}_${suffix}`]) suffix += 1;
        id = `${id}_${suffix}`;
      }
      seenIds[id] = true;
      checklist.push({
        id,
        stage: strVal(entry.stage),
        item,
        spec_or_target: strVal(entry.spec_or_target),
        critical: entry.critical === true,
        page_number: normalizePageNumber(entry.page_number),
      });
    });
  }
  return {
    title: strVal(data && data.title) || "",
    flowchart,
    checklist,
  };
}

export default function ChecklistScreen() {
  const { locale, t, targetLang } = useLocale();
  const params = useLocalSearchParams<{ manualId?: string }>();
  const manualId = typeof params.manualId === "string" ? params.manualId : "";
  const storageKey = `${CHECKLIST_STORAGE_PREFIX}${manualId || "default"}`;

  const [manual, setManual] = useState<ManualRecord | null>(null);
  const [manualLoaded, setManualLoaded] = useState(false);
  const [equipment, setEquipment] = useState("");
  const [building, setBuilding] = useState(false);
  const [buildErr, setBuildErr] = useState<string | null>(null);
  const [checklist, setChecklist] = useState<ChecklistData | null>(null);
  const [checklistLang, setChecklistLang] = useState<string>("");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [translating, setTranslating] = useState(false);
  const [translateErr, setTranslateErr] = useState<string | null>(null);
  const [failedLang, setFailedLang] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);

  const persist = useCallback(
    async (
      nextChecklist: ChecklistData | null,
      nextLang: string,
      nextChecked: Record<string, boolean>,
    ) => {
      try {
        if (!nextChecklist) {
          await AsyncStorage.removeItem(storageKey);
          return;
        }
        const stored: StoredChecklist = {
          checklist: nextChecklist,
          targetLang: nextLang,
          checked: nextChecked,
        };
        await AsyncStorage.setItem(storageKey, JSON.stringify(stored));
      } catch (e) {
        // 저장 실패해도 화면 흐름은 이어간다.
      }
    },
    [storageKey],
  );

  useEffect(() => {
    let alive = true;
    (async () => {
      const list = await loadManuals();
      if (alive) {
        setManual(list.find((m) => m.id === manualId) || null);
        setManualLoaded(true);
      }
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (!alive || !raw) return;
        const stored = JSON.parse(raw) as StoredChecklist;
        if (stored && stored.checklist) {
          setChecklist(stored.checklist);
          setChecklistLang(stored.targetLang || "");
          setChecked(stored.checked && typeof stored.checked === "object" ? stored.checked : {});
        }
      } catch (e) {
        // ignore corrupt cache
      }
    })();
    return () => {
      alive = false;
    };
  }, [manualId, storageKey]);

  const build = async () => {
    if (!manual || building) return;
    setBuilding(true);
    setBuildErr(null);
    setTranslateErr(null);
    setExportMsg(null);
    setExportErr(null);
    setFailedLang(null);
    try {
      const res = await buildManualChecklist(
        {
          manual_context: manual.manualContext,
          equipment: equipment.trim() || manual.name,
          target_lang: targetLang,
        },
        locale,
      );
      const cl = normalizeChecklist(res);
      if (!cl.title) cl.title = t("checklist.defaultTitle");
      setChecklist(cl);
      setChecklistLang(targetLang);
      setChecked({});
      await persist(cl, targetLang, {});
      addWorkLog(buildChecklistWorkLog(manual, cl)).catch(() => {});
    } catch (e: any) {
      setBuildErr(e?.message || t("checklist.buildFailed"));
    } finally {
      setBuilding(false);
    }
  };

  // Translate the existing checklist in place whenever the target language changes.
  useEffect(() => {
    if (!checklist || building || translating) return;
    if (!checklistLang || checklistLang === targetLang) return;
    if (failedLang === targetLang) return;
    let alive = true;
    (async () => {
      setTranslating(true);
      setTranslateErr(null);
      try {
        const res = await translateChecklist(
          {
            checklist_data: {
              title: checklist.title,
              flowchart: checklist.flowchart,
              checklist: checklist.checklist,
            },
            target_lang: targetLang,
          },
          locale,
        );
        if (!alive) return;
        const merged = normalizeChecklist(res);
        if (!merged.title) merged.title = checklist.title;
        setChecklist(merged);
        setChecklistLang(targetLang);
        await persist(merged, targetLang, checked);
      } catch (e) {
        if (alive) {
          setTranslateErr(t("checklist.translateFailed"));
          setFailedLang(targetLang);
        }
      } finally {
        if (alive) setTranslating(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [
    targetLang,
    checklist,
    checklistLang,
    building,
    translating,
    failedLang,
    checked,
    locale,
    t,
    persist,
  ]);

  const toggleItem = async (id: string) => {
    const next = { ...checked, [id]: !checked[id] };
    setChecked(next);
    await persist(checklist, checklistLang, next);
  };

  const resetChecks = async () => {
    setChecked({});
    await persist(checklist, checklistLang, {});
  };

  const doExport = async () => {
    if (!checklist || exporting) return;
    setExporting(true);
    setExportMsg(null);
    setExportErr(null);
    try {
      const out = await exportChecklistXlsx(
        checklist,
        checked,
        manual?.name || checklist.title,
        targetLang,
      );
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

  const total = checklist?.checklist.length || 0;
  const done = checklist ? checklist.checklist.filter((item) => checked[item.id]).length : 0;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      {manual ? (
        <View style={styles.manualBanner}>
          <Text style={styles.manualBannerLabel}>{t("lib.selectedTitle")}</Text>
          <Text style={styles.manualBannerName} numberOfLines={2}>
            {manual.name}
          </Text>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.emptySub}>{t("match.manualMissing")}</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/")}>
            <Text style={styles.primaryTxt}>{t("diag.homeBtn")}</Text>
          </TouchableOpacity>
        </View>
      )}

      <TargetLangChips />

      {manual && (
        <View style={styles.card}>
          <Text style={styles.label}>{t("checklist.equipmentLabel")}</Text>
          <TextInput
            style={styles.input}
            placeholder={t("checklist.equipmentPlaceholder")}
            placeholderTextColor={colors.quiet}
            value={equipment}
            onChangeText={setEquipment}
            editable={!building}
          />
          <TouchableOpacity
            style={[styles.buildBtn, building && styles.disabledBtn]}
            onPress={build}
            disabled={building}
            activeOpacity={0.85}
          >
            {building ? (
              <View style={styles.busyRow}>
                <ActivityIndicator color={colors.white} />
                <Text style={styles.buildBtnTxt}>{t("checklist.building")}</Text>
              </View>
            ) : (
              <>
                <Icon name="checklist" color={colors.white} />
                <Text style={styles.buildBtnTxt}>{t("checklist.buildBtn")}</Text>
              </>
            )}
          </TouchableOpacity>
          {buildErr && <Text style={styles.error}>{buildErr}</Text>}
        </View>
      )}

      {checklist && (
        <>
          <View style={styles.card}>
            <Text style={styles.checklistTitle}>
              {checklist.title || t("checklist.defaultTitle")}
            </Text>
            <Text style={styles.sectionSub}>
              {t("checklist.langNotice", {
                lang: targetLanguageLabel(checklistLang || targetLang),
              })}
              {translating ? ` · ${t("checklist.translating")}` : ""}
            </Text>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${pct}%` }]} />
            </View>
            <Text style={styles.progressTxt}>
              {t("checklist.progress", { done, total })} · {pct}%
            </Text>
            {translateErr && (
              <View style={styles.errorRow}>
                <Text style={styles.error}>{translateErr}</Text>
                <TouchableOpacity
                  onPress={() => {
                    setFailedLang(null);
                    setTranslateErr(null);
                  }}
                >
                  <>
                    <Icon name="search" color={colors.key} />
                    <Text style={styles.linkTxt}>{t("match.retryBtn")}</Text>
                  </>
                </TouchableOpacity>
              </View>
            )}
          </View>

          <Text style={styles.sectionTitle}>{t("checklist.flowTitle")}</Text>
          {checklist.flowchart.map((stage, idx) => (
            <View key={`${stage.step_num}-${idx}`} style={styles.stageCard}>
              <View style={styles.stageHead}>
                <View style={styles.stepNum}>
                  <Text style={styles.stepNumTxt}>{stage.step_num}</Text>
                </View>
                <Text style={styles.stageTitle}>{stage.stage_title}</Text>
                {stage.page_number ? (
                  <Text style={styles.pageRef}>
                    {t("checklist.pageRef", { page: stage.page_number })}
                  </Text>
                ) : null}
              </View>
              {!!stage.summary && <Text style={styles.stageSummary}>{stage.summary}</Text>}
              {!!stage.key_check && (
                <Text style={styles.keyCheck}>
                  {t("checklist.keyCheck")}: {stage.key_check}
                </Text>
              )}
              {!!stage.caution && (
                <View style={styles.cautionBox}>
                  <Text style={styles.cautionTxt}>
                    {t("logs.safetyPrefix", { note: stage.caution })}
                  </Text>
                </View>
              )}
            </View>
          ))}

          <Text style={styles.sectionTitle}>{t("checklist.itemsTitle")}</Text>
          {checklist.checklist.map((item, idx) => {
            const isDone = !!checked[item.id];
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.itemCard, isDone && styles.itemCardDone]}
                onPress={() => toggleItem(item.id)}
                activeOpacity={0.85}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isDone }}
              >
                <View style={[styles.checkbox, isDone && styles.checkboxDone]}>
                  {isDone && <Icon name="check" color={colors.white} size={16} strokeWidth={2.4} />}
                </View>
                <View style={styles.itemBody}>
                  <View style={styles.itemMeta}>
                    <Text style={styles.itemStage}>
                      {idx + 1}. {item.stage || t("checklist.stage")}
                    </Text>
                    {item.critical && (
                      <View style={styles.criticalBadge}>
                        <Text style={styles.criticalTxt}>{t("checklist.critical")}</Text>
                      </View>
                    )}
                    {item.page_number ? (
                      <Text style={styles.pageRefSmall}>
                        {t("checklist.pageRef", { page: item.page_number })}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.itemTxt, isDone && styles.itemTxtDone]}>{item.item}</Text>
                  {!!item.spec_or_target && (
                    <Text style={styles.specTxt}>
                      {t("checklist.spec")}: {item.spec_or_target}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}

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
          <TouchableOpacity style={styles.resetBtn} onPress={resetChecks} activeOpacity={0.85}>
            <Text style={styles.resetBtnTxt}>{t("checklist.resetBtn")}</Text>
          </TouchableOpacity>
          {exportMsg && <Text style={styles.success}>{exportMsg}</Text>}
          {exportErr && <Text style={styles.error}>{exportErr}</Text>}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: PAGE, paddingBottom: 44, gap: 20, backgroundColor: colors.white, flexGrow: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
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
  input: {
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    paddingHorizontal: 14,
    fontFamily: font.regular,
    fontSize: 16,
    color: colors.text,
  },
  buildBtn: {
    backgroundColor: colors.key,
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  buildBtnTxt: { color: colors.white, fontFamily: font.semibold, fontSize: 16, flexShrink: 1 },
  busyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  emptySub: {
    fontFamily: font.regular,
    fontSize: 14,
    color: colors.quiet,
    textAlign: "center",
    lineHeight: 22,
  },
  primaryBtn: {
    backgroundColor: colors.key,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  primaryTxt: { color: colors.white, fontFamily: font.semibold, fontSize: 16, flexShrink: 1 },
  checklistTitle: { fontFamily: font.semibold, fontSize: 18, color: colors.text },
  sectionSub: { fontFamily: font.regular, fontSize: 13, color: colors.quiet },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: colors.line, overflow: "hidden" },
  progressFill: { height: 4, backgroundColor: colors.key, borderRadius: 2 },
  progressTxt: { fontFamily: font.medium, fontSize: 14, color: colors.key },
  sectionTitle: { fontFamily: font.semibold, fontSize: 20, color: colors.text, marginTop: 8 },
  stageCard: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 20, gap: 8 },
  stageHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepNum: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.keySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumTxt: { color: colors.key, fontFamily: font.semibold, fontSize: 15 },
  stageTitle: { flex: 1, fontFamily: font.semibold, fontSize: 16, color: colors.text },
  pageRef: { fontFamily: font.semibold, fontSize: 13, color: colors.quiet },
  stageSummary: { fontFamily: font.regular, fontSize: 14, color: colors.body, lineHeight: 22 },
  keyCheck: { fontFamily: font.medium, fontSize: 14, color: colors.key, lineHeight: 21 },
  cautionBox: { backgroundColor: colors.warnSoft, borderRadius: 10, padding: 8 },
  cautionTxt: { fontFamily: font.regular, fontSize: 13, color: colors.warn, lineHeight: 21 },
  itemCard: {
    flexDirection: "row",
    gap: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 20,
  },
  itemCardDone: { opacity: 0.72 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.quiet,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxDone: { backgroundColor: colors.key, borderColor: colors.key },
  itemBody: { flex: 1, gap: 4 },
  itemMeta: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  itemStage: { fontFamily: font.semibold, fontSize: 13, color: colors.quiet },
  criticalBadge: {
    backgroundColor: colors.dangerSoft,
    borderRadius: 8,
    paddingVertical: 2,
    paddingHorizontal: 7,
  },
  criticalTxt: { fontFamily: font.semibold, fontSize: 12, color: colors.danger },
  pageRefSmall: { fontFamily: font.semibold, fontSize: 13, color: colors.quiet },
  itemTxt: { fontFamily: font.medium, fontSize: 15, color: colors.text, lineHeight: 23 },
  itemTxtDone: { color: colors.body },
  specTxt: { fontFamily: font.regular, fontSize: 13, color: colors.quiet, lineHeight: 20 },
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
  resetBtn: {
    paddingVertical: 10,
    alignItems: "center",
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  resetBtnTxt: { fontFamily: font.semibold, fontSize: 14, color: colors.danger, flexShrink: 1 },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  error: { fontFamily: font.regular, fontSize: 14, color: colors.danger },
  success: { fontFamily: font.medium, fontSize: 14, color: colors.success },
  linkTxt: { fontFamily: font.semibold, fontSize: 14, color: colors.key },
  disabledBtn: { opacity: 0.5 },
});
