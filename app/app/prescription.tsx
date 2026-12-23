import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { DEFAULT_MODE, submitFeedback } from "../lib/api";
import type { Mode, Step2Response } from "../lib/api";
import { useLocale } from "../lib/i18n";
import { saveDiagnosisLog } from "../lib/local-logs";
import {
  addWorkLog,
  buildDiagnosisWorkLog,
  loadWorkLogs,
  updateWorkLogStatus,
} from "../lib/work-logs";
import { exportDiagnosisXlsx } from "../lib/excel";
import Icon from "../components/Icon";
import { colors, font, PAGE, confidenceOnDeep } from "../lib/theme";

type Params = { result?: string; equipment?: string; mode?: string; symptom?: string };

function parseResult(raw?: string): Step2Response | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as Step2Response;
  } catch (e) {
    return null;
  }
}

export default function PrescriptionScreen() {
  const { locale, t } = useLocale();
  const params = useLocalSearchParams<Params>();
  const result = useMemo(() => parseResult(params.result), [params.result]);
  const equipment = params.equipment || "";
  const mode: Mode = params.mode === "maker" ? "maker" : DEFAULT_MODE;
  const symptom = params.symptom || "";
  const diagnosisId = useMemo(
    () => result?.diagnosis_id || `local-${result ? Date.now() : 0}`,
    [result],
  );

  // 처방 카드가 열리면 진단 기록을 '피드백 전' 상태로 먼저 남긴다.
  useEffect(() => {
    if (!result) return;
    saveDiagnosisLog({
      id: diagnosisId,
      equipment,
      mode,
      symptomSummary: symptom,
      result,
      status: "pending",
    }).catch(() => {});
  }, [result, diagnosisId, equipment, mode, symptom]);

  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState<boolean | null>(null);
  const [feedbackDone, setFeedbackDone] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [workLogId, setWorkLogId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);

  // Record the diagnosis in the PartSnap work log once (skip if already logged).
  useEffect(() => {
    if (!result) return;
    let alive = true;
    (async () => {
      try {
        const logs = await loadWorkLogs();
        const existing = logs.find((e) => e.diagnosisId && e.diagnosisId === result.diagnosis_id);
        if (existing) {
          if (alive) setWorkLogId(existing.id);
          return;
        }
        const entry = await addWorkLog(buildDiagnosisWorkLog(equipment, symptom, result, ""));
        if (alive) setWorkLogId(entry.id);
      } catch (e) {
        // work log 저장 실패해도 처방 화면은 계속 동작한다.
      }
    })();
    return () => {
      alive = false;
    };
  }, [result, equipment, symptom]);

  if (!result) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>{t("rx.emptyTitle")}</Text>
        <Text style={styles.emptySub}>{t("rx.emptySub")}</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/")}>
          <Text style={styles.primaryTxt}>{t("common.goHome")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const confidence = Math.max(0, Math.min(100, Math.round(Number(result.confidence_pct) || 0)));
  const badge = confidenceOnDeep(confidence);
  const actions = Array.isArray(result.actions) ? result.actions : [];
  const busy = submitting !== null;

  const sendFeedback = async (solved: boolean) => {
    if (busy || feedbackDone !== null) return;
    setSubmitting(solved);
    setError(null);
    try {
      await submitFeedback(
        {
          diagnosis_id: diagnosisId,
          equipment,
          solved,
          note: note.trim() ? note.trim() : null,
          symptom_summary: symptom || null,
          root_cause: result.root_cause || null,
          actions: actions,
        },
        locale,
      );
      await saveDiagnosisLog({
        id: diagnosisId,
        equipment,
        mode,
        symptomSummary: symptom,
        result,
        status: solved ? "solved" : "unsolved",
        note: note.trim() ? note.trim() : null,
      });
      setFeedbackDone(solved);
      if (workLogId) {
        await updateWorkLogStatus(workLogId, solved ? "solved" : "unsolved", note.trim() || "");
      }
    } catch (e: any) {
      setError(e?.message || t("rx.feedbackFailed"));
    } finally {
      setSubmitting(null);
    }
  };

  const doExport = async () => {
    if (exporting) return;
    setExporting(true);
    setExportMsg(null);
    setExportErr(null);
    try {
      const entry = buildDiagnosisWorkLog(equipment, symptom, result, "");
      if (feedbackDone !== null) {
        entry.status = feedbackDone ? "solved" : "unsolved";
        entry.note = note.trim();
      }
      const out = await exportDiagnosisXlsx(entry, locale);
      setExportMsg(t("common.exported", { name: out.filename }));
    } catch (e) {
      setExportErr(t("common.exportFailed"));
    } finally {
      setExporting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.heroCard}>
        <View style={styles.badgeRow}>
          <View style={[styles.confidenceBadge, { borderColor: badge.borderColor }]}>
            <Text style={[styles.confidenceTxt, { color: badge.color }]}>
              {t("rx.confidence", { n: confidence })}
            </Text>
          </View>
          {!!equipment && <Text style={styles.equipmentTxt}>{equipment}</Text>}
        </View>
        <Text style={styles.rootCauseLabel}>{t("rx.rootCauseLabel")}</Text>
        <Text style={styles.rootCauseTxt}>{result.root_cause || t("rx.rootCauseUnknown")}</Text>
      </View>

      <View>
        <Text style={styles.sectionTitle}>{t("rx.actionsTitle", { n: actions.length })}</Text>
        <Text style={styles.sectionSub}>{t("rx.actionsSub")}</Text>
      </View>

      {actions.map((action, idx) => (
        <View key={`${idx}-${action.label}`} style={styles.actionCard}>
          <View style={styles.actionHead}>
            <View style={styles.actionNum}>
              <Text style={styles.actionNumTxt}>{idx + 1}</Text>
            </View>
            <Text style={styles.actionLabel}>{action.label}</Text>
          </View>
          <Text style={styles.actionInstruction}>{action.instruction}</Text>
        </View>
      ))}

      {!!result.safety_note && (
        <View style={styles.safetyCard}>
          <Text style={styles.safetyTitle}>{t("rx.safetyTitle")}</Text>
          <Text style={styles.safetyTxt}>{result.safety_note}</Text>
        </View>
      )}

      <View style={styles.feedbackCard}>
        <Text style={styles.feedbackTitle}>{t("rx.feedbackTitle")}</Text>
        {feedbackDone === null ? (
          <>
            <Text style={styles.feedbackSub}>{t("rx.feedbackSub")}</Text>
            <TextInput
              style={styles.noteInput}
              placeholder={t("rx.notePlaceholder")}
              placeholderTextColor={colors.quiet}
              value={note}
              onChangeText={setNote}
              multiline
              editable={!busy}
            />
            <View style={styles.feedbackBtnRow}>
              <TouchableOpacity
                style={[styles.solvedBtn, busy && styles.disabledBtn]}
                onPress={() => sendFeedback(true)}
                disabled={busy}
                activeOpacity={0.85}
              >
                {submitting === true ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.solvedBtnTxt}>{t("rx.solved")}</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.unsolvedBtn, busy && styles.disabledBtn]}
                onPress={() => sendFeedback(false)}
                disabled={busy}
                activeOpacity={0.85}
              >
                {submitting === false ? (
                  <ActivityIndicator color={colors.key} />
                ) : (
                  <Text style={styles.unsolvedBtnTxt}>{t("rx.unsolved")}</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <View style={styles.thanksBox}>
            <Text style={styles.thanksTitle}>
              {feedbackDone ? t("rx.thanksSolvedTitle") : t("rx.thanksTitle")}
            </Text>
            <Text style={styles.thanksSub}>
              {feedbackDone ? t("rx.thanksSolvedSub") : t("rx.thanksUnsolvedSub")}
            </Text>
          </View>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>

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
            <Text style={styles.exportBtnTxt}>{t("diag.exportBtn")}</Text>
          </>
        )}
      </TouchableOpacity>
      {exportMsg && <Text style={styles.exportMsg}>{exportMsg}</Text>}
      {exportErr && <Text style={styles.error}>{exportErr}</Text>}

      <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/")}>
        <Text style={styles.primaryTxt}>{t("rx.startNew")}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: PAGE, paddingBottom: 44, gap: 20, backgroundColor: colors.white, flexGrow: 1 },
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
  exportMsg: { fontFamily: font.medium, fontSize: 14, color: colors.success },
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
  heroCard: {
    backgroundColor: colors.deep,
    marginHorizontal: -PAGE,
    marginTop: -PAGE,
    paddingHorizontal: PAGE,
    paddingTop: 18,
    paddingBottom: 26,
    gap: 10,
  },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  confidenceBadge: { borderWidth: 1, borderRadius: 6, paddingVertical: 5, paddingHorizontal: 10 },
  confidenceTxt: { fontFamily: font.medium, fontSize: 14 },
  equipmentTxt: { fontFamily: font.regular, fontSize: 14, color: colors.onDeep },
  rootCauseLabel: { fontFamily: font.regular, fontSize: 14, color: colors.onDeep, marginTop: 6 },
  rootCauseTxt: { fontFamily: font.semibold, fontSize: 24, lineHeight: 32, color: colors.white },
  sectionTitle: { fontFamily: font.semibold, fontSize: 20, color: colors.text, marginTop: 8 },
  sectionSub: { fontFamily: font.regular, fontSize: 14, color: colors.quiet, marginTop: 4 },
  actionCard: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 20, gap: 10 },
  actionHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  actionNum: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.keySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  actionNumTxt: { color: colors.key, fontFamily: font.semibold, fontSize: 15 },
  actionLabel: { flex: 1, fontFamily: font.semibold, fontSize: 16, color: colors.text },
  actionInstruction: { fontFamily: font.regular, fontSize: 15, color: colors.body, lineHeight: 24 },
  safetyCard: {
    backgroundColor: colors.warnSoft,
    borderRadius: 12,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.warnLine,
  },
  safetyTitle: { fontFamily: font.semibold, fontSize: 15, color: colors.warn },
  safetyTxt: { fontFamily: font.regular, fontSize: 15, color: colors.warn, lineHeight: 23 },
  feedbackCard: { backgroundColor: colors.fill, padding: 18, borderRadius: 12, gap: 12 },
  feedbackTitle: { fontFamily: font.semibold, fontSize: 16, color: colors.text },
  feedbackSub: { fontFamily: font.regular, fontSize: 14, color: colors.quiet, lineHeight: 22 },
  noteInput: {
    minHeight: 64,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: font.regular,
    fontSize: 15,
    color: colors.text,
    textAlignVertical: "top",
  },
  feedbackBtnRow: { flexDirection: "row", gap: 10 },
  solvedBtn: {
    flex: 1,
    backgroundColor: colors.success,
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  solvedBtnTxt: { color: colors.white, fontFamily: font.semibold, fontSize: 16, flexShrink: 1 },
  unsolvedBtn: {
    flex: 1,
    backgroundColor: colors.fill,
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.lineStrong,
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  unsolvedBtnTxt: { color: colors.text, fontFamily: font.semibold, fontSize: 16, flexShrink: 1 },
  disabledBtn: { opacity: 0.5 },
  thanksBox: { gap: 4, paddingVertical: 4 },
  thanksTitle: { fontFamily: font.semibold, fontSize: 16, color: colors.success },
  thanksSub: { fontFamily: font.regular, fontSize: 14, color: colors.quiet, lineHeight: 22 },
  error: { fontFamily: font.regular, fontSize: 14, color: colors.danger },
  primaryBtn: {
    backgroundColor: colors.key,
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  primaryTxt: { color: colors.white, fontFamily: font.semibold, fontSize: 16, flexShrink: 1 },
});
