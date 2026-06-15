import { useEffect } from "react";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useRouter } from "expo-router";

import { getStoredUserId } from "@/src/state/session";
import { api } from "@/src/api/client";
import { colors } from "@/src/theme";

export default function IndexRoute() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const id = await getStoredUserId();
      if (cancelled) return;
      if (!id) {
        router.replace("/onboarding");
        return;
      }
      // verify user still exists on backend
      try {
        await api.getUser(id);
        router.replace("/(tabs)/home");
      } catch {
        router.replace("/onboarding");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <View style={styles.container} testID="splash-screen">
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
});
