import React, { useEffect } from "react";
import { StyleSheet, View, Text } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from "react-native-reanimated";
// theme tokens intentionally not imported — avatar uses literal warm colors per design guide.

// Layered avatar — base body (z:1) + outfit (z:2) + accessory (z:3).
// Uses emoji + colored circle as the soft mascot per design guide.

type Props = {
  dominantArea: string | null;
  stage: number; // 1..5
  size?: number;
};

type StageDef = {
  outfit: string | null;
  accessory: string | null;
};

const STAGES: Record<string, StageDef[]> = {
  software_development: [
    { outfit: null, accessory: null },
    { outfit: null, accessory: "☕" },
    { outfit: "🧥", accessory: "☕" },
    { outfit: "🧥", accessory: "💻" },
    { outfit: "🕶️", accessory: "💻" },
  ],
  reading: [
    { outfit: null, accessory: null },
    { outfit: null, accessory: "📖" },
    { outfit: "🧣", accessory: "📖" },
    { outfit: "👓", accessory: "📚" },
    { outfit: "🎓", accessory: "📜" },
  ],
  language_learning: [
    { outfit: null, accessory: null },
    { outfit: null, accessory: "🗺️" },
    { outfit: "🎒", accessory: "🗺️" },
    { outfit: "🎩", accessory: "🧭" },
    { outfit: "🧥", accessory: "🌍" },
  ],
  fitness: [
    { outfit: null, accessory: null },
    { outfit: "🎽", accessory: null },
    { outfit: "🎽", accessory: "💧" },
    { outfit: "🥋", accessory: "🏋️" },
    { outfit: "🏆", accessory: "💪" },
  ],
  career: [
    { outfit: null, accessory: null },
    { outfit: null, accessory: "📝" },
    { outfit: "👔", accessory: "📝" },
    { outfit: "🤵", accessory: "💼" },
    { outfit: "🎖️", accessory: "🏆" },
  ],
  social_skills: [
    { outfit: null, accessory: null },
    { outfit: null, accessory: "😊" },
    { outfit: "🎉", accessory: "😊" },
    { outfit: "🎤", accessory: "📣" },
    { outfit: "✨", accessory: "🌟" },
  ],
};

const FALLBACK: StageDef = { outfit: null, accessory: null };

export function LayeredAvatar({ dominantArea, stage, size = 200 }: Props) {
  const floatY = useSharedValue(0);

  useEffect(() => {
    floatY.value = withRepeat(
      withTiming(-8, { duration: 1800, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [floatY]);

  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }],
  }));

  const def =
    (dominantArea && STAGES[dominantArea]?.[Math.max(0, Math.min(4, stage - 1))]) ||
    FALLBACK;

  const bodySize = size;
  const outfitSize = size * 0.42;
  const accessorySize = size * 0.36;

  return (
    <View style={[styles.wrap, { width: size, height: size + 30 }]} testID="layered-avatar">
      <Animated.View style={[styles.stack, floatStyle, { width: size, height: size }]}>
        {/* Base body */}
        <View
          style={[
            styles.base,
            {
              width: bodySize,
              height: bodySize,
              borderRadius: bodySize / 2,
            },
          ]}
        >
          <Text style={[styles.face, { fontSize: bodySize * 0.32 }]}>◕‿◕</Text>
        </View>
        {/* Outfit layer */}
        {def.outfit ? (
          <View
            style={[
              styles.outfit,
              { bottom: bodySize * 0.05 },
            ]}
            pointerEvents="none"
          >
            <Text style={{ fontSize: outfitSize }}>{def.outfit}</Text>
          </View>
        ) : null}
        {/* Accessory layer */}
        {def.accessory ? (
          <View
            style={[
              styles.accessory,
              { top: bodySize * 0.02, right: -accessorySize * 0.1 },
            ]}
            pointerEvents="none"
          >
            <Text style={{ fontSize: accessorySize }}>{def.accessory}</Text>
          </View>
        ) : null}
      </Animated.View>
      {/* shadow disc */}
      <View style={[styles.shadow, { width: size * 0.55, marginTop: -8 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "flex-start",
  },
  stack: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  base: {
    backgroundColor: "#FFE4B8",
    borderWidth: 3,
    borderColor: "#F4C77E",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#2D3142",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  face: {
    color: "#2D3142",
    fontWeight: "700",
    marginTop: 6,
  },
  outfit: {
    position: "absolute",
    zIndex: 2,
  },
  accessory: {
    position: "absolute",
    zIndex: 3,
  },
  shadow: {
    height: 12,
    borderRadius: 999,
    backgroundColor: "rgba(45,49,66,0.08)",
  },
});

export default LayeredAvatar;
