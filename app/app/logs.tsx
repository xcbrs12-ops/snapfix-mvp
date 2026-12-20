import React, { useCallback, useMemo, useState } from "react";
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
import {
  deleteDiagnosisLog,
  loadDiagnosisLogs,
  loadEquipmentProfiles,
} from "../lib/local-logs";
import type { DiagnosisLog, EquipmentProfile, FixStatus } from "../lib/local-logs";
import type { Mode } from "../lib/api";

type Filter = "all" | Mode;

const STATUS_META: Record<FixStatus, { label: string; color: string; bg: string }> = {
  solved: { label: "해결됨", color: "#0E9F6E", bg: "#E6F6F0" },
  unsolved: { label: "아직 안 됨", color: "#B45309", bg: "#FFF4E0" },
  pending: { label: "피드백 전", color: "#6B7078", bg: "#F1F3F5" },
};

const MODE_LABEL: Record<Mode, string> = {
  maker: "3D 프린팅·메이커",
  field: "현장 설비·기계",
};

function confidenceColor(pct: number): string {
  if (pct >= 80) return "#0E9F6E";
  if (pct >= 60) return "#D97706";
  return "#DC2626";
}

function formatDate(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => `${n}`.padStart(2, "0");
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function LogsScreen() {
  const [profiles, setProfiles] = useState<EquipmentProfile[]>([]);
  const [logs, setLogs] = useState<DiagnosisLog[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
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
    }, [])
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

  const filteredProfiles = useMemo(
    () => profiles.filter((p) => filter === "all" || p.mode === filter),
    [profiles, filter]
  );
  const filteredLogs = useMemo(
    () => logs.filter((l) => filter === "all" || l.mode === filter),
    [logs, filter]
  );

  const solvedCount = filteredLogs.filter((l) => l.status === "solved").length;
  const resolvedCount = filteredLogs.filter((l) => l.status !== "pending").length;
  const solveRate = resolvedCount > 0 ? Math.round((solvedCount / resolvedCount) * 100) : null;

  const removeLog = async (id: string) => {
    await deleteDiagnosisLog(id);
    setLogs((prev) => prev.filter((l) => l.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color="#111214" />
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.wrap}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#111214" />
      }
    >
      <View>
        <Text style={styles.title}>내 장비 해결 DB</Text>
        <Text style={styles.subtitle}>
          저장된 장비 프로필과 지난 진단·해결 기록을 한눈에 봅니다.
        </Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{filteredProfiles.length}</Text>
          <Text style={styles.statLabel}>저장된 장비</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{filteredLogs.length}</Text>
          <Text style={styles.statLabel}>진단 기록</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{solveRate === null ? "-" : `${solveRate}%`}</Text>
          <Text style={styles.statLabel}>해결률</Text>
        </View>
      </View>

      <View style={styles.seg}>
        <TouchableOpacity
          style={[styles.segBtn, filter === "all" && styles.segActive]}
          onPress={() => setFilter("all")}
        >
          <Text style={[styles.segTxt, filter === "all" && styles.segTxtActive]}>전체</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segBtn, filter === "maker" && styles.segActive]}
          onPress={() => setFilter("maker")}
        >
          <Text style={[styles.segTxt, filter === "maker" && styles.segTxtActive]}>메이커</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segBtn, filter === "field" && styles.segActive]}
          onPress={() => setFilter("field")}
        >
          <Text style={[styles.segTxt, filter === "field" && styles.segTxtActive]}>현장</Text>
        </TouchableOpacity>
      </View>

      <View>
        <Text style={styles.sectionTitle}>저장된 장비 프로필 {filteredProfiles.length}대</Text>
        <Text style={styles.sectionSub}>진단할 때 확인된 장비가 자동으로 쌓입니다.</Text>
      </View>

      {filteredProfiles.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTxt}>
            {profiles.length === 0
              ? "아직 저장된 장비가 없습니다. 사진으로 진단하면 장비 프로필이 자동 저장됩니다."
              : "선택한 모드에 저장된 장비가 없습니다."}
          </Text>
        </View>
      ) : (
        filteredProfiles.map((profile) => {
          const profileLogs = logs.filter((l) => l.equipment_id === profile.id);
          const profileSolved = profileLogs.filter((l) => l.status === "solved").length;
          return (
            <View key={profile.id} style={styles.profileCard}>
              <View style={styles.profileHead}>
                <View style={styles.modeBadge}>
                  <Text style={styles.modeBadgeTxt}>
                    {profile.mode === "maker" ? "메이커" : "현장"}
                  </Text>
                </View>
                <Text style={styles.profileMeta}>
                  진단 {profileLogs.length}건 · 해결 {profileSolved}건
                </Text>
              </View>
              <Text style={styles.profileName}>{profile.name}</Text>
              {!!profile.material_or_spec && (
                <Text style={styles.profileSpec}>{profile.material_or_spec}</Text>
              )}
              <Text style={styles.profileDate}>
                최근 업데이트 {formatDate(profile.updated_at)}
              </Text>
            </View>
          );
        })
      )}

      <View style={styles.sectionGap}>
        <Text style={styles.sectionTitle}>진단 기록 {filteredLogs.length}건</Text>
        <Text style={styles.sectionSub}>카드를 누르면 처방 내용과 메모를 펼쳐 봅니다.</Text>
      </View>

      {filteredLogs.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTxt}>
            {logs.length === 0
              ? "아직 진단 기록이 없습니다. 첫 사진을 올려 진단을 시작해 보세요."
              : "선택한 모드의 진단 기록이 없습니다."}
          </Text>
          {logs.length === 0 && (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => router.push("/")}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryTxt}>새 진단 시작</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        filteredLogs.map((log) => {
          const meta = STATUS_META[log.status];
          const expanded = expandedId === log.id;
          const confidence = Math.max(
            0,
            Math.min(100, Math.round(Number(log.confidence_pct) || 0))
          );
          const actions = Array.isArray(log.prescription?.actions)
            ? log.prescription!.actions
            : [];
          return (
            <View key={log.id} style={styles.logCard}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setExpandedId(expanded ? null : log.id)}
              >
                <View style={styles.logHead}>
                  <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.statusTxt, { color: meta.color }]}>{meta.label}</Text>
                  </View>
                  <Text style={styles.logDate}>{formatDate(log.created_at)}</Text>
                </View>
                <Text style={styles.logEquipment}>{log.equipment_name || "장비 미상"}</Text>
                {!!log.symptom_summary && (
                  <Text style={styles.logSymptom}>{log.symptom_summary}</Text>
                )}
                <View style={styles.logMetaRow}>
                  <View
                    style={[styles.confidenceBadge, { backgroundColor: confidenceColor(confidence) }]}
                  >
                    <Text style={styles.confidenceTxt}>확신도 {confidence}%</Text>
                  </View>
                  <Text style={styles.logMode}>{MODE_LABEL[log.mode]}</Text>
                </View>
                {!expanded && !!log.root_cause && (
                  <Text style={styles.logRootCause} numberOfLines={2}>
                    원인: {log.root_cause}
                  </Text>
                )}
              </TouchableOpacity>

              {expanded && (
                <View style={styles.detail}>
                  <Text style={styles.detailLabel}>추정 원인</Text>
                  <Text style={styles.detailTxt}>
                    {log.root_cause || "원인을 특정하지 못했습니다."}
                  </Text>

                  {actions.length > 0 && (
                    <>
                      <Text style={styles.detailLabel}>처방 {actions.length}개</Text>
                      {actions.map((action, idx) => (
                        <Text key={`${log.id}-${idx}`} style={styles.detailAction}>
                          {idx + 1}. {action.label} — {action.instruction}
                        </Text>
                      ))}
                    </>
                  )}

                  {!!log.prescription?.safety_note && (
                    <Text style={styles.safetyNote}>
                      주의: {log.prescription.safety_note}
                    </Text>
                  )}

                  {!!log.note && (
                    <>
                      <Text style={styles.detailLabel}>내 메모</Text>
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
                      <Text style={styles.linkTxt}>처방 카드 다시 보기</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity style={styles.deleteBtn} onPress={() => removeLog(log.id)}>
                    <Text style={styles.deleteTxt}>이 기록 삭제</Text>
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
  wrap: { padding: 20, gap: 14, backgroundColor: "#F6F7F9", flexGrow: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F6F7F9",
  },
  title: { fontSize: 26, fontWeight: "700", color: "#111214" },
  subtitle: { fontSize: 13, color: "#6B7078", marginTop: 4, lineHeight: 19 },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
    gap: 4,
  },
  statValue: { fontSize: 20, fontWeight: "700", color: "#111214" },
  statLabel: { fontSize: 12, fontWeight: "600", color: "#6B7078" },
  seg: { flexDirection: "row", backgroundColor: "#fff", borderRadius: 999, padding: 4 },
  segBtn: { flex: 1, paddingVertical: 11, borderRadius: 999, alignItems: "center" },
  segActive: { backgroundColor: "#111214" },
  segTxt: { fontSize: 14, fontWeight: "600", color: "#6B7078" },
  segTxtActive: { color: "#fff" },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: "#111214" },
  sectionSub: { fontSize: 13, color: "#6B7078", marginTop: 4 },
  sectionGap: { marginTop: 6 },
  profileCard: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 6 },
  profileHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  modeBadge: {
    backgroundColor: "#F1F3F5",
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  modeBadgeTxt: { fontSize: 12, fontWeight: "700", color: "#3A3F45" },
  profileMeta: { fontSize: 12, fontWeight: "600", color: "#6B7078" },
  profileName: { fontSize: 16, fontWeight: "700", color: "#111214" },
  profileSpec: { fontSize: 13, color: "#6B7078" },
  profileDate: { fontSize: 12, color: "#9AA0A8" },
  logCard: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 10 },
  logHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  statusBadge: { borderRadius: 999, paddingVertical: 5, paddingHorizontal: 11 },
  statusTxt: { fontSize: 12, fontWeight: "700" },
  logDate: { fontSize: 12, color: "#9AA0A8" },
  logEquipment: { fontSize: 16, fontWeight: "700", color: "#111214", marginTop: 8 },
  logSymptom: { fontSize: 14, color: "#6B7078", lineHeight: 20, marginTop: 4 },
  logMetaRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 8, flexWrap: "wrap" },
  confidenceBadge: { borderRadius: 999, paddingVertical: 5, paddingHorizontal: 10 },
  confidenceTxt: { color: "#fff", fontSize: 12, fontWeight: "700" },
  logMode: { fontSize: 12, fontWeight: "600", color: "#6B7078" },
  logRootCause: { fontSize: 13, color: "#3A3F45", lineHeight: 19, marginTop: 8 },
  detail: { gap: 6, borderTopWidth: 1, borderTopColor: "#EEF0F3", paddingTop: 10 },
  detailLabel: { fontSize: 12, fontWeight: "700", color: "#6B7078", marginTop: 4 },
  detailTxt: { fontSize: 14, color: "#111214", lineHeight: 21 },
  detailAction: { fontSize: 14, color: "#3A3F45", lineHeight: 21 },
  safetyNote: { fontSize: 13, color: "#92400E", lineHeight: 19, marginTop: 4 },
  linkBtn: { paddingTop: 6 },
  linkTxt: { fontSize: 14, fontWeight: "700", color: "#2563EB" },
  deleteBtn: { paddingTop: 4, alignSelf: "flex-start" },
  deleteTxt: { fontSize: 13, fontWeight: "600", color: "#DC2626" },
  emptyCard: { backgroundColor: "#fff", padding: 18, borderRadius: 16, gap: 12 },
  emptyTxt: { fontSize: 14, color: "#6B7078", lineHeight: 20 },
  primaryBtn: {
    backgroundColor: "#111214",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  primaryTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
