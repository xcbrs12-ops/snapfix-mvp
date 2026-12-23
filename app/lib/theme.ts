/** Shared look of the PartSnap app; mirrors the palette of the web app (landing/app.html). */
export const colors = {
  deep: "#072A33",
  deepRaised: "#0C3D49",
  deepLine: "#3E717D",
  onDeep: "#BFD2D6",
  brass: "#CDAE74",
  brassText: "#E6CF9F",
  key: "#0B3F4B",
  keySoft: "#E8EFF0",
  white: "#FFFFFF",
  fill: "#F3F5F5",
  line: "#E4E9E9",
  lineStrong: "#C3CCCD",
  text: "#10201F",
  body: "#33444A",
  quiet: "#5A6B71",
  success: "#1F6B45",
  successSoft: "#E7F1EB",
  danger: "#B3261E",
  dangerSoft: "#FBEAE8",
  warn: "#7A4B00",
  warnSoft: "#FEF4E2",
  warnLine: "#EBCB92",
};

// Each weight is its own font file, so styles set fontFamily instead of fontWeight.
export const font = {
  regular: "Pretendard-Regular",
  medium: "Pretendard-Medium",
  semibold: "Pretendard-SemiBold",
};

export const fontFiles = {
  "Pretendard-Regular": require("../assets/fonts/Pretendard-Regular.otf"),
  "Pretendard-Medium": require("../assets/fonts/Pretendard-Medium.otf"),
  "Pretendard-SemiBold": require("../assets/fonts/Pretendard-SemiBold.otf"),
};

/** Horizontal page padding; full-width panels cancel it with a negative margin. */
export const PAGE = 20;

/** Badge outline and text color for a confidence value shown on the deep panel. */
export function confidenceOnDeep(pct: number): { borderColor: string; color: string } {
  if (pct >= 80) return { borderColor: colors.brass, color: colors.brassText };
  if (pct >= 60) return { borderColor: "#E3A64A", color: "#F3C883" };
  return { borderColor: "#E58E86", color: "#F7B9B3" };
}

/** Text color for a confidence value shown on a white background. */
export function confidenceColor(pct: number): string {
  if (pct >= 80) return colors.success;
  if (pct >= 60) return colors.warn;
  return colors.danger;
}
