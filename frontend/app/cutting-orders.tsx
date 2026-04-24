import React, { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, Alert, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../src/theme";
import { api } from "../src/api";
import { useAuth } from "../src/AuthContext";

const STATUS: Record<string, { label: string; color: string; next?: string }> = {
  pending: { label: "Alındı", color: colors.warning, next: "at_sex" },
  at_sex: { label: "Sexdə", color: "#3B82F6", next: "ready" },
  ready: { label: "Hazırdır", color: "#8B5CF6", next: "delivered" },
  delivered: { label: "Çatdırıldı", color: colors.success },
};

export default function CuttingOrders() {
  const router = useRouter();
  const { user } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api<any[]>("/cutting-orders");
      setList(d);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const advance = async (id: string, cur: string) => {
    const next = STATUS[cur]?.next;
    if (!next) return;
    try {
      await api(`/cutting-orders/${id}/status?status=${next}`, { method: "PATCH" });
      load();
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    }
  };

  const isSex = user?.role === "sex";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.title}>Kəsim sifarişləri</Text>
        {!isSex ? (
          <TouchableOpacity testID="new-cut" onPress={() => router.push("/cutting-new")}>
            <Ionicons name="add-circle" size={28} color={colors.primary} />
          </TouchableOpacity>
        ) : <View style={{ width: 24 }} />}
      </View>

      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={list}
          keyExtractor={(i) => i.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          contentContainerStyle={{ padding: spacing.md, gap: 10, paddingBottom: 40 }}
          ListEmptyComponent={<Text style={{ color: colors.textMuted, textAlign: "center", padding: 40 }}>Sifariş yoxdur</Text>}
          renderItem={({ item }) => {
            const st = STATUS[item.status];
            return (
              <View style={styles.card} testID={`co-${item.id}`}>
                <View style={styles.row}>
                  <Text style={styles.orderId}>#{item.id.slice(0, 8).toUpperCase()}</Text>
                  <View style={[styles.badge, { borderColor: st.color, backgroundColor: st.color + "22" }]}>
                    <Text style={[styles.badgeText, { color: st.color }]}>{st.label}</Text>
                  </View>
                </View>
                <Text style={styles.line}>{isSex ? `Usta: ${item.master_name}` : `Sex: ${item.sex_name}`}</Text>
                <Text style={styles.line}>Material: {item.material}</Text>
                <Text style={styles.line}>Parçalar: {item.pieces.length} · Kəsim {item.total_cutting_m}m · Kənar {item.total_edge_banding_m}m · {item.total_holes} deşik</Text>
                <View style={styles.totalRow}>
                  <Text style={styles.totalVal}>{AZN(item.total)}</Text>
                  {isSex && st.next && (
                    <TouchableOpacity testID={`adv-${item.id}`} style={styles.advXL} onPress={() => advance(item.id, item.status)}>
                      <Ionicons name="arrow-forward" size={22} color="#fff" />
                      <Text style={styles.advXLText}>{STATUS[st.next].label.toUpperCase()}</Text>
                    </TouchableOpacity>
                  )}
                  {!isSex && item.status === "ready" && (
                    <TouchableOpacity testID={`pickup-${item.id}`} style={styles.advBtn} onPress={() => advance(item.id, item.status)}>
                      <Text style={styles.advBtnText}>Qəbul etdim</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  title: { fontSize: 18, fontWeight: "800", color: colors.primaryDark },
  card: { backgroundColor: "#fff", borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  orderId: { fontWeight: "800", color: colors.primaryDark },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, borderWidth: 1 },
  badgeText: { fontSize: 11, fontWeight: "800" },
  line: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  totalVal: { fontSize: 20, fontWeight: "800", color: colors.primary },
  advBtn: { backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.sm },
  advBtnText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  advXL: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 14, borderRadius: radius.md },
  advXLText: { color: "#fff", fontWeight: "900", fontSize: 14, letterSpacing: 0.5 },
});
