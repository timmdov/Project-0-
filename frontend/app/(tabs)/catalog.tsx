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
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../../src/theme";
import { api } from "../../src/api";
import { useCart } from "../../src/CartContext";

type Product = {
  id: string; name: string; brand: string; category: string;
  unit_price: number; box_price?: number; image?: string;
  vendor_id: string; vendor_name: string; stock: number; pinned: boolean;
};

export default function Catalog() {
  const router = useRouter();
  const params = useLocalSearchParams<{ search?: string; brand?: string; category?: string }>();
  const { add } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [search, setSearch] = useState(params.search || "");
  const [brand, setBrand] = useState<string | null>(params.brand || null);
  const [category, setCategory] = useState<string | null>(params.category || null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, meta] = await Promise.all([
        api<Product[]>("/products", { params: { search, brand, category } }),
        api<{ categories: string[]; brands: string[] }>("/products/categories", { auth: false }),
      ]);
      setProducts(p);
      setCategories(meta.categories);
      setBrands(meta.brands);
    } finally {
      setLoading(false);
    }
  }, [search, brand, category]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.title}>Mağaza</Text>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            testID="catalog-search"
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={load}
            placeholder="Məhsul, brend və ya SKU axtar..."
            placeholderTextColor={colors.textLight}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {search ? (
            <TouchableOpacity onPress={() => { setSearch(""); }}>
              <Ionicons name="close-circle" size={18} color={colors.textLight} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Brand pills with IKEL MT pinned first */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        <TouchableOpacity
          testID="brand-ikel"
          style={[styles.chip, styles.chipPinned, brand === "İKEL MT" && styles.chipActive]}
          onPress={() => setBrand(brand === "İKEL MT" ? null : "İKEL MT")}
        >
          <Ionicons name="star" size={12} color={brand === "İKEL MT" ? "#fff" : colors.gold} />
          <Text style={[styles.chipText, brand === "İKEL MT" && { color: "#fff" }]}>İKEL MT</Text>
        </TouchableOpacity>
        {brands.filter((b) => b !== "İKEL MT").map((b) => (
          <TouchableOpacity
            key={b}
            testID={`brand-${b}`}
            style={[styles.chip, brand === b && styles.chipActive]}
            onPress={() => setBrand(brand === b ? null : b)}
          >
            <Text style={[styles.chipText, brand === b && { color: "#fff" }]}>{b}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {categories.map((c) => (
          <TouchableOpacity
            key={c}
            testID={`cat-${c}`}
            style={[styles.chipSm, category === c && styles.chipActive]}
            onPress={() => setCategory(category === c ? null : c)}
          >
            <Text style={[styles.chipSmText, category === c && { color: "#fff" }]}>{c}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(i) => i.id}
          numColumns={2}
          columnWrapperStyle={{ gap: 12, paddingHorizontal: spacing.md }}
          contentContainerStyle={{ paddingVertical: spacing.md, gap: 12, paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={{ alignItems: "center", padding: 40 }}>
              <Text style={{ color: colors.textMuted }}>Məhsul tapılmadı</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`product-card-${item.id}`}
              style={styles.prodCard}
              onPress={() => router.push(`/product/${item.id}`)}
            >
              {item.pinned ? (
                <View style={styles.pinnedRibbon}>
                  <Ionicons name="star" size={10} color="#fff" />
                  <Text style={styles.pinnedRibbonText}>PINNED</Text>
                </View>
              ) : null}
              {item.image ? <Image source={{ uri: item.image }} style={styles.prodImg} /> : <View style={styles.prodImg} />}
              <Text style={styles.prodBrand}>{item.brand}</Text>
              <Text style={styles.prodName} numberOfLines={2}>{item.name}</Text>
              <Text style={styles.prodVendor} numberOfLines={1}>Satıcı: {item.vendor_name}</Text>
              <Text style={styles.prodPrice}>{AZN(item.unit_price)}</Text>
              <TouchableOpacity
                testID={`add-cart-${item.id}`}
                style={styles.addBtn}
                onPress={() =>
                  add({
                    product_id: item.id, name: item.name, brand: item.brand,
                    vendor_id: item.vendor_id, vendor_name: item.vendor_name,
                    image: item.image, unit_price: item.unit_price,
                  })
                }
              >
                <Ionicons name="cart-outline" size={14} color="#fff" />
                <Text style={styles.addBtnText}>Səbətə at</Text>
              </TouchableOpacity>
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
  title: { fontSize: 26, fontWeight: "800", color: colors.primaryDark, marginBottom: 12 },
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
  chipsRow: { paddingHorizontal: spacing.md, paddingVertical: 8, gap: 8, flexDirection: "row" },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  chipPinned: { borderColor: colors.gold },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13, fontWeight: "700" },
  chipSm: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#fff",
  },
  chipSmText: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  prodCard: {
    flex: 1,
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
    position: "relative",
  },
  pinnedRibbon: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: colors.gold,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
    zIndex: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  pinnedRibbonText: { color: "#fff", fontSize: 8, fontWeight: "800", letterSpacing: 0.5 },
  prodImg: { width: "100%", height: 110, borderRadius: radius.sm, backgroundColor: "#E2E8F0" },
  prodBrand: { fontSize: 10, fontWeight: "800", color: colors.textMuted, marginTop: 8, letterSpacing: 0.5 },
  prodName: { fontSize: 13, fontWeight: "700", color: colors.primaryDark, marginTop: 2, minHeight: 34 },
  prodVendor: { fontSize: 10, color: colors.textLight, marginTop: 2 },
  prodPrice: { fontSize: 16, fontWeight: "800", color: colors.primary, marginTop: 6 },
  addBtn: {
    marginTop: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 8,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    gap: 4,
  },
  addBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
});
