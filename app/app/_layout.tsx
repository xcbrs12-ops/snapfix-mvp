import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LocaleProvider, useLocale } from "../lib/i18n";

function LanguageToggle() {
  const { locale, setLocale, t } = useLocale();
  return (
    <View style={styles.langSwitch}>
      {(["ko", "en"] as const).map((code) => {
        const active = locale === code;
        return (
          <TouchableOpacity
            key={code}
            style={[styles.langBtn, active && styles.langBtnActive]}
            onPress={() => setLocale(code)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={code === "ko" ? t("lang.switchToKo") : t("lang.switchToEn")}
          >
            <Text style={[styles.langTxt, active && styles.langTxtActive]}>
              {code === "ko" ? "KR" : "EN"}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function RootNavigator() {
  const { t } = useLocale();
  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#F6F7F9" },
          headerShadowVisible: false,
          headerTintColor: "#111214",
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: "#F6F7F9" },
          headerRight: () => <LanguageToggle />,
        }}
      >
        <Stack.Screen name="index" options={{ title: "PartSnap" }} />
        <Stack.Screen name="diagnosis" options={{ title: t("nav.diagnosis") }} />
        <Stack.Screen name="match" options={{ title: t("nav.match") }} />
        <Stack.Screen name="checklist" options={{ title: t("nav.checklist") }} />
        <Stack.Screen name="worklogs" options={{ title: t("nav.worklogs") }} />
        <Stack.Screen name="follow-up" options={{ title: t("nav.followUp") }} />
        <Stack.Screen name="prescription" options={{ title: t("nav.prescription") }} />
        <Stack.Screen name="logs" options={{ title: t("nav.logs") }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <LocaleProvider>
      <RootNavigator />
    </LocaleProvider>
  );
}

const styles = StyleSheet.create({
  langSwitch: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    padding: 3,
    marginRight: 4,
    borderRadius: 999,
    backgroundColor: "#E9ECEF",
  },
  langBtn: {
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 999,
  },
  langBtnActive: { backgroundColor: "#111214" },
  langTxt: { fontSize: 12, fontWeight: "700", color: "#6B7078" },
  langTxtActive: { color: "#fff" },
});
