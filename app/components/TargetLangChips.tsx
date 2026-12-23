import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { TARGET_LANGUAGES } from "../lib/languages";
import { useLocale } from "../lib/i18n";
import { colors, font } from "../lib/theme";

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
  wrap: { gap: 8 },
  label: { fontFamily: font.medium, fontSize: 14, color: colors.quiet },
  row: { gap: 6, paddingRight: 8 },
  chip: {
    justifyContent: "center",
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.white,
  },
  chipActive: { backgroundColor: colors.key, borderColor: colors.key },
  chipTxt: { fontFamily: font.medium, fontSize: 13, color: colors.text },
  chipTxtActive: { color: colors.white },
});
