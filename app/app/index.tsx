import React, { useCallback, useMemo, useState } from "react";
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
import * as DocumentPicker from "expo-document-picker";
import { router, useFocusEffect } from "expo-router";
import { parseManualFile } from "../lib/api";
import { useLocale } from "../lib/i18n";
import {
  deleteManual,
  loadManuals,
  makeManualId,
  manualFromParsed,
  saveManual,
  storeManualPdf,
} from "../lib/manual-library";
import type { ManualRecord } from "../lib/manual-library";
import TargetLangChips from "../components/TargetLangChips";

function formatDate(ts: number): string {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => `${n}`.padStart(2, "0");
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

export default function LibraryScreen() {
  const { locale, t } = useLocale();
  const [manuals, setManuals] = useState<ManualRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const list = await loadManuals();
    setManuals(list);
    setSelectedId((prev) => (prev && list.some((m) => m.id === prev) ? prev : list[0]?.id ?? null));
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const list = await loadManuals();
        if (!active) return;
        setManuals(list);
        setSelectedId((prev) => (prev && list.some((m) => m.id === prev) ? prev : list[0]?.id ?? null));
        setLoading(false);
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const selected = useMemo(
    () => manuals.find((m) => m.id === selectedId) || null,
    [manuals, selectedId]
  );

  const addPdf = async () => {
    if (adding) return;
    setError(null);
    setStatus(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "*/*"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const file = res.assets[0];
      const name = file.name || "manual.pdf";
      const mime = (file.mimeType || "").toLowerCase();
      const isPdf = name.toLowerCase().endsWith(".pdf") || mime === "application/pdf";
      if (!isPdf) {
        setError(t("lib.unsupported"));
        return;
      }
      setAdding(true);
      try {
        const parsed = await parseManualFile(
          { uri: file.uri, name, mimeType: "application/pdf" },
          locale
        );
        const id = makeManualId();
        const record = manualFromParsed(
          parsed,
          name,
          Number(file.size) || 0,
          null
        );
        record.id = id;
        record.pdfUri = await storeManualPdf(file.uri, id);
        const next = await saveManual(record);
        setManuals(next);
        setSelectedId(id);
        if (record.textPages === 0) {
          setError(t("lib.noTextPages"));
        } else {
          setStatus(t("lib.saved", { name: record.name, pages: record.pageCount }));
        }
      } catch (e: any) {
        setError(e?.message || t("lib.addFailed"));
      } finally {
        setAdding(false);
      }
    } catch (e: any) {
      setError(e?.message || t("lib.addFailed"));
    }
  };

  const confirmDelete = (manual: ManualRecord) => {
    Alert.alert(t("lib.deleteConfirmTitle"), t("lib.deleteConfirmMsg", { name: manual.name }), [
      { text: t("home.close"), style: "cancel" },
      {
        text: t("lib.delete"),
        style: "destructive",
        onPress: async () => {
          const next = await deleteManual(manual.id);
          setManuals(next);
          setSelectedId((prev) =>
            prev === manual.id ? next[0]?.id ?? null : prev
          );
          setStatus(null);
        },
      },
    ]);
  };

  const openMatch = (source: "camera" | "library") => {
    if (!selected) return;
    router.push({ pathname: "/match", params: { manualId: selected.id, source } });
  };

  return (
    <ScrollView
      contentContainerStyle={styles.wrap}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.headerRow}>
        <View style={styles.brandBlock}>
          <Text style={styles.title}>PartSnap</Text>
          <Text style={styles.tagline}>{t("lib.tagline")}</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.navPill}
            onPress={() => router.push("/diagnosis")}
            activeOpacity={0.8}
          >
            <Text style={styles.navPillTxt}>{t("lib.diagnosisBtn")}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.navPill}
            onPress={() => router.push("/worklogs")}
            activeOpacity={0.8}
          >
            <Text style={styles.navPillTxt}>{t("lib.worklogsBtn")}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TargetLangChips />

      <View style={styles.card}>
        <TouchableOpacity
          style={[styles.addBtn, adding && styles.disabledBtn]}
          onPress={addPdf}
          disabled={adding}
          activeOpacity={0.85}
        >
          {adding ? (
            <View style={styles.addBtnRow}>
              <ActivityIndicator color="#fff" />
              <Text style={styles.addBtnTxt}>{t("lib.adding")}</Text>
            </View>
          ) : (
            <Text style={styles.addBtnTxt}>{t("lib.addBtn")}</Text>
          )}
        </TouchableOpacity>
        <Text style={styles.hint}>{t("lib.addHint")}</Text>
        {status && <Text style={styles.success}>{status}</Text>}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>

      {selected && (
        <View style={styles.selectedCard}>
          <Text style={styles.selectedLabel}>{t("lib.selectedTitle")}</Text>
          <Text style={styles.selectedName} numberOfLines={2}>
            {selected.name}
          </Text>
          <Text style={styles.selectedMeta}>
            {t("lib.cardMeta", {
              pages: selected.pageCount,
              textPages: selected.textPages,
              chars: selected.charCount,
            })}
          </Text>
          <Text style={styles.hint}>{t("lib.matchingHint")}</Text>
          <View style={styles.photoBtnRow}>
            <TouchableOpacity
              style={[styles.photoBtn, styles.photoBtnPrimary]}
              onPress={() => openMatch("camera")}
              activeOpacity={0.85}
            >
              <Text style={styles.photoBtnTxtPrimary}>{t("lib.cameraBtn")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.photoBtn, styles.photoBtnSecondary]}
              onPress={() => openMatch("library")}
              activeOpacity={0.85}
            >
              <Text style={styles.photoBtnTxt}>{t("lib.albumBtn")}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.secondaryRow}>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() =>
                router.push({ pathname: "/checklist", params: { manualId: selected.id } })
              }
              activeOpacity={0.85}
            >
              <Text style={styles.secondaryBtnTxt}>{t("lib.checklistBtn")}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() =>
                router.push({ pathname: "/diagnosis", params: { manualId: selected.id } })
              }
              activeOpacity={0.85}
            >
              <Text style={styles.secondaryBtnTxt}>{t("lib.diagnosisBtn")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>
          {t("lib.listTitle", { n: manuals.length })}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator color="#111214" style={styles.loading} />
      ) : manuals.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>{t("lib.emptyTitle")}</Text>
          <Text style={styles.emptySub}>{t("lib.emptySub")}</Text>
        </View>
      ) : (
        manuals.map((manual) => {
          const active = manual.id === selectedId;
          return (
            <TouchableOpacity
              key={manual.id}
              style={[styles.manualCard, active && styles.manualCardActive]}
              onPress={() => setSelectedId(manual.id)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <View style={styles.manualHead}>
                <Text style={styles.manualName} numberOfLines={2}>
                  {manual.name}
                </Text>
                <View style={[styles.badge, active && styles.badgeActive]}>
                  <Text style={[styles.badgeTxt, active && styles.badgeTxtActive]}>
                    {active ? t("lib.selected") : t("lib.select")}
                  </Text>
                </View>
              </View>
              <Text style={styles.meta}>
                {t("lib.cardMeta", {
                  pages: manual.pageCount,
                  textPages: manual.textPages,
                  chars: manual.charCount,
                })}{" "}
                · {formatDate(manual.addedAt)}
              </Text>
              {manual.keywords && manual.keywords.length > 0 && (
                <View style={styles.keywordRow}>
                  {manual.keywords.slice(0, 6).map((kw) => (
                    <View key={kw} style={styles.keywordChip}>
                      <Text style={styles.keywordTxt}>{kw}</Text>
                    </View>
                  ))}
                </View>
              )}
              <View style={styles.cardFooter}>
                <TouchableOpacity
                  onPress={() => confirmDelete(manual)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.deleteTxt}>{t("lib.delete")}</Text>
                </TouchableOpacity>
                {active && (
                  <TouchableOpacity
                    onPress={() => openMatch("camera")}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.openTxt}>{t("lib.cameraBtn")}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          );
        })
      )}

      <Text style={styles.footerNote}>PartSnap · Manual · Photo Match · Translate</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, gap: 14, backgroundColor: "#F6F7F9", flexGrow: 1 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    rowGap: 8,
  },
  brandBlock: { gap: 2 },
  title: { fontSize: 28, fontWeight: "800", color: "#111214" },
  tagline: { fontSize: 12, fontWeight: "700", color: "#6B7078" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: "auto" },
  navPill: {
    backgroundColor: "#fff",
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  navPillTxt: { fontSize: 12, fontWeight: "700", color: "#111214" },
  card: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 8 },
  addBtn: {
    backgroundColor: "#111214",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  addBtnRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  addBtnTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  hint: { fontSize: 12, color: "#9AA0A8", lineHeight: 17 },
  success: { fontSize: 13, fontWeight: "600", color: "#0E7A4E" },
  error: { fontSize: 13, color: "#DC2626" },
  disabledBtn: { opacity: 0.5 },
  selectedCard: {
    backgroundColor: "#101418",
    padding: 16,
    borderRadius: 18,
    gap: 8,
  },
  selectedLabel: { fontSize: 11, fontWeight: "800", color: "#4ADE80", letterSpacing: 1 },
  selectedName: { fontSize: 18, fontWeight: "800", color: "#fff" },
  meta: { fontSize: 12, color: "#6B7078" },
  selectedMeta: { fontSize: 12, color: "#9CA3AF" },
  photoBtnRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  photoBtn: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
  },
  photoBtnPrimary: { backgroundColor: "#22C55E" },
  photoBtnSecondary: { backgroundColor: "#1F2937", borderWidth: 1, borderColor: "#374151" },
  photoBtnTxtPrimary: { color: "#06210F", fontSize: 15, fontWeight: "800" },
  photoBtnTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  secondaryRow: { flexDirection: "row", gap: 8 },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#1F2937",
    borderWidth: 1,
    borderColor: "#374151",
  },
  secondaryBtnTxt: { color: "#E5E7EB", fontSize: 13, fontWeight: "700" },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: "#111214" },
  loading: { marginTop: 12 },
  emptyCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    gap: 6,
    alignItems: "center",
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: "#111214" },
  emptySub: { fontSize: 13, color: "#6B7078", textAlign: "center", lineHeight: 19 },
  manualCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  manualCardActive: { borderColor: "#22C55E", borderWidth: 2 },
  manualHead: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  manualName: { flex: 1, fontSize: 15, fontWeight: "700", color: "#111214" },
  badge: {
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 9,
    backgroundColor: "#F1F3F5",
  },
  badgeActive: { backgroundColor: "#E8F7EE" },
  badgeTxt: { fontSize: 11, fontWeight: "700", color: "#6B7078" },
  badgeTxtActive: { color: "#0E7A4E" },
  keywordRow: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  keywordChip: {
    backgroundColor: "#F1F3F5",
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  keywordTxt: { fontSize: 11, color: "#4B5563", fontWeight: "600" },
  cardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  deleteTxt: { fontSize: 12, fontWeight: "700", color: "#DC2626" },
  openTxt: { fontSize: 12, fontWeight: "700", color: "#0E7A4E" },
  footerNote: { fontSize: 11, color: "#9AA0A8", textAlign: "center", marginTop: 4 },
});
