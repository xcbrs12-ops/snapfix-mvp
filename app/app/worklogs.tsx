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
import Icon from "../components/Icon";
import { colors, font, PAGE } from "../lib/theme";

const TYPE_COLORS: Record<string, { bg: string; color: string }> = {
  match: { bg: colors.keySoft, color: colors.key },
  checklist: { bg: colors.fill, color: colors.body },
  diagnosis: { bg: colors.warnSoft, color: colors.warn },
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
    }, []),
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
    Alert.alert(
      t("worklogs.clearConfirmTitle"),
      t("worklogs.clearConfirmMsg", { n: logs.length }),
      [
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
      ],
    );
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
          <ActivityIndicator color={colors.white} />
        ) : (
          <>
            <Icon name="sheet" color={colors.white} />
            <Text style={styles.exportBtnTxt}>{t("worklogs.exportBtn", { n: logs.length })}</Text>
          </>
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
        <ActivityIndicator color={colors.key} style={styles.loading} />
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
                  <Text style={[styles.typeTxt, { color: colors.color }]}>
                    {typeLabel(entry.type)}
                  </Text>
                </View>
                <Text style={styles.dateTxt}>{formatLogDateTime(entry.ts)}</Text>
              </View>
              {!!entry.manualName && <Text style={styles.manualName}>{entry.manualName}</Text>}
              {(!!entry.detectedPart || !!entry.equipment) && (
                <Text style={styles.partTxt}>{entry.detectedPart || entry.equipment}</Text>
              )}
              {!!entry.symptom && <Text style={styles.bodyTxt}>{entry.symptom}</Text>}
              {!!entry.pageOrCause && <Text style={styles.monoTxt}>{entry.pageOrCause}</Text>}
              {!!entry.actions && <Text style={styles.monoTxt}>{entry.actions}</Text>}
              {!!entry.cautions && (
                <Text style={styles.cautionTxt}>
                  {t("logs.safetyPrefix", { note: entry.cautions })}
                </Text>
              )}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: PAGE, paddingBottom: 44, gap: 20, backgroundColor: colors.white, flexGrow: 1 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  brandBlock: { flex: 1, gap: 2 },
  tagline: { fontFamily: font.regular, fontSize: 14, color: colors.quiet },
  navPill: {
    backgroundColor: colors.white,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  navPillTxt: { fontFamily: font.semibold, fontSize: 13, color: colors.text },
  exportBtn: {
    backgroundColor: colors.key,
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: "center",
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  exportBtnTxt: { color: colors.white, fontFamily: font.semibold, fontSize: 15, flexShrink: 1 },
  clearBtn: {
    paddingVertical: 10,
    alignItems: "center",
    minHeight: 52,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  clearBtnTxt: { fontFamily: font.semibold, fontSize: 14, color: colors.danger, flexShrink: 1 },
  success: { fontFamily: font.medium, fontSize: 14, color: colors.success },
  error: { fontFamily: font.regular, fontSize: 14, color: colors.danger },
  loading: { marginTop: 12 },
  emptyCard: { backgroundColor: colors.fill, borderRadius: 12, padding: 20, gap: 12 },
  emptyTxt: { fontFamily: font.regular, fontSize: 14, color: colors.quiet },
  card: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 20, gap: 6 },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  typeBadge: { borderRadius: 8, paddingVertical: 3, paddingHorizontal: 9 },
  typeTxt: { fontFamily: font.semibold, fontSize: 13 },
  dateTxt: { fontFamily: font.regular, fontSize: 13, color: colors.quiet },
  manualName: { fontFamily: font.semibold, fontSize: 13, color: colors.quiet },
  partTxt: { fontFamily: font.semibold, fontSize: 16, color: colors.text },
  bodyTxt: { fontFamily: font.regular, fontSize: 14, color: colors.body, lineHeight: 22 },
  monoTxt: { fontFamily: font.regular, fontSize: 13, color: colors.body, lineHeight: 21 },
  cautionTxt: { fontFamily: font.regular, fontSize: 13, color: colors.warn, lineHeight: 21 },
  disabledBtn: { opacity: 0.4 },
});
