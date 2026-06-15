import React, { useEffect } from "react";
import { Modal, View, Text, StyleSheet, TouchableOpacity, Dimensions } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  withRepeat,
  Easing,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import { LayeredAvatar } from "@/src/components/LayeredAvatar";
import { colors, radius, shadow, spacing } from "@/src/theme";

type Props = {
  visible: boolean;
  area: string | null;
  areaLabel: string;
  newStage: number;
  description: string;
  onClose: () => void;
};

const { width } = Dimensions.get("window");

// Animated confetti dots that drift down + outwards from the avatar burst.
function Confetti() {
  const dots = Array.from({ length: 14 });
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {dots.map((_, i) => (
        <ConfettiDot key={i} index={i} />
      ))}
    </View>
  );
}

function ConfettiDot({ index }: { index: number }) {
  const ty = useSharedValue(-20);
  const tx = useSharedValue(0);
  const op = useSharedValue(0);
  const rot = useSharedValue(0);

  useEffect(() => {
    const delay = index * 60;
    const angle = (index / 14) * Math.PI * 2;
    const distance = 80 + (index % 4) * 30;
    op.value = withDelay(delay, withTiming(1, { duration: 200 }));
    tx.value = withDelay(
      delay,
      withTiming(Math.cos(angle) * distance, { duration: 1200, easing: Easing.out(Easing.cubic) }),
    );
    ty.value = withDelay(
      delay,
      withSequence(
        withTiming(Math.sin(angle) * distance - 60, { duration: 600, easing: Easing.out(Easing.cubic) }),
        withTiming(Math.sin(angle) * distance + 200, { duration: 1400, easing: Easing.in(Easing.cubic) }),
      ),
    );
    rot.value = withDelay(delay, withRepeat(withTiming(360, { duration: 1500 }), -1, false));
  }, [index, op, tx, ty, rot]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { rotate: `${rot.value}deg` },
    ],
    opacity: op.value,
  }));

  const palette = ["#FF6B6B", "#FFB703", "#8AB17D", "#FF8FA3"];
  const color = palette[index % palette.length];
  const shape = index % 2 === 0 ? styles.confettiSquare : styles.confettiCircle;

  return (
    <Animated.View
      style={[
        shape,
        { backgroundColor: color, left: width / 2 - 6, top: 220 },
        style,
      ]}
    />
  );
}

export function StageUpModal({ visible, area, areaLabel, newStage, description, onClose }: Props) {
  const scale = useSharedValue(0.4);
  const bgOp = useSharedValue(0);
  const titleY = useSharedValue(40);

  useEffect(() => {
    if (visible) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      scale.value = 0.4;
      bgOp.value = 0;
      titleY.value = 40;
      bgOp.value = withTiming(1, { duration: 250 });
      scale.value = withSequence(
        withTiming(1.15, { duration: 450, easing: Easing.out(Easing.back(1.6)) }),
        withTiming(1.0, { duration: 220 }),
      );
      titleY.value = withDelay(200, withTiming(0, { duration: 400, easing: Easing.out(Easing.cubic) }));
    }
  }, [visible, scale, bgOp, titleY]);

  const bgStyle = useAnimatedStyle(() => ({ opacity: bgOp.value }));
  const charStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const titleStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: titleY.value }],
    opacity: bgOp.value,
  }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Animated.View style={[styles.backdrop, bgStyle]}>
        <Confetti />
        <View style={styles.center} testID="stage-up-modal">
          <Animated.View style={titleStyle}>
            <Text style={styles.kicker}>EVRİM</Text>
            <Text style={styles.title}>Karakterin Gelişti!</Text>
          </Animated.View>

          <Animated.View style={[styles.avatarWrap, charStyle]}>
            <LayeredAvatar dominantArea={area} stage={newStage} size={180} />
          </Animated.View>

          <Animated.View style={titleStyle}>
            <View style={styles.stageChip}>
              <Text style={styles.stageChipLabel}>{areaLabel.toUpperCase()}</Text>
              <Text style={styles.stageChipText}>Aşama {newStage} / 5</Text>
            </View>
            <Text style={styles.description}>{description}</Text>
          </Animated.View>

          <TouchableOpacity
            testID="stage-up-close"
            style={styles.cta}
            onPress={onClose}
            activeOpacity={0.85}
          >
            <Text style={styles.ctaText}>Harika!</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20, 16, 30, 0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  kicker: {
    color: colors.secondary,
    fontWeight: "800",
    fontSize: 13,
    letterSpacing: 3,
    textAlign: "center",
    marginBottom: spacing.xs,
  },
  title: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 28,
    textAlign: "center",
    marginBottom: spacing.lg,
  },
  avatarWrap: {
    marginVertical: spacing.lg,
  },
  stageChip: {
    backgroundColor: colors.highlight,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: "center",
    alignSelf: "center",
    marginTop: spacing.md,
  },
  stageChipLabel: {
    color: colors.primary,
    fontWeight: "800",
    fontSize: 10,
    letterSpacing: 1.5,
  },
  stageChipText: {
    color: colors.textPrimary,
    fontWeight: "800",
    fontSize: 16,
    marginTop: 2,
  },
  description: {
    color: "#FFE4B8",
    textAlign: "center",
    marginTop: spacing.md,
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 22,
  },
  cta: {
    marginTop: spacing.xl,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.md,
    ...shadow.card,
  },
  ctaText: {
    color: "#fff",
    fontWeight: "800",
    fontSize: 17,
  },
  confettiSquare: {
    position: "absolute",
    width: 12,
    height: 12,
    borderRadius: 2,
  },
  confettiCircle: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});

export default StageUpModal;
