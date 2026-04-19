import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../src/theme";
import { api } from "../src/api";
import { useAuth } from "../src/AuthContext";

const STATUS_LABELS: Record<string, string> = {
  pending: "Gözləyir",
  accepted: "Qəbul edildi",
  rejected: "Rədd edildi",
  completed: "Tamamlandı",
};

export default function Quotes() {
  const router = useRouter();
  const { user } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const q = await api<any[]>("/quotes");
      setList(q);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.title}>
          {user?.role === "master" ? "Gələn sorğular" : "Sitat istəklərim"}
        </Text>
        <View style={{ width: 24 }} />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={list}
          keyExtractor={(i) => i.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          contentContainerStyle={{ padding: spacing.md, gap: 10, paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={{ alignItems: "center", padding: 40 }}>
              <Ionicons name="chatbubbles-outline" size={64} color={colors.textLight} />
              <Text style={{ color: colors.textMuted, marginTop: 12 }}>Sorğu yoxdur</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.card} testID={`quote-${item.id}`}>
              <View style={styles.cardHead}>
                <Text style={styles.qTitle} numberOfLines={1}>{item.title}</Text>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusText}>{STATUS_LABELS[item.status] || item.status}</Text>
                </View>
              </View>
              <View style={styles.meta}>
                <Ionicons name={user?.role === "master" ? "person-outline" : "hammer-outline"} size={13} color={colors.textMuted} />
                <Text style={styles.metaText}>
                  {user?.role === "master" ? item.customer_name : item.master_name}
                </Text>
              </View>
              <Text style={styles.desc} numberOfLines={3}>{item.description}</Text>
              {item.budget ? (
                <Text style={styles.budget}>Büdcə: {AZN(item.budget)}</Text>
              ) : null}
              <Text style={styles.date}>
                {new Date(item.created_at).toLocaleDateString("az-AZ")}
              </Text>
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
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  qTitle: { flex: 1, fontWeight: "800", color: colors.primaryDark, fontSize: 15 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    backgroundColor: colors.warning + "22",
    borderWidth: 1,
    borderColor: colors.warning,
  },
  statusText: { fontSize: 11, fontWeight: "800", color: colors.warning },
  meta: { flexDirection: "row", gap: 5, alignItems: "center", marginTop: 6 },
  metaText: { color: colors.textMuted, fontSize: 12 },
  desc: { color: colors.text, marginTop: 8, fontSize: 13, lineHeight: 18 },
  budget: { marginTop: 8, color: colors.primary, fontWeight: "800" },
  date: { color: colors.textLight, fontSize: 11, marginTop: 6 },
});
