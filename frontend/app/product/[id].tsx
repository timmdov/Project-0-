import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../../src/theme";
import { api } from "../../src/api";
import { useCart } from "../../src/CartContext";

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { add } = useCart();
  const [p, setP] = useState<any>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const data = await api(`/products/${id}`);
        setP(data);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading)
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      </SafeAreaView>
    );
  if (!p)
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={{ padding: 20 }}>Məhsul tapılmadı</Text>
      </SafeAreaView>
    );

  const onAdd = () => {
    add(
      {
        product_id: p.id,
        name: p.name,
        brand: p.brand,
        vendor_id: p.vendor_id,
        vendor_name: p.vendor_name,
        image: p.image,
        unit_price: p.unit_price,
      },
      qty
    );
    Alert.alert("Səbətə əlavə olundu", `${p.name} × ${qty}`, [
      { text: "Tamam" },
      { text: "Səbətə keç", onPress: () => router.push("/(tabs)/cart") },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <TouchableOpacity style={styles.back} onPress={() => router.back()} testID="back-btn">
        <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
      </TouchableOpacity>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        {p.image ? <Image source={{ uri: p.image }} style={styles.img} /> : <View style={styles.img} />}
        <View style={{ padding: spacing.md }}>
          {p.pinned ? (
            <View style={styles.pinBadge}>
              <Ionicons name="star" size={12} color="#fff" />
              <Text style={styles.pinBadgeText}>PREMIUM BRAND</Text>
            </View>
          ) : null}
          <Text style={styles.brand}>{p.brand}</Text>
          <Text style={styles.name}>{p.name}</Text>
          <View style={styles.meta}>
            <Text style={styles.metaText}>SKU: {p.sku}</Text>
            <Text style={styles.metaText}>Kateqoriya: {p.category}</Text>
          </View>
          <Text style={styles.vendor}>Satıcı: {p.vendor_name}</Text>

          <View style={styles.priceRow}>
            <Text style={styles.price}>{AZN(p.unit_price)}</Text>
            {p.box_price && p.box_quantity ? (
              <Text style={styles.boxPrice}>
                Qutu qiyməti ({p.box_quantity} əd): {AZN(p.box_price)}
              </Text>
            ) : null}
          </View>

          <Text style={[styles.stock, { color: p.stock > 0 ? colors.success : colors.error }]}>
            {p.stock > 0 ? `Stokda var: ${p.stock}` : "Stok yoxdur"}
          </Text>

          {p.description ? (
            <>
              <Text style={styles.sectionTitle}>Təsvir</Text>
              <Text style={styles.desc}>{p.description}</Text>
            </>
          ) : null}
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <View style={styles.qtyBox}>
          <TouchableOpacity testID="pd-minus" style={styles.qtyBtn} onPress={() => setQty(Math.max(1, qty - 1))}>
            <Ionicons name="remove" size={18} color={colors.primary} />
          </TouchableOpacity>
          <Text style={styles.qtyNum}>{qty}</Text>
          <TouchableOpacity testID="pd-plus" style={styles.qtyBtn} onPress={() => setQty(qty + 1)}>
            <Ionicons name="add" size={18} color={colors.primary} />
          </TouchableOpacity>
        </View>
        <TouchableOpacity testID="pd-add-cart" style={styles.addBtn} onPress={onAdd} disabled={p.stock === 0}>
          <Ionicons name="cart" size={18} color="#fff" />
          <Text style={styles.addBtnText}>Səbətə at · {AZN(p.unit_price * qty)}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  back: {
    position: "absolute",
    top: 56,
    left: 16,
    zIndex: 10,
    backgroundColor: "#fff",
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 3,
  },
  img: { width: "100%", height: 320, backgroundColor: "#E2E8F0" },
  pinBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.gold,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.full,
    gap: 3,
    alignSelf: "flex-start",
    marginBottom: 8,
  },
  pinBadgeText: { color: "#fff", fontSize: 9, fontWeight: "800", letterSpacing: 0.5 },
  brand: { fontSize: 12, fontWeight: "800", color: colors.textMuted, letterSpacing: 0.5 },
  name: { fontSize: 22, fontWeight: "800", color: colors.primaryDark, marginTop: 4 },
  meta: { flexDirection: "row", gap: 12, marginTop: 6 },
  metaText: { color: colors.textMuted, fontSize: 12 },
  vendor: { color: colors.primary, fontWeight: "700", marginTop: 10 },
  priceRow: { marginTop: 16 },
  price: { fontSize: 28, fontWeight: "800", color: colors.primary },
  boxPrice: { color: colors.textMuted, marginTop: 4, fontSize: 13 },
  stock: { marginTop: 8, fontWeight: "700", fontSize: 13 },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: colors.primaryDark, marginTop: 20, marginBottom: 6 },
  desc: { color: colors.text, lineHeight: 20 },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.md,
    paddingBottom: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  qtyBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 4,
    gap: 4,
  },
  qtyBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F5F9",
  },
  qtyNum: { minWidth: 28, textAlign: "center", fontWeight: "800", color: colors.primaryDark },
  addBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  addBtnText: { color: "#fff", fontWeight: "800" },
});
