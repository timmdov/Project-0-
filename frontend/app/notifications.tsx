import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../src/theme";
import { api } from "../src/api";

type Note = { id: string; kind: string; icon: any; title: string; body: string; ago: string; color: string };

export default function Notifications() {
  const router = useRouter();
  const [items, setItems] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const r = await api<{ items: Note[]; unread: number }>("/notifications");
      setItems(r.items);
    } finally { setLoading(false); setRefreshing(false); }
  };
  useEffect(() => { load(); }, []);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.head}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.primaryDark} /></TouchableOpacity>
        <Text style={styles.title}>Bildirişlər</Text>
        <View style={{ width: 26 }} />
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={items}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.md, gap: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <View style={[styles.icon, { backgroundColor: item.color + "22" }]}>
                <Ionicons name={item.icon} size={22} color={item.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rTitle}>{item.title}</Text>
                <Text style={styles.rBody}>{item.body}</Text>
                <Text style={styles.rAgo}>{item.ago}</Text>
              </View>
            </View>
          )}
          ListEmptyComponent={<Text style={{ color: colors.textMuted, textAlign: "center", padding: 40 }}>Bildiriş yoxdur</Text>}
        />
      )}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  title: { fontSize: 17, fontWeight: "800", color: colors.primaryDark },
  row: { flexDirection: "row", gap: 12, padding: 12, backgroundColor: "#fff", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rTitle: { fontWeight: "800", color: colors.primaryDark, fontSize: 14 },
  rBody: { color: colors.textMuted, fontSize: 12, marginTop: 3, lineHeight: 17 },
  rAgo: { color: colors.textLight, fontSize: 10, marginTop: 6, fontWeight: "600" },
});
