import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Modal,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { api, GrowthArea, User } from "@/src/api/client";
import { clearStoredUserId, getStoredUserId } from "@/src/state/session";
import { colors, radius, shadow, spacing } from "@/src/theme";

const AREA_EMOJI: Record<string, string> = {
  software_development: "💻",
  reading: "📚",
  language_learning: "🌍",
  fitness: "🏋️",
  career: "💼",
  social_skills: "💬",
};

export default function SettingsScreen() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [areas, setAreas] = useState<GrowthArea[]>([]);
  const [loading, setLoading] = useState(true);

  const [nameModal, setNameModal] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [areasModal, setAreasModal] = useState(false);
  const [areaSel, setAreaSel] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const id = await getStoredUserId();
    if (!id) {
      router.replace("/onboarding");
      return;
    }
    const [u, a] = await Promise.all([api.getUser(id), api.growthAreas()]);
    setUser(u);
    setAreas(a.areas);
  }, [router]);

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

  const openNameEdit = () => {
    setNameInput(user?.name ?? "");
    setError(null);
    setNameModal(true);
  };

  const saveName = async () => {
    if (!user) return;
    const n = nameInput.trim();
    if (!n) {
      setError("İsim boş olamaz");
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateUser(user.id, { name: n });
      setUser(updated);
      setNameModal(false);
    } catch (e: any) {
      setError(e?.message ?? "Hata");
    } finally {
      setSaving(false);
    }
  };

  const openAreasEdit = () => {
    setAreaSel(user?.growth_areas ?? []);
    setError(null);
    setAreasModal(true);
  };

  const toggleArea = (id: string) => {
    setAreaSel((cur) => {
      if (cur.includes(id)) return cur.filter((x) => x !== id);
      if (cur.length >= 3) return cur;
      return [...cur, id];
    });
  };

  const saveAreas = async () => {
    if (!user) return;
    if (areaSel.length === 0) {
      setError("En az 1 alan seç");
      return;
    }
    setSaving(true);
    try {
      const updated = await api.updateUser(user.id, { growth_areas: areaSel });
      setUser(updated);
      setAreasModal(false);
    } catch (e: any) {
      setError(e?.message ?? "Hata");
    } finally {
      setSaving(false);
    }
  };

  const onReset = async () => {
    await clearStoredUserId();
    router.replace("/onboarding");
  };

  if (loading || !user) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>Ayarlar</Text>

        <View style={styles.section}>
          <TouchableOpacity
            style={styles.row}
            onPress={openNameEdit}
            testID="settings-edit-name"
            activeOpacity={0.7}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="person" size={20} color={colors.primary} />
              <View style={{ marginLeft: spacing.md }}>
                <Text style={styles.rowLabel}>İsim</Text>
                <Text style={styles.rowValue}>{user.name}</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.row}
            onPress={openAreasEdit}
            testID="settings-edit-areas"
            activeOpacity={0.7}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="leaf" size={20} color={colors.accent} />
              <View style={{ marginLeft: spacing.md, flex: 1 }}>
                <Text style={styles.rowLabel}>Gelişim Alanları</Text>
                <Text style={styles.rowValue}>
                  {user.growth_areas
                    .map((a) => areas.find((x) => x.id === a)?.label ?? a)
                    .join(", ")}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="stats-chart" size={20} color={colors.secondary} />
              <View style={{ marginLeft: spacing.md }}>
                <Text style={styles.rowLabel}>Toplam TP</Text>
                <Text style={styles.rowValue}>{user.total_xp}</Text>
              </View>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="flame" size={20} color={colors.primary} />
              <View style={{ marginLeft: spacing.md }}>
                <Text style={styles.rowLabel}>En İyi Seri</Text>
                <Text style={styles.rowValue}>{user.streak} gün</Text>
              </View>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.resetBtn}
          onPress={onReset}
          testID="settings-reset-button"
          activeOpacity={0.7}
        >
          <Ionicons name="refresh" size={18} color={colors.primary} />
          <Text style={styles.resetText}>Hesabı sıfırla</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Name modal */}
      <Modal visible={nameModal} transparent animationType="fade" onRequestClose={() => setNameModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>İsmini güncelle</Text>
            <TextInput
              testID="settings-name-input"
              value={nameInput}
              onChangeText={setNameInput}
              placeholder="Adın..."
              placeholderTextColor={colors.textSecondary}
              style={styles.modalInput}
              maxLength={24}
              autoFocus
            />
            {error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => setNameModal(false)}
              >
                <Text style={styles.modalBtnTextSecondary}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary]}
                onPress={saveName}
                disabled={saving}
                testID="settings-name-save"
              >
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalBtnTextPrimary}>Kaydet</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Areas modal */}
      <Modal visible={areasModal} transparent animationType="fade" onRequestClose={() => setAreasModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Gelişim Alanları</Text>
            <Text style={styles.modalSubtitle}>En fazla 3 alan seç</Text>
            <View style={styles.areaList}>
              {areas.map((a) => {
                const sel = areaSel.includes(a.id);
                const dis = !sel && areaSel.length >= 3;
                return (
                  <TouchableOpacity
                    key={a.id}
                    testID={`settings-area-${a.id}`}
                    disabled={dis}
                    onPress={() => toggleArea(a.id)}
                    style={[styles.areaChip, sel && styles.areaChipSel, dis && styles.areaChipDis]}
                  >
                    <Text style={styles.areaEmoji}>{AREA_EMOJI[a.id] ?? "✨"}</Text>
                    <Text style={[styles.areaChipText, sel && styles.areaChipTextSel]}>{a.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSecondary]}
                onPress={() => setAreasModal(false)}
              >
                <Text style={styles.modalBtnTextSecondary}>İptal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnPrimary]}
                onPress={saveAreas}
                disabled={saving}
                testID="settings-areas-save"
              >
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalBtnTextPrimary}>Kaydet</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scroll: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.xxl },
  title: { fontSize: 28, fontWeight: "800", color: colors.textPrimary, marginBottom: spacing.lg },
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    marginBottom: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    ...shadow.card,
  },
  row: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
  rowLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  rowValue: { fontSize: 15, color: colors.textPrimary, fontWeight: "600", marginTop: 2 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: spacing.lg },
  resetBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: "#FFE3E8",
    gap: spacing.sm,
  },
  resetText: { color: colors.primary, fontWeight: "800", fontSize: 15 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
  },
  modalCard: {
    width: "100%",
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  modalTitle: { fontSize: 20, fontWeight: "800", color: colors.textPrimary },
  modalSubtitle: { color: colors.textSecondary, marginTop: 4, fontSize: 13 },
  modalInput: {
    marginTop: spacing.md,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 18,
    color: colors.textPrimary,
  },
  error: { color: colors.primary, marginTop: spacing.sm, fontSize: 14 },
  modalActions: { flexDirection: "row", marginTop: spacing.lg, gap: spacing.sm },
  modalBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    alignItems: "center",
  },
  modalBtnPrimary: { backgroundColor: colors.primary },
  modalBtnSecondary: { backgroundColor: "#F0E8D8" },
  modalBtnTextPrimary: { color: "#fff", fontWeight: "800", fontSize: 15 },
  modalBtnTextSecondary: { color: colors.textPrimary, fontWeight: "700", fontSize: 15 },
  areaList: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  areaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: "#FBF7EE",
  },
  areaChipSel: { borderColor: colors.primary, backgroundColor: colors.highlight },
  areaChipDis: { opacity: 0.4 },
  areaEmoji: { fontSize: 18 },
  areaChipText: { fontSize: 13, fontWeight: "700", color: colors.textPrimary },
  areaChipTextSel: { color: colors.primary },
});
