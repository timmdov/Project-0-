import React, { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, ScrollView, Alert, ActivityIndicator,
  KeyboardAvoidingView, Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../src/theme";
import { api } from "../src/api";

const SUGGESTED_TAGS = [
  "mətbəx", "qarderob", "ofis mebeli", "banyo", "uşaq otağı",
  "TV stendi", "fasad", "yataq dəsti", "blum", "masif ağac",
];

export default function EasyApplyTemplate() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rate, setRate] = useState("");
  const [days, setDays] = useState("");
  const [msg, setMsg] = useState("");
  const [tags, setTags] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const tpl = await api<any>("/me/quote-template");
        if (tpl?.rate_per_m2) setRate(String(tpl.rate_per_m2));
        if (tpl?.default_timeline_days) setDays(String(tpl.default_timeline_days));
        if (tpl?.default_message) setMsg(tpl.default_message);
        if (tpl?.skill_tags) setTags(tpl.skill_tags);
      } catch {}
      setLoading(false);
    })();
  }, []);

  const toggleTag = (t: string) => {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const save = async () => {
    setSaving(true);
    try {
      await api("/me/quote-template", {
        method: "PUT",
        body: {
          rate_per_m2: rate ? parseFloat(rate) : undefined,
          default_timeline_days: days ? parseInt(days) : undefined,
          default_message: msg.trim() || undefined,
          skill_tags: tags,
        },
      });
      Alert.alert("✅ Saxlandı", "Easy Apply şablonunuz aktivdir. İndi tender lövhəsində ⚡ düyməsi görünəcək.");
      router.back();
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.head}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={26} color={colors.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.title}>Easy Apply ⚡ Şablonu</Text>
        <View style={{ width: 26 }} />
      </View>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 100 }}>
            <View style={styles.banner}>
              <Ionicons name="flash" size={24} color="#D4AF37" />
              <Text style={styles.bannerText}>
                Şablon saxlandıqdan sonra istənilən açıq tenderə bir toxunuşla təklif göndərə biləcəksiniz.
              </Text>
            </View>

            <Text style={styles.label}>Standart qiymət (m² üzrə, AZN)</Text>
            <TextInput
              testID="rate-input"
              value={rate}
              onChangeText={setRate}
              placeholder="Məs: 250"
              placeholderTextColor={colors.textLight}
              keyboardType="numeric"
              style={styles.input}
            />
            <Text style={styles.hint}>Layihə büdcəsi yoxdursa, bu tarif 10m² ilə vurularaq başlanğıc qiymət təklif olunur.</Text>

            <Text style={styles.label}>Standart icra müddəti (gün)</Text>
            <TextInput
              testID="days-input"
              value={days}
              onChangeText={setDays}
              placeholder="Məs: 14"
              placeholderTextColor={colors.textLight}
              keyboardType="numeric"
              style={styles.input}
            />

            <Text style={styles.label}>Avtomatik mesaj</Text>
            <TextInput
              testID="msg-input"
              value={msg}
              onChangeText={setMsg}
              placeholder="Məs: 12 illik təcrübə · Blum aksesuarları ilə işləyirəm · 3 il zəmanət"
              placeholderTextColor={colors.textLight}
              multiline
              style={[styles.input, { minHeight: 90, textAlignVertical: "top" }]}
            />

            <Text style={styles.label}>Bacarıq tagları (Smart Match üçün)</Text>
            <View style={styles.tagsWrap}>
              {SUGGESTED_TAGS.map((t) => {
                const active = tags.includes(t);
                return (
                  <TouchableOpacity
                    key={t}
                    testID={`tag-${t}`}
                    onPress={() => toggleTag(t)}
                    style={[styles.tag, active && styles.tagActive]}
                  >
                    <Text style={[styles.tagText, active && styles.tagTextActive]}>{t}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity testID="save-template" style={styles.saveBtn} onPress={save} disabled={saving}>
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="save" size={20} color="#fff" />
                  <Text style={styles.saveBtnText}>Şablonu saxla</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  title: { fontSize: 17, fontWeight: "800", color: colors.primaryDark },
  banner: {
    flexDirection: "row", gap: 10, alignItems: "center",
    backgroundColor: "#FEF3C7",
    borderLeftWidth: 4, borderLeftColor: "#D4AF37",
    padding: 12, borderRadius: radius.md, marginBottom: spacing.lg,
  },
  bannerText: { flex: 1, color: "#92400E", fontSize: 12, fontWeight: "600", lineHeight: 17 },
  label: { fontSize: 12, fontWeight: "700", color: colors.textMuted, marginTop: 16, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.4 },
  hint: { fontSize: 11, color: colors.textLight, marginTop: 4 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 14, color: colors.text, backgroundColor: "#fff" },
  tagsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  tag: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.full, backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border },
  tagActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tagText: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  tagTextActive: { color: "#fff" },
  saveBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.primary, paddingVertical: 15, borderRadius: radius.md, marginTop: spacing.xl },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
