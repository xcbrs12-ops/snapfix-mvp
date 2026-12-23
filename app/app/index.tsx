import React, { useCallback, useMemo, useRef, useState } from "react";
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
import Icon from "../components/Icon";
import type { IconName } from "../components/Icon";
import PartDrawing from "../components/PartDrawing";
import TargetLangChips from "../components/TargetLangChips";
import { PAGE, colors, font } from "../lib/theme";

function formatDate(ts: number): string {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => `${n}`.padStart(2, "0");
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

function MenuRow({
  icon,
  label,
  onPress,
  first,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  first?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.menuRow, first && styles.menuRowFirst]}
      onPress={onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
    >
      <Icon name={icon} color={colors.key} size={25} strokeWidth={1.4} />
      <Text style={styles.menuLabel}>{label}</Text>
      <Icon name="chevron" color={colors.quiet} size={16} />
    </TouchableOpacity>
  );
}

export default function LibraryScreen() {
  const { locale, t } = useLocale();
  const scrollRef = useRef<ScrollView>(null);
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
    setSelectedId((prev) =>
      prev && list.some((m) => m.id === prev) ? prev : (list[0]?.id ?? null),
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        const list = await loadManuals();
        if (!active) return;
        setManuals(list);
        setSelectedId((prev) =>
          prev && list.some((m) => m.id === prev) ? prev : (list[0]?.id ?? null),
        );
        setLoading(false);
      })();
      return () => {
        active = false;
      };
    }, []),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const selected = useMemo(
    () => manuals.find((m) => m.id === selectedId) || null,
    [manuals, selectedId],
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
          locale,
        );
        const id = makeManualId();
        const record = manualFromParsed(parsed, name, Number(file.size) || 0, null);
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
          setSelectedId((prev) => (prev === manual.id ? (next[0]?.id ?? null) : prev));
          setStatus(null);
        },
      },
    ]);
  };

  const openMatch = (source: "camera" | "library") => {
    if (!selected) return;
    router.push({ pathname: "/match", params: { manualId: selected.id, source } });
  };

  const selectManual = (id: string) => {
    setSelectedId(id);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const addButtonContent = (color: string) =>
    adding ? (
      <>
        <ActivityIndicator color={color} />
        <Text style={[styles.btnTxt, { color }]}>{t("lib.adding")}</Text>
      </>
    ) : (
      <>
        <Icon name="plus" color={color} />
        <Text style={[styles.btnTxt, { color }]}>{t("lib.addBtn")}</Text>
      </>
    );

  return (
    <ScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={styles.wrap}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.hero}>
        <PartDrawing />
        {selected ? (
          <>
            <Text style={styles.heroLabel}>{t("lib.selectedTitle")}</Text>
            <Text style={styles.heroTitle} numberOfLines={3}>
              {selected.name}
            </Text>
            <Text style={styles.heroTxt}>{t("lib.matchingHint")}</Text>
            <View style={styles.photoBtnRow}>
              <TouchableOpacity
                style={[styles.btn, styles.photoBtn, styles.btnLight]}
                onPress={() => openMatch("camera")}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Icon name="camera" color={colors.deep} />
                <Text style={[styles.btnTxt, { color: colors.deep }]}>{t("lib.cameraBtn")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btn, styles.photoBtn, styles.albumBtn, styles.btnOnDeep]}
                onPress={() => openMatch("library")}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Icon name="image" color={colors.white} />
                <Text style={[styles.btnTxt, { color: colors.white }]}>{t("lib.albumBtn")}</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : (
          !loading && (
            <>
              <Text style={styles.heroTitle}>{t("lib.emptyTitle")}</Text>
              <Text style={styles.heroTxt}>{t("lib.emptySub")}</Text>
              <TouchableOpacity
                style={[styles.btn, styles.btnLight, adding && styles.disabledBtn]}
                onPress={addPdf}
                disabled={adding}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                {addButtonContent(colors.deep)}
              </TouchableOpacity>
            </>
          )
        )}
      </View>

      <View style={styles.sheet}>
        <View>
          {selected && (
            <MenuRow
              first
              icon="checklist"
              label={t("lib.checklistBtn")}
              onPress={() =>
                router.push({ pathname: "/checklist", params: { manualId: selected.id } })
              }
            />
          )}
          <MenuRow
            first={!selected}
            icon="wrench"
            label={t("lib.diagnosisBtn")}
            onPress={() =>
              router.push(
                selected
                  ? { pathname: "/diagnosis", params: { manualId: selected.id } }
                  : "/diagnosis",
              )
            }
          />
          <MenuRow
            icon="sheet"
            label={t("lib.worklogsBtn")}
            onPress={() => router.push("/worklogs")}
          />
        </View>

        {status && <Text style={styles.success}>{status}</Text>}
        {error && <Text style={styles.error}>{error}</Text>}

        <TargetLangChips />

        {loading ? (
          <ActivityIndicator color={colors.key} />
        ) : (
          manuals.length > 0 && (
            <View>
              <Text style={styles.sectionTitle}>{t("lib.listTitle", { n: manuals.length })}</Text>
              {manuals.map((manual) => {
                const active = manual.id === selectedId;
                return (
                  <TouchableOpacity
                    key={manual.id}
                    style={[styles.manualRow, active && styles.manualRowActive]}
                    onPress={() => selectManual(manual.id)}
                    activeOpacity={0.6}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Icon name="file" color={colors.key} size={24} strokeWidth={1.4} />
                    <View style={styles.manualBody}>
                      <View style={styles.manualHead}>
                        <Text
                          style={[styles.manualName, active && styles.manualNameActive]}
                          numberOfLines={2}
                        >
                          {manual.name}
                        </Text>
                        {active && <Icon name="check" color={colors.key} strokeWidth={2} />}
                      </View>
                      <Text style={styles.meta}>
                        {t("lib.cardMeta", {
                          pages: manual.pageCount,
                          textPages: manual.textPages,
                          chars: manual.charCount,
                        })}
                      </Text>
                      <View style={styles.manualFoot}>
                        <Text style={styles.meta}>{formatDate(manual.addedAt)}</Text>
                        <TouchableOpacity
                          onPress={() => confirmDelete(manual)}
                          hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
                          accessibilityRole="button"
                        >
                          <Text style={styles.deleteTxt}>{t("lib.delete")}</Text>
                        </TouchableOpacity>
                      </View>
                      {active && manual.keywords && manual.keywords.length > 0 && (
                        <View style={styles.keywordRow}>
                          {manual.keywords.slice(0, 6).map((kw) => (
                            <Text key={kw} style={styles.keyword}>
                              {kw}
                            </Text>
                          ))}
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )
        )}

        <View style={styles.addBlock}>
          {selected && (
            <TouchableOpacity
              style={[styles.btn, styles.btnOutline, adding && styles.disabledBtn]}
              onPress={addPdf}
              disabled={adding}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {addButtonContent(colors.key)}
            </TouchableOpacity>
          )}
          <Text style={styles.hint}>{t("lib.addHint")}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.white },
  wrap: { flexGrow: 1, paddingBottom: 44 },
  hero: {
    backgroundColor: colors.deep,
    overflow: "hidden",
    paddingHorizontal: PAGE,
    paddingTop: 118,
    paddingBottom: 46,
    gap: 10,
  },
  heroLabel: { fontFamily: font.regular, fontSize: 14, color: colors.onDeep },
  heroTitle: { fontFamily: font.semibold, fontSize: 27, lineHeight: 35, color: colors.white },
  heroTxt: { fontFamily: font.regular, fontSize: 15, lineHeight: 23, color: colors.onDeep },
  photoBtnRow: { flexDirection: "row", gap: 10 },
  photoBtn: { flex: 1 },
  albumBtn: { flex: 1.2, paddingHorizontal: 6 },
  btn: {
    minHeight: 54,
    marginTop: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  btnLight: { backgroundColor: colors.white },
  btnOnDeep: { borderWidth: 1, borderColor: colors.deepLine },
  btnOutline: { borderWidth: 1, borderColor: colors.lineStrong },
  btnTxt: { fontFamily: font.semibold, fontSize: 15, flexShrink: 1 },
  disabledBtn: { opacity: 0.5 },
  sheet: {
    marginTop: -18,
    paddingHorizontal: PAGE,
    paddingTop: 6,
    gap: 28,
    backgroundColor: colors.white,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  menuRow: {
    minHeight: 66,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  menuRowFirst: { borderTopWidth: 0 },
  menuLabel: { flex: 1, fontFamily: font.medium, fontSize: 17, color: colors.text },
  success: { fontFamily: font.medium, fontSize: 14, color: colors.success },
  error: { fontFamily: font.regular, fontSize: 14, color: colors.danger },
  sectionTitle: {
    fontFamily: font.semibold,
    fontSize: 20,
    color: colors.text,
    marginBottom: 12,
  },
  manualRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    paddingVertical: 17,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  manualRowActive: { borderTopColor: colors.key },
  manualBody: { flex: 1, gap: 4 },
  manualHead: { flexDirection: "row", gap: 10 },
  manualName: {
    flex: 1,
    fontFamily: font.medium,
    fontSize: 16,
    lineHeight: 23,
    color: colors.text,
  },
  manualNameActive: { color: colors.key },
  manualFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  meta: { fontFamily: font.regular, fontSize: 13, lineHeight: 19, color: colors.quiet },
  deleteTxt: { fontFamily: font.medium, fontSize: 14, color: colors.danger },
  keywordRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  keyword: {
    fontFamily: font.medium,
    fontSize: 13,
    color: colors.key,
    backgroundColor: colors.keySoft,
    borderRadius: 6,
    paddingVertical: 4,
    paddingHorizontal: 9,
    overflow: "hidden",
  },
  addBlock: { gap: 4 },
  hint: {
    fontFamily: font.regular,
    fontSize: 13,
    color: colors.quiet,
    lineHeight: 20,
    marginTop: 6,
  },
});
