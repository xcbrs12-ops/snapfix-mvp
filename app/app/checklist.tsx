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
    async (nextChecklist: ChecklistData | null, nextLang: string, nextChecked: Record<string, boolean>) => {
      try {
        if (!nextChecklist) {
          await AsyncStorage.removeItem(storageKey);
          return;
        }
        const stored: StoredChecklist = { checklist: nextChecklist, targetLang: nextLang, checked: nextChecked };
        await AsyncStorage.setItem(storageKey, JSON.stringify(stored));
      } catch (e) {
        // 저장 실패해도 화면 흐름은 이어간다.
      }
    },
    [storageKey]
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
        locale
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
          locale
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
  }, [targetLang, checklist, checklistLang, building, translating, failedLang, checked, locale, t, persist]);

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
      const out = await exportChecklistXlsx(checklist, checked, manual?.name || checklist.title, targetLang);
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

  const total = checklist?.checklist.length || 0;
  const done = checklist
    ? checklist.checklist.filter((item) => checked[item.id]).length
    : 0;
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
            placeholderTextColor="#9AA0A8"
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
                <ActivityIndicator color="#fff" />
                <Text style={styles.buildBtnTxt}>{t("checklist.building")}</Text>
              </View>
            ) : (
              <Text style={styles.buildBtnTxt}>{t("checklist.buildBtn")}</Text>
            )}
          </TouchableOpacity>
          {buildErr && <Text style={styles.error}>{buildErr}</Text>}
        </View>
      )}

      {checklist && (
        <>
          <View style={styles.card}>
            <Text style={styles.checklistTitle}>{checklist.title || t("checklist.defaultTitle")}</Text>
            <Text style={styles.sectionSub}>
              {t("checklist.langNotice", { lang: targetLanguageLabel(checklistLang || targetLang) })}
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
                  <Text style={styles.linkTxt}>
                    {t("match.retryBtn")}
                  </Text>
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
                  <Text style={styles.pageRef}>{t("checklist.pageRef", { page: stage.page_number })}</Text>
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
                  <Text style={styles.cautionTxt}>⚠ {stage.caution}</Text>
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
                  <Text style={styles.checkboxTxt}>{isDone ? "✓" : ""}</Text>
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
              <ActivityIndicator color="#111214" />
            ) : (
              <Text style={styles.exportBtnTxt}>{t("match.exportBtn")}</Text>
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
  wrap: { padding: 20, gap: 12, backgroundColor: "#F6F7F9", flexGrow: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F6F7F9",
  },
  manualBanner: { backgroundColor: "#101418", borderRadius: 16, padding: 14, gap: 2 },
  manualBannerLabel: { fontSize: 11, fontWeight: "800", color: "#4ADE80", letterSpacing: 1 },
  manualBannerName: { fontSize: 16, fontWeight: "800", color: "#fff" },
  card: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 8 },
  label: { fontSize: 12, fontWeight: "700", color: "#6B7078" },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E3E6EA",
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 14,
    fontSize: 15,
    color: "#111214",
  },
  buildBtn: { backgroundColor: "#111214", padding: 15, borderRadius: 14, alignItems: "center" },
  buildBtnTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  busyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  emptySub: { fontSize: 13, color: "#6B7078", textAlign: "center", lineHeight: 19 },
  primaryBtn: { backgroundColor: "#111214", paddingVertical: 14, borderRadius: 14, alignItems: "center" },
  primaryTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  checklistTitle: { fontSize: 18, fontWeight: "800", color: "#111214" },
  sectionSub: { fontSize: 12, color: "#6B7078" },
  progressTrack: { height: 8, borderRadius: 999, backgroundColor: "#E9ECEF", overflow: "hidden" },
  progressFill: { height: 8, backgroundColor: "#22C55E", borderRadius: 999 },
  progressTxt: { fontSize: 12, fontWeight: "700", color: "#0E7A4E" },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: "#111214", marginTop: 4 },
  stageCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  stageHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#111214",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumTxt: { color: "#fff", fontSize: 12, fontWeight: "800" },
  stageTitle: { flex: 1, fontSize: 15, fontWeight: "800", color: "#111214" },
  pageRef: { fontSize: 11, fontWeight: "700", color: "#6B7078" },
  stageSummary: { fontSize: 13, color: "#374151", lineHeight: 19 },
  keyCheck: { fontSize: 12, fontWeight: "700", color: "#0E7A4E", lineHeight: 18 },
  cautionBox: { backgroundColor: "#FFF7ED", borderRadius: 10, padding: 8 },
  cautionTxt: { fontSize: 12, color: "#7C2D12", lineHeight: 18 },
  itemCard: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  itemCardDone: { backgroundColor: "#F0FDF4", borderColor: "#86EFAC" },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "#9AA0A8",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxDone: { backgroundColor: "#22C55E", borderColor: "#22C55E" },
  checkboxTxt: { color: "#fff", fontSize: 14, fontWeight: "900" },
  itemBody: { flex: 1, gap: 4 },
  itemMeta: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  itemStage: { fontSize: 11, fontWeight: "700", color: "#6B7078" },
  criticalBadge: {
    backgroundColor: "#DC2626",
    borderRadius: 999,
    paddingVertical: 2,
    paddingHorizontal: 7,
  },
  criticalTxt: { fontSize: 10, fontWeight: "800", color: "#fff" },
  pageRefSmall: { fontSize: 11, fontWeight: "700", color: "#6B7078" },
  itemTxt: { fontSize: 14, fontWeight: "600", color: "#111214", lineHeight: 20 },
  itemTxtDone: { color: "#4B5563" },
  specTxt: { fontSize: 12, color: "#6B7078", lineHeight: 17 },
  exportBtn: {
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  exportBtnTxt: { fontSize: 14, fontWeight: "700", color: "#111214" },
  resetBtn: { paddingVertical: 10, alignItems: "center" },
  resetBtnTxt: { fontSize: 13, fontWeight: "700", color: "#DC2626" },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  error: { fontSize: 13, color: "#DC2626" },
  success: { fontSize: 13, fontWeight: "600", color: "#0E7A4E" },
  linkTxt: { fontSize: 13, fontWeight: "700", color: "#2563EB" },
  disabledBtn: { opacity: 0.5 },
});
