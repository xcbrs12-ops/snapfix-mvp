import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { deleteDiagnosisLog, loadDiagnosisLogs, loadEquipmentProfiles } from "../lib/local-logs";
import type { DiagnosisLog, EquipmentProfile, FixStatus } from "../lib/local-logs";
import { useLocale } from "../lib/i18n";
import type { MessageKey } from "../lib/i18n";
import { colors, font, PAGE, confidenceColor } from "../lib/theme";

const STATUS_META: Record<FixStatus, { labelKey: MessageKey; color: string; bg: string }> = {
  solved: { labelKey: "logs.statusSolved", color: colors.success, bg: colors.successSoft },
  unsolved: { labelKey: "logs.statusUnsolved", color: colors.warn, bg: colors.warnSoft },
  pending: { labelKey: "logs.statusPending", color: colors.quiet, bg: colors.fill },
};

function formatDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => `${n}`.padStart(2, "0");
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export default function LogsScreen() {
  const { t } = useLocale();
  const [profiles, setProfiles] = useState<EquipmentProfile[]>([]);
  const [logs, setLogs] = useState<DiagnosisLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const [nextProfiles, nextLogs] = await Promise.all([
          loadEquipmentProfiles(),
          loadDiagnosisLogs(),
        ]);
        if (!active) return;
        setProfiles(nextProfiles);
        setLogs(nextLogs);
        setLoading(false);
      })();
      return () => {
        active = false;
      };
    }, []),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    const [nextProfiles, nextLogs] = await Promise.all([
      loadEquipmentProfiles(),
      loadDiagnosisLogs(),
    ]);
    setProfiles(nextProfiles);
    setLogs(nextLogs);
    setRefreshing(false);
  };

  const solvedCount = logs.filter((l) => l.status === "solved").length;
  const resolvedCount = logs.filter((l) => l.status !== "pending").length;
  const solveRate = resolvedCount > 0 ? Math.round((solvedCount / resolvedCount) * 100) : null;

  const removeLog = async (id: string) => {
    await deleteDiagnosisLog(id);
    setLogs((prev) => prev.filter((l) => l.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.key} />
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.wrap}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.key} />
      }
    >
      <View>
        <Text style={styles.subtitle}>{t("logs.subtitle")}</Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{profiles.length}</Text>
          <Text style={styles.statLabel}>{t("logs.statEquipment")}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{logs.length}</Text>
          <Text style={styles.statLabel}>{t("logs.statDiagnoses")}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{solveRate === null ? "-" : `${solveRate}%`}</Text>
          <Text style={styles.statLabel}>{t("logs.statRate")}</Text>
        </View>
      </View>

      <View>
        <Text style={styles.sectionTitle}>{t("logs.profilesTitle", { n: profiles.length })}</Text>
        <Text style={styles.sectionSub}>{t("logs.profilesSub")}</Text>
      </View>

      {profiles.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTxt}>{t("logs.profilesEmpty")}</Text>
        </View>
      ) : (
        profiles.map((profile) => {
          const profileLogs = logs.filter((l) => l.equipment_id === profile.id);
          const profileSolved = profileLogs.filter((l) => l.status === "solved").length;
          return (
            <View key={profile.id} style={styles.profileCard}>
              <View style={styles.profileHead}>
                <Text style={styles.profileMeta}>
                  {t("logs.profileMeta", {
                    diagnoses: profileLogs.length,
                    solved: profileSolved,
                  })}
                </Text>
              </View>
              <Text style={styles.profileName}>{profile.name}</Text>
              {!!profile.material_or_spec && (
                <Text style={styles.profileSpec}>{profile.material_or_spec}</Text>
              )}
              <Text style={styles.profileDate}>
                {t("logs.lastUpdated", { date: formatDate(profile.updated_at) })}
              </Text>
            </View>
          );
        })
      )}

      <View style={styles.sectionGap}>
        <Text style={styles.sectionTitle}>{t("logs.recordsTitle", { n: logs.length })}</Text>
        <Text style={styles.sectionSub}>{t("logs.recordsSub")}</Text>
      </View>

      {logs.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTxt}>{t("logs.recordsEmpty")}</Text>
          {logs.length === 0 && (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => router.push("/")}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryTxt}>{t("logs.startNew")}</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        logs.map((log) => {
          const meta = STATUS_META[log.status];
          const expanded = expandedId === log.id;
          const confidence = Math.max(
            0,
            Math.min(100, Math.round(Number(log.confidence_pct) || 0)),
          );
          const actions = Array.isArray(log.prescription?.actions) ? log.prescription!.actions : [];
          return (
            <View key={log.id} style={styles.logCard}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setExpandedId(expanded ? null : log.id)}
              >
                <View style={styles.logHead}>
                  <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.statusTxt, { color: meta.color }]}>
                      {t(meta.labelKey)}
                    </Text>
                  </View>
                  <Text style={styles.logDate}>{formatDate(log.created_at)}</Text>
                </View>
                <Text style={styles.logEquipment}>
                  {log.equipment_name || t("common.unknownEquipment")}
                </Text>
                {!!log.symptom_summary && (
                  <Text style={styles.logSymptom}>{log.symptom_summary}</Text>
                )}
                <View style={styles.logMetaRow}>
                  <Text style={[styles.confidenceTxt, { color: confidenceColor(confidence) }]}>
                    {t("logs.confidence", { n: confidence })}
                  </Text>
                </View>
                {!expanded && !!log.root_cause && (
                  <Text style={styles.logRootCause} numberOfLines={2}>
                    {t("logs.causePrefix", { cause: log.root_cause })}
                  </Text>
                )}
              </TouchableOpacity>

              {expanded && (
                <View style={styles.detail}>
                  <Text style={styles.detailLabel}>{t("logs.rootCauseLabel")}</Text>
                  <Text style={styles.detailTxt}>
                    {log.root_cause || t("logs.rootCauseUnknown")}
                  </Text>

                  {actions.length > 0 && (
                    <>
                      <Text style={styles.detailLabel}>
                        {t("logs.actionsLabel", { n: actions.length })}
                      </Text>
                      {actions.map((action, idx) => (
                        <Text key={`${log.id}-${idx}`} style={styles.detailAction}>
                          {idx + 1}. {action.label} — {action.instruction}
                        </Text>
                      ))}
                    </>
                  )}

                  {!!log.prescription?.safety_note && (
                    <Text style={styles.safetyNote}>
                      {t("logs.safetyPrefix", { note: log.prescription.safety_note })}
                    </Text>
                  )}

                  {!!log.note && (
                    <>
                      <Text style={styles.detailLabel}>{t("logs.myNote")}</Text>
                      <Text style={styles.detailTxt}>{log.note}</Text>
                    </>
                  )}

                  {!!log.prescription && (
                    <TouchableOpacity
                      style={styles.linkBtn}
                      onPress={() =>
                        router.push({
                          pathname: "/prescription",
                          params: {
                            result: JSON.stringify(log.prescription),
                            equipment: log.equipment_name,
                            mode: log.mode,
                            symptom: log.symptom_summary,
                          },
                        })
                      }
                    >
                      <Text style={styles.linkTxt}>{t("logs.viewCard")}</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity style={styles.deleteBtn} onPress={() => removeLog(log.id)}>
                    <Text style={styles.deleteTxt}>{t("logs.delete")}</Text>
                  </TouchableOpacity>
                </View>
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
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  subtitle: {
    fontFamily: font.regular,
    fontSize: 14,
    color: colors.quiet,
    marginTop: 4,
    lineHeight: 22,
  },
  statsRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  statCard: { flex: 1, paddingVertical: 16, alignItems: "center", gap: 4 },
  statValue: { fontFamily: font.medium, fontSize: 24, color: colors.key },
  statLabel: { fontFamily: font.medium, fontSize: 13, color: colors.quiet },
  sectionTitle: { fontFamily: font.semibold, fontSize: 20, color: colors.text, marginTop: 8 },
  sectionSub: { fontFamily: font.regular, fontSize: 14, color: colors.quiet, marginTop: 4 },
  sectionGap: { marginTop: 6 },
  profileCard: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 20, gap: 6 },
  profileHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  profileMeta: { fontFamily: font.medium, fontSize: 13, color: colors.quiet },
  profileName: { fontFamily: font.semibold, fontSize: 16, color: colors.text },
  profileSpec: { fontFamily: font.regular, fontSize: 14, color: colors.quiet },
  profileDate: { fontFamily: font.regular, fontSize: 13, color: colors.quiet },
  logCard: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 20, gap: 10 },
  logHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statusBadge: { borderRadius: 8, paddingVertical: 5, paddingHorizontal: 11 },
  statusTxt: { fontFamily: font.semibold, fontSize: 13 },
  logDate: { fontFamily: font.regular, fontSize: 13, color: colors.quiet },
  logEquipment: { fontFamily: font.semibold, fontSize: 16, color: colors.text, marginTop: 8 },
  logSymptom: {
    fontFamily: font.regular,
    fontSize: 15,
    color: colors.quiet,
    lineHeight: 23,
    marginTop: 4,
  },
  logMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 8,
    flexWrap: "wrap",
  },
  confidenceTxt: { fontFamily: font.medium, fontSize: 14 },
  logRootCause: {
    fontFamily: font.regular,
    fontSize: 14,
    color: colors.body,
    lineHeight: 22,
    marginTop: 8,
  },
  detail: { gap: 6, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  detailLabel: { fontFamily: font.semibold, fontSize: 13, color: colors.quiet, marginTop: 4 },
  detailTxt: { fontFamily: font.regular, fontSize: 15, color: colors.text, lineHeight: 24 },
  detailAction: { fontFamily: font.regular, fontSize: 15, color: colors.body, lineHeight: 24 },
  safetyNote: {
    fontFamily: font.regular,
    fontSize: 14,
    color: colors.warn,
    lineHeight: 22,
    marginTop: 4,
  },
  linkBtn: { paddingTop: 6 },
  linkTxt: { fontFamily: font.semibold, fontSize: 15, color: colors.key },
  deleteBtn: { paddingTop: 4, alignSelf: "flex-start" },
  deleteTxt: { fontFamily: font.medium, fontSize: 14, color: colors.danger },
  emptyCard: { backgroundColor: colors.fill, borderRadius: 12, padding: 20, gap: 12 },
  emptyTxt: { fontFamily: font.regular, fontSize: 15, color: colors.quiet, lineHeight: 23 },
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
