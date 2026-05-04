import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image, ActivityIndicator, Alert, Modal, TextInput, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { colors, radius, spacing, AZN } from "../../src/theme";
import { api } from "../../src/api";
import { useI18n } from "../../src/I18nContext";

type Product = { id: string; name: string; brand?: string; category?: string; description?: string; image?: string; unit_price: number; sale_price?: number; discount_pct?: number; stock_level: number; sku?: string };

export default function VendorProducts() {
  const router = useRouter();
  const { t } = useI18n();
  const [list, setList] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);

  const load = async () => {
    setLoading(true);
    try { setList(await api<Product[]>("/vendor/products")); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const onSave = async () => {
    if (!editing) return;
    if (!editing.name || !editing.unit_price) { Alert.alert("Xəta", "Ad və qiymət lazımdır"); return; }
    const body: any = {
      name: editing.name,
      category: editing.category || "Aksesuar",
      brand: editing.brand,
      description: editing.description,
      image: editing.image,
      unit_price: parseFloat(String(editing.unit_price)),
      sale_price: editing.sale_price ? parseFloat(String(editing.sale_price)) : undefined,
      stock_level: parseInt(String(editing.stock_level || 0)),
      sku: editing.sku,
    };
    try {
      if (editing.id) await api(`/vendor/products/${editing.id}`, { method: "PUT", body });
      else await api("/vendor/products", { method: "POST", body });
      setEditing(null); load();
    } catch (e: any) { Alert.alert("Xəta", e.message); }
  };

  const onDelete = (p: Product) => {
    const doDel = async () => {
      try { await api(`/vendor/products/${p.id}`, { method: "DELETE" }); load(); } catch (e: any) { Alert.alert("Xəta", e.message); }
    };
    if (Platform.OS === "web") { if (window.confirm(`"${p.name}" silinsin?`)) doDel(); return; }
    Alert.alert(t("delete"), `"${p.name}" silinsin?`, [{ text: t("cancel"), style: "cancel" }, { text: t("delete"), style: "destructive", onPress: doDel }]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.head}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name="chevron-back" size={26} color={colors.primaryDark} /></TouchableOpacity>
        <Text style={styles.title}>{t("myProducts")}</Text>
        <TouchableOpacity testID="add-product-btn" onPress={() => setEditing({})}>
          <Ionicons name="add-circle" size={28} color={colors.primary} />
        </TouchableOpacity>
      </View>
      {loading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} /> : (
        <FlatList
          data={list}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: spacing.md, gap: 10, paddingBottom: 60 }}
          renderItem={({ item }) => (
            <View style={styles.card}>
              {item.image ? <Image source={{ uri: item.image }} style={styles.thumb} /> : <View style={styles.thumb} />}
              <View style={{ flex: 1, padding: 10 }}>
                <Text style={styles.brand}>{item.brand || "—"}</Text>
                <Text style={styles.pname} numberOfLines={2}>{item.name}</Text>
                <View style={{ flexDirection: "row", gap: 6, alignItems: "center", marginTop: 4 }}>
                  {item.sale_price ? (
                    <>
                      <Text style={styles.salePrice}>{AZN(item.sale_price)}</Text>
                      <Text style={styles.oldPrice}>{AZN(item.unit_price)}</Text>
                      <View style={styles.discBadge}><Text style={styles.discText}>−{item.discount_pct}%</Text></View>
                    </>
                  ) : <Text style={styles.salePrice}>{AZN(item.unit_price)}</Text>}
                </View>
                <Text style={styles.stock}>Stok: {item.stock_level}</Text>
                <View style={{ flexDirection: "row", gap: 6, marginTop: 8 }}>
                  <TouchableOpacity testID={`edit-${item.id}`} style={styles.editBtn} onPress={() => setEditing(item)}>
                    <Text style={styles.editBtnText}>{t("edit")}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity testID={`del-${item.id}`} style={styles.delBtn} onPress={() => onDelete(item)}>
                    <Ionicons name="trash" size={16} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
          ListEmptyComponent={<Text style={{ color: colors.textMuted, textAlign: "center", padding: 40 }}>{t("empty")}</Text>}
        />
      )}

      <Modal visible={!!editing} animationType="slide" onRequestClose={() => setEditing(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={styles.head}>
            <TouchableOpacity onPress={() => setEditing(null)}><Ionicons name="close" size={26} color={colors.primaryDark} /></TouchableOpacity>
            <Text style={styles.title}>{editing?.id ? t("editProduct") : t("addProduct")}</Text>
            <View style={{ width: 26 }} />
          </View>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 80 }}>
              <Lbl label={t("productName")}><TextInput testID="p-name" style={styles.input} value={editing?.name} onChangeText={(v) => setEditing({ ...editing!, name: v })} /></Lbl>
              <Lbl label={t("brand")}><TextInput testID="p-brand" style={styles.input} value={editing?.brand} onChangeText={(v) => setEditing({ ...editing!, brand: v })} placeholder="İKEL MT, Blum, ..." /></Lbl>
              <Lbl label={t("category")}><TextInput testID="p-cat" style={styles.input} value={editing?.category} onChangeText={(v) => setEditing({ ...editing!, category: v })} placeholder="Menteşə, Çəkməcə qaydası, ..." /></Lbl>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View style={{ flex: 1 }}><Lbl label={t("regularPrice")}><TextInput testID="p-price" style={styles.input} value={editing?.unit_price ? String(editing.unit_price) : ""} onChangeText={(v) => setEditing({ ...editing!, unit_price: v as any })} keyboardType="numeric" /></Lbl></View>
                <View style={{ flex: 1 }}><Lbl label={t("salePrice")}><TextInput testID="p-sale" style={styles.input} value={editing?.sale_price ? String(editing.sale_price) : ""} onChangeText={(v) => setEditing({ ...editing!, sale_price: v as any })} keyboardType="numeric" /></Lbl></View>
              </View>
              <Lbl label={t("stock")}><TextInput testID="p-stock" style={styles.input} value={editing?.stock_level !== undefined ? String(editing.stock_level) : ""} onChangeText={(v) => setEditing({ ...editing!, stock_level: v as any })} keyboardType="numeric" /></Lbl>
              <Lbl label={t("description")}><TextInput testID="p-desc" style={[styles.input, { minHeight: 80, textAlignVertical: "top" }]} value={editing?.description} onChangeText={(v) => setEditing({ ...editing!, description: v })} multiline /></Lbl>
              <Lbl label="Şəkil URL"><TextInput style={styles.input} value={editing?.image} onChangeText={(v) => setEditing({ ...editing!, image: v })} /></Lbl>
              <TouchableOpacity testID="save-product" style={styles.saveBtn} onPress={onSave}>
                <Text style={styles.saveBtnText}>{t("save")}</Text>
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Lbl({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={styles.lblText}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md },
  title: { fontSize: 17, fontWeight: "800", color: colors.primaryDark },
  card: { flexDirection: "row", backgroundColor: "#fff", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  thumb: { width: 100, height: 100, backgroundColor: colors.silverLight },
  brand: { fontSize: 10, color: colors.textMuted, fontWeight: "700" },
  pname: { fontWeight: "800", color: colors.primaryDark, fontSize: 13, marginTop: 2 },
  salePrice: { color: colors.primary, fontWeight: "900", fontSize: 14 },
  oldPrice: { color: colors.textLight, fontSize: 11, textDecorationLine: "line-through" },
  discBadge: { backgroundColor: "#EF4444", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  discText: { color: "#fff", fontSize: 10, fontWeight: "900" },
  stock: { color: colors.textMuted, fontSize: 11, marginTop: 2 },
  editBtn: { flex: 1, backgroundColor: colors.primary, paddingVertical: 6, borderRadius: radius.sm, alignItems: "center" },
  editBtnText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  delBtn: { width: 36, backgroundColor: "#EF4444", paddingVertical: 6, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  lblText: { fontSize: 11, color: colors.textMuted, fontWeight: "700", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12, fontSize: 14, color: colors.text, backgroundColor: "#fff" },
  saveBtn: { backgroundColor: colors.primary, paddingVertical: 14, borderRadius: radius.md, alignItems: "center", marginTop: 16 },
  saveBtnText: { color: "#fff", fontWeight: "800", fontSize: 15 },
});
