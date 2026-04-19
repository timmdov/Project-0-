import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../../src/theme";
import { api } from "../../src/api";

type Master = {
  id: string; name: string; city?: string; avatar?: string;
  rating?: number; reviews_count?: number; specialties?: string[];
  verified?: boolean; bio?: string;
};

export default function Masters() {
  const router = useRouter();
  const [masters, setMasters] = useState<Master[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api<Master[]>("/masters", { params: { search } });
      setMasters(list);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Ustalar</Text>
        <Text style={styles.sub}>Peşəkar mebel ustalarını tap və sitat istə</Text>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            testID="masters-search"
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={load}
            placeholder="Ad, ixtisas axtar..."
            placeholderTextColor={colors.textLight}
            style={styles.searchInput}
            returnKeyType="search"
          />
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={masters}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.md, gap: 12, paddingBottom: 40 }}
          ListEmptyComponent={<Text style={{ color: colors.textMuted, textAlign: "center", padding: 40 }}>Usta tapılmadı</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`master-row-${item.id}`}
              style={styles.card}
              onPress={() => router.push(`/master/${item.id}`)}
            >
              {item.avatar ? <Image source={{ uri: item.avatar }} style={styles.avatar} /> : <View style={styles.avatar} />}
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
                  {item.verified ? <Ionicons name="checkmark-circle" size={16} color={colors.success} /> : null}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 }}>
                  <Ionicons name="star" size={13} color={colors.gold} />
                  <Text style={styles.rate}>
                    {(item.rating ?? 0).toFixed(1)} · {item.reviews_count ?? 0} rəy
                  </Text>
                  <Text style={styles.city}>· {item.city}</Text>
                </View>
                {item.specialties && item.specialties.length > 0 && (
                  <View style={styles.tagsRow}>
                    {item.specialties.slice(0, 3).map((s) => (
                      <View key={s} style={styles.tag}>
                        <Text style={styles.tagText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                )}
                <TouchableOpacity
                  testID={`quote-${item.id}`}
                  style={styles.quoteBtn}
                  onPress={() => router.push(`/master/${item.id}`)}
                >
                  <Text style={styles.quoteBtnText}>Sitat istə →</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.md, paddingTop: spacing.md },
  title: { fontSize: 26, fontWeight: "800", color: colors.primaryDark },
  sub: { color: colors.textMuted, marginTop: 4, marginBottom: 12 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 46,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text },
  card: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: { width: 76, height: 96, borderRadius: radius.md, backgroundColor: colors.border },
  name: { fontWeight: "800", color: colors.primaryDark, fontSize: 15, flex: 1 },
  rate: { fontSize: 12, color: colors.text, fontWeight: "600" },
  city: { fontSize: 12, color: colors.textMuted },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 6 },
  tag: { backgroundColor: "#F1F5F9", paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full },
  tagText: { fontSize: 10, color: colors.textMuted, fontWeight: "700" },
  quoteBtn: {
    marginTop: 8,
    alignSelf: "flex-start",
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  quoteBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
});
