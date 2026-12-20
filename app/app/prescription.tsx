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
import { submitFeedback } from "../lib/api";
import type { Mode, Step2Response } from "../lib/api";
import { saveDiagnosisLog } from "../lib/local-logs";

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

function confidenceColor(pct: number): string {
  if (pct >= 80) return "#0E9F6E";
  if (pct >= 60) return "#D97706";
  return "#DC2626";
}

export default function PrescriptionScreen() {
  const params = useLocalSearchParams<Params>();
  const result = useMemo(() => parseResult(params.result), [params.result]);
  const equipment = params.equipment || "";
  const mode: Mode = params.mode === "field" ? "field" : "maker";
  const symptom = params.symptom || "";
  const diagnosisId = useMemo(
    () => result?.diagnosis_id || `local-${result ? Date.now() : 0}`,
    [result]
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

  if (!result) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>처방 정보가 없습니다</Text>
        <Text style={styles.emptySub}>
          역추적 질문에 답하면 처방 카드가 만들어집니다. 처음부터 다시 진행해 주세요.
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/")}>
          <Text style={styles.primaryTxt}>처음으로</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const confidence = Math.max(0, Math.min(100, Math.round(Number(result.confidence_pct) || 0)));
  const actions = Array.isArray(result.actions) ? result.actions : [];
  const busy = submitting !== null;

  const sendFeedback = async (solved: boolean) => {
    if (busy || feedbackDone !== null) return;
    setSubmitting(solved);
    setError(null);
    try {
      await submitFeedback({
        diagnosis_id: diagnosisId,
        equipment,
        solved,
        note: note.trim() ? note.trim() : null,
      });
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
    } catch (e: any) {
      setError(e?.message || "피드백 전송에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.heroCard}>
        <View style={styles.badgeRow}>
          <View style={[styles.confidenceBadge, { backgroundColor: confidenceColor(confidence) }]}>
            <Text style={styles.confidenceTxt}>확신도 {confidence}%</Text>
          </View>
          {!!equipment && <Text style={styles.equipmentTxt}>{equipment}</Text>}
        </View>
        <Text style={styles.rootCauseLabel}>추정 원인</Text>
        <Text style={styles.rootCauseTxt}>{result.root_cause || "원인을 특정하지 못했습니다."}</Text>
      </View>

      <View>
        <Text style={styles.sectionTitle}>바로 실행할 처방 {actions.length}개</Text>
        <Text style={styles.sectionSub}>위에서부터 순서대로 적용해 보세요.</Text>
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
          <Text style={styles.safetyTitle}>안전 주의사항</Text>
          <Text style={styles.safetyTxt}>{result.safety_note}</Text>
        </View>
      )}

      <View style={styles.feedbackCard}>
        <Text style={styles.feedbackTitle}>이 처방으로 해결됐나요?</Text>
        {feedbackDone === null ? (
          <>
            <Text style={styles.feedbackSub}>
              결과를 남겨 주시면 같은 장비·증상의 다음 진단 정확도가 올라갑니다.
            </Text>
            <TextInput
              style={styles.noteInput}
              placeholder="추가 메모 (선택) — 예: 노즐 205℃로 낮추니 해결"
              placeholderTextColor="#9AA0A8"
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
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.solvedBtnTxt}>해결됨</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.unsolvedBtn, busy && styles.disabledBtn]}
                onPress={() => sendFeedback(false)}
                disabled={busy}
                activeOpacity={0.85}
              >
                {submitting === false ? (
                  <ActivityIndicator color="#111214" />
                ) : (
                  <Text style={styles.unsolvedBtnTxt}>아직 안 됨</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        ) : (
          <View style={styles.thanksBox}>
            <Text style={styles.thanksTitle}>
              {feedbackDone ? "해결되어 다행이에요!" : "피드백 감사합니다"}
            </Text>
            <Text style={styles.thanksSub}>
              {feedbackDone
                ? "이 결과는 같은 장비의 다음 진단에 반영됩니다."
                : "다른 처방이 필요하면 사진을 다시 올려 새로 진단해 보세요."}
            </Text>
          </View>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>

      <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/")}>
        <Text style={styles.primaryTxt}>새 진단 시작</Text>
      </TouchableOpacity>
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
  heroCard: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 8 },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  confidenceBadge: { borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  confidenceTxt: { color: "#fff", fontSize: 13, fontWeight: "700" },
  equipmentTxt: { fontSize: 13, color: "#6B7078", fontWeight: "600" },
  rootCauseLabel: { fontSize: 12, fontWeight: "700", color: "#6B7078", marginTop: 4 },
  rootCauseTxt: { fontSize: 18, fontWeight: "700", color: "#111214", lineHeight: 25 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: "#111214" },
  sectionSub: { fontSize: 13, color: "#6B7078", marginTop: 4 },
  actionCard: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 10 },
  actionHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  actionNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#111214",
    alignItems: "center",
    justifyContent: "center",
  },
  actionNumTxt: { color: "#fff", fontSize: 13, fontWeight: "700" },
  actionLabel: { flex: 1, fontSize: 15, fontWeight: "700", color: "#111214" },
  actionInstruction: { fontSize: 14, color: "#3A3F45", lineHeight: 21 },
  safetyCard: {
    backgroundColor: "#FFF7E6",
    borderRadius: 16,
    padding: 16,
    gap: 6,
    borderWidth: 1,
    borderColor: "#F5D08A",
  },
  safetyTitle: { fontSize: 14, fontWeight: "700", color: "#92400E" },
  safetyTxt: { fontSize: 14, color: "#78350F", lineHeight: 20 },
  feedbackCard: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 10 },
  feedbackTitle: { fontSize: 16, fontWeight: "700", color: "#111214" },
  feedbackSub: { fontSize: 13, color: "#6B7078", lineHeight: 19 },
  noteInput: {
    minHeight: 64,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E3E6EA",
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#111214",
    textAlignVertical: "top",
  },
  feedbackBtnRow: { flexDirection: "row", gap: 10 },
  solvedBtn: {
    flex: 1,
    backgroundColor: "#0E9F6E",
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
  },
  solvedBtnTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  unsolvedBtn: {
    flex: 1,
    backgroundColor: "#F1F3F5",
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  unsolvedBtnTxt: { color: "#111214", fontSize: 15, fontWeight: "700" },
  disabledBtn: { opacity: 0.5 },
  thanksBox: { gap: 4, paddingVertical: 4 },
  thanksTitle: { fontSize: 15, fontWeight: "700", color: "#0E9F6E" },
  thanksSub: { fontSize: 13, color: "#6B7078", lineHeight: 19 },
  error: { fontSize: 13, color: "#DC2626" },
  primaryBtn: {
    backgroundColor: "#111214",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  primaryTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
