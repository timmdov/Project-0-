import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../../src/theme";
import { useCart } from "../../src/CartContext";

export default function Cart() {
  const router = useRouter();
  const { items, byVendor, setQty, remove, total } = useCart();

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <Text style={styles.title}>Səbət</Text>
        <View style={styles.empty} testID="cart-empty">
          <Ionicons name="cart-outline" size={64} color={colors.textLight} />
          <Text style={styles.emptyTitle}>Səbətiniz boşdur</Text>
          <Text style={styles.emptyDesc}>Mağazadan məhsul əlavə edin</Text>
          <TouchableOpacity
            testID="go-catalog"
            style={styles.goBtn}
            onPress={() => router.push("/(tabs)/catalog")}
          >
            <Text style={styles.goBtnText}>Mağazaya get</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <Text style={styles.title}>Səbət</Text>
      <Text style={styles.splitNote}>
        <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} /> Sifariş satıcıya görə bölünür
      </Text>
      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 180 }}>
        {byVendor.map((v) => (
          <View key={v.vendor_id} style={styles.vendorGroup}>
            <View style={styles.vendorHead}>
              <Ionicons name="storefront-outline" size={16} color={colors.primary} />
              <Text style={styles.vendorName}>Mağaza: {v.vendor_name}</Text>
            </View>
            {v.items.map((it) => (
              <View key={it.product_id} style={styles.itemRow} testID={`cart-item-${it.product_id}`}>
                {it.image ? <Image source={{ uri: it.image }} style={styles.itemImg} /> : <View style={styles.itemImg} />}
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemBrand}>{it.brand}</Text>
                  <Text style={styles.itemName} numberOfLines={2}>{it.name}</Text>
                  <Text style={styles.itemPrice}>{AZN(it.unit_price)}</Text>
                  <View style={styles.qtyRow}>
                    <TouchableOpacity
                      testID={`qty-minus-${it.product_id}`}
                      style={styles.qtyBtn}
                      onPress={() => setQty(it.product_id, it.quantity - 1)}
                    >
                      <Ionicons name="remove" size={16} color={colors.primary} />
                    </TouchableOpacity>
                    <Text style={styles.qtyNum}>{it.quantity}</Text>
                    <TouchableOpacity
                      testID={`qty-plus-${it.product_id}`}
                      style={styles.qtyBtn}
                      onPress={() => setQty(it.product_id, it.quantity + 1)}
                    >
                      <Ionicons name="add" size={16} color={colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      testID={`remove-${it.product_id}`}
                      style={{ marginLeft: "auto" }}
                      onPress={() => remove(it.product_id)}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
            <View style={styles.vendorSub}>
              <Text style={styles.vendorSubLabel}>Bu mağaza üçün ara cəm</Text>
              <Text style={styles.vendorSubVal}>{AZN(v.subtotal)}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.bottomBar}>
        <View>
          <Text style={styles.totalLabel}>Ümumi məbləğ</Text>
          <Text style={styles.totalVal}>{AZN(total)}</Text>
        </View>
        <TouchableOpacity
          testID="go-checkout"
          style={styles.checkoutBtn}
          onPress={() => router.push("/checkout")}
        >
          <Text style={styles.checkoutBtnText}>Sifarişi tamamla</Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  title: { fontSize: 26, fontWeight: "800", color: colors.primaryDark, padding: spacing.md, paddingBottom: 0 },
  splitNote: { color: colors.textMuted, fontSize: 12, paddingHorizontal: spacing.md, marginTop: 4 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: spacing.xl },
  emptyTitle: { fontSize: 18, fontWeight: "800", color: colors.primaryDark, marginTop: 16 },
  emptyDesc: { color: colors.textMuted, marginTop: 4 },
  goBtn: {
    marginTop: spacing.lg,
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: radius.md,
  },
  goBtnText: { color: "#fff", fontWeight: "700" },
  vendorGroup: {
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
    overflow: "hidden",
  },
  vendorHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 12,
    backgroundColor: "#F8FAFC",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  vendorName: { fontWeight: "800", color: colors.primaryDark, fontSize: 13 },
  itemRow: {
    flexDirection: "row",
    padding: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  itemImg: { width: 70, height: 70, borderRadius: radius.sm, backgroundColor: colors.border },
  itemBrand: { fontSize: 10, fontWeight: "800", color: colors.textMuted, letterSpacing: 0.5 },
  itemName: { fontSize: 13, fontWeight: "700", color: colors.primaryDark, marginTop: 2 },
  itemPrice: { fontSize: 14, fontWeight: "800", color: colors.primary, marginTop: 4 },
  qtyRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
  },
  qtyNum: { fontWeight: "700", color: colors.primaryDark, minWidth: 24, textAlign: "center" },
  vendorSub: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 12,
    backgroundColor: "#F8FAFC",
  },
  vendorSubLabel: { color: colors.textMuted, fontSize: 12 },
  vendorSubVal: { fontWeight: "800", color: colors.primaryDark },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.md,
    paddingBottom: 80,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  totalLabel: { color: colors.textMuted, fontSize: 12 },
  totalVal: { fontSize: 22, fontWeight: "800", color: colors.primaryDark },
  checkoutBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  checkoutBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
