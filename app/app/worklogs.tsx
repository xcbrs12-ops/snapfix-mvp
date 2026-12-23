import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useLocale } from "../lib/i18n";
import { clearWorkLogs, loadWorkLogs } from "../lib/work-logs";
import type { WorkLogEntry } from "../lib/work-logs";
import { exportWorkLogXlsx, formatLogDateTime } from "../lib/excel";

const TYPE_COLORS: Record<string, { bg: string; color: string }> = {
  match: { bg: "#E8F7EE", color: "#0E7A4E" },
  checklist: { bg: "#EEF2FF", color: "#3730A3" },
  diagnosis: { bg: "#FFF4E0", color: "#B45309" },
};

export default function WorkLogsScreen() {
  const { locale, t } = useLocale();
  const [logs, setLogs] = useState<WorkLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadWorkLogs().then((list) => {
        if (!active) return;
        setLogs(list);
        setLoading(false);
      });
      return () => {
        active = false;
      };
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    setLogs(await loadWorkLogs());
    setRefreshing(false);
  };

  const doExport = async () => {
    if (!logs.length || exporting) return;
    setExporting(true);
    setStatus(null);
    setError(null);
    try {
      const out = await exportWorkLogXlsx(logs, locale);
      setStatus(t("common.exported", { name: out.filename }));
    } catch (e) {
      setError(t("common.exportFailed"));
    } finally {
      setExporting(false);
    }
  };

  const confirmClear = () => {
    if (!logs.length) return;
    Alert.alert(t("worklogs.clearConfirmTitle"), t("worklogs.clearConfirmMsg", { n: logs.length }), [
      { text: t("home.close"), style: "cancel" },
      {
        text: t("worklogs.clearBtn"),
        style: "destructive",
        onPress: async () => {
          await clearWorkLogs();
          setLogs([]);
          setStatus(null);
        },
      },
    ]);
  };

  const typeLabel = (type: string) =>
    type === "diagnosis"
      ? t("worklogs.typeDiagnosis")
      : type === "checklist"
      ? t("worklogs.typeChecklist")
      : t("worklogs.typeMatch");

  return (
    <ScrollView
      contentContainerStyle={styles.wrap}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.headerRow}>
        <View style={styles.brandBlock}>
          <Text style={styles.title}>{t("worklogs.title")}</Text>
          <Text style={styles.tagline}>{t("worklogs.subtitle")}</Text>
        </View>
        <TouchableOpacity style={styles.navPill} onPress={() => router.replace("/")}>
          <Text style={styles.navPillTxt}>{t("diag.homeBtn")}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[styles.exportBtn, (!logs.length || exporting) && styles.disabledBtn]}
        onPress={doExport}
        disabled={!logs.length || exporting}
        activeOpacity={0.85}
      >
        {exporting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.exportBtnTxt}>{t("worklogs.exportBtn", { n: logs.length })}</Text>
        )}
      </TouchableOpacity>
      {logs.length > 0 && (
        <TouchableOpacity style={styles.clearBtn} onPress={confirmClear} activeOpacity={0.85}>
          <Text style={styles.clearBtnTxt}>{t("worklogs.clearBtn")}</Text>
        </TouchableOpacity>
      )}
      {status && <Text style={styles.success}>{status}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}

      {loading ? (
        <ActivityIndicator color="#111214" style={styles.loading} />
      ) : logs.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTxt}>{t("worklogs.empty")}</Text>
        </View>
      ) : (
        logs.map((entry) => {
          const colors = TYPE_COLORS[entry.type] || TYPE_COLORS.match;
          return (
            <View key={entry.id} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={[styles.typeBadge, { backgroundColor: colors.bg }]}>
                  <Text style={[styles.typeTxt, { color: colors.color }]}>{typeLabel(entry.type)}</Text>
                </View>
                <Text style={styles.dateTxt}>{formatLogDateTime(entry.ts)}</Text>
              </View>
              {!!entry.manualName && <Text style={styles.manualName}>{entry.manualName}</Text>}
              {(!!entry.detectedPart || !!entry.equipment) && (
                <Text style={styles.partTxt}>{entry.detectedPart || entry.equipment}</Text>
              )}
              {!!entry.symptom && <Text style={styles.bodyTxt}>{entry.symptom}</Text>}
              {!!entry.pageOrCause && (
                <Text style={styles.monoTxt}>{entry.pageOrCause}</Text>
              )}
              {!!entry.actions && <Text style={styles.monoTxt}>{entry.actions}</Text>}
              {!!entry.cautions && <Text style={styles.cautionTxt}>⚠ {entry.cautions}</Text>}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, gap: 12, backgroundColor: "#F6F7F9", flexGrow: 1 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  brandBlock: { flex: 1, gap: 2 },
  title: { fontSize: 24, fontWeight: "800", color: "#111214" },
  tagline: { fontSize: 12, color: "#6B7078" },
  navPill: {
    backgroundColor: "#fff",
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  navPillTxt: { fontSize: 12, fontWeight: "700", color: "#111214" },
  exportBtn: {
    backgroundColor: "#111214",
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  exportBtnTxt: { color: "#fff", fontSize: 14, fontWeight: "700" },
  clearBtn: { paddingVertical: 10, alignItems: "center" },
  clearBtnTxt: { fontSize: 13, fontWeight: "700", color: "#DC2626" },
  success: { fontSize: 13, fontWeight: "600", color: "#0E7A4E" },
  error: { fontSize: 13, color: "#DC2626" },
  loading: { marginTop: 12 },
  emptyCard: { backgroundColor: "#fff", borderRadius: 16, padding: 20, alignItems: "center" },
  emptyTxt: { fontSize: 13, color: "#6B7078" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  typeBadge: { borderRadius: 999, paddingVertical: 3, paddingHorizontal: 9 },
  typeTxt: { fontSize: 11, fontWeight: "800" },
  dateTxt: { fontSize: 11, color: "#6B7078" },
  manualName: { fontSize: 12, fontWeight: "700", color: "#6B7078" },
  partTxt: { fontSize: 15, fontWeight: "800", color: "#111214" },
  bodyTxt: { fontSize: 13, color: "#374151", lineHeight: 19 },
  monoTxt: { fontSize: 12, color: "#374151", lineHeight: 18 },
  cautionTxt: { fontSize: 12, color: "#B45309", lineHeight: 18 },
  disabledBtn: { opacity: 0.4 },
});
