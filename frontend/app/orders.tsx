import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../src/theme";
import { api } from "../src/api";
import { useAuth } from "../src/AuthContext";

const STATUS_LABELS: Record<string, string> = {
  pending: "Gözləyir",
  confirmed: "Təsdiqləndi",
  shipped: "Göndərildi",
  delivered: "Çatdırıldı",
  cancelled: "Ləğv edildi",
};
const STATUS_COLORS: Record<string, string> = {
  pending: colors.warning,
  confirmed: "#3B82F6",
  shipped: "#8B5CF6",
  delivered: colors.success,
  cancelled: colors.error,
};
const NEXT_STATUS: Record<string, string | undefined> = {
  pending: "confirmed",
  confirmed: "shipped",
  shipped: "delivered",
};

export default function Orders() {
  const router = useRouter();
  const { user } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api<any[]>("/orders");
      setOrders(res);
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const advance = async (id: string, current: string) => {
    const next = NEXT_STATUS[current];
    if (!next) return;
    try {
      await api(`/orders/${id}/status?status=${next}`, { method: "PATCH" });
      load();
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.title}>{user?.role === "vendor" ? "Gələn sifarişlər" : "Sifarişlərim"}</Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(i) => i.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          contentContainerStyle={{ padding: spacing.md, gap: 12, paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={{ alignItems: "center", padding: 40 }}>
              <Ionicons name="receipt-outline" size={64} color={colors.textLight} />
              <Text style={{ color: colors.textMuted, marginTop: 12 }}>Sifariş yoxdur</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card} testID={`order-${item.id}`}>
              <View style={styles.cardHeader}>
                <View>
                  <Text style={styles.orderId}>#{item.id.slice(0, 8).toUpperCase()}</Text>
                  <Text style={styles.orderDate}>
                    {new Date(item.created_at).toLocaleDateString("az-AZ", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[item.status] + "22", borderColor: STATUS_COLORS[item.status] }]}>
                  <Text style={[styles.statusText, { color: STATUS_COLORS[item.status] }]}>
                    {STATUS_LABELS[item.status]}
                  </Text>
                </View>
              </View>

              <View style={styles.cardRow}>
                <Ionicons name="storefront-outline" size={14} color={colors.textMuted} />
                <Text style={styles.cardRowText}>{item.vendor_name}</Text>
              </View>
              {user?.role === "vendor" && (
                <View style={styles.cardRow}>
                  <Ionicons name="person-outline" size={14} color={colors.textMuted} />
                  <Text style={styles.cardRowText}>{item.customer_name}</Text>
                </View>
              )}
              <View style={styles.cardRow}>
                <Ionicons name="cube-outline" size={14} color={colors.textMuted} />
                <Text style={styles.cardRowText}>{item.items.length} məhsul</Text>
              </View>
              <View style={styles.cardRow}>
                <Ionicons name="location-outline" size={14} color={colors.textMuted} />
                <Text style={styles.cardRowText} numberOfLines={1}>
                  {item.shipping_city}, {item.shipping_address}
                </Text>
              </View>

              <View style={styles.items}>
                {item.items.slice(0, 3).map((it: any) => (
                  <Text key={it.product_id} style={styles.itemTxt} numberOfLines={1}>
                    • {it.product_name} × {it.quantity} — {AZN(it.subtotal)}
                  </Text>
                ))}
              </View>

              <View style={styles.cardFooter}>
                <Text style={styles.total}>{AZN(item.total)}</Text>
                {user?.role === "vendor" && NEXT_STATUS[item.status] && (
                  <TouchableOpacity
                    testID={`advance-${item.id}`}
                    style={styles.advBtn}
                    onPress={() => advance(item.id, item.status)}
                  >
                    <Text style={styles.advBtnText}>
                      → {STATUS_LABELS[NEXT_STATUS[item.status]!]}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
  },
  title: { fontSize: 18, fontWeight: "800", color: colors.primaryDark },
  card: {
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  orderId: { fontWeight: "800", color: colors.primaryDark, fontSize: 13 },
  orderDate: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  statusText: { fontSize: 11, fontWeight: "800" },
  cardRow: { flexDirection: "row", gap: 6, alignItems: "center", marginTop: 6 },
  cardRowText: { color: colors.textMuted, fontSize: 12, flex: 1 },
  items: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: "#F1F5F9" },
  itemTxt: { color: colors.text, fontSize: 12, paddingVertical: 1 },
  cardFooter: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  total: { fontSize: 18, fontWeight: "800", color: colors.primary },
  advBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  advBtnText: { color: "#fff", fontWeight: "700", fontSize: 12 },
});
