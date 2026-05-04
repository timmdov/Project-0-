import React from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, LOGO_URL } from "../../src/theme";

type Gateway = {
  key: "customer" | "pro" | "b2b";
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  bullets: string[];
  accent: string;
  testID: string;
};

const GATEWAYS: Gateway[] = [
  {
    key: "customer",
    title: "Customer Gateway",
    subtitle: "Müştəri girişi",
    icon: "home-outline",
    bullets: [
      "Xəyalınızdakı mebeli reallığa çevirəcək ustaları tapın",
      "Hazır mebel və aksesuar sifariş edin",
      "Tender açın — ən yaxşı təklif sizindir",
    ],
    accent: "#0EA5E9",
    testID: "gw-customer",
  },
  {
    key: "pro",
    title: "Pro Panel",
    subtitle: "Usta · Sex · Dizayner · Texnik",
    icon: "hammer-outline",
    bullets: [
      "Blum texnologiyası və 3D planlama ilə peşəkar səviyyə",
      "Tək Toxunuşla Müraciət Et — Easy Apply ⚡",
      "Smart Match: bacarığa uyğun layihələr",
    ],
    accent: "#D4AF37",
    testID: "gw-pro",
  },
  {
    key: "b2b",
    title: "B2B Panel",
    subtitle: "Satıcı · Fabrik · Vendor",
    icon: "business-outline",
    bullets: [
      "Məhsullarınızı rəqəmsal bazarda satın",
      "Logistika zəncirinə qoşulun (Wolt · Bolt · Yango)",
      "Anbar qalığı və satış statistikası dashboard-u",
    ],
    accent: "#10B981",
    testID: "gw-b2b",
  },
];

export default function Gateway() {
  const router = useRouter();

  const pick = (g: Gateway) => {
    router.push({ pathname: "/(auth)/login", params: { gateway: g.key } } as any);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.head}>
          <Image source={{ uri: LOGO_URL }} style={styles.logo} />
          <Text style={styles.brand}>Mobilio</Text>
          <Text style={styles.tag}>Mebel sənayesi · Rəqəmsal hub</Text>
          <View style={styles.dataBadge}>
            <Ionicons name="shield-checkmark" size={12} color={colors.success} />
            <Text style={styles.dataBadgeText}>AZ server · Şəxsi məlumatlar AZ-də saxlanılır</Text>
          </View>
        </View>

        <Text style={styles.section}>Daxil olmaq üçün portal seçin</Text>

        <View style={{ gap: 14 }}>
          {GATEWAYS.map((g) => (
            <TouchableOpacity
              key={g.key}
              testID={g.testID}
              activeOpacity={0.85}
              onPress={() => pick(g)}
              style={[styles.card, { borderColor: g.accent + "55" }]}
            >
              <View style={[styles.iconWrap, { backgroundColor: g.accent + "22" }]}>
                <Ionicons name={g.icon} size={28} color={g.accent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{g.title}</Text>
                <Text style={styles.cardSub}>{g.subtitle}</Text>
                {g.bullets.map((b, i) => (
                  <View key={i} style={styles.bullet}>
                    <View style={[styles.dot, { backgroundColor: g.accent }]} />
                    <Text style={styles.bulletText}>{b}</Text>
                  </View>
                ))}
              </View>
              <Ionicons name="chevron-forward" size={22} color={colors.silverLight} />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.foot}>
          Mobilio.app — multi-portal architecture · RBAC
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.primaryDark },
  scroll: { padding: spacing.lg, paddingTop: spacing.xl },
  head: { alignItems: "center", marginBottom: spacing.xl },
  logo: { width: 70, height: 70, resizeMode: "contain" },
  brand: { fontSize: 32, fontWeight: "900", color: "#fff", marginTop: 6, letterSpacing: 0.5 },
  tag: { color: colors.silverLight, fontSize: 13, marginTop: 4 },
  dataBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "rgba(16,185,129,0.15)",
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: radius.full, marginTop: 10,
  },
  dataBadgeText: { color: colors.success, fontSize: 11, fontWeight: "700" },
  section: { color: "#fff", fontSize: 14, fontWeight: "700", marginBottom: 10, opacity: 0.9 },
  card: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: colors.primaryLight,
    borderRadius: radius.xl, padding: spacing.md,
    borderWidth: 1.5,
  },
  iconWrap: { width: 56, height: 56, borderRadius: radius.lg, alignItems: "center", justifyContent: "center" },
  cardTitle: { color: "#fff", fontWeight: "800", fontSize: 16 },
  cardSub: { color: colors.silverLight, fontSize: 12, marginTop: 2, marginBottom: 6 },
  bullet: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  bulletText: { color: colors.silverLight, fontSize: 12 },
  foot: { color: colors.textLight, fontSize: 11, textAlign: "center", marginTop: spacing.xl },
});
