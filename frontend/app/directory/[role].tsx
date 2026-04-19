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
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../../src/theme";
import { api } from "../../src/api";
import { ROLE_META, SERVICE_LABELS, CAPACITY_LABELS, SUPPLIER_TYPE_META } from "../../src/roles";

export default function Directory() {
  const { role } = useLocalSearchParams<{ role: string }>();
  const router = useRouter();
  const [list, setList] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const meta = ROLE_META[role || "master"] || ROLE_META.master;

  const load = useCallback(async () => {
    if (!role) return;
    setLoading(true);
    try {
      const data = await api<any[]>(`/directory/${role}`, { params: { search }, auth: false });
      setList(data);
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  }, [role, search]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={styles.title}>{meta.label}{role === "sex" || role === "factory" ? "" : "lar"}</Text>
        </View>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            testID="dir-search"
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={load}
            placeholder={`${meta.label} axtar...`}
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
          data={list}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.md, gap: 10, paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={{ alignItems: "center", padding: 40 }}>
              <Ionicons name={meta.icon as any} size={64} color={colors.textLight} />
              <Text style={{ color: colors.textMuted, marginTop: 12 }}>Nəticə yoxdur</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`dir-item-${item.id}`}
              style={styles.card}
              onPress={() => {
                if (role === "master" || role === "designer") router.push(`/master/${item.id}`);
              }}
            >
              {item.avatar || item.portfolio?.[0] ? (
                <Image source={{ uri: item.avatar || item.portfolio?.[0] }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, { alignItems: "center", justifyContent: "center" }]}>
                  <Ionicons name={meta.icon as any} size={28} color={colors.primary} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.vendor_name || item.name}
                  </Text>
                  {item.verified && <Ionicons name="checkmark-circle" size={16} color={colors.success} />}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
                  {item.rating ? (
                    <>
                      <Ionicons name="star" size={12} color={colors.gold} />
                      <Text style={styles.rate}>{item.rating.toFixed(1)} · {item.reviews_count} rəy</Text>
                    </>
                  ) : null}
                  <Text style={styles.city}>📍 {item.city}</Text>
                </View>

                {/* Role-specific meta */}
                {role === "sex" && (
                  <View style={styles.metaBox}>
                    {item.services?.map((s: string) => (
                      <View key={s} style={styles.tag}><Text style={styles.tagText}>{SERVICE_LABELS[s] || s}</Text></View>
                    ))}
                    {item.price_cutting_per_m && (
                      <Text style={styles.priceHint}>Kəsim {AZN(item.price_cutting_per_m)}/m</Text>
                    )}
                  </View>
                )}
                {role === "factory" && (
                  <View style={{ marginTop: 6 }}>
                    {item.capacity && (
                      <View style={styles.tag}><Text style={styles.tagText}>Həcm: {CAPACITY_LABELS[item.capacity] || item.capacity}</Text></View>
                    )}
                    {item.certifications?.length > 0 && (
                      <Text style={styles.priceHint}>Sertifikat: {item.certifications.join(", ")}</Text>
                    )}
                  </View>
                )}
                {role === "technician" && (
                  <View style={styles.metaBox}>
                    {item.machine_expertise?.map((m: string) => (
                      <View key={m} style={styles.tag}><Text style={styles.tagText}>{m}</Text></View>
                    ))}
                    {item.visit_fee && (
                      <Text style={styles.priceHint}>Gəliş haqqı: {AZN(item.visit_fee)}</Text>
                    )}
                  </View>
                )}
                {role === "supplier" && item.supplier_type && (
                  <View style={{ marginTop: 6 }}>
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>
                        {SUPPLIER_TYPE_META[item.supplier_type]?.label || item.supplier_type}
                      </Text>
                    </View>
                  </View>
                )}
                {role === "designer" && item.specialties?.length > 0 && (
                  <View style={styles.metaBox}>
                    {item.specialties.slice(0, 3).map((s: string) => (
                      <View key={s} style={styles.tag}><Text style={styles.tagText}>{s}</Text></View>
                    ))}
                  </View>
                )}
                {item.bio ? <Text style={styles.bio} numberOfLines={2}>{item.bio}</Text> : null}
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
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: spacing.md,
  },
  title: { fontSize: 18, fontWeight: "800", color: colors.primaryDark },
  searchWrap: { paddingHorizontal: spacing.md, paddingBottom: 8 },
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
  avatar: { width: 76, height: 90, borderRadius: radius.md, backgroundColor: "#F1F5F9" },
  name: { fontWeight: "800", color: colors.primaryDark, fontSize: 15, flex: 1 },
  rate: { fontSize: 12, color: colors.text, fontWeight: "600" },
  city: { fontSize: 12, color: colors.textMuted },
  metaBox: { flexDirection: "row", flexWrap: "wrap", gap: 5, marginTop: 6 },
  tag: { backgroundColor: "#F1F5F9", paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full },
  tagText: { fontSize: 10, color: colors.primary, fontWeight: "700" },
  priceHint: { fontSize: 11, color: colors.primary, fontWeight: "700", marginTop: 4 },
  bio: { fontSize: 12, color: colors.textMuted, marginTop: 6 },
});
