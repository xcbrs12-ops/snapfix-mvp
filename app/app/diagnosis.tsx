import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  Modal,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { router, useLocalSearchParams } from "expo-router";
import {
  DEFAULT_MODE,
  diagnoseStep1,
  diagnoseStep2,
  getTesterStatus,
  parseManualFile,
  parseSlicerFile,
  redeemTesterCode,
} from "../lib/api";
import type { Step1Response, TesterStatus } from "../lib/api";
import { useLocale } from "../lib/i18n";
import { loadManuals } from "../lib/manual-library";

type Attachment =
  | { kind: "manual"; name: string; pages: number; manualContext: string }
  | { kind: "slicer"; name: string; settings: Record<string, unknown> };

function formatExpiryDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
}

export default function DiagnosisScreen() {
  const { locale, t } = useLocale();
  const params = useLocalSearchParams<{ manualId?: string }>();
  const manualId = typeof params.manualId === "string" ? params.manualId : "";
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageB64, setImageB64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [equipmentName, setEquipmentName] = useState("");
  const [modelSpec, setModelSpec] = useState("");
  const [symptom, setSymptom] = useState("");
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [directLoading, setDirectLoading] = useState(false);
  const [step1, setStep1] = useState<Step1Response | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 30-Day Tester Pass
  const [testerStatus, setTesterStatus] = useState<TesterStatus | null>(null);
  const [testerModalOpen, setTesterModalOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [testerError, setTesterError] = useState<string | null>(null);
  const [testerMessage, setTesterMessage] = useState<string | null>(null);

  // When opened from the manual library, preload that manual as diagnosis context.
  useEffect(() => {
    if (!manualId) return;
    let alive = true;
    loadManuals()
      .then((list) => {
        if (!alive) return;
        const manual = list.find((m) => m.id === manualId);
        if (manual && manual.manualContext) {
          setAttachment({
            kind: "manual",
            name: manual.name,
            pages: manual.pageCount,
            manualContext: manual.manualContext,
          });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [manualId]);

  useEffect(() => {
    let alive = true;
    getTesterStatus(locale)
      .then((status) => {
        if (alive) setTesterStatus(status);
      })
      .catch(() => {
        // 상태 조회에 실패해도 진단 흐름은 막지 않는다.
      });
    return () => {
      alive = false;
    };
  }, [locale]);

  const openTesterModal = () => {
    setTesterError(null);
    setTesterMessage(null);
    setTesterModalOpen(true);
  };

  const closeTesterModal = () => {
    if (redeeming) return;
    setTesterModalOpen(false);
    setTesterError(null);
    setTesterMessage(null);
  };

  const submitTesterCode = async () => {
    const code = codeInput.trim().toUpperCase();
    if (!code || redeeming) return;
    setRedeeming(true);
    setTesterError(null);
    setTesterMessage(null);
    try {
      const result = await redeemTesterCode(code, undefined, locale);
      setTesterStatus({
        active: true,
        plan: result.plan,
        expires_at: result.expires_at,
        days_remaining: result.days_remaining,
        code: result.code,
      });
      setCodeInput("");
      setTesterMessage(t("home.testerActivated", { days: result.days_remaining }));
    } catch (e: any) {
      setTesterError(e?.message || t("home.testerRedeemFailed"));
    } finally {
      setRedeeming(false);
    }
  };

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      base64: true,
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) {
      setImageUri(res.assets[0].uri);
      setImageB64(res.assets[0].base64 || null);
      setImageMime(res.assets[0].mimeType || null);
      setStep1(null);
      setError(null);
    }
  };

  const pickAttachment = async () => {
    if (attachmentBusy) return;
    setAttachmentError(null);
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const file = res.assets[0];
      const name = file.name || "";
      const lower = name.toLowerCase();
      const mime = (file.mimeType || "").toLowerCase();
      const isPdf = lower.endsWith(".pdf") || mime === "application/pdf";
      const isSlicer = lower.endsWith(".gcode") || lower.endsWith(".3mf");

      if (!isPdf && !isSlicer) {
        setAttachmentError(t("home.attachUnsupported"));
        return;
      }

      setAttachmentBusy(true);
      try {
        if (isPdf) {
          const parsed = await parseManualFile(
            { uri: file.uri, name: name || "manual.pdf", mimeType: "application/pdf" },
            locale
          );
          setAttachment({
            kind: "manual",
            name: parsed.filename || name,
            pages: parsed.page_count,
            manualContext: parsed.manual_context,
          });
        } else {
          const settings = await parseSlicerFile(
            { uri: file.uri, name, mimeType: file.mimeType || "application/octet-stream" },
            locale
          );
          setAttachment({ kind: "slicer", name, settings });
        }
      } catch (e: any) {
        const message = e?.message || "";
        if (/tester|x-admin-key/i.test(message)) {
          setAttachmentError(t("home.attachTesterRequired"));
        } else {
          setAttachmentError(message || t("home.attachFailed"));
        }
      } finally {
        setAttachmentBusy(false);
      }
    } catch (e: any) {
      setAttachmentError(e?.message || t("home.attachFailed"));
    }
  };

  const equipmentHint = [
    equipmentName.trim(),
    modelSpec.trim() ? `Model/Spec: ${modelSpec.trim()}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const symptomText = symptom.trim();
  const manualContext = attachment?.kind === "manual" ? attachment.manualContext : "";

  const runDiagnosis = async () => {
    if (!imageB64) return;
    setLoading(true);
    setError(null);
    try {
      const data = await diagnoseStep1({
        mode: DEFAULT_MODE,
        image_base64: imageB64,
        locale,
        equipment_hint: equipmentHint || undefined,
        symptom_summary: symptomText || undefined,
        manual_context: manualContext || undefined,
        slicer_settings: attachment?.kind === "slicer" ? attachment.settings : undefined,
      });
      setStep1(data);
      router.push({
        pathname: "/follow-up",
        params: {
          mode: DEFAULT_MODE,
          step1: JSON.stringify(data),
          manual_context: manualContext,
          equipment: equipmentHint,
          symptom: symptomText,
        },
      });
    } catch (e: any) {
      setError(e?.message || t("home.step1Failed"));
    } finally {
      setLoading(false);
    }
  };

  // Photo-first direct solution: skip follow-up questions and get the prescription card at once.
  const runDirectDiagnosis = async () => {
    if (!imageB64) return;
    setDirectLoading(true);
    setError(null);
    try {
      const data = await diagnoseStep2({
        mode: DEFAULT_MODE,
        equipment: equipmentHint,
        symptom_summary: symptomText,
        qa_pairs: [],
        image_base64: imageB64,
        image_mime_type: imageMime || undefined,
        manual_context: manualContext || undefined,
        locale,
      });
      router.push({
        pathname: "/prescription",
        params: {
          result: JSON.stringify(data),
          equipment: equipmentHint,
          mode: DEFAULT_MODE,
          symptom: symptomText,
        },
      });
    } catch (e: any) {
      setError(e?.message || t("home.directFailed"));
    } finally {
      setDirectLoading(false);
    }
  };
  const busy = loading || directLoading;

  const expiryDate = formatExpiryDate(testerStatus?.expires_at);

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <View style={styles.headerRow}>
        <View style={styles.brandBlock}>
          <Text style={styles.title}>PartSnap</Text>
          <Text style={styles.tagline}>{t("diag.title")} · {t("home.tagline")}</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={[styles.testerPill, testerStatus?.active && styles.testerPillActive]}
            onPress={openTesterModal}
            activeOpacity={0.8}
          >
            <Text
              style={[styles.testerPillTxt, testerStatus?.active && styles.testerPillTxtActive]}
              numberOfLines={1}
            >
              {testerStatus?.active
                ? t("home.testerActive", { days: testerStatus.days_remaining })
                : t("home.testerCode")}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.logsBtn} onPress={() => router.push("/logs")}>
            <Text style={styles.logsBtnTxt}>{t("home.logsBtn")}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.intro}>{t("home.intro")}</Text>

      <TouchableOpacity style={styles.backLink} onPress={() => router.replace("/")}>
        <Text style={styles.linkTxt}>{t("diag.homeBtn")}</Text>
      </TouchableOpacity>

      <View style={styles.card}>
        <Text style={styles.label}>{t("home.equipmentLabel")}</Text>
        <TextInput
          style={styles.input}
          placeholder={t("home.equipmentPlaceholder")}
          placeholderTextColor="#9AA0A8"
          value={equipmentName}
          onChangeText={setEquipmentName}
          editable={!loading}
        />
        <Text style={styles.label}>{t("home.modelLabel")}</Text>
        <TextInput
          style={styles.input}
          placeholder={t("home.modelPlaceholder")}
          placeholderTextColor="#9AA0A8"
          value={modelSpec}
          onChangeText={setModelSpec}
          editable={!loading}
        />
        <Text style={styles.label}>{t("home.symptomLabel")}</Text>
        <TextInput
          style={[styles.input, styles.symptomInput]}
          placeholder={t("home.symptomPlaceholder")}
          placeholderTextColor="#9AA0A8"
          value={symptom}
          onChangeText={setSymptom}
          editable={!loading}
          multiline
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>{t("home.photoLabel")}</Text>
        <TouchableOpacity style={styles.uploadBtn} onPress={pickImage}>
          <Text style={styles.uploadTxt}>
            {imageUri ? t("home.uploadAgain") : t("home.upload")}
          </Text>
        </TouchableOpacity>

        {imageUri && <Image source={{ uri: imageUri }} style={styles.preview} />}

        <Text style={styles.label}>{t("home.attachLabel")}</Text>
        <Text style={styles.hint}>{t("home.attachHint")}</Text>
        <TouchableOpacity
          style={[styles.attachBtn, attachmentBusy && styles.disabledBtn]}
          onPress={pickAttachment}
          disabled={attachmentBusy}
          activeOpacity={0.85}
        >
          {attachmentBusy ? (
            <View style={styles.attachBusyRow}>
              <ActivityIndicator color="#111214" />
              <Text style={styles.attachTxt}>{t("home.attachParsing")}</Text>
            </View>
          ) : (
            <Text style={styles.attachTxt}>{t("home.attachBtn")}</Text>
          )}
        </TouchableOpacity>

        {attachment && (
          <View style={styles.attachmentRow}>
            <Text style={styles.attachmentTxt}>
              {attachment.kind === "manual"
                ? t("home.manualAttached", { pages: attachment.pages })
                : t("home.slicerAttached", { name: attachment.name })}
            </Text>
            <TouchableOpacity
              onPress={() => {
                setAttachment(null);
                setAttachmentError(null);
              }}
            >
              <Text style={styles.removeTxt}>{t("home.attachRemove")}</Text>
            </TouchableOpacity>
          </View>
        )}
        {attachmentError && <Text style={styles.error}>{attachmentError}</Text>}
      </View>

      {imageB64 && (
        <View style={styles.actionBlock}>
          <Text style={styles.directHint}>{t("home.directHint")}</Text>
          <TouchableOpacity
            style={[styles.primaryBtn, busy && styles.disabledBtn]}
            onPress={runDirectDiagnosis}
            disabled={busy}
            activeOpacity={0.85}
          >
            {directLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryTxt}>{t("home.directDiagnosis")}</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.secondaryBtn, busy && styles.disabledBtn]}
            onPress={runDiagnosis}
            disabled={busy}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#111214" />
            ) : (
              <Text style={styles.secondaryTxt}>{t("home.startDiagnosis")}</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {error && <Text style={styles.error}>{error}</Text>}

      {step1 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{step1.equipment_detected}</Text>
          <Text style={styles.sub}>{step1.symptom_summary}</Text>
          <TouchableOpacity
            style={styles.linkBtn}
            onPress={() =>
              router.push({
                pathname: "/follow-up",
                params: {
                  mode: DEFAULT_MODE,
                  step1: JSON.stringify(step1),
                  manual_context: manualContext,
                  equipment: equipmentHint,
                  symptom: symptomText,
                },
              })
            }
          >
            <Text style={styles.linkTxt}>{t("home.viewQuestions")}</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal
        visible={testerModalOpen}
        transparent
        animationType="fade"
        onRequestClose={closeTesterModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t("home.testerModalTitle")}</Text>
            {testerStatus?.active ? (
              <View style={styles.testerActiveBox}>
                <Text style={styles.testerActiveTitle}>
                  {t("home.testerActiveTitle", { days: testerStatus.days_remaining })}
                </Text>
                <Text style={styles.testerActiveSub}>
                  {expiryDate ? t("home.expiresOn", { date: expiryDate }) : t("home.noExpiry")}
                  {testerStatus.code ? ` · ${testerStatus.code}` : ""}
                </Text>
              </View>
            ) : (
              <Text style={styles.modalSub}>{t("home.testerModalSub")}</Text>
            )}

            <Text style={styles.modalLabel}>
              {testerStatus?.active ? t("home.registerNewCode") : t("home.testerCodeLabel")}
            </Text>
            <TextInput
              style={styles.codeInput}
              placeholder="SNAP-XXXX-XXXX"
              placeholderTextColor="#9AA0A8"
              value={codeInput}
              onChangeText={setCodeInput}
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!redeeming}
              onSubmitEditing={submitTesterCode}
              returnKeyType="done"
            />

            {testerMessage && <Text style={styles.testerSuccess}>{testerMessage}</Text>}
            {testerError && <Text style={styles.error}>{testerError}</Text>}

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={closeTesterModal}
                disabled={redeeming}
                activeOpacity={0.85}
              >
                <Text style={styles.modalCancelTxt}>{t("home.close")}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modalRedeemBtn,
                  (!codeInput.trim() || redeeming) && styles.disabledBtn,
                ]}
                onPress={submitTesterCode}
                disabled={!codeInput.trim() || redeeming}
                activeOpacity={0.85}
              >
                {redeeming ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.modalRedeemTxt}>{t("home.redeem")}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  title: { fontSize: 26, fontWeight: "700", color: "#111214" },
  tagline: { fontSize: 12, fontWeight: "700", color: "#6B7078" },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8, marginLeft: "auto" },
  testerPill: {
    backgroundColor: "#fff",
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  testerPillActive: { backgroundColor: "#E8F7EE", borderColor: "#B7E4C7" },
  testerPillTxt: { fontSize: 12, fontWeight: "700", color: "#111214" },
  testerPillTxtActive: { color: "#0E7A4E" },
  logsBtn: {
    backgroundColor: "#fff",
    borderRadius: 999,
    paddingVertical: 9,
    paddingHorizontal: 14,
  },
  logsBtnTxt: { fontSize: 13, fontWeight: "700", color: "#111214" },
  intro: { fontSize: 13, color: "#6B7078", lineHeight: 19 },
  card: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 8 },
  label: { fontSize: 12, fontWeight: "700", color: "#6B7078" },
  hint: { fontSize: 12, color: "#9AA0A8", lineHeight: 17 },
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
  symptomInput: { minHeight: 76, paddingVertical: 10, textAlignVertical: "top" },
  uploadBtn: {
    backgroundColor: "#F1F3F5",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  uploadTxt: { fontSize: 15, fontWeight: "600", color: "#111214" },
  preview: { width: "100%", height: 220, borderRadius: 14 },
  attachBtn: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E3E6EA",
    backgroundColor: "#F9FAFB",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  attachBusyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  attachTxt: { fontSize: 14, fontWeight: "600", color: "#111214", textAlign: "center" },
  attachmentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  attachmentTxt: { flex: 1, fontSize: 13, fontWeight: "600", color: "#0E7A4E" },
  removeTxt: { fontSize: 13, fontWeight: "600", color: "#DC2626" },
  primaryBtn: { backgroundColor: "#111214", padding: 16, borderRadius: 14, alignItems: "center" },
  primaryTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  actionBlock: { gap: 8 },
  directHint: { fontSize: 12, color: "#6B7078", textAlign: "center", lineHeight: 17 },
  secondaryBtn: {
    backgroundColor: "#fff",
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  secondaryTxt: { color: "#111214", fontSize: 14, fontWeight: "700" },
  error: { fontSize: 13, color: "#DC2626" },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  sub: { fontSize: 14, color: "#6B7078" },
  linkBtn: { paddingTop: 8 },
  linkTxt: { fontSize: 14, fontWeight: "600", color: "#2563EB" },
  backLink: { alignSelf: "flex-start" },
  disabledBtn: { opacity: 0.4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(17, 18, 20, 0.55)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { backgroundColor: "#fff", borderRadius: 20, padding: 20, gap: 12 },
  modalTitle: { fontSize: 18, fontWeight: "700", color: "#111214" },
  modalSub: { fontSize: 13, color: "#6B7078", lineHeight: 19 },
  modalLabel: { fontSize: 12, fontWeight: "700", color: "#6B7078" },
  testerActiveBox: {
    backgroundColor: "#E8F7EE",
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  testerActiveTitle: { fontSize: 14, fontWeight: "700", color: "#0E7A4E" },
  testerActiveSub: { fontSize: 12, color: "#3A6B55" },
  codeInput: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E3E6EA",
    backgroundColor: "#F9FAFB",
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 1,
    color: "#111214",
  },
  testerSuccess: { fontSize: 13, fontWeight: "600", color: "#0E7A4E" },
  modalBtnRow: { flexDirection: "row", gap: 10, marginTop: 2 },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: "#F1F3F5",
    borderWidth: 1,
    borderColor: "#E3E6EA",
  },
  modalCancelTxt: { fontSize: 15, fontWeight: "700", color: "#111214" },
  modalRedeemBtn: {
    flex: 1.4,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: "#111214",
  },
  modalRedeemTxt: { fontSize: 15, fontWeight: "700", color: "#fff" },
});
