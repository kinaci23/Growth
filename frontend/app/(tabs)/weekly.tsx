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
import { useFocusEffect } from "expo-router";

import { api, WeeklySummary } from "@/src/api/client";
import { getStoredUserId } from "@/src/state/session";
import { colors, radius, shadow, spacing } from "@/src/theme";

const TR_DAYS: Record<string, string> = {
  Mon: "Pzt",
  Tue: "Sal",
  Wed: "Çar",
  Thu: "Per",
  Fri: "Cum",
  Sat: "Cmt",
  Sun: "Paz",
};

export default function WeeklyScreen() {
  const [data, setData] = useState<WeeklySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const id = await getStoredUserId();
    if (!id) return;
    const res = await api.weeklySummary(id);
    setData(res);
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

  if (loading || !data) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const maxCount = Math.max(1, ...data.daily.map((d) => d.count));

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        <Text style={styles.title}>Haftalık Özet</Text>
        <Text style={styles.subtitle}>Bu hafta neler başardın</Text>

        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: "#FFE3E8" }]} testID="stat-quests">
            <Text style={styles.statValue}>{data.quests_completed}</Text>
            <Text style={styles.statLabel}>Görev</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.highlight }]} testID="stat-xp">
            <Text style={styles.statValue}>{data.xp_gained}</Text>
            <Text style={styles.statLabel}>TP</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: "#E7F1DC" }]} testID="stat-streak">
            <Text style={styles.statValue}>{data.streak}</Text>
            <Text style={styles.statLabel}>Seri</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Son 7 Gün</Text>
          <View style={styles.chartRow}>
            {data.daily.map((d) => {
              const h = (d.count / maxCount) * 100;
              return (
                <View key={d.date} style={styles.barWrap}>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        { height: `${h}%`, opacity: d.count === 0 ? 0.25 : 1 },
                      ]}
                    />
                  </View>
                  <Text style={styles.barLabel}>{TR_DAYS[d.weekday] ?? d.weekday}</Text>
                  <Text style={styles.barCount}>{d.count}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Alanlara Göre</Text>
          {data.by_area.length === 0 ? (
            <Text style={styles.empty}>Henüz bu hafta görev tamamlamadın.</Text>
          ) : (
            data.by_area.map((b) => (
              <View key={b.area} style={styles.areaRow} testID={`area-stat-${b.area}`}>
                <Text style={styles.areaName}>{b.area_label}</Text>
                <Text style={styles.areaXp}>+{b.xp} TP</Text>
              </View>
            ))
          )}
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
  subtitle: { color: colors.textSecondary, fontWeight: "600", marginTop: 4, marginBottom: spacing.lg },
  statsRow: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.lg },
  statCard: {
    flex: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
  },
  statValue: { fontSize: 26, fontWeight: "800", color: colors.textPrimary },
  statLabel: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginTop: 2,
  },
  section: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    ...shadow.card,
  },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: colors.textPrimary, marginBottom: spacing.md },
  chartRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 140,
  },
  barWrap: { flex: 1, alignItems: "center", marginHorizontal: 2 },
  barTrack: {
    width: "70%",
    height: 100,
    backgroundColor: "#F6F2EA",
    borderRadius: 8,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  barFill: {
    width: "100%",
    backgroundColor: colors.secondary,
  },
  barLabel: { fontSize: 11, color: colors.textSecondary, marginTop: 4, fontWeight: "700" },
  barCount: { fontSize: 11, color: colors.textPrimary, fontWeight: "700" },
  empty: { color: colors.textSecondary, textAlign: "center", paddingVertical: spacing.md },
  areaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  areaName: { color: colors.textPrimary, fontSize: 15, fontWeight: "600" },
  areaXp: { color: colors.primary, fontWeight: "800" },
});
