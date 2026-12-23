import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { colors } from "../lib/theme";

const BOLTS = [
  [211.6, 166.1],
  [166.1, 211.6],
  [101.9, 211.6],
  [56.4, 166.1],
  [101.9, 56.4],
  [166.1, 56.4],
  [211.6, 101.9],
];
const FOCUS = { x: 56.4, y: 101.9 };
const TICKS =
  "M246.0 134.0L257.0 134.0M245.6 143.8L251.6 144.3M244.3 153.4L250.2 154.5M242.2 163.0L248.0 164.5M239.2 172.3L244.9 174.4M235.5 181.3L245.5 186.0M231.0 190.0L236.2 193.0M225.7 198.2L230.7 201.7M219.8 206.0L224.4 209.8M213.2 213.2L217.4 217.4M206.0 219.8L213.1 228.2M198.2 225.7L201.7 230.7M190.0 231.0L193.0 236.2M181.3 235.5L183.9 240.9M172.3 239.2L174.4 244.9M163.0 242.2L165.8 252.8M153.4 244.3L154.5 250.2M143.8 245.6L144.3 251.6M134.0 246.0L134.0 252.0M124.2 245.6L123.7 251.6M114.6 244.3L112.6 255.1M105.0 242.2L103.5 248.0M95.7 239.2L93.6 244.9M86.7 235.5L84.1 240.9M78.0 231.0L75.0 236.2M69.8 225.7L63.5 234.8M62.0 219.8L58.2 224.4M54.8 213.2L50.6 217.4M48.2 206.0L43.6 209.8M42.3 198.2L37.3 201.7M37.0 190.0L27.5 195.5M32.5 181.3L27.1 183.9M28.8 172.3L23.1 174.4M25.8 163.0L20.0 164.5M23.7 153.4L17.8 154.5M22.4 143.8L11.5 144.7M22.0 134.0L16.0 134.0M22.4 124.2L16.4 123.7M23.7 114.6L17.8 113.5M25.8 105.0L20.0 103.5M28.8 95.7L18.4 91.9M32.5 86.7L27.1 84.1M37.0 78.0L31.8 75.0M42.3 69.8L37.3 66.3M48.2 62.0L43.6 58.2M54.8 54.8L47.0 47.0M62.0 48.2L58.2 43.6M69.8 42.3L66.3 37.3M78.0 37.0L75.0 31.8M86.7 32.5L84.1 27.1M95.7 28.8L91.9 18.4M105.0 25.8L103.5 20.0M114.6 23.7L113.5 17.8M124.2 22.4L123.7 16.4M134.0 22.0L134.0 16.0M143.8 22.4L144.7 11.5M153.4 23.7L154.5 17.8M163.0 25.8L164.5 20.0M172.3 28.8L174.4 23.1M181.3 32.5L183.9 27.1M190.0 37.0L195.5 27.5M198.2 42.3L201.7 37.3M206.0 48.2L209.8 43.6M213.2 54.8L217.4 50.6M219.8 62.0L224.4 58.2M225.7 69.8L234.8 63.5M231.0 78.0L236.2 75.0M235.5 86.7L240.9 84.1M239.2 95.7L244.9 93.6M242.2 105.0L248.0 103.5M244.3 114.6L255.1 112.6M245.6 124.2L251.6 123.7";

/** Flange drawing with one bolt framed like a camera target, shown behind the home panel. */
export default function PartDrawing({ size = 244 }: { size?: number }) {
  return (
    <View
      style={styles.wrap}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size} viewBox="0 0 268 268" fill="none" stroke={colors.deepLine}>
        <Circle cx={134} cy={134} r={108} />
        <Circle cx={134} cy={134} r={84} strokeDasharray="14 4 3 4" strokeWidth={0.8} />
        <Circle cx={134} cy={134} r={58} />
        <Circle cx={134} cy={134} r={42} />
        <Circle cx={134} cy={134} r={37} />
        {BOLTS.map(([x, y]) => (
          <React.Fragment key={`${x}-${y}`}>
            <Circle cx={x} cy={y} r={9.5} />
            <Circle cx={x} cy={y} r={5} />
          </React.Fragment>
        ))}
        <Path d={TICKS} strokeWidth={0.8} />
        <Path d="M134 4v260M4 134h260" strokeDasharray="18 4 4 4" strokeWidth={0.7} />
        <Circle cx={FOCUS.x} cy={FOCUS.y} r={9.5} stroke={colors.white} strokeWidth={1.5} />
        <Circle cx={FOCUS.x} cy={FOCUS.y} r={5} stroke={colors.white} strokeWidth={1.5} />
        <Path
          d="M34.4 90.9v-11h11M67.4 79.9h11v11M78.4 112.9v11h-11M45.4 123.9h-11v-11"
          stroke={colors.brass}
          strokeWidth={2}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", top: -34, right: -72 },
});
