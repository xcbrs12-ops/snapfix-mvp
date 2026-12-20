import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { DEFAULT_MODE, diagnoseStep2 } from "../lib/api";
import type { FollowUpQuestion, Mode, Step1Response } from "../lib/api";
import { useLocale } from "../lib/i18n";

type Params = { mode?: string; step1?: string; manual_context?: string; equipment?: string; symptom?: string };

function parseStep1(raw?: string): Step1Response | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed as Step1Response;
  } catch (e) {
    return null;
  }
}

export default function FollowUpScreen() {
  const { locale, t } = useLocale();
  const params = useLocalSearchParams<Params>();
  const mode: Mode = params.mode === "maker" ? "maker" : DEFAULT_MODE;
  const step1 = useMemo(() => parseStep1(params.step1), [params.step1]);
  const manualContext = typeof params.manual_context === "string" ? params.manual_context : "";
  const fallbackEquipment = typeof params.equipment === "string" ? params.equipment : "";
  const fallbackSymptom = typeof params.symptom === "string" ? params.symptom : "";
  const equipmentName = step1?.equipment_detected || fallbackEquipment;
  const symptomSummary = step1?.symptom_summary || fallbackSymptom;

  const questions = useMemo<FollowUpQuestion[]>(() => {
    const list = Array.isArray(step1?.follow_up_questions) ? step1!.follow_up_questions : [];
    return list.slice(0, 2);
  }, [step1]);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allAnswered =
    questions.length === 0 ||
    questions.every((q, idx) => Boolean(answers[q.id || `q${idx + 1}`]));
  const canSubmit = !loading && !!step1 && allAnswered;

  const selectAnswer = (key: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
  };

  const submit = async () => {
    if (!step1 || !canSubmit) return;
    setLoading(true);
    setError(null);
    try {
      const qa_pairs = questions.map((q, idx) => ({
        question: q.question,
        answer: answers[q.id || `q${idx + 1}`],
      }));
      const result = await diagnoseStep2({
        mode,
        equipment: equipmentName,
        symptom_summary: symptomSummary,
        qa_pairs,
        manual_context: manualContext || undefined,
        locale,
      });
      router.push({
        pathname: "/prescription",
        params: {
          result: JSON.stringify(result),
          equipment: equipmentName,
          mode,
          symptom: symptomSummary,
        },
      });
    } catch (e: any) {
      setError(e?.message || t("followUp.failed"));
    } finally {
      setLoading(false);
    }
  };

  if (!step1) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>{t("followUp.emptyTitle")}</Text>
        <Text style={styles.emptySub}>{t("followUp.emptySub")}</Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => router.replace("/")}>
          <Text style={styles.primaryTxt}>{t("common.goHome")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.summaryCard}>
        <Text style={styles.badge}>{t("followUp.badge")}</Text>
        <Text style={styles.equipment}>
          {equipmentName || t("common.unknownEquipment")}
        </Text>
        {!!symptomSummary && <Text style={styles.symptom}>{symptomSummary}</Text>}
      </View>

      <View>
        <Text style={styles.sectionTitle}>{t("followUp.sectionTitle", { n: questions.length })}</Text>
        <Text style={styles.sectionSub}>{t("followUp.sectionSub")}</Text>
      </View>

      {questions.map((q, idx) => {
        const key = q.id || `q${idx + 1}`;
        const options = (
          Array.isArray(q.options) && q.options.length > 0
            ? q.options
            : [t("followUp.optionYes"), t("followUp.optionNo")]
        ).slice(0, 2);
        return (
          <View key={key} style={styles.questionCard}>
            <Text style={styles.questionIdx}>Q{idx + 1}</Text>
            <Text style={styles.questionTxt}>{q.question}</Text>
            <View style={styles.chipRow}>
              {options.map((opt) => {
                const selected = answers[key] === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.chip, selected && styles.chipActive]}
                    onPress={() => selectAnswer(key, opt)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipTxt, selected && styles.chipTxtActive]}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        );
      })}

      {error && <Text style={styles.error}>{error}</Text>}

      <TouchableOpacity
        style={[styles.primaryBtn, !canSubmit && styles.disabledBtn]}
        onPress={submit}
        disabled={!canSubmit}
        activeOpacity={0.85}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryTxt}>{t("followUp.submit")}</Text>
        )}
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
  summaryCard: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 6 },
  badge: { fontSize: 12, fontWeight: "700", color: "#2563EB" },
  equipment: { fontSize: 18, fontWeight: "700", color: "#111214" },
  symptom: { fontSize: 14, color: "#6B7078", lineHeight: 20 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: "#111214" },
  sectionSub: { fontSize: 13, color: "#6B7078", marginTop: 4 },
  questionCard: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 10 },
  questionIdx: { fontSize: 12, fontWeight: "700", color: "#2563EB" },
  questionTxt: { fontSize: 16, fontWeight: "600", color: "#111214", lineHeight: 22 },
  chipRow: { flexDirection: "row", gap: 10 },
  chip: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E3E6EA",
    backgroundColor: "#F9FAFB",
    alignItems: "center",
  },
  chipActive: { backgroundColor: "#111214", borderColor: "#111214" },
  chipTxt: { fontSize: 14, fontWeight: "600", color: "#3A3F45", textAlign: "center" },
  chipTxtActive: { color: "#fff" },
  error: { fontSize: 13, color: "#DC2626" },
  primaryBtn: {
    backgroundColor: "#111214",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  disabledBtn: { opacity: 0.4 },
  primaryTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
