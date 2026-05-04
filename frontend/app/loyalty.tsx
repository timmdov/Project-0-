import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Share, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../src/theme";
import { api } from "../src/api";

type Loyalty = { points: number; tier: string; referral_code: string; referral_bonus_azn: number; next_tier_at: number; perks: string[] };

export default function LoyaltyScreen() {
  const router = useRouter();
  const [data, setData] = useState<Loyalty | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { (async () => {
    try { setData(await api<Loyalty>("/loyalty/me")); } finally { setLoading(false); }
  })(); }, []);

  const share = async () => {
    if (!data) return;
    const msg = `Mobilio.az-a qoşul! Mənim referal kodum: ${data.referral_code} — hər ikimiz ${data.referral_bonus_azn} AZN balans qazanırıq. https://mobilio.az`;
    try {
      if (Platform.OS === "web") {
        if ((navigator as any).share) await (navigator as any).share({ title: "Mobilio", text: msg });
        else { await (navigator as any).clipboard?.writeText(msg); Alert.alert("Kopyalandı", msg); }
      } else {
        await Share.share({ message: msg });
      }
    } catch {}
  };

  if (loading || !data) return <SafeAreaView style={styles.safe}><ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /></SafeAreaView>;

  const pct = Math.min(100, Math.round((data.points / data.next_tier_at) * 100));

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.head}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.primaryDark} /></TouchableOpacity>
        <Text style={styles.title}>Mobilio Xalları</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 60 }}>
        <View style={styles.heroCard}>
          <Text style={styles.heroTier}>{data.tier}</Text>
          <Text style={styles.heroPoints}>{data.points}</Text>
          <Text style={styles.heroSub}>Mobilio Xalı</Text>
          <View style={styles.progressBar}><View style={[styles.progressFill, { width: `${pct}%` }]} /></View>
          <Text style={styles.heroNext}>VIP Usta-ya {data.next_tier_at - data.points} xal qaldı</Text>
        </View>

        <Text style={styles.sectionH}>Sadiq Usta Proqramı</Text>
        {data.perks.map((p, i) => (
          <View key={i} style={styles.perkRow}>
            <View style={styles.perkDot}><Ionicons name="checkmark" size={14} color="#fff" /></View>
            <Text style={styles.perkText}>{p}</Text>
          </View>
        ))}

        <Text style={styles.sectionH}>Bölüş, Birlikdə Qazan</Text>
        <View style={styles.referBox}>
          <Text style={styles.referLabel}>Sənin referal kodun</Text>
          <Text style={styles.referCode}>{data.referral_code}</Text>
          <Text style={styles.referHint}>Dostunu Mobilio.az-a dəvət edin. O, ilk mebelini sifariş etdikdə, hər ikiniz {data.referral_bonus_azn} AZN balans qazanın.</Text>
          <TouchableOpacity testID="share-ref" style={styles.shareBtn} onPress={share}>
            <Ionicons name="share-social" size={20} color="#fff" />
            <Text style={styles.shareBtnText}>Dostuna paylaş</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  title: { fontSize: 17, fontWeight: "800", color: colors.primaryDark },
  heroCard: { backgroundColor: colors.primaryDark, borderRadius: radius.xl, padding: 22, alignItems: "center", marginBottom: 20 },
  heroTier: { color: "#FFC107", fontSize: 12, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  heroPoints: { color: "#fff", fontSize: 56, fontWeight: "900", marginTop: 4 },
  heroSub: { color: colors.silverLight, fontSize: 12, marginBottom: 14 },
  progressBar: { width: "100%", height: 8, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 4, overflow: "hidden" },
  progressFill: { height: "100%", backgroundColor: "#FFC107" },
  heroNext: { color: "#FFC107", fontSize: 11, marginTop: 8, fontWeight: "700" },
  sectionH: { fontSize: 14, fontWeight: "800", color: colors.primaryDark, marginTop: 18, marginBottom: 10 },
  perkRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  perkDot: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#10B981", alignItems: "center", justifyContent: "center" },
  perkText: { flex: 1, color: colors.text, fontSize: 13 },
  referBox: { backgroundColor: "#fff", padding: 18, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  referLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "700", letterSpacing: 1 },
  referCode: { fontSize: 28, fontWeight: "900", color: colors.primary, marginVertical: 6, letterSpacing: 2 },
  referHint: { color: colors.textMuted, fontSize: 12, textAlign: "center", lineHeight: 18, marginBottom: 14 },
  shareBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.primary, paddingVertical: 12, paddingHorizontal: 22, borderRadius: radius.md },
  shareBtnText: { color: "#fff", fontWeight: "800" },
});
