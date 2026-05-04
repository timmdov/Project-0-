import React, { useEffect } from "react";
import { View, ActivityIndicator, Image, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/AuthContext";
import { colors, LOGO_URL } from "../src/theme";

export default function Index() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (user) router.replace("/(tabs)/home");
      else router.replace("/(auth)/welcome");
    }
  }, [user, loading]);

  return (
    <View style={styles.container} testID="splash-screen">
      <Image source={{ uri: LOGO_URL }} style={styles.logo} />
      <ActivityIndicator color={colors.silver} style={{ marginTop: 32 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.primaryDark,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: { width: 220, height: 220, resizeMode: "contain" },
});
