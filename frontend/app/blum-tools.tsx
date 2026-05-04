import React, { useEffect, useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Image, ActivityIndicator, Modal, ScrollView, Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing } from "../src/theme";
import { api } from "../src/api";
import * as WebBrowser from "expo-web-browser";

type Template = {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  thumb: string;
  specs: Record<string, any>;
  steps: string[];
  video_url: string;
  hardware_brand: string;
};

const CATS = ["Hamısı", "Menteşə", "Çəkməcə", "Lift sistemi", "Avtomatlaşdırma", "Mexaniki"];

export default function BlumTools() {
  const router = useRouter();
  const [list, setList] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [cat, setCat] = useState("Hamısı");
  const [sel, setSel] = useState<Template | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const data = await api<Template[]>("/blum/templates");
        setList(data);
      } catch (e: any) {
        Alert.alert("Xəta", e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = cat === "Hamısı" ? list : list.filter((t) => t.category === cat);

  const openVideo = async (url: string) => {
    try { await WebBrowser.openBrowserAsync(url); } catch {}
  };

  const orderHardware = () => {
    setSel(null);
    router.push("/(tabs)/catalog?brand=Blum");
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.head}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={26} color={colors.primaryDark} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Blum Master Tools</Text>
          <Text style={styles.sub}>Texniki şablon kitabxanası</Text>
        </View>
        <View style={styles.brandPill}>
          <Text style={styles.brandPillText}>Blum®</Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cats} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: 8 }}>
        {CATS.map((c) => (
          <TouchableOpacity
            key={c}
            testID={`cat-${c}`}
            onPress={() => setCat(c)}
            style={[styles.chip, cat === c && styles.chipActive]}
          >
            <Text style={[styles.chipText, cat === c && styles.chipTextActive]}>{c}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.md, gap: 12, paddingBottom: 40 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`tpl-${item.id}`}
              style={styles.card}
              onPress={() => setSel(item)}
              activeOpacity={0.85}
            >
              <Image source={{ uri: item.thumb }} style={styles.thumb} />
              <View style={{ flex: 1, padding: 12 }}>
                <View style={styles.catBadge}><Text style={styles.catBadgeText}>{item.category}</Text></View>
                <Text style={styles.cardTitle}>{item.title}</Text>
                <Text style={styles.cardSub} numberOfLines={2}>{item.subtitle}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 }}>
                  <Ionicons name="play-circle" size={16} color={colors.primary} />
                  <Text style={styles.specMini}>Quraşdırma videosu</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color={colors.silverLight} style={{ marginRight: 8 }} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={<Text style={{ color: colors.textMuted, textAlign: "center", padding: 40 }}>Şablon yoxdur</Text>}
        />
      )}

      <Modal visible={!!sel} animationType="slide" onRequestClose={() => setSel(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={styles.head}>
            <TouchableOpacity onPress={() => setSel(null)}><Ionicons name="close" size={26} color={colors.primaryDark} /></TouchableOpacity>
            <Text style={[styles.title, { flex: 1, marginLeft: 8 }]} numberOfLines={1}>{sel?.title}</Text>
          </View>
          <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 100 }}>
            {sel && (
              <>
                <Image source={{ uri: sel.thumb }} style={styles.heroImg} />
                <View style={styles.catBadge}><Text style={styles.catBadgeText}>{sel.category}</Text></View>
                <Text style={styles.detailTitle}>{sel.title}</Text>
                <Text style={styles.detailSub}>{sel.subtitle}</Text>

                <Text style={styles.sectionH}>Texniki Spesifikasiya</Text>
                <View style={styles.specBox}>
                  {Object.entries(sel.specs).map(([k, v]) => (
                    <View key={k} style={styles.specRow}>
                      <Text style={styles.specKey}>{k.replace(/_/g, " ")}</Text>
                      <Text style={styles.specVal}>{String(v)}</Text>
                    </View>
                  ))}
                </View>

                <Text style={styles.sectionH}>Quraşdırma addımları</Text>
                {sel.steps.map((s, i) => (
                  <View key={i} style={styles.stepRow}>
                    <View style={styles.stepNum}><Text style={styles.stepNumText}>{i + 1}</Text></View>
                    <Text style={styles.stepText}>{s}</Text>
                  </View>
                ))}

                <TouchableOpacity testID="watch-video" style={styles.videoBtn} onPress={() => openVideo(sel.video_url)}>
                  <Ionicons name="play-circle" size={20} color="#fff" />
                  <Text style={styles.videoBtnText}>Quraşdırma videosuna bax</Text>
                </TouchableOpacity>

                <TouchableOpacity testID="order-blum" style={styles.orderBtn} onPress={orderHardware}>
                  <Ionicons name="cart" size={20} color={colors.primaryDark} />
                  <Text style={styles.orderBtnText}>{sel.hardware_brand} aksesuarlarını sifariş et →</Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", alignItems: "center", padding: spacing.md, gap: 10 },
  title: { fontSize: 18, fontWeight: "800", color: colors.primaryDark },
  sub: { color: colors.textMuted, fontSize: 11, marginTop: 1 },
  brandPill: { backgroundColor: "#FFC107", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full },
  brandPillText: { color: "#000", fontWeight: "900", fontSize: 12 },
  cats: { maxHeight: 44, marginBottom: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: "#fff", borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textMuted, fontWeight: "700", fontSize: 12 },
  chipTextActive: { color: "#fff" },
  card: { flexDirection: "row", backgroundColor: "#fff", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: "hidden", alignItems: "center" },
  thumb: { width: 100, height: 100, backgroundColor: colors.silverLight },
  catBadge: { alignSelf: "flex-start", backgroundColor: "#FEF3C7", paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, marginBottom: 4 },
  catBadgeText: { color: "#92400E", fontSize: 10, fontWeight: "700" },
  cardTitle: { color: colors.primaryDark, fontWeight: "800", fontSize: 14 },
  cardSub: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
  specMini: { color: colors.primary, fontSize: 12, fontWeight: "700" },

  heroImg: { width: "100%", height: 220, borderRadius: radius.lg, backgroundColor: colors.silverLight, marginBottom: 12 },
  detailTitle: { fontSize: 22, fontWeight: "900", color: colors.primaryDark, marginTop: 6 },
  detailSub: { color: colors.textMuted, fontSize: 14, marginTop: 4 },
  sectionH: { fontSize: 14, fontWeight: "800", color: colors.primaryDark, marginTop: 22, marginBottom: 8 },
  specBox: { backgroundColor: "#fff", borderRadius: radius.md, padding: 12, borderWidth: 1, borderColor: colors.border },
  specRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.silverLight },
  specKey: { color: colors.textMuted, fontSize: 13, textTransform: "capitalize" },
  specVal: { color: colors.primaryDark, fontWeight: "700", fontSize: 13 },
  stepRow: { flexDirection: "row", gap: 12, marginBottom: 12, alignItems: "flex-start" },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  stepNumText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  stepText: { flex: 1, color: colors.text, fontSize: 13, lineHeight: 19 },
  videoBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: colors.primary, paddingVertical: 14, borderRadius: radius.md, marginTop: spacing.lg },
  videoBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
  orderBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#FFC107", paddingVertical: 14, borderRadius: radius.md, marginTop: 10 },
  orderBtnText: { color: colors.primaryDark, fontWeight: "900", fontSize: 15 },
});
