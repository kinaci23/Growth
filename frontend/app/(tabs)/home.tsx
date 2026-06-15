import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";

import { api, CharacterState, Quest, User } from "@/src/api/client";
import { getStoredUserId } from "@/src/state/session";
import { LayeredAvatar } from "@/src/components/LayeredAvatar";
import { StageUpModal } from "@/src/components/StageUpModal";
import { colors, radius, shadow, spacing } from "@/src/theme";

export default function HomeScreen() {
  const [userId, setUserId] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [character, setCharacter] = useState<CharacterState | null>(null);
  const [quests, setQuests] = useState<Quest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [stageUp, setStageUp] = useState<{
    area: string;
    area_label: string;
    new_stage: number;
    description: string;
  } | null>(null);

  const load = useCallback(async (uid: string) => {
    const [u, c, q] = await Promise.all([
      api.getUser(uid),
      api.getCharacter(uid),
      api.getTodayQuests(uid),
    ]);
    setUser(u);
    setCharacter(c);
    setQuests(q.quests);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        const id = await getStoredUserId();
        if (cancelled) return;
        setUserId(id);
        if (!id) {
          setLoading(false);
          return;
        }
        try {
          await load(id);
        } catch (e) {
          console.warn("load failed", e);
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
    if (!userId) return;
    setRefreshing(true);
    try {
      await load(userId);
    } finally {
      setRefreshing(false);
    }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const onComplete = async (quest: Quest) => {
    if (!userId || quest.completed || completingId) return;
    setCompletingId(quest.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      const res = await api.completeQuest(userId, quest.id);
      // optimistic update
      setQuests((cur) => cur.map((q) => (q.id === quest.id ? { ...q, completed: true } : q)));
      setUser(res.user);
      // refresh character to pick up stage changes
      const c = await api.getCharacter(userId);
      setCharacter(c);
      if (res.stage_up) {
        // celebrate stage evolution — full-screen modal
        setStageUp(res.stage_up);
      } else if (res.leveled_up) {
        showToast(`🎉 Seviye atladın! Seviye ${res.user.level}`);
      } else if (res.new_achievements.length > 0) {
        showToast(`🏆 Yeni başarım: ${res.new_achievements.length}`);
      } else {
        showToast(`+${res.xp_gained} TP`);
      }
    } catch (e: any) {
      showToast(e?.message ?? "Hata");
    } finally {
      setCompletingId(null);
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

  if (!user || !character) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <Text style={styles.errorText}>Kullanıcı yüklenemedi</Text>
        </View>
      </SafeAreaView>
    );
  }

  const completedCount = quests.filter((q) => q.completed).length;
  const allDone = quests.length > 0 && completedCount === quests.length;
  const xpPct = Math.min(100, (character.xp_in_level / character.xp_for_next_level) * 100);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <View>
            <Text style={styles.hello}>Merhaba {user.name}</Text>
            <Text style={styles.subtle}>Karakterin</Text>
          </View>
          <View style={styles.topBarRight}>
            <View style={styles.streakBadge} testID="streak-badge">
              <Ionicons name="flame" size={16} color="#FF6B6B" />
              <Text style={styles.streakText}>{user.streak} gün</Text>
            </View>
            <View style={styles.levelBadge} testID="level-badge">
              <Text style={styles.levelLabel}>SEVİYE</Text>
              <Text style={styles.levelNum}>{character.level}</Text>
            </View>
          </View>
        </View>

        {/* Hero */}
        <View style={styles.hero}>
          <LayeredAvatar
            dominantArea={character.dominant_area}
            stage={character.dominant_stage}
            size={220}
          />
          <Text style={styles.xpLabel}>
            {character.xp_in_level} / {character.xp_for_next_level} TP
          </Text>
          <View style={styles.xpBarOuter} testID="xp-bar">
            <View style={[styles.xpBarFill, { width: `${xpPct}%` }]} />
          </View>
        </View>

        {/* Quests */}
        <View style={styles.questsHeader}>
          <Text style={styles.sectionTitle}>Bugünkü Görevler</Text>
          <Text style={styles.sectionMeta}>
            {completedCount} / {quests.length}
          </Text>
        </View>

        {quests.map((q) => (
          <TouchableOpacity
            key={q.id}
            testID={`quest-row-${q.id}`}
            activeOpacity={0.85}
            disabled={q.completed || completingId !== null}
            onPress={() => onComplete(q)}
            style={[styles.questCard, q.completed && styles.questCardDone, q.is_ai && styles.questCardAi]}
          >
            <View
              style={[
                styles.checkbox,
                q.completed && styles.checkboxDone,
                q.is_ai && !q.completed && styles.checkboxAi,
              ]}
            >
              {q.completed && <Ionicons name="checkmark" size={18} color="#fff" />}
              {!q.completed && q.is_ai && <Ionicons name="sparkles" size={14} color="#fff" />}
            </View>
            <View style={styles.questBody}>
              <Text style={[styles.questArea, q.is_ai && styles.questAreaAi]}>
                {q.is_ai ? "✨ HAFTALIK ÖZEL · " : ""}
                {q.area_label}
              </Text>
              <Text style={[styles.questTitle, q.completed && styles.questTitleDone]}>{q.title}</Text>
            </View>
            <View style={styles.xpChip}>
              <Text style={styles.xpChipText}>+{q.xp}</Text>
            </View>
          </TouchableOpacity>
        ))}

        {allDone && (
          <View style={styles.allDoneCard} testID="all-done-banner">
            <Text style={styles.allDoneEmoji}>🌟</Text>
            <Text style={styles.allDoneTitle}>Bugünkü görevleri tamamladın!</Text>
            <Text style={styles.allDoneSubtitle}>
              Yarın yeni görevler için tekrar gel. Karakterin gururlu.
            </Text>
          </View>
        )}
      </ScrollView>

      {toast && (
        <View style={styles.toast} testID="toast" pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

      <StageUpModal
        visible={stageUp !== null}
        area={stageUp?.area ?? null}
        areaLabel={stageUp?.area_label ?? ""}
        newStage={stageUp?.new_stage ?? 1}
        description={stageUp?.description ?? ""}
        onClose={() => setStageUp(null)}
      />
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
  errorText: { color: colors.textSecondary, fontSize: 16 },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: spacing.md,
  },
  hello: { fontSize: 14, color: colors.textSecondary, fontWeight: "600" },
  subtle: { fontSize: 22, fontWeight: "800", color: colors.textPrimary },
  topBarRight: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  streakBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFE3E8",
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    gap: 4,
  },
  streakText: { color: colors.primary, fontWeight: "700", fontSize: 13 },
  levelBadge: {
    backgroundColor: colors.textPrimary,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    alignItems: "center",
  },
  levelLabel: { color: "#FFC8C8", fontSize: 8, fontWeight: "800", letterSpacing: 1 },
  levelNum: { color: "#fff", fontSize: 14, fontWeight: "800", lineHeight: 16 },
  hero: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    marginBottom: spacing.md,
  },
  xpLabel: {
    marginTop: spacing.md,
    color: colors.textSecondary,
    fontWeight: "600",
    fontSize: 13,
  },
  xpBarOuter: {
    marginTop: spacing.sm,
    width: "80%",
    height: 14,
    backgroundColor: "#F0E8D8",
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  xpBarFill: {
    height: "100%",
    backgroundColor: colors.xpBar,
    borderRadius: radius.pill,
  },
  questsHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: spacing.sm,
    marginTop: spacing.sm,
  },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: colors.textPrimary },
  sectionMeta: { color: colors.textSecondary, fontWeight: "600", fontSize: 14 },
  questCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: colors.border,
    ...shadow.card,
  },
  questCardDone: {
    backgroundColor: "#F6FBF1",
    borderColor: "#D7EBC5",
  },
  questCardAi: {
    borderColor: "#FFB703",
    backgroundColor: "#FFFAEC",
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  checkboxDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  checkboxAi: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
  questBody: { flex: 1 },
  questArea: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: colors.textSecondary,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  questAreaAi: { color: "#C47A00" },
  questTitle: {
    fontSize: 15,
    color: colors.textPrimary,
    fontWeight: "600",
    lineHeight: 21,
  },
  questTitleDone: {
    textDecorationLine: "line-through",
    color: colors.textSecondary,
  },
  xpChip: {
    marginLeft: spacing.sm,
    backgroundColor: colors.highlight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  xpChipText: { color: "#C47A00", fontWeight: "800", fontSize: 12 },
  allDoneCard: {
    marginTop: spacing.lg,
    backgroundColor: colors.highlight,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: "center",
  },
  allDoneEmoji: { fontSize: 40 },
  allDoneTitle: {
    marginTop: spacing.sm,
    fontSize: 18,
    fontWeight: "800",
    color: colors.textPrimary,
  },
  allDoneSubtitle: {
    marginTop: 4,
    color: colors.textSecondary,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
  },
  toast: {
    position: "absolute",
    bottom: 100,
    left: spacing.lg,
    right: spacing.lg,
    backgroundColor: colors.textPrimary,
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    alignItems: "center",
    ...shadow.card,
  },
  toastText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});
