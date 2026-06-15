import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";

import { api, Achievement } from "@/src/api/client";
import { getStoredUserId } from "@/src/state/session";
import { colors, radius, shadow, spacing } from "@/src/theme";

export default function AchievementsScreen() {
  const [items, setItems] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const id = await getStoredUserId();
    if (!id) return;
    const res = await api.achievements(id);
    setItems(res.achievements);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          await load();
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const unlockedCount = items.filter((i) => i.unlocked).length;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={styles.title}>Başarımlar</Text>
        <Text style={styles.subtitle} testID="achievements-progress">
          {unlockedCount} / {items.length} açıldı
        </Text>

        <View style={styles.grid}>
          {items.map((a) => (
            <View
              key={a.id}
              testID={`achievement-${a.id}`}
              style={[styles.card, !a.unlocked && styles.cardLocked]}
            >
              <View style={[styles.iconWrap, !a.unlocked && styles.iconWrapLocked]}>
                <Ionicons
                  name={(a.icon as any) ?? "trophy"}
                  size={28}
                  color={a.unlocked ? "#fff" : colors.textDisabled}
                />
              </View>
              <Text style={[styles.cardTitle, !a.unlocked && styles.cardTitleLocked]}>
                {a.title}
              </Text>
              <Text style={[styles.cardDesc, !a.unlocked && styles.cardDescLocked]}>
                {a.description}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  title: { fontSize: 28, fontWeight: "800", color: colors.textPrimary },
  subtitle: {
    color: colors.textSecondary,
    fontWeight: "600",
    marginTop: 4,
    marginBottom: spacing.lg,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: "48%",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
    ...shadow.card,
  },
  cardLocked: {
    backgroundColor: "#F5F2EC",
    borderColor: "#E5E0D6",
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  iconWrapLocked: { backgroundColor: "#E5E0D6" },
  cardTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.textPrimary,
    textAlign: "center",
  },
  cardTitleLocked: { color: colors.textSecondary },
  cardDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 4,
    lineHeight: 16,
  },
  cardDescLocked: { color: colors.textDisabled },
});
