import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../src/theme";
import { api } from "../src/api";

type FAQ = { id: string; category: string; q: string; a: string };

export default function HelpCenter() {
  const router = useRouter();
  const [items, setItems] = useState<FAQ[]>([]);
  const [cats, setCats] = useState<string[]>([]);
  const [cat, setCat] = useState<string>("Hamısı");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (cat !== "Hamısı") params.category = cat;
      if (q) params.q = q;
      const r = await api<{ categories: string[]; items: FAQ[] }>("/help/faq", { params });
      setItems(r.items);
      if (cats.length === 0) setCats(["Hamısı", ...r.categories]);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [cat, q]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.head}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.primaryDark} /></TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Mobilio Bələdçisi</Text>
          <Text style={styles.sub}>Yardım Mərkəzi · 24/7</Text>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          testID="help-search"
          style={styles.searchInput}
          placeholder="Sual axtarın..."
          placeholderTextColor={colors.textLight}
          value={q}
          onChangeText={setQ}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 44 }} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: 8 }}>
        {cats.map((c) => (
          <TouchableOpacity key={c} onPress={() => setCat(c)} style={[styles.chip, cat === c && styles.chipActive]}>
            <Text style={[styles.chipText, cat === c && styles.chipTextActive]}>{c}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} /> : (
        <ScrollView contentContainerStyle={{ padding: spacing.md, gap: 8, paddingBottom: 60 }}>
          {items.map((f) => {
            const isOpen = open === f.id;
            return (
              <TouchableOpacity
                key={f.id}
                testID={`faq-${f.id}`}
                style={styles.card}
                activeOpacity={0.85}
                onPress={() => setOpen(isOpen ? null : f.id)}
              >
                <View style={styles.qRow}>
                  <View style={styles.catBadge}><Text style={styles.catBadgeText}>{f.category}</Text></View>
                  <Text style={styles.q}>{f.q}</Text>
                  <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.silverLight} />
                </View>
                {isOpen && <Text style={styles.a}>{f.a}</Text>}
              </TouchableOpacity>
            );
          })}
          {items.length === 0 && <Text style={{ color: colors.textMuted, textAlign: "center", padding: 30 }}>Nəticə tapılmadı</Text>}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", alignItems: "center", padding: spacing.md, gap: 10 },
  title: { fontSize: 17, fontWeight: "800", color: colors.primaryDark },
  sub: { color: colors.textMuted, fontSize: 11 },
  searchWrap: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: spacing.md, padding: 12, backgroundColor: "#fff", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: 10 },
  searchInput: { flex: 1, color: colors.text, fontSize: 14 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, backgroundColor: "#fff", borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textMuted, fontWeight: "600", fontSize: 12 },
  chipTextActive: { color: "#fff" },
  card: { backgroundColor: "#fff", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: 14 },
  qRow: { flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" },
  catBadge: { backgroundColor: "#FEF3C7", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 },
  catBadgeText: { color: "#92400E", fontSize: 10, fontWeight: "700" },
  q: { flex: 1, color: colors.primaryDark, fontWeight: "700", fontSize: 13 },
  a: { color: colors.textMuted, fontSize: 13, marginTop: 10, lineHeight: 19 },
});
