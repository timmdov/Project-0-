import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ImageBackground,
  TextInput,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, HERO_BG, AZN } from "../../src/theme";
import { api } from "../../src/api";
import LanguageSwitch from "../../src/LanguageSwitch";
import { useAuth } from "../../src/AuthContext";
import { useCart } from "../../src/CartContext";

type Product = {
  id: string; name: string; brand: string; category: string;
  unit_price: number; box_price?: number; image?: string;
  vendor_id: string; vendor_name: string; stock: number; pinned: boolean;
};

type Master = {
  id: string; name: string; city?: string; avatar?: string;
  rating?: number; reviews_count?: number; specialties?: string[]; verified?: boolean;
};

type RecProject = { id: string; title: string; description: string; budget?: number; preferred_city?: string; match_score: number };

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  const { add } = useCart();
  const [search, setSearch] = useState("");
  const [ikelProducts, setIkel] = useState<Product[]>([]);
  const [masters, setMasters] = useState<Master[]>([]);
  const [recommended, setRecommended] = useState<RecProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const isPro = user?.role === "master" || user?.role === "designer" || user?.role === "factory";

  const load = useCallback(async () => {
    try {
      const tasks: Promise<any>[] = [
        api<Product[]>("/products", { params: { brand: "İKEL MT", limit: 6 } }),
        api<Master[]>("/masters"),
      ];
      if (isPro) {
        tasks.push(api<RecProject[]>("/projects/recommended", { params: { limit: 6 } }).catch(() => []));
      }
      const [p, m, rec] = await Promise.all(tasks);
      setIkel(p);
      setMasters((m as Master[]).slice(0, 6));
      if (isPro) setRecommended((rec as RecProject[]) || []);
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isPro]);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const submitSearch = () => {
    router.push({ pathname: "/(tabs)/catalog", params: search ? { search } : {} });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Hero */}
        <ImageBackground source={{ uri: HERO_BG }} style={styles.hero} imageStyle={{ opacity: 0.7 }}>
          <View style={styles.heroOverlay} />
          <View style={styles.heroContent}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <Text style={styles.heroHi}>Salam, {user?.name?.split(" ")[0]}</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <LanguageSwitch inverse />
                <TouchableOpacity testID="bell-btn" onPress={() => router.push("/notifications")} style={styles.bellWrap}>
                  <Ionicons name="notifications-outline" size={20} color="#fff" />
                  <View style={styles.bellDot} />
                </TouchableOpacity>
              </View>
            </View>
            <Text style={styles.heroTitle}>Mobilio · Mebel sənayesi{"\n"}rəqəmsal hub</Text>
            <View style={styles.searchBox} testID="home-search-box">
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                testID="home-search-input"
                value={search}
                onChangeText={setSearch}
                onSubmitEditing={submitSearch}
                placeholder="Menteşə, dəstək, usta axtar..."
                placeholderTextColor={colors.textLight}
                style={styles.searchInput}
                returnKeyType="search"
              />
            </View>
          </View>
        </ImageBackground>

        {/* Quick actions */}
        <View style={styles.quickRow}>
          <TouchableOpacity
            testID="quick-hardware"
            style={styles.quickCard}
            onPress={() => router.push("/(tabs)/catalog")}
          >
            <Ionicons name="construct-outline" size={28} color={colors.primary} />
            <Text style={styles.quickLabel}>Mebel aksesuarları</Text>
            <Text style={styles.quickDesc}>Menteşə, dəstək, LED</Text>
          </TouchableOpacity>
          <TouchableOpacity
            testID="quick-masters"
            style={styles.quickCard}
            onPress={() => router.push("/(tabs)/masters")}
          >
            <Ionicons name="hammer-outline" size={28} color={colors.primary} />
            <Text style={styles.quickLabel}>Usta tut</Text>
            <Text style={styles.quickDesc}>Mətbəx, qarderob, ofis</Text>
          </TouchableOpacity>
        </View>

        {/* 🎯 Smart Match — recommended projects (Pro Panel only) */}
        {isPro && recommended.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={styles.smartBadge}>
                  <Ionicons name="sparkles" size={12} color="#fff" />
                  <Text style={styles.smartBadgeText}>SMART MATCH</Text>
                </View>
                <Text style={styles.sectionTitle}>Sizə uyğun layihələr</Text>
              </View>
              <TouchableOpacity onPress={() => router.push("/projects")}>
                <Text style={styles.seeAll}>Hamısı →</Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: 12 }}>
              {recommended.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  testID={`rec-${p.id}`}
                  style={styles.recCard}
                  onPress={() => router.push(`/project/${p.id}`)}
                >
                  <View style={styles.matchScore}>
                    <Text style={styles.matchScoreText}>{Math.min(99, 60 + p.match_score * 8)}% match</Text>
                  </View>
                  <Text style={styles.recTitle} numberOfLines={2}>{p.title}</Text>
                  <Text style={styles.recDesc} numberOfLines={2}>{p.description}</Text>
                  <View style={{ flexDirection: "row", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                    {p.budget ? <Text style={styles.recTag}>💰 {p.budget.toFixed(0)} ₼</Text> : null}
                    {p.preferred_city ? <Text style={styles.recTag}>📍 {p.preferred_city}</Text> : null}
                  </View>
                  <View style={styles.recApplyBtn}>
                    <Text style={styles.recApplyText}>⚡ Easy Apply →</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* 🛠️ Master Tools — unified Pro Panel toolbox */}
        {isPro && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Ionicons name="hammer" size={16} color={colors.primaryDark} />
                <Text style={styles.sectionTitle}>Master Tools</Text>
              </View>
              <Text style={{ color: colors.textLight, fontSize: 11 }}>Pro Panel</Text>
            </View>

            <View style={styles.toolsGrid}>
              <TouchableOpacity
                testID="tool-configurator"
                style={[styles.toolCard, { backgroundColor: "#7C3AED" }]}
                onPress={() => router.push("/configurator")}
                activeOpacity={0.85}
              >
                <View style={styles.toolIcon}>
                  <Ionicons name="cube-outline" size={26} color="#fff" />
                </View>
                <Text style={styles.toolTitle}>Configurator</Text>
                <Text style={styles.toolSub}>Kabinet → BOM + Cut-list</Text>
                <View style={styles.toolBadge}><Text style={styles.toolBadgeText}>NEW</Text></View>
              </TouchableOpacity>

              <TouchableOpacity
                testID="tool-blum"
                style={[styles.toolCard, { backgroundColor: "#FFC107" }]}
                onPress={() => router.push("/blum-tools")}
                activeOpacity={0.85}
              >
                <View style={[styles.toolIcon, { backgroundColor: "rgba(0,0,0,0.15)" }]}>
                  <Text style={{ color: "#000", fontWeight: "900", fontSize: 11 }}>Blum®</Text>
                </View>
                <Text style={[styles.toolTitle, { color: "#000" }]}>Blum Tools</Text>
                <Text style={[styles.toolSub, { color: "rgba(0,0,0,0.7)" }]}>Şablon kitabxanası</Text>
              </TouchableOpacity>

              <TouchableOpacity
                testID="tool-easy"
                style={[styles.toolCard, { backgroundColor: "#0EA5E9" }]}
                onPress={() => router.push("/easy-apply-template")}
                activeOpacity={0.85}
              >
                <View style={styles.toolIcon}>
                  <Ionicons name="flash" size={26} color="#fff" />
                </View>
                <Text style={styles.toolTitle}>Easy Apply</Text>
                <Text style={styles.toolSub}>Tender şablonu ⚡</Text>
              </TouchableOpacity>

              <TouchableOpacity
                testID="tool-cutting"
                style={[styles.toolCard, { backgroundColor: "#10B981" }]}
                onPress={() => router.push("/cutting-new")}
                activeOpacity={0.85}
              >
                <View style={styles.toolIcon}>
                  <Ionicons name="cut-outline" size={26} color="#fff" />
                </View>
                <Text style={styles.toolTitle}>Sex-ə kəsim</Text>
                <Text style={styles.toolSub}>CNC sifarişi</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Mebel Hub — new industrial roles */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Mobilio Hub</Text>
            <Text style={{ color: colors.textLight, fontSize: 11 }}>Bütün sənaye</Text>
          </View>
          <View style={styles.hubGrid}>
            <HubCard icon="construct-outline" label="Tender / Layihə" onPress={() => router.push("/projects")} testID="hub-tender" />
            <HubCard icon="cut-outline" label="Kəsim sifarişi" onPress={() => router.push("/cutting-orders")} testID="hub-cutting" />
            <HubCard icon="cut-outline" label="Sex / CNC" onPress={() => router.push("/directory/sex")} testID="hub-sex" />
            <HubCard icon="business-outline" label="Fabriklər" onPress={() => router.push("/directory/factory")} testID="hub-factory" />
            <HubCard icon="storefront-outline" label="Satıcılar" onPress={() => router.push("/directory/supplier")} testID="hub-supplier" />
            <HubCard icon="color-palette-outline" label="Dizaynerlər" onPress={() => router.push("/directory/designer")} testID="hub-designer" />
            <HubCard icon="build-outline" label="Texniklər" onPress={() => router.push("/directory/technician")} testID="hub-technician" />
            <HubCard icon="hammer-outline" label="Ustalar" onPress={() => router.push("/(tabs)/masters")} testID="hub-master" />
          </View>
        </View>

        {/* Master-Tech Configurator + Blum banners moved into "Master Tools" grid above */}

        {/* İKEL MT Pinned brand */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={styles.pinBadge}>
                <Ionicons name="star" size={12} color="#fff" />
                <Text style={styles.pinBadgeText}>ÖNƏ ÇIXAN</Text>
              </View>
              <Text style={styles.sectionTitle}>İKEL MT</Text>
            </View>
            <TouchableOpacity onPress={() => router.push({ pathname: "/(tabs)/catalog", params: { brand: "İKEL MT" } })}>
              <Text style={styles.seeAll}>Hamısı →</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: 12 }}>
              {ikelProducts.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  testID={`ikel-product-${p.id}`}
                  style={styles.prodCard}
                  onPress={() => router.push(`/product/${p.id}`)}
                >
                  {p.image ? <Image source={{ uri: p.image }} style={styles.prodImg} /> : <View style={styles.prodImg} />}
                  <Text style={styles.prodBrand}>{p.brand}</Text>
                  <Text style={styles.prodName} numberOfLines={2}>{p.name}</Text>
                  <Text style={styles.prodPrice}>{AZN(p.unit_price)}</Text>
                  <TouchableOpacity
                    testID={`add-cart-${p.id}`}
                    style={styles.addBtn}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      add({
                        product_id: p.id, name: p.name, brand: p.brand,
                        vendor_id: p.vendor_id, vendor_name: p.vendor_name,
                        image: p.image, unit_price: p.unit_price,
                      });
                    }}
                  >
                    <Ionicons name="add" size={16} color="#fff" />
                    <Text style={styles.addBtnText}>Səbətə at</Text>
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        {/* Top masters */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Top Ustalar</Text>
            <TouchableOpacity onPress={() => router.push("/(tabs)/masters")}>
              <Text style={styles.seeAll}>Hamısı →</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: 12 }}>
            {masters.map((m) => (
              <TouchableOpacity
                key={m.id}
                testID={`master-card-${m.id}`}
                style={styles.masterMiniCard}
                onPress={() => router.push(`/master/${m.id}`)}
              >
                {m.avatar ? <Image source={{ uri: m.avatar }} style={styles.masterAvatar} /> : <View style={styles.masterAvatar} />}
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 }}>
                  <Text style={styles.masterName} numberOfLines={1}>{m.name}</Text>
                  {m.verified ? <Ionicons name="checkmark-circle" size={14} color={colors.success} /> : null}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 3, marginTop: 2 }}>
                  <Ionicons name="star" size={12} color={colors.gold} />
                  <Text style={styles.masterRate}>{(m.rating ?? 0).toFixed(1)}</Text>
                  <Text style={styles.masterCity}>· {m.city}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </ScrollView>

      {/* AI Mebelist floating button */}
      <TouchableOpacity
        testID="ai-fab"
        style={styles.fab}
        onPress={() => router.push("/ai-chat")}
      >
        <Text style={styles.fabText}>M</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  hero: { height: 240, justifyContent: "flex-end" },
  heroOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(10,25,47,0.75)" },
  heroContent: { padding: spacing.lg, paddingBottom: spacing.xl },
  heroHi: { color: colors.silverLight, fontSize: 13, marginBottom: 4 },
  heroTitle: { color: "#fff", fontSize: 22, fontWeight: "800", lineHeight: 28 },
  bellWrap: { width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.25)" },
  bellDot: { position: "absolute", top: 7, right: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: "#EF4444", borderWidth: 1, borderColor: "#fff" },
  searchBox: {
    marginTop: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 48,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.text },
  quickRow: { flexDirection: "row", gap: 12, padding: spacing.md, marginTop: -20 },
  quickCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: spacing.md,
    shadowColor: "#0A192F",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  quickLabel: { fontWeight: "800", color: colors.primaryDark, marginTop: 8 },
  quickDesc: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  hubGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: spacing.md },
  hubCard: {
    width: "31%",
    backgroundColor: "#fff",
    borderRadius: radius.md,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  hubLabel: { fontSize: 11, fontWeight: "800", color: colors.primaryDark, marginTop: 6, textAlign: "center" },
  fab: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabText: { color: colors.primaryDark, fontWeight: "900", fontSize: 26 },
  section: { marginTop: spacing.lg },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: colors.primaryDark },
  seeAll: { color: colors.primary, fontWeight: "700", fontSize: 13 },
  pinBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.gold,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    gap: 3,
  },
  pinBadgeText: { color: "#fff", fontSize: 9, fontWeight: "800", letterSpacing: 0.5 },
  smartBadge: {
    flexDirection: "row", alignItems: "center", gap: 3,
    backgroundColor: "#7C3AED",
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: radius.full,
  },
  smartBadgeText: { color: "#fff", fontSize: 9, fontWeight: "800", letterSpacing: 0.5 },
  recCard: {
    width: 230,
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: 12,
    borderWidth: 1.5,
    borderColor: "#7C3AED33",
  },
  matchScore: {
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: radius.full,
    marginBottom: 6,
  },
  matchScoreText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  recTitle: { fontWeight: "800", color: colors.primaryDark, fontSize: 14 },
  recDesc: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  recTag: { fontSize: 10, color: colors.primaryDark, backgroundColor: "#F1F5F9", paddingHorizontal: 6, paddingVertical: 2, borderRadius: radius.sm },
  recApplyBtn: { marginTop: 10, backgroundColor: "#FFC107", paddingVertical: 8, borderRadius: radius.sm, alignItems: "center" },
  recApplyText: { color: colors.primaryDark, fontWeight: "900", fontSize: 12 },
  blumBanner: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#FFF8E1",
    borderLeftWidth: 4, borderLeftColor: "#FFC107",
    padding: 14, borderRadius: radius.lg,
  },
  blumLogo: { width: 52, height: 52, borderRadius: 8, backgroundColor: "#FFC107", alignItems: "center", justifyContent: "center" },
  blumLogoText: { color: "#000", fontWeight: "900", fontSize: 12 },
  blumTitle: { fontSize: 15, fontWeight: "800", color: colors.primaryDark },
  blumSub: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  configBanner: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#7C3AED",
    padding: 14, borderRadius: radius.lg,
  },
  configIcon: { width: 52, height: 52, borderRadius: 8, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  configTitle: { fontSize: 15, fontWeight: "800", color: "#fff" },
  configSub: { fontSize: 11, color: "rgba(255,255,255,0.85)", marginTop: 2 },
  toolsGrid: {
    flexDirection: "row", flexWrap: "wrap", gap: 10,
    paddingHorizontal: spacing.md,
  },
  toolCard: {
    width: "48%",
    minHeight: 130,
    borderRadius: radius.lg,
    padding: 14,
    justifyContent: "space-between",
    position: "relative",
  },
  toolIcon: {
    width: 44, height: 44, borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center", justifyContent: "center",
  },
  toolTitle: { color: "#fff", fontWeight: "900", fontSize: 15, marginTop: 14 },
  toolSub: { color: "rgba(255,255,255,0.85)", fontSize: 11, fontWeight: "600", marginTop: 2 },
  toolBadge: {
    position: "absolute", top: 10, right: 10,
    backgroundColor: "#FBBF24",
    paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 4,
  },
  toolBadgeText: { color: "#000", fontSize: 9, fontWeight: "900" },
  prodCard: {
    width: 160,
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  prodImg: { width: "100%", height: 90, borderRadius: radius.sm, backgroundColor: "#E2E8F0" },
  prodBrand: { fontSize: 10, fontWeight: "700", color: colors.textMuted, marginTop: 8, letterSpacing: 0.5 },
  prodName: { fontSize: 13, fontWeight: "700", color: colors.primaryDark, marginTop: 2, minHeight: 34 },
  prodPrice: { fontSize: 15, fontWeight: "800", color: colors.primary, marginTop: 4 },
  addBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 7,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 3,
  },
  addBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  masterMiniCard: {
    width: 130,
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  masterAvatar: { width: "100%", height: 100, borderRadius: radius.md, backgroundColor: colors.border },
  masterName: { fontWeight: "700", color: colors.primaryDark, fontSize: 13, flex: 1 },
  masterRate: { fontSize: 11, fontWeight: "700", color: colors.text },
  masterCity: { fontSize: 11, color: colors.textMuted },
});

function HubCard({ icon, label, onPress, testID }: any) {
  return (
    <TouchableOpacity onPress={onPress} testID={testID} style={styles.hubCard}>
      <Ionicons name={icon} size={26} color={colors.primary} />
      <Text style={styles.hubLabel}>{label}</Text>
    </TouchableOpacity>
  );
}
