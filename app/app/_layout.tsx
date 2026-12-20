import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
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
        }}
      >
        <Stack.Screen name="index" options={{ title: "SnapFix" }} />
        <Stack.Screen name="follow-up" options={{ title: "역추적 질문" }} />
        <Stack.Screen name="prescription" options={{ title: "처방 카드" }} />
        <Stack.Screen name="logs" options={{ title: "내 장비 해결 DB" }} />
      </Stack>
    </>
  );
}
