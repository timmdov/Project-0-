import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../src/theme";
import { useCart } from "../src/CartContext";
import { useAuth } from "../src/AuthContext";
import { api } from "../src/api";

export default function Checkout() {
  const router = useRouter();
  const { items, byVendor, total, clear } = useCart();
  const { user } = useAuth();
  const [address, setAddress] = useState("");
  const [city, setCity] = useState(user?.city || "Bakı");
  const [phone, setPhone] = useState(user?.phone || "");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const placeOrder = async () => {
    if (!address.trim() || !phone.trim()) {
      Alert.alert("Xəta", "Ünvan və telefon daxil edin");
      return;
    }
    setLoading(true);
    try {
      const res = await api("/orders/checkout", {
        method: "POST",
        body: {
          items: items.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
          shipping_address: address.trim(),
          shipping_city: city,
          phone: phone.trim(),
          notes: notes.trim() || undefined,
        },
      });
      clear();
      Alert.alert(
        "Sifariş təsdiqləndi!",
        `${res.message}\n\n📱 WhatsApp bildirişi: "Sifarişiniz Mebel Ustası-da təsdiqləndi. Çatdırılma təşkil edilir."`,
        [{ text: "Sifarişlərə bax", onPress: () => router.replace("/orders") }]
      );
    } catch (e: any) {
      Alert.alert("Xəta", e.message);
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={{ padding: 20, textAlign: "center" }}>Səbət boşdur</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color={colors.primaryDark} />
        </TouchableOpacity>
        <Text style={styles.title}>Sifarişi təsdiqlə</Text>
        <View style={{ width: 24 }} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 180 }}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Çatdırılma ünvanı</Text>
            <Text style={styles.label}>Ünvan</Text>
            <TextInput
              testID="ck-address"
              style={[styles.input, { minHeight: 70, textAlignVertical: "top" }]}
              value={address}
              onChangeText={setAddress}
              placeholder="Küçə, bina, mənzil..."
              placeholderTextColor={colors.textLight}
              multiline
            />
            <Text style={styles.label}>Şəhər</Text>
            <TextInput
              testID="ck-city"
              style={styles.input}
              value={city}
              onChangeText={setCity}
              placeholder="Bakı"
              placeholderTextColor={colors.textLight}
            />
            <Text style={styles.label}>Əlaqə telefonu</Text>
            <TextInput
              testID="ck-phone"
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="+994 50 ..."
              placeholderTextColor={colors.textLight}
              keyboardType="phone-pad"
            />
            <Text style={styles.label}>Qeyd (istəyə bağlı)</Text>
            <TextInput
              testID="ck-notes"
              style={styles.input}
              value={notes}
              onChangeText={setNotes}
              placeholder="Məs: Domofon işləmir, zəng vurun"
              placeholderTextColor={colors.textLight}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sifariş məzmunu</Text>
            {byVendor.map((v) => (
              <View key={v.vendor_id} style={styles.vendorBlock}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name="storefront-outline" size={14} color={colors.primary} />
                  <Text style={styles.vendorName}>{v.vendor_name}</Text>
                </View>
                {v.items.map((it) => (
                  <View key={it.product_id} style={styles.itemRow}>
                    <Text style={styles.itemName} numberOfLines={1}>
                      {it.name} × {it.quantity}
                    </Text>
                    <Text style={styles.itemSub}>{AZN(it.unit_price * it.quantity)}</Text>
                  </View>
                ))}
                <View style={styles.vendorSubtotal}>
                  <Text style={styles.subLabel}>Ara cəm</Text>
                  <Text style={styles.subVal}>{AZN(v.subtotal)}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={[styles.card, { backgroundColor: colors.primaryDark }]}>
            <View style={styles.totalRow}>
              <Text style={{ color: colors.silverLight }}>Ümumi məbləğ</Text>
              <Text style={styles.totalVal}>{AZN(total)}</Text>
            </View>
            <Text style={styles.mockNote}>
              💳 Mock ödəniş: Sifariş birbaşa təsdiqlənəcək (test rejimi)
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <View style={styles.bottomBar}>
        <TouchableOpacity testID="place-order-btn" style={styles.confirmBtn} onPress={placeOrder} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
              <Text style={styles.confirmBtnText}>Sifarişi təsdiqlə · {AZN(total)}</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.md,
  },
  title: { fontSize: 18, fontWeight: "800", color: colors.primaryDark },
  card: {
    backgroundColor: "#fff",
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 14, fontWeight: "800", color: colors.primaryDark, marginBottom: 8 },
  label: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.textMuted,
    marginTop: 10,
    marginBottom: 5,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 14,
    color: colors.text,
    backgroundColor: "#fff",
  },
  vendorBlock: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    marginTop: 8,
  },
  vendorName: { fontWeight: "800", color: colors.primaryDark, fontSize: 13 },
  itemRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
  itemName: { flex: 1, color: colors.text, fontSize: 13 },
  itemSub: { color: colors.primaryDark, fontWeight: "700", fontSize: 13 },
  vendorSubtotal: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  subLabel: { color: colors.textMuted, fontSize: 12 },
  subVal: { fontWeight: "800", color: colors.primary },
  totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  totalVal: { color: "#fff", fontSize: 22, fontWeight: "800" },
  mockNote: { color: colors.silverLight, fontSize: 11, marginTop: 8 },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    padding: spacing.md,
    paddingBottom: 30,
  },
  confirmBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  confirmBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
