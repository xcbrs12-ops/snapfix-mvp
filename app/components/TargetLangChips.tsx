import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { TARGET_LANGUAGES } from "../lib/languages";
import { useLocale } from "../lib/i18n";

/** Horizontal chip row to pick the PartSnap translation target (19 languages). */
export default function TargetLangChips() {
  const { targetLang, setTargetLang, t } = useLocale();
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{t("lib.targetLang")}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        keyboardShouldPersistTaps="handled"
      >
        {TARGET_LANGUAGES.map((lang) => {
          const active = lang.code === targetLang;
          return (
            <TouchableOpacity
              key={lang.code}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setTargetLang(lang.code)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={lang.english}
            >
              <Text style={[styles.chipTxt, active && styles.chipTxtActive]}>{lang.native}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 12, fontWeight: "700", color: "#6B7078" },
  row: { gap: 6, paddingRight: 8 },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E3E6EA",
    backgroundColor: "#fff",
  },
  chipActive: { backgroundColor: "#111214", borderColor: "#111214" },
  chipTxt: { fontSize: 12, fontWeight: "600", color: "#111214" },
  chipTxtActive: { color: "#fff" },
});
