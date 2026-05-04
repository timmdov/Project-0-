import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Image, TouchableOpacity, Animated } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { colors, radius, spacing, LOGO_URL } from "../../src/theme";

export default function Welcome() {
  const router = useRouter();
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 800, useNativeDriver: true }).start();
    const t = setTimeout(() => router.replace("/(auth)/gateway"), 3500);
    return () => clearTimeout(t);
  }, []);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <Animated.View style={[styles.center, { opacity: fade }]}>
        <Image source={{ uri: LOGO_URL }} style={styles.logo} />
        <Text style={styles.brand}>Mobilio</Text>
        <Text style={styles.h1}>Mebel Sənayesinin{"\n"}Rəqəmsal Dünyasına{"\n"}Xoş Gəlmisiniz!</Text>
        <Text style={styles.sub}>İstehsalatdan çatdırılmaya, hər şey bir toxunuşla əlinizin altında.</Text>
        <View style={styles.dots}>
          <View style={[styles.dot, styles.dotActive]} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>
        <TouchableOpacity testID="welcome-skip" style={styles.btn} onPress={() => router.replace("/(auth)/gateway")}>
          <Text style={styles.btnText}>Başla →</Text>
        </TouchableOpacity>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primaryDark },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.lg },
  logo: { width: 110, height: 110, resizeMode: "contain" },
  brand: { color: "#fff", fontSize: 38, fontWeight: "900", marginTop: 8, letterSpacing: 0.5 },
  h1: { color: "#fff", fontSize: 26, fontWeight: "800", textAlign: "center", marginTop: 32, lineHeight: 34 },
  sub: { color: colors.silverLight, fontSize: 14, textAlign: "center", marginTop: 16, paddingHorizontal: 20, lineHeight: 21 },
  dots: { flexDirection: "row", gap: 6, marginTop: 28 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "rgba(255,255,255,0.3)" },
  dotActive: { backgroundColor: "#FFC107", width: 22 },
  btn: { marginTop: 36, backgroundColor: "#FFC107", paddingHorizontal: 36, paddingVertical: 14, borderRadius: radius.full },
  btnText: { color: "#000", fontWeight: "900", fontSize: 16 },
});
