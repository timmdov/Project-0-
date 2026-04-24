import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../../src/theme";
import { api } from "../../src/api";
import { useAuth } from "../../src/AuthContext";

export default function ProjectDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [p, setP] = useState<any>(null);
  const [proposals, setProposals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [proj, props] = await Promise.all([
        api(`/projects/${id}`),
        api<any[]>(`/projects/${id}/proposals`),
      ]);
      setP(proj); setProposals(props);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [id]);

  const accept = async (propId: string) => {
    try {
      await api(`/projects/${id}/proposals/${propId}/accept`, { method: "POST" });
      Alert.alert("Qəbul edildi!", "Layihə üzərində işləmək üçün usta ilə əlaqə saxlayın");
      load();
    } catch (e: any) { Alert.alert("Xəta", e.message); }
  };

  if (loading) return <SafeAreaView style={styles.safe}><ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /></SafeAreaView>;
  if (!p) return null;

  const isOwner = user?.id === p.customer_id;
  const cheapest = proposals.filter((x) => x.status !== "rejected").sort((a, b) => a.price - b.price)[0];

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>{p.title}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 40 }}>
        <View style={styles.card}>
          <Text style={styles.h2}>{p.title}</Text>
          <Text style={styles.desc}>{p.description}</Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            {p.budget ? <View style={styles.tag}><Text style={styles.tagT}>Büdcə: {AZN(p.budget)}</Text></View> : null}
            {p.preferred_city ? <View style={styles.tag}><Text style={styles.tagT}>📍 {p.preferred_city}</Text></View> : null}
            <View style={[styles.tag, { backgroundColor: p.status === "open" ? colors.success + "22" : colors.textLight + "22" }]}>
              <Text style={styles.tagT}>{p.status === "open" ? "Açıq" : p.status === "accepted" ? "Qəbul edilib" : p.status}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sTitle}>Təkliflər ({proposals.length})</Text>
        {proposals.length === 0 && <Text style={{ color: colors.textMuted, textAlign: "center", padding: 20 }}>Hələ təklif yoxdur</Text>}
        {proposals.map((pr) => (
          <View key={pr.id} style={[styles.propCard, cheapest?.id === pr.id && { borderColor: colors.gold }]} testID={`prop-${pr.id}`}>
            {cheapest?.id === pr.id && proposals.length > 1 && (
              <View style={styles.cheapestBadge}><Text style={styles.cheapestText}>⭐ Ən sərfəli</Text></View>
            )}
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.propName}>{pr.designer_name}</Text>
                <Text style={styles.propRole}>{pr.designer_role === "designer" ? "Dizayner" : pr.designer_role === "master" ? "Usta" : "Fabrik"}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.propPrice}>{AZN(pr.price)}</Text>
                <Text style={styles.propDays}>{pr.timeline_days} gün</Text>
              </View>
            </View>
            <Text style={styles.propMsg}>{pr.message}</Text>
            {pr.status === "accepted" && <View style={styles.acceptedChip}><Text style={styles.acceptedText}>✓ Qəbul edildi</Text></View>}
            {pr.status === "rejected" && <View style={styles.rejectedChip}><Text style={styles.rejectedText}>Rədd</Text></View>}
            {isOwner && p.status === "open" && pr.status === "pending" && (
              <TouchableOpacity testID={`accept-${pr.id}`} style={styles.acceptBtn} onPress={() => accept(pr.id)}>
                <Text style={styles.acceptBtnText}>Bu təklifi qəbul et</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  title: { fontSize: 18, fontWeight: "800", color: colors.primaryDark, flex: 1, textAlign: "center" },
  card: { backgroundColor: "#fff", borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border },
  h2: { fontSize: 20, fontWeight: "800", color: colors.primaryDark },
  desc: { color: colors.text, marginTop: 8, lineHeight: 20 },
  tag: { backgroundColor: "#F1F5F9", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  tagT: { fontSize: 11, color: colors.primary, fontWeight: "700" },
  sTitle: { fontSize: 14, fontWeight: "800", color: colors.primaryDark, marginTop: 20, marginBottom: 8 },
  propCard: { backgroundColor: "#fff", borderRadius: radius.md, padding: 14, borderWidth: 1.5, borderColor: colors.border, marginBottom: 10, position: "relative" },
  cheapestBadge: { position: "absolute", top: -8, left: 12, backgroundColor: colors.gold, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full },
  cheapestText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  propName: { fontWeight: "800", color: colors.primaryDark, fontSize: 14 },
  propRole: { color: colors.textMuted, fontSize: 11 },
  propPrice: { fontWeight: "800", color: colors.primary, fontSize: 18 },
  propDays: { color: colors.textMuted, fontSize: 11 },
  propMsg: { color: colors.text, fontSize: 13, marginTop: 10, lineHeight: 18 },
  acceptBtn: { marginTop: 10, backgroundColor: colors.primary, paddingVertical: 10, borderRadius: radius.sm, alignItems: "center" },
  acceptBtnText: { color: "#fff", fontWeight: "800" },
  acceptedChip: { marginTop: 10, backgroundColor: colors.success + "22", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, alignSelf: "flex-start" },
  acceptedText: { color: colors.success, fontWeight: "800", fontSize: 11 },
  rejectedChip: { marginTop: 10, backgroundColor: colors.textLight + "22", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, alignSelf: "flex-start" },
  rejectedText: { color: colors.textMuted, fontWeight: "700", fontSize: 11 },
});
