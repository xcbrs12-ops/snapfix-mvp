import React from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";

const SHAPES = {
  book: [
    "M4 19.5A2.5 2.5 0 0 1 6.5 17H20",
    "M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
  ],
  camera: ["M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"],
  check: ["M5 12.5l4.5 4.5L19 7.5"],
  checklist: ["M3 7l2 2 3.5-3.5", "M3 17l2 2 3.5-3.5", "M13 6h8", "M13 12h8", "M13 18h8"],
  chevron: ["M9 5l7 7-7 7"],
  file: [
    "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z",
    "M14 2v6h6",
    "M8 13h8",
    "M8 17h5",
  ],
  image: ["M4 17l5-5 4 4 3-3 4 4"],
  plus: ["M12 5v14", "M5 12h14"],
  search: ["M16 16l5 5"],
  sheet: ["M3 10h18", "M9 4v16"],
  wrench: [
    "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
  ],
};

export type IconName = keyof typeof SHAPES;

export default function Icon({
  name,
  color,
  size = 20,
  strokeWidth = 1.6,
}: {
  name: IconName;
  color: string;
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "camera" && <Circle cx={12} cy={13} r={3.5} />}
      {name === "image" && <Rect x={3} y={4} width={18} height={16} rx={2.5} />}
      {name === "image" && <Circle cx={8.5} cy={9} r={1.5} />}
      {name === "search" && <Circle cx={10.5} cy={10.5} r={7} />}
      {name === "sheet" && <Rect x={3} y={4} width={18} height={16} rx={2.5} />}
      {SHAPES[name].map((d) => (
        <Path key={d} d={d} />
      ))}
    </Svg>
  );
}
