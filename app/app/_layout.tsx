import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { LocaleProvider, useLocale } from "../lib/i18n";
import { colors, font, fontFiles } from "../lib/theme";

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
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.deep },
          headerShadowVisible: false,
          headerTintColor: colors.white,
          headerTitleStyle: { fontFamily: font.semibold, fontSize: 18 },
          contentStyle: { backgroundColor: colors.white },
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
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  // A font failure must not block the app; the system font is used instead.
  if (!fontsLoaded && !fontError) return null;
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
    marginRight: 4,
  },
  langBtn: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  langBtnActive: { borderBottomColor: colors.brass },
  langTxt: { fontFamily: font.medium, fontSize: 14, color: colors.onDeep },
  langTxtActive: { color: colors.white },
});
