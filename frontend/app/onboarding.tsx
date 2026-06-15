import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import * as Haptics from "expo-haptics";

import { api, GrowthArea } from "@/src/api/client";
import { setStoredUserId } from "@/src/state/session";
import { colors, spacing, radius, shadow } from "@/src/theme";

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState<0 | 1>(0);
  const [name, setName] = useState("");
  const [areas, setAreas] = useState<GrowthArea[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.growthAreas()
      .then((r) => setAreas(r.areas))
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  const toggleArea = (id: string) => {
    Haptics.selectionAsync();
    setSelected((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      if (cur.length >= 3) return cur;
      return [...cur, id];
    });
  };

  const onNext = () => {
    if (!name.trim()) {
      setError("Lütfen ismini gir");
      return;
    }
    setError(null);
    setStep(1);
  };

  const onStart = async () => {
    if (selected.length === 0) {
      setError("En az 1 alan seç");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const user = await api.createUser(name.trim(), selected);
      await setStoredUserId(user.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/(tabs)/home");
    } catch (e: any) {
      setError(e?.message ?? "Bir hata oluştu");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        bottomOffset={80}
      >
        <View style={styles.header}>
          <Text style={styles.greeting} testID="onboarding-greeting">Merhaba!</Text>
          <Text style={styles.subtitle}>
            {step === 0
              ? "Karakterini tanıyalım."
              : "Hangi alanlarda gelişmek istersin? (En fazla 3)"}
          </Text>
        </View>

        {step === 0 && (
          <View style={styles.stepBlock}>
            <Text style={styles.label}>İsmin</Text>
            <TextInput
              testID="onboarding-name-input"
              value={name}
              onChangeText={setName}
              placeholder="Adın..."
              placeholderTextColor={colors.textSecondary}
              style={styles.input}
              autoFocus
              maxLength={24}
              returnKeyType="done"
              onSubmitEditing={onNext}
            />
            {error && <Text style={styles.error}>{error}</Text>}
            <TouchableOpacity
              testID="onboarding-next-button"
              style={[styles.cta, !name.trim() && styles.ctaDisabled]}
              disabled={!name.trim()}
              onPress={onNext}
              activeOpacity={0.85}
            >
              <Text style={styles.ctaText}>Devam</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 1 && (
          <View style={styles.stepBlock}>
            <View style={styles.areaGrid}>
              {areas.map((a) => {
                const isSelected = selected.includes(a.id);
                const isDisabled = !isSelected && selected.length >= 3;
                return (
                  <TouchableOpacity
                    key={a.id}
                    testID={`area-card-${a.id}`}
                    activeOpacity={0.85}
                    disabled={isDisabled}
                    onPress={() => toggleArea(a.id)}
                    style={[
                      styles.areaCard,
                      isSelected && styles.areaCardSelected,
                      isDisabled && styles.areaCardDisabled,
                    ]}
                  >
                    <Text style={styles.areaEmoji}>{AREA_EMOJI[a.id] ?? "✨"}</Text>
                    <Text
                      style={[
                        styles.areaLabel,
                        isSelected && styles.areaLabelSelected,
                      ]}
                    >
                      {a.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.counter} testID="area-counter">
              {selected.length} / 3 seçildi
            </Text>
            {error && <Text style={styles.error}>{error}</Text>}
            <TouchableOpacity
              testID="onboarding-start-button"
              style={[styles.cta, (selected.length === 0 || submitting) && styles.ctaDisabled]}
              disabled={selected.length === 0 || submitting}
              onPress={onStart}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.ctaText}>Başla</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              testID="onboarding-back-button"
              style={styles.backLink}
              onPress={() => setStep(0)}
            >
              <Text style={styles.backText}>← Geri</Text>
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const AREA_EMOJI: Record<string, string> = {
  software_development: "💻",
  reading: "📚",
  language_learning: "🌍",
  fitness: "🏋️",
  career: "💼",
  social_skills: "💬",
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  header: { marginBottom: spacing.xl },
  greeting: {
    fontSize: 36,
    fontWeight: "800",
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: 16,
    color: colors.textSecondary,
    lineHeight: 24,
  },
  stepBlock: { flex: 1 },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 20,
    color: colors.textPrimary,
    borderWidth: 2,
    borderColor: colors.border,
    ...shadow.card,
  },
  error: {
    color: colors.primary,
    marginTop: spacing.sm,
    fontSize: 14,
  },
  cta: {
    marginTop: spacing.lg,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    alignItems: "center",
    ...shadow.card,
  },
  ctaDisabled: { opacity: 0.4 },
  ctaText: { color: "#fff", fontSize: 18, fontWeight: "700" },
  areaGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  areaCard: {
    width: "48%",
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
    alignItems: "center",
    borderWidth: 2,
    borderColor: colors.border,
    ...shadow.card,
  },
  areaCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.highlight,
  },
  areaCardDisabled: { opacity: 0.4 },
  areaEmoji: { fontSize: 36, marginBottom: spacing.sm },
  areaLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.textPrimary,
    textAlign: "center",
  },
  areaLabelSelected: { color: colors.primary },
  counter: {
    textAlign: "center",
    color: colors.textSecondary,
    marginTop: spacing.sm,
    fontSize: 14,
  },
  backLink: {
    marginTop: spacing.md,
    alignItems: "center",
    padding: spacing.sm,
  },
  backText: { color: colors.textSecondary, fontSize: 15 },
});
