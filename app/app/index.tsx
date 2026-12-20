import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { diagnoseStep1 } from "../lib/api";
import type { Mode, Step1Response } from "../lib/api";

export default function HomeScreen() {
  const [mode, setMode] = useState<Mode>("maker");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageB64, setImageB64] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [step1, setStep1] = useState<Step1Response | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      const data = await diagnoseStep1({ mode, image_base64: imageB64 });
      setStep1(data);
      router.push({
        pathname: "/follow-up",
        params: { mode, step1: JSON.stringify(data) },
      });
    } catch (e: any) {
      setError(e?.message || "1차 진단에 실패했습니다. 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>SnapFix</Text>
        <TouchableOpacity style={styles.logsBtn} onPress={() => router.push("/logs")}>
          <Text style={styles.logsBtnTxt}>내 장비 DB</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.seg}>
        <TouchableOpacity
          style={[styles.segBtn, mode === "maker" && styles.segActive]}
          onPress={() => setMode("maker")}
        >
          <Text style={[styles.segTxt, mode === "maker" && styles.segTxtActive]}>
            3D 프린팅·메이커
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segBtn, mode === "field" && styles.segActive]}
          onPress={() => setMode("field")}
        >
          <Text style={[styles.segTxt, mode === "field" && styles.segTxtActive]}>
            현장 설비·기계
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.uploadBtn} onPress={pickImage}>
        <Text style={styles.uploadTxt}>
          {imageUri ? "사진 다시 고르기" : "고장·실패 사진 올리기"}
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
            <Text style={styles.primaryTxt}>AI 1차 진단 시작</Text>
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
            <Text style={styles.linkTxt}>역추적 질문 다시 보기</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 20, gap: 14, backgroundColor: "#F6F7F9", flexGrow: 1 },
  title: { fontSize: 26, fontWeight: "700", color: "#111214" },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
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
});
