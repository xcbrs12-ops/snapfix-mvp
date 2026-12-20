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
import { router } from "expo-router";
import { diagnoseStep1, getTesterStatus, redeemTesterCode } from "../lib/api";
import type { Mode, Step1Response, TesterStatus } from "../lib/api";
import { useLocale } from "../lib/i18n";

function formatExpiryDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
}

export default function HomeScreen() {
  const { locale, t } = useLocale();
  const [mode, setMode] = useState<Mode>("maker");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageB64, setImageB64] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step1, setStep1] = useState<Step1Response | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 30-Day Tester Pass
  const [testerStatus, setTesterStatus] = useState<TesterStatus | null>(null);
  const [testerModalOpen, setTesterModalOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [testerError, setTesterError] = useState<string | null>(null);
  const [testerMessage, setTesterMessage] = useState<string | null>(null);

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
      setStep1(null);
      setError(null);
    }
  };

  const runDiagnosis = async () => {
    if (!imageB64) return;
    setLoading(true);
    setError(null);
    try {
      const data = await diagnoseStep1({ mode, image_base64: imageB64, locale });
      setStep1(data);
      router.push({
        pathname: "/follow-up",
        params: { mode, step1: JSON.stringify(data) },
      });
    } catch (e: any) {
      setError(e?.message || t("home.step1Failed"));
    } finally {
      setLoading(false);
    }
  };

  const expiryDate = formatExpiryDate(testerStatus?.expires_at);

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>SnapFix</Text>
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
      <View style={styles.seg}>
        <TouchableOpacity
          style={[styles.segBtn, mode === "maker" && styles.segActive]}
          onPress={() => setMode("maker")}
        >
          <Text style={[styles.segTxt, mode === "maker" && styles.segTxtActive]}>
            {t("home.modeMaker")}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segBtn, mode === "field" && styles.segActive]}
          onPress={() => setMode("field")}
        >
          <Text style={[styles.segTxt, mode === "field" && styles.segTxtActive]}>
            {t("home.modeField")}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.uploadBtn} onPress={pickImage}>
        <Text style={styles.uploadTxt}>
          {imageUri ? t("home.uploadAgain") : t("home.upload")}
        </Text>
      </TouchableOpacity>

      {imageUri && <Image source={{ uri: imageUri }} style={styles.preview} />}

      {imageB64 && (
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={runDiagnosis}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryTxt}>{t("home.startDiagnosis")}</Text>
          )}
        </TouchableOpacity>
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
                params: { mode, step1: JSON.stringify(step1) },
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
  title: { fontSize: 26, fontWeight: "700", color: "#111214" },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    rowGap: 8,
  },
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
  seg: { flexDirection: "row", backgroundColor: "#fff", borderRadius: 999, padding: 4 },
  segBtn: { flex: 1, paddingVertical: 12, borderRadius: 999, alignItems: "center" },
  segActive: { backgroundColor: "#111214" },
  segTxt: { fontSize: 14, fontWeight: "600", color: "#6B7078" },
  segTxtActive: { color: "#fff" },
  uploadBtn: { backgroundColor: "#fff", padding: 16, borderRadius: 14, alignItems: "center" },
  uploadTxt: { fontSize: 15, fontWeight: "600", color: "#111214" },
  preview: { width: "100%", height: 220, borderRadius: 14 },
  primaryBtn: { backgroundColor: "#111214", padding: 16, borderRadius: 14, alignItems: "center" },
  primaryTxt: { color: "#fff", fontSize: 15, fontWeight: "700" },
  error: { fontSize: 13, color: "#DC2626" },
  card: { backgroundColor: "#fff", padding: 16, borderRadius: 16, gap: 6 },
  cardTitle: { fontSize: 16, fontWeight: "700" },
  sub: { fontSize: 14, color: "#6B7078" },
  linkBtn: { paddingTop: 8 },
  linkTxt: { fontSize: 14, fontWeight: "600", color: "#2563EB" },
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
